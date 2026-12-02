// ============================================================
//  敵：魔物と魔族。形は基本の図形を組み合わせてその場で作り、動きもプログラムで付ける
//  ・近接型は「構え（光る）→ 振る」の間に避けられる
//  ・遠距離型は距離を取り、壁越しには撃たない
//  ・飛行型は高く飛び、急降下してくる
//  ・ボスは技の組み合わせで戦い、体力が半分を切ると技が増える
// ============================================================
import { THREE, G, rand, randi, pick, clamp, angDiff, emit } from './core.js?v=36';
import * as FX from './fx.js?v=36';
import { sfx } from './audio.js?v=36';
import { tex } from './textures.js?v=36';
import { roundBox, addRim, glowSprite, wingGeo } from './shapes.js?v=36';

// ---------- 種類 ----------
// body/head：当たりの球（y：高さ、r：半径、f：前へのずれ）
export const TYPES = {
  goblin:   { name: 'ゴブリン', hp: 40, speed: 4.4, rad: 0.45, ai: 'melee', dmg: 8, reach: 1.7, wind: 0.45, cd: 1.1, xp: 6, cr: 2, body: { y: 0.8, r: 0.45 }, head: { y: 1.35, r: 0.28 }, color: 0x5d7f3a, eye: 0xffd040 },
  skeleton: { name: '骸骨兵', hp: 70, speed: 3.1, rad: 0.45, ai: 'melee', dmg: 12, reach: 1.9, wind: 0.6, cd: 1.4, xp: 9, cr: 3, shield: 0.6, body: { y: 1.0, r: 0.45 }, head: { y: 1.7, r: 0.24 }, color: 0xd8d0b8, eye: 0x6ab0ff },
  wolf:     { name: '魔狼', hp: 45, speed: 7.6, rad: 0.55, ai: 'lunge', dmg: 10, reach: 2.2, wind: 0.35, cd: 1.5, xp: 8, cr: 3, body: { y: 0.75, r: 0.6 }, head: { y: 1.0, r: 0.3, f: 0.85 }, color: 0x2c2c34, eye: 0xff3030 },
  imp:      { name: 'インプ術師', hp: 34, speed: 4.0, rad: 0.4, ai: 'ranged', dmg: 9, reach: 18, wind: 0.5, cd: 2.2, xp: 9, cr: 3, fly: 1.4, body: { y: 0.6, r: 0.4 }, head: { y: 1.05, r: 0.25 }, color: 0x9a2a2a, eye: 0xffaa30, shot: 0xff7a30 },
  gargoyle: { name: 'ガーゴイル', hp: 80, speed: 5.2, rad: 0.6, ai: 'flyer', dmg: 14, reach: 2.0, wind: 0.6, cd: 2.0, xp: 12, cr: 4, fly: 3.6, body: { y: 0.8, r: 0.6 }, head: { y: 1.5, r: 0.3 }, color: 0x6a6a74, eye: 0xff4040 },
  ogre:     { name: 'オーガ', hp: 320, speed: 2.3, rad: 1.0, ai: 'brute', dmg: 26, reach: 4.2, wind: 0.9, cd: 2.6, xp: 30, cr: 10, body: { y: 1.5, r: 1.0 }, head: { y: 2.7, r: 0.45 }, color: 0x7a6a48, eye: 0xff8030, heavy: true },
  knight:   { name: '魔族騎士', hp: 170, speed: 4.2, rad: 0.55, ai: 'duelist', dmg: 18, reach: 2.3, wind: 0.5, cd: 1.3, xp: 22, cr: 7, body: { y: 1.1, r: 0.55 }, head: { y: 1.9, r: 0.28 }, color: 0x2a2030, eye: 0xff2a2a },
  bomber:   { name: '爆弾小鬼', hp: 26, speed: 6.4, rad: 0.42, ai: 'bomber', dmg: 24, reach: 2.6, wind: 0.75, cd: 99, xp: 9, cr: 3, body: { y: 0.7, r: 0.42 }, head: { y: 1.15, r: 0.27 }, color: 0x8a3a2a, eye: 0xffe040 },
  // 周回で現れる魔物：骸骨弓兵（遠くから矢を放つ）・盾兵（正面からの銃弾をほぼ受けつけない）・亡霊（半透明で素早く飛ぶ）・突撃兵（大きなゴブリン、勢いよく飛びかかる）
  archer:   { name: '骸骨弓兵', hp: 55, speed: 3.4, rad: 0.45, ai: 'ranged', dmg: 10, reach: 22, wind: 0.45, cd: 1.7, xp: 11, cr: 4, shotSpeed: 21, body: { y: 1.0, r: 0.45 }, head: { y: 1.7, r: 0.24 }, color: 0xc8c0a0, eye: 0x80ffb0, shot: 0xe8e8c8 },
  guardian: { name: '魔族の盾兵', hp: 260, speed: 2.8, rad: 0.6, ai: 'melee', dmg: 20, reach: 2.3, wind: 0.7, cd: 1.8, xp: 24, cr: 8, shield: 0.75, body: { y: 1.1, r: 0.6 }, head: { y: 1.9, r: 0.28 }, color: 0x5a6a7a, eye: 0xffd060 },
  wraith:   { name: '亡霊', hp: 60, speed: 6.2, rad: 0.55, ai: 'flyer', dmg: 13, reach: 2.0, wind: 0.5, cd: 1.8, xp: 14, cr: 5, fly: 3.0, body: { y: 0.8, r: 0.6 }, head: { y: 1.5, r: 0.3 }, color: 0x6a5aa8, eye: 0x80f0ff },
  raider:   { name: '突撃ゴブリン', hp: 90, speed: 6.0, rad: 0.5, ai: 'lunge', dmg: 14, reach: 2.4, wind: 0.35, cd: 1.4, xp: 12, cr: 4, size: 1.25, body: { y: 0.8, r: 0.45 }, head: { y: 1.35, r: 0.28 }, color: 0x8a4a2a, eye: 0xff6040 },
  priest:   { name: '呪術司祭', hp: 120, speed: 3.0, rad: 0.5, ai: 'caster', dmg: 11, reach: 20, wind: 0.8, cd: 3.0, xp: 20, cr: 7, body: { y: 0.9, r: 0.5 }, head: { y: 1.7, r: 0.26 }, color: 0x3a1a4a, eye: 0xd060ff, shot: 0xb050ff },
  // ボス
  golem:    { name: '城門の巨像', boss: true, hp: 2400, speed: 2.0, rad: 2.0, ai: 'boss', dmg: 30, reach: 6, xp: 220, cr: 80, body: { y: 3.2, r: 2.0 }, head: { y: 4.0, r: 0.8, f: 1.3 }, color: 0x6e6a60, eye: 0xffa040, shot: 0xffa040, scale: 1 },
  lich:     { name: '死霊王', boss: true, hp: 2600, speed: 3.0, rad: 1.0, ai: 'boss', dmg: 16, reach: 3, xp: 260, cr: 95, fly: 1.2, body: { y: 2.0, r: 1.0 }, head: { y: 3.5, r: 0.5 }, color: 0x2a2440, eye: 0x60c0ff, shot: 0x60c0ff },
  beast:    { name: '黒き魔獣ガルム', boss: true, hp: 3200, speed: 6.5, rad: 1.6, ai: 'boss', dmg: 28, reach: 4, xp: 300, cr: 110, body: { y: 2.0, r: 1.6 }, head: { y: 2.6, r: 0.8, f: 2.6 }, color: 0x1a1a22, eye: 0xff3020, shot: 0xff5a20 },
  general:  { name: '魔族将軍ザルガス', boss: true, hp: 3600, speed: 5.0, rad: 1.0, ai: 'boss', dmg: 26, reach: 4, xp: 360, cr: 130, body: { y: 2.0, r: 1.0 }, head: { y: 3.5, r: 0.45 }, color: 0x301820, eye: 0xff3030, shot: 0xff3a3a },
  king:     { name: '魔王ヴァルゴス', boss: true, hp: 5200, speed: 3.6, rad: 1.8, ai: 'boss', dmg: 30, reach: 5, xp: 600, cr: 220, body: { y: 3.0, r: 1.8 }, head: { y: 5.4, r: 0.7 }, color: 0x1a0a20, eye: 0xff2060, shot: 0xd040ff },
  ashgod:   { name: '邪神ゼルヴァーン', boss: true, hp: 7800, speed: 2.5, rad: 2.4, ai: 'boss', dmg: 34, reach: 6, xp: 1200, cr: 400, fly: 2.5, body: { y: 4.5, r: 2.4 }, head: { y: 7.5, r: 1.0 }, color: 0x2a2040, eye: 0xffe8a0, shot: 0xfff0c0 },
};

// ---------- 形を作る道具 ----------
const geoCache = {};
const shared = g => { g.userData.shared = true; return g; }; // 使い回す形：片付けのときに捨てない
// 形：箱は角を丸め、球・円柱・円すいは面を細かくして、なめらかに見せる（同じ形は使い回す）
const gBox = (w, h, d) => roundBox(w, h, d, Math.min(w, h, d) < 0.09 ? 0.12 : 0.32, 3, h > Math.max(w, d) * 2.2 && Math.min(w, d) > 0.09 ? 0.72 : 1);
const gSph = (r, s = 10) => { s = Math.max(16, s); return geoCache['s' + r + s] ||= shared(new THREE.SphereGeometry(r, s, Math.max(10, s * 0.7 | 0))); };
const gCyl = (a, b, h, s = 8) => { s = Math.max(14, s); return geoCache['c' + a + b + h + s] ||= shared(new THREE.CylinderGeometry(a, b, h, s)); };
const gCone = (r, h, s = 6) => { s = Math.max(12, s); return geoCache['k' + r + h + s] ||= shared(new THREE.ConeGeometry(r, h, s)); };

function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function pivot(parent, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }
// 暗い場所でも形が見えるよう、少しだけ自ら光らせる
// 縁は目の色でうっすら光らせる（rimColor は buildModel が敵ごとに決める）
let rimColor = 0xffffff, rimK = 0.55;
const lam = (c, extra = {}) => {
  // 鎧（金属の模様）は光沢を出す。ほかは柔らかい質感
  const metal = extra.map && extra.map === tex('metal');
  const m = metal ? new THREE.MeshPhongMaterial({ color: c, shininess: 70, specular: 0x8a8a9a, ...extra }) : new THREE.MeshLambertMaterial({ color: c, ...extra });
  if (!extra.emissive) { m.emissive = new THREE.Color(c).multiplyScalar(0.1); } m.userData.base = m.emissive.getHex();
  return addRim(m, rimColor, rimK);
};
const glowM = c => new THREE.MeshBasicMaterial({ color: c });

