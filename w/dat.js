// Dữ liệu mặt đất tỉ lệ thật: độ cao, hồ, mạng đường, tìm đường. Đơn vị mét, x sang đông, z xuống nam, y là độ cao trừ 1400.
import D from '../terrain-data.js';
import { TEN, RAY, CANH, HO } from './duong-data.js';
const { toXY, toLL, decode } = window.DL;
export const BASE = 1400, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, f) => a + (b - a) * f, smooth = (a, b, v) => { const f = clamp((v - a) / (b - a), 0, 1); return f * f * (3 - 2 * f) };
export const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 };
const undelta = s => { const o = []; let i = 0, p = 0; while (i < s.length) { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << k; k += 5 } while (c >= 32); p += r & 1 ? ~(r >> 1) : r >> 1; o.push(p) } return o };
const C0 = toXY([D.T.S + D.T.st * (D.T.h - 1) / 2, D.T.W + D.T.st * (D.T.w - 1) / 2]);
export const at = ll => { const p = toXY(ll); return [p[0] - C0[0], p[1] - C0[1]] }, LL = (x, z) => toLL([x + C0[0], z + C0[1]]), poly = s => decode(s).map(p => [p[0] - C0[0], p[1] - C0[1]]);

// ---------------------------------------------------------------- Độ cao gốc (lưới 55 m, nội suy bậc ba cho mượt)
export const F = (() => {
  const { w, h, z, st, W, S } = D.T, H = new Float32Array(w * h), o = at([S, W]), e = at([S + st, W + st]); z.forEach((r, j) => undelta(r).forEach((v, i) => H[j * w + i] = v / 2 - BASE));
  return { w, h, H, x0: o[0], z0: o[1], sx: e[0] - o[0], sz: o[1] - e[1] };
})();
export const XMIN = F.x0, XMAX = F.x0 + (F.w - 1) * F.sx, ZMAX = F.z0, ZMIN = F.z0 - (F.h - 1) * F.sz;
export const FAR = (() => { const { w, h, z, st, W, S } = D.O, o = at([S, W]), e = at([S + st, W + st]); return { w, h, H: z.map(r => undelta(r).map(v => v * 5 - BASE)), x0: o[0], z0: o[1], sx: e[0] - o[0], sz: o[1] - e[1] } })();
export const dem = (x, z) => {
  let u = clamp((x - F.x0) / F.sx, 1, F.w - 2.001), v = clamp((F.z0 - z) / F.sz, 1, F.h - 2.001); const c = u | 0, r = v | 0, a = u - c, b = v - r, a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, H = F.H, w = F.w;
  const p0 = (1 - 3 * a + 3 * a2 - a3) / 6, p1 = (4 - 6 * a2 + 3 * a3) / 6, p2 = (1 + 3 * a + 3 * a2 - 3 * a3) / 6, p3 = a3 / 6, q = [(1 - 3 * b + 3 * b2 - b3) / 6, (4 - 6 * b2 + 3 * b3) / 6, (1 + 3 * b + 3 * b2 - 3 * b3) / 6, b3 / 6]; let s = 0;
  for (let j = 0; j < 4; j++) { const k = (r + j - 1) * w + c; s += q[j] * (H[k - 1] * p0 + H[k] * p1 + H[k + 1] * p2 + H[k + 2] * p3) } return s;
};
export const farLand = (x, z) => {
  if (x > XMIN + 90 && x < XMAX - 90 && z > ZMIN + 90 && z < ZMAX - 90) return dem(x, z);
  const u = clamp((x - FAR.x0) / FAR.sx, 0, FAR.w - 1.001), v = clamp((FAR.z0 - z) / FAR.sz, 0, FAR.h - 1.001), c = u | 0, r = v | 0; return mix(mix(FAR.H[r][c], FAR.H[r][c + 1], u - c), mix(FAR.H[r + 1][c], FAR.H[r + 1][c + 1], u - c), v - r);
};
const vnoise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) };
export { vnoise };
const relief = (x, z) => (vnoise(x * .043, z * .043) - .5) * 1.5 + (vnoise(x * .15 + 9, z * .15) - .5) * .34;

