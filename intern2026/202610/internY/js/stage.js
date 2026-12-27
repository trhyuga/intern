// ============================================================
//  舞台・音の確認画面。ゲーム本体と同じ部品で舞台を開き、
//  時間帯・視点・仕上げ処理・計測・前後の見くらべ・音の試聴ができる
// ============================================================
import { Game, STOP, A, sfx, ambient, stopAmbient, heartbeat, songs, stopSong, REDUCED, CAST, PI } from './engine.js';
import { loadPeople } from './people.js';
const $ = q => document.querySelector(q), ui = $('#ui'), el = (t, a = {}, ...c) => { const e = Object.assign(document.createElement(t), a); e.append(...c); return e; };

const MOOD = { day: '昼（はじまり）', haze: 'もや', dim: '曇り・暗め', gold: '夕方の金色', dusk: '夕焼け', night: '夜・停電', red: '赤い空' };
// [名前, 舞台, 引数, 立つ位置いろいろ [x, z, 向き(度), 高さ, 上下(度)]]
const STAGE = [
  ['校庭', 'ground', { mood: 'day' }, [[0, 30, 0, 0, 4], [-14, -8, 20, 0, 5], [0, 10, 180], [0, 8, -75, 0, 2]]],
  ['住宅街', 'street', { mood: 'haze', dread: .2 }, [[0, 12, 0], [-1.2, -3, 25], [0, -30, 180]]],
  ['橋', 'bridge', { mood: 'haze', block: 1, dread: .2 }, [[0, 8, 0], [-1, -20, 45, 0, -6]]],
  ['地下道', 'tunnel', { mood: 'night', n: 6, dread: .45 }, [[0, 3, 0], [0, -14, 180]]],
  ['廊下', 'corridor', { mood: 'haze', dread: .15, floor: 1 }, [[0, 4, 0], [.4, -1, 40], [.3, -13, 150]]],
  ['廊下（扉が開いた2階）', 'corridor', { mood: 'dusk', dread: .5, floor: 2, open: [3] }, [[0, -6, 0], [.3, -13, 150]]],
  ['教室', 'classroom', { mood: 'dim', n: 3, mess: 1, aisle: 1, dread: .3 }, [[0, 3.6, 0], [-2, -1, -130]]],
  ['保健室', 'classroom', { mood: 'dim', infirm: 1, dread: .3 }, [[.6, 3.2, 10], [-1, -2, -150]]],
  ['洗面所', 'toilet', { mood: 'dim', dread: .3 }, [[.2, .2, 0], [.7, 2.6, 15], [0, -1.6, 180]]],
  ['体育館', 'gym', { mood: 'haze', dread: .25 }, [[0, 12, 0], [4, 0, 60]]],
  ['体育館（停電）', 'gym', { mood: 'night', dark: 1, dread: .5 }, [[0, 12, 0], [4, 0, 60]]],
  ['階段', 'stairs', { mood: 'dusk', dark: 1, dread: .5 }, [[.8, 2.8, 0, 0, 10], [.3, -3.6, 200, 1.7, -15]]],
  ['屋上', 'roof', { mood: 'gold', dread: .02 }, [[0, 7, 0], [-6, -4, -120]]],
  ['病室', 'ward', { mood: 'gold', moodO: { in: 1, dir: 2.4, sun: [.85, .5, -.05] } }, [[.6, 2.9, 8], [-1.8, 1.5, -60]]],
];

await loadPeople();
const g = new Game($('#cv')); window.__g = g; g.noAdapt = true; g.running = false; const R = g.r; R.info.autoReset = false;
// 画面の大きさは、右の操作欄を除いた所に合わせる
{ const f = g.resize.bind(g); g.resize = () => { const v = $('#view'), w = v.clientWidth, h = v.clientHeight, W = innerWidth, H = innerHeight; Object.defineProperty(window, 'innerWidth', { value: w, configurable: true }); Object.defineProperty(window, 'innerHeight', { value: h, configurable: true }); try { f(); } finally { Object.defineProperty(window, 'innerWidth', { value: W, configurable: true, writable: true }); Object.defineProperty(window, 'innerHeight', { value: H, configurable: true, writable: true }); } }; }
let W0 = innerWidth, H0 = innerHeight; addEventListener('resize', () => { W0 = document.documentElement.clientWidth; H0 = document.documentElement.clientHeight; delete window.innerWidth; delete window.innerHeight; g.resize(); });

