// ============================================================
//  空：シェーダーで描く大きな球（青空のグラデーション・太陽と光の輪・流れる雲・星・オーロラ）
//  章・野営地・演出で使い回す。カメラについて動くので、どこまで行っても空は遠くにある
// ============================================================
import { THREE } from './core.js?v=20';

const vert = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const frag = `
uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor;
uniform float sunSize; uniform float clouds; uniform vec3 cloudColor; uniform float time; uniform float stars; uniform float aurora;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0 ? mix(horizon, top, pow(h, 0.55)) : mix(horizon, bottom, pow(min(1.0, -h * 3.0), 0.6));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunColor * (pow(s, 6.0) * 0.25 + pow(s, 60.0) * 0.5);
  col += sunColor * smoothstep(1.0 - sunSize, 1.0 - sunSize * 0.6, s) * 2.0;
  if (clouds > 0.0 && h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.012, time * 0.004);
    float n = fbm(uv);
    float c = smoothstep(0.48, 0.78, n) * clouds * smoothstep(0.0, 0.18, h);
    vec3 cc = cloudColor * (0.82 + 0.18 * fbm(uv * 2.0 + 3.0)) + sunColor * pow(s, 4.0) * 0.35;
    col = mix(col, cc, c);
  }
  if (stars > 0.0 && h > 0.0) {
    vec2 g = floor(d.xz / (h + 0.4) * 180.0);
    float st = step(0.996, hash(g)) * stars * smoothstep(0.05, 0.3, h);
    col += vec3(st);
  }
  if (aurora > 0.0 && h > 0.0) {
    float band = sin(d.x * 6.0 + time * 0.15 + sin(d.z * 4.0 + time * 0.1) * 1.5) * 0.5 + 0.5;
    float a = smoothstep(0.15, 0.4, h) * (1.0 - smoothstep(0.5, 0.9, h)) * pow(band, 4.0) * aurora;
    col += mix(vec3(0.3, 1.0, 0.7), vec3(0.8, 0.3, 1.0), d.z * 0.5 + 0.5) * a * 0.6;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const C = c => new THREE.Color(c);

// opts: { top, horizon, bottom, sun (色), sunDir:[x,y,z], sunSize, clouds (0〜1), cloudColor, stars, aurora }
export function createSky(opts = {}) {
  const u = {
    top: { value: C(opts.top ?? 0x4f8fdc) }, horizon: { value: C(opts.horizon ?? 0xd8ecf8) }, bottom: { value: C(opts.bottom ?? 0x9ab0a0) },
    sunDir: { value: new THREE.Vector3(...(opts.sunDir || [-0.5, 0.45, -0.6])).normalize() }, sunColor: { value: C(opts.sun ?? 0xfff0c8) },
    sunSize: { value: opts.sunSize ?? 0.0012 }, clouds: { value: opts.clouds ?? 0.6 }, cloudColor: { value: C(opts.cloudColor ?? 0xffffff) },
    time: { value: 0 }, stars: { value: opts.stars ?? 0 }, aurora: { value: opts.aurora ?? 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return {
    mesh, u,
    update(cam, t) { mesh.position.copy(cam.position); u.time.value = t; },
    set(o) { for (const k in o) { if (!u[k]) continue; if (u[k].value.isColor) u[k].value.set(o[k]); else if (u[k].value.isVector3) u[k].value.set(...o[k]).normalize(); else u[k].value = o[k]; } },
    dispose() { mesh.geometry.dispose(); mat.dispose(); },
  };
}