function buildModel(type) {
  const T = TYPES[type];
  rimColor = new THREE.Color(T.eye).lerp(new THREE.Color(0xffffff), 0.35).getHex(); rimK = type === 'ashgod' ? 0.22 : 0.55;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const P = { root, body }; const skin = lam(T.color); const eye = glowM(T.eye);
  const mats = [skin];
  // 翼：縁のえぐれた膜。sx=-1 で左右を裏返す（根元が体の側に来る）
  const wing = (w, h, c, x, y, parent, sx) => { const m = mesh(wingGeo(w, h), lam(c, { side: THREE.DoubleSide }), x, y, 0, parent); m.scale.x = sx; return m; };
  // 目：光る玉と、まわりににじむ光
  const eyes = (head, y, z, sp, r = 0.05) => { for (const sx of [-sp, sp]) mesh(gSph(r, 6), eye, sx, y, z, head); const gl = glowSprite(T.eye, (sp * 2 + r * 2) * 2.2); gl.position.set(0, y, z + r); head.add(gl); }; // 光のにじみは両目の間に1つ（描画を減らす）
  const limbs = (sx, sy, armLen, legLen, armW = 0.14, legW = 0.18, hipY = legLen) => {
    P.armL = pivot(body, -sx, sy, 0); mesh(gBox(armW, armLen, armW), skin, 0, -armLen / 2, 0, P.armL);
    P.armR = pivot(body, sx, sy, 0); mesh(gBox(armW, armLen, armW), skin, 0, -armLen / 2, 0, P.armR);
    P.legL = pivot(body, -0.16 * (sx / 0.36), hipY, 0); mesh(gBox(legW, legLen, legW), skin, 0, -legLen / 2, 0, P.legL);
    P.legR = pivot(body, 0.16 * (sx / 0.36), hipY, 0); mesh(gBox(legW, legLen, legW), skin, 0, -legLen / 2, 0, P.legR);
  };
  switch (type) {
    case 'goblin': case 'raider': {
      mesh(gBox(0.55, 0.6, 0.38), skin, 0, 0.85, 0, body);
      mesh(gBox(0.6, 0.18, 0.42), lam(0x4a3020), 0, 0.6, 0, body);
      const h = P.head = pivot(body, 0, 1.3, 0); mesh(gSph(0.28, 8), skin, 0, 0.05, 0, h);
      const e1 = mesh(gCone(0.08, 0.4, 4), skin, -0.3, 0.1, 0, h); e1.rotation.z = Math.PI / 2.2; const e2 = mesh(gCone(0.08, 0.4, 4), skin, 0.3, 0.1, 0, h); e2.rotation.z = -Math.PI / 2.2;
      mesh(gCone(0.06, 0.18, 4), skin, 0, 0, 0.3, h).rotation.x = Math.PI / 2;
      eyes(h, 0.1, 0.24, 0.1);
      limbs(0.36, 1.1, 0.55, 0.55);
      const dag = mesh(gBox(0.05, 0.5, 0.1), lam(0x9a9aa0), 0, -0.6, 0.15, P.armR); dag.rotation.x = 1.2;
      break;
    }
    case 'bomber': {
      // 丸い体に大きな頭、背中に火のついた爆弾をしょった小鬼
      const bd = mesh(gSph(0.38, 12), skin, 0, 0.62, 0, body); bd.scale.set(1.05, 0.95, 0.95);
      const h = P.head = pivot(body, 0, 1.12, 0); mesh(gSph(0.28, 12), skin, 0, 0, 0, h);
      mesh(gCone(0.06, 0.22, 8), lam(0x201010), -0.14, 0.26, 0, h).rotation.z = 0.35; mesh(gCone(0.06, 0.22, 8), lam(0x201010), 0.14, 0.26, 0, h).rotation.z = -0.35;
      eyes(h, 0.04, 0.23, 0.1, 0.06);
      mesh(gBox(0.22, 0.05, 0.05), glowM(0xffffff), 0, -0.14, 0.26, h);
      limbs(0.34, 0.85, 0.4, 0.4, 0.12, 0.14, 0.4);
      const bomb = P.bomb = mesh(gSph(0.3, 14), lam(0x24242c, { emissive: 0x201008 }), 0, 0.85, -0.36, body);
      mesh(gCyl(0.03, 0.03, 0.22, 8), lam(0x5a4028), 0, 0.3, 0, bomb);
      P.core = mesh(gSph(0.07, 8), glowM(0xffa030), 0, 0.44, 0, bomb);
      break;
    }
    case 'skeleton': case 'archer': {
      mesh(gBox(0.5, 0.55, 0.28), skin, 0, 1.25, 0, body);
      for (let k = 0; k < 3; k++) mesh(gBox(0.56, 0.05, 0.3), skin, 0, 1.08 + k * 0.14, 0.02, body);
      mesh(gCyl(0.06, 0.06, 0.4, 5), skin, 0, 0.85, 0, body);
      mesh(gBox(0.4, 0.15, 0.25), skin, 0, 0.7, 0, body);
      const h = P.head = pivot(body, 0, 1.7, 0); mesh(gSph(0.22, 8), skin, 0, 0, 0, h); mesh(gBox(0.2, 0.1, 0.15), skin, 0, -0.15, 0.08, h);
      eyes(h, 0.02, 0.18, 0.08, 0.05);
      limbs(0.34, 1.45, 0.65, 0.7, 0.08, 0.1, 0.7);
      if (type === 'archer') {
        // 弓：しなった木の弓と弦
        const wood = lam(0x6a4a2a, { map: tex('planks') });
        const bow = mesh(gBox(0.05, 1.0, 0.07), wood, -0.05, -0.5, 0.25, P.armL); bow.rotation.z = 0.08;
        mesh(gBox(0.015, 0.95, 0.015), glowM(0xf0f0d0), 0.02, -0.5, 0.25, P.armL);
        mesh(gBox(0.4, 0.05, 0.05), glowM(0xf0f0d0), 0, -0.7, 0.18, P.armR);
      } else {
      const sh = mesh(gBox(0.7, 0.9, 0.08), lam(0x5a4a3a, { map: tex('planks') }), 0.05, -0.45, 0.2, P.armL); sh.rotation.y = 0.2; P.shield = sh;
      mesh(gSph(0.12, 6), lam(0x9a8a6a), 0.05, -0.45, 0.26, P.armL);
      const sw = mesh(gBox(0.06, 0.9, 0.12), lam(0xa0a0a8), 0, -0.9, 0.15, P.armR); sw.rotation.x = 0.4;
      }
      break;
    }
    case 'wolf': {
      mesh(gBox(0.55, 0.55, 1.3), skin, 0, 0.8, 0, body);
      mesh(gBox(0.6, 0.6, 0.5), skin, 0, 0.88, 0.4, body);
      const h = P.head = pivot(body, 0, 1.0, 0.75); mesh(gBox(0.38, 0.36, 0.45), skin, 0, 0, 0.1, h); mesh(gBox(0.22, 0.2, 0.35), skin, 0, -0.08, 0.45, h);
      mesh(gCone(0.08, 0.2, 4), skin, -0.12, 0.25, 0, h); mesh(gCone(0.08, 0.2, 4), skin, 0.12, 0.25, 0, h);
      eyes(h, 0.06, 0.32, 0.1, 0.045);
      const teeth = mesh(gBox(0.2, 0.04, 0.05), glowM(0xffffff), 0, -0.16, 0.6, h);
      P.legL = pivot(body, -0.2, 0.55, 0.45); mesh(gBox(0.14, 0.55, 0.14), skin, 0, -0.27, 0, P.legL);
      P.legR = pivot(body, 0.2, 0.55, 0.45); mesh(gBox(0.14, 0.55, 0.14), skin, 0, -0.27, 0, P.legR);
      P.armL = pivot(body, -0.2, 0.55, -0.45); mesh(gBox(0.14, 0.55, 0.14), skin, 0, -0.27, 0, P.armL);
      P.armR = pivot(body, 0.2, 0.55, -0.45); mesh(gBox(0.14, 0.55, 0.14), skin, 0, -0.27, 0, P.armR);
      P.tail = pivot(body, 0, 0.95, -0.65); mesh(gBox(0.1, 0.1, 0.6), skin, 0, 0, -0.3, P.tail);
      P.quad = true;
      break;
    }
    case 'imp': {
      mesh(gSph(0.35, 8), skin, 0, 0.6, 0, body);
      const h = P.head = pivot(body, 0, 1.0, 0); mesh(gSph(0.24, 8), skin, 0, 0, 0, h);
      mesh(gCone(0.06, 0.3, 4), lam(0x201010), -0.14, 0.24, 0, h).rotation.z = 0.4; mesh(gCone(0.06, 0.3, 4), lam(0x201010), 0.14, 0.24, 0, h).rotation.z = -0.4;
      eyes(h, 0.04, 0.2, 0.08);
      P.wingL = pivot(body, -0.2, 0.8, -0.15); const w1 = wing(0.8, 0.5, 0x4a1010, -0.4, 0, P.wingL, 1);
      P.wingR = pivot(body, 0.2, 0.8, -0.15); const w2 = wing(0.8, 0.5, 0x4a1010, 0.4, 0, P.wingR, -1);
      P.armL = pivot(body, -0.3, 0.7, 0); mesh(gBox(0.1, 0.4, 0.1), skin, 0, -0.2, 0, P.armL);
      P.armR = pivot(body, 0.3, 0.7, 0); mesh(gBox(0.1, 0.4, 0.1), skin, 0, -0.2, 0, P.armR);
      P.orb = mesh(gSph(0.16, 8), glowM(0xffa040), 0, -0.45, 0.1, P.armR);
      break;
    }
    case 'gargoyle': case 'wraith': {
      mesh(gBox(0.8, 0.8, 0.6), skin, 0, 0.9, 0, body);
      const h = P.head = pivot(body, 0, 1.45, 0.1); mesh(gBox(0.45, 0.4, 0.45), skin, 0, 0, 0, h);
      mesh(gCone(0.08, 0.45, 4), skin, -0.2, 0.3, -0.05, h).rotation.x = -0.5; mesh(gCone(0.08, 0.45, 4), skin, 0.2, 0.3, -0.05, h).rotation.x = -0.5;
      eyes(h, 0.04, 0.23, 0.1);
      P.wingL = pivot(body, -0.35, 1.2, -0.2); wing(1.8, 1.1, 0x4a4a52, -0.9, 0, P.wingL, 1);
      P.wingR = pivot(body, 0.35, 1.2, -0.2); wing(1.8, 1.1, 0x4a4a52, 0.9, 0, P.wingR, -1);
      limbs(0.5, 1.2, 0.7, 0.5, 0.18, 0.22, 0.5);
      break;
    }
    case 'ogre': {
      const b = mesh(gSph(1.0, 10), skin, 0, 1.6, 0, body); b.scale.set(1.1, 1.0, 0.85);
      mesh(gBox(1.6, 0.3, 1.2), lam(0x4a3020), 0, 0.95, 0, body);
      const h = P.head = pivot(body, 0, 2.65, 0.2); mesh(gSph(0.45, 8), skin, 0, 0, 0, h);
      mesh(gCone(0.07, 0.25, 4), glowM(0xffffff), -0.15, -0.25, 0.35, h).rotation.x = Math.PI; mesh(gCone(0.07, 0.25, 4), glowM(0xffffff), 0.15, -0.25, 0.35, h).rotation.x = Math.PI;
      eyes(h, 0.1, 0.38, 0.15, 0.07);
      limbs(1.15, 2.2, 1.4, 1.0, 0.38, 0.45, 1.0);
      const club = mesh(gCyl(0.25, 0.12, 1.8, 7), lam(0x5a4028), 0, -1.6, 0.4, P.armR); club.rotation.x = 1.3;
      break;
    }
    case 'knight': case 'guardian': {
      const arm = lam(0x2a2030, { map: tex('metal'), color: 0x40384a });
      mats.push(arm);
      mesh(gBox(0.7, 0.8, 0.42), arm, 0, 1.35, 0, body);
      mesh(gBox(0.85, 0.25, 0.5), arm, 0, 1.75, 0, body);
      mesh(gBox(0.55, 0.3, 0.35), arm, 0, 0.85, 0, body);
      const cape = mesh(gBox(0.8, 1.4, 0.04), lam(0x6a0a10), 0, 1.0, -0.26, body); P.cape = cape;
      const h = P.head = pivot(body, 0, 1.95, 0); mesh(gBox(0.36, 0.4, 0.38), arm, 0, 0.05, 0, h);
      mesh(gCone(0.06, 0.45, 4), lam(0x101010), -0.2, 0.3, 0, h).rotation.z = 0.6; mesh(gCone(0.06, 0.45, 4), lam(0x101010), 0.2, 0.3, 0, h).rotation.z = -0.6;
      mesh(gBox(0.26, 0.04, 0.02), eye, 0, 0.05, 0.2, h);
      P.armL = pivot(body, -0.5, 1.7, 0); mesh(gBox(0.2, 0.75, 0.2), arm, 0, -0.37, 0, P.armL);
      P.armR = pivot(body, 0.5, 1.7, 0); mesh(gBox(0.2, 0.75, 0.2), arm, 0, -0.37, 0, P.armR);
      P.legL = pivot(body, -0.2, 0.75, 0); mesh(gBox(0.24, 0.75, 0.24), arm, 0, -0.37, 0, P.legL);
      P.legR = pivot(body, 0.2, 0.75, 0); mesh(gBox(0.24, 0.75, 0.24), arm, 0, -0.37, 0, P.legR);
      if (type === 'guardian') {
        // 大盾：体の前に構える。正面からの銃弾は、ほとんど通らない（頭を狙うか、横や後ろへ回る）
        const sh = mesh(gBox(0.16, 1.5, 1.0), lam(0x6a7a8a, { map: tex('metal'), color: 0x7a8a9a }), 0.1, -0.5, 0.45, P.armL); sh.rotation.y = 0.35; P.shield = sh;
        mesh(gBox(0.06, 1.2, 0.6), glowM(0xffd060), 0.2, -0.5, 0.5, P.armL).rotation.y = 0.35;
        mesh(gBox(0.12, 0.7, 0.12), lam(0x30303a), 0, -0.9, 0.25, P.armR);
      } else {
      const bl = mesh(gBox(0.1, 1.4, 0.2), lam(0x30303a), 0, -1.2, 0.2, P.armR); bl.rotation.x = 0.4;
      mesh(gBox(0.05, 1.3, 0.05), glowM(0xff3030), 0, -1.2, 0.27, P.armR).rotation.x = 0.4;
      }
      break;
    }
    case 'priest': {
      const robe = mesh(gCone(0.55, 1.6, 8), skin, 0, 0.8, 0, body);
      const h = P.head = pivot(body, 0, 1.7, 0); mesh(gCone(0.3, 0.6, 6), skin, 0, 0.05, 0, h); mesh(gSph(0.18, 6), lam(0x101010), 0, -0.05, 0.08, h);
      eyes(h, -0.05, 0.22, 0.07, 0.04);
      P.armL = pivot(body, -0.35, 1.4, 0); mesh(gBox(0.14, 0.6, 0.14), skin, 0, -0.3, 0, P.armL);
      P.armR = pivot(body, 0.35, 1.4, 0); mesh(gBox(0.14, 0.6, 0.14), skin, 0, -0.3, 0, P.armR);
      mesh(gCyl(0.04, 0.04, 2.0, 5), lam(0x3a2a1a), 0, -0.5, 0.15, P.armR);
      P.orb = mesh(gSph(0.18, 8), glowM(0xd060ff), 0, 0.55, 0.15, P.armR);
      P.float = true;
      break;
    }
    // ---------- ボス ----------
    case 'golem': {
      const st = lam(0x6e6a60, { map: tex('brick', 1, 1) }); mats.push(st);
      mesh(gBox(3.4, 2.6, 2.0), st, 0, 3.4, 0, body);
      mesh(gBox(2.6, 1.2, 1.6), st, 0, 1.8, 0, body);
      P.core = mesh(gSph(0.55, 10), glowM(0xffa040), 0, 3.6, 1.05, body);
      const h = P.head = pivot(body, 0, 4.9, 0.4); mesh(gBox(1.3, 1.0, 1.2), st, 0, 0, 0, h); eyes(h, 0.1, 0.62, 0.3, 0.12);
      P.armL = pivot(body, -2.1, 4.3, 0); mesh(gBox(1.0, 3.2, 1.0), st, 0, -1.6, 0, P.armL); mesh(gBox(1.4, 1.2, 1.4), st, 0, -3.4, 0, P.armL);
      P.armR = pivot(body, 2.1, 4.3, 0); mesh(gBox(1.0, 3.2, 1.0), st, 0, -1.6, 0, P.armR); mesh(gBox(1.4, 1.2, 1.4), st, 0, -3.4, 0, P.armR);
      P.legL = pivot(body, -0.9, 1.4, 0); mesh(gBox(1.1, 1.4, 1.1), st, 0, -0.7, 0, P.legL);
      P.legR = pivot(body, 0.9, 1.4, 0); mesh(gBox(1.1, 1.4, 1.1), st, 0, -0.7, 0, P.legR);
      break;
    }
    case 'lich': {
      const robe = mesh(gCone(1.3, 3.4, 10), skin, 0, 1.7, 0, body);
      mesh(gBox(1.6, 0.4, 0.8), lam(0x4a3a6a), 0, 3.1, 0, body);
      const h = P.head = pivot(body, 0, 3.6, 0); mesh(gSph(0.45, 8), lam(0xd8d0b8), 0, 0, 0, h); eyes(h, 0.05, 0.38, 0.15, 0.09);
      for (let k = 0; k < 5; k++) { const c = mesh(gCone(0.08, 0.5, 4), glowM(0x60c0ff), Math.cos(k / 5 * 6.28) * 0.4, 0.45, Math.sin(k / 5 * 6.28) * 0.4, h); }
      P.armL = pivot(body, -0.9, 3.0, 0); mesh(gBox(0.25, 1.6, 0.25), skin, 0, -0.8, 0, P.armL);
      P.armR = pivot(body, 0.9, 3.0, 0); mesh(gBox(0.25, 1.6, 0.25), skin, 0, -0.8, 0, P.armR);
      mesh(gCyl(0.07, 0.07, 3.8, 5), lam(0x3a2a1a), 0, -1.0, 0.3, P.armR);
      P.orb = mesh(gSph(0.35, 8), glowM(0x60c0ff), 0, 0.9, 0.3, P.armR);
      P.orbs = []; for (let k = 0; k < 3; k++) P.orbs.push(mesh(gSph(0.3, 8), glowM(0x80d0ff), 0, 3, 0, root));
      P.float = true;
      break;
    }
    case 'beast': {
      mesh(gBox(2.4, 2.2, 5.0), skin, 0, 2.4, 0, body);
      mesh(gBox(2.8, 2.6, 1.8), skin, 0, 2.7, 1.6, body);
      for (let k = 0; k < 6; k++) mesh(gCone(0.25, 1.0, 4), lam(0x6a1010), 0, 3.8, -1.6 + k * 0.7, body);
      const h = P.head = pivot(body, 0, 2.8, 2.8); mesh(gBox(1.5, 1.3, 1.6), skin, 0, 0, 0.3, h); mesh(gBox(1.0, 0.7, 1.2), skin, 0, -0.25, 1.4, h);
      mesh(gCone(0.25, 0.9, 4), lam(0x101010), -0.5, 0.9, -0.1, h).rotation.x = -0.6; mesh(gCone(0.25, 0.9, 4), lam(0x101010), 0.5, 0.9, -0.1, h).rotation.x = -0.6;
      eyes(h, 0.2, 1.1, 0.4, 0.12);
      mesh(gBox(0.9, 0.12, 0.1), glowM(0xffffff), 0, -0.55, 1.95, h);
      const leg = (x, z) => { const p = pivot(body, x, 1.6, z); mesh(gBox(0.6, 1.7, 0.6), skin, 0, -0.85, 0, p); return p; };
      P.legL = leg(-0.9, 1.6); P.legR = leg(0.9, 1.6); P.armL = leg(-0.9, -1.8); P.armR = leg(0.9, -1.8);
      P.tail = pivot(body, 0, 2.8, -2.5); mesh(gBox(0.4, 0.4, 2.4), skin, 0, 0, -1.2, P.tail);
      P.quad = true;
      break;
    }
    case 'general': {
      const arm = lam(0x301820, { map: tex('metal'), color: 0x50303a }); mats.push(arm);
      mesh(gBox(1.5, 1.5, 0.9), arm, 0, 2.6, 0, body);
      mesh(gBox(1.9, 0.5, 1.0), arm, 0, 3.4, 0, body);
      mesh(gBox(1.1, 0.7, 0.7), arm, 0, 1.7, 0, body);
      P.cape = mesh(gBox(1.7, 2.8, 0.06), lam(0x7a0a10), 0, 2.0, -0.55, body);
      const h = P.head = pivot(body, 0, 3.75, 0); mesh(gBox(0.7, 0.75, 0.7), arm, 0, 0.1, 0, h);
      mesh(gCone(0.12, 1.1, 4), lam(0x101010), -0.45, 0.6, 0, h).rotation.z = 0.7; mesh(gCone(0.12, 1.1, 4), lam(0x101010), 0.45, 0.6, 0, h).rotation.z = -0.7;
      mesh(gBox(0.5, 0.06, 0.02), eye, 0, 0.1, 0.36, h);
      P.armL = pivot(body, -1.05, 3.3, 0); mesh(gBox(0.42, 1.5, 0.42), arm, 0, -0.75, 0, P.armL);
      P.armR = pivot(body, 1.05, 3.3, 0); mesh(gBox(0.42, 1.5, 0.42), arm, 0, -0.75, 0, P.armR);
      P.legL = pivot(body, -0.4, 1.5, 0); mesh(gBox(0.5, 1.5, 0.5), arm, 0, -0.75, 0, P.legL);
      P.legR = pivot(body, 0.4, 1.5, 0); mesh(gBox(0.5, 1.5, 0.5), arm, 0, -0.75, 0, P.legR);
      mesh(gBox(0.22, 3.0, 0.45), lam(0x202028), 0, -2.3, 0.4, P.armR).rotation.x = 0.3;
      mesh(gBox(0.08, 2.8, 0.08), glowM(0xff3030), 0, -2.3, 0.62, P.armR).rotation.x = 0.3;
      break;
    }
    case 'king': {
      const dk = lam(0x1a0a20, { emissive: 0x14041a }); mats.push(dk);
      mesh(gBox(2.6, 2.6, 1.6), dk, 0, 3.6, 0, body);
      mesh(gCone(1.8, 2.8, 8), lam(0x2a0a30), 0, 1.4, 0, body);
      P.core = mesh(gSph(0.45, 8), glowM(0xff2060), 0, 3.8, 0.85, body);
      const h = P.head = pivot(body, 0, 5.4, 0.1); mesh(gBox(1.1, 1.2, 1.0), dk, 0, 0, 0, h);
      for (let k = -2; k <= 2; k++) mesh(gCone(0.12, 0.7, 4), glowM(0xffd060), k * 0.22, 0.85, 0, h);
      mesh(gCone(0.2, 1.6, 4), lam(0x101010), -0.7, 0.6, 0, h).rotation.z = 0.9; mesh(gCone(0.2, 1.6, 4), lam(0x101010), 0.7, 0.6, 0, h).rotation.z = -0.9;
      eyes(h, 0.1, 0.52, 0.25, 0.11);
      P.wingL = pivot(body, -1.0, 4.4, -0.6); wing(4.4, 3.0, 0x2a0a2a, -2.2, 0.2, P.wingL, 1);
      P.wingR = pivot(body, 1.0, 4.4, -0.6); wing(4.4, 3.0, 0x2a0a2a, 2.2, 0.2, P.wingR, -1);
      P.armL = pivot(body, -1.6, 4.6, 0); mesh(gBox(0.6, 2.4, 0.6), dk, 0, -1.2, 0, P.armL);
      P.armR = pivot(body, 1.6, 4.6, 0); mesh(gBox(0.6, 2.4, 0.6), dk, 0, -1.2, 0, P.armR);
      mesh(gCyl(0.1, 0.1, 5.5, 6), lam(0x2a1a10), 0, -1.8, 0.4, P.armR);
      P.orb = mesh(gSph(0.5, 10), glowM(0xd040ff), 0, 1.0, 0.4, P.armR);
      P.float = true;
      break;
    }
    case 'ashgod': {
      // 邪神：夜空のように暗い外套、金の角と光輪、広げた翼、胸の光る核
      const ash = lam(0x2a2040, { emissive: 0x1c1038, side: THREE.DoubleSide }); mats.push(ash);
      const trim = lam(0xd8b860, { emissive: 0x4a3a10 }); mats.push(trim);
      const cloak = new THREE.MeshBasicMaterial({ color: 0x150d2c, side: THREE.DoubleSide }); // 裾の外套は光を受けない暗い色
      // 外套の裾は筒のまま下を開けておく（下から見上げても、白い底が見えないように）
      mesh(new THREE.ConeGeometry(2.2, 6, 22, 1, true), ash, 0, 3.0, 0, body);
      mesh(new THREE.ConeGeometry(2.9, 3.2, 22, 1, true), cloak, 0, 1.6, 0, body);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const sp = mesh(gCone(0.35, 1.8, 10), ash, Math.cos(a) * 2.6, 0.7, Math.sin(a) * 2.6, body); sp.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); }
      mesh(gSph(1.6, 22), ash, 0, 5.8, 0, body).scale.set(1.2, 1, 0.8);
      P.core = mesh(gSph(0.7, 16), glowM(0xffe8a0), 0, 5.9, 1.2, body);
      mesh(new THREE.TorusGeometry(1.0, 0.07, 8, 36), trim, 0, 5.9, 1.15, body);
      const h = P.head = pivot(body, 0, 7.6, 0); mesh(gSph(0.9, 22), ash, 0, 0, 0, h);
      for (const [yy, ww] of [[0.28, 0.46], [0.08, 0.6], [-0.12, 0.46]]) mesh(gBox(ww, 0.08, 0.06), glowM(0xffe8a0), 0, yy, 0.86, h);
      for (const sx of [-1, 1]) { const hn = mesh(gCone(0.17, 2.0, 10), trim, sx * 0.55, 0.95, 0, h); hn.rotation.z = -sx * 0.55; }
      P.halo = mesh(new THREE.TorusGeometry(2.4, 0.1, 8, 56), glowM(0xfff0c0), 0, 8.1, -0.7, body);
      for (const sx of [-1, 1]) {
        const arm = sx < 0 ? (P.armL = pivot(body, -2.2, 6.4, 0)) : (P.armR = pivot(body, 2.2, 6.4, 0));
        mesh(gBox(0.7, 4.0, 0.7), ash, 0, -2.0, 0, arm);
        for (let k = 0; k < 3; k++) mesh(gCone(0.13, 1.0, 8), trim, (k - 1) * 0.24, -4.3, 0.1, arm).rotation.x = Math.PI;
      }
      P.wingL = pivot(body, -1.4, 6.6, -0.7); wing(6.2, 4.6, 0x1c1236, -3.1, 0.4, P.wingL, 1);
      P.wingR = pivot(body, 1.4, 6.6, -0.7); wing(6.2, 4.6, 0x1c1236, 3.1, 0.4, P.wingR, -1);
      P.orbs = []; for (let k = 0; k < 6; k++) P.orbs.push(mesh(gSph(0.4, 12), glowM(0xfff0c0), 0, 4, 0, root));
      P.float = true;
      break;
    }
  }
  // 魔石・核のまわりの光
  for (const o of [P.orb, P.core]) if (o) { const r = o.geometry.parameters.radius || 0.3; o.add(glowSprite(o.material.color.getHex(), r * 6)); }
  // 亡霊は半透明
  if (type === 'wraith') root.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = 0.55; o.material.depthWrite = false; } });
  // 地面の影（丸い暗がり）
  const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; const sr = T.rad * 1.6; sh.scale.set(sr, sr, 1); root.add(sh); P.shadow = sh;
  if (T.scale) body.scale.setScalar(T.scale);
  mergeStatic(root, P);
  P.mats = mats; P.skin = skin;
  return P;
}
// 同じ親・同じ材質の部品を1つの形にまとめる（描画の回数を減らす）。動かす部品（P の中で名前のついたもの）は、そのまま残す
function mergeStatic(root, P) {
  const keep = new Set();
  const add = v => { if (!v) return; if (Array.isArray(v)) v.forEach(add); else if (v.isObject3D) keep.add(v); };
  for (const k in P) add(P[k]);
  const groups = []; root.traverse(n => { if (n.isGroup) groups.push(n); });
  for (const g of groups) {
    const by = new Map();
    for (const c of g.children) if (c.isMesh && !keep.has(c) && c.geometry.index && !Array.isArray(c.material) && c.visible) { (by.get(c.material) || by.set(c.material, []).get(c.material)).push(c); }
    for (const [mat, list] of by) {
      if (list.length < 2) continue;
      const pos = [], nor = [], uv = [], idx = []; let off = 0;
      for (const m of list) {
        m.updateMatrix(); const ge = m.geometry.clone(); ge.applyMatrix4(m.matrix);
        pos.push(...ge.attributes.position.array); nor.push(...ge.attributes.normal.array); uv.push(...ge.attributes.uv.array);
        for (const i of ge.index.array) idx.push(i + off);
        off += ge.attributes.position.count; ge.dispose();
        g.remove(m);
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      mg.setIndex(off < 65535 ? new THREE.Uint16BufferAttribute(idx, 1) : new THREE.Uint32BufferAttribute(idx, 1));
      mg.userData.own = true;
      g.add(new THREE.Mesh(mg, mat));
    }
  }
}
const shadowGeo = new THREE.CircleGeometry(1, 16);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false });
shadowGeo.userData.shared = true; shadowMat.userData.shared = true; // 全員で使い回す影：片付けのときに捨てない

