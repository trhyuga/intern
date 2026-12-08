// ============================================================
//  読み上げの診断（設定 →「読み上げの診断」）
//  iPhone で声が出ないときに、どこで止まっているかを切り分ける。
//  1つずつ順に試し、毎回「聞こえた／聞こえない」を答える。記録はコピーして送れる
// ============================================================
import { h, btn, modal, toast } from './ui.js?v=67';
import { VER } from './core.js?v=67';
import { S } from './save.js?v=67';
import { speak, dlog, speechLog, speechState } from './speech.js?v=67';
import { audioDiag, diagSession, diagCtx, init as audioInit } from './audio.js?v=67';

const wait = ms => new Promise(r => setTimeout(r, ms));
const flags = () => { try { return (speechSynthesis.speaking ? 'S' : '-') + (speechSynthesis.pending ? 'P' : '-') + (speechSynthesis.paused ? 'Z' : '-'); } catch (e) { return '???'; } };
const envText = () => { const a = audioDiag(); return '[' + flags() + '] ctx=' + a.ctx + ' loop=' + a.keeper + ' session=' + a.session; };
// ゲームの仕組みを通さない素の読み上げ。タップの中で呼ぶ。終わるか、7秒たつまで待つ
function raw(n) {
  return new Promise(res => {
    let st = false, done = false; const fin = r => { if (done) return; done = true; res(r); };
    try {
      const u = new SpeechSynthesisUtterance('Test ' + n + '. Can you hear me?'); u.lang = 'en-US';
      u.onstart = () => { st = true; dlog('  T' + n + ' start'); }; u.onend = () => { dlog('  T' + n + ' end'); fin(st ? 'start→end' : 'endのみ'); }; u.onerror = e => { dlog('  T' + n + ' ERROR ' + (e && e.error)); fin('ERROR ' + (e && e.error)); };
      window.__diagKeep = (window.__diagKeep || []).concat(u).slice(-6);
      dlog('T' + n + ' speak（タップの中） ' + envText());
      speechSynthesis.speak(u);
    } catch (e) { dlog('T' + n + ' THROW ' + e.message); fin('THROW'); }
    setTimeout(() => { if (!done) dlog('  T' + n + ' 7秒たっても終わらない（' + (st ? 'startあり' : 'startなし') + '） [' + flags() + ']'); fin(st ? '終わらない' : '始まらない'); }, 7000);
  });
}
const clean = async () => { try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { } await wait(800); };
const STEPS = [
  ['いまの状態のまま', async () => { }],
  ['片付けてから（cancel）', clean],
  ['Web Audio を一時停止して', async () => { await clean(); dlog('ctx→' + await diagCtx('suspend')); await wait(500); }],
  ['Web Audio 再開＋音の種類 ambient', async () => { await clean(); diagSession('ambient'); dlog('ctx→' + await diagCtx('resume')); await wait(500); }],
  ['Web Audio 再開＋音の種類 auto', async () => { await clean(); diagSession('auto'); await wait(500); }],
  ['Web Audio 再開＋音の種類 playback（ゲームの通常）', async () => { await clean(); diagSession('playback'); await wait(500); }],
  ['Web Audio を完全に閉じて', async () => { await clean(); dlog('ctx→' + await diagCtx('close')); diagSession('auto'); await wait(600); }],
];

export function showDiag() {
  const info = h('pre', { class: 'dgpre' }), log = h('pre', { class: 'dgpre dglog' }), stage = h('div', { class: 'dgstage' });
  const text = () => {
    const s = speechState(), a = audioDiag();
    const st = (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) ? 'ホーム画面アプリ' : 'ブラウザ';
    return ['版: v' + VER + ' / ' + st, 'UA: ' + navigator.userAgent.replace(/Mozilla\/5\.0 /, ''),
      '読み上げ: 状態=' + s.flags + ' busy=' + s.busy + ' / 声: 全' + s.voices + ' 英語' + s.en + ' / ' + s.voice,
      '設定: 自動読み上げ=' + (S.settings.speak ? 'ON' : 'OFF') + ' 速さ=' + S.settings.rate + ' BGM=' + S.settings.bgm,
      '音: ctx=' + a.ctx + ' 無音ループ=' + a.keeper + ' session=' + a.session + ' 曲=' + a.song].join('\n');
  };
  const draw = () => { info.textContent = text(); log.textContent = speechLog().slice(-150).join('\n') || '(記録なし)'; log.scrollTop = log.scrollHeight; };
  const tm = setInterval(draw, 500);
  const ask = () => new Promise(res => { stage.innerHTML = ''; stage.append(h('div', { text: '声は聞こえましたか？' }), h('div', { class: 'row' }, btn('⭕ 聞こえた', () => res('聞こえた'), 'sub'), btn('❌ 聞こえない', () => res('聞こえない'), 'sub'))); });
  // 条件をととのえたら「▶ 読む」を出し、タップの中で読ませる（iPhone はタップの中でないと読まないことがあるため）
  const tapToSay = (label, fn) => new Promise(res => { stage.innerHTML = ''; stage.append(h('div', { text: label }), btn('▶ 読む（タップ）', () => { stage.innerHTML = ''; stage.append(h('div', { text: '読み上げ中…（さわらず待つ）' })); res(fn()); }, 'wide')); });
  const run = async () => {
    dlog('===== 順番テスト 開始 =====');
    for (let i = 0; i < STEPS.length; i++) {
      stage.innerHTML = ''; stage.append(h('div', { text: `テスト ${i + 1}/${STEPS.length + 1}：${STEPS[i][0]} …準備中` }));
      dlog('--- T' + (i + 1) + ' ' + STEPS[i][0] + ' ---');
      await STEPS[i][1]();
      const r = await tapToSay(`テスト ${i + 1}/${STEPS.length + 1}：${STEPS[i][0]}`, () => raw(i + 1));
      const a = await ask(); dlog('  T' + (i + 1) + ' 結果=' + r + ' / 耳=' + a);
    }
    const n = STEPS.length + 1;
    dlog('--- T' + n + ' ゲームの🔊と同じ読み上げ ---');
    stage.innerHTML = ''; stage.append(h('div', { text: '準備中…' }));
    await clean(); audioInit(true); diagSession('playback'); await wait(600);
    await tapToSay(`テスト ${n}/${n}：ゲームの🔊と同じ読み上げ（BGMあり）`, () => Promise.race([speak('Test ' + n + '. Can you hear me?', { force: true, interrupt: true, recover: true, who: 'chen' }), wait(9000)]));
    dlog('  T' + n + ' 耳=' + await ask());
    dlog('===== 順番テスト 終了 =====');
    stage.innerHTML = ''; stage.append(h('div', { text: '終わりました。「記録をコピー」を押して、貼り付けてください。' }));
  };
  const wrap = h('div', { class: 'diag' }, h('b', { text: '🔧 読み上げの診断' }),
    h('div', { class: 'dgnote', text: '「順番テストを始める」を押すと、8通りの条件を1つずつ用意します。毎回「▶ 読む」をタップして、聞こえたかどうかを答えてください（1〜2分）。' }),
    info, stage, log,
    h('div', { class: 'row' },
      btn('記録をコピー', () => { const c = text() + '\n----\n' + speechLog().join('\n'); if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => toast('コピーしました'), () => prompt('コピーしてください', c)); else prompt('コピーしてください', c); }, 'sub'),
      btn('とじる', () => { clearInterval(tm); wrap.parentElement.close(); }, 'sub')));
  stage.append(btn('▶ 順番テストを始める', run, 'wide'));
  draw();
  return modal(wrap, { cls: 'dgbox' });
}
