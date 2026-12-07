// ============================================================
//  舞台（画面の奥の canvas）：背景・人物・敵・演出をまとめて毎フレーム描く
//  画面の手前の文字やボタンは DOM（ui.js）。舞台は「どこまでが見えるか」(ground) を場面ごとに変える
// ============================================================
import { drawBg, charSprite, charSpriteDim, drawMonster, star } from './art.js?v=58';
import { rand } from './core.js?v=58';

const cv = document.getElementById('cv');
const c = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, DPR_CAP = 2;   // DPR_CAP：端末が重いときに自動で下げる（下の frame で判定）
export const ST = {
  bg: 'dawn', actors: [], enemy: null, ground: 0.62,
  fx: [], texts: [], shake: 0, flash: null, fade: 0, fadeTarget: 0,
  overlay: null,   // 演出（オープニングなど）が自前で描く関数 (c, w, h, t)
  paused: false,
};
export const size = () => ({ w: W, h: H });

function resize() {
  const r = cv.getBoundingClientRect();
  DPR = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
// 画面の高さは、iPhone のツールバーの出し入れなどで、resize が来ないまま変わることがある。そのままだと絵が縦に伸びるので、大きさの変化そのものを見て、描画の大きさを合わせ直す
try { if ('ResizeObserver' in window) new ResizeObserver(() => resize()).observe(cv); } catch (e) { }
try { window.addEventListener('orientationchange', () => setTimeout(resize, 200)); if (window.visualViewport) window.visualViewport.addEventListener('resize', resize); } catch (e) { }
resize();

// ---------- 人物 ----------
// actors: [{ id, expr, x(0..1), speaking, flip, enter }]
export function setActors(list) {
  const now = performance.now() / 1000;
  ST.actors = list.map(a => {
    const old = ST.actors.find(o => o.id === a.id);
    return { expr: 'normal', x: 0.5, ...a, born: old ? old.born : now, jump: old ? old.jump : 0, xs: old ? old.xs : a.x };
  });
}
export function actorExpr(id, expr) { const a = ST.actors.find(o => o.id === id); if (a) a.expr = expr; }
export function speaking(id) { ST.actors.forEach(a => { a.speaking = a.id === id; }); const a = ST.actors.find(o => o.id === id); if (a) a.jump = 1; }
export function bounce(id) { const a = ST.actors.find(o => o.id === id); if (a) a.jump = 1; }

// ---------- 敵 ----------
export function setEnemy(spec) { ST.enemy = spec ? { spec, hurt: 0, flash: 0, alpha: 0, charge: false, dead: false, born: performance.now() / 1000 } : null; }
export function enemyHurt(power = 1) { const e = ST.enemy; if (!e) return; e.hurt = Math.min(1, 0.5 + power * 0.3); e.flash = 0.12; }
export function enemyCharge(on) { if (ST.enemy) ST.enemy.charge = on; }
export function enemyDie() { if (ST.enemy) ST.enemy.dead = true; }
export function enemyPos() { return { x: W / 2, y: H * ST.ground * 0.72, s: Math.min(W * 0.46, H * ST.ground * 0.52) * (ST.enemy ? Math.min(ST.enemy.spec.size || 1, 1.12) : 1) }; }

// ---------- 演出 ----------
export function burst(x, y, col = '#ffd23f', n = 18, spd = 260) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(spd * 0.3, spd); ST.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rand(0.4, 0.9), t: 0, col, r: rand(2, 5), kind: Math.random() < 0.3 ? 'star' : 'dot' }); }
}
export function ring(x, y, col = '#fff', r = 80) { ST.fx.push({ x, y, life: 0.45, t: 0, col, r, kind: 'ring' }); }
export function slash(x, y, col = '#fff') { ST.fx.push({ x, y, life: 0.3, t: 0, col, kind: 'slash', a: rand(-0.6, 0.6) }); }
export function floatText(x, y, text, col = '#fff', sz = 34) { ST.texts.push({ x, y, text, col, sz, t: 0, life: 1.1 }); }
export function shake(n = 8) { ST.shake = Math.max(ST.shake, n); }
export function flash(col = '#fff', a = 0.6) { ST.flash = { col, a }; }
export function fadeTo(v) { ST.fadeTarget = v; }

