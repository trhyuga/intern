// ============================================================
//  舞台の素材。タイル・木・コンクリートなどを実寸（メートル）でGPUに描き、
//  色／凹凸（法線）／ざらつきを持つ材質にする。画像ファイルは使わない
//  光は light.js で前もって計算した「窓の光・照明の光」を頂点ごとに受けとる
// ============================================================
import * as T from '../../lib/three.module.js';
// 輪郭の画素で、色や光の値が面の外まで行きすぎて白い点になるのを防ぐ（値を必ず面の内側で取る）
{ const fix = s => s.replace(/(^|[\s;])(?:centroid\s+)?varying (?=(?:highp |mediump )?(?:vec|float|mat))/g, '$1centroid varying '); for (const k in T.ShaderChunk) if (/pars|common/.test(k)) T.ShaderChunk[k] = fix(T.ShaderChunk[k]); for (const k of ['standard', 'physical', 'basic']) { const l = T.ShaderLib[k]; l.vertexShader = fix(l.vertexShader); l.fragmentShader = fix(l.fragmentShader); } }

const COMMON = `precision highp float;varying vec2 u;uniform float mode,SZ;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float pn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(mod(i,r)),h1(mod(i+vec2(1,0),r)),f.x),mix(h1(mod(i+vec2(0,1),r)),h1(mod(i+vec2(1,1),r)),f.x),f.y);}
float fb(vec2 p,float f,float s){float a=.5,v=0.;p+=.0;for(int i=0;i<5;i++){v+=a*pn(p*f+s,vec2(f));f*=2.;a*=.5;s+=3.;}return v/.97;}
float fb2(vec2 p,vec2 f,float s){float a=.5,v=0.;for(int i=0;i<4;i++){v+=a*pn(p*f+s*floor(f),f);f*=2.;a*=.5;}return v/.94;}
vec3 vo(vec2 p,float r){vec2 i=floor(p),f=fract(p);float d=9.,e=9.;vec2 id=vec2(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=h2(mod(i+g,r));float l=length(g+o-f);if(l<d){e=d;d=l;id=mod(i+g,r);}else e=min(e,l);}return vec3(d,e-d,h1(id+.5));}
float line(float x,float w){return smoothstep(w,w*.35,abs(x));}
float crack(vec2 p,float f,float s,float w){float n=fb(p,f,s);return smoothstep(w,0.,abs(n-.5))*smoothstep(.45,.62,fb(p,2.,s+9.));}
vec3 hx(float r,float g,float b){return vec3(r,g,b)/255.;}
`;
// 各素材： size=1枚の大きさ(m)。c 色(sRGB) r ざらつき h 高さ(m)
export const SURF = {
  tileW: [1.2, `vec2 q=u*12.,i=floor(q),f=fract(q)-.5;float k=h1(i),e=max(abs(f.x),abs(f.y));float g=smoothstep(.468,.482,e);c=mix(hx(214.,221.,216.)*(.95+.07*k),hx(74.,84.,83.),g);c*=1.-.05*fb(u,3.,1.);float crz=smoothstep(.03,.0,vo(q*3.,36.).y)*step(.86,h1(i+3.));c*=1.-crz*.14*(1.-g);r=mix(.13+.10*k+.07*fb(u,6.,4.),.88,g);h=-.0022*smoothstep(.44,.485,e)+(f.x*(k-.5)+f.y*(h1(i+7.)-.5))*.0009;`],
  tileF: [1.0, `vec2 q=u*20.,i=floor(q),f=fract(q)-.5;float k=h1(i),e=max(abs(f.x),abs(f.y)),g=smoothstep(.44,.47,e);c=mix(mix(hx(146.,156.,152.),hx(120.,131.,129.),smoothstep(.55,.95,k)),hx(166.,172.,164.),step(.9,h1(i+4.)))*(.93+.1*h1(i+9.));c=mix(c,hx(58.,64.,62.),g);c*=.88+.2*fb(u,4.,2.);r=mix(.30+.16*k,.85,g);r=mix(r,.16,smoothstep(.58,.72,fb(u,3.,8.))*.7*(1.-g));h=-.0014*smoothstep(.40,.47,e)+(f.x*(k-.5))*.0007;`],
  plaster: [3, `float n=fb(u,90.,1.),b=fb(u,3.,2.);c=hx(222.,217.,203.)*(.95+.08*b);float sc=smoothstep(.72,.8,fb2(u,vec2(6.,60.),3.))*smoothstep(.5,.7,fb(u,4.,6.));c=mix(c,hx(150.,144.,132.),sc*.05);c=mix(c,hx(140.,134.,120.),crack(u,5.,4.,.0035)*.5);r=.72+.16*n-.1*sc;h=.0004*n+.0006*b;`],
  ceilb: [1.82, `vec2 q=u*vec2(2.,4.),i=floor(q),f=fract(q);vec2 m=f*vec2(.91,.455);float e=min(min(m.x,.91-m.x),min(m.y,.455-m.y));float g=smoothstep(.004,.0015,e);vec3 v=vo(u*vec2(150.),150.);float ho=smoothstep(.34,.18,v.x)*step(.62,v.z);float lg=smoothstep(.62,.7,fb2(u,vec2(40.,80.),2.));ho=max(ho*.8,lg*.10);c=hx(220.,219.,211.)*(.95+.06*h1(i));c*=1.-ho*.32-g*.55;c*=.94+.08*fb(u,3.,3.);r=.94;h=-.0016*ho-.003*g;`],
  lino: [2.424, `vec2 q=u*8.,i=floor(q),f=fract(q)-.5;float k=h1(i),e=max(abs(f.x),abs(f.y)),g=smoothstep(.4955,.4985,e);float m=fb2(u+k*.0,vec2(24.,60.),1.+floor(k*4.)),fl=smoothstep(.56,.68,fb2(u.yx,vec2(50.,170.),6.));m=.5*m+.5*fb2(u,vec2(90.,130.),3.);c=mix(hx(152.,145.,125.),hx(142.,135.,115.),smoothstep(.35,.65,m))*(.96+.06*k);c=mix(c,hx(180.,172.,150.),fl*.22);c=mix(c,hx(70.,65.,54.),g*.75);float wr=fb(u,3.,5.);c*=.9+.16*wr;vec2 w=vec2(fb(u,5.,7.),fb(u,5.,8.));float heel=smoothstep(.011,.0,abs(fb(u,7.,11.)-.5))*smoothstep(.62,.72,fb(u,9.,12.));c=mix(c,hx(48.,45.,40.),heel*.45);r=.23+.24*smoothstep(.35,.7,wr)+.09*m+g*.3+.12*smoothstep(.55,.75,fb2(u,vec2(12.,90.),9.));h=-.0006*g+.00025*wr+.00008*m;`],
  wfloor: [2.4, `float B=32.;float x=u.x*B,i=floor(x),fx=fract(x);float o=h1(vec2(i,3.));float y=u.y*2.+o,j=mod(floor(y),2.),fy=fract(y);float k=h1(vec2(i,j+5.));float g=max(smoothstep(.025,.008,min(fx,1.-fx)),smoothstep(.0016,.0006,min(fy,1.-fy)));vec2 w=vec2(u.x*B*7.,u.y*3.);float gr=fb2(u+vec2(0.,k*0.),vec2(256.,6.),floor(k*9.)),gr2=fb2(u,vec2(512.,24.),floor(k*5.)+3.);vec3 a=mix(hx(188.,136.,84.),hx(214.,166.,108.),k);a=mix(a,hx(150.,98.,56.),smoothstep(.86,.98,h1(vec2(i,j+9.)))*.5);c=a*(.86+.2*gr)*(.94+.1*gr2);c=mix(c,hx(52.,30.,16.),g*.8);float wr=fb(u,4.,2.);r=.24+.17*wr+.1*gr2+g*.4;h=-.0011*g+.00012*gr2+.00035*(k-.5)*fx;`],
  wood: [1.2, `float w=fb2(u,vec2(3.,2.),1.);float p=u.x*7.+w*2.6;float rg=.5+.5*sin(p*6.2831*1.);float gr=fb2(u,vec2(120.,4.),2.),pr=smoothstep(.6,.75,fb2(u,vec2(300.,10.),4.));c=mix(hx(206.,178.,142.),hx(178.,144.,104.),rg*.55+gr*.45)*(.96+.06*gr);c=mix(c,hx(128.,94.,62.),pr*.28);r=.48+.16*gr;h=-.00018*pr+.0001*gr;`],
  conc: [4, `float b=fb(u,3.,1.),n=fb(u,40.,2.),s=fb2(u,vec2(28.,2.),3.);vec3 v=vo(u*130.,130.);float ph=smoothstep(.2,.1,v.x)*step(.93,v.z);c=hx(196.,190.,177.)*(.86+.2*b);c*=1.-.16*smoothstep(.52,.75,s);c=mix(c,hx(120.,114.,102.),smoothstep(.6,.8,fb(u,6.,6.))*.22);c*=.95+.1*n;c=mix(c,hx(80.,76.,70.),max(ph*.55,crack(u,4.,7.,.0028)*.6));r=.8+.14*n;h=.0008*n+.0011*b-.0015*ph;`],
  asphalt: [3, `vec3 v=vo(u*230.,230.),w=vo(u*90.,90.);float st=smoothstep(.5,.2,v.x),s2=smoothstep(.42,.22,w.x)*step(.5,w.z);float b=fb(u,4.,1.);c=mix(hx(60.,60.,62.),mix(hx(94.,93.,92.),hx(136.,132.,126.),v.z*v.z),st*.8);c=mix(c,mix(hx(100.,99.,98.),hx(150.,146.,138.),w.z),s2*.6);c*=.82+.3*b;float ck=crack(u,3.,5.,.0045);c=mix(c,hx(24.,24.,25.),ck*.85);r=.86+.1*b-.08*st;h=.0018*st+.0022*s2-.005*ck;`],
  dirt: [4, `float b=fb(u,3.,1.),n=fb(u,30.,2.),m=fb(u,9.,3.);vec3 v=vo(u*190.,190.),w=vo(u*60.,60.);float gr=smoothstep(.36,.12,v.x)*step(.55,v.z),pe=smoothstep(.2,.1,w.x)*step(.9,w.z);c=mix(hx(178.,154.,118.),hx(204.,182.,145.),b);c=mix(c,hx(150.,124.,90.),smoothstep(.45,.8,m)*.16);{float rk=fb2(u,vec2(5.,150.),11.),fi=fb(u,90.,12.);c*=.90+.13*rk+.10*(fi-.5);c=mix(c,hx(214.,198.,168.),smoothstep(.55,.8,fb(u,14.,13.))*.22);}c=mix(c,hx(168.,160.,148.)*(.7+.5*v.z),gr*.38);c=mix(c,hx(150.,146.,140.)*(.6+.6*w.z),pe*.8);c*=.92+.14*n;float fp=smoothstep(.62,.7,fb(u,22.,8.))*smoothstep(.45,.6,b);c*=1.-fp*.08;r=.95-.05*b;h=.0016*n+.0012*gr+.004*pe+.003*m-.0015*fp;`],
  grass: [3, `float b=fb(u,4.,1.),n=fb2(u,vec2(220.,50.),2.),n2=fb2(u.yx,vec2(200.,60.),4.),m=max(n,n2);c=mix(hx(94.,98.,54.),hx(138.,134.,78.),b);c=mix(c*.55,c*1.25,smoothstep(.35,.7,m));c=mix(c,hx(148.,126.,92.),smoothstep(.56,.72,fb(u,7.,6.))*.7);r=.95;h=.012*m+.01*b;`],
  block: [1.6, `vec2 q=u*vec2(4.,8.);q.x+=mod(floor(q.y),2.)*.5;vec2 i=vec2(mod(floor(q.x),4.),floor(q.y)),f=fract(q);vec2 m=min(f,1.-f)*vec2(.4,.2);float g=smoothstep(.007,.0035,min(m.x,m.y)),k=h1(i);vec3 v=vo(u*170.,170.);float b=fb(u,3.,1.),n=fb(u,60.,4.);c=hx(164.,161.,153.)*(.88+.16*k)*(.88+.2*b)*(.92+.14*n);c=mix(c,hx(120.,117.,110.),g*.6);c*=1.-.25*smoothstep(.25,.1,v.x)*step(.8,v.z);c=mix(c,hx(74.,80.,62.),smoothstep(.62,.8,fb(u,5.,7.))*.25);r=.92;h=.0011*n-.003*g-.0016*smoothstep(.25,.1,v.x)*step(.8,v.z);`],
  siding: [1.92, `float q=u.y*12.,i=floor(q),f=fract(q);float g=smoothstep(.06,.02,f);float n=fb2(u,vec2(30.,90.),i),b=fb(u,3.,2.);float jx=smoothstep(.0022,.0008,abs(fract(u.x+.5*mod(i,2.)*0.)-.5));c=vec3(.93)*(.93+.09*b)*(.96+.06*n);c*=1.-g*.42-jx*.35;r=.7+.12*n;h=.0004*n-.004*g+.003*(1.-f)-.002*jx;`],
  stucco: [2, `float n=fb(u,44.,1.),n2=fb(u,110.,3.),b=fb(u,3.,2.);c=vec3(.93)*(.93+.09*b)*(.9+.14*n);c*=1.-.1*smoothstep(.55,.75,fb2(u,vec2(20.,2.),5.));r=.9;h=.0028*n+.0012*n2;`],
  kawara: [1.2, `vec2 q=u*vec2(4.,5.),i=floor(q),f=fract(q);float k=h1(i);float wv=sin(f.x*6.2831)*.5+.5;float lip=smoothstep(.10,.03,f.y);c=vec3(.80)*(.86+.2*k)*(.9+.14*fb(u,20.,2.));c*=1.-.55*smoothstep(.07,.0,f.y)-.25*smoothstep(.05,.0,min(f.x,1.-f.x));c*=.9+.16*wv;r=.42+.2*k;h=.022*wv+.016*(1.-f.y)-.01*lip*0.;`],
  slate: [1.82, `vec2 q=u*vec2(4.,10.);q.x+=h1(vec2(floor(q.y),2.));vec2 i=vec2(mod(floor(q.x),4.),floor(q.y)),f=fract(q);float k=h1(i);c=vec3(.82)*(.84+.24*k)*(.9+.16*fb(u,40.,1.));c*=1.-.5*smoothstep(.09,.0,f.y)-.4*smoothstep(.012,.0,min(f.x,1.-f.x));r=.8;h=.005*(1.-f.y)+.0008*fb(u,60.,3.);`],
  paint: [1, `float n=fb(u,60.,1.),b=fb(u,3.,2.);float ch=smoothstep(.80,.81,fb(u,22.,5.));c=vec3(.93)*(.96+.05*b);c=mix(c,hx(122.,96.,74.),ch*.55);r=.40+.16*n+.12*b+ch*.3;h=.0001*n-.0003*ch;`],
  plastic: [1, `float n=fb(u,120.,1.);c=vec3(.94);r=.42+.1*n;h=.00006*n;`],
  steel: [.8, `float n=fb2(u,vec2(3.,220.),1.),b=fb(u,4.,2.);c=hx(196.,198.,198.)*(.95+.06*n);r=.20+.14*n+.14*b;h=.00003*n;`],
  galva: [1, `vec3 v=vo(u*26.,26.);float b=fb(u,4.,2.);c=hx(172.,176.,178.)*(.86+.16*v.z)*(.9+.14*b);c=mix(c,hx(116.,78.,48.),smoothstep(.68,.78,fb(u,10.,6.))*.6);r=.42+.22*v.z+.12*b;h=.00004*v.z;`],
  ceram: [1, `float b=fb(u,4.,2.);c=hx(238.,239.,234.)*(.98+.03*b);r=.09+.08*b+.05*fb(u,30.,3.);h=.00025*b;`],
  cloth: [.5, `vec2 q=u*150.;float w=.5+.5*sin(q.x*6.2831),v=.5+.5*sin(q.y*6.2831);float n=fb(u,20.,1.);c=vec3(.94)*(.93+.08*max(w,v))*(.95+.07*n);r=.96;h=.00012*max(w,v)+.0006*n;`],
  velvet: [.6, `float n=fb(u,90.,1.),b=fb2(u,vec2(12.,3.),3.);c=vec3(.95)*(.84+.16*n)*(.9+.14*b);r=.92;h=.0004*n;`],
  roofm: [4, `float b=fb(u,3.,1.),n=fb(u,120.,2.),m=fb(u,8.,3.);float sx=abs(fract(u.x*4.)-.5)*1.,g=smoothstep(.4925,.4965,sx);float wet=smoothstep(.54,.60,fb(u,3.,9.)+.05*m);c=mix(hx(132.,138.,130.),hx(156.,160.,150.),b)*(.93+.1*n);c=mix(c,hx(112.,110.,98.),smoothstep(.5,.72,m)*.4);c*=1.-g*.4;c*=1.-wet*.42;r=mix(.78+.14*n,.08,wet);h=(.0007*n+.004*smoothstep(.47,.49,sx))*(1.-wet);`],
  card: [1, `float n=fb2(u,vec2(8.,120.),1.),b=fb(u,4.,3.);c=hx(186.,146.,100.)*(.9+.12*b)*(.95+.07*n);r=.9;h=.0003*(.5+.5*sin(u.x*6.2831*140.));`],
  bark: [1, `float n=fb2(u,vec2(16.,4.),1.),k=smoothstep(.42,.62,n),m=fb(u,40.,3.);c=mix(hx(60.,50.,42.),hx(122.,108.,92.),k)*(.8+.3*m);c=mix(c,hx(104.,112.,84.),smoothstep(.62,.75,fb(u,5.,7.))*.35);r=.96;h=.012*k+.003*m;`],
  hill: [60, `vec3 v=vo(u*34.,34.),w=vo(u*80.,80.);float b=fb(u,4.,1.);float t=1.-v.x*.9,t2=1.-w.x*.8;c=mix(hx(64.,84.,48.),hx(116.,116.,62.),v.z);c=mix(c,hx(158.,108.,54.),step(.82,v.z)*.55);c=mix(c,hx(50.,68.,44.),step(.75,w.z)*.5);c*=(.38+.8*t)*(.6+.5*t2)*(.82+.3*b);r=.97;h=1.2*t+.5*t2;`],
  water: [12, `float n=fb(u,18.,1.),m=fb2(u,vec2(20.,60.),4.);c=hx(66.,82.,80.)*(.9+.2*n);r=.10+.06*n;h=.12*m+.06*n;`],
  board: [2, `float s=fb2(u,vec2(3.,18.),1.),n=fb(u,60.,2.);c=hx(44.,74.,60.)*(.9+.12*n);c=mix(c,hx(150.,164.,152.),smoothstep(.5,.85,s)*.16);r=.72;h=.0001*n;`],
  mudg: [2, `float n=fb(u,30.,2.),b=fb(u,4.,1.);c=hx(94.,82.,64.)*(.7+.5*b)*(.8+.3*n);r=.96;h=.004*n;`],
};
export const SIZE = Object.fromEntries(Object.entries(SURF).map(([k, v]) => [k, v[0]]));
const PX = { tileW: 1024, wfloor: 1024, asphalt: 1024, dirt: 1024, lino: 1024, conc: 1024, hill: 1024, ceilb: 1024, plaster: 512, paint: 256, plastic: 128, steel: 256, galva: 256, ceram: 128, cloth: 512, velvet: 256, card: 256, water: 512, board: 512, mudg: 256 };
const CUT = {   // 透けるもの：葉のまとまり・金網・草
  leaf: [512, `vec3 c=vec3(0.);float a=0.,sh=0.;for(int i=0;i<64;i++){float k=float(i);vec2 o=vec2(h1(vec2(k,1.)),h1(vec2(k,2.)))*.86+.07;vec2 d=o-.5;if(length(d)>.44)continue;float t=h1(vec2(k,3.))*6.283;vec2 q=u-o;q=vec2(cos(t)*q.x+sin(t)*q.y,-sin(t)*q.x+cos(t)*q.y)/(.055+.03*h1(vec2(k,4.)));float w=(1.-q.x*q.x)*.46*(1.-.25*q.x);float m=step(abs(q.y),w)*step(abs(q.x),1.);if(m>.5){a=1.;float vn=smoothstep(.06,.0,abs(q.y));float b=.62+.5*h1(vec2(k,5.));c=vec3(1.)*(b+.18*vn-.12*abs(q.y)/max(w,.01));}}gl_FragColor=vec4(pow(c*.9,vec3(2.2)),a);`],
  net: [256, `vec2 q=vec2(u.x+u.y,u.x-u.y)*1.;q=abs(fract(q*2.)-.5);float d=min(q.x,q.y);float a=smoothstep(.045,.03,d);gl_FragColor=vec4(vec3(.62+.3*smoothstep(.03,.0,d))*vec3(.8),a);`],
  line: [256, `float a=smoothstep(.36,.56,fb(u,6.,1.)*.55+fb(u,40.,3.)*.5)*.94;vec3 c=hx(226.,224.,214.)*(.82+.2*fb(u,20.,5.));gl_FragColor=vec4(pow(c,vec3(2.2)),a);`],
  blade: [256, `float a=0.;vec3 c=vec3(.5);for(int i=0;i<26;i++){float k=float(i);float x0=h1(vec2(k,1.))*.9+.05,H=.35+.62*h1(vec2(k,2.)),b=(h1(vec2(k,3.))-.5)*.4;float y=u.y/H;if(y<1.){float x=x0+b*y*y;float w=.016*(1.-y);if(abs(u.x-x)<w){a=1.;c=vec3(.55+.5*h1(vec2(k,4.)))*(.5+.6*y);}}}gl_FragColor=vec4(pow(c,vec3(2.2)),a);`],
};