// ---------- 敵の弾 ----------
const shots = [];
const shotGeo = new THREE.SphereGeometry(0.22, 16, 12);
let shotPool = [];
function shotMesh(color) {
  let m = shotPool.pop();
  if (!m) {
    m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color }));
    // 弾のまわりのにじむ光
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
    gl.scale.set(2.6, 2.6, 1); m.add(gl); m.userData.glow = gl;
  }
  m.material.color.set(color); if (m.userData.glow) m.userData.glow.material.color.set(color); m.visible = true; G.scene.add(m); return m;
}
export function fireShot(x, y, z, tx, ty, tz, speed, dmg, color, size = 1, opt = {}) {
  const dx = tx - x, dy = ty - y, dz = tz - z, d = Math.hypot(dx, dy, dz) || 1;
  const m = shotMesh(color); m.scale.setScalar(size); m.position.set(x, y, z);
  shots.push({ m, x, y, z, vx: dx / d * speed, vy: dy / d * speed, vz: dz / d * speed, dmg, color, r: 0.3 * size, life: opt.life || 5, home: opt.home || 0, grav: opt.grav || 0, splash: opt.splash || 0, target: opt.target || null });
}

// 地面を走る衝撃波（跳べば避けられる）
const waves = [];
const waveGeo = new THREE.RingGeometry(0.92, 1, 48); waveGeo.rotateX(-Math.PI / 2);
export function shockwave(x, z, speed, maxR, dmg, color) {
  const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.set(x, 0.15, z); G.scene.add(m);
  waves.push({ m, x, z, R: 0.5, speed, maxR, dmg, hit: false, color });
}

