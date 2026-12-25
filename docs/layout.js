// ตัวช่วยสร้างผังห้อง
//
// ผังเป็นตาราง ช่องละ 60 ซม. วัดจากเวทีหน้าห้องเสมอ และเว้นทางเดินริมผนัง 1 ช่องทุกด้าน จึงใช้ได้ไม่ว่าประตูอยู่ด้านใด
// room = { c, r จำนวนช่อง, sw, sh ขนาดเวที, cap ความจุ, len ความยาวโต๊ะ (ช่อง), stock: { table, round, chair } }
// ของหนึ่งชิ้น = { id, t, x, y, r, s, m, z } t: tb โต๊ะ, rd โต๊ะกลม, ch ชุดเก้าอี้, st เวทีเสริม, pd โพเดียม
//   r = หมุนกี่ครั้ง, s = โต๊ะมีเก้าอี้กี่ด้าน, m = เก้าอี้กี่ตัวในชุด, z = โซน

const CELL = 0.6;
const SETUP_AS_IS = 'ใช้ตามที่ห้องจัดไว้';
const PATTERNS = { group: 'โต๊ะกลุ่ม', class: 'แบบเรียน', u: 'ตัวยู', row: 'เก้าอี้ล้วน', none: 'ห้องโล่ง' };

function planRoom(room, items, free) {
  const role = (k) => items.find((i) => i.role === k);
  const n = (i) => (i ? (free ? free[i.id] : i.usable) : 0);
  const table = role('table') || { tableCm: 180, perSide: 3 };
  return {
    id: room.id, name: room.name, cap: room.seats, c: Math.round(room.width / CELL), r: Math.round(room.length / CELL),
    sw: room.stageDepth ? Math.round(room.stageWidth / CELL) : 0, sh: room.stageWidth ? Math.round(room.stageDepth / CELL) : 0,
    stage: room.stageWidth && room.stageDepth ? [room.stageWidth, room.stageDepth] : null,
    len: Math.ceil(table.tableCm / 60), cm: table.tableCm, per: table.perSide, stock: { table: n(role('table')), round: n(role('round')), chair: n(role('chair')) },
  };
}

