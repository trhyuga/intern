// ============================================================
//  戦闘：ターン制＋即答。問題に正しく答えた時だけダメージが入る（運では勝てない）
//  ・正解：力（語彙・文法など）×装備×コンボ×速さでダメージ。必殺ゲージ（表現力）がたまる
//  ・不正解：敵の反撃（文法力で軽減）→ すぐに解説
//  ・3ターンごとに敵が「ため」→ 次の問題は回避チャンス（聞く力で回避しやすく）
//  ・ボス：HP が半分を切ると「弱点フェーズ」。主題の文法（weak）の問題だけが大きく効き、間違えると回復される
//    最後は「とどめ」の問題（並べ替え・入力）に正解しないと倒れない
//  ・装備：準備クエストのランク（S/A/B/C）で、攻撃・守り・ヒント・回復アイテムが決まる
// ============================================================
import { S, stat, maxHP, save, dailyAdd } from './save.js?v=66';
import { kitFor, ARCH } from './boss_kit.js?v=66';
import { bondPerks, bondLv, statEffects, allyName } from './perks.js?v=66';
import { todayHpBonus, comebackFor } from './daily.js?v=66';
import { h, btn, $, layer, hud, toast, face } from './ui.js?v=66';
import { ask, explain, afterCorrect, statOf } from './quiz.js?v=66';
import { record, buildSet, QB, UNIT, poolIds, unitOrder } from './review.js?v=66';
import { sfx, play } from './audio.js?v=66';
import * as stage from './stage.js?v=66';
import { sleep, clamp, shuffle, vibrate, pick, esc } from './core.js?v=66';
import { idle, stopSpeak } from './speech.js?v=66';
import { CHARS } from './data/chars.js?v=66';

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
    const BP = bondPerks(opt.ally || '__none');   // 一緒に戦う仲間の親密度の特技（js/perks.js）
    const FX = statEffects();                       // 5つの力の効き目
    const itemOK = !isTest;
    const hints = { n: (isBoss ? G.hints : (isTest ? 0 : 1)) + (isTest ? 0 : BP.hints) + (itemOK ? (S.items.hint || 0) : 0) };
    const hint0 = hints.n, hintBase = hints.n - (itemOK ? (S.items.hint || 0) : 0);
    let potions = (isBoss ? G.potions : 0) + (itemOK ? (S.items.potion || 0) : 0);
    const potBase = potions - (itemOK ? (S.items.potion || 0) : 0);
    let potUsed = 0;
    const ally = opt.ally;
    // 通常の戦闘は、おおよそ opt.n 問で敵が倒れるように、いまの力から敵のHPを決める（正解 n 問ぶんのダメージ）
    let enemyHp = opt.hp || 50;
    // ボス戦：中ボスは最低50問、大ボスは最低100問のやり取りになるように、HPをいまの力から決める（装備には左右されない。弱い装備ほど、同じHPを削るのに多くの問題が要る）
    const nUnits = Object.keys(UNIT).length;
    const minQ = isBoss ? (opt.big ? 50 : Math.round(30 + 10 * clamp(unitOrder((opt.unit && opt.unit.id) || '') / Math.max(1, nUnits - 1), 0, 1))) : 0;   // 中ボス30〜40問（序盤は少なく、だんだん多く）、大ボス50問
    // 最低問数は初回の撃破だけ。周回（一度倒したボス）では、履修が進むほど攻撃力が増して、少ない問題数でも倒せる
    const dailyH = isTest ? 0 : todayHpBonus();                                        // 毎日開くボーナス：敵のHPが減る
    const cbk = (isBoss && opt.node) ? comebackFor(opt.node.id) : null;               // 復帰ボーナス：久しぶりのユニットボスを大幅に楽にする
    const floorQ = opt.replay ? 0 : Math.round(minQ * (1 - dailyH) * (1 - (cbk ? cbk.r : 0)));
    const mastery = clamp(opt.mastery || 0, 0, 1), mdm = isBoss ? 1 + (opt.replay ? 0.9 : 0.3) * mastery : 1;   // 履修度による攻撃力の倍率（初回は最大 ×1.3、周回は最大 ×1.9）
    if (isBoss) {
      const avg = (stat('VOC') + stat('GRM') + stat('LIS') + stat('RDG') + stat('EXP')) / 5;
      enemyHp = Math.round(minQ * 1.2 * 1.3 * (8 + avg * 0.6 + S.level * 0.8) * 1.15);   // 履修度0%なら最低問数の約1.3倍の問題が要る。履修度が上がるほど攻撃力が増え、最低問数に近づく
    } else if (opt.autoHp && !isBoss && !isTest) {
      const avg = (stat('VOC') + stat('GRM') + stat('LIS') + stat('RDG') + stat('EXP')) / 5;
      enemyHp = Math.round(opt.n * 1.0 * (8 + avg * 0.6 + S.level * 0.8) * 1.15);
    }
    enemyHp = Math.max(1, Math.round(enemyHp * (1 - dailyH) * (1 - (cbk ? cbk.r : 0))));
    const E = { ...opt.enemy, hp: enemyHp, max: enemyHp, atk: (opt.atk || (6 + (opt.termIndex || 0) * 2)) * (isBoss ? (opt.big ? 0.45 : 0.5) : 1) };   // ボス戦は長いので、1回あたりの攻撃は小さくして、長く戦えるようにする
    const mhp = Math.round(maxHP() * (1 + BP.hp));
    const P = { hp: mhp, max: mhp };
    // ボスの1回の攻撃は、プレイヤーの最大HPに対する割合の下限を持つ（学年が上がってHPが増えても、ボスが「脅威」であり続けるように）
    if (isBoss) E.atk = Math.max(E.atk, P.max * (opt.big ? 0.075 : 0.06));
    // 難易度の補正：学年が進むほど（プレイヤーが強くなるほど）ボスの攻撃を強くする。正解率70〜80%で、勝ったり負けたりする強さが目標
    //   （自動プレイで、正解率75%・序盤の中ボスは ×0.7 前後、後半の中ボスは ×1.35 前後で勝率が半々になることを確認して決めた。大ボスは少し弱め）
    {
      const prog = clamp(unitOrder((opt.unit && opt.unit.id) || '') / Math.max(1, nUnits - 1), 0, 1);
      let k = clamp(0.30 + 1.14 * prog, 0.55, 1.5) * (opt.big ? 0.82 : 1.08);
      const q = new URLSearchParams(location.search), bk = q.get('debug') && +q.get('bossk'); if (bk) k = bk;   // 開発用：倍率を指定
      E.atk *= k * (cbk ? 1 - 0.6 * cbk.r : 1);
    }
    const L = { total: 0, ok: 0, combo: 0, maxCombo: 0, gauge: 0, turn: 0, phase: 1, finisher: false, results: [], grow: {}, overcame: 0, fast: 0, form: 0, shield: 0, shieldMax: 0, burn: 0, stun: 0, limit: 0, healCd: 0, guardCd: 0 };
    // ボスの特性と変身（js/boss_kit.js）
    const kit = isBoss ? kitFor(E.name, opt.enemy, !!opt.big) : null;
    const baseName = E.name;
    const arch = () => (kit ? kit.forms[L.form].arch : []);
    const has = a => arch().includes(a);
    const setShield = () => { if (has('barrier')) { L.shieldMax = Math.round(E.max * 0.28); L.shield = L.shieldMax; } else { L.shield = 0; L.shieldMax = 0; } };
    const lastForm = () => !!kit && L.form >= kit.forms.length - 1;
    const pickArch = () => { const a = arch(); return a.length ? ARCH[a[Math.floor(Math.random() * a.length)]] : null; };
    let mode = null, guardOn = false;   // mode：'heal' ヒール ／ 'guard' ガード（次の問題がその問題になる）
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
    const sbar = h('div', { class: 'bar s' }, h('i'));
    const chips = h('div', { class: 'archchips' });
    const ename = h('div', { class: 'ename', text: isTest ? (opt.mode === 'gate' ? '🧱 ' + opt.title : '🛡️ ' + opt.title) : (isBoss ? '👹 ' : '') + E.name });
    const prog = h('div', { class: 'bprog' });
    const comboEl = h('div', { class: 'combo' });
    const pinfo = h('div', { class: 'pinfo' });
    if (!isTest) top.append(ename, ebar, ...(isBoss ? [sbar, chips] : [])); else top.append(ename, prog);
    const bottomInfo = h('div', { class: 'pbox' }, h('div', { class: 'prow' }, h('span', { class: 'pname', text: 'YOU' + (isBoss ? ` ${G.icon}` : '') }), pinfo), !isTest ? pbar : null, !isTest ? gbar : null);
    hud().innerHTML = ''; hud().append(top, comboEl);
    const qhost = h('div', { class: 'qhost' });
    const tools = h('div', { class: 'btools' });
    const panel = h('div', { class: 'bpanel' }, bottomInfo, tools, qhost);
    layer().innerHTML = ''; layer().className = 'battle'; layer().append(panel);

    // ボスのHPバーは、「実際のHP」と「倒せるまでに残っている問題数」の多いほうで表示する。
    // 初回のボスは最低問数に届くまで倒れない（HP 1 で粘る）ため、実際のHPのままだとバーが空なのに戦いが続いてしまう
    const shown = () => { const r = Math.max(0, E.hp / E.max); if (!isBoss || floorQ <= 0 || L.finisher) return r; return Math.max(r, clamp((floorQ - L.total) / floorQ, 0, 1)); };
    const draw = () => {
      ebar.firstChild.style.width = (shown() * 100) + '%';
      if (isBoss) {
        ename.textContent = '👹 ' + E.name;
        sbar.style.display = L.shield > 0 ? '' : 'none'; sbar.firstChild.style.width = (L.shieldMax ? L.shield / L.shieldMax * 100 : 0) + '%';
        chips.textContent = arch().map(a => ARCH[a].ja).join('・') + (L.stun > 0 ? '　💫 無防備' : '') + (L.burn > 0 ? '' : '');
      }
      pbar.firstChild.style.width = (P.hp / P.max * 100) + '%';
      gbar.firstChild.style.width = (L.gauge * 100) + '%';
      gbar.classList.toggle('full', L.gauge >= 1);
      pinfo.textContent = isTest ? `${L.ok} / ${L.total} 正解` : `HP ${Math.ceil(P.hp)} / ${P.max}`;
      if (isTest) prog.textContent = `${Math.min(L.total + 1, opt.n)} / ${opt.n} 問`;
      comboEl.textContent = L.combo >= 2 ? `${L.combo} COMBO!` : '';
      comboEl.className = 'combo' + (L.combo >= 2 ? ' on' : '') + (L.combo >= 5 ? ' hot' : '');
      tools.innerHTML = '';
      if (!isTest && L.gauge >= 1 && !L.finisher) tools.append(btn('💥 構文バースト', () => { special = true; tools.innerHTML = ''; }, 'sp'));
      if (!isTest && !special && !mode) {
        if (P.hp < P.max * 0.9) tools.append(btn(L.healCd > 0 ? `🩹 ヒール（あと${L.healCd}）` : '🩹 ヒール', () => { if (L.healCd > 0) return; mode = 'heal'; L.healCd = 7; tools.innerHTML = ''; }, 'sp' + (L.healCd > 0 ? ' dim' : '')));
        tools.append(btn(L.guardCd > 0 ? `🛡 ガード（あと${L.guardCd}）` : '🛡 ガード', () => { if (L.guardCd > 0) return; mode = 'guard'; L.guardCd = 5; tools.innerHTML = ''; }, 'sp' + (L.guardCd > 0 ? ' dim' : '')));
      }
      if (potions > 0 && P.hp < P.max) tools.append(btn(`🧪 回復（${potions}）`, () => { potions--; potUsed++; const v = Math.round(P.max * 0.45 * (1 + BP.heal)); P.hp = Math.min(P.max, P.hp + v); sfx('heal'); stage.floatText(stage.size().w * 0.5, stage.size().h * 0.38, '+' + v, '#7dffb0'); draw(); }, 'sub'));
    };
    let special = false;
    draw();

    {   // 戦闘のはじめの知らせ（トーストは1つだけなので、まとめて出す）
      const msgs = [];
      if (cbk) msgs.push('🏠 おかえりボーナス：敵のHP −' + Math.round(cbk.r * 100) + '%');
      if (!isTest && dailyH > 0) msgs.push('🔥 毎日ボーナス：敵のHP −' + Math.round(dailyH * 100) + '%');
      if (opt.ally && !isTest && BP.lv >= 1) msgs.push(`💞 ${allyName(opt.ally)}（親密度 Lv${BP.lv}）${BP.parts.length ? '：' + BP.parts.join('・') : ''}`);
      if (msgs.length) toast(msgs.join('<br>'), 3200);
    }
    if (opt.tutorial) { await tip('正しく答えた文だけが、刃になる。間違えれば反撃を受けるが、その場で解説が入る。――始めるわよ。'); }

    // ---- ボス戦の途中保存（変身のたび・8問ごと）と再開 ----
    const snapshot = () => ({ id: opt.node && opt.node.id, v: 1, gear: opt.gear, E: { hp: E.hp, max: E.max, atk: E.atk }, P: { hp: P.hp },
      L: { ...L, results: L.results.map(r => ({ id: r.q.id, ok: r.ok, tag: r.tag })) }, potions, potUsed, hints: hints.n, guardOn, ts: Date.now() });
    const checkpoint = () => { if (isBoss && opt.node) { S.battleSave = snapshot(); save(); } };
    let resumed = false;
    if (isBoss && opt.resume && opt.resume.id === (opt.node && opt.node.id)) {
      const R = opt.resume; resumed = true;
      Object.assign(L, R.L, { results: (R.L.results || []).filter(r => QB[r.id]).map(r => ({ q: QB[r.id], ok: r.ok, tag: r.tag })) });
      E.hp = R.E.hp; E.max = R.E.max; E.atk = R.E.atk; P.hp = R.P.hp; potions = R.potions; potUsed = R.potUsed; hints.n = R.hints; guardOn = !!R.guardOn;
      const f = kit.forms[L.form]; Object.assign(E, { shape: f.shape, c1: f.c1, c2: f.c2, size: f.size, crown: f.crown, name: baseName + f.suffix });
      L.phase = L.form >= 1 ? 2 : 1;
    }
    async function formUp() {
      L.form++; const f = kit.forms[L.form]; L.phase = 2;
      Object.assign(E, { shape: f.shape, c1: f.c1, c2: f.c2, size: f.size, crown: f.crown, name: baseName + f.suffix });
      E.atk *= 1.15;
      const heal = Math.round(E.max * 0.08); E.hp = Math.min(E.max, E.hp + heal);
      const newA = ARCH[f.arch[f.arch.length - 1]];
      sfx('roar'); stage.flash(newA.col, 0.7); stage.shake(20);
      const ep = stage.enemyPos(); stage.burst(ep.x, ep.y, '#ffffff', 60, 460); stage.burst(ep.x, ep.y, newA.col, 40, 320);
      stage.floatText(stage.size().w / 2, stage.size().h * 0.3, '—— ' + f.label + ' ——', '#ff7ad9', 38);
      setShield(); L.stun = 0; L.burn = 0;
      if (lastForm() && !opt.big) play(SG.bigboss || 'bigboss');
      draw(); checkpoint();
      await sleep(900);
      await tip(`<b>${esc(E.name)}</b> が変貌した。<br>【${newA.ja}】${newA.tip}${L.form === 1 ? '<br>ここからは、' + (opt.big ? 'この学期' : 'この単元') + 'で学んだ文法の問題に正解したときだけ大ダメージ。ほかの問題はダメージが半分になる。' : ''}${lastForm() ? '<br>攻撃が激しくなる。ここが正念場だ。' : ''}`);
      draw();
    }
    if (isBoss && resumed) { draw(); toast('前回の続きから再開'); } else if (isBoss) { setShield(); draw(); await tip(`<b>${esc(E.name)}</b><br>${arch().map(a => `【${ARCH[a].ja}】${ARCH[a].tip}`).join('<br>')}<br><br>📚 履修度 ${Math.round(mastery * 100)}%：攻撃力 ×${mdm.toFixed(2)}（学びが進むほど、少ない問題で倒せる${opt.replay ? '。周回なら最低問数の縛りもなし' : ''}）<br>🩹 ヒール／🛡 ガードも使える。連続8コンボで LIMIT BREAK。`); }

    // ---------- ターン ----------
    while (true) {
      if (!isTest && E.hp <= 0) break;
      if (!isTest && P.hp <= 0) break;
      if (isTest && L.total >= opt.n) break;
      L.turn++; L.healCd = Math.max(0, L.healCd - 1); L.guardCd = Math.max(0, L.guardCd - 1);
      if (!isTest) {
        if (BP.regen && P.hp < P.max) { const rg = Math.max(1, Math.round(P.max * BP.regen)); P.hp = Math.min(P.max, P.hp + rg); stage.floatText(stage.size().w * 0.7, stage.size().h * 0.42, '🌴 +' + rg, '#7dffb0', 24); }
        if (L.burn > 0) { L.burn--; const bd = Math.max(1, Math.round(E.atk * 0.22 * G.def)); P.hp = Math.max(1, P.hp - bd); stage.floatText(stage.size().w * 0.3, stage.size().h * 0.42, '🔥 -' + bd, '#ff8a3d', 28); sfx('hurt'); }
        if (isBoss && has('regen') && L.turn % 4 === 0 && L.combo < 3 && E.hp < E.max) { const rg = Math.round(E.max * 0.03); E.hp = Math.min(E.max, E.hp + rg); const ep = stage.enemyPos(); stage.floatText(ep.x, ep.y - ep.s * 0.5, '+' + rg + ' 再生', '#7dffb0', 26); }
        draw();
      }
      const mid = isBoss && !opt.big;      // 中ボス：速く答えないと反撃され、HPが減ると怒って攻撃が増える
      const enraged = isBoss && lastForm();
      const charging = !isTest && L.stun <= 0 && (L.turn % 3 === 0 || (isBoss && has('swift') && L.turn % 2 === 0) || (enraged && L.turn % 2 === 0));
      let q, label = '';
      if (special) {
        // 必殺技：並べ替え・入力で大ダメージ
        q = nextQ(x => x.t === 'order' || x.t === 'fill') || nextQ(); label = '💥 構文バースト：正しい英文で撃ち抜け';
      } else if (mode === 'heal') {
        q = nextQ(); label = '🩹 ヒール：正解すれば体力が回復する（攻撃はできない）';
      } else if (mode === 'guard') {
        q = nextQ(); label = '🛡 ガード：正解すれば、次の敵の攻撃を防ぐ（攻撃はできない）';
      } else if (isBoss && E.hp <= E.max * 0.12 && !L.finisher && L.total >= floorQ - 2) {
        q = nextQ(x => (x.t === 'order' || x.t === 'fill' || x.t === 'fixit') && weakSet.has(x.g)) || nextQ(x => x.t === 'order'); label = '⚡ とどめ：この一文で終わらせろ';
      } else if (isBoss && L.phase === 2) {
        q = nextQ(x => weakSet.has(x.g) && Math.random() < 0.8) || nextQ(); label = '🔥 弱点フェーズ：' + (opt.big ? 'この学期' : 'この単元') + 'で学んだ文法で大ダメージ';
      } else q = nextQ();
      if (charging) { stage.enemyCharge(true); sfx('charge'); label = label || '⚠️ 敵が力をためている――正解でかわせ'; }
      await idle(1500); // 前の読み上げが残っていても、長くは待たない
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
        if (!isTest && (mode === 'heal' || mode === 'guard')) {
          const wasHeal = mode === 'heal'; mode = null;
          if (wasHeal) { const hv = Math.round(P.max * 0.28 * (1 + BP.heal)); P.hp = Math.min(P.max, P.hp + hv); sfx('heal'); stage.floatText(stage.size().w * 0.5, stage.size().h * 0.4, '+' + hv, '#7dffb0', 40); stage.burst(stage.size().w * 0.5, stage.size().h * 0.75, '#7dffb0', 24); L.burn = 0; }
          else { guardOn = true; sfx('select'); stage.floatText(stage.size().w * 0.5, stage.size().h * 0.4, 'GUARD READY', '#7fd0ff', 34); stage.burst(stage.size().w * 0.5, stage.size().h * 0.75, '#7fd0ff', 24); }
          draw(); await sleep(700); save(); continue;
        }
        if (!isTest) {
          // ダメージ
          const base = 8 + stat(k) * 0.6 + S.level * 0.8;
          let dmg = base * G.atk * (1 + BP.atk) * (1 + Math.min(L.combo - 1, 6) * FX.comboStep) * (fast ? 1.15 : 1);
          let tag = '';
          const notes = [];
          if (q.word || q.t === 'spell' || q.mode === 'e2j' || q.mode === 'j2e') { dmg *= 1 + FX.vocabBonus; if (FX.vocabBonus >= 0.03) notes.push('📘 語彙 +' + Math.round(FX.vocabBonus * 100) + '%'); }
          if (Math.random() < FX.crit + BP.crit) { dmg *= 1.8; tag = 'CRITICAL!'; notes.push('📜 読む力'); }
          if (isBoss && L.phase === 2) { if (weakSet.has(q.g)) { dmg *= 1.6; tag = 'WEAK!'; } else dmg *= 0.5; }
          if (special) { dmg *= FX.burst; tag = 'SPECIAL!!'; L.gauge = 0; special = false; }
          if (isBoss && E.hp - dmg <= 0 && !L.finisher && !label.includes('とどめ')) { dmg = Math.max(1, E.hp - E.max * 0.1); } // とどめの問題までは倒れない
          if (label.includes('とどめ')) { dmg = E.hp; L.finisher = true; tag = 'FINISH!!'; }
          else if (isBoss && L.total < floorQ - 1 && E.hp - dmg <= 1) dmg = Math.max(0, E.hp - 1);   // 最低問数（中ボス50・大ボス100）に届くまでは倒れない（初回のみ）
          if (L.combo >= FX.limitAt && L.limit <= 0) { L.limit = 3; sfx('roar'); stage.flash('#ffd23f', 0.5); stage.floatText(stage.size().w / 2, stage.size().h * 0.28, 'LIMIT BREAK!', '#ffd23f', 44); }
          if (L.limit > 0) { dmg *= 1.8; L.limit--; if (!tag) tag = 'LIMIT!'; }
          if (L.stun > 0) { dmg *= 1.3; L.stun--; }
          dmg *= mdm;
          dmg = Math.round(dmg);
          if (isBoss && L.shield > 0 && !label.includes('とどめ')) {
            const sd = Math.min(L.shield, dmg); L.shield -= sd; dmg -= sd;
            const sp0 = stage.enemyPos(); stage.floatText(sp0.x, sp0.y - sp0.s * 0.2, '🛡 ' + sd, '#6fd3ff', 28);
            if (L.shield <= 0) { L.stun = 2; sfx('crit'); stage.flash('#6fd3ff', 0.5); stage.shake(14); stage.floatText(stage.size().w / 2, stage.size().h * 0.28, 'BARRIER BREAK!', '#6fd3ff', 40); }
          }
          E.hp = Math.max(0, E.hp - dmg);
          const p = stage.enemyPos();
          stage.slash(p.x, p.y); stage.enemyHurt(tag ? 1.5 : 1); stage.burst(p.x, p.y, tag ? '#ffd23f' : '#ffffff', tag ? 30 : 16); stage.shake(tag ? 12 : 5);
          sfx(tag ? 'crit' : 'hit'); vibrate(tag ? 40 : 15);
          stage.floatText(p.x, p.y - p.s * 0.3, dmg + (fast ? ' FAST' : ''), tag ? '#ffd23f' : '#fff', tag ? 44 : 34);
          if (tag) stage.floatText(p.x, p.y - p.s * 0.55, tag, '#ff7ad9', 30);
          if (notes.length) stage.floatText(p.x, p.y + p.s * 0.1, notes.join('  '), '#9fe3ff', 20);
          if (L.combo >= 2) sfx('combo', L.combo);
          L.gauge = Math.min(1, L.gauge + FX.gauge * (1 + BP.gauge));
          if (charging) { stage.enemyCharge(false); stage.floatText(stage.size().w / 2, stage.size().h * 0.4, 'DODGE!', '#7dffb0', 32); sfx('dodge'); }
          // 中ボスの反撃：正解でも、すばやく（9秒以内に）答えられなかったら受ける
          if (mid && res.ms >= 9000 && E.hp > 0 && !charging && !/^(fill|spell|order|fixit)$/.test(q.t)) {   // 書く問題（入力・つづり・並べ替え・直す）は時間制限なし
            let cd = Math.round(E.atk * G.def * 0.2 * (enraged ? 1.4 : 1) * (1 - FX.reduce));
            cd = Math.max(1, cd); if (guardOn) { cd = 0; guardOn = false; stage.floatText(stage.size().w / 2, stage.size().h * 0.46, 'GUARD!', '#7fd0ff', 34); }
            P.hp = Math.max(1, P.hp - cd);
            stage.shake(6); stage.flash('#ff3050', 0.2); sfx('hurt');
            stage.floatText(stage.size().w / 2, stage.size().h * 0.4, '反撃 -' + cd, '#ff6b7a', 30);
          }
          // 仲間の援護（3コンボごと）
          if (ally && L.combo > 0 && L.combo % 3 === 0 && E.hp > 0) await allyAssist(ally, E, p);
          // ボスの変身（HPが一定を切るたびに、姿・特性が変わる）
          if (isBoss && L.form < kit.forms.length - 1 && E.hp > 0 && shown() <= kit.thr[L.form]) await formUp();   // 変身も、表示されているHPバーに合わせる
        } else {
          stage.burst(stage.size().w / 2, stage.size().h * 0.3, '#ffd23f', 12);
          if (ally) stage.bounce(ally);
        }
        draw();
        await sleep(isTest ? 520 : 520);
      } else {
        L.combo = 0;
        sfx('ng'); vibrate(60);
        if (!isTest) {
          let dmg = E.atk * G.def * (1 - FX.reduce) * (charging ? 1.8 : 1);
          if (charging) dmg *= 1 - FX.chargeReduce; // 聞く力で、溜め攻撃を少しかわす
          const at = pickArch();
          if (isBoss && has('swift')) dmg *= 1.25;
          dmg = Math.round(dmg);
          let avoid = '', avoidCol = '#7fd0ff';
          if (guardOn) { dmg = 0; guardOn = false; }
          else if (dmg > 0 && Math.random() < FX.dodge) { dmg = 0; avoid = 'DODGE!（聞く力）'; avoidCol = '#7dffb0'; }
          else if (dmg > 0 && Math.random() < FX.guard) { dmg = 0; avoid = 'GUARD!（文法力）'; avoidCol = '#7fd0ff'; }
          P.hp = Math.max(0, P.hp - dmg);
          const sw = stage.size();
          stage.enemyCharge(false); stage.shake(charging ? 16 : 9); stage.flash(at ? at.col : '#ff3050', 0.35); sfx('hurt');
          if (at) { stage.floatText(sw.w / 2, sw.h * 0.3, '⚠ ' + pick(at.atk) + (charging ? '！！' : ''), at.col, charging ? 38 : 30); stage.burst(sw.w / 2, sw.h * 0.7, at.col, charging ? 34 : 18, 300); }
          stage.floatText(sw.w / 2, sw.h * 0.4, dmg > 0 ? '-' + dmg : (avoid || 'GUARD!'), dmg > 0 ? '#ff6b7a' : avoidCol, dmg > 0 ? 36 : 30);
          if (dmg > 0 && isBoss) {
            if (has('burn')) { L.burn = 3; stage.floatText(sw.w * 0.3, sw.h * 0.5, '🔥 燃焼', '#ff8a3d', 26); }
            if (has('void')) { L.gauge = Math.max(0, L.gauge - 0.35); stage.floatText(sw.w * 0.7, sw.h * 0.5, 'ゲージ崩壊', '#a98bff', 26); }
            if (has('drain')) { const dh = Math.round(E.max * 0.06); E.hp = Math.min(E.max, E.hp + dh); const ep2 = stage.enemyPos(); stage.floatText(ep2.x, ep2.y - 60, '+' + dh + ' 吸収', '#b38cff', 28); }
          }
          if (isBoss && L.phase === 2) { const heal = Math.round(E.max * 0.05); E.hp = Math.min(E.max, E.hp + heal); stage.floatText(stage.enemyPos().x, stage.enemyPos().y - 60, '+' + heal, '#b38cff', 28); }
          if (label.includes('とどめ')) { const heal = Math.round(E.max * 0.12); E.hp = Math.min(E.max, E.hp + heal); }
          if (special) { special = false; L.gauge = 0.5; }
          mode = null;
          draw();
        }
        await sleep(350);
        await explain(q, res);
      }
      if (isBoss && L.total % 8 === 0) checkpoint();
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
    if (isBoss) { S.battleSave = null; if (cbk && win) S.comeback = null; save(); }
    // 仲間と戦うと親密度が上がる（勝てば多め）。レベルが上がったら知らせる
    if (opt.ally) {
      const b0 = bondLv(opt.ally); S.bond[opt.ally] = (S.bond[opt.ally] || 0) + (isTest ? 1 : (win ? 3 : 1)); const b1 = bondLv(opt.ally);
      if (b1 > b0) { const np = bondPerks(opt.ally); sfx('level'); toast(`💞 ${allyName(opt.ally)}との親密度が Lv${b1} に！ ${np.parts.join('・')}`); for (let l = b0 + 1; l <= b1; l++) (S.bondNew || (S.bondNew = [])).push({ id: opt.ally, lv: l }); }
      save();
    }
    stage.setEnemy(null); hud().innerHTML = '';
    resolve({ win, acc, ok: L.ok, total: L.total, maxCombo: L.maxCombo, grow: L.grow, overcame: L.overcame, results: L.results, fast: L.fast });
  });
}

async function allyAssist(id, E, p) {
  const c = CHARS[id]; if (!c) return;
  const dmg = Math.round((4 + stat('EXP') * 0.3 + (S.bond[id] || 0) * 0.2) * (1 + bondPerks(id).assist));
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
