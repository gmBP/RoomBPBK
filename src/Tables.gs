// ข้อมูลหลักที่เจ้าหน้าที่แก้ผ่านหน้าเว็บ: ห้อง ช่วงปิดใช้งาน อุปกรณ์ เจ้าหน้าที่ และตั้งค่า

const PHOTO_SLOTS = ['main', 'back', 'stage'];
const inUse_ = (v) => (v === true || v === ACTIVE ? ACTIVE : INACTIVE);

/** seen คือข้อมูลที่ผู้ใช้เห็นก่อนแก้ กันเขียนทับการแก้ไขของคนอื่น */
function checkSeen_(before, seen) {
  // เทียบเป็นข้อความเรียงตามชื่อช่อง เพราะลำดับช่องหลังส่งผ่าน JSON อาจไม่เหมือนเดิม
  const flat = (o) => JSON.stringify(Object.keys(before).filter((k) => k !== 'row').sort().map((k) => [k, (o || {})[k]]));
  if (flat(before) !== flat(seen)) throw userError_('ข้อมูลนี้ถูกแก้ระหว่างที่ท่านเปิดอยู่ กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง');
}

/** input = { room, seen, closures } closures คือช่วงปิดทั้งหมดของห้องนี้รวมช่วงที่ปิดทุกห้อง */
function staffSaveRoom_(token, input) {
  const me = requireStaff_(token, [ROLE.BUILDING, ROLE.FULL]);
  const x = input.room;
  const room = {
    name: text_(x.name, 'ชื่อห้อง', 80, true), type: text_(x.type, 'ประเภทสถานที่', 60, true),
    building: text_(x.building, 'อาคาร', 60, true), floor: text_(x.floor, 'ชั้น', 20), seats: whole_(x.seats, 'ความจุ', 1, 5000),
    width: metres_(x.width, 'ความกว้างห้อง', 3, 60), length: metres_(x.length, 'ความยาวห้อง', 3, 60),
    stageWidth: metres_(x.stageWidth, 'ความกว้างเวที', 0, 60), stageDepth: metres_(x.stageDepth, 'ความลึกเวที', 0, 30),
    openFrom: time_(x.openFrom, 'เวลาเปิดจอง'), openTo: time_(x.openTo, 'เวลาปิดจอง'),
    fixtures: (Array.isArray(x.fixtures) ? x.fixtures.slice(0, 30) : []).map((f) => text_(f, 'อุปกรณ์ประจำห้อง', 60)).filter(Boolean),
    section: oneOf_(x.section, Object.keys(SECTION), 'ส่วนที่ดูแล'), active: inUse_(x.active),
  };
  if (room.openTo <= room.openFrom) throw userError_('เวลาปิดจองต้องอยู่หลังเวลาเปิดจอง');
  if (room.stageWidth > room.width || room.stageDepth > room.length) throw userError_('เวทีต้องไม่ใหญ่กว่าห้อง');
  if (!Array.isArray(input.closures) || input.closures.length > 100) throw userError_('ช่วงปิดใช้งานไม่ถูกต้อง');
  const closures = input.closures.map((c) => {
    const o = { id: String(c.id || ''), all: c.roomId === ALL_ROOMS, startDate: date_(c.startDate, 'วันที่เริ่มปิด'), endDate: date_(c.endDate, 'วันที่สิ้นสุดการปิด'),
      startTime: c.startTime ? time_(c.startTime, 'เวลาเริ่มปิด') : '', endTime: c.startTime ? time_(c.endTime, 'เวลาสิ้นสุดการปิด') : '', reason: text_(c.reason, 'เหตุผลที่ปิด', 150, true) };
    if (o.endDate < o.startDate || (o.startTime && o.endTime <= o.startTime)) throw userError_('ช่วงปิดใช้งาน: เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม');
    return o;
  });
  let clashes = [];
  withLock_(() => {
    if (read_('rooms').some((r) => r.name === room.name && r.id !== x.id)) throw userError_('มีห้องชื่อนี้แล้ว');
    if (x.id) {
      const before = find_('rooms', x.id, 'ห้องนี้');
      checkSeen_(before, input.seen);
      room.id = before.id;
      room.row = before.row;
    } else room.id = newId_('rooms', 'R');
    save_('rooms', room);
    // เขียนเฉพาะช่วงปิดของห้องนี้ ช่วงของห้องอื่นไม่แตะ
    const mine = read_('closures').filter((c) => c.roomId === room.id || c.roomId === ALL_ROOMS);
    clear_('closures', mine.filter((c) => !closures.some((o) => o.id === c.id)));
    closures.forEach((o) => {
      const old = mine.find((c) => c.id === o.id);
      save_('closures', Object.assign(o, { id: old ? old.id : newId_('closures', 'C'), row: old && old.row, roomId: o.all ? ALL_ROOMS : room.id }));
    });
    log_('-', me.email, x.id ? 'แก้ไขห้อง' : 'เพิ่มห้อง', room.name);
    const all = read_('closures');
    clashes = read_('requests').filter((r) => isActive_(r) && r.date >= today_() && closed_(all, r.roomId, r)).map((r) => r.no);
  });
  return { id: room.id, clashes: clashes };
}

