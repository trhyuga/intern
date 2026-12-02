// ============================================================
//  オープニングとタイトル（Canvas で描く。約40秒、スキップできる）
//  夜の町 → ことばの光 → 霧（ミュート）がことばをのみこむ → 仲間たち → 夜明け → 題字
// ============================================================
import * as stage from './stage.js?v=26';
import { charSprite } from './art.js?v=26';
import { play, sfx, setDuckLevel, hush, unhush } from './audio.js?v=26';
import { h, btn, layer, hud } from './ui.js?v=26';
import { seeded, sleep } from './core.js?v=26';
import { speak, stopSpeak, idle, keepSpeechAlive } from './speech.js?v=26';

const CAPS = [
  [0.5, 5.5, 'ことばは、人と人のあいだに\n引かれた地平線（ホライズン）。', 'Words are the horizon\ndrawn between people.'],
  [6, 11, 'その線を喰らう沈黙――\n〈ミュート〉が、ふたたび目を覚ます。', 'And the Silence that devours it,\nthe Mute, is waking again.'],
  [11.5, 13.6, 'EDDY ― 前衛', '', 'Eddy.', 'eddy'],
  [13.8, 15.9, 'MS. CHEN ― 教官', '', 'Ms. Chen.', 'chen'],
  [16.1, 18.2, 'JUN ― 解析', '', 'Jun.', 'jun'],
  [18.4, 20.5, 'RIKO ― 調査', '', 'Riko.', 'riko'],
  [20.7, 22.8, 'ANNA ― 指揮', '', 'Anna.', 'anna'],
  [23.5, 29, '正しい一文が、\n沈黙を断つ。', 'One true sentence\ncan cut through the silence.'],
];
const CAST = ['eddy', 'chen', 'jun', 'riko', 'anna'];
export const OP_LEN = 38;

function letters(seed, n) { const r = seeded(seed); return Array.from({ length: n }, () => ({ x: r(), y: 0.55 + r() * 0.15, v: 0.02 + r() * 0.05, ch: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[Math.floor(r() * 52)], ph: r() * 6, s: 10 + r() * 14 })); }
const LET = letters(5, 70);

export function logo(c, w, h, t, k = 1, y = 0.36) {
  // 題字：TRANSCEND / HORIZON。1文字ずつ光りながら現れ、地平線の光が横に走る
  const cx = w / 2, cy = h * y;
  const fs1 = Math.min(w * 0.1, 46), fs2 = Math.min(w * 0.15, 70);
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  const line = (txt, yy, fs, k0, sp) => {
    c.font = `900 ${fs}px "Cinzel", "Times New Roman", serif`;
    const chars = txt.split(''); const total = c.measureText(txt).width + sp * (chars.length - 1);
    let x = cx - total / 2;
    chars.forEach((ch, i) => {
      const cw = c.measureText(ch).width;
      const a = Math.max(0, Math.min(1, (k - k0 - i * 0.04) * 6));
      if (a > 0) {
        c.globalAlpha = a; c.shadowColor = 'rgba(255,200,120,.9)'; c.shadowBlur = 18 * (1.5 - a * 0.5);
        const g = c.createLinearGradient(0, yy - fs / 2, 0, yy + fs / 2); g.addColorStop(0, '#fff8e6'); g.addColorStop(0.55, '#ffd27a'); g.addColorStop(1, '#ff8a5a');
        c.fillStyle = g; c.fillText(ch, x + cw / 2, yy + (1 - a) * 12);
      }
      x += cw + sp;
    });
  };
  line('TRANSCEND', cy - fs2 * 0.62, fs1, 0, fs1 * 0.25);
  line('HORIZON', cy + fs1 * 0.15, fs2, 0.25, fs2 * 0.08);
  c.shadowBlur = 0; c.globalAlpha = 1;
  // 地平線の光
  const lk = Math.max(0, Math.min(1, (k - 0.55) * 3));
  if (lk > 0) {
    const ly = cy + fs2 * 0.62, half = w * 0.42 * lk;
    const g = c.createLinearGradient(cx - half, 0, cx + half, 0); g.addColorStop(0, 'rgba(255,210,120,0)'); g.addColorStop(0.5, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,210,120,0)');
    c.fillStyle = g; c.fillRect(cx - half, ly - 1.5, half * 2, 3);
    c.globalAlpha = lk; c.shadowColor = 'rgba(10,8,30,.9)'; c.shadowBlur = 8; c.font = `700 ${Math.min(w * 0.04, 17)}px "Shippori Mincho B1", serif`; c.fillStyle = '#fff3dc';
    c.fillText('― ことばの地平を、越えろ ―', cx, ly + 24);
  }
  c.restore();
}

