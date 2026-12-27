// ============================================================
//  1〜5周目。※この先は物語のネタバレを含みます（
//  ほんとうにあった順番は10周目。13:25 刺される → 13:46 橋 → 13:49 おじいさん → 13:53 地下道で健太 → 13:58 体育館
//  → 14:03 保健室 → 14:12 相沢先生 → 14:18 屋上 → 14:25 毒が死ぬ。9周目はこの順番の一部。1〜8周目は、眠っている主人公の悪夢）
// ============================================================
import { A, sfx, ambient, stopAmbient, heartbeat, monitor, songs, stopSong, T, V, lerp, clamp, PI, skyMat, REDUCED } from './engine.js';
import { quilt } from './zones.js';

const S = PI;                       // +z を向く
export const white = (g, x, z, o) => g.white(x, z, o);
export const voice = (g, t, d = 3) => { sfx.ring(.02, d); return g.say(t, 'voice', d); };
export async function skippable(g, fn) { // 2周目からの導入は、とばせる
  const b = document.querySelector('#skip'); let skip = false; const h = () => { skip = true; g.speed = 14; }; if (g.loop > 1) { b.classList.add('on'); b.onclick = h; } try { await fn(() => skip); } finally { b.classList.remove('on'); b.onclick = null; g.speed = 1; }
}
// 保健室のベッドで寝ている健太。頭は枕（壁がわ）。布団は k.quilt
export function kentaInBed(g, o = {}) { const k = g.actor('kenta', { x: -2.87, z: -2.6, anim: 'bed', blood: .55, ...o }); k.root.rotation.y = PI / 2; k.root.position.y = .52; k.blobOff = 1; const q = up => { const m = quilt({ up, l: 1.36, w: 1.16, lit: .52, col: '#d3dcda' }); m.position.set(-2.55, .548, -2.6); m.rotation.y = PI / 2; g.zg.add(m); return m; }; k.quilt = q(1); k.flat = q(0); k.flat.visible = false; return k; }
// 洗面器で手を洗う。to=洗うたびの汚れの残り、say=そのたびのつぶやき
export async function wash(g, to, say = []) { for (let i = 0; i < to.length; i++) { g.hint('洗う'); await g.key(['fwd'], 'fwd'); g.hint(''); sfx.wet(null, .35); sfx.drip(); sfx.cloth(); g.handShake = .8; const a = g.hu.uGrime.value; g.after(.5, () => sfx.wet(null, .3)); await g.tween(1.5, k => { g.setHands({ grime: lerp(a, to[i], k) }); }); g.handShake = 0; if (say[i]) await g.say(say[i], 'me'); } }
const crowdTypes = ['boyA', 'girlB', 'boyB', 'girlA', 'man', 'woman', 'man2', 'woman2'];
// 走って逃げていく人たち
export function runners(g, list) { return list.map(([t, x, z, tx, tz, sp = 4.6, o = {}]) => { const a = g.actor(t, { x, z, anim: o.anim || 'run', ...o }); a.faceTo(tx, tz); g.bg(g.move(a, tx, tz, sp, o.anim || 'run', 'idle').then(() => o.stay || g.drop(a))); return a; }); }
export function meteor(g, from, to, dur) {
  const m = new T.Group(); const core = new T.Mesh(new T.IcosahedronGeometry(2.6, 2), new T.MeshBasicMaterial({ color: new T.Color(9, 5.2, 2.2), fog: false })); m.add(core); const tail = new T.Mesh(new T.ConeGeometry(2.5, 60, 14, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;void main(){float k=pow(1.-y,2.2);gl_FragColor=vec4(mix(vec3(.9,.25,.06),vec3(5.,3.2,1.6),k)*k,k);}' })); const a = V(...from), b = V(...to), d = b.clone().sub(a).normalize(); tail.position.copy(d).multiplyScalar(-30); tail.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().negate()); m.add(tail); g.zg.add(m); return g.tween(dur, k => { m.position.lerpVectors(a, b, k); }, 'lin').then(() => g.zg && g.zg.remove(m));
}
const MOOD = [0, 'day', 'day', 'day', 'haze', 'haze', 'dim', 'dim', 'dusk', 'dusk', 'day'];
const DREAD = [0, 0, .12, .22, .32, .4, .5, .6, .72, .8, .05];

// ---------- 校庭：いつもの五時間目 ----------
async function openingShots(g, full) {
  const { kenta, mio, girl, bA, bB, kuro } = g.cs; g.free = null; songs.opening();
  g.u.white.value = full ? 1 : .6; g.bg(g.to('white', 0, full ? 3.4 : 1.2)); g.bg(g.open(.1));
  const title = document.querySelector('#credits');
  await g.shot(-30, 16, 34, -10, 30, -60, { to: [-22, 10, 28], look: [0, 7, -46], dur: full ? 8 : 3.4, fov: 46 });
  if (full) sfx.chime({ v: .1, pan: { pan: 0, dist: 5 }, cut: 4200 });
  if (full) { await g.shot(-3, 5, -30, 0, 8.6, -46, { to: [-1.4, 6.5, -37], look: [0, 8.6, -46], dur: 5, fov: 34 }); g.clock('13:25'); }
  bA.anim = 'kick'; g.after(.4, () => sfx.ball({ x: bA.pos.x, z: bA.pos.z })); g.after(1.6, () => sfx.ball({ x: bB.pos.x, z: bB.pos.z }));
  await g.shot(-6, .5, 1, 1, 1.0, 5, { to: [-4.6, .8, 0], look: [2, 1.1, 5], dur: full ? 6 : 2.6, fov: 44, hand: 1 });
  if (full) { sfx.whistle({ x: kuro.pos.x, z: kuro.pos.z }); await g.shot(kuro.pos.x - 2.2, 1.3, kuro.pos.z + 2.6, kuro.pos.x, 1.45, kuro.pos.z, { to: [kuro.pos.x - 1.8, 1.35, kuro.pos.z + 3.2], dur: 3.6, fov: 40 }); }
  mio.anim = 'wave'; await g.shot(mio.pos.x - 3.4, 1.2, mio.pos.z - 2.6, mio.pos.x, 1.32, mio.pos.z, { to: [mio.pos.x - 2.3, 1.35, mio.pos.z - 2.0], dur: full ? 5.5 : 2.4, fov: 36, hand: .6 });
  g.unshot();
}
function setupGround(g, o = {}) {
  g.dir.castShadow = true; const c = g.cs = { kenta: g.actor('kenta', { x: 1.6, z: 9.6, yaw: S * .92, talking: false }), mio: g.actor('mio', { x: 4.6, z: 15.4, talking: false }), girl: g.actor('girlA', { x: 6.2, z: 16.0, talking: false }), bA: g.actor('boyA', { x: -3, z: 4, yaw: 1.2, anim: 'kick' }), bB: g.actor('boyB', { x: 3, z: 3, yaw: -1.3, anim: 'idle' }), kuro: g.actor('kuroda', { x: -9, z: 9, yaw: 1.4, talking: false }), g2: g.actor('girlB', { x: -5, z: 13, yaw: 2 }), b3: g.actor('boyA', { x: 11, z: 6, yaw: -2, anim: 'idle' }) };
  c.mio.faceTo(0, 6); c.girl.faceTo(4.6, 15.4); return c;
}
// 隕石。見上げる → 光 → 爆発 → 煙のような虫
export async function impact(g, o = {}) {
  const c = g.cs; stopSong(1); A.duck(.05, .5); await g.wait(1.3); g.bg(g.say('……鳥の声が、やんだ。', 'me')); await g.wait(1.6); sfx.meteor(o.quick ? 4.6 : 6.4);
  for (const k in c) if (c[k].anim != 'run') { c[k].anim = 'idle'; c[k].headR = [-.5, 0, 0]; }
  let done = false; const fly = g.bg(meteor(g, [-80, 150, 120], [190, 26, 74], o.quick ? 4.6 : 6.4).then(() => { done = true; })); g._yl = -1.0; await g.must('up', { only: 1, up: async () => { while (!done) await g.wait(.05); } }, '空が光っている');
  g.u.white.value = REDUCED.on ? .5 : 1; g.bg(g.to('white', 0, 2.2)); await g.wait(.5); sfx.boom(1); g.jolt(2); g.shake = 2.4; g.after(.35, () => sfx.glass({ x: 0, z: -40 })); g._yl = 0; await g.turn('front', .5); g.bg(g.tween(5, k => { skyMat.uniforms.plume.value = k * .95; })); g.after(.8, () => sfx.crowd(null, .4)); sfx.ring(.07, 5);
  for (const k in c) { c[k].headR = [0, 0, 0]; c[k].anim = 'back'; } await g.wait(1.4); ambient('yardbad', g.dread);
  g.bg(g.tween(9, k => { g.swarm.set(lerp(95, 12, k), lerp(26, 7, k), lerp(50, 16, k), [lerp(10, 16, k), lerp(6, 6, k), lerp(10, 14, k)], .8); })); sfx.buzz(7, { pan: .7, dist: 4 }, .16);
}
export async function groundScene(g, n, o = {}) {
  await g.zone_('ground', { mood: o.mood || MOOD[n], dread: DREAD[n] }); const c = setupGround(g); g.dread = DREAD[n]; g.setHands({ decay: [0, 0, .03, .05, .09, .14, .26, .38, .5, .6, 0][n], blood: 0, dot: false, claw: false }); g.at(0, 5.2, S);
  await skippable(g, async sk => { await openingShots(g, n == 1 || n == 10); g.at(0, 5.2, S); c.mio.anim = 'idle'; c.kenta.faceTo(0, 5.2); g.clock('13:25'); if (n > 1) g.setMood(MOOD[n]);
    c.kenta.anim = 'talk'; c.kenta.talking = true; await g.say(['', 'おい、澪がこっち見てるぞ。', 'おい、澪がこっち見てるぞ。', 'おい、澪がこっち見てるぞ。……なあ、これ前にも言ったか？', 'おい、澪が――……おまえ、聞いてるか？', 'おい。……顔、白いぞ。', 'おい、澪が、見てる。', 'みてる。みてる。', '…………。', '…………。', 'おい、澪がこっち見てるぞ。'][n], 'ken'); if (n == 1) await g.say('おまえのオウンゴール、まだ言われてんぞ。', 'ken'); c.kenta.anim = 'idle'; });
  // 澪のところへ
  if (n != 6) await g.step(2.2, 11.4, { hot: 'fwd', up: null, back: async () => { if (n >= 4) { const w = white(g, 0, -40.2, {}); w.brain = null; await g.wait(.6); if (n == 5) await voice(g, '……きこえる？', 2.2); } else await g.wait(.2); } });
  await g.step(3.6, 13.7, { hot: 'fwd' }); await g.aim(Math.atan2(-(c.mio.pos.x - g.pos.x), -(c.mio.pos.z - g.pos.z))); c.mio.faceTo(g.pos.x, g.pos.z); c.mio.look = [0, -.05]; c.mio.anim = 'talk'; c.mio.talking = true;
  if (n < 7) { await g.say(['', 'ねえ。今日、いっしょに帰ろ。', 'ねえ。今日、いっしょに帰ろ。', 'ねえ。今日……いっしょに帰れる？', 'ねえ。……どこか、行っちゃわないよね。', 'ねえ。……おぼえてる？', 'ねえ。……手、どうしたの。'][n], 'mio'); }
  else if (n < 10) { c.mio.anim = 'idle'; c.mio.talking = false; await g.wait(1.2); if (n == 9) await g.say('……ごめんね。', 'mio'); }
  else await g.say('ねえ。今日、いっしょに帰ろ。', 'mio');
  c.mio.anim = 'idle'; if (n == 1) { await g.wait(.4); sfx.buzz(.5, { pan: .6, dist: 1 }, .1); await g.say('（……羽の音？）', 'me', 1.8); c.mio.headR = [-.2, .3, 0]; await g.say('……いま、虫いた？　やだ。', 'mio'); c.mio.headR = [0, 0, 0]; }
  // 知っているのに、変えられない
  if (n == 3) await g.say('（……このあと、空が光る。）', 'me');
  if (n == 4) { await g.say('みんな、逃げろ！　空から、落ちてくる！', 'me'); for (const k in c) { c[k].faceTo(g.pos.x, g.pos.z); c[k].anim = 'idle'; } await g.wait(1); await g.say('……は？　なに言ってんだ、おまえ。', 'ken'); }
  if (n == 5) { await g.say('毎回、屋上に、だれか立ってる。', 'me'); await g.say('……あれ、澪なのか？', 'me'); c.mio.lid = 1.25; await g.wait(.8); await g.say('屋上？　わたし、まだ行ってないよ。', 'mio'); c.mio.lid = 1; await g.wait(.5); await g.say('（……まだ？）', 'me'); }
  if (n == 6) await g.say('（右手を、にぎっておく。）', 'me');
  await impact(g, { quick: n > 1 }); return c;
}

// ---------- 1周目 ----------
const L1 = [
  async g => { const c = await groundScene(g, 1); await fleeToGate(g, 1, c); },
  async g => { await street1(g); },
  async g => { await bridge1(g); },
];
async function fleeToGate(g, n, c) {
  c.kuro.anim = 'talk'; c.kuro.faceTo(0, 8); g.bg(g.say('全員、外へ逃げろ！　走れ！', 'kur')); await g.wait(1.2);
  runners(g, [['boyA', c.bA.pos.x, c.bA.pos.z, 3, 47], ['girlB', c.g2.pos.x, c.g2.pos.z, 5, 47, 4.2]]); g.drop(c.bA); g.drop(c.g2); c.kenta.anim = 'run'; g.bg(g.move(c.kenta, 3.4, 27, 5, 'run', 'idle').then(() => { c.kenta.faceTo(3, 10); c.kenta.anim = 'wave'; })); g.bg(g.move(c.girl, 6, 47, 4.4, 'panic').then(() => g.drop(c.girl))); g.bg(g.move(c.mio, 0.5, -38, 4.2, 'run').then(() => g.drop(c.mio)));
  sfx.sting(); g.jolt(n == 1 ? .2 : .35); await g.say(n == 1 ? '……ん？' : 'いてっ。', 'me', 1); g.setHands({ dot: true });
  await g.must('down', { only: 1, down: async () => { g.dust.emit(g.pos.x, .4, g.pos.z, 1); await g.wait(1.5); if (n > 1) await g.say({ 2: '……虫に、刺された？', 3: '毎回、右手だ。', 5: '毎回、よけているのに。', 6: 'にぎっていたのに。……どうして、刺されてる。' }[n] || '……また、ここだ。', 'me'); } }, '手のひら'); await g.front({ only: 1 });
  if (n != 6) await g.step(3, 20, { run: 1, hot: 'fwd', back: async () => { c.bB.anim = 'touch'; c.bB.faceTo(3, 14); await g.wait(1.1); g.swarm.set(0, 4, 0, [9, 3, 9], .8); sfx.buzz(2, { x: 0, z: 0 }, .16); await g.say(n == 1 ? 'いてえ。……なんだ、これ。' : '刺された。……べつに、なんともない。', 'boy'); } });
  await g.step(3.2, 25.6, { run: 1 }); g.bg(g.say('こっち！　橋まで行くぞ！', 'ken')); c.kenta.anim = 'run'; g.bg(g.move(c.kenta, 4, 47.5, 4.9, 'run', 'idle').then(() => c.kenta.faceTo(4, 30)));
  if (n != 6) await g.step(3.6, 33, { run: 1 }); await g.step(3.8, 40, { run: 1, hot: 'back', back: async () => { const w = white(g, 5, -47.5, { y: 11.9 }); g.bg(g.say(n == 1 ? '……？　屋上に、だれか。' : n == 5 ? '屋上に、だれか。……澪は、まだ下にいたのに。' : '屋上に、だれか。……また、いる。', 'me')); g.swarm.set(4, 3, 0, [24, 3, 16], .85, { el: .07 }); await g.wait(1.6); }, frontPre: null }); await g.step(4, 46.5, { run: 1 }); await g.shut(.6);
}
async function street1(g) {
  await g.zone_('street', { mood: 'day', plume: .9, dread: .05 }); g.at(0, 40, 0); g.clock('13:34'); const k = g.actor('kenta', { x: .7, z: 34, anim: 'run', yaw: PI }); g.noAmb = 1; await g.open();
  const lead = (z, d = 0) => g.bg(g.move(k, .7 + d, z, 4.8, 'run', 'idle')); runners(g, [['woman', -1.6, 30, -1.2, -60, 4], ['man', 1.8, 22, 1, -70, 4.6], ['girlB', -.6, 44, -1.6, -50, 5.3]]); lead(22);
  await g.step(0, 33, { run: 1, hot: 'fwd' }); await g.step(0, 27, { run: 1, back: async () => { await g.wait(.7); await g.say('……だれも来てない。', 'me'); } }); lead(10); await g.step(0, 21, { run: 1 });
  const o = g.actor('old', { x: -2.3, z: 20.6, anim: 'hug', yaw: 1.4 }); await g.step(-.2, 16.6, { left: async () => { o.headR = [-.3, 0, 0]; await g.wait(.6); await g.say('……腰が、ぬけてしもうてなあ。', 'old'); }, hot: 'left' });
  // こちらを見て、悲鳴をあげて逃げる人（伏線：見ているのは、うしろではない）
  const w = g.actor('woman2', { x: 1.2, z: -6, anim: 'run', yaw: 0 }); g.bg((async () => { await g.move(w, 1.0, 9.6, 4.4, 'run', 'back'); w.faceTo(g.pos.x, g.pos.z); w.mouth = .8; w.lid = 1.5; sfx.scream(w.pos, .55); await g.wait(1.3); w.mouth = .3; await g.move(w, 5.4, -5, 5, 'panic'); g.drop(w); })());
  await g.step(0, 13, {}); await g.wait(1.4); await g.must('back', { back: async () => { await g.wait(1.3); await g.say('……なにも、いない。', 'me'); } }, 'うしろに、なにか？'); await g.front(); lead(-14);
  await g.step(0, 6, { run: 1 }); await g.step(0, -1, { run: 1, up: async () => { g.swarm.set(0, 5.6, -12, [14, 1.4, 16], .7, { top: 6, el: 9 }); sfx.buzz(2.6, null, .1); await g.wait(1); await g.say('虫が、煙みたいに流れていく。', 'me'); }, hot: 'up' }); g.swarm.set(0, -99, 0, 1, 0);
  // 路地の奥：遠くにだけ
  const z1 = g.actor('man2', { x: 7.6, z: -5.2, decay: .55, anim: 'feed', yaw: 2.4 }), z2 = g.actor('man', { x: 8.2, z: -5.9, anim: 'faceup', blood: .6 }); lead(-30); await g.step(0, -5.6, { run: 1 }); g.after(.3, () => sfx.wet({ x: 11, z: -9 }, .4)); await g.step(0, -15, { run: 1, hot: 'right', right: async () => { g.spot.intensity = 0; await g.wait(1.6); await g.say('介抱……してるのか？', 'me'); } });
  await g.step(0, -23, { run: 1, back: async () => { const f = g.actor('boyB', { x: .4, z: 9, decay: .5, anim: 'shamble', yaw: PI }); await g.wait(1.4); g.bg(g.say('歩きかたが、おかしい。', 'me')); await g.wait(1.2); } }); lead(-37); await g.step(0, -26, { run: 1 }); g.drop(z1); sfx.growl(g.rel(-3)); g.bg(g.say('うしろ！　走れ！', 'ken')); await g.chase('man2', [[0, -29.4, { grab: 1 }]], { gap: 3.2, sp: 2.6 }); k.faceTo(g.pos.x, g.pos.z); await g.say('おい！　だいじょうぶか！', 'ken'); await g.say('……だいじょうぶ。けがは、ない。', 'me'); lead(-54); await g.step(0, -33, { run: 1 }); g.bg(g.say('橋だ！　あと少し！', 'ken')); await g.step(0, -40, { run: 1 }); await g.shut(.7);
}
async function bridge1(g) {
  await g.zone_('bridge', { mood: 'haze', plume: .95, dread: .16, block: 1, amb: 'river' }); g.at(0, 8, 0); g.clock('13:46'); g.noAmb = 1; const k = g.actor('kenta', { x: .8, z: -30, yaw: PI, anim: 'idle' }); const P = []; const pos = [[-2.6, -44], [-1.4, -46], [-.2, -43.4], [1.1, -45.6], [2.3, -44.2], [3, -46.6], [-3.2, -47], [.4, -47.6], [1.8, -48]]; pos.forEach(([x, z], i) => P.push(g.actor(crowdTypes[i % 8], { x, z, yaw: PI + (i % 3 - 1) * .3, anim: i % 3 ? 'idle' : 'talk' }))); await g.open();
  for (const z of [0, -8]) await g.step(0, z, { run: 1 }); await g.step(0, -16, { back: async () => { white(g, -4.8, 22); await g.wait(1.6); }, up: async () => { sfx.heli(5, .2); await g.wait(1); } }); sfx.speaker(); await g.step(0, -23, {}); g.bg(g.say('橋を封鎖しています。戻ってください。', 'sp')); await g.step(0, -28.6, {}); k.faceTo(0, -28.6); k.anim = 'talk'; await g.say('通れないってさ。……まあ、ここなら大丈夫だろ。', 'ken'); k.anim = 'idle'; await g.wait(.8); await g.say('……おまえ、手、冷たいな。', 'ken'); k.faceTo(.5, -50);
  await g.step(0, -34, {}); stopAmbient(); A.duck(.2); heartbeat(70, .3); await g.wait(1.4); P.forEach((p, i) => g.after(i * .11, () => { p.anim = 'idle'; p.faceTo(g.pos.x, g.pos.z); p.lid = 1.5; })); sfx.bad(.2); await g.wait(2.4); await g.say('……みんなが、こっちを見ている。', 'me'); P.forEach((p, i) => { p.anim = 'back'; p.mouth = .8; }); sfx.crowd({ x: 0, z: -44 }, .7); await g.wait(1.1);
  await g.must('back', { only: 1, back: async () => { await g.wait(1.7); sfx.gasp(); await g.say('健太しか、いない。……みんな、なにを見て――', 'me'); }, frontPre: () => { P.forEach(p => g.drop(p)); k.place(0, -39.5, PI); k.anim = 'slump'; heartbeat(96, .4); A.duck(0); } }, 'うしろ？'); await g.front({ only: 1 }); await g.wait(1.4); await g.say('……みんな、消えた。', 'me'); await g.say('健太？', 'me');
  await g.step(0, -36.6, { sp: 1.6, hot: 'fwd', no: ['back', 'up', 'down'] }); await g.step(0, -38.4, { sp: 1.0, hot: 'fwd', no: ['back', 'up', 'down'] }); sfx.riser(1.5, .15); g.bg(g.tween(1.4, q => { k.headR = [0, q * 1.2, q * .4]; })); await g.wait(1.45); g.u.black.value = 1; heartbeat(0); sfx.hit('low', .9);
}

// ---------- 2周目：はじめての「目の前」 ----------
const L2 = [
  async g => { const c = await groundScene(g, 2); await fleeToGate(g, 2, c); },
  async g => {
    await g.zone_('street', { mood: 'haze', plume: .95, dread: .2 }); g.at(0, 34, 0); g.clock('13:41'); runners(g, [['man', 1, 24, 1.4, -60, 4.6], ['girlB', -1.2, 30, -1.4, -60, 4.8]]); await g.open(); await g.step(0, 27, { run: 1 });
    const d = g.actor('man', { x: .9, z: 16.5, anim: 'lie', decay: .3, yaw: 2 }); await g.step(-.3, 21.6, {}); await g.say('……倒れてる。', 'me'); await g.step(-.9, 16.4, { sp: 1.5, down: async () => { await g.wait(.5); } }); await g.wait(.3); sfx.gasp({ x: .9, z: 16 }, .3); await g.step(-.6, 10, { hot: 'back', backPre: () => g.drop(d), back: async () => { await g.wait(.9); await g.say('……いない。さっき、ここに。', 'me'); }, frontPre: () => { const f = g._f = g.actor('man', { x: .2, z: -9, yaw: PI, decay: .55, anim: 'slump' }); } }); if (!g._f) { g.drop(d); g._f = g.actor('man', { x: .2, z: -9, yaw: PI, decay: .55, anim: 'slump' }); }
    const f = g._f; await g.step(0, 4, { arrive: () => sfx.breath(f.pos, .4, 2) }); await g.say('……あの。', 'me'); await g.step(0, -1, { sp: 1.4 }); await g.step(0, -4.8, { sp: 1.1 }); await g.wait(.8); f.anim = 'idle'; g.bg(g.tween(2.2, k => { f.headR = [0, k * 1.35, 0]; })); await g.wait(1.6); sfx.bones(f.pos); await g.wait(.6); g.jolt(.4); sfx.hit('low', .6); await g.crumble(f, 3); g._f = null; await g.wait(1.4);
    await g.phone('澪', ['いまどこ？', 'わたし学校', 'もどってきて'], 2); const wm = g.actor('woman', { x: -1.4, z: -30, anim: 'run', yaw: 0 }); await g.step(0, -12, { back: async () => { white(g, .2, 22); await g.wait(1.5); } }); g.bg((async () => { await g.move(wm, -1.2, -17.5, 4.5, 'run', 'back'); wm.faceTo(g.pos.x, g.pos.z); wm.mouth = .7; await g.say('こ、来ないで……っ', 'wom'); sfx.scream(wm.pos, .5); await g.move(wm, -1.6, -60, 5, 'panic'); g.drop(wm); })()); await g.wait(2.6); await g.step(0, -20, { hot: 'back', back: async () => { await g.wait(1); } }); sfx.groan(g.rel(-4), .7); await g.say('……うしろから、来る！', 'me'); await g.chase('man2', [[0, -25], [0, -30, { grab: 1 }], [0, -34]], { gap: 3.4, sp: 2.2 }); await g.say('地下道から、もどれる。', 'me'); await g.step(0, -38, { run: 1 }); await g.shut();
  },
  async g => {
    await g.zone_('tunnel', { mood: 'night', dread: .45, n: 2 }); g.at(0, 3, 0); g.flicker = .4; g.noAmb = 1; g.zone.dead = new Set([2, 5]); await g.open(1.8); g.clock('13:52'); await g.step(0, -2.4, { sp: 1.7 }); await g.step(0, -7.6, { sp: 1.7, arrive: async () => { await g.wait(.35); sfx.step({ x: 0, z: 4 }, 'hall'); await g.wait(.5); sfx.drag({ x: 0, z: 3 }); } }); await g.say('……足音が、ひとつ多い。', 'me');
    await g.must('back', { back: async () => { await g.wait(1.6); } }); await g.front(); await g.step(0, -13.6, { sp: 1.7, arrive: async () => { await g.wait(.3); sfx.step({ x: 0, z: -4 }, 'hall'); await g.wait(.45); sfx.step({ x: 0, z: -6 }, 'hall'); await g.wait(.45); sfx.step({ x: 0, z: -8 }, 'hall'); } });
    let b; await g.must('back', { backPre: () => { b = g.actor('boyB', { x: .1, z: 1.4, decay: .7, anim: 'slump', face: 'me' }); }, back: async () => { sfx.bad(.2); await g.wait(1.6); b.headR = [-.5, 0, .5]; sfx.bones(b.pos); await g.wait(.9); }, frontPre: () => { g.after(.2, () => g.drop(b)); } }); await g.front({ only: 1 }); heartbeat(84, .35); await g.step(0, -19.4, { hot: 'fwd', sp: 3 });
    for (const i of [0, 1, 2]) { g.zone.dead.add(i); sfx.bang({ x: 0, z: -i * 6 }, .35); await g.wait(.65); } g.zone.dead.add(3); sfx.bang({ x: 0, z: -14 }, .5); await g.must('back', { only: 1, back: async () => { await g.wait(2.0); await g.say('……いない。よかった。', 'me', 1.6); heartbeat(0); }, frontPre: () => { g._q = 1; } }, ''); await g.key(['back'], 'back'); sfx.turn(); await g.turn('front', .3); await g.faceUp('boyB', { from: 'front', hold: 1.0, hit: 'a' }); g.u.black.value = 1; await g.wait(1.4);
  },
];

// ---------- 3周目：校舎。曇った鏡 ----------
const L3 = [
  async g => { const c = await groundScene(g, 3); await fleeToGate(g, 3, c); },
  async g => {
    await g.zone_('corridor', { mood: 'haze', dread: .3, floor: 1, open: [5] }); g.at(0, 3, 0); g.clock('13:47'); g.zone.dead = new Set([3, 4]); runners(g, [['girlB', .6, -4, .4, -50, 4.6], ['boyA', -.5, -1, -.4, -50, 5]]); await g.open(); await g.step(0, -2, {}); await g.step(0, -8, { left: async () => { await g.wait(.6); await g.say('戸が、閉まっている。中で息をひそめている。', 'me'); }, back: async () => { await g.wait(.8); } }); sfx.bang({ x: -1.5, z: -9.4 }, 1); g.jolt(.5); await g.wait(.5); sfx.bang({ x: -1.5, z: -9.4 }, .9); await g.say('あけるな！　外にいるぞ！', 'boy');
    { const z = g.actor('man2', { x: .5, z: -25, decay: .6, anim: 'shamble', yaw: 0 }); sfx.groan(z.pos, .6); g.bg(g.move(z, .85, 7, 2.3, 'shamble', 'slump').then(() => g.drop(z))); g.bg(g.say('……来る。しゃがめ。', 'me', 1.4)); heartbeat(96, .45); await g.hide(-1.12, -8.4, -.42); const ok = await g.still(6.2, { fail: async () => { z.root.visible = false; await g.rise(); await g.wrest('man2', { decay: .6 }); g.setHands({ grime: .7 }); } }); heartbeat(0); if (ok) await g.wait(.6); await g.say(ok ? '……行った。気づかれてない。' : '……っ、振り切れた！　かすっても、いない。', 'me'); await g.rise(); await g.aim(0); }
    await g.step(0, -14, {}); const l = g.actor('girlA', { x: .5, z: -23, anim: 'hug', yaw: 0 }); sfx.breath(l.pos, .3, 2); await g.step(0, -18.6, { sp: 1.8 }); await g.say('……だいじょうぶ？', 'me'); await g.say('（……また、変わるのか。）', 'me'); await g.step(.1, -20.6, { sp: .9 }); sfx.bones(l.pos); l.headR = [-.7, 0, 0]; await g.wait(1.4); l.lid = 1.6; l.mouth = .7; await g.say('ひっ……！', 'gir', 1); sfx.scream(l.pos, .6); g.jolt(.4); g.bg(g.move(l, 0, -52, 5, 'panic').then(() => g.drop(l))); await g.wait(1.6); await g.say('……ふつうの、人だった。', 'me');
    sfx.bang({ x: 0, z: -14 }, 1); g.jolt(.7); await g.wait(.4); await g.chase('boyB', [[0, -27], [0, -33.4, { grab: 1 }], [0, -40]], { gap: 3, sp: 1.8 });
    await g.wait(.6); await g.step(0, -44, { hot: 'back', back: async () => { await g.wait(.9); await g.say('……追ってこない。', 'me'); white(g, .3, -20); await g.wait(1.6); } }); await g.say('トイレだ。……手を、洗おう。', 'me'); sfx.door(); await g.shut();
  },
  async g => {
    await g.zone_('toilet', { mood: 'night', dread: .4, fogMirror: 1 }); g.setMood('dim'); g.setHands({ grime: 1 }); g.at(.7, 2.8, 0); g.flicker = .2; g.me = g.actor('me', { decay: .5, anim: 'idle', yaw: PI }); g.me.root.visible = false; follow(g); await g.open(1.4); await g.step(.7, 1.2, { sp: 1.3 });
    await g.step(.7, .2, { sp: 1.2, hot: 'left', left: async () => { sfx.door(); await g.tween(1.1, k => { g.zone.doors[1].rotation.y = k * 1.5; }); await g.wait(.5); await g.say('……からっぽ。', 'me'); } }); sfx.drip(); await g.step(.2, -1.75, { sp: 1.2 }); await g.aim(0); await g.say('鏡は、くもって、なにも見えない。', 'me');
    // 汚れた手を洗う。なかなか、きれいにならない
    await g.must('down', { only: 1, down: async () => { await g.wait(.8); await g.say('……ひどいな。あいつの、血か。', 'me'); await wash(g, [.92, .82, .72], ['', '落ちない。……もう一回。', '……まだ、こびりついてる。']); await g.wait(.5); await g.say('……もう、いい。', 'me', 1.4); } }, '手を洗う'); const w = white(g, .55, 1.3); w.root.rotation.y = PI; await g.front({ only: 1 }); await g.wait(1.2); sfx.whisper({ x: .5, z: 1.2 }, .2); await g.say('……だれか、うつってる。', 'me');
    await g.must('back', { backPre: () => g.drop(w), back: async () => { await g.wait(1.2); await g.say('……だれもいない。', 'me'); } }, '鏡のなか、うしろに'); await g.front({ only: 1 }); await g.wait(.7); await g.say('…………ふう。', 'me', 1.6); sfx.creak({ pan: -.5, dist: 1 }); await g.must('up', { only: 1, up: async () => { g.pitch = 1.0; } }, '上で、音が'); await g.wait(.12); await g.above('girlB'); g.u.black.value = 1; await g.wait(1.2);
  },
  async g => {
    await g.zone_('classroom', { mood: 'dim', dread: .3, n: 3, mess: 1, aisle: 1 }); g.at(0, 3.4, 0); const k = g.actor('kenta', { x: -.1, z: -2.1, anim: 'slump', yaw: PI, talking: false }); k.anim = 'idle'; g.clock('14:02'); await g.open(1.6); await g.say('……健太。', 'me'); await g.step(0, 1.6, { sp: 1.3, right: async () => { white(g, 18, -1, { y: -1 }); await g.wait(1); } }); await g.step(0, .2, { sp: 1.2 }); k.faceTo(0, 3); k.anim = 'talk'; k.talking = true; await g.say('おまえ……無事だったのか。', 'ken'); await g.step(0, -.8, { sp: 1 }); await g.say('……なあ。', 'ken'); k.talking = false; k.lid = 1.5; k.anim = 'back'; await g.wait(.8); await g.say('……うしろ。', 'ken'); heartbeat(92, .5); await g.must('back', { only: 1, back: async () => { await g.wait(1.6); await g.say('……なにも、いない。', 'me'); }, frontPre: () => { k.place(.5, -3.3); k.faceTo(0, -.8); k.anim = 'back'; k.mouth = .5; } }, ''); await g.front({ only: 1 }); await g.say('く、来るな……！', 'ken'); await g.step(0, -1.7, { sp: .9, hot: 'fwd', no: ['back', 'up', 'down'] }); k.mouth = .3; await g.say('なあ、おまえ……', 'ken', 1.2); await g.lapse(.35, 2); g.u.black.value = 1; sfx.bang({ x: .5, z: -3.4 }, .3); await g.wait(.9); g.drop(k); heartbeat(0); stopAmbient(); g.u.black.value = 0; await g.wait(1.6); await g.say('……健太？', 'me'); await g.must('back', { only: 1, back: async () => { await g.wait(1.8); } }, ''); await g.front({ only: 1 }); await g.wait(.8); await g.must('down', { only: 1, down: async () => { g.handShake = 1; sfx.breath(null, .4, 2); await g.wait(2.4); await g.say('……手が、ふるえてる。', 'me'); await g.wait(.6); } }, '右手'); g.u.black.value = 1; g.handShake = 0; await g.wait(1.4);
  },
];
export function follow(g) { const m = g.me; m.brain = () => { m.root.position.set(g.pos.x, 0, g.pos.z); m.root.rotation.y = g.yaw + PI; m.headR = [-g.pitch * .6, 0, 0]; }; }
async function fleeToSchool(g, n, c) {
  g.bg(g.say('校舎に入れ！　窓を閉めろ！', 'kur')); await g.wait(1); g.bg(g.move(c.mio, -10, -39, 4.6, 'run').then(() => g.drop(c.mio))); g.bg(g.move(c.kenta, -11, -38, 5, 'run').then(() => g.drop(c.kenta))); g.bg(g.move(c.girl, -9, -39, 4.4, 'panic').then(() => g.drop(c.girl))); g.bg(g.move(c.g2, -12, -39, 4.4, 'run').then(() => g.drop(c.g2))); sfx.sting(); g.jolt(.3); g.setHands({ dot: true }); await g.say('いてっ。', 'me', 1);
  await g.must('down', { only: 1, down: async () => { await g.wait(1); await g.say(['', '', '', '毎回、右手だ。', '……どうして、右手なんだ。', '虫は、死んでいる。', '刺したら、死ぬ虫。', '…………。', '…………。', '知っている。もう、知っている。'][n], 'me'); } }); await g.front({ only: 1 });
  c.bB.anim = 'touch'; await g.step(0, -4, { run: 1, back: async () => { g.swarm.set(4, 5, 14, [16, 5, 12], .85); await g.wait(1.2); } }); g.swarm.set(4, 6, 8, [18, 6, 16], .8); await g.step(-4, -14, { run: 1 }); if (n >= 4) { const z = g.actor('boyB', { x: 6, z: -17, anim: 'shamble', decay: .5, yaw: -1.4 }); sfx.groan(z.pos, .6); }
  await g.step(-8, -25, { run: 1, up: async () => { white(g, -3, -46.6, { y: 11.9 }); await g.wait(1.4); } }); await g.step(-11, -36, { run: 1, hot: 'back', back: async () => { c.kuro.anim = 'feed'; c.kuro.setDecay(.6); c.kuro.place(-2, -8, 1); g.actor('boyA', { x: -1.1, z: -7.6, anim: 'faceup', blood: .8 }); sfx.wet({ x: -2, z: -8 }, .5); await g.wait(1.6); await g.say('黒田先生が……', 'me'); } }); await g.step(-12, -40.4, { run: 1 }); await g.shut(.5);
}

// ---------- 4周目：避難所の体育館 ----------
const L4 = [
  async g => { const c = await groundScene(g, 4); await fleeToSchool(g, 4, c); },
  async g => {
    await g.zone_('gym', { mood: 'haze', dread: .25 }); g.at(0, 11.5, 0); g.noAmb = 1; const z = g.actor('aizawa', { x: .3, z: 5.8, yaw: 0, anim: 'talk' }); const spots = [[-3.2, 4], [3.4, 5.2], [-5, 1], [4.8, .8], [-3, -1.6], [2.8, -2.8], [-4.6, -5], [4.2, -6], [-2.4, -7.4], [2.2, -8]]; const P = spots.map(([x, q], i) => g.actor(['woman', 'old', 'boyA', 'girlB', 'man2', 'woman2', 'boyB', 'man', 'girlB', 'boyA'][i], { x, z: q, anim: i % 3 == 0 ? 'hug' : i % 3 == 1 ? 'hug' : 'idle', yaw: i * 1.3 })); const ga = g.actor('girlA', { x: 0, z: -9.4, anim: 'hug', yaw: PI }); await g.open(1.6); g.clock('13:58');
    await g.step(0, 8.4, {}); await g.say('よかった、無事だったのね。ここは安全よ。', 'aiz'); await g.step(-.9, 4, { back: async () => { await g.wait(.7); } }); z.faceTo(0, 0); for (const p of [P[0], P[1]]) p.headR = [-.4, 0, 0]; await g.step(0, 0, { left: async () => { P[2].headR = [-.2, 1, 0]; await g.wait(.9); await g.say('ずっと首をかいている。', 'me'); }, right: async () => { P[3].anim = 'back'; P[3].faceTo(g.pos.x, g.pos.z); await g.wait(.9); await g.say('……目をそらされた。', 'me'); } });
    await g.step(0, -4, { back: async () => { white(g, 0, 14); await g.wait(1.4); } }); sfx.breath(ga.pos, .3, 3); await g.step(0, -6.4, { sp: 1.3 }); await g.ambush(0, -8.1, { sp: .9, cut: 1, lull: .5 }); await g.say('……立てる？', 'me'); await g.wait(.4); await g.sudden(ga, { wrest: 2 }); g.setHands({ grime: .7 }); await g.say('……っ、はなせ！', 'me', 1.4); await g.say('歯は、とどいてない。……まにあった。', 'me');
    g.lampOn = 0; sfx.lightOff({ x: 0, z: -8 }); g.setMood('night'); await g.wait(.7); sfx.bang({ x: 0, z: 10 }, .8); sfx.crowd({ x: 0, z: 0 }, .7); await g.wait(1.6); sfx.wet({ x: 3, z: -4 }, .6); sfx.bite({ x: -3, z: 0 }); await g.wait(1.4); sfx.crowd({ x: 0, z: 6 }, .4); await g.wait(1.6); A.duck(0); await g.wait(1.2);
    P.forEach((p, i) => { p.setDecay(.5 + (i % 4) * .12); p.anim = 'slump'; p.lid = 1.4; }); z.root.visible = false; g.drop(ga); await g.say('……しずかだ。', 'me'); await g.must('back', { only: 1, backPre: () => { P.forEach((p, i) => { p.place(spots[i][0] * .8, 2.4 + i * .85, 0); p.faceTo(g.pos.x, g.pos.z); p.root.visible = false; }); }, back: async () => { await g.wait(1); P.forEach(p => p.root.visible = true); g.lampOn = .5; sfx.hit('b', .8); g.jolt(.6); await g.wait(1.3); g.lampOn = 0; await g.wait(.9); P.forEach((p, i) => { p.place(spots[i][0] * .5, -4 + (i % 5) * 1.0 + 1.2 * (i > 4), 0); p.faceTo(g.pos.x, g.pos.z); p.anim = 'reach'; p.mouth = .7; }); g.lampOn = .5; sfx.hit('b', .9); g.jolt(.8); await g.wait(1); g.lampOn = 0; await g.wait(.6); } }, ''); g.lampOn = .28; g.after(.4, () => P.forEach(p => g.bg(g.move(p, (Math.random() - .5) * 3, -6.6, 1.0, 'reach', 'reach'))));
    await g.aim(g.base); await g.turn('front', .3); await g.chase('boyB', [[4.4, -4.6], [7, -.8], [9, 3.6]], { gap: 3.4, sp: 1.8 }); sfx.door(null, 1); await g.shut(.2);
  },
  async g => {
    await g.zone_('corridor', { mood: 'gold', moodO: { in: .75 }, dread: .12, floor: 1 }); g.at(0, 3, 0); g.noAmb = 1; await g.open(1.8); g.clock('14:09'); await g.say('……逃げきった。', 'me'); await g.step(0, -4, {}); await g.step(0, -9, { back: async () => { await g.wait(1); await g.say('……もう、追ってこない。', 'me'); }, right: async () => { white(g, 7, -9.4, { y: 0 }); await g.wait(1.6); await voice(g, '……きこえてる？', 2.4); } }); const z = g.actor('aizawa', { x: 0, z: -19, yaw: 0, anim: 'talk' }); await g.say('こっち！　もう大丈夫よ！', 'aiz'); await g.step(0, -13.4, {}); await g.say('先生……！', 'me'); await g.step(0, -17.7, { sp: 2 }); z.anim = 'touch'; await g.say('怖かったわね。もう、だいじょうぶ。', 'aiz'); await g.wait(1); await g.say('だい、じょう、ぶ……', 'aiz'); g.dust.emit(0, 1.1, -18.4, 20, { r: .1, s: .2 }); sfx.crumble(z.pos, .4, .6); await g.wait(1.0); await g.say('……先生？', 'me'); z.jit = .06; z.lid = 1.6; sfx.bones(z.pos); g.jolt(.5); sfx.hit('c', .8); g.bg(g.tween(.8, k => { z.setDecay(.85 * k); z.mouth = k; })); await g.wait(1.3); const L = g.leftHand('aizawa'); await g.crumble(z, 2.6); await g.wait(1.4); await g.must('down', { only: 1, down: async () => { await g.wait(1.5); await g.say('……これ、先生の、手……？', 'me'); await g.wait(.8); await L.crumble(); await g.wait(.8); } }, '手のなかに'); await g.front({ only: 1 }); await g.wait(1); sfx.phone(); await g.phone('澪', ['おねがい'], 1); g.u.black.value = 1; await g.wait(.8);
  },
];

// ---------- 5周目：保健室。友人 ----------
const L5 = [
  async g => { const c = await groundScene(g, 5); await fleeToGate(g, 5, c); },
  async g => {
    await g.zone_('street', { mood: 'dim', plume: .9, dread: .42 }); g.at(0, 6, 0); g.clock('13:44'); await g.open(); g.actor('man', { x: 2.2, z: -4, anim: 'lie', decay: .4, yaw: 1 }); await g.step(0, -5.6, { back: async () => { const f = g.actor('man', { x: -1, z: 24, decay: .7, anim: 'shamble', yaw: PI }); await g.wait(1.3); } }); await g.step(0, -8, { hot: 'right', right: async () => { const f = g.actor('man2', { x: 5.6, z: -5.7, decay: .6, anim: 'slump', yaw: 2 }); await g.wait(1.1); f.headR = [0, .8, 0]; sfx.bones(f.pos); await g.wait(1); } });
    // すぐ横を通っていくのに、襲ってこない（伏線）
    const h = [['man2', -1.2, -30], ['woman', .9, -33], ['boyB', -.2, -36]].map(([t, x, z]) => g.actor(t, { x, z, decay: .65, anim: 'shamble', yaw: 0 })); h.forEach((a, i) => g.bg(g.move(a, [-1.7, 1.6, 1.5][i], 40, 1.35, 'shamble', 'slump'))); sfx.groan(h[0].pos, .6); await g.step(0, -11, { hot: 'fwd' }); g.bg(g.say('……来る。塀ぎわに、しゃがめ。', 'me')); heartbeat(100, .45); await g.hide(-2.8, -11.5, -.30); await g.wait(1.6); sfx.groan(h[0].pos, .7); g.after(4, () => sfx.breath({ x: g.pos.x + .8, z: g.pos.z }, .4, 1)); const ok = await g.still(6.4, { fail: async () => { h[1].root.visible = false; await g.faceUp('woman', { hit: 'c', decay: .65, mouth: .4, hold: 1.6 }); h[1].root.visible = true; } }); heartbeat(0); await g.say(ok ? '……通りすぎた。' : '……あぶなかった。服を、つかまれただけだ。', 'me'); await g.rise();
    await g.step(0, -18, { back: async () => { await g.wait(1.4); } }); h.forEach(a => g.drop(a)); sfx.creak({ pan: 0, dist: 1 }); g.dust.emit(g.pos.x, 3, g.pos.z - .3, 14, { r: .3, s: .1 }); await g.must('up', { up: async () => { await g.wait(.7); await g.say('……気のせいか。', 'me'); } }, '屋根が、きしんだ'); await g.front(); await g.ambush(0, -22, { sp: 1.8, cut: .6 }); const p = g.rel(1.6); const dr = g.actor('woman2', { x: p.x, z: p.z, decay: .8, anim: 'crawl', face: 'me', mouth: 1 }); dr.root.position.y = 4; await g.tween(.28, k => { dr.root.position.y = 4 * (1 - k); }, 'in'); sfx.hit('b'); sfx.bones(); g.jolt(1.2); { const a = g.pitch; await g.tween(.13, k => { g.pitch = lerp(a, -.62, k); }, 'out'); } /* 落ちてきたものを、すぐ見る */ await g.wait(.6); sfx.growl(dr.pos); await g.must('back', { only: 1 }, 'にげろ'); g.aboutFace(); await g.chase('woman2', [[0, -15], [0, -8, { grab: 1 }], [0, 0]], { gap: 3, sp: 2, actor: dr }); await g.say('……裏道から、家へ。', 'me'); await g.shut();
  },
  async g => {
    await g.zone_('corridor', { mood: 'dim', dread: .45, floor: 1, open: [2, 4] }); g.zone.dead = new Set([1, 3, 4, 5]); g.flicker = .3; g.at(0, -52, PI); g.clock('13:59'); await g.open(1.4); for (const z of [-46, -40]) await g.step(0, z, { sp: 2 }); await g.step(0, -34, { left: null, back: async () => { const c = g.actor('boyA', { x: 0, z: -47, anim: 'crawl', decay: .9, face: 'me', mouth: .6 }); sfx.drag(c.pos); g.bg(g.move(c, 0, -42, 1.4, 'crawl', 'crawl')); await g.wait(1.9); }, frontPre: () => { } }); sfx.bang({ x: -1.5, z: -26 }, .8); await g.step(0, -28, { sp: 1.8 }); await g.step(0, -22, { sp: 2, right: async () => { const f = g.actor('man', { x: -2.5, z: -28.8, decay: .7, anim: 'slump', yaw: 1.6 }); await g.wait(1.4); await g.say('暗くて、奥が見えない。', 'me'); } }); await g.step(0, -13, { back: async () => { white(g, 0, -44); await g.wait(1.4); } }); await g.step(-.3, -3.4, {}); await g.wait(.8); sfx.door(); await g.shut();
  },
  async g => {
    await g.zone_('classroom', { mood: 'dim', moodO: { in: .75 }, dread: .4, infirm: 1 }); g.at(1.0, 3.2, 0); g.noAmb = 1; const n = g.actor('nurse', { x: 2.0, z: -2.4, yaw: .3, anim: 'idle' }), k = kentaInBed(g); await g.open(1.4); n.anim = 'talk'; await g.say('けが？　こっちへ来て。', 'nur'); await g.step(1.2, .9, { sp: 1.4, left: async () => { await g.wait(.7); await g.say('カーテンの向こうに、だれか寝ている。', 'me'); } }); await g.step(1.5, -.8, { sp: 1.3 }); n.faceTo(1.5, -.8); g.setHands({ grime: .42 }); await g.say('手を見せて。', 'nur'); await g.must('down', { only: 1, down: async () => { await g.wait(1); await g.say('……いつ、刺されたの？', 'nur'); await g.wait(.4); }, frontPre: () => { n.anim = 'back'; n.lid = 1.5; n.place(2.6, -3.1); n.faceTo(1.5, -.8); } }, '手'); await g.front({ only: 1 }); await g.say('……離れて。おねがい。離れて。', 'nur'); heartbeat(90, .5); await g.lapse(.5, 3); n.setDecay(.75); n.place(2.6, -3.4); n.anim = 'faceup'; n.blobOff = 1; g.jolt(.4); await g.wait(.9); await g.say('…………え？', 'me'); heartbeat(0);
    await g.aim(PI / 2); await g.say('……だれか、呼んでる。', 'me'); sfx.breath(k.pos, .4, 2); await g.step(-.2, -1.6, { sp: 1.2 }); sfx.cloth(); await g.aim(Math.atan2(3.4, 1.0)); g.bg(g.tween(1.4, q => { const v = g.zone.veil[0]; v.scale.x = 1 - q * .85; v.position.z = -2.6 - q * .85; })); await g.wait(1.6); k.headR = [0, -.7, 0]; k.lid = .7; await g.say('……よお。', 'ken'); await g.step(-2.6, -1.62, { sp: 1.1 }); await g.aim(Math.atan2(1.0, .98)); g.pitch = -.42; await g.say('肩、かまれちまった。……ははっ。', 'ken'); await g.say('なあ。……なんで、もどってきたんだ。', 'ken'); await g.wait(1); k.lid = .1; await g.say('……健太？', 'me'); await g.wait(1.6); await g.must('back', { only: 1, back: async () => { await g.wait(1); sfx.bones(k.pos); await g.wait(.7); await g.say('……いま、うしろで。', 'me'); }, frontPre: () => { k.root.visible = k.quilt.visible = false; k.flat.visible = true; } }, 'だれか、呼ばないと'); await g.front({ only: 1 }); g.pitch = -.3; await g.wait(1.4); await g.say('……ベッドに、いない。', 'me'); await g.must('down', { only: 1 }, 'ベッドの下'); await g.wait(.9); await g.from('kenta'); g.u.black.value = 1; await g.wait(1); await voice(g, '……健太くんのことも、話すね。', 4);
  },
];
export const PART1 = [L1, L2, L3, L4, L5];
export { fleeToGate, fleeToSchool, MOOD, DREAD, setupGround, openingShots, crowdTypes, S };