// ---------------------------------------------------------------- Hồ: khoảng cách tới bờ trên lưới 8 m, trong hồ là số âm
const LC = 8, BAND = 44;
export const LAKES = HO.map(([n, s]) => {
  const p = poly(s), xs = p.map(a => a[0]), zs = p.map(a => a[1]), x0 = Math.min(...xs) - BAND - LC, z0 = Math.min(...zs) - BAND - LC, w = Math.ceil((Math.max(...xs) + BAND + LC - x0) / LC) + 1, h = Math.ceil((Math.max(...zs) + BAND + LC - z0) / LC) + 1, G = new Float32Array(w * h).fill(BAND), hs = [];
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, c0 = Math.max(0, Math.floor((Math.min(ax, bx) - BAND - x0) / LC)), c1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + BAND - x0) / LC)), r0 = Math.max(0, Math.floor((Math.min(az, bz) - BAND - z0) / LC)), r1 = Math.min(h - 1, Math.ceil((Math.max(az, bz) + BAND - z0) / LC));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const x = x0 + c * LC, z = z0 + r * LC, f = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1), d = Math.hypot(x - ax - dx * f, z - az - dz * f); if (d < G[r * w + c]) G[r * w + c] = d }
    hs.push(dem(bx, bz));
  }
  for (let r = 0; r < h; r++) { const z = z0 + r * LC, X = []; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i]; if ((az > z) !== (bz > z)) X.push(ax + (z - az) / (bz - az) * (bx - ax)) } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let c = Math.max(0, Math.ceil((X[k] - x0) / LC)); c < w && x0 + c * LC < X[k + 1]; c++) G[r * w + c] *= -1 }
  hs.sort((a, b) => a - b); return { n, p, y: hs[Math.floor(hs.length * .22)], x0, z0, w, h, G, x1: x0 + (w - 1) * LC, z1: z0 + (h - 1) * LC };
});
export const shore = (x, z) => {                                             // hồ gần nhất và khoảng cách tới bờ
  let best = null, d = BAND; for (const l of LAKES) if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) { const u = (x - l.x0) / LC, v = (z - l.z0) / LC, c = Math.min(u | 0, l.w - 2), r = Math.min(v | 0, l.h - 2), a = u - c, b = v - r, k = r * l.w + c, e = mix(mix(l.G[k], l.G[k + 1], a), mix(l.G[k + l.w], l.G[k + l.w + 1], a), b); if (e < d) { d = e; best = l } }
  shore.d = d; return best;
};
const wet = (x, z, h) => { const l = shore(x, z); if (!l) return h; const d = shore.d; return d < 0 ? Math.min(h, l.y - .25 - Math.min(7, -d * .22)) : mix(Math.max(l.y + .3 + d * .05, Math.min(h, l.y + .4 + d * .35)), h, smooth(6, BAND, d)) };

