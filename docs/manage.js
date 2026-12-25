// จัดการข้อมูลหลัก: ห้อง โต๊ะและเก้าอี้ อุปกรณ์โสตฯ และการตั้งค่า

const OUTSIDE = 'นอกอาคาร';
const FLOORS = { 'อาคาร 1': 3, 'อาคาร 2': 3, 'อาคาร 3': 4, 'อาคาร 4': 4, 'อาคาร 5': 7, [OUTSIDE]: 0 }; // จำนวนชั้นของแต่ละอาคาร
/** ชั้นที่เลือกได้ของอาคาร อาคารที่พิมพ์เองให้เลือกได้ถึงชั้นสูงสุดที่มี */
const floorsOf = (building) => Array.from({ length: building in FLOORS ? FLOORS[building] : Math.max(...Object.values(FLOORS)) }, (_, i) => 'ชั้น ' + (i + 1));
const FIXTURES = ['โปรเจกเตอร์', 'จอทีวี', 'จอ LED', 'ไมค์', 'เครื่องเสียง', 'ไวท์บอร์ด', 'แอร์', 'คอมพิวเตอร์', 'ไฟเวที'];
const CLOSE_REASONS = ['ปิดปรับปรุงห้อง', 'วันหยุดราชการ', 'วันหยุดโรงเรียน', 'งานของโรงเรียน', 'ล้างเครื่องปรับอากาศ'];
const UNITS = ['ตัว', 'เครื่อง', 'ชุด', 'แผ่น', 'จอ', 'อัน'];
const STORES = ['ห้องเก็บของ อาคาร 1', 'ห้องโสตทัศนศึกษา', 'หอประชุม'];
const CATEGORY = { building: ['โต๊ะ', 'เก้าอี้', 'อื่น ๆ'], av: ['ภาพ', 'เสียง', 'คอมพิวเตอร์', 'ถ่ายภาพ'] };
const UNIT_STATES = ['พร้อมใช้', 'ยืมออก', 'ส่งซ่อม', 'ชำรุด'];
const SLOTS = { main: 'รูปหลัก', back: 'รูปมุมหลัง', stage: 'รูปเวที' };
const MANAGE = { text: '', room: null, item: null, part: 'news', open: false, shut: false }; // open = มือถือกำลังดูรายละเอียด, shut = ยุบรายการของหัวข้อที่เลือก
const known = (list, more) => [...new Set([...list, ...more.filter(Boolean)])];
const switchBox = (name, label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" role="switch" name="${name}" value="yes" ${on ? 'checked' : ''}></label>`;

/** หัวข้อทางซ้าย: [รหัส, หน้า, ไอคอน, ชื่อ, สรุป] โสตฯ มีหัวข้ออุปกรณ์อย่างเดียว */
function manageSections() {
  const count = (section) => S.items.filter((i) => i.section === section).length + ' รายการ';
  const gear = ['gear', 'gear', 'mic', 'อุปกรณ์โสตฯ', count('av')];
  if (isAv()) return [gear];
  const stock = [['rooms', 'rooms', 'door', 'สถานที่', S.rooms.length + ' แห่ง'], ['stock', 'stock', 'grid', 'โต๊ะและเก้าอี้', count('building')]];
  if (!S.can.manage) return S.can.av ? [...stock, gear] : stock;
  return [...stock, gear, ['news', 'settings', 'info', 'ประกาศหน้าแรก', S.announcement ? 'กำลังแสดงประกาศ' : 'ไม่มีประกาศ'],
    ['steps', 'settings', 'ok', 'ลำดับการอนุมัติ', groupSteps(S.approvers.filter((x) => x.active !== 'ปิด')).length + 2 + ' ขั้น'], ['people', 'settings', 'users', 'เจ้าหน้าที่และผู้บริหาร', S.staff.length + ' คน']];
}
/** หัวข้อหลักเป็นการ์ดทางซ้าย การ์ดที่เลือกขยายเป็นรายการและกดซ้ำเพื่อยุบ ส่วนรายละเอียดอยู่ทางขวา มือถือแสดงทีละฝั่ง */
function manageFrame(box, key, list, body) {
  show(box, `<h1>${isAv() ? 'อุปกรณ์โสตฯ' : 'ข้อมูลหลัก'}</h1><div class="master ${MANAGE.open ? 'open' : ''}"><nav class="mlist" aria-label="หัวข้อข้อมูล">${manageSections().map(([k, , i, title, sum]) => `<div class="mcard ${k === key ? 'on' : ''} ${k === key && list && !MANAGE.shut ? 'wide' : ''}"><button type="button" class="mhead" data-section="${k}" ${k === key ? 'aria-current="true"' : ''} ${k === key && list ? `aria-expanded="${!MANAGE.shut}"` : ''}>${icon(i)}<span><b>${title}</b><small>${sum}</small></span>${icon(k === key && list ? 'down' : 'right')}</button>${k === key && list ? `<div class="mitems" ${MANAGE.shut ? 'hidden' : ''}>${list}</div>` : ''}</div>`).join('')}</nav>
    <div class="mbody stack"><button type="button" class="btn ghost back mback" data-back>${icon('left')}กลับไปรายการ</button>${body}</div></div>`);
  const filter = () => { const q = MANAGE.text.toLowerCase(); $$('.mitem[data-find]', box).forEach((b) => { b.hidden = !b.dataset.find.includes(q); }); };
  filter();
  const picked = $('.mitem.on', box);
  if (picked) { const l = picked.parentNode; l.scrollTop = picked.offsetTop - l.offsetTop - 60; }
  box.oninput = (e) => { if (e.target.name === 'find') { MANAGE.text = e.target.value; filter(); } };
  box.onclick = (e) => {
    const b = e.target.closest('[data-section],[data-room],[data-item],[data-back]');
    if (!b) return;
    if (b.dataset.section === key && list) { // ยุบหรือขยายโดยไม่วาดใหม่ ข้อมูลที่กรอกค้างทางขวาไม่หาย
      MANAGE.shut = !MANAGE.shut;
      $('.mitems', box).hidden = MANAGE.shut;
      b.parentNode.classList.toggle('wide', !MANAGE.shut);
      b.setAttribute('aria-expanded', String(!MANAGE.shut));
    } else if (b.dataset.section) {
      MANAGE.shut = false;
      const [k, page] = manageSections().find((x) => x[0] === b.dataset.section);
      if (page === 'settings') MANAGE.part = k;
      MANAGE.text = '';
      openManage(page, page === 'settings');
      $('.mhead[aria-current]', $('#' + page)).focus({ preventScroll: true });
    } else if (b.dataset.room) { MANAGE.room = b.dataset.room; openManage('rooms', true); } else if (b.dataset.item) { MANAGE.item = b.dataset.item; openManage(box.id, true); } else openManage(box.id, false);
  };
}
/** detail = มือถือเปิดฝั่งรายละเอียดทันที */
function openManage(page, detail) {
  const y = scrollY;
  MANAGE.open = detail;
  showPage(page, parentOf(page));
  DRAW[page]();
  if (innerWidth > 1000) scrollTo(0, y); // จอกว้างเห็นทั้งสองฝั่ง หน้าไม่ต้องกระโดด
  if (detail) { const h = $('.editor h2', $('#' + page)); h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
const itemButton = (kind, id, on, title, sub, more, find) => `<button type="button" class="mitem ${on ? 'on' : ''}" data-${kind}="${esc(id)}" data-find="${esc(find.toLowerCase())}" ${on ? 'aria-current="true"' : ''}><span><b>${esc(title)}</b><small>${esc(sub)}</small></span>${more}</button>`;
const findBox = (count, hint) => (count > 6 ? `<label class="search">${icon('find')}<span class="vh">ค้นหา</span><input type="search" name="find" value="${esc(MANAGE.text)}" placeholder="${hint}"></label>` : '');
const addButton = (kind, label) => `<button type="button" class="btn wide" data-${kind}="new">${icon('plus')}${label}</button>`;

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
  const list = S.rooms.map((r) => {
    const off = closureOn(S.closures, r.id, { date: today(), startTime: clock(), endTime: clock() + '~' });
    return itemButton('room', r.id, r.id === MANAGE.room, r.name, `${r.type} · ${r.seats} ที่นั่ง`, r.active === 'ปิด' ? pill('off', 'ปิด') : off ? pill('off', 'ถึง ' + dayShort(off.endDate)) : '', r.name + r.building + r.type);
  }).join('');
  manageFrame(box, 'rooms', findBox(S.rooms.length, 'ค้นหาชื่อ อาคาร ประเภท') + `<div class="mscroll">${list}</div>` + addButton('room', 'เพิ่มสถานที่'), '<form class="card editor"></form>');
  roomForm($('.editor', box), S.rooms.find((r) => r.id === MANAGE.room));
}
function roomForm(form, seen) {
  const r = seen || { name: '', type: ROOM_TYPES[0], building: '', floor: '', seats: '', width: '', length: '', stageWidth: 0, stageDepth: 0, openFrom: '07:00', openTo: '18:00', fixtures: [], section: 'building', active: 'ใช้' };
  let closures = seen ? closuresOf(seen.id) : [];
  const num = (name, label, step, cls, min, must = true) => field(label, input(name, r[name], `type="number" min="${min}" step="${step}" inputmode="decimal" ${must ? 'required' : ''}`), cls, must);
  const others = r.fixtures.filter((f) => !FIXTURES.includes(f));
  show(form, `<div class="split"><h2>${seen ? esc(r.name) : 'เพิ่มสถานที่'}</h2>${switchBox('active', 'เปิดให้จอง', r.active !== 'ปิด')}</div>
    <div class="halves"><div class="stack">${seen ? `<div class="photos">${Object.keys(SLOTS).map((k) => `<button type="button" class="photo" data-photo="${k}">${photoOf(r.id, k) ? `<img src="${photoOf(r.id, k)}" alt="${SLOTS[k]} กดเพื่อเปลี่ยน">` : `<span>${icon('plus')}<br>${SLOTS[k]}</span>`}</button>`).join('')}</div>` : note('', 'บันทึกสถานที่ก่อน แล้วจึงเพิ่มรูปได้')}
    <div class="fields">${field('ชื่อสถานที่', input('name', r.name, 'maxlength="80" required pattern=".*\\S.*"'), 'f7', true)}${otherField('type', 'ประเภท', known(ROOM_TYPES, S.rooms.map((x) => x.type)), r.type, 'f5', true, '')}
      ${otherField('building', 'อาคาร', known(Object.keys(FLOORS), S.rooms.map((x) => x.building)), r.building, 'f6 m6')}<label class="field f6 m6" data-p="floor"><span>ชั้น</span><select name="floor"></select></label>
      ${num('seats', 'ความจุ (ที่นั่ง)', 1, 'f4', 1)}${num('width', 'กว้าง (เมตร)', 0.1, 'f4 m6', 3)}${num('length', 'ยาว (เมตร)', 0.1, 'f4 m6', 3)}
      ${num('stageWidth', 'เวทีกว้าง (เมตร)', 0.1, 'f6 m6', 0, false)}${num('stageDepth', 'เวทีลึก (เมตร)', 0.1, 'f6 m6', 0, false)}
      ${field('เปิดให้จองตั้งแต่', select('openFrom', timesWith(r.openFrom), r.openFrom), 'f6 m6')}${field('ถึงเวลา', select('openTo', timesWith(r.openTo), r.openTo), 'f6 m6')}
      ${field('ส่วนที่ดูแลและตรวจคำขอ', select('section', Object.entries(SECTION), r.section))}</div>
    <p class="mut">กว้างคือด้านที่ขนานกับเวที ตัวช่วยสร้างผังใช้ขนาดนี้คำนวณ สถานที่ที่ไม่มีเวทีใส่ 0</p></div>
    <div class="stack"><div><h3>อุปกรณ์ประจำสถานที่</h3><div class="ticks">${FIXTURES.map((f) => `<label class="check"><input type="checkbox" name="fixtures" value="${f}" ${r.fixtures.includes(f) ? 'checked' : ''}><span>${f}</span></label>`).join('')}</div>${field('อื่น ๆ (คั่นด้วยจุลภาค)', input('more', others.join(', '), 'maxlength="300"'))}</div>
    <div class="stack"><h3>ช่วงเวลาปิดใช้งาน</h3><div class="stack" data-p="closures"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มช่วงปิดใช้งาน</button></div></div></div>
    <button class="btn main big wide">บันทึกข้อมูลสถานที่</button>`);
  const drawClosures = (changed) => show($('[data-p=closures]', form), (closures.map((c, i) => `<div class="off-row"><span><b>${c.startDate === c.endDate ? dayFull(c.startDate) : dayShort(c.startDate) + ' ถึง ' + dayYear(c.endDate)}</b> · ${c.startTime ? span(c) + ' น.' : 'ทั้งวัน'}<br><span class="mut">${esc(c.reason)}${c.roomId === '*' ? ' · ทุกห้อง' : ''}</span></span><button type="button" class="btn icon ghost bad-text" data-drop="${i}" aria-label="ลบช่วงปิด ${esc(c.reason)}">${icon('x')}</button></div>`).join('') || '<p class="mut">ไม่มีช่วงปิด</p>') + (changed ? note('warn', 'ยังไม่มีผลจนกว่าจะกดบันทึกข้อมูลสถานที่') : ''));
  drawClosures();
  const drawFloors = () => {
    const { building, floor } = form.elements;
    // ค่าที่บันทึกไว้เดิมต้องไม่หาย แม้ไม่ตรงกับจำนวนชั้นของอาคาร
    const list = known(floorsOf(building.value), building.value === r.building ? [r.floor] : []);
    const now = floor.value || (building.value === r.building ? r.floor : '');
    show(floor, options([['', building.value ? 'ไม่ระบุ' : 'เลือกอาคารก่อน'], ...(building.value ? list : [])], list.includes(now) ? now : ''));
    $('[data-p=floor]', form).hidden = !!building.value && !list.length;
  };
  drawFloors();
  form.elements.building.addEventListener('change', drawFloors);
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
    act(['กำลังตรวจข้อมูล', 'กำลังบันทึกสถานที่'], 'บันทึกสถานที่ไม่สำเร็จ', 'บันทึกข้อมูลสถานที่แล้ว', async () => {
      const out = await api('staffSaveRoom', { room, seen, closures: [...past, ...closures] }).catch((err) => {
        // Apps Script รุ่นก่อนรับเฉพาะประเภทตั้งต้น
        if (/เลือกประเภทห้อง/.test(err.message)) err.message = 'ประเภทที่ตั้งเองบันทึกได้หลังวางไฟล์ Tables รุ่นใหม่ใน Apps Script และกด Deploy';
        throw err;
      });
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
  const bad = av ? S.units.filter((u) => u.state === 'ส่งซ่อม' || u.state === 'ชำรุด').map((u) => [u.code, (all.find((i) => i.id === u.itemId) || {}).name + (u.note ? ' · ' + u.note : ''), u.state]) : all.filter((i) => i.broken).map((i) => [`${i.name} ${i.broken} ${i.unit}`, i.repairNote || 'ไม่ได้ระบุอาการ', 'ส่งซ่อม']);
  const list = all.map((i) => {
    const c = counts(i);
    return itemButton('item', i.id, i.id === MANAGE.item, i.name, `พร้อมใช้ ${c.ready} จาก ${c.total} ${i.unit}`, i.active === 'ปิด' ? pill('off', 'ปิด') : i.usable <= i.lowAt && i.lowAt ? pill('wait', 'เหลือน้อย') : c.broken ? pill('no', 'ซ่อม ' + c.broken) : '', i.name + i.store + i.category + S.units.filter((u) => u.itemId === i.id).map((u) => u.code).join());
  }).join('');
  manageFrame(box, av ? 'gear' : 'stock', findBox(all.length, av ? 'ค้นหาชื่อหรือรหัส' : 'ค้นหาชื่อหรือที่เก็บ') + `<div class="mscroll">${list}</div>` + addButton('item', av ? 'เพิ่มอุปกรณ์' : 'เพิ่มรายการ'), `<form class="card editor"></form>
    ${bad.length ? `<div class="card"><h2>${av ? 'รายการชำรุดและส่งซ่อม' : 'ส่งซ่อม'}</h2><ul class="list">${bad.map(([a, b, x]) => `<li><span><b>${esc(a)}</b><br><span class="mut">${esc(b)}</span></span>${pill(x === 'ชำรุด' ? 'no' : 'wait', x)}</li>`).join('')}</ul></div>` : ''}`);
  itemForm($('.editor', box), section, all.find((i) => i.id === MANAGE.item));
}
function itemForm(form, section, seen) {
  const av = section === 'av';
  const i = seen || { name: '', category: CATEGORY[section][0], unit: '', total: 0, broken: 0, repairNote: '', store: '', lowAt: 0, active: 'ใช้' };
  let units = seen ? S.units.filter((u) => u.itemId === i.id).map((u) => ({ ...u })) : [];
  const c = seen && counts(i);
  const n = (name, label, cls, must = true) => field(label, input(name, i[name], `type="number" min="0" max="9999" inputmode="numeric" ${must ? 'required' : ''}`), cls, must);
  show(form, `<div class="split"><h2>${seen ? esc(i.name) : av ? 'เพิ่มอุปกรณ์' : 'เพิ่มรายการ'}</h2>${switchBox('active', 'เปิดให้ขอใช้', i.active !== 'ปิด')}</div>${c ? `<div class="trio"><div class="a"><b>${c.ready}</b>พร้อมใช้</div><div class="b"><b>${c.used}</b>${av ? 'ใช้หรือยืมออก' : 'ใช้วันนี้'}</div><div class="c"><b>${c.broken}</b>ซ่อมหรือชำรุด</div></div>${meter(c)}<p class="mut">จำนวนที่ใช้วันนี้นับจากการจองให้เอง</p>` : ''}
    <div class="${av || i.role === 'table' ? 'halves' : ''}"><div class="fields">${av ? '' : n('total', 'จำนวนทั้งหมด', 'f6 m6') + n('broken', 'ซ่อมหรือชำรุด', 'f6 m6')}
      ${field('ชื่อ', input('name', i.name, 'maxlength="60" required'), '', true)}${otherField('category', 'หมวด', known(CATEGORY[section], S.items.filter((x) => x.section === section).map((x) => x.category)), i.category, 'f6 m6')}${otherField('unit', 'หน่วยนับ', known(UNITS, S.items.map((x) => x.unit)), i.unit, 'f6 m6')}
      ${otherField('store', 'ที่เก็บ', known(STORES, S.items.map((x) => x.store)), i.store, 'f6 m6', false)}${n('lowAt', 'แจ้งเตือนเมื่อเหลือ', 'f6 m6', false)}${av ? '' : field('อาการที่ส่งซ่อม', input('repairNote', i.repairNote, 'maxlength="200"'))}</div>
    ${i.role === 'table' ? `<div class="box"><h3>ค่าที่ตัวช่วยสร้างผังใช้</h3><div class="fields">${field('ความยาวโต๊ะ', select('tableCm', [60, 75, 90, 120, 150, 180, 240].map((x) => [x, x + ' ซม.']), i.tableCm), 'f6 m6')}${field('เก้าอี้ต่อด้าน', select('perSide', [1, 2, 3, 4].map((x) => [x, x + ' ตัว']), i.perSide), 'f6 m6')}</div><p class="mut" data-p="per"></p></div>` : ''}
    ${av ? `<div class="stack"><h3>สถานะรายชิ้น</h3><div class="stack" data-p="units"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มชิ้น</button></div>` : ''}</div><button class="btn main big wide">บันทึกข้อมูล</button>`);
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
  const part = MANAGE.part;
  manageFrame(box, part, '', '<form class="card editor"></form>');
  const form = $('.editor', box);
  // ประกาศกับลำดับการอนุมัติบันทึกด้วยคำสั่งเดียวกัน ส่วนที่ไม่ได้เปิดอยู่ส่งค่าเดิม
  const saveSettings = (change) => act(['กำลังบันทึกการตั้งค่า'], 'บันทึกไม่สำเร็จ', 'บันทึกการตั้งค่าแล้ว', () => api('staffSaveSettings', { announcement: S.announcement, recorders: S.recorders, checker: S.checker && S.checker.name, approvers: S.approvers, ...change }), drawSettings);
  // แถวที่ขยายอยู่ ช่องที่กรอกไม่ครบในแถวที่พับไว้ต้องเปิดให้เห็น
  const opened = new Set();
  form.addEventListener('invalid', (e) => { const d = e.target.closest('details'); if (d) d.open = true; }, true);
  form.addEventListener('toggle', (e) => { if (!e.target.dataset.row) return; const x = (part === 'steps' ? steps : people)[e.target.dataset.row]; if (e.target.open) opened.add(x); else opened.delete(x); }, true);
  const fold = (x, i, title, sub, more, content) => `<details class="fold" data-row="${i}" ${opened.has(x) ? 'open' : ''}><summary><span><b>${title}</b><small>${sub}</small></span>${more}${icon('down')}</summary><div class="stack">${content}</div></details>`;
  if (part === 'news') {
    show(form, `<h2>ประกาศหน้าแรก</h2>${field('ข้อความประกาศ', `<textarea name="announcement" maxlength="300" placeholder="เว้นว่างถ้าไม่มีประกาศ">${esc(S.announcement)}</textarea>`)}<p class="mut">แสดงบนหน้าภาพรวมของครูทุกคน</p><button class="btn main big wide">บันทึกประกาศ</button>`);
    form.onsubmit = (e) => { e.preventDefault(); saveSettings({ announcement: form.elements.announcement.value }); };
    return;
  }
  if (part === 'people') { peopleForm(); return; }
  show(form, `<h2>ลำดับการอนุมัติ</h2>${field('ใครบันทึกผลแทนผู้อนุมัติได้', select('recorders', S.recorderChoices.map((x) => [x, recorderName(x)]), S.recorders))}
    <p class="mut">ขั้นที่ 1 ส่งคำขอ และขั้นที่ 2 เจ้าหน้าที่ตรวจ มีเสมอ ขั้นที่ 3 หัวหน้างานได้รับเฉพาะคำขอที่ใช้งานของตน ถ้าใช้ทั้งสองงานต้องอนุมัติครบทั้งสองคน การแก้ลำดับมีผลกับคำขอใหม่เท่านั้น</p><p class="mut">ลายเซ็นขึ้นในบันทึกข้อความเฉพาะขั้นที่บันทึกผลแล้ว ถ่ายหรือสแกนจากกระดาษขาว ระบบลบพื้นหลังให้</p>${checkerFold()}<div class="stack tight" data-p="steps"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มขั้น</button><button class="btn main big wide">บันทึกลำดับการอนุมัติ</button>`);
  const heads = steps.filter((s) => s.section).length;
  // ลายเซ็นที่เปลี่ยนแต่ยังไม่บันทึก { รหัสขั้น: รูป หรือว่าง = ลบ }
  const signs = {};
  const firstName = (id) => (id === 'CHECK' ? S.checker && S.checker.name : (S.approvers.find((x) => x.id === id) || {}).person) || '';
  const nameNow = (id) => (id === 'CHECK' ? form.elements.checker && form.elements.checker.value : (steps.find((x) => x.id === id) || {}).person) || '';
  // เปลี่ยนชื่อแล้วไม่ใช้ลายเซ็นของคนเดิม
  const signOf = (id) => (id in signs ? signs[id] : S.signatures && nameNow(id).trim() === firstName(id) ? S.signatures[id] || '' : '');
  const signBox = (id) => {
    if (!S.signatures) return note('warn', 'อัปโหลดลายเซ็นได้หลังวางโค้ดรุ่นใหม่ใน Apps Script และกด Deploy');
    if (!id) return '<p class="mut">บันทึกขั้นนี้ก่อน แล้วจึงอัปโหลดลายเซ็น</p>';
    const image = signOf(id);
    return `<b>ลายเซ็น</b>${image ? `<img class="signature" src="${esc(image)}" alt="ลายเซ็นของ ${esc(nameNow(id))}">` : '<p class="mut">ยังไม่มีลายเซ็น ในใบจะเว้นเส้นไว้ให้เซ็นด้วยปากกา</p>'}
      <div class="row"><button type="button" class="btn small" data-sign="${esc(id)}">${icon('clip')}${image ? 'เปลี่ยนลายเซ็น' : 'อัปโหลดลายเซ็น'}</button>${image ? `<button type="button" class="btn small bad-text" data-unsign="${esc(id)}">${icon('x')}ลบลายเซ็น</button>` : ''}</div>${id in signs ? '<p class="mut">ยังไม่ได้บันทึก กดปุ่มบันทึกด้านล่างเมื่อเสร็จ</p>' : ''}`;
  };
  const signPart = (id) => `<div class="stack tight" data-signbox="${esc(id)}">${signBox(id)}</div>`;
  const drawSign = (id) => { const box = $(`[data-signbox="${CSS.escape(id)}"]`, form); if (box) show(box, signBox(id)); };
  const drawSteps = () => show($('[data-p=steps]', form), steps.map((s, i) => fold(s, i, `ขั้นที่ ${s.section ? 3 : i + 3 - Math.max(0, heads - 1)} ${esc(s.name)}`, esc(s.person || 'ยังไม่ได้ใส่ชื่อผู้อนุมัติ'), s.active === 'ปิด' ? pill('off', 'ไม่ใช้') : signOf(s.id) ? pill('ok', 'มีลายเซ็น') : '', `<div class="fields">${field('ชื่อขั้น', `<input data-i="${i}" data-k="name" value="${esc(s.name)}" maxlength="60" required>`, 'f8 m7', true)}${field('ชื่อย่อ', `<input data-i="${i}" data-k="short" value="${esc(s.short)}" maxlength="16" required>`, 'f4 m5', true)}${field('ชื่อผู้อนุมัติ (แสดงในบันทึกข้อความ)', `<input data-i="${i}" data-k="person" value="${esc(s.person)}" maxlength="100">`, 'f6')}${field('อีเมลแจ้งเตือน (ถ้าต้องการ)', `<input type="email" data-i="${i}" data-k="email" value="${esc(s.email)}">`, 'f6')}</div>${signPart(s.id)}
    <label class="switch"><span>ใช้ขั้นนี้</span><input type="checkbox" role="switch" data-i="${i}" data-k="active" ${s.active !== 'ปิด' ? 'checked' : ''}></label>
    ${s.section ? '' : `<div class="row"><button type="button" class="btn small" data-move="${i}|-1" ${i > heads ? '' : 'disabled'}>${icon('up')}เลื่อนขึ้น</button><button type="button" class="btn small" data-move="${i}|1" ${i < steps.length - 1 ? '' : 'disabled'}>${icon('down')}เลื่อนลง</button><button type="button" class="btn small bad-text" data-drop="${i}">${icon('x')}ลบขั้นนี้</button></div>`}`)).join('') || note('warn', 'ไม่มีขั้นอนุมัติ คำขอจะอนุมัติทันทีเมื่อเจ้าหน้าที่ตรวจครบ'));
  drawSteps();
  drawSign('CHECK');
  form.oninput = (e) => {
    const { i, k } = e.target.dataset;
    if (i) steps[i][k] = k === 'active' ? (e.target.checked ? 'ใช้' : 'ปิด') : e.target.value;
    const id = e.target.name === 'checker' ? 'CHECK' : k === 'person' ? steps[i].id : '';
    if (id) { delete signs[id]; drawSign(id); }
  };
  form.onclick = (e) => {
    const b = e.target.closest('[data-move],[data-drop],[data-add],[data-sign],[data-unsign]');
    if (!b) return;
    if (b.dataset.unsign) { signs[b.dataset.unsign] = ''; drawSign(b.dataset.unsign); return; }
    if (b.dataset.sign) { pickSign(b.dataset.sign); return; }
    if (b.dataset.move) { const [i, by] = b.dataset.move.split('|').map(Number); [steps[i], steps[i + by]] = [steps[i + by], steps[i]]; } else if (b.dataset.drop) steps.splice(Number(b.dataset.drop), 1); else { steps.push({ id: '', name: '', short: '', person: '', email: '', active: 'ใช้' }); opened.add(steps[steps.length - 1]); }
    drawSteps();
  };
  form.onsubmit = (e) => { e.preventDefault(); saveSettings({ recorders: form.elements.recorders.value, approvers: steps, ...(S.checker ? { checker: form.elements.checker.value } : {}), ...(S.signatures ? { signatures: signs } : {}) }); };

  function pickSign(id) {
    if (!nameNow(id).trim() && !(id === 'CHECK' && S.checker.first)) { show($(`[data-signbox="${CSS.escape(id)}"]`, form), note('warn', 'ใส่ชื่อก่อน แล้วจึงอัปโหลดลายเซ็น') + signBox(id)); return; }
    chooseFile('image/jpeg,image/png', async (file) => {
      try { signs[id] = await signaturePicture(file); drawSign(id); } catch (err) { show($(`[data-signbox="${CSS.escape(id)}"]`, form), note('no', esc(err.message)) + signBox(id)); }
    });
  }

  /** ขั้นที่ 2 เจ้าหน้าที่คนเดียวตรวจทั้งคำขอ ระบบหลังบ้านรุ่นเก่ายังเก็บชื่อนี้ไม่ได้ */
  function checkerFold() {
    const c = S.checker;
    return `<details class="fold" open><summary><span><b>ขั้นที่ 2 เจ้าหน้าที่ตรวจ</b><small>${esc(checkerName() || 'ยังไม่ได้ใส่ชื่อเจ้าหน้าที่')}</small></span>${icon('down')}</summary><div class="stack">${c
      ? `${field('ชื่อเจ้าหน้าที่ผู้ตรวจ', input('checker', c.name, `maxlength="100" placeholder="${esc(c.first || 'ชื่อ-สกุล')}"`))}<p class="mut">ตรวจทั้งงานอาคารสถานที่และงานโสตฯ ชื่อแสดงในสถานะของคำขอและในบันทึกข้อความ ถ้าเว้นว่าง ใช้คนแรกในรายชื่อเจ้าหน้าที่</p><div class="stack tight" data-signbox="CHECK"></div>`
      : note('warn', 'ใส่ชื่อได้หลังวางโค้ดรุ่นใหม่ใน Apps Script และกด Deploy')}</div></details>`;
  }

  function peopleForm() {
    const ROLES = [[SECTION.building, 'เจ้าหน้าที่ ตรวจคำขอและดูแลทั้งสองส่วน'], [SECTION.av, 'โสตฯ ดูแลเฉพาะอุปกรณ์และงานโสตฯ'], [FULL, 'สิทธิ์เต็ม ทำได้ทุกอย่างและตั้งค่าระบบ'], ['ผู้บริหาร', 'ผู้บริหาร ดูอย่างเดียว']];
    show(form, `<h2>เจ้าหน้าที่และผู้บริหาร</h2><p class="mut">เจ้าหน้าที่และผู้มีสิทธิ์เต็มได้รับอีเมลทุกคำขอ ผู้ดูแลงานโสตฯ ได้รับเฉพาะคำขอที่ใช้งานโสตฯ</p><div class="stack tight" data-p="people"></div><button type="button" class="btn wide" data-add>${icon('plus')}เพิ่มเจ้าหน้าที่</button><button class="btn main big wide">บันทึกรายชื่อ</button>`);
    const drawPeople = () => show($('[data-p=people]', form), people.map((p, i) => fold(p, i, esc(p.name) || 'เจ้าหน้าที่ใหม่', esc(p.email), `<span class="tag">${esc(roleName(p.role))}</span>` + (p.hasPassword === false ? pill('wait', 'ยังไม่ตั้งรหัส') : ''), `<div class="fields">${field('ชื่อ', `<input data-i="${i}" data-k="name" value="${esc(p.name)}" maxlength="100" required>`, 'f6', true)}${field('สิทธิ์', `<select data-i="${i}" data-k="role">${options(ROLES, p.role)}</select>`, 'f6')}${field('อีเมลโรงเรียน', `<input type="email" data-i="${i}" data-k="email" value="${esc(p.email)}" required>`, '', true)}</div>
      ${p.email === S.me.email ? '<p class="mut">บัญชีของท่าน</p>' : `<div class="row">${S.me.owner && p.hasPassword !== undefined ? `<button type="button" class="btn small" data-password="${esc(p.email)}">${p.hasPassword ? 'ตั้งรหัสผ่านใหม่ให้' : 'ตั้งรหัสผ่านให้'}</button>` : ''}<button type="button" class="btn small bad-text" data-drop="${i}">${icon('x')}เอาออกจากรายชื่อ</button></div>`}`)).join(''));
    drawPeople();
    form.oninput = (e) => { const { i, k } = e.target.dataset; if (i) people[i][k] = e.target.value; };
    form.onclick = async (e) => {
      const b = e.target.closest('[data-drop],[data-add],[data-password]');
      if (!b) return;
      if (b.dataset.password) { givePassword(b.dataset.password); return; }
      if (b.dataset.drop) people.splice(Number(b.dataset.drop), 1); else { people.push({ email: '', name: '', role: SECTION.building }); opened.add(people[people.length - 1]); }
      drawPeople();
    };
    form.onsubmit = (e) => { e.preventDefault(); act(['กำลังบันทึกรายชื่อ'], 'บันทึกไม่สำเร็จ', 'บันทึกรายชื่อแล้ว', () => api('staffSaveStaff', { rows: people.map(({ email, name, role }) => ({ email, name, role })), seen: S.staff }), drawSettings); };
  }
}
async function givePassword(email) {
  const f = await ask('ตั้งรหัสผ่านให้เจ้าหน้าที่', `<p>${esc(email)}</p>${field('รหัสผ่านชั่วคราว', input('password', '', 'autocomplete="off" required'))}<p class="mut">อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข ระบบจะให้เจ้าตัวเปลี่ยนเมื่อเข้าใช้งานครั้งแรก</p>`, 'ตั้งรหัสผ่าน');
  if (f) act(['กำลังตั้งรหัสผ่าน'], 'ตั้งรหัสผ่านไม่สำเร็จ', 'ตั้งรหัสผ่านแล้ว', async () => { if (weak(f)) throw new Error(weak(f)); await api('staffSetPassword', email, await passwordKey(email, f.password)); return { text: 'แจ้งรหัสผ่านให้เจ้าตัวด้วยตัวท่านเอง' }; }, drawSettings);
}
