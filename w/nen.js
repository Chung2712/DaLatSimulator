// Nền đất tỉ lệ thật: ba lớp chi tiết (ô 2 m quanh xe, ô 8 m, ô 55 m phía xa), mặt đường có vạch, vỉa hè, cột điện, lan can đèo.
import * as THREE from '../vendor/three.module.min.js';
import { F, FAR, XMIN, XMAX, ZMIN, ZMAX, LL, at, dem, farLand, height, info, shore, segsNear, nearRoad, pointAt, EDGES, NODES, RAILS, clamp, mix, smooth, hash, vnoise, turn, BASE, tangent, CURB, deck, outs, inside } from './dat.js';
export { tangent };
import { U, airy, AIR } from './troi.js';
const V3 = THREE.Vector3, PI = Math.PI;
export const geom = (P, o = {}) => { const g = new THREE.BufferGeometry(), f = (k, a, n) => a && g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : Float32Array.from(a), n)); f('position', P, 3); f('normal', o.N, 3); f('uv', o.U, 2); f('color', o.C, 3); for (const k in o.x || {}) f(k, o.x[k][0], o.x[k][1]); if (o.I) g.setIndex(o.I.isBufferAttribute ? o.I : o.I); return g };

// ---------------------------------------------------------------- Ảnh vệ tinh: tô màu xa và cho biết chỗ nào là rừng, ruộng, nhà kính, phố
const vOf = lat => { const y = a => { const s = Math.sin(a * PI / 180); return Math.log((1 + s) / (1 - s)) }, n = y(12.06), b = y(11.845); return (y(lat) - b) / (n - b) };
export const SAT = { tex: null, w: 0, h: 0, a: null, x0: at([11.9, 108.30])[0], kx: 1 / (at([11.9, 108.615])[0] - at([11.9, 108.30])[0]), row: Float32Array.from({ length: Math.ceil((ZMAX - ZMIN) / 50) + 2 }, (_, i) => 1 - vOf(LL(0, ZMIN + i * 50)[0])) };
export const satU = x => (x - SAT.x0) * SAT.kx, satV = z => { const t = clamp((z - ZMIN) / 50, 0, SAT.row.length - 1.001), i = t | 0; return mix(SAT.row[i], SAT.row[i + 1], t - i) };
export const cover = { l: 0, rg: 1, g: 0 };                                  // độ sáng, tỉ lệ đỏ trên lục, độ xanh
export const look = (x, z) => { const c = clamp(satU(x) * SAT.w | 0, 0, SAT.w - 1), r = clamp(satV(z) * SAT.h | 0, 0, SAT.h - 1), k = (r * SAT.w + c) * 3, R = SAT.a[k], G = SAT.a[k + 1], B = SAT.a[k + 2]; cover.l = R * .3 + G * .6 + B * .1; cover.rg = R / (G + .001); cover.g = G - Math.max(R, B); return cover };
export const wood = (x, z) => { look(x, z); return cover.g > .024 && cover.l < .082 };

// ---------------------------------------------------------------- Vật liệu mặt đất
const HEAD = `uniform mediump sampler2DArray uDat;uniform sampler2D uCovA,uCovB;
  float cov(sampler2D t,float s){return texelFetch(t,ivec2(mod(floor(vW.xz/s),64.)),0).r;}
  vec3 mt(float l,vec2 q,float s){return texture(uDat,vec3(q/s,l)).rgb;}`;