export function opening() {
  return new Promise(resolve => {
    const t0 = performance.now() / 1000;
    let done = false; end.boom = false; setDuckLevel(0.3); const stopKeep = keepSpeechAlive(4000);
    stage.ST.bg = 'dawn'; stage.setActors([]); stage.setEnemy(null);
    play('opening');
    hud().innerHTML = '';
    const cap = h('div', { class: 'opcap' });
    const skip = btn('スキップ ▶', () => end(), 'skipbtn');
    layer().innerHTML = ''; layer().className = 'cinema'; layer().append(cap, skip);
    let lastCap = '';
    stage.ST.overlay = (c, w, H, t) => {
      const T = t - t0;
      if (T > OP_LEN) { end(); return; }
      // 暗転から
      // 夜明け：後半で空を明るく
      const dawn = Math.max(0, Math.min(1, (T - 22) / 6));
      if (dawn > 0) { const g = c.createLinearGradient(0, 0, 0, H * 0.65); g.addColorStop(0, `rgba(120,170,255,${dawn * 0.55})`); g.addColorStop(1, `rgba(255,190,120,${dawn * 0.6})`); c.fillStyle = g; c.fillRect(0, 0, w, H); }
      // 太陽
      const sunY = H * (0.75 - Math.max(0, Math.min(1, (T - 22) / 8)) * 0.15);
      if (T > 21) { const r = Math.min(w, H) * 0.12; const g = c.createRadialGradient(w / 2, sunY, r * 0.3, w / 2, sunY, r * 3); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.2, 'rgba(255,210,140,.8)'); g.addColorStop(1, 'rgba(255,150,90,0)'); c.fillStyle = g; c.fillRect(0, 0, w, H); }
      // ことばの光（上っていく文字）
      const fog = Math.max(0, Math.min(1, (T - 6) / 4)) * (1 - Math.max(0, Math.min(1, (T - 23) / 3)));
      const letterK = 1 - Math.max(0, Math.min(1, (T - 27.5) / 1.5));
      LET.forEach((L, i) => {
        const y = ((L.y - (T * L.v) % 0.7) + 1) % 1;
        const swallowed = fog > 0 && (i / LET.length) < fog;
        c.globalAlpha = (swallowed ? 0.08 : (0.4 + Math.sin(t * 2 + L.ph) * 0.3) * Math.min(1, T / 2)) * letterK;
        c.fillStyle = swallowed ? '#8a70c0' : '#ffe9b0'; c.font = `700 ${L.s}px Georgia, serif`;
        c.fillText(L.ch, L.x * w, y * H * 0.7 + H * 0.05);
      });
      c.globalAlpha = 1;
      // 霧
      if (fog > 0) for (let i = 0; i < 8; i++) { const x = ((t * 25 + i * 120) % (w + 300)) - 150, y = H * (0.3 + (i % 4) * 0.12); const g = c.createRadialGradient(x, y, 5, x, y, 200); g.addColorStop(0, `rgba(150,110,220,${0.3 * fog})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 200, y - 200, 400, 400); }
      // 仲間たち
      CAST.forEach((id, i) => {
        const s0 = 11.5 + i * 2.3, k = (T - s0);
        if (k < 0 || k > 2.4) return;
        const a = Math.min(1, k * 3, (2.4 - k) * 3);
        const sp = charSprite(id, ['smug', 'normal', 'smug', 'think', 'normal'][i], Math.round(H * 0.62));
        c.save(); c.globalAlpha = a;
        const x = w / 2 + (k - 1.2) * 20, y = H * 0.86;
        const g = c.createRadialGradient(x, y - sp.height * 0.5, 10, x, y - sp.height * 0.5, sp.height * 0.6); g.addColorStop(0, 'rgba(255,230,160,.5)'); g.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = g; c.fillRect(x - sp.height, y - sp.height * 1.2, sp.height * 2, sp.height * 1.4);
        c.drawImage(sp, x - sp.width / 2, y - sp.height);
        c.restore();
      });
      // 題字
      if (T > 28.5) logo(c, w, H, t, (T - 28.5) / 3.2);
      // 字幕
      const cc = CAPS.find(x => T >= x[0] && T < x[1]);
      const txt = cc ? cc[2] : '';
      if (txt !== lastCap) { lastCap = txt; cap.innerHTML = ''; if (cc && cc[3]) cap.append(h('div', { class: 'opcen', text: cc[3] })); cap.append(h('div', { class: 'opja', text: txt })); cap.classList.remove('show'); if (txt) requestAnimationFrame(() => cap.classList.add('show')); }  // オープニングの字幕は読み上げない（BGM だけ）。読み上げは最後のタイトルコールだけ
      if (T > 28.3 && !end.boom) { end.boom = true; sfx('gate'); stage.flash('#fff2d0', 0.8); setTimeout(async () => { hush(); await new Promise(r => setTimeout(r, 250)); await speak('Transcend.', { rate: 0.6, who: 'narr', force: true }); await new Promise(r => setTimeout(r, 650)); await speak('Horizon.', { rate: 0.6, who: 'narr', force: true }); unhush(); }, 1100); }  // 声を優先：タイトルコールの間だけ BGM を止める
    };
    function end() { if (done) return; done = true; stopKeep(); setDuckLevel(0.16); stopSpeak(); stage.ST.overlay = null; layer().innerHTML = ''; resolve(); }
  });
}

// タイトル画面の背景（題字と仲間が並ぶ）
export function titleOverlay() {
  const t0 = performance.now() / 1000;
  stage.ST.bg = 'dawn';
  stage.ST.overlay = (c, w, H, t) => {
    const T = t - t0;
    const g = c.createLinearGradient(0, 0, 0, H * 0.7); g.addColorStop(0, 'rgba(120,170,255,.5)'); g.addColorStop(1, 'rgba(255,190,120,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, H);
    const r = Math.min(w, H) * 0.12, sy = H * 0.6; const sg = c.createRadialGradient(w / 2, sy, r * 0.3, w / 2, sy, r * 3); sg.addColorStop(0, 'rgba(255,250,220,1)'); sg.addColorStop(0.2, 'rgba(255,210,140,.75)'); sg.addColorStop(1, 'rgba(255,150,90,0)'); c.fillStyle = sg; c.fillRect(0, 0, w, H);
    logo(c, w, H, t, Math.min(1.2, 0.6 + T * 0.4), 0.22);
    const ids = ['jun', 'anna', 'chen', 'riko', 'eddy'];
    const ex = ['smug', 'normal', 'smug', 'normal', 'smug'];
    const hh = Math.min(H * 0.44, w * 0.95);
    // 奥の3人 → 手前の2人の順に重ねる
    [[1, 0.14, 0.9], [3, 0.86, 0.9], [2, 0.5, 0.98], [0, 0.32, 1.02], [4, 0.68, 1.04]].forEach(([i, fx, k]) => {
      const sp = charSprite(ids[i], ex[i], Math.round(hh * k));
      const x = w * fx, y = H * (0.82 + (k - 1) * 0.4) + Math.sin(t * 1.5 + i) * 2;
      c.save(); c.globalAlpha = 0.97; c.drawImage(sp, x - sp.width / 2, y - sp.height); c.restore();
    });
    const vg = c.createLinearGradient(0, H * 0.7, 0, H); vg.addColorStop(0, 'rgba(10,10,30,0)'); vg.addColorStop(1, 'rgba(10,10,30,.85)'); c.fillStyle = vg; c.fillRect(0, H * 0.7, w, H * 0.3);
  };
}

// エンディング：一年の記録（実際の成績）と登場人物が流れる
export function ending(S, stats, kind = 'part1') {
  return new Promise(resolve => {
    stage.ST.bg = 'dawn'; stage.setActors([]); stage.setEnemy(null);
    play('ending');
    hud().innerHTML = '';
    const acc = S.log.answered ? Math.round(S.log.correct / S.log.answered * 100) : 0;
    const FINAL = kind === 'final';
    const mastered = Object.keys(S.conq || {}).length;
    const lines = FINAL ? [
      ['h', 'TRANSCEND HORIZON'], ['s', '― 完 ―'], ['g', ''],
      ['k', '― 三年間の記録 ―'],
      ['r', `答えた問題　${S.log.answered}`], ['r', `正答率　${acc}%`], ['r', `最大コンボ　${S.log.bestCombo}`], ['r', `撃破したボス　${S.log.bossWins}`], ['r', `制覇したユニット　${mastered}`], ['r', `話者レベル　${S.level}`],
      ...stats.map(x => ['r', x]), ['r', `図鑑の単語　${Object.keys(S.words).length}`], ['g', ''],
      ['k', '― 話者たち ―'],
      ['r', 'あなた　……　話者'], ['r', 'Eddy　……　前衛'], ['r', 'Ms. Chen（Mei）　……　教官'], ['r', 'Jun　……　解析'], ['r', 'Riko　……　調査'], ['r', 'Anna　……　指揮'], ['r', 'Fumiya　……　先輩の話者'], ['r', 'Daniel　……　情報屋'], ['g', ''],
      ['k', '― 沈黙の位階 ―'], ['r', '沈黙卿 ハッシュ'], ['r', '雑音公 スタティック'], ['r', '沈黙の王'], ['r', '刻喰らい クロノフェイジ'], ['r', '序列卿 スーペリア'], ['r', '受動卿 パシヴ'], ['r', '経験卿 エクスペリエンス'], ['r', '関係卿 リレイティヴ'], ['r', '沈黙の本体 ザ・グレート・サイレンス'], ['g', ''],
      ['k', '― 学んだこと ―'], ['r', '中学英語 3年間のすべて'], ['r', 'be動詞から仮定法まで'], ['g', ''],
      ['s', '地平線は、世界の果てじゃない。'], ['s', '次のことばが始まる場所だ。'], ['g', ''], ['h', 'Thank you for playing'], ['g', ''], ['g', ''],
    ] : [
      ['h', 'TRANSCEND HORIZON'], ['s', '第一部「一年」'], ['g', ''],
      ['k', '― 記録 ―'],
      ['r', `答えた問題　${S.log.answered}`], ['r', `正答率　${acc}%`], ['r', `最大コンボ　${S.log.bestCombo}`], ['r', `撃破したボス　${S.log.bossWins}`], ['r', `話者レベル　${S.level}`],
      ...stats.map(x => ['r', x]), ['r', `図鑑の単語　${Object.keys(S.words).length}`], ['g', ''],
      ['k', '― 話者たち ―'],
      ['r', 'あなた　……　話者'], ['r', 'Eddy　……　前衛'], ['r', 'Ms. Chen　……　教官'], ['r', 'Jun　……　解析'], ['r', 'Riko　……　調査'], ['r', 'Anna　……　指揮'], ['r', 'Fumiya　……　先輩の話者'], ['g', ''],
      ['k', '― 敵 ―'], ['r', '沈黙卿 ハッシュ'], ['r', '雑音公 スタティック'], ['r', '沈黙の王'], ['g', ''],
      ['s', '春が来れば、真の沈黙が目を覚ます。'], ['g', ''], ['h', 'To be continued'], ['s', '第二部「二年」へ'],
    ];
    const roll = h('div', { class: 'roll' }, ...lines.map(([k, t]) => h('div', { class: 'rl rl-' + k, text: t })));
    const skip = btn('とじる ▶', () => end(), 'skipbtn');
    layer().innerHTML = ''; layer().className = 'cinema ending'; layer().append(roll, skip);
    const t0 = performance.now() / 1000;
    stage.ST.overlay = (c, w, H, t) => {
      const T = t - t0;
      // 夜明け：太陽がゆっくり昇り、5人が地平線に立つ
      const rise = Math.min(1, T / 60);
      const sg = c.createLinearGradient(0, 0, 0, H * 0.8); sg.addColorStop(0, `rgba(30,40,110,${0.5 - rise * 0.3})`); sg.addColorStop(1, `rgba(255,170,100,${0.15 + rise * 0.35})`); c.fillStyle = sg; c.fillRect(0, 0, w, H);
      const sy = H * (0.84 - rise * 0.14), sr = Math.min(w, H) * 0.16;
      const sgl = c.createRadialGradient(w / 2, sy, sr * 0.2, w / 2, sy, sr * 3.4); sgl.addColorStop(0, 'rgba(255,250,225,1)'); sgl.addColorStop(0.2, 'rgba(255,215,150,.75)'); sgl.addColorStop(1, 'rgba(255,150,90,0)'); c.fillStyle = sgl; c.fillRect(0, 0, w, H);
      ['jun', 'anna', 'chen', 'riko', 'eddy'].forEach((id, i) => { const sp = charSprite(id, 'happy', Math.round(H * 0.26)); const x = w * (0.16 + i * 0.17); c.save(); c.globalAlpha = 0.95; c.filter = 'brightness(.55)'; c.drawImage(sp, x - sp.width / 2, H * 0.97 - sp.height + Math.sin(t * 1.2 + i) * 2); c.restore(); });
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(10,12,30,.45)'); g.addColorStop(1, 'rgba(10,12,30,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, H);
      roll.style.transform = `translateY(${H - T * 38}px)`;
      if (T * 38 > roll.offsetHeight + H * 0.6) end();
    };
    function end() { stage.ST.overlay = null; layer().innerHTML = ''; resolve(); }
  });
}
