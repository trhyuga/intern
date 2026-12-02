// ============================================================
//  画面の手前（DOM）の道具：画面の入れ替え、ボタン、お知らせ、確認、吹き出し
// ============================================================
import { sfx } from './audio.js?v=15';
import { esc } from './core.js?v=15';
import { charSprite, FACE_Y } from './art.js?v=15';

export const $ = s => document.querySelector(s);
export const layer = () => $('#layer');
export const hud = () => $('#hud');

export function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  kids.flat().forEach(k => { if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k)); });
  return e;
}
// ボタン（押すと音）
export function btn(label, fn, cls = '') {
  const b = h('button', { class: 'btn ' + cls, html: label });
  b.addEventListener('click', e => { if (b.disabled) return; sfx('tap'); fn && fn(e); });
  return b;
}
export function clear() { layer().innerHTML = ''; hud().innerHTML = ''; layer().className = ''; }
export function show(el, cls = '') { const L = layer(); L.innerHTML = ''; L.className = cls; L.append(el); return el; }

let toastT = null;
export function toast(msg, ms = 1800) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// モーダル（中身の要素を渡す）。閉じると resolve
export function modal(content, { cls = '', closable = false } = {}) {
  return new Promise(res => {
    const m = $('#modal');
    const box = h('div', { class: 'mbox ' + cls });
    box.append(content);
    const wrap = h('div', { class: 'mwrap' }, box);
    if (closable) wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    m.append(wrap); requestAnimationFrame(() => wrap.classList.add('show'));
    function close(v) { wrap.classList.remove('show'); setTimeout(() => wrap.remove(), 200); res(v); }
    box.close = close;
  });
}
export function confirmBox(msg, ok = 'はい', ng = 'いいえ') {
  let box;
  const el = h('div', {}, h('div', { class: 'mmsg', html: msg }), h('div', { class: 'row' }, btn(ng, () => box.close(false), 'sub'), btn(ok, () => box.close(true))));
  const p = modal(el); box = el.parentElement; return p;
}
export function alertBox(msg, ok = 'OK') {
  let box; const el = h('div', {}, h('div', { class: 'mmsg', html: msg }), btn(ok, () => box.close(true)));
  const p = modal(el); box = el.parentElement; return p;
}
// 人物の顔（小さな画像）
export function face(id, expr = 'normal', size = 120) {
  const s = size * 2;
  const sp = charSprite(id, expr, Math.round(s * 3.6));
  const cv = document.createElement('canvas'); cv.width = s; cv.height = s;
  const c = cv.getContext('2d'); c.drawImage(sp, (s - sp.width) / 2, s * 0.56 - sp.height * FACE_Y);
  cv.className = 'face'; cv.style.width = size + 'px'; cv.style.height = size + 'px';
  return cv;
}
// 文字を少しずつ出す。タップで最後まで
export function typeText(el, text, speed = 1) {
  return new Promise(res => {
    el.innerHTML = ''; let i = 0; let done = false;
    const chars = Array.from(text);
    const finish = () => { if (done) return; done = true; el.innerHTML = esc(text).replace(/\n/g, '<br>'); clearInterval(iv); res(); };
    const iv = setInterval(() => {
      i += 1; if (i % 3 === 0) sfx('blip');
      el.innerHTML = esc(chars.slice(0, i).join('')).replace(/\n/g, '<br>');
      if (i >= chars.length) finish();
    }, 22 / speed);
    el._finish = finish;
  });
}
// 英文の中の ___ を見やすく
export const blanks = s => esc(s).replace(/_{2,}/g, '<span class="blank">　　　</span>');