let R3 = null; const BAKED = [], texC = {}, sc = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qd = new T.Mesh(new T.PlaneGeometry(2, 2)); sc.add(qd); qd.frustumCulled = false;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
function paint(b) { const m = qd.material = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: COMMON + b.fs, uniforms: b.uni, depthTest: false, depthWrite: false, blending: T.NoBlending }), old = R3.getRenderTarget(); R3.setRenderTarget(b.rt); R3.render(sc, oc); R3.setRenderTarget(old); m.dispose(); }
// 描画が一度失われると、描いておいた模様も消えるので、描きなおす
export function surfRestore() { for (const b of BAKED) paint(b); }
function pass(fs, px, o = {}, uni = {}) {
  if (!R3) return new T.Texture();   // 光の焼きこみ中（画面なし）
  const rt = new T.WebGLRenderTarget(px, px, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, anisotropy: 8, colorSpace: o.srgb ? T.SRGBColorSpace : T.NoColorSpace });
  const b = { rt, fs, uni }; BAKED.push(b); paint(b); return rt.texture;
}
export function surfInit(r) { R3 = r; }
function maps(n) {
  if (texC[n]) return texC[n]; const [sz, body] = SURF[n], px = PX[n] || 512; const f = `void surf(vec2 u,out vec3 c,out float r,out float h){c=vec3(0.);r=.9;h=0.;${body}}`;
  const col = pass(f + 'void main(){vec3 c;float r,h;surf(u,c,r,h);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(2.2)),1.);}', px, { srgb: 1 });
  const nor = pass(f + `void main(){vec3 c;float r,h,a,b,q;surf(u,c,r,h);float e=1./${px.toFixed(1)};surf(fract(u+vec2(e,0.)),c,q,a);surf(fract(u+vec2(0.,e)),c,q,b);vec3 n=normalize(vec3(h-a,h-b,e*${sz.toFixed(3)}*1.1));gl_FragColor=vec4(n*.5+.5,clamp(r,.03,1.));}`, px); return texC[n] = { col, nor };
}
export function cutTex(n) { return texC[n] || (texC[n] = pass('void main(){' + CUT[n][1] + '}', CUT[n][0], { srgb: 1 })); }

