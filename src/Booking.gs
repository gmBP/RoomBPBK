// คำขอใช้ห้อง: ตรวจห้องว่าง ส่งคำขอ และลำดับการอนุมัติ

const DAILY_LIMIT = 10;
const DAYS_AHEAD = 366;

const overlaps_ = (a, b) => a.date === b.date && a.startTime < b.endTime && b.startTime < a.endTime;
const isActive_ = (r) => ACTIVE_STATUSES.indexOf(r.status) >= 0;

function closed_(closures, roomId, slot) {
  return closures.find((c) => (c.roomId === roomId || c.roomId === ALL_ROOMS) && c.startDate <= slot.date && c.endDate >= slot.date
    && (!c.startTime || (c.startTime < slot.endTime && slot.startTime < c.endTime)));
}

/** ห้องต้องเปิดใช้ อยู่ในเวลาเปิดจอง ไม่ถูกปิด และไม่ชนกับคำขออื่นที่ยังดำเนินการอยู่ */
function checkRoom_(room, r, requests) {
  if (room.active === INACTIVE) throw userError_(room.name + 'ปิดรับจอง');
  if (r.startTime < room.openFrom || r.endTime > room.openTo) throw userError_(room.name + 'เปิดให้จองเวลา ' + room.openFrom + '-' + room.openTo + ' น.');
  if (r.people > room.seats) throw userError_('ผู้เข้าร่วม ' + r.people + ' คน เกินความจุ' + room.name + ' ' + room.seats + ' ที่นั่ง');
  const off = closed_(read_('closures'), room.id, r);
  if (off) throw userError_(room.name + 'ปิดใช้งานในเวลานี้: ' + off.reason);
  const clash = requests.find((x) => x.no !== r.no && x.roomId === room.id && isActive_(x) && overlaps_(x, r));
  if (clash) throw userError_(room.name + 'มีผู้จองแล้วเวลา ' + clash.startTime + '-' + clash.endTime + ' น. กรุณาเลือกเวลาหรือห้องอื่น');
}

/** จำนวนที่ใช้ได้ของอุปกรณ์แต่ละอย่าง ไม่รวมที่ซ่อม ชำรุด หรือยืมออก */
function stock_() {
  const units = read_('units');
  return read_('items').map((i) => {
    const mine = units.filter((u) => u.itemId === i.id);
    const total = i.section === 'av' ? mine.length : i.total;
    const out = mine.filter((u) => u.state === UNIT_STATES[1]).length;
    const broken = i.section === 'av' ? mine.filter((u) => u.state === UNIT_STATES[2] || u.state === UNIT_STATES[3]).length : i.broken;
    return Object.assign({}, i, { total: total, broken: broken, out: out, usable: Math.max(0, total - broken - out) });
  });
}
const quantity_ = (x) => (x.given === undefined ? x.qty : x.given);

/** จำนวนที่เหลือให้ใช้ในช่วงเวลานั้น */
function freeItems_(stock, slot, requests) {
  const used = {};
  requests.filter((x) => x.no !== slot.no && isActive_(x) && overlaps_(x, slot))
    .forEach((x) => (x.items || []).forEach((i) => { used[i.id] = (used[i.id] || 0) + quantity_(i); }));
  return stock.reduce((o, i) => { o[i.id] = Math.max(0, i.usable - (used[i.id] || 0)); return o; }, {});
}

function readItems_(input, r, requests) {
  if (!input) return [];
  if (!Array.isArray(input) || input.length > 60) throw userError_('รายการอุปกรณ์ไม่ถูกต้อง');
  const stock = stock_();
  const free = freeItems_(stock, r, requests);
  const seen = {};
  return input.map((x) => {
    const item = stock.find((i) => i.id === String(x.id) && i.active !== INACTIVE);
    if (!item || seen[item.id]) throw userError_('รายการอุปกรณ์ไม่ถูกต้อง กรุณาโหลดหน้าใหม่');
    seen[item.id] = true;
    const qty = whole_(x.qty, 'จำนวน' + item.name, 1, 9999);
    if (qty > free[item.id]) throw userError_(item.name + 'ช่วงเวลานี้เหลือ ' + free[item.id] + ' ' + item.unit);
    return { id: item.id, name: item.name, unit: item.unit, section: item.section, qty: qty };
  });
}