// ---------- 敵 ----------
export class Enemy {
  constructor(type, x, z, opt = {}) {
    const T = TYPES[type];
    this.type = type; this.T = T;
    this.P = buildModel(type);
    this.mesh = this.P.root;
    this.x = x; this.z = z; this.y = T.fly ? T.fly : 0; this.baseY = this.y;
    this.vx = 0; this.vz = 0; this.yaw = rand(0, 6.28);
    const hpMul = opt.hpMul || 1;
    this.maxHp = this.hp = Math.round(T.hp * hpMul);
    this.dmgMul = opt.dmgMul || 1;
    this.speed = T.speed * (opt.speedMul || 1);
    this.state = 'spawn'; this.t = 0; this.atkCD = rand(0.5, 1.5); this.anim = rand(0, 6);
    this.stun = 0; this.slow = 0; this.burn = 0; this.burnT = 0; this.flashT = 0;
    this.alive = true; this.dead = false; this.losT = 0; this.canSee = false;
    this.elite = opt.elite || null;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.stepT = rand(0, 0.4);
    this.isBoss = !!T.boss; this.dodgeCD = 0; this.guard = 0;
    // ボスの頭対策：周回の段階（headTier 0〜4）が上がるほど、頭を撃たれたときの対応が増える
    this.headTier = this.isBoss ? Math.min(4, opt.headTier || 0) : 0;
    this.hg = this.isBoss ? { heat: 0, heatT: 0, streak: 0, streakT: 0, guardT: 0, hardT: 0, exposeT: 0, cd: 5, sideCD: 0, said: 0, fx: null } : null;
    this.phase = 1; this.queue = []; this.patT = 2.5; this.minions = 0;
    this.scale = (opt.scale || 1) * (T.size || 1) * (this.elite ? 1.22 : 1);
    this.mesh.scale.setScalar(this.scale);
    this.rad = T.rad * this.scale;
    this.spawnT = this.isBoss ? 2.2 : 0.7;
    if (this.elite) this.decorateElite();
    this.mesh.position.set(x, -3, z);
    if (G.shadows) this.mesh.traverse(o => { if (o.isMesh && o !== this.P.shadow) o.castShadow = true; });
    G.scene.add(this.mesh);
    // 湧いた場所の魔法陣
    FX.ring(x, z, 1.2 * this.scale, this.isBoss ? 0xff3050 : 0xb050ff, 0.8, this.isBoss ? 80 : 30);
  }

  decorateElite() {
    const col = { shield: 0x60c0ff, split: 0x80ff80, phantom: 0xd0d0ff, swift: 0xffd040, volatile: 0xff7020, rage: 0xff3040, regen: 0x60ff90 }[this.elite];
    this.maxHp = this.hp = Math.round(this.hp * 2.4);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    aura.scale.set(3, 3, 1); aura.position.y = this.T.body.y; this.mesh.add(aura); this.aura = aura;
    if (this.elite === 'swift') this.speed *= 1.5;
    if (this.elite === 'phantom') this.P.mats.forEach(m => { m.transparent = true; m.opacity = 0.5; });
  }

  // 当たりの球（世界の座標）
  sphere(which) {
    const s = which === 'head' ? this.T.head : this.T.body;
    const f = (s.f || 0) * this.scale;
    return { x: this.x + Math.sin(this.yaw) * f, y: this.y + s.y * this.scale, z: this.z + Math.cos(this.yaw) * f, r: s.r * this.scale * (which === 'head' ? 1.15 : 1) };
  }