export const DAT = { value: null };
const groundMat = lod => airy(new THREE.MeshStandardMaterial({ map: SAT.tex, roughness: 1, metalness: 0, envMapIntensity: .25 }), 'dat' + lod, {
  spec: .08, lamp: 0, uniforms: { uDat: DAT }, vhead: lod < 2 ? 'attribute vec4 aG;varying vec4 vG;' : '', vert: lod < 2 ? 'vG=aG;' : '',
  head: HEAD + (lod < 2 ? 'varying vec4 vG;' : ''),
  map: `${lod === 1 ? 'if(cov(uCovA,64.)>.5)discard;' : lod === 2 ? 'if(cov(uCovB,256.)>.5)discard;' : ''}
    vec3 st=diffuseColor.rgb;float lm=dot(st,vec3(.3,.6,.1)),gm=st.g-max(st.r,st.b),dc=distance(vW,cameraPosition);vec2 q=vW.xz;
    float fo=smoothstep(.012,.03,gm)*(1.-smoothstep(.07,.105,lm)),pale=smoothstep(.17,.34,lm),rg=st.r/(st.g+.002),soil=smoothstep(.92,1.15,rg)*smoothstep(.10,.2,lm);
    vec3 fc=mix(vec3(lm),st,.82)*mix(.92,.50,smoothstep(.08,.4,lm))*vec3(.98,.93,.92);                     // màu xa, dịu bớt cho giống mắt nhìn
    float a1=n2(q*.021),a2=n2(q*.13),a3=n2(q*.0063+5.);
    #if ${lod < 2 ? 1 : 0}
    float k=1.-smoothstep(${lod ? '500.,1500.' : '140.,420.'},dc),e=vG.x,steep=1.-normalize(vNw).y;
    vec3 tg=mt(0.,q,3.1)*.62+mt(0.,q.yx+7.,11.3)*.38,tl=mt(1.,q,3.7),ts=mt(2.,q,4.3)*.6+mt(2.,q.yx,13.)*.4,tv=mt(7.,q,2.6),tr=mt(3.,vec2(q.x*.7+q.y*.7,vW.y),5.2);
    vec3 tint=mix(vec3(.62,.66,.52),vec3(1.06,.96,.72),a1*.7+a2*.3);vec3 g=tg*tint*mix(.82,1.08,smoothstep(.05,.16,lm));
    g=mix(g,tg*vec3(1.35,1.02,.75),smoothstep(.55,.85,a2)*.5);g=mix(g,tl*vec3(.92,.88,.80),clamp(fo*1.15+smoothstep(.62,.8,a1)*.35,0.,.94));g=mix(g,ts*.82,soil*(.45+.4*a2));
    float rock=smoothstep(.20,.42,steep+ (a2-.5)*.10);g=mix(g,mix(ts*.86,tr,smoothstep(.34,.55,steep+(a1-.5)*.2)),rock*step(e,29.)*.92);g=mix(g,mix(tg*vec3(.9,.95,.8),tr*.75,rock),smoothstep(29.,29.5,e)*rock*.8);
    if(vG.z<-.02){float u=smoothstep(.12,.55,-vG.z-(a2-.5)*.35-(n2(q*.045+31.)-.5)*.35);vec3 cc=mt(6.,q,3.4)*.62+mt(6.,q.yx+5.,9.1)*.38;cc*=mix(vec3(.80,.77,.72),vec3(1.04,1.02,.98),a1)*mix(.78,1.,smoothstep(.2,.5,n2(q*.9)));float jn=min(abs(fract(q.x/3.1)-.5),abs(fract(q.y/3.1)-.5));cc*=1.-.22*(1.-smoothstep(.0,.02,jn))*(1.-smoothstep(20.,60.,dc));g=mix(g,mix(cc,tv*.9,smoothstep(.55,.75,n2(q*.21+11.))*.7),u*.94);}
    if(vG.z>.01){float w=vG.y/1.7,aw=fwidth(w),r=smoothstep(.20,.40,abs(fract(w)-.5))*(1.-smoothstep(.35,.9,aw));vec3 tc=mix(vec3(.060,.118,.026)*(.70+.65*n2(q*1.3)+.25*a2),mix(ts*.45,tg*.7,.4),mix(r,.28,smoothstep(.35,.9,aw)));g=mix(g,tc,smoothstep(.2,.6,vG.z));}
    float gr=1.-smoothstep(.15,1.5+a2*1.6,e);g=mix(g,mix(tv,ts*.9,smoothstep(.35,.75,a1))*.9,gr*.95);
    vec3 nt=mix(g,g*clamp(fc/(dot(g,vec3(.33))+.02),.55,1.5),.38);diffuseColor.rgb=mix(fc*(.86+.28*a2),nt,k);
    #else
    diffuseColor.rgb=fc*(.82+.36*a2*(1.-smoothstep(1500.,6000.,dc))+.18*smoothstep(1500.,6000.,dc));
    #endif
    {float cn=n2(q*.115)*.6+n2(q*.31)*.4,z=smoothstep(${lod === 0 ? '9000.,9001.' : '260.,1100.'},dc)*(1.-smoothstep(5000.,12000.,dc));diffuseColor.rgb*=mix(1.,.55+.95*cn,fo*z*.85);}
    if(uTopo>.001){float el=vW.y+${BASE}.;vec3 tc=mix(vec3(.62,.70,.45),vec3(.22,.42,.24),smoothstep(1050.,1500.,el));tc=mix(tc,vec3(.44,.47,.28),smoothstep(1520.,1760.,el));tc=mix(tc,vec3(.76,.74,.64),smoothstep(1800.,2120.,el));
      float e1=el/25.,e2=el/100.,w1=fwidth(e1),w2=fwidth(e2),l1=(1.-smoothstep(w1*.7,w1*1.5,abs(fract(e1-.5)-.5)))*(1.-smoothstep(.12,.4,w1)),l2=(1.-smoothstep(w2*.9,w2*1.9,abs(fract(e2-.5)-.5)))*(1.-smoothstep(.15,.5,w2));diffuseColor.rgb=mix(diffuseColor.rgb,tc*(1.-.25*l1-.4*l2),uTopo);}`,
  bump: `{float z=1.-smoothstep(30.,900.,dc),s=${lod ? '.10' : '.55'};float a=n2(q*s),b=n2((q+vec2(1.,0.))*s),c=n2((q+vec2(0.,1.))*s);normal=normalize(normal+(viewMatrix*vec4((a-b)*.55,0.,(a-c)*.55,0.)).xyz*z);}`,
  glow: `if(uNight>.01&&dc>700.){float cl=n2(q/58.);vec3 lp=mix(vec3(1.,.52,.18),vec3(1.,.40,.50),smoothstep(.62,.8,n2(q/190.)));totalEmissiveRadiance+=uNight*lp*smoothstep(.2,.42,lm)*(.03+.42*smoothstep(.42,.7,cl))*smoothstep(700.,2600.,dc);}${lod < 2 ? 'if(uNight>.01)totalEmissiveRadiance+=uNight*diffuseColor.rgb*vec3(1.,.62,.28)*vG.w*2.4;' : ''}`,
  patch: s => { s.uniforms.uDat = DAT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNw=normal;'); s.fragmentShader = s.fragmentShader.replace('varying vec3 vW;', 'varying vec3 vW;varying vec3 vNw;uniform float uTopo;') }
});

// ---------------------------------------------------------------- Ô địa hình
const GRID = new Map(), grid = n => {                                        // chỉ số tam giác dùng chung, có viền rũ xuống che khe
  if (GRID.has(n)) return GRID.get(n); const w = n + 1, I = [], rim = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const a = r * w + c; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) }
  for (let c = 0; c < n; c++) rim.push(c); for (let r = 0; r < n; r++) rim.push(r * w + n); for (let c = n; c > 0; c--) rim.push(n * w + c); for (let r = n; r > 0; r--) rim.push(r * w); rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], c = w * w + i, d = w * w + (i + 1) % rim.length; I.push(a, b, c, b, d, c) });
  const o = { I: new THREE.BufferAttribute(new Uint16Array(I), 1), rim }; GRID.set(n, o); return o;
};
export const TEA = [];                                                       // tâm đồi chè [x, z, bán kính]
{ const p = window.DL.T.places; if (p.cd) TEA.push([...at(p.cd.at), 700]) }
export const teaRow = (x, z, mid) => { const S = 74, i = Math.floor((x + (mid ? 0 : 9 * Math.sin(z * .031))) / S), j = Math.floor((z + (mid ? 0 : 9 * Math.sin(x * .027))) / S), cx = (i + .5) * S, cz = (j + .5) * S, gx = dem(cx + 25, cz) - dem(cx - 25, cz), gz = dem(cx, cz + 25) - dem(cx, cz - 25), a = Math.atan2(gx, gz) + (hash(i, j) - .5) * .25, u = Math.sin(a) * x + Math.cos(a) * z; teaRow.a = a; teaRow.edge = Math.min((x + 9 * Math.sin(z * .031)) / S - i, i + 1 - (x + 9 * Math.sin(z * .031)) / S, (z + 9 * Math.sin(x * .027)) / S - j, j + 1 - (z + 9 * Math.sin(x * .027)) / S) * S; return u };
export const teaAt = (x, z) => { let t = 0; for (const q of TEA) t = Math.max(t, 1 - smooth(q[2] * .82, q[2], Math.hypot(x - q[0], z - q[1]))); return t };
export const lampsNear = { fn: () => 0 }, townAt = { fn: () => 0 };
const tile = (x0, z0, S, n, drop, mat, near) => {
  const w = n + 3, st = S / n, H = new Float32Array(w * w), E = new Float32Array(w * w), C = new Float32Array(w * w); for (let r = 0; r < w; r++) for (let c = 0; c < w; c++) { const k = r * w + c; H[k] = height(x0 + (c - 1) * st, z0 + (r - 1) * st); E[k] = info.e; C[k] = info.cut }
  const { I, rim } = grid(n), m = n + 1, N = m * m + rim.length, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), T = new Float32Array(N * 2), G = new Float32Array(N * 4); let lo = 1e9, hi = -1e9;
  for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) {
    const i = r * m + c, k = (r + 1) * w + c + 1, x = x0 + c * st, z = z0 + r * st, h = H[k], nx = (H[k - 1] - H[k + 1]) / 2 / st, nz = (H[k - w] - H[k + w]) / 2 / st, l = Math.hypot(nx, 1, nz); let tea = teaAt(x, z), row = 0; if (tea) { row = teaRow(x, z); if (teaRow.edge < 2.2 || E[k] < 3 || wood(x, z)) tea = 0 }
    P[i * 3] = x - x0; P[i * 3 + 1] = h; P[i * 3 + 2] = z - z0; Q[i * 3] = nx / l; Q[i * 3 + 1] = 1 / l; Q[i * 3 + 2] = nz / l; T[i * 2] = satU(x); T[i * 2 + 1] = satV(z); G[i * 4] = Math.min(30, E[k]); G[i * 4 + 1] = row % 340; G[i * 4 + 2] = tea || (near && E[k] < 29 ? -townAt.fn(x, z) : 0); G[i * 4 + 3] = near ? lampsNear.fn(x, z) : 0; if (h < lo) lo = h; if (h > hi) hi = h;
  }
  rim.forEach((a, j) => { const i = m * m + j; for (let q = 0; q < 3; q++) { P[i * 3 + q] = P[a * 3 + q]; Q[i * 3 + q] = Q[a * 3 + q] } P[i * 3 + 1] -= drop; T[i * 2] = T[a * 2]; T[i * 2 + 1] = T[a * 2 + 1]; for (let q = 0; q < 4; q++) G[i * 4 + q] = G[a * 4 + q] });
  const g = geom(P, { N: Q, U: T, I, x: { aG: [G, 4] } }); g.boundingSphere = new THREE.Sphere(new V3(S / 2, (lo + hi) / 2, S / 2), Math.hypot(S / 2, S / 2, (hi - lo) / 2 + drop)); const e = new THREE.Mesh(g, mat); e.position.set(x0, 0, z0); e.receiveShadow = true; e.matrixAutoUpdate = false; e.updateMatrix(); return e;
};