const LAYOUT_TYPES = ['tb', 'rd', 'ch', 'st', 'pd'];
/** ผังเก็บเป็นพิกัดช่อง 60 ซม. จากมุมซ้ายหน้าห้อง พร้อมขนาดห้องและเวทีตอนที่จัด */
function readLayout_(input, roomId) {
  if (!input) return null;
  const n = (v, max) => whole_(v, 'ค่าในผังห้อง', 0, max);
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 1000 || input.roomId !== roomId) throw userError_('ผังห้องไม่ตรงกับห้องที่เลือก กรุณาจัดผังใหม่');
  return {
    roomId: roomId, c: n(input.c, 200), r: n(input.r, 200), sw: n(input.sw, 200), sh: n(input.sh, 200), len: n(input.len, 10), per: n(input.per, 10),
    seats: n(input.seats, 5000), tables: n(input.tables, 1000), rounds: n(input.rounds, 1000),
    items: input.items.map((i) => {
      if (!Array.isArray(i) || i.length !== 6) throw userError_('ผังห้องไม่ถูกต้อง');
      return [oneOf_(i[0], LAYOUT_TYPES, 'ชนิดของในผัง')].concat(i.slice(1).map((v) => n(v, 200)));
    }),
  };
}

function readWhen_(input) {
  const r = { date: date_(input.date, 'วันที่ใช้ห้อง'), startTime: time_(input.startTime, 'เวลาเริ่ม'), endTime: time_(input.endTime, 'เวลาสิ้นสุด') };
  if (r.endTime <= r.startTime) throw userError_('เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม');
  return r;
}

/** ข้อมูลคำขอที่ผู้ใช้กรอก ยังไม่ตรวจห้องว่าง */
function readRequest_(input) {
  const r = Object.assign({
    email: checkEmail_(input.email), name: text_(input.name, 'ชื่อ-สกุล', 100, true),
    position: text_(input.position, 'ตำแหน่ง', 100, true), department: text_(input.department, 'สังกัด', 100, true), phone: text_(input.phone, 'เบอร์ติดต่อ', 30, true),
    title: text_(input.title, 'ชื่อกิจกรรม', 150, true), kind: text_(input.kind, 'ประเภทกิจกรรม', 60, true), detail: text_(input.detail, 'รายละเอียด', 1000),
    setup: text_(input.setup, 'รูปแบบจัดห้อง', 60), people: whole_(input.people, 'จำนวนผู้เข้าร่วม', 1, 5000),
    screen: input.screen ? oneOf_(input.screen, SCREENS, 'จอที่แสดงภาพ') : '',
  }, readWhen_(input));
  r.screenAt = r.screen ? text_(input.screenAt, 'เวลาเริ่มขึ้นภาพ', 60) : '';
  return r;
}

function checkNotPast_(r) {
  const now = now_();
  if (r.date + ' ' + r.startTime < now.slice(0, 16)) throw userError_('วันและเวลาที่เลือกผ่านไปแล้ว');
  if ((new Date(r.date) - new Date(now.slice(0, 10))) / 86400000 > DAYS_AHEAD) throw userError_('จองล่วงหน้าได้ไม่เกิน 1 ปี');
}

/** ส่วนที่เกี่ยวข้องกับคำขอนี้ หัวหน้าของส่วนที่ไม่เกี่ยวข้องจะถูกข้ามและไม่ได้รับแจ้งเตือน */
function sectionsFor_(r, room) {
  const need = {};
  need[room.section] = true;
  (r.items || []).forEach((i) => { need[i.section] = true; });
  if (r.screen) need.av = true;
  if (r.layout) need.building = true;
  return Object.keys(SECTION).filter((k) => need[k]);
}

/** อีเมลของคำขอมาจากการยืนยัน ไม่ใช่จากที่หน้าเว็บส่งมา */
function submitRequest_(input, token) {
  const email = requireUser_(token);
  return createRequest_(Object.assign({}, input, { email: email }), null);
}

