// ============================================================
//  英語の読み上げ（ブラウザの speechSynthesis、en-US）
//  ・読み上げは順番待ち（キュー）にする。次のセリフや問題が来ても、今の読み上げを途中で切らない
//  ・🔊 ボタンを押したときだけ、今の読み上げを止めて読み直す（interrupt）
//  ・idle()：いま並んでいる読み上げが全部終わったら resolve（会話や戦闘は、これを待ってから先へ進む）
// ============================================================
import { S } from './save.js?v=3';
import { duckBgm } from './audio.js?v=3';

let voice = null;
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices().filter(v => /^en(-|_)US/i.test(v.lang));
    const pref = ['Samantha', 'Ava', 'Allison', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Alex'];
    voice = pref.map(p => vs.find(v => v.name.includes(p))).find(Boolean) || vs.find(v => v.localService) || vs[0] || null;
  } catch (e) { voice = null; }
}
try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { }

export const canSpeak = () => 'speechSynthesis' in window;
let chain = Promise.resolve();
let busy = 0;
export const speaking = () => busy > 0;

function say(text, rate) {
  return new Promise(res => {
    try {
      const clean = String(text).replace(/[（(][^)）]*[^\x00-\x7F][^)）]*[)）]/g, '').replace(/[^\x00-\x7F’—–]/g, '').replace(/_{2,}/g, ' blank ').replace(/[—–]/g, ', ').trim();
      if (!clean) return res();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'en-US'; if (voice) u.voice = voice;
      u.rate = rate || S.settings.rate; u.pitch = 1;
      let done = false; const fin = () => { if (done) return; done = true; res(); };
      u.onend = fin; u.onerror = fin;
      // 読み上げが返ってこない環境の保険（長さに応じて）
      setTimeout(fin, 1800 + String(text).length * 95 / (u.rate || 1));
      speechSynthesis.speak(u);
    } catch (e) { res(); }
  });
}
// 読み上げ。順番に並べ、終わったら resolve
export function speak(text, { rate, force, interrupt } = {}) {
  if (!canSpeak() || (!S.settings.speak && !force) || !text) return Promise.resolve();
  if (interrupt) stopSpeak();
  busy++; duckBgm(true);
  const p = chain.then(() => say(text, rate)).finally(() => { busy = Math.max(0, busy - 1); if (!busy) duckBgm(false); });
  chain = p.catch(() => { });
  return p;
}
// 並んでいる読み上げが終わるまで待つ（max ミリ秒で打ち切り）
export function idle(max = 9000) { return Promise.race([chain, new Promise(r => setTimeout(r, max))]); }
export function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) { } chain = Promise.resolve(); busy = 0; duckBgm(false); }