const Plan = {
  stage(R) { return { x: Math.floor((R.c - R.sw) / 2), w: R.sw, h: R.sh }; },
  front(R) { return R.sh + 2; },
  size(R, i) {
    const turned = i.r % 2;
    if (i.t === 'tb') return turned ? [1 + i.s, R.len] : [R.len, 1 + i.s];
    if (i.t === 'rd') return [5, 5];
    if (i.t === 'st') return turned ? [2, 6] : [6, 2];
    if (i.t === 'ch') return turned ? [1, i.m] : [i.m, 1];
    return [1, 1];
  },
  /** ช่องที่ของชิ้นนั้นใช้ k: t = โต๊ะ/เวที, c = เก้าอี้ (bx, by = ช่องหลังเก้าอี้ที่ต้องเป็นทางเดิน) */
  cells(R, i, per) {
    const out = [];
    if (i.t === 'tb') {
      const turned = i.r % 2;
      const at = (k, d) => (turned ? { x: i.x + d, y: i.y + k } : { x: i.x + k, y: i.y + d });
      const low = i.r === 1 || i.r === 2; // เก้าอี้อยู่ด้านซ้ายหรือด้านบน
      const row = i.s === 0 ? 0 : i.s === 2 || low ? 1 : 0;
      const n = Math.min(per, R.len);
      const seats = Array.from({ length: n }, (_, k) => (n === 1 ? Math.floor(R.len / 2) : Math.round(k * (R.len - 1) / (n - 1))));
      for (let k = 0; k < R.len; k++) out.push({ ...at(k, row), k: 't' });
      const side = (d, dir) => seats.forEach((k) => { const c = at(k, d); out.push({ ...c, k: 'c', bx: c.x + (turned ? dir : 0), by: c.y + (turned ? 0 : dir) }); });
      if (i.s === 2) { side(0, -1); side(2, 1); } else if (i.s === 1) { if (low) side(0, -1); else side(1, 1); }
    } else if (i.t === 'rd') {
      for (let a = 1; a < 4; a++) for (let b = 1; b < 4; b++) out.push({ x: i.x + a, y: i.y + b, k: 't' });
      for (const k of [1, 3]) {
        out.push({ x: i.x + k, y: i.y, k: 'c', bx: i.x + k, by: i.y - 1 }, { x: i.x + k, y: i.y + 4, k: 'c', bx: i.x + k, by: i.y + 5 },
          { x: i.x, y: i.y + k, k: 'c', bx: i.x - 1, by: i.y + k }, { x: i.x + 4, y: i.y + k, k: 'c', bx: i.x + 5, by: i.y + k });
      }
    } else if (i.t === 'ch') {
      const d = [[0, 1], [-1, 0], [0, -1], [1, 0]][i.r];
      for (let k = 0; k < i.m; k++) { const x = i.x + (i.r % 2 ? 0 : k); const y = i.y + (i.r % 2 ? k : 0); out.push({ x, y, k: 'c', bx: x + d[0], by: y + d[1] }); }
    } else {
      const [w, h] = this.size(R, i);
      for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) out.push({ x: i.x + a, y: i.y + b, k: 't' });
    }
    return out;
  },
  seats(R, items, per) { return items.reduce((n, i) => n + this.cells(R, i, per).filter((q) => q.k === 'c').length, 0); },
  isWall(R, x, y) { const s = this.stage(R); return x < 1 || y < 1 || x > R.c - 2 || y > R.r - 2 || (y < s.h && x >= s.x && x < s.x + s.w); },
  /** หนึ่งชุดในโซน: m ชิ้นติดกัน, k ชุดต่อแถว, w แถว, g ทางเดินระหว่างชุด, p ที่ว่างหลังแถว */
  unit(R, s) {
    const tables = s.pat !== 'row';
    const both = s.pat === 'group';
    const h = tables ? (both ? 3 : 2) : 1;
    return { tables, both, h, w: tables ? s.m * R.len : s.m, set: s.m * (tables ? Math.min(s.per, R.len) * (both ? 2 : 1) : 1), pitch: h + s.p };
  },
  fits(R, s, k) {
    const u = this.unit(R, s);
    const maxSets = Math.max(0, Math.floor((R.c - 2 + s.g) / (u.w + s.g)));
    const sets = Math.min(k, maxSets);
    return { maxSets, sets, rows: Math.max(0, Math.floor((R.r - 1 - s.y0 - u.h) / u.pitch) + 1), x0: Math.floor((R.c - sets * u.w - Math.max(0, sets - 1) * s.g) / 2) };
  },
  /** เลือกจำนวนชุดและแถวให้พอกับจำนวนคน fresh = เริ่มจากค่ามาตรฐานของรูปแบบ */
  suggest(R, s, fresh) {
    if (s.pat === 'u' || s.pat === 'none') return {};
    const n = Math.max(1, (s.n || 0) - this.seats(R, s.base, s.per));
    const t = { ...s, tot: 0 };
    if (fresh || !this.fits(R, t, 1).maxSets) Object.assign(t, s.pat === 'row' ? { m: 5, k: 2, g: 2, p: 1 } : { m: 1, k: 1, g: 1, p: 1 });
    for (;;) {
      const u = this.unit(R, t);
      const loose = Math.ceil(n / (u.both ? Math.min(u.set, s.gp * t.m) : u.set)); // โต๊ะกลุ่มนั่งไม่เต็มโต๊ะได้
      const need = loose * u.set > R.cap ? Math.ceil(n / u.set) : loose;
      const max = Math.max(1, this.fits(R, t, 1).maxSets);
      let hit = false;
      for (let k = Math.min(t.k, max); k <= max && !hit; k++) if (Math.ceil(need / k) <= this.fits(R, t, k).rows) { t.k = k; t.w = Math.ceil(need / k); hit = true; }
      if (hit) {
        const all = t.k * t.w;
        t.tot = u.tables && need < all && (all * u.set + this.seats(R, s.base, s.per) > R.cap || all * t.m > R.stock.table) ? need : 0;
        break;
      }
      if (!u.tables && t.m < 12 && this.fits(R, { ...t, m: t.m + 1 }, 1).maxSets) { t.m++; continue; }
      t.k = max;
      t.w = Math.max(1, this.fits(R, t, max).rows);
      break;
    }
    if (fresh && s.pat !== 'row') for (const g of [3, 2]) { const f = this.fits(R, { ...t, g }, t.k); if (f.sets === t.k && f.rows >= t.w) { t.g = g; break; } }
    return { m: t.m, k: t.k, w: t.w, g: t.g, p: t.p, tot: t.tot };
  },
  /** วางของตามสูตรของโซนปัจจุบัน ต่อจาก base คืน { items, id, note, max } */
  build(R, s) {
    const out = [];
    let id = s.id;
    let max = R.cap;
    let text = '';
    const add = (o) => out.push({ id: id++, r: 0, s: 1, m: 1, z: s.z, ...o });
    if (s.pat === 'u') {
      const n = Math.max(1, (s.n || 0) - this.seats(R, s.base, s.per));
      const per = Math.min(s.per, R.len);
      const side = Math.max(0, Math.floor((R.r - 3 - s.y0) / R.len));
      const bottom = Math.max(0, Math.floor((R.c - 6) / R.len));
      const total = Math.min(Math.ceil(n / per), 2 * side + bottom);
      max = (2 * side + bottom) * per;
      const a = Math.min(side, Math.max(Math.floor(total / 3), Math.ceil((total - bottom) / 2)));
      const b = Math.max(0, total - 2 * a);
      const x0 = Math.floor((R.c - b * R.len - 4) / 2);
      for (let i = 0; i < a; i++) { add({ t: 'tb', x: x0, y: s.y0 + R.len * i, r: 1 }); add({ t: 'tb', x: x0 + 2 + b * R.len, y: s.y0 + R.len * i, r: 3 }); }
      for (let i = 0; i < b; i++) add({ t: 'tb', x: x0 + 2 + R.len * i, y: s.y0 + R.len * a });
      if (total * per < n) text = 'พื้นที่จัดแบบตัวยูได้ ' + total * per + ' ที่';
    } else if (s.pat !== 'none') {
      const u = this.unit(R, s);
      const f = this.fits(R, s, s.k);
      const rows = Math.min(s.w, f.rows);
      max = f.maxSets * f.rows * u.set;
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < f.sets; k++) {
          if (s.tot && r * f.sets + k >= s.tot) continue;
          const x = f.x0 + k * (u.w + s.g);
          const y = s.y0 + r * u.pitch;
          if (u.tables) for (let j = 0; j < s.m; j++) add({ t: 'tb', x: x + j * R.len, y, s: u.both ? 2 : 1 }); else add({ t: 'ch', x, y, m: s.m });
        }
      }
      if (f.sets < s.k || rows < s.w) text = rows * f.sets ? `พื้นที่วางได้ ${rows} แถว แถวละ ${f.sets} ชุด จึงได้ ${rows * f.sets * u.set} จาก ${s.w * s.k * u.set} ที่` : 'พื้นที่ไม่พอสำหรับชุดขนาดนี้';
      else if (s.tot) text = `แถวสุดท้ายลด ${s.w * s.k - s.tot} ชุด เหลือ ${s.tot * u.set} ที่ ให้พอดีกับความจุและจำนวนโต๊ะ`;
    }
    return { items: s.base.concat(out), id, note: text, max: Math.min(max, R.cap) };
  },
  /** ตรวจผังทั้งหมด คืน { seats, tables, rounds, bad: { id: true }, list: [{ ok, text }] } */
  check(R, items, n, per) {
    const own = {};
    const cells = {};
    const bad = {};
    const count = { tb: 0, rd: 0 };
    let seats = 0;
    for (const i of items) {
      cells[i.id] = this.cells(R, i, per);
      if (i.t in count) count[i.t]++;
      for (const q of cells[i.id]) {
        const k = q.x + ',' + q.y;
        if (q.k === 'c') seats++;
        if (own[k] && own[k] !== i.id) bad[i.id] = bad[own[k]] = true; else own[k] = i.id;
      }
    }
    const hit = Object.keys(bad).length;
    let tight = 0;
    let wall = 0;
    for (const i of items) {
      if (cells[i.id].some((q) => q.k === 'c' && own[q.bx + ',' + q.by] && own[q.bx + ',' + q.by] !== i.id)) { tight++; bad[i.id] = true; }
      if (i.t !== 'st' && i.t !== 'pd' && cells[i.id].some((q) => this.isWall(R, q.x, q.y))) { wall++; bad[i.id] = true; }
    }
    const { table, round, chair } = R.stock;
    return {
      seats, tables: count.tb, rounds: count.rd, bad,
      list: [
        { ok: n > 0 && seats >= n, text: !(n > 0) ? 'กรุณาระบุจำนวนผู้เข้าร่วม' : seats >= n ? `ที่นั่งพอสำหรับ ${n} คน` : `ที่นั่งขาด ${n - seats} ที่` },
        { ok: seats <= R.cap, text: seats <= R.cap ? `ไม่เกินความจุห้อง ${R.cap} ที่` : `เกินความจุห้อง ${seats - R.cap} ที่` },
        { ok: !hit, text: hit ? `มีของวางทับกัน ${hit} ชิ้น` : 'ไม่มีของวางทับกัน' },
        { ok: !tight, text: tight ? `ทางเดินหลังเก้าอี้แคบ ${tight} จุด` : 'มีทางเดินหลังเก้าอี้ 60 ซม.' },
        { ok: !wall, text: wall ? 'มีของขวางเวทีหรือทางเดินริมผนัง' : 'หน้าเวทีและทางเดินริมผนังโล่ง' },
        { ok: count.tb <= table && count.rd <= round && seats <= chair, text: count.tb > table ? `โต๊ะไม่พอ ช่วงนี้มี ${table} ตัว` : count.rd > round ? `โต๊ะกลมไม่พอ ช่วงนี้มี ${round} ตัว` : seats > chair ? `เก้าอี้ไม่พอ ช่วงนี้มี ${chair} ตัว` : 'โต๊ะและเก้าอี้มีพอ' },
      ],
    };
  },
  clamp(R, i, x, y) { const [w, h] = this.size(R, i); return { ...i, x: Math.max(0, Math.min(R.c - w, x)), y: Math.max(0, Math.min(R.r - h, y)) }; },
  /** หาที่ว่างแรกนับจากหน้าห้อง */
  place(R, items, i) {
    const [w, h] = this.size(R, i);
    const taken = new Set();
    items.forEach((o) => { const [a, b] = this.size(R, o); for (let x = o.x - 1; x <= o.x + a; x++) for (let y = o.y - 1; y <= o.y + b; y++) taken.add(x + ',' + y); });
    for (let y = R.sh + 1; y + h < R.r; y++) {
      for (let x = 1; x + w < R.c; x++) {
        let ok = true;
        for (let a = 0; a < w && ok; a++) for (let b = 0; b < h && ok; b++) ok = !taken.has(x + a + ',' + (y + b));
        if (ok) return { ...i, x, y };
      }
    }
    return this.clamp(R, i, Math.floor((R.c - w) / 2), Math.floor((R.r - h) / 2));
  },
  save(R, items, per) {
    const c = this.check(R, items, 1, per);
    return { roomId: R.id, c: R.c, r: R.r, sw: R.sw, sh: R.sh, len: R.len, per: Math.min(per, R.len), seats: c.seats, tables: c.tables, rounds: c.rounds, items: items.map((i) => [i.t, i.x, i.y, i.r, i.s, i.m]) };
  },
  load(layout) { return layout.items.map(([t, x, y, r, s, m], k) => ({ id: k + 1, t, x, y, r, s, m, z: 1 })); },
};

