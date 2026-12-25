// จัดการข้อมูลหลัก: ห้อง โต๊ะและเก้าอี้ อุปกรณ์โสตฯ และการตั้งค่า

const BUILDINGS = ['อาคาร 1', 'อาคาร 2', 'อาคาร 3', 'อาคาร 4', 'อาคารเอนกประสงค์'];
const FLOORS = ['ชั้น 1', 'ชั้น 2', 'ชั้น 3', 'ชั้น 4', 'ชั้น 5'];
const FIXTURES = ['โปรเจกเตอร์', 'จอทีวี', 'จอ LED', 'ไมค์', 'เครื่องเสียง', 'ไวท์บอร์ด', 'แอร์', 'คอมพิวเตอร์', 'ไฟเวที'];
const CLOSE_REASONS = ['ปิดปรับปรุงห้อง', 'วันหยุดราชการ', 'วันหยุดโรงเรียน', 'งานของโรงเรียน', 'ล้างเครื่องปรับอากาศ'];
const UNITS = ['ตัว', 'เครื่อง', 'ชุด', 'แผ่น', 'จอ', 'อัน'];
const STORES = ['ห้องเก็บของ อาคาร 1', 'ห้องโสตทัศนศึกษา', 'หอประชุม'];
const CATEGORY = { building: ['โต๊ะ', 'เก้าอี้', 'อื่น ๆ'], av: ['ภาพ', 'เสียง', 'คอมพิวเตอร์', 'ถ่ายภาพ'] };
const UNIT_STATES = ['พร้อมใช้', 'ยืมออก', 'ส่งซ่อม', 'ชำรุด'];
const SLOTS = { main: 'รูปหลัก', back: 'รูปมุมหลัง', stage: 'รูปเวที' };
const MANAGE = { type: '', text: '', room: null, item: null, category: '' };
const known = (list, more) => [...new Set([...list, ...more.filter(Boolean)])];
const switchBox = (name, label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" role="switch" name="${name}" value="yes" ${on ? 'checked' : ''}></label>`;

/** แท็บของเมนูจัดการ โสตฯ มีหน้าอุปกรณ์หน้าเดียวจึงไม่มีแท็บ */
function manageTabs(page) {
  if (isAv()) return '';
  const tabs = [['rooms', 'door', 'ห้อง'], ['stock', 'grid', 'โต๊ะและเก้าอี้'], ...(S.can.manage ? [['gear', 'mic', 'อุปกรณ์โสตฯ'], ['settings', 'gear', 'ตั้งค่า']] : [])];
  return `<div class="seg tabs" role="group" aria-label="ส่วนที่จัดการ">${tabs.map(([k, i, t]) => `<button type="button" data-go="${k}" class="${k === page ? 'on' : ''}" aria-pressed="${k === page}">${icon(i)}${t}</button>`).join('')}</div>`;
}
/** บนมือถือฟอร์มอยู่เหนือรายการ จึงเลื่อนขึ้นไปหาเมื่อกดแก้ไข */
function showEditor(box) { const e = $('.editor', box); if (e.getBoundingClientRect().top < 0 || innerWidth <= 1000) e.scrollIntoView({ block: 'start' }); const h = $('h2', e); h.tabIndex = -1; h.focus({ preventScroll: true }); }

// ---------- ห้อง ----------
let photos = null;
async function loadPhotos() {
  if (photos) return;
  try { photos = await call('getPhotos'); if (!$('#rooms').hidden) drawRoomsPage(); } catch (e) { /* ไม่มีรูปก็ยังแก้ข้อมูลอื่นได้ */ }
}
const photoOf = (id, slot) => { const p = (photos || []).find((x) => x.roomId === id && x.slot === slot); return p && p.data; };
const closuresOf = (id) => S.closures.filter((c) => (c.roomId === id || c.roomId === '*') && c.endDate >= today());

function drawRoomsPage() {
  loadPhotos();
  const box = $('#rooms');
  if (!MANAGE.room || !S.rooms.some((r) => r.id === MANAGE.room)) MANAGE.room = MANAGE.room === 'new' ? 'new' : (S.rooms[0] || {}).id || 'new';
  const text = MANAGE.text.toLowerCase();
  const rows = S.rooms.filter((r) => (!MANAGE.type || r.type === MANAGE.type) && (!text || (r.name + r.building).toLowerCase().includes(text)));
  const count = (t) => S.rooms.filter((r) => !t || r.type === t).length;
  show(box, `<div class="split"><h1>จัดการห้อง</h1><button type="button" class="btn main" data-room="new">${icon('plus')}เพิ่มห้อง</button></div>
    <div class="row">${manageTabs('rooms')}<div class="chips" role="group" aria-label="ประเภทห้อง">${['', ...ROOM_TYPES].map((t) => `<button type="button" data-type="${t}" class="${MANAGE.type === t ? 'on' : ''}" aria-pressed="${MANAGE.type === t}">${t || 'ทั้งหมด'} ${count(t)}</button>`).join('')}</div><label class="search">${icon('find')}<span class="vh">ค้นหา</span><input type="search" name="find" value="${esc(MANAGE.text)}" placeholder="ค้นหาชื่อห้องหรืออาคาร"></label></div>
    <div class="two even manage"><div class="rooms">${rows.map(roomCard).join('') || empty('ไม่พบห้อง')}</div><form class="card editor"></form></div>`);
  roomForm($('.editor', box), S.rooms.find((r) => r.id === MANAGE.room));
  box.onclick = (e) => {
    const b = e.target.closest('[data-room],[data-type]');
    if (!b) return;
    if (b.dataset.room) { MANAGE.room = b.dataset.room; drawRoomsPage(); showEditor(box); } else { MANAGE.type = b.dataset.type; drawRoomsPage(); }
  };
  box.onchange = (e) => { if (e.target.name === 'find') { MANAGE.text = e.target.value; drawRoomsPage(); } };
}
function roomCard(r) {
  const on = MANAGE.room === r.id;
  const off = closureOn(S.closures, r.id, { date: today(), startTime: clock(), endTime: clock() + '~' });
  const pic = photoOf(r.id, 'main');
  return `<article class="card room ${on ? 'on' : ''}"><div class="photo">${pic ? `<img src="${pic}" alt="${esc(r.name)}">` : 'ยังไม่มีรูป'}</div><div class="split"><h3>${esc(r.name)}</h3>${r.active === 'ปิด' ? pill('off', 'ปิดรับจอง') : off ? pill('off', 'ปิดถึง ' + dayShort(off.endDate)) : pill('ok', 'เปิดให้จอง')}</div>
    <p class="mut">${esc(r.type)} · ${esc([r.building, r.floor].filter(Boolean).join(' '))}<br>${r.seats} ที่นั่ง · ${r.width} × ${r.length} ม.<br>${esc(r.fixtures.join(' · ')) || '-'}</p><button type="button" class="btn wide ${on ? 'main' : ''}" data-room="${r.id}">${icon('edit')}${on ? 'กำลังแก้ไข' : 'แก้ไข'}</button></article>`;
}
function roomForm(form, seen) {
  const r = seen || { name: '', type: ROOM_TYPES[0], building: '', floor: '', seats: '', width: '', length: '', stageWidth: 0, stageDepth: 0, openFrom: '07:00', openTo: '18:00', fixtures: [], section: 'building', active: 'ใช้' };
  let closures = seen ? closuresOf(seen.id) : [];
  const num = (name, label, step, cls, min, must = true) => field(label, input(name, r[name], `type="number" min="${min}" step="${step}" inputmode="decimal" ${must ? 'required' : ''}`), cls, must);
  const others = r.fixtures.filter((f) => !FIXTURES.includes(f));
  show(form, `<h2>${seen ? 'แก้ไข' + esc(r.name) : 'เพิ่มห้อง'}</h2>${switchBox('active', 'เปิดให้จองห้องนี้', r.active !== 'ปิด')}
    ${seen ? `<div class="photos">${Object.keys(SLOTS).map((k) => `<button type="button" class="photo" data-photo="${k}">${photoOf(r.id, k) ? `<img src="${photoOf(r.id, k)}" alt="${SLOTS[k]} กดเพื่อเปลี่ยน">` : `<span>${icon('plus')}<br>${SLOTS[k]}</span>`}</button>`).join('')}</div>` : note('', 'บันทึกห้องก่อน แล้วจึงเพิ่มรูปได้')}
    <div class="fields">${field('ชื่อห้อง', input('name', r.name, 'maxlength="80" required'), 'f7', true)}${field('ประเภท', select('type', ROOM_TYPES, r.type), 'f5', true)}
      ${otherField('building', 'อาคาร', known(BUILDINGS, S.rooms.map((x) => x.building)), r.building, 'f6 m6')}${field('ชั้น', select('floor', [['', 'ไม่ระบุ'], ...known(FLOORS, [r.floor])], r.floor), 'f6 m6')}
      ${num('seats', 'ความจุ (ที่นั่ง)', 1, 'f4', 1)}${num('width', 'กว้าง (เมตร)', 0.1, 'f4 m6', 3)}${num('length', 'ยาว (เมตร)', 0.1, 'f4 m6', 3)}
      ${num('stageWidth', 'เวทีกว้าง (เมตร)', 0.1, 'f6 m6', 0, false)}${num('stageDepth', 'เวทีลึก (เมตร)', 0.1, 'f6 m6', 0, false)}
      ${field('เปิดให้จองตั้งแต่', select('openFrom', timesWith(r.openFrom), r.openFrom), 'f6 m6')}${field('ถึงเวลา', select('openTo', timesWith(r.openTo), r.openTo), 'f6 m6')}
      ${field('ส่วนที่ดูแลและตรวจคำขอ', select('section', Object.entries(SECTION), r.section))}</div>
    <p class="mut">กว้างคือด้านที่ขนานกับเวที ตัวช่วยสร้างผังใช้ขนาดนี้คำนวณ ห้องที่ไม่มีเวทีใส่ 0</p>
    <div><h3>อุปกรณ์ประจำห้อง</h3><div class="ticks">${FIXTURES.map((f) => `<label class="check"><input type="checkbox" name="fixtures" value="${f}" ${r.fixtures.includes(f) ? 'checked' : ''}><span>${f}</span></label>`).join('')}</div>${field('อื่น ๆ (คั่นด้วยจุลภาค)', input('more', others.join(', '), 'maxlength="300"'))}</div>
    <div class="stack"><h3>ช่วงเวลาปิดใช้งาน</h3><div class="stack" data-p="closures"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มช่วงปิดใช้งาน</button></div>
    <button class="btn main big wide">บันทึกข้อมูลห้อง</button>`);
  const drawClosures = (changed) => show($('[data-p=closures]', form), (closures.map((c, i) => `<div class="off-row"><span><b>${c.startDate === c.endDate ? dayFull(c.startDate) : dayShort(c.startDate) + ' ถึง ' + dayYear(c.endDate)}</b> · ${c.startTime ? span(c) + ' น.' : 'ทั้งวัน'}<br><span class="mut">${esc(c.reason)}${c.roomId === '*' ? ' · ทุกห้อง' : ''}</span></span><button type="button" class="btn icon ghost bad-text" data-drop="${i}" aria-label="ลบช่วงปิด ${esc(c.reason)}">${icon('x')}</button></div>`).join('') || '<p class="mut">ไม่มีช่วงปิด</p>') + (changed ? note('warn', 'ยังไม่มีผลจนกว่าจะกดบันทึกข้อมูลห้อง') : ''));
  drawClosures();
  form.onclick = async (e) => {
    const p = e.target.closest('[data-photo]');
    const d = e.target.closest('[data-drop]');
    if (p) changePhoto(seen, p.dataset.photo);
    if (d) { closures = closures.filter((_, i) => i !== Number(d.dataset.drop)); drawClosures(true); }
    if (e.target.closest('[data-add]')) { const c = await askClosure(r); if (c) { closures = [...closures, c]; drawClosures(true); } }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const f = readPicks(Object.fromEntries(data));
    const n = (k) => Number(f[k]) || 0;
    const room = { id: r.id, name: f.name, type: f.type, building: f.building, floor: f.floor, seats: n('seats'), width: n('width'), length: n('length'), stageWidth: n('stageWidth'), stageDepth: n('stageDepth'), openFrom: f.openFrom, openTo: f.openTo,
      fixtures: [...data.getAll('fixtures'), ...f.more.split(',').map((x) => x.trim()).filter(Boolean)], section: f.section, active: f.active === 'yes' };
    // ช่วงที่ผ่านไปแล้วไม่ได้แสดงในฟอร์ม แต่ต้องไม่ถูกลบ
    const past = seen ? S.closures.filter((c) => (c.roomId === seen.id || c.roomId === '*') && c.endDate < today()) : [];
    act(['กำลังตรวจข้อมูล', 'กำลังบันทึกห้อง'], 'บันทึกห้องไม่สำเร็จ', 'บันทึกข้อมูลห้องแล้ว', async () => {
      const out = await api('staffSaveRoom', { room, seen, closures: [...past, ...closures] });
      MANAGE.room = out.id;
      return { text: out.clashes.length ? 'มีคำขอที่ตรงกับช่วงปิด กรุณาติดต่อผู้ขอหรือย้ายห้อง: ' + out.clashes.join(', ') : '' };
    }, drawRoomsPage);
  };
}
async function askClosure(r) {
  const f = await ask('เพิ่มช่วงปิดใช้งาน', `<div class="fields">${dateFields('startDate', today(), ['ปิดตั้งแต่วันที่', 'เดือน', 'ปี พ.ศ.'], ['f4 m4', 'f4 m4', 'f4 m4'])}${dateFields('endDate', today(), ['ถึงวันที่', 'เดือน', 'ปี พ.ศ.'], ['f4 m4', 'f4 m4', 'f4 m4'])}
    ${field('ตั้งแต่เวลา', select('startTime', [['', 'ทั้งวัน'], ...TIMES], ''), 'f6 m6')}${field('ถึงเวลา', select('endTime', TIMES, '16:30'), 'f6 m6')}${otherField('reason', 'เหตุผล', CLOSE_REASONS, '', '')}</div>
    <label class="check"><input type="checkbox" name="all" value="yes"><span>ปิดทุกห้อง เช่น วันหยุดราชการ</span></label>`, 'เพิ่มช่วงปิด');
  if (!f) return null;
  readPicks(f);
  if (f.endDate < f.startDate) f.endDate = f.startDate;
  return { id: '', roomId: f.all === 'yes' ? '*' : r.id, startDate: f.startDate, endDate: f.endDate, startTime: f.startTime, endTime: f.startTime ? f.endTime : '', reason: f.reason };
}

/** ย่อรูปให้พอดีกับช่องในชีต ภาพเต็มไม่ถูกส่งออกจากเครื่อง */
async function shrink(file) {
  const image = await openImage(file);
  for (const width of [800, 640, 480, 360]) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = width * 9 / 16;
    const k = Math.max(width / image.width, canvas.height / image.height); // ครอบเต็มกรอบ 16:9
    canvas.getContext('2d').drawImage(image, (width - image.width * k) / 2, (canvas.height - image.height * k) / 2, image.width * k, image.height * k);
    for (const q of [0.8, 0.65, 0.5]) { const data = canvas.toDataURL('image/jpeg', q); if (data.length <= 47000) return data; }
  }
  throw new Error('ย่อรูปนี้ไม่สำเร็จ กรุณาเลือกรูปอื่น');
}
async function changePhoto(room, slot) {
  const old = photoOf(room.id, slot);
  const save = (data, title) => act([data ? 'กำลังบันทึกรูป' : 'กำลังลบรูป'], 'เปลี่ยนรูปไม่สำเร็จ', title, async () => {
    const value = data ? await data() : '';
    await api('staffSavePhoto', room.id, slot, value);
    photos = (photos || []).filter((p) => p.roomId !== room.id || p.slot !== slot).concat(value ? { roomId: room.id, slot, data: value } : []);
  }, drawRoomsPage);
  if (old) {
    const f = await ask(SLOTS[slot] + room.name, `<img class="screen" src="${old}" alt=""><label class="check"><input type="radio" name="what" value="new" checked><span>เปลี่ยนรูป</span></label><label class="check"><input type="radio" name="what" value="drop"><span>ลบรูปนี้</span></label>`, 'ต่อไป');
    if (!f) return;
    if (f.what === 'drop') { save(null, 'ลบรูปแล้ว'); return; }
  }
  chooseFile('image/jpeg,image/png,image/webp', (file) => save(() => shrink(file), 'บันทึกรูปแล้ว'));
}

