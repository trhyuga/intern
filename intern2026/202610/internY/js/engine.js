// ============================================================
//  進行の土台。描画・空・後処理・カメラ・入力・演出の道具箱
//  物語（story*.js）は、ここの命令（step / must / scare など）を並べて書く
// ============================================================
import { uniforms as skinUniforms } from './human/skin.js';
import * as T from '../lib/three.module.js';
import { Actor, ViewHand, applyInfection, CAST, rng } from './people.js';
import { ZONES } from './zones.js';
import { surfInit, surfRestore, WU, GU, setEnv } from './world/surface.js';
import { lightKey } from './world/lightkey.js';
import { A, sfx, ambient, stopAmbient, heartbeat, monitor, songs, stopSong } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = q => document.querySelector(q);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), PI = Math.PI;
const ease = { io: t => t * t * (3 - 2 * t), out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, lin: t => t };
export const REDUCED = { on: false };   // 驚かせを控えめに

// ---------- 空と光 ----------
const C = (h, k = 1) => new T.Color(h).multiplyScalar(k);
const MOODS = {
  day: { top: '#2f6fc4', hor: '#bcdcf0', sun: [-.35, .55, -.5], sunC: '#fff3d8', fog: '#c3dceb', fd: .0045, hemi: 1.35, dir: 3.2, cloud: .5, sat: 1.12, tint: '#fffaf0', in: 1.1 },
  haze: { top: '#5d7590', hor: '#c9c3b2', sun: [-.35, .45, -.4], sunC: '#ffe2b0', fog: '#b9b5a8', fd: .013, hemi: 1.05, dir: 1.9, cloud: .8, sat: .85, tint: '#fff6e4', in: .85 },
  dim: { top: '#3a434e', hor: '#8b8f8d', sun: [.3, .35, .5], sunC: '#d9d6cc', fog: '#7f8481', fd: .024, hemi: .95, dir: .8, cloud: 1, sat: .62, tint: '#eef4f2', in: .55 },
  dusk: { top: '#2a2036', hor: '#c8642c', sun: [.6, .12, .5], sunC: '#ff9a4c', fog: '#7a4a38', fd: .022, hemi: .5, dir: 1.5, cloud: .9, sat: .85, tint: '#ffe6d0', in: .34 },
  red: { top: '#1c0708', hor: '#7c1a12', sun: [.3, .2, .5], sunC: '#ff5a38', fog: '#3a0f0c', fd: .036, hemi: .42, dir: .85, cloud: 1, sat: .75, tint: '#ffdcd2', in: .22 },
  night: { top: '#04060b', hor: '#161e2a', sun: [-.3, .5, .4], sunC: '#8fb0e0', fog: '#0a0e14', fd: .05, hemi: .3, dir: .32, cloud: 1, sat: .55, tint: '#dcecff', in: .19 },
  gold: { top: '#5f93cc', hor: '#ffdfae', sun: [.7, .22, .1], sunC: '#ffdca4', fog: '#f2dcb8', fd: .004, hemi: 1.25, dir: 2.7, cloud: .45, sat: 1.05, tint: '#fff4e0', in: 1.15 },
};
const skyMat = new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: C('#fff') }, hor: { value: C('#fff') }, sun: { value: V(0, 1, 0) }, sunC: { value: C('#fff') }, cl: { value: .5 }, t: { value: 0 }, plume: { value: 0 }, pd: { value: V(.55, 0, .83) } },
  vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,sunC,pd;uniform float cl,t,plume;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float f(vec2 p){float a=0.,b=.5;for(int i=0;i<5;i++){a+=b*n(p);p=p*2.03+7.;b*=.5;}return a;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.62));float s=max(dot(v,normalize(sun)),0.);c+=sunC*(pow(s,900.)*6.+pow(s,16.)*.22);
  if(v.y>.01){vec2 p=v.xz/(v.y+.12)*1.4+t*.006;vec2 w=vec2(f(p*.7+9.),f(p*.7+21.))*.9;float k=f(p*1.15+w)+(f(p*5.5+w*2.)-.48)*.22;float m=smoothstep(.62-cl*.32,.90-cl*.2,k);vec2 sd=normalize(sun.xz+1e-4)*.16;float k2=f((p+sd)*1.15+w);float lit=clamp(.5+(k-k2)*2.6,0.,1.);vec3 cc=mix(mix(top,hor,.62)*.80,mix(hor,sunC,.55)*1.12,lit*(1.-.45*smoothstep(.4,1.,m)*(.4+cl*.6)));c=mix(c,cc,m*.9*smoothstep(.01,.14,v.y));}
  if(plume>0.){vec3 q=normalize(vec3(v.x,0.,v.z));float a=acos(clamp(dot(q,normalize(pd)),-1.,1.));float w=.05+y*.5;float k=f(vec2(a*9./(.5+y*2.),y*7.-t*.12));float m=smoothstep(w,w*.3,a+(k-.5)*.16)*smoothstep(.9,.1,y)*step(0.,v.y+.02);c=mix(c,mix(vec3(.05,.045,.05),hor*.35,k),clamp(m*plume,0.,.93));}
  gl_FragColor=vec4(c,1.);}`,
});

// ---------- 後処理 ----------
const postMat = new T.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { m: { value: null }, t: { value: 0 }, sat: { value: 1 }, tint: { value: C('#fff') }, black: { value: 1 }, white: { value: 0 }, vig: { value: .35 }, grain: { value: .05 }, ab: { value: 0 }, blur: { value: 0 }, red: { value: 0 }, lid: { value: 0 }, wob: { value: 0 }, asp: { value: 1 }, exp: { value: 1.28 }, dead: { value: 0 }, bl: { value: null }, bri: { value: 1 }, bloom: { value: 1 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D m;uniform float t,sat,black,white,vig,grain,ab,blur,red,lid,wob,asp,exp,dead;uniform vec3 tint;uniform sampler2D bl;uniform float bri,bloom;
  vec3 blo(vec2 q){vec3 s=vec3(0.);for(int i=0;i<4;i++){float a=float(i)*1.571+.785;vec2 o=vec2(cos(a),sin(a)*asp);s+=textureLod(bl,q+o*.004,2.).rgb*.4+textureLod(bl,q+o*.010,3.5).rgb*.35+textureLod(bl,q+o*.026,5.).rgb*.25;}return s*.25;}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 p=u-.5;vec2 q=u+vec2(sin(u.y*9.+t*2.3),cos(u.x*8.+t*1.9))*wob*.012; vec2 d=p*(ab*.02+.0004);vec3 c=vec3(texture2D(m,q+d).r,texture2D(m,q).g,texture2D(m,q-d).b);
  if(blur>0.){vec3 s=c;float w=1.;for(int i=1;i<9;i++){float a=float(i)*2.4;float r=blur*.004*sqrt(float(i));s+=texture2D(m,q+vec2(cos(a),sin(a)*asp)*r).rgb;w+=1.;}c=s/w;c=mix(c,texture2D(m,q+vec2(sin(t*1.3),cos(t))*blur*.009).rgb,.3*min(1.,blur));}
  c+=blo(q)*bloom*.55;c=aces(c*exp*.82*bri);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c*=tint;
  c=mix(c,vec3(l)*vec3(.78,.86,.74),dead*.75); float r=length(p*vec2(1.,1./max(.7,asp*1.)))*1.35;c*=1.-smoothstep(.35,1.15,r)*vig;c=mix(c,vec3(.32,.0,.0)*(l+.25),red*smoothstep(.12,.75,r));
  c+=(h(u*vec2(913.,717.)+fract(t)*61.)-.5)*grain; float e=lid*.62;float ed=abs(p.y)+p.x*p.x*.35*lid;c*=1.-smoothstep(.5-e-.06,.5-e+.03,ed)*step(.001,lid);
  c=mix(c,vec3(1.,.985,.95),white);gl_FragColor=vec4(c*(1.-black),1.);}`,
});

const brightMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: { value: null } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D m;void main(){vec3 c=min(texture2D(m,u).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.05,2.2,l),1.);}' });