function staffSavePhoto_(token, roomId, slot, data) {
  const me = requireStaff_(token, [ROLE.BUILDING, ROLE.FULL]);
  oneOf_(slot, PHOTO_SLOTS, 'มุมของรูป');
  if (data && (typeof data !== 'string' || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(data) || data.length > 48000)) throw userError_('รูปห้องไม่ถูกต้องหรือใหญ่เกินไป');
  withLock_(() => {
    const room = find_('rooms', roomId, 'ห้องนี้');
    const old = read_('photos').find((p) => p.roomId === room.id && p.slot === slot);
    if (data) save_('photos', { row: old && old.row, roomId: room.id, slot: slot, data: data }); else if (old) clear_('photos', [old]);
    log_('-', me.email, data ? 'เปลี่ยนรูปห้อง' : 'ลบรูปห้อง', room.name);
  });
}

/** input = { item, seen, units } units ใช้กับโสตฯ ซึ่งนับจำนวนจากรายชิ้น */
function staffSaveItem_(token, input) {
  const x = input.item;
  oneOf_(x.section, Object.keys(SECTION), 'ส่วนที่ดูแล');
  const av = x.section === 'av';
  const me = requireStaff_(token, av ? [ROLE.AV].concat(CHECKERS) : CHECKERS);
  const item = {
    section: x.section, name: text_(x.name, 'ชื่ออุปกรณ์', 60, true), category: text_(x.category, 'หมวด', 40, true), unit: text_(x.unit, 'หน่วยนับ', 20, true),
    total: av ? 0 : whole_(x.total, 'จำนวนทั้งหมด', 0, 9999), broken: av ? 0 : whole_(x.broken, 'จำนวนที่ซ่อมหรือชำรุด', 0, 9999),
    repairNote: text_(x.repairNote, 'อาการที่ส่งซ่อม', 200), store: text_(x.store, 'ที่เก็บ', 80), lowAt: whole_(x.lowAt, 'จำนวนที่ให้แจ้งเตือน', 0, 9999), active: inUse_(x.active),
  };
  if (item.broken > item.total) throw userError_('จำนวนที่ซ่อมหรือชำรุดต้องไม่เกินจำนวนทั้งหมด');
  if (av && (!Array.isArray(input.units) || input.units.length > 300)) throw userError_('รายชิ้นไม่ถูกต้อง');
  const units = av ? input.units.map((u) => ({ code: text_(u.code, 'รหัสชิ้น', 30, true), state: oneOf_(u.state, UNIT_STATES, 'สถานะรายชิ้น'), note: text_(u.note, 'หมายเหตุ', 150) })) : [];
  if (new Set(units.map((u) => u.code)).size !== units.length) throw userError_('รหัสชิ้นซ้ำกัน');
  let now, wasLow;
  withLock_(() => {
    const before = x.id ? stock_().find((i) => i.id === x.id) : null;
    if (x.id) {
      if (!before || before.section !== x.section) throw userError_('ไม่พบอุปกรณ์นี้');
      checkSeen_(before, input.seen);
    }
    if (read_('items').some((i) => i.name === item.name && i.id !== x.id)) throw userError_('มีอุปกรณ์ชื่อนี้แล้ว');
    item.id = before ? before.id : newId_('items', av ? 'V' : 'B');
    item.row = before ? before.row : undefined;
    item.role = before ? before.role : '';
    if (item.role === 'table') {
      item.tableCm = whole_(x.tableCm, 'ความยาวโต๊ะ', 60, 300);
      item.perSide = whole_(x.perSide, 'เก้าอี้ต่อด้าน', 1, Math.ceil(item.tableCm / 60));
    }
    save_('items', item);
    if (av) saveUnits_(item.id, units);
    wasLow = !before || before.usable <= before.lowAt;
    now = stock_().find((i) => i.id === item.id);
    log_('-', me.email, before ? 'แก้ไขอุปกรณ์' : 'เพิ่มอุปกรณ์', item.name + ' ใช้ได้ ' + now.usable + ' จาก ' + now.total + ' ' + item.unit);
  });
  if (now.usable <= now.lowAt && now.lowAt > 0 && !wasLow) {
    send_(staffEmails_([item.section]), 'อุปกรณ์เหลือน้อย: ' + item.name, item.name + 'พร้อมใช้เหลือ ' + now.usable + ' ' + item.unit,
      [['ทั้งหมด', now.total], ['ซ่อมหรือชำรุด', now.broken], ['แจ้งเตือนเมื่อเหลือ', now.lowAt]], '', 'ตั้งจำนวนที่ให้แจ้งเตือนได้ที่ ' + SITE_URL + 'staff.html');
  }
  return { id: item.id };
}

