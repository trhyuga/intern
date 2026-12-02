// ============================================================
//  問題を出して答えを受け取る（回答の形式ごとの画面）
//  ask(host, q, opt) → Promise<{ ok, tag, ms, picked }>
//  形式：choice / listen / reply / order / spell / tf / match / fixit / fill / read
//  間違えたときの解説は explain()（すぐに出して理解をうながす）
// ============================================================
import { h, btn, blanks, face, modal } from './ui.js?v=37';
import { esc, shuffle, sleep, vibrate } from './core.js?v=37';
import { sfx } from './audio.js?v=37';
import { speak, idle } from './speech.js?v=37';
import { EXPL } from './data/explain.js?v=37';
import { CHARS } from './data/chars.js?v=37';
import { S } from './save.js?v=37';

// 正しい答えの英文（解説や読み上げに使う）
export function answerText(q) {
  switch (q.t) {
    case 'choice': return q.q && /_{2,}/.test(q.q) ? q.q.replace(/_{2,}/, q.o[q.a]) : q.o[q.a];
    case 'listen': return q.say;
    case 'reply': return q.o[q.a];
    case 'order': return q.w.join(' ') + (q.end || '.');
    case 'spell': return q.w;
    case 'tf': return q.a ? q.s : q.fix;
    case 'fixit': return q.w.map((w, i) => i === q.bad ? q.fix : w).filter(w => w !== '').join(' ') + (q.end || '.');
    case 'fill': return q.q.replace(/_{2,}/, q.a[0]);
    case 'read': return q.sub.o[q.sub.a];
    case 'match': return q.pairs.map(p => p[0] + ' = ' + p[1]).join(' / ');
  }
  return '';
}
// 英語として読み上げてよい答えか
const speakable = q => !['match'].includes(q.t) && !(q.t === 'choice' && q.mode === 'e2j') && !(q.t === 'read');
// その問題で伸びる力
export function statOf(q) {
  if (q.st) return q.st;
  return { choice: q.mode ? 'VOC' : 'GRM', listen: 'LIS', reply: 'EXP', order: 'EXP', spell: 'VOC', tf: 'GRM', match: 'VOC', fixit: 'GRM', fill: 'GRM', read: 'RDG' }[q.t] || 'GRM';
}

// 選択肢の並びを毎回入れかえる（正解の位置と、誤答に付いたタグを付けかえる）
function shuffled(q) {
  const mix = (o, a, x) => { const idx = shuffle(o.map((_, i) => i)); return { o: idx.map(i => o[i]), a: idx.indexOf(a), x: x ? Object.fromEntries(idx.map((oi, ni) => [ni, x[oi]]).filter(e => e[1])) : x }; };
  if (q.t === 'read') return { ...q, sub: { ...q.sub, ...mix(q.sub.o, q.sub.a, q.sub.x) } };
  if (q.o && typeof q.a === 'number') return { ...q, ...mix(q.o, q.a, q.x) };
  return q;
}
// 問題の種類ごとの英語の指示（問題を読み上げる前に、まず指示を読む）
const INSTR = { listen: 'Listen.', reply: 'Respond.', order: 'Build the sentence.', spell: 'Spell it.', tf: 'True or false?', match: 'Match them.', fixit: 'Pick the wrong word.', fill: 'Type the missing word.', read: 'Read, and answer.' };
function instrOf(q) { return q.t === 'choice' ? (q.mode === 'e2j' ? 'What does it mean?' : q.mode === 'j2e' ? 'In English?' : q.mode === 'irr' ? 'Choose the past form.' : 'Fill in the blank.') : INSTR[q.t]; }
// 指示を読んでから、本文を読む（text が無ければ指示だけ）
function announce(q, text, opt = {}) {
  if (opt.autoSpeak === false) return;
  const i = instrOf(q); if (i) speak(i, { who: 'narr', rate: 1.0 });
  if (text) speak(text, opt.who ? { who: opt.who } : undefined);
}
export function ask(host, q0, opt = {}) {
  const q = shuffled(q0);
  if (window.__THZ_DEBUG) { window.__THZ_Q = q; window.__THZ_N = (window.__THZ_N || 0) + 1; }
  return new Promise(resolve => {
    const t0 = performance.now();
    let done = false;
    const finish = (ok, picked, tag) => {
      if (done) return; done = true;
      resolve({ ok, picked, tag: ok ? (q.g || '') : (tag || q.g || 'word'), ms: performance.now() - t0 });
    };
    host.innerHTML = '';
    const box = h('div', { class: 'quiz q-' + q.t });
    host.append(box);
    const R = RENDER[q.t] || RENDER.choice;
    R(box, q, finish, opt);
  });
}

