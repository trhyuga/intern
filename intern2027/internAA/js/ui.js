/* 画面づくりの部品。文字は必ず textContent で入れる（相手の名前に何が書かれていても安全） */
export const $ = (s) => document.querySelector(s);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'style') { for (const [a, b] of Object.entries(v)) a[0] === '-' ? e.style.setProperty(a, b) : (e.style[a] = b); } else if (k in e) e[k] = v; else e.setAttribute(k, v); }
  e.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
export const txt = (tag, textContent, className = '') => el(tag, { textContent, className });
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