function saveUnits_(itemId, units) {
  const all = read_('units');
  const taken = units.find((u) => all.some((o) => o.code === u.code && o.itemId !== itemId));
  if (taken) throw userError_('รหัสชิ้น ' + taken.code + ' ใช้กับอุปกรณ์อื่นแล้ว');
  const mine = all.filter((o) => o.itemId === itemId);
  clear_('units', mine.filter((o) => !units.some((u) => u.code === o.code)));
  units.forEach((u) => {
    const old = mine.find((o) => o.code === u.code);
    if (old && old.state === u.state && old.note === u.note) return;
    save_('units', Object.assign({ itemId: itemId, updatedAt: now_(), row: old && old.row }, u));
  });
}

/** บันทึกรายชื่อเจ้าหน้าที่ทั้งชุด input = { rows, seen } */
function staffSaveStaff_(token, input) {
  const me = requireStaff_(token, [ROLE.FULL]);
  if (!Array.isArray(input.rows) || input.rows.length > 200) throw userError_('ข้อมูลไม่ถูกต้อง');
  const rows = input.rows.map((x) => ({ email: checkEmail_(x.email), name: text_(x.name, 'ชื่อเจ้าหน้าที่', 100, true), role: oneOf_(x.role, ROLES, 'สิทธิ์') }));
  if (new Set(rows.map((x) => x.email)).size !== rows.length) throw userError_('มีอีเมลซ้ำกัน');
  if (!rows.some((x) => x.email === me.email && x.role === ROLE.FULL)) throw userError_('ลบหรือลดสิทธิ์ของตัวเองไม่ได้ ให้ผู้มีสิทธิ์เต็มคนอื่นทำแทน');
  const show = (list) => list.map((x) => x.email + ' ' + x.role).join(', ');
  withLock_(() => {
    const before = read_('staff');
    if (show(before) !== show(input.seen || [])) throw userError_('ข้อมูลนี้ถูกแก้ระหว่างที่ท่านเปิดอยู่ กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง');
    replace_('staff', rows);
    // คนที่ถูกนำออก ถ้าเพิ่มกลับมาภายหลังต้องตั้งรหัสผ่านใหม่
    before.map((x) => x.email.toLowerCase()).filter((e) => !rows.some((x) => x.email === e))
      .forEach((e) => PropertiesService.getScriptProperties().deleteProperty('PASSWORD ' + e));
    log_('-', me.email, 'แก้ไขรายชื่อเจ้าหน้าที่', show(before) + ' → ' + show(rows));
  });
}

/** ลายเซ็นของผู้ที่อยู่ในแต่ละขั้นตอนนี้ { รหัสขั้น: รูป } */
function currentSignatures_() {
  const checker = checker_();
  const people = approvers_().concat({ id: CHECK_ID, person: checker.name || checker.first });
  return signatures_().reduce((o, x) => { if (people.some((p) => p.id === x.id && p.person === x.person)) o[x.id] = x.data; return o; }, {});
}