// ---------- 形式ごとの描き方 ----------
function choices(box, list, onPick, opt) {
  const wrap = h('div', { class: 'choices' + (list.some(s => s.length > 18) ? ' long' : '') });
  const bs = list.map((s, i) => { const b = h('button', { class: 'choice', html: esc(s) }); b.onclick = () => { if (wrap.dataset.lock) return; wrap.dataset.lock = 1; onPick(i, b, bs); }; wrap.append(b); return b; });
  box.append(wrap);
  return bs;
}
function hintBtn(box, bs, correct, opt) {
  if (!opt.hints || opt.hints.n <= 0 || bs.length < 3) return;
  const b = h('button', { class: 'hint', html: `💡 ヒント（のこり ${opt.hints.n}）` });
  b.onclick = () => {
    if (opt.hints.n <= 0) return; opt.hints.n--; sfx('select');
    const wrong = shuffle(bs.map((x, i) => i).filter(i => i !== correct)).slice(0, bs.length - 2);
    wrong.forEach(i => { bs[i].disabled = true; bs[i].classList.add('gone'); });
    b.remove(); opt.onHint && opt.onHint();
  };
  // 画面に収まらなくても見逃さないように、ヒントは問題の見出し（いちばん上）の右に置く
  const lab = box.querySelector('.qlabel'); (lab || box).append(b);
}
function mark(bs, i, a) { bs.forEach((b, k) => { b.disabled = true; if (k === a) b.classList.add('ok'); else if (k === i) b.classList.add('ng'); }); }
function prompt(box, label, main, sub) {
  box.append(h('div', { class: 'qlabel', html: label }));
  if (main) box.append(h('div', { class: 'qmain', html: main }));
  if (sub && S.settings.ja) box.append(h('div', { class: 'qsub', html: esc(sub) }));
}
function sayBtn(text, cls = '', who) { const b = h('button', { class: 'say ' + cls, html: '🔊' }); b.onclick = () => speak(text, { force: true, interrupt: true, who }); return b; }

