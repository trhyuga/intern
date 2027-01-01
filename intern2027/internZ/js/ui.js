/* 画面づくりの部品と、この端末だけに残す記録 */
import { GAMES } from './games/index.js';
export const $ = (s) => document.querySelector(s);
/* 文字は必ず textContent で入れる（相手の名前に何が書かれていても安全） */
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'style') { for (const [a, b] of Object.entries(v)) a[0] === '-' ? e.style.setProperty(a, b) : (e.style[a] = b); } else if (k in e) e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
export const txt = (tag, textContent, className = '') => el(tag, { textContent, className });
export const store = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 無視 */ } } };
/* 途中で画面が消えても戻れるように、いまの部屋の控えをこの端末に残す（6時間まで） */
export const last = {
  get() { try { const v = JSON.parse(localStorage.getItem('ykm-last') || 'null'); return v && v.R && Array.isArray(v.R.seats) && Date.now() - v.t < 6 * 3600e3 ? v : null; } catch (e) { return null; } },
  set(v) { try { localStorage.setItem('ykm-last', JSON.stringify({ t: Date.now(), ...v })); sessionStorage.setItem('ykm-in', '1'); } catch (e) { /* 保存できない設定でも動かす */ } },
  clear() { try { localStorage.removeItem('ykm-last'); sessionStorage.removeItem('ykm-in'); } catch (e) { /* 無視 */ } },
  get here() { try { return sessionStorage.getItem('ykm-in') === '1'; } catch (e) { return false; } },      // このタブで遊んでいた
};
export const session = { get(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* 無視 */ } } };
export const cleanName = (s) => Array.from(String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').trim()).slice(0, 8).join('');
export function setText(e, t) { if (e.textContent !== t) { e.textContent = t; return true; } return false; }
export function kick(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
let to = 0, queue = [];
export function toast(t) { queue.push(t); if (!to) next(); }
/* 選んでいる最中や大きな演出には重ねず、終わるまで待つ */
const busy = () => !!document.querySelector('#screen .rep, #screen .timer, #over:not([hidden])');
function next() { if (queue.length && busy()) { to = setTimeout(next, 500); return; } const e = $('#toast'), t = queue.shift(); if (!t) { to = 0; return; } e.textContent = t; e.classList.add('on'); const t0 = performance.now(), watch = () => { const b = busy(), past = performance.now() - t0; if (b && past < 1600) queue.unshift(t); if (b || past > 2600) { e.classList.remove('on'); to = setTimeout(next, 450); } else to = setTimeout(watch, 120); }; to = setTimeout(watch, 120); }

/* ── 湯の記録帳 ── この端末の中だけに保存する */
const KEY = 'ykm-record-1';
export const rec = (() => { let r = {}; try { r = JSON.parse(store.get(KEY) || '{}') || {}; } catch (e) { /* 壊れていたら新しく */ } return { play: 0, win: 0, champ: 0, best: {}, won: {}, got: {}, ...r }; })();
export const STICKERS = [['first', '一番風呂', 'ミニゲームで1回勝つ', '壱'], ['ten', '常連さん', 'ミニゲームを10回遊ぶ', '常'], ['fifty', '番台の顔', 'ミニゲームを50回遊ぶ', '番'], ['ten10', '体内時計', 'ぴったり10秒で、ずれ0.05秒以内', '刻'], ['rapid', '連打の鬼', 'れんだ湯わかしで80回', '連'], ['duck', 'アヒル博士', 'アヒルなんわ？で全問正解', '鳥'], ['solo', '大横綱', '1対3の1人役で勝つ', '綱'], ['five', '五湯制覇', 'すごろくで はんこを5つ集める', '湯'], ['king', '湯めぐり王', 'すごろくで優勝する', '王'], ['two', 'はだかの付き合い', '2人以上の人間で遊ぶ', '友'], ['four', '満員御礼', '4人そろって遊ぶ', '満'], ['all', '銭湯マスター', '全部のミニゲームで1回以上勝つ', '極']];
const BEST = { stop: ['ぴったり10秒のずれ', -1, '秒'], mash: ['れんだ湯わかし', 1, '回'], coins: ['小銭ひろい', 1, '枚'], count: ['アヒルなんわ？', 1, '点'], daruma: ['番台アヒル', -1, '秒'] };
export const bestLines = () => Object.entries(BEST).filter(([k]) => rec.best[k] !== undefined).map(([k, [n, , u]]) => [n, rec.best[k] + u]);
const save = () => store.set(KEY, JSON.stringify(rec));
function give(k) { if (rec.got[k]) return; rec.got[k] = 1; const s = STICKERS.find((x) => x[0] === k); toast(`記録帳にはんこ！「${s[1]}」\n${s[2]}`); }
/* ミニゲームが終わるたびに1回呼ぶ。best: 比べる数字（無ければ null） */
export function logGame(id, rank, draw, pts, solo, humans) {
  rec.play++; const win = rank === 1 && !draw; if (win) { rec.win++; rec.won[id] = 1; give('first'); if (solo) give('solo'); }
  let v = null; if (id === 'stop' && pts) v = Math.round(Math.abs(pts - 10) * 100) / 100; else if (id === 'daruma') v = pts || null; else if (BEST[id]) v = pts;
  let news = false; if (v !== null && BEST[id] && (rec.best[id] === undefined || (v - rec.best[id]) * BEST[id][1] > 0)) { news = rec.best[id] !== undefined; rec.best[id] = v; if (news) toast(`自己ベスト更新！ ${BEST[id][0]} ${v}${BEST[id][2]}`); }
  if (id === 'stop' && v !== null && v <= 0.05) give('ten10'); if (id === 'mash' && pts >= 80) give('rapid'); if (id === 'count' && pts >= 33) give('duck'); if (rec.play >= 10) give('ten'); if (rec.play >= 50) give('fifty'); if (humans >= 2) give('two'); if (humans >= 4) give('four'); if (GAMES.every((g) => rec.won[g.info.id])) give('all'); save();
}
export function logFinal(board, rank, stamps) { if (rank === 1) { rec.champ++; if (board) give('king'); } if (board && stamps >= 5) give('five'); save(); }