// ---------------------------------------------------------------- Thông tin dọc đường: gần ngã giao, có nhà hai bên, vực bên nào
const detail = e => {
  if (e.J) return e; const n = e.X.length, A = NODES[e.a].e.length > 2, B = NODES[e.b].e.length > 2; e.J = new Float32Array(n); e.K = new Float32Array(n); e.D = [new Float32Array(n), new Float32Array(n)]; e.O = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    e.J[i] = Math.min(A ? e.S[i] : 99, B ? e.L - e.S[i] : 99, 99); const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); if (b - a > 2) e.K[i] = Math.abs(turn(Math.atan2(e.X[b] - e.X[i], e.Z[b] - e.Z[i]) - Math.atan2(e.X[i] - e.X[a], e.Z[i] - e.Z[a]))) / (e.S[b] - e.S[a]) * 2;
    const [tx, tz] = tangent(e, i); for (const s of [0, 1]) { const o = (s ? -1 : 1) * (e.w + 9); e.D[s][i] = e.Y[i] - dem(e.X[i] - tz * o, e.Z[i] + tx * o) } if (e.J[i] < 26) { const r = nearRoad(e.X[i], e.Z[i], 12, undefined, e); if (r && r.d < r.e.w + .4) e.O[i] = 1 }
  } return e;
};
export const built = (e, i, side) => { if (!e.H) return 0; let s = 0; for (let k = -3; k <= 3; k++) { const v = e.H[clamp(i + k, 0, e.H.length - 1)]; if (v & (side > 0 ? 1 : 2)) s++ } return s / 7 };   // nhà bên phải (side 1) hay bên trái