const RENDER = {
  choice(box, q, fin, opt) {
    const label = q.p || (q.mode === 'e2j' ? 'What does it mean? ／ 意味は？' : q.mode === 'j2e' ? 'In English? ／ 英語では？' : 'Fill in the blank ／ 空らんを埋めろ');
    const main = h('div', { class: 'qmain', html: blanks(q.q) });
    box.append(h('div', { class: 'qlabel', html: label }));
    if (q.mode !== 'j2e') main.append(sayBtn(q.q));
    box.append(main);
    if (q.ja && S.settings.ja) box.append(h('div', { class: 'qsub', html: esc(q.ja) }));
    announce(q, q.mode !== 'j2e' ? q.q : '', opt);
    const bs = choices(box, q.o, (i, b, bs) => { mark(bs, i, q.a); fin(i === q.a, i, q.x && q.x[i]); }, opt);
    hintBtn(box, bs, q.a, opt);
  },
  listen(box, q, fin, opt) {
    box.append(h('div', { class: 'qlabel', html: q.p || '🎧 Listen ／ 聞き取れ' }));
    const big = h('button', { class: 'bigsay', html: '🔊<small>もう一度</small>' }); big.onclick = () => speak(q.say, { force: true, interrupt: true });
    box.append(big);
    announce(q, q.say, opt);
    const bs = choices(box, q.o, (i, b, bs) => { mark(bs, i, q.a); fin(i === q.a, i, q.x && q.x[i]); }, opt);
    hintBtn(box, bs, q.a, opt);
  },
  reply(box, q, fin, opt) {
    const c = CHARS[q.who] || CHARS.chen;
    const bub = h('div', { class: 'bubble' }, face(q.who || 'chen', q.expr || 'normal', 56), h('div', { class: 'btext' }, h('b', { text: c.name }), h('div', { class: 'en', html: esc(q.line) }), (q.lineJa && S.settings.ja) ? h('div', { class: 'ja', text: q.lineJa }) : null), sayBtn(q.line, 'mini', q.who));
    box.append(h('div', { class: 'qlabel', html: q.p || '💬 Respond ／ 応答せよ' }), bub);
    announce(q, q.line, { ...opt, who: q.who });
    const bs = choices(box, q.o, (i, b, bs) => { mark(bs, i, q.a); fin(i === q.a, i, q.x && q.x[i]); }, opt);
    hintBtn(box, bs, q.a, opt);
  },
  order(box, q, fin, opt) {
    announce(q, '', opt);
    prompt(box, q.p || '🧩 Build the sentence ／ 構文を組み上げろ', null, q.ja);
    const ans = h('div', { class: 'tiles ans' }), pool = h('div', { class: 'tiles pool' });
    const picked = [];
    const words = q.w.map((w, i) => ({ w, i }));
    let order = shuffle(words); if (order.every((o, k) => o.i === k) && order.length > 1) order = order.slice(1).concat(order[0]);
    const go = h('button', { class: 'go', html: 'けってい', disabled: true });
    const draw = () => {
      ans.innerHTML = ''; picked.forEach((o, k) => { const b = h('button', { class: 'tile in', text: o.w }); b.onclick = () => { picked.splice(k, 1); sfx('tap'); draw(); }; ans.append(b); });
      ans.append(h('span', { class: 'endmark', text: q.end || '.' }));
      [...pool.children].forEach(b => b.classList.toggle('used', picked.some(p => p.i === +b.dataset.i)));
      go.disabled = picked.length !== q.w.length;
    };
    order.forEach(o => { const b = h('button', { class: 'tile', text: o.w, 'data-i': o.i }); b.onclick = () => { if (picked.some(p => p.i === o.i)) return; picked.push(o); sfx('tap'); draw(); }; pool.append(b); });
    go.onclick = () => {
      const built = picked.map(p => p.w).join(' ');
      const ok = built === q.w.join(' ');
      go.disabled = true; [...pool.children, ...ans.children].forEach(b => b.disabled = true);
      ans.classList.add(ok ? 'ok' : 'ng');
      fin(ok, built, q.x);
    };
    box.append(ans, pool, go); draw();
  },
  spell(box, q, fin, opt) {
    announce(q, '', opt);
    prompt(box, q.p || '✍️ Spell it ／ つづりを刻め', `<span class="spj">${esc(q.ja)}</span>`, null);
    const slots = h('div', { class: 'slots' });
    const letters = q.w.split('');
    const decoy = 'aeioustrnlm'.split('').filter(x => !letters.includes(x));
    const pool = h('div', { class: 'tiles pool letters' });
    const picked = [];
    const all = shuffle(letters.map((l, i) => ({ l, i })).concat(shuffle(decoy).slice(0, Math.min(3, Math.max(1, 8 - letters.length))).map((l, k) => ({ l, i: 100 + k }))));
    const draw = () => {
      slots.innerHTML = '';
      letters.forEach((l, k) => slots.append(h('span', { class: 'slot' + (picked[k] ? ' on' : ''), text: picked[k] ? picked[k].l : '' })));
      [...pool.children].forEach(b => b.classList.toggle('used', picked.some(p => p.i === +b.dataset.i)));
      if (picked.length === letters.length) {
        const word = picked.map(p => p.l).join(''); const ok = word === q.w;
        [...pool.children].forEach(b => b.disabled = true); back.disabled = true;
        slots.classList.add(ok ? 'ok' : 'ng'); fin(ok, word, q.x);
      }
    };
    all.forEach(o => { const b = h('button', { class: 'tile', text: o.l, 'data-i': o.i }); b.onclick = () => { if (picked.some(p => p.i === o.i)) return; picked.push(o); sfx('tap'); draw(); }; pool.append(b); });
    const back = h('button', { class: 'tile back', html: '⌫' }); back.onclick = () => { picked.pop(); sfx('tap'); draw(); };
    box.append(slots, pool, h('div', { class: 'row' }, back, sayBtn(q.w))); draw();
  },
  tf(box, q, fin, opt) {
    prompt(box, q.p || '⭕❌ True or false? ／ この英文は正しいか', blanks(q.s), q.ja);
    box.querySelector('.qmain').append(sayBtn(q.s)); announce(q, q.s, opt);
    const row = h('div', { class: 'tfrow' });
    const mk = (v, l) => { const b = h('button', { class: 'choice tf', html: l }); b.onclick = () => { [...row.children].forEach(x => x.disabled = true); const ok = v === q.a; b.classList.add(ok ? 'ok' : 'ng'); if (!ok) [...row.children].find(x => x !== b).classList.add('ok'); fin(ok, v, q.x); }; return b; };
    row.append(mk(true, '⭕ 正しい'), mk(false, '❌ まちがい'));
    box.append(row);
  },
  match(box, q, fin, opt) {
    announce(q, '', opt);
    prompt(box, q.p || '🔗 Match them ／ 対応をつなげ', null, null);
    const L = h('div', { class: 'mcol' }), Rr = h('div', { class: 'mcol' });
    const pairs = q.pairs.map((p, i) => ({ en: p[0], ja: p[1], i }));
    let sel = null, miss = 0, left = pairs.length;
    const lb = shuffle(pairs).map(p => { const b = h('button', { class: 'mitem', text: p.en }); b.onclick = () => { if (b.disabled) return; lb.forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = p; sfx('tap'); speak(p.en, { interrupt: true }); }; b._p = p; L.append(b); return b; });
    const rb = shuffle(pairs).map(p => { const b = h('button', { class: 'mitem', text: p.ja }); b.onclick = () => {
      if (!sel || b.disabled) return;
      if (sel.i === p.i) { sfx('combo', pairs.length - left + 1); b.disabled = true; b.classList.add('ok'); const l = lb.find(x => x._p === sel); l.disabled = true; l.classList.add('ok'); l.classList.remove('sel'); sel = null; left--; if (!left) fin(miss === 0, miss, q.x); }
      else { miss++; sfx('ng'); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 400); }
    }; Rr.append(b); return b; });
    box.append(h('div', { class: 'mgrid' }, L, Rr));
  },
  fixit(box, q, fin, opt) {
    announce(q, '', opt);
    prompt(box, q.p || '🔍 Pick the wrong word ／ 間違った単語を選べ', null, q.ja);
    const row = h('div', { class: 'fixrow' });
    const ws = q.w.map((w, i) => { const b = h('button', { class: 'fword', text: w }); b.onclick = () => { ws.forEach(x => x.disabled = true); const ok = i === q.bad; b.classList.add(ok ? 'ok' : 'ng'); if (!ok) ws[q.bad].classList.add('ok'); fin(ok, i, q.x); }; row.append(b); return b; });
    row.append(h('span', { class: 'endmark', text: q.end || '.' }));
    box.append(row);
  },
  fill(box, q, fin, opt) {
    prompt(box, q.p || '⌨️ Type the missing word ／ 空らんに入る語を入力', blanks(q.q), q.ja);
    announce(q, q.q, opt);
    const inp = h('input', { class: 'fillin', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: q.hint || '' });
    const go = h('button', { class: 'go', html: 'けってい' });
    const check = () => { const v = inp.value.trim().toLowerCase().replace(/’/g, "'"); if (!v) return; inp.disabled = true; go.disabled = true; const ok = q.a.some(a => a.toLowerCase() === v); inp.classList.add(ok ? 'ok' : 'ng'); fin(ok, v, q.x); };
    go.onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') check(); };
    box.append(inp, go); setTimeout(() => inp.focus(), 100);
  },
  read(box, q, fin, opt) {
    box.append(h('div', { class: 'qlabel', html: q.p || '📜 Read ／ 読み解け' }));
    const pass = h('div', { class: 'passage', html: esc(q.text).replace(/\n/g, '<br>') }); pass.append(sayBtn(q.text, 'mini'));
    box.append(pass);
    box.append(h('div', { class: 'qmain small', html: esc(q.sub.q) }));
    announce(q, q.sub.q, opt);
    const bs = choices(box, q.sub.o, (i, b, bs) => { mark(bs, i, q.sub.a); fin(i === q.sub.a, i, q.sub.x && q.sub.x[i]); }, opt);
    hintBtn(box, bs, q.sub.a, opt);
  },
};