// ---------- 舞台の材質に共通の光 ----------
export const WU = {
  uWin: { value: new T.Color(1, 1, 1) }, uLampC: { value: new T.Color(0, 0, 0) }, uAmb: { value: new T.Color(.02, .02, .02) }, uLP: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -99, 0, 0)) }, uBMin: { value: new T.Vector3(-1e4, -1e4, -1e4) }, uBMax: { value: new T.Vector3(1e4, 1e4, 1e4) }, uProbe: { value: new T.Vector3() }, uEnvK: { value: 1 }, uSunK: { value: 1 },
  uRf: { value: null }, uRfM: { value: new T.Matrix4() }, uRfK: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 },
};
const LN = `float lh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float ln3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(lh(i),lh(i+vec3(1,0,0)),f.x),mix(lh(i+vec3(0,1,0)),lh(i+vec3(1,1,0)),f.x),f.y),mix(mix(lh(i+vec3(0,0,1)),lh(i+vec3(1,0,1)),f.x),mix(lh(i+vec3(0,1,1)),lh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function worldPatch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, WU, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aL;uniform vec4 uLP[8];centroid varying vec2 vL;centroid varying vec3 vW3;centroid varying vec3 vWN;`).replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 wp3=modelMatrix*vec4(transformed,1.);vW3=wp3.xyz;vWN=mat3(modelMatrix)*objectNormal;float a0=0.,a1=0.;for(int i=0;i<8;i++){vec3 d=uLP[i].xyz-wp3.xyz;float w=1./(1.+pow(dot(d,d),1.5));w*=step(-50.,uLP[i].y);a0+=w;a1+=w*uLP[i].w;}vL=vec2(aL.x*aL.x,aL.y*aL.y*2.5*(a0>0.?a1/a0:0.));${o.wind ? 'transformed;' : ''}`);
    if (o.wind) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec3 q=position;transformed+=vec3(sin(uTime*1.1+q.x*.7+q.y*.5),.4*sin(uTime*1.7+q.x),cos(uTime*.9+q.z*.6+q.y*.4))*.035*${o.wind.toFixed(2)};}`).replace('#include <common>', '#include <common>\nuniform float uTime;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      centroid varying vec2 vL;centroid varying vec3 vW3;centroid varying vec3 vWN;uniform vec3 uWin,uLampC,uAmb,uBMin,uBMax,uProbe;uniform float uEnvK,uRfK,uTime,uWet;uniform sampler2D uRf;uniform mat4 uRfM;${LN}
      vec3 bpc(vec3 r){vec3 a=(uBMax-vW3)/r,b=(uBMin-vW3)/r,f=max(a,b);float t=min(min(f.x,f.y),f.z);return t>0.&&t<900.?vW3+r*t-uProbe:r;}${o.pars || ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      ${o.lf === 0 ? '' : `{float a=ln3(vW3*.55),b=ln3(vW3*2.3+7.);diffuseColor.rgb*=.84+.24*a+.08*b;}`}${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;
      ${o.noN ? '' : 'roughnessFactor*=texture2D(normalMap,vNormalMapUv).a;'}${o.refl ? 'if(uWet>0.&&vWN.y>.5){float w=ln3(vec3(vW3.xz*1.5,3.))*.62+ln3(vec3(vW3.xz*5.,8.))*.28+.1*ln3(vec3(vW3.xz*17.,1.));float zz=smoothstep(-33.,-29.,vW3.z)*smoothstep(-22.,-26.,vW3.z)*.34+smoothstep(-13.5,-11.5,vW3.z)*smoothstep(-7.5,-9.5,vW3.z)*.16;w=smoothstep(.62,.655,w+zz);diffuseColor.rgb*=1.-.55*w;roughnessFactor=mix(roughnessFactor,.04,w);}' : ''}${o.rough || ''}`)
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined', 'reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular*=.15;\n#if ( NUM_SPOT_LIGHTS > 0 ) && defined').replace(/vec3 irradiance = getAmbientLightIrradiance\( ambientLightColor \);/, 'vec3 irradiance = max(vL.x,0.)*uWin+max(vL.y,0.)*uLampC+uAmb;').replace(/#if \( NUM_HEMI_LIGHTS > 0 \)[\s\S]*?#pragma unroll_loop_end\s*#endif/, ''))
      .replace('#include <lights_fragment_maps>', `
      #if defined( RE_IndirectSpecular ) && defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
      {vec3 rv=reflect(-geometryViewDir,geometryNormal);rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness));vec3 wr=bpc(transformDirectionByInverseViewMatrix(rv,viewMatrix));float oc=clamp(dot(irradiance,vec3(.33))*2.2/(dot(uWin*.35+uLampC*.6+uAmb,vec3(.33))+.001),.06,1.);
      radiance+=textureLod(envMap,wr,roughnessToMip(material.roughness)).rgb*uEnvK*oc;}
      #endif
      ${o.refl ? `{vec4 q=uRfM*vec4(vW3,1.);vec2 p=q.xy/q.w;vec3 nn=transformDirectionByInverseViewMatrix(normal,viewMatrix);float rr=material.roughness;p+=nn.xz*${(o.bump ?? .06).toFixed(3)};float l=rr*rr*16.+.4;vec3 s=vec3(0.);for(int i=0;i<6;i++){float a=float(i)*2.4;s+=textureLod(uRf,p+vec2(cos(a),sin(a)*1.8)*sqrt(float(i))*rr*rr*.045,min(l,4.5)).rgb;}radiance=mix(radiance,s/6.,uRfK);}` : ''}`)
      .replace('#include <opaque_fragment>', `${o.end || ''}
      outgoingLight=clamp(outgoingLight,vec3(0.),vec3(12.));
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'w3' + JSON.stringify([o.lf, o.color, o.rough, o.refl, o.wind, o.end, o.pars, o.bump, o.noN]); return m;
}
const matC = {}, ENV = new Set(), METAL = { steel: 1, galva: .75 };
export function wmat(n) { // n: 'lino' / 'lino!' は床反射あり
  if (matC[n]) return matC[n]; const k = n.replace('!', ''), rf = n != k, t = maps(k); const m = new T.MeshStandardMaterial({ map: t.col, normalMap: t.nor, vertexColors: true, roughness: 1, metalness: METAL[k] || 0, side: k == 'cloth' || k == 'velvet' ? T.DoubleSide : T.FrontSide, shadowSide: T.DoubleSide });
  worldPatch(m, k == 'water' ? { lf: 0, refl: rf, bump: .05 } : k == 'hill' ? { lf: 0 } : { refl: rf, lf: k == 'ceram' || k == 'plastic' || k == 'steel' ? 0 : 1, bump: k == 'lino' ? .03 : .05 }); ENV.add(m); return matC[n] = m;
}
export function cutMat(n, o = {}) { const k = 'cut' + n; if (matC[k]) return matC[k]; const m = new T.MeshStandardMaterial({ map: cutTex(n), alphaTest: n == 'net' || n == 'line' ? 0 : .34, transparent: n == 'net' || n == 'line', depthWrite: n != 'net' && n != 'line', vertexColors: true, side: T.DoubleSide, roughness: n == 'net' ? .5 : .8, metalness: 0 }); worldPatch(m, { noN: 1, lf: n == 'net' ? 0 : 1, wind: n == 'net' || n == 'line' ? 0 : n == 'blade' ? .5 : 1, end: n == 'net' || n == 'line' ? '' : 'outgoingLight+=diffuseColor.rgb*reflectedLight.directDiffuse*.55;' }); if (n == 'line') { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3; m.side = T.FrontSide; } return matC[k] = m; }
export function mapMat(t, o = {}) { const m = new T.MeshStandardMaterial({ map: t, roughness: o.r ?? .7, side: o.side ?? T.FrontSide, transparent: !!o.tr, depthWrite: !o.tr, vertexColors: false, polygonOffset: !!o.decal, polygonOffsetFactor: -2 }); worldPatch(m, { noN: 1, lf: 0, ...o.patch }); ENV.add(m); return m; }
export function tintMat(n, col, o = {}) { const t = maps(n), m = new T.MeshStandardMaterial({ map: t.col, normalMap: t.nor, color: col, roughness: 1, metalness: METAL[n] || 0, side: o.side ?? T.FrontSide, transparent: !!o.tr, opacity: o.op ?? 1 }); worldPatch(m, { lf: 0, ...o.patch }); ENV.add(m); return m; }

