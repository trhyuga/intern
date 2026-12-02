// ============================================================
//  戦闘：ターン制＋即答。問題に正しく答えた時だけダメージが入る（運では勝てない）
//  ・正解：力（語彙・文法など）×装備×コンボ×速さでダメージ。必殺ゲージ（表現力）がたまる
//  ・不正解：敵の反撃（文法力で軽減）→ すぐに解説
//  ・3ターンごとに敵が「ため」→ 次の問題は回避チャンス（聞く力で回避しやすく）
//  ・ボス：HP が半分を切ると「弱点フェーズ」。主題の文法（weak）の問題だけが大きく効き、間違えると回復される
//    最後は「とどめ」の問題（並べ替え・入力）に正解しないと倒れない
//  ・装備：準備クエストのランク（S/A/B/C）で、攻撃・守り・ヒント・回復アイテムが決まる
// ============================================================
import { S, stat, maxHP, save, dailyAdd } from './save.js?v=26';
import { h, btn, $, layer, hud, toast, face } from './ui.js?v=26';
import { ask, explain, afterCorrect, statOf } from './quiz.js?v=26';
import { record, buildSet, QB, poolIds, unitOrder } from './review.js?v=26';
import { sfx, play } from './audio.js?v=26';
import * as stage from './stage.js?v=26';
import { sleep, clamp, shuffle, vibrate, pick } from './core.js?v=26';
import { idle, stopSpeak } from './speech.js?v=26';
import { CHARS } from './data/chars.js?v=26';

export const GEAR = {
  S: { name: 'ホライズン・ギア', atk: 1.5, def: 0.55, hints: 3, potions: 3, icon: '⚜️', ja: '機関の正式装備。攻撃 ×1.5、ヒント3回、回復3個' },
  A: { name: 'ルーメン・ギア', atk: 1.25, def: 0.7, hints: 2, potions: 2, icon: '🔷', ja: '実戦向けの装備。攻撃 ×1.25、ヒント2回、回復2個' },
  B: { name: 'スタンダード', atk: 1.0, def: 0.85, hints: 1, potions: 1, icon: '🛡️', ja: '標準の装備。ヒント1回、回復1個' },
  C: { name: 'ショボ装備', atk: 0.7, def: 1.0, hints: 0, potions: 0, icon: '🪵', ja: 'ありあわせの急造品。攻撃 ×0.7、ヒントも回復もなし' },
};
export const rankOf = acc => acc >= 0.9 ? 'S' : acc >= 0.75 ? 'A' : acc >= 0.6 ? 'B' : 'C';

// 敵のセリフ（ことばを奪う怪物なので、文字がとぎれる）
const TAUNT = ['……コトバヲ……ヨコセ……', '…………。', 'シズマレ……'];
const ALLY_LINES = {
  eddy: ['Go!', 'I got it!', 'Break through!'],
  chen: ['Good.', 'Keep going.', 'Now!'],
  jun: ['Not bad.', 'Weak point. There.', 'Too easy.'],
  riko: ['Found it!', 'There!', 'Got you.'],
  anna: ['On schedule.', 'Support ready.', 'Now, go!'],
};