/** รูปต้องย่อและตัดพื้นหลังมาแล้วจากหน้าเว็บ ช่องในชีตเก็บได้ 50,000 ตัวอักษร */
function checkSignature_(data) {
  if (data && (typeof data !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(data) || data.length > 45000)) throw userError_('รูปลายเซ็นไม่ถูกต้องหรือใหญ่เกินไป');
  return data || '';
}

/**
 * input = { announcement, recorders, checker, approvers, signatures } ลำดับใน approvers คือลำดับการอนุมัติ มีผลกับคำขอใหม่เท่านั้น
 * signatures = { รหัสขั้น: รูป } เฉพาะที่เปลี่ยน รูปว่าง = ลบ
 */
function staffSaveSettings_(token, input) {
  const me = requireStaff_(token, [ROLE.FULL]);
  const next = { announcement: text_(input.announcement, 'ประกาศ', 300), recorders: oneOf_(input.recorders, RECORDERS, 'ผู้บันทึกผล') };
  // หน้าเว็บที่เปิดค้างไว้ก่อนมีช่องนี้ไม่ได้ส่งมา ให้ใช้ค่าเดิม
  next.checker = text_(input.checker === undefined ? checker_().name : input.checker, 'ชื่อเจ้าหน้าที่', 100);
  if (!Array.isArray(input.approvers) || input.approvers.length > 8) throw userError_('ขั้นอนุมัติมีได้ไม่เกิน 8 ขั้น');
  // หัวหน้างานสองส่วนมีเสมอ ลบไม่ได้ แต่ปิดได้
  const heads = approvers_().filter((x) => x.section);
  const isHead = (x) => heads.some((h) => h.id === x.id);
  const list = heads.map((h) => input.approvers.find((x) => x.id === h.id) || h).concat(input.approvers.filter((x) => !isHead(x)));
  const rows = list.map((x) => ({
    id: String(x.id || ''), name: text_(x.name, 'ชื่อขั้นอนุมัติ', 60, true), short: text_(x.short, 'ชื่อย่อ', 16, true),
    person: text_(x.person, 'ชื่อผู้อนุมัติ', 100), email: x.email ? checkEmail_(x.email) : '', active: inUse_(x.active),
  }));
  const signed = Object.keys(input.signatures || {}).map((id) => {
    const person = id === CHECK_ID ? next.checker || checker_().first : (rows.find((x) => x.id === id) || {}).person;
    const data = checkSignature_(input.signatures[id]);
    if (data && !person) throw userError_('กรุณาใส่ชื่อของผู้ที่จะอัปโหลดลายเซ็นก่อน');
    return { id: id, person: person, data: data, updatedAt: now_() };
  });
  withLock_(() => {
    const before = read_('approvers');
    // รหัสเดิมต้องคงอยู่ เพราะคำขอที่ค้างอ้างถึงขั้นด้วยรหัส และรหัสที่ลบแล้วต้องไม่ถูกใช้ซ้ำ
    const used = before.concat(read_('requests').reduce((all, r) => all.concat(r.steps), []));
    let last = used.reduce((max, x) => Math.max(max, Number(x.id.slice(1)) || 0), 0);
    rows.forEach((x) => { if (!isHead(x) && !before.some((b) => b.id === x.id)) x.id = 'S' + String(++last).padStart(2, '0'); });
    if (new Set(rows.map((x) => x.id)).size !== rows.length) throw userError_('ขั้นอนุมัติซ้ำกัน');
    replace_('approvers', rows);
    replace_('settings', Object.keys(next).map((key) => ({ key: key, value: next[key] })));
    log_('-', me.email, 'แก้ไขการตั้งค่า', rows.filter((x) => x.active === ACTIVE).map((x) => x.name + (x.person ? ' ' + x.person : '')).join(' → ') + ' | ' + next.recorders);
    signed.forEach((x) => {
      const old = signatures_(true).find((o) => o.id === x.id && o.person === x.person);
      if (x.data) save_('signatures', Object.assign({ row: old && old.row }, x)); else if (old) clear_('signatures', [old]);
      // ไม่เก็บรูปลงประวัติ
      if (x.data || old) log_('-', me.email, x.data ? 'อัปโหลดลายเซ็น' : 'ลบลายเซ็น', x.person);
    });
  });
}