let cur = 0, view = 0, mood = '', post = true, busy = false; const stat = { calls: 0, tris: 0, load: 0, fps: 0 }; const keys = {};
const tick0 = g.tick.bind(g); g.tick = dt => {
  const f = g.yaw, s = (keys.shift ? 6 : 2.4) * dt; const mv = (a, b) => { g.pos.x += (-Math.sin(f) * a + Math.cos(f) * b) * s; g.pos.z += (-Math.cos(f) * a - Math.sin(f) * b) * s; }; if (keys.w) mv(1, 0); if (keys.s) mv(-1, 0); if (keys.a) mv(0, -1); if (keys.d) mv(0, 1); if (keys.e) g.pos.y += s; if (keys.q) g.pos.y -= s;
  if (!post) { g.u.vig.value = 0; g.u.grain.value = 0; } R.info.reset(); tick0(dt); stat.calls = R.info.render.calls; stat.tris = R.info.render.triangles;
};
async function open(i, v = 0) {
  if (busy) return; busy = true; cur = i; view = v; const [n, z, o, P] = STAGE[i]; $('#msg').textContent = n + ' を準備しています…'; const t = performance.now(); g.token++; g.tasks.length = 0;
  try { g.u.black.value = 1; await new Promise(r => setTimeout(r, 30)); await g.zone_(z, { ...o, ...(mood ? { mood, moodO: undefined } : {}) }); stat.load = performance.now() - t; g.u.black.value = 0; if (z == 'toilet') { g.me = g.actor('me', { hi: 1, decay: .1, anim: 'idle', yaw: PI }); g.me.root.visible = false; const b = g.me; b.brain = () => { b.root.position.set(g.pos.x, 0, g.pos.z); b.root.rotation.y = g.yaw + PI; }; } stand(v); look(); person(); $('#msg').textContent = ''; } catch (e) { if (e !== STOP) { console.error(e); $('#msg').textContent = '開けませんでした：' + e.message; } } busy = false;
}
function stand(v) { view = v; const p = STAGE[cur][3][v]; g.at(p[0], p[1], p[2] * PI / 180, p[3] || 0); g.pitch = (p[4] || 0) * PI / 180; }
let who = '', dec = 0, body = null; function person() { if (body) { g.drop(body); body = null; } if (!who) return; const d = 2.6, f = g.yaw; body = g.actor(who, { x: g.pos.x - Math.sin(f) * d, z: g.pos.z - Math.cos(f) * d, y: g.pos.y, decay: dec, anim: 'idle', face: 'me' }); }
const lampK = { v: 1, f: 0 }; function look() { g.lampOn = lampK.v; g.flicker = lampK.f; }

// ---------- 操作欄 ----------
const sel = (n, opts, f, v) => { const s = el('select', { onchange: e => f(e.target.value) }, ...opts.map(([k, t]) => el('option', { value: k, textContent: t }))); if (v != null) s.value = v; ui.append(el('label', { className: 'w' }, n, s)); return s; };
const rng = (n, a, b, st, v, f, at = ui) => { const o = el('output', { textContent: v }); at.append(el('label', {}, n, el('input', { type: 'range', min: a, max: b, step: st, value: v, oninput: e => { o.textContent = e.target.value; f(+e.target.value); } }), o)); };
const row = (L, at = ui) => { const r = el('div', { className: 'row' }); for (const [t, f, on] of L) { const b = el('button', { textContent: t, onclick: () => f(b) }); if (on) b.className = 'on'; r.append(b); } at.append(r); return r; };
const tog = (b, v) => b.classList.toggle('on', v); const sec = (t, open) => { const d = el('details', { open }, el('summary', { textContent: t })); ui.append(d); return d; };