/** me = เจ้าหน้าที่ที่จองแทน ถ้าผู้ขอส่งเองเป็น null */
function createRequest_(input, me) {
  const r = readRequest_(input);
  checkNotPast_(r);
  if (input.policy !== true && !me) throw userError_('กรุณายอมรับระเบียบการใช้ห้อง');
  const files = storeFiles_(input.files);
  let screenFile = [];
  try {
    if (r.screen && input.screenFile) screenFile = storeFiles_([input.screenFile], true);
    withLock_(() => {
      const requests = read_('requests');
      const today = today_();
      if (!me && requests.filter((x) => x.email === r.email && x.createdAt.slice(0, 10) === today).length >= DAILY_LIMIT) {
        throw userError_('อีเมลนี้ส่งคำขอครบ ' + DAILY_LIMIT + ' รายการของวันนี้แล้ว กรุณาติดต่อเจ้าหน้าที่');
      }
      const room = find_('rooms', input.roomId, 'ห้องที่เลือก');
      checkRoom_(room, r, requests);
      r.roomId = room.id;
      r.roomName = room.name;
      r.items = readItems_(input.items, r, requests);
      r.layout = readLayout_(input.layout, room.id);
      r.files = files.map(fileRow_);
      r.screenFile = screenFile.length ? fileRow_(screenFile[0]) : null;
      r.sections = sectionsFor_(r, room).reduce((o, k) => { o[k] = { state: 'wait' }; return o; }, {});
      // จำลำดับอนุมัติไว้กับคำขอ ถ้าแก้ลำดับภายหลัง คำขอที่ส่งไปแล้วยังเดินตามลำดับเดิม
      r.steps = approvers_().filter((x) => x.active !== INACTIVE && (!x.section || r.sections[x.section])).map(newStep_);
      r.no = nextNumber_();
      r.createdAt = r.updatedAt = now_();
      r.status = status_(r);
      save_('requests', r);
      log_(r.no, me ? me.email : r.email, me ? 'เจ้าหน้าที่จองแทน' : 'ส่งคำขอ', r.title);
    });
  } catch (e) {
    files.concat(screenFile).forEach((f) => f.file.setTrashed(true));
    throw e;
  }
  const mailed = mailRequester_(r, 'ได้รับคำขอใช้ห้อง', me ? 'เจ้าหน้าที่จองห้องให้ท่านแล้ว อยู่ระหว่างตรวจสอบ' : 'ได้รับคำขอใช้ห้องของท่านแล้ว');
  mailStaff_(r, 'คำขอใช้ห้องใหม่', 'มีคำขอใหม่รอเจ้าหน้าที่ตรวจ');
  // รหัสของคำขอให้เฉพาะเครื่องที่ส่ง และลิงก์ในอีเมล getMyRequests ไม่ส่งรหัสนี้
  return { no: r.no, mailed: mailed, key: docKey_(r), sections: Object.keys(r.sections).map((k) => SECTION[k]) };
}

/** ผู้อนุมัติตามลำดับ หัวหน้างานของสองส่วนมาก่อนเสมอและมี section บอกว่าอนุมัติเฉพาะคำขอที่ใช้ส่วนนั้น */
function approvers_() {
  const rows = read_('approvers').map(clean_);
  const keys = Object.keys(HEADS);
  return keys.map((k) => Object.assign({ person: '', email: '' }, HEADS[k], rows.find((x) => x.id === HEADS[k].id), { section: k }))
    .concat(rows.filter((x) => !keys.some((k) => HEADS[k].id === x.id)));
}
function newStep_(x) {
  return Object.assign({ id: x.id, name: x.name, short: x.short || x.name, state: 'wait' }, x.section ? { section: x.section } : {});
}
/** ขั้นที่รออยู่ตอนนี้ หัวหน้างานสองส่วนรอพร้อมกันได้ ใครอนุมัติก่อนก็ได้ */
function waitingSteps_(r) {
  const first = r.steps.find((s) => s.state === 'wait');
  if (!first || !first.section) return first ? [first] : [];
  return r.steps.filter((s) => s.section && s.state === 'wait');
}

/** สถานะคำนวณจากผลของแต่ละขั้นเสมอ */
function status_(r) {
  const checks = Object.keys(r.sections).map((k) => r.sections[k].state);
  const steps = r.steps.map((s) => s.state);
  if (checks.concat(steps).indexOf('no') >= 0) return STATUS.REJECTED;
  if (checks.indexOf('wait') >= 0) return STATUS.CHECK;
  return steps.indexOf('wait') >= 0 ? STATUS.WAIT : STATUS.APPROVED;
}

// ---------- ข้อมูลที่หน้าเว็บของทุกคนใช้ ----------

/** ห้องและตารางในช่วงวันที่ ใครก็เปิดได้ จึงมีชื่อกิจกรรมแต่ไม่มีชื่อผู้ขอ อีเมล หรือเบอร์โทร */
function getBoard_(from, to) {
  date_(from, 'วันที่เริ่ม');
  date_(to, 'วันที่สิ้นสุด');
  const settings = settings_();
  return {
    now: now_(),
    announcement: settings.announcement,
    steps: approvers_().filter((x) => x.active !== INACTIVE).map((x) => ({ name: x.name, short: x.short || x.name, section: x.section })),
    rooms: read_('rooms').map(clean_),
    closures: read_('closures').filter((c) => c.endDate >= today_() || c.endDate >= from).map(clean_),
    items: stock_().filter((i) => i.active !== INACTIVE)
      .map((i) => ({ id: i.id, section: i.section, name: i.name, unit: i.unit, usable: i.usable, role: i.role, tableCm: i.tableCm, perSide: i.perSide })),
    bookings: read_('requests').filter((r) => isActive_(r) && r.date >= from && r.date <= to).map((r) => ({
      roomId: r.roomId, date: r.date, startTime: r.startTime, endTime: r.endTime, title: r.title,
      state: r.status === STATUS.APPROVED ? 'ok' : 'wait', items: (r.items || []).map((i) => [i.id, quantity_(i)]),
    })),
  };
}
function clean_(o) { const c = Object.assign({}, o); delete c.row; return c; }

