// ============================================================
//  ゲームの流れ：学期マップ → ステージ（会話・戦闘・準備クエスト・中ボス・カベ・大ボス）→ 結果
//  ・ステージは順番に開く。クリア済みは何度でも遊べる（周回でも力は伸び続ける）
//  ・得点が低い／復習の時期が来たステージには「さび」の印
// ============================================================
import { S, save, stat, fmt, DAILY, daily, statSum, STATS, STAT_INFO, addXP, grow, xpNeed, maxHP, exportCode, importCode, reset, saveSlot, loadSlot, slotData, SLOTS } from './save.js?v=66';
import { h, btn, layer, hud, toast, modal, confirmBox, alertBox, face, $ } from './ui.js?v=66';
import { runBattle, GEAR, rankOf } from './battle.js?v=66';
import { runTalk } from './talk.js?v=66';
import { bondPerks, bondNext, bondPts, statEffects } from './perks.js?v=66';
import { todayHpBonus, streakBonus } from './daily.js?v=66';
import { eventList, eventScript, eventTitle, markSeen, hasEvents } from './bond_events.js?v=66';
import { NODE, ORDER, UNIT, poolIds, dueCount, weakTags, unitOrder, QB, unitMastery, CONQ, spellTier, spellProgress, weakness } from './review.js?v=66';
import { TERMS } from './data/index.js?v=66';
import { SCRIPTS } from './data/scripts.js?v=66';
import { LESSONS, lessonScript } from './data/lessons.js?v=66';
import { EXPL, TAGNAME } from './data/explain.js?v=66';
import { CHARS } from './data/chars.js?v=66';
import { sfx, play, applyVolume, setTermSongs } from './audio.js?v=66';
import { speak } from './speech.js?v=66';
import * as stage from './stage.js?v=66';
import { G, esc, sleep } from './core.js?v=66';
import { ending } from './cinema.js?v=66';
import { teaGame, labGame, reportGame, SHOP, buy } from './minigames.js?v=66';

const ICON = { talk: '💬', battle: '⚔️', prep: '🛡️', boss: '👹', gate: '🧱' };
const nodeIdx = id => ORDER.indexOf(id);
export const isClear = id => !!(S.nodes[id] && S.nodes[id].clear);
// いちばん先まで進んだ場所（クリア済みのいちばん後ろの番号）。あとから足したステージ（熟語・単語の修行など）が、進んだ先のあとで未クリアのまま残っていても、そこを「現在地」にしない
const frontier = () => { for (let i = ORDER.length - 1; i >= 0; i--) if (isClear(ORDER[i])) return i; return -1; };
export function isOpen(id) { const i = nodeIdx(id); if (i <= 0) return true; return isClear(ORDER[i - 1]) || isClear(id) || i < frontier() || G.debug && G.q.get('open') === '1'; }
const currentNode = () => ORDER[Math.min(frontier() + 1, ORDER.length - 1)];
function rusty(id) {
  const n = NODE[id].node, r = S.nodes[id];
  if (!r || !r.clear || !n.pool) return false;
  return (r.best != null && r.best < 0.7) || dueCount(n.pool) >= 3;
}
let viewTerm = null;