// opt: { node, unit, term, enemy, pool, n, hp, atk, boss, big, weak, gear, review, before, mode:'battle'|'prep'|'gate' }
export function runBattle(opt) {
  return new Promise(async resolve => {
    const isBoss = opt.mode === 'boss';
    const isTest = opt.mode === 'prep' || opt.mode === 'gate';
    const G = isBoss ? GEAR[opt.gear || 'C'] : GEAR.B;
    const itemOK = !isTest;
    const hints = { n: (isBoss ? G.hints : (isTest ? 0 : 1)) + (itemOK ? (S.items.hint || 0) : 0) };
    const hint0 = hints.n, hintBase = hints.n - (itemOK ? (S.items.hint || 0) : 0);
    let potions = (isBoss ? G.potions : 0) + (itemOK ? (S.items.potion || 0) : 0);
    const potBase = potions - (itemOK ? (S.items.potion || 0) : 0);
    let potUsed = 0;
    const ally = opt.ally;
    // 通常の戦闘は、おおよそ opt.n 問で敵が倒れるように、いまの力から敵のHPを決める（正解 n 問ぶんのダメージ）
    let enemyHp = opt.hp || 50;
    // ボス戦：中ボスは最低50問、大ボスは最低100問のやり取りになるように、HPをいまの力から決める（装備には左右されない。弱い装備ほど、同じHPを削るのに多くの問題が要る）
    const minQ = isBoss ? (opt.big ? 100 : 50) : 0;
    if (isBoss) {
      const avg = (stat('VOC') + stat('GRM') + stat('LIS') + stat('RDG') + stat('EXP')) / 5;
      enemyHp = Math.round(minQ * 1.2 * (8 + avg * 0.6 + S.level * 0.8) * 1.15);
    } else if (opt.autoHp && !isBoss && !isTest) {
      const avg = (stat('VOC') + stat('GRM') + stat('LIS') + stat('RDG') + stat('EXP')) / 5;
      enemyHp = Math.round(opt.n * 1.0 * (8 + avg * 0.6 + S.level * 0.8) * 1.15);
    }
    const E = { ...opt.enemy, hp: enemyHp, max: enemyHp, atk: (opt.atk || (6 + (opt.termIndex || 0) * 2)) * (isBoss ? (opt.big ? 0.6 : 0.65) : 1) };   // ボス戦は長いので、1回あたりの攻撃は小さくして、長く戦えるようにする
    const P = { hp: maxHP(), max: maxHP() };
    const L = { total: 0, ok: 0, combo: 0, maxCombo: 0, gauge: 0, turn: 0, phase: 1, finisher: false, results: [], grow: {}, overcame: 0, fast: 0 };
    const qn = isBoss ? minQ : Math.max(opt.n, 8);
    const mk = () => opt.customSet ? shuffle(opt.customSet).slice(0, qn).map(id => QB[id]) : buildSet(opt.pool, qn, { review: opt.review || 0, before: opt.before, fresh: !!opt.fresh });
    let queue = mk();
    let qi = 0;
    const weakSet = new Set(opt.weak || []);
    const nextQ = (filter) => {
      if (filter) { const cand = shuffle(poolIds(opt.pool).map(id => QB[id]).filter(filter)); if (cand.length) return cand[0]; }
      if (qi >= queue.length) { queue = mk(); qi = 0; }
      return queue[qi++];
    };

    // ---------- 画面 ----------
    stage.ST.ground = 0.42;
    stage.ST.bg = isBoss ? (opt.big ? 'boss' : 'mute') : isTest ? (opt.mode === 'gate' ? 'mute' : ((opt.unit && opt.unit.bg) || 'school')) : 'mute';
    stage.setActors([]);
    if (!isTest) stage.setEnemy(E); else stage.setEnemy(null);
    if (isTest && ally) stage.setActors([{ id: ally, x: 0.5, expr: 'normal' }]);
    const SG = (opt.term && opt.term.songs) || {};
    play(isBoss ? (opt.big ? (SG.bigboss || 'bigboss') : (SG.boss || 'boss')) : opt.mode === 'gate' ? (SG.gate || 'gate') : opt.mode === 'prep' ? (SG.prep || 'prep') : (SG.battle || 'battle'));

    const top = h('div', { class: 'bhud' });
    const ebar = h('div', { class: 'bar e' }, h('i'));
    const pbar = h('div', { class: 'bar p' }, h('i'));
    const gbar = h('div', { class: 'bar g' }, h('i'));
    const ename = h('div', { class: 'ename', text: isTest ? (opt.mode === 'gate' ? '🧱 ' + opt.title : '🛡️ ' + opt.title) : (isBoss ? '👹 ' : '') + E.name });
    const prog = h('div', { class: 'bprog' });
    const comboEl = h('div', { class: 'combo' });
    const pinfo = h('div', { class: 'pinfo' });
    if (!isTest) top.append(ename, ebar); else top.append(ename, prog);
    const bottomInfo = h('div', { class: 'pbox' }, h('div', { class: 'prow' }, h('span', { class: 'pname', text: 'YOU' + (isBoss ? ` ${G.icon}` : '') }), pinfo), !isTest ? pbar : null, !isTest ? gbar : null);
    hud().innerHTML = ''; hud().append(top, comboEl);
    const qhost = h('div', { class: 'qhost' });
    const tools = h('div', { class: 'btools' });
    const panel = h('div', { class: 'bpanel' }, bottomInfo, tools, qhost);
    layer().innerHTML = ''; layer().className = 'battle'; layer().append(panel);

    const draw = () => {
      ebar.firstChild.style.width = (E.hp / E.max * 100) + '%';
      pbar.firstChild.style.width = (P.hp / P.max * 100) + '%';
      gbar.firstChild.style.width = (L.gauge * 100) + '%';
      gbar.classList.toggle('full', L.gauge >= 1);
      pinfo.textContent = isTest ? `${L.ok} / ${L.total} 正解` : `HP ${Math.ceil(P.hp)} / ${P.max}`;
      if (isTest) prog.textContent = `${Math.min(L.total + 1, opt.n)} / ${opt.n} 問`;
      comboEl.textContent = L.combo >= 2 ? `${L.combo} COMBO!` : '';
      comboEl.className = 'combo' + (L.combo >= 2 ? ' on' : '') + (L.combo >= 5 ? ' hot' : '');
      tools.innerHTML = '';
      if (!isTest && L.gauge >= 1 && !L.finisher) tools.append(btn('💥 構文バースト', () => { special = true; tools.innerHTML = ''; }, 'sp'));
      if (potions > 0 && P.hp < P.max) tools.append(btn(`🧪 回復（${potions}）`, () => { potions--; potUsed++; const v = Math.round(P.max * 0.45); P.hp = Math.min(P.max, P.hp + v); sfx('heal'); stage.floatText(stage.size().w * 0.5, stage.size().h * 0.38, '+' + v, '#7dffb0'); draw(); }, 'sub'));
    };
    let special = false;
    draw();

    if (opt.tutorial) { await tip('正しく答えた文だけが、刃になる。間違えれば反撃を受けるが、その場で解説が入る。――始めるわよ。'); }

    // ---------- ターン ----------
    while (true) {
      if (!isTest && E.hp <= 0) break;
      if (!isTest && P.hp <= 0) break;
      if (isTest && L.total >= opt.n) break;
      L.turn++;
      const mid = isBoss && !opt.big;      // 中ボス：速く答えないと反撃され、HPが減ると怒って攻撃が増える
      const enraged = mid && E.hp <= E.max * 0.3;
      const charging = !isTest && (L.turn % 3 === 0 || (enraged && L.turn % 2 === 0));
      let q, label = '';
      if (special) {
        // 必殺技：並べ替え・入力で大ダメージ
        q = nextQ(x => x.t === 'order' || x.t === 'fill') || nextQ(); label = '💥 構文バースト：正しい英文で撃ち抜け';
      } else if (isBoss && E.hp <= E.max * 0.12 && !L.finisher && L.total >= minQ - 2) {
        q = nextQ(x => (x.t === 'order' || x.t === 'fill' || x.t === 'fixit') && weakSet.has(x.g)) || nextQ(x => x.t === 'order'); label = '⚡ とどめ：この一文で終わらせろ';
      } else if (isBoss && L.phase === 2) {
        q = nextQ(x => weakSet.has(x.g) && Math.random() < 0.8) || nextQ(); label = '🔥 弱点フェーズ：主題の文法だけが深く通る';
      } else q = nextQ();
      if (charging) { stage.enemyCharge(true); sfx('charge'); label = label || '⚠️ 敵が力をためている――正解でかわせ'; }
      await idle(7000); // 前の読み上げが終わってから次の問題へ
      if (label) qhost.before(h('div', { class: 'blabel', html: label }));
      const res = await ask(qhost, q, { hints, onHint: () => { } });
      document.querySelectorAll('.blabel').forEach(e => e.remove());
      L.total++; S.log.answered++; dailyAdd('ans'); if (res.ok) dailyAdd('ok');
      const rec = record(q, res.ok);
      const k = statOf(q);
      L.results.push({ q, ok: res.ok, tag: res.tag });
      if (res.ok) {
        L.ok++; S.log.correct++; L.combo++; L.maxCombo = Math.max(L.maxCombo, L.combo);
        const g = (rec.overcame ? 0.45 : 0.22) * (opt.replay ? 0.7 : 1);
        L.grow[k] = (L.grow[k] || 0) + g; if (rec.overcame) L.overcame++;
        const fast = res.ms < 5000;
        if (fast) L.fast++;
        sfx('ok'); afterCorrect(q);
        if (!isTest) {
          // ダメージ
          const base = 8 + stat(k) * 0.6 + S.level * 0.8;
          let dmg = base * G.atk * (1 + Math.min(L.combo - 1, 6) * 0.08) * (fast ? 1.15 : 1);
          let tag = '';
          if (isBoss && L.phase === 2) { if (weakSet.has(q.g)) { dmg *= 1.6; tag = 'WEAK!'; } else dmg *= 0.5; }
          if (special) { dmg *= 2.6 + stat('RDG') * 0.02; tag = 'SPECIAL!!'; L.gauge = 0; special = false; }
          if (isBoss && E.hp - dmg <= 0 && !L.finisher && !label.includes('とどめ')) { dmg = Math.max(1, E.hp - E.max * 0.1); } // とどめの問題までは倒れない
          if (label.includes('とどめ')) { dmg = E.hp; L.finisher = true; tag = 'FINISH!!'; }
          else if (isBoss && L.total < minQ - 1 && E.hp - dmg <= 1) dmg = Math.max(0, E.hp - 1);   // 最低問数（中ボス50・大ボス100）に届くまでは倒れない
          dmg = Math.round(dmg);
          E.hp = Math.max(0, E.hp - dmg);
          const p = stage.enemyPos();
          stage.slash(p.x, p.y); stage.enemyHurt(tag ? 1.5 : 1); stage.burst(p.x, p.y, tag ? '#ffd23f' : '#ffffff', tag ? 30 : 16); stage.shake(tag ? 12 : 5);
          sfx(tag ? 'crit' : 'hit'); vibrate(tag ? 40 : 15);
          stage.floatText(p.x, p.y - p.s * 0.3, dmg + (fast ? ' FAST' : ''), tag ? '#ffd23f' : '#fff', tag ? 44 : 34);
          if (tag) stage.floatText(p.x, p.y - p.s * 0.55, tag, '#ff7ad9', 30);
          if (L.combo >= 2) sfx('combo', L.combo);
          L.gauge = Math.min(1, L.gauge + 0.12 + stat('EXP') * 0.006);
          if (charging) { stage.enemyCharge(false); stage.floatText(stage.size().w / 2, stage.size().h * 0.4, 'DODGE!', '#7dffb0', 32); sfx('dodge'); }
          // 中ボスの反撃：正解でも、すばやく（9秒以内に）答えられなかったら受ける
          if (mid && res.ms >= 9000 && E.hp > 0 && !charging && !/^(fill|spell|order|fixit)$/.test(q.t)) {   // 書く問題（入力・つづり・並べ替え・直す）は時間制限なし
            let cd = Math.round(E.atk * G.def * 0.2 * (enraged ? 1.4 : 1) * (1 - Math.min(0.45, stat('GRM') * 0.008)));
            cd = Math.max(1, cd); P.hp = Math.max(1, P.hp - cd);
            stage.shake(6); stage.flash('#ff3050', 0.2); sfx('hurt');
            stage.floatText(stage.size().w / 2, stage.size().h * 0.4, '反撃 -' + cd, '#ff6b7a', 30);
          }
          // 仲間の援護（3コンボごと）
          if (ally && L.combo > 0 && L.combo % 3 === 0 && E.hp > 0) await allyAssist(ally, E, p);
          // ボスのフェーズ
          if (isBoss && L.phase === 1 && E.hp <= E.max * 0.5) { L.phase = 2; sfx('roar'); stage.flash('#ff4fa0', 0.4); stage.shake(14); await tip(`${E.name}の外殻が割れた。ここからは主題の文法だけが深く通る。間違えれば、相手は回復する。`); }
        } else {
          stage.burst(stage.size().w / 2, stage.size().h * 0.3, '#ffd23f', 12);
          if (ally) stage.bounce(ally);
        }
        draw();
        await sleep(isTest ? 650 : 750);
      } else {
        L.combo = 0;
        sfx('ng'); vibrate(60);
        if (!isTest) {
          let dmg = E.atk * G.def * (1 - Math.min(0.45, stat('GRM') * 0.008)) * (charging ? 1.8 : 1);
          if (charging) dmg *= 1 - Math.min(0.4, stat('LIS') * 0.008); // 聞く力で少しかわす
          dmg = Math.round(dmg);
          P.hp = Math.max(0, P.hp - dmg);
          stage.enemyCharge(false); stage.shake(charging ? 16 : 9); stage.flash('#ff3050', 0.35); sfx('hurt');
          stage.floatText(stage.size().w / 2, stage.size().h * 0.4, '-' + dmg, '#ff6b7a', 36);
          if (isBoss && L.phase === 2) { const heal = Math.round(E.max * 0.05); E.hp = Math.min(E.max, E.hp + heal); stage.floatText(stage.enemyPos().x, stage.enemyPos().y - 60, '+' + heal, '#b38cff', 28); }
          if (label.includes('とどめ')) { const heal = Math.round(E.max * 0.12); E.hp = Math.min(E.max, E.hp + heal); }
          if (special) { special = false; L.gauge = 0.5; }
          draw();
        }
        await sleep(350);
        await explain(q, res);
      }
      save();
    }

    // ---------- 終わり ----------
    const acc = L.total ? L.ok / L.total : 0;
    const win = isTest ? true : E.hp <= 0;
    if (win && !isTest) dailyAdd('win');
    if (!isTest && win) { stage.enemyDie(); sfx('kill'); setTimeout(() => sfx('win'), 650); stage.burst(stage.enemyPos().x, stage.enemyPos().y, '#ffd23f', 50, 380); stage.flash('#fff', 0.6); await sleep(1200); }
    if (!isTest && !win) { sfx('lose'); stage.fadeTo(0.5); await sleep(900); stage.fadeTo(0); }
    // 使った分のアイテムだけ減らす（装備ぶんを先に使う）
    if (itemOK) { S.items.potion = Math.max(0, (S.items.potion || 0) - Math.max(0, potUsed - potBase)); S.items.hint = Math.max(0, (S.items.hint || 0) - Math.max(0, (hint0 - hints.n) - hintBase)); save(); }
    stage.setEnemy(null); hud().innerHTML = '';
    resolve({ win, acc, ok: L.ok, total: L.total, maxCombo: L.maxCombo, grow: L.grow, overcame: L.overcame, results: L.results, fast: L.fast });
  });
}

async function allyAssist(id, E, p) {
  const c = CHARS[id]; if (!c) return;
  const dmg = Math.round(4 + stat('EXP') * 0.3 + (S.bond[id] || 0) * 0.2);
  E.hp = Math.max(1, E.hp - dmg);
  const el = h('div', { class: 'assist' }, face(id, 'happy', 44), h('span', { text: `${c.name}「${pick(ALLY_LINES[id] || ['Nice!'])}」 +${dmg}` }));
  document.getElementById('hud').append(el);
  stage.burst(p.x, p.y, c.color, 14); sfx('select');
  await sleep(900); el.remove();
}
function tip(msg) {
  return new Promise(res => {
    const el = h('div', { class: 'tip' }, h('div', { html: msg }), btn('OK', () => { el.remove(); res(); }, 'small'));
    document.getElementById('modal').append(el);
  });
}
