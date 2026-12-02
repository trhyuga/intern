// ============================================================
//  英語の読み上げ（ブラウザの speechSynthesis、en-US）
//  ・iPhone では最初のタップのあとでないと鳴らないことがある
//  ・声は英語（米）のうち、質の良さそうなものを選ぶ
// ============================================================
import { S } from './save.js?v=1';
import { duckBgm } from './audio.js?v=1';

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
// 読み上げ。終わったら resolve（読めない環境でもすぐ resolve して止まらない）
export function speak(text, { rate, force } = {}) {
  return new Promise(res => {
    if (!canSpeak() || (!S.settings.speak && !force) || !text) return res();
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/_+/g, ' blank '));
      u.lang = 'en-US'; if (voice) u.voice = voice;
      u.rate = rate || S.settings.rate; u.pitch = 1;
      let done = false; const fin = () => { if (done) return; done = true; duckBgm(false); res(); };
      u.onend = fin; u.onerror = fin;
      setTimeout(fin, 1500 + String(text).length * 120); // 読み上げが返ってこない場合の保険
      duckBgm(true);
      speechSynthesis.speak(u);
    } catch (e) { res(); }
  });
}
export function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) { } duckBgm(false); }
