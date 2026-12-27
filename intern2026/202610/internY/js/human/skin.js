// ============================================================
//  材質：肌・目・髪・服・口の中。肌／目／服／髪は別々の質感を持ち、感染と汚れは別の入力にする
// ============================================================
import * as T from '../../lib/three.module.js';
export const NOISE = `
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
// 境目。a>b（逆向き）でも必ず同じ結果になる（GLSL の smoothstep は a>=b だと機種しだい）
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float fb(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}`;
// 影の境目に赤みがにじむ、やわらかい光の回りこみ（簡易の皮下散乱）
const LIGHT = (wrap) => T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `float rawNL=dot(geometryNormal,directLight.direction); vec3 wr=${wrap}; vec3 irradiance=clamp((vec3(rawNL)+wr)/((1.+wr)*(1.+wr)),0.,1.)*directLight.color;`).replace(/reflectedLight\.directSpecular \+= irradiance/g, 'reflectedLight.directSpecular += dotNL * directLight.color');
const BUMP = `{ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1); vec3 gr=sign(det)*(dFdx(gB)*r1+dFdy(gB)*r2); gr=gr/max(abs(det),1e-9)*clamp(1.6-length(vViewPosition)*.3,0.,1.); gr*=ss(.10,.45,abs(dot(normal,normalize(vViewPosition)))); float gl=length(gr); gr*=min(1.,.8/max(gl,1e-5)); normal=normalize(normal-gr); }`;
const GONE = `if(uGone>0.){float gn=fb(vO*16.+uSeed); if(gn<uGone*.95) discard; diffuseColor.rgb*=mix(1.,.25,ss(uGone*.95+.1,uGone*.95,gn));}`;
// 文字列の差しかえ。相手が見つからない時（three.js の版が変わった時など）は、だまって崩れずに知らせる
const swap = (src, a, b, key) => { if (!src.includes(a)) throw new Error(`材質 ${key}：差しかえ先がありません ${a}`); return src.replace(a, () => b); };
function inject(mat, key, U, { vert = '', vmain = '', frag = '', body, wrap, after = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); const S = (k, a, b) => { s[k] = swap(s[k], a, b, key); }, F = 'fragmentShader', X = 'vertexShader';
    S(X, '#include <common>', `#include <common>\nvarying vec3 vO;${vert}`); S(X, '#include <begin_vertex>', `#include <begin_vertex>\nvO=position;${vmain}`);
    S(F, '#include <common>', `#include <common>\nvarying vec3 vO;uniform float uSeed,uGone;${frag}\nfloat gB=0.,gR=.8;${NOISE}`);
    S(F, '#include <color_fragment>', `{${body}}\n${GONE}`); S(F, '#include <roughnessmap_fragment>', 'float roughnessFactor=gR;'); S(F, '#include <normal_fragment_maps>', BUMP);
    if (wrap) S(F, '#include <lights_physical_pars_fragment>', LIGHT(wrap));
    // 輪郭の画素で値が面の外まで行きすぎて、白や色つきの点になるのを防ぐ
    const fix = c => c.replace(/(^|[\s;])(?:centroid\s+)?varying (?=(?:vec|float|mat))/g, '$1centroid varying '); s.vertexShader = fix(s.vertexShader); s.fragmentShader = fix(s.fragmentShader); S(F, '#include <opaque_fragment>', `${after}\noutgoingLight=vec3(outgoingLight.r>0.?min(outgoingLight.r,8.):0.,outgoingLight.g>0.?min(outgoingLight.g,8.):0.,outgoingLight.b>0.?min(outgoingLight.b,8.):0.);\n#include <opaque_fragment>`);
  };
  mat.shadowSide = T.BackSide; mat.customProgramCacheKey = () => 'h-' + key; return mat;
}
export const TEX = {};
export async function loadTextures(base = new URL('../../assets/', import.meta.url)) {
  if (TEX.p) return TEX.p; const L = new T.TextureLoader();
  return TEX.p = Promise.all(['head_c', 'head_h', 'head_m', 'skin_c', 'skin_h', 'skin_m'].map(async n => { const t = await L.loadAsync(new URL(n + '.jpg', base).href); t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; TEX[n] = t; }));
}
export function uniforms(c) {
  const v = x => ({ value: x }), col = h => v(new T.Color(h));
  return { uSeed: v(c.seed * .37), uDecay: v(0), uBlood: v(0), uDirt: v(.05), uGone: v(0), uSkin: col(c.skin), uHair: col(c.hc), uIris: col(c.iris), uBeard: v(c.beard ?? 0), uFlush: v(c.flush ?? 1), uLipC: col(c.lip || '#000000'), uLipK: v(c.lipK ?? 0),
    uPal: v(0), uCirc: v(0), uMot: v(0), uVein: v(0), uDry: v(0), uCrumb: v(0), uHaze: v(0), uMess: v(0), uTime: v(0), uMouth: v(new T.Vector3()), uLidY: v(new T.Vector4()), uBrow: v(new T.Vector4(0, 9, 1, 0)), uIr: v(new T.Vector2(.42, .42)), uOpen: v(0), uHandB: v(0), uGrime: v(0), uAsh: v(0), uWr: v(new T.Vector3()), uWx: v(new T.Vector3()) };
}
export function skinMat(U, part) {
  const u = { ...U, tC: { value: TEX[part + '_c'] }, tH: { value: TEX[part + '_h'] }, tM: { value: TEX[part + '_m'] } };
  return inject(new T.MeshStandardMaterial({ metalness: 0 }), 'skin', u, {
    vert: 'attribute float aScalp;varying float vSc;varying vec2 vU;', vmain: 'vSc=aScalp;vU=uv;',
    frag: 'varying vec2 vU;varying float vSc;uniform sampler2D tC,tH,tM;uniform vec3 uSkin,uHair,uMouth,uLipC;uniform vec4 uBrow;uniform float uPal,uCirc,uMot,uVein,uDry,uCrumb,uBlood,uDirt,uBeard,uLipK,uFlush,uHandB,uGrime,uAsh;uniform vec3 uWr,uWx;',
    wrap: 'mix(vec3(.18,.14,.125),vec3(.13,.115,.11),uPal)',
    body: `
      vec3 t=texture2D(tC,vU,1.6).rgb; t*=t; vec3 h=texture2D(tH,vU).rgb,m=texture2D(tM,vU).rgb;   // 色は近似的に線形へ
      vec3 ref=vec3(.80,.605,.485); ref*=ref; vec3 ratio=t/ref; float px=length(fwidth(vO)), near=ss(.0011,.0003,px);   // near: 細かい質感が画素より小さくなったら消す
      // 色むらは「明るさ」と「赤み」に分け、赤みは uFlush で弱める（唇だけは元の色を残す）
      float lip=ss(.70,.52,ratio.g/max(ratio.r,.01)); vec3 gy=vec3(dot(ratio,vec3(.34))); vec3 sk=uSkin*mix(mix(vec3(1.),gy,.55),ratio,clamp(mix(.50*uFlush,.92,lip),0.,1.));
      vec3 q=vO-uMouth; float face=ss(-.06,-.03,q.z)*ss(-.075,-.045,q.y)*ss(.16,.13,q.y), ax=abs(q.x);
      float tz=face*max(ss(.020,.008,ax)*ss(.004,.022,q.y),ss(.050,.025,ax)*ss(.092,.108,q.y)), chk=face*ss(.030,.004,length(vec2(ax-.043,q.y-.034)));   // 鼻すじ・額／ほお
      sk*=1.+chk*uFlush*(1.-uPal)*vec3(.02,-.055,-.04)+tz*vec3(.02,.012,-.01); sk=mix(sk,sk*vec3(1.05,.86,.88),lip*face*(1.-uPal)); { float lk=uLipK*ss(.80,.66,ratio.g/max(ratio.r,.01))*face*(1.-uPal)*ss(.040,.020,length(q.xy*vec2(1.,1.35))); sk=mix(sk,uLipC*(.55+.75*dot(ratio,vec3(.33))),lk); }   // 口もとの色（リップ）
      float lum=dot(sk,vec3(.3,.55,.15)); float bl=fb(vO*26.+uSeed);
      sk=mix(sk,mix(sk,uSkin*.36,.62),m.r*uBeard);
      // 眉の下地：毛のすき間が肌色に抜けないよう、淡い影を敷く（uBrow: 目頭x, 高さy, 太さ, 濃さ）
      { float bu=(ax-uBrow.x)/.0425, ar=sin(min(1.,bu*1.35)*1.5708)*.0034-max(0.,bu-.60)*.017, bh=.0047*sin(min(1.,max(bu,0.)*5.+.35)*1.5708)*(1.-clamp(bu,0.,1.)*.66)*uBrow.z; float bm=ss(1.35,.25,abs(vO.y-uBrow.y-ar)/max(bh,.0008))*ss(-.06,.16,bu)*ss(1.02,.72,bu)*face; sk=mix(sk,mix(uHair,uSkin,.16),bm*uBrow.w); }
      // 感染：血の気 → くま → まだら → 血管 → 乾き → ひび。本人の肌の色みは少し残す
      vec3 pale=mix(vec3(lum)*mix(vec3(1.07,1.0,.92),vec3(.97,1.0,.93),uMot),sk*.92,.16); sk=mix(sk,pale*mix(.98,.84,uMot),uPal*.84);
      sk=mix(sk,sk*vec3(.62,.50,.58),clamp(m.g*uCirc*1.0,0.,1.));
      float mo=ss(.75-uMot*.75,1.20-uMot*.55,m.b*.62+bl*.48); sk=mix(sk,sk*mix(vec3(.58,.54,.62),vec3(.80,.72,.62),ss(.35,.65,vn(vO*30.+uSeed))),mo*uMot*.90); sk=mix(sk,vec3(.150,.112,.118)*(.6+.9*lum),lip*face*uMot*.62); // 唇は血の気が引いて暗く
      sk*=1.-uCrumb*.16; sk*=1.-uMot*.30*face*ss(.030,.006,length(vec2(ax-.047,q.y-.012)*vec2(1.,.75))); // こけたほお
      sk=mix(sk,vec3(.115,.095,.150),min(1.,h.g*1.3)*uVein*.34);
      float gr=ss(.45,.75,fb(vO*55.+3.)); sk*=1.-gr*uDirt*.42*ss(.35,.65,bl);
      // 乾いたひび：ほお・額・あごなどに、少ないまとまりで。目と唇は避ける
      float cr=0.,dr=0.; if(uCrumb>.001){ float reg=ss(.56-uCrumb*.12,.72-uCrumb*.12,vn(vO*27.+uSeed*2.)*.75+bl*.25)*(1.-lip)*(1.-ss(.25,.6,m.g)); vec3 w=vO*vec3(105.,80.,105.)+(vn(vO*230.+uSeed)-.5)*.55; float a=abs(vn(w)*2.-1.), b2=abs(vn(w*2.1+9.)*2.-1.), gap=ss(.38,.60,vn(vO*95.+4.)); cr=max(ss(.11,.01,a),ss(.12,.02,b2)*.7*near)*gap*reg*uCrumb; dr=reg*uCrumb; }
      { float fk=ss(.42,.66,vn(vO*190.+uSeed)*.6+vn(vO*88.)*.4); sk*=1.+uDry*near*(fk-.45)*.20; sk=mix(sk,sk*mix(vec3(.80,.76,.74),vec3(1.16,1.12,1.04),fk)+vec3(.006,.005,.004),dr*.75); } sk=mix(sk,vec3(.120,.085,.074)*(.7+.6*lum),cr*.55);
      gB=(h.r-.5)*.00019*(1.+uDry*.9)*near-cr*.00018+dr*(vn(vO*150.)-.5)*.00016*near-h.g*uVein*-.00012;
      gR=mix(.64,.50,tz); gR=mix(gR,.46,lip*face)+.10*(.5-h.r); gR=mix(gR,.80,uDry*.85); 
      // 血：口のまわりから首へ
      vec3 bq=q*vec3(17.,9.,9.); float fl=fb(vec3(vO.x*62.,vO.y*13.,2.)+uSeed); float b=ss(1.25,.25,length(bq+vec3(0.,.55,0.))+(fl-.5)*1.5); b*=ss(.0,.35,uBlood);
      sk=mix(sk,mix(vec3(.105,.010,.008),vec3(.045,.007,.006),fl),b*min(uBlood,1.)*.93); gR=mix(gR,.38,b*uBlood);
      // 血：自分の手。指先ほど濃く、手首へ向かって流れる（uHandB は一人称の手だけ）
      if(uHandB>.001){ float hl=dot(vec3(abs(vO.x),vO.yz)-uWr,uWx)/.17; float hn=fb(vO*34.+uSeed)*.65+fb(vO*95.+7.)*.35; float hb=ss(.0,.16,hl*.62+hn-1.06+uHandB*.52); sk=mix(sk,mix(vec3(.150,.013,.010),vec3(.050,.008,.007),hn),hb*.92); gR=mix(gR,.34,hb); }
      // 灰になって残った手：手首のところで、もろもろに欠けている
      if(uAsh>0.){ float al=dot(vec3(abs(vO.x),vO.yz)-uWr,uWx), an=fb(vO*60.+uSeed)*.6+fb(vO*170.)*.4, ae=al-.012-(an-.5)*.13; if(ae<0.) discard; float cr=ss(.10,.0,abs(fb(vO*48.+7.)-.5)); sk=mix(sk,vec3(.235,.225,.212)*(.70+.6*an),uAsh); sk*=mix(1.,.62,cr*uAsh); sk*=mix(.35,1.,ss(0.,.022,ae)); gR=.95; }
      // もみ合った時の汚れ：黒ずんだ血と灰。しわや指のあいだに残る（一人称の手だけ）
      if(uGrime>.001){ float gl=dot(vec3(abs(vO.x),vO.yz)-uWr,uWx)/.17; float gn=fb(vO*30.+uSeed+5.)*.62+fb(vO*92.+2.)*.38; float gk=ss(.0,.16,gn-.80+uGrime*.50+.10*gl); float wt=vn(vO*46.+3.); sk*=1.-min(1.,uGrime*1.2)*vec3(.30,.38,.42); sk=mix(sk,mix(vec3(.082,.020,.013),vec3(.020,.014,.011),ss(.30,.62,wt)),gk*.93); gR=mix(gR,mix(.36,.75,ss(.3,.7,wt)),gk); }
      // 頭皮：生え際は短い毛がまばらに始まるように、縦に長い粒でぼかす
      float sc=ss(.18,.86,vSc+(vn(vec3(vO.x*520.,vO.y*150.,vO.z*300.))-.5)*.62*ss(.0,.2,vSc)); sk=mix(sk,uHair*.8+uSkin*.004,sc*.985); gR=mix(gR,.85,sc);
      diffuseColor.rgb=sk;`,
    after: 'outgoingLight*=mix(1.,.97,uDry);'
  });
}
// 眼球。角膜のふくらみ・虹彩の奥行き・白目の血管・まぶたの影。濁っても虹彩と瞳孔の形は残る
export function eyeMat(U, side) {
  return inject(new T.MeshStandardMaterial({ metalness: 0 }), 'eye', { ...U, uR: { value: 1 }, uSide: { value: side }, uEyeQ: { value: new T.Vector4() } }, {
    vert: 'varying vec3 vV;', vmain: 'vV=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;',
    frag: 'varying vec3 vV;uniform vec3 uIris;uniform vec2 uIr;uniform float uHaze,uPal,uR,uSide,uDecay;',
    body: `
      vec3 d=normalize(vO); vec3 v=normalize(vV); float ir=uSide<.5?uIr.x:uIr.y; // 虹彩の半径（眼球半径に対する比。実寸から決める）
      vec3 rf=refract(-v,normalize(mix(vec3(0.,0.,1.),d,.75)),1./1.33); vec3 p=vO/uR; float dep=max(p.z-.80,0.); vec2 q=p.xy+rf.xy/max(-rf.z,.3)*dep*.9; if(d.z<.2) q=p.xy*1.4;
      float r=length(q)/ir, a=atan(q.y,q.x);
      float ve=1.-abs(vn(vec3(p.xy*5.5+vn(p*4.)*1.5,uSeed+uSide*3.))*2.-1.); ve=pow(ve,14.)*ss(1.1,2.0,length(p.xy)/ir);
      vec3 w=vec3(.655,.615,.58)*(.94+.08*vn(p*3.)); w=mix(w,w*vec3(.96,.80,.76),ss(1.2,2.1,length(p.xy)/ir)*.7); w=mix(w,vec3(.58,.13,.10),ve*(.28+uPal*.55));
      w=mix(w,vec3(.43,.425,.40),uHaze*.70);
      float fi=vn(vec3(a*14.,r*2.,1.+uSide))*.55+vn(vec3(a*34.,r*3.,4.))*.45; vec3 i=uIris*(.42+1.15*fi)*mix(1.5,.75,ss(.35,.95,r)); i+=uIris*.7*ss(.50,.42,r)*fi; i*=ss(1.02,.80,r)*.88+.12;
      float pu=ss(.395,.345,r); i=mix(i,vec3(.004),pu);
      vec3 mil=mix(vec3(.40,.42,.42),vec3(.27,.29,.30),fi*.6+ss(.6,.95,r)*.4); mil=mix(mil,vec3(.075,.08,.088),pu*.92); i=mix(i,mil,uHaze*.70);
      vec3 c=mix(w,i,ss(1.05,.93,r)*step(.2,d.z)); 
      diffuseColor.rgb=c; gB=0.; gR=mix(.14,.32,uHaze);`,
    // 目に映りこむ窓のあかり（表面が濁ると、にじんで弱くなる）
    after: `{ vec3 rr=reflect(-normalize(vViewPosition),normal); vec2 k=rr.xy-vec2(-.34,.50); float sf=mix(.05,.30,uHaze); float w=ss(.17+sf,.17-sf*.5,abs(k.x))*ss(.20+sf,.20-sf*.5,abs(k.y)); outgoingLight+=irradiance*w*mix(.22,.04,uHaze); outgoingLight*=mix(.42,1.,ss(.30,.02,vO.y-.02)); }`
  });
}
// 感染による乱れと、わずかな揺れ。髪そのものと影で同じ式を使う
const MESS = `{ float k=aH.x*aH.x; vec3 rn=vec3(fract(aH.y*17.3),fract(aH.y*41.7),fract(aH.y*73.1))-.5; transformed+=(rn*vec3(.034,.018,.034)*(aH.y>.72?1.35:.5)+vec3(0.,-.008,.0))*k*uMess; transformed.xz+=vec2(sin(uTime*1.3+aH.y*20.),cos(uTime*1.1+aH.y*31.))*.0010*k; }`;
export function hairMat(U, map) {
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0, alphaTest: .5 });
  return inject(m, 'hair', { ...U, tS: { value: map } }, {
    vert: 'attribute vec4 aH;attribute vec3 aT;varying vec2 vU;varying vec4 vH;varying vec3 vT;uniform float uMess,uTime;',
    vmain: `vU=uv;vH=aH; ${MESS} vT=normalize(normalMatrix*aT);`,
    frag: 'varying vec2 vU;varying vec4 vH;varying vec3 vT;uniform sampler2D tS;uniform vec3 uHair;uniform float uMess,uDry;',
    body: `vec4 s=texture2D(tS,vU); float lod=max(0.,log2(max(length(dFdx(vU)),length(dFdy(vU)))*512.)); diffuseColor.a=clamp((s.a*(1.+lod*.30)-.5)/max(fwidth(s.a),.12)+.5,0.,1.)*vH.w; if(diffuseColor.a<.02) discard;
      diffuseColor.rgb=(uHair*2.0+.006)*(.45+1.0*s.r)*(.86+.28*fract(vH.y*7.7))*mix(.34,1.,vH.z); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+vec3(.010,.009,.008),uDry*.6*s.g); gR=mix(.58,.78,uDry); gB=0.;`,
    // 髪の束に沿った帯状のつや（Kajiya-Kay を簡略化）
    after: `{ vec3 tt=normalize(vT+normal*(texture2D(tS,vU).g-.5)*.35); vec3 vd=normalize(vViewPosition); vec3 acc=vec3(0.);
      #if NUM_DIR_LIGHTS > 0
      { vec3 l=directionalLights[0].direction; vec3 hv=normalize(l+vd); float th=dot(tt,hv); float s1=pow(max(1.-th*th,0.),70.)*.55; acc+=directionalLights[0].color*s1*max(dot(normal,l)*.7+.3,0.); }
      #endif
      vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 hv2=normalize(up+vd); float t2=dot(tt,hv2); acc+=ambientLightColor*.0+irradiance*.16*pow(max(1.-t2*t2,0.),30.)*max(dot(normal,up)*.6+.4,0.);
      outgoingLight+=acc*(uHair*1.3+.016)*mix(1.,.30,uDry)*vH.z*vH.z*(.35+.9*fract(vH.y*13.3))*.85; }`
  });
}
// 髪の影：すき間を通る光を残し、顔に濃い影を落としすぎない
export function hairDepth(U, map) { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { tS: { value: map }, uMess: U.uMess, uTime: U.uTime }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aH;uniform float uMess,uTime;varying vec2 vU;varying float vI;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvU=uv;vI=aH.y;${MESS}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tS;varying vec2 vU;varying float vI;').replace('#include <map_fragment>', 'if(texture2D(tS,vU).a<.5||vU.y<.16||fract(vI*37.)>.5) discard;'); }; m.customProgramCacheKey = () => 'h-hd'; return m; }
// 服。色の境目（襟・切り替え・裾・脇線）は素立ちの座標で決め、感染では色を変えない。汚れと血は別の入力
export function clothMat(U, w) {
  const C = h => ({ value: new T.Color(h) });
  return inject(new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0 }), 'cloth', { ...U, cTop: C(w.color), cTrim: C(w.trim || w.color), uKind: { value: w.kind || 0 }, uTrimW: { value: w.trimW ?? 1 }, uWov: { value: w.weave ?? 1 }, uInner: { value: w.inner || 0 } }, {
    vert: 'attribute vec4 aCl;attribute vec4 aFd;varying vec4 vC,vF;', vmain: 'vC=aCl;vF=aFd;',
    frag: 'varying vec4 vC,vF;uniform vec3 cTop,cTrim;uniform float uKind,uBlood,uDirt,uTrimW,uWov;',
    // vC: x=襟からの距離 y=裾からの距離 z=ラグラン線/脇線からの距離 w=部位  vF: xy=布目の座標 z=しわの強さ w=遮蔽
    body: `
      vec3 c=cTop; float trim=0.,ridge=0.,rib=0.;
      float ed=max(.0011,.6*length(fwidth(vO)));
      if(uKind<.5){ float col=ss(.0230+ed,.0230-ed,vC.x); trim=col; rib=col; float rg=ss(.0032+ed,.0032-ed,abs(vC.z)); trim=max(trim,rg*uTrimW); ridge+=rg*uTrimW*.0006; float sl=ss(.013+ed,.013-ed,vC.y)*step(.5,vC.w); trim=max(trim,sl*uTrimW);
        ridge+=-.0005*ss(.0018,.0,abs(vC.x-.0240)); float hs=min(abs(vC.y-.020),1.); ridge+=-.0004*ss(.0014,.0,hs); }
      else if(uKind<1.5){ float st=ss(.0085+ed,.0085-ed,abs(vC.z)); trim=st*uTrimW; ridge+=st*.0004*uTrimW; rib=ss(.032+ed,.032-ed,vC.x)*.6; ridge+=-.0004*ss(.0014,.0,abs(vC.y-.018)); }
      else if(uKind<2.5){ float so=ss(.0195,.0180,vO.y); trim=so; ridge+=-.0008*ss(.0016,.0,abs(vO.y-.0190)); ridge+=.0009*ss(.45,.55,sin(vF.y*620.)*.5+.5)*ss(.022,.018,abs(vC.z))*step(.035,vO.y); }
      else { float pl=abs(vC.z); ridge+=-.0007*ss(.0016,.0,abs(pl-.013)); vec2 bp=vec2(vC.z,fract(vO.y/.092)*.092-.046); float bt=ss(.0062,.0054,length(bp))*uTrimW; trim=bt; ridge+=bt*.0012; rib=ss(.022+ed,.022-ed,vC.x)*.5; ridge+=-.0005*ss(.0014,.0,abs(vC.y-.024)); }
      c=mix(cTop,cTrim,trim);
      // しわ：布目に沿ったゆるい折れ＋細かい波
      float n1=vn(vec3(vF.x*8.+vn(vO*6.+uSeed)*1.4,vF.y*3.1,uSeed)), n2=vn(vec3(vF.x*19.-vF.y*5.,vF.y*8.,uSeed+4.)); float f1=ss(.15,.85,n1), f2=ss(.1,.9,n2);
      float wr=(f1*.0048+f2*.0020)*vF.z*(1.-rib*.8);   // 大きい折れは cloth.js の形で作る
      float px=length(fwidth(vF.xy)); float wv=(sin(vF.x*5200.)*sin(vF.y*5200.))*ss(.0009,.0002,px)*uWov; float rb=sin(vF.x*2600.)*rib*ss(.0014,.0004,px);
      gB=wr+ridge+wv*.00006+rb*.00035; float nn=fb(vO*21.+uSeed); float gn=vn(vO*vec3(900.,420.,900.)); c*=.90+.10*nn+.03*wv+.10*(gn-.3)*ss(.0016,.0004,px); c*=mix(.965,1.015,f1);
      // 汚れ：床や壁に触れやすい所（ひざ・ひじ・裾・肩先・袖口）を中心に、人ごとに違う場所へ。素立ちの座標なので、動いてもずれない
      float dn=fb(vO*vec3(13.,9.,13.)+uSeed*3.), dz=0.; if(uDirt>.06){ vec3 sd=fract(vec3(uSeed*1.7,uSeed*2.9,uSeed*4.3)); float sx=sign(vO.x);
        if(uKind>.5&&uKind<1.5) dz=max(ss(.10,.01,length((vO-vec3(sx*.10,.47+sd.x*.03,.05))*vec3(.9,.8,.5)))*(sx>0.?1.:.35+.6*sd.y),ss(.10,.0,vC.y)*.85);
        else if(uKind>1.5&&uKind<2.5) dz=.7; else dz=max(max(ss(.09,.01,length((vO-vec3((sd.x-.5)*.22,1.02+sd.y*.16,vO.z))*vec3(1.,.7,1.)))*step(.5,sd.z+step(0.,vO.z)*.3),ss(.09,.0,vC.y)*.75),ss(.07,.0,length(vO.xy-vec2((sd.y>.5?1.:-1.)*.20,1.40-sd.z*.05)))*.9)*(vC.w>.5?.8:1.);
        dz=max(dz,ss(.66,.80,dn)*.35); }
      float di=ss(.98-uDirt*.42,1.30-uDirt*.30,dz*.85+dn*.62+nn*.12)*ss(.05,.35,uDirt); c=mix(c,c*mix(vec3(.72,.64,.52),vec3(.86,.80,.70),nn)+vec3(.006,.005,.003),di*.9); c*=1.-uDirt*.07;
      float bb=ss(.74-uBlood*.10,.84-uBlood*.09,fb(vO*8.5+21.+uSeed)+max(0.,(vO.y-1.05))*.35*step(uKind,.5)); c=mix(c,mix(vec3(.10,.011,.008),vec3(.042,.008,.007),nn),bb*min(uBlood,1.)*.9*step(uKind,1.5));
      gR=mix(.90,.78,bb*uBlood); if(uKind>1.5&&uKind<2.5) gR=.62; c*=mix(.45,1.,vF.w); diffuseColor.rgb=c;`
  });
}
export function lashMat(U) {
  return inject(new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0, alphaTest: .4 }), 'lash', U, { vert: 'attribute float aL;varying float vL;varying vec2 vU;', vmain: 'vL=aL;vU=uv;', frag: 'varying float vL;varying vec2 vU;uniform vec4 uBrow;',
    body: `float low=ss(-.0005,-.0025,vO.y-uBrow.y+.0178); float s=vU.x*1050.+vL*.6*sin(vU.x*300.), id=floor(s), f=abs(fract(s)-.5)*2.; float rl=fract(sin(id*12.98)*437.5); float len=(.55+.45*rl)*mix(1.,.55,low); float w=mix(.95,rl>.45?.55:0.,low)*(1.-ss(.0,len,vL)); float aa=fwidth(s)*2.; float al=ss(w+aa,w-aa*.2,f)*step(vL,len); al=mix(al,w*.75,ss(.5,1.4,aa)); diffuseColor.a=al; if(al<.4) discard; diffuseColor.rgb=vec3(.012,.009,.008); gR=.8;` });
}
export function plainMat(U, key = 'plain') {
  return inject(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, side: T.DoubleSide }), key, U, { frag: 'uniform float uPal,uMot,uOpen;', body: `diffuseColor.rgb*=vColor.rgb; gR=.34; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.58,.45),uMot); diffuseColor.rgb*=(.8+.3*vn(vO*260.))*mix(.06,1.,ss(.02,.20,uOpen));` });
}