// ---------------------------------------------------------------- Đường: mỗi cạnh chia đều 5 m, độ cao làm mượt dọc theo cả mạng
const HW2 = [4.6, 4.5, 4.1, 3.6, 2.9, 2.1, 2.8, 2.6], HW1 = [3.9, 3.8, 3.7, 3.4, 2.8, 2.1, 2.8, 2.6];   // nửa bề rộng mặt đường thật theo lớp: hai chiều, một chiều
const LIMIT = [60, 50, 50, 40, 30, 20, 10, 25];
export const ST = 5, NODES = [], EDGES = [];
export const tangent = (e, i) => { const a = Math.max(0, i - 1), b = Math.min(e.X.length - 1, i + 1), x = e.X[b] - e.X[a], z = e.Z[b] - e.Z[a], l = Math.hypot(x, z) || 1; return [x / l, z / l] };
export const outs = k => { const O = []; for (const e of new Set(NODES[k].e)) { const m = e.X.length - 1; if (e.a === k) O.push({ e, i: 0, t: Math.atan2(e.X[1] - e.X[0], e.Z[1] - e.Z[0]) }); if (e.b === k) O.push({ e, i: m, t: Math.atan2(e.X[m - 1] - e.X[m], e.Z[m - 1] - e.Z[m]) }) } return O.sort((a, b) => a.t - b.t) };   // các nhánh rời nút k, xếp theo hướng
{
  const id = new Map(), node = p => { const k = Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2); let n = id.get(k); if (n === undefined) { id.set(k, n = NODES.length); NODES.push({ x: p[0], z: p[1], e: [] }) } return n };
  for (const [c, nm, s] of CANH) {
    const p = poly(s), cls = c % 10, one = c > 9, q = [p[0]]; let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const n = Math.max(1, Math.round(L / ST)), st = L / n; let left = st;
    for (let i = 1; i < p.length && q.length < n; i++) { let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let l = Math.hypot(bx - ax, bz - az); while (l >= left && q.length < n) { const f = left / l; ax += (bx - ax) * f; az += (bz - az) * f; l -= left; left = st; q.push([ax, az]) } left -= l }
    q.push(p[p.length - 1]); for (let k = 0; k < 4; k++) for (let i = 1, a = q[0]; i < q.length - 1; i++) { const b = q[i]; q[i] = [(a[0] + 2 * b[0] + q[i + 1][0]) / 4, (a[1] + 2 * b[1] + q[i + 1][1]) / 4]; a = b }
    const a = node(p[0]), b = node(p[p.length - 1]), e = { i: EDGES.length, c: cls, one, n: TEN[nm], a, b, w: (one ? HW1 : HW2)[cls], v: LIMIT[cls], X: Float32Array.from(q, t => t[0]), Z: Float32Array.from(q, t => t[1]), Y: null, S: new Float32Array(q.length) };
    for (let i = 1; i < q.length; i++) e.S[i] = e.S[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); e.L = e.S[q.length - 1]; e.Y = Float32Array.from(q, t => { const l = shore(t[0], t[1]), h = dem(t[0], t[1]); return l && shore.d < 14 ? Math.max(h, l.y + 1.3) : h }); NODES[a].e.push(e); NODES[b].e.push(e); EDGES.push(e);
  }
  NODES.forEach((n, i) => {                                                  // hai đầu đường cách nhau vài mét mà không nối là do làm tròn toạ độ: gộp lại
    if (n.e.length > 2) return; const j = NODES.findIndex((m, k) => k !== i && m.e.length && Math.abs(m.x - n.x) < 4.3 && Math.abs(m.z - n.z) < 4.3 && Math.hypot(m.x - n.x, m.z - n.z) < 4.3 && !n.e.some(e => e.a === k || e.b === k)); if (j < 0) return; const m = NODES[j];
    for (const e of n.e) { const l = e.X.length - 1; if (e.a === i) { e.a = j; e.X[0] = m.x; e.Z[0] = m.z } if (e.b === i) { e.b = j; e.X[l] = m.x; e.Z[l] = m.z } m.e.push(e) } n.e = [];
  });
  // Ngã rẽ: chọn cặp đoạn thẳng hàng nhất của đường lớn cho chạy suốt (lead), các nhánh còn lại (join) nối vào mép đường đó
  NODES.forEach((n, k) => { if (n.e.length < 3) return; const O = outs(k); let b = null; for (let i = 0; i < O.length; i++) for (let j = i + 1; j < O.length; j++) { const p = O[i], q = O[j], s = p.e.c + q.e.c + 2.4 * (Math.PI - Math.abs(turn(p.t - q.t))) + (p.e.n && p.e.n === q.e.n ? 0 : .6); if (!b || s < b[0]) b = [s, p, q] } n.lead = [b[1], b[2]]; n.join = O.filter(p => p !== b[1] && p !== b[2]) });
  for (const n of NODES) if (n.e.length) n.y = n.e.reduce((s, e) => s + e.Y[NODES[e.a] === n ? 0 : e.Y.length - 1], 0) / n.e.length;
  for (let k = 0; k < 90; k++) {
    for (const e of EDGES) { const Y = e.Y, m = Y.length - 1; Y[0] = NODES[e.a].y; Y[m] = NODES[e.b].y; let a = Y[0]; for (let i = 1; i < m; i++) { const b = Y[i]; Y[i] = (a + 2 * b + Y[i + 1]) * .25; a = b } }
    for (const n of NODES) { if (!n.e.length) continue; let s = 0; for (const e of n.e) s += e.Y[NODES[e.a] === n ? 1 : e.Y.length - 2]; n.y = (n.y + s / n.e.length) / 2 }
    for (const n of NODES) if (n.join) for (const p of n.join) { const m = p.e.Y.length - 1; if (m > 2) p.e.Y[p.i ? m - 1 : 1] = n.y }                 // trong lòng đường lớn thì nhánh chưa lên xuống dốc
  }
}
// Đầu nhánh nghiêng ngang theo độ dốc của đường lớn (bk) và hạ xuống ở tim đường (lo) để không đè lên nhau
for (const e of EDGES) { e.lo = [0, 0]; e.bk = null }
for (const n of NODES) if (n.join) { const [p, q] = n.lead, y = r => r.e.Y[r.i ? r.i - 1 : 1], g = (y(q) - y(p)) / 10, dx = Math.sin(q.t) - Math.sin(p.t), dz = Math.cos(q.t) - Math.cos(p.t), l = Math.hypot(dx, dz) || 1; for (const r of n.join) { const e = r.e, m = e.X.length - 1; e.lo[r.i ? 1 : 0] = .12; e.bk = e.bk || new Float32Array(m + 1); [1, .8, .4, .1].forEach((k, j) => { const i = r.i ? m - j : j; if (j > m / 2 + .5) return; const [tx, tz] = tangent(e, i); e.bk[i] += clamp(g * (dx * -tz + dz * tx) / l, -.16, .16) * k }) } }
// Cao độ mặt nhựa ở hàng i, cách tim đường o mét (có dấu): giữa gồ hơn hai mép
export const deck = (e, i, o) => { const q = i ? i === e.X.length - 1 ? e.lo[1] : 0 : e.lo[0]; return e.Y[i] + .02 + (q ? -q : .018 * Math.max(0, e.w - Math.abs(o))) + (e.bk ? e.bk[i] * o : 0) };
// ô lưới 32 m chứa các đoạn đường chạy qua
const GC = 32, GW = Math.ceil((XMAX - XMIN) / GC) + 2, GH = Math.ceil((ZMAX - ZMIN) / GC) + 2, SEG_E = [], SEG_I = []; let cellAt, cellIt;
{
  const cnt = new Uint32Array(GW * GH + 1), of = (x, z) => clamp(((z - ZMIN) / GC | 0), 0, GH - 1) * GW + clamp(((x - XMIN) / GC | 0), 0, GW - 1), cell = [];
  for (const e of EDGES) for (let i = 1; i < e.X.length; i++) { const k = of((e.X[i] + e.X[i - 1]) / 2, (e.Z[i] + e.Z[i - 1]) / 2); SEG_E.push(e.i); SEG_I.push(i); cell.push(k); cnt[k + 1]++ }
  for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1]; cellAt = cnt.slice(); cellIt = new Uint32Array(cell.length); cell.forEach((k, s) => cellIt[cnt[k]++] = s);
}
export const segsNear = (x, z, r, fn) => { const c0 = Math.max(0, (x - r - XMIN) / GC | 0), c1 = Math.min(GW - 1, (x + r - XMIN) / GC | 0), r0 = Math.max(0, (z - r - ZMIN) / GC | 0), r1 = Math.min(GH - 1, (z + r - ZMIN) / GC | 0); for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { const k = j * GW + i; for (let q = cellAt[k]; q < cellAt[k + 1]; q++) { const s = cellIt[q]; fn(EDGES[SEG_E[s]], SEG_I[s]) } } };
// Điểm trên đường gần (x, z) nhất. dir: chỉ lấy đường cùng hướng; skip: bỏ qua một cạnh
export const nearRoad = (x, z, r = 40, dir, skip) => {
  let b = null; segsNear(x, z, r + 3, (e, i) => { if (e === skip) return; const ax = e.X[i - 1], az = e.Z[i - 1], dx = e.X[i] - ax, dz = e.Z[i] - az, L = dx * dx + dz * dz || 1, f = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1), px = ax + dx * f, pz = az + dz * f, d = Math.hypot(x - px, z - pz); if (d > r || b && d >= b.d) return; const a = Math.atan2(dx, dz); if (dir !== undefined && Math.abs(Math.sin(a - dir)) > .6) return; b = { d, e, i, f, x: px, z: pz, a, s: e.S[i - 1] + (e.S[i] - e.S[i - 1]) * f, y: mix(e.Y[i - 1], e.Y[i], f), side: Math.sign((x - px) * dz - (z - pz) * dx) || 1 } }); return b;
};
// Độ cao mặt đất thật sự: sườn đồi tự nhiên, xẻ và đắp taluy quanh đường, bờ hồ. info.e là khoảng cách tới mép đường.
const GN = 4096, GI = new Int32Array(GN).fill(1 << 30), GJ = new Int32Array(GN), GV = new Float32Array(GN);
const PADS = new Map(), PC = 128; export const pad = (x, z, a, w, d, y, soft) => { GI.fill(1 << 30); const R = Math.hypot(w, d) / 2 + soft, p = [x, z, Math.cos(a), Math.sin(a), w / 2, d / 2, y, soft]; for (let j = Math.floor((z - R) / PC); j <= Math.floor((z + R) / PC); j++) for (let i = Math.floor((x - R) / PC); i <= Math.floor((x + R) / PC); i++) { const k = i * 4096 + j; if (!PADS.has(k)) PADS.set(k, []); PADS.get(k).push(p) } };   // san phẳng một khoảnh, bờ thoải dần ra chung quanh
const level = (x, z, h) => { const l = PADS.get(Math.floor(x / PC) * 4096 + Math.floor(z / PC)); if (l) for (const p of l) { const dx = x - p[0], dz = z - p[1], u = Math.abs(dx * p[2] - dz * p[3]) - p[4], v = Math.abs(dx * p[3] + dz * p[2]) - p[5], d = Math.hypot(u > 0 ? u : 0, v > 0 ? v : 0); if (d < p[7]) h = mix(p[6], h, smooth(0, p[7], d)) } return h };
export const info = { e: 99, y: 0, cut: 0, w: 0 };
export const height = (x, z) => {
  const hn = wet(x, z, level(x, z, dem(x, z) + relief(x, z))); let W = 0, Y = 0, m = 99, near = 0, cap = 1e9;
  const c0 = Math.max(0, (x - 28 - XMIN) / GC | 0), c1 = Math.min(GW - 1, (x + 28 - XMIN) / GC | 0), r0 = Math.max(0, (z - 28 - ZMIN) / GC | 0), r1 = Math.min(GH - 1, (z + 28 - ZMIN) / GC | 0);
  for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) for (let k = j * GW + i, q = cellAt[k]; q < cellAt[k + 1]; q++) {
    const s = cellIt[q], e = EDGES[SEG_E[s]], n = SEG_I[s], ax = e.X[n - 1], az = e.Z[n - 1], dx = e.X[n] - ax, dz = e.Z[n] - az, L = dx * dx + dz * dz || 1, f = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1), px = x - ax - dx * f, pz = z - az - dz * f, d = Math.sqrt(px * px + pz * pz) - e.w; if (d > 26) continue;
    const t = d < 0 ? .3 : d + .3, w = 1 / (t * t * t * t), y = e.Y[n - 1] + (e.Y[n] - e.Y[n - 1]) * f + (e.bk ? (e.bk[n - 1] + (e.bk[n] - e.bk[n - 1]) * f) * clamp((pz * dx - px * dz) / Math.sqrt(L), -e.w - 1, e.w + 1) : 0); W += w; Y += w * y; if (d < m) { m = d; near = e.w }
    if (f > 0 && f < 1) cap = Math.min(cap, y + (d < 1.1 ? .15 * Math.max(0, d) / 1.1 - .2 : 1.1 * Math.max(0, d - 2.4) - .05));   // đất không được trồi lên trên mặt nhựa của bất cứ con đường nào
  }
  info.e = m; info.w = near; if (!W) { info.y = hn; info.cut = 0; return hn }
  Y /= W; info.y = Y; const df = hn - Y, B = clamp(Math.abs(df) * 1.15, 2.5, 21), t = smooth(1.1, 1.1 + B, m); info.cut = m < 1.1 + B ? df * (1 - t) : 0; return Math.min(cap, m < 0 ? Y - .2 : m < 1.1 ? Y - .2 + .15 * m / 1.1 : mix(Y - .05, hn, t));
};
// Mặt đất đúng như lưới 2 m đang vẽ quanh xe (mỗi ô hai tam giác), nhớ lại các nút vừa tính
const knot = (i, j) => { const k = (i * 73 + j * 1031) & (GN - 1); if (GI[k] !== i || GJ[k] !== j) { GI[k] = i; GJ[k] = j; GV[k] = height(i * 2, j * 2) } return GV[k] };
export const ground = (x, z) => { const i = Math.floor(x / 2), j = Math.floor(z / 2), u = x / 2 - i, v = z / 2 - j, b = knot(i + 1, j), c = knot(i, j + 1); if (u + v <= 1) { const a = knot(i, j); return a + u * (b - a) + v * (c - a) } const d = knot(i + 1, j + 1); return d + (1 - u) * (c - d) + (1 - v) * (b - d) };
export const inside = (x, z, skip) => { let r = false; segsNear(x, z, 10, (e, i) => { if (r || e === skip) return; const [ax, az] = tangent(e, i - 1), [bx, bz] = tangent(e, i), p = (x - e.X[i - 1]) * ax + (z - e.Z[i - 1]) * az, q = (e.X[i] - x) * bx + (e.Z[i] - z) * bz, m = e.X.length - 1; if (p < (i === 1 ? .35 : 0) || q < (i === m ? .35 : 0)) return; const f = p / (p + q || 1), o = (x - mix(e.X[i - 1], e.X[i], f)) * -mix(az, bz, f) + (z - mix(e.Z[i - 1], e.Z[i], f)) * mix(ax, bx, f); r = Math.abs(o) < e.w - .1 }); return r };
export const CURB = { fn: () => 0 };                                         // nen.js trả về bề rộng vỉa hè ở đỉnh i, bên d của cạnh e
// Chỗ bánh xe, bàn chân chạm vào: dải nhựa (giữa gồ hơn hai mép), vỉa hè hoặc mặt đất; nhiều dải chồng nhau thì lấy dải cao nhất
export const surface = (x, z) => {
  let top = -1e9, near = 1e9, alt = 0; segsNear(x, z, 12, (e, i) => {
    const x0 = e.X[i - 1], z0 = e.Z[i - 1], x1 = e.X[i], z1 = e.Z[i], dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz || 1, g = clamp(((x - x0) * dx + (z - z0) * dz) / L, 0, 1), D = Math.hypot(x - x0 - dx * g, z - z0 - dz * g), w = e.w; if (D > w + 2.6) return;
    if (D < w && D < near && !(g <= 0 && i === 1 && NODES[e.a].e.length < 2) && !(g >= 1 && i === e.X.length - 1 && NODES[e.b].e.length < 2)) { near = D; alt = mix(e.Y[i - 1], e.Y[i], g) + .02 + .018 * (w - D) }
    const [ax, az] = tangent(e, i - 1), [bx, bz] = tangent(e, i), p = (x - x0) * ax + (z - z0) * az, q = (x1 - x) * bx + (z1 - z) * bz; if (p < 0 || q < 0) return; const f = p / (p + q || 1), o = (x - mix(x0, x1, f)) * -mix(az, bz, f) + (z - mix(z0, z1, f)) * mix(ax, bx, f), a = Math.abs(o), y = mix(e.Y[i - 1], e.Y[i], f);
    if (a < w + .1) top = Math.max(top, mix(deck(e, i - 1, o), deck(e, i, o), f)); else if (e.c < 6) { const d = o > 0 ? 1 : -1, s = CURB.fn(e, i - 1, d), t = CURB.fn(e, i, d); if (s && t && a < w + Math.min(s, t)) top = Math.max(top, y + .165 + .02 * clamp((a - w - .2) / (s - .2), 0, 1) + (e.bk ? mix(e.bk[i - 1], e.bk[i], f) * o : 0)) }
  }); if (top < -1e8 && near < 1e8) top = alt; const h = ground(x, z); return top > h ? top : h;
};