ui.textContent = '';
sel('場所', STAGE.map((s, i) => [i, s[0]]), v => open(+v)); sel('時間帯', [['', '場面のまま'], ...Object.entries(MOOD)], v => { mood = v; open(cur, view); });
row([['次の視点', () => stand((view + 1) % STAGE[cur][3].length)], ['見上げる', () => g.pitch = 1], ['見下ろす', () => g.pitch = -1], ['振り返る', () => { g.yaw += PI; g.base = g.yaw; }]]);
ui.append(el('div', { id: 'msg', style: 'min-height:1.5em;color:#d89a87' }));
{ const d = sec('明かり・画面の処理', true); rng('照明', 0, 1, .05, 1, v => { lampK.v = v; look(); }, d); rng('明滅', 0, 1, .05, 0, v => { lampK.f = v; look(); }, d); rng('明るさ設定', .7, 1.7, .05, 1, v => g.u.bri.value = v, d); rng('描画の細かさ', .5, 2, .05, +g.scale.toFixed(2), v => { g.scale = v; g.resize(); }, d);
  row([['周辺減光・ざらつき', b => { post = !post; tog(b, post); if (post) { g.u.vig.value = .2 + g.dread * .35; g.u.grain.value = .010 + g.dread * .02; } }, 1], ['影', b => { g.dir.castShadow = !g.dir.castShadow; tog(b, g.dir.castShadow); }, 1], ['舞う粒', b => { g.dust.o.visible = !g.dust.o.visible; tog(b, g.dust.o.visible); }, 1], ['虫の群れ', b => { const on = !b.classList.contains('on'); tog(b, on); g.swarm.set(g.pos.x - Math.sin(g.yaw) * 6, 2.4, g.pos.z - Math.cos(g.yaw) * 6, [4, 1.6, 4], on ? .8 : 0); }], ['軽くする（段階）', b => { g.lower(); b.textContent = '軽さ ' + g.tier + '／4'; }], ['揺れをへらす', b => { REDUCED.motion = !REDUCED.motion; tog(b, REDUCED.motion); }]], d); }
{ const d = sec('人を置く', false); const s = el('select', { onchange: e => { who = e.target.value; person(); } }, el('option', { value: '', textContent: 'だれもいない' }), ...Object.keys(CAST).map(k => el('option', { value: k, textContent: CAST[k].name || k }))); d.append(el('label', { className: 'w' }, '人物', s)); rng('感染度', 0, 1, .05, 0, v => { dec = v; body && body.setDecay(v); }, d); }
{ const d = sec('前と後を見くらべる', false), a = $('#A'); d.append(el('p', { style: 'margin:4px 0;color:#b9b6ad', textContent: '「いまの画面を左に残す」を押してから設定を変え、境目を動かします。' })); let cut = .5; const ap = () => a.style.clipPath = `inset(0 ${(1 - cut) * 100}% 0 0)`; row([['いまの画面を左に残す', () => { a.width = g.cv.width; a.height = g.cv.height; tick0(.001); a.getContext('2d').drawImage(g.cv, 0, 0); a.style.display = 'block'; ap(); }], ['消す', () => a.style.display = 'none']], d); rng('境目', 0, 1, .01, .5, v => { cut = v; ap(); }, d); }
{ const d = sec('音をきく', false), on = f => () => { A.init(); f(); }, at = { x: 0, z: 0 }; const P = () => ({ x: g.pos.x - Math.sin(g.yaw) * 2, z: g.pos.z - Math.cos(g.yaw) * 2 });
  d.append(el('p', { style: 'margin:4px 0;color:#b9b6ad', textContent: '環境音（場所ごと）' })); row([['校庭', 'yard', 0], ['校庭・異変後', 'yardbad', .3], ['住宅街', 'town', .1], ['廊下', 'hall', .4], ['体育館', 'gym', .3], ['洗面所', 'washroom', .3], ['地下道', 'tunnel', .4], ['橋', 'river', .1], ['屋上', 'roof', .2], ['病室', 'ward', 0]].map(([t, k, v]) => [t, on(() => ambient(k, v))]).concat([['止める', on(stopAmbient)]]), d);
  d.append(el('p', { style: 'margin:4px 0;color:#b9b6ad', textContent: '足音（床の材質ごと、4歩）' })); row([['土', 'dirt'], ['アスファルト', 'road'], ['廊下', 'hall'], ['タイル', 'tile'], ['木', 'wood'], ['ぬれた床', 'wet']].map(([t, k]) => [t, on(() => { for (let i = 0; i < 4; i++) setTimeout(() => sfx.step(null, k), i * 520); })]), d);
  d.append(el('p', { style: 'margin:4px 0;color:#b9b6ad', textContent: '効果音（目の前2mから。突然大きな音のものには印）' })); row([['ボール', 'ball'], ['引き戸', 'door'], ['しずく', 'drip'], ['停電', 'lightOff'], ['きしみ', 'creak'], ['うめき', 'groan'], ['息', 'breath'], ['虫', 'buzz'], ['心音', 'heart'], ['鏡の気づき', 'reveal'], ['衝撃 !', 'hit']].map(([t, k]) => [t, on(() => k == 'buzz' ? sfx.buzz(2, P(), .16) : k == 'hit' ? sfx.hit('a') : k == 'heart' || k == 'reveal' ? sfx[k]() : sfx[k](P()))]), d);
  d.append(el('p', { style: 'margin:4px 0;color:#b9b6ad', textContent: '曲（ふだんは緊張の度合いで自動で出入りする）' })); let k = 0; setInterval(() => { if (k) A.director({ dread: .6, t: 20 }); }, 120); row([['不安', on(() => { stopSong(.5); heartbeat(0); k = 1; })], ['追跡', on(() => { stopSong(.5); heartbeat(118, .1); k = 1; })], ['余韻', on(() => { k = 0; heartbeat(0); A.director({}); songs.after(); })], ['止める', on(() => { k = 0; heartbeat(0); for (let i = 0; i < 40; i++) A.director({}); stopSong(.6); })]], d);
  let l = [1, 1, 1]; ['音楽', '環境音', '効果音'].forEach((n, i) => rng(n, 0, 1.5, .05, 1, v => { l[i] = v; A.levels(...l); }, d)); }

