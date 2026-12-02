// ============================================================
//  会話シーン：人物が並び、下の窓に名前・英語・日本語。タップで次へ
//  英語のセリフは自動で読み上げ（設定で切りかえ）。途中に「返事を選ぶ」問題が入る
// ============================================================
import { S, save } from './save.js?v=1';
import { h, btn, layer, hud, typeText, modal } from './ui.js?v=1';
import { ask, explain, afterCorrect } from './quiz.js?v=1';
import { record } from './review.js?v=1';
import { sfx, play } from './audio.js?v=1';
import { speak, stopSpeak } from './speech.js?v=1';
import * as stage from './stage.js?v=1';
import { CHARS, speakerName } from './data/chars.js?v=1';
import { sleep, esc } from './core.js?v=1';

const fill = s => String(s || '').replace(/\{name\}/g, S.name || 'あなた');

export async function runTalk(script, { mobs = {}, skippable = true } = {}) {
  stage.ST.ground = 0.84;
  stage.setEnemy(null);
  hud().innerHTML = '';
  const box = h('div', { class: 'talkbox' });
  const nameEl = h('div', { class: 'tname' });
  const enEl = h('div', { class: 'ten' });
  const jaEl = h('div', { class: 'tja' });
  const say = h('button', { class: 'say mini tsay', html: '🔊' });
  const next = h('div', { class: 'tnext', text: '▼' });
  box.append(nameEl, enEl, jaEl, say, next);
  const qhost = h('div', { class: 'tq' });
  const skip = skippable ? btn('スキップ ▶▶', () => { skipping = true; if (waiter) waiter(); }, 'skipbtn') : null;
  let skipping = false, waiter = null;
  layer().innerHTML = ''; layer().className = 'talk'; layer().append(box, qhost); if (skip) layer().append(skip);
  const tapNext = () => new Promise(res => { waiter = () => { waiter = null; res(); }; });
  box.addEventListener('click', e => { if (e.target === say) return; if (enEl._finish && enEl._typing) { enEl._finish(); return; } if (jaEl._typing && jaEl._finish) { jaEl._finish(); return; } if (waiter) { sfx('page'); waiter(); } });

  for (const step of script) {
    if (skipping && !(step && step.q)) { applyMeta(step, mobs); continue; }
    if (Array.isArray(step)) {
      const [who, expr, en0, ja0] = step; const en = fill(en0), ja = fill(ja0);
      box.style.display = ''; qhost.innerHTML = '';
      const name = speakerName(who, S);
      nameEl.textContent = name; nameEl.style.background = who === 'narr' ? 'transparent' : (CHARS[who] ? CHARS[who].color : '#4f6bed');
      nameEl.style.display = name ? '' : 'none';
      box.classList.toggle('narr', who === 'narr');
      if (CHARS[who]) { stage.speaking(who); if (expr) stage.actorExpr(who, expr); } else stage.ST.actors.forEach(a => a.speaking = undefined);
      say.style.display = en ? '' : 'none'; say.onclick = () => speak(en, { force: true });
      enEl.style.display = en ? '' : 'none'; enEl.textContent = '';
      jaEl.style.display = ja && (S.settings.ja || !en) ? '' : 'none'; jaEl.textContent = '';
      if (en) { speak(en); enEl._typing = true; await typeText(enEl, en, S.settings.textSpeed); enEl._typing = false; }
      if (ja && (S.settings.ja || !en)) { jaEl._typing = true; await typeText(jaEl, ja, S.settings.textSpeed * 1.4); jaEl._typing = false; }
      await tapNext();
      if (skipping) continue;
    } else if (step.q) {
      box.style.display = 'none';
      const q = { ...step.q, line: fill(step.q.line), lineJa: fill(step.q.lineJa), o: step.q.o.map(fill) };
      q.id = q.id || ('talk.' + (q.line || '').slice(0, 24));
      if (CHARS[q.who]) stage.speaking(q.who);
      const res = await ask(qhost, q, {});
      if (res.ok) { sfx('ok'); afterCorrect(q); S.pts.EXP = (S.pts.EXP || 0) + 0.2; S.bond[q.who] = (S.bond[q.who] || 0) + 1; stage.burst(stage.size().w * 0.5, stage.size().h * 0.35, '#ffd23f', 18); }
      else { sfx('ng'); await explain(q, res); }
      await sleep(500);
      qhost.innerHTML = '';
      const after = res.ok ? step.ok : step.ng;
      if (after) { const sub = await runTalk(after, { mobs, skippable: false }); }
      layer().innerHTML = ''; layer().className = 'talk'; layer().append(box, qhost); if (skip) layer().append(skip);
      save();
    } else {
      await applyMeta(step, mobs, true);
    }
  }
  stopSpeak();
  stage.ST.actors.forEach(a => a.speaking = undefined);
}

async function applyMeta(step, mobs, live) {
  if (!step || Array.isArray(step)) return;
  if (step.bg) stage.ST.bg = step.bg;
  if (step.song && live) play(step.song);
  if (step.cast) stage.setActors(step.cast.map(([id, x, expr]) => ({ id, x, expr: expr || 'normal' })));
  if (step.sfx && live) sfx(step.sfx);
  if (step.flash && live) stage.flash(step.flash, 0.6);
  if (step.enemy && live) { const sp = mobs[step.enemy]; if (sp) { stage.setEnemy(sp); } }
  if (step.name && !S.name) await askName();
}

export function askName() {
  return new Promise(res => {
    const inp = h('input', { class: 'fillin name', maxlength: 10, placeholder: 'ニックネーム', autocomplete: 'off' });
    let box;
    const go = () => { const v = inp.value.trim().slice(0, 10); if (!v) { inp.focus(); return; } S.name = v; save(); box.close(); res(v); };
    inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    const el = h('div', { class: 'namebox' },
      h('div', { class: 'mmsg', html: 'あなたの名前は？<br><small>英語の会話でも呼ばれます。本名ではなく、ニックネームにしてね。</small>' }),
      inp, btn('決定', go, 'wide'));
    modal(el); box = el.parentElement; setTimeout(() => inp.focus(), 150);
  });
}