// ---------- 窓ガラス（奥に部屋の奥行きが見える） ----------
const ROOM = `
 vec3 room(vec2 uv,vec3 v,float id,float lit){vec2 f=fract(uv);vec3 p=vec3(f,0.);vec3 b=(step(0.,v)-p*1.)/v;vec3 d=vec3(v.x,v.y,-abs(v.z));float dz=2.2;vec3 t=vec3(d.x>0.?(1.-f.x)/d.x:-f.x/d.x,d.y>0.?(1.-f.y)/d.y:-f.y/d.y,dz/max(-d.z,1e-3));float m=min(min(t.x,t.y),t.z);vec3 h=vec3(f,0.)+d*m;vec3 c;float dep=clamp(-h.z/dz,0.,1.);if(m==t.z){c=vec3(.30,.29,.26);c*=.8+.3*step(.35,h.y);if(h.x>.2&&h.x<.8&&h.y>.32&&h.y<.75)c=vec3(.09,.14,.12);}else if(m==t.y){c=d.y>0.?vec3(.42,.42,.40):vec3(.24,.19,.14);if(d.y>0.&&abs(fract(h.x*2.)-.5)<.07&&abs(fract(h.z*1.3)-.5)<.36)c+=vec3(1.2,1.25,1.2)*lit;}else c=vec3(.34,.33,.30);c*=mix(1.,.16,dep)*(.35+lit*.9);
 float cu=fract(id*7.31);if(cu>.45){float w=(cu-.45)*1.1;float s=fract(id*3.7)>.5?f.x:1.-f.x;if(s<w){float fo=.78+.22*sin(f.x*90.);c=mix(vec3(.62,.60,.54),vec3(.5,.56,.52),fract(id*11.))*fo*.62;}}return c;}`;