// ---------- 見まわす ----------
{ const c = $('#cv'); let p = null; c.onpointerdown = e => { p = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (!p) return; g.yaw += (e.clientX - p[0]) * .004; g.base = g.yaw; g.pitch = Math.max(-1.5, Math.min(1.5, g.pitch + (e.clientY - p[1]) * .004)); p = [e.clientX, e.clientY]; }; c.onpointerup = c.onpointercancel = () => p = null; c.onwheel = e => { e.preventDefault(); g.cam.fov = Math.max(18, Math.min(100, g.cam.fov + e.deltaY * .03)); g.cam.updateProjectionMatrix(); }; }
const key = v => e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; keys.shift = e.shiftKey; keys[e.key.toLowerCase()] = v; }; addEventListener('keydown', key(true)); addEventListener('keyup', key(false));

// ---------- 計測（このブラウザ・この画面での実測） ----------
{ let n = 0, t0 = performance.now(), worst = 0, last = t0; const f = t => { requestAnimationFrame(f); n++; worst = Math.max(worst, t - last); last = t; if (t - t0 > 1000) { stat.fps = n * 1000 / (t - t0); const m = R.info.memory; $('#info').textContent = `${stat.fps.toFixed(0)} FPS（最も遅い1枚 ${worst.toFixed(0)}ms）  ${g.cv.width}×${g.cv.height}\n描画命令 ${stat.calls}  三角形 ${stat.tris.toLocaleString()}\n形 ${m.geometries}  画像 ${m.textures}  舞台の準備 ${(stat.load / 1000).toFixed(1)}秒\n位置 x ${g.pos.x.toFixed(1)}  z ${g.pos.z.toFixed(1)}`; n = 0; worst = 0; t0 = t; } }; requestAnimationFrame(f); }
window.__stage = { open, stand, stat, STAGE, ready: false }; g.resize(); await open(0); window.__stage.ready = true;