// ---------- マップ ----------
export function showMap(keepTab) {
  G.mode = 'map';
  stage.ST.bg = 'map'; stage.setActors([]); stage.setEnemy(null); stage.ST.ground = 0.62;
  hud().innerHTML = '';
  const cur = currentNode();
  const curTerm = NODE[cur].term;
  const T = (keepTab && viewTerm) || curTerm; viewTerm = T;
  setTermSongs(T.songs); play((T.songs && T.songs.map) || 'town');
  const top = h('div', { class: 'mtop' },
    h('div', { class: 'mtitle' }, h('b', { text: `${T.title}` }), h('span', { text: ' ' + T.sub })),
    h('div', { class: 'mstat' }, h('span', { class: 'lv', text: 'Lv ' + S.level }), h('span', { text: `🪙 ${S.coins}` }), h('span', { text: `力 ${statSum()}` })),
    h('div', { class: 'xpbar' }, h('i', { style: { width: (S.xp / xpNeed(S.level) * 100) + '%' } })));
  // 学期タブ
  const tabs = h('div', { class: 'ttabs' });
  TERMS.forEach(t => { const open = isOpen(t.units[0].nodes[0].id); const b = btn(`${t.grade}年${t.term}学期`, () => { if (!open) return toast('まだ行けない学期です'); viewTerm = t; showMap(true); }, 'ttab' + (t === T ? ' on' : '') + (open ? '' : ' lock')); tabs.append(b); });
  const list = h('div', { class: 'mlist' });
  T.units.forEach(U => {
    const card = h('div', { class: 'ucard' + (U.stage ? ' stage' : '') });
    const allClear = U.nodes.every(n => isClear(n.id));
    const M = U.stage ? null : unitMastery(U);
    const conq = !!S.conq[U.id];
    const head = h('div', { class: 'uhead' }, h('span', { class: 'uno', text: U.stage ? U.no : 'Unit ' + U.no }), h('div', { class: 'ut' }, h('b', { text: U.title }), h('small', { text: U.ja + ' ／ ' + U.grammar })), conq ? h('span', { class: 'conq', text: '制覇' }) : (allClear ? h('span', { class: 'ucl', text: '★' }) : null));
    card.append(head);
    if (M && (M.words.length || M.tags.length)) {
      const g = (ico, p, need) => h('div', { class: 'mg' }, h('span', { text: ico }), h('div', { class: 'mgb' }, h('i', { style: { width: Math.round(p * 100) + '%' } }), h('u', { style: { left: Math.round(need * 100) + '%' } })), h('b', { text: Math.round(p * 100) + '%' }));
      const gauges = h('div', { class: 'mgs' }, g('📘', M.wp, CONQ.words), g('🧩', M.gp, CONQ.tags), h('span', { class: 'mgh', text: 'タップで詳細' }));
      gauges.onclick = () => showMastery(U);
      card.append(gauges);
    }
    const path = h('div', { class: 'upath' });
    U.nodes.forEach(n => {
      const open = isOpen(n.id), cl = isClear(n.id), r = S.nodes[n.id];
      const b = h('button', { class: `node t-${n.type}${n.big ? ' big' : ''}${open ? '' : ' lock'}${cl ? ' clear' : ''}${n.id === cur ? ' cur' : ''}${rusty(n.id) ? ' rusty' : ''}` },
        h('span', { class: 'ni', text: open ? ICON[n.type] : '🔒' }),
        h('span', { class: 'nt', text: n.title }),
        r && r.rank ? h('span', { class: 'nr r' + r.rank, text: r.rank }) : null,
        (n.type === 'gate' && open && !cl) ? h('span', { class: 'ngate' + (statSum() >= n.need.sum ? ' ok' : ''), text: `力 ${statSum()}/${n.need.sum}` }) : null,
        n.type === 'prep' && S.gear[n.boss] ? h('span', { class: 'ng', text: GEAR[S.gear[n.boss]].icon + ((S.gearLock || {})[n.boss] ? '🔒' : '') }) : null,
        rusty(n.id) ? h('span', { class: 'rust', text: 'さび' }) : null,
        (open && n.type === 'battle' && n.pool && LESSONS[n.pool[0]]) ? h('span', { class: 'lessonbtn', text: '📖', title: 'レッスン', onclick: async e => { e.stopPropagation(); sfx('select'); await playLesson(n.pool[0], U); showMap(true); } }) : null);
      b.onclick = () => { if (!open) { sfx('ng'); toast('前のステージをクリアすると開きます'); return; } sfx('select'); openNode(n.id); };
      path.append(b);
    });
    card.append(path); list.append(card);
  });
  const nav = navBar('map');
  layer().innerHTML = ''; layer().className = 'map';
  layer().append(h('div', { class: 'mwrapper' }, top, tabs, list), nav);
  const ton = layer().querySelector('.ttab.on'); if (ton) setTimeout(() => { try { ton.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { } }, 0);
  const el = layer().querySelector('.node.cur') || layer().querySelector(`.node.t-${'talk'}`);
  if (el) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
}
function navBar(on) {
  const items = [['map', '🗺️', 'マップ', showMap], ['status', '📊', 'ステータス', showStatus], ['train', '🏋️', '修行場', showTrain], ['dex', '📘', '図鑑', showDex], ['opt', '⚙️', '設定', showSettings]];
  return h('div', { class: 'nav' }, ...items.map(([k, i, l, fn]) => { const b = h('button', { class: 'navb' + (on === k ? ' on' : '') }, h('span', { text: i }), h('small', { text: l })); b.onclick = () => { sfx('tap'); fn(); }; return b; }));
}

// ---------- ステージを開く ----------
export async function openNode(id) {
  const { node: n, unit: U, term: T } = NODE[id];
  G.mode = n.type; setTermSongs(T.songs);
  const replay = isClear(id);
  const before = unitOrder(U.id);
  const uIndex = T.units.indexOf(U);
  const review = Math.min(0.3, (T.review || 0) + (uIndex >= 2 ? 0.1 : 0) + (U.stage ? 0.1 : 0));
  const base = { node: n, unit: U, term: T, termIndex: T.index, replay, before, review, ally: U.ally, title: n.title };
  if (n.type === 'talk') {
    await runTalk(SCRIPTS[n.script] || [], { mobs: mobsOf(T) });
    finishNode(id, { clear: true });
    if (n.ending) await ending(S, STATS.map(k => `${STAT_INFO[k].ja}　${fmt(stat(k))}`), n.ending);
    return showMap();
  }
  if (n.type === 'battle') {
    const lk = n.pool && n.pool[0];
    if (lk && LESSONS[lk] && !(S.lessons && S.lessons[lk])) { await playLesson(lk, U); }
    const r = await runBattle({ ...base, mode: 'battle', enemy: n.enemy, pool: n.pool, n: n.tutorial ? 10 : (['g1u1', 'g1u2'].includes(U.id) && !replay ? 15 : 20), hp: n.hp, autoHp: true, tutorial: n.tutorial && !replay, fresh: n.fresh });
    return showResult(id, r, { kind: 'battle' });
  }
  if (n.type === 'prep') {
    const boss = NODE[n.boss].node;
    if ((S.gearLock || {})[n.boss]) { toast('準備クエストは、受けたあとボス戦が終わるまで受け直せません'); return showMap(); }
    const ok = await preview(`🛡️ ${n.title}`, `<b>${esc(boss.title)}</b> に持ちこむ装備を決める試験です（${n.n}問）。<br>正答率で装備のランクが決まります。<br><br>${Object.entries(GEAR).map(([k, g]) => `<span class="gr r${k}">${k}</span> ${g.icon} ${g.name}：${g.ja}`).join('<br>')}<br><small>S：90%以上　A：75%以上　B：60%以上　C：それ未満</small>`, '挑戦する');
    if (!ok) return showMap();
    const r = await runBattle({ ...base, mode: 'prep', pool: n.pool, n: Math.max(n.n || 0, 15) });
    const rank = rankOf(r.acc);
    const old = S.gear[n.boss];
    if (!old || 'SABC'.indexOf(rank) < 'SABC'.indexOf(old)) S.gear[n.boss] = rank;
    (S.gearLock || (S.gearLock = {}))[n.boss] = true; save();   // ボス戦が終わるまで受け直せない
    return showResult(id, r, { kind: 'prep', rank, gearRank: S.gear[n.boss] });
  }
  if (n.type === 'boss') {
    // 前回の戦いの途中保存があれば、続きから再開できる
    let resume = null;
    const rs = S.battleSave && S.battleSave.id === id ? S.battleSave : null;
    if (rs) {
      const cont = await confirmBox(`前回の戦いの続きがあります。<br>（${rs.L.form + 1}形態目 ／ ボスHP ${Math.round(rs.E.hp / rs.E.max * 100)}% ／ ${rs.L.total}問）<br>続きから再開しますか？`, '続きから', '最初から');
      if (cont) resume = rs; else { S.battleSave = null; save(); }
    }
    const gr = resume ? resume.gear : (S.gear[id] || 'C');
    const g = GEAR[gr];
    const ok = resume ? true : await preview(`👹 ${n.title}`, `持ちこむ装備：<span class="gr r${gr}">${gr}</span> ${g.icon} <b>${g.name}</b><br>${g.ja}<br><br>${gr === 'C' ? '⚠️ 準備クエストの点が低いと、ショボ装備で戦うことになります。準備クエストは何度でもやり直せます。<br><br>' : ''}ボスは、正しく答え続けないと倒れません。最後は「とどめ」の問題に正解しよう。`, '戦う', gr === 'C' ? '準備クエストへ' : 'もどる');
    if (ok === false) { if (gr === 'C' && !(S.gearLock || {})[id]) { const pid = n.id.replace(/-x$/, '-pr'); if (NODE[pid]) return openNode(pid); } return showMap(); }
    const sc = SCRIPTS[n.script] || {};
    if (sc.pre && !replay && !resume) await runTalk(sc.pre, { mobs: mobsOf(T) });
    // 履修度：中ボスはそのユニット、大ボスはその学期全体の「制覇」の進み（単語と文法）。高いほど攻撃力が上がる
    const us = n.big ? T.units.filter(u => !u.stage && u.q) : [U];
    const mast = us.length ? us.reduce((a, u) => { const M = unitMastery(u); return a + (M.wp + M.gp) / 2; }, 0) / us.length : 0;
    const r = await runBattle({ ...base, mastery: mast, resume, mode: 'boss', enemy: n.enemy, pool: n.pool, hp: Math.round(n.hp * (replay ? 1.1 : 1) * (n.big ? 1 : 1.5)), atk: Math.round(n.atk * (n.big ? 1 : 1.25)), weak: n.weak, gear: gr, big: n.big, n: 12 });
    if (r.win && sc.post && !replay) await runTalk(sc.post, { mobs: mobsOf(T) });
    if (S.gearLock) { delete S.gearLock[id]; save(); }   // ボス戦が終わったので、準備クエストを受け直せる
    return showResult(id, r, { kind: 'boss', gear: gr });
  }
  if (n.type === 'gate') {
    const sum = statSum();
    if (sum < n.need.sum) {
      await alertBox(`🧱 壁はびくともしない。<br><br>力の合計 <b>${sum}</b> ／ 必要 <b>${n.need.sum}</b><br><br>前のステージを周回すると力が伸びます（「さび」の付いたステージがおすすめ）。修行場の「復習ラッシュ」も効果的！`);
      return showMap();
    }
    const ok = await preview(`🧱 ${n.title}`, `この学期のすべての範囲から ${n.n} 問${T.review ? '（前の学期の振り返りも混ざる）' : ''}。<br>正答率 <b>${Math.round(n.need.acc * 100)}%</b> 以上でカベが開きます。<br><br>力の合計：${sum}（必要 ${n.need.sum}）✅`, '挑戦する');
    if (!ok) return showMap();
    const r = await runBattle({ ...base, mode: 'gate', pool: n.pool, n: n.n, review: T.review ? T.review + 0.08 : 0 });
    return showResult(id, r, { kind: 'gate', pass: r.acc >= n.need.acc, need: n.need.acc });
  }
}
export async function playLesson(key, U) {
  const sc = lessonScript(key, U && U.bg);
  if (!sc) return;
  // 最後に、このパートの問題を1問だけ「確認」として出す（間違えても解説が出るだけ）
  const cand = poolIds(key).map(id => QB[id]).filter(q => q.t === 'choice' && q.g && !q.word);
  if (cand.length) {
    const q = cand[Math.floor(Math.random() * cand.length)], who = (LESSONS[key] || {}).who || 'chen';
    sc.splice(sc.length - 1, 0, { q, ok: [[who, 'smug', 'Correct. You understand.', '正解。もう理解できているわね。']], ng: [[who, 'normal', 'Look at the board again.', '黒板をもう一度見直して。解説のとおり、形を確かめて。']] });
  }
  await runTalk(sc, { mobs: {} });
  S.lessons = S.lessons || {}; S.lessons[key] = 1; save();
}
function mobsOf(T) {
  const m = {}; T.units.forEach(U => U.nodes.forEach(n => { if (n.enemy) m[n.enemy.name] = n.enemy; }));
  const first = T.units[0].nodes.find(n => n.enemy); m.noise = first && first.enemy; return m;
}
function preview(title, html, ok = 'はじめる', ng = 'もどる') {
  let box;
  const el = h('div', { class: 'preview' }, h('div', { class: 'ptitle', text: title }), h('div', { class: 'pbody', html }), h('div', { class: 'row' }, btn(ng, () => box.close(false), 'sub'), btn(ok, () => box.close(true))));
  const p = modal(el); box = el.parentElement; return p;
}
function finishNode(id, { clear, acc, rank }) {
  const r = S.nodes[id] || (S.nodes[id] = { clear: false, best: null, rank: null, plays: 0 });
  r.plays++; r.last = S.clock;
  if (clear) r.clear = true;
  if (acc != null && (r.best == null || acc > r.best)) r.best = acc;
  if (rank && (!r.rank || 'SABC'.indexOf(rank) < 'SABC'.indexOf(r.rank))) r.rank = rank;
  S.clock++;
  save();
}

// ---------- ユニット制覇の詳細 ----------
export function showMastery(U) {
  const M = unitMastery(U);
  const wl = h('div', { class: 'mwords' }, ...M.words.map(w => h('span', { class: 'mw' + (w.ok ? ' ok' : ''), title: w.ja, text: w.en })));
  const tl = h('div', {}, ...M.tags.map(t => h('div', { class: 'mt' + (t.done ? ' ok' : '') }, h('span', { text: t.done ? '✔' : '・' }), h('span', { class: 'mtn', text: TAGNAME[t.tag] || t.tag }), h('span', { class: 'mtp', text: `${t.ok}/${t.n}` }))));
  const el = h('div', { class: 'preview' },
    h('div', { class: 'ptitle', text: `${S.conq[U.id] ? '🏅 ' : ''}Unit ${U.no}　${U.title}` }),
    h('div', { class: 'small', html: `単語 <b>${Math.round(M.wp * 100)}%</b>（${Math.round(CONQ.words * 100)}% で達成）／ 文法 <b>${Math.round(M.gp * 100)}%</b>（${Math.round(CONQ.tags * 100)}% で達成）<br>どちらも達成すると「制覇」。同じステージを周回すると、定着した問題が増えます。` }),
    h('b', { text: '📘 単語（光っているのは定着）' }), wl,
    h('b', { text: '🧩 文法' }), tl,
    btn('とじる', () => box.close(), 'wide'));
  let box; modal(el, { closable: true }); box = el.parentElement;
}
// 制覇した瞬間の演出（ステージを終えるたびに確認）
async function checkConquest(U) {
  if (!U || U.stage || S.conq[U.id]) return;
  const M = unitMastery(U); if (!M.done) return;
  S.conq[U.id] = Date.now(); S.coins += 60; STATS.forEach(k => grow(k, 0.5)); save();
  sfx('level'); stage.burst(stage.size().w / 2, stage.size().h * 0.3, '#ffd23f', 50, 420); stage.flash('#ffe9a0', 0.5);
  await alertBox(`🏅 <b>UNIT ${U.no} 制覇！</b><br>${esc(U.title)}<br><br>この単元の単語と文法を、しっかり身につけた。<br>🪙 +60　5つの力 +0.5`);
}

// ---------- 結果 ----------
async function showResult(id, r, info) {
  await checkSpellUnlock();
  await checkBondEvents();
  const { node: n } = NODE[id];
  const before = { lv: S.level, st: Object.fromEntries(STATS.map(k => [k, stat(k)])) };
  let clear = false, title = '', sub = '';
  const rank = info.rank || rankOf(r.acc);
  if (info.kind === 'battle') { clear = r.win; title = r.win ? 'CLEAR' : 'RETREAT'; }
  if (info.kind === 'boss') { clear = r.win; title = r.win ? (n.big ? 'BOSS DOWN' : 'TARGET DOWN') : 'DEFEATED'; if (r.win) S.log.bossWins++; }
  if (info.kind === 'prep') { clear = true; title = 'EQUIPPED'; sub = `装備ランク <span class="gr r${info.gearRank}">${info.gearRank}</span> ${GEAR[info.gearRank].icon} ${GEAR[info.gearRank].name}`; }
  if (info.kind === 'gate') { clear = info.pass; title = info.pass ? 'BREAKTHROUGH' : 'WALL HOLDS'; sub = `正答率 ${Math.round(r.acc * 100)}%（必要 ${Math.round(info.need * 100)}%）`; }
  if (r.win || info.kind === 'prep' || info.kind === 'gate') S.log.wins += r.win ? 1 : 0;
  // 報酬：正解の数で経験値（負けても学んだ分はもらえる）
  const mult = clear ? 1 : 0.5;
  const xp = Math.round((r.ok * 6 + (clear ? 10 : 0) + (info.kind === 'boss' && clear ? (n.big ? 60 : 30) : 0)) * mult);
  const coins = Math.round((r.ok * 3 + (clear ? 8 : 0)) * mult);
  S.coins += coins;
  const ups = addXP(xp);
  for (const k in r.grow) grow(k, r.grow[k] * (clear ? 1 : 0.6));
  if (ups) { for (let i = 0; i < ups; i++) STATS.forEach(k => grow(k, 0.3)); }
  if (r.maxCombo > S.log.bestCombo) S.log.bestCombo = r.maxCombo;
  finishNode(id, { clear, acc: r.acc, rank: clear ? rank : null });
  if (!clear && info.kind !== 'prep') S.clock--; // 負けは時計を進めない（復習の時期がずれないように）
  save();
  // 画面
  stage.ST.bg = clear ? 'gate' : 'mute'; stage.setEnemy(null);
  play(clear ? 'town' : 'talk');
  const wt = weakTags(3, r.results.filter(x => !x.ok).map(x => x.q.id));
  const rows = STATS.map(k => { const a = before.st[k], b = stat(k); const d = b - a; return h('div', { class: 'srow' }, h('span', { class: 'si', text: STAT_INFO[k].icon }), h('span', { class: 'sn', text: STAT_INFO[k].ja }), h('div', { class: 'sbar' }, h('i', { style: { width: Math.min(100, b * 1.2) + '%', background: STAT_INFO[k].color } })), h('span', { class: 'sv', text: fmt(b) + (d >= 0.05 ? ` ▲${fmt(d)}` : '') })); });
  const el = h('div', { class: 'result' + (clear ? ' win' : ' lose') },
    h('div', { class: 'rtitle', text: title }),
    sub ? h('div', { class: 'rsub', html: sub }) : null,
    h('div', { class: 'rgrid' },
      h('div', {}, h('small', { text: '正答率' }), h('b', { text: Math.round(r.acc * 100) + '%' })),
      h('div', {}, h('small', { text: 'ランク' }), h('b', { class: 'r' + rank, text: clear ? rank : '-' })),
      h('div', {}, h('small', { text: '最大コンボ' }), h('b', { text: r.maxCombo })),
      h('div', {}, h('small', { text: '正解' }), h('b', { text: `${r.ok}/${r.total}` }))),
    h('div', { class: 'rrew', html: `EXP +${xp}　🪙 +${coins}` + (ups ? `<div class="lvup">LEVEL UP! Lv ${S.level}</div>` : '') + (r.overcame ? `<div class="over">苦手克服 ×${r.overcame}（力が大きく伸びた！）</div>` : '') }),
    (() => { const U = n && NODE[id].unit; if (!U || U.stage) return null; const M = unitMastery(U); const c = !!S.conq[U.id]; return h('div', { class: 'rconq' }, h('b', { text: c ? '🏅 制覇済み' : '🎯 Unit 制覇まで' }), h('div', { class: 'small', html: `📘 単語 ${Math.round(M.wp * 100)}%（${Math.round(CONQ.words * 100)}%で達成）　🧩 文法 ${Math.round(M.gp * 100)}%（${Math.round(CONQ.tags * 100)}%で達成）` })); })(),
    h('div', { class: 'rstats' }, ...rows),
    wt.length ? h('div', { class: 'rweak' }, h('b', { text: '📝 次はここに注意' }), ...wt.map(t => h('div', { class: 'wt', text: '・' + (EXPL[t] ? EXPL[t].t : t) }))) : null,
    !clear && info.kind !== 'prep' ? h('div', { class: 'radvice', html: adviceFor(info.kind, n) }) : null,
    h('div', { class: 'row' }, btn('もう一度', () => openNode(id), 'sub'), btn('マップへ', () => showMap())));
  layer().innerHTML = ''; layer().className = 'resultL'; layer().append(el);
  setTimeout(() => checkConquest(NODE[id].unit), 900);
  if (ups) { sfx('level'); stage.burst(stage.size().w / 2, stage.size().h * 0.25, '#ffd23f', 40, 400); }
  else if (clear) sfx('coin');
}
function adviceFor(kind, n) {
  if (kind === 'boss') return '💡 準備クエストで高いランクを取ると、装備が強くなりヒントと回復アイテムが増えます。前のステージを周回して力を伸ばすのも効果的！';
  if (kind === 'gate') return '💡 間違えた文法は「さび」の付いたステージで復習しよう。修行場の「復習ラッシュ」は苦手な問題だけを集めて出します。';
  return '💡 間違えた問題は、少しあとの戦闘でもう一度出ます。解説を思い出して再挑戦！';
}

// ---------- ステータス ----------
export function showStatus() {
  G.mode = 'status'; stage.ST.bg = 'map'; hud().innerHTML = '';
  const rows = STATS.map(k => h('div', { class: 'srow' }, h('span', { class: 'si', text: STAT_INFO[k].icon }), h('span', { class: 'sn', text: `${STAT_INFO[k].ja}（${STAT_INFO[k].role}）` }), h('div', { class: 'sbar' }, h('i', { style: { width: Math.min(100, stat(k) * 1.2) + '%', background: STAT_INFO[k].color } })), h('span', { class: 'sv', text: fmt(stat(k)) })));
  const tags = Object.entries(S.tags).filter(([t, v]) => v.ok + v.ng >= 2).map(([t, v]) => ({ t, acc: v.ok / (v.ok + v.ng), n: v.ok + v.ng })).sort((a, b) => a.acc - b.acc).slice(0, 6);
  const bonds = Object.keys(CHARS).filter(id => S.bond[id]).map(id => { const bp = bondPerks(id), nx = bondNext(id); return h('div', { class: 'bond' }, face(id, 'happy', 40), h('div', {}, h('b', { text: `${CHARS[id].name}　💞 Lv${bp.lv}` }), h('div', { class: 'small', text: `${bp.name ? '特技「' + bp.name + '」：' : ''}${bp.text || 'Lv1から効果が出る'}` }), h('div', { class: 'small', text: nx ? `次のレベルまで あと ${nx - bondPts(id)}（戦う・会話で正しく返事をする）` : '親密度 最大' }))); });
  const el = h('div', { class: 'page' },
    h('h2', { text: `話者　Lv ${S.level}` }),
    h('div', { class: 'xpbar big' }, h('i', { style: { width: (S.xp / xpNeed(S.level) * 100) + '%' } })),
    h('div', { class: 'small', text: `次のレベルまで EXP ${xpNeed(S.level) - S.xp}　／　HP ${maxHP()}　／　🪙 ${S.coins}` }),
    h('div', { class: 'card' }, h('b', { text: '5つの力' }), ...rows, h('div', { class: 'small', text: `合計 ${statSum()}。正解するたびに、その問題の種類の力が伸びます。苦手を克服すると大きく伸びます。` })),
    streakCard(),
    effectsCard(),
    h('div', { class: 'card' }, h('b', { text: '文法ごとの正答率（低い順）' }), ...(tags.length ? tags.map(x => h('div', { class: 'trow' }, h('span', { text: EXPL[x.t] ? EXPL[x.t].t.slice(0, 28) + '…' : x.t }), h('b', { class: x.acc < 0.6 ? 'bad' : x.acc < 0.8 ? 'mid' : 'good', text: Math.round(x.acc * 100) + '%' }))) : [h('div', { class: 'small', text: 'まだデータがありません' })])),
    h('div', { class: 'card' }, h('b', { text: '仲間との絆' }), ...(bonds.length ? bonds : [h('div', { class: 'small', text: '会話の中で正しい返事をすると絆が深まります' })])),
    h('div', { class: 'card' }, h('b', { text: '記録' }), h('div', { class: 'small', html: `答えた問題 ${S.log.answered}　正解 ${S.log.correct}（${S.log.answered ? Math.round(S.log.correct / S.log.answered * 100) : 0}%）<br>最大コンボ ${S.log.bestCombo}　ボス撃破 ${S.log.bossWins}` })));
  layer().innerHTML = ''; layer().className = 'map'; layer().append(h('div', { class: 'mwrapper' }, el), navBar('status'));
}

// ---------- 毎日の連続ログイン ----------
function streakCard() {
  const st = S.streak || { count: 0, best: 0 }, today = todayHpBonus(), nx = streakBonus((st.count || 0) + 1);
  const cb = S.comeback && NODE[S.comeback.node];
  return h('div', { class: 'card' }, h('b', { text: '🔥 毎日の連続' }),
    h('div', { class: 'small', html: `連続 <b>${st.count || 0}日</b>（最高 ${st.best || 0}日）<br>今日の戦闘：敵のHP −${Math.round(today * 100)}%<br>明日も来ると：敵のHP −${Math.round(nx * 100)}%（最大 −25%）${cb ? `<br>🏠 おかえりボーナス中：「${cb.node.title}」の敵のHP −${Math.round(S.comeback.r * 100)}%` : ''}` }));
}
// ---------- 5つの力の効き目 ----------
function effectsCard() {
  const e = statEffects(), pc = v => Math.round(v * 100);
  const L = (icon, name, lines) => h('div', { class: 'trow', style: { alignItems: 'flex-start' } }, h('span', { text: `${icon} ${name}` }), h('span', { class: 'small', style: { textAlign: 'right' }, html: lines.join('<br>') }));
  return h('div', { class: 'card' }, h('b', { text: '5つの力の効き目' }),
    L('📘', '語彙力', [`攻撃力（単語の問題） ${Math.round(e.atkBase)} ＋ 語彙ボーナス +${pc(e.vocabBonus)}%`]),
    L('🧩', '文法力', [`最大HP ${e.hp} ＋ Lv分`, `被ダメージ −${pc(e.reduce)}% ／ 耐えきる確率 ${pc(e.guard)}%`]),
    L('🎧', '聞く力', [`攻撃をかわす確率 ${pc(e.dodge)}%`, `溜め攻撃の被ダメージ −${pc(e.chargeReduce)}%`]),
    L('📜', '読む力', [`クリティカル（×1.8）の確率 ${pc(e.crit)}%`, `構文バースト ×${e.burst.toFixed(1)}`]),
    L('💬', '表現力', [`コンボ1つごとに +${(e.comboStep * 100).toFixed(1)}%`, `必殺ゲージの溜まり ${(e.gauge * 100).toFixed(0)}%／正解`, `LIMIT BREAK は ${e.limitAt} コンボ`]),
    h('div', { class: 'small', text: '問題の種類の力（単語＝語彙、文法＝文法、聞き取り＝聞く力、長文＝読む力、並べ替え・返事＝表現力）が、その問題での攻撃力になります。' }));
}
// 親密度の会話（学習のコツ）：解放されたものを、何度でも聞ける
async function playBondEvent(id, lv, back) {
  const sc = eventScript(id, lv); if (!sc) return;
  await runTalk(sc, { mobs: {} }); markSeen(id, lv);
  if (back) back();
}
function eventRow(id) {
  const ev = eventList(id); if (!ev.length) return null;
  return h('div', { class: 'evrow' }, h('div', { class: 'small', text: '💬 学習のコツの会話（親密度が上がると増える）' }),
    ...ev.map(e => { const b = h('button', { class: 'evbtn' + (e.open ? '' : ' lock') + (e.seen ? ' seen' : ''), text: e.open ? `${e.seen ? '✓ ' : '🆕 '}Lv${e.lv} ${e.title}` : `🔒 Lv${e.lv}` }); b.onclick = () => { if (!e.open) return toast(`親密度 Lv${e.lv} で聞ける`); sfx('select'); playBondEvent(id, e.lv, showDex); }; return b; }));
}
// 戦闘のあとで、親密度が上がっていたら、会話を聞くかたずねる
export async function checkBondEvents() {
  const q = (S.bondNew || []).splice(0); if (!q.length) return; save();
  for (const { id, lv } of q) {
    if (!hasEvents(id)) continue;
    const yes = await confirmBox(`💞 ${CHARS[id] ? CHARS[id].name : id} との親密度が Lv${lv} に！<br>「${eventTitle(id, lv)}」の話を聞きますか？<br><span class="small">（あとで 図鑑 → 話者たち からも聞けます）</span>`, '聞く', 'あとで');
    if (yes) await playBondEvent(id, lv, null);
  }
}
function bondLine(id) {
  const bp = bondPerks(id), nx = bondNext(id);
  if (!bondPts(id)) return null;
  return h('div', { class: 'small', text: `💞 親密度 Lv${bp.lv}${bp.name ? '「' + bp.name + '」' : ''}：${bp.text || 'Lv1から効果'}${nx ? `（次まで あと ${nx - bondPts(id)}）` : '（最大）'}` });
}

// ---------- 修行場 ----------
export function showTrain() {
  checkSpellUnlock();   // 修行場を開いたときにも、つづりの解禁を知らせる
  G.mode = 'train'; stage.ST.bg = 'map'; stage.setActors([]); hud().innerHTML = '';
  const seen = Object.keys(S.mastery).filter(id => QB[id]);
  const due = seen.filter(id => S.clock >= S.mastery[id].due || S.mastery[id].b <= 1);
  const best = k => (S.mini && S.mini[k]) || 0;
  const game = (icon, who, title, desc, key, fn) => h('div', { class: 'card tg' }, h('div', { class: 'tgh' }, face(who, 'smug', 44), h('div', {}, h('b', { text: `${icon} ${title}` }), h('div', { class: 'small', text: desc }))), h('div', { class: 'tgf' }, h('span', { class: 'small', text: key ? `ベスト ${best(key)}` : `対象 ${due.length} 問` }), btn('あそぶ', async () => { await fn(); showTrain(); }, 'small')));
  const shop = h('div', { class: 'card' }, h('b', { text: `🛒 購買部　🪙 ${S.coins}` }), ...SHOP.map(it => h('div', { class: 'shoprow' }, h('span', { class: 'si', text: it.icon }), h('div', { class: 'shopt' }, h('b', { text: `${it.name}（持っている数 ${S.items[it.id] || 0}）` }), h('small', { text: it.desc })), btn(`🪙${it.price}`, () => { if (buy(it.id)) showTrain(); }, 'small'))));
  const el = h('div', { class: 'page' },
    h('h2', { text: '🏋️ 修行場' }),
    game('🔁', 'chen', '復習ラッシュ', '苦手な問題と、復習の時期が来た問題だけを10問。力が伸びやすい。', null, async () => { if (due.length < 3) return toast('まだ復習する問題が少ないよ。ステージを進めよう'); const r = await runBattle({ mode: 'prep', title: '復習ラッシュ', pool: [], n: 10, unit: { bg: 'school' }, ally: 'chen', customSet: due }); trainResult(r); }),
    spellCard(),
    game('🍵', 'eddy', '茶道部（50秒）', '単語を名詞・動詞・形容詞に仕分ける早押し。', 'tea', teaGame),
    game('🎬', 'jun', '技名ラボ（90秒）', 'クリアした範囲の並べ替えを、時間内にいくつ組めるか。', 'lab', labGame),
    game('📰', 'riko', '取材ラッシュ（60秒）', '答えを見て、合う疑問詞を選ぶ。', 'report', reportGame),
    daily1(),
    shop);
  layer().innerHTML = ''; layer().className = 'map'; layer().append(h('div', { class: 'mwrapper' }, el), navBar('train'));
}
// ---------- つづり特訓（書けるようにする単語を、重要な順に増やしていく）----------
function spellCard() {
  const P = spellProgress();
  const todo = P.ids.filter(id => !(S.mastery[id] && S.mastery[id].b >= 2)).sort((a, b) => weakness(b) - weakness(a));
  const pickIds = (todo.length ? todo : P.ids).slice(0, 10);
  const rest = P.all - P.total;
  return h('div', { class: 'card tg' }, h('div', { class: 'tgh' }, face('anna', 'smug', 44), h('div', {}, h('b', { text: '✍️ つづり特訓' }),
    h('div', { class: 'small', text: 'まだ書けない単語を10問。いま対象の単語がすべて書けると、次の20語が解禁される（重要・頻出順）。' }))),
    h('div', { class: 'tgf' }, h('span', { class: 'small', text: `書ける ${P.solid} / ${P.total} 語${rest > 0 ? `（この先 ${rest} 語）` : ''}` }),
      btn('あそぶ', async () => { if (!pickIds.length) return toast('つづり問題がまだありません'); const r = await runBattle({ mode: 'prep', title: 'つづり特訓', pool: [], n: pickIds.length, unit: { bg: 'school' }, ally: 'anna', customSet: pickIds }); trainResult(r); await checkSpellUnlock(); }, 'small')));
}
// つづりの段階が上がったら知らせる
export async function checkSpellUnlock() {
  const t = spellTier(); const seen = S.spellSeen || 0;
  if (t > seen) { S.spellSeen = t; save(); sfx('level'); await alertBox(`✍️ <b>つづり解禁！</b><br>書ける単語がそろったので、つづり問題の対象が<b>次の20語</b>増えました。<br>（いま対象 ${spellProgress().total} 語）`); }
}
function daily1() {
  const D = daily();
  const rows = DAILY.map(q => { const v = Math.min(D[q.key], q.need), done = v >= q.need, got = D.claimed[q.id]; return h('div', { class: 'shoprow' }, h('span', { class: 'si', text: q.icon }), h('div', { class: 'shopt' }, h('b', { text: q.name }), h('small', { text: `${v} / ${q.need}　報酬 🪙${q.coins}` })), got ? h('span', { class: 'small', text: '受取済' }) : btn('受け取る', () => { D.claimed[q.id] = 1; S.coins += q.coins; save(); sfx('coin'); showTrain(); }, 'small' + (done ? '' : ' sub'), ), ); });
  rows.forEach((r, i) => { const b = r.querySelector('button'); if (b && D[DAILY[i].key] < DAILY[i].need) { b.disabled = true; b.style.opacity = .4; } });
  return h('div', { class: 'card' }, h('b', { text: '📅 デイリー任務（毎日リセット）' }), ...rows);
}
function trainResult(r) {
  for (const k in r.grow) grow(k, r.grow[k]);
  const xp = r.ok * 5; const ups = addXP(xp); S.clock++; save();
  alertBox(`復習ラッシュ 終了<br>正解 ${r.ok}/${r.total}（${Math.round(r.acc * 100)}%）<br>EXP +${xp}${ups ? '<br><b>LEVEL UP!</b>' : ''}`).then(() => showTrain());
  if (ups) sfx('level');
}

// ---------- 図鑑 ----------
export function showDex() {
  G.mode = 'dex'; stage.ST.bg = 'map'; hud().innerHTML = '';
  const ws = Object.entries(S.words).sort((a, b) => a[0].localeCompare(b[0]));
  const list = h('div', { class: 'dex' }, ...ws.map(([en, ja]) => { const b = h('button', { class: 'dexw' }, h('b', { text: en }), h('small', { text: ja })); b.onclick = () => speak(en, { force: true }); return b; }));
  const chars = h('div', {}, ...Object.entries(CHARS).map(([id, c]) => h('div', { class: 'card cc' }, face(id, 'normal', 56), h('div', { class: 'cct' }, h('b', { text: `${c.name}　${c.ja && c.ja !== c.name ? '（' + c.ja + '）' : ''}` }), h('small', { class: 'small', text: [c.role, c.from, c.age ? c.age + '歳' : ''].filter(Boolean).join('　／　') }), h('div', { class: 'small', text: c.bio }), bondLine(id), eventRow(id)))));
  const el = h('div', { class: 'page' }, h('h2', { text: '👥 話者たち' }), chars, h('h2', { text: `📘 ワード図鑑（${ws.length} 語）` }), h('div', { class: 'small', text: '単語の問題に正解すると載ります。タップで発音。' }), list);
  layer().innerHTML = ''; layer().className = 'map'; layer().append(h('div', { class: 'mwrapper' }, el), navBar('dex'));
}

// ---------- 設定 ----------
export function showSettings() {
  G.mode = 'opt'; stage.ST.bg = 'map'; hud().innerHTML = '';
  const st = S.settings;
  const range = (label, key, min, max, step, after) => { const i = h('input', { type: 'range', min, max, step, value: st[key] }); i.oninput = () => { st[key] = +i.value; after && after(); save(); }; return h('label', { class: 'opt' }, h('span', { text: label }), i); };
  const toggle = (label, key) => { const i = h('input', { type: 'checkbox' }); i.checked = !!st[key]; i.onchange = () => { st[key] = i.checked; save(); }; return h('label', { class: 'opt' }, h('span', { text: label }), i); };
  const slots = h('div', {}, ...Array.from({ length: SLOTS }, (_, k) => { const n = k + 1, d = slotData(n); return h('div', { class: 'slot' }, h('span', { text: `枠${n}：` + (d ? `${d.profile.name || '?'} Lv${d.profile.level}（${new Date(d.date).toLocaleDateString()}）` : 'からっぽ') }), btn('保存', () => { saveSlot(n); toast('保存しました'); showSettings(); }, 'small'), d ? btn('読込', async () => { if (await confirmBox('この枠の記録を読み込みますか？')) { loadSlot(n); location.reload(); } }, 'small sub') : null); }));
  const el = h('div', { class: 'page' }, h('h2', { text: '⚙️ 設定' }),
    h('div', { class: 'card' }, range('BGM の音量', 'bgm', 0, 1, 0.05, applyVolume), toggle('戦闘中の BGM を消す（読み上げを聞きやすく）', 'battleBgmOff'), range('効果音の音量', 'se', 0, 1, 0.05, applyVolume), toggle('英語を自動で読み上げる', 'speak'), range('読み上げの速さ', 'rate', 0.6, 1.2, 0.05), toggle('日本語訳を表示する', 'ja'), range('文字の速さ', 'textSpeed', 0.5, 3, 0.25), toggle('画面を消さない', 'wake')),
    h('div', { class: 'card' }, btn('🔧 読み上げの診断（声が出ないとき）', () => import('./diag.js?v=66').then(m => m.showDiag()), 'wide sub')),
    h('div', { class: 'card' }, h('b', { text: '記録' }), slots,
      btn('記録を書き出す（コピー）', () => { const c = exportCode(); if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('コピーしました'), () => prompt('コピーしてください', c)); else prompt('コピーしてください', c); }, 'wide sub'),
      btn('記録を読み込む', async () => { const c = prompt('書き出した記録を貼り付けてください'); if (!c) return; if (importCode(c)) { toast('読み込みました'); setTimeout(() => location.reload(), 600); } else alertBox('読み込めませんでした'); }, 'wide sub'),
      btn('はじめからやり直す', async () => { if (await confirmBox('記録をすべて消して、はじめからにしますか？')) { reset(); location.reload(); } }, 'wide danger')),
    h('div', { class: 'card small', html: '<b>あそびかた</b><br>① マップでステージを選ぶ（📖 でレッスンを見返せる）<br>② 戦闘では、問題に正しく答えるとダメージ。間違えるとすぐ解説が出ます<br>③ 準備クエストの成績で、ボスに持ちこむ装備のランクが決まります<br>④ 学期末の「壁」は、正答率と力の合計が足りないと開きません。前のステージを周回して力を伸ばそう<br>⑤ ユニットの📘🧩ゲージが基準に届くと「制覇」。修行場では復習ラッシュやミニゲームもあそべます' }),
    h('div', { class: 'card small', html: 'iPhone では Safari の共有ボタン →「ホーム画面に追加」で、全画面のアプリとして遊べます。<br>ホーム画面のアプリとブラウザでは記録が別々なので、移すときは「書き出す／読み込む」を使ってください。' }));
  layer().innerHTML = ''; layer().className = 'map'; layer().append(h('div', { class: 'mwrapper' }, el), navBar('opt'));
}
