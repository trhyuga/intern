// ============================================================
//  形と質感の部品：角の丸い箱・縁が光る質感・目の光
//  四角い箱を重ねただけに見えないよう、角を丸め、なめらかに陰をつけ、輪郭を光らせる
// ============================================================
import { THREE } from './core.js?v=37';

const cache = {};
const clampF = (v, a, b) => Math.max(a, Math.min(b, v));

// 角の丸い箱（round：いちばん短い辺に対する丸みの割合）。法線は丸みに沿って計算するので、陰がなめらか
export function roundBox(w, h, d, round = 0.25, seg = 4, taper = 1) {
  const key = [w, h, d, round, seg, taper].join(',');
  if (cache[key]) return cache[key];
  const r = Math.min(w, h, d) * 0.5 * clampF(round * 2, 0, 1);
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  if (r > 0.0005) {
    const p = g.attributes.position, nm = g.attributes.normal;
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    const v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // 箱の外側の面にある点を、内側の箱から半径 r の丸みへ押し出す
      c.set(clampF(v.x, -hw, hw), clampF(v.y, -hh, hh), clampF(v.z, -hd, hd));
      n.subVectors(v, c);
      const len = n.length();
      if (len > 1e-6) {
        n.divideScalar(len);
        v.copy(c).addScaledVector(n, r);
        p.setXYZ(i, v.x, v.y, v.z); nm.setXYZ(i, n.x, n.y, n.z);
      }
    }
  }
  // 先細り：下へいくほど細くする（腕や脚、胴を、ただの棒や箱に見せないため）
  if (taper !== 1) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (taper - 1) * (0.5 - p.getY(i) / h); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
  }
  g.userData.shared = true; // 使い回す形：片付けのときに捨てない
  return (cache[key] = g);
}

// こうもりの翼（縁がえぐれた膜）。左右は scale.x = -1 で裏返して使う。根元は +x 側
export function wingGeo(w, h) {
  const key = 'wing' + w + ',' + h;
  if (cache[key]) return cache[key];
  const sh = new THREE.Shape();
  sh.moveTo(w / 2, h * 0.35);
  sh.quadraticCurveTo(0, h * 0.75, -w / 2, h * 0.6);           // 上の骨（先が少し持ち上がる）
  const n = 3;
  for (let k = 0; k < n; k++) {                                  // 下の縁：骨と骨のあいだがえぐれる
    const x0 = -w / 2 + (w * 0.85) * k / n, x1 = -w / 2 + (w * 0.85) * (k + 1) / n;
    const y0 = -h * 0.45 + k * h * 0.12, y1 = -h * 0.45 + (k + 1) * h * 0.12;
    sh.lineTo(x0, y0); sh.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + h * 0.22, x1, y1);
  }
  sh.lineTo(w / 2, -h * 0.15);
  sh.lineTo(w / 2, h * 0.35);
  const g = new THREE.ShapeGeometry(sh, 6);
  g.userData.shared = true;
  return (cache[key] = g);
}

// 縁が光る質感（見る向きに対して横を向いた面ほど光る）。暗がりでも形がはっきりし、立体感が出る
export function addRim(mat, color, strength = 0.6, power = 2.4) {
  mat.userData.rim = { value: new THREE.Color(color).multiplyScalar(strength) };
  mat.userData.rimPow = { value: power };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uRim = mat.userData.rim; sh.uniforms.uRimPow = mat.userData.rimPow;
    sh.fragmentShader = 'uniform vec3 uRim;\nuniform float uRimPow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += uRim * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), uRimPow);');
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
}

// 目や魔石のまわりのにじむ光（加算の板）
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
const glowMats = {};
export function glowSprite(color, size) {
  const m = glowMats[color] ||= new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.85 });
  m.userData.shared = true;
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.renderOrder = 2;
  return s;
}

// 針葉樹：段になった円すいを1つの形にまとめる（ただの円すいに見えないように）。下の段ほど暗く、上ほど明るい頂点色つき
let pineCache = null;
export function pineGeo(R = 1.7, H = 5.5) {
  const key = R + ',' + H; if (pineCache && pineCache.key === key) return pineCache.g;
  const layers = [[1, 0.0, 0.48], [0.78, 0.26, 0.72], [0.56, 0.52, 0.92], [0.34, 0.74, 1.0]];
  const pos = [], nor = [], col = [], idx = []; let off = 0;
  layers.forEach(([rf, b0, b1], li) => {
    const ge = new THREE.ConeGeometry(R * rf, H * (b1 - b0), 16, 1); ge.translate(0, H * (b0 + b1) / 2, 0);
    const p = ge.attributes.position;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(ge.attributes.normal.getX(i), ge.attributes.normal.getY(i), ge.attributes.normal.getZ(i));
      const k = 0.62 + li * 0.1 + ((p.getY(i) / H - b0) / (b1 - b0)) * 0.16; col.push(k, k, k);
    }
    for (const i of ge.index.array) idx.push(i + off);
    off += p.count; ge.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.userData.shared = true;
  pineCache = { key, g }; return g;
}