  // 傷を受ける。倒れたら true
  damage(dmg, o = {}) {
    if (!this.alive || this.state === 'spawn' && this.t < 0.3) return false;
    let d = dmg;
    if (this.hg) d = this.bossHeadReact(d, o);
    // 盾（正面から撃たれると軽くなる）
    if ((this.T.shield || this.elite === 'shield') && !o.ignoreShield && o.fromX !== undefined) {
      const ax = o.fromX - this.x, az = o.fromZ - this.z;
      const front = Math.cos(angDiff(this.yaw, Math.atan2(ax, az))) > 0.45;
      if (front && !o.crit) { d *= 1 - (this.T.shield || 0.5); o.blocked = true; }
    }
    if (this.guard > 0) { d *= 0.35; o.blocked = true; }
    o.dealt = d;
    this.lastHitT = this.t;
    this.hp -= d; this.flashT = 0.08;
    if (o.elem === 'fire') { this.burn = 3; this.burnDmg = 4; }
    if (o.elem === 'poison') { this.burn = 5; this.burnDmg = 7; }
    if (o.elem === 'ice') { this.slow = Math.max(this.slow, 2.5); }
    if (o.stun) this.stun = Math.max(this.stun, o.stun);
    if (o.kx && !this.T.heavy && !this.isBoss) { this.vx += o.kx; this.vz += o.kz; }
    // 撃たれたら気付く
    if (this.state === 'idle') this.state = 'chase';
    if (this.type === 'knight' && Math.random() < 0.35 && this.dodgeCD <= 0) this.dodge();
    if (this.hp <= 0) { this.die(o); return true; }
    if (this.isBoss && this.phase === 1 && this.hp < this.maxHp * 0.5) this.enterPhase2();
    return false;
  }