function getPhotos_() { return read_('photos').map(clean_); }

// ผลของแต่ละขั้นที่ผู้ขอเห็น ไม่มีอีเมลเจ้าหน้าที่
const REQUESTER_FIELDS = ['no', 'createdAt', 'status', 'title', 'kind', 'detail', 'roomId', 'roomName', 'date', 'startTime', 'endTime', 'people', 'setup',
  'layout', 'items', 'screen', 'screenAt', 'sections', 'steps', 'reason'];

/** ชื่อเจ้าหน้าที่ผู้ตรวจขั้นที่ 2 ถ้าไม่ได้ตั้งไว้ใช้คนแรกในรายชื่อที่ตรวจได้ */
function checker_() {
  const staff = read_('staff');
  const first = staff.find((x) => x.role === ROLE.BUILDING) || staff.find((x) => x.role === ROLE.FULL) || {};
  return { name: settings_().checker, first: first.name || '' };
}
/** คืนฟังก์ชันที่ใส่ชื่อผู้รับผิดชอบให้ขั้นที่ยังรอ ขั้นที่บันทึกผลแล้วใช้ชื่อที่จำไว้ตอนนั้น */
function namePending_() {
  const checker = checker_();
  const approvers = approvers_();
  const wait = (x, person) => (x.state === 'wait' ? Object.assign({}, x, { person: person || '' }) : x);
  return (r) => ({
    sections: Object.keys(r.sections || {}).reduce((o, k) => { o[k] = wait(r.sections[k], checker.name || checker.first); return o; }, {}),
    steps: (r.steps || []).map((s) => wait(s, (approvers.find((x) => x.id === s.id) || {}).person)),
  });
}
function forRequester_(r, named) {
  const o = {};
  REQUESTER_FIELDS.forEach((k) => { o[k] = r[k]; });
  Object.assign(o, named(r));
  o.files = (r.files || []).map((f) => f.name);
  o.screenFile = r.screenFile ? r.screenFile.name : '';
  return o;
}

/** คำขอของครูที่ยืนยันอีเมลแล้ว ไม่มีเบอร์โทรและรหัสเอกสาร ช่องแรกคืออีเมลที่หน้าเว็บส่งมา ไม่นำมาใช้ */
function getMyRequests_(email, token) {
  const mine = requireUser_(token);
  const named = namePending_();
  return read_('requests').filter((r) => r.email.toLowerCase() === mine).reverse().map((r) => forRequester_(r, named));
}

function docKey_(r) { return sign_('doc|' + r.no).replace(/=+$/, ''); }
function requestByKey_(no, key) {
  const r = read_('requests').find((x) => x.no === String(no));
  if (!r || docKey_(r) !== String(key)) throw userError_('ลิงก์นี้ใช้ไม่ได้แล้ว กรุณาขอลิงก์ใหม่จากเจ้าหน้าที่');
  return r;
}

/** ลายเซ็นของขั้นที่บันทึกผลแล้วเท่านั้น { รหัสขั้น: รูป } ส่งให้เฉพาะผู้มีรหัสเอกสาร */
function signaturesOf_(r) {
  const rows = signatures_();
  const done = Object.keys(r.sections).map((k) => Object.assign({ id: CHECK_ID }, r.sections[k])).concat(r.steps).filter((s) => s.state !== 'wait' && s.person);
  return done.reduce((o, s) => {
    const own = rows.find((x) => x.id === s.id && x.person === s.person);
    if (own) o[s.id] = own.data;
    return o;
  }, {});
}
function getDocument_(no, key) {
  const r = requestByKey_(no, key);
  const room = read_('rooms').find((x) => x.id === r.roomId) || {};
  return Object.assign(forRequester_(r, namePending_()), { name: r.name, position: r.position, department: r.department, phone: r.phone,
    place: [room.building, room.floor].filter(Boolean).join(' '), approved: r.status === STATUS.APPROVED, signatures: signaturesOf_(r) });
}
