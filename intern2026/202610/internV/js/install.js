// ============================================================
//  ホーム画面に追加する案内（スマホ・タブレットのブラウザで開いたとき）
//  このゲームは、ホーム画面に追加したアプリとして遊ぶ（タブや URL の欄のない全画面になる）。
//  ブラウザで開いたときはゲームを始めず、縦画面のまま、いちばん簡単な追加の手順を見せる。
//  ・iPhone の Safari（iOS 26 の初期の表示）：URL 欄の右の「…」→「共有」→「ホーム画面に追加」→「追加」
//  ・Android の Chrome：追加の合図（beforeinstallprompt）を受け取れたら、ボタン1つで追加できる
//  ・LINE の中のブラウザ：openExternalBrowser=1 を付けて開き直し、外のブラウザへ移す
//  ・PC はホーム画面がないので、そのまま遊べる。?debug=1 / ?browser=1 でも案内を飛ばせる
// ============================================================
import { isStandalone } from './fullscreen.js?v=9';
import { S, exportCode } from './progress.js?v=9';

const UA = navigator.userAgent;
const IOS = /iP(hone|od)/.test(UA);
const IPAD = /iPad/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ANDROID = /Android/i.test(UA);
const LINE = /\bLine\//i.test(UA);
const INAPP = /Instagram|FBAN|FBAV|FB_IAB|Twitter|TikTok|musical_ly|Bytedance|KAKAOTALK|YJApp|DiscordBot/i.test(UA);
const IOS_OTHER = /CriOS|FxiOS|EdgiOS|OPiOS/.test(UA); // iPhone の Chrome・Firefox・Edge など

let deferred = null; // Android の追加の合図
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; render(); });
window.addEventListener('appinstalled', () => { deferred = null; render(true); });

// 案内を出すか：スマホやタブレットのブラウザで、ホーム画面から開いていないとき
export function shouldGate() {
  const q = new URLSearchParams(location.search);
  if (q.get('debug') === '1' || q.get('browser') === '1') return false;
  if (isStandalone()) return false;
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return IOS || IPAD || ANDROID || (touch && Math.min(screen.width, screen.height) < 820);
}

export function showInstall() {
  // LINE の中なら、外のブラウザで開き直す
  if (LINE && !/openExternalBrowser=1/.test(location.search)) {
    const u = new URL(location.href); u.searchParams.set('openExternalBrowser', '1');
    location.replace(u.toString());
  }
  document.body.classList.add('gate');
  document.getElementById('install').classList.add('show');
  document.getElementById('tap').classList.remove('show');
  render();
}