  // ---------- ボスの頭対策 ----------
  // 頭への一撃：ボスには倍率を半分にし、続けて当てるほど効きにくくする（頭ばかりで一瞬で倒されないように）。
  // 撃たれ続けると、頭を守る・硬くする・飛ぶ魔物を割り込ませる。守っている間は、動きと攻めが鈍り、胴が脆くなる。
  // 守りが解けたあとの数秒は、頭が割れて大きく通る（プレイヤーへのごほうび）
  bossHeadReact(d, o) {
    const hg = this.hg, L = this.headTier;
    if (o.head) {
      // 散弾杖のように、1回の発砲で何粒も頭に当たっても、1回として数える
      const newShot = o.shot === undefined || o.shot !== hg.lastShot; hg.lastShot = o.shot;
      if (newShot) hg.streak = (hg.streakT > 0 ? hg.streak : 0) + 1;
      hg.streakT = 2.0; // 2秒あけると、また「最初の1発」に戻る
      // 最初の1発は、会心の倍率を満額で通す。続けて当てるほど、倍率の上乗せ分が減っていく（4発目以降は3割まで。胴撃ちよりは常に強い）
      const portion = Math.max(0.3, 1 - (hg.streak - 1) * 0.25);
      d = o.base !== undefined ? o.base * (1 + (o.mult - 1) * portion) : d * (0.7 + 0.3 * portion);
      d = Math.min(d, Math.max(this.maxHp * (hg.streak <= 1 ? 0.05 : 0.025), o.base || 0)); // 一発で削れる量の上限（最初の1発は大きく通す）。ただし胴撃ちより弱くはしない
      if (hg.exposeT > 0) { d *= 1.5; o.exposed = true; }
      if (hg.guardT > 0 || hg.hardT > 0) { d *= hg.hardT > 0 ? 0.08 : 0.25; o.guarded = true; this.headSay('頭を守っている！ 胴を狙え', 3.5); }
      else {
        if (newShot) hg.heat++; hg.heatT = 3.5;
        const need = [4, 3, 3, 3, 2][L];
        if (hg.cd <= 0 && hg.heat >= need && hg.exposeT <= 0) this.startHeadGuard();
        else if (hg.sideCD <= 0 && Math.random() < [0.6, 0.5, 0.4, 0.3, 0.25][L]) this.bossSidestep();
      }
    } else if (hg.guardT > 0 || hg.hardT > 0) { d *= 1.3; o.exposedBody = true; }
    return d;
  }
  headSay(t, gap) { const hg = this.hg; if (hg.said <= 0) { hg.said = gap; emit('toast', t); } }
  bossSidestep() {
    const p = G.player, hg = this.hg; hg.sideCD = 7;
    const a = Math.atan2(p.pos.x - this.x, p.pos.z - this.z) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    this.vx += Math.sin(a) * 24; this.vz += Math.cos(a) * 24;
    FX.burst(this.x, 1.5, this.z, 0xff6060, 14, 4, 0.4, 0.4); sfx('swing', this.pan(), 0.6);
  }
  startHeadGuard() {
    const hg = this.hg, L = this.headTier; hg.heat = 0;
    if (L >= 3 && Math.random() < 0.7) { hg.hardT = 5; this.headSay('頭が硬化した！ 胴を狙え', 3.5); }
    else { hg.guardT = [2.2, 3.0, 3.4, 3.6, 4.0][L]; this.headSay('頭を守っている！ 胴を狙え', 3.5); }
    sfx('shieldhit', this.pan(), 0.9);
    if (L >= 2) this.interposeFlyers(L >= 3 ? 2 : 1);
  }
  endHeadGuard() {
    const hg = this.hg, L = this.headTier;
    hg.cd = [16, 13, 11, 9.5, 8][L]; hg.exposeT = 3.5;
    this.stun = Math.max(this.stun, 0.7);
    emit('toast', '頭が割れた！ 今だ！'); sfx('crit', this.pan(), 0.9);
    const s = this.sphere('head'); FX.burst(s.x, s.y, s.z, 0xffd060, 30, 6, 0.4, 0.6); FX.ring(this.x, this.z, 2.5, 0xffd060, 0.6, 36);
  }
  tickHeadGuard(dt) {
    const hg = this.hg;
    hg.said -= dt; hg.cd -= dt; hg.sideCD -= dt; hg.streakT -= dt; hg.heatT -= dt; if (hg.heatT <= 0) hg.heat = 0;
    const was = hg.guardT > 0 || hg.hardT > 0;
    if (hg.guardT > 0) hg.guardT -= dt; if (hg.hardT > 0) hg.hardT -= dt; if (hg.exposeT > 0) hg.exposeT -= dt;
    if (was && hg.guardT <= 0 && hg.hardT <= 0) this.endHeadGuard();
    // 頭のまわりの光：守り＝青、硬化＝白い大きな輪、割れた＝金
    const on = hg.guardT > 0 || hg.hardT > 0 || hg.exposeT > 0;
    if (on && !hg.fx && this.P.head) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0x9ad8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
      sp.renderOrder = 3; this.P.head.add(sp); hg.fx = sp;
    }
    if (hg.fx) {
      hg.fx.visible = on;
      if (on) {
        const r = Math.max(2.4, this.T.head.r * 7) * (hg.hardT > 0 ? 1.4 : 1) * (1 + Math.sin(this.anim * 14) * 0.06);
        hg.fx.scale.set(r, r, 1);
        hg.fx.material.color.setHex(hg.exposeT > 0 && hg.guardT <= 0 && hg.hardT <= 0 ? 0xffd060 : hg.hardT > 0 ? 0xe8f0ff : 0x9ad8ff);
      }
    }
  }
  // 飛ぶ魔物を、プレイヤーとボスの頭を結ぶ線の上に割り込ませる
  interposeFlyers(n) {
    for (let k = 0; k < n; k++) {
      const type = k === 0 && Math.random() < 0.5 ? 'gargoyle' : 'imp';
      const a = rand(0, 6.28), e = new Enemy(type, this.x + Math.cos(a) * 3, this.z + Math.sin(a) * 3, { hpMul: 1.3, dmgMul: this.dmgMul * 0.8, noMerge: true });
      e.interpose = this; e.interposeT = (this.hg.hardT > 0 ? 5 : this.hg.guardT) + 1.0; e.interOff = (k - (n - 1) / 2) * 1.6;
      G.enemies.push(e);
    }
    emit('toast', '飛ぶ魔物が割り込んできた！');
  }
  updateInterpose(dt) {
    const b = this.interpose, pl = G.player, h = b.sphere('head');
    const dx = pl.pos.x - h.x, dz = pl.pos.z - h.z, d = Math.hypot(dx, dz) || 1;
    const k = Math.min(d * 0.45, 3.4) / d;
    const side = this.interOff || 0;
    const tx = h.x + dx * k + (-dz / d) * side, tz = h.z + dz * k + (dx / d) * side;
    const ty = Math.max(1.3, h.y + (pl.pos.y - h.y) * k);
    const a = Math.min(1, dt * 6);
    this.x += (tx - this.x) * a; this.z += (tz - this.z) * a; this.y += (ty - this.y) * a;
    const pos = { x: this.x, z: this.z }; G.level.collide(pos, this.rad); this.x = pos.x; this.z = pos.z;
    this.yaw = Math.atan2(pl.pos.x - this.x, pl.pos.z - this.z);
    if (this.state === 'spawn') this.state = 'chase';
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.yaw;
    const P = this.P; if (P.shadow) P.shadow.position.y = -this.y + 0.03;
    if (P.wingL) { const f = Math.sin(this.anim * 12) * 0.6; P.wingL.rotation.y = f; P.wingR.rotation.y = -f; }
  }

  die(o) {
    this.alive = false; this.dead = true; this.deathT = 0;
    const s = this.sphere('body');
    FX.deathBurst(s.x, s.y, s.z, this.T.eye, this.isBoss ? 4 : this.T.heavy ? 2 : 1);
    sfx('kill', 0, this.isBoss ? 1.5 : 0.8);
    if (this.isBoss) { FX.explosion(s.x, s.y, s.z, this.T.eye, 8); sfx('explode'); }
    emit('kill', this, o);
    // 爆裂：倒すと足もとに魔法陣が出て、すこし遅れて爆発する（離れるか、回避で避けられる）
    if (this.elite === 'volatile') {
      const bx = this.x, bz = this.z, R = 3.6, dmg = this.T.dmg * 1.3 * this.dmgMul;
      FX.ring(bx, bz, R, 0xff6020, 0.85, 44); FX.ring(bx, bz, R * 0.5, 0xffa040, 0.85, 24); sfx('windup', this.pan(), 0.7);
      // 一時停止などをはさんでも、遊んでいる最中に爆発する（古い出撃への予約は捨てる）
      const run0 = G.run, explode = () => {
        if (!G.run || G.run !== run0 || G.mode !== 'play') return;
        FX.explosion(bx, 0.8, bz, 0xff7a30, R * 0.8); sfx('explode', 0, 0.7); G.shake = Math.max(G.shake || 0, 0.3);
        const pl = G.player; if (pl && !pl.dead && Math.hypot(pl.pos.x - bx, pl.pos.z - bz) < R && pl.feet < 0.7) pl.hurt(dmg, bx, bz);
      }, boom = (n = 0) => {
        if (!G.run || G.run !== run0) return;
        if (G.mode !== 'play') { if (n < 300) setTimeout(() => boom(n + 1), 300); return; }
        // 一時停止をはさんだときは、再開してから魔法陣をもう一度出し、すこし待ってから爆発する（前触れなしに爆発しないように）
        if (n > 0) { FX.ring(bx, bz, R, 0xff6020, 0.45, 44); setTimeout(explode, 450); } else explode();
      };
      setTimeout(boom, 850);
    }
    if (this.elite === 'split') {
      for (let k = 0; k < 2; k++) emit('spawnMinion', 'goblin', this.x + rand(-1, 1), this.z + rand(-1, 1), { scale: 0.8, hpMul: 0.6 });
    }
  }

  dodge() {
    const p = G.player; const a = Math.atan2(p.pos.x - this.x, p.pos.z - this.z) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    this.vx += Math.sin(a) * 12; this.vz += Math.cos(a) * 12; this.dodgeCD = 2.5;
    FX.burst(this.x, 1, this.z, 0xff3030, 10, 3, 0.4, 0.3);
  }

  enterPhase2() {
    this.phase = 2; this.queue = []; this.patT = 1.2;
    sfx('growl', 0, 1.5); sfx('boom_low');
    FX.ring(this.x, this.z, 6, this.T.eye, 1.0, 80);
    emit('bossPhase', this);
  }

  update(dt) {
    // 狙う相手：ふだんはプレイヤー。仲間がいれば、近くて目を引く仲間を狙うこともある（allies.js が決める）
    const T = this.T, P = this.P, pl = this.focus && this.focus.alive && !this.isBoss ? this.focus : G.player;
    this.t += dt; this.anim += dt;
    if (this.dead) {
      this.deathT += dt;
      this.mesh.position.y = this.y - this.deathT * 1.5;
      this.mesh.rotation.z = Math.min(1.4, this.deathT * 3);
      this.mesh.scale.setScalar(this.scale * Math.max(0.01, 1 - this.deathT * 1.3));
      return this.deathT < 0.8;
    }
    // 湧き出る途中
    if (this.state === 'spawn') {
      const k = Math.min(1, this.t / this.spawnT);
      this.mesh.position.set(this.x, this.y - (1 - k) * 2.8 * this.scale, this.z);
      this.yaw = Math.atan2(pl.pos.x - this.x, pl.pos.z - this.z); this.mesh.rotation.y = this.yaw;
      if (Math.random() < dt * 30) FX.spawn(this.x + rand(-1, 1), 0.1, this.z + rand(-1, 1), 0, rand(1, 3), 0, this.isBoss ? 0xff3050 : 0xb050ff, 0.4, 0.6);
      if (k >= 1) { this.state = 'chase'; this.t = 0; }
      return true;
    }
    if (this.flashT > 0) { this.flashT -= dt; P.skin.emissive.setHex(this.flashT > 0 ? 0xffffff : P.skin.userData.base); P.skin.emissiveIntensity = this.flashT > 0 ? 0.6 : 1; }
    if (this.burn > 0) {
      this.burn -= dt; this.burnT -= dt;
      if (this.burnT <= 0) { this.burnT = 0.5; this.hp -= (this.burnDmg || 4); this.flashT = 0.04; if (this.hp <= 0) { this.die({ elem: 'fire' }); return true; } }
      if (Math.random() < dt * 20) FX.spawn(this.x + rand(-0.3, 0.3), this.y + rand(0.5, 1.5) * this.scale, this.z + rand(-0.3, 0.3), 0, 2, 0, (this.burnDmg || 4) > 5 ? 0x70e060 : 0xff6a20, 0.3, 0.4);
    }
    // 激昂：体力が半分を切ると、赤く光って速くなる
    if (this.elite === 'rage' && !this.enraged && this.hp < this.maxHp * 0.5) { this.enraged = true; this.speed *= 1.55; this.flashT = 0.3; if (this.aura) { this.aura.material.color.set(0xff2020); this.aura.material.opacity = 0.9; this.aura.scale.set(4, 4, 1); } sfx('growl', this.pan(), 0.8); FX.burst(this.x, 1.2, this.z, 0xff4030, 24, 5, 0.3, 0.6); }
    // 再生：しばらく撃たれていないと、体力がじわじわ戻る（撃ち続けて倒す）
    if (this.elite === 'regen' && this.t - (this.lastHitT || 0) > 2.2 && this.hp < this.maxHp) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.04 * dt); if (Math.random() < dt * 8) FX.spawn(this.x + rand(-0.4, 0.4), 0.3, this.z + rand(-0.4, 0.4), 0, 1.6, 0, 0x60ff90, 0.2, 0.7); }
    if (this.dodgeCD > 0) this.dodgeCD -= dt;
    if (this.guard > 0) this.guard -= dt;
    let tsc = G.enemyTime || 1;
    if (this.hg) { this.tickHeadGuard(dt); if (this.hg.guardT > 0 || this.hg.hardT > 0) tsc *= 0.6; } // 頭を守っている間は、動きも攻めも鈍る
    if (this.slow > 0) { this.slow -= dt; tsc *= 0.5; }
    if (this.stun > 0) { this.stun -= dt; tsc = 0; if (Math.random() < dt * 10) FX.spawn(this.x, this.y + (T.head.y + 0.4) * this.scale, this.z, rand(-1, 1), 0.5, rand(-1, 1), 0xffff80, 0.25, 0.4); }
    const edt = dt * tsc;

    if (this.interpose && this.interposeT > 0 && this.interpose.alive && !this.isBoss) { this.interposeT -= dt; this.updateInterpose(dt); return true; }
    const dx = pl.pos.x - this.x, dz = pl.pos.z - this.z, dist = Math.hypot(dx, dz);
    const toYaw = Math.atan2(dx, dz);
    this.losT -= dt;
    if (this.losT <= 0) { this.losT = 0.25 + Math.random() * 0.1; this.canSee = G.level.los(this.x, this.z, pl.pos.x, pl.pos.z); }

    let mvx = 0, mvz = 0, face = toYaw, run = 0;
    const L = G.level;
    const goTo = (spd) => {
      let tx, tz;
      if (this.canSee && dist < 14) { tx = pl.pos.x; tz = pl.pos.z; }
      else { const f = L.flowTarget(this.x, this.z); if (f) { tx = f.x; tz = f.z; } else { tx = pl.pos.x; tz = pl.pos.z; } }
      const ax = tx - this.x, az = tz - this.z, d = Math.hypot(ax, az) || 1;
      mvx = ax / d * spd; mvz = az / d * spd; face = Math.atan2(ax, az); run = 1;
    };

    if (this.isBoss) this.bossAI(edt, dist, toYaw, goTo, (x, z) => { mvx = x; mvz = z; run = 1; });
    else switch (T.ai) {
      case 'melee': case 'brute': case 'duelist': case 'lunge': {
        if (this.state === 'wind') {
          face = this.yaw; this.windT -= edt;
          if (T.ai === 'lunge' && this.windT < 0.12 && !this.lunged) { this.lunged = true; this.vx += Math.sin(this.yaw) * 13; this.vz += Math.cos(this.yaw) * 13; }
          if (this.windT <= 0) {
            this.state = 'recover'; this.recT = 0.45;
            if (T.ai === 'brute') { sfx('slam', this.pan(), 0.8); FX.ring(this.x + Math.sin(this.yaw) * 2.5, this.z + Math.cos(this.yaw) * 2.5, 2.5, 0xffaa60, 0.5, 30); G.shake = Math.max(G.shake || 0, 0.5); }
            else sfx('swing', this.pan(), 0.6);
            const hx = this.x + Math.sin(this.yaw) * T.reach * 0.5 * this.scale, hz = this.z + Math.cos(this.yaw) * T.reach * 0.5 * this.scale;
            const hd = Math.hypot(pl.pos.x - hx, pl.pos.z - hz);
            if (hd < T.reach * 0.75 * this.scale + 0.4 && (!this.T.fly || this.y < 3)) pl.hurt(T.dmg * this.dmgMul, this.x, this.z);
          }
        } else if (this.state === 'recover') {
          this.recT -= edt; face = this.yaw; if (this.recT <= 0) this.state = 'chase';
        } else {
          if (dist < T.reach * this.scale && this.atkCD <= 0 && this.canSee) {
            this.state = 'wind'; this.windT = T.wind; this.lunged = false; this.atkCD = T.cd;
            sfx(T.heavy ? 'growl' : 'windup', this.pan(), 0.5);
          } else if (T.ai === 'duelist' && dist < 7 && dist > 3 && this.canSee) {
            // 間合いを測りながら横へ回り込む
            const a = toYaw + this.strafe * Math.PI / 2;
            mvx = Math.sin(a) * this.speed * 0.7 + dx / dist * this.speed * 0.4; mvz = Math.cos(a) * this.speed * 0.7 + dz / dist * this.speed * 0.4; run = 1;
            if (Math.random() < dt * 0.6) this.strafe *= -1;
          } else if (dist > T.reach * 0.7 * this.scale) goTo(this.speed);
        }
        break;
      }
      case 'ranged': case 'caster': {
        if (this.state === 'wind') {
          this.windT -= edt; face = toYaw;
          if (P.orb) P.orb.scale.setScalar(1 + (1 - this.windT / T.wind) * 1.2);
          if (this.windT <= 0) {
            this.state = 'chase';
            if (P.orb) P.orb.scale.setScalar(1);
            const s = this.sphere('body');
            if (T.ai === 'caster' && this.minions < 3 && Math.random() < 0.45) {
              sfx('cast', this.pan(), 0.7);
              const kind = pick(G.run && G.run.pool ? G.run.pool.filter(k => k !== 'priest' && k !== 'ogre') : ['goblin']) || 'goblin';
              for (let k = 0; k < 2; k++) emit('spawnMinion', kind, this.x + rand(-3, 3), this.z + rand(-3, 3), {});
              this.minions += 2;
            } else {
              sfx('cast', this.pan(), 0.5);
              const n = T.ai === 'caster' ? 3 : 1;
              for (let k = 0; k < n; k++) {
                const off = (k - (n - 1) / 2) * 1.4;
                const ox = Math.cos(toYaw) * off, oz = -Math.sin(toYaw) * off;
                fireShot(s.x, s.y + 0.4, s.z, pl.pos.x + ox, pl.pos.y - 0.2, pl.pos.z + oz, T.shotSpeed || 13, T.dmg * this.dmgMul, T.shot, 1.2, { home: T.ai === 'caster' ? 0.6 : 0, target: pl === G.player ? null : pl });
              }
            }
          }
        } else {
          if (!this.canSee || dist > T.reach) goTo(this.speed);
          else if (dist < 7) { mvx = -dx / dist * this.speed; mvz = -dz / dist * this.speed; run = 1; }
          else { const a = toYaw + this.strafe * Math.PI / 2; mvx = Math.sin(a) * this.speed * 0.6; mvz = Math.cos(a) * this.speed * 0.6; run = 0.6; if (Math.random() < dt * 0.5) this.strafe *= -1; }
          if (this.canSee && dist < T.reach && this.atkCD <= 0) { this.state = 'wind'; this.windT = T.wind; this.atkCD = T.cd * rand(0.8, 1.3); }
        }
        break;
      }
      case 'bomber': {
        // 近づくと導火線に火がつき、すこし遅れて自爆する（離れるか回避で避けられる）
        if (this.state === 'wind') {
          face = toYaw; this.windT -= edt;
          const k = 1 - this.windT / T.wind;
          mvx = dx / (dist || 1) * this.speed * 0.25; mvz = dz / (dist || 1) * this.speed * 0.25; run = 1;
          this.flashT = Math.floor(this.windT * 14) % 2 ? 0.07 : 0;
          if (P.bomb) P.bomb.scale.setScalar(1 + k * 0.5);
          if (this.windT <= 0) {
            const R = 3.6, ex = this.x, ez = this.z;
            FX.explosion(ex, 0.9, ez, 0xff7a30, R * 0.9); sfx('explode', this.pan(), 0.8); G.shake = Math.max(G.shake || 0, 0.4);
            if (dist < R && pl.feet < 0.7) pl.hurt(T.dmg * this.dmgMul, ex, ez);
            for (const a of G.allies) if (a.alive && Math.hypot(a.pos.x - ex, a.pos.z - ez) < R) a.hurt(T.dmg * this.dmgMul * 0.8, ex, ez);
            this.hp = 0; this.die({ selfdestruct: true });
          }
        } else if (dist < 2.5 && this.canSee) { this.state = 'wind'; this.windT = T.wind; sfx('windup', this.pan(), 0.6); }
        else goTo(this.speed);
        break;
      }
      case 'flyer': {
        if (this.state === 'dive') {
          this.diveT -= edt;
          mvx = this.dvx; mvz = this.dvz; face = Math.atan2(mvx, mvz); run = 1;
          this.y = Math.max(1.0, this.y - edt * 8);
          if (dist < 2.2 && !this.hitDone) { this.hitDone = true; pl.hurt(T.dmg * this.dmgMul, this.x, this.z); }
          if (this.diveT <= 0) { this.state = 'chase'; }
        } else if (this.state === 'wind') {
          this.windT -= edt; face = toYaw;
          if (this.windT <= 0) { this.state = 'dive'; this.diveT = 0.9; this.hitDone = false; const d = dist || 1; this.dvx = dx / d * 15; this.dvz = dz / d * 15; sfx('shriek', this.pan(), 0.6); }
        } else {
          this.y += (this.baseY - this.y) * Math.min(1, dt * 2);
          if (dist > 9 || !this.canSee) goTo(this.speed);
          else { const a = toYaw + this.strafe * Math.PI / 2; mvx = Math.sin(a) * this.speed; mvz = Math.cos(a) * this.speed; run = 1; }
          if (this.canSee && dist < 12 && this.atkCD <= 0) { this.state = 'wind'; this.windT = T.wind; this.atkCD = T.cd; sfx('windup', this.pan(), 0.4); }
        }
        break;
      }
    }
    this.atkCD -= edt;

    // 移動（勢いを残して、滑らかに）
    const acc = Math.min(1, edt * 10);
    this.vx += (mvx - this.vx) * acc; this.vz += (mvz - this.vz) * acc;
    this.x += this.vx * edt; this.z += this.vz * edt;
    const pos = { x: this.x, z: this.z };
    L.collide(pos, this.rad); this.x = pos.x; this.z = pos.z;
    // プレイヤーに重ならない
    if (dist < this.rad + 0.5 && dist > 0.01) { const push = (this.rad + 0.5 - dist); this.x -= dx / dist * push; this.z -= dz / dist * push; }
    this.yaw += angDiff(this.yaw, face) * Math.min(1, edt * (this.isBoss ? 4 : 8));

    // 見た目
    const spd = Math.hypot(this.vx, this.vz);
    const ph = this.anim * (P.quad ? 10 : 8) * Math.min(1.5, spd / 3 + 0.2);
    const sw = Math.min(1, spd / 3);
    const bob = P.float ? Math.sin(this.anim * 2) * 0.15 : Math.abs(Math.sin(ph)) * 0.08 * sw;
    this.mesh.position.set(this.x, this.y + bob, this.z);
    this.mesh.rotation.y = this.yaw;
    if (P.shadow) { P.shadow.position.y = -this.y - bob + 0.03; }
    if (P.quad) {
      if (P.legL) { P.legL.rotation.x = Math.sin(ph) * 0.7 * sw; P.legR.rotation.x = -Math.sin(ph) * 0.7 * sw; P.armL.rotation.x = -Math.sin(ph) * 0.7 * sw; P.armR.rotation.x = Math.sin(ph) * 0.7 * sw; }
      if (P.tail) P.tail.rotation.y = Math.sin(this.anim * 6) * 0.4;
      if (P.head) P.head.rotation.x = this.state === 'wind' ? -0.4 : Math.sin(ph * 0.5) * 0.08;
    } else {
      if (P.legL) { P.legL.rotation.x = Math.sin(ph) * 0.8 * sw; P.legR.rotation.x = -Math.sin(ph) * 0.8 * sw; }
      if (P.armL) P.armL.rotation.x = -Math.sin(ph) * 0.6 * sw;
      if (P.armR) {
        if (this.state === 'wind') P.armR.rotation.x = -2.4 * Math.min(1, (T.wind - this.windT) / T.wind * 1.5);
        else if (this.state === 'recover') P.armR.rotation.x = 0.8;
        else if (this.atk && this.atk > 0) { /* ボスの攻撃 */ }
        else P.armR.rotation.x = Math.sin(ph) * 0.6 * sw;
      }
    }
    if (P.wingL) { const f = Math.sin(this.anim * (T.fly ? 12 : 3)) * 0.6; P.wingL.rotation.y = f; P.wingR.rotation.y = -f; }
    if (P.cape) P.cape.rotation.x = -0.15 - sw * 0.35 + Math.sin(this.anim * 5) * 0.05;
    if (P.halo) P.halo.rotation.z = this.anim * 0.4;
    // 構えている間は光る（避ける合図）
    const winding = this.state === 'wind';
    if (winding && this.flashT <= 0) { P.skin.emissive.setHex(0xa01808); P.skin.emissiveIntensity = 0.35 + Math.sin(this.anim * 30) * 0.25; this.wasWind = true; }
    else if (this.flashT <= 0 && this.wasWind) { this.wasWind = false; P.skin.emissive.setHex(P.skin.userData.base); P.skin.emissiveIntensity = 1; }
    if (this.elite === 'phantom') { const o = 0.25 + Math.abs(Math.sin(this.anim * 1.5)) * 0.5; P.mats.forEach(m => m.opacity = o); }
    if (this.aura) this.aura.material.opacity = 0.4 + Math.sin(this.anim * 4) * 0.2;

    // 足音（どこにいるか耳でわかるように）
    if (!P.float && !T.fly && spd > 1) {
      this.stepT -= dt * spd / 2.2;
      if (this.stepT <= 0) { this.stepT = 1; if (dist < 22) sfx(this.T.heavy || this.isBoss ? 'slam' : 'estep', this.pan(), (this.T.heavy || this.isBoss ? 0.25 : 0.5) * Math.max(0, 1 - dist / 22)); }
    }
    return true;
  }

  // 画面の左右での位置（-1〜1）
  pan() { const p = G.player; const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); const dx = this.x - p.pos.x, dz = this.z - p.pos.z, d = Math.hypot(dx, dz) || 1; return clamp((dx * rx + dz * rz) / d, -1, 1) * 0.8; }

  // ---------- ボスの技 ----------
  bossAI(edt, dist, toYaw, goTo, setMove) {
    const T = this.T, P = this.P, pl = G.player;
    // 予約した動きを順に実行
    for (let k = this.queue.length - 1; k >= 0; k--) { const q = this.queue[k]; q.t -= edt; if (q.t <= 0) { this.queue.splice(k, 1); q.fn(); } }
    if (P.orbs) P.orbs.forEach((o, k) => { const a = this.anim * (this.phase === 2 ? 2.2 : 1.2) + k / P.orbs.length * 6.28; o.position.set(Math.cos(a) * 3.2, 3 + Math.sin(this.anim * 2 + k) * 0.6, Math.sin(a) * 3.2); });
    if (this.busy > 0) { this.busy -= edt; if (this.charge) { setMove(this.charge.vx, this.charge.vz); } return; }
    this.charge = null;
    this.patT -= edt;
    // 技の合間は間合いを取って動く
    const keep = { golem: 4, lich: 12, beast: 5, general: 4, king: 10, ashgod: 12 }[this.type];
    if (dist > keep + 3 || !this.canSee) goTo(this.speed);
    else if (dist < keep - 2 && (this.type === 'lich' || this.type === 'king' || this.type === 'ashgod')) setMove(-Math.sin(toYaw) * this.speed, -Math.cos(toYaw) * this.speed);
    else { const a = toYaw + this.strafe * Math.PI / 2; setMove(Math.sin(a) * this.speed * 0.5, Math.cos(a) * this.speed * 0.5); if (Math.random() < edt * 0.4) this.strafe *= -1; }
    if (this.patT > 0) return;
    const pats = BOSS_PATTERNS[this.type];
    const list = this.phase === 2 ? pats.p1.concat(pats.p2) : pats.p1;
    let p = pick(list);
    if (p === this.lastPat && list.length > 1) p = pick(list);
    this.lastPat = p;
    const dur = PATTERNS[p](this);
    this.patT = dur + (this.phase === 2 ? 0.6 : 1.3) * rand(0.8, 1.2);
  }
  after(t, fn) { this.queue.push({ t, fn }); }
}