const PIECE = { tb: 'โต๊ะ', rd: 'โต๊ะกลม', ch: 'ชุดเก้าอี้', st: 'เวทีเสริม', pd: 'โพเดียม' };
const planNeeds = (l) => [l.tables && 'โต๊ะ ' + l.tables + ' ตัว', l.rounds && 'โต๊ะกลม ' + l.rounds + ' ตัว', 'เก้าอี้ ' + l.seats + ' ตัว'].filter(Boolean).join(' · ');

/**
 * มุมมองของผัง: เวทีลึกแค่ไหนก็วาดแค่ 1 ช่อง ส่วนการคำนวณยังใช้ขนาดจริง และห้องที่ยาวกว่ากว้างบนจอใหญ่
 * หมุนให้เวทีอยู่ซ้าย จะได้เห็นทั้งห้องในจอเดียว upright = ไม่หมุน (เอกสาร A4)
 */
function planView(R, items, upright) {
  const top = Math.max(0, Math.min(R.sh - 1, ...items.map((i) => i.y)));
  const rows = R.r - top;
  const turned = !upright && innerWidth > 860 && rows > R.c * 1.25;
  return { top, turned, across: turned ? rows : R.c, ratio: turned ? rows / R.c : R.c / rows, box: turned ? `0 0 ${rows} ${R.c}` : `0 ${top} ${R.c} ${rows}`,
    wrap: (body) => (turned ? `<g transform="matrix(0 -1 1 0 ${-top} ${R.c})">${body}</g>` : body) };
}
function planBody(R, items, per, opts = {}) {
  const top = opts.top || 0;
  const st = Plan.stage(R);
  let grid = '';
  for (let x = 1; x < R.c; x++) grid += `M${x} 0V${R.r}`;
  for (let y = 1; y < R.r; y++) grid += `M0 ${y}H${R.c}`;
  const mid = R.c / 2;
  return `<path d="${grid}" stroke="#D9E1EE" stroke-width=".04" fill="none"/><path d="M${mid} ${R.sh}V${R.r}" stroke="#7392C1" stroke-width=".1" stroke-dasharray=".5 .4"/>
    ${R.sh ? `<rect x="${st.x}" y="${top}" width="${st.w}" height="${st.h - top}" fill="#0A2F6E"/><text x="${mid}" y="${(st.h + top) / 2 + 0.25}" font-size="${Math.min(0.75, st.w / 7)}" font-weight="600" fill="#fff" text-anchor="middle">เวทีหน้าห้อง</text>` : ''}
    ${items.map((i) => {
      const [w, h] = Plan.size(R, i);
      const cells = Plan.cells(R, i, per);
      const t = cells.filter((q) => q.k === 't');
      const bad = opts.bad && opts.bad[i.id];
      const on = opts.sel === i.id;
      let art = cells.filter((q) => q.k === 'c').map((q) => `<rect x="${q.x - i.x + 0.12}" y="${q.y - i.y + 0.12}" width=".76" height=".76" rx=".2" fill="#2F7DE0"/>`).join('');
      if (t.length) {
        const x = Math.min(...t.map((q) => q.x)) - i.x; const y = Math.min(...t.map((q) => q.y)) - i.y;
        const tw = Math.max(...t.map((q) => q.x)) - i.x - x + 1; const th = Math.max(...t.map((q) => q.y)) - i.y - y + 1;
        art += i.t === 'rd' ? `<circle cx="${x + 1.5}" cy="${y + 1.5}" r="1.4" fill="#fff" stroke="#0A2F6E" stroke-width=".12"/>`
          : `<rect x="${x + 0.06}" y="${y + 0.08}" width="${tw - 0.12}" height="${th - 0.16}" rx=".14" fill="${i.t === 'tb' ? '#fff' : '#C8D4E7'}" stroke="#0A2F6E" stroke-width=".12"/>`;
      }
      const name = `${PIECE[i.t]} แถว ${i.y + 1} ช่อง ${i.x + 1}${bad ? ' มีปัญหา' : ''}`;
      return `<g class="it${on ? ' sel' : ''}" transform="translate(${i.x} ${i.y})" ${opts.edit ? `data-id="${i.id}" tabindex="0" role="button" aria-pressed="${on}" aria-label="${name}"` : ''}>
        <rect class="hit" x="-.05" y="-.05" width="${w + 0.1}" height="${h + 0.1}" rx=".25" fill="${bad ? '#C4291C' : '#1259C3'}" fill-opacity="${bad ? 0.16 : on ? 0.14 : 0}" stroke="${on ? '#1259C3' : bad ? '#C4291C' : 'none'}" stroke-width="${on ? 0.18 : 0.12}" ${bad && !on ? 'stroke-dasharray=".3 .2"' : ''}/>${art}</g>`;
    }).join('')}`;
}
/** ภาพผังที่บันทึกแล้ว ดูอย่างเดียว */
function planSvg(l, upright) {
  const items = Plan.load(l);
  const v = planView(l, items, upright);
  return `<svg class="plan" viewBox="${v.box}" data-css="--ratio: ${v.ratio}" role="img" aria-label="ผังห้อง ${l.seats} ที่นั่ง">${v.wrap(planBody(l, items, l.per, { top: v.top }))}</svg>`;
}

