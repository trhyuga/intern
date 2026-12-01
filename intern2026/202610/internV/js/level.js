// ============================================================
//  ステージ：マス目（1マス4m）で部屋と通路を作り、章ごとの見た目で組み立てる
//  ・部屋に入ると後ろの門が閉じ、敵を全部倒すと次の門が開く
//  ・当たり判定はマス目で行う（軽い）
//  ・敵の道案内は、プレイヤーのいるマスからの距離の地図（幅優先探索）で行う
// ============================================================
import { THREE, G, seeded } from './core.js?v=15';
import { tex } from './textures.js?v=15';
import { createSky } from './sky.js?v=15';

export const CELL = 4;

// 章ごとの見た目（明るい中世ヨーロッパ。終章だけ紫の薄明かり）
// sky：空の色と太陽・雲、sun：太陽の光、hemi：空と地面からの照り返し、torchI：松明の灯りの強さ
const THEMES = {
  // 暁：低い朝日の金色、藍がかった空、くすんだかすみ。牧歌的にしすぎず、厳しい冒険の世界の明るさ
  village:  { sky: { top: 0x2c3c5e, horizon: 0xe3a070, bottom: 0x4a4436, sun: 0xffc080, sunDir: [-0.8, 0.14, -0.55], clouds: 0.7, cloudColor: 0xd8b49a }, fog: 0xb8a08a, fogD: [26, 135],
              hemi: [0xbcc4d8, 0x4a4032, 0.95], sun: [0xffc48a, 2.7], wall: 'house', wallTex: 'timber', floor: 'dirtLight', wallH: [5, 7], torch: 0xffa040, torchI: 0.45, banners: true, ambient: 'motes', exposure: 1.0 },
  city:     { sky: { top: 0x28385a, horizon: 0xeaa874, bottom: 0x4c4438, sun: 0xffc488, sunDir: [0.75, 0.16, -0.6], clouds: 0.7, cloudColor: 0xdcb8a0 }, fog: 0xbaa48e, fogD: [26, 140],
              hemi: [0xbcc6da, 0x4c4234, 0.95], sun: [0xffc890, 2.7], wall: 'house', wallTex: 'timber', floor: 'cobbleLight', wallH: [6, 11], torch: 0xffa040, torchI: 0.45, banners: true, market: true, ambient: 'motes', exposure: 1.0 },
  crypt:    { sky: null, fog: 0x5e5244, fogD: [14, 62],
              hemi: [0xe8d8c0, 0x5a4a38, 1.05], sun: [0xffd8a8, 0.7], wall: 'block', wallTex: 'limestone', floor: 'marble', wallH: [6, 6], ceiling: 6, ceilTex: 'limestone', torch: 0xffb060, torchI: 1.4, torchMore: true, stained: true, candles: true, ambient: 'motes', exposure: 1.05 },
  forest:   { sky: { top: 0x33486a, horizon: 0xd8b88c, bottom: 0x3a4430, sun: 0xffd09a, sunDir: [0.5, 0.2, 0.6], clouds: 0.55, cloudColor: 0xd0c0a8 }, fog: 0xa8a890, fogD: [14, 95],
              hemi: [0xc4ccc8, 0x3e4430, 0.95], sun: [0xffd0a0, 2.4], wall: 'trees', wallTex: 'bark', floor: 'grassBright', wallH: [8, 14], torch: 0xffc080, torchI: 0.3, rays: true, ambient: 'leaves', exposure: 1.0 },
  fortress: { sky: { top: 0x242c4e, horizon: 0xf08a58, bottom: 0x4a3830, sun: 0xffa060, sunDir: [-0.7, 0.1, -0.6], clouds: 0.75, cloudColor: 0xd89a80 }, fog: 0xc0907a, fogD: [24, 125],
              hemi: [0xd0b8b0, 0x4a3428, 0.95], sun: [0xffa468, 2.6], wall: 'fort', wallTex: 'stoneGrey', floor: 'cobbleLight', wallH: [9, 12], torch: 0xff8a3a, torchI: 0.7, banners: true, bannerKinds: ['bannerRed'], ambient: 'embers', exposure: 1.0 },
  abyss:    { sky: { top: 0x1a1040, horizon: 0xb060a0, bottom: 0x301030, sun: 0xffa0e0, sunDir: [0.2, 0.08, -1], clouds: 0.3, cloudColor: 0x8a5ab0, stars: 1, aurora: 1 }, fog: 0x6a4a80, fogD: [20, 110],
              hemi: [0xc8b0ff, 0x402050, 1.0], sun: [0xe0a0ff, 1.4], wall: 'void', wallTex: 'brickDark', floor: 'cobbleDark', wallH: [7, 16], torch: 0xc06aff, torchI: 1.0, ambient: 'void', exposure: 1.1 },
};

export class Level {
  constructor(chapter, opts = {}) {
    this.chapter = chapter;
    this.theme = THEMES[chapter.theme];
    this.W = 64; this.H = 64;
    this.grid = new Uint8Array(this.W * this.H).fill(1);
    this.rooms = []; this.gates = []; this.torches = []; this.anim = [];
    this.group = new THREE.Group();
    this.seed = opts.seed || (Math.random() * 1e9) | 0;
    this.r = seeded(this.seed);
    this.dist = new Int16Array(this.W * this.H);
    this.flowCell = -1;
    if (opts.layout === 'tutorial') this.layoutTutorial();
    else if (opts.layout === 'hunt') this.layoutHunt();
    else if (opts.layout === 'drill') this.layoutDrill();
    else this.layout(opts.rooms || 4, !!opts.shrine, !!opts.abyssGate);
  }

