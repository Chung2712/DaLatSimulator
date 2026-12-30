// Giao diện web lên lịch Đà Lạt: đọc và lưu lịch, vẽ dòng thời gian, bản đồ, kho điểm.
{
  const { render, html } = window.htmPreact;
  const { M, T, toXY, toLL, decode, hm, mins, dur, vnd, kmt, place, setMine, isHome, span, hop, sun, dayName, dateOf, plan, optimize, slot, clash, costs, gTo, gDay, BY, label, text, ics, readSpot, near, okStop, okPlace, okMain } = window.DL;
  const $ = s => document.querySelector(s), clone = o => JSON.parse(JSON.stringify(o));
  const I = (n, c = '') => html`<svg class=${'i ' + c} aria-hidden="true"><use href=${'#i-' + n} /></svg>`;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

  // ================= Dữ liệu =================
  // data: lịch đang hiển thị. Mỗi mục là một tài liệu riêng: trip/main, stops/<id>, places/<id>.
  const DAYS = [0, 1, 2, 3], ALL = -1, LS = 'dl-lich-v1';
  let tip = true;                                        // dòng hướng dẫn, ẩn sau lần sửa đầu tiên
  let data = { main: clone(T.plan.main), stops: clone(T.plan.stops), places: {} };
  const U = { tab: 0, view: 'day', sel: null, hot: null, peek: null, drag: null, q: '', kind: 'all', draft: null, toast: null, run: null, sync: 'load', slow: false, ro: false, big: false, name: false, empty: false, card: null, me: null, gps: 0, d3: 0, pct: 0 };
  const locked = () => U.ro || U.sync === 'load' || U.empty;

  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } } };
  if (store.get('dl-tip') === 0) tip = false;
  let memo = {};
  const list = d => memo['l' + d] ??= Object.entries(data.stops).map(([id, s]) => ({ id, ...s })).filter(s => s.d === d).sort((a, b) => a.o - b.o || (a.id < b.id ? -1 : 1));
  const every = () => memo.all ??= DAYS.flatMap(list);
  const live = d => U.drag && U.drag.d === d ? U.drag.order.map(id => ({ id, ...data.stops[id] })) : list(d);
  const calc = d => U.drag && U.drag.d === d ? (U.drag.calc ??= plan(live(d), data.main.days[d].s, data.main.buf)) : (memo['p' + d] ??= plan(list(d), data.main.days[d].s, data.main.buf));
  const clashes = () => memo.clash ??= clash(every(), data.main);
  const touch = () => { memo = {}; setMine(data.places); draw() };

  const each = (o, f) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => [k, f(v)]));
  const clean = d => ({ main: okMain(d.main || {}), stops: each(d.stops, okStop), places: each(d.places, okPlace) });
  const read = p => { const [c, i] = p.split('/'); return (c === 'trip' ? data.main : data[c][i]) ?? null };
  const put = (p, v) => { const [c, i] = p.split('/'); if (c === 'trip') data.main = v; else if (v === null) delete data[c][i]; else data[c][i] = v };

  // Mỗi lần sửa ghi lại bản trước để hoàn tác
  const past = [], next = [];
  const commit = (name, ch, note) => {
    if (locked()) return say(U.ro ? 'Bạn chỉ có quyền xem lịch này' : 'Đợi lịch tải xong đã nhé');
    const before = {}; for (const p in ch) before[p] = clone(read(p));
    for (const p in ch) put(p, ch[p] === null ? null : clone(ch[p]));
    if (tip) { tip = false; store.set('dl-tip', 0) } past.push({ name, before, after: clone(ch) }); if (past.length > 80) past.shift(); next.length = 0;
    save(ch); touch(); if (note) say(note, true);
  };
  const back = (from, to, key, word) => { const a = from.pop(); if (!a) return; for (const p in a[key]) put(p, clone(a[key][p])); to.push(a); save(a[key]); if (U.sel && !data.stops[U.sel]) U.sel = null; touch(); say(word + ': ' + a.name) };
  const undo = () => locked() || back(past, next, 'before', 'Đã hoàn tác');
  const redo = () => locked() || back(next, past, 'after', 'Đã làm lại');

  let sayT; const say = (t, u) => { clearTimeout(sayT); U.toast = { t, u, k: Date.now() }; drawToast(); sayT = setTimeout(() => { U.toast = null; drawToast() }, u ? 7000 : 4200) };

  // ---------- Lưu: vào lịch chung nếu có, không thì lưu trên máy
  let db = null; const over = new Map(), wait = new Set(), busy = new Set(), remote = { main: null, stops: {}, places: {} };
  const save = ch => {
    if (!db) { store.set(LS, data); U.sync = 'local'; return }
    U.sync = 'save'; drawHead();
    for (const p in ch) { over.set(p, clone(ch[p])); wait.add(p); clearTimeout(soon.get(p)); soon.set(p, setTimeout(() => push(p), 280)) }   // bấm liền mấy cái thì ghi một lần
  };
  const soon = new Map(), flush = () => { if (db) for (const p of wait) { clearTimeout(soon.get(p)); push(p) } };
  addEventListener('visibilitychange', () => document.hidden && flush()); addEventListener('pagehide', flush);
  const merge = () => {
    data = clean({ main: remote.main || data.main, stops: remote.stops, places: remote.places });
    for (const [p, v] of over) put(p, clone(v));
    if (U.sel && !data.stops[U.sel]) U.sel = null;
  };
  const push = async (p, tries = 0) => {
    if (busy.has(p) || !wait.has(p)) return;
    busy.add(p); wait.delete(p); U.sync = 'save'; drawHead();
    const v = over.get(p), [c, i] = p.split('/');
    try {
      await (v === null ? db.doc(p).delete() : db.doc(p).set(v));
      if (!wait.has(p)) { if (c === 'trip') remote.main = v; else if (v === null) delete remote[c][i]; else remote[c][i] = v; over.delete(p) }
      busy.delete(p); push(p);
    } catch (e) {
      busy.delete(p); const k = e && e.code;
      if (k === 'invalid_argument') { over.clear(); wait.clear(); U.ro = true; merge(); touch(); return say('Bạn chỉ có quyền xem lịch này. Nhờ chủ lịch mở quyền sửa trong nút Share.') }
      if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'quota_exceeded'].includes(k) || tries > 6) { wait.add(p); U.sync = 'off'; return drawHead() }
      wait.add(p); U.sync = 'retry'; drawHead(); return setTimeout(() => push(p, tries + 1), 1500 * (tries + 1) + Math.random() * 800);
    }
    if (!busy.size && !wait.size) { U.sync = 'ok'; store.set(LS + '-cache', data) } drawHead();
  };

  const goLocal = () => { db = null; const s = store.get(LS); if (s && s.stops && s.main) data = clean(s); U.sync = 'local'; U.slow = false; touch() };
  const connect = async () => {
    if (!window.claude?.use) return goLocal();
    const c = store.get(LS + '-cache'); if (c && c.stops && c.main) { data = clean(c); U.cached = true; touch() }
    const timer = setTimeout(() => { U.slow = true; draw() }, 10000);
    let d = null; try { d = await window.claude.use('db') } catch { }
    if (!d) { clearTimeout(timer); return U.sync === 'load' ? goLocal() : undefined }
    if (U.sync === 'local') return;                      // người dùng đã chọn sửa tạm trên máy
    db = d; const ok = { m: 0, s: 0, p: 0 }; let first = true;
    const got = (k, sure) => {
      if (sure) ok[k] = 1; if (!(ok.m && ok.s && ok.p)) return;
      clearTimeout(timer); U.slow = false;
      U.empty = !remote.main && !Object.keys(remote.stops).length;
      if (!U.empty) merge();
      if (U.sync === 'load') U.sync = 'ok';
      if (!U.empty) store.set(LS + '-cache', data);
      if (U.drag) return;                                // đang kéo thì đợi thả tay rồi vẽ
      touch(); if (first) { first = false; fit() }
    };
    const bad = e => { clearTimeout(timer); if (U.sync === 'load') goLocal(); else { U.sync = 'off'; drawHead() } void e };
    const many = k => s => { const o = {}; s.docs.forEach(x => o[x.id] = { ...x.data() }); remote[k] = o; got(k[0], !s.metadata.fromCache) };
    db.doc('trip/main').onSnapshot(s => { remote.main = s.exists ? { ...s.data() } : null; got('m', !s.metadata.fromCache) }, bad);
    db.collection('stops').onSnapshot(many('stops'), bad);
    db.collection('places').onSnapshot(many('places'), bad);
    try { const u = await window.claude.use('user'); if (u && await u.can('data.write') === false) { U.ro = true; draw() } } catch { }
  };

  // ================= Sửa lịch =================
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const nm = s => s.t || (place(s.p) || {}).n || 'mục này';
  const setStop = (id, patch, what) => { const s = data.stops[id]; if (!s) return; const n = { ...s, ...patch }; for (const k in n) if (n[k] === undefined) delete n[k]; commit(what, { ['stops/' + id]: n }) };
  const setMain = (patch, what) => commit(what, { 'trip/main': { ...data.main, ...patch } });
  const setDay = (d, patch, what) => setMain({ days: data.main.days.map((x, i) => i === d ? { ...x, ...patch } : x) }, what);
  // Thứ tự là số thực: chèn giữa hai mục thì lấy trung bình, hết chỗ thì đánh số lại cả ngày
  const orderTo = (l, i, id) => {
    const a = l[i - 1], b = l[i], o = a && b ? (a.o + b.o) / 2 : a ? a.o + 10 : b ? b.o - 10 : 10;
    if (!(a && b) || b.o - a.o > 1e-4) return { o, more: {} };
    const more = {}; l.forEach((s, k) => { const { id: x, ...r } = s; more['stops/' + x] = { ...r, o: (k < i ? k + 1 : k + 2) * 10 } });
    void id; return { o: (i + 1) * 10, more };
  };
  const placeAt = (id, d, i, what, note, by) => {
    const l = list(d).filter(s => s.id !== id), { o, more } = orderTo(l, i, id);
    const n = { ...data.stops[id], d, o }; if (by !== undefined) { if (by) n.by = by; else delete n.by }
    commit(what, { ...more, ['stops/' + id]: n }, note);
  };
  const shift = (id, k) => { const d = data.stops[id].d, l = list(d), i = l.findIndex(s => s.id === id), j = i + k; if (j < 0 || j >= l.length) return; placeAt(id, d, j, 'đổi thứ tự ' + nm(data.stops[id])); live1(`${nm(data.stops[id])}: vị trí ${j + 1}, bắt đầu ${hm(calc(d).rows[j].begin)}`) };
  const toDay = (id, d) => {
    if (data.stops[id].d === d) return;
    const s = { id, ...data.stops[id] }, b = slot(list(d), s, data.main.days[d].s, data.main.buf), from = data.stops[id].d;
    const i = b ? b.i : 0, pre = calc(d).rows[i - 1]; placeAt(id, d, i, `chuyển ${nm(s)} sang ngày khác`, `Đã chuyển ${nm(s)} sang ${dayName(data.main, d).wd} ${dayName(data.main, d).n}`, pre && pre.s.by === 'taxi' ? 'taxi' : '');
    if (U.tab === from) U.sel = null; draw();
  };
  const add = (pid, d) => {
    const p = place(pid), id = uid(), s = { t: p ? '' : 'Việc mới', p: pid || '', m: p ? p.m || 60 : 30, c: p ? p.c || 0 : 0 };
    const l = list(d), b = pid ? slot(l, { id, d, ...s }, data.main.days[d].s, data.main.buf) : null, i = b ? b.i : l.length, { o, more } = orderTo(l, i, id);
    const eve = calc(d).rows[i - 1], by = eve && eve.s.by === 'taxi' ? 'taxi' : undefined;   // đang đi Grab thì đi tiếp bằng Grab
    commit('thêm ' + nm(s), { ...more, ['stops/' + id]: { d, o, ...s, ...(by ? { by } : {}) } });
    const r = calc(d).rows.find(x => x.s.id === id), x = dayName(data.main, d);
    if (r) say(p ? `Đã thêm ${p.n} vào ${x.wd} ${x.n}, lúc ${hm(r.begin)}` : 'Đã thêm một việc ở cuối ngày', true);
    if (!pid) { U.sel = id; draw(); show(id) }
    return id;
  };
  const drop = id => { const s = data.stops[id]; U.sel = null; commit('xoá ' + nm(s), { ['stops/' + id]: null }, `Đã xoá ${nm(s)}`) };
  const tidy = d => {
    const l = list(d), a = calc(d), n = optimize(l, data.main.days[d].s, data.main.buf);
    if (!n) return say('Thứ tự hiện tại đã thuận đường rồi');
    const ch = {}; n.forEach((s, k) => { const { id, ...r } = s, o = (k + 1) * 10; if (r.o !== o) ch['stops/' + id] = { ...r, o } });
    commit('xếp thuận đường', ch); const b = calc(d), dk = a.km - b.km, dm = a.ride - b.ride;
    say(dk > .15 ? `Đã xếp lại, bớt ${kmt(dk)}${dm > 2 ? ' và ' + dur(dm) + ' ngồi xe' : ''}` : 'Đã xếp lại cho kịp giờ mở cửa và giờ ăn', true);
  };
  const restore = () => {
    const ch = { 'trip/main': clone(T.plan.main) };
    for (const id in data.stops) if (!T.plan.stops[id]) ch['stops/' + id] = null;
    for (const id in T.plan.stops) ch['stops/' + id] = clone(T.plan.stops[id]);
    U.sel = null; if (U.empty) { U.empty = false; for (const p in ch) put(p, clone(ch[p])); save(ch); touch(); return fit() }
    commit('về lịch gốc', ch, 'Đã đưa về lịch gốc'); fit();
  };

  // ================= Vẽ =================
  let q1 = 0;
  const draw = () => { cancelAnimationFrame(q1); q1 = requestAnimationFrame(drawNow) };
  const drawNow = () => {
    document.body.dataset.day = U.tab;
    drawHead();
    render(html`<${Tabs} />`, $('#tabs'));
    const L = $('#left'), was = flipFrom();
    if (!L.dataset.on) { L.textContent = ''; L.dataset.on = 1 }
    render(U.sync === 'load' && !U.cached || U.empty ? html`<${Wait} />` : U.tab === ALL ? html`<${Trip} />` : U.view === 'pool' ? html`<${Pool} d=${U.tab} />` : html`<${Day} d=${U.tab} />`, L);
    flipTo(was); if (U.drag || noted) drawToast(); noted = !!U.drag; drawMap();
  };
  let noted = false;
  const drawHead = () => render(html`<${Head} />`, hd);
  const dragNote = () => { const D = U.drag, r = calc(D.d), k = r.km - D.km; return `${kmt(r.km)}, ${dur(r.ride)} trên xe${Math.abs(k) > .15 ? (k > 0 ? ', thêm ' : ', bớt ') + kmt(Math.abs(k)) : ''}` };
  const drawToast = () => render(U.drag ? html`<div key="drag"><span>${U.drag.over != null ? `Thả để chuyển sang ngày ${dayName(data.main, U.drag.over).n}` : dragNote()}</span></div>` : U.toast ? html`<div key=${U.toast.k}><span>${U.toast.t}</span>${U.toast.u && html`<button onClick=${() => { U.toast = null; undo() }}>Hoàn tác</button>`}</div>` : null, $('#toast'));
  const hd = $('#hd'); hd.textContent = ''; $('#tabs').textContent = '';
  const live1 = t => { const e = $('#live'); if (e) e.textContent = t };

  // Khi thứ tự đổi, các hàng trượt về chỗ mới
  const flipFrom = () => { const m = new Map(); if (!calm) document.querySelectorAll('.st').forEach(e => m.set(e.dataset.id, e.getBoundingClientRect().top)); return m };
  const flipTo = m => {
    if (calm || !m.size) return;
    document.querySelectorAll('.st').forEach(e => {
      if (U.drag && e.dataset.id === U.drag.id) return;
      const a = m.get(e.dataset.id); if (a === undefined) return; const y = a - e.getBoundingClientRect().top;
      if (Math.abs(y) > 2 && Math.abs(y) < 900) e.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  };

  const SYNC = { load: 'Đang tải', ok: 'Đã lưu', save: 'Đang lưu', retry: 'Chưa lưu được, đang thử lại', off: 'Mất kết nối, thay đổi chưa lưu', local: 'Lưu trên máy này' };
  const Head = () => html`<strong>Lên lịch Đà Lạt</strong><span class=${'sync ' + (U.ro ? 'ro' : U.sync)} title=${SYNC[U.sync]}>${U.ro ? 'Chỉ xem' : SYNC[U.sync]}</span>
    <button aria-label="Hoàn tác" title="Hoàn tác" disabled=${!past.length || locked()} onClick=${undo}>${I('undo-2')}</button>
    <button class="redo" aria-label="Làm lại" title="Làm lại" disabled=${!next.length || locked()} onClick=${redo}>${I('redo-2')}</button>`;

  const tabTo = (t, view = 'day') => { if (U.run) stop(); const ch = t !== U.tab; Object.assign(U, { tab: t, view, sel: null, peek: null, card: null, hot: null, draft: null, name: false }); if (ch) { map.fresh = true; fit() } draw(); setHash(); requestAnimationFrame(() => requestAnimationFrame(() => { const y = $('#app').offsetTop - $('#tabs').offsetHeight; if (scrollY > y + 4) scrollTo({ top: Math.max(0, y) }) })) };
  const Tabs = () => {
    const key = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; const o = [ALL, ...DAYS], i = o[(o.indexOf(U.tab) + k + 5) % 5]; tabTo(i); setTimeout(() => $(`#tabs [data-d="${i}"]`)?.focus(), 60) };
    return html`<button role="tab" class="all" data-d="-1" aria-selected=${U.tab === ALL} tabindex=${U.tab === ALL ? 0 : -1} onClick=${() => tabTo(ALL)} onKeyDown=${key}>Cả chuyến</button>
    ${DAYS.map(d => { const x = dayName(data.main, d); return html`<button role="tab" key=${d} data-d=${d} data-day=${d} class=${U.drag && U.drag.over === d ? 'drop' : ''} aria-label=${`${x.wd} ngày ${x.dm}`} aria-selected=${U.tab === d} tabindex=${U.tab === d ? 0 : -1} onClick=${() => tabTo(d)} onKeyDown=${key}><b>${x.n}</b><span>${x.wd}</span></button>` })}`;
  };

  const Wait = () => U.empty ? html`<div class="wait"><h1>Lịch chung đang trống</h1><p class="stat">Nạp lịch 12–15 đã soạn sẵn rồi sửa tiếp trên đó.</p><div class="acts"><button class="btn go" disabled=${U.ro} onClick=${restore}>Nạp lịch soạn sẵn</button></div></div>`
    : html`<div class="wait">${U.slow ? html`<p>Chưa nối được lịch chung. Bạn đợi thêm, hoặc sửa tạm trên máy này rồi chép lại sau.</p><div class="acts"><button class="btn" onClick=${goLocal}>Sửa tạm trên máy này</button></div>` : html`Đang mở lịch…`}<i></i><i style="width:82%"></i><i style="width:64%"></i><i style="width:76%"></i></div>`;

  // ---------- Một ngày
  const Day = ({ d }) => {
    const r = calc(d), day = data.main.days[d], x = dayName(data.main, d), sk = sun(x.date), rows = r.rows, cl = clashes();
    const sky = rows.some(q => q.p && (q.p.g === 'săn mây' || q.s.p === 'ss'));
    const nx = d < 3 ? data.main.days[d + 1].s + 1440 : null, nap = nx ? nx - r.end : 0, ids = rows.filter(q => q.p).map(q => q.s.p).filter((p, i, a) => p !== a[i - 1]);
    const today = nowIn(d), at = hereAt();
    return html`
    ${U.name && !locked() ? html`<label class="f"><span>Tên ngày ${x.n}</span><input id="dname" defaultValue=${day.t} maxlength="60" onChange=${e => { U.name = false; const v = e.target.value.trim(); if (v && v !== day.t) setDay(d, { t: v }, 'đổi tên ngày'); else draw() }} onBlur=${() => { U.name = false; draw() }} onKeyDown=${e => e.key === 'Enter' && e.target.blur()} /></label>`
        : html`<h1 onDblClick=${() => { if (!locked()) { U.name = true; draw(); setTimeout(() => $('#dname')?.select(), 50) } }}>${day.t}</h1>`}
    <p class="stat">${rows.length ? html`<b class="nw">${hm(r.start)}</b> đến <b class="nw">${hm(r.end)}</b>. ${r.car ? html`Lái xe <b class="nw">${kmt(r.car)}</b>${r.taxi ? html`, đi Grab <b class="nw">${kmt(r.taxi)}</b>` : ''}, ngồi xe <b class="nw">${dur(r.ride)}</b>. ` : ''}Mỗi người <b class="nw">${vnd(r.cost)}</b>.${sky ? html` Mặt trời mọc <b>${hm(sk.rise)}</b>, lặn <b>${hm(sk.set)}</b>.` : ''}` : 'Ngày này chưa có gì. Bấm Thêm điểm để chọn từ kho.'}</p>
    ${rows.length > 1 && !U.run && html`<${Next} d=${d} rows=${rows} />`}
    <div class="acts">
      ${!locked() && html`<button class="btn go" onClick=${() => openPool()}>${I('plus')}Thêm điểm</button>`}
      <button class="btn" onClick=${() => U.run ? stop() : run(d)} disabled=${rows.length < 2}>${U.run ? html`${I('square')}Dừng chạy` : html`${I('play')}Chạy thử`}</button>
      ${!locked() && html`<button class="btn" onClick=${() => tidy(d)} disabled=${rows.length < 3}>${I('route')}Xếp thuận đường</button>`}
    </div>
    ${tip && !locked() && rows.length > 1 && html`<p class="note tip">Kéo nút sáu chấm để đổi thứ tự, bấm vào tên để sửa. Đi tới đâu thì chạm vào số để tích tới đó.</p>`}
    <ul class="tl">${rows.map((q, i) => html`<${Stop} key=${q.s.id} q=${q} i=${i} n=${rows.length} d=${d} odd=${cl[q.s.id]} now=${!at && today === q.s.id} here=${at && at.id === q.s.id} />`)}</ul>
    ${nx && rows.length > 1 ? html`<div class=${'night' + (nap < 360 ? ' w' : '')}><span></span>${I('moon')}<p>${nap < 60 ? 'Lịch tối nay đè lên sáng mai.' : `Còn ${dur(nap)} để ngủ, ${dayName(data.main, d + 1).n}/${x.date.getMonth() + 1} bắt đầu lúc ${hm(nx)}.`}</p></div>` : ''}
    <div class="acts" style="margin-top:26px">
      ${!locked() && html`<button class="btn" onClick=${() => add('', d)}>${I('plus')}Thêm việc khác</button><button class="btn" onClick=${() => { U.name = true; draw(); setTimeout(() => $('#dname')?.select(), 50) }}>${I('pencil')}Đổi tên ngày</button>`}
      ${ids.length > 1 && html`<a class="btn" href=${gDay(ids.slice(0, 11))} target="_blank" rel="noopener">${I('navigation')}Mở tuyến trên Google Maps</a>`}
      <button class="btn" onClick=${() => copy(text([calc(d)], { ...data.main, days: [day], start: iso(x.date) }), 'Đã chép lịch ngày ' + x.n)}>${I('copy')}Chép lịch ngày này</button>
    </div>
    <p id="live" class="vh" aria-live="polite"></p>`;
  };
  // ---------- Đi tới đâu tích tới đó
  const step = d => { const r = calc(d).rows, i = r.reduce((a, q, k) => q.s.ok ? k : a, -1); return { r, i, n: r.filter(q => q.s.ok).length, next: r.find((q, k) => k > i && !q.s.ok) } };
  const hereAt = () => { for (const d of [...DAYS].reverse()) { const { r, i } = step(d); for (let k = i; k >= 0; k--) if (r[k].p) return { d, p: r[k].s.p, id: r[i].s.id } } return null };
  const tick = (id, on, auto) => {
    const s = data.stops[id], p = place(s.p), q = calc(s.d).rows.find(q => q.s.id === id), n = { ...s, ok: true }; if (!on) delete n.ok;
    U.card = null; navigator.vibrate?.(12); commit(on ? 'dấu đã tới' : 'bỏ dấu đã tới', { ['stops/' + id]: n }); if (!on) return;
    const go = p && q && q.leg, last = every().every(x => x.ok); if (p && U.tab === s.d) reveal(toXY(p.at));
    say(last ? 'Hoàn thành chuyến đi Đà Lạt' : !step(s.d).next ? `Xong ngày ${dayName(data.main, s.d).n}` : (auto ? 'Định vị thấy đã tới ' : go ? 'Đã tới ' : 'Đã xong ') + (go ? p.n : nm(s)), true);
  };
  const Next = ({ d, rows }) => {
    const { n, next: q } = step(d), x = dayName(data.main, d);
    return html`<section class="nx" aria-label="Điểm kế tiếp"><div class="pg" role="progressbar" aria-valuenow=${n} aria-valuemax=${rows.length} aria-label="Đã đi"><i style=${`width:${n / rows.length * 100}%`}></i></div>
      ${q ? html`<div><p>${n ? `Đã xong ${n}/${rows.length}, kế tiếp lúc ${hm(q.begin)}` : `Bắt đầu lúc ${hm(q.begin)}`}</p><b>${q.s.t || (q.p ? q.p.n : 'Chưa đặt tên')}</b>${q.leg && html`<p>${q.p.n}, ${kmt(q.leg.km)}, ${dur(q.leg.min)}</p>`}</div>
        <div class="bar">${!locked() && html`<button class="btn go" onClick=${() => tick(q.s.id, true)}>${I('check')}${q.leg ? 'Đã tới' : 'Đã xong'}</button>`}${q.p && html`<a class="btn" href=${gTo(q.s.p, q.s.by) + '&dir_action=navigate'} target="_blank" rel="noopener">${I('navigation')}Mở Google Maps</a>`}${GPS && html`<button class="btn" aria-pressed=${!!U.gps} onClick=${locate}>${I('locate-fixed')}${U.gps ? 'Tắt định vị' : 'Tự tích theo GPS'}</button>`}</div>`
        : html`<div><p>Đã xong ${n}/${rows.length}</p><b>${every().every(s => s.ok) ? 'Hoàn thành chuyến đi' : `Xong ngày ${x.n}`}</b></div>${d < 3 && html`<div class="bar"><button class="btn go" onClick=${() => tabTo(d + 1)}>Sang ngày ${dayName(data.main, d + 1).n}</button></div>`}`}</section>`;
  };
  // Định vị: khung trang của Claude không cho dùng GPS, nên chỉ hiện khi web chạy ở tên miền riêng (https)
  const GPS = !window.claude?.use && window.isSecureContext && 'geolocation' in navigator;
  const locate = () => {
    if (U.gps) { navigator.geolocation.clearWatch(U.gps.id); U.gps = 0; U.me = null; return draw() }
    U.gps = { id: 0 }; U.gps.id = navigator.geolocation.watchPosition(g => {
      const { latitude: a, longitude: b, accuracy: r } = g.coords; U.me = near([a, b]) ? [a, b] : null; drawMap(); if (!U.me || locked()) return;
      const d = DAYS.find(k => iso(dateOf(data.main, k)) === iso(new Date())) ?? (U.tab === ALL ? 0 : U.tab), m = toXY(U.me), t = step(d), rest = t.r.slice(t.i + 1), k = rest.findIndex(q => q.leg), hit = rest[k];
      if (!hit) return; const c = toXY(hit.p.at); if (Math.hypot(c[0] - m[0], c[1] - m[1]) > 120 + Math.min(r || 0, 80)) return;
      rest.slice(0, k).forEach(q => tick(q.s.id, true)); tick(hit.s.id, true, true);   // tới điểm kế tiếp thì tích luôn các việc trước đó
    }, e => { if (e.code !== 1) return say('Đang mất tín hiệu định vị, có lại thì tích tiếp'); U.gps = 0; draw(); say('Chưa lấy được vị trí. Bật định vị và cho phép trang này dùng.') }, { enableHighAccuracy: true, maximumAge: 10000 }); draw();
  };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const nowIn = d => { const n = new Date(); if (iso(dateOf(data.main, d)) !== iso(n)) return null; const m = n.getHours() * 60 + n.getMinutes(), r = calc(d).rows.filter(q => q.begin <= m); return r.length ? r[r.length - 1].s.id : null };

  const up = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const icon = { car: 'car', taxi: 'car-taxi-front', walk: 'footprints' };
  const Stop = ({ q, i, n, d, odd, now, here }) => {
    const { s, p, leg } = q, open = U.sel === s.id && !U.drag, home = p && p.k === 'o', name = label(s), ti = s.t || (p ? p.n : 'Chưa đặt tên');
    const where = p && ti !== p.n && !norm(ti).includes(norm(p.n)) ? p.n : '';
    const bits = up([where, s.m ? 'ở lại ' + dur(s.m) : '', s.c ? vnd(s.c) : ''].filter(Boolean).join(', '));
    return html`<li class=${'st' + (s.at != null ? ' pinned' : '') + (s.ok ? ' done' : '') + (now ? ' now' : '') + (here ? ' here' : '') + (U.drag && U.drag.id === s.id ? ' drag' : '')} data-id=${s.id} onPointerEnter=${e => e.pointerType === 'mouse' && hot(s.id)} onPointerLeave=${e => e.pointerType === 'mouse' && hot(null)}>
      ${leg && html`<div class="leg"><span></span><span class=${'rl ' + leg.by}></span><p>${I(icon[leg.by], 's')}<span>${leg.by === 'taxi' ? 'Grab ' : leg.by === 'walk' ? 'Đi bộ ' : ''}${kmt(leg.km)}, ${dur(leg.min)}</span></p><a href=${gTo(s.p, leg.by)} target="_blank" rel="noopener" aria-label=${'Chỉ đường tới ' + p.n}>${I('navigation', 's')}<span>Chỉ đường</span></a></div>`}
      ${i > 0 && !leg && html`<div class="leg" style="min-height:14px"><span></span><span class="rl"></span></div>`}
      <div class="r"><time class="tm" title=${s.at != null ? 'Giờ hẹn cố định' : ''}>${hm(q.begin)}</time>
        <span class="rl"><button class=${'nd' + (s.ok ? '' : home ? ' h' : q.n ? '' : ' o')} disabled=${locked()} aria-pressed=${!!s.ok} title=${s.ok ? 'Bỏ dấu đã tới' : 'Đánh dấu đã tới'} aria-label=${(s.ok ? 'Bỏ dấu đã tới: ' : 'Đánh dấu đã tới: ') + ti} onClick=${() => tick(s.id, !s.ok)}>${s.ok ? I('check', 's') : home ? I('house', 's') : q.n || ''}</button></span>
        <div><button class="hit" aria-expanded=${open} onClick=${() => pick(open ? null : s.id)}><span class="t">${ti}</span>${bits && html`<span class="u">${bits}</span>`}</button>
          ${s.n && !open && html`<p class="say">${s.n}</p>`}
          ${q.warn.map(w => html`<p class="say w">${I('triangle-alert', 's')}<span>${w.t}. ${w.fix && !locked() && html`<button onClick=${() => setStop(s.id, w.fix, w.fl.toLowerCase())}>${w.fl}</button>`}</span></p>`)}
          ${homeNote(q, d)}${odd && html`<p class="say w">${I('triangle-alert', 's')}<span>${odd}.</span></p>`}
          ${q.info.map(w => html`<p class="say">${I('info', 's')}<span>${w.t}.</span></p>`)}</div>
        ${!locked() ? html`<button class="grip" aria-label=${`Đổi thứ tự ${name}. Kéo, hoặc bấm phím mũi tên lên xuống`} onPointerDown=${e => grab(e, s.id)} onKeyDown=${e => { const k = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); shift(s.id, k); setTimeout(() => $(`[data-id="${s.id}"] .grip`)?.focus(), 40) } }}>${I('grip-vertical')}</button>` : html`<span></span>`}
      </div>
      ${open && html`<${Edit} s=${s} q=${q} d=${d} i=${i} n=${n} />`}
    </li>`;
  };
  const homeNote = (q, d) => {
    if (!q.p || q.p.k !== 'o') return '';
    const first = d === 0 && calc(0).rows.find(x => x.p && x.p.k === 'o') === q, lastDay = d === 3 && calc(3).rows.filter(x => x.p && x.p.k === 'o').pop() === q;
    const t = first && q.begin < 840 ? 'Villa nhận phòng từ 14:00' : lastDay && q.end > 720 ? 'Phải trả phòng trước 12:00' : '';
    return t && html`<p class="say w">${I('triangle-alert', 's')}<span>${t}.</span></p>`;
  };
  const pick = id => { U.sel = id; U.peek = null; U.card = null; draw(); if (U.d3 === 1) { if (id) D3.goStop(id); return } if (id) { const p = place(data.stops[id].p); if (p) reveal(toXY(p.at)) } };
  const hot = id => { if (U.drag || U.hot === id) return; U.hot = id; drawMap() };
  const show = id => setTimeout(() => { const e = $(`[data-id="${id}"]`); if (!e) return; const b = e.getBoundingClientRect(); if (b.top < 120 || b.bottom > innerHeight - 40) e.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }) }, 60);

  // ---------- Ô sửa
  const facts = (p, id) => {
    const o = span(p.o), h = M.H[id], b = [];
    if (o) b.push(o[0] != null && o[1] != null ? `Mở ${hm(o[0])}–${hm(o[1])}` : o[0] != null ? `Mở từ ${hm(o[0])}` : `Mở tới ${hm(o[1])}`);
    if (h) b.push(`cao ${String(h).replace(/\B(?=(\d{3})+$)/g, '.')} m`);
    return b.join(', ');
  };
  const money = v => { const n = +String(v).replace(/\D/g, '') || 0; return n > 0 && n < 1000 ? n * 1000 : n };
  const k3 = n => Math.round(n / 1000) * 1000;
  const dot = n => vnd(n || 0).replace('\u00a0đ', '');
  const Edit = ({ s, q, d, i, n }) => {
    const p = q.p, ro = locked(), set = (k, v, w) => { if (data.stops[s.id][k] !== v) setStop(s.id, { [k]: v }, w) };
    const enter = e => e.key === 'Enter' && e.target.blur();
    if (ro) return html`<div class="ed">${p && html`<p class="fact">${up(facts(p, s.p))}. ${p.w || ''}</p>`}</div>`;
    return html`<div class="ed">
      <label class="f"><span>Việc</span><input id="ed-t" key=${'t' + s.t} defaultValue=${s.t} maxlength="80" placeholder=${p ? p.n : 'Ví dụ: đổ xăng'} onChange=${e => set('t', e.target.value.trim(), 'đổi tên việc')} onKeyDown=${enter} /></label>
      <label class="f"><span>Chỗ</span><select id="ed-p" value=${s.p || ''} onChange=${e => { const v = e.target.value, a = place(v); setStop(s.id, { p: v, ...(a && a.c != null && a.k !== 'o' ? { c: a.c } : {}), t: s.t && p && norm(s.t).includes(norm(p.n)) ? '' : s.t }, 'đổi chỗ') }}><option value="">Không gắn chỗ</option>${Object.entries(T.kinds).map(([k, v]) => html`<optgroup label=${v}>${Object.entries({ ...T.places, ...data.places }).filter(([, x]) => x.k === k).map(([id, x]) => html`<option value=${id}>${x.n}</option>`)}</optgroup>`)}</select></label>
      ${p && html`<p class="fact">${up(facts(p, s.p))}${facts(p, s.p) ? '. ' : ''}${p.w || ''}${p.tel ? html` Gọi <a href=${'tel:' + p.tel.replace(/\s/g, '')}>${p.tel}</a>.` : ''}</p>`}
      <div class="f half"><span id="lb-m">Ở lại (phút)</span><div class="step"><button class="btn" aria-label="Bớt 15 phút" onClick=${() => set('m', Math.max(0, (s.m || 0) - 15), 'đổi thời gian ở lại')}>${I('minus')}</button><input id="ed-m" aria-labelledby="lb-m" key=${'m' + s.m} type="number" inputmode="numeric" min="0" max="900" step="5" defaultValue=${s.m || 0} onChange=${e => set('m', Math.min(900, Math.max(0, Math.round(+e.target.value || 0))), 'đổi thời gian ở lại')} onKeyDown=${enter} /><button class="btn" aria-label="Thêm 15 phút" onClick=${() => set('m', (s.m || 0) + 15, 'đổi thời gian ở lại')}>${I('plus')}</button></div></div>
      <label class="f half"><span>Tiền mỗi người</span><input id="ed-c" key=${'c' + s.c} inputmode="numeric" defaultValue=${dot(s.c)} onFocus=${e => e.target.select()} onChange=${e => { const v = money(e.target.value); if (v === (s.c || 0)) e.target.value = dot(v); set('c', v, 'đổi chi phí') }} onKeyDown=${enter} /></label>
      <label class="sw half"><input id="ed-fix" type="checkbox" checked=${s.at != null} onChange=${e => set('at', e.target.checked ? q.begin : undefined, e.target.checked ? 'cố định giờ' : 'bỏ cố định giờ')} />Cố định giờ tới</label>
      ${s.at != null ? html`<label class="f half"><span class="vh">Giờ tới</span><input id="ed-at" key=${'a' + s.at} type="time" step="300" defaultValue=${hm(s.at)} onChange=${e => { const v = mins(e.target.value); if (v != null) set('at', v, 'đổi giờ hẹn') }} /></label>` : i === 0 ? html`<label class="f half"><span class="vh">Giờ bắt đầu ngày</span><input id="ed-s" key=${'s' + q.begin} type="time" step="300" defaultValue=${hm(data.main.days[d].s)} onChange=${e => { const v = mins(e.target.value); if (v != null) setDay(d, { s: v }, 'đổi giờ bắt đầu ngày') }} /></label>` : html`<span class="half fact" style="align-self:center">Đang tự tính theo điểm trước</span>`}
      ${p && i > 0 && html`<div class="f"><span>Đi tới đây bằng</span><div class="seg">${Object.entries(BY).map(([k, v]) => html`<button aria-pressed=${(s.by || 'car') === k} onClick=${() => set('by', k === 'car' ? undefined : k, 'đổi xe')}>${I(icon[k], 's')}${v}</button>`)}</div></div>`}
      <label class="f"><span>Ghi chú</span><textarea id="ed-n" key=${'n' + s.n} defaultValue=${s.n || ''} maxlength="400" onChange=${e => set('n', e.target.value.trim() || undefined, 'sửa ghi chú')}></textarea></label>
      <label class="f half"><span>Ngày</span><select id="ed-d" value=${s.d} onChange=${e => toDay(s.id, +e.target.value)}>${DAYS.map(k => html`<option value=${k}>${dayName(data.main, k).wd} ${dayName(data.main, k).dm}</option>`)}</select></label>
      <label class="sw half" style="align-self:end"><input id="ed-ok" type="checkbox" checked=${!!s.ok} onChange=${e => tick(s.id, e.target.checked)} />Đã tới</label>
      <div class="bar"><button class="btn ic" aria-label="Đưa lên trước" disabled=${i === 0} onClick=${() => shift(s.id, -1)}>${I('arrow-up')}</button><button class="btn ic" aria-label="Đưa xuống sau" disabled=${i === n - 1} onClick=${() => shift(s.id, 1)}>${I('arrow-down')}</button>${p && html`<a class="btn" href=${gTo(s.p, s.by)} target="_blank" rel="noopener">${I('navigation')}Mở Google Maps</a>`}<button class="btn end" onClick=${() => drop(s.id)}>${I('trash-2')}Xoá</button></div>
    </div>`;
  };

  // ---------- Kho điểm
  const openPool = () => { if (U.run) stop(); U.view = 'pool'; U.sel = null; U.peek = null; draw(); setTimeout(() => { const y = $('#left').getBoundingClientRect().top; if (y < 60) $('#left').scrollIntoView() }, 40) };
  const KIND = { all: 'Tất cả', pin: 'Đã ghim trên Maps', an: 'Ăn uống', cf: 'Cà phê, đồ ngọt', di: 'Tham quan', toi: 'Buổi tối', my: 'Tự thêm' };
  const ranked = d => memo['r' + d] ??= (() => {
    const l = list(d), at = {}; every().forEach(s => (at[s.p] ??= []).push(s.d));
    return Object.entries({ ...T.places, ...data.places }).filter(([, p]) => p.k !== 'o').map(([id, p]) => ({ id, p, at: at[id], b: at[id] ? null : slot(l, { id: '?', d, t: '', p: id, m: p.m || 60 }, data.main.days[d].s, data.main.buf) }))
      .sort((a, b) => !!a.at - !!b.at || (a.b && b.b ? (a.b.bad - b.b.bad) || a.b.v - b.b.v : 0));
  })();
  const Pool = ({ d }) => {
    const x = dayName(data.main, d), q = norm(U.q).split(/\s+/).filter(Boolean), all = ranked(d), kinds = Object.keys(KIND).filter(k => k !== 'my' || Object.keys(data.places).length);
    const hit = all.filter(({ p }) => (U.kind === 'all' || (U.kind === 'pin' ? p.pin : U.kind === 'my' ? p.my : p.k === U.kind)) && q.every(w => norm(p.n + ' ' + (p.g || '') + ' ' + T.kinds[p.k]).includes(w)));
    return html`<div class="top"><h1>Thêm vào ngày ${x.n}</h1><button class="btn" onClick=${() => { U.view = 'day'; U.peek = null; U.draft = null; draw() }}>Xong</button></div>
    <div class="find">${I('search')}<input id="find" type="search" placeholder="Tìm quán, chỗ chơi" aria-label="Tìm trong kho điểm" value=${U.q} onInput=${e => { U.q = e.target.value; draw() }} /></div>
    <div class="chips">${kinds.map(k => html`<button aria-pressed=${U.kind === k} onClick=${() => { U.kind = k; draw() }}>${KIND[k]}</button>`)}</div>
    ${U.draft ? html`<${Draft} d=${d} />` : html`<button class="btn" style="margin-bottom:14px" onClick=${() => { U.draft = { n: '', k: 'di', at: null, raw: '' }; U.peek = null; draw() }}>${I('map-pin')}Tự thêm chỗ khác</button>`}
    <p class="note" style="margin:0 0 10px">${hit.length ? 'Chỗ nào ít phải đi vòng nhất đứng trước.' : 'Không có điểm nào khớp. Thử từ khác, hoặc tự thêm chỗ đó.'}</p>
    <ul>${hit.map(({ id, p, at, b }) => html`<li key=${id} class=${'pl' + (U.peek === id ? ' hot' : '')} onPointerEnter=${e => { if (e.pointerType === 'mouse' && U.hot !== id) { U.hot = id; drawMap() } }} onPointerLeave=${e => { if (e.pointerType === 'mouse') { U.hot = null; drawMap() } }}>
      <button class="nm" onClick=${() => { U.peek = U.peek === id ? null : id; draw(); if (U.peek) reveal(toXY(p.at)) }}><b>${p.n}</b><span>${[T.kinds[p.k], facts(p, id).split(', cao')[0].replace(/^cao.*/, '').replace('Mở', 'mở'), p.c ? vnd(p.c) : p.c === 0 ? 'miễn phí' : 'chưa rõ giá'].filter(Boolean).join(', ')}</span>${p.w && html`<span>${p.w}</span>`}${b && b.bad && html`<span class="w">Ngày này không kịp giờ mở cửa</span>`}</button>
      <div class="add">${at ? html`<button class="btn" onClick=${() => { tabTo(at[0]); const s = list(at[0]).find(s => s.p === id); setTimeout(() => { pick(s.id); show(s.id) }, 80) }}>Ngày ${dayName(data.main, at[0]).n}</button><span>đã có</span>` : html`<button class="btn" aria-label=${`Thêm ${p.n}`} onClick=${() => add(id, d)}>${I('plus', 's')}Thêm</button><span class="nw">${b.km > .05 ? '+' + kmt(b.km) : 'ngay tuyến'}, ${hm(b.at)}</span>`}</div>
    </li>`)}</ul>`;
  };
  const Draft = ({ d }) => {
    const f = U.draft, ok = f.n.trim() && f.at && near(f.at), set = (k, v) => { f[k] = v; draw() };
    const from = f.at && near(f.at) ? (() => { setMine({ ...data.places, '?': { n: '?', k: 'di', at: f.at, my: 1 } }); const h = hop('v', '?', 'car', data.main.buf); setMine(data.places); return h })() : null;
    return html`<form class="new" onSubmit=${e => { e.preventDefault(); if (!ok) return; const id = 'm' + uid(), pid = id, at = f.at.map(v => +v.toFixed(6)), p = { n: f.n.trim(), k: f.k, at, m: 60, my: 1 }; U.draft = null; mineAdd(pid, p, d) }}>
      <label class="f"><span>Tên chỗ</span><input id="nw-n" value=${f.n} maxlength="60" onInput=${e => set('n', e.target.value)} /></label>
      <label class="f"><span>Loại</span><select id="nw-k" value=${f.k} onChange=${e => set('k', e.target.value)}>${Object.entries(T.kinds).filter(([k]) => k !== 'o').map(([k, v]) => html`<option value=${k}>${v}</option>`)}</select></label>
      <label class="f"><span>Vị trí: chạm lên bản đồ, hoặc dán toạ độ, link Google Maps</span><input id="nw-a" value=${f.raw} placeholder="11.9404, 108.4383" onInput=${e => { f.raw = e.target.value; const a = readSpot(f.raw); f.at = a; if (a && near(a)) reveal(toXY(a)); draw() }} /></label>
      <p class="fact">${f.at ? near(f.at) ? `Cách villa ${kmt(from.km)}, khoảng ${dur(from.min)}${from.foot > 4 ? `, trong đó đi bộ ${dur(from.foot)} vì không có đường xe gần đó` : ''}.` : 'Vị trí này nằm ngoài vùng bản đồ.' : /goo\.gl/.test(f.raw) ? 'Link rút gọn không đọc được vị trí. Mở link đó, chép lại địa chỉ dài trên thanh trình duyệt rồi dán vào đây.' : f.raw ? 'Chưa thấy toạ độ trong chỗ vừa dán.' : 'Chưa chọn vị trí.'}</p>
      <div class="bar"><button class="btn go" disabled=${!ok}>Thêm vào ngày ${dayName(data.main, d).n}</button><button type="button" class="btn" onClick=${() => { U.draft = null; draw() }}>Thôi</button></div></form>`;
  };
  const mineAdd = (pid, p, d) => {
    const id = uid(), l = list(d); setMine({ ...data.places, [pid]: p });
    const s = { t: '', p: pid, m: 60, c: 0 }, b = slot(l, { id, d, ...s }, data.main.days[d].s, data.main.buf), { o, more } = orderTo(l, b ? b.i : l.length, id);
    commit('thêm ' + p.n, { ['places/' + pid]: p, ...more, ['stops/' + id]: { d, o, ...s } }); const r = calc(d).rows.find(x => x.s.id === id);
    if (r) say(`Đã thêm ${p.n} vào ngày ${dayName(data.main, d).n}, lúc ${hm(r.begin)}`, true);
  };

  // ---------- Cả chuyến: bốn ngày, chi phí, thiết lập
  const Trip = () => {
    const R = DAYS.map(calc), m = data.main, car = R.reduce((a, r) => a + r.car, 0), taxi = R.reduce((a, r) => a + r.taxi, 0), C = costs(every(), m, car), top = Math.max(1, ...C.by.map(x => x[1])), a = dayName(m, 0), z = dayName(m, 3), ro = locked(), gone = every().filter(s => s.ok).length;
    const untick = () => { const ch = {}; every().forEach(s => { if (s.ok) { const n = { ...data.stops[s.id] }; delete n.ok; ch['stops/' + s.id] = n } }); commit('bỏ hết dấu đã tới', ch, 'Đã bỏ hết dấu đã tới') };
    const lo = 240, hi = 1440, pc = v => (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * 100;
    const num = (k, w, min, max) => e => { const v = Math.min(max, Math.max(min, +String(e.target.value).replace(',', '.') || 0)); if (v !== m[k]) setMain({ [k]: v }, w); else e.target.value = v };
    return html`<h1>Đà Lạt ${a.n}–${z.dm}</h1>
    <p class="stat">Bốn ngày, lái xe <b class="nw">${kmt(car)}</b>${taxi ? html`, đi Grab <b class="nw">${kmt(taxi)}</b>` : ''}. ${C.each ? html`Mỗi người khoảng <b class="nw">${vnd(k3(C.each))}</b>, đã gồm tiền xăng.` : html`Mỗi người <b class="nw">${vnd(C.me)}</b>, chưa chia tiền xăng.`}</p>
    <div class="acts"><button class="btn go" onClick=${() => copy(text(R, m) + `\n\nMỗi người khoảng ${vnd(k3(C.each || C.me)).replace('\u00a0', ' ')}${C.each ? '' : ', chưa chia tiền xăng'}`, 'Đã chép cả lịch, dán vào Zalo là xong')}>${I('copy')}Chép lịch gửi Zalo</button>${dl && html`<button class="btn" onClick=${() => dl.save({ filename: 'lich-da-lat.ics', data: ics(R, m) }).then(() => say('Mở tệp vừa tải để thêm vào lịch điện thoại'), e => e && e.code !== 'declined' && say('Máy này không tải được tệp lịch'))}>${I('calendar-days')}Tải vào lịch điện thoại</button>`}</div>
    ${gone > 0 && html`<section class="nx" style="margin-bottom:18px"><div class="pg"><i style=${`width:${gone / every().length * 100}%`}></i></div><div><b>${gone === every().length ? 'Hoàn thành chuyến đi' : `Đã xong ${gone}/${every().length} mục`}</b></div>${!ro && html`<div class="bar"><button class="btn" onClick=${untick}>Bỏ hết dấu đã tới</button></div>`}</section>`}
    <div class="ax" aria-hidden="true">${[6, 9, 12, 15, 18, 21].map(h => html`<i style=${`left:${pc(h * 60)}%`}>${h}h</i>`)}</div>
    ${DAYS.map(d => { const r = R[d], x = dayName(m, d); return html`<button class="dy" data-day=${d} onClick=${() => tabTo(d)} onPointerEnter=${() => { U.hot = 'd' + d; drawMap() }} onPointerLeave=${() => { U.hot = null; drawMap() }}><b>${x.n}</b><strong>${m.days[d].t}</strong><span>${r.rows.length ? `${hm(r.start)}–${hm(r.end)}, ${kmt(r.km)}, ${vnd(r.cost)}${step(d).n ? `, xong ${step(d).n}/${r.rows.length}` : ''}` : 'Chưa có gì'}</span>
      <span class="ln">${r.rows.map(q => html`${q.leg && html`<i class="g" style=${`left:${pc(q.begin - q.leg.min)}%;width:${Math.max(0, pc(q.begin) - pc(q.begin - q.leg.min))}%`}></i>`}<i class=${q.p && q.p.k === 'o' ? 'h' : ''} style=${`left:${pc(q.begin)}%;width:${Math.max(0, pc(q.end) - pc(q.begin))}%`}></i>`)}</span></button>` })}
    <p class="note">Khối đậm là lúc đi chơi, khối nhạt là ở villa, vạch mảnh là trên xe.</p>
    <h2>Chi phí</h2>
    ${C.by.map(([k, v]) => html`<div class="co"><span>${k}</span><b>${vnd(v)}</b><i style=${`width:${v / top * 100}%`}></i></div>`)}
    <div class="co"><span>Tiền xăng cả xe <small class="nw">(${kmt(car)})</small></span><b>${vnd(k3(C.gas))}</b></div>
    <div class="sum"><span>Mỗi người</span><span>${vnd(k3(C.each || C.me))}</span>${C.all ? html`<small class="fact">Cả nhóm ${m.ppl} người</small><small class="fact">${vnd(k3(C.all))}</small>` : html`<small class="fact" style="grid-column:1/-1;font-weight:400">Nhập số người bên dưới để chia tiền xăng.</small>`}</div>
    <div class="grid">
      <label class="f"><span>Số người đi chung xe</span><input id="cf-p" key=${'p' + m.ppl} type="number" min="0" max="50" inputmode="numeric" disabled=${ro} placeholder="Chưa nhập" defaultValue=${m.ppl || ''} onChange=${num('ppl', 'đổi số người', 0, 50)} /></label>
      <label class="f"><span>Xe uống (lít/100 km)</span><input id="cf-l" key=${'l' + m.l100} type="number" min="0" max="40" step="0.5" inputmode="decimal" disabled=${ro} defaultValue=${m.l100} onChange=${num('l100', 'đổi mức xăng', 0, 40)} /></label>
      <label class="f"><span>Giá xăng (đ/lít)</span><input id="cf-g" key=${'g' + m.gas} inputmode="numeric" disabled=${ro} defaultValue=${dot(m.gas)} onChange=${e => { const v = money(e.target.value); v !== m.gas ? setMain({ gas: v }, 'đổi giá xăng') : e.target.value = dot(v) }} /></label>
      <label class="f"><span>Đệm mỗi chặng xe (phút)</span><input id="cf-b" key=${'b' + m.buf} type="number" min="0" max="60" inputmode="numeric" disabled=${ro} defaultValue=${m.buf} onChange=${num('buf', 'đổi phút đệm', 0, 60)} /></label>
      <label class="f"><span>Ngày đầu tiên</span><input id="cf-d" key=${'d' + m.start} type="date" disabled=${ro} defaultValue=${m.start} onChange=${e => e.target.value && setMain({ start: e.target.value }, 'đổi ngày đi')} /></label>
    </div>
    <p class="note">Số phút trên xe chỉnh theo Google Maps lúc đường thường, cộng phút đệm để lấy xe và đỗ xe. Giá vé, giá món là mức tham khảo, tiền Grab chưa tính. Xăng E10 vùng 2 là 19.000 đ/lít từ 24/12/2026.</p>
    ${!ro && html`<div class="acts" style="margin-top:22px"><button class="btn" onClick=${restore}>${I('rotate-ccw')}Về lịch gốc</button></div>`}`;
  };
  let dl = null;
  const copy = async (t, ok) => {
    try { await navigator.clipboard.writeText(t); say(ok) } catch {
      const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let k = false; try { k = document.execCommand('copy') } catch { } a.remove(); say(k ? ok : 'Trình duyệt chặn chép tự động');
    }
  };

  // ================= Kéo thả =================
  const grab = (e, id) => {
    if (locked() || e.button) return; e.preventDefault(); if (U.run) stop();
    const li = e.target.closest('.st'), d = data.stops[id].d, order = list(d).map(s => s.id); U.sel = null;
    const D = U.drag = { id, d, order, from: order.indexOf(id), y: e.clientY, x: e.clientX, over: null, off: e.clientY - li.getBoundingClientRect().top, turn: 0, ty: 0, km: calc(d).km };
    try { $('#left').setPointerCapture(e.pointerId) } catch { }
    navigator.vibrate?.(8); drawNow();
    const el = x => $(`.st[data-id="${x}"]`), top = x => $('.tl').getBoundingClientRect().top + x.offsetTop;   // offsetTop không tính phần đang trượt
    const seat = () => { const n = el(id); if (n) n.style.transform = `translateY(${D.y - D.off - top(n)}px)` };
    // Đổi chỗ khi thẻ đang kéo đã gần chỗ mới hơn chỗ cũ; quay đầu thì phải kéo thêm một đoạn cho khỏi giật
    const swap = () => {
      const n = el(id), i = order.indexOf(id), up = el(order[i - 1]), dn = el(order[i + 1]); if (!n) return;
      const at = D.y - D.off, cur = top(n), near = to => Math.abs(at - to) < Math.abs(at - cur) - 4;
      const dir = up && at < cur && near(top(up)) ? -1 : dn && at > cur && near(top(dn) + dn.offsetHeight - n.offsetHeight) ? 1 : 0;
      if (!dir || (D.turn && dir !== D.turn && Math.abs(D.y - D.ty) < 14)) return;
      [order[i], order[i + dir]] = [order[i + dir], order[i]]; D.turn = dir; D.ty = D.y; D.calc = null; navigator.vibrate?.(5); drawNow();
    };
    const tick = () => {
      if (U.drag !== D) return;
      const edge = D.y < 160 ? -1 : D.y > innerHeight - 90 ? 1 : 0; if (edge && D.over === null) scrollBy(0, edge * 9);
      if (D.over === null) swap(); seat(); D.raf = requestAnimationFrame(tick);
    };
    const move = ev => {
      D.y = ev.clientY; D.x = ev.clientX;
      const t = document.elementsFromPoint(D.x, D.y).find(n => n.closest?.('#tabs [data-d]'))?.closest('[data-d]'), k = t ? +t.dataset.d : d, o = k !== d && k !== ALL ? k : null;
      if (o !== D.over) { D.over = o; draw() }
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cancelAnimationFrame(D.raf);
      const n = el(id); if (n) n.style.transform = ''; const { over: o, order: l, from } = D, i = l.indexOf(id); U.drag = null;
      if (ev.type === 'pointercancel') return touch();
      if (o !== null) return toDay(id, o);
      if (i === from) return touch();
      const a = plan(list(d), data.main.days[d].s, data.main.buf); placeAt(id, d, i, 'đổi thứ tự ' + nm(data.stops[id])); const k = calc(d).km - a.km;
      say(Math.abs(k) < .15 ? 'Đã đổi thứ tự' : k > 0 ? `Đã đổi thứ tự, đi thêm ${kmt(k)}` : `Đã đổi thứ tự, bớt ${kmt(-k)}`, true);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); D.raf = requestAnimationFrame(tick);
  };

  // ================= Bản đồ =================
  const box = $('#map'), map = { x: 14500, y: -14000, k: .03, W: 0, H: 0, fresh: true };
  const SX = p => (p[0] - map.x) * map.k + map.W / 2, SY = p => (p[1] - map.y) * map.k + map.H / 2;
  const F = n => Math.round(n), line = g => 'M' + g.map(p => F(p[0]) + ' ' + F(p[1])).join('L');
  const ring = g => { const n = g.length - 1, m = (a, b) => F((a[0] + b[0]) / 2) + ' ' + F((a[1] + b[1]) / 2); let s = 'M' + m(g[0], g[1]); for (let i = 1; i <= n; i++) s += 'Q' + F(g[i % n][0]) + ' ' + F(g[i % n][1]) + ' ' + m(g[i % n], g[(i + 1) % n]); return s + 'Z' };
  const lakes = M.W.map(([n, r]) => ({ n, r: r.map(decode) }));
  {
    // Nền: đường đồng mức, hồ, đường. Khúc đường sát mép dữ liệu thì mờ dần
    const w = [];
    M.C.forEach(([, r]) => w.push(`<path class="hill" d="${r.map(s => ring(decode(s))).join('')}"/>`));
    lakes.forEach(l => w.push(`<path class="lake" d="${l.r.map(ring).join('')}"/>`));
    w.push(`<path class="rd rs" d="${M.S.map(s => line(decode(s))).join('')}"/>`, `<path class="rail" d="${M.L.map(s => line(decode(s))).join('')}"/>`);
    M.X.forEach((x, i) => w.push(`<path class="rd r1" opacity="${[.6, .22][i]}" d="${x.map(s => line(decode(s))).join('')}"/>`));
    [2, 1, 0].forEach(c => w.push(`<path class="rd r${c}" d="${M.R[c].map(s => line(decode(s))).join('')}"/>`));
    $('#world').innerHTML = w.join('');
  }
  // Vùng có địa hình, không cho kéo ra ngoài
  const [LX, TY] = toXY([12.37, 108.0]), [RX, BY2] = toXY([11.53, 108.91]);
  const hold = () => { map.k = Math.max(map.k, map.W / (RX - LX), map.H / (BY2 - TY)); const a = map.W / 2 / map.k, b = map.H / 2 / map.k; map.x = Math.min(RX - a, Math.max(LX + a, map.x)); map.y = Math.min(BY2 - b, Math.max(TY + b, map.y)) };
  const heart = r => { let a = 0, x = 0, y = 0; for (let i = 0; i < r.length - 1; i++) { const c = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; a += c; x += (r[i][0] + r[i + 1][0]) * c; y += (r[i][1] + r[i + 1][1]) * c } return [x / 3 / a, y / 3 / a] };
  const NAMES = lakes.map(l => { const r = l.r[0], xs = r.map(p => p[0]); return { n: 'Hồ ' + l.n, at: heart(r), w: Math.max(...xs) - Math.min(...xs) } });
  const PEAKS = [['Langbiang 2.167 m', 12.0472573, 108.4405826], ['Pinhatt 1.691 m', 11.8791109, 108.429585]].map(([n, a, b]) => ({ n, at: toXY([a, b]) }));

  // Vẽ tuyến bên phải lòng đường, nên lượt đi và lượt về tách nhau
  const lane = (g, off) => {
    const p = []; for (const a of g) { const x = SX(a), y = SY(a), l = p[p.length - 1]; if (!l || Math.hypot(x - l[0], y - l[1]) > 2.4) p.push([x, y]) }
    if (p.length < 2) return p; if (!off) return p;
    return p.map((c, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [c[0] - dy / l * off, c[1] + dx / l * off] });
  };
  const svgD = p => 'M' + p.map(a => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L');
  const arrow = p => {
    let L = 0; const s = [0]; for (let i = 1; i < p.length; i++) s.push(L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const o = []; for (let t = 46; t < L - 26; t += 110) { let i = 1; while (s[i] < t) i++; const f = (t - s[i - 1]) / (s[i] - s[i - 1] || 1), x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f, a = p[Math.max(0, i - 3)], b = p[Math.min(p.length - 1, i + 2)]; o.push(`<path class="ar" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI).toFixed(0)})" d="M-1.6 -1.9L.9 0L-1.6 1.9"/>`) }
    return o.join('');
  };

  const pinsOf = d => {
    const by = new Map();
    calc(d).rows.forEach(q => { if (!q.p) return; const a = by.get(q.s.p) || { p: q.s.p, n: [], ids: [], home: q.p.k === 'o', at: toXY(q.p.at), name: q.p.n }; if (q.n && a.n[a.n.length - 1] !== q.n) a.n.push(q.n); a.ids.push(q.s.id); a.ok = (a.ok ?? true) && !!q.s.ok; by.set(q.s.p, a) });
    return [...by.values()];
  };
  const meas = document.createElement('canvas').getContext('2d');
  const wide = t => { meas.font = "600 13.5px 'Be Vietnam Pro',sans-serif"; return meas.measureText(t).width + 4 };
  // Đặt chữ cạnh điểm sao cho ít đè nhau nhất
  const settle = (items, dots) => {
    const used = [], hit = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const pins = items.map(o => [o.x - 14, o.y - 14, o.x + 14, o.y + 14]);
    return items.map((o, i) => {
      const w = o.w, h = 17, r = o.r || 18; let best = null;
      [[r, -h / 2], [-w - r, -h / 2], [-w / 2, r - 1], [-w / 2, -h - r + 1], [r - 6, r - 8], [r - 6, -h - r + 8], [-w - r + 6, r - 8], [-w - r + 6, -h - r + 8]].forEach(([dx, dy], k) => {
        const b = [o.x + dx, o.y + dy, o.x + dx + w, o.y + dy + h]; let z = k * 6;
        for (const u of used) z += hit(b, u) * 3; pins.forEach((u, j) => { if (j !== i) z += hit(b, u) * 2 });
        for (const d of dots) if (d[0] > b[0] && d[0] < b[2] && d[1] > b[1] && d[1] < b[3]) z += 9;
        if (b[0] < 4) z += (4 - b[0]) * 70; if (b[2] > map.W - 4) z += (b[2] - map.W + 4) * 70; if (b[1] < 4) z += (4 - b[1]) * 30; if (b[3] > map.H - 4) z += (b[3] - map.H + 4) * 30;
        if (b[2] > map.W - 58 && b[1] < 160) z += 120; if (b[0] < 190 && b[1] < 62) z += 120; if (b[0] < 210 && b[3] > map.H - 26) z += 120; if (U.run && b[0] < 230 && b[1] < 92) z += 200;
        if (!best || z < best.z) best = { z, b };
      });
      if (o.soft && best.z > 60 || best.z > 900) return null;
      used.push(best.b); return best.b;
    });
  };

  let q2 = 0; const drawMap = () => { cancelAnimationFrame(q2); q2 = requestAnimationFrame(paint) };
  const paint = () => {
    if (!map.W) return; hold(); box.classList.toggle('d3', U.d3 === 1); box.classList.toggle('big', U.big);
    if (U.d3 === 1 && U.draft) return close3();                              // ghim điểm mới thì cần bản đồ 2D
    if (U.d3 === 1) return paint3();
    const near2 = map.k > .055, sy = U.sync === 'load' && !U.cached;
    $('#world').setAttribute('transform', `translate(${map.W / 2} ${map.H / 2}) scale(${map.k}) translate(${-map.x} ${-map.y})`); box.classList.toggle('near', near2); box.classList.toggle('pickon', !!U.draft); box.classList.toggle('big', U.big);
    const out = [], dots = [], all = U.tab === ALL;
    if (!sy) for (const d of all ? DAYS : [U.tab]) {
      const dim = all && typeof U.hot === 'string' && /^d\d$/.test(U.hot) && U.hot !== 'd' + d, a = [], b = [], c = [];
      const go = step(d); calc(d).rows.forEach((q, qi) => {
        if (!q.leg) return; const todo = go.n && qi > go.i ? 'opacity=".42"' : '', p = lane(q.leg.g, all ? 0 : 2.6); if (p.length < 2) return; const s = svgD(p), hotL = !all && (U.hot === q.s.id || U.sel === q.s.id);
        p.forEach((x, i) => i % 3 || dots.push(x)); a.push(`<path class="cs" d="${s}"/>`); b.push(`<path ${todo} class="rt ${q.leg.by}${hotL ? ' hot' : ''}${all ? ' all' : ''}" pathLength="${q.leg.by === 'car' && map.fresh ? 1 : ''}" d="${s}"/>`); if (!all && q.leg.by === 'car') c.push(arrow(p));
        for (const [e, id] of [[q.leg.g[0], q.leg.a], [q.leg.g[q.leg.g.length - 1], q.leg.b]]) { const t = toXY(place(id).at); if (Math.hypot(t[0] - e[0], t[1] - e[1]) * map.k > 16) b.push(`<path class="foot" d="M${SX(e).toFixed(1)} ${SY(e).toFixed(1)}L${SX(t).toFixed(1)} ${SY(t).toFixed(1)}"/>`) }
      });
      out.push(`<g data-day="${d}" ${dim ? 'opacity=".18"' : ''} class="${map.fresh && !calm ? 'draw' : ''}">${(a.join('') + b.join('')).replace(/ pathLength=""/g, '')}${map.fresh ? '' : c.join('')}</g>`);
    }
    $('#routes').innerHTML = out.join('');
    if (map.fresh) { map.fresh = false; clearTimeout(map.ft); map.ft = setTimeout(drawMap, 950) }

    const items = [], P = [];
    if (sy) { }
    else if (all) {
      const v = toXY(place('v').at), used = [], far = p => Math.hypot(p.at[0] - v[0], p.at[1] - v[1]), sets = DAYS.map(d => ({ d, ps: pinsOf(d).filter(p => !p.home).sort((a, b) => far(b) - far(a)) }));
      sets.forEach(({ d, ps }) => ps.forEach(p => P.push(html`<button class="sp" tabindex="-1" data-day=${d} style=${tr(p.at)} aria-label=${p.name} onClick=${() => tabTo(d)}><i style="background:var(--day);box-shadow:0 0 0 2px var(--map);width:9px;height:9px"></i></button>`)));
      sets.filter(o => o.ps.length).sort((a, b) => far(b.ps[0]) - far(a.ps[0])).forEach(({ d, ps }) => {   // ngày đi xa đặt nhãn trước, ngày quanh phố né ra
        let best = null; ps.forEach((p, i) => [[8, -36], [-46, -36], [8, 10], [-46, 10]].forEach(([dx, dy], j) => { const x = SX(p.at) + dx, y = SY(p.at) + dy; let z = i * 5 + j; for (const u of used) z += Math.max(0, 74 - Math.hypot(u[0] - x, (u[1] - y) * 1.5)) * 4; if (x < 4 || y < 4 || x > map.W - 44 || y > map.H - 34 || (x > map.W - 100 && y < 140)) z += 300; if (!best || z < best.z) best = { z, x, y } }));
        used.push([best.x, best.y]); P.push(html`<button data-day=${d} class="dn" style=${`transform:translate(${best.x.toFixed(0)}px,${best.y.toFixed(0)}px)`} aria-label=${'Mở ngày ' + dayName(data.main, d).n} onClick=${() => tabTo(d)}>${dayName(data.main, d).n}</button>`);
      });
    }
    else {
      const ps = pinsOf(U.tab), used = new Set(ps.map(p => p.p));
      const ho = id => ps.find(p => p.ids.includes(id));
      ps.forEach(p => { const on = p.ids.includes(U.sel) || p.ids.includes(U.hot) || (U.run && U.run.at === p.p) || p.ids.includes(U.card); P.push(html`<button key=${p.p} class=${'pin' + (p.home ? ' h' : '') + (on ? ' hot' : '')} style=${tr(p.at)} aria-label=${(p.n.length ? p.n.join(', ') + '. ' : '') + p.name} onClick=${() => tapPin(p)}><i>${p.home ? I('house', 's') : p.ok ? I('check', 's') : p.n.join(', ')}</i></button>`); items.push({ x: SX(p.at), y: SY(p.at), w: wide(p.name), t: p.name, k: p.p, r: 18 + (p.n.length > 1 ? 6 : 0) }) });
      void ho;
      if (U.view === 'pool' || near2) Object.entries({ ...T.places, ...data.places }).forEach(([id, p]) => {
        if (used.has(id) || p.k === 'o') return; const at = toXY(p.at), x = SX(at), y = SY(at); if (x < -10 || y < -10 || x > map.W + 10 || y > map.H + 10) return; const on = U.peek === id || U.hot === id;
        P.push(html`<button key=${id} class=${'sp' + (on ? ' hot' : '')} style=${tr(at)} aria-label=${p.n} tabindex="-1" onPointerEnter=${() => hot(id)} onPointerLeave=${() => hot(null)} onClick=${() => { U.peek = id; U.sel = null; U.card = null; draw() }}><i></i></button>`);
        if (on || U.view === 'pool' || map.k > .13) items.push({ x, y, w: wide(p.n), t: p.n, k: 'x' + id, r: 11, soft: !on, lo: 1 });
      });
    }
    const boxes = settle(items, dots); boxes.forEach((b, i) => b && P.push(html`<span key=${'l' + items[i].k} class=${'lb' + (items[i].lo ? ' x' : '')} style=${`transform:translate(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px)`}>${items[i].t}</span>`));
    const at = !sy && !U.run && hereAt(); if (at && (all || at.d === U.tab)) P.unshift(html`<span key="ping" class="ping" data-day=${at.d} style=${tr(toXY(place(at.p).at))}><i></i></span>`);
    if (U.me) P.push(html`<span key="me" class="me" style=${tr(toXY(U.me))}></span>`);
    if (U.draft && U.draft.at && near(U.draft.at)) P.push(html`<button key="new" class="pin hot" style=${tr(toXY(U.draft.at))} aria-label="Vị trí mới"><i>${I('map-pin', 's')}</i></button>`);
    if (U.run) P.push(html`<span key="run" class="run" style=${tr(U.run.xy)}></span>`);
    const taken = [];
    const free = (x0, y0, x1, y1) => { const ok = x0 > 2 && x1 < map.W - 2 && y0 > 2 && y1 < map.H - 26 && !boxes.some(b => b && b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0) && !items.some(o => !o.lo && o.x > x0 - 14 && o.x < x1 + 14 && o.y > y0 - 14 && o.y < y1 + 14) && !dots.some(d => d[0] > x0 && d[0] < x1 && d[1] > y0 && d[1] < y1) && !taken.some(b => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0); if (ok) taken.push([x0, y0, x1, y1]); return ok };
    const nameAt = NAMES.map(l => { const w = l.w * map.k, h = wide(l.n) / 2; if (w < 46 || items.some(o => o.t === l.n)) return ''; const x = SX(l.at), y = [0, -16, 16, -32, 32, 48].map(d => SY(l.at) + d).find(y => free(x - h, y - 13, x + h, y + 4)); return y === undefined ? '' : `<text class="lk" x="${x.toFixed(0)}" y="${y.toFixed(0)}">${l.n}</text>` });
    const peakAt = PEAKS.map(l => { const x = SX(l.at), y = SY(l.at), w = wide(l.n); return free(x - 6, y - 12, x + 10 + w, y + 4) ? `<path d="M${(x - 5).toFixed(0)} ${y.toFixed(0)}l5 -8l5 8z" fill="var(--mut)"/><text class="pk" x="${(x + 9).toFixed(0)}" y="${y.toFixed(0)}">${l.n}</text>` : '' });
    $('#names').innerHTML = nameAt.join('') + peakAt.join('');

    const km = [.2, .5, 1, 2, 5, 10].find(v => v * 1000 * map.k > 56) || 10, id = U.peek, pk = id && place(id), ck = !pk && !U.sel && !U.run && U.card && U.tab !== ALL && calc(U.tab).rows.find(q => q.s.id === U.card && q.p);
    render(html`${P}
      ${U.run && html`<div class="clock"><b>${hm(U.run.t)}</b>${U.run.say}</div>`}
      <div class="mc" style="pointer-events:auto"><button aria-label=${U.big ? 'Thu nhỏ bản đồ' : 'Phóng to bản đồ'} onClick=${() => { U.big = !U.big; document.documentElement.style.overflow = U.big ? 'hidden' : ''; paint(); requestAnimationFrame(size) }}>${I(U.big ? 'minimize-2' : 'maximize-2')}</button><button class="z" aria-label="Gần hơn" onClick=${() => zoom(1.6)}>${I('plus')}</button><button class="z" aria-label="Xa hơn" onClick=${() => zoom(1 / 1.6)}>${I('minus')}</button><button aria-label="Vừa khung tuyến đi" onClick=${() => fit()}>${I('locate-fixed')}</button></div>
      ${pk && html`<div class="mcard" style="pointer-events:auto"><div><b>${pk.n}</b><p>${up([facts(pk, id), pk.c ? vnd(pk.c) : pk.c === 0 ? 'miễn phí' : ''].filter(Boolean).join(', '))}</p></div><button class="btn ic" style="grid-column:auto" aria-label="Đóng" onClick=${() => { U.peek = null; draw() }}>${I('x')}</button>${pk.w && html`<p style="grid-column:1/-1">${pk.w}</p>`}<div class="bar">${every().some(s => s.p === id) ? html`<span class="fact">Đã có trong lịch ngày ${dayName(data.main, every().find(s => s.p === id).d).n}</span>` : !locked() && U.tab !== ALL && html`<button class="btn go" onClick=${() => { U.peek = null; add(id, U.tab) }}>${I('plus', 's')}Thêm vào ngày ${dayName(data.main, U.tab).n}</button>`}<a class="btn" href=${gTo(id)} target="_blank" rel="noopener">${I('navigation')}Mở Google Maps</a></div></div>`}
      ${ck && card(ck)}
      ${!U.run && html`<button class="b3" style="pointer-events:auto" disabled=${U.d3 === 2} onClick=${open3}>${I('box')}${U.d3 === 2 ? `Đang dựng cảnh 3D ${U.pct}%` : 'Lái xe 3D quanh Đà Lạt'}</button>`}
      ${!pk && !ck && html`<div class="cr"><i style=${`width:${(km * 1000 * map.k).toFixed(0)}px`}></i>${km < 1 ? km * 1000 + ' m' : km + ' km'}, © OpenStreetMap</div>`}`, $('#pins'));
  };
  const card = ck => html`<div class="mcard" style="pointer-events:auto"><div><b>${ck.s.t || ck.p.n}</b><p>${up([ck.s.t && !norm(ck.s.t).includes(norm(ck.p.n)) ? ck.p.n : '', hm(ck.begin), ck.s.m ? 'ở lại ' + dur(ck.s.m) : ''].filter(Boolean).join(', '))}</p></div><button class="btn ic" style="grid-column:auto" aria-label="Đóng" onClick=${() => { U.card = null; draw() }}>${I('x')}</button><div class="bar">${!locked() && html`<button class=${'btn' + (ck.s.ok ? '' : ' go')} onClick=${() => tick(ck.s.id, !ck.s.ok)}>${I(ck.s.ok ? 'x' : 'check')}${ck.s.ok ? 'Bỏ dấu' : 'Đã tới'}</button>`}<a class="btn" href=${gTo(ck.s.p, ck.s.by) + '&dir_action=navigate'} target="_blank" rel="noopener">${I('navigation')}Mở Google Maps</a>${!locked() && html`<button class="btn ic" aria-label="Sửa điểm này" onClick=${() => { const i = ck.s.id; if (U.d3 && (U.big || tight())) close3(); if (U.view === 'pool') U.view = 'day'; if (!U.d3) { U.big = false; document.documentElement.style.overflow = '' } pick(i); show(i) }}>${I('pencil')}</button>`}</div></div>`;
  // ---------- Bản đồ 3D: chỉ tải khi bấm nút, phần dựng cảnh nằm trong thư mục w/
  let D3 = null; const tight = () => innerWidth < 680 || innerHeight < 500, full = on => { U.big = on; document.documentElement.style.overflow = on ? 'hidden' : '' };
  const open3 = async () => {
    if (U.d3) return; if (U.run) stop(); U.d3 = 2; U.pct = 3; U.card = U.peek = U.draft = null; if (U.view === 'pool') U.view = 'day'; if (tight()) full(true); draw();
    try {
      D3 = await import('./w/choi.js'); U.pct = 10; paint();
      await D3.open({ days: () => U.tab === ALL ? DAYS : [U.tab], rows: calc, date: d => dateOf(data.main, d), tap: (id, d) => { if (U.tab !== d) tabTo(d); U.card = U.card === id ? null : id; draw() }, lost: () => { close3(); say('Máy vừa ngắt đồ hoạ 3D, bấm lại nút để mở') } },
        { box, canvas: $('#c3'), lab: $('#lab3'), ui: $('#ui3') }, f => { U.pct = Math.round(f * 100); paint() });
      U.d3 = 1; draw();
    } catch (e) { console.warn(e); U.d3 = 0; if (tight()) full(false); draw(); say(/webgl|context/i.test(e && e.message) ? 'Trình duyệt này không mở được đồ hoạ 3D (WebGL), thử Chrome hoặc Safari bản mới' : 'Chưa tải được bản đồ 3D, thử lại giúp mình') }
  };
  const close3 = () => { if (D3) D3.close(); U.d3 = 0; U.card = null; if (U.big) full(false); draw(); requestAnimationFrame(() => { size(); fit() }) };
  const paint3 = () => {
    D3.sync(); const q = U.card && U.tab !== ALL && calc(U.tab).rows.find(q => q.s.id === U.card && q.p);
    render(html`<div class="mc" style="pointer-events:auto"><button class="t" aria-label="Về bản đồ 2D" onClick=${close3}>2D</button>${!tight() && html`<button aria-label=${U.big ? 'Thu nhỏ bản đồ' : 'Phóng to bản đồ'} onClick=${() => { full(!U.big); paint() }}>${I(U.big ? 'minimize-2' : 'maximize-2')}</button>`}<button class="z" aria-label="Lại gần" onClick=${() => D3.zoomBy(1.35)}>${I('plus')}</button><button class="z" aria-label="Ra xa" onClick=${() => D3.zoomBy(1 / 1.35)}>${I('minus')}</button><button aria-label="Đổi góc nhìn quanh xe" onClick=${() => say(D3.view())}>${I('video')}</button><button aria-label=${U.mute === false ? 'Tắt tiếng' : 'Bật tiếng máy, còi'} aria-pressed=${U.mute === false} onClick=${() => { U.mute = !D3.mute(); say(U.mute ? 'Đã tắt tiếng' : 'Đã bật tiếng máy và còi'); paint() }}>${I(U.mute === false ? 'volume-2' : 'volume-x')}</button><button aria-label="Đổi ảnh vệ tinh hoặc địa hình" onClick=${() => say(D3.style() ? 'Tô màu theo độ cao, đường đồng mức 25 m' : 'Nền đất, cỏ như thật')}>${I('layers')}</button></div>
      ${q && card(q)}<div class="cr3"><a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless</a> 2024 by <a href="https://eox.at" target="_blank" rel="noopener">EOX</a>, © OpenStreetMap</div>`, $('#pins'));
  };
  const tr = at => `transform:translate(${SX(at).toFixed(1)}px,${SY(at).toFixed(1)}px)`;
  const tapPin = p => { const i = p.ids.indexOf(U.card), rest = p.ids.filter(x => !data.stops[x].ok), id = i >= 0 ? p.ids[(i + 1) % p.ids.length] : rest[0] || p.ids[p.ids.length - 1]; U.card = id; U.sel = null; U.peek = null; draw(); if (innerWidth >= 680 && !U.big) show(id) };

  // Khung nhìn
  let fly = 0;
  const look = (x, y, k, ms = 420) => {
    cancelAnimationFrame(fly); const a = { ...map }, t0 = performance.now(); if (calm || !map.seen) ms = 0; map.seen = true;
    const go = t => { const f = ms ? Math.min(1, (t - t0) / ms) : 1, e = 1 - (1 - f) ** 3; map.k = a.k * (k / a.k) ** e; map.x = a.x + (x - a.x) * e; map.y = a.y + (y - a.y) * e; paint(); if (f < 1) fly = requestAnimationFrame(go) };
    ms ? fly = requestAnimationFrame(go) : go(t0 + 1);
  };
  const fit = () => {
    if (!map.W) return; let pts = []; const pin = [];
    for (const d of U.tab === ALL ? DAYS : [U.tab]) calc(d).rows.forEach(q => { if (q.p) pin.push(toXY(q.p.at)); if (q.leg) pts.push(...q.leg.g) });
    pts.push(...pin); if (pts.length < 2) pts = [toXY([11.955, 108.42]), toXY([11.92, 108.46])];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const L = map.W > 560 ? 70 : 34, R = map.W > 560 ? 96 : 60, Bo = 40;
    const at = To => { const k = Math.min((map.W - L - R) / Math.max(900, x1 - x0), (map.H - To - Bo) / Math.max(900, y1 - y0), .22); return [(x0 + x1) / 2 + (R - L) / 2 / k, (y0 + y1) / 2 + (Bo - To) / 2 / k, k] };
    let v = at(34); if (pin.some(p => (p[0] - v[0]) * v[2] + map.W / 2 < 214 && (p[1] - v[1]) * v[2] + map.H / 2 < 76)) v = at(88);   // chừa chỗ cho nút 3D ở góc trên
    look(...v);
  };
  const zoom = (f, cx = map.W / 2, cy = map.H / 2, now) => { const k = Math.max(.009, Math.min(.6, map.k * f)), wx = (cx - map.W / 2) / map.k + map.x, wy = (cy - map.H / 2) / map.k + map.y, x = wx - (cx - map.W / 2) / k, y = wy - (cy - map.H / 2) / k; if (now) { cancelAnimationFrame(fly); Object.assign(map, { k, x, y }); drawMap() } else look(x, y, k, 220) };
  const reveal = p => { const x = SX(p), y = SY(p); if (x < 40 || y < 40 || x > map.W - 60 || y > map.H - 60) look(p[0], p[1], map.k) };
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || (w === map.W && h === map.H)) return; const first = !map.W; map.W = w; map.H = h; first || U.big !== map.wasBig ? (map.wasBig = U.big, fit()) : drawMap() };
  const watch = new ResizeObserver(size); watch.observe(box);

  // Chuột kéo, lăn để phóng; cảm ứng: hai ngón, hoặc một ngón khi đã phóng to bản đồ
  let pan = null, moved = 0;
  const shiftBy = (dx, dy) => { cancelAnimationFrame(fly); map.x -= dx / map.k; map.y -= dy / map.k; drawMap() };
  box.addEventListener('pointerdown', e => { moved = 0; if (U.d3 === 1) return; if (e.pointerType === 'touch' || e.button || e.target.closest('.mc,.mcard,a')) return; pan = [e.clientX, e.clientY] });
  addEventListener('pointermove', e => { if (!pan) return; const dx = e.clientX - pan[0], dy = e.clientY - pan[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) box.classList.add('pan'); pan = [e.clientX, e.clientY]; shiftBy(dx, dy) });
  addEventListener('pointerup', () => { pan = null; box.classList.remove('pan') });
  box.addEventListener('wheel', e => { if (U.d3 === 1) return; if (innerWidth < 680 && !U.big) return; e.preventDefault(); const r = box.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022)), e.clientX - r.left, e.clientY - r.top, true) }, { passive: false });
  let tp = null; const duo = e => { const a = e.touches[0], b = e.touches[1] || a; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, s: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, n: e.touches.length } };
  box.addEventListener('touchstart', e => { if (U.d3 === 1) return; if (e.target.closest('.mc,.mcard')) return; if (e.touches.length === 2 || U.big || innerWidth >= 680) { tp = duo(e); if (e.touches.length === 2) e.preventDefault() } }, { passive: false });
  box.addEventListener('touchmove', e => { if (!tp || (e.touches.length < 2 && !U.big && innerWidth < 680)) return; e.preventDefault(); const n = duo(e), r = box.getBoundingClientRect(); if (n.n === tp.n) { moved += Math.abs(n.x - tp.x) + Math.abs(n.y - tp.y); shiftBy(n.x - tp.x, n.y - tp.y); if (n.n === 2) zoom(n.s / tp.s, n.x - r.left, n.y - r.top, true) } tp = n }, { passive: false });
  box.addEventListener('touchend', e => { tp = e.touches.length ? duo(e) : null });
  box.addEventListener('click', e => {
    if (U.d3 === 1) { if (e.target.id === 'c3' && U.card) { U.card = null; draw() } return }
    if (moved > 6) { moved = 0; e.stopPropagation(); return }
    if (e.target.closest('button,a,.mcard')) return; const r = box.getBoundingClientRect(), p = toLL([(e.clientX - r.left - map.W / 2) / map.k + map.x, (e.clientY - r.top - map.H / 2) / map.k + map.y]);
    if (U.draft) { U.draft.at = p; U.draft.raw = p.map(v => v.toFixed(5)).join(', '); draw() } else if (U.peek || U.sel || U.card) { U.peek = null; U.sel = null; U.card = null; draw() }
  }, true);
  box.addEventListener('dblclick', e => { if (U.d3 === 1) return; if (e.target.closest('button,a')) return; const r = box.getBoundingClientRect(); zoom(1.8, e.clientX - r.left, e.clientY - r.top) });

  // ================= Chạy thử một ngày =================
  const run = d => {
    if (U.d3 === 1) return D3.restart();
    U.sel = null; U.peek = null; U.view = 'day'; const r = calc(d).rows, t0 = r[0].begin, t1 = r[r.length - 1].end, first = r.find(q => q.p); if (!first) return;
    // Lúc ở một chỗ thì tua nhanh, lúc trên xe thì chậm lại cho kịp nhìn đường
    const seg = []; r.forEach((q, i) => { if (q.leg) seg.push({ a: q.begin - q.leg.min - (q.begin - q.arr), b: q.begin, q, go: 1, ms: 500 + Math.min(1900, q.leg.km * 90) }); seg.push({ a: q.begin, b: Math.max(q.end, q.begin + 1), q, ms: 320 + Math.min(380, (q.s.m || 0) * 2) }); void i });
    let k = 0, s0 = performance.now(), here = toXY(first.p.at); const me = U.run = { t: t0, xy: here, say: '', at: null, id: null };
    const cum = g => { let L = 0; return g.map((p, i) => i ? L += Math.hypot(p[0] - g[i - 1][0], p[1] - g[i - 1][1]) : 0) };
    fit(); draw();
    const step = now => {
      if (U.run !== me) return; const s = seg[k]; if (s && s.q !== me.q) { me.q = s.q; mark(s.q.s.id) } if (!s) { me.t = t1; setTimeout(() => U.run === me && stop(), 1400); return paint() }
      const f = Math.min(1, (now - s0) / s.ms); me.t = s.a + (s.b - s.a) * f;
      if (s.go) { const g = s.q.leg.g, c = s.c ??= cum(g), L = c[c.length - 1] * (calm ? 1 : f); let i = 1; while (i < c.length - 1 && c[i] < L) i++; const u = c[i] === c[i - 1] ? 1 : (L - c[i - 1]) / (c[i] - c[i - 1]); me.xy = [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * u, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * u]; me.say = (s.q.leg.by === 'taxi' ? 'Grab tới ' : s.q.leg.by === 'walk' ? 'Đi bộ tới ' : 'Lái tới ') + s.q.p.n; me.at = null }
      else { if (s.q.p) { here = toXY(s.q.p.at); me.xy = here; me.at = s.q.s.p } me.say = s.q.s.t || label(s.q.s) }
      paint(); if (f >= 1) { k++; s0 = now } requestAnimationFrame(step);
    };
    requestAnimationFrame(t => { s0 = t; step(t) }); if (innerWidth < 680) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const mark = id => document.querySelectorAll('.st').forEach(e => e.classList.toggle('cur', e.dataset.id === id));
  const stop = () => { U.run = null; mark(null); draw() };

  // ================= Khởi động =================
  const setHash = () => { const h = U.tab === ALL ? '#ca-chuyen' : '#ngay-' + dayName(data.main, U.tab).n; if (location.hash !== h) try { location.replace(h) } catch { } };
  const fromHash = () => { const h = location.hash; if (h === '#ca-chuyen') return ALL; const m = /^#ngay-(\d+)$/.exec(h), i = m ? DAYS.find(d => dayName(data.main, d).n === +m[1]) : undefined; return i };
  addEventListener('hashchange', () => { const t = fromHash(); if (t !== undefined && t !== U.tab) tabTo(t) });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
    if (e.key === 'Escape') { if (U.big) { U.big = false; document.documentElement.style.overflow = ''; paint(); requestAnimationFrame(size) } else if (U.run) stop(); else if (U.peek || U.sel || U.card) { U.peek = null; U.sel = null; U.card = null; draw() } }
  });
  addEventListener('resize', () => draw());
  setInterval(() => { if (U.tab !== ALL && !U.drag && !U.run && nowIn(U.tab) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) draw() }, 60000);

  const start = saved => {
    const n = iso(new Date()), today = DAYS.find(d => iso(dateOf(data.main, d)) === n); U.tab = fromHash() ?? saved?.tab ?? today ?? 0; if (saved?.view) U.view = saved.view; if (saved?.q) U.q = saved.q;
    window.claude?.hot?.snapshot?.(() => ({ tab: U.tab, view: U.view, q: U.q }));
    drawNow(); size(); connect(); document.fonts?.ready.then(drawMap);
    window.claude?.use?.('downloads').then(v => { dl = v; if (v) draw() }).catch(() => { });
  };
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
