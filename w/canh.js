// Ghép cảnh: tải ảnh, dựng trời, đất, nhà, cây; mỗi khung hình chỉ dựng thêm phần quanh camera.
import * as THREE from '../vendor/three.module.min.js';
import { farLand, clamp, smooth, segsNear } from './dat.js';
import { U, sky, water, cloudSea, lights, daylight } from './troi.js';
import { SAT, DAT, Ground, farRoadK, lampSpots } from './nen.js';
import { plots, nearHouses, farHouses, greenhouses, TEX, CELLS } from './nha.js';
import { Forest, plantStreets } from './rung.js';
const V3 = THREE.Vector3;
export const QUALITY = {                                                     // bán kính chi tiết, số cây, bóng đổ theo sức máy
  cao: { small: false, ra: 236, rb: 1150, rt: 128, r0: 42, rf: 1700, far: .85, trees: [90, 620], grass: 6000, rg: 42, tuft: 30, shadow: 1, smap: 2048, srange: 78, houses: 5200, dpr: 1.75, cars: 26 },
  vua: { small: false, ra: 190, rb: 900, rt: 104, r0: 30, rf: 1300, far: .62, trees: [60, 420], grass: 3600, rg: 32, tuft: 24, shadow: 1, smap: 1536, srange: 62, houses: 3600, dpr: 1.25, cars: 18 },
  nhe: { small: true, ra: 150, rb: 640, rt: 80, r0: 18, rf: 950, far: .42, trees: [26, 230], grass: 1600, rg: 22, tuft: 18, shadow: 1, smap: 1024, srange: 46, houses: 1700, dpr: 1.4, cars: 12 }
};
const bitmap = async (name, opt) => { const url = new URL(name, import.meta.url), r = await fetch(url); if (!r.ok) throw Error(name + ' ' + r.status); const b = await r.blob(); try { return await createImageBitmap(b, opt) } catch { const i = new Image(); i.src = url; await i.decode(); return i } };
const tex = (img, srgb = true) => { const t = new THREE.Texture(img); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t };
export class World {
  constructor(canvas, Q) {
    this.Q = Q; const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = Q.shadow > 0; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = true;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(52, 1, .3, 70000); this.houses = new Map(); this.hq = []; this.state = { night: 0, exposure: 1 }; this.min = -1; this.envAt = -99; this.pos = new V3(1e9, 0, 0);
  }
  async load(note) {
    const { Q, scene, R } = this, rest = p => { note(p); return new Promise(r => setTimeout(r)) }; let n = 0; const files = ['./dat.jpg', './la.webp', './vo-cay.jpg', './nha.jpg', './nha-m.png'], step = v => { n++; note(.04 + .30 * n / 6); return v }, big = Q.small ? { resizeWidth: 2048, resizeHeight: 1428, resizeQuality: 'medium' } : undefined;
    const [sat, dat, la, bark, nha, nham] = await Promise.all([bitmap('../ve-tinh.jpg', big).then(step), ...files.map(f => bitmap(f).then(step))]), an = R.capabilities.getMaxAnisotropy();
    SAT.tex = tex(sat); SAT.tex.anisotropy = 4; SAT.w = sat.width >> 1; SAT.h = sat.height >> 1; { const c = document.createElement('canvas'); c.width = SAT.w; c.height = SAT.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(sat, 0, 0, SAT.w, SAT.h); const px = g.getImageData(0, 0, SAT.w, SAT.h).data, T = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); SAT.a = new Float32Array(SAT.w * SAT.h * 3); for (let i = 0, k = 0; i < px.length; i += 4) { SAT.a[k++] = T[px[i]]; SAT.a[k++] = T[px[i + 1]]; SAT.a[k++] = T[px[i + 2]] } }
    await rest(.36); { const S = 512, c = document.createElement('canvas'); c.width = S; c.height = S * 8; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(dat, 0, 0); const t = DAT.value = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, S, S * 8).data.buffer), S, S, 8); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Q.small ? 4 : 8; t.needsUpdate = true }
    const L = tex(la), B = tex(bark); L.anisotropy = 4; B.wrapS = B.wrapT = THREE.RepeatWrapping; TEX.map.value = tex(nha); TEX.map.value.anisotropy = Math.min(an, 8); TEX.mask.value = tex(nham, false); TEX.mask.value.anisotropy = 4;
    await rest(.40); for (const p of plots()) await rest(.40 + p * .22); plantStreets(); await rest(.66);
    this.sky = sky(); this.water = water(); this.sea = cloudSea(Q.small); this.L = lights(); scene.add(this.sky, this.water, this.sea, this.L.group); { const s = this.L.sun; s.castShadow = Q.shadow > 0; s.shadow.mapSize.set(Q.smap, Q.smap); const c = s.shadow.camera, r = Q.srange; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 620 }); s.shadow.bias = -.00035; s.shadow.normalBias = .06; s.shadow.radius = 2 }
    await rest(.70); this.ground = new Ground(scene, Q, { made: (t, x, z, S) => [nearHouses(x, z, S)], gone: () => { } }); await rest(.80); this.forest = new Forest(scene, Q, R, { la: L, bark: B }); await rest(.86);
    this.pm = new THREE.PMREMGenerator(R); this.envS = new THREE.Scene(); this.envS.add(sky()); await rest(.88);
  }
  time(date, min) {                                                          // giờ trong ngày
    if (Math.abs(min - this.min) < .35 && date === this.date) return; this.min = min; this.date = date; this.state = daylight(this.L, date, min); this.sea.visible = U.uSea.value > .01; const F = this.forest; if (F) { F.sunL.value.copy(this.L.sun.color).multiplyScalar(this.L.sun.intensity); F.hemL.value.copy(this.L.hemi.color).multiplyScalar(this.L.hemi.intensity) }
    if (Math.abs(min - this.envAt) > 6 || !this.scene.environment) { this.envAt = min; const c = U.uCover.value, old = this.env, keep = ['uTop', 'uFog', 'uGlow'].map(k => [k, U[k].value.clone()]); U.uCover.value = .36; for (const [k] of keep) { const v = U[k].value, g = v.r * .3 + v.g * .6 + v.b * .1; v.lerp(new THREE.Color(g * 1.03, g, g * .98), k === 'uGlow' ? .2 : .55) } const tm = this.R.toneMapping; this.R.toneMapping = THREE.NoToneMapping; this.env = this.pm.fromScene(this.envS, .02, 1, 90000); this.R.toneMapping = tm; U.uCover.value = c; for (const [k, v] of keep) U[k].value.copy(v); this.scene.environment = this.env.texture; if (old) old.dispose() }
  }
  lampsAt(x, z) {                                                             // bốn đèn đường gần nhất soi lên nhà, cây, xe
    const L = []; if (U.uNight.value > .02) { const seen = new Set(); segsNear(x, z, 60, e => { if (seen.has(e)) return; seen.add(e); for (const p of lampSpots(e)) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < 58) L.push([d, p]) } }); L.sort((a, b) => a[0] - b[0]) }
    U.uLamp.value.forEach((v, i) => { const q = L[i]; q ? v.set(...q[1], (1 - smooth(40, 57, q[0])) * 2.6) : v.set(0, -999, 0, 0) });
  }
  size(w, h, dpr) { this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.h = h; this.dpr = dpr }
  farSets(x, z, y) {                                                         // nhà xa và nhà kính theo ô 512 m
    const R = this.Q.houses * clamp(1 + (y - farLand(x, z)) / 1500, 1, 1.6), n = Math.ceil(R / 512), cx = Math.floor(x / 512), cz = Math.floor(z / 512), L = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = Math.hypot((cx + i + .5) * 512 - x, (cz + j + .5) * 512 - z), k = (cx + i) + ',' + (cz + j); if (d < R && !this.houses.has(k)) L.push([d, k]) } this.hq = L.sort((a, b) => a[0] - b[0]);
    for (const [k, o] of this.houses) { const [a, b] = k.split(','); if (Math.hypot((+a + .5) * 512 - x, (+b + .5) * 512 - z) > R + 600) { for (const m of o) { this.scene.remove(m); m.geometry.dispose() } this.houses.delete(k) } }
  }
  update(ms = 5) {                                                           // gọi mỗi khung hình sau khi đặt camera
    const c = this.cam, p = c.position, moved = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 22 || Math.abs(p.y - this.pos.y) > 60; c.updateMatrixWorld(); if (moved) { this.pos.copy(p); this.ground.want(p.x, p.y, p.z); this.forest.want(p.x, p.z, p.y); this.farSets(p.x, p.z, p.y) }
    this.ground.step(ms); this.forest.step(ms * .4); const t = performance.now(); while (this.hq.length && performance.now() - t < ms * .5) { const [, k] = this.hq.shift(), o = [farHouses(k), greenhouses(k)].filter(Boolean); this.houses.set(k, o); for (const m of o) this.scene.add(m) }
    this.agl = p.y - farLand(p.x, p.z); this.forest.frame(c, this.agl); this.busy = this.ground.q.length + this.hq.length + this.forest.fq.length;
  }
  render(focus) {                                                            // bóng đổ bám theo điểm nhìn
    const { L, R, cam, Q } = this, s = L.sun; if (Q.shadow) { const r = Q.srange, tx = 2 * r / Q.smap, d = L.dir, u = new V3(0, 1, 0).cross(d).normalize(), v = new V3().crossVectors(d, u), a = Math.round(focus.dot(u) / tx) * tx, b = Math.round(focus.dot(v) / tx) * tx, k = focus.dot(d), f = new V3().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(d, k); s.target.position.copy(f); s.position.copy(f).addScaledVector(d, 300); s.target.updateMatrixWorld(); s.updateMatrixWorld(); R.shadowMap.needsUpdate = this.agl < 500 }
    R.toneMappingExposure = this.state.exposure; const t = 2 * Math.tan(cam.fov * Math.PI / 360); farRoadK.value = t / this.h; this.ground.pxl.value = this.h * this.dpr / t; R.render(this.scene, cam);
  }
}
