// Bầu trời, nắng, sương, mây, nước hồ. Mọi vật liệu trong cảnh dùng chung bộ biến U.
import * as THREE from '../vendor/three.module.min.js';
import { LAKES, FAR, farLand, at, clamp, mix, smooth, hash, BASE, XMIN, XMAX, ZMIN, ZMAX } from './dat.js';
const V3 = THREE.Vector3, Col = c => new THREE.Color(c), PI = Math.PI, { sun } = window.DL;
export const U = {
  uFog: { value: Col('#cde') }, uGlow: { value: Col('#000') }, uTop: { value: Col('#48c') }, uSun: { value: new V3(0, 1, 0) }, uSunC: { value: Col('#fff') }, uLit: { value: Col('#fff') }, uDen: { value: 2.6e-5 }, uMist: { value: 0 },
  uTime: { value: 0 }, uNight: { value: 0 }, uSea: { value: 0 }, uTopo: { value: 0 }, uCovA: { value: null }, uCovB: { value: null }, uCover: { value: .42 },
  uBeamP: { value: new V3() }, uBeamD: { value: new V3(0, 0, 1) }, uBeam: { value: 0 }, uLamp: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) }   // đèn pha xe mình, bốn đèn đường gần nhất
};
export const NOISE = `float h2(vec2 p){ivec2 i=ivec2(floor(p));uint n=uint(i.x)*1597334677u^uint(i.y)*3812015801u;n=(n^(n>>15u))*2246822519u;n^=n>>13u;return float(n>>8u)*5.9604645e-8;}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
// Không khí: xa thì ngả màu trời, phía mặt trời ấm hơn; thung lũng thấp có sương đọng
export const AIR = `uniform vec3 uFog,uGlow,uTop,uSun,uSunC,uLit;uniform float uDen,uMist,uTime,uNight;
  vec3 air(vec3 d){vec2 a=normalize(d.xz+vec2(1e-4)),b=normalize(uSun.xz+vec2(1e-4));float g=max(dot(a,b),0.);return uFog+uGlow*(g*g*g)*(1.-.35*smoothstep(0.,.5,abs(d.y)/length(d)));}
  vec3 dome(vec3 d){return mix(air(d),uTop,pow(smoothstep(0.,.62,max(d.y,0.)),.55));}
  vec3 haze(vec3 c,vec3 d,float y){float r=length(d),f=1.-exp(-uDen*uDen*r*r-uDen*r*.35);if(uMist>.001){float m=uMist*(1.-exp(-r*.0011))*smoothstep(130.,-60.,y);f=1.-(1.-f)*(1.-m*.75);}return mix(c,air(d),f);}
  uniform vec3 uBeamP,uBeamD;uniform float uBeam;uniform vec4 uLamp[4];
  vec3 beam(vec3 p,vec3 n){vec3 d=p-uBeamP;float r=length(d);d/=max(r,.01);float a=dot(d,uBeamD),q=smoothstep(.80,.985,a)*1.+.16*smoothstep(.35,.9,a);return vec3(1.,.93,.80)*q*uBeam*(.42+.58*max(dot(n,-d),0.))*smoothstep(.0,1.6,r)/(1.+r*r*.0016);}
  vec3 lamps(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLamp[i].xyz-p;float r=dot(d,d);c+=uLamp[i].w*(max(dot(n,d)/sqrt(r+.01),0.)*.85+.15)/(1.+r*.022);}return c*vec3(1.,.64,.30)*uNight;}`;
export const airy = (m, key, o = {}) => {                                    // gắn sương và các đoạn mã riêng vào vật liệu của three.js
  m.fog = false; m.customProgramCacheKey = () => key; if (o.defines) m.defines = { ...m.defines, ...o.defines };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uTime;${o.vhead || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}`).replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvW=(modelMatrix*q).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${AIR}${NOISE}${o.head || ''}`).replace('#include <map_fragment>', `${o.nomap ? '' : '#include <map_fragment>'}\n${o.map || ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.bump || ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.glow || ''}\nif(uNight>.02){vec3 wn=inverseTransformDirection(normal,viewMatrix);totalEmissiveRadiance+=diffuseColor.rgb*(beam(vW,wn)${o.lamp === 0 ? '' : '+lamps(vW,wn)*.9'});}`).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=haze(gl_FragColor.rgb,vW-cameraPosition,vW.y);\n#include <tonemapping_fragment>');
    if (o.spec !== undefined) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directSpecular*=${o.spec.toFixed(2)};reflectedLight.indirectSpecular*=${Math.min(1, o.spec * 3).toFixed(2)};`);
    if (o.patch) o.patch(s);
  };
  return m;
};

