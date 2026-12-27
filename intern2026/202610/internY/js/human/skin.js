// ============================================================
//  材質：肌・目・髪・服・口の中。肌／目／服／髪は別々の質感を持ち、感染と汚れは別の入力にする
// ============================================================
import * as T from '../../lib/three.module.js';
export const NOISE = `
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}`;
// 影の境目に赤みがにじむ、やわらかい光の回りこみ（簡易の皮下散乱）
const LIGHT = (wrap) => T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `float rawNL=dot(geometryNormal,directLight.direction); vec3 wr=${wrap}; vec3 irradiance=clamp((vec3(rawNL)+wr)/((1.+wr)*(1.+wr)),0.,1.)*directLight.color;`).replace(/reflectedLight\.directSpecular \+= irradiance/g, 'reflectedLight.directSpecular += dotNL * directLight.color');
const BUMP = `{ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1); vec3 gr=sign(det)*(dFdx(gB)*r1+dFdy(gB)*r2); gr=gr/max(abs(det),1e-9)*clamp(1.6-length(vViewPosition)*.3,0.,1.); gr*=smoothstep(.10,.45,abs(dot(normal,normalize(vViewPosition)))); float gl=length(gr); gr*=min(1.,.8/max(gl,1e-5)); normal=normalize(normal-gr); }`;
const GONE = `if(uGone>0.){float gn=fb(vO*16.+uSeed); if(gn<uGone*.95) discard; diffuseColor.rgb*=mix(1.,.25,smoothstep(uGone*.95+.1,uGone*.95,gn));}`;
function inject(mat, key, U, { vert = '', vmain = '', frag = '', body, wrap, after = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;${vert}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=position;${vmain}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;uniform float uSeed,uGone;${frag}\nfloat gB=0.,gR=.8;${NOISE}`)
      .replace('#include <color_fragment>', `{${body}}\n${GONE}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', BUMP);
    if (wrap) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', LIGHT(wrap));
    // 輪郭の画素で値が面の外まで行きすぎて、白や色つきの点になるのを防ぐ
    const fix = c => c.replace(/(^|[\s;])(?:centroid\s+)?varying (?=(?:vec|float|mat))/g, '$1centroid varying '); s.vertexShader = fix(s.vertexShader); s.fragmentShader = fix(s.fragmentShader).replace('#include <opaque_fragment>', 'outgoingLight=vec3(outgoingLight.r>0.?min(outgoingLight.r,8.):0.,outgoingLight.g>0.?min(outgoingLight.g,8.):0.,outgoingLight.b>0.?min(outgoingLight.b,8.):0.);\n#include <opaque_fragment>');
    if (after) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', after + '\n#include <opaque_fragment>');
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
  return { uSeed: v(c.seed * .37), uDecay: v(0), uBlood: v(0), uDirt: v(.05), uGone: v(0), uSkin: col(c.skin), uHair: col(c.hc), uIris: col(c.iris), uBeard: v(c.beard ?? 0), uFlush: v(c.flush ?? 1),
    uPal: v(0), uCirc: v(0), uMot: v(0), uVein: v(0), uDry: v(0), uCrumb: v(0), uHaze: v(0), uMess: v(0), uTime: v(0), uMouth: v(new T.Vector3()), uLidY: v(new T.Vector4()), uShave: v(0), uOpen: v(0), uHandB: v(0), uWr: v(new T.Vector3()), uWx: v(new T.Vector3()) };
}
export function skinMat(U, part) {
  const u = { ...U, tC: { value: TEX[part + '_c'] }, tH: { value: TEX[part + '_h'] }, tM: { value: TEX[part + '_m'] } };
  return inject(new T.MeshStandardMaterial({ metalness: 0 }), 'skin', u, {
    vert: 'attribute float aScalp;varying float vSc;varying vec2 vU;', vmain: 'vSc=aScalp;vU=uv;',
    frag: 'varying vec2 vU;varying float vSc;uniform sampler2D tC,tH,tM;uniform vec3 uSkin,uHair,uMouth;uniform float uPal,uCirc,uMot,uVein,uDry,uCrumb,uBlood,uDirt,uBeard,uFlush,uHandB;uniform vec3 uWr,uWx;',
    wrap: 'mix(vec3(.20,.095,.07),vec3(.10,.09,.085),uPal)',
    body: `
      vec3 t=texture2D(tC,vU).rgb; t*=t; vec3 h=texture2D(tH,vU).rgb,m=texture2D(tM,vU).rgb;   // 色は近似的に線形へ
      vec3 ref=vec3(.80,.605,.485); ref*=ref; vec3 ratio=t/ref; vec3 sk=uSkin*mix(vec3(dot(ratio,vec3(.34))),ratio,.85);
      float lum=dot(sk,vec3(.3,.55,.15)); float bl=fb(vO*26.+uSeed);
      sk=mix(sk,mix(sk,uSkin*.36,.62),m.r*uBeard);
      // 感染：血の気 → くま → まだら → 血管 → 乾き → はがれ
      vec3 pale=vec3(lum)*mix(vec3(1.06,1.0,.93),vec3(.96,1.0,.95),uMot); sk=mix(sk,pale*mix(1.,.82,uMot),uPal*.78);
      sk=mix(sk,sk*vec3(.60,.46,.53),clamp(m.g*uCirc*1.05,0.,1.));
      float mo=smoothstep(.75-uMot*.75,1.15-uMot*.6,m.b*.75+bl*.35); sk=mix(sk,sk*mix(vec3(.62,.60,.62),vec3(.80,.72,.62),smoothstep(.4,.6,vn(vO*30.+uSeed))),mo*uMot*.72);
      sk=mix(sk,vec3(.105,.080,.135),min(1.,h.g*1.5)*uVein*.62);
      float gr=smoothstep(.45,.75,fb(vO*55.+3.)); sk*=1.-gr*uDirt*.42*smoothstep(.35,.65,bl);
      float th=.82-uCrumb*.19; float pe=smoothstep(th,th+.06,h.b), rim=smoothstep(th-.07,th,h.b)*(1.-pe);
      sk=mix(sk,vec3(.42,.37,.31),rim*uCrumb*.55); sk=mix(sk,mix(vec3(.13,.040,.034),vec3(.060,.028,.026),bl),pe*uCrumb*.92);
      gB=(h.r-.5)*.00036*(1.+uDry*1.2)-pe*uCrumb*.0006+rim*uCrumb*.0003-h.g*uVein*-.00025;
      gR=mix(.50+.13*(1.-h.r),.80,uDry*.85); gR=mix(gR,.62,pe*uCrumb);
      // 血：口のまわりから首へ
      vec3 q=(vO-uMouth)*vec3(17.,9.,9.); float fl=fb(vec3(vO.x*62.,vO.y*13.,2.)+uSeed); float b=smoothstep(1.25,.25,length(q+vec3(0.,.55,0.))+(fl-.5)*1.5); b*=smoothstep(.0,.35,uBlood);
      sk=mix(sk,mix(vec3(.105,.010,.008),vec3(.045,.007,.006),fl),b*min(uBlood,1.)*.93); gR=mix(gR,.38,b*uBlood);
      // 血：自分の手。指先ほど濃く、手首へ向かって流れる（uHandB は一人称の手だけ）
      if(uHandB>.001){ float hl=dot(vec3(abs(vO.x),vO.yz)-uWr,uWx)/.17; float hn=fb(vO*34.+uSeed)*.65+fb(vO*95.+7.)*.35; float hb=smoothstep(.0,.16,hl*.62+hn-1.06+uHandB*.52); sk=mix(sk,mix(vec3(.150,.013,.010),vec3(.050,.008,.007),hn),hb*.92); gR=mix(gR,.34,hb); }
      // 頭皮：生え際をなじませる
      float sc=smoothstep(.25,.75,vSc+(vn(vec3(vO.xy*420.,vO.z*180.))-.5)*.5); sk=mix(sk,uHair*.55,sc*.94); gR=mix(gR,.8,sc);
      diffuseColor.rgb=sk;`,
    after: 'outgoingLight*=mix(1.,.97,uDry);'
  });
}
// 眼球。角膜のふくらみ・虹彩の奥行き・白目の血管・まぶたの影。濁っても虹彩と瞳孔の形は残る
export function eyeMat(U, side) {
  return inject(new T.MeshStandardMaterial({ metalness: 0 }), 'eye', { ...U, uR: { value: 1 }, uSide: { value: side }, uEyeQ: { value: new T.Vector4() } }, {
    vert: 'varying vec3 vV;', vmain: 'vV=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;',
    frag: 'varying vec3 vV;uniform vec3 uIris;uniform float uHaze,uPal,uR,uSide,uDecay;',
    body: `
      vec3 d=normalize(vO); vec3 v=normalize(vV); float ir=.47; // 虹彩の半径（眼球半径に対する比）
      vec3 rf=refract(-v,normalize(mix(vec3(0.,0.,1.),d,.75)),1./1.33); vec3 p=vO/uR; float dep=max(p.z-.80,0.); vec2 q=p.xy+rf.xy/max(-rf.z,.3)*dep*.9; if(d.z<.2) q=p.xy*1.4;
      float r=length(q)/ir, a=atan(q.y,q.x);
      float ve=1.-abs(vn(vec3(p.xy*5.5+vn(p*4.)*1.5,uSeed+uSide*3.))*2.-1.); ve=pow(ve,14.)*smoothstep(1.1,2.0,length(p.xy)/ir);
      vec3 w=vec3(.70,.665,.63)*(.94+.08*vn(p*3.)); w=mix(w,w*vec3(.96,.80,.76),smoothstep(1.2,2.1,length(p.xy)/ir)*.7); w=mix(w,vec3(.58,.13,.10),ve*(.28+uPal*.55));
      w=mix(w,vec3(.47,.475,.46),uHaze*.75);
      float fi=vn(vec3(a*14.,r*2.,1.+uSide))*.55+vn(vec3(a*34.,r*3.,4.))*.45; vec3 i=uIris*(.42+1.15*fi)*mix(1.5,.75,smoothstep(.35,.95,r)); i+=uIris*.7*smoothstep(.50,.42,r)*fi; i*=smoothstep(1.02,.80,r)*.88+.12;
      float pu=smoothstep(.395,.345,r); i=mix(i,vec3(.004),pu);
      vec3 mil=mix(vec3(.40,.42,.42),vec3(.27,.29,.30),fi*.6+smoothstep(.6,.95,r)*.4); mil=mix(mil,vec3(.13,.14,.15),pu*.85); i=mix(i,mil,uHaze*.86);
      vec3 c=mix(w,i,smoothstep(1.05,.93,r)*step(.2,d.z)); 
      diffuseColor.rgb=c; gB=0.; gR=mix(.10,.24,uHaze);`,
    // 目に映りこむ窓のあかり（表面が濁ると、にじんで弱くなる）
    after: `{ vec3 rr=reflect(-normalize(vViewPosition),normal); vec2 k=rr.xy-vec2(-.34,.50); float sf=mix(.05,.30,uHaze); float w=smoothstep(.17+sf,.17-sf*.5,abs(k.x))*smoothstep(.20+sf,.20-sf*.5,abs(k.y)); outgoingLight+=irradiance*w*mix(.34,.07,uHaze); outgoingLight*=mix(.62,1.,smoothstep(.62,.10,vO.y)); }`
  });
}
export function hairMat(U, map) {
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0, alphaTest: .5 });
  return inject(m, 'hair', { ...U, tS: { value: map } }, {
    vert: 'attribute vec4 aH;attribute vec3 aT;varying vec2 vU;varying vec4 vH;varying vec3 vT;uniform float uMess,uTime;',
    vmain: `vU=uv;vH=aH; { float k=aH.x*aH.x; vec3 rn=vec3(fract(aH.y*17.3),fract(aH.y*41.7),fract(aH.y*73.1))-.5; transformed+=(rn*vec3(.055,.030,.055)*(aH.y>.72?1.7:.55)+vec3(0.,-.008,.0))*k*uMess; transformed.xz+=vec2(sin(uTime*1.3+aH.y*20.),cos(uTime*1.1+aH.y*31.))*.0010*k; } vT=normalize(normalMatrix*aT);`,
    frag: 'varying vec2 vU;varying vec4 vH;varying vec3 vT;uniform sampler2D tS;uniform vec3 uHair;uniform float uMess,uDry;',
    body: `vec4 s=texture2D(tS,vU); float lod=max(0.,log2(max(length(dFdx(vU)),length(dFdy(vU)))*512.)); diffuseColor.a=clamp((s.a*(1.+lod*.30)-.5)/max(fwidth(s.a),.12)+.5,0.,1.)*vH.w; if(diffuseColor.a<.02) discard;
      diffuseColor.rgb=(uHair*1.5+.0035)*(.35+1.15*s.r)*(.65+.7*fract(vH.y*7.7))*mix(.32,1.,vH.z); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.25+vec3(.010,.009,.008),uDry*.6*s.g); gR=mix(.46,.72,uDry); gB=0.;`,
    // 髪の束に沿った帯状のつや（Kajiya-Kay を簡略化）
    after: `{ vec3 tt=normalize(vT+normal*(texture2D(tS,vU).g-.5)*.35); vec3 vd=normalize(vViewPosition); vec3 acc=vec3(0.);
      #if NUM_DIR_LIGHTS > 0
      { vec3 l=directionalLights[0].direction; vec3 hv=normalize(l+vd); float th=dot(tt,hv); float s1=pow(max(1.-th*th,0.),46.); acc+=directionalLights[0].color*s1*max(dot(normal,l)*.7+.3,0.); }
      #endif
      vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 hv2=normalize(up+vd); float t2=dot(tt,hv2); acc+=ambientLightColor*.0+irradiance*.16*pow(max(1.-t2*t2,0.),30.)*max(dot(normal,up)*.6+.4,0.);
      outgoingLight+=acc*(uHair*1.3+.016)*mix(1.,.30,uDry)*vH.z*.9; }`
  });
}
// 髪の影：すき間を通る光を残し、顔に濃い影を落としすぎない
export function hairDepth(U, map) { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.tS = { value: map }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aH;varying vec2 vU;varying float vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv;vI=aH.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tS;varying vec2 vU;varying float vI;').replace('#include <map_fragment>', 'if(texture2D(tS,vU).a<.5||vU.y<.16||fract(vI*37.)>.5) discard;'); }; m.customProgramCacheKey = () => 'h-hd'; return m; }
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
      if(uKind<.5){ float col=smoothstep(.0230+ed,.0230-ed,vC.x); trim=col; rib=col; float rg=smoothstep(.0032+ed,.0032-ed,abs(vC.z)); trim=max(trim,rg*uTrimW); ridge+=rg*uTrimW*.0006; float sl=smoothstep(.013+ed,.013-ed,vC.y)*step(.5,vC.w); trim=max(trim,sl*uTrimW);
        ridge+=-.0005*smoothstep(.0018,.0,abs(vC.x-.0240)); float hs=min(abs(vC.y-.020),1.); ridge+=-.0004*smoothstep(.0014,.0,hs); }
      else if(uKind<1.5){ float st=smoothstep(.0085+ed,.0085-ed,abs(vC.z)); trim=st*uTrimW; ridge+=st*.0004*uTrimW; rib=smoothstep(.032+ed,.032-ed,vC.x)*.6; ridge+=-.0004*smoothstep(.0014,.0,abs(vC.y-.018)); }
      else if(uKind<2.5){ float so=smoothstep(.0195,.0180,vO.y); trim=so; ridge+=-.0008*smoothstep(.0016,.0,abs(vO.y-.0190)); ridge+=.0009*smoothstep(.45,.55,sin(vF.y*620.)*.5+.5)*smoothstep(.022,.018,abs(vC.z))*step(.035,vO.y); }
      else { float pl=abs(vC.z); ridge+=-.0007*smoothstep(.0016,.0,abs(pl-.013)); vec2 bp=vec2(vC.z,fract(vO.y/.092)*.092-.046); float bt=smoothstep(.0062,.0054,length(bp))*uTrimW; trim=bt; ridge+=bt*.0012; rib=smoothstep(.022+ed,.022-ed,vC.x)*.5; ridge+=-.0005*smoothstep(.0014,.0,abs(vC.y-.024)); }
      c=mix(cTop,cTrim,trim);
      // しわ：布目に沿ったゆるい折れ＋細かい波
      float n1=vn(vec3(vF.x*8.+vn(vO*6.+uSeed)*1.4,vF.y*3.1,uSeed)), n2=vn(vec3(vF.x*19.-vF.y*5.,vF.y*8.,uSeed+4.)); float f1=smoothstep(.15,.85,n1), f2=smoothstep(.1,.9,n2);
      float wr=(f1*.0085+f2*.0022)*vF.z*(1.-rib*.8);
      float px=length(fwidth(vF.xy)); float wv=(sin(vF.x*5200.)*sin(vF.y*5200.))*smoothstep(.0009,.0002,px)*uWov; float rb=sin(vF.x*2600.)*rib*smoothstep(.0014,.0004,px);
      gB=wr+ridge+wv*.00006+rb*.00035; float nn=fb(vO*21.+uSeed); float gn=vn(vO*vec3(900.,420.,900.)); c*=.90+.10*nn+.03*wv+.10*(gn-.3)*smoothstep(.0016,.0004,px); c*=mix(.93,1.03,f1);
      float di=smoothstep(.62-uDirt*.30,.86-uDirt*.2,fb(vO*7.+uSeed*3.)*.72+nn*.30)*smoothstep(.12,.5,uDirt); c=mix(c,c*vec3(.52,.42,.30)+vec3(.012,.009,.005),di*min(1.,uDirt*1.1)); c*=1.-uDirt*.16;
      float bb=smoothstep(.74-uBlood*.10,.84-uBlood*.09,fb(vO*8.5+21.+uSeed)+max(0.,(vO.y-1.05))*.35*step(uKind,.5)); c=mix(c,mix(vec3(.10,.011,.008),vec3(.042,.008,.007),nn),bb*min(uBlood,1.)*.9*step(uKind,1.5));
      gR=mix(.90,.78,bb*uBlood); if(uKind>1.5&&uKind<2.5) gR=.62; c*=mix(.45,1.,vF.w); diffuseColor.rgb=c;`
  });
}
export function lashMat(U) {
  return inject(new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0, alphaTest: .4 }), 'lash', U, { vert: 'attribute float aL;varying float vL;varying vec2 vU;', vmain: 'vL=aL;vU=uv;', frag: 'varying float vL;varying vec2 vU;',
    body: `float s=vU.x*1050.+vL*.6*sin(vU.x*300.), id=floor(s), f=abs(fract(s)-.5)*2.; float len=.55+.45*fract(sin(id*12.98)*437.5); float w=.95*(1.-smoothstep(.0,len,vL)); float aa=fwidth(s)*2.; float al=smoothstep(w+aa,w-aa*.2,f)*step(vL,len); al=mix(al,w*.75,smoothstep(.5,1.4,aa)); diffuseColor.a=al; if(al<.4) discard; diffuseColor.rgb=vec3(.012,.009,.008); gR=.8;` });
}
export function plainMat(U, key = 'plain') {
  return inject(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, side: T.DoubleSide }), key, U, { frag: 'uniform float uPal,uMot,uOpen;', body: `diffuseColor.rgb*=vColor.rgb; gR=.34; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.58,.45),uMot); diffuseColor.rgb*=(.8+.3*vn(vO*260.))*mix(.06,1.,smoothstep(.02,.20,uOpen));` });
}
