// ============================================================
//  読み上げの診断（設定 →「読み上げの診断」）
//  iPhone で声が出ないときに、どこで止まっているかを切り分ける。記録はコピーして送れる
// ============================================================
import { h, btn, modal, toast } from './ui.js?v=58';
import { VER } from './core.js?v=58';
import { S } from './save.js?v=58';
import { speak, dlog, speechLog, speechState, voiceList } from './speech.js?v=58';
import { audioDiag, diagKeeper, diagSession, hush, unhush } from './audio.js?v=58';

// ゲームの仕組みを通さない、いちばん素の読み上げ（タップの中でそのまま呼ぶ）
function raw(text, label, voice) {
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; if (voice) u.voice = voice;
    u.onstart = () => dlog('  [' + label + '] start'); u.onend = () => dlog('  [' + label + '] end'); u.onerror = e => dlog('  [' + label + '] ERROR ' + (e && e.error));
    window.__diagKeep = (window.__diagKeep || []).concat(u).slice(-6);
    dlog('TEST ' + label + ' v=' + (voice ? voice.name : 'default'));
    speechSynthesis.speak(u);
  } catch (e) { dlog('TEST ' + label + ' THROW ' + e.message); }
}

export function showDiag() {
  const info = h('pre', { class: 'dgpre' }), log = h('pre', { class: 'dgpre dglog' });
  const text = () => {
    const s = speechState(), a = audioDiag();
    const st = (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) ? 'ホーム画面アプリ' : 'ブラウザ';
    return ['版: v' + VER + ' / ' + st, 'UA: ' + navigator.userAgent.replace(/Mozilla\/5\.0 /, ''),
      '読み上げ: 状態=' + s.flags + '（S話し中 P待ち Z一時停止） busy=' + s.busy,
      '声: 全' + s.voices + ' 英語' + s.en + ' / 選んだ声: ' + s.voice, '女声: ' + s.fem,
      '設定: 自動読み上げ=' + (S.settings.speak ? 'ON' : 'OFF') + ' 速さ=' + S.settings.rate + ' BGM=' + S.settings.bgm,
      '音: ctx=' + a.ctx + ' 無音ループ=' + a.keeper + ' session=' + a.session + ' 曲=' + a.song].join('\n');
  };
  const draw = () => { info.textContent = text(); const L = speechLog(); log.textContent = L.slice(-120).join('\n') || '(記録なし)'; log.scrollTop = log.scrollHeight; };
  const tm = setInterval(draw, 500);
  const vs = voiceList();
  let vi = 0;
  const T = (label, fn) => btn(label, () => { fn(); setTimeout(draw, 50); }, 'sub dgb');
  const wrap = h('div', { class: 'diag' }, h('b', { text: '🔧 読み上げの診断' }),
    h('div', { class: 'dgnote', text: '上から順に押して、声が出たか・出なかったかを確かめてください。最後に「記録をコピー」で送れます。' }),
    info,
    T('① 素の読み上げ（標準の声）', () => raw('Test one. Can you hear me?', '①素')),
    T('② 片付けてから素の読み上げ', () => { try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { } dlog('cancel+resume'); setTimeout(() => raw('Test two. Can you hear me?', '②片付け後'), 300); }),
    T('③ ゲームの読み上げ（🔊と同じ）', () => speak('Test three. Can you hear me?', { force: true, interrupt: true, recover: true, who: 'chen' })),
    T('④ BGMを止めて素の読み上げ', () => { hush(); diagKeeper(false); dlog('BGM停止・無音ループ停止'); setTimeout(() => raw('Test four. Can you hear me?', '④BGMなし'), 300); }),
    T('⑤ BGMを戻す', () => { unhush(); diagKeeper(true); dlog('BGM再開'); }),
    T('⑥ 声を順に変えて読む（押すたび次の声）', () => { if (!vs.length) { dlog('英語の声が0'); return; } const v = vs[vi++ % vs.length]; raw('Hello. This is ' + v.name + '.', '⑥声', v); }),
    T('⑦ 音の種類を切り替えて読む（playback→ambient→auto）', () => { const types = ['playback', 'ambient', 'auto']; const t = types[(window.__dgT = ((window.__dgT || 0) + 1)) % 3]; diagSession(t); dlog('audioSession=' + t); setTimeout(() => raw('Test seven.', '⑦' + t), 300); }),
    log,
    h('div', { class: 'row' },
      btn('記録をコピー', () => { const c = text() + '\n----\n' + speechLog().join('\n'); if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('コピーしました'), () => prompt('コピーしてください', c)); else prompt('コピーしてください', c); }, 'sub'),
      btn('とじる', () => { clearInterval(tm); wrap.parentElement.close(); }, 'sub')));
  draw();
  return modal(wrap, { cls: 'dgbox' });
}