// ---------- 粒（灰・ほこり）と虫の群れ ----------
function flakeTex() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 2, 16, 16, 14); g.addColorStop(0, '#fff'); g.addColorStop(.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(16, 16, 14, 9, .6, 0, 7); x.fill(); return new T.CanvasTexture(c); }
class Dust {
  constructor(n = 900) { this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-999); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.c = new Float32Array(n * 3); this.g = new Float32Array(n); const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(this.p, 3)); G.setAttribute('color', new T.BufferAttribute(this.c, 3)); this.o = new T.Points(G, new T.PointsMaterial({ size: .017, vertexColors: true, sizeAttenuation: true, map: flakeTex(), transparent: true, depthWrite: false, opacity: .8 })); this.o.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize=min(gl_PointSize,9.);\n#include <logdepthbuf_vertex>'); }; this.o.frustumCulled = false; }
  emit(x, y, z, k, { s = .3, up = .2, r = .1, col = [.32, .29, .25], g = 2.6, life = 2 } = {}) { for (let i = 0; i < k; i++) { const j = this.i = (this.i + 1) % this.n, a = j * 3; this.p[a] = x + (Math.random() - .5) * r * 2; this.p[a + 1] = y + (Math.random() - .5) * r * 2; this.p[a + 2] = z + (Math.random() - .5) * r * 2; this.v[a] = (Math.random() - .5) * s; this.v[a + 1] = Math.random() * up; this.v[a + 2] = (Math.random() - .5) * s; const b = .5 + Math.random() * .8; this.c[a] = col[0] * b; this.c[a + 1] = col[1] * b; this.c[a + 2] = col[2] * b; this.l[j] = life * (.6 + Math.random() * .6); this.g[j] = g; } this.o.geometry.attributes.color.needsUpdate = true; }
  tick(dt) { for (let j = 0; j < this.n; j++) { if (this.l[j] <= 0) continue; const a = j * 3; this.l[j] -= dt; if (this.l[j] <= 0) { this.p[a + 1] = -999; continue; } this.v[a + 1] -= this.g[j] * dt; this.p[a] += this.v[a] * dt; this.p[a + 1] += this.v[a + 1] * dt; this.p[a + 2] += this.v[a + 2] * dt; if (this.p[a + 1] < .015 && this.p[a + 1] > -50 && !this.sky) { this.p[a + 1] = .015; this.v[a] = this.v[a + 1] = this.v[a + 2] = 0; } } this.o.geometry.attributes.position.needsUpdate = true; }
}
// 虫の群れ。top より上へは飛ばない（屋上には届かない）。el は、近くの虫が空をふさがないための見上げの角度の上限
class Swarm {
  constructor(n = 4200) { const s = [], R = rng(4); for (let i = 0; i < n; i++) s.push(R(), R(), R()); const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(s, 3)); this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: V(0, 5, 0) }, r: { value: V(8, 4, 8) }, a: { value: 0 }, px: { value: 1 }, top: { value: 4.5 }, el: { value: .12 } }, vertexShader: `uniform float t,px,top,el;uniform vec3 c,r;varying float k,f,z;varying vec2 o;void main(){vec3 s=position;float a=s.x*6.283+t*(.5+s.y)*1.3,b=s.z*6.283+t*(.7+s.x);vec3 p=vec3(cos(a)*sqrt(s.y),sin(b)*(s.z*2.-1.),sin(a)*sqrt(s.y));p.xz+=.22*sin(p.yx*3.+t*.6);p+=.12*vec3(sin(t*7.+s.x*90.),0.,cos(t*8.+s.z*70.));vec3 q3=c+p*r;float hi=min(top,cameraPosition.y+.12+el*distance(q3.xz,cameraPosition.xz))*(.82+.18*s.y);q3.y=hi*tanh(clamp(q3.y/hi,-8.,8.))+.10*sin(t*9.+s.y*80.);vec4 w=viewMatrix*vec4(q3,1.);k=s.x;gl_Position=projectionMatrix*w;gl_PointSize=clamp(px*26./-w.z,1.2,px*13.);z=gl_PointSize;f=sin(t*(58.+s.y*30.)+s.x*90.);float q=s.z*6.283+t*(1.+s.x*2.);o=vec2(cos(q),sin(q));}`, fragmentShader: `uniform float a;varying float k,f,z;varying vec2 o;void main(){vec2 p=gl_PointCoord-.5;if(z<4.){if(length(p)>.45)discard;gl_FragColor=vec4(vec3(.03),a*(.55+.35*k));return;}vec2 q=vec2(o.x*p.x+o.y*p.y,-o.y*p.x+o.x*p.y);float b=length(q*vec2(2.5,8.5)),h=length((q-vec2(.17,0.))*9.);vec2 w=vec2(q.x+.03,abs(q.y)-.02);float sp=.22+.2*abs(f);float wi=length(vec2((w.x+w.y*.35)*6.,(w.y-sp*.5)*2./sp));float al=0.;vec3 c=vec3(.018,.015,.015);if(wi<1.){al=.42;c=vec3(.10,.095,.09);}if(b<1.||h<1.){al=1.;c=vec3(.018,.014,.014);}if(al<.01)discard;gl_FragColor=vec4(c,al*a);}` }); this.o = new T.Points(G, this.m); this.o.frustumCulled = false; this.o.visible = false; }
  set(x, y, z, r, a = .85, { top = 4.5, el = .12 } = {}) { const u = this.m.uniforms; u.top.value = top; u.el.value = el; u.c.value.set(x, y, z); if (Array.isArray(r)) u.r.value.set(...r); else u.r.value.set(r, r * .6, r); u.a.value = a; this.o.visible = a > 0; }
}