const PATTERN_ART = {
  group: [[4, 6], [26, 6], [4, 22], [26, 22]].map(([x, y]) => `<path d="M${x} ${y}h16v4h-16z"/><path d="M${x + 2} ${y - 3}h12M${x + 2} ${y + 7}h12" stroke-dasharray="2.500 2"/>`).join(''),
  class: [4, 15, 26].map((y) => `<path d="M4 ${y}h16v3.500h-16zM26 ${y}h16v3.500h-16z"/><path d="M6 ${y + 6}h12M28 ${y + 6}h12" stroke-dasharray="2.500 2"/>`).join(''),
  u: '<path d="M9 4h4v20h20V4h4v24H9z"/><path d="M5 5v20M41 5v20M12 32h22" stroke-dasharray="2.500 2"/>',
  row: [6, 14, 22, 30].map((y) => `<path d="M5 ${y}h14M27 ${y}h14" stroke-dasharray="2.500 2.200" stroke-width="3"/>`).join(''),
  asis: '<path d="M5 31V9l18-6 18 6v22z"/><path d="M16 18l5 5 9-10"/>',
  none: '<path d="M5 4h36v27H5z"/><path d="M15 4h16v6H15z" fill="currentColor"/>',
};
const patternIcon = (k) => `<svg viewBox="0 0 46 35" fill="none" stroke="currentColor" stroke-width="1.600" aria-hidden="true">${PATTERN_ART[k]}</svg>`;