  idx(i, j) { return j * this.W + i; }
  cellAt(x, z) { return [Math.floor(x / CELL), Math.floor(z / CELL)]; }
  isSolidCell(i, j) { if (i < 0 || j < 0 || i >= this.W || j >= this.H) return true; return this.grid[this.idx(i, j)] !== 0; }
  solid(x, z) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return this.isSolidCell(i, j); }
  center(i, j) { return { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL }; }

  carve(x0, y0, x1, y1) { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (i > 0 && j > 0 && i < this.W - 1 && j < this.H - 1) this.grid[this.idx(i, j)] = 0; }
  inRoom(room, i, j) { return i >= room.x0 && i <= room.x1 && j >= room.y0 && j <= room.y1; }

  // 部屋を並べる
  layout(nCombat, shrine, abyssGate) {
    const r = this.r;
    const rooms = [];
    const sizes = [[3, 3]];
    for (let k = 0; k < nCombat; k++) sizes.push([5 + Math.floor(r() * 3), 5 + Math.floor(r() * 3)]);
    sizes.push([8, 8]); // ボスの部屋
    if (abyssGate) sizes.push([7, 7]); // 深淵の奥
    let cx = 4, cy = 28;
    for (let k = 0; k < sizes.length; k++) {
      const [w, h] = sizes[k];
      let placed = null;
      for (let tries = 0; tries < 40 && !placed; tries++) {
        let nx = cx, ny = cy;
        if (k > 0) {
          const prev = rooms[k - 1];
          const dir = r() < 0.55 ? 0 : (r() < 0.5 ? 1 : 2); // 0:右 1:上 2:下
          const gap = 3 + Math.floor(r() * 3);
          if (dir === 0) { nx = prev.x1 + gap; ny = prev.y0 + Math.floor((r() - 0.5) * 4); }
          else if (dir === 1) { nx = prev.x0 + Math.floor((r() - 0.3) * 4); ny = prev.y0 - gap - h; }
          else { nx = prev.x0 + Math.floor((r() - 0.3) * 4); ny = prev.y1 + gap; }
        }
        const room = { x0: nx, y0: ny, x1: nx + w - 1, y1: ny + h - 1 };
        if (room.x0 < 2 || room.y0 < 2 || room.x1 > this.W - 3 || room.y1 > this.H - 3) continue;
        if (rooms.some(o => !(room.x1 + 2 < o.x0 || room.x0 - 2 > o.x1 || room.y1 + 2 < o.y0 || room.y0 - 2 > o.y1))) continue;
        placed = room;
      }
      if (!placed) { // 置けなければ作り直し
        if (!this._retry) this._retry = 0;
        if (++this._retry < 30) { this.grid.fill(1); this.layout(nCombat, shrine, abyssGate); return; }
        placed = { x0: cx + 10, y0: cy, x1: cx + 10 + w - 1, y1: cy + h - 1 };
      }
      rooms.push(placed);
    }
    rooms.forEach((rm, k) => {
      rm.type = k === 0 ? 'start' : (abyssGate && k === rooms.length - 1) ? 'abyss' : (k === (abyssGate ? rooms.length - 2 : rooms.length - 1)) ? 'boss' : 'combat';
      rm.index = k; rm.state = rm.type === 'start' ? 'clear' : 'idle';
      this.carve(rm.x0, rm.y0, rm.x1, rm.y1);
    });
    // 通路
    for (let k = 0; k < rooms.length - 1; k++) this.connect(rooms[k], rooms[k + 1]);
    // 部屋の中の柱（遮蔽物）
    rooms.forEach(rm => { if (rm.type === 'combat' || rm.type === 'boss') this.pillars(rm); });
    // 聖印のほこら（脇道）
    if (shrine) {
      const host = rooms[1 + Math.floor(r() * Math.max(1, nCombat - 1))];
      const s = this.sideRoom(host);
      if (s) { s.type = 'shrine'; s.state = 'idle'; rooms.push(s); }
    }
    this.rooms = rooms;
    const st = rooms[0];
    this.start = { ...this.center(st.x0 + 1, (st.y0 + st.y1) >> 1), yaw: -Math.PI / 2 };
    // 最初の通路の向きへ向ける
    const n1 = rooms[1]; const c0 = this.roomCenter(st), c1 = this.roomCenter(n1);
    this.start.yaw = Math.atan2(-(c1.x - c0.x), -(c1.z - c0.z));
  }

  roomCenter(rm) { return { x: (rm.x0 + rm.x1 + 1) / 2 * CELL, z: (rm.y0 + rm.y1 + 1) / 2 * CELL }; }

  // 二つの部屋を、L字の通路でつなぐ。部屋から出た最初のマスと、次の部屋へ入る直前のマスに門を置く
  connect(a, b) {
    const ac = [(a.x0 + a.x1) >> 1, (a.y0 + a.y1) >> 1], bc = [(b.x0 + b.x1) >> 1, (b.y0 + b.y1) >> 1];
    const path = [];
    let [i, j] = ac;
    const horizFirst = Math.abs(bc[0] - ac[0]) > Math.abs(bc[1] - ac[1]);
    const stepTo = (ti, tj) => { while (i !== ti || j !== tj) { if (i !== ti) i += Math.sign(ti - i); else j += Math.sign(tj - j); path.push([i, j]); } };
    if (horizFirst) { stepTo(bc[0], j); stepTo(i, bc[1]); } else { stepTo(i, bc[1]); stepTo(bc[0], j); }
    path.forEach(([pi, pj]) => this.carve(pi, pj, pi, pj));
    const outside = path.filter(([pi, pj]) => !this.inRoom(a, pi, pj) && !this.inRoom(b, pi, pj));
    if (outside.length) {
      const ex = outside[0], en = outside[outside.length - 1];
      a.exit = this.makeGate(ex[0], ex[1]);
      b.entry = (en[0] === ex[0] && en[1] === ex[1]) ? a.exit : this.makeGate(en[0], en[1]);
    }
  }

  makeGate(i, j) { const g = { i, j, open: true, mesh: null, t: 0 }; this.gates.push(g); return g; }

  setGate(g, open) {
    if (!g || g.open === open) return;
    g.open = open;
    this.grid[this.idx(g.i, g.j)] = open ? 0 : 2;
    this.flowCell = -1; // 道案内を作り直す
  }

  pillars(rm) {
    const r = this.r, w = rm.x1 - rm.x0 + 1, h = rm.y1 - rm.y0 + 1;
    const n = Math.floor(w * h / 14);
    for (let k = 0; k < n; k++) {
      const i = rm.x0 + 1 + Math.floor(r() * (w - 2)), j = rm.y0 + 1 + Math.floor(r() * (h - 2));
      // 部屋の中心と、部屋の縁のマスは空ける
      const ci = (rm.x0 + rm.x1) >> 1, cj = (rm.y0 + rm.y1) >> 1;
      if (Math.abs(i - ci) <= 1 && Math.abs(j - cj) <= 1) continue;
      if (i <= rm.x0 || i >= rm.x1 || j <= rm.y0 || j >= rm.y1) continue;
      const id = this.idx(i, j);
      this.grid[id] = 3; // 柱
      if (!this.connected()) this.grid[id] = 0;
    }
  }

  // 全部の床がつながっているか
  connected() {
    const W = this.W, g = this.grid; let start = -1, total = 0;
    for (let k = 0; k < g.length; k++) if (g[k] === 0) { total++; if (start < 0) start = k; }
    if (start < 0) return true;
    const seen = new Uint8Array(g.length), q = [start]; seen[start] = 1; let n = 0;
    while (q.length) { const c = q.pop(); n++; const i = c % W, j = (c / W) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= this.H) continue; const k = nj * W + ni; if (!seen[k] && g[k] === 0) { seen[k] = 1; q.push(k); } } }
    return n === total;
  }

  // 部屋から行き止まりの小部屋をのばす
  sideRoom(host) {
    const r = this.r;
    for (let t = 0; t < 30; t++) {
      const side = Math.floor(r() * 4);
      let i, j, di = 0, dj = 0;
      if (side === 0) { i = host.x1 + 1; j = host.y0 + 1 + Math.floor(r() * (host.y1 - host.y0 - 1)); di = 1; }
      if (side === 1) { i = host.x0 - 1; j = host.y0 + 1 + Math.floor(r() * (host.y1 - host.y0 - 1)); di = -1; }
      if (side === 2) { j = host.y1 + 1; i = host.x0 + 1 + Math.floor(r() * (host.x1 - host.x0 - 1)); dj = 1; }
      if (side === 3) { j = host.y0 - 1; i = host.x0 + 1 + Math.floor(r() * (host.x1 - host.x0 - 1)); dj = -1; }
      // 通路3マス＋部屋3×3がすべて壁の中に収まるか
      const cells = [];
      for (let k = 0; k < 3; k++) cells.push([i + di * k, j + dj * k]);
      const ri = i + di * 3 + (di === 0 ? -1 : di < 0 ? -2 : 0), rj = j + dj * 3 + (dj === 0 ? -1 : dj < 0 ? -2 : 0);
      const room = { x0: ri, y0: rj, x1: ri + 2, y1: rj + 2 };
      let ok = room.x0 > 1 && room.y0 > 1 && room.x1 < this.W - 2 && room.y1 < this.H - 2;
      for (let jj = room.y0 - 1; ok && jj <= room.y1 + 1; jj++) for (let ii = room.x0 - 1; ok && ii <= room.x1 + 1; ii++) if (!this.isSolidCell(ii, jj)) ok = false;
      for (const [ci, cj] of cells.slice(1)) for (const [ox, oy] of [[0, 0], [dj, di], [-dj, -di]]) if (!this.isSolidCell(ci + ox, cj + oy)) ok = false;
      if (!ok) continue;
      cells.forEach(([ci, cj]) => this.carve(ci, cj, ci, cj));
      this.carve(room.x0, room.y0, room.x1, room.y1);
      return room;
    }
    return null;
  }

  // 序章：遊びながら操作を覚えるための、決まった形の村
  layoutTutorial() {
    const rooms = [
      { x0: 4, y0: 28, x1: 7, y1: 31 },    // 目覚めの場所
      { x0: 11, y0: 27, x1: 16, y1: 32 },  // 的の広場
      { x0: 20, y0: 26, x1: 26, y1: 33 },  // 最初の戦い
    ];
    rooms.forEach((rm, k) => { rm.type = ['start', 'train', 'wait'][k]; rm.index = k; rm.state = k ? 'idle' : 'clear'; this.carve(rm.x0, rm.y0, rm.x1, rm.y1); });
    this.connect(rooms[0], rooms[1]); this.connect(rooms[1], rooms[2]);
    this.rooms = rooms;
    this.start = { ...this.center(5, 29.5), yaw: -Math.PI / 2 };
    this.start.z = 30 * CELL;
  }

  // 狩場：入口の小部屋と、柱の立つ広い狩り場
  layoutHunt() {
    const rooms = [
      { x0: 4, y0: 28, x1: 6, y1: 30 },
      { x0: 11, y0: 23, x1: 21, y1: 35 },
    ];
    rooms.forEach((rm, k) => { rm.type = k ? 'combat' : 'start'; rm.index = k; rm.state = k ? 'idle' : 'clear'; this.carve(rm.x0, rm.y0, rm.x1, rm.y1); });
    this.connect(rooms[0], rooms[1]);
    this.pillars(rooms[1]);
    this.rooms = rooms;
    this.start = { ...this.center(5, 29), yaw: -Math.PI / 2 };
  }
  // 訓練場：細長い射撃場（壁ぎわから東を向いて立つ）
  layoutDrill() {
    const rm = { x0: 4, y0: 25, x1: 18, y1: 33, type: 'train', index: 0, state: 'clear' };
    this.carve(rm.x0, rm.y0, rm.x1, rm.y1);
    this.rooms = [rm];
    this.start = { ...this.center(5, 29), yaw: -Math.PI / 2 };
  }

  // ---------- 見た目を組み立てる ----------
  build(scene) {
    const th = this.theme, r = this.r, W = this.W, H = this.H;
    scene.background = new THREE.Color(th.fog);
    scene.fog = new THREE.Fog(th.fog, th.fogD[0], th.fogD[1]);
    G.renderer.toneMappingExposure = th.exposure || 1.1;
    const g = this.group;
    const hemi = new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]); g.add(hemi);
    // 太陽（画質「高い」のときは影を落とす。影の範囲はプレイヤーについて動く）
    const sd = th.sky ? th.sky.sunDir : [-0.4, 0.8, -0.3];
    const sun = new THREE.DirectionalLight(th.sun[0], th.sun[1]);
    // 空の朝日は低いが、光は少し高くから当てる（影が伸びすぎて床が暗くならないように）
    this.sunOff = new THREE.Vector3(...sd).normalize(); this.sunOff.y = Math.max(this.sunOff.y, 0.45); this.sunOff.normalize().multiplyScalar(60);
    sun.position.copy(this.sunOff); g.add(sun); g.add(sun.target);
    if (G.shadows && !th.ceiling) {
      sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
      const sc = sun.shadow.camera; sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 160;
      sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
    }
    this.sun = sun;
    this.ambientLights = [hemi, sun];

    // 床
    const floorGeo = new THREE.PlaneGeometry(W * CELL, H * CELL); floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshLambertMaterial({ map: tex(th.floor, W, H) });
    const floor = new THREE.Mesh(floorGeo, floorMat); floor.position.set(W * CELL / 2, 0, H * CELL / 2); floor.receiveShadow = true; g.add(floor);
    // 天井
    if (th.ceiling) {
      const cg = new THREE.PlaneGeometry(W * CELL, H * CELL); cg.rotateX(Math.PI / 2);
      const c = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ map: tex(th.ceilTex || 'brickDark', W / 2, H / 2), color: 0xd8ccb8 }));
      c.position.set(W * CELL / 2, th.ceiling, H * CELL / 2); g.add(c);
    }

    // 床に面している壁のマスだけを作る
    const edge = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const v = this.grid[this.idx(i, j)];
      if (v === 0) continue;
      let near = false;
      for (let dj = -1; dj <= 1 && !near; dj++) for (let di = -1; di <= 1; di++) { const ni = i + di, nj = j + dj; if (ni >= 0 && nj >= 0 && ni < W && nj < H && this.grid[this.idx(ni, nj)] === 0) { near = true; break; } }
      if (near) edge.push([i, j, v]);
    }
    this.buildWalls(edge.filter(e => e[2] === 1));
    this.buildPillars(edge.filter(e => e[2] === 3));
    this.buildGates();
    this.buildDecor(edge.filter(e => e[2] === 1));
    this.buildSky();
    this.buildMedieval(edge.filter(e => e[2] === 1));
    scene.add(g);
  }

  buildWalls(cells) {
    const th = this.theme, r = this.r, g = this.group, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    if (th.wall === 'trees') {
      // 森：一マスに2〜3本の木
      const n = cells.length * 3;
      const trunkG = new THREE.CylinderGeometry(0.35, 0.6, 1, 7); trunkG.translate(0, 0.5, 0);
      const leafG = new THREE.ConeGeometry(2.6, 1, 8); leafG.translate(0, 0.5, 0);
      const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({ map: tex('bark', 1, 3) }), n);
      const leaf = new THREE.InstancedMesh(leafG, new THREE.MeshLambertMaterial({ color: 0x3e6232, flatShading: true }), n * 2);
      trunk.castShadow = true; leaf.castShadow = true;
      let k = 0, kl = 0;
      cells.forEach(([i, j]) => {
        for (let t = 0; t < 3; t++) {
          const x = (i + 0.15 + r() * 0.7) * CELL, z = (j + 0.15 + r() * 0.7) * CELL, h = th.wallH[0] + r() * (th.wallH[1] - th.wallH[0]);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6);
          m4.compose(p.set(x, 0, z), q, s.set(1, h, 1)); trunk.setMatrixAt(k++, m4);
          m4.compose(p.set(x, h * 0.35, z), q, s.set(1, h * 0.5, 1)); leaf.setMatrixAt(kl++, m4);
          m4.compose(p.set(x, h * 0.62, z), q, s.set(0.7, h * 0.45, 0.7)); leaf.setMatrixAt(kl++, m4);
        }
      });
      trunk.count = k; leaf.count = kl; g.add(trunk, leaf);
      // 木の間から先が見えないように、暗い下草の壁
      const hedgeG = new THREE.BoxGeometry(CELL, 2.2, CELL); hedgeG.translate(0, 1.1, 0);
      const hedge = new THREE.InstancedMesh(hedgeG, new THREE.MeshLambertMaterial({ color: 0x5a7648, map: tex('grassBright', 1, 1) }), cells.length);
      cells.forEach(([i, j], n2) => { m4.makeTranslation((i + 0.5) * CELL, 0, (j + 0.5) * CELL); hedge.setMatrixAt(n2, m4); });
      g.add(hedge);
      return;
    }
    const geo = new THREE.BoxGeometry(CELL, 1, CELL); geo.translate(0, 0.5, 0);
    // 高さが同じ壁をまとめる（模様を1階＝4mごとに繰り返すため）
    const heights = cells.map(() => th.wallH[0] + Math.floor(r() * (th.wallH[1] - th.wallH[0] + 1)));
    const byH = {};
    cells.forEach((c, n) => { (byH[heights[n]] = byH[heights[n]] || []).push(n); });
    let mat = null;
    Object.keys(byH).forEach((hk, gi) => {
      const h = +hk, list = byH[hk];
      const tname = th.wallTex === 'timber' && gi % 2 ? 'timber2' : th.wallTex;
      const m = new THREE.MeshLambertMaterial({ map: tex(tname, 1, h / CELL) });
      if (!mat) mat = m;
      const walls = new THREE.InstancedMesh(geo, m, list.length);
      list.forEach((n, k) => { const [i, j] = cells[n]; m4.compose(p.set((i + 0.5) * CELL, 0, (j + 0.5) * CELL), q.identity(), s.set(1, h, 1)); walls.setMatrixAt(k, m4); });
      walls.castShadow = walls.receiveShadow = true;
      g.add(walls);
    });
    if (th.wall === 'house') {
      // 家の屋根と、窓の灯り
      const roofG = new THREE.ConeGeometry(CELL * 0.78, 1, 4); roofG.rotateY(Math.PI / 4); roofG.translate(0, 0.5, 0);
      const roof = new THREE.InstancedMesh(roofG, new THREE.MeshLambertMaterial({ map: tex('tiles', 3, 2), flatShading: true }), cells.length);
      roof.castShadow = true;
      const winG = new THREE.PlaneGeometry(0.9, 1.3);
      const winMat = new THREE.MeshLambertMaterial({ map: tex('window') });
      const wins = new THREE.InstancedMesh(winG, winMat, cells.length * 2); let w = 0;
      cells.forEach(([i, j], n) => {
        m4.compose(p.set((i + 0.5) * CELL, heights[n], (j + 0.5) * CELL), q.identity(), s.set(1, 2 + r() * 2, 1)); roof.setMatrixAt(n, m4);
        // 床に面した側に窓
        for (const [di, dj, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
          if (w >= cells.length * 2) break;
          if (!this.isSolidCell(i + di, j + dj) && r() < 0.35) {
            q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
            m4.compose(p.set((i + 0.5 + di * 0.51) * CELL + (dj ? (r() - 0.5) * 2 : 0), 2.6 + Math.floor(r() * 2) * 2.2, (j + 0.5 + dj * 0.51) * CELL + (di ? (r() - 0.5) * 2 : 0)), q, s.set(1, 1, 1));
            wins.setMatrixAt(w++, m4);
          }
        }
      });
      wins.count = w; g.add(roof, wins);
    }
    if (th.wall === 'fort') {
      // 城壁の凸凹（胸壁）
      const mg = new THREE.BoxGeometry(1.2, 1.2, 1.2);
      const mer = new THREE.InstancedMesh(mg, mat, cells.length * 2);
      cells.forEach(([i, j], n) => {
        for (let t = 0; t < 2; t++) { m4.makeTranslation((i + 0.25 + t * 0.5) * CELL, heights[n] + 0.6, (j + 0.25 + t * 0.5) * CELL); mer.setMatrixAt(n * 2 + t, m4); }
      });
      g.add(mer);
    }
    if (th.wall === 'void') {
      // 深淵：宙に浮かぶ岩
      const rg = new THREE.DodecahedronGeometry(1, 0);
      const rocks = new THREE.InstancedMesh(rg, new THREE.MeshLambertMaterial({ color: 0x5a3a7a, flatShading: true }), 60);
      for (let k = 0; k < 60; k++) {
        const c = cells[Math.floor(r() * cells.length)];
        m4.compose(p.set((c[0] + 0.5) * CELL, 14 + r() * 20, (c[1] + 0.5) * CELL), q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0)), s.setScalar(1 + r() * 3)); rocks.setMatrixAt(k, m4);
      }
      g.add(rocks); this.floatRocks = rocks;
    }
  }

  buildPillars(cells) {
    if (!cells.length) return;
    const th = this.theme, m4 = new THREE.Matrix4();
    let geo, mat;
    if (th.wall === 'trees') { geo = new THREE.CylinderGeometry(1.2, 1.6, 7, 9); mat = new THREE.MeshLambertMaterial({ map: tex('bark', 2, 2) }); }
    else if (th.wall === 'void') { geo = new THREE.CylinderGeometry(0.9, 1.4, 6, 6); mat = new THREE.MeshLambertMaterial({ color: 0x3a2050, emissive: 0x200a30, flatShading: true }); }
    else { geo = new THREE.CylinderGeometry(1.1, 1.3, 6, 10); mat = new THREE.MeshLambertMaterial({ map: tex(th.wallTex === 'timber' ? 'stoneGrey' : th.wallTex, 2, 2) }); }
    geo.translate(0, 3, 0);
    const pil = new THREE.InstancedMesh(geo, mat, cells.length);
    cells.forEach(([i, j], n) => { m4.makeTranslation((i + 0.5) * CELL, 0, (j + 0.5) * CELL); pil.setMatrixAt(n, m4); });
    this.group.add(pil);
    // 柱のマスは、見た目に合わせて当たりを小さくする
    this.pillarCells = new Set(cells.map(([i, j]) => this.idx(i, j)));
  }

  buildGates() {
    const geo = new THREE.PlaneGeometry(CELL, 5);
    this.gates.forEach(gt => {
      // 通路の向きに合わせる（左右が床なら縦向き）
      const horiz = !this.isSolidCell(gt.i - 1, gt.j) || !this.isSolidCell(gt.i + 1, gt.j);
      const mat = new THREE.MeshBasicMaterial({ map: tex('rune'), color: 0xff4a6a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat);
      m.position.set((gt.i + 0.5) * CELL, 2.5, (gt.j + 0.5) * CELL);
      if (horiz) m.rotation.y = Math.PI / 2;
      gt.mesh = m; this.group.add(m);
    });
  }

  buildDecor(wallCells) {
    const th = this.theme, r = this.r, g = this.group;
    // 松明（壁に付ける）
    const flameMat = new THREE.SpriteMaterial({ map: tex('flame'), color: th.torch, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const glowMat = new THREE.SpriteMaterial({ map: tex('glow'), color: th.torch, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 });
    const postG = new THREE.CylinderGeometry(0.08, 0.12, 0.7, 6), postM = new THREE.MeshLambertMaterial({ color: 0x2a2018 });
    let count = 0;
    const tChance = th.torchMore ? 0.3 : th.torchI < 0.5 ? 0.1 : 0.22;
    for (const [i, j] of wallCells) {
      if (count > 70) break;
      if (r() > tChance) continue;
      for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (this.isSolidCell(i + di, j + dj)) continue;
        const x = (i + 0.5 + di * 0.56) * CELL, z = (j + 0.5 + dj * 0.56) * CELL;
        const post = new THREE.Mesh(postG, postM); post.position.set(x, 2.6, z); g.add(post);
        const f = new THREE.Sprite(flameMat); f.scale.set(0.6, 1.0, 1); f.position.set(x, 3.25, z); g.add(f);
        const gl = new THREE.Sprite(glowMat); gl.scale.set(3, 3, 1); gl.position.set(x, 3.2, z); g.add(gl);
        this.torches.push({ x, y: 3.2, z, f, ph: r() * 10 });
        count++;
        break;
      }
    }
    // 松明の灯りは4つだけ用意し、近い松明へ動かして使い回す
    this.lights = [];
    for (let k = 0; k < 4; k++) { const L = new THREE.PointLight(th.torch, 0, 16, 1.6); g.add(L); this.lights.push(L); }
    this.lightTimer = 0;

    // 小物（樽・木箱・墓石・瓦礫）。部屋の縁に置く（当たりは無し、小さいもの）
    const boxG = new THREE.BoxGeometry(1, 1, 1), barG = new THREE.CylinderGeometry(0.45, 0.45, 1.1, 10);
    const crateM = new THREE.MeshLambertMaterial({ map: tex('planks') });
    const stoneM = new THREE.MeshLambertMaterial({ map: tex(th.wallTex), color: 0x9a9a9a });
    const props = [];
    this.rooms.forEach(rm => {
      const per = Math.floor((rm.x1 - rm.x0 + 1) * (rm.y1 - rm.y0 + 1) / 5);
      for (let k = 0; k < per; k++) {
        const side = Math.floor(r() * 4);
        let x, z;
        if (side < 2) { x = (rm.x0 + r() * (rm.x1 - rm.x0 + 1)) * CELL; z = side ? (rm.y0 * CELL + 0.7) : ((rm.y1 + 1) * CELL - 0.7); }
        else { z = (rm.y0 + r() * (rm.y1 - rm.y0 + 1)) * CELL; x = side === 2 ? (rm.x0 * CELL + 0.7) : ((rm.x1 + 1) * CELL - 0.7); }
        if (this.solid(x, z)) continue;
        // 通路の口はふさがない
        const [ci, cj] = this.cellAt(x, z); let nearGate = false;
        for (const gt of this.gates) if (Math.abs(gt.i - ci) + Math.abs(gt.j - cj) <= 1) nearGate = true;
        if (nearGate) continue;
        props.push([x, z, r()]);
      }
    });
    const crates = new THREE.InstancedMesh(boxG, crateM, props.length), barrels = new THREE.InstancedMesh(barG, crateM, props.length), stones = new THREE.InstancedMesh(boxG, stoneM, props.length);
    let nc = 0, nb = 0, ns = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    props.forEach(([x, z, k]) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), k * 6);
      if (th.wall === 'void') { // 墓石
        m4.compose(p.set(x, 0.6, z), q, s.set(0.9, 1.2 + k, 0.25)); stones.setMatrixAt(ns++, m4);
      } else if (k < 0.5) { const sz = 0.8 + k * 0.6; m4.compose(p.set(x, sz / 2, z), q, s.setScalar(sz)); crates.setMatrixAt(nc++, m4); }
      else { m4.compose(p.set(x, 0.55, z), q, s.set(1, 1, 1)); barrels.setMatrixAt(nb++, m4); }
    });
    crates.count = nc; barrels.count = nb; stones.count = ns;
    g.add(crates, barrels, stones);

    // 聖印のほこら
    this.rooms.filter(rm => rm.type === 'shrine').forEach(rm => {
      const c = this.roomCenter(rm);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.8, 8), new THREE.MeshLambertMaterial({ map: tex(th.wallTex) }));
      base.position.set(c.x, 0.4, c.z); g.add(base);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
      gem.position.set(c.x, 1.8, c.z); g.add(gem);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color: 0xffd060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      halo.scale.set(4, 4, 1); halo.position.copy(gem.position); g.add(halo);
      rm.gem = gem; rm.halo = halo;
      this.anim.push(t => { if (!gem.visible) return; gem.rotation.y = t * 1.5; gem.position.y = 1.8 + Math.sin(t * 2) * 0.15; halo.material.opacity = 0.6 + Math.sin(t * 3) * 0.3; });
    });
    // 深淵の門（真の結末への入口）
    this.rooms.filter(rm => rm.type === 'abyss').forEach(rm => {
      const c = this.roomCenter(rm);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.4, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffeedd }));
      ring.position.set(c.x, 5, (rm.y1 + 0.8) * CELL); g.add(ring);
      this.anim.push(t => { ring.rotation.z = t * 0.3; });
    });
    // 床の魔法陣（ボスの部屋）
    this.rooms.filter(rm => rm.type === 'boss').forEach(rm => {
      const c = this.roomCenter(rm);
      const geo = new THREE.PlaneGeometry(18, 18); geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex('rune'), color: th.torch, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(c.x, 0.03, c.z); g.add(m);
      this.anim.push(t => { m.rotation.y = t * 0.1; });
    });
  }

  buildSky() {
    const th = this.theme;
    if (!th.sky) return;
    this.sky = createSky(th.sky);
    this.group.add(this.sky.mesh);
  }

  // 中世の町らしい飾り：紋章の旗・市場の日よけ・聖堂の光の筋とろうそく・森の光の筋
  buildMedieval(wallCells) {
    const th = this.theme, r = this.r, g = this.group, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const faces = [];
    for (const [i, j] of wallCells) for (const [di, dj, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) if (!this.isSolidCell(i + di, j + dj)) faces.push([i, j, di, dj, ry]);
    if (th.banners) {
      const kinds = th.bannerKinds || ['bannerRed', 'bannerBlue', 'bannerGreen'];
      const geo = new THREE.PlaneGeometry(1.1, 2.75);
      const lists = kinds.map(() => []);
      faces.forEach(f => { if (r() < 0.16) lists[Math.floor(r() * kinds.length)].push(f); });
      kinds.forEach((k, n) => {
        const L = lists[n]; if (!L.length) return;
        const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ map: tex(k), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), L.length);
        L.forEach(([i, j, di, dj, ry], c) => { q.setFromAxisAngle(Y, ry); m4.compose(p.set((i + 0.5 + di * 0.52) * CELL + (dj ? (r() - 0.5) * 1.5 : 0), 3.6, (j + 0.5 + dj * 0.52) * CELL + (di ? (r() - 0.5) * 1.5 : 0)), q, s.set(1, 1, 1)); im.setMatrixAt(c, m4); });
        g.add(im);
      });
    }
    if (th.market) {
      // 市場の日よけ（縞の布を斜めに張り、柱で支える）
      const cloth = new THREE.PlaneGeometry(3.2, 2.0), post = new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6); post.translate(0, 1.3, 0);
      const mats = [new THREE.MeshLambertMaterial({ map: tex('stripeRB'), side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ map: tex('stripeBY'), side: THREE.DoubleSide })];
      const pm = new THREE.MeshLambertMaterial({ map: tex('planks') });
      let n = 0;
      for (const [i, j, di, dj, ry] of faces) {
        if (n > 14 || r() > 0.1) continue;
        const [ci, cj] = [i + di, j + dj]; let near = false;
        for (const gt of this.gates) if (Math.abs(gt.i - ci) + Math.abs(gt.j - cj) <= 1) near = true;
        if (near) continue;
        const x = (i + 0.5 + di * 0.5) * CELL + di * 1.0, z = (j + 0.5 + dj * 0.5) * CELL + dj * 1.0;
        const c = new THREE.Mesh(cloth, mats[n % 2]); c.position.set(x, 2.7, z); c.rotation.set(0, ry, 0); c.rotateX(-1.1); g.add(c);
        for (const side of [-1, 1]) { const o = new THREE.Mesh(post, pm); o.position.set(x + di * 0.9 + (dj ? side * 1.4 : 0), 0, z + dj * 0.9 + (di ? side * 1.4 : 0)); g.add(o); }
        // 品物の木箱
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), pm); crate.position.set(x, 0.4, z); crate.rotation.y = ry; g.add(crate);
        n++;
      }
    }
    if (th.stained || th.rays) {
      // 光の筋（加算合成の板。聖堂はステンドグラスの色、森は木漏れ日）
      const geo = new THREE.PlaneGeometry(2.2, th.stained ? 7 : 14);
      const mat = new THREE.MeshBasicMaterial({ map: tex(th.stained ? 'stained' : 'glow'), color: th.stained ? 0xffffff : 0xfff0c0, transparent: true, opacity: th.stained ? 0.32 : 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      this.rooms.forEach(rm => {
        const n = th.stained ? 3 : 4;
        for (let k = 0; k < n; k++) {
          const x = (rm.x0 + 0.5 + r() * (rm.x1 - rm.x0)) * CELL, z = (rm.y0 + 0.5 + r() * (rm.y1 - rm.y0)) * CELL;
          const m = new THREE.Mesh(geo, mat); m.position.set(x, th.stained ? 3 : 6, z); m.rotation.set(0, r() * 3, th.stained ? 0.35 : 0.25); g.add(m);
          const m2 = m.clone(); m2.rotation.y += Math.PI / 2; g.add(m2);
        }
      });
    }
    if (th.candles) {
      // ろうそくの群れ（部屋の隅）
      const cg = new THREE.CylinderGeometry(0.06, 0.06, 1, 6); cg.translate(0, 0.5, 0);
      const cm = new THREE.MeshLambertMaterial({ color: 0xfff4dc });
      const fm = new THREE.SpriteMaterial({ map: tex('flame'), color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
      const list = [];
      this.rooms.forEach(rm => { [[rm.x0, rm.y0], [rm.x1, rm.y0], [rm.x0, rm.y1], [rm.x1, rm.y1]].forEach(([ci, cj]) => { const bx = (ci + 0.5) * CELL, bz = (cj + 0.5) * CELL; for (let k = 0; k < 5; k++) list.push([bx + (r() - 0.5) * 1.6, bz + (r() - 0.5) * 1.6, 0.3 + r() * 0.6]); }); });
      const im = new THREE.InstancedMesh(cg, cm, list.length);
      list.forEach(([x, z, h], k) => { m4.compose(p.set(x, 0, z), q.identity(), s.set(1, h, 1)); im.setMatrixAt(k, m4); const f = new THREE.Sprite(fm); f.position.set(x, h + 0.12, z); f.scale.set(0.14, 0.26, 1); g.add(f); });
      g.add(im);
    }
  }

  // ---------- 毎フレーム ----------
  update(dt, t, px, pz) {
    // 門のゆらめき
    for (const gt of this.gates) {
      const target = gt.open ? 0 : 0.85;
      const m = gt.mesh.material;
      m.opacity += (target - m.opacity) * Math.min(1, dt * 6);
      gt.mesh.visible = m.opacity > 0.02;
      if (gt.mesh.visible) { m.map.offset.x = 0; gt.mesh.scale.y = 1 + Math.sin(t * 4 + gt.i) * 0.03; }
    }
    // 炎のゆらぎ
    for (const tc of this.torches) { const k = 1 + Math.sin(t * 13 + tc.ph) * 0.08 + Math.sin(t * 7.3 + tc.ph) * 0.06; tc.f.scale.set(0.6 * k, 1.0 * k, 1); tc.k = k; }
    this.anim.forEach(fn => fn(t));
    // 近くの松明へ灯りを移す
    this.lightTimer -= dt;
    if (this.lightTimer <= 0) {
      this.lightTimer = 0.3;
      const near = this.torches.map(tc => [tc, (tc.x - px) ** 2 + (tc.z - pz) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 4);
      this.lights.forEach((L, k) => { const n = near[k]; if (n && n[1] < 30 * 30) { L.position.set(n[0].x, n[0].y, n[0].z); L.userData.tc = n[0]; L.userData.on = 1; } else L.userData.on = 0; });
    }
    this.lights.forEach(L => { const tc = L.userData.tc; L.intensity = L.userData.on ? 14 * (this.theme.torchI ?? 1) * (tc ? tc.k : 1) : 0; });
    // 太陽の影の範囲をプレイヤーについて動かす
    if (this.sun) { this.sun.target.position.set(px, 0, pz); this.sun.position.set(px + this.sunOff.x, this.sunOff.y, pz + this.sunOff.z); }
    if (this.sky) this.sky.update(G.camera, t);
    if (this.floatRocks) this.floatRocks.rotation.y = Math.sin(t * 0.05) * 0.02;
  }

  // ---------- 当たり判定 ----------
  // 円（半径 rad）を壁から押し出す。押し出したら true
  collide(pos, rad) {
    const i0 = Math.floor((pos.x - rad) / CELL), i1 = Math.floor((pos.x + rad) / CELL);
    const j0 = Math.floor((pos.z - rad) / CELL), j1 = Math.floor((pos.z + rad) / CELL);
    let hit = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!this.isSolidCell(i, j)) continue;
      const id = this.idx(i, j);
      if (this.pillarCells && this.pillarCells.has(id)) {
        // 柱は円で判定
        const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, R = 1.4 + rad;
        const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < R * R) { const d = Math.sqrt(d2) || 0.001; pos.x = cx + dx / d * R; pos.z = cz + dz / d * R; hit = true; }
        continue;
      }
      const minX = i * CELL, maxX = minX + CELL, minZ = j * CELL, maxZ = minZ + CELL;
      const nx = Math.max(minX, Math.min(pos.x, maxX)), nz = Math.max(minZ, Math.min(pos.z, maxZ));
      const dx = pos.x - nx, dz = pos.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < rad * rad) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x = nx + dx / d * rad; pos.z = nz + dz / d * rad; }
        else { // 中に入ってしまった時は、一番近い面へ出す
          const l = pos.x - minX, rr = maxX - pos.x, u = pos.z - minZ, dd = maxZ - pos.z, m = Math.min(l, rr, u, dd);
          if (m === l) pos.x = minX - rad; else if (m === rr) pos.x = maxX + rad; else if (m === u) pos.z = minZ - rad; else pos.z = maxZ + rad;
        }
        hit = true;
      }
    }
    return hit;
  }

  // 柱を考えた上で、その点が壁の中か
  blocked(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    if (!this.isSolidCell(i, j)) return false;
    const id = this.idx(i, j);
    if (this.pillarCells && this.pillarCells.has(id)) { const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL; return (x - cx) ** 2 + (z - cz) ** 2 < 1.4 * 1.4; }
    return true;
  }

  // 二点の間に壁がないか（0.5mごとに調べる）。y は高さ（天井や壁の高さは考えない）
  los(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.5);
    for (let k = 1; k < n; k++) { const t = k / n; if (this.blocked(ax + dx * t, az + dz * t)) return false; }
    return true;
  }

  // 光線が壁に当たるまでの距離
  rayDist(ox, oz, dx, dz, max) {
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    for (let s = 0.3; s < max; s += 0.3) if (this.blocked(ox + dx * s, oz + dz * s)) return s;
    return max;
  }

  // プレイヤーへの道案内（幅優先探索の距離の地図）
  updateFlow(px, pz) {
    const [pi, pj] = this.cellAt(px, pz);
    const c = this.idx(pi, pj);
    if (c === this.flowCell) return;
    this.flowCell = c;
    const W = this.W, d = this.dist; d.fill(-1);
    const q = new Int32Array(W * this.H); let h = 0, t = 0;
    d[c] = 0; q[t++] = c;
    while (h < t) {
      const k = q[h++], i = k % W, j = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (this.isSolidCell(ni, nj)) continue;
        if (di && dj && (this.isSolidCell(i + di, j) || this.isSolidCell(i, j + dj))) continue; // 角を斜めにすり抜けない
        const nk = nj * W + ni;
        if (d[nk] < 0) { d[nk] = d[k] + 1; q[t++] = nk; }
      }
    }
  }
  // 次に進むべきマスの中心
  flowTarget(x, z) {
    const [i, j] = this.cellAt(x, z), W = this.W;
    const here = this.dist[this.idx(i, j)];
    if (here <= 0) return null;
    let best = here, bi = i, bj = j;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (this.isSolidCell(ni, nj)) continue;
      if (di && dj && (this.isSolidCell(i + di, j) || this.isSolidCell(i, j + dj))) continue;
      const v = this.dist[nj * W + ni];
      if (v >= 0 && v < best) { best = v; bi = ni; bj = nj; }
    }
    if (bi === i && bj === j) return null;
    return this.center(bi, bj);
  }
  pathDist(x, z) { const [i, j] = this.cellAt(x, z); return this.dist[this.idx(i, j)]; }

  // 部屋の中の、プレイヤーから離れた湧き場所
  spawnPoints(room, px, pz, n, minD = 10) {
    const pts = [];
    for (let t = 0; t < n * 20 && pts.length < n; t++) {
      const x = (room.x0 + 0.3 + this.r() * (room.x1 - room.x0 + 0.4)) * CELL, z = (room.y0 + 0.3 + this.r() * (room.y1 - room.y0 + 0.4)) * CELL;
      if (this.blocked(x, z)) continue;
      if ((x - px) ** 2 + (z - pz) ** 2 < minD * minD) continue;
      pts.push({ x, z });
    }
    while (pts.length < n) { const c = this.roomCenter(room); pts.push({ x: c.x + (this.r() - 0.5) * 4, z: c.z + (this.r() - 0.5) * 4 }); }
    return pts;
  }

  roomAt(x, z) {
    const [i, j] = this.cellAt(x, z);
    return this.rooms.find(rm => i >= rm.x0 && i <= rm.x1 && j >= rm.y0 && j <= rm.y1) || null;
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
  }
}
