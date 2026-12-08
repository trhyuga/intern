// ============================================================
//  英語の読み上げ（ブラウザの speechSynthesis、en-US）
//  ・読み上げは順番待ち（キュー）にする。次のセリフや問題が来ても、今の読み上げを途中で切らない
//  ・🔊 ボタンを押したときだけ、今の読み上げを止めて読み直す（interrupt）
//  ・idle()：いま並んでいる読み上げが全部終わったら resolve（会話や戦闘は、これを待ってから先へ進む）
// ============================================================
import { S } from './save.js?v=64';
import { duckBgm } from './audio.js?v=64';

let voice = null, VM = [], VF = [];
// ---- 診断用の記録（設定 →「読み上げの診断」で見られる）
const LOG = []; const T0 = Date.now();
export function dlog(msg) { try { LOG.push(((Date.now() - T0) / 1000).toFixed(2) + ' ' + msg); if (LOG.length > 300) LOG.shift(); } catch (e) { } }
export const speechLog = () => LOG;
try { window.__dlog = dlog; } catch (e) { }
const ss = () => { try { return (speechSynthesis.speaking ? 'S' : '-') + (speechSynthesis.pending ? 'P' : '-') + (speechSynthesis.paused ? 'Z' : '-'); } catch (e) { return '???'; } };
export function speechState() { let n = -1, en = -1; try { const a = speechSynthesis.getVoices(); n = a.length; en = a.filter(v => /^en(-|_)/i.test(v.lang)).length; } catch (e) { } return { flags: ss(), voices: n, en, voice: voice ? voice.name + ' / ' + voice.lang + (voice.localService ? ' local' : ' remote') : '(なし)', fem: VF.map(v => v.name).join(', ') || '(なし)', busy, gen }; }
export const voiceList = () => { try { return speechSynthesis.getVoices().filter(v => /^en(-|_)/i.test(v.lang)); } catch (e) { return []; } };
const FEM = /samantha|ava|allison|susan|victoria|karen|moira|tessa|serena|fiona|kate|zira|aria|jenny|michelle|emma|female|google us english|google uk english female|joanna|amy|salli|kendra|nicky|siri.*female/i;
const MAL = /alex|tom\b|fred|daniel|aaron|evan|nathan|oliver|arthur|rishi|lee\b|guy|davis|tony|christopher|eric|brian|matthew|joey|justin|male|david|mark|james|ryan|siri.*male/i;
function pickVoice() {
  try {
    const all = speechSynthesis.getVoices().filter(v => /^en(-|_)/i.test(v.lang));
    const us = all.filter(v => /^en(-|_)US/i.test(v.lang));
    const pool = us.length >= 3 ? us : all;
    const pref = ['Samantha', 'Ava', 'Allison', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Alex'];
    voice = pref.map(p => pool.find(v => v.name.includes(p))).find(Boolean) || pool.find(v => v.localService) || pool[0] || null;
    VF = pool.filter(v => FEM.test(v.name) && !MAL.test(v.name));
    VM = pool.filter(v => MAL.test(v.name) && !FEM.test(v.name));
  } catch (e) { voice = null; }
  dlog('voices: en=' + (VF.length + '/' + VM.length) + ' pick=' + (voice ? voice.name : 'none'));
}
try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { }

// キャラごとの声：聞き取りやすさを優先して、すべて女声。端末にある女声から選び、高さと速さを少しずつ変えて聞き分けられるようにする
const VOICES = {
  narr:   { g: 'f', i: 0, pitch: 1.0, rate: 0.95 },
  chen:   { g: 'f', i: 0, pitch: 0.95, rate: 0.95 },
  anna:   { g: 'f', i: 1, pitch: 1.05, rate: 1.0 },
  riko:   { g: 'f', i: 2, pitch: 1.12, rate: 1.0 },
  eddy:   { g: 'f', i: 3, pitch: 1.0, rate: 1.0 },
  jun:    { g: 'f', i: 1, pitch: 0.92, rate: 0.95 },
  fumiya: { g: 'f', i: 2, pitch: 0.95, rate: 0.95 },
  daniel: { g: 'f', i: 3, pitch: 0.92, rate: 0.95 },
};
function voiceFor(who) {
  const c = VOICES[who]; if (!c) return { v: voice, pitch: 1, rate: 1 };
  const pool = c.g === 'm' ? VM : VF;
  return { v: pool.length ? pool[c.i % pool.length] : voice, pitch: c.pitch, rate: c.rate };
}

export const canSpeak = () => 'speechSynthesis' in window;
const KEEP = [];
let chain = Promise.resolve();
let busy = 0, gen = 0;   // gen：stopSpeak のたびに増やし、古い読み上げの続きを捨てる
export const speaking = () => busy > 0;

function sayChunk(text, rate, who) {
  return new Promise(res => {
    try {
      const clean = String(text).replace(/(^|[\s"“(])-(ed|ing|er|est|es|ies)\b/gi, (m, a, x) => a + ' ' + x.split('').join(' ')).replace(/(^|[\s"“(])-(s)\b/gi, '$1 s').replace(/[（(][^)）]*[^\x00-\x7F][^)）]*[)）]/g, '').replace(/[^\x00-\x7F’—–]/g, '').replace(/_{2,}/g, ' blank ').replace(/[—–]/g, ', ').trim();
      if (!clean) return res();
      const u = new SpeechSynthesisUtterance(clean);
      const vf = voiceFor(who);
      u.lang = 'en-US'; if (vf.v) u.voice = vf.v;
      u.rate = (rate || S.settings.rate) * (who ? vf.rate : 1); u.pitch = who ? vf.pitch : 1;
      let done = false, started = false; const fin = () => { if (done) return; done = true; res(); };
      // 読み上げが返ってこない環境の保険（長さに応じて）
      setTimeout(() => { if (!done) dlog('  時間切れ（' + (started ? 'endが来ない' : 'startもendも来ない') + '） [' + ss() + ']'); fin(); }, 3200 + String(text).length * 95 / (u.rate || 1));
      // iPhone の Safari は、発話オブジェクトが片付けられたり、声の指定に失敗したりして、声が出ないまま終わらないことがある。
      // 参照を持っておき、始まらなければ作り直して再試行する（1回目：同じ声／2回目：端末の標準の声）
      const go = (utt, n) => {
        utt.onstart = () => { started = true; dlog('  start#' + n + ' ' + ss()); }; utt.onend = () => { dlog('  end#' + n + (started ? '' : ' (startなし)')); fin(); }; utt.onerror = ev => { dlog('  ERROR#' + n + ' ' + (ev && ev.error)); if (started || (ev && ev.error === 'interrupted') || (ev && ev.error === 'canceled')) fin(); };
        KEEP.push(utt); if (KEEP.length > 8) KEEP.shift();
        dlog(' speak#' + n + ' [' + ss() + '] v=' + (utt.voice ? utt.voice.name : 'default') + ' "' + clean.slice(0, 24) + '"');
        try { speechSynthesis.speak(utt); } catch (e) { dlog('  THROW ' + e.message); }
        if (n < 3) setTimeout(() => {
          if (done || started) return;
          try { if (speechSynthesis.speaking && !speechSynthesis.paused) return; } catch (e) { }
          dlog('  1秒たっても始まらない → やり直し [' + ss() + ']');
          try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { }
          const r = new SpeechSynthesisUtterance(clean); r.lang = 'en-US'; r.rate = u.rate; r.pitch = u.pitch;
          if (n === 1 && u.voice) r.voice = u.voice;
          setTimeout(() => { if (!done && !started) go(r, n + 1); }, 200);
        }, 1000);
      };
      // 前の発話の end が来ずに残っているときは、その上に積まない（積むと固まりやすい：実機の記録）。片付けてから話す
      let left = false; try { left = speechSynthesis.speaking || speechSynthesis.pending; } catch (e) { }
      if (left) { dlog('  前の発話が残っている → 片付けてから [' + ss() + ']'); try { speechSynthesis.cancel(); } catch (e) { } setTimeout(() => { if (!done) go(u, 1); }, 150); }
      else go(u, 1);
    } catch (e) { res(); }
  });
}

