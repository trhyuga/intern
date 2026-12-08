// ============================================================
//  問題を出して答えを受け取る（回答の形式ごとの画面）
//  ask(host, q, opt) → Promise<{ ok, tag, ms, picked }>
//  形式：choice / listen / reply / order / spell / tf / match / fixit / fill / read
//  間違えたときの解説は explain()（すぐに出して理解をうながす）
// ============================================================
import { h, btn, blanks, face, modal } from './ui.js?v=67';
import { esc, qa, shuffle, sleep, vibrate } from './core.js?v=67';
import { sfx } from './audio.js?v=67';
import { speak, idle, stopSpeak } from './speech.js?v=67';
import { EXPL } from './data/explain.js?v=67';
import { CHARS } from './data/chars.js?v=67';
import { S } from './save.js?v=67';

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
  if (text) speak(text, opt.who ? { who: opt.who, lead: 220 } : { lead: 220 });   // 指示のあとの本文は、短めの間でつなぐ
}
export function ask(host, q0, opt = {}) {
  const q = shuffled(q0);
  if (window.__THZ_DEBUG) { window.__THZ_Q = q; window.__THZ_N = (window.__THZ_N || 0) + 1; }
  return new Promise(resolve => {
    const t0 = performance.now();
    let done = false;
    const finish = (ok, picked, tag) => {
      if (done) return; done = true;
      stopSpeak();   // 答えたら、読み上げ待ちの残りは捨てる（サクサク答える人を、読み上げが待たせない）
      resolve({ ok, picked, shown: q, tag: ok ? (q.g || '') : (tag || q.g || 'word'), ms: performance.now() - t0 });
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
// ---------- ヒント：問題の種類と文法に合わせて、いろいろな出し方をする ----------
//  1回押すごとに1回ぶん使い、次の順に出る：📌 文法の要点 → 🧭 使い方・置く位置（前置詞・冠詞・形容詞など）／💡 例 → 🏷 品詞（単語）→ 問題の種類ごとの手助け
//  （選択式＝選択肢を2つ消す、並べ替え＝次の語、つづり・入力＝次の文字、誤りさがし＝候補を2つ外す）
const HINT_POS = {
  'prep': '前置詞は「場所・時」のイメージで選ぶ。at＝ひと点・時刻、on＝接している面・曜日や日付、in＝中・月や年や季節。',
  'a-an': '次の語の「最初の音」が母音（ア・イ・ウ・エ・オ）なら an、それ以外は a。つづりではなく音で決まる。',
  'plural': '2つ以上のときは名詞に s（es）をつける。a や an はつけない。',
  'number': '数字のあとの名詞は複数形にする（1のときだけ単数）。',
  'poss': '「だれの」は名詞の前に置く。〈名前＋\'s〉や my / your / his / her のあとに名詞が続く。',
  'look-adj': 'look のすぐあとに形容詞を置く（名詞ではなく「どう見えるか」を表す言葉）。',
  'imp': '命令文は主語を言わず、動詞の原形から始める。',
  'imp-be': '命令文で be動詞を使うときは Be ～ で始める（Are ではない）。',
  'imp-dont': '「～するな」は Don\'t ＋ 動詞の原形。',
  '3sg-s': '主語が he / she / it / 1人の名前のとき、現在の動詞に s（es）をつける。',
  'prog': '〈be動詞＋動詞のing形〉の順。be動詞を忘れない。',
  'past-reg': '過去の文は動詞を〈-ed〉の形にする。',
  'past-q': 'did を使う文では、動詞は原形にもどす（did と過去形を2つ重ねない）。',
  'past-neg': 'didn\'t のあとの動詞は原形。',
  'comp-er': '短い形容詞は〈-er＋than〉、長い形容詞は〈more＋形容詞＋than〉。',
  'sup-est': '最上級は〈the＋-est〉か〈the most＋形容詞〉。the を忘れない。',
  'passive': '受け身は〈be動詞＋過去分詞〉の順。「だれによって」は by ～ を後ろに置く。',
  'pf-exp': '〈have / has＋過去分詞〉の順。ever / never は have と過去分詞のあいだに置く。',
  'pf-comp': 'already は have と過去分詞のあいだ、yet は文の最後（否定・疑問）に置く。',
  'pf-cont': 'for＝期間（3年間）、since＝起点（2020年から・月曜日から）。',
  'rel-who': '関係代名詞は、説明したい名詞のすぐあとに置く。人なら who。',
  'rel-that': '関係代名詞は、説明したい名詞のすぐあとに置く。物なら which か that。',
  'ing-mod': '〈名詞＋ing形（～している）〉と、名詞の後ろから説明する。',
  'pp-mod': '〈名詞＋過去分詞（～された）〉と、名詞の後ろから説明する。',
  'inf-purpose': '〈to＋動詞の原形〉で「～するために」。to のあとは必ず原形。',
  'it-to': '〈It is ＋形容詞＋to＋動詞の原形〉。It は形だけの主語。',
  'have-to': '〈have to＋動詞の原形〉。主語が he / she / it のときは has to。',
  'must': 'must のあとは動詞の原形。must not は「禁止」。',
  'ger-obj': 'enjoy・finish などのあとの動詞は、to ではなく ing形にする。',
  'how-to': '〈how to＋動詞の原形〉で「～のしかた」。',
  'will': '〈will＋動詞の原形〉。主語が何でも will の形は変わらない。',
  'going-to': '〈be動詞＋going to＋動詞の原形〉。be動詞は主語に合わせる。',
  'can': '〈can＋動詞の原形〉。主語が he / she でも can に s はつかない。',
  'excl': '〈What＋(a/an)＋形容詞＋名詞！〉か〈How＋形容詞！〉の形。',
  'would-like': '〈would like＋名詞 / to＋動詞の原形〉。「～がほしい・～したい」のていねいな言い方。',
  'want-to': '〈want to＋動詞の原形〉。want のあとに動詞を直接置かない。',
  'wh-q-order': '疑問詞の疑問文は〈疑問詞＋do/does/be動詞＋主語＋動詞〉。疑問詞が先頭。',
  'indirect-q': '間接疑問は〈疑問詞＋主語＋動詞〉の語順（疑問文の語順にしない）。',
  'if-were': '仮定法は〈If＋主語＋過去形（be動詞は were）, 主語＋would＋原形〉。現実とちがうことを言う。',
  'wish': '〈I wish＋主語＋過去形（be動詞は were）〉。かなわない願いを言う。',
};
const POS_JA = { noun: '名詞', verb: '動詞', adjective: '形容詞', adverb: '副詞', pronoun: '代名詞', preposition: '前置詞', conjunction: '接続詞', article: '冠詞', determiner: '限定詞', number: '数詞', ordinal: '序数', auxiliary: '助動詞', interrogative: '疑問詞', interjection: '感嘆詞' };
const NOHINT_TAGS = new Set(['word', 'listen', 'read', 'spell', 'cap', 'greet']);
function hintKit(box, q, opt, ctx = {}) {
  if (!opt.hints || opt.hints.n <= 0) return;
  const steps = [], E = q.g && EXPL[q.g], ans = String(ctx.answer || '').toLowerCase();
  if (E && !NOHINT_TAGS.has(q.g)) steps.push({ t: '📌 要点：' + E.t });
  if (HINT_POS[q.g]) steps.push({ t: '🧭 使い方：' + HINT_POS[q.g] });
  else if (E && E.ex && !NOHINT_TAGS.has(q.g) && !(ans && E.ex.toLowerCase().includes(ans))) steps.push({ t: '💡 例：' + E.ex });
  if (q.word && POS_JA[q.word.pos]) steps.push({ t: '🏷 品詞：' + POS_JA[q.word.pos] });
  (ctx.steps || []).forEach(x => steps.push(x));
  if (!steps.length) return;
  const note = h('div', { class: 'hintnote' });
  const b = h('button', { class: 'hint', html: '' });
  const label = () => { b.innerHTML = `💡 ヒント（のこり ${opt.hints.n}）`; };
  label();
  b.onclick = () => {
    if (opt.hints.n <= 0 || !steps.length) return;
    opt.hints.n--; sfx('select');
    const s = steps[0];
    if (s.run) s.run();
    const text = s.dyn ? s.dyn() : s.t;
    if (text) { if (s.dyn) { if (!s.line) { s.line = h('div', {}); note.append(s.line); } s.line.textContent = text; } else note.append(h('div', { text })); }
    if (s.dyn) { s.left = (s.left == null ? s.times : s.left) - 1; if (s.left <= 0) steps.shift(); } else steps.shift();
    if (opt.hints.n <= 0 || !steps.length) b.remove(); else label();
    opt.onHint && opt.onHint();
  };
  const lab = box.querySelector('.qlabel');
  if (lab) { lab.append(b); lab.after(note); } else { box.prepend(note); box.prepend(b); }
}
// 選択式：間違いの選択肢を2つ消す
const elimStep = (bs, correct) => bs.length >= 3 ? [{ t: '✂️ まちがいの選択肢を消した', run: () => { shuffle(bs.map((x, i) => i).filter(i => i !== correct)).slice(0, bs.length - 2).forEach(i => { bs[i].disabled = true; bs[i].classList.add('gone'); }); } }] : [];
function mark(bs, i, a) { bs.forEach((b, k) => { b.disabled = true; if (k === a) b.classList.add('ok'); else if (k === i) b.classList.add('ng'); }); }
// 質問と答えを改行して表示する（qmain は横並び（flex）なので、改行を入れるときは1つのかたまり（span）に包む）
const qw = h => { const t = qa(h); return t.includes('<br>') ? '<span class="qwrap">' + t + '</span>' : t; };
function prompt(box, label, main, sub) {
  box.append(h('div', { class: 'qlabel', html: label }));
  if (main) box.append(h('div', { class: 'qmain', html: qw(main) }));
  if (sub && S.settings.ja) box.append(h('div', { class: 'qsub', html: qa(esc(sub)) }));
}
function sayBtn(text, cls = '', who) { const b = h('button', { class: 'say ' + cls, html: '🔊' }); b.onclick = () => speak(text, { force: true, interrupt: true, recover: true, who }); return b; }

const RENDER = {
  choice(box, q, fin, opt) {
    const label = q.p || (q.mode === 'e2j' ? 'What does it mean? ／ 意味は？' : q.mode === 'j2e' ? 'In English? ／ 英語では？' : 'Fill in the blank ／ 空らんを埋めろ');
    const main = h('div', { class: 'qmain', html: qw(blanks(q.q)) });
    box.append(h('div', { class: 'qlabel', html: label }));
    if (q.mode !== 'j2e') main.append(sayBtn(q.q));
    box.append(main);
    if (q.ja && S.settings.ja) box.append(h('div', { class: 'qsub', html: qa(esc(q.ja)) }));
    announce(q, q.mode !== 'j2e' ? q.q : '', opt);
    const bs = choices(box, q.o, (i, b, bs) => { mark(bs, i, q.a); fin(i === q.a, i, q.x && q.x[i]); }, opt);
    hintKit(box, q, opt, { answer: q.o[q.a], steps: [...(q.mode === 'j2e' ? [{ t: '🔤 最初の文字：' + q.o[q.a][0] }] : []), ...elimStep(bs, q.a)] });
  },
  listen(box, q, fin, opt) {
    box.append(h('div', { class: 'qlabel', html: q.p || '🎧 Listen ／ 聞き取れ' }));
    const big = h('button', { class: 'bigsay', html: '🔊<small>もう一度</small>' }); big.onclick = () => speak(q.say, { force: true, interrupt: true, recover: true });
    box.append(big);
    announce(q, q.say, opt);
    const bs = choices(box, q.o, (i, b, bs) => { mark(bs, i, q.a); fin(i === q.a, i, q.x && q.x[i]); }, opt);
    hintKit(box, q, opt, { answer: q.o[q.a], steps: elimStep(bs, q.a) });
  },
  reply(box, q, fin, opt) {
    const c = CHARS[q.who] || CHARS.chen;
    const bub = h('div', { class: 'bubble' }, face(q.who || 'chen', q.expr || 'normal', 56), h('div', { class: 'btext' }, h('b', { text: c.name }), h('div', { class: 'en', html: qa(esc(q.line)) }), (q.lineJa && S.settings.ja) ? h('div', { class: 'ja', text: q.lineJa }) : null), sayBtn(q.line, 'mini', q.who));
    box.append(h('div', { class: 'qlabel', html: q.p || '💬 Respond ／ 応答せよ' }), bub);
    announce(q, q.line, { ...opt, who: q.who });
    const bs = choices(box, q.o, (i, b, bs) => { mark(bs, i, q.a); fin(i === q.a, i, q.x && q.x[i]); }, opt);
    hintKit(box, q, opt, { answer: q.o[q.a], steps: elimStep(bs, q.a) });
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
    let k = 0; hintKit(box, q, opt, { answer: q.w.join(' '), steps: [{ dyn: () => '語順：' + q.w.slice(0, ++k).join(' ') + (k < q.w.length ? ' …' : ''), times: q.w.length }] });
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
    let k = 0; hintKit(box, q, opt, { steps: [{ dyn: () => 'つづり：' + q.w.slice(0, ++k).split('').join(' ') + ' _'.repeat(q.w.length - k), times: Math.max(1, q.w.length - 1) }] });
  },
  tf(box, q, fin, opt) {
    prompt(box, q.p || '⭕❌ True or false? ／ この英文は正しいか', blanks(q.s), q.ja);
    box.querySelector('.qmain').append(sayBtn(q.s)); announce(q, q.s, opt);
    const row = h('div', { class: 'tfrow' });
    const mk = (v, l) => { const b = h('button', { class: 'choice tf', html: l }); b.onclick = () => { [...row.children].forEach(x => x.disabled = true); const ok = v === q.a; b.classList.add(ok ? 'ok' : 'ng'); if (!ok) [...row.children].find(x => x !== b).classList.add('ok'); fin(ok, v, q.x); }; return b; };
    row.append(mk(true, '⭕ 正しい'), mk(false, '❌ まちがい'));
    box.append(row);
    hintKit(box, q, opt, { answer: q.s });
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
    hintKit(box, q, opt, { answer: q.w[q.bad], steps: [{ t: '✂️ 正しい語を2つ外した', run: () => { shuffle(ws.map((x, i) => i).filter(i => i !== q.bad)).slice(0, Math.max(0, Math.min(2, ws.length - 2))).forEach(i => { ws[i].disabled = true; ws[i].classList.add('gone'); }); } }] });
  },
  fill(box, q, fin, opt) {
    prompt(box, q.p || '⌨️ Type the missing word ／ 空らんに入る語を入力', blanks(q.q), q.ja);
    announce(q, q.q, opt);
    const inp = h('input', { class: 'fillin', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: q.hint || '' });
    const go = h('button', { class: 'go', html: 'けってい' });
    const check = () => { const v = inp.value.trim().toLowerCase().replace(/’/g, "'"); if (!v) return; inp.disabled = true; go.disabled = true; const ok = q.a.some(a => a.toLowerCase() === v); inp.classList.add(ok ? 'ok' : 'ng'); fin(ok, v, q.x); };
    go.onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') check(); };
    box.append(inp, go); setTimeout(() => inp.focus(), 100);
    let k = 0; const A0 = q.a[0]; hintKit(box, q, opt, { answer: A0, steps: [{ dyn: () => '答えの文字：' + A0.slice(0, ++k).split('').join(' ') + ' _'.repeat(A0.length - k), times: Math.max(1, A0.length - 1) }] });
  },
  read(box, q, fin, opt) {
    box.append(h('div', { class: 'qlabel', html: q.p || '📜 Read ／ 読み解け' }));
    const pass = h('div', { class: 'passage', html: esc(q.text).replace(/\n/g, '<br>') }); pass.append(sayBtn(q.text, 'mini'));
    box.append(pass);
    box.append(h('div', { class: 'qmain small', html: qa(esc(q.sub.q)) }));
    announce(q, q.sub.q, opt);
    const bs = choices(box, q.sub.o, (i, b, bs) => { mark(bs, i, q.sub.a); fin(i === q.sub.a, i, q.sub.x && q.sub.x[i]); }, opt);
    hintKit(box, q, opt, { answer: q.sub.o[q.sub.a], steps: elimStep(bs, q.sub.a) });
  },
};

// ---------- 正解・不正解のあと ----------
// 正解：答えの英文を読み上げる（短く）。不正解：解説をすぐに出す
export function afterCorrect(q) { if (speakable(q)) return new Promise(r => setTimeout(() => r(speak(answerText(q))), 380)); return Promise.resolve(); }

// 間違えたときに「問題」と「自分の答え」を見返せるようにする（選択肢の並びは、出題したときのもの res.shown を使う）
function reviewBox(q0, res) {
  const q = res.shown || q0, P = res.picked;
  let ques = '', mine = null;
  const opt = (o, i) => (o && typeof i === 'number' && o[i] != null ? o[i] : null);
  switch (q.t) {
    case 'choice': ques = q.q; mine = opt(q.o, P); break;
    case 'listen': ques = '🎧 ' + q.say; mine = opt(q.o, P); break;
    case 'reply': ques = '💬 ' + q.line; mine = opt(q.o, P); break;
    case 'read': ques = q.sub.q; mine = opt(q.sub.o, P); break;
    case 'order': ques = q.ja || ''; mine = typeof P === 'string' ? P + (q.end || '.') : null; break;
    case 'tf': ques = q.s; mine = P === true ? '⭕ 正しい' : P === false ? '❌ まちがい' : null; break;
    case 'fixit': ques = q.w.map((w, i) => i === P ? `[${w}]` : w).join(' ') + (q.end || '.'); mine = opt(q.w, P) != null ? `「${q.w[P]}」がまちがい` : null; break;
    case 'fill': ques = q.q; break;   // 自分の答えは、文字の比較の行で出す
    default: return null;
  }
  if (!ques && mine == null) return null;
  const box = h('div', { class: 'exq' });
  if (ques) box.append(h('div', { class: 'exqk', text: '問題' }), h('div', { class: 'exqv', html: qa(esc(ques)).replace(/_{2,}/g, '＿＿＿').replace(/\[([^\]]+)\]/g, '<u class="exbad">$1</u>') }));
  if (q.ja && q.t !== 'order') box.append(h('div', { class: 'exqja', text: '（' + q.ja + '）' }));
  if (mine != null) box.append(h('div', { class: 'exans exmine' }, h('span', { class: 'exk', text: 'あなた' }), h('span', { class: 'exv', html: esc(mine) })));
  return box;
}
export function explain(q, res) {
  const tag = res.tag || q.g || 'word';
  const E = EXPL[tag] || EXPL[q.g] || EXPL.word;
  const who = E.who || 'chen';
  const ans = answerText(q);
  const wrap = h('div', { class: 'explain' });
  const head = h('div', { class: 'exhead' }, face(who, 'think', 72), h('div', {}, h('div', { class: 'exwho', text: (CHARS[who] || CHARS.chen).name + (who === 'chen' ? '「Again.」' : '') }), h('div', { class: 'ext', text: E.t })));
  wrap.append(head);
  const rv = reviewBox(q, res); if (rv) wrap.append(rv);
  const ansRow = h('div', { class: 'exans' }, h('span', { class: 'exk', text: '正解' }), h('span', { class: 'exv', html: esc(ans) }));
  if (speakable(q)) ansRow.append(sayBtn(ans, 'mini'));
  if ((q.t === 'spell' || q.t === 'fill') && typeof res.picked === 'string' && res.picked) {
    const cands = q.t === 'spell' ? [q.w] : (q.a || []).map(x => String(x).toLowerCase());
    const mine = res.picked.toLowerCase();
    if (!cands.includes(mine)) {
      // 一番近い正解と、文字単位でそろえる（LCS）
      const lcs = (x, y) => { const d = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0)); for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) d[i][j] = x[i] === y[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]); return d; };
      let best = cands[0], bs = -1; cands.forEach(c => { const sc = lcs(mine, c)[0][0] * 2 - Math.abs(c.length - mine.length); if (sc > bs) { bs = sc; best = c; } });
      const d = lcs(mine, best); const sp = h('span', { class: 'exv exsp' }); const notes = [];
      let i = 0, j = 0, miss = '';
      const flush = () => { if (miss) { sp.append(h('b', { class: 'gap', text: '＿' })); notes.push(`「${miss}」が足りない`); miss = ''; } };
      while (i < mine.length || j < best.length) {
        if (i < mine.length && j < best.length && mine[i] === best[j]) { flush(); sp.append(h('b', { text: mine[i] })); i++; j++; }
        else if (j < best.length && (i >= mine.length || d[i][j + 1] >= d[i + 1][j])) { miss += best[j]; j++; }
        else { flush(); sp.append(h('b', { class: 'bad', text: mine[i] })); notes.push(`「${mine[i]}」はいらない（または別の文字）`); i++; }
      }
      flush();
      wrap.append(h('div', { class: 'exans exmine' }, h('span', { class: 'exk', text: 'あなた' }), sp));
      if (notes.length) wrap.append(h('div', { class: 'exnote', text: '🔎 ' + notes.join(' ／ ') }));
    }
  }
  wrap.append(ansRow);
  if (q.ja && q.t !== 'spell' && !rv) wrap.append(h('div', { class: 'exja', text: '（' + q.ja + '）' }));
  if (q.e) wrap.append(h('div', { class: 'exnote', html: '📝 ' + esc(q.e) }));
  if (E.ex) wrap.append(h('div', { class: 'exex', html: '例：' + qa(esc(E.ex)) }));
  let box;
  wrap.append(btn('わかった！', () => box.close(), 'wide'));
  const p = modal(wrap, { cls: 'exbox' }); box = wrap.parentElement;
  if (speakable(q)) setTimeout(() => speak(ans), 350);
  return p;
}
export { speakable };