// ---------------------------------------------------------------- Tìm đường: Dijkstra trên mạng, ưu tiên bám tuyến gốc nếu có
class Heap { constructor() { this.a = [] } push(k, v) { const a = this.a; let i = a.length; a.push([k, v]); while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p } } pop() { const a = this.a, t = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= a[i][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c } } return t } }
const SLOW = [1, 1, 1.05, 1.15, 1.5, 2.3, 5, 1.6];
const pen = (e, near) => { if (!near) return 1; let s = 0, n = 0; for (let i = 0; i < e.X.length; i += Math.max(1, e.X.length >> 3)) { n++; if (near(e.X[i], e.Z[i])) s++ } return s / n > .7 ? .25 : 3 };
export const corridor = g => { const S = new Set(), C = 14; for (let i = 1; i < g.length; i++) { const [ax, az] = g[i - 1], [bx, bz] = g[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 7) || 1; for (let k = 0; k <= n; k++) { const x = Math.floor((ax + (bx - ax) * k / n) / C), z = Math.floor((az + (bz - az) * k / n) / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) S.add((x + a) * 100003 + z + b) } } return (x, z) => S.has(Math.floor(x / C) * 100003 + Math.floor(z / C)) };
export const route = (A, B, near) => {                                       // A, B: kết quả nearRoad. Trả về các đoạn [cạnh, từ s, tới s]
  if (!A || !B) return null; const dist = new Map(), from = new Map(), H = new Heap(), cost = e => SLOW[e.c] * pen(e, near); let best = Infinity, end = null;
  if (A.e === B.e && (!A.e.one || B.s >= A.s)) { best = Math.abs(A.s - B.s) * cost(A.e); end = 'cùng' }
  const seed = (n, d) => { if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); H.push(d, n) } }; seed(A.e.b, (A.e.L - A.s) * cost(A.e)); if (!A.e.one) seed(A.e.a, A.s * cost(A.e));
  while (H.a.length) {
    const [d, n] = H.pop(); if (d > dist.get(n) || d >= best) { if (d >= best) break; continue }
    if (n === B.e.a) { const t = d + B.s * cost(B.e); if (t < best) { best = t; end = [n, 0] } } if (n === B.e.b && !B.e.one) { const t = d + (B.e.L - B.s) * cost(B.e); if (t < best) { best = t; end = [n, B.e.L] } }
    for (const e of NODES[n].e) { if (e.a === n) { const t = d + e.L * cost(e); if (t < (dist.get(e.b) ?? Infinity)) { dist.set(e.b, t); from.set(e.b, [n, e, 1]); H.push(t, e.b) } } if (e.b === n && !e.one) { const t = d + e.L * cost(e); if (t < (dist.get(e.a) ?? Infinity)) { dist.set(e.a, t); from.set(e.a, [n, e, 0]); H.push(t, e.a) } } }
  }
  if (!end) return null; if (end === 'cùng') return [[A.e, A.s, B.s]];
  const o = [[B.e, end[1], B.s]]; let n = end[0]; while (from.has(n)) { const [p, e, f] = from.get(n); o.push(f ? [e, 0, e.L] : [e, e.L, 0]); n = p; if (o.length > 4000) return null } o.push([A.e, A.s, n === A.e.b ? A.e.L : 0]); return o.reverse().filter(q => Math.abs(q[1] - q[2]) > .5);
};
// Biến các đoạn cạnh thành đường đi ở làn bên phải, chia đều 4 m, kèm tên đường và tốc độ
export const lane = (legs, side = 1) => {
  const P = []; let s0 = 0;
  for (const [e, a, b] of legs) { const dir = Math.sign(b - a) || 1, off = side * (e.one ? e.w * .32 : Math.max(e.w * .5, Math.min(e.w - 1.15, 1.75))), n = Math.max(1, Math.round(Math.abs(b - a) / 4)); for (let k = P.length ? 1 : 0; k <= n; k++) { const s = a + (b - a) * k / n, q = pointAt(e, s); P.push({ x: q.x - q.tz * off * dir, z: q.z + q.tx * off * dir, y: q.y, e, dir, es: s }) } }
  for (let k = 0; k < 5; k++) for (let i = 1, a = P[0]; i < P.length - 1; i++) { const b = P[i], c = P[i + 1], t = { x: b.x, z: b.z }; b.x = (a.x + 2 * b.x + c.x) / 4; b.z = (a.z + 2 * b.z + c.z) / 4; a = t }
  for (let r = 0; r < 3; r++) {                                              // khúc cua gắt: bo tròn thêm cho vừa vòng quay của xe
    const M = new Uint8Array(P.length); let any = 0; for (let i = 2; i < P.length - 2; i++) { const a = P[i - 2], b = P[i], c = P[i + 2], t = Math.abs(turn(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))), l = Math.hypot(c.x - a.x, c.z - a.z) / 2 || 1; if (t / l > .17) { any = 1; for (let k = Math.max(1, i - 5); k <= Math.min(P.length - 2, i + 5); k++) M[k] = 1 } } if (!any) break;
    for (let k = 0; k < 7; k++) for (let i = 1, a = P[0]; i < P.length - 1; i++) { const b = P[i], c = P[i + 1], t = { x: b.x, z: b.z }; if (M[i]) { b.x = (a.x + 2 * b.x + c.x) / 4; b.z = (a.z + 2 * b.z + c.z) / 4 } a = t }
  }
  P.forEach((p, i) => { if (i) s0 += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.s = s0 });
  P.forEach((p, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.h = Math.atan2(b.x - a.x, b.z - a.z); const t = turn(Math.atan2(b.x - p.x, b.z - p.z) - Math.atan2(p.x - a.x, p.z - a.z)), k = i > 1 && i < P.length - 2 ? Math.abs(t) / (l / 2) : 0; p.v = Math.min(p.e.v / 3.6, Math.sqrt(2.3 / Math.max(k, .0008))) });
  for (let i = P.length - 2; i >= 0; i--) P[i].v = Math.min(P[i].v, Math.sqrt(P[i + 1].v ** 2 + 2 * 1.9 * (P[i + 1].s - P[i].s))); for (let i = 1; i < P.length; i++) P[i].v = Math.min(P[i].v, Math.sqrt(P[i - 1].v ** 2 + 2 * 1.7 * (P[i].s - P[i - 1].s))); return P;
};
export const pointAt = (e, s) => { const S = e.S; let i = clamp(Math.floor(s / e.L * (S.length - 1)) + 1, 1, S.length - 1); while (i > 1 && S[i - 1] > s) i--; while (i < S.length - 1 && S[i] < s) i++; const l = S[i] - S[i - 1] || 1, f = clamp((s - S[i - 1]) / l, 0, 1); return { x: mix(e.X[i - 1], e.X[i], f), z: mix(e.Z[i - 1], e.Z[i], f), y: mix(e.Y[i - 1], e.Y[i], f), tx: (e.X[i] - e.X[i - 1]) / l, tz: (e.Z[i] - e.Z[i - 1]) / l } };
// Chỉ đường: các lần rẽ trên tuyến
export const turns = legs => {
  const o = []; let s = 0; legs.forEach(([e, a, b], i) => {
    s += Math.abs(b - a); const n = legs[i + 1]; if (!n) return; const d1 = Math.sign(b - a), d2 = Math.sign(n[2] - n[1]), p = pointAt(e, clamp(b - d1 * 9, 0, e.L)), q = pointAt(n[0], clamp(n[1] + d2 * 9, 0, n[0].L)), t = turn(Math.atan2(q.tx * d2, q.tz * d2) - Math.atan2(p.tx * d1, p.tz * d1)), nd = NODES[d1 > 0 ? e.b : e.a], same = n[0].n && n[0].n === e.n;
    if (nd.e.length > 2 && (Math.abs(t) > .55 || !same && n[0].n && Math.abs(t) > .3)) o.push({ s, t, to: n[0].n, round: /^Bùng binh|^Vòng xoay/.test(n[0].n) }); else if (nd.e.length > 2 && !same && n[0].n) o.push({ s, t: 0, to: n[0].n });
  }); return o;
};
export const RAILS = RAY.map(poly);