// ---------- 正解・不正解のあと ----------
// 正解：答えの英文を読み上げる（短く）。不正解：解説をすぐに出す
export function afterCorrect(q) { if (speakable(q)) return new Promise(r => setTimeout(() => r(speak(answerText(q))), 380)); return Promise.resolve(); }

export function explain(q, res) {
  const tag = res.tag || q.g || 'word';
  const E = EXPL[tag] || EXPL[q.g] || EXPL.word;
  const who = E.who || 'chen';
  const ans = answerText(q);
  const wrap = h('div', { class: 'explain' });
  const head = h('div', { class: 'exhead' }, face(who, 'think', 72), h('div', {}, h('div', { class: 'exwho', text: (CHARS[who] || CHARS.chen).name + (who === 'chen' ? '「Again.」' : '') }), h('div', { class: 'ext', text: E.t })));
  wrap.append(head);
  const ansRow = h('div', { class: 'exans' }, h('span', { class: 'exk', text: '正解' }), h('span', { class: 'exv', html: esc(ans) }));
  if (speakable(q)) ansRow.append(sayBtn(ans, 'mini'));
  wrap.append(ansRow);
  if (q.ja && q.t !== 'spell') wrap.append(h('div', { class: 'exja', text: '（' + q.ja + '）' }));
  if (q.e) wrap.append(h('div', { class: 'exnote', html: '📝 ' + esc(q.e) }));
  if (E.ex) wrap.append(h('div', { class: 'exex', html: '例：' + esc(E.ex) }));
  let box;
  wrap.append(btn('わかった！', () => box.close(), 'wide'));
  const p = modal(wrap, { cls: 'exbox' }); box = wrap.parentElement;
  if (speakable(q)) setTimeout(() => speak(ans), 350);
  return p;
}
export { speakable };
