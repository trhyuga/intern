/* 画面づくりの部品。文字は必ず textContent で入れる（相手の名前に何が書かれていても安全） */
export const $ = (s) => document.querySelector(s);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'style') { for (const [a, b] of Object.entries(v)) a[0] === '-' ? e.style.setProperty(a, b) : (e.style[a] = b); } else if (k in e) e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false).flatMap((x) => (typeof x === 'string' ? soft(x) : x))); return e;
}
/* 文節の切れ目。ブラウザの辞書で単語に分け、助詞や語尾は前の語につける。辞書がなければ句読点で分ける */
const cutter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
const TAIL = /^(?:です|でした|でしょう|ます|ました|ません|ましょう|ください|だけ|くらい|ぐらい|ながら|から|まで|ので|のに|なら|ならば|より|ほど|など|って|という|ない|なかった|たい|たち|さん|ように|ような|ている|ていた)/;
export function phrases(s) {
  const out = []; for (const w of cutter ? [...cutter.segment(s)].map((x) => x.segment) : s.split(/(?<=[、。！？」』）])/)) {
    const p = out[out.length - 1]; if (p === undefined) { out.push(w); continue; }
    const shut = /^[、。！？…ー」』）】：・,.!?)%\s]/.test(w), kana = /^[ぁ-ん]/.test(w), kanji = /^[一-龠々]/.test(w);
    const fresh = shut || /[「『（【]$/.test(p) || (w === '人' && /[ぁ-ん]$/.test(p)) || (kana && /[」』）]$/.test(p) && (w.length < 3 || TAIL.test(w))) ? false : /[、。！？」』）】\s]$/.test(p) || /^[「『（【]/.test(w) ? true : kana ? w.length > 2 && !TAIL.test(w) && /[はがをにでともへの]$/.test(p) : !(kanji && /[一-龠々0-9０-９]$/.test(p)) && !(/^[ァ-ヶー]/.test(w) && /[ァ-ヶー]$/.test(p)) && !(/^[0-9A-Za-zァ-ヶ]/.test(w) && /[0-9.]$/.test(p)) && !(/^[0-9A-Za-z]/.test(w) && /[A-Za-z]$/.test(p)) && !/^[おご]$/.test(p);
    if (fresh) out.push(w); else out[out.length - 1] += w;
  } return out;
}
/* 文節で折り返す指定（auto-phrase）が効かないブラウザでは、切れ目に「ここで改行してよい」印を入れる */
const byHand = typeof CSS !== 'undefined' && !CSS.supports('word-break', 'auto-phrase'); if (byHand) document.documentElement.classList.add('byhand');
const soft = (s) => (byHand && s.length > 4 ? phrases(s).flatMap((w, i) => (i ? [document.createElement('wbr'), w] : [w])) : [s]);
export const txt = (tag, text, className = '') => el(tag, { className }, text === null || text === undefined ? '' : String(text));
export const img = (src, className = '', alt = '') => el('img', { src, className, alt, draggable: false });
export const cleanName = (s) => Array.from(String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').trim()).slice(0, 8).join('');
/* この端末に残すのは、名前・役割・音の設定と、同じ席に戻るための合言葉だけ。答えは残さない */
const box = (s) => ({ get(k) { try { return JSON.parse(s().getItem('jinsei-' + k)); } catch (e) { return null; } }, set(k, v) { try { v === null ? s().removeItem('jinsei-' + k) : s().setItem('jinsei-' + k, JSON.stringify(v)); } catch (e) { /* 保存できない設定でも動かす */ } } });
export const store = box(() => localStorage), session = box(() => sessionStorage);
export const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
/* 合言葉そのものは部屋の人に配らず、もとに戻せない印だけを配る */
export async function mark(t) { if (!crypto.subtle) { let a = 5381, b = 52711; for (const c of t) { a = Math.imul(a, 33) ^ c.charCodeAt(0); b = Math.imul(b, 31) ^ c.charCodeAt(0); } return 'x' + (a >>> 0).toString(16) + (b >>> 0).toString(16); } const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('jinsei:' + t))); return Array.from(d.slice(0, 10), (b) => b.toString(16).padStart(2, '0')).join(''); }
let to = 0;
export function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(to); to = setTimeout(() => e.classList.remove('on'), 2800); }