const step = (n, html, pic = '') => `<div class="istep"><div class="inum">${n}</div><div class="itext">${html}</div>${pic}</div>`;
// 小さな絵（CSS で描く）
// 共有のアイコン（四角から上向きの矢印）
const SHARE = `<svg class="ishare" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
// Safari の下のツールバー（‹ › 共有 本 タブ）
const picTool = `<div class="ipic tool"><span>‹</span><span>›</span><span class="sh">${SHARE}</span><span>📖</span><span>⧉</span></div>`;
const picMenu = `<div class="ipic menu"><span>ブックマークを追加</span><span class="hl">⬆︎ 共有</span><span>タブを閉じる</span></div>`;
const picShare = `<div class="ipic menu"><span>☆ お気に入りに追加</span><span>▢ クイックメモに追加</span><span>⌕ ページを検索</span><span class="hl">⊞ ホーム画面に追加</span></div>`;
const picAdd = `<div class="ipic addbar"><span>キャンセル</span><b>ホーム画面に追加</b><span class="hl">追加</span></div>`;

function render(installed) {
  const box = document.getElementById('install-steps'); if (!box) return;
  let h = '';
  if (installed) {
    h = `<div class="idone">ホーム画面に追加しました。<br>ホーム画面の「暁のルーンブレイド」から開いてください。</div>`;
  } else if (LINE || INAPP) {
    h += `<div class="ilead">いまはアプリの中のブラウザで開いています。<br>まず Safari（Android は Chrome）で開いてください。</div>`;
    h += step(1, '画面の右上（または右下）のメニュー <b>…</b> をタップ');
    h += step(2, '<b>「ブラウザで開く」</b>（または「Safari で開く」）を選ぶ');
    h += `<button class="ibtn" data-ins="copy">URL をコピー（Safari に貼り付けて開く）</button>`;
  } else if (ANDROID) {
    if (deferred) {
      h += `<button class="ibtn big" data-ins="install">⊕ ホーム画面に追加する</button>`;
      h += `<div class="inote">ボタンを押して「インストール」（または「追加」）を選ぶだけです。</div>`;
    } else {
      h += step(1, '画面右上の <b>︙</b>（メニュー）をタップ');
      h += step(2, '<b>「ホーム画面に追加」</b>または<b>「アプリをインストール」</b>を選ぶ');
      h += step(3, '<b>「追加」</b>（または「インストール」）をタップ');
    }
  } else if (IOS && IOS_OTHER) {
    h += step(1, `アドレスバーの <b>共有ボタン</b> ${SHARE} をタップ`);
    h += step(2, '<b>「ホーム画面に追加」</b>を選ぶ（見当たらなければ、下へスクロール）', picShare);
    h += step(3, '<b>「追加」</b>をタップ', picAdd);
  } else if (IPAD) {
    h += step(1, `画面上の <b>共有ボタン</b> ${SHARE} をタップ（見当たらなければ「…」の中）`);
    h += step(2, '<b>「ホーム画面に追加」</b>を選ぶ', picShare);
    h += step(3, '<b>「追加」</b>をタップ', picAdd);
  } else {
    // iPhone の Safari：下のツールバーの共有ボタンから（「…」だけの表示は補足で案内）
    h += step(1, `画面の下の <b>共有ボタン</b> ${SHARE} をタップ`, picTool);
    h += step(2, '開いた画面を下へスクロールし、いちばん下の <b>「ホーム画面に追加」</b>をタップ', picShare);
    h += step(3, '<b>「追加」</b>をタップ', picAdd);
    h += `<div class="inote">共有ボタンが見当たらない（URL 欄が下にあり、右に「…」がある）ときは、<b>「…」→「共有」</b>とタップして ② へ。</div>`;
  }
  if (!installed) h += `<div class="ifin">追加したら、ホーム画面の <b>暁のルーンブレイド</b> のアイコンから開いてください。<br>横向きにして遊びます。</div>`;
  // ブラウザに記録があれば、アプリへ移せるようにする（アプリとブラウザでは記録が別々）
  if (S.runs > 0 || S.level > 1) h += `<button class="ibtn sub" data-ins="export">ここまでの記録をコピーしておく</button><div class="inote">アプリを開いたら、設定の「記録を読み込む」に貼り付けると続きから遊べます。</div>`;
  box.innerHTML = h;
  box.querySelectorAll('[data-ins]').forEach(b => b.onclick = async () => {
    const a = b.dataset.ins;
    if (a === 'install' && deferred) { deferred.prompt(); try { const r = await deferred.userChoice; if (r && r.outcome === 'accepted') render(true); } catch (e) { } deferred = null; }
    if (a === 'copy') copy(location.href.replace(/[?&]openExternalBrowser=1/, ''), 'URL をコピーしました。Safari（Chrome）のアドレス欄に貼り付けて開いてください。');
    if (a === 'export') copy(exportCode(), '記録をコピーしました。アプリの設定「記録を読み込む」に貼り付けてください。');
  });
  // 「…」の場所を指す矢印（iPhone の Safari のときだけ）
  document.getElementById('install-arrow').style.display = (IOS && !IOS_OTHER && !LINE && !INAPP && !installed) ? '' : 'none';
}

function copy(text, msg) {
  const ok = () => alert(msg);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => prompt('この文字の列をコピーしてください', text));
  else prompt('この文字の列をコピーしてください', text);
}
