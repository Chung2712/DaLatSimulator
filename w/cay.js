// Cây cối Đà Lạt: thông ba lá, cây bóng mát, mai anh đào, bụi. Sinh từ công thức, lá dùng ảnh chụp (la.webp).
import * as THREE from '../vendor/three.module.min.js';
const V3 = THREE.Vector3, PI = Math.PI;
export const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const CELL = { thong: [0, 0], la: [1, 0], dao: [0, 1], cam: [1, 1], co: [0, 2], tan: [1, 2] };   // ô trong la.webp (2 cột, 3 hàng)

export const KINDS = {
  // cao, bán kính gốc, tán bắt đầu từ, bán kính tán, số cành, lá mỗi cành, cỡ lá
  thong: { h: [19, 27], r: .30, from: .46, w: [3.3, 4.6], limbs: 34, cards: 6, size: 2.6, cell: 'thong', droop: .16, crown: 'thong', bend: .9 },
  thongcon: { h: [9, 13], r: .15, from: .22, w: [2.1, 2.8], limbs: 26, cards: 5, size: 1.9, cell: 'thong', droop: .12, crown: 'non', bend: .3 },
  la: { h: [8, 12], r: .22, from: .26, w: [3.4, 4.8], limbs: 20, cards: 9, size: 2.1, cell: 'la', droop: -.25, crown: 'tron', bend: .5 },
  dao: { h: [5, 7], r: .13, from: .24, w: [2.4, 3.3], limbs: 13, cards: 8, size: 1.45, cell: 'dao', droop: -.45, crown: 'xoe', bend: .5 }
};
export const makeTree = (kind, seed, lite) => {
  const K = KINDS[kind], R = rnd(seed), a = (p) => p[0] + (p[1] - p[0]) * R(), H = a(K.h), W = a(K.w), bark = { P: [], N: [], U: [], I: [] }, leaf = { P: [], N: [], U: [], I: [] }, axis = [], lean = [(R() - .5) * K.bend, (R() - .5) * K.bend], tw = R() * 6;
  const at = t => new V3(lean[0] * t * t * 2 + Math.sin(t * 5 + tw) * .18 * K.bend, H * t, lean[1] * t * t * 2 + Math.cos(t * 4 + tw) * .18 * K.bend);
  const tube = (pts, rad, sides) => {                                        // thân và cành: ống thuôn dần
    const o = bark.P.length / 3, up = new V3(), s = new V3(), q = new V3(); let len = 0;
    pts.forEach((p, i) => {
      const d = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize(); s.set(d.y, -d.x, .01).normalize(); if (Math.abs(d.y) > .9) s.set(1, 0, 0).addScaledVector(d, -d.x).normalize(); up.crossVectors(d, s); if (i) len += p.distanceTo(pts[i - 1]);
      for (let k = 0; k <= sides; k++) { const a = k / sides * 2 * PI; q.copy(s).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); bark.P.push(p.x + q.x * rad[i], p.y + q.y * rad[i], p.z + q.z * rad[i]); bark.N.push(q.x, q.y, q.z); bark.U.push(k / sides * (rad[0] > .1 ? 2 : 1), len / 1.6) }
      if (i) for (let k = 0; k < sides; k++) { const b = o + (i - 1) * (sides + 1) + k, c = b + sides + 1; bark.I.push(b, b + 1, c, b + 1, c + 1, c) }
    });
  };
  const c0 = CELL[K.cell], cen = at(kind === 'thong' ? .76 : .62), fw = kind === 'thong' ? 1 : .8;
  const card = (p, dir, sz, roll) => {                                       // một nhánh lá: tấm ảnh hơi gập, gốc ở p, ngọn theo dir
    const d = dir.clone().normalize(), side = new V3().crossVectors(d, new V3(0, 1, 0)); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize().applyAxisAngle(d, roll); const nor = new V3().crossVectors(side, d).normalize(), o = leaf.P.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = (u - .47) * sz, y = v * sz, q = p.clone().addScaledVector(side, x).addScaledVector(d, y).addScaledVector(nor, (v * v * -.10 - Math.abs(u - .5) * .22) * sz), n = q.clone().sub(cen); n.y = n.y * fw + W * .35; n.normalize().multiplyScalar(.8).addScaledVector(nor, nor.y > 0 ? .3 : -.3).normalize();
      leaf.P.push(q.x, q.y, q.z); leaf.N.push(n.x, n.y, n.z); leaf.U.push((c0[0] + .01 + u * .98) / 2, (c0[1] + 1 - .004 - v * .99) / 3);
    }
    leaf.I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  };
  const segs = lite ? 4 : 9, tr = [], tp = []; for (let i = 0; i <= segs; i++) { const t = i / segs; tp.push(at(t * .985)); tr.push(K.r * H / a(K.h) * (1 - t * .86) * (i ? 1 : 1.45)) } tube(tp, tr, lite ? 5 : 8);
  const shape = { thong: t => Math.sin(Math.min(1, t * 1.9) * PI / 2) * (1 - .82 * t ** 2.3), non: t => (1 - t) * .95 + .12, tron: t => Math.sqrt(Math.max(.05, 1 - (t * 1.9 - .85) ** 2 * .9)), xoe: t => .55 + .5 * Math.sin(t * 2.4) }[K.crown];
  const n = Math.round(K.limbs * (lite ? .6 : 1)); let az = R() * 6.28;
  for (let i = 0; i < n; i++) {
    const t = Math.min(.985, (i + R() * .8) / n), b = at(K.from + (1 - K.from) * t), len = W * shape(t) * (.72 + R() * .5); az += 2.4 + (R() - .5) * .9; const el = -K.droop + t * (kind === 'dao' ? .7 : 1.15) + (R() - .5) * .3, out = new V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), pts = [];
    for (let k = 0; k <= 3; k++) { const f = k / 3; pts.push(b.clone().addScaledVector(out, len * f).add(new V3(0, (kind === 'thong' ? f * f * .16 : f * .10) * len, 0))) } if (!lite || i % 2 === 0) tube(pts, pts.map((_, k) => Math.max(.012, K.r * .26 * (1 - t * .55) * (1 - k / 3.4))), 4);
    const m = Math.max(2, Math.round(K.cards * (.55 + .6 * shape(t)) * (lite ? .62 : 1)));
    for (let j = 0; j < m; j++) {
      const f = .30 + .70 * (j + R() * .7) / m, k = Math.min(2, f * 3 | 0), p = pts[k].clone().lerp(pts[k + 1], f * 3 - k), sp = (R() - .5) * 2.1, d = out.clone().applyAxisAngle(new V3(0, 1, 0), sp * (1.15 - f * .5)); d.y += .16 + R() * .45; if (j === m - 1) { d.copy(out); d.y += .3 } card(p, d, K.size * (lite ? 1.28 : 1) * (.72 + R() * .5) * (.75 + .35 * shape(t)), (R() - .5) * 1.7);
    }
  }
  for (let j = 0; j < (lite ? 3 : 6); j++) { const q = R() * 6.28; card(at(.94 + R() * .04), new V3(Math.cos(q) * .55, 1, Math.sin(q) * .55), K.size * (.62 + R() * .3), R() * 6) }
  const geo = m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.U, 2)); g.setIndex(m.I); return g };
  return { bark: geo(bark), leaf: geo(leaf), h: H, w: W + K.size * .6, tris: (bark.I.length + leaf.I.length) / 3 };
};

// Vật liệu lá: sáng đều hai mặt, nắng xuyên qua lá, gió lay nhẹ
export const leafMaterial = (map, U, o = {}) => {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: o.cut ?? .4, side: THREE.DoubleSide, roughness: .82, metalness: 0, envMapIntensity: .35 });
  m.customProgramCacheKey = () => 'la' + (o.key || '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); if (o.patch) o.patch(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      {float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17,k=clamp(position.y*.012,0.,.3);transformed.x+=(sin(uTime*1.1+ph)+sin(uTime*2.7+ph*2.+position.y*.6)*.35)*k;transformed.z+=cos(uTime*.9+ph)*k*.7;}
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular*=.10;
      #if NUM_DIR_LIGHTS > 0
      {float b=max(dot(-normal,directionalLights[0].direction),0.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.55)*directionalLights[0].color*(b*.16+.035);}
      #endif`);
  };
  return m;
};
export const leafDepth = map => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42, side: THREE.DoubleSide });