// ---------------------------------------------------------------- Vòm trời có mây
const skyFrag = `${AIR}${NOISE}varying vec3 vD;uniform float uCover;
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.13+vec2(17.3,9.1);a*=.5;}return s;}
  void main(){vec3 d=normalize(vD),c=dome(d);float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,6.)*.10+pow(s,60.)*.28+pow(s,900.)*.9+smoothstep(.99990,.99996,s)*26.);
    if(uNight>.3&&d.y>.02){vec2 g=vec2(atan(d.z,d.x)*160.,d.y*230.);float r=h2(floor(g));c+=(uNight-.3)*1.2*step(.987,r)*smoothstep(.17,.02,length(fract(g)-.5))*(.25+.75*fract(r*77.))*smoothstep(.02,.3,d.y);}
    if(d.y>.012){vec2 p=d.xz/(d.y+.10)*1.15+uTime*.0022;float q=fb(p*1.3),n=q+.28*(fb(p*4.1+3.)-.5),k=smoothstep(1.-uCover-.13,1.-uCover+.20,n);
      float l=clamp((fb(p*1.3+normalize(uSun.xz+1e-4)*-.10)-q)*3.4+.55,0.,1.);vec3 w=mix(uTop*.34+uFog*.42,uFog*.62+uSunC*.62+uLit*.16,l)*mix(1.,.12,uNight*.85);w=mix(w,air(d),smoothstep(.22,.02,d.y)*.85);c=mix(c,w,k*smoothstep(.012,.10,d.y)*.93);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export const sky = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(60000, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: skyFrag })); m.renderOrder = -10; m.frustumCulled = false; return m };

// ---------------------------------------------------------------- Mặt hồ
export const water = () => {
  const P = [], I = []; LAKES.forEach(l => { const c = l.p.slice(0, -1).map(a => new THREE.Vector2(a[0], a[1])), n = P.length / 3; c.forEach(a => P.push(a.x, l.y, a.y)); THREE.ShapeUtils.triangulateShape(c, []).forEach(t => I.push(...t.map(i => i + n))) });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying vec3 vP;void main(){vP=position;vec4 v=viewMatrix*vec4(position,1.);v.xyz*=.9998;gl_Position=projectionMatrix*v;}',
    fragmentShader: `${AIR}${NOISE}varying vec3 vP;float wv(vec2 p){float t=uTime;return n2(p*.9+t*.55)*.5+n2(p*2.3-t*.8)*.3+n2(p*.13+t*.12)*.9+n2(p*6.1+t*1.6)*.12;}
      void main(){vec3 e=cameraPosition-vP;float r=length(e),k=1./(1.+r*.012);vec3 V=e/r;vec2 q=vP.xz;float h=wv(q),x=.35;vec3 N=normalize(vec3((h-wv(q+vec2(x,0.)))*(.55*k+.05),1.,(h-wv(q+vec2(0.,x)))*(.55*k+.05)));
      vec3 R=reflect(-V,N);R.y=abs(R.y)+.01;float fr=.03+.97*pow(1.-max(dot(V,N),0.),5.);vec3 deep=mix(vec3(.018,.06,.05),vec3(.03,.09,.075),n2(q*.02))*uLit*1.3;vec3 rf=dome(R)*.92;float bank=smoothstep(.16,.0,R.y);rf=mix(rf,rf*vec3(.32,.42,.30),bank*.75);
      vec3 c=mix(deep,rf,fr);c+=uSunC*pow(max(dot(R,uSun),0.),420.)*6.;gl_FragColor=vec4(haze(c,-e,vP.y),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.frustumCulled = false; return m;
};

// ---------------------------------------------------------------- Biển mây sáng sớm quanh Cầu Đất
export const DECK = 1538 - BASE;
export const cloudSea = small => {
  const st = small ? 320 : 190, [x0, z1] = at([11.70, 108.475]), [x1, z0] = at([12.03, 108.86]), [xa] = at([11.9, 108.535]), w = Math.round((x1 - x0) / st), h = Math.round((z1 - z0) / st), P = [], K = [], I = [];
  for (let r = 0; r <= h; r++) for (let c = 0; c <= w; c++) { const x = x0 + c * st, z = z0 + r * st, e = smooth(x0, xa, x) * smooth(0, 3500, z - z0) * smooth(0, 5000, z1 - z) * smooth(0, 6000, x1 - x); P.push(x, DECK, z); K.push(e < .02 ? -400 : DECK - farLand(x, z) - (1 - e) * 220) }
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const a = r * (w + 1) + c; if (Math.max(K[a], K[a + 1], K[a + w + 1], K[a + w + 2]) > -60) I.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('gap', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); const H = 'float hill(vec2 p){float t=uTime*.012;return n2(p*.0011+t)*.55+n2(p*.0031-t)*.3+n2(p*.008+t*2.)*.15;}';
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: `${NOISE}uniform float uTime;attribute float gap;varying float vG;varying vec3 vP;${H}void main(){vP=position;vP.y+=(hill(vP.xz)-.5)*85.;vG=gap+(vP.y-position.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${AIR}${NOISE}uniform float uSea;varying float vG;varying vec3 vP;${H}float hl(vec2 p){return hill(p)+n2(p*.021-uTime*.03)*.07+n2(p*.06)*.025;}
      void main(){vec3 e=vP-cameraPosition;float h=hl(vP.xz),k=60.;vec3 N=normalize(vec3(h-hl(vP.xz+vec2(k,0.)),.20,h-hl(vP.xz+vec2(0.,k))));float l=clamp(dot(N,uSun)*.8+.35,0.,1.);vec3 c=dome(vec3(0.,1.,0.))*.34+uFog*.42+uLit*.10;c=mix(c*.78,c+uSunC*.62,l*smoothstep(.2,.75,h));
      float a=smoothstep(-4.,46.,vG)*smoothstep(-10.,40.,cameraPosition.y-vP.y)*smoothstep(80.,600.,length(e))*uSea;gl_FragColor=vec4(haze(c,e,200.),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.renderOrder = 8; m.frustumCulled = false; return m;
};

// ---------------------------------------------------------------- Ánh sáng theo giờ
// độ cao mặt trời: đỉnh trời, chân trời, quầng nắng, độ sáng nắng, màu nắng, độ phơi sáng
const SKY = [[-18, '#040815', '#0b1222', '#000', 0, '#223', 1.5], [-10, '#08122b', '#162040', '#24182a', 0, '#334', 1.5], [-6, '#13264f', '#353f66', '#7c3d3e', 0, '#a66', 1.35], [-2, '#28508c', '#7680a2', '#c9653c', .25, '#ff8a55', 1.2], [1, '#3568a4', '#a3a3b0', '#e08a48', 1.6, '#ff9c5c', 1.08],
  [5, '#3a72b2', '#b4bdc8', '#c08a50', 3.1, '#ffbd80', 1], [14, '#3576bd', '#b3cadb', '#5f4a2c', 4.3, '#ffe2bd', .95], [40, '#2b69b4', '#aecbdf', '#14110c', 5, '#fff3e0', .92]].map(([a, t, h, g, i, c, e]) => ({ a, t: Col(t), h: Col(h), g: Col(g), i, c: Col(c), e }));
export const lights = () => { const L = { sun: new THREE.DirectionalLight('#fff', 3), hemi: new THREE.HemisphereLight('#fff', '#565', 1), group: new THREE.Group() }; L.group.add(L.sun, L.sun.target, L.hemi); return L };
export const daylight = (L, d, min) => {                                     // d: ngày, min: phút trong ngày. Trả về độ tối và độ phơi sáng
  const s = sun(d), noon = (s.rise + s.set) / 2, n = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5), dec = -.4092 * Math.cos(2 * PI / 365 * (n + 10)), la = .208, H = (min - noon) / 4 * PI / 180;
  const sa = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa), a0 = Math.acos(clamp((Math.sin(dec) - sa * Math.sin(la)) / (Math.cos(alt) * Math.cos(la)), -1, 1)), az = H > 0 ? 2 * PI - a0 : a0, deg = alt * 180 / PI;
  let i = 1; while (i < SKY.length - 1 && SKY[i].a < deg) i++; const a = SKY[i - 1], b = SKY[i], f = clamp((deg - a.a) / (b.a - a.a), 0, 1), night = 1 - smooth(-7, 1, deg), v = k => U[k].value;
  v('uSun').set(Math.sin(az) * Math.cos(alt), sa, -Math.cos(az) * Math.cos(alt)); v('uTop').copy(a.t).lerp(b.t, f); v('uFog').copy(a.h).lerp(b.h, f); v('uGlow').copy(a.g).lerp(b.g, f); v('uSunC').copy(a.c).lerp(b.c, f).multiplyScalar(clamp((deg + 5) / 6, 0, 1));
  U.uNight.value = night; U.uDen.value = mix(2.4e-5, 3.6e-5, Math.max(night * .4, Math.exp(-(((min - 372) / 75) ** 2)))); U.uMist.value = .85 * smooth(300, 350, min) * (1 - smooth(430, 540, min)); U.uSea.value = smooth(255, 300, min) * (1 - smooth(440, 520, min));
  const moon = night > .7, dir = moon ? new V3(-.42, .74, .52).normalize() : v('uSun').clone(); if (!moon && dir.y < .035) { dir.y = .035; dir.normalize() } L.dir = dir; L.sun.intensity = moon ? .62 * smooth(.7, 1, night) : mix(a.i, b.i, f) * (1 - smooth(.35, .7, night)); L.sun.color.copy(moon ? Col('#8fabe6') : v('uSunC').clone().lerp(Col('#fff'), .12));
  L.hemi.color.copy(v('uTop')).lerp(v('uFog'), .55); { const c = L.hemi.color, g = c.r * .3 + c.g * .6 + c.b * .1; c.lerp(new THREE.Color(g * 1.04, g, g * .97), .52) } L.hemi.color.lerp(Col('#7f98cc'), night * .5); L.hemi.groundColor.copy(Col('#6d6248')).lerp(v('uFog'), .15).multiplyScalar(mix(1, .25, night)); L.hemi.intensity = mix(1.55, .95, night); const l = clamp(.26 + Math.max(0, sa) * 1.05 + (1 - night) * .24, .12, 1); v('uLit').setRGB(l, l * mix(1, .97, night), l * mix(.97, 1.2, night)); return { night, deg, exposure: mix(a.e, b.e, f) };
};
