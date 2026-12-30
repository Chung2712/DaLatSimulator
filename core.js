// Phần tính toán của web lên lịch: tìm đường, xếp giờ, cảnh báo, chi phí, xuất chữ.
// Không đụng tới giao diện, nên có thể chạy thử riêng.
window.DL = (() => {
  const M = window.DL_MAP, T = window.DL_TRIP;

  // ---------- Toạ độ: đổi sang mét, gốc 11.8 / 108.3, trục y hướng xuống
  const MX = 1.0893, MY = 1.1062, LAT0 = 11.8, LNG0 = 108.3;
  const toXY = ([lat, lng]) => [(lng - LNG0) * 1e5 * MX, -(lat - LAT0) * 1e5 * MY];
  const toLL = ([x, y]) => [LAT0 - y / MY / 1e5, LNG0 + x / MX / 1e5];
  const decode = s => {
    const out = []; let i = 0, a = 0, b = 0;
    const next = () => { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << k; k += 5 } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1 };
    while (i < s.length) { a += next(); b += next(); out.push([a * MX, -b * MY]) }
    return out;
  };

  // ---------- Giờ và số
  const hm = m => { m = Math.round(m); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
  const mins = s => { const x = /^(\d{1,2}):(\d{2})$/.exec((s || '').trim()); return x ? +x[1] * 60 + +x[2] : null };
  const dur = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? h + '\u00a0giờ' + (r ? ' ' + r + '\u00a0phút' : '') : r + '\u00a0phút' };
  const vnd = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '\u00a0đ';
  const kmt = d => (d < 9.95 ? d.toFixed(1).replace('.', ',') : Math.round(d * 10) / 10 + '').toString().replace('.', ',') + '\u00a0km';
  const ceil5 = m => Math.ceil(m / 5 - 1e-9) * 5;

  // ---------- Điểm đến
  let mine = {};                                       // điểm người dùng tự thêm
  const place = id => T.places[id] || mine[id] || null;
  const setMine = o => { mine = o || {} };
  const isHome = id => { const p = place(id); return !!p && p.k === 'o' };
  const cacheO = new Map();
  const span = s => {                                  // "7:00-17:00" thành [420, 1020]
    if (!s) return null;
    if (cacheO.has(s)) return cacheO.get(s);
    let [a, b] = s.split('-').map(mins);
    if (a != null && b != null && b <= a) b += 1440;
    cacheO.set(s, [a, b]); return [a, b];
  };

  // ---------- Mạng đường: các nút giao và đoạn đường thật
  const E = M.E.map(([u, v, d, t, w, g]) => ({ u, v, d, t, w, g: decode(g) }));
  const NN = 1 + Math.max(...E.map(e => Math.max(e.u, e.v)));
  const out = Array.from({ length: NN }, () => []), node = [];
  E.forEach((e, i) => {
    node[e.u] = e.g[0]; node[e.v] = e.g[e.g.length - 1];
    if (e.w !== 2) out[e.u].push({ to: e.v, t: e.t, d: e.d, e: i, r: 0 });
    if (e.w !== 1) out[e.v].push({ to: e.u, t: e.t, d: e.d, e: i, r: 1 });
  });
  const len = g => { let s = 0; for (let i = 1; i < g.length; i++) s += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); return s };

  // Chỗ một điểm nối vào đường: điểm có sẵn thì đã biết nút, điểm tự thêm thì tìm đoạn đường gần nhất
  const access = id => {
    const p = toXY(place(id).at);
    if (id in M.N) { const n = M.N[id]; return { n, off: Math.hypot(p[0] - node[n][0], p[1] - node[n][1]) } }
    let best = { off: 1e12 };
    E.forEach((e, k) => {
      for (let j = 1; j < e.g.length; j++) {
        const [ax, ay] = e.g[j - 1], [bx, by] = e.g[j], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        const f = L ? Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L)) : 0;
        const q = [ax + f * dx, ay + f * dy], off = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (off < best.off) best = { off, e: k, j, q };
      }
    });
    const e = E[best.e], all = len(e.g) || 1;
    const toU = [best.q, ...e.g.slice(0, best.j).reverse()], toV = [best.q, ...e.g.slice(best.j)];
    const part = (g, bad) => { const f = len(g) / all; return { g, d: e.d * f, t: e.t * f * (bad ? 3 : 1) } };
    best.U = part(toU, e.w === 1); best.V = part(toV, e.w === 2);      // đi ra từ điểm này
    best.iU = part(toU, e.w === 2); best.iV = part(toV, e.w === 1);    // đi vào điểm này
    return best;
  };
  const memo = new Map();
  const keyOf = id => id + (T.places[id] ? '' : '@' + place(id).at.join());
  const cached = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k) };
  const acc = id => cached('a' + keyOf(id), () => access(id));

  // Dijkstra từ một điểm tới mọi nút
  const tree = id => cached('t' + keyOf(id), () => {
    const D = new Float64Array(NN).fill(Infinity), K = new Float64Array(NN), P = new Array(NN), done = new Uint8Array(NN), A = acc(id);
    if ('n' in A) { D[A.n] = 0; P[A.n] = {} }
    else for (const [n, s] of [[E[A.e].u, A.U], [E[A.e].v, A.V]]) if (s.t < D[n]) { D[n] = s.t; K[n] = s.d; P[n] = { g: s.g } }
    for (;;) {
      let u = -1, m = Infinity;
      for (let i = 0; i < NN; i++) if (!done[i] && D[i] < m) { m = D[i]; u = i }
      if (u < 0) break;
      done[u] = 1;
      for (const a of out[u]) if (D[u] + a.t < D[a.to]) { D[a.to] = D[u] + a.t; K[a.to] = K[u] + a.d; P[a.to] = { from: u, e: a.e, r: a.r } }
    }
    return { D, K, P };
  });

  // Tuyến ngắn nhất giữa hai điểm: { d mét, t giây, g hình đường, off đoạn phải đi bộ }
  const path = (a, b) => cached('p' + keyOf(a) + '>' + keyOf(b), () => {
    const R = tree(a), A = acc(a), B = acc(b);
    let end = 'n' in B ? { n: B.n, t: 0, d: 0 } : null;
    if (!end) {
      const u = E[B.e].u, v = E[B.e].v;
      end = R.D[u] + B.iU.t <= R.D[v] + B.iV.t ? { n: u, ...B.iU } : { n: v, ...B.iV };
    }
    let t = R.D[end.n] + end.t, d = R.K[end.n] + end.d, g = [];
    if (!isFinite(t)) {                                // không có đường nối: ước lượng theo đường chim bay
      const p = toXY(place(a).at), q = toXY(place(b).at), s = Math.hypot(p[0] - q[0], p[1] - q[1]) * 1.4;
      return { d: s, t: s / 11, g: [p, q], off: 0, guess: 1 };
    }
    const chain = []; let n = end.n;
    while (R.P[n].from !== undefined) { chain.push(R.P[n]); n = R.P[n].from }
    if (R.P[n].g) g.push(...R.P[n].g);
    for (const s of chain.reverse()) { const e = E[s.e].g; g.push(...(s.r ? e.slice().reverse() : e)) }
    if (end.g) g.push(...end.g.slice().reverse());
    if (!('n' in A) && !('n' in B) && A.e === B.e) {   // hai điểm tự thêm trên cùng một đoạn
      const s = Math.hypot(A.q[0] - B.q[0], A.q[1] - B.q[1]) * 1.1;
      if (s < d) { d = s; t = s / 9; g = [A.q, B.q] }
    }
    if (!g.length) g.push(node[end.n], node[end.n]);
    return { d, t, g, off: Math.max(0, A.off - 200) + Math.max(0, B.off - 200) };
  });

  // Một chặng đi. Số phút lái đã chỉnh theo 16 tuyến mẫu trên Google Maps, cộng thời gian lấy xe, đỗ xe.
  const hop = (a, b, by, buf) => {
    const p = path(a, b), km = p.d / 1000, foot = p.off * 1.3 / 65;
    if (by === 'walk') return { a, b, by, km, g: p.g, foot: 0, min: Math.max(2, Math.round(p.d / 75 + foot)) };
    return { a, b, by, km, g: p.g, foot: Math.round(foot), min: Math.round(.455 * p.t / 60 + 1.09 * km + foot + buf) };
  };

  // ---------- Mặt trời mọc, lặn ở Đà Lạt (phút tính từ 0:00, giờ Việt Nam)
  const sun = date => {
    const day = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5);
    const g = 2 * Math.PI / 365 * (day - 1), c = Math.cos, s = Math.sin, r = Math.PI / 180;
    const eq = 229.18 * (.000075 + .001868 * c(g) - .032077 * s(g) - .014615 * c(2 * g) - .040849 * s(2 * g));
    const d = .006918 - .399912 * c(g) + .070257 * s(g) - .006758 * c(2 * g) + .000907 * s(2 * g) - .002697 * c(3 * g) + .00148 * s(3 * g);
    const ha = Math.acos(c(90.833 * r) / (c(11.92 * r) * c(d)) - Math.tan(11.92 * r) * Math.tan(d)) / r;
    return { rise: 720 - 4 * (108.44 + ha) - eq + 420, set: 720 - 4 * (108.44 - ha) - eq + 420 };
  };

  // ---------- Ngày tháng
  const WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'], WS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dateOf = (cfg, d) => { const [y, m, n] = (cfg.start || '2027-01-12').split('-').map(Number); return new Date(y, m - 1, n + d) };
  const dayName = (cfg, d) => { const x = dateOf(cfg, d); return { wd: WD[x.getDay()], ws: WS[x.getDay()], n: x.getDate(), dm: x.getDate() + '/' + (x.getMonth() + 1), date: x } };

  // ---------- Xếp giờ cho một ngày
  // list: các mục theo thứ tự; start: phút bắt đầu; buf: phút đệm mỗi chặng
  const plan = (list, start, buf) => {
    let t = start, here = null, num = 0, last = null, bar = false;
    const rows = [], sum = { km: 0, car: 0, taxi: 0, walk: 0, ride: 0, cost: 0 };
    list.forEach((s, i) => {
      const p = place(s.p), warn = [], info = [];
      let leg = null, arr = t;
      if (p && here && here !== s.p) {
        leg = hop(here, s.p, s.by || 'car', buf);
        arr = t + leg.min; sum.km += leg.km; sum[leg.by] += leg.km; if (leg.by !== 'walk') sum.ride += leg.min;
        if (bar && leg.by === 'car') warn.push({ t: 'Vừa uống xong, chặng này nên đi Grab', fix: { by: 'taxi' }, fl: 'Đổi sang Grab' });
        if (leg.by === 'walk' && leg.km > 3) warn.push({ t: 'Đoạn này đi bộ khá xa', fix: { by: undefined }, fl: 'Đổi sang ô tô' });
        if (leg.foot > 4) info.push({ t: `Có đoạn đi bộ khoảng ${dur(leg.foot)}` });
      }
      const go = i ? ceil5(arr) : arr, o = p && span(p.o);
      let begin = go, wait = 0, late = 0, idle = 0;
      if (s.at != null) { if (go > s.at) late = go - s.at; else { idle = s.at - go; begin = s.at } }
      else if (o && o[0] != null && !p.soft && go < o[0] && o[0] - go <= 60) { begin = ceil5(o[0]); wait = begin - go }
      const end = begin + (s.m || 0);
      let shut = 0;
      if (late >= 5) warn.push({ t: `Tới trễ ${dur(late)} so với giờ hẹn ${hm(s.at)}` });
      else if (idle >= 20 && i) info.push({ t: `Dư ${dur(idle)} trước giờ hẹn ${hm(s.at)}` });
      if (o && !p.soft && o[0] != null && begin < o[0]) { shut = o[0] - begin; warn.push({ t: `${hm(o[0])} mới mở cửa` }) }
      else if (o && o[1] != null && begin >= o[1]) { shut = begin - o[1] + 60; warn.push({ t: `Đã đóng cửa lúc ${hm(o[1])}` }) }
      else if (o && o[1] != null && end > o[1]) { shut = end - o[1]; warn.push({ t: `Đóng cửa lúc ${hm(o[1])}, chỉ còn ${dur(o[1] - begin)} ở đây` }) }
      if (wait >= 10) info.push({ t: `Chờ ${dur(wait)} mới mở cửa` });
      let miss = 0;
      if (p && p.best && !shut) {
        const w = p.best.split(',').map(span);
        if (!w.some(([a, b]) => begin >= a && begin <= b)) { miss = Math.min(...w.map(([a, b]) => begin < a ? a - begin : begin - b)); warn.push({ t: p.bn }) }
      }
      if (p) { here = s.p; if (p.k !== 'o' && s.p !== last) num++; last = s.p }
      if (p && p.bar) bar = true; else if (p && p.k === 'o') bar = false;
      sum.cost += s.c || 0;
      rows.push({ s, p, leg, arr, begin, end, wait, late, idle, shut, miss, warn, info, n: p && p.k !== 'o' ? num : 0 });
      t = end;
    });
    return { rows, ...sum, start, end: t };
  };

  // ---------- Chấm điểm một thứ tự, càng thấp càng tốt (đơn vị gần như phút)
  const MEAL = [[360, 585], [630, 825], [1020, 1245]];
  const away = (t, [a, b]) => t < a ? a - t : t > b ? t - b : 0;
  const score = r => {
    let z = 0; const used = {};
    for (const x of r.rows) {
      if (x.leg) z += x.leg.min + x.leg.km * .5;
      z += x.wait * .8 + x.late * 6 + x.shut * 3 + (x.shut ? 60 : 0) + (x.miss ? 40 + x.miss * .5 : 0);
      if (x.p && x.p.k === 'di' && !x.p.o && x.p.g !== 'săn mây') z += away(x.begin, [390, 1050]) * 2;   // chỗ ngoài trời cần đi lúc sáng
      if (x.p && x.p.k === 'an' && x.s.m) {
        const d = MEAL.map(w => away(x.begin, w)), k = d.indexOf(Math.min(...d));
        z += d[k] * 1.5 + (used[k] ? 80 : 0); used[k] = 1;
      }
    }
    return z + Math.max(0, r.end - 1365) * 1.5;
  };

  // Các mục đứng yên khi xếp lại: ở villa, có giờ hẹn, hoặc không gắn điểm
  const fixed = s => s.at != null || !place(s.p) || isHome(s.p);
  // Xếp lại cho thuận đường: hoán vị trong từng đoạn giữa hai mục đứng yên
  const optimize = (list, start, buf) => {
    const val = l => score(plan(l, start, buf)), same = (a, b) => a.p === b.p;
    let best = list.slice(), bv = val(best);
    const groups = [];                                 // gộp các mục liền nhau ở cùng một chỗ
    for (let i = 0; i < list.length;) {
      if (fixed(list[i])) { groups.push({ f: 1, l: [list[i++]] }); continue }
      const l = [list[i++]]; while (i < list.length && !fixed(list[i]) && same(list[i], l[0])) l.push(list[i++]);
      groups.push({ f: 0, l });
    }
    let cur = groups;
    for (let round = 0; round < 3; round++) {
      let better = false;
      for (let i = 0; i < cur.length;) {
        if (cur[i].f) { i++; continue }
        let j = i; while (j < cur.length && !cur[j].f) j++;
        const seg = cur.slice(i, j), n = seg.length;
        const tryIt = p => { const c = [...cur.slice(0, i), ...p, ...cur.slice(j)], v = val(c.flatMap(g => g.l)); if (v < bv - 1) { bv = v; cur = c; better = true } };
        if (n > 1 && n <= 6) { const perm = (a, r) => { if (!r.length) return tryIt(a); r.forEach((x, k) => perm([...a, x], [...r.slice(0, k), ...r.slice(k + 1)])) }; perm([], seg) }
        else if (n > 6) for (let k = 0; k < 4; k++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) { const p = cur.slice(i, j), [x] = p.splice(a, 1); p.splice(b, 0, x); tryIt(p) }
        i = j;
      }
      if (!better) break;
    }
    best = cur.flatMap(g => g.l);
    return best.some((s, i) => s !== list[i]) ? best : null;
  };

  // Chỗ chèn hợp nhất cho một mục mới trong ngày
  const slot = (list, s, start, buf) => {
    const base = plan(list, start, buf), v0 = score(base); let best = null;
    const lo = list.length && isHome(list[0].p) ? 1 : 0;
    let hi = list.length; while (hi > lo && isHome(list[hi - 1].p) && hi === list.length) hi--;
    for (let i = lo; i <= Math.max(lo, hi); i++) {
      const l = list.slice(); l.splice(i, 0, s);
      const r = plan(l, start, buf), v = score(r) - v0;
      if (!best || v < best.v) best = { i, v, km: r.km - base.km, at: r.rows[i].begin, bad: !!(r.rows[i].shut), after: i ? list[i - 1] : null };
    }
    return best;
  };

  // ---------- Điểm giống nhau trong cả chuyến
  const clash = (all, cfg) => {
    const seen = {}, spot = {}, w = {};
    all.forEach(s => {
      const p = place(s.p); if (!p || p.k === 'o') return;
      if (p.g) { const a = seen[p.g]; if (a && a.p !== s.p) w[s.id] = `Cùng kiểu ${p.g} với ${place(a.p).n} ngày ${dayName(cfg, a.d).n}`; else seen[p.g] = s }
      const b = spot[s.p]; if (b && b.d !== s.d) w[s.id] = `Đã ghé ${p.n} ngày ${dayName(cfg, b.d).n}`; else if (!b) spot[s.p] = s;
    });
    return w;
  };

  // ---------- Chi phí
  const GROUP = { o: 'Chỗ ở', an: 'Ăn uống', cf: 'Ăn uống', di: 'Vé, vui chơi', toi: 'Nhậu, buổi tối', x: 'Việc khác' };
  const costs = (all, cfg, carKm) => {
    const by = {}; let me = 0;
    all.forEach(s => { if (!s.c) return; const p = place(s.p), g = GROUP[s.k || (p && p.k) || 'x']; by[g] = (by[g] || 0) + s.c; me += s.c });
    const gas = carKm * (cfg.l100 || 0) / 100 * (cfg.gas || 0);
    return { by: Object.entries(by).sort((a, b) => b[1] - a[1]), me, gas, each: cfg.ppl ? me + gas / cfg.ppl : null, all: cfg.ppl ? me * cfg.ppl + gas : null };
  };

  // ---------- Link Google Maps
  const spotQ = id => { const p = place(id); return p.id ? [encodeURIComponent(p.n + ' Đà Lạt'), p.id] : [p.at.join(','), ''] };
  const gTo = (id, by) => { const [q, i] = spotQ(id); return 'https://www.google.com/maps/dir/?api=1&destination=' + q + (i ? '&destination_place_id=' + i : '') + '&travelmode=' + (by === 'walk' ? 'walking' : 'driving') };
  const gDay = ids => {
    const c = ids.map(i => place(i).at.join(',')), mid = c.slice(1, -1).slice(0, 9);
    return 'https://www.google.com/maps/dir/?api=1&origin=' + c[0] + '&destination=' + c[c.length - 1] + (mid.length ? '&waypoints=' + mid.join('%7C') : '') + '&travelmode=driving';
  };

  // ---------- Xuất chữ để dán vào Zalo, xuất lịch điện thoại
  const BY = { car: 'Ô tô', taxi: 'Grab', walk: 'Đi bộ' };
  const label = s => { const p = place(s.p); return p && !(s.t || '').toLowerCase().includes(p.n.toLowerCase()) ? (s.t ? s.t + ' (' + p.n + ')' : p.n) : s.t || 'Chưa đặt tên' };
  const flat = s => s.replace(/\u00a0/g, ' ');
  const text = (days, cfg) => flat(days.map((r, d) => {
    const x = dayName(cfg, d), h = r.rows.find(q => q.p && q.p.k === 'o');   // tên villa chỉ ghi lần đầu trong ngày
    return `${x.wd} ${x.dm}: ${cfg.days[d].t}\n` + r.rows.map(q => `${hm(q.begin)} ${q.p && q.p.k === 'o' && q !== h && q.s.t ? q.s.t : label(q.s)}${q.s.c ? ', ' + vnd(q.s.c) : ''}`).join('\n');
  }).join('\n\n'));
  const fold = l => { let o = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 73) { o += '\r\n '; n = 1 } o += c; n += b } return o };   // dòng .ics tối đa 75 byte
  const ics = (days, cfg) => {
    const z = n => String(n).padStart(2, '0'), esc = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
    const at = (d, m) => { const x = dateOf(cfg, d); x.setMinutes(m); return `${x.getFullYear()}${z(x.getMonth() + 1)}${z(x.getDate())}T${z(x.getHours())}${z(x.getMinutes())}00` };
    const ev = days.flatMap((r, d) => r.rows.filter(q => q.s.m).map(q => ['BEGIN:VEVENT', `UID:dalat-${q.s.id}@lich`, 'DTSTAMP:20270101T000000Z', `DTSTART;TZID=Asia/Ho_Chi_Minh:${at(d, q.begin)}`, `DTEND;TZID=Asia/Ho_Chi_Minh:${at(d, q.end)}`, 'SUMMARY:' + esc(label(q.s)),
      q.p ? `GEO:${q.p.at[0]};${q.p.at[1]}` : '', q.p ? 'LOCATION:' + esc(q.p.n + ', Đà Lạt') : '', q.s.n ? 'DESCRIPTION:' + esc(q.s.n) : '', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(label(q.s)), 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT'].filter(Boolean).join('\r\n')));
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lich Da Lat//VI', 'BEGIN:VTIMEZONE', 'TZID:Asia/Ho_Chi_Minh', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0700', 'TZOFFSETTO:+0700', 'END:STANDARD', 'END:VTIMEZONE', ...ev, 'END:VCALENDAR'].join('\r\n').split('\r\n').map(fold).join('\r\n') + '\r\n';
  };

  // ---------- Dữ liệu chung do nhiều người ghi, nên lọc lại trước khi dùng
  const num = (v, a, b, z) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : z, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const okStop = s => {
    const r = { d: Math.round(num(s.d, 0, 3, 0)), o: num(s.o, -1e9, 1e9, 0), t: str(s.t, 80), p: str(s.p, 60), m: Math.round(num(s.m, 0, 1440, 0)), c: Math.round(num(s.c, 0, 1e9, 0)) };
    if (typeof s.at === 'number') r.at = Math.round(num(s.at, 0, 1439, 0));
    if (s.by === 'taxi' || s.by === 'walk') r.by = s.by; if (T.kinds[s.k]) r.k = s.k; if (s.n) r.n = str(s.n, 400); if (s.ok === true) r.ok = true;
    return r;
  };
  const okPlace = p => { const a = Array.isArray(p.at) ? p.at : [], at = [num(a[0], 11.84, 12.07, 11.94), num(a[1], 108.29, 108.62, 108.44)]; return { n: str(p.n, 60) || 'Chưa đặt tên', k: T.kinds[p.k] && p.k !== 'o' ? p.k : 'di', at, m: 60, my: 1 } };
  const okMain = m => {
    const z = T.plan.main, d = Array.isArray(m.days) ? m.days : [];
    return { start: /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(m.start) ? m.start : z.start, days: z.days.map((x, i) => ({ t: str(d[i] && d[i].t, 60) || x.t, s: Math.round(num(d[i] && d[i].s, 0, 1439, x.s)) })), ppl: Math.round(num(m.ppl, 0, 50, 0)), l100: num(m.l100, 0, 40, z.l100), gas: Math.round(num(m.gas, 0, 1e6, z.gas)), buf: Math.round(num(m.buf, 0, 60, z.buf)) };
  };

  // Đọc toạ độ từ ô dán: "11.94,108.43" hoặc link Google Maps đầy đủ
  const readSpot = s => {
    const m = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(s) || /[?&](?:q|query|destination|ll)=(-?[\d.]+)(?:,|%2C)(-?[\d.]+)/i.exec(s) || /@(-?[\d.]+),(-?[\d.]+)/.exec(s) || /(-?\d{1,2}\.\d+)\s*[,; ]\s*(-?\d{2,3}\.\d+)/.exec(s);
    return m ? [+m[1], +m[2]] : null;
  };
  const near = ([la, ln]) => la > 11.84 && la < 12.07 && ln > 108.29 && ln < 108.62;

  return { M, T, toXY, toLL, decode, hm, mins, dur, vnd, kmt, place, setMine, isHome, span, hop, sun, dateOf, dayName, plan, score, optimize, slot, clash, costs, gTo, gDay, BY, label, text, ics, readSpot, near, len, okStop, okPlace, okMain };
})();