// ---------- ボスの技の一覧 ----------
function aimAt(e) { const pl = G.player; return Math.atan2(pl.pos.x - e.x, pl.pos.z - e.z); }
const PATTERNS = {
  // 前方へ扇状に弾をばらまく
  volley(e) {
    const T = e.T, n = e.phase === 2 ? 9 : 6, waves = e.phase === 2 ? 3 : 2;
    e.busy = 0.6; sfx('windup', e.pan(), 0.8);
    for (let w = 0; w < waves; w++) e.after(0.6 + w * 0.45, () => {
      const s = e.sphere('head'), a0 = aimAt(e);
      sfx('cast', e.pan(), 0.8);
      for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * 0.13 + (w % 2) * 0.065; fireShot(s.x, s.y, s.z, s.x + Math.sin(a) * 10, 1.3, s.z + Math.cos(a) * 10, 14 + w * 2, T.dmg * 0.55 * e.dmgMul, T.shot, 1.4); }
    });
    return 0.6 + waves * 0.45;
  },
  // 地面を叩いて衝撃波（跳べば避けられる）
  slam(e) {
    const T = e.T; e.busy = 1.1; sfx('growl', e.pan(), 1);
    e.atk = 1;
    e.after(0.9, () => {
      sfx('slam', e.pan(), 1.2); G.shake = 0.8; e.atk = 0;
      shockwave(e.x, e.z, 12, 26, T.dmg * 0.8 * e.dmgMul, T.eye);
      if (e.phase === 2) e.after(0.5, () => shockwave(e.x, e.z, 14, 26, T.dmg * 0.8 * e.dmgMul, T.eye));
      FX.burst(e.x, 0.5, e.z, 0x998877, 40, 10, 0.8, 0.8, { grav: -6, drag: 2 });
    });
    return 1.3;
  },
  // 手下を呼ぶ
  summon(e) {
    e.busy = 1.0; sfx('cast', 0, 1); sfx('growl', e.pan(), 0.7);
    const kinds = { golem: ['gargoyle', 'goblin'], lich: ['skeleton', 'skeleton', 'imp'], beast: ['wolf', 'wolf', 'wolf'], general: ['knight', 'goblin'], king: ['knight', 'imp', 'gargoyle'], ashgod: ['knight', 'priest', 'gargoyle', 'wolf'] }[e.type];
    const n = e.phase === 2 ? 4 : 3;
    const alive = G.enemies.filter(x => x.alive && !x.isBoss).length;
    if (alive >= 7) return PATTERNS.volley(e);
    for (let k = 0; k < n; k++) e.after(0.5 + k * 0.15, () => emit('spawnMinion', pick(kinds), e.x + rand(-8, 8), e.z + rand(-8, 8), {}));
    return 1.2;
  },
  // 突進（横へ避ける）
  charge(e) {
    const T = e.T; e.busy = 0.7; sfx('growl', e.pan(), 1);
    const a = aimAt(e);
    e.after(0.7, () => {
      const sp = e.type === 'beast' ? 22 : 18;
      e.busy = 0.9; e.charge = { vx: Math.sin(a) * sp, vz: Math.cos(a) * sp }; e.hitDone = false;
      sfx('dash', e.pan(), 1);
      const chk = () => { if (!e.alive || e.hitDone || !e.charge) return; const pl = G.player; if (Math.hypot(pl.pos.x - e.x, pl.pos.z - e.z) < e.rad + 1.2) { e.hitDone = true; pl.hurt(T.dmg * e.dmgMul, e.x, e.z); } };
      for (let k = 1; k < 9; k++) e.after(k * 0.1, chk);
    });
    // 予告の線
    for (let k = 0; k < 14; k++) FX.spawn(e.x + Math.sin(a) * k * 1.5, 0.2, e.z + Math.cos(a) * k * 1.5, 0, 0.5, 0, 0xff3020, 0.6, 0.8);
    return 1.7;
  },
  // 岩投げ（大きな弾、着弾で爆発）
  rock(e) {
    const T = e.T; e.busy = 0.9; e.atk = 1;
    e.after(0.8, () => {
      e.atk = 0; const pl = G.player; const s = e.sphere('head');
      sfx('swing', e.pan(), 1);
      const n = e.phase === 2 ? 3 : 1;
      for (let k = 0; k < n; k++) fireShot(s.x, s.y + 1, s.z, pl.pos.x + (k - (n - 1) / 2) * 3, pl.pos.y, pl.pos.z, 16, T.dmg * 0.9 * e.dmgMul, 0xaa8866, 3, { splash: 3.5 });
    });
    return 1.1;
  },
  // 瞬間移動して弾を撃つ
  blink(e) {
    e.busy = 0.5;
    FX.burst(e.x, 2, e.z, e.T.eye, 30, 5, 0.6, 0.5);
    e.after(0.3, () => {
      const L = G.level, rm = G.run && G.run.room;
      if (rm) { const pts = L.spawnPoints(rm, G.player.pos.x, G.player.pos.z, 1, 9); e.x = pts[0].x; e.z = pts[0].z; }
      FX.burst(e.x, 2, e.z, e.T.eye, 30, 5, 0.6, 0.5); sfx('cast', e.pan(), 1);
      e.after(0.3, () => PATTERNS.volley(e));
    });
    return 1.8;
  },
  // 回る弾の輪
  spiral(e) {
    const T = e.T; e.busy = 0.4; sfx('cast', 0, 1);
    const n = e.phase === 2 ? 36 : 24;
    for (let k = 0; k < n; k++) e.after(0.4 + k * 0.06, () => {
      const s = e.sphere('body'); const a = k * 0.5 + e.anim;
      fireShot(s.x, 1.3, s.z, s.x + Math.sin(a) * 10, 1.3, s.z + Math.cos(a) * 10, 9, T.dmg * 0.45 * e.dmgMul, T.shot, 1.1);
      if (e.type === 'ashgod') fireShot(s.x, 1.3, s.z, s.x + Math.sin(a + Math.PI) * 10, 1.3, s.z + Math.cos(a + Math.PI) * 10, 9, T.dmg * 0.45 * e.dmgMul, T.shot, 1.1);
    });
    return 0.4 + n * 0.06;
  },
  // 炎の息（前方の円錐に連射）
  breath(e) {
    const T = e.T; e.busy = 0.6; sfx('growl', e.pan(), 1.2);
    for (let k = 0; k < 18; k++) e.after(0.6 + k * 0.07, () => {
      const s = e.sphere('head'); const a = aimAt(e) + Math.sin(k * 0.6) * 0.35;
      fireShot(s.x, s.y - 0.5, s.z, s.x + Math.sin(a) * 10, 0.8, s.z + Math.cos(a) * 10, 16, T.dmg * 0.3 * e.dmgMul, 0xff7a20, 1.6, { life: 1.4 });
    });
    return 2.0;
  },
  // 剣の衝撃波（地を這う三日月。跳べば避けられる）
  crescent(e) {
    const T = e.T; e.busy = 0.5; e.atk = 1; sfx('windup', e.pan(), 1);
    const n = e.phase === 2 ? 3 : 1;
    for (let k = 0; k < n; k++) e.after(0.5 + k * 0.4, () => {
      e.atk = 0; sfx('slash', e.pan(), 1);
      const a0 = aimAt(e);
      for (let j = -3; j <= 3; j++) { const a = a0 + j * 0.09; fireShot(e.x + Math.sin(a) * 2, 0.5, e.z + Math.cos(a) * 2, e.x + Math.sin(a) * 20, 0.5, e.z + Math.cos(a) * 20, 18, T.dmg * 0.5 * e.dmgMul, T.shot, 1.2, { life: 1.6 }); }
    });
    return 0.6 + n * 0.4;
  },
  // 防御の構え（その間は弾が効きにくい）
  guard(e) {
    e.guard = 2.5; e.busy = 0.3;
    FX.ring(e.x, e.z, 2.5, 0x60c0ff, 1.5, 40, 2);
    sfx('skill_shield', e.pan(), 0.8);
    return 1.2;
  },
  // 空から降る隕石（足元に予告）
  meteor(e) {
    const T = e.T; e.busy = 0.5; sfx('cast', 0, 1.2);
    const n = e.phase === 2 ? 8 : 5;
    for (let k = 0; k < n; k++) {
      const pl = G.player;
      const x = pl.pos.x + rand(-6, 6) * (k ? 1 : 0), z = pl.pos.z + rand(-6, 6) * (k ? 1 : 0);
      e.after(0.2 + k * 0.25, () => { FX.ring(x, z, 2.4, T.shot, 1.1, 30); });
      e.after(1.2 + k * 0.25, () => {
        FX.explosion(x, 0.5, z, T.shot, 3); sfx('explode', 0, 0.6); G.shake = Math.max(G.shake || 0, 0.3);
        if (Math.hypot(pl.pos.x - x, pl.pos.z - z) < 2.6) pl.hurt(T.dmg * 0.7 * e.dmgMul, x, z);
      });
    }
    return 1.4 + n * 0.25;
  },
  // 光線の薙ぎ払い（伏せられないので、跳ぶか物陰へ）
  sweep(e) {
    const T = e.T; e.busy = 2.4; sfx('windup', 0, 1.2);
    const a0 = aimAt(e) - 1.0;
    for (let k = 0; k < 20; k++) e.after(0.8 + k * 0.08, () => {
      const a = a0 + k * 0.1, s = e.sphere('head'), pl = G.player;
      const len = G.level.rayDist(e.x, e.z, Math.sin(a), Math.cos(a), 40);
      FX.tracer(s.x, s.y, s.z, e.x + Math.sin(a) * len, 0.8, e.z + Math.cos(a) * len, T.shot, 0.12);
      FX.burst(e.x + Math.sin(a) * len, 0.8, e.z + Math.cos(a) * len, T.shot, 4, 4, 0.4, 0.3);
      // 線とプレイヤーの距離
      const px = pl.pos.x - e.x, pz = pl.pos.z - e.z, along = px * Math.sin(a) + pz * Math.cos(a);
      if (along > 0 && along < len) { const perp = Math.abs(px * Math.cos(a) - pz * Math.sin(a)); if (perp < 1.0 && pl.feet < 0.6) pl.hurt(T.dmg * 0.25 * e.dmgMul, e.x, e.z); }
    });
    return 2.8;
  },
};
const BOSS_PATTERNS = {
  golem:   { p1: ['slam', 'rock', 'charge'], p2: ['summon', 'slam', 'volley'] },
  lich:    { p1: ['volley', 'blink', 'summon'], p2: ['spiral', 'blink', 'meteor'] },
  beast:   { p1: ['charge', 'charge', 'summon', 'slam'], p2: ['breath', 'charge', 'breath'] },
  general: { p1: ['crescent', 'charge', 'guard'], p2: ['crescent', 'summon', 'slam', 'charge'] },
  king:    { p1: ['volley', 'meteor', 'summon', 'slam'], p2: ['spiral', 'sweep', 'meteor', 'charge'] },
  ashgod:  { p1: ['spiral', 'meteor', 'sweep', 'summon'], p2: ['sweep', 'spiral', 'meteor', 'slam', 'volley'] },
};