// ---------- โต๊ะเก้าอี้ และอุปกรณ์โสตฯ ----------
/** จำนวนที่ใช้พร้อมกันมากที่สุดในวันนี้ */
function peakToday(id) {
  const list = live().filter((r) => r.date === today() && r.items.some((i) => i.id === id));
  return Math.max(0, ...list.map((a) => list.filter((b) => b.startTime <= a.startTime && b.endTime > a.startTime).reduce((n, b) => n + quantity(b.items.find((i) => i.id === id)), 0)));
}
function counts(i) {
  const used = Math.min(i.usable, peakToday(i.id));
  return { ready: i.usable - used, used: used + (i.out || 0), broken: i.broken, total: i.total };
}
const meter = (c, cls = '') => `<div class="meter ${cls}" aria-hidden="true">${[['a', c.ready], ['b', c.used], ['c', c.broken]].filter((x) => x[1]).map(([k, n]) => `<i class="${k}" data-css="flex:${n}"></i>`).join('')}</div>`;
const STOCK_KEY = '<div class="key"><span>พร้อมใช้</span><span class="b">ใช้วันนี้หรือยืมออก</span><span class="c">ซ่อมหรือชำรุด</span></div>';

function drawStockPage(section) {
  const av = section === 'av';
  const box = $(av ? '#gear' : '#stock');
  const all = S.items.filter((i) => i.section === section);
  if (!all.some((i) => i.id === MANAGE.item) && MANAGE.item !== 'new') MANAGE.item = (all[0] || {}).id || 'new';
  const text = MANAGE.text.toLowerCase();
  const rows = all.filter((i) => (!MANAGE.category || i.category === MANAGE.category) && (!text || (i.name + i.store + S.units.filter((u) => u.itemId === i.id).map((u) => u.code).join()).toLowerCase().includes(text)));
  const cats = ['', ...new Set(all.map((i) => i.category))];
  const bad = av ? S.units.filter((u) => u.state === 'ส่งซ่อม' || u.state === 'ชำรุด').map((u) => [u.code, (all.find((i) => i.id === u.itemId) || {}).name + (u.note ? ' · ' + u.note : ''), u.state]) : all.filter((i) => i.broken).map((i) => [`${i.name} ${i.broken} ${i.unit}`, i.repairNote || 'ไม่ได้ระบุอาการ', 'ส่งซ่อม']);
  show(box, `<div class="split"><h1>${av ? 'อุปกรณ์โสตฯ' : 'โต๊ะและเก้าอี้'}</h1><button type="button" class="btn main" data-item="new">${icon('plus')}${av ? 'เพิ่มอุปกรณ์' : 'เพิ่มรายการ'}</button></div>
    <div class="row">${manageTabs(av ? 'gear' : 'stock')}${cats.length > 2 ? `<div class="chips" role="group" aria-label="หมวด">${cats.map((c) => `<button type="button" data-cat="${esc(c)}" class="${MANAGE.category === c ? 'on' : ''}" aria-pressed="${MANAGE.category === c}">${esc(c) || 'ทั้งหมด'} ${all.filter((i) => !c || i.category === c).length}</button>`).join('')}</div>` : ''}<label class="search">${icon('find')}<span class="vh">ค้นหา</span><input type="search" name="find" value="${esc(MANAGE.text)}" placeholder="${av ? 'ค้นหาชื่อหรือรหัสอุปกรณ์' : 'ค้นหาชื่อรายการหรือที่เก็บ'}"></label></div>
    <div class="two even manage"><div class="stack"><div class="card">${STOCK_KEY}<table class="stocks"><thead><tr><th>รายการ</th><th class="r">ทั้งหมด</th><th class="r">พร้อมใช้</th><th class="r only-d">ใช้วันนี้</th><th class="r only-d">ซ่อมหรือชำรุด</th><th><span class="vh">แก้ไข</span></th></tr></thead><tbody>${rows.map((i) => {
      const c = counts(i);
      const on = i.id === MANAGE.item;
      return `<tr class="${on ? 'on' : ''}"><td><b>${esc(i.name)}</b>${i.active === 'ปิด' ? ' <span class="mut">(ปิดให้ขอใช้)</span>' : ''}${i.usable <= i.lowAt && i.lowAt ? ' ' + pill('wait', 'เหลือน้อย') : ''}${meter(c)}</td><td class="r">${c.total}</td><td class="r"><b>${c.ready}</b></td><td class="r only-d">${c.used}</td><td class="r only-d">${c.broken}</td><td class="r"><button type="button" class="btn small ${on ? 'main' : ''}" data-item="${i.id}" aria-label="แก้ไข${esc(i.name)}">${icon('edit')}<span class="only-d">${on ? 'กำลังแก้ไข' : 'แก้ไข'}</span></button></td></tr>`;
    }).join('')}</tbody></table>${rows.length ? '' : empty('ไม่พบรายการ')}</div>
      <div class="card"><h2>${av ? 'รายการชำรุดและส่งซ่อม' : 'ส่งซ่อม'}</h2>${bad.length ? `<ul class="list">${bad.map(([a, b, s]) => `<li><span><b>${esc(a)}</b><br><span class="mut">${esc(b)}</span></span>${pill(s === 'ชำรุด' ? 'no' : 'wait', s)}</li>`).join('')}</ul>` : empty('ไม่มีรายการส่งซ่อม')}</div></div>
    <form class="card editor"></form></div>`);
  itemForm($('.editor', box), section, all.find((i) => i.id === MANAGE.item));
  box.onclick = (e) => {
    const b = e.target.closest('[data-item],[data-cat]');
    if (!b) return;
    if (b.dataset.item) { MANAGE.item = b.dataset.item; drawStockPage(section); showEditor(box); } else { MANAGE.category = b.dataset.cat; drawStockPage(section); }
  };
  box.onchange = (e) => { if (e.target.name === 'find') { MANAGE.text = e.target.value; drawStockPage(section); } };
}
function itemForm(form, section, seen) {
  const av = section === 'av';
  const i = seen || { name: '', category: CATEGORY[section][0], unit: '', total: 0, broken: 0, repairNote: '', store: '', lowAt: 0, active: 'ใช้' };
  let units = seen ? S.units.filter((u) => u.itemId === i.id).map((u) => ({ ...u })) : [];
  const c = seen && counts(i);
  const n = (name, label, cls, must = true) => field(label, input(name, i[name], `type="number" min="0" max="9999" inputmode="numeric" ${must ? 'required' : ''}`), cls, must);
  show(form, `<h2>${seen ? esc(i.name) : av ? 'เพิ่มอุปกรณ์' : 'เพิ่มรายการ'}</h2>${c ? `<div class="trio"><div class="a"><b>${c.ready}</b>พร้อมใช้</div><div class="b"><b>${c.used}</b>${av ? 'ใช้หรือยืมออก' : 'ใช้วันนี้'}</div><div class="c"><b>${c.broken}</b>ซ่อมหรือชำรุด</div></div><p class="mut">จำนวนที่ใช้วันนี้นับจากการจองให้เอง</p>` : ''}
    ${switchBox('active', 'เปิดให้ขอใช้ในฟอร์มจอง', i.active !== 'ปิด')}<div class="fields">${av ? '' : n('total', 'จำนวนทั้งหมด', 'f6 m6') + n('broken', 'ซ่อมหรือชำรุด', 'f6 m6')}
      ${field('ชื่อ', input('name', i.name, 'maxlength="60" required'), '', true)}${otherField('category', 'หมวด', known(CATEGORY[section], S.items.filter((x) => x.section === section).map((x) => x.category)), i.category, 'f6 m6')}${otherField('unit', 'หน่วยนับ', known(UNITS, S.items.map((x) => x.unit)), i.unit, 'f6 m6')}
      ${otherField('store', 'ที่เก็บ', known(STORES, S.items.map((x) => x.store)), i.store, 'f6 m6', false)}${n('lowAt', 'แจ้งเตือนเมื่อเหลือ', 'f6 m6', false)}${av ? '' : field('อาการที่ส่งซ่อม', input('repairNote', i.repairNote, 'maxlength="200"'))}</div>
    ${i.role === 'table' ? `<div class="box"><h3>ค่าที่ตัวช่วยสร้างผังใช้</h3><div class="fields">${field('ความยาวโต๊ะ', select('tableCm', [60, 75, 90, 120, 150, 180, 240].map((x) => [x, x + ' ซม.']), i.tableCm), 'f6 m6')}${field('เก้าอี้ต่อด้าน', select('perSide', [1, 2, 3, 4].map((x) => [x, x + ' ตัว']), i.perSide), 'f6 m6')}</div><p class="mut" data-p="per"></p></div>` : ''}
    ${av ? `<div class="stack"><h3>สถานะรายชิ้น</h3><div class="stack" data-p="units"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มชิ้น</button></div>` : ''}<button class="btn main big wide">บันทึกข้อมูล</button>`);
  const el = form.elements;
  const perText = () => { if (el.perSide) $('[data-p=per]', form).textContent = `จัดด้านเดียวได้ ${el.perSide.value} ที่ จัด 2 ด้านได้ ${el.perSide.value * 2} ที่`; };
  const drawUnits = () => { if (av) show($('[data-p=units]', form), units.map((u, k) => `<div class="unit"><input value="${esc(u.code)}" data-u="${k}" data-k="code" maxlength="30" aria-label="รหัสชิ้นที่ ${k + 1}" required><select data-u="${k}" data-k="state" aria-label="สถานะของ ${esc(u.code)}">${options(UNIT_STATES, u.state)}</select><button type="button" class="btn icon ghost bad-text" data-drop="${k}" aria-label="ลบ ${esc(u.code)}">${icon('x')}</button><input class="wide" value="${esc(u.note)}" data-u="${k}" data-k="note" maxlength="150" placeholder="หมายเหตุ เช่น อาการเสีย หรือผู้ยืม" aria-label="หมายเหตุของ ${esc(u.code)}"></div>`).join('') || '<p class="mut">ยังไม่มีชิ้น กดเพิ่มเพื่อให้ระบบนับจำนวน</p>'); };
  perText();
  drawUnits();
  form.oninput = (e) => { if (e.target.dataset.u) units[e.target.dataset.u][e.target.dataset.k] = e.target.value; perText(); };
  form.onclick = (e) => {
    const d = e.target.closest('[data-drop]');
    if (d) { units.splice(Number(d.dataset.drop), 1); drawUnits(); }
    if (e.target.closest('[data-add]')) {
      const last = units.length ? units[units.length - 1].code : (i.id || 'AV') + '-00';
      const m = /^(.*?)(\d+)$/.exec(last) || [0, last + '-', '0'];
      units.push({ code: m[1] + String(Number(m[2]) + 1).padStart(m[2].length, '0'), state: UNIT_STATES[0], note: '' });
      drawUnits();
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = readPicks(Object.fromEntries(new FormData(form)));
    const item = { ...f, id: i.id, section, active: f.active === 'yes' };
    for (const k of ['total', 'broken', 'lowAt', 'tableCm', 'perSide']) item[k] = Number(f[k]) || 0;
    act(['กำลังบันทึกจำนวน'], 'บันทึกไม่สำเร็จ', 'บันทึกข้อมูลแล้ว', async () => { MANAGE.item = (await api('staffSaveItem', { item, seen, units: av ? units.map(({ code, state, note: text }) => ({ code, state, note: text })) : [] })).id; }, () => drawStockPage(section));
  };
}

// ---------- ตั้งค่า ----------
function drawSettings() {
  const box = $('#settings');
  let steps = S.approvers.map((x) => ({ ...x }));
  let people = S.staff.map((x) => ({ ...x }));
  show(box, `<h1>ตั้งค่า</h1><div class="row">${manageTabs('settings')}</div><div class="two even"><form class="card" id="setForm"></form><form class="card" id="staffForm"></form></div>`);
  const form = $('#setForm');
  const staff = $('#staffForm');
  show(form, `<h2>ประกาศและลำดับการอนุมัติ</h2>${field('ประกาศหน้าแรก', `<textarea name="announcement" maxlength="300" placeholder="เว้นว่างถ้าไม่มีประกาศ">${esc(S.announcement)}</textarea>`)}${field('ใครบันทึกผลแทนผู้อนุมัติได้', select('recorders', S.recorderChoices, S.recorders))}
    <h3>ลำดับการอนุมัติ</h3><p class="mut">ขั้นที่ 1 ส่งคำขอ และขั้นที่ 2 เจ้าหน้าที่ตรวจ มีเสมอ ขั้นต่อจากนั้นปรับได้ที่นี่ มีผลกับคำขอใหม่เท่านั้น</p><div class="stack" data-p="steps"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มขั้น</button><button class="btn main big wide">บันทึกการตั้งค่า</button>`);
  const drawSteps = () => show($('[data-p=steps]', form), steps.map((s, i) => `<div class="part"><div class="split"><b>ขั้นที่ ${i + 3}</b><div class="row"><button type="button" class="btn icon ghost" data-move="${i}|-1" aria-label="เลื่อนขึ้น" ${i ? '' : 'disabled'}>${icon('up')}</button><button type="button" class="btn icon ghost" data-move="${i}|1" aria-label="เลื่อนลง" ${i < steps.length - 1 ? '' : 'disabled'}>${icon('down')}</button><button type="button" class="btn icon ghost bad-text" data-drop="${i}" aria-label="ลบขั้น ${esc(s.name)}">${icon('x')}</button></div></div>
    <div class="fields">${field('ชื่อขั้น', `<input data-i="${i}" data-k="name" value="${esc(s.name)}" maxlength="60" required>`, 'f7 m7', true)}${field('ชื่อย่อ', `<input data-i="${i}" data-k="short" value="${esc(s.short)}" maxlength="16" required>`, 'f5 m5', true)}${field('ชื่อผู้อนุมัติ (แสดงในใบอนุญาต)', `<input data-i="${i}" data-k="person" value="${esc(s.person)}" maxlength="100">`)}${field('อีเมลแจ้งเตือน (ถ้าต้องการ)', `<input type="email" data-i="${i}" data-k="email" value="${esc(s.email)}">`)}</div>
    <label class="switch"><span>ใช้ขั้นนี้</span><input type="checkbox" role="switch" data-i="${i}" data-k="active" ${s.active !== 'ปิด' ? 'checked' : ''}></label></div>`).join('') || note('warn', 'ไม่มีขั้นอนุมัติ คำขอจะอนุมัติทันทีเมื่อเจ้าหน้าที่ตรวจครบ'));
  drawSteps();
  form.oninput = (e) => { const { i, k } = e.target.dataset; if (i) steps[i][k] = k === 'active' ? (e.target.checked ? 'ใช้' : 'ปิด') : e.target.value; };
  form.onclick = (e) => {
    const b = e.target.closest('[data-move],[data-drop],[data-add]');
    if (!b) return;
    if (b.dataset.move) { const [i, by] = b.dataset.move.split('|').map(Number); [steps[i], steps[i + by]] = [steps[i + by], steps[i]]; } else if (b.dataset.drop) steps.splice(Number(b.dataset.drop), 1); else steps.push({ id: '', name: '', short: '', person: '', email: '', active: 'ใช้' });
    drawSteps();
  };
  form.onsubmit = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(form)); act(['กำลังบันทึกการตั้งค่า'], 'บันทึกไม่สำเร็จ', 'บันทึกการตั้งค่าแล้ว', () => api('staffSaveSettings', { announcement: f.announcement, recorders: f.recorders, approvers: steps }), drawSettings); };

  const ROLES = [[SECTION.building, 'อาคารสถานที่'], [SECTION.av, 'โสตฯ'], [FULL, 'สิทธิ์เต็ม ทำได้ทั้งสองส่วน'], ['ผู้บริหาร', 'ผู้บริหาร ดูอย่างเดียว']];
  show(staff, `<h2>รายชื่อเจ้าหน้าที่และผู้บริหาร</h2><p class="mut">อีเมลแจ้งเตือนส่งถึงทุกคนในส่วนที่เกี่ยวข้อง และผู้ที่มีสิทธิ์เต็ม</p><div class="stack" data-p="people"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มเจ้าหน้าที่</button><button class="btn main big wide">บันทึกรายชื่อ</button>`);
  const drawPeople = () => show($('[data-p=people]', staff), people.map((p, i) => `<div class="part"><div class="fields">${field('ชื่อ', `<input data-i="${i}" data-k="name" value="${esc(p.name)}" maxlength="100" required>`, 'f6', true)}${field('สิทธิ์', `<select data-i="${i}" data-k="role">${options(ROLES, p.role)}</select>`, 'f6')}${field('อีเมลโรงเรียน', `<input type="email" data-i="${i}" data-k="email" value="${esc(p.email)}" required>`, '', true)}</div>
    ${p.email === S.me.email ? '<p class="mut">บัญชีของท่าน</p>' : `<div class="split">${S.me.owner && p.hasPassword !== undefined ? `<button type="button" class="btn ghost back" data-password="${esc(p.email)}">${p.hasPassword ? 'ตั้งรหัสผ่านใหม่ให้' : 'ตั้งรหัสผ่านให้'}</button>` : '<span></span>'}<button type="button" class="btn icon ghost bad-text" data-drop="${i}" aria-label="เอา ${esc(p.name)} ออก">${icon('x')}</button></div>`}</div>`).join(''));
  drawPeople();
  staff.oninput = (e) => { const { i, k } = e.target.dataset; if (i) people[i][k] = e.target.value; };
  staff.onclick = async (e) => {
    const b = e.target.closest('[data-drop],[data-add],[data-password]');
    if (!b) return;
    if (b.dataset.password) { givePassword(b.dataset.password); return; }
    if (b.dataset.drop) people.splice(Number(b.dataset.drop), 1); else people.push({ email: '', name: '', role: SECTION.building });
    drawPeople();
  };
  staff.onsubmit = (e) => { e.preventDefault(); act(['กำลังบันทึกรายชื่อ'], 'บันทึกไม่สำเร็จ', 'บันทึกรายชื่อแล้ว', () => api('staffSaveStaff', { rows: people.map(({ email, name, role }) => ({ email, name, role })), seen: S.staff }), drawSettings); };
}
async function givePassword(email) {
  const f = await ask('ตั้งรหัสผ่านให้เจ้าหน้าที่', `<p>${esc(email)}</p>${field('รหัสผ่านชั่วคราว', input('password', '', 'autocomplete="off" required'))}<p class="mut">อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข ระบบจะให้เจ้าตัวเปลี่ยนเมื่อเข้าใช้งานครั้งแรก</p>`, 'ตั้งรหัสผ่าน');
  if (f) act(['กำลังตั้งรหัสผ่าน'], 'ตั้งรหัสผ่านไม่สำเร็จ', 'ตั้งรหัสผ่านแล้ว', async () => { if (weak(f)) throw new Error(weak(f)); await api('staffSetPassword', email, await passwordKey(email, f.password)); return { text: 'แจ้งรหัสผ่านให้เจ้าตัวด้วยตัวท่านเอง' }; }, drawSettings);
}