/**
 * หน้าจัดผัง opts = { room (จาก planRoom), people, setup, layout, back(), save({ setup, layout, people }) }
 */
function plannerPage(box, opts) {
  const R = opts.room;
  const s = { n: opts.people || 0, pat: 'row', per: Math.min(R.per, R.len), gp: 5, m: 5, k: 2, w: 10, g: 2, p: 1, tot: 0, base: [], items: [], y0: Plan.front(R), z: 1, id: 1, note: '', max: 0 };
  let sel = null;
  let zoom = false;
  let history = [];
  const snap = () => JSON.stringify(s);
  const keep = () => { history.push(snap()); history = history.slice(-40); };
  const rebuild = () => Object.assign(s, Plan.build(R, s));

  const start = Object.keys(PATTERNS).find((k) => PATTERNS[k] === opts.setup);
  s.pat = start || 'row';
  if (opts.layout && opts.layout.roomId === R.id && opts.layout.c === R.c && opts.layout.r === R.r && opts.layout.len === R.len) {
    s.per = opts.layout.per;
    s.items = Plan.load(opts.layout);
    s.id = s.items.length + 1;
    if (s.pat === 'none') s.pat = 'row';
  } else {
    Object.assign(s, Plan.suggest(R, s, true));
    rebuild();
  }

  const view = planView(R, s.items);
  // ทิศบนจอเป็นทิศในห้อง เมื่อผังถูกหมุนให้เวทีอยู่ซ้าย
  const toRoom = (dx, dy) => (view.turned ? [-dy, dx] : [dx, dy]);
  const move = (i, [dx, dy]) => Plan.clamp(R, i, i.x + dx, Math.max(view.top, i.y + dy));

  /** เปลี่ยนสูตร how: new = เริ่มผังใหม่ทั้งห้อง, zone = คิดจำนวนชุดใหม่เฉพาะโซนนี้, ว่าง = ใช้ตัวเลขที่เลือก */
  function set(change, how) {
    keep();
    Object.assign(s, change, { tot: 0 });
    if (how === 'new') Object.assign(s, { base: [], y0: Plan.front(R), z: 1 });
    if (how) Object.assign(s, Plan.suggest(R, s, !!change.pat));
    rebuild();
    sel = null;
    draw();
  }
  function edit(fn) { keep(); s.items = s.items.map((i) => (i.id === sel ? fn(i) : i)); draw(true); }
  const nudge = (dx, dy) => edit((i) => move(i, toRoom(dx, dy)));
  const turn = () => edit((i) => Plan.clamp(R, { ...i, r: (i.r + 1) % 4 }, i.x, i.y));
  const remove = () => { keep(); s.items = s.items.filter((i) => i.id !== sel); sel = null; draw(); };
  function add(piece) { keep(); s.items = s.items.concat(Plan.place(R, s.items, { id: s.id, x: 0, y: 0, r: 0, s: 0, m: 1, z: s.z, ...piece })); sel = s.id++; draw(); }

  const numbers = (from, to, unit) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, from + i + ' ' + unit]);
  const gaps = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, ((from + i) * 60 < 100 ? (from + i) * 60 + ' ซม.' : ((from + i) * CELL).toFixed(1) + ' ม.')]);

  function controls() {
    const u = Plan.unit(R, s);
    const formula = s.pat !== 'u' && s.pat !== 'none';
    const small = (label, name, list, now) => field(label, select(name, list, now));
    return `<h2 class="vh">รูปแบบห้อง</h2><label class="people"><span>ผู้เข้าร่วม (คน) <i aria-hidden="true">*</i></span>${input('n', s.n || '', 'type="number" min="1" max="5000" inputmode="numeric"')}</label>
      <div class="pats five">${Object.keys(PATTERNS).map((k) => `<button type="button" data-pat="${k}" class="${s.pat === k ? 'on' : ''}" aria-pressed="${s.pat === k}">${patternIcon(k)}${PATTERNS[k]}</button>`).join('')}</div>
      ${s.pat === 'none' ? '<p class="mut">ห้องโล่ง ไม่ต้องสร้างผัง เจ้าหน้าที่จะเก็บโต๊ะและเก้าอี้ออกให้</p>' : ''}
      ${formula && s.z > 1 ? `<b>กำลังปรับโซนที่ ${s.z}</b>` : ''}
      <div class="nums">${formula ? small(u.tables ? 'โต๊ะชุดละ' : 'เก้าอี้ชุดละ', 'm', numbers(1, u.tables ? 6 : 12, 'ตัว'), s.m) + small('แถวละ', 'k', numbers(1, 8, 'ชุด'), s.k) + small('จำนวนแถว', 'w', numbers(1, 25, 'แถว'), s.w)
        + small('ห่างระหว่างชุด', 'g', gaps(1, 6), s.g) + small('ที่ว่างหลังแถว', 'p', gaps(1, 4), s.p) : ''}
        ${s.pat !== 'row' && s.pat !== 'none' && R.len > 1 ? small('เก้าอี้ต่อด้าน', 'per', numbers(1, Math.min(R.len, 5), 'ตัว'), s.per) : ''}
        ${s.pat === 'group' ? small('โต๊ะละไม่เกิน', 'gp', numbers(2, R.len * 2, 'คน'), Math.min(s.gp, R.len * 2)) : ''}</div>
      ${formula ? `<div class="eq">${s.m} ${u.tables ? 'โต๊ะ' : 'ตัว'} × ${s.k} ชุด × ${s.w} แถว${u.tables ? ` × ${u.set / s.m} ที่` : ''} <b>= ${s.m && s.w * s.k * u.set} ที่นั่ง</b></div>` : ''}
      ${s.note ? note('warn', esc(s.note)) : ''}
      ${s.pat === 'none' ? '' : `<p class="mut">ผังแบบนี้จัดได้สูงสุด ${s.max || R.cap} ที่นั่ง</p><div class="pair">${formula ? `<button type="button" class="btn" data-do="zone">${icon('plus')}เพิ่มโซน</button>` : ''}<button type="button" class="btn" data-do="again">${icon('turn')}คำนวณใหม่</button></div>`}`;
  }
  function chosen() {
    const i = s.items.find((x) => x.id === sel);
    if (!i) return '<h2>ชิ้นที่เลือก</h2><p class="mut">แตะโต๊ะหรือเก้าอี้ในผังเพื่อย้าย หมุน หรือลบ</p><p class="mut only-d">ลากเพื่อย้าย ใช้ปุ่มลูกศรเลื่อน กด R เพื่อหมุน และกด Delete เพื่อลบ</p>';
    return `<h2>${PIECE[i.t]}</h2>${i.t === 'ch' ? `<div class="split"><button type="button" class="btn" data-do="less">ลด</button><b>${i.m} ตัว</b><button type="button" class="btn" data-do="more">เพิ่ม</button></div>` : ''}
      ${i.t === 'tb' ? `<div class="seg" role="group" aria-label="เก้าอี้กี่ด้าน">${[[0, 'ไม่มีเก้าอี้'], [1, '1 ด้าน'], [2, '2 ด้าน']].map(([k, t]) => `<button type="button" data-side="${k}" class="${i.s === k ? 'on' : ''}" aria-pressed="${i.s === k}">${t}</button>`).join('')}</div>` : ''}
      <div class="pad"><button type="button" class="btn icon" data-by="0,-1" aria-label="เลื่อนขึ้น">${icon('up')}</button><button type="button" class="btn icon" data-by="-1,0" aria-label="เลื่อนซ้าย">${icon('left')}</button><button type="button" class="btn icon" data-by="0,1" aria-label="เลื่อนลง">${icon('down')}</button><button type="button" class="btn icon" data-by="1,0" aria-label="เลื่อนขวา">${icon('right')}</button></div>
      <div class="acts3"><button type="button" class="btn" data-do="turn">${icon('turn')}หมุน</button><button type="button" class="btn" data-do="copy">${icon('copy')}ทำซ้ำ</button><button type="button" class="btn danger" data-do="remove">${icon('x')}ลบ</button></div>`;
  }
  let result;
  function draw(partial) {
    const open = s.pat === 'none';
    result = open ? { seats: 0, bad: {}, list: [{ ok: s.n > 0 && s.n <= R.cap, text: !(s.n > 0) ? 'กรุณาระบุจำนวนผู้เข้าร่วม' : s.n <= R.cap ? `ไม่เกินความจุห้อง ${R.cap} คน` : `เกินความจุห้อง ${s.n - R.cap} คน` }, { ok: true, text: 'ไม่ต้องใช้โต๊ะและเก้าอี้' }] } : Plan.check(R, s.items, s.n, s.per);
    const enough = result.list.every((x) => x.ok);
    if (!$('.planner', box)) {
      const size = `${(R.c * CELL).toFixed(1)} × ${(R.r * CELL).toFixed(1)} ม. จุ ${R.cap} ที่${R.stage ? ` เวที ${R.stage.join(' × ')} ม.${R.sh > 1 ? ' (ภาพย่อความลึกเวที)' : ''}` : ''} · 1 ช่อง = 60 ซม.`;
      show(box, `<div class="plantop"><button type="button" class="btn ghost back" data-do="back">${icon('left')}<span>กลับ<span class="only-d">ไปฟอร์มจอง</span></span></button><div class="grow"><h1>สร้างผัง${esc(R.name)}</h1><p class="mut">${size}</p></div>
        <div class="row" data-p="tools"><button type="button" class="btn only-m" data-do="zoom">${icon('find')}<span>ขยายผัง</span></button><button type="button" class="btn" data-do="undo">${icon('undo')}เลิกทำ</button><button type="button" class="btn" data-do="clear">${icon('x')}ล้างผัง</button></div></div>
        <div class="planner"><div class="card" data-p="controls"></div><div class="card mid"><div data-p="adds" role="group" aria-label="เพิ่มเอง"><div class="adds">${[['tb2', 'โต๊ะ 2 ด้าน', Math.min(s.per, R.len) * 2 + ' ที่'], ['tb1', 'โต๊ะ 1 ด้าน', Math.min(s.per, R.len) + ' ที่'], ['rd', 'โต๊ะกลม', '8 ที่'], ['ch', 'ชุดเก้าอี้', '5 ที่ ปรับได้'], ['st', 'เวทีเสริม', '3.6 × 1.2 ม.'], ['pd', 'โพเดียม', '60 ซม.']].map(([k, a, b]) => `<button type="button" class="btn" data-add="${k}">${icon('plus')}<span>${a}<small>${b}</small></span></button>`).join('')}</div></div><div class="planbox"><svg class="plan" viewBox="${view.box}" data-css="--ratio: ${view.ratio}" role="group" aria-label="ผังห้อง"></svg></div></div>
        <div class="side"><div class="card" data-p="checks"></div><div class="card" data-p="chosen"></div></div></div>`);
    }
    // ระหว่างแก้ทีละชิ้นไม่วาดช่องกรอกใหม่ เพื่อไม่ให้ตำแหน่งที่กำลังกรอกหลุด
    if (!partial) {
      const focus = document.activeElement && box.contains(document.activeElement) && (document.activeElement.name || document.activeElement.dataset.pat);
      show($('[data-p=controls]', box), controls());
      if (focus) { const f = $(`[name="${focus}"],[data-pat="${focus}"]`, box); if (f) f.focus(); }
    }
    const svg = $('svg.plan', box);
    const at = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.id;
    svg.innerHTML = view.wrap(planBody(R, open ? [] : s.items, s.per, { bad: result.bad, sel, edit: true, top: view.top }));
    if (at) { const g = $(`[data-id="${at}"]`, svg); if (g) g.focus({ preventScroll: true }); }
    svg.style.width = zoom ? (view.ratio < 0.8 ? '130%' : '250%') : '';
    for (const p of ['tools', 'adds', 'chosen']) $(`[data-p=${p}]`, box).hidden = open;
    const pressed = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-p=chosen]') && ['do', 'by', 'side'].map((k) => document.activeElement.dataset[k] && `[data-${k}="${document.activeElement.dataset[k]}"]`).find(Boolean);
    show($('[data-p=chosen]', box), chosen());
    if (pressed) { const b = $('[data-p=chosen] ' + pressed, box); if (b) b.focus({ preventScroll: true }); }
    show($('[data-p=checks]', box), `<h2 class="vh">ตรวจผัง</h2>${open ? '' : `<p><span class="seats ${result.seats >= s.n && s.n ? '' : 'bad-text'}">${result.seats}</span> ที่นั่ง จากผู้เข้าร่วม ${s.n || 0} คน</p>`}
      <ul class="checks" aria-live="polite">${result.list.map((x) => `<li class="${x.ok ? '' : 'x'}">${icon(x.ok ? 'ok' : 'x')}<span>${esc(x.text)}</span></li>`).join('')}</ul><button type="button" class="btn main big wide" data-do="save" ${enough ? '' : 'disabled'}>${open ? 'ใช้แบบห้องโล่ง' : 'ใช้ผังนี้'}</button>`);
  }

  const acts = {
    back: opts.back, turn, remove,
    save: () => opts.save({ setup: PATTERNS[s.pat], layout: s.pat === 'none' ? null : Plan.save(R, s.items, s.per), people: s.n }),
    again: () => set({}, 'new'),
    zone: () => {
      const low = s.items.reduce((a, i) => Math.max(a, i.y + Plan.size(R, i)[1]), Plan.front(R) - 1);
      const left = s.n - Plan.seats(R, s.items, s.per);
      const next = { ...s, base: s.items, y0: low + 1, z: s.z + 1 };
      set({ base: s.items, y0: low + 1, z: s.z + 1, w: Math.max(1, Math.min(25, Math.ceil(left / (Plan.unit(R, next).set * s.k)))) });
    },
    zoom: () => { zoom = !zoom; draw(true); $('[data-do=zoom] span', box).textContent = zoom ? 'ดูพอดีจอ' : 'ขยายผัง'; const b = $('.planbox', box); b.scrollLeft = (b.scrollWidth - b.clientWidth) / 2; },
    undo: () => { if (!history.length) return; Object.assign(s, JSON.parse(history.pop())); sel = null; draw(); },
    clear: () => { keep(); Object.assign(s, { items: [], base: [], y0: Plan.front(R), z: 1, note: '' }); sel = null; draw(true); },
    less: () => edit((i) => ({ ...i, m: Math.max(1, i.m - 1) })),
    more: () => edit((i) => { const j = { ...i, m: Math.min(12, i.m + 1) }; return Plan.clamp(R, j, j.x, j.y); }),
    copy: () => { const i = s.items.find((x) => x.id === sel); add({ ...i, id: s.id }); },
  };
  box.onclick = (e) => {
    const b = e.target.closest('button');
    const g = e.target.closest('.it');
    if (g && !drag) { sel = Number(g.dataset.id); draw(true); return; }
    if (!b) return;
    const d = b.dataset;
    if (d.do) acts[d.do]();
    else if (d.pat) set({ pat: d.pat }, d.pat === 'none' || s.pat === 'none' ? 'new' : 'zone');
    else if (d.by) nudge(...d.by.split(',').map(Number));
    else if (d.side) edit((i) => Plan.clamp(R, { ...i, s: Number(d.side) }, i.x, i.y));
    else if (d.add) add({ tb2: { t: 'tb', s: 2 }, tb1: { t: 'tb', s: 1 }, rd: { t: 'rd' }, ch: { t: 'ch', m: 5 }, st: { t: 'st' }, pd: { t: 'pd' } }[d.add]);
  };
  box.onchange = (e) => {
    const { name, value } = e.target;
    if (name === 'n') { s.n = Math.max(0, Math.floor(Number(value)) || 0); if (s.pat === 'none') draw(true); else set({}, 'new'); } else if (['m', 'k', 'w', 'g', 'p', 'per'].includes(name)) set({ [name]: Number(value) }); else if (name === 'gp') set({ gp: Number(value) }, 'zone');
  };
  box.onkeydown = (e) => {
    const g = e.target.closest && e.target.closest('.it');
    if (!g) return;
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by && !['r', 'R', 'พ', 'Delete', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    sel = Number(g.dataset.id);
    if (by) nudge(...by); else if (e.key === 'Delete') remove(); else if (e.key === 'Enter' || e.key === ' ') draw(true); else turn();
  };
  // ลากด้วยเมาส์ได้ทันที บนจอสัมผัสต้องแตะเลือกก่อน เพื่อให้ยังเลื่อนหน้าจอผ่านผังได้
  let drag = null;
  box.onpointerdown = (e) => {
    const g = e.target.closest('.it');
    if (!g || (e.pointerType !== 'mouse' && Number(g.dataset.id) !== sel)) return;
    const i = s.items.find((x) => x.id === Number(g.dataset.id));
    const svg = $('svg.plan', box);
    drag = { g, i, to: i, x: e.clientX, y: e.clientY, cell: svg.getBoundingClientRect().width / view.across };
    svg.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (!drag) return;
    const { i } = drag;
    drag.to = move(i, toRoom(Math.round((e.clientX - drag.x) / drag.cell), Math.round((e.clientY - drag.y) / drag.cell)));
    drag.g.setAttribute('transform', `translate(${drag.to.x} ${drag.to.y})`);
  };
  box.onpointerup = box.onpointercancel = () => {
    if (!drag) return;
    const { i, to } = drag;
    sel = i.id;
    if (to.x !== i.x || to.y !== i.y) { keep(); s.items = s.items.map((x) => (x.id === i.id ? to : x)); }
    draw(true);
    setTimeout(() => { drag = null; }); // ให้ click ที่ตามมาไม่ทำงานซ้ำ
  };
  box.innerHTML = '';
  draw();
}

if (typeof module !== 'undefined') module.exports = { Plan, planRoom };