export const GU = { uLit: { value: 0 } };
export function glassMat(o = {}) { // 外から見る窓。uv=何枚目の窓か
  const k = 'glass' + (o.k || ''); if (matC[k]) return matC[k]; const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: o.r ?? .06, metalness: 0, vertexColors: true, map: maps('plastic').col });
  worldPatch(m, { noN: 1, lf: 0, uniforms: GU, pars: 'uniform float uLit;' + ROOM, color: `vec2 gu=vMapUv;float gid=lh(vec3(floor(gu),floor(vW3.x*.0+2.)));vec3 gz=normalize(vWN),gx=normalize(cross(vec3(0,1,0),gz)),gv=normalize(vW3-cameraPosition);float li=step(1.-uLit,lh(vec3(floor(gu)*3.1,5.)));vec3 gr=room(gu,vec3(dot(gv,gx)/${(o.w || 1).toFixed(2)},gv.y/${(o.h || 1).toFixed(2)},dot(gv,gz)),gid,li);diffuseColor.rgb=vec3(.0);`, end: `outgoingLight+=gr*gr*(vL.x*uWin*.9+li*vec3(1.6,1.45,1.1)*.6)*vColor.rgb;` }); ENV.add(m); return matC[k] = m;
}
export function paneMat() { // 室内から見る透明ガラス
  if (matC.pane) return matC.pane; const m = new T.MeshStandardMaterial({ color: '#dfeeee', roughness: .05, transparent: true, opacity: .10, depthWrite: false, side: T.DoubleSide }); worldPatch(m, { noN: 1, lf: 0, color: `{float d=ln3(vW3*3.)*.6+ln3(vW3*14.)*.4;diffuseColor.a=.05+.14*smoothstep(.45,.85,d);}`, end: `{float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);diffuseColor.a=clamp(diffuseColor.a+f*.55,0.,1.);}` }); ENV.add(m); return matC.pane = m;
}
export function setEnv(tex) { for (const m of ENV) { if (m.envMap !== tex) { const ch = !m.envMap != !tex; m.envMap = tex; if (ch) m.needsUpdate = true; } } }
export function addEnv(m, tex) { ENV.add(m); m.envMap = tex; }
export const glowMat = (c, k = 1) => { const m = new T.MeshBasicMaterial({ color: c, toneMapped: false }); m.color.multiplyScalar(k); return m; };
// 型板ガラス（光を通してにじむ）
export function frostMat() { if (matC.frost) return matC.frost; const m = new T.MeshStandardMaterial({ color: '#c8d4d2', roughness: .35, side: T.DoubleSide, vertexColors: true }); worldPatch(m, { noN: 1, lf: 0, color: '{float k=ln3(vW3*70.)*.6+ln3(vW3*160.)*.4;diffuseColor.rgb*=.55+.7*k;}', end: 'outgoingLight+=diffuseColor.rgb*uWin*FROSTK*step(.3,vColor.r);'.replace('FROSTK', '.55') }); ENV.add(m); return matC.frost = m; }
