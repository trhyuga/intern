/* 8人のキャラクター（銭湯に住む まるい精）。色だけでなく頭の飾りでも見分けられるようにする */
import * as T from '../lib/three.module.js';
export const CHARS = [
  { name: 'ゆずまる', color: '#f2b71f', dark: '#b97f00' },
  { name: 'ももてぬ', color: '#ee6f78', dark: '#b53a46' },
  { name: 'おけすけ', color: '#3f86d6', dark: '#1f5499' },
  { name: 'こけたん', color: '#52a852', dark: '#2c7434' },
  { name: 'ふじのん', color: '#9a6fd0', dark: '#67409b' },
  { name: 'かっぱん', color: '#27b0a4', dark: '#0f726a' },
  { name: 'おさるん', color: '#a9714a', dark: '#754728' },
  { name: 'しろたま', color: '#f4efe6', dark: '#6f675c' },
];
const mat = (c, r = 0.55) => new T.MeshStandardMaterial({ color: c, roughness: r });
const SPH = new T.SphereGeometry(1, 28, 20);
function ball(m, x, y, z, sx, sy = sx, sz = sx) { const o = new T.Mesh(SPH, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; }

export function makeChar(i) {
  const g = new T.Group(), body = new T.Group(); g.add(body); g.userData.body = body;
  const c = CHARS[i], skin = mat(c.color), ink = mat('#2b1d16', 0.25), white = mat('#fffaf0'), cheek = mat('#ff9d8a');
  body.add(ball(skin, 0, 0.56, 0, 0.64, 0.58, 0.62));
  body.add(ball(white, 0, 0.44, 0.2, 0.46, 0.4, 0.46));
  for (const s of [-1, 1]) {
    body.add(ball(ink, s * 0.2, 0.74, 0.545, 0.075, 0.11, 0.05));
    body.add(ball(white, s * 0.2 + 0.025, 0.785, 0.588, 0.026));
    body.add(ball(cheek, s * 0.37, 0.61, 0.5, 0.085, 0.055, 0.04));
    body.add(ball(skin, s * 0.62, 0.5, 0.12, 0.15, 0.19, 0.17));
    const foot = ball(mat(c.dark), s * 0.25, 0.08, 0.14, 0.19, 0.11, 0.25); body.add(foot);
  }
  body.add(ball(ink, 0, 0.62, 0.637, 0.05, 0.03, 0.03));
  const top = new T.Group(); top.position.y = 1.08; body.add(top);
  if (i === 0) {                                   // ゆずの葉
    const stem = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, 0.2, 8), mat('#6b4a22')); stem.position.y = 0.1; top.add(stem);
    for (const s of [-1, 1]) { const l = ball(mat('#3f8f3a'), s * 0.22, 0.2, 0, 0.25, 0.045, 0.13); l.rotation.z = s * 0.35; top.add(l); }
  } else if (i === 1) {                            // 頭にのせた手ぬぐい
    const a = new T.Mesh(new T.BoxGeometry(0.74, 0.13, 0.5), white); a.position.y = 0.05; top.add(a);
    const b = new T.Mesh(new T.BoxGeometry(0.7, 0.11, 0.46), white); b.position.y = 0.16; top.add(b);
    for (const x of [-0.2, 0.2]) { const st = new T.Mesh(new T.BoxGeometry(0.07, 0.28, 0.52), mat('#d6404d')); st.position.set(x, 0.1, 0); top.add(st); }
  } else if (i === 2) {                            // さかさの風呂おけ
    const w = mat('#d9a25f', 0.8), o = new T.Mesh(new T.CylinderGeometry(0.36, 0.45, 0.38, 20), w); o.position.y = 0.1; top.add(o);
    for (const y of [-0.01, 0.2]) { const h = new T.Mesh(new T.TorusGeometry(0.43 - y * 0.2, 0.028, 8, 24), mat('#8d5a25')); h.rotation.x = Math.PI / 2; h.position.y = y + 0.02; top.add(h); }
  } else if (i === 4) {                            // 富士山
    const a = new T.Mesh(new T.CylinderGeometry(0.14, 0.44, 0.46, 20), mat('#3b66b0')); a.position.y = 0.14; top.add(a);
    const b = new T.Mesh(new T.CylinderGeometry(0.13, 0.26, 0.2, 20), white); b.position.y = 0.29; top.add(b);
  } else if (i === 5) {                            // かっぱの皿と くちばし
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, l = ball(mat('#1f6b43'), Math.sin(a) * 0.34, -0.03, Math.cos(a) * 0.34, 0.15, 0.06, 0.15); top.add(l); }
    top.add(ball(mat('#d8f3f5', 0.15), 0, 0.03, 0, 0.27, 0.07, 0.27)); body.add(ball(mat('#f5c542'), 0, 0.6, 0.66, 0.15, 0.07, 0.12));
  } else if (i === 6) {                            // おさるの耳と顔
    for (const s of [-1, 1]) { body.add(ball(skin, s * 0.64, 0.86, 0, 0.2, 0.2, 0.1)); body.add(ball(mat('#f3c9a5'), s * 0.65, 0.86, 0.06, 0.12, 0.12, 0.07)); }
    body.add(ball(mat('#f3c9a5'), 0, 0.68, 0.19, 0.44, 0.3, 0.42)); top.add(ball(white, 0, 0.0, 0, 0.36, 0.1, 0.3));
  } else if (i === 7) {                            // 頭にのせたアヒル
    const y = mat('#ffd23e', 0.35); top.add(ball(y, 0, 0.1, 0, 0.27, 0.18, 0.32)); top.add(ball(y, 0, 0.36, 0.14, 0.17)); top.add(ball(mat('#f0782d'), 0, 0.34, 0.32, 0.09, 0.035, 0.08));
    for (const s of [-1, 1]) top.add(ball(ink, s * 0.08, 0.41, 0.28, 0.025));
  } else {                                         // こけの ぽんぽん
    for (const [x, y, z, r] of [[0, 0.08, 0, 0.25], [-0.25, 0, 0.05, 0.17], [0.25, 0, 0.02, 0.18]]) top.add(ball(mat('#8fd06a', 0.95), x, y, z, r));
    const bud = ball(mat('#fff3b8'), 0.06, 0.34, 0.06, 0.08); top.add(bud);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}
/* 名札用の小さな顔写真を一度だけ作る */
export function portraits() {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(144, 144, false);
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 20); cam.position.set(0.9, 1.25, 3.6); cam.lookAt(0, 0.7, 0);
  const out = CHARS.map((_, i) => {
    const s = new T.Scene(); s.add(new T.HemisphereLight('#fff', '#d9b58c', 2.4)); const d = new T.DirectionalLight('#fff', 2); d.position.set(2, 4, 5); s.add(d);
    s.add(makeChar(i)); r.render(s, cam); return r.domElement.toDataURL();
  });
  r.dispose(); r.forceContextLoss(); return out;
}