// ---------------------------------------------------------------- Mặt đường
const roadMat = () => airy(new THREE.MeshStandardMaterial({ roughness: .94, metalness: 0, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'duong', {
  lamp: 0, uniforms: { uDat: DAT }, vhead: 'attribute vec4 aR;attribute vec3 aJ;varying vec4 vR;varying vec3 vJ;', vert: 'vR=aR;vJ=aJ;', head: `uniform mediump sampler2DArray uDat;uniform vec4 uRoute;varying vec4 vR;varying vec3 vJ;vec3 mt(float l,vec2 q,float s){return texture(uDat,vec3(q/s,l)).rgb;}float ln(float d,float w){float a=fwidth(d)*.8;return 1.-smoothstep(w-a,w+a,abs(d));}`,
  map: `vec2 q=vW.xz;float a=vR.x,s=vR.y,w=vR.z,cd=floor(vR.w+.5),dc=distance(vW,cameraPosition),nz=n2(q*1.7)*.55+n2(q*6.3)*.45,lo=n2(q*.07);float wet=0.;
    if(cd<64.){
      vec3 c=mt(4.,q,4.)*.6+mt(4.,q.yx+3.,13.7)*.4;c*=mix(.80,1.12,lo);float cl=mod(cd,8.),one=step(8.,mod(cd,16.)),pas=step(16.,mod(cd,32.)),mk=vJ.x*(1.-smoothstep(120.,260.,dc)*.4);
      float tr=abs(abs(a)-w*.5);c*=1.-.10*(smoothstep(1.1,.8,tr)*smoothstep(.3,.55,tr));c*=1.-.20*smoothstep(.72,.9,n2(q*vec2(.31,.33)+20.))*(1.-smoothstep(60.,200.,dc));   // vệt bánh, miếng vá
      float wh=0.,ye=0.,wear=smoothstep(.12,.52,nz+.12);
      if(cl<3.5){if(one<.5){float d=pas>.5?1.:step(fract(s/9.),.36);ye=ln(a,.065)*d;}else if(w>3.5)wh=ln(a,.06)*step(fract(s/9.),.36);if(cl<1.5||pas>.5)wh=max(wh,ln(abs(a)-w+.30,.07)*smoothstep(.3,.8,vNl.y));}
      if(vJ.y>.5&&mod(cd,64.)>31.5&&w>3.3)wh=max(wh,smoothstep(.45,.5,abs(fract(a/1.05)-.5)*2.-.0)*step(vJ.z,10.6)*step(7.4,vJ.z)*step(abs(a),w-.5));
      c=mix(c,vec3(.60,.60,.57),wh*wear*mk*.88);c=mix(c,vec3(.62,.40,.05),ye*wear*mk*.88);
      float ed=smoothstep(w-.75,w-.02,abs(a)+(n2(q*.8)-.5)*.75);c=mix(c,mt(2.,q,4.3)*.55+mt(7.,q,2.6)*.25,ed*vNl.y*(cl<1.5?.40:.58)*(mod(cd,64.)>31.5?.6:1.));diffuseColor.rgb=c;
    }else if(cd<80.5)diffuseColor.rgb=mt(6.,vec2(s,vW.y*2.+a),1.9)*mix(.72,1.,nz)*.86;                                        // bó vỉa
    else if(cd<81.5)diffuseColor.rgb=mt(5.,vec2(s,a),3.2)*mix(.62,.92,nz*.5+lo*.5);                                           // vỉa hè
    else diffuseColor.rgb=mt(7.,q,2.6)*.8;`,
  rough: 'roughnessFactor=mix(roughnessFactor,.42,uMist*.7*smoothstep(.35,.7,lo));', bump: '{float z=1.-smoothstep(6.,45.,dc);float g=n2(q*21.),h=n2((q+vec2(.03,0.))*21.),i=n2((q+vec2(0.,.03))*21.);normal=normalize(normal+(viewMatrix*vec4((g-h)*.30,0.,(g-i)*.30,0.)).xyz*z);}',
  glow: 'if(uNight>.01)totalEmissiveRadiance+=uNight*diffuseColor.rgb*vec3(1.,.62,.28)*max(0.,vNl.x)*2.4;', patch: s => { s.vertexShader = s.vertexShader.replace('varying vec4 vR;', 'varying vec4 vR;attribute vec2 aL;varying vec2 vNl;').replace('vR=aR;', 'vR=aR;vNl=aL;'); s.fragmentShader = s.fragmentShader.replace('varying vec4 vR;', 'varying vec4 vR;varying vec2 vNl;') }
});
// Bề rộng vỉa hè ở đỉnh i, bên d của cạnh e; 0 là không có
const paved = (e, i, d) => { if (e.c > 5) return 0; detail(e); if (e.O[i] || built(e, i, d) <= .42) return 0; const sw = e.c < 4 ? 2.1 : 1.15; if (e.J[i] > 22 && i > 2 && i < e.X.length - 3) return sw; const [tx, tz] = tangent(e, i), o = d * (e.w + sw * .6), q = nearRoad(e.X[i] - tz * o, e.Z[i] + tx * o, 14, undefined, e); return !q || q.d > q.e.w + .5 ? sw : 0 }; CURB.fn = paved;
const roadMesh = (x0, z0, S, mat) => {
  const P = [], N = [], R = [], J = [], L = [], I = [], runs = new Map(), inx = x => x >= x0 && x < x0 + S, inz = z => z >= z0 && z < z0 + S;
  segsNear(x0 + S / 2, z0 + S / 2, S / 2, (e, i) => { const x = (e.X[i] + e.X[i - 1]) / 2, z = (e.Z[i] + e.Z[i - 1]) / 2; if (inx(x) && inz(z)) { if (!runs.has(e)) runs.set(e, []); runs.get(e).push(i) } });
  const strip = (rows, flip) => { rows.forEach((r, j) => { r.forEach((v, k) => { P.push(v[0] - x0, v[1], v[2] - z0); N.push(v[3], v[4], v[5]); R.push(v[6], v[7], v[8], v[9]); J.push(v[10], v[11], v[12]); L.push(v[13], v[14] ?? 1) }); if (j) { const m = r.length, o = P.length / 3 - m; for (let k = 0; k < m - 1; k++) { const a = o - m + k, b = o + k; flip ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b) } } }) };
  const joint = k => {
    const O = outs(k), n = NODES[k]; if (O.length < 2) return; O.forEach((p, j) => {
      const m = O[(j + 1) % O.length], gap = ((m.t - p.t) % (2 * PI) + 2 * PI) % (2 * PI) - PI; if (gap < .004) return; const cnt = Math.max(1, Math.ceil(gap / .2)), mid = Math.max(p.e.w, m.e.w), code = Math.min(p.e.c, m.e.c), lit = lampsNear.fn(n.x, n.z), o = P.length / 3, put = (x, y, z, a, w) => { P.push(x - x0, y, z - z0); N.push(0, 1, 0); R.push(a, 0, w, code); J.push(0, 0, 99); L.push(lit, 1) };
      put(n.x, Math.max(deck(p.e, p.i, 0), deck(m.e, m.i, 0)), n.z, 0, mid); const arc = [], y0 = deck(p.e, p.i, p.i ? p.e.w : -p.e.w), y1 = deck(m.e, m.i, m.i ? -m.e.w : m.e.w); for (let i = 0; i <= cnt; i++) { const f = i / cnt, t = p.t + PI / 2 + gap * f, w = mix(p.e.w, m.e.w, f), y = mix(y0, y1, f); arc.push([Math.sin(t), Math.cos(t), w, y]); put(n.x + Math.sin(t) * w, y, n.z + Math.cos(t) * w, w, w); if (i) I.push(o, o + i, o + i + 1) }
      const s0 = paved(p.e, p.i, p.i ? 1 : -1), s1 = paved(m.e, m.i, m.i ? -1 : 1); if (s0 && s1 && gap > .05) strip(arc.map(([sx, cz, w, y], i) => { const sw = mix(s0, s1, i / cnt); return [[0, 0, 80], [.03, .15, 80], [.2, .15, 80], [.2, .15, 81], [sw, .17, 81], [sw + .05, -.7, 80]].map(([a, h, c], j) => [n.x + sx * (w + a), y - .005 + h, n.z + cz * (w + a), j ? 0 : -sx, j ? 1 : .2, j ? 0 : -cz, a, i / cnt * gap * w, w, c, 0, 0, 0, lit]) }), 0);
    });
  };
  for (const [e, l] of runs) {
    detail(e); l.sort((a, b) => a - b); for (let u = 0; u < l.length;) {
      let v = u; while (v + 1 < l.length && l[v + 1] === l[v] + 1) v++; const A = l[u] - 1, B = l[v], rows = [], urb = e.c < 6, side = [[], []];
      const row = (X, Z, Y, tx, tz, s, i, sl) => {
        const pas = e.c < 4 && !e.one && (e.K[i] > .012 || e.D[0][i] > 3.5 || e.D[1][i] > 3.5) ? 16 : 0, town = built(e, i, 1) + built(e, i, -1) > .5 ? 32 : 0, code = e.c + (e.one ? 8 : 0) + pas + town, mark = e.O[i] ? 0 : smooth(1, 4, e.J[i] - 1), lit = lampsNear.fn(X, Z), nx = -tx * sl, nz = -tz * sl, r = [];
        const end = Math.min(s, e.L - s) < 12, du = [1, -1].map(d => end && inside(X - tz * d * (e.w - .3), Z + tx * d * (e.w - .3), e) ? 0 : 1); for (const f of [-1, -.5, 0, .5, 1]) { const a = f * e.w; r.push([X - tz * a, deck(e, i, a), Z + tx * a, nx, 1, nz, a, s, e.w, code, mark, town ? 1 : 0, e.J[i], lit, f > 0 ? du[0] : du[1]]) } rows.push(r);
        for (const k of [0, 1]) {                                            // vỉa hè chỗ có nhà
          const d = k ? -1 : 1, sw = paved(e, i, d), o = sw > 0;
          if (!o) { if (side[k].length > 1) strip(side[k], k); side[k] = []; continue } const c = [[0, 0, 80], [.03, .15, 80], [.2, .15, 80], [.2, .15, 81], [sw, .17, 81], [sw + .05, -.7, 80]];
          side[k].push(c.map(([a, y, m], j) => { const f = d * (e.w + a); return [X - tz * f, Y + .015 + y + (e.bk ? e.bk[i] * f : 0), Z + tx * f, j === 0 ? tz * d : nx, j === 0 ? .2 : 1, j === 0 ? -tx * d : nz, a, s, e.w, m, 0, 0, 0, lit] }));
        }
      };
      for (let i = A; i <= B; i++) { const [tx, tz] = tangent(e, i), a = Math.max(0, i - 1), b = Math.min(e.X.length - 1, i + 1), sl = (e.Y[b] - e.Y[a]) / (e.S[b] - e.S[a] || 1); row(e.X[i], e.Z[i], e.Y[i], tx, tz, e.S[i], i, sl) }
      for (let j = 1, g = [rows[0]]; j <= rows.length; j++) { const r = rows[j]; if (!r) { if (g.length > 1) strip(g, 0); break } const k = r[0][9]; if (g[g.length - 1][0][9] !== k) { if (g.length > 1) strip(g, 0); g = [rows[j - 1].map(v => { const q = v.slice(); q[9] = k; return q })] } g.push(r) } for (const k of [0, 1]) if (side[k].length > 1) strip(side[k], k); u = v + 1;
    }
    if (l[0] === 1 && NODES[e.a].e[0] === e) joint(e.a); if (l[l.length - 1] === e.X.length - 1 && NODES[e.b].e[0] === e && e.b !== e.a) joint(e.b);
  }
  if (!I.length) return null; const g = geom(P, { N, I, x: { aR: [R, 4], aJ: [J, 3], aL: [L, 2] } }); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(x0, 0, z0); m.receiveShadow = true; m.renderOrder = 1; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
};

// ---------------------------------------------------------------- Bộ ghép khối nhỏ: cột, lan can, cọc tiêu
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = [] }
  tri(v, n, c) { const o = this.P.length / 3; for (const p of v) { this.P.push(...p); this.N.push(...n); this.C.push(...c) } for (let i = 2; i < v.length; i++) this.I.push(o, o + i - 1, o + i) }
  box(x, y, z, w, h, d, a, c) { const s = Math.sin(a), k = Math.cos(a), f = (u, v, t) => [x + u * k + t * s, y + v, z - u * s + t * k], r = (u, t) => [u * k + t * s, 0, -u * s + t * k]; w /= 2; d /= 2; this.tri([f(-w, 0, d), f(w, 0, d), f(w, h, d), f(-w, h, d)], r(0, 1), c); this.tri([f(w, 0, -d), f(-w, 0, -d), f(-w, h, -d), f(w, h, -d)], r(0, -1), c); this.tri([f(w, 0, d), f(w, 0, -d), f(w, h, -d), f(w, h, d)], r(1, 0), c); this.tri([f(-w, 0, -d), f(-w, 0, d), f(-w, h, d), f(-w, h, -d)], r(-1, 0), c); this.tri([f(-w, h, d), f(w, h, d), f(w, h, -d), f(-w, h, -d)], [0, 1, 0], c) }
  rod(a, b, r0, r1, n, c) { const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = Math.abs(d.y) > .95 ? new V3(1, 0, 0) : new V3(-d.z, 0, d.x).normalize(), t = new V3().crossVectors(d, s), o = this.P.length / 3; for (let i = 0; i <= n; i++) { const q = i / n * 2 * PI, x = s.x * Math.cos(q) + t.x * Math.sin(q), y = s.y * Math.cos(q) + t.y * Math.sin(q), z = s.z * Math.cos(q) + t.z * Math.sin(q); for (const [p, r] of [[a, r0], [b, r1]]) { this.P.push(p[0] + x * r, p[1] + y * r, p[2] + z * r); this.N.push(x, y, z); this.C.push(...c) } if (i) this.I.push(o + i * 2 - 2, o + i * 2, o + i * 2 - 1, o + i * 2 - 1, o + i * 2, o + i * 2 + 1) } }
  mesh(mat, x0 = 0, z0 = 0) { if (!this.I.length) return null; const g = geom(this.P, { N: this.N, C: this.C, I: this.I }); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(x0, 0, z0); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); return m }
}
const lin = (r, g, b) => { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return [f(r), f(g), f(b)] };
export const CONC = lin(158, 154, 146), STEEL = lin(176, 182, 184), DARK = lin(34, 36, 38), RED = lin(196, 40, 32), WHITE = lin(228, 226, 220);
export const POLES = new Map(), SOLID = new Map();                           // cột theo ô 64 m; vật cứng để va chạm: [x, z, bán kính]
const poleSpots = e => {                                                     // cột điện cách nhau 34 m, có đèn ở phố
  if (e.P) return e.P; detail(e); e.P = []; if (e.c > 5 && e.c !== 7 || e.L < 30) return e.P; const side = hash(e.i, 5) < .5 ? 1 : -1, m = Math.max(1, Math.round(e.L / 34));
  for (let k = 0; k < m; k++) { const s = (k + .5) * e.L / m, i = clamp(Math.round(s / e.L * (e.X.length - 1)), 0, e.X.length - 1), q = pointAt(e, s), o = side * (e.w + (built(e, i, side) > .4 && e.c < 6 ? 1 : 1.5)), x = q.x - q.tz * o, z = q.z + q.tx * o, r = nearRoad(x, z, 12); if (r && r.d < r.e.w + .4 || e.J[i] < 7) { e.P.push(null); continue } const town = built(e, i, 1) + built(e, i, -1); e.P.push({ x, z, y: q.y, tx: q.tx, tz: q.tz, side, lamp: e.c < 5 && town > .35 || e.c < 2 && hash(e.i, k) < .5 ? 1 : 0 }) } return e.P;
};
export const lampSpots = e => { if (e.Lp) return e.Lp; e.Lp = []; for (const p of poleSpots(e)) if (p && p.lamp) e.Lp.push([p.x + p.tz * p.side * 2.3, p.y + 8.05, p.z - p.tx * p.side * 2.3]); return e.Lp };
lampsNear.fn = (x, z) => { let s = 0; const seen = lampsNear.seen; seen.clear(); segsNear(x, z, 24, e => { if (seen.has(e)) return; seen.add(e); for (const p of poleSpots(e)) if (p && p.lamp) { const lx = p.x + p.tz * p.side * 2.2, lz = p.z - p.tx * p.side * 2.2, d = (x - lx) ** 2 + (z - lz) ** 2; if (d < 620) s += 1 / (1 + d * .028) - .054 } }); return Math.min(1.3, s) }; lampsNear.seen = new Set();
const onTar = (x, z, m = .3) => { const r = nearRoad(x, z, 12); return r && r.d < r.e.w + m };   // có nằm trên mặt đường nào không
const propMesh = (x0, z0, S, M) => {
  const K = new Kit(), W = [], glow = [], solid = [], inn = (x, z) => x >= x0 && x < x0 + S && z >= z0 && z < z0 + S, seen = new Set(), rails = new Map();
  segsNear(x0 + S / 2, z0 + S / 2, S / 2 + 40, (e, i) => {
    if (!seen.has(e)) {
      seen.add(e); const P = poleSpots(e); P.forEach((p, k) => {
        if (!p || !inn(p.x, p.z)) return; const x = p.x - x0, z = p.z - z0, y = p.y - .4, a = Math.atan2(p.tx, p.tz), ax = -p.tz, az = p.tx; solid.push([p.x, p.z, .15]);
        K.rod([x, y, z], [x, y + 8.6, z], .17, .11, 6, CONC); K.box(x, y + 7.7, z, 1.5, .1, .1, a, CONC); K.box(x, y + 7.1, z, 1.1, .08, .08, a, CONC); for (const o of [-.65, -.25, .25, .65]) K.rod([x + ax * o, y + 7.8, z + az * o], [x + ax * o, y + 7.98, z + az * o], .045, .03, 4, [.32, .12, .08]); if (hash(p.x, p.z) < .22) K.box(x + ax * .34, y + 5.2, z + az * .34, .42, .62, .3, a, [.35, .37, .36]); if (hash(p.z, p.x) < .4) K.rod([x + ax * .2, y + 6.1, z + az * .2], [x + ax * .24, y + 6.1, z + az * .24], .3, .3, 7, DARK);
        if (p.lamp) { const o = -p.side; K.rod([x, y + 7.4, z], [x + ax * o * 2, y + 8.5, z + az * o * 2], .04, .035, 5, STEEL); K.box(x + ax * o * 2.3, y + 8.44, z + az * o * 2.3, .75, .1, .26, a, STEEL); glow.push(p.x + ax * o * 2.3, y + 8.42, p.z + az * o * 2.3) }
        const n = P[k + 1]; if (n) for (const [o, h] of [[-.65, 7.98], [-.25, 7.98], [.25, 7.98], [.65, 7.98], [-.5, 6.9], [.1, 6.3], [.16, 6.2]]) { let b = null; const l = Math.hypot(n.x - p.x, n.z - p.z), sg = h > 7 ? .5 : .85; for (let j = 0; j <= 7; j++) { const f = j / 7, c = [mix(p.x - p.tz * o, n.x - n.tz * o, f) - x0, mix(p.y, n.y, f) - .4 + h - 4 * sg * f * (1 - f) * l / 34, mix(p.z + p.tx * o, n.z + n.tx * o, f) - z0]; if (b) W.push(...b, ...c); b = c } }
      });
    }
    if (inn((e.X[i] + e.X[i - 1]) / 2, (e.Z[i] + e.Z[i - 1]) / 2)) { if (!rails.has(e)) rails.set(e, []); rails.get(e).push(i) }
  });
  for (const [e, l] of rails) {
    detail(e); for (const i of l) for (const k of [0, 1]) {                   // bên vực: hộ lan tôn sóng ở đường lớn, cọc tiêu ở đường nhỏ
      const d = k ? -1 : 1, D = Math.min(e.D[k][i], e.D[k][i - 1]); if (D < 2.4 || built(e, i, d) > .1 || e.O[i] || e.J[i] < 9 || e.c === 6) continue; const [ax, az] = tangent(e, i - 1), [bx, bz] = tangent(e, i), o = d * (e.w + .55), A = [e.X[i - 1] - az * o - x0, e.Y[i - 1], e.Z[i - 1] + ax * o - z0], B = [e.X[i] - bz * o - x0, e.Y[i], e.Z[i] + bx * o - z0], n = [az * d, 0, -ax * d]; if (onTar(A[0] + x0, A[2] + z0) || onTar(B[0] + x0, B[2] + z0) || onTar((A[0] + B[0]) / 2 + x0, (A[2] + B[2]) / 2 + z0)) continue;
      if (e.c < 3 && D > 3) { const q = [[.44, .02], [.52, -.05], [.60, .02], [.68, -.05], [.76, .02]]; for (let j = 1; j < 5; j++) { const [h0, u0] = q[j - 1], [h1, u1] = q[j], f = (V, h, u) => [V[0] + n[0] * u, V[1] + h, V[2] + n[2] * u], up = u1 > u0 ? -.6 : .6; for (const s of [1, -1]) { const m = [n[0] * s, up * s, n[2] * s], v = [f(A, h0, u0), f(B, h0, u0), f(B, h1, u1), f(A, h1, u1)]; K.tri(s * d > 0 ? v : v.reverse(), m, STEEL) } } K.box(A[0] - n[0] * .1, A[1] - .5, A[2] - n[2] * .1, .12, 1.28, .12, Math.atan2(ax, az), STEEL); solid.push([A[0] + x0, A[2] + z0, .25], [(A[0] + B[0]) / 2 + x0, (A[2] + B[2]) / 2 + z0, .25]) }
      else if (i % 1 === 0) { K.box(A[0], A[1] - .4, A[2], .15, 1.02, .15, Math.atan2(ax, az), WHITE); K.box(A[0], A[1] + .62, A[2], .16, .2, .16, Math.atan2(ax, az), RED); solid.push([A[0] + x0, A[2] + z0, .14]) }
    }
    if (e.c < 2) for (const i of l) if (Math.floor(e.S[i] / 1000 + hash(e.i, 9)) !== Math.floor(e.S[i - 1] / 1000 + hash(e.i, 9)) && !e.O[i]) { const [tx, tz] = tangent(e, i), o = e.w + 1, x = e.X[i] - tz * o - x0, z = e.Z[i] + tx * o - z0, a = Math.atan2(tx, tz); if (onTar(x + x0, z + z0)) continue; K.box(x, e.Y[i] - .3, z, .42, .92, .22, a, WHITE); K.box(x, e.Y[i] + .62, z, .43, .24, .23, a, e.c ? lin(222, 176, 30) : RED) }   // cột cây số
  }
  const o = [], m = K.mesh(M.kit, x0, z0); if (m) o.push(m); if (W.length) { const g = geom(W); g.computeBoundingSphere(); const w = new THREE.LineSegments(g, M.wire); w.position.set(x0, 0, z0); w.matrixAutoUpdate = false; w.updateMatrix(); o.push(w) } if (glow.length) { const g = geom(glow); g.computeBoundingSphere(); const p = new THREE.Points(g, M.lamp); p.renderOrder = 9; o.push(p) } return { o, solid };
};

