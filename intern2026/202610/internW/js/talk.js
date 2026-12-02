// ============================================================
//  会話シーン：人物が並び、下の窓に名前・英語・日本語。すべてのセリフを英語で読み上げる
//  ・読み上げが終わるまで次へは進まない（途中で音が切れないように）。終わると ▼ が出る
//  ・「スキップ」だけは読み上げを止めて最後まで飛ばす
//  ・途中に「返事を選ぶ」問題が入る
// ============================================================
import { S, save } from './save.js?v=3';
import { h, btn, layer, hud, typeText } from './ui.js?v=3';
import { ask, explain, afterCorrect } from './quiz.js?v=3';
import { sfx, play } from './audio.js?v=3';
import { speak, stopSpeak, idle } from './speech.js?v=3';
import * as stage from './stage.js?v=3';
import { CHARS, speakerName } from './data/chars.js?v=3';
import { sleep } from './core.js?v=3';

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
  let skipping = false, waiter = null, ready = false;
  const skip = skippable ? btn('スキップ ▶▶', () => { skipping = true; stopSpeak(); if (waiter) waiter(); }, 'skipbtn') : null;
  const mount = () => { layer().innerHTML = ''; layer().className = 'talk'; layer().append(box, qhost); if (skip) layer().append(skip); };
  mount();
  const tapNext = () => new Promise(res => { waiter = () => { waiter = null; res(); }; });
  box.addEventListener('click', e => {
    if (e.target === say) return;
    if (enEl._typing && enEl._finish) { enEl._finish(); return; }
    if (jaEl._typing && jaEl._finish) { jaEl._finish(); return; }
    if (ready && waiter) { sfx('page'); waiter(); }
  });

  for (const step of script) {
    if (skipping && !(step && step.q)) { applyMeta(step, mobs); continue; }
    if (Array.isArray(step)) {
      const [who, expr, en, ja] = step;
      box.style.display = ''; qhost.innerHTML = '';
      ready = false; next.style.visibility = 'hidden';
      const name = speakerName(who, S);
      nameEl.textContent = name; nameEl.style.background = who === 'narr' ? 'transparent' : (CHARS[who] ? CHARS[who].color : '#4f6bed');
      nameEl.style.display = name ? '' : 'none';
      box.classList.toggle('narr', who === 'narr');
      if (CHARS[who]) { stage.speaking(who); if (expr) stage.actorExpr(who, expr); } else stage.ST.actors.forEach(a => a.speaking = undefined);
      say.style.display = en ? '' : 'none'; say.onclick = () => speak(en, { force: true, interrupt: true });
      enEl.style.display = en ? '' : 'none'; enEl.textContent = '';
      jaEl.style.display = ja && (S.settings.ja || !en) ? '' : 'none'; jaEl.textContent = '';
      const spoken = en ? speak(en, { rate: who === 'narr' ? S.settings.rate * 0.95 : undefined }) : Promise.resolve();
      if (en) { enEl._typing = true; await typeText(enEl, en, S.settings.textSpeed); enEl._typing = false; }
      if (ja && (S.settings.ja || !en)) { jaEl._typing = true; await typeText(jaEl, ja, S.settings.textSpeed * 1.4); jaEl._typing = false; }
      if (!skipping) await Promise.race([spoken, new Promise(r => { const iv = setInterval(() => { if (skipping) { clearInterval(iv); r(); } }, 100); spoken.then(() => clearInterval(iv)); })]);
      ready = true; next.style.visibility = '';
      if (skipping) continue;
      await tapNext();
      if (skipping) continue;
    } else if (step.q) {
      await idle(6000);
      box.style.display = 'none';
      const q = { ...step.q };
      q.id = q.id || ('talk.' + (q.line || '').slice(0, 24));
      if (CHARS[q.who]) stage.speaking(q.who);
      const res = await ask(qhost, q, {});
      if (res.ok) { sfx('ok'); await afterCorrect(q); S.pts.EXP = (S.pts.EXP || 0) + 0.2; S.bond[q.who] = (S.bond[q.who] || 0) + 1; stage.burst(stage.size().w * 0.5, stage.size().h * 0.35, '#ffd23f', 18); }
      else { sfx('ng'); await explain(q, res); }
      await sleep(400);
      qhost.innerHTML = '';
      const after = res.ok ? step.ok : step.ng;
      if (after) await runTalk(after, { mobs, skippable: false });
      mount();
      save();
    } else {
      await applyMeta(step, mobs, true);
    }
  }
  await idle(6000);
  stage.ST.actors.forEach(a => a.speaking = undefined);
}

async function applyMeta(step, mobs, live) {
  if (!step || Array.isArray(step)) return;
  if (step.bg) stage.ST.bg = step.bg;
  if (step.song && live) play(step.song);
  if (step.cast) stage.setActors(step.cast.map(([id, x, expr]) => ({ id, x, expr: expr || 'normal' })));
  if (step.sfx && live) sfx(step.sfx);
  if (step.flash && live) stage.flash(step.flash, 0.6);
  if (step.enemy && live) { const sp = mobs[step.enemy]; if (sp) stage.setEnemy(sp); }
}