// 本物の反射をもとにした鏡。水滴・局所のくもり・縁の傷みを重ねる
function mirrorMat(tx, M, t, dirt, q) {
  return new T.ShaderMaterial({ uniforms: { m: { value: tx }, M: { value: M }, t, dirt: { value: dirt }, wipe: { value: 0 }, tx: { value: null }, txk: { value: 0 }, sz: { value: new T.Vector2(q.w, q.h) }, uWin: WU.uWin, uLampC: WU.uLampC, uEnvK: WU.uEnvK }, vertexShader: 'uniform mat4 M;varying vec4 v;varying vec2 u;void main(){u=uv;v=M*modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D m,tx;uniform float txk,dirt,wipe,t,uEnvK;uniform vec2 sz;uniform vec3 uWin,uLampC;varying vec4 v;varying vec2 u;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  vec3 drop(vec2 p,float s,float d){vec2 q=p*s,i=floor(q);vec3 r=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=i+vec2(x,y);float k=h(g);if(k>d)continue;vec2 c=g+.2+.6*vec2(h(g+3.1),h(g+7.7));vec2 e=q-c;e.y*=.82;float R=.12+.26*h(g+1.7),l=length(e);if(l<R){float z=sqrt(1.-l*l/(R*R));r=vec3(e/R,z);}}return r;}
  float run(vec2 p,float s){float i=floor(p.x*s),k=h(vec2(i,2.));if(k>.34)return 0.;float x=fract(p.x*s)-.5-.22*sin(p.y*9.+k*40.)*.5;float top=.35+.6*h(vec2(i,5.)),bot=top-.25-.5*h(vec2(i,8.));return smoothstep(.10,.02,abs(x))*smoothstep(bot,bot+.02,p.y)*smoothstep(top,top-.1,p.y);}
  void main(){vec2 p=v.xy/v.w,w=u*sz;vec3 a=drop(w,46.,.06+dirt*.42),b=drop(w+3.,19.,.02+dirt*.2);vec3 d=b.z>0.?b:a;float r1=run(w+vec2(.0,.0),17.)*step(.05,dirt+.35);
  float low=n(w*vec2(2.2,2.8)+3.)*.62+n(w*vec2(6.,7.)+9.)*.28+n(w*26.)*.1;float edge=min(min(w.x,sz.x-w.x),min(w.y,sz.y-w.y));float hand=smoothstep(.34,.18,length((w-vec2(sz.x*.57,sz.y*.46))*vec2(.8,1.)+vec2(n(w*9.)-.5,n(w*8.+4.)-.5)*.16));
  float fog=clamp(smoothstep(.62-dirt*.52,.90-dirt*.42,low)*(.10+.86*dirt)+smoothstep(.12,.0,w.y-.02)*.14,0.,1.);fog*=1.-max(hand*wipe,r1*.92);float wr=txk>0.?texture2D(tx,u).r*smoothstep(0.,.12,txk*1.12-u.x):0.;fog*=1.-.94*wr;fog*=1.-step(.01,d.z)*.85;
  vec2 rf=d.xy*d.z*.05+vec2(r1*.006,0.);vec3 c=vec3(0.);float bl=fog*4.6+.3;for(int i=0;i<7;i++){float an=float(i)*2.4;c+=textureLod(m,p+rf+vec2(cos(an),sin(an))*sqrt(float(i))*fog*.011,bl).rgb;}c/=7.;
  float age=smoothstep(.055,.0,edge-n(w*14.)*.045)*.6+smoothstep(.76,.86,n(w*vec2(3.,30.)+20.))*.05;c*=vec3(.86,.915,.90);c=mix(c,c*vec3(.34,.32,.27),age);
  vec3 E=uWin*.045+uLampC*uEnvK*.13;c=mix(c,E*vec3(.86,.92,.92)*(.75+.5*low)+c*.18,fog*.74);c+=E*.45*smoothstep(.72,.95,dot(normalize(vec3(d.xy,max(d.z,.001))),normalize(vec3(-.3,.7,.65))))*step(.01,d.z);c*=1.-.35*step(.01,d.z)*smoothstep(.55,.1,d.z);
  c*=1.-.74*wr;gl_FragColor=vec4(c,1.);}` });
}

// ============================================================
// 字幕の行分け。まず1行（少しなら字を小さくして収める）。入らない時だけ、句読点か文節のきれめで2行に
const wrapAt = (() => { try { return new Intl.Segmenter('ja', { granularity: 'word' }); } catch (e) { return null; } })();
function foldSub(e, text) {
  e.style.fontSize = ''; e.textContent = ''; const box = parseFloat(getComputedStyle(e).width) - 28, base = parseFloat(getComputedStyle(e).fontSize), s = document.createElement('span'); s.style.cssText = 'white-space:pre;display:inline-block'; e.append(s);
  const W = t => { s.textContent = t; return s.offsetWidth; }; let L = text.split('\n'); const w1 = Math.max(...L.map(W)); let w = w1;
  if (L.length == 1 && w1 * .8 > box) { // 切れめの候補：文の終わり > 読点 > 助詞のあと
    const c = []; let i = 0; for (const p of wrapAt ? [...wrapAt.segment(text)].map(q => q.segment) : [...text]) { i += p.length; const a = text.slice(0, i), b = text.slice(i); if (!b || /^[、。！？…）」ーっゃゅょぁぃぅぇぉン]/.test(b)) continue; const k = /[。！？…]$/.test(a) ? 0 : /[、　]$/.test(a) ? .03 : /(は|が|を|に|で|と|も|の|て|から|まで|より|へ)$/.test(a) && /^[一-龠ァ-ヶＡ-Ｚ０-９A-Z0-9]/.test(b) ? .16 : .6; c.push([a, b, k]); }
    let best = null; for (const [a, b, k] of c) { const m = Math.max(W(a), W(b)), v = m / w1 + k; if (!best || v < best.v) best = { v, m, L: [a, b.replace(/^　/, '')] }; } if (best) { L = best.L; w = best.m; }
  }
  if (w > box) e.style.fontSize = Math.max(12.5, base * box / w) + 'px'; e.textContent = ''; s.textContent = L.join('\n'); e.append(s);
}
// 刺し跡：まんなかの赤黒い点と、まわりの赤み
export function stingMat() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), a = x.createRadialGradient(32, 32, 3, 32, 32, 31); a.addColorStop(0, 'rgba(150,28,22,.75)'); a.addColorStop(.35, 'rgba(170,48,38,.42)'); a.addColorStop(1, 'rgba(180,70,56,0)'); x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(66,8,8,.95)'; x.beginPath(); x.arc(32, 32, 8, 0, 7); x.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }
// 描画の入れ物を作る。だめなら条件をゆるめて作りなおす（一度つまずいた canvas は使い回さず、新しい物に差しかえる）
export function makeRenderer(cv) {
  let err = null, why = '';
  for (const o of [{ powerPreference: 'high-performance' }, {}, { powerPreference: 'low-power' }]) {
    const f = e => { why = e.statusMessage || why; }; cv.addEventListener('webglcontextcreationerror', f);
    try { const r = new T.WebGLRenderer({ canvas: cv, antialias: false, ...o }); if (r.getContext().isContextLost()) throw new Error('作った直後に、描画先が失われました'); cv.removeEventListener('webglcontextcreationerror', f); return r; }
    catch (e) { err = e; const n = cv.cloneNode(false); cv.replaceWith(n); cv = n; }
  }
  const e = new Error((err && err.message || 'WebGL を始められません') + (why ? '（' + why + '）' : '')); e.gl = true; throw e;
}
export class Game {
  constructor(cv, r = makeRenderer(cv)) {
    this.cv = cv = r.domElement; this.r = r; this.watch(); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.autoClear = true; surfInit(r); this.pm = new T.PMREMGenerator(r); this.cube = new T.CubeCamera(.05, 400, new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }));
    this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(68, 1, .03, 600); this.cam.rotation.order = 'YXZ'; this.s.add(this.cam);
    this.hemi = new T.HemisphereLight('#fff', '#998', 1); this.dir = new T.DirectionalLight('#fff', 1); this.dir.castShadow = true; const sh = this.dir.shadow; sh.mapSize.set(1024, 1024); sh.camera.left = sh.camera.bottom = -26; sh.camera.right = sh.camera.top = 26; sh.camera.near = 1; sh.camera.far = 150; sh.bias = -.0006; sh.normalBias = .05; this.s.add(this.hemi, this.dir, this.dir.target);
    this.pl = [0, 1].map(() => { const p = new T.PointLight('#eaf2ff', 0, 14, 1.5); this.s.add(p); return p; }); this.spot = new T.SpotLight('#fff1d6', 0, 26, .5, .55, 1.2); this.cam.add(this.spot, this.spot.target); this.spot.position.set(.12, -.16, .1); this.spot.target.position.set(0, -.12, -5);
    this.sky = new T.Mesh(new T.SphereGeometry(10, 32, 20), skyMat); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.s.add(this.sky); this.s.fog = new T.FogExp2('#fff', .01);
    this.dust = new Dust(); this.swarm = new Swarm(); this.s.add(this.dust.o, this.swarm.o);
    this.ps = new T.Scene(); const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); pg.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); const pm = new T.Mesh(pg, postMat); pm.frustumCulled = false; this.ps.add(pm); this.pc = new T.OrthographicCamera(); this.u = postMat.uniforms;
    this.actors = []; this.tasks = []; this.pos = V(0, 0, 0); this.eye = 1.56; this.base = 0; this.look = 'front'; this.yaw = 0; this.pitch = 0; this.roll = 0; this.kick = V(); this.shake = 0; this.bob = 0; this.free = null; this.handUp = 0; this.handT = 0; this.scale = Math.min(window.devicePixelRatio || 1, 1.7); this.fps = 60; this.time = 0; this.speed = 1; this.flicker = 0; this.sway = 1; this.pan = [0, 0]; this.running = false; this.dread = 0; this.token = 0; this.hands(); this.input(); this.resize(); addEventListener('resize', () => this.resize());
    let last = performance.now(); const loop = n => { requestAnimationFrame(loop); const dt = Math.min(.05, (n - last) / 1000); this.real = (n - last) / 1000; last = n; if (this.paused || this.lost || document.hidden) return; try { this.tick(dt * this.speed); this._bad = 0; } catch (e) { if (!this._bad) console.error(e); if (++this._bad == 90) { this.lost = true; this.onfatal && this.onfatal('init', e); } } }; requestAnimationFrame(loop);
  }
  // 描画が失われた時。ブラウザが返してくれれば、同じ場面の続きから描きなおす
  watch() {
    let t = 0, left = 0; const wait = () => { t = setTimeout(() => { if (!this.lost) return; if (!document.hidden && --left <= 0) this.onfatal && this.onfatal('lost', '描画先が返ってきません'); else wait(); }, 1000); };
    this.r.debug.onShaderError = (gl, p, vs, fs) => { this.shaderErr = (gl.getProgramInfoLog(p) || gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || 'shader').trim().slice(0, 300); console.error('shader: ' + this.shaderErr); };
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.lost) return; this.lost = true; left = 6; clearTimeout(t); wait(); this.onlost && this.onlost(); });
    this.cv.addEventListener('webglcontextrestored', () => { if (!this.lost) return; clearTimeout(t); try { surfRestore(); if (this.zone) this.probe(); this.lost = false; this._bad = 0; this.tick(0); this.onback && this.onback(); } catch (e) { console.error(e); this.lost = true; this.onfatal && this.onfatal('lost', e); } });
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(1); const W = Math.round(w * this.scale), H = Math.round(h * this.scale); this.r.setSize(W, H, false); if (this.rt) this.rt.dispose(); this.rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: this.msaa ?? 2 }); this.u.m.value = this.rt.texture; if (this.bl) this.bl.dispose(); this.bl = new T.WebGLRenderTarget(W >> 1, H >> 1, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false }); this.u.bl.value = this.bl.texture; if (this.floorR) this.floorR.rt.setSize(W >> 1, H >> 1); this.u.asp.value = w / h; this.cam.aspect = w / h; this.cam.fov = this.fov0 = w < h ? 76 : 58; this.cam.updateProjectionMatrix(); this.swarm.m.uniforms.px.value = H / 420; }

  // ---------- 自分の手 ----------
  hands() {
    const U = this.hu = skinUniforms(CAST.me); this.hg = new T.Group(); this.cam.add(this.hg); this.hn = []; this.grip = .22;
    for (const s of [-1, 1]) { const g = new T.Group(), v = new ViewHand(s < 0 ? 'L' : 'R', U); g.add(v.root); g.userData = { s, v }; this.hg.add(g); this.hn.push(g); }
    // 手のひらの小さな赤い点（刺し跡）
    const dot = new T.Mesh(new T.CircleGeometry(.0085, 24), stingMat()); dot.position.set(.004, .052, this.hn[1].userData.v.palmZ + .0006); this.hn[1].add(dot); this.dot = dot; dot.visible = false; this.hg.visible = false;
  }
  setHands({ decay, blood, claw, dot, grime }) { const U = this.hu; if (blood === 0 && grime == null) grime = 0; if (grime != null) U.uGrime.value = grime; if (decay != null) applyInfection(U, decay); if (blood != null) U.uBlood.value = U.uHandB.value = blood; if (dot != null) this.dot.visible = dot; if (claw != null) this.grip = claw ? .75 : .22; U.uDirt.value = .1 + U.uDecay.value * .8; for (const h of this.hn) h.userData.v.curl(this.grip); }

  // 握っていた相手の手だけが残る。灰でできていて、crumble() でくずれる
  leftHand(type) { const U = skinUniforms(CAST[type]); applyInfection(U, .5); U.uAsh.value = .5; const v = new ViewHand('R', U, type), h = new T.Group(); h.add(v.root); v.curl(.28); h.position.set(.052, -.058, -.318); h.rotation.set(-.30, PI - .15, .42); this.hg.add(h); const end = () => { h.removeFromParent(); }; const g = this, tk = this.token; this._lh = end; return { h, async crumble() { sfx.crumble(null, .6, 2); await g.tween(2, k => { U.uGone.value = k * .85; const p = h.getWorldPosition(V()); g.dust.emit(p.x, p.y, p.z, 3, { r: .05, s: .08, up: .05, g: 1.2 }); }, 'lin'); end(); } }; }

  // ---------- 毎フレーム ----------
  tick(dt) {
    this.time += dt; const t = this.time; for (const k of [...this.tasks]) if (k(dt) === true) this.tasks.splice(this.tasks.indexOf(k), 1);
    for (const a of [...this.actors]) { if (a.brain) a.brain(a, dt); if (!a.root.visible && a !== this.me) continue; /* 鏡のなかの自分は、いつも動かす */ const d = a.pos.distanceTo(this.pos); a._sk = (a._sk || 0) + dt; if (d > 26 && a._sk < .05) continue; a.update(a._sk); a._sk = 0; }
    this.dust.tick(dt); this.swarm.m.uniforms.t.value = t; skyMat.uniforms.t.value = t; if (this.zone && this.zone.tick) this.zone.tick(dt, t);
    // カメラ
    const cam = this.cam, mo = REDUCED.motion ? .25 : 1, br = Math.sin(t * 1.5) * .006 * this.sway * mo; if (this.free) { this.free(dt); } else { const L = { front: 0, back: PI, left: PI / 2 * .92, right: -PI / 2 * .92 }; cam.position.set(this.pos.x, this.pos.y + this.eye + br + this.bob * mo, this.pos.z); cam.rotation.set(this.pitch + this.kick.x + this.pan[1] * .06, this.yaw + this.kick.y - this.pan[0] * .09, (this.roll + this.kick.z) * mo); }
    if (this.shake > 0) { const s = this.shake * (REDUCED.on ? .35 : 1) * mo; cam.position.x += (Math.random() - .5) * s * .1; cam.position.y += (Math.random() - .5) * s * .1; cam.rotation.z += (Math.random() - .5) * s * .05; this.shake = Math.max(0, this.shake - dt * 1.4 * Math.max(.4, this.shake)); }
    A.listener(cam.position.x, cam.position.z, cam.rotation.y); this._au = (this._au || 0) - dt; if (this._au < 0) { this._au = .12; const s = this.swarm, c = s.m.uniforms.c.value; A.swarm(c.x, c.z, s.o.visible ? s.m.uniforms.a.value : 0); A.director({ dread: this.running ? this.dread : 0, talk: $('#sub').classList.contains('on'), quiet: ['toilet', 'ward'].includes(this.zoneName), t }); }
    this.handUp += (this.handT - this.handUp) * Math.min(1, dt * 6); this.hg.visible = this.handUp > .02; if (this.hg.visible) for (const h of this.hn) { const s = h.userData.s, k = 1 - this.handUp, z = this.hu.uDecay.value; const q = this.handShake || 0; h.position.set(s * (.085 + (this.cam.aspect > 1 ? .03 : 0)) + (q && s > 0 ? Math.sin(t * 47) * .0022 * q : 0), -.115 - k * .45 + (q && s > 0 ? Math.sin(t * 59 + 1) * .0026 * q : 0), -.36); h.rotation.set(-.35 + Math.sin(t * 1.3 + s) * .02 + (z > .5 ? (Math.random() - .5) * .02 : 0), -s * .18, -s * .12); }
    if (this.mood) { const p = this.pos; const S = V(...this.mood.sun).normalize().multiplyScalar(60); this.dir.position.copy(p).add(S); this.dir.target.position.copy(p); }
    // 天井の明かり
    this.tickLamps(t);
    this.lampU(); this.u.t.value = t % 100; WU.uTime.value = t;
    this.adapt(); // 画質を変えると画面が一度消えるので、描く前に
    this.draw();
  }
  tickLamps(t) {
    const cam = this.cam;
    const z = this.zone; if (z && z.lamps) { let on = this.lampOn ?? 1; const f = this.flicker; z.lamps.forEach((m, i) => { let k = on; if (f > 0) { const n = Math.sin(t * 21 + i * 5) * Math.sin(t * 7.3 + i * 2.7) + Math.sin(t * 47 + i); if (n > 1.6 - f * 1.7) k *= .06; } if (z.dead && z.dead.has(i)) k = 0; m.userData.k = k; m.material.color.copy(m.userData.c || (m.userData.c = m.material.color.clone())).multiplyScalar(.03 + k * 1.05); }); const near = z.lamps.map(m => [m.getWorldPosition(V()).distanceTo(cam.position), m]).sort((a, b) => a[0] - b[0]); this.pl.forEach((p, i) => { const q = near[i]; if (!q) { p.intensity = 0; return; } q[1].getWorldPosition(p.position); p.position.y -= .25; p.intensity = q[1].userData.k * (this.lampI ?? 5) * (REDUCED.on ? .9 : 1); }); } else this.pl.forEach(p => p.intensity = 0);
  }
  // 遅い端末では、見た目への影響が小さい順に軽くする（約2.5秒ごとに見直し）
  //  1 影の更新をまびく・床の映りこみを止める → 2 解像度を下げる → 3 さらに下げる → 4 影と輪郭のなめらか化を止める
  adapt() {
    if (this.noAdapt || !this.real || this.real > .5) return; this._at = (this._at || 0) + this.real; this._an = (this._an || 0) + 1; if (this._at < 2.5) return; this.fps = this._an / this._at; this._at = this._an = 0; if (this.fps > 34 || (this.tier || 0) >= 4) return;
    this.lower(this.fps < 15 ? 2 : 1);
  }
  lower(n = 1) { const t = this.tier = Math.min(4, (this.tier || 0) + n); if (t >= 2) this.scale = Math.min(this.scale, t == 2 ? 1 : t == 3 ? .8 : .65); if (t >= 4) { this.msaa = 0; this.dir.castShadow = false; } this.resize(); }
  // 照明の明滅を舞台の材質へ
  lampU() { const z = this.zone, P = WU.uLP.value; let s = 0, n = 0; for (let i = 0; i < 8; i++) { const m = z && z.lamps && z.lamps[i]; if (!m) { P[i].set(0, -99, 0, 0); continue; } const e = m.matrixWorld.elements; P[i].set(e[12], e[13], e[14], m.userData.k ?? 1); s += m.userData.k ?? 1; n++; } const w = z && z.envW !== undefined ? z.envW : n ? .35 : 1; WU.uEnvK.value = n ? w + (1 - w) * s / n : 1; }
  // 平らな鏡・床の映りこみ。面で折り返したカメラから描き、面に貼る
  reflect(q, axis, at) {
    const c = this.cam, v = q.cam, p = c.getWorldPosition(V()), d = c.getWorldDirection(V()), up = V(0, 1, 0).applyQuaternion(c.getWorldQuaternion(new T.Quaternion())); const f = a => { a[axis] *= -1; return a; }; v.position.copy(p); v.position[axis] = 2 * at - p[axis]; v.up.copy(f(up)); f(d); v.lookAt(v.position.x + d.x, v.position.y + d.y, v.position.z + d.z); v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrixInverse.copy(c.projectionMatrixInverse); v.updateMatrixWorld(); q.mat4.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse); const sh = this.r.shadowMap.autoUpdate; this.r.shadowMap.autoUpdate = false; this.r.setRenderTarget(q.rt); this.r.render(this.s, v); this.r.shadowMap.autoUpdate = sh;
  }
  draw() {
    const m = this.mirror, f = this.floorR, hv = this.hg.visible, cam = this.cam; cam.updateMatrixWorld(); this.hg.visible = false; { const M = this.r.shadowMap; this._sf = (this._sf || 0) + 1; M.autoUpdate = false; if (!this.tier || this._sf % 3 == 0) M.needsUpdate = true; }
    if (f) { const on = !this.tier && cam.position.y > .02; WU.uRfK.value = on ? f.k : 0; if (on) { if (m) m.mesh.visible = false; WU.uRf.value = null; f.hide.forEach(o => o.visible = false); this.reflect(f, 'y', f.y); f.hide.forEach(o => o.visible = true); WU.uRf.value = f.rt.texture; WU.uRfM.value.copy(f.mat4); if (m) m.mesh.visible = true; } } else WU.uRfK.value = 0;
    if (m) { const d = cam.getWorldDirection(V()); if (d.z < .75 && cam.position.z > m.z) { m.mesh.visible = false; if (this.me) this.me.root.visible = !this.me._hide; const k = WU.uRfK.value; WU.uRfK.value = 0; this.reflect(m, 'z', m.z); WU.uRfK.value = k; m.mesh.visible = true; if (this.me) this.me.root.visible = false; } }
    this.hg.visible = hv; const R = this.r; R.setRenderTarget(this.rt); R.render(this.s, cam); this.ps.children[0].material = brightMat; brightMat.uniforms.m.value = this.rt.texture; R.setRenderTarget(this.bl); R.render(this.ps, this.pc); this.ps.children[0].material = postMat; R.setRenderTarget(null); R.render(this.ps, this.pc);
  }
  // その場の景色を写し取り、金属や陶器の映りこみに使う
  probe() { const z = this.zone, p = z.probe || [this.pos.x, 1.5, this.pos.z]; if (!z.b) { setEnv(null); return; } setEnv(null); WU.uProbe.value.set(...p); if (z.box) { WU.uBMin.value.set(...z.box[0]); WU.uBMax.value.set(...z.box[1]); } else { WU.uBMin.value.set(-1e4, -1e4, -1e4); WU.uBMax.value.set(1e4, 1e4, 1e4); } this.tickLamps(0); this.lampU(); WU.uRfK.value = 0; this.cube.position.set(...p); const h = this.hg.visible, sw = this.swarm.o.visible; this.hg.visible = this.swarm.o.visible = false; if (this.mirror) this.mirror.mesh.visible = false; this.s.updateMatrixWorld(true); this.r.shadowMap.needsUpdate = true; this.cube.update(this.r, this.s); if (this.mirror) this.mirror.mesh.visible = true; this.hg.visible = h; this.swarm.o.visible = sw; const e = this.pm.fromCubemap(this.cube.renderTarget.texture); setEnv(e.texture); if (this.env) this.env.dispose(); this.env = e; }

  // ---------- 時間の道具 ----------
  alive(tk) { if (tk !== this.token) throw STOP; }
  wait(s) { const tk = this.token; return new Promise((ok, ng) => { let k = 0; this.tasks.push(dt => { if (tk !== this.token) { ng(STOP); return true; } k += dt; if (k >= s) { ok(); return true; } }); }); }
  tween(s, fn, e = 'io') { const tk = this.token; return new Promise((ok, ng) => { let k = 0; this.tasks.push(dt => { if (tk !== this.token) { ng(STOP); return true; } k = Math.min(1, k + dt / Math.max(.001, s)); fn(ease[e](k)); if (k >= 1) { ok(); return true; } }); }); }
  to(uni, v, s = 1, e = 'io') { const o = this.u[uni], a = o.value; return this.tween(s, k => { o.value = lerp(a, v, k); }, e); }
  bg(p) { p && p.catch && p.catch(e => { if (e !== STOP) console.error(e); }); return p; }
  after(s, fn) { this.bg(this.wait(s).then(fn)); }
  abort() { this.token++; this.tasks = []; this.ui([]); if (this._in) { const q = this._in; this._in = null; q.ng(STOP); } }

  // ---------- 舞台の切り替え ----------
  setMood(n, o = {}) {
    const m = this.mood = { ...MOODS[n], ...o }; this.moodName = n; if (this.zone && this.zone.sunAz != null) { const q = Math.hypot(m.sun[0], m.sun[2]), a = this.zone.sunAz; m.sun = [Math.sin(a) * q, Math.max(m.sun[1], this.zone.sunY || 0), Math.cos(a) * q]; } { const sh = this.dir.shadow, w = { corridor: 11, classroom: 9, ward: 8, gym: 20 }[this.zoneName] || 26; sh.camera.left = sh.camera.bottom = -w; sh.camera.right = sh.camera.top = w; sh.camera.updateProjectionMatrix(); sh.bias = w < 15 ? -.0004 : -.0006; sh.normalBias = w < 15 ? .02 : .05; } const u = skyMat.uniforms; u.top.value.set(m.top); u.hor.value.set(m.hor); u.sun.value.set(...m.sun).normalize(); u.sunC.value.set(m.sunC); u.cl.value = m.cloud; this.s.fog.color.set(m.fog); this.s.fog.density = this.indoor ? m.fd * 1.15 : m.fd > .013 ? .013 + (m.fd - .013) * .25 : m.fd;
    this.hemi.color.set(m.hor).lerp(C('#ffffff'), .45); this.hemi.groundColor.set(m.fog).multiplyScalar(.5); this.hemi.intensity = this.indoor ? m.in : m.hemi; this.dir.color.set(m.sunC); this.dir.intensity = this.indoor == 1 ? 0 : this.indoor ? m.dir * .8 : m.dir; this.lampI = this.indoor ? (n == 'night' ? 3.2 : n == 'red' ? 2.4 : 4) * (this.zoneName == 'gym' ? 9 : 1) : 0; this.u.sat.value = m.sat; this.u.tint.value.set(m.tint);
    const z = this.zone, l = (z && z.lit) || {}; WU.uWin.value.set(m.hor).lerp(C('#ffffff'), .45).multiplyScalar(this.indoor ? m.in * (l.win ?? 5) : m.hemi * (l.win ?? 1.15)); WU.uLampC.value.set(l.lc || '#eef5ff').multiplyScalar((this.lampI || 0) * .25 * (l.lamp ?? 1)); WU.uAmb.value.set(m.hor).lerp(C('#8899aa'), .5).multiplyScalar(this.indoor ? .02 + m.in * .03 : .03); GU.uLit.value = l.room ?? { dusk: .1, night: .05 }[n] ?? .12; this.u.exp.value = l.exp ?? 1.28;
  }
  clearZone() { for (const a of this.actors) a.dispose(); this.actors = []; if (this.zg) { this.s.remove(this.zg); this.zg.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.zg = null; } if (this.mirror) { this.mirror.rt.dispose(); this.mirror = null; } if (this.floorR) { this.floorR.rt.dispose(); this.floorR = null; } if (this._lh) { this._lh(); this._lh = null; } this.me = this.held = null; this.swarm.set(0, -99, 0, 1, 0); this.dust.p.fill(-999); this.dust.sky = false; this.spot.intensity = 0; this.flicker = 0; this.lampOn = 1; this.eye = 1.56; this.roll = 0; this.pitch = 0; this.pos.set(0, 0, 0); this.free = null; this.look = 'front'; this.handT = 0; this.kick.set(0, 0, 0); this.cam.fov = this.fov0; this.cam.updateProjectionMatrix(); this.backDefault = null; }
  async zone_(name, o = {}) {
    if (this.u.black.value < 1) await this.to('black', 1, o.cut ? .01 : .7); this.clearZone(); stopAmbient(); this.zoneName = name; const tk = this.token, z = this.zone = ZONES[name](o); if (z.b) await z.b.light(lightKey(name, o)); if (tk !== this.token) { z.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); throw STOP; } if (this.zone !== z) this.zone = z; this.zg = z.g; this.s.add(z.g); this.indoor = { corridor: 2, classroom: 2, ward: 2, gym: 2, toilet: 1, tunnel: 1, stairs: 1 }[name] || 0; this.foot = z.foot; this.setMood(o.mood || 'day', o.moodO); skyMat.uniforms.plume.value = o.plume || 0; skyMat.uniforms.pd.value.set(...({ ground: [.93, 0, .36], street: [.35, 0, .94], bridge: [.5, 0, .86], roof: [.75, 0, -.66] }[name] || [.9, 0, .3])); this.dread = o.dread || 0; this.u.vig.value = .2 + this.dread * .35; this.u.grain.value = (.010 + this.dread * .02) * (REDUCED.grain ?? 1); this.dust.o.visible = REDUCED.grain !== 0;
    const an = o.amb || { ground: this.dread > .05 ? 'yardbad' : 'yard', street: 'town', bridge: 'river', tunnel: 'tunnel', roof: 'roof', ward: 'ward', gym: 'gym', toilet: 'washroom' }[name] || 'hall'; ambient(an, this.dread); A.space({ tunnel: 3.4, gym: 3.2, corridor: 1.9, stairs: 2.8, toilet: .9, classroom: 1 }[name] || .7, 2.6, { tunnel: .7, gym: .6, corridor: .42, stairs: .6, toilet: .5, classroom: .25 }[name] ?? .1);
    if (z.mirror) { const q = z.mirror, rt = new T.WebGLRenderTarget(768, 768, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 2 }), m4 = new T.Matrix4(), mat = mirrorMat(rt.texture, m4, this.u.t, o.fogMirror || 0, q); const mesh = new T.Mesh(new T.PlaneGeometry(q.w, q.h), mat); mesh.position.set(q.x, q.y, q.z); z.g.add(mesh); this.mirror = { rt, cam: new T.PerspectiveCamera(), mat4: m4, mesh, z: q.z, mat }; }
    if (z.refl) { const s = this.r.getDrawingBufferSize(new T.Vector2()); this.floorR = { rt: new T.WebGLRenderTarget(s.x >> 1, s.y >> 1, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cam: new T.PerspectiveCamera(), mat4: new T.Matrix4(), k: z.refl, y: z.ry || 0, hide: z.hide || [] }; }
    WU.uWet.value = z.wet ? 1 : 0; this.probe();
    this.handShake = 0; this.setHands({ claw: this.hu.uDecay.value > .4 });
  }
  at(x, z, yaw = 0, y = 0) { this.pos.set(x, y, z); this.base = this.yaw = yaw; this.look = 'front'; this.pitch = 0; return this; }
  open(s = 1.2) { return this.to('black', 0, s); }
  shut(s = .8) { return this.to('black', 1, s); }

  // ---------- 俳優 ----------
  actor(type, o = {}) { const a = new Actor(type, o); this.s.add(a.root); this.actors.push(a); a.place(o.x || 0, o.z || 0, o.yaw || 0, o.y || 0); if (o.decay) a.setDecay(o.decay); if (o.mouth) a.mouth = o.mouth; if (o.lid != null) a.lid = o.lid; if (o.face == 'me') a.faceTo(this.pos.x, this.pos.z); a.talking = o.talking ?? true; a.update(.001); return a; }
  drop(a) { if (!a) return; const i = this.actors.indexOf(a); if (i >= 0) { this.actors.splice(i, 1); a.dispose(); } }
  move(a, x, z, sp = 1.4, anim, stop = 'idle') { if (anim) a.anim = anim; const tk = this.token, run = sp > 2.6; return new Promise((ok, ng) => { let st = 0; this.tasks.push(dt => { if (tk !== this.token) { ng(STOP); return true; } if (!this.actors.includes(a)) { ok(); return true; } const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz), m = sp * dt; const w = Math.atan2(dx, dz); let q = w - a.root.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); if (d > .06) a.root.rotation.y += q * Math.min(1, dt * 8); st -= dt * sp; if (st < 0) { st = run ? 1.1 : .75; if (a.anim == 'shamble' || a.anim == 'reach') sfx.drag(a.pos); else sfx.step({ x: a.pos.x, z: a.pos.z }, this.foot, run); } if (d <= m) { a.pos.x = x; a.pos.z = z; if (stop) a.anim = stop; ok(); return true; } a.pos.x += dx / d * m; a.pos.z += dz / d * m; }); }); }
  // 前後左右の位置（体の向き基準）
  rel(f, s = 0, yaw = this.base) { return { x: this.pos.x - Math.sin(yaw) * f + Math.cos(yaw) * s, z: this.pos.z - Math.cos(yaw) * f - Math.sin(yaw) * s }; }
  put(type, f, s = 0, o = {}) { const p = this.rel(f, s); return this.actor(type, { x: p.x, z: p.z, face: 'me', y: this.pos.y, ...o }); }
  decay(a, v, s = 2) { const b = a.decay; return this.tween(s, k => { a.setDecay(lerp(b, v, k)); if (Math.random() < .5) { const h = a.headWorld(); this.dust.emit(h.x, h.y - .1, h.z, 1, { r: .12, s: .15, up: 0 }); } }); }
  // 灰のように崩れ去る
  async crumble(a, s = 2.2) { sfx.crumble(a.pos, .7, s); const b = a.decay; a.jit = .05; await this.tween(s, k => { a.setDecay(lerp(b, 1, Math.min(1, k * 1.6))); a.U.uGone.value = k * .78; a.sc.scale.y = a.G.k * (1 - k * k * .35); const h = a.headWorld(); for (let i = 0; i < 5; i++) this.dust.emit(a.pos.x, a.pos.y + Math.random() * h.y, a.pos.z, 2, { r: .2, s: .5, up: .3 }); }, 'lin'); this.drop(a); }

  // ---------- 字幕・スマホ・画面 ----------
  // 前の字幕が読み終わる前に、次の字幕で消さない（_rd=読める最低の時刻）。長さに合わせて、出しておく時間も決める
  async say(text, who = '', dur) {
    const e = $('#sub'), len = text.replace(/[…。、！？\s（）]/g, '').length, need = 1.0 + len * .125, at = Math.max(this.time, this._rd || 0), hs = this._hs; this._rd = at + need; if (at > this.time) { await this.wait(at - this.time); if (hs !== this._hs) return; } const n = this._sn = (this._sn || 0) + 1;
    e.className = 'on ' + (who || ''); foldSub(e, text); const d = Math.max(dur || 1.5 + len * .15, need); await this.wait(d); if (n === this._sn) e.className = e.className.replace('on', '');
  }
  hush() { this._sn = (this._sn || 0) + 1; this._hs = (this._hs || 0) + 1; this._rd = 0; $('#sub').className = ''; }
  async phone(from, lines, hold = 2.6) { const e = $('#phone'); sfx.phone({ pan: .3, dist: .4 }); await this.wait(.7); e.querySelector('.from').textContent = from; const b = e.querySelector('.msgs'); b.innerHTML = ''; e.classList.add('on'); for (const l of lines) { await this.wait(.55); const d = document.createElement('div'); d.className = 'm' + (l[0] == '>' ? ' me' : ''); d.textContent = l.replace(/^>/, ''); b.append(d); sfx.glassTap({ pan: .1, dist: .5 }); await this.wait(.55 + l.length * .06); } await this.wait(hold); e.classList.remove('on'); await this.wait(.4); }
  clock(t) { this.now = t; if (this.zone && this.zone.clock) this.zone.clock.set(...t.split(':').map(Number)); const e = $('#clock'); e.textContent = t; e.classList.add('on'); this.after(3.2, () => e.classList.remove('on')); }
  hint(t) { const e = $('#hint'); if (!t) { e.classList.remove('on'); return; } e.textContent = t; e.classList.add('on'); }

  // ---------- 入力 ----------
  input() {
    const hit = k => { if (this._skip && k == 'fwd') { this._skip(); } const q = this._in; if (!q || !q.ok.includes(k)) return; this._in = null; this.ui([]); q.res(k); }; this.hit = hit;
    document.querySelectorAll('[data-k]').forEach(b => { const f = e => { e.preventDefault(); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 140); hit(b.dataset.k); }; b.addEventListener('pointerdown', f); });
    addEventListener('keydown', e => { const k = { ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'fwd', Space: 'fwd', PageUp: 'up', PageDown: 'down' }[e.code]; if (k && !e.repeat) { if (this.running) e.preventDefault(); hit(k); } });
    // 指を滑らせると、少しだけ視線が動く
    let d = null; this.cv.addEventListener('pointerdown', e => d = [e.clientX, e.clientY]); addEventListener('pointermove', e => { if (d) this.pan = [clamp((d[0] - e.clientX) / 160, -1, 1), clamp((d[1] - e.clientY) / -160, -1, 1)]; else if (e.pointerType == 'mouse') this.pan = [e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight]; }); const up = () => { d = null; this.pan = [0, 0]; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  ui(ok, hot) { document.querySelectorAll('[data-k]').forEach(b => { const k = b.dataset.k; b.classList.toggle('ok', ok.includes(k)); b.classList.toggle('hot', hot == k); }); const t = this.look == 'back' ? '前を向く' : '振り返る'; const l = $('[data-k=back] span'); if (l) l.textContent = this.look == 'up' || this.look == 'down' || this.look == 'left' || this.look == 'right' ? 'もどる' : t; }
  key(ok, hot, limit) { const tk = this.token; this.ui(ok, hot); return new Promise((res, ng) => { const me = this._in = { ok, res, ng }; if (limit) this.wait(limit).then(() => { if (this._in === me) { this._in = null; this.ui([]); res(null); } }, () => { }); }); }
  async turn(to, s = .42) { if (this.look == to) return; sfx.turn(); const o = { front: 0, back: PI, left: PI / 2 * .92, right: -PI / 2 * .92 }, a = this.yaw, p = this.pitch; let y = this.base, q = 0; if (to in o) y = this.base + o[to]; else { y = this.base + (this._yl || 0); q = to == 'up' ? 1.02 : -.92; } if (to in o) this._yl = o[to]; this.handT = to == 'down' ? 1 : 0; if (to == 'down') sfx.cloth(); this.look = to; await this.tween(s, k => { this.yaw = lerp(a, y, k); this.pitch = lerp(p, q, k); this.roll = Math.sin(k * PI) * .035; }); this.roll = 0; }

  // 周りを見るあいだの処理。h: { back, front, up, down, left, right } は「見た瞬間」の出来事（1回だけ）
  async looked(k, h) {
    const run = async n => { const f = h[n]; if (!f) return false; h[n] = null; await f(this); return true; };
    if (k == 'back') {
      if (this.look == 'front') { if (h.backPre) { h.backPre(this); h.backPre = null; } else if (!h.back) this.ambientBack(); const w = h.back; await this.turn('back', h.slow || .42); await run('back'); }
      else if (this.look == 'back') { if (h.frontPre) { h.frontPre(this); h.frontPre = null; } await this.turn('front', h.slow || .4); this.clearAmbientBack(); await run('front'); }
      else { this._yl = 0; if (h.frontPre) { h.frontPre(this); h.frontPre = null; } await this.turn('front', .36); await run('front'); }
    } else { await this.turn(k, .4); const did = await run(k); if (!did && k == 'down') { this.lookedDown = 1; } }
  }
  allowed(h, fwd) { const L = this.look, a = ['back']; if (L == 'front') { if (fwd) a.push('fwd'); a.push('up', 'down'); if (h.left) a.push('left'); if (h.right) a.push('right'); } if (L == 'back') a.push('up', 'down'); if (h.no) return a.filter(x => !h.no.includes(x) || (x == 'back' && L != 'front')); return a; }
  // 一歩すすむ。押すまで待ち、その間は自由に見まわせる
  async step(x, z, h = {}) {
    const goal = Math.atan2(-(x - this.pos.x), -(z - this.pos.z)); if (h.face !== false && !h.keep) await this.aim(goal);
    for (; ;) { const k = await this.key(this.allowed(h, true), h.hot, h.limit); if (k == null) { if (h.late) { const f = h.late; h.late = null; h.limit = null; await f(this); } continue; } if (k == 'fwd') break; await this.looked(k, h); if (h.hot == k) h.hot = 'fwd'; }
    await this.walk(x, z, h.sp || (h.run ? 5.2 : 2.5), h); if (h.arrive) await h.arrive(this);
  }
  async aim(y) { let d = y - this.base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < .02) { this.base = y; this.yaw = y; return; } const a = this.base; await this.tween(Math.min(.8, .25 + Math.abs(d) * .3), k => { this.base = this.yaw = a + d * k; }); }
  // 不意打ちの前ぶれ。操作を待たずに歩きだし、目的地へ着く前に終わる（歩みを止めずに、次の出来事へつなぐ）
  async ambush(x, z, { sp = 1.6, cut = .65, lull = .4 } = {}) { this.hint(''); await this.aim(Math.atan2(-(x - this.pos.x), -(z - this.pos.z))); await this.wait(lull); await this.walk(lerp(this.pos.x, x, cut), lerp(this.pos.z, z, cut), sp); }
  async walk(x, z, sp = 2.5, h = {}) { const a = this.pos.clone(), y1 = h.y ?? this.pos.y, L = Math.hypot(x - a.x, z - a.z), run = sp > 4, st = run ? 1.25 : .82; let n = 0; await this.tween(L / sp, k => { this.pos.set(lerp(a.x, x, k), lerp(a.y, y1, k), lerp(a.z, z, k)); const d = k * L; this.bob = -Math.abs(Math.sin(d / st * PI)) * (run ? .055 : .028); this.roll = Math.sin(d / st * PI) * (run ? .012 : .005); if (d / st > n + .5) { n++; sfx.step(null, this.zone && this.zone.wet && (this.pos.z < -22 && this.pos.z > -33 || this.pos.z < -7.5 && this.pos.z > -13.5) ? 'wet' : this.foot, run); if (run && n % 3 == 0) sfx.breath(null, .1); } }, 'lin'); this.bob = 0; this.roll = 0; }
  // 動いてはいけない時間。何か押すと h.fail。押さずにいれば true
  async still(s, h = {}) { this.hint(h.hint || 'うごくな'); await this.wait(1.1); const k = await this.key(['fwd', 'back', 'up', 'down'], null, s); this.hint(''); if (k == null) return true; if (h.fail) await h.fail(k); return false; }
  // くもった鏡に、指で書いたような字が左からうかぶ
  // 物かげへ寄って、しゃがむ。look=見はる向き。もどる時は rise()
  async hide(x, z, look, o = {}) { this.hint(o.hint || 'かくれる'); await this.key(['fwd'], 'fwd', 2.6); this.hint(''); sfx.gasp(null, .25); const e0 = this.eye; this.bg(this.tween(.9, k => { this.eye = lerp(e0, o.eye || .82, k); })); await this.walk(x, z, 3.2); sfx.cloth(); await this.aim(look); sfx.breath(null, .35, 2); this.bg(this.to('vig', this.u.vig.value + .25, .8)); this._hid = 1; }
  async rise() { if (!this._hid) return; this._hid = 0; const e0 = this.eye; sfx.cloth(); this.bg(this.to('vig', Math.max(0, this.u.vig.value - .25), .8)); await this.tween(1, k => { this.eye = lerp(e0, 1.56, k); }); }
  // つかまれて、ふりほどく。押すたびに相手がはなれる。押さなくても、しばらくすれば自分から身をよじって逃れる
  async wrest(type, o = {}) {
    const n = o.n ?? 3, a = await this.faceUp(type, { dist: .46, hold: .5, hit: 'c', decay: .72, quick: .06, ...o, keep: 1 }), yaw = this.yaw, cam = this.cam; let d = .42, aim = .42, sw = 0; const h = V(), on = { v: 1 };
    a.anim = 'reach'; this.handT = .55; a.brain = (a, dt) => { if (!on.v) return; d += (aim - d) * Math.min(1, dt * 9); aim += (.42 - aim) * dt * .5; sw *= 1 - dt * 5; const s = Math.sin(this.time * 9) * .02 + sw * .22; const px = this.pos.x - Math.sin(yaw) * d + Math.cos(yaw) * s, pz = this.pos.z - Math.cos(yaw) * d - Math.sin(yaw) * s; a.root.rotation.set(0, yaw, 0); a.headWorld(h); a.root.position.x += px - h.x; a.root.position.z += pz - h.z; a.root.position.y += (cam.position.y - .02 - h.y) * .5; a.mouth = .6 + .3 * Math.sin(this.time * 15); this.roll = Math.sin(this.time * 7) * .03 + sw * .16; if (Math.random() < .06) this.shake = Math.max(this.shake, .25); };
    sfx.cloth(); for (let i = 0; i < n; i++) { this.hint('ふりほどく'); await this.key(['fwd', 'back', 'left', 'right', 'up', 'down'], i % 2 ? 'right' : 'left', 1.8); this.hint(''); sw = i % 2 ? 1 : -1; aim = .5 + i * .1; sfx.cloth(); sfx.gasp(null, .4); if (i % 2) sfx.growl(a.pos, .6); else sfx.groan(a.pos, .7); this.shake = Math.max(this.shake, .7); await this.wait(.42); }
    on.v = 0; a.brain = null; const p0 = a.pos.clone(), y0 = this.pos.y; sfx.bang(a.pos, .35); this.jolt(.5); this.handT = 1; a.blobOff = 0; a.blob.visible = true; a.anim = 'back'; a.mouth = .5; await this.tween(.55, k => { a.pos.set(p0.x - Math.sin(yaw) * 1.35 * k, lerp(p0.y, y0, Math.min(1, k * 2)), p0.z - Math.cos(yaw) * 1.35 * k); this.roll *= .9; }, 'out');
    this.handT = 0; this.roll = 0; if (o.fall !== 0) { a.anim = 'faceup'; await this.wait(.42); sfx.bang(a.pos, .3); this.shake = Math.max(this.shake, .3); await this.wait(.35); sfx.drag(a.pos); } return a;
  }
  // 振り返ってはいけない一歩。振り返ると、顔がある
  async unseen(x, z, h = {}) {
    await this.aim(Math.atan2(-(x - this.pos.x), -(z - this.pos.z))); sfx.breath(this.rel(-.5, .2), .5, 1); this.hint(h.hint || 'ふりむくな'); const k = await this.key(['fwd', 'back'], null); this.hint('');
    if (k == 'back') { await this.turn('back', .3); const far = h.peek && await h.peek(); if (!far) await this.faceUp(h.type || 'man', { hit: 'c', dist: .42 }); this.u.black.value = 1; await this.wait(far ? .25 : .8); this.look = 'front'; this.yaw = this.base; this._yl = 0; this.u.black.value = 0; }
    await this.walk(x, z, h.sp || 1.5, h); return k == 'fwd';
  }
  // 指定の動きをするまで進めない（要所）
  async must(k, h = {}, hint) { if (hint) this.hint(hint); for (; ;) { const q = await this.key(h.only && this.look != 'down' && this.look != 'up' ? [k] : h.only ? [...new Set([k, 'back'])] : this.allowed(h, false), h.only || this.look == 'front' ? k : 'back'); await this.looked(q, h); if (this.look == k) break; } this.hint(''); this._h = h; }
  async front(h = {}) { if (this.look == 'front') return; if (this._h && this._h.frontPre && !h.frontPre) { h = { ...h, frontPre: this._h.frontPre }; this._h = null; } for (; ;) { const q = await this.key(h.only ? ['back'] : ['back', 'up', 'down'], 'back'); await this.looked(q, h); if (this.look == 'front') break; } }
  // 何もない時の「振り返り」。遠くに誰かが立っていることがある
  ambientBack() { this.clearAmbientBack(); if (this.backDefault) { this.backDefault(this); return; } const d = this.dread; if (this.noAmb || Math.random() > .16 + d * .5) return; const far = lerp(24, 8, clamp(d)) + Math.random() * 7, lane = { corridor: .7, tunnel: .6, street: 2.2, bridge: 3 }[this.zoneName] || (this.indoor ? 0 : 6); if (!lane) return; const p = this.rel(-far, (Math.random() - .5) * 2 * lane); const cast = ['man', 'woman', 'boyA', 'girlB', 'old', 'man2', 'boyB']; this._ab = this.actor(cast[Math.floor(Math.random() * cast.length)], { x: p.x, z: p.z, y: this.pos.y, face: 'me', decay: .5 + Math.random() * .4, anim: Math.random() < .5 ? 'slump' : 'shamble', lid: 1.2 }); if (Math.random() < .5) this.after(.5, () => sfx.groan(p, .35)); }
  clearAmbientBack() { if (this._ab) { this.drop(this._ab); this._ab = null; } }

  // ---------- 怖がらせる道具 ----------
  jolt(v = 1) { this.shake = Math.max(this.shake, v); this.u.ab.value = 2.2 * v * (REDUCED.on ? .3 : 1); this.bg(this.to('ab', 0, .9)); this.u.red.value = .6 * v; this.bg(this.to('red', 0, 1.6)); try { if (navigator.vibrate) navigator.vibrate(REDUCED.on ? 40 : [70, 30, 160]); } catch (e) { } }
  // 顔が目の前に。from: front / below / above / side
  async faceUp(type, o = {}) {
    const { from = 'front', dist = .4, hold = 1.1, hit = 'a', decay = .75, mouth = 1, quick = .13, keep, blood } = o; const yaw = this.yaw, cam = this.cam; const a = this.actor(type, { hi: 1, decay, mouth: mouth * .3, lid: 1.6, anim: o.anim || 'lunge', blood }); const k = CAST[type].h / 1.7; const L = new T.PointLight(o.light || '#ffe9d6', o.li ?? (this.indoor || ['night', 'red'].includes(this.moodName) ? 1.1 : .5), 2.6, 1.6); this.s.add(L);
    const place = (d, dy = 0, sx = 0) => { const p = { x: this.pos.x - Math.sin(yaw) * d + Math.cos(yaw) * sx, z: this.pos.z - Math.cos(yaw) * d - Math.sin(yaw) * sx }; a.root.position.x = p.x; a.root.position.z = p.z; a.root.rotation.y = yaw; a.root.rotation.z = from == 'above' ? PI : 0; a.root.position.y = 0; a.root.updateMatrixWorld(true); const h = a.headWorld(); a.root.position.x += p.x - h.x; a.root.position.z += p.z - h.z; a.root.position.y = cam.position.y - h.y - .01 + dy; L.position.set(this.pos.x + Math.cos(yaw) * .32 - Math.sin(yaw) * .06, cam.position.y + (from == 'below' ? -.35 : .22), this.pos.z - Math.sin(yaw) * .32 - Math.cos(yaw) * .06); };
    a.blob.visible = false; a.blobOff = 1; const jit = REDUCED.on ? .3 : 1; for (let i = 0; i < 8; i++) a.update(.06);
    if (from == 'below') { if (o.slow) { this.bg(this.tween(o.slow, k => { place(dist + .12, lerp(-.72, -.16, k), 0); }, 'lin')); sfx.breath({ x: this.pos.x, z: this.pos.z }, .2, 1); await this.wait(o.slow); } sfx.hit(hit); this.jolt(1); a.mouth = mouth; await this.tween(quick, k => place(lerp(dist + .15, dist, k), lerp(o.slow ? -.16 : -.8, 0, k)), 'out'); }
    else if (from == 'above') { sfx.hit(hit); this.jolt(1); a.mouth = mouth; await this.tween(quick * 1.4, k => place(dist, lerp(.9, 0, k)), 'out'); }
    else if (from == 'side') { sfx.hit(hit); this.jolt(1); a.mouth = mouth; await this.tween(quick * 1.3, k => place(dist, 0, lerp(o.side || .8, 0, k)), 'out'); }
    else { place(dist + (o.lunge ? .9 : 0)); if (o.still) { await this.wait(o.still); } sfx.hit(hit); this.jolt(1); a.mouth = mouth; await this.tween(quick, k => place(lerp(dist + (o.lunge ? .9 : .06), dist, k)), 'out'); }
    const n = V(); await this.tween(hold, k => { place(dist - k * .05 + Math.sin(this.time * 33) * .006 * jit, Math.sin(this.time * 41) * .006 * jit, Math.sin(this.time * 29) * .008 * jit); a.mouth = mouth * (.8 + .2 * Math.sin(this.time * 17)); if (Math.random() < .5) { a.headWorld(n); this.dust.emit(n.x, n.y, n.z, 2, { r: .09, s: .4, up: .1 }); } }, 'lin');
    this.s.remove(L); L.dispose(); if (keep) return a; this.drop(a);
  }
  // 見上げた真上から／見下ろした足もとから
  async above(type, o = {}) { const p = this.pitch; this.bg(this.tween(.2, k => { this.pitch = lerp(p, 0, k); }, 'out')); this.handT = 0; await this.faceUp(type, { from: 'above', hit: 'b', hold: 1.1, ...o }); this.look = 'front'; this.yaw = this.base; }
  async from(type, o = {}) { const p = this.pitch; this.handT = 0; this.bg(this.tween(o.slow || 1.5, k => { this.pitch = lerp(p, -.12, k); })); await this.faceUp(type, { from: 'below', slow: 1.5, hit: 'c', hold: 1.2, light: '#dfe8ff', ...o }); this.pitch = 0; this.look = 'front'; this.yaw = this.base; }
  // 目の前の人間が、急に変わる
  async sudden(a, o = {}) { stopAmbient(); await this.tween(.9, k => { a.headR = [-.75 * k, 0, 0]; a.lid = 1 + k * .4; }); await this.wait(o.wait ?? .7); a.root.visible = false; const d = a.decay; let b = null; if (o.wrest) b = await this.wrest(a.type, { lunge: 1, n: o.wrest }); else await this.faceUp(a.type, { lunge: 1, hit: 'c', quick: .16, hold: 1.0, decay: .72, ...o }); a.root.visible = true; if (b) { a.pos.copy(b.pos); a.root.rotation.y = b.root.rotation.y; this.drop(b); a.setDecay(.72); a.anim = 'faceup'; return; } a.setDecay(Math.max(.72, d)); a.anim = 'slump'; a.mouth = .5; a.headR = [0, 0, 0]; }
  aboutFace() { this.base += PI; this.look = 'front'; this.yaw = this.base; this._yl = 0; }
  // 視界が一瞬とぎれる（記憶の抜け）
  async lapse(s = .5, n = 1) { for (let i = 0; i < n; i++) { this.u.black.value = 1; sfx.heart(.8); await this.wait(s); this.u.black.value = 0; if (i < n - 1) await this.wait(.18); } }
  async blink(shut = .25, hold = .15, op = .5) { await this.to('lid', 1, shut); await this.wait(hold); await this.to('lid', 0, op); }
  // 追いかけられる。逃げきれるが、遅いと肩をつかまれる。つかまれるのは1回だけで、相手はその場に倒れて、もう追ってこない
  // （5周目までは、ふりほどいたと思っている。6周目からは、相手のほうが先に手をはなす）
  async chase(type, pts, o = {}) {
    const { gap = 5, sp = 2.1, decay = .7 } = o; const p = this.rel(-gap); const a = o.actor || this.actor(type, { x: p.x, z: p.z, y: this.pos.y, decay, anim: 'reach', mouth: .5, lid: 1.4, face: 'me' }); let caught = false, grn = 0; const on = { v: true }; a.brain = (a, dt) => { if (!on.v) return; const dx = this.pos.x - a.pos.x, dz = this.pos.z - a.pos.z, d = Math.hypot(dx, dz); a.root.rotation.y = Math.atan2(dx, dz); if (d > .85) { const q = Math.min(sp * (d > 8 ? 1.7 : 1), 9) * dt / d; a.pos.x += dx * q; a.pos.z += dz * q; } grn -= dt; if (grn < 0) { grn = 1.7 + Math.random(); sfx.groan(a.pos, .5); sfx.drag(a.pos); } if (d < 1.0 && !caught) caught = true; };
    let held = 0; heartbeat(118, .4); this.u.vig.value += .15; for (const [x, z, h = {}] of pts) { const H = { run: true, hot: 'fwd', no: ['up', 'down'], limit: .25, ...h }; const goal = Math.atan2(-(x - this.pos.x), -(z - this.pos.z)); await this.aim(goal); for (; ;) { const k = await this.key(this.allowed(H, true), 'fwd', .3); if (caught && this.look == 'front' && !o.safe && !held) { held = 1; on.v = false; await this.grabbed(a, o); continue; } if (k == null) continue; if (k == 'fwd') break; await this.looked(k, H); if (k == 'back' && this.look == 'back' && !H._s && !held) { H._s = 1; sfx.gasp(null, .3); if (a.pos.distanceTo(this.pos) < 1.4) { a.mouth = 1; sfx.hit('b', .7); this.jolt(.7); } } } { const q = h.grab && !held ? .62 : 1; await this.walk(lerp(this.pos.x, x, q), lerp(this.pos.z, z, q), 5.4); } /* つかまれるのは、走っている途中 */ if (h.grab && !held) { held = 1; on.v = false; await this.grabbed(a, o); } } on.v = false; a.brain = null; heartbeat(0); this.u.vig.value -= .15; if (!o.keep) this.drop(a); return a;
  }
  async grabbed(a, o = {}) {
    const L = this.loop || 1, late = L > 5; sfx.hit('b'); sfx.cloth(); this.jolt(1.1); await this.tween(.13, k => { this.pitch = .3 * k; this.roll = .2 * k; }); a.root.visible = false; this.pitch = 0; this.roll = 0; await this.turn('back', .15);
    const b = await this.wrest(a.type, { n: late ? 1 : 3, blood: 1, fall: late ? 0 : 1 }); this.drop(a); this.held = b; this.setHands({ grime: Math.max(this.hu.uGrime.value, .8) }); if (late) { b.anim = 'slump'; await this.wait(1.2); }
    for (const t of o.say || { 1: ['……っ、振り切れた！'], 2: ['噛みつかれるまえに、ふりほどけた！'], 3: ['……っ、振り切れた！', '噛まれてない。……でも、手が、べとべとだ。'], 4: ['あぶなかった。……どこも、噛まれてない。'], 5: ['ふりほどけた。噛まれてない。……うん、噛まれてない。', '手も服も、ひどいにおいだ。'] }[L] || ['……はなした？　むこうから。']) await this.say(t, 'me'); await this.turn('front', .3);
  }

  // ---------- 映画のカメラ ----------
  shot(px, py, pz, tx, ty, tz, o = {}) { const cam = this.cam; const p0 = V(px, py, pz), t0 = V(tx, ty, tz), p1 = o.to ? V(...o.to) : p0, t1 = o.look ? V(...o.look) : t0, dur = o.dur || 1, e = ease[o.ease || 'io']; let k = 0; const up = V(0, 1, 0); if (o.fov) { cam.fov = o.fov * (cam.aspect < 1 ? 1.32 : 1); cam.updateProjectionMatrix(); } this.free = dt => { k = Math.min(1, k + dt / dur); const q = e(k); cam.position.lerpVectors(p0, p1, q); const t = V().lerpVectors(t0, t1, q); if (o.hand) { cam.position.x += Math.sin(this.time * 1.7) * .012 * o.hand; cam.position.y += Math.sin(this.time * 2.3) * .01 * o.hand; } cam.up.set(0, 1, 0); cam.lookAt(t); this.pos.x = cam.position.x; this.pos.z = cam.position.z; this.pos.y = 0; }; this.free(0); return this.wait(o.hold ?? dur); }
  unshot() { this.free = null; this.cam.fov = this.fov0; this.cam.updateProjectionMatrix(); }
  // 遠くに立つ白い人（毎周かならず、どこかに）
  white(x, z, o = {}) { const a = this.actor('mio2', { x, z, face: 'me', y: o.y || 0, anim: 'idle', ...o }); a.white = 1; return a; }
}
export const STOP = { stop: 1 };
export { skyMat, A, sfx, ambient, stopAmbient, heartbeat, monitor, songs, stopSong, T, V, lerp, clamp, PI, CAST };