// ---------------------------------------------------------------- Đường nhìn từ xa: dải mảnh cho cả vùng, ẩn chỗ đã có mặt đường chi tiết
const farRoads = () => {
  const g = new THREE.Group(), cls = [[0, 1], [2, 3], [4, 5, 6, 7]], px = [1.5, 1.05, .55]; cls.forEach((cs, j) => {
    const P = [], N = [], S = [], W = [], I = []; for (const e of EDGES) { if (!cs.includes(e.c)) continue; const st = j < 2 ? 2 : 3; for (let i = 0, first = true; ; i = Math.min(e.X.length - 1, i + st)) { const [tx, tz] = tangent(e, i); for (const s of [-1, 1]) { P.push(e.X[i], e.Y[i] + .3, e.Z[i]); N.push(-tz, tx); S.push(s); W.push(e.w) } const n = P.length / 3; if (!first) I.push(n - 4, n - 3, n - 2, n - 2, n - 3, n - 1); first = false; if (i === e.X.length - 1) break } }
    const q = geom(P, { I, x: { nrm: [N, 2], side: [S, 1], wid: [W, 1] } }), m = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uPx: { value: px[j] }, uK: farRoads.K }, vertexShader: 'attribute vec2 nrm;attribute float side,wid;uniform float uPx,uK;varying vec3 vP;varying float vF;void main(){vec4 c=viewMatrix*vec4(position,1.);float h=max(wid,uPx*uK*max(-c.z,1.));vF=clamp(wid/h,.32,1.);vec3 p=position;p.xz+=nrm*side*h;vP=p;vec4 v=viewMatrix*vec4(p,1.);v.xyz*=1.-.0012-1.2/max(-v.z,300.);gl_Position=projectionMatrix*v;}',
      fragmentShader: `${AIR}uniform sampler2D uCovA;varying vec3 vP;varying float vF;void main(){if(texelFetch(uCovA,ivec2(mod(floor(vP.xz/64.),64.)),0).r>.5)discard;vec3 c=vec3(.17,.17,.175)*uLit;c+=uNight*vec3(1.,.55,.22)*.13;gl_FragColor=vec4(haze(c,vP-cameraPosition,vP.y),vF*.9);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; m.renderOrder = 2; g.add(m);
  }); return g;
};
farRoads.K = { value: .001 }; export const farRoadK = farRoads.K;

// ---------------------------------------------------------------- Quản lý các ô quanh camera
const cover64 = () => { const t = new THREE.DataTexture(new Uint8Array(64 * 64), 64, 64, THREE.RedFormat); t.needsUpdate = true; return t }, slot = (x, z) => ((z % 64 + 64) % 64) * 64 + (x % 64 + 64) % 64;
export class Ground {
  constructor(scene, Q, hooks) {
    this.Q = Q; this.hooks = hooks; this.root = new THREE.Group(); scene.add(this.root); U.uCovA.value = cover64(); U.uCovB.value = cover64(); this.A = new Map(); this.B = new Map(); this.q = []; this.mats = [groundMat(0), groundMat(1), groundMat(2)]; this.road = roadMat();
    this.M = { kit: airy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .05, side: THREE.DoubleSide }), 'cot'), wire: new THREE.LineBasicMaterial({ color: '#17191b', transparent: true, opacity: .62 }), lamp: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uPxl: this.pxl = { value: 800 } }, vertexShader: 'uniform float uPxl;varying float vD;void main(){vec4 v=viewMatrix*vec4(position,1.);vD=-v.z;v.xyz*=.998;gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPxl*2.6/vD,2.,90.);}', fragmentShader: 'uniform float uNight;varying float vD;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4((vec3(1.,.62,.26)*pow(max(1.-r,0.),2.6)*.55+vec3(1.,.9,.7)*pow(max(1.-r*4.5,0.),1.5)*1.6)*uNight,1.);}' }) };
    this.base(); this.roads = farRoads(); scene.add(this.roads); const rp = []; for (const r of RAILS) for (let i = 1; i < r.length; i++) for (const o of [-.5, .5]) { const [ax, az] = r[i - 1], [bx, bz] = r[i], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * o, nz = (bx - ax) / l * o; rp.push(ax + nx, dem(ax, az) + .5, az + nz, bx + nx, dem(bx, bz) + .5, bz + nz) } this.rail = new THREE.LineSegments(geom(rp), new THREE.LineBasicMaterial({ color: '#5a5048' })); scene.add(this.rail);
  }
  base() {                                                                   // lớp xa: cả vùng 34 x 24 km, ô 55 m, cùng núi bao quanh
    const { w, h, sx, sz } = F, st = this.Q.small ? 2 : 1, W = (w - 1) / st + 1, H = (h - 1) / st + 1, P = new Float32Array(W * H * 3), N = new Float32Array(W * H * 3), T = new Float32Array(W * H * 2);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const i = r * W + c, x = F.x0 + c * sx * st, z = F.z0 - r * sz * st, nx = (dem(x - 30, z) - dem(x + 30, z)) / 60, nz = (dem(x, z - 30) - dem(x, z + 30)) / 60, l = Math.hypot(nx, 1, nz), k = shore(x, z), y = dem(x, z); P[i * 3] = x; P[i * 3 + 1] = (k && shore.d < 6 ? Math.min(y, k.y - 1.6) : y) - .8; P[i * 3 + 2] = z; N[i * 3] = nx / l; N[i * 3 + 1] = 1 / l; N[i * 3 + 2] = nz / l; T[i * 2] = satU(x); T[i * 2 + 1] = satV(z) }
    const A = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 3), uv: new THREE.BufferAttribute(T, 2) }, S = this.Q.small ? 45 : 70; for (let r0 = 0; r0 < H - 1; r0 += S) for (let c0 = 0; c0 < W - 1; c0 += S) { const r1 = Math.min(H - 1, r0 + S), c1 = Math.min(W - 1, c0 + S), I = []; for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) { const a = r * W + c; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W) } const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(I); let lo = 1e9, hi = -1e9; for (const i of I) { const y = P[i * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y } const a = r0 * W + c0, b = r1 * W + c1; g.boundingSphere = new THREE.Sphere(new V3((P[a * 3] + P[b * 3]) / 2, (lo + hi) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2), Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 2] - P[b * 3 + 2], hi - lo) / 2 + 40); const m = new THREE.Mesh(g, this.mats[2]); m.matrixAutoUpdate = false; this.root.add(m) }
    const f = FAR, p = [], cc = [], ii = [], c1 = new THREE.Color('#33502c'), c2 = new THREE.Color('#5d6b42'), c = new THREE.Color(), inn = i => p[i * 3] > XMIN && p[i * 3] < XMAX && p[i * 3 + 2] > ZMIN && p[i * 3 + 2] < ZMAX; for (let r = 0; r < f.h; r++) for (let q = 0; q < f.w; q++) { p.push(f.x0 + q * f.sx, f.H[r][q] - 12, f.z0 - r * f.sz); c.copy(c2).lerp(c1, clamp((f.H[r][q] + 900) / 900, 0, 1)).multiplyScalar(.62 + .3 * hash(r, q)); cc.push(c.r, c.g, c.b) } for (let r = 0; r < f.h - 1; r++) for (let q = 0; q < f.w - 1; q++) { const a = r * f.w + q; if (![a, a + 1, a + f.w, a + f.w + 1].every(inn)) ii.push(a, a + 1, a + f.w, a + 1, a + f.w + 1, a + f.w) } for (let i = 0; i < p.length / 3; i++) if (inn(i)) p[i * 3 + 1] -= 70;
    const g = geom(p, { C: cc, I: ii }); g.computeVertexNormals(); this.root.add(new THREE.Mesh(g, airy(new THREE.MeshLambertMaterial({ vertexColors: true }), 'xa', { color: 'diffuseColor.rgb*=.72+.56*(n2(vW.xz*.0021)*.5+n2(vW.xz*.012)*.5);' })));
  }
  want(cx, cy, cz) {                                                         // các ô cần có, gần làm trước
    const agl = cy - farLand(cx, cz), ra = agl > this.Q.ra * 1.4 ? 0 : this.Q.ra, rb = agl > 2600 ? 0 : this.Q.rb, L = []; const ring = (S, R, map, k) => { const n = Math.ceil(R / S), tx = Math.floor(cx / S), tz = Math.floor(cz / S); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = tx + i, z = tz + j, d = Math.hypot(Math.max(0, Math.abs((x + .5) * S - cx) - S / 2), Math.max(0, Math.abs((z + .5) * S - cz) - S / 2)); if (d < R && (x + 1) * S > XMIN + 60 && x * S < XMAX - 60 && (z + 1) * S > ZMIN + 60 && z * S < ZMAX - 60 && !map.has(x + ',' + z)) L.push([d * k, S, x, z]) } }; if (ra) ring(64, ra, this.A, 1); if (rb) ring(256, rb, this.B, .55); this.q = L.sort((a, b) => a[0] - b[0]);
    for (const [map, S, R] of [[this.A, 64, ra + 70], [this.B, 256, rb + 260]]) for (const [k, t] of map) { const d = Math.hypot(Math.max(0, Math.abs((t.x + .5) * S - cx) - S / 2), Math.max(0, Math.abs((t.z + .5) * S - cz) - S / 2)); if (d > R) this.drop(map, k, t, S) }
  }
  drop(map, k, t, S) { for (const o of t.o) { this.root.remove(o); o.geometry.dispose() } map.delete(k); const c = (S === 64 ? U.uCovA : U.uCovB).value; if (c.image.data[slot(t.x, t.z)] && t.on) { c.image.data[slot(t.x, t.z)] = 0; c.needsUpdate = true } if (S === 64) { SOLID.delete(k); this.hooks.gone(t) } }
  step(ms) {                                                                 // dựng dần trong mỗi khung hình
    const t0 = performance.now(); let n = 0; while (this.q.length && performance.now() - t0 < ms) {
      const [, S, x, z] = this.q.shift(), near = S === 64, map = near ? this.A : this.B, k = x + ',' + z; if (map.has(k)) continue; const t = { x, z, o: [], on: true }, add = o => { if (o) { this.root.add(o); t.o.push(o) } };
      add(tile(x * S, z * S, S, 32, near ? 2.5 : 9, this.mats[near ? 0 : 1], near)); if (near) { add(roadMesh(x * S, z * S, S, this.road)); const p = propMesh(x * S, z * S, S, this.M); p.o.forEach(add); SOLID.set(k, p.solid); this.hooks.made(t, x * S, z * S, S).forEach(add) }
      map.set(k, t); const c = (near ? U.uCovA : U.uCovB).value; c.image.data[slot(x, z)] = 255; c.needsUpdate = true; n++;
    } return n;
  }
  ready(x, z) { return this.A.has(Math.floor(x / 64) + ',' + Math.floor(z / 64)) }
}
export { detail };
