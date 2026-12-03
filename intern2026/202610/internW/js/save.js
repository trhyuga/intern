// ============================================================
//  記録（localStorage）。版 v を持ち、新しい項目は fresh() で補う
//  ・自動保存（ステージを終えるたび）＋手動の枠3つ＋書き出し・読み込み
// ============================================================
const KEY = 'thz_save_v1';
const APP = 'thz';

export function fresh() {
  return {
    v: 1,
    name: '',
    created: Date.now(),
    seenOpening: false,
    level: 1, xp: 0, coins: 0,
    // 5つの力。表示は 10＋pts（小数を切り捨て）
    pts: { VOC: 0, GRM: 0, LIS: 0, RDG: 0, EXP: 0 },
    nodes: {},          // ステージごとの記録 { clear, best(%), rank, plays, last(clock) }
    streak: { last: '', count: 0, best: 0 },   // 連続ログイン
    todayBonus: null,   // 今日の敵HP軽減 { date, hp }
    comeback: null,     // 復帰ボーナス { node, days, r }（次のユニットボスを楽にする）
    bondNew: [],        // 親密度が上がって、まだ聞いていない会話 [{id, lv}]
    bondSeen: {},       // 聞いた親密度イベント { 'eddy:1': true }
    spellSeen: 0,       // つづりの解禁を知らせた段階
    battleSave: null,   // ボス戦の途中保存（変身のたび・8問ごと）。ボス戦に入り直すと続きから再開できる
    gearLock: {},       // 準備クエストを受けたボス（ボス戦が終わるまで受け直せない）
    gear: {},           // ボスごとの準備のランク（S/A/B/C）。いちばん良かったもの
    items: { potion: 1, hint: 0 },
    mini: {},
    lessons: {},       // 見たレッスン
    daily: { d: '', ans: 0, ok: 0, win: 0, mini: 0, claimed: {} },   // デイリー任務
    conq: {},          // 制覇したユニット { unitId: 日時 }
    bond: {},           // 仲間の好感度
    mastery: {},        // 問題ごとの覚え具合 { b:箱, due:次に出す時刻(clock), ok, ng }
    tags: {},           // つまずきタグごとの成績 { ok, ng }
    words: {},          // 図鑑に載った単語
    clock: 0,           // ステージを1つ終えるたびに 1 進む（復習の時期の目安）
    log: { answered: 0, correct: 0, bestCombo: 0, wins: 0, bossWins: 0, playMs: 0 },
    settings: { bgm: 0.7, se: 0.9, battleBgmOff: false, ja: true, rate: 0.9, speak: true, wake: true, textSpeed: 1 },
  };
}

function merge(d) {
  const f = fresh();
  return { ...f, ...d, pts: { ...f.pts, ...(d.pts || {}) }, log: { ...f.log, ...(d.log || {}) }, items: { ...f.items, ...(d.items || {}) }, settings: { ...f.settings, ...(d.settings || {}) } };
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && d.v === 1) return merge(d); } catch (e) { }
  return fresh();
}
export let S = load();
export const hasSave = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
// 記録は大きい（問題ごとの習熟）ので、1問ごとに書くと iPhone では数十ミリ秒かかって操作がもたつく。書き込みはまとめて、少しあとにする。画面を離れる・閉じるときは必ず書く
let dirty = false, timer = 0;
export function flush() { if (!dirty) return true; dirty = false; clearTimeout(timer); timer = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
export function save() { dirty = true; if (!timer) timer = setTimeout(flush, 2500); return true; }
try { addEventListener('pagehide', flush); addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); } catch (e) { }
export function reset() { const st = S.settings; S = fresh(); S.settings = st; save(); flush(); return S; }

// ---------- 手動の枠 ----------
export const SLOTS = 3;
const slotKey = n => KEY + '_slot' + n;
export function slotData(n) { try { const d = JSON.parse(localStorage.getItem(slotKey(n)) || 'null'); return d && d.profile && d.profile.v === 1 ? d : null; } catch (e) { return null; } }
export function saveSlot(n) { try { localStorage.setItem(slotKey(n), JSON.stringify({ profile: S, date: Date.now() })); return true; } catch (e) { return false; } }
export function loadSlot(n) { const d = slotData(n); if (!d) return false; const st = S.settings; S = merge(d.profile); S.settings = st; save(); flush(); return true; }

// ---------- 書き出し・読み込み（ホーム画面のアプリとブラウザでは記録が別々なので） ----------
export function exportCode() { return 'THZ1:' + btoa(unescape(encodeURIComponent(JSON.stringify({ app: APP, profile: S })))); }
export function importCode(code) {
  try {
    const t = String(code || '').trim(); if (!t.startsWith('THZ1:')) return false;
    const d = JSON.parse(decodeURIComponent(escape(atob(t.slice(5)))));
    if (!d || d.app !== APP || !d.profile || d.profile.v !== 1) return false;
    const st = S.settings; S = merge(d.profile); S.settings = st; save(); flush(); return true;
  } catch (e) { return false; }
}

// ---------- 力とレベル ----------
export const STATS = ['VOC', 'GRM', 'LIS', 'RDG', 'EXP'];
export const STAT_INFO = {
  VOC: { ja: '語彙力', short: '語彙', icon: '📘', role: 'こうげき力', color: '#ff7a59' },
  GRM: { ja: '文法力', short: '文法', icon: '🧩', role: 'まもり', color: '#4f8cff' },
  LIS: { ja: '聞く力', short: 'リスニング', icon: '🎧', role: 'かわす力', color: '#2ec4a6' },
  RDG: { ja: '読む力', short: 'リーディング', icon: '📜', role: 'スキルの威力', color: '#b06cff' },
  EXP: { ja: '表現力', short: '表現', icon: '💬', role: '必殺ゲージ', color: '#ffb627' },
};
export const stat = k => 10 + (S.pts[k] || 0);
export const fmt = v => (Math.floor(v * 10) / 10).toFixed(1);
export const statSum = () => Math.floor(STATS.reduce((a, k) => a + stat(k), 0));
export const xpNeed = lv => 40 + lv * 25;
export const maxHP = () => 60 + S.level * 8 + Math.floor(stat('GRM') * 1.5);
export function addXP(n) {
  S.xp += n; let up = 0;
  while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; up++; }
  return up;
}
// 力を伸ばす。周回でも恒久的に伸びる。苦手を克服したときは大きく
export function grow(k, amt) { S.pts[k] = Math.round(((S.pts[k] || 0) + amt) * 100) / 100; }

// ---------- デイリー任務（日付が変わると進み具合がリセット） ----------
export const DAILY = [
  { id: 'ans', icon: '📝', name: '問題に20問こたえる', key: 'ans', need: 20, coins: 30 },
  { id: 'ok', icon: '🎯', name: '15問せいかいする', key: 'ok', need: 15, coins: 30 },
  { id: 'win', icon: '⚔️', name: '戦闘に3回勝つ', key: 'win', need: 3, coins: 40 },
  { id: 'mini', icon: '🏋️', name: '修行場のゲームを1回あそぶ', key: 'mini', need: 1, coins: 40 },
];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function daily() { if (!S.daily || S.daily.d !== today()) S.daily = { d: today(), ans: 0, ok: 0, win: 0, mini: 0, claimed: {} }; return S.daily; }
export function dailyAdd(key, n = 1) { daily()[key] += n; }