// ---------- 毎フレーム：敵の弾と衝撃波 ----------
export function updateShots(dt) {
  const pl = G.player, L = G.level;
  const et = dt * (G.enemyTime || 1);
  for (let k = shots.length - 1; k >= 0; k--) {
    const s = shots[k];
    s.life -= et;
    if (s.home) { // ゆるく追いかける
      const tg = s.target && s.target.alive && !s.target.dead ? s.target : pl; // 仲間を狙った弾は、仲間を追う
      const dx = tg.pos.x - s.x, dy = tg.pos.y - 0.3 - s.y, dz = tg.pos.z - s.z, d = Math.hypot(dx, dy, dz) || 1, sp = Math.hypot(s.vx, s.vy, s.vz);
      s.vx += (dx / d * sp - s.vx) * s.home * et; s.vy += (dy / d * sp - s.vy) * s.home * et; s.vz += (dz / d * sp - s.vz) * s.home * et;
    }
    s.vy += s.grav * et;
    s.x += s.vx * et; s.y += s.vy * et; s.z += s.vz * et;
    s.m.position.set(s.x, s.y, s.z);
    if (Math.random() < 0.6) FX.spawn(s.x, s.y, s.z, 0, 0, 0, s.color, 0.5 * s.m.scale.x, 0.25);
    let dead = s.life <= 0 || s.y < 0 || L.blocked(s.x, s.z);
    // 剣で弾く・結界で弾く
    if (!dead && pl.deflect(s)) dead = true;
    else if (!dead) {
      const dx = pl.pos.x - s.x, dz = pl.pos.z - s.z, dy = (pl.pos.y - 0.6) - s.y;
      if (dx * dx + dz * dz < (s.r + 0.45) ** 2 && Math.abs(dy) < 1.1) { pl.hurt(s.dmg, s.x - s.vx, s.z - s.vz); dead = true; }
    }
    // 仲間に当たる
    if (!dead) for (const a of G.allies) {
      if (!a.alive) continue;
      const dx = a.pos.x - s.x, dz = a.pos.z - s.z, dy = 1.0 - s.y;
      if (dx * dx + dz * dz < (s.r + 0.5) ** 2 && Math.abs(dy) < 1.1) { a.hurt(s.dmg, s.x, s.z); dead = true; break; }
    }
    if (dead) {
      if (s.splash) { FX.explosion(s.x, Math.max(0.3, s.y), s.z, 0xcc9966, s.splash); sfx('explode', 0, 0.7); if (Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z) < s.splash) pl.hurt(s.dmg * 0.6, s.x, s.z); }
      else FX.impact(s.x, s.y, s.z, s.color, 6);
      s.m.visible = false; G.scene.remove(s.m); shotPool.push(s.m); shots.splice(k, 1);
    }
  }
  for (let k = waves.length - 1; k >= 0; k--) {
    const w = waves[k];
    w.R += w.speed * et;
    w.m.scale.set(w.R, 1, w.R); w.m.material.opacity = 0.9 * (1 - w.R / w.maxR);
    if (Math.random() < 0.5) { const a = Math.random() * 6.28; FX.spawn(w.x + Math.cos(a) * w.R, 0.3, w.z + Math.sin(a) * w.R, 0, 2, 0, w.color, 0.5, 0.3); }
    const d = Math.hypot(pl.pos.x - w.x, pl.pos.z - w.z);
    if (!w.hit && Math.abs(d - w.R) < 0.9 && pl.feet < 0.5 && L.los(w.x, w.z, pl.pos.x, pl.pos.z)) { w.hit = true; pl.hurt(w.dmg, w.x, w.z); }
    if (w.R >= w.maxR) { G.scene.remove(w.m); w.m.material.dispose(); waves.splice(k, 1); }
  }
}

export function clearShots() {
  shots.forEach(s => { G.scene.remove(s.m); shotPool.push(s.m); }); shots.length = 0;
  waves.forEach(w => { G.scene.remove(w.m); w.m.material.dispose(); }); waves.length = 0;
}

export function removeEnemy(e) {
  G.scene.remove(e.mesh);
  e.mesh.traverse(o => { if (o.material && o.material !== shadowMat && !o.material.userData.shared) o.material.dispose(); if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); });
}

// ボスの見た目だけ（演出用）
export function showcaseModel(type) { return buildModel(type); }