// ---- 間（ま）：頭出しの一拍、ピリオド・？・！のあとの一拍、カンマ・コロンのあとの短い一拍
const LEAD = 450, P_END = 550, P_COMMA = 280;
const wait = ms => new Promise(r => setTimeout(r, ms));
// 「Ms. Chen」のような略語のピリオドでは区切らない
function chunks(text) {
  const t = String(text).replace(/\s*[\/／]\s*/g, ' / ').replace(/\s+/g, ' ').trim(), out = [];
  const re = /(\S+)(\s+|$)/g; let m, cur = '';
  while ((m = re.exec(t))) {
    const w = m[1];
    if (w === '/') { if (cur) { out.push([cur, P_COMMA]); cur = ''; } continue; }   // スラッシュは読まずに、短い間にする
    // ダブルクォーテーションの手前（開く側）でも、一拍おく
    if (cur && /^["“]/.test(w)) { out.push([cur, P_COMMA]); cur = ''; }
    cur += (cur ? ' ' : '') + w;
    const end = /(\.{3}|[.?!]+)["”']?$/.test(w) && !/^(Ms|Mr|Mrs|Dr|St)\.$/.test(w.replace(/^["“(]+/, '')) ? P_END : (/[,;:]["”']?$/.test(w) || /["”]$/.test(w) ? P_COMMA : 0);   // 閉じる側のクォーテーションのあとも、一拍
    if (end) { out.push([cur, end]); cur = ''; }
  }
  if (cur) out.push([cur, 0]);
  return out;
}
async function say(text, rate, who, lead = LEAD) {
  const g = gen;
  if (lead) await wait(lead);
  // iPhone では、前の発話が終わらずに居座って、あとの声が出なくなることがある。順番待ちの先頭になったら、残っている発話を片付けてから始める
  let cleared = hard; hard = false;
  // しばらく読み上げていなかったあとは、iPhone が裏で止めていることがあるので、最初に一度片付ける
  if (Date.now() - lastEnd > 20000) cleared = true;
  dlog('say [' + ss() + ']' + (cleared ? ' 先に片付け' : '') + (document.hidden ? ' HIDDEN' : ''));
  try { if (cleared) speechSynthesis.cancel(); } catch (e) { }
  try { if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); cleared = true; } speechSynthesis.resume(); } catch (e) { }
  if (cleared) await wait(hard || cleared ? 220 : 120);   // cancel の直後にすぐ話し始めると、iPhone では声が落ちることがあるので、少し待つ
  const cs = chunks(text);
  for (let i = 0; i < cs.length; i++) {
    if (g !== gen) return;
    await sayChunk(cs[i][0], rate, who);
    if (cs[i][1] && i < cs.length - 1) await wait(cs[i][1]);
  }
}
// タップの処理の中で、その場で読む（iPhone は、タップの中で直接 speak しないと受け付けないことがある：実機の記録で確認）。
// 区切りの「間」は入れず、1つの発話でまとめて読む。🔊 ボタンと、最初のタップで使う
// タップの中で読ませても始まらないときは、このタブの読み上げが固まっている（再読み込みでは直らない：実機の記録）。一度だけ知らせる
let stuckShown = false;
function stuckNotice() {
  dlog('  → 固まっていると判断');
  if (stuckShown) return; stuckShown = true;
  import('./ui.js?v=64').then(m => m.toast('読み上げが止まっています。Safari のタブを閉じて（ホーム画面のアプリは上にスワイプして終了して）開き直すと、直ることがあります', 6000)).catch(() => { });
}
export function speakNow(text, who) {
  if (!canSpeak() || !text) return Promise.resolve();
  gen++; chain = Promise.resolve(); busy = 0;
  try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { }
  pickVoice();
  const clean = String(text).replace(/[^\x00-\x7F’—–]/g, '').replace(/_{2,}/g, ' blank ').replace(/\s*[\/／]\s*/g, ', ').replace(/[—–]/g, ', ').replace(/\s+/g, ' ').trim();
  if (!clean) return Promise.resolve();
  const P = new Promise(res => {
    let done = false, started = false; const fin = () => { if (done) return; done = true; busy = Math.max(0, busy - 1); lastEnd = Date.now(); if (!busy) duckBgm(false); res(); };
    try {
      const u = new SpeechSynthesisUtterance(clean); const vf = voiceFor(who);
      u.lang = 'en-US'; if (vf.v) u.voice = vf.v; u.rate = S.settings.rate * (who ? vf.rate : 1); u.pitch = who ? vf.pitch : 1;
      u.onstart = () => { started = true; dlog('  now start [' + ss() + ']'); }; u.onend = () => { dlog('  now end'); fin(); }; u.onerror = e => { dlog('  now ERROR ' + (e && e.error)); fin(); };
      KEEP.push(u); if (KEEP.length > 8) KEEP.shift();
      busy++; duckBgm(true);
      dlog('now speak（タップの中）[' + ss() + '] v=' + (u.voice ? u.voice.name : 'default') + ' "' + clean.slice(0, 24) + '"');
      speechSynthesis.speak(u);
      setTimeout(() => { if (!started) stuckNotice(); }, 2500);
      setTimeout(() => { if (!done) dlog('  now 時間切れ（' + (started ? 'endが来ない' : 'startなし') + '） [' + ss() + ']'); fin(); }, 3000 + clean.length * 110 / (u.rate || 1));
    } catch (e) { dlog('now THROW ' + e.message); fin(); }
  });
  chain = P.catch(() => { });   // このあとの自動の読み上げは、これが終わってから
  return P;
}
// 読み上げ。順番に並べ、終わったら resolve
export function speak(text, { rate, force, interrupt, recover, who, lead } = {}) {
  if (!canSpeak() || (!S.settings.speak && !force) || !text) return Promise.resolve();
  if (recover) return speakNow(text, who);
  if (interrupt) stopSpeak();
  busy++; duckBgm(true);
  const p = chain.then(() => say(text, rate, who, interrupt ? 120 : (lead != null ? lead : LEAD))).finally(() => { lastEnd = Date.now(); busy = Math.max(0, busy - 1); if (!busy) duckBgm(false); });
  chain = p.catch(() => { });
  return p;
}
// 並んでいる読み上げが終わるまで待つ（max ミリ秒で打ち切り）
export function idle(max = 9000) { return Promise.race([chain, new Promise(r => setTimeout(r, max))]); }
// 読み上げが効かなくなったときの立て直し：待ち行列も発話も声の一覧も作り直す（🔊 ボタンから呼ぶ）
let lastEnd = 0, hard = false;
export function recoverSpeech() {
  gen++; hard = true; dlog('recover（🔊）[' + ss() + ']');
  try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { }
  KEEP.length = 0; chain = Promise.resolve(); busy = 0; duckBgm(false); pickVoice();
}
export function stopSpeak() { gen++; dlog('stop [' + ss() + ']'); try { speechSynthesis.cancel(); } catch (e) { } chain = Promise.resolve(); busy = 0; duckBgm(false); }

// iPhone などでは、最初の読み上げをタップの中で始めないと、あとから声が出ないことがある。タップのときに無音で一度「ならして」おく
export function unlockSpeech(text) {
  // 以前は「空白・音量0」の発話でならしていたが、iPhone ではこれが始まらずに居座り、以降の読み上げを全部ふさぐことがあった（実機の記録）。
  // いまは、タップの中で本物の短い英文をその場で読む
  dlog('unlock [' + ss() + ']');
  if (text && S.settings.speak) speakNow(text, 'narr');
}

// 別のアプリから戻ってきたときは、止まっていた読み上げを片付けて再開できる状態にする（iPhone の対策）
try { document.addEventListener('visibilitychange', () => { dlog('visibility: ' + (document.hidden ? 'hidden' : 'visible')); if (!document.hidden) { try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { } } }); } catch (e) { }