// 敵の絵は重いので、少し小さめのキャンバスに 20 コマ／秒で描いてためておき、毎フレームはそれを貼るだけにする（iPhone の負荷を減らす）
const mc = document.createElement('canvas'), mctx = mc.getContext('2d'); let mkey = '';
function drawEnemyCached(c, e, p, bob, t) {
  const size = Math.ceil(p.s * 2.3), px = Math.ceil(size * DPR);
  const key = [Math.floor(t * 20), e.charge ? 1 : 0, e.flash > 0 ? 1 : 0, e.spec.name, e.spec.shape, e.spec.c2, e.spec.size, e.spec.crown ? 1 : 0, px].join('|');
  if (key !== mkey) {
    mkey = key; if (mc.width !== px) { mc.width = px; mc.height = px; } else mctx.clearRect(0, 0, px, px);
    mctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawMonster(mctx, e.spec, size / 2, size / 2, p.s, t, { flash: e.flash, alpha: 1, charge: e.charge });
  }
  c.save(); c.globalAlpha = e.alpha;
  const shake = e.hurt > 0 ? Math.sin(t * 90) * 7 * e.hurt : 0;
  c.drawImage(mc, p.x - size / 2 + shake, p.y + bob - size / 2, size, size);
  c.restore();
}
let last = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last;
  const dt = Math.min(0.05, raw / 1000); last = now;
  if (document.hidden || ST.paused) { slow = 0; return; }
  // 重い端末では、解像度を段階的に下げて、タップへの反応を軽くする（コマの間隔が 30ms 以上の状態が続いたら、2 → 1.5 → 1）
  if (raw < 400) { slow = raw > 30 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45 && DPR_CAP > 1) { DPR_CAP = DPR_CAP > 1.5 ? 1.5 : 1; slow = 0; resize(); mkey = ''; } }
  const t = now / 1000;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.save();
  if (ST.shake > 0.2) { c.translate(rand(-ST.shake, ST.shake), rand(-ST.shake, ST.shake)); ST.shake *= Math.pow(0.02, dt); } else ST.shake = 0;
  drawBg(c, ST.bg, W, H, t);
  if (ST.overlay) { try { ST.overlay(c, W, H, t, dt); } catch (e) { console.error(e); ST.overlay = null; } }
  // 敵
  const e = ST.enemy;
  if (e) {
    e.alpha = e.dead ? Math.max(0, e.alpha - dt * 1.6) : Math.min(1, e.alpha + dt * 2.5);
    e.hurt = Math.max(0, e.hurt - dt * 2.5); e.flash = Math.max(0, e.flash - dt);
    const p = enemyPos();
    const bob = Math.sin(t * 2) * p.s * 0.02 - (e.dead ? (1 - e.alpha) * 40 : 0);
    if (e.charge) { c.save(); c.globalAlpha = 0.35 + Math.sin(t * 20) * 0.2; const g = c.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.s * 0.8); g.addColorStop(0, 'rgba(255,60,60,.7)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2); c.restore(); }
    drawEnemyCached(c, e, p, bob, t);
  }
  // 人物
  const gy = H * ST.ground;
  const ch = Math.min(H * ST.ground * 0.86, W * 1.25);
  const crowd = ST.actors.length >= 5 ? 0.56 : ST.actors.length === 4 ? 0.64 : ST.actors.length === 3 ? 0.76 : ST.actors.length === 2 ? 0.9 : 1;
  ST.actors.forEach(a => {
    a.jump = Math.max(0, (a.jump || 0) - dt * 3);
    a.xs = a.xs + (a.x - a.xs) * Math.min(1, dt * 8);
    const blink = (Math.sin(t * 0.9 + a.id.length * 1.7) > 0.985);
    const dim = ST.actors.some(o => o.speaking) && !a.speaking;
    const sp = (dim ? charSpriteDim : charSprite)(a.id, a.expr, Math.round(ch * (a.scale || 1) * crowd), blink);
    const enter = Math.min(1, (t - a.born) * 4);
    const hop = Math.sin(a.jump * Math.PI) * ch * 0.04;
    const breath = Math.sin(t * 2 + a.x * 5) * ch * 0.006;
    c.save();
    // 透けさせない：登場はすべりこみだけで表す
    const x = a.xs * W + (1 - enter) * (a.x < 0.5 ? -40 : 40), y = gy - hop + breath;
    c.translate(x, y); if (a.flip) c.scale(-1, 1);
    c.drawImage(sp, -sp.width / 2, -sp.height, sp.width, sp.height * (1 + breath / ch));
    c.restore();
  });
  // 粒子
  ST.fx = ST.fx.filter(f => (f.t += dt) < f.life);
  ST.fx.forEach(f => {
    const k = f.t / f.life;
    c.save(); c.globalAlpha = 1 - k;
    if (f.kind === 'ring') { c.strokeStyle = f.col; c.lineWidth = 6 * (1 - k); c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + k), 0, Math.PI * 2); c.stroke(); }
    else if (f.kind === 'slash') { c.strokeStyle = f.col; c.lineWidth = 10 * (1 - k); c.translate(f.x, f.y); c.rotate(f.a); c.beginPath(); c.moveTo(-120 * (0.4 + k), -40); c.lineTo(120 * (0.4 + k), 40); c.stroke(); }
    else { f.vy += 500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.kind === 'star') star(c, f.x, f.y, f.r * 2, f.col); else { c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.fill(); } }
    c.restore();
  });
  // 浮かぶ文字
  ST.texts = ST.texts.filter(x => (x.t += dt) < x.life);
  ST.texts.forEach(x => {
    const k = x.t / x.life, pop = k < 0.15 ? 1 + (0.15 - k) * 3 : 1;
    c.save(); c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; c.translate(x.x, x.y - k * 50); c.scale(pop, pop);
    c.font = `900 ${x.sz}px "Arial Black", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(x.text, 0, 0); c.fillStyle = x.col; c.fillText(x.text, 0, 0);
    c.restore();
  });
  c.restore();
  if (ST.flash) { c.fillStyle = ST.flash.col; c.globalAlpha = ST.flash.a; c.fillRect(0, 0, W, H); c.globalAlpha = 1; ST.flash.a -= dt * 2.5; if (ST.flash.a <= 0) ST.flash = null; }
  ST.fade += (ST.fadeTarget - ST.fade) * Math.min(1, dt * 5);
  if (ST.fade > 0.01) { c.fillStyle = '#000'; c.globalAlpha = ST.fade; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
requestAnimationFrame(frame);
