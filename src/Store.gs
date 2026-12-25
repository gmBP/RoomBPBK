// ฐานข้อมูลใน Google Sheets

const DOMAIN = 'bp-school.ac.th';
const TZ = 'Asia/Bangkok';

const STATUS = {
  CHECK: 'รอเจ้าหน้าที่', // ขั้นที่ 2 เจ้าหน้าที่คนเดียวตรวจทั้งคำขอ
  WAIT: 'รออนุมัติ', // รอผู้อนุมัติตามลำดับในชีต "ขั้นอนุมัติ"
  APPROVED: 'อนุมัติแล้ว',
  REJECTED: 'ไม่อนุมัติ',
  CANCELLED: 'ยกเลิก',
};
const ACTIVE_STATUSES = [STATUS.CHECK, STATUS.WAIT, STATUS.APPROVED];

// ส่วนงานของคำขอ เจ้าหน้าที่คนเดียวตรวจทุกส่วน แต่หัวหน้างานอนุมัติแยกตามส่วน
const SECTION = { building: 'อาคารสถานที่', av: 'โสตฯ' };
const ROLE = { BUILDING: 'อาคารสถานที่', AV: 'โสตฯ', FULL: 'สิทธิ์เต็ม', VIEWER: 'ผู้บริหาร' };
// บทบาท "อาคารสถานที่" ในชีตคือเจ้าหน้าที่ผู้ตรวจคำขอ ดูแลทั้งสองส่วน ส่วน "โสตฯ" ดูแลเฉพาะอุปกรณ์และงานโสตฯ
const CHECKERS = [ROLE.BUILDING, ROLE.FULL]; // ตรวจคำขอในขั้นที่ 2 ได้
const ROLES = [ROLE.BUILDING, ROLE.AV, ROLE.FULL, ROLE.VIEWER];

const ACTIVE = 'ใช้';
const INACTIVE = 'ปิด';
const ALL_ROOMS = '*';

const ROOM_TYPES = ['ห้องประชุม', 'ห้องเรียน', 'ห้องกิจกรรม'];
const UNIT_STATES = ['พร้อมใช้', 'ยืมออก', 'ส่งซ่อม', 'ชำรุด'];
const SCREENS = ['จอ LED', 'ฉายด้วยโปรเจกเตอร์'];

// [ชื่อในโค้ด, หัวคอลัมน์, ชนิด] ลำดับในนี้คือลำดับคอลัมน์ในชีต json = เก็บเป็นข้อความ JSON, num = ตัวเลข
const TABLE = {
  requests: ['คำขอ', [
    ['no', 'เลขที่'], ['createdAt', 'วันที่ส่ง'], ['updatedAt', 'แก้ไขล่าสุด'], ['status', 'สถานะ'],
    ['email', 'อีเมล'], ['name', 'ชื่อ-สกุล'], ['position', 'ตำแหน่ง'], ['department', 'สังกัด'], ['phone', 'เบอร์ติดต่อ'],
    ['title', 'ชื่อกิจกรรม'], ['kind', 'ประเภทกิจกรรม'], ['detail', 'รายละเอียด'],
    ['roomId', 'รหัสห้อง'], ['roomName', 'ห้อง'], ['date', 'วันที่ใช้'], ['startTime', 'เวลาเริ่ม'], ['endTime', 'เวลาสิ้นสุด'],
    ['people', 'ผู้เข้าร่วม', 'num'], ['setup', 'รูปแบบจัดห้อง'], ['layout', 'ผังห้อง', 'json'],
    ['items', 'อุปกรณ์', 'json'], // [{ id, name, unit, section, qty, given }] given = จำนวนที่เจ้าหน้าที่จัดให้
    ['screen', 'ภาพขึ้นจอ'], ['screenAt', 'เริ่มขึ้นภาพ'], ['screenFile', 'ไฟล์ภาพขึ้นจอ', 'json'], ['files', 'ไฟล์แนบ', 'json'],
    ['sections', 'ผลตรวจของเจ้าหน้าที่', 'json'], // { building: { state, person, at, by, note, owner, ready }, av: {...} }
    ['steps', 'ผลอนุมัติ', 'json'], // [{ id, name, short, section, person, state, at, by, note }]
    ['reason', 'เหตุผลที่ไม่อนุมัติหรือยกเลิก'],
  ]],
  history: ['ประวัติ', [['at', 'เวลา'], ['no', 'เลขที่'], ['who', 'ผู้ทำรายการ'], ['action', 'รายการ'], ['detail', 'รายละเอียด']]],
  rooms: ['ห้อง', [
    ['id', 'รหัส'], ['name', 'ชื่อห้อง'], ['type', 'ประเภท'], ['building', 'อาคาร'], ['floor', 'ชั้น'], ['seats', 'ความจุ', 'num'],
    ['width', 'กว้าง (ม.)', 'num'], ['length', 'ยาว (ม.)', 'num'], ['stageWidth', 'เวทีกว้าง (ม.)', 'num'], ['stageDepth', 'เวทีลึก (ม.)', 'num'],
    ['openFrom', 'เปิดจองตั้งแต่'], ['openTo', 'เปิดจองถึง'], ['fixtures', 'อุปกรณ์ประจำห้อง', 'json'], ['section', 'ส่วนที่ดูแล'], ['active', 'ใช้งาน'],
  ]],
  photos: ['รูปห้อง', [['roomId', 'รหัสห้อง'], ['slot', 'มุม'], ['data', 'รูป']]],
  closures: ['ช่วงปิดใช้งาน', [
    ['id', 'รหัส'], ['roomId', 'รหัสห้อง'], ['startDate', 'ตั้งแต่วันที่'], ['endDate', 'ถึงวันที่'],
    ['startTime', 'ตั้งแต่เวลา'], ['endTime', 'ถึงเวลา'], ['reason', 'เหตุผล'], // เวลาว่าง = ทั้งวัน
  ]],
  items: ['อุปกรณ์', [
    ['id', 'รหัส'], ['section', 'ส่วนที่ดูแล'], ['name', 'ชื่อ'], ['category', 'หมวด'], ['unit', 'หน่วยนับ'],
    ['total', 'ทั้งหมด', 'num'], ['broken', 'ซ่อมหรือชำรุด', 'num'], ['repairNote', 'อาการที่ส่งซ่อม'], ['store', 'ที่เก็บ'],
    ['lowAt', 'แจ้งเตือนเมื่อเหลือ', 'num'], ['active', 'เปิดให้ขอใช้'],
    ['role', 'ใช้ในผัง'], ['tableCm', 'ความยาวโต๊ะ (ซม.)', 'num'], ['perSide', 'เก้าอี้ต่อด้าน', 'num'], // role: table round chair stage หรือว่าง
  ]],
  units: ['อุปกรณ์รายชิ้น', [['code', 'รหัสชิ้น'], ['itemId', 'รหัสอุปกรณ์'], ['state', 'สถานะ'], ['note', 'หมายเหตุ'], ['updatedAt', 'แก้ไขล่าสุด']]],
  approvers: ['ขั้นอนุมัติ', [['id', 'รหัส'], ['name', 'ชื่อขั้น'], ['short', 'ชื่อย่อ'], ['person', 'ชื่อผู้อนุมัติ'], ['email', 'อีเมลแจ้งเตือน'], ['active', 'ใช้งาน']]],
  // id = รหัสขั้น หรือ CHECK สำหรับเจ้าหน้าที่ขั้นที่ 2 เก็บคู่กับชื่อ เปลี่ยนคนแล้วใบเก่ายังใช้ลายเซ็นของคนเดิม
  signatures: ['ลายเซ็น', [['id', 'รหัสขั้น'], ['person', 'ชื่อ'], ['data', 'ลายเซ็น'], ['updatedAt', 'แก้ไขล่าสุด']]],
  staff: ['เจ้าหน้าที่', [['email', 'อีเมล'], ['name', 'ชื่อ'], ['role', 'สิทธิ์']]],
  settings: ['ตั้งค่า', [['key', 'รายการ'], ['value', 'ค่า']]],
};

const RECORDERS = ['อาคารสถานที่และสิทธิ์เต็ม', 'สิทธิ์เต็มเท่านั้น'];
const DEFAULT_SETTINGS = {
  announcement: '', // ข้อความประกาศหน้าแรก
  recorders: RECORDERS[0], // ใครบันทึกผลแทนผู้อนุมัติได้
  checker: '', // ชื่อเจ้าหน้าที่ผู้ตรวจขั้นที่ 2
};
const CHECK_ID = 'CHECK'; // รหัสของเจ้าหน้าที่ขั้นที่ 2 ในแท็บลายเซ็น
// หัวหน้างานของแต่ละส่วน อยู่ในขั้นที่ 3 เสมอ ชีตที่สร้างก่อนมีหัวหน้างานโสตฯ ใช้ค่าตั้งต้นนี้
const HEADS = {
  building: { id: 'S01', name: 'หัวหน้างานอาคารสถานที่', short: 'หัวหน้างาน', active: ACTIVE },
  av: { id: 'AV', name: 'หัวหน้างานโสตฯ', short: 'หัวหน้างานโสตฯ', active: ACTIVE },
};

/** รันครั้งเดียวจากหน้าแก้ไข Apps Script: สร้างแท็บฐานข้อมูล ข้อมูลตั้งต้น โฟลเดอร์ไฟล์แนบ และรหัสลับ รันซ้ำได้ ข้อมูลเดิมไม่หาย */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  let book;
  if (props.getProperty('SHEET_ID')) {
    book = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  } else {
    book = SpreadsheetApp.create('ฐานข้อมูลระบบจองห้อง');
    props.setProperty('SHEET_ID', book.getId());
  }
  const created = Object.keys(TABLE).filter((key) => {
    if (book.getSheetByName(TABLE[key][0])) return false;
    addSheet_(book, key);
    return true;
  });
  // ใส่ข้อมูลตั้งต้นเฉพาะแท็บที่เพิ่งสร้าง ถ้าโรงเรียนลบรายการออกแล้ว รันซ้ำต้องไม่เพิ่มกลับมา
  const seeds = seeds_();
  created.filter((key) => seeds[key]).forEach((key) => seeds[key].forEach((row) => save_(key, row)));
  if (!read_('staff').length) save_('staff', { email: Session.getEffectiveUser().getEmail().toLowerCase(), name: 'ผู้ดูแลระบบ', role: ROLE.FULL });
  if (!props.getProperty('FOLDER_ID')) props.setProperty('FOLDER_ID', DriveApp.createFolder('ไฟล์แนบระบบจองห้อง').getId());
  if (!ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'remindTomorrow')) {
    ScriptApp.newTrigger('remindTomorrow').timeBased().everyDays(1).atHour(15).inTimezone(TZ).create();
  }
  console.log('ฐานข้อมูล: ' + book.getUrl());
}

function addSheet_(book, key) {
  const [name, columns] = TABLE[key];
  const sheet = book.insertSheet(name);
  sheet.getRange(1, 1, 1, columns.length).setNumberFormat('@').setValues([columns.map((c) => c[1])]).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

/** แท็บลายเซ็นเพิ่มมาหลังติดตั้งระบบ สร้างให้เองเมื่อบันทึกครั้งแรก ไม่ต้องรัน setup ซ้ำ */
function signatures_(create) {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  const book = SpreadsheetApp.openById(id);
  if (!book.getSheetByName(TABLE.signatures[0])) {
    if (!create) return [];
    addSheet_(book, 'signatures');
  }
  return read_('signatures');
}

function sheet_(key) {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw userError_('ยังไม่ได้ตั้งค่าระบบ ให้เจ้าของระบบรันฟังก์ชัน setup ก่อน');
  const [name, columns] = TABLE[key];
  const sheet = SpreadsheetApp.openById(id).getSheetByName(name);
  if (!sheet) throw userError_('ไม่พบชีต "' + name + '"');
  const actual = sheet.getRange(1, 1, 1, columns.length).getDisplayValues()[0];
  // ถ้ามีคนสลับหรือลบคอลัมน์ ให้หยุดทันที ดีกว่าเขียนข้อมูลผิดช่อง
  if (actual.join('|') !== columns.map((c) => c[1]).join('|')) throw userError_('หัวคอลัมน์ในชีต "' + name + '" ถูกเปลี่ยน กรุณาแก้กลับ');
  return sheet;
}

/** อ่านทั้งชีตเป็น object แถวว่างถูกข้าม row คือเลขแถวในชีต */
function read_(key) {
  const sheet = sheet_(key);
  const columns = TABLE[key][1];
  const count = sheet.getLastRow() - 1;
  if (count < 1) return [];
  return sheet.getRange(2, 1, count, columns.length).getDisplayValues().map((cells, i) => {
    const o = { row: i + 2 };
    columns.forEach(([k, , type], j) => {
      const v = cells[j].trim();
      o[k] = type === 'json' ? (v ? JSON.parse(v) : null) : type === 'num' ? Number(v) || 0 : v;
    });
    return o;
  }).filter((o) => o[columns[0][0]]);
}

/** บันทึกหนึ่งแถว ถ้าไม่มี row จะต่อท้าย */
function save_(key, o) {
  const sheet = sheet_(key);
  const row = o.row || sheet.getLastRow() + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
  const values = TABLE[key][1].map(([k, label, type]) => {
    const v = o[k];
    let s = v === undefined || v === null ? '' : type === 'json' ? JSON.stringify(v) : String(v);
    if (s.length > 49000) throw userError_(label + 'มีข้อมูลมากเกินไป');
    // '@' กัน Sheets แปลงวันที่/เบอร์โทร ส่วนช่องว่างนำหน้ากันข้อความที่ขึ้นต้นด้วย = กลายเป็นสูตร (ตัดออกตอนอ่าน)
    if (/^[=+\-@]/.test(s)) s = ' ' + s;
    return s;
  });
  sheet.getRange(row, 1, 1, values.length).setNumberFormat('@').setValues([values]);
}

function clear_(key, rows) {
  const sheet = sheet_(key);
  rows.forEach((o) => sheet.getRange(o.row, 1, 1, TABLE[key][1].length).clearContent());
}

/** เขียนทั้งตารางใหม่ ใช้กับตารางเล็กที่แก้ทั้งชุด */
function replace_(key, list) {
  const before = read_(key);
  list.forEach((o, i) => save_(key, Object.assign({}, o, { row: i + 2 })));
  clear_(key, before.filter((o) => o.row > list.length + 1));
}

function find_(key, id, label) {
  const column = TABLE[key][1][0][0];
  const o = read_(key).find((x) => x[column] === String(id));
  if (!o) throw userError_('ไม่พบ' + label);
  return o;
}
const findRequest_ = (no) => find_('requests', no, 'คำขอเลขที่ ' + no);

function newId_(key, prefix) {
  const last = read_(key).reduce((max, o) => Math.max(max, Number(String(o.id).replace(/\D/g, '')) || 0), 0);
  return prefix + String(last + 1).padStart(2, '0');
}

function log_(no, who, action, detail) {
  save_('history', { at: now_(), no: no, who: who, action: action, detail: String(detail || '').slice(0, 5000) });
}

function settings_() {
  return read_('settings').reduce((o, x) => { if (x.key in o) o[x.key] = x.value; return o; }, Object.assign({}, DEFAULT_SETTINGS));
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw userError_('มีผู้ใช้งานพร้อมกันหลายคน กรุณาลองอีกครั้ง');
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
const today_ = () => now_().slice(0, 10);

/** เลขที่ 000/ปีงบประมาณ (พ.ศ.) เริ่มนับใหม่ทุก 1 ต.ค. ต้องเรียกภายใน withLock_ */
function nextNumber_() {
  const [y, m] = now_().split('-').map(Number);
  const suffix = '/' + (y + 543 + (m >= 10 ? 1 : 0));
  const last = read_('requests').filter((r) => r.no.endsWith(suffix)).reduce((max, r) => Math.max(max, Number(r.no.split('/')[0]) || 0), 0);
  return String(last + 1).padStart(3, '0') + suffix;
}

/** ค่าเริ่มต้นเป็นตัวเลขสมมติทั้งหมด เจ้าหน้าที่แก้เป็นค่าจริงได้ในหน้าจัดการห้อง อุปกรณ์ และตั้งค่า */
function seeds_() {
  const room = (id, name, type, building, floor, seats, width, length, stageWidth, stageDepth, fixtures, section) => ({
    id, name, type, building, floor, seats, width, length, stageWidth, stageDepth, fixtures, section: section || 'building',
    openFrom: '07:00', openTo: '18:00', active: ACTIVE,
  });
  const item = (id, section, name, category, unit, total, lowAt, more) => Object.assign({ id, section, name, category, unit, total, broken: 0, lowAt, active: ACTIVE }, more);
  const av = [['V01', 'PJ', 5], ['V02', 'MC', 10], ['V03', 'SP', 3], ['V04', 'LED', 1], ['V05', 'NB', 4], ['V06', 'CM', 2]];
  return {
    rooms: [
      room('R01', 'ห้องประชุมใหญ่', 'ห้องประชุม', 'อาคาร 1', 'ชั้น 2', 60, 14.4, 9.6, 4.8, 0.6, ['โปรเจกเตอร์', 'ไมค์', 'เครื่องเสียง', 'แอร์']),
      room('R02', 'ห้องประชุมเล็ก', 'ห้องประชุม', 'อาคาร 1', 'ชั้น 1', 30, 9.6, 6, 4.8, 0.6, ['จอทีวี', 'แอร์']),
      room('R03', 'หอประชุม', 'ห้องกิจกรรม', 'อาคารเอนกประสงค์', '', 500, 24, 18, 8.4, 1.8, ['เครื่องเสียง']),
      room('R04', 'ห้องสมุด ชั้น 2', 'ห้องกิจกรรม', 'อาคาร 3', 'ชั้น 2', 80, 14.4, 10.8, 4.8, 0.6, ['ไวท์บอร์ด', 'แอร์']),
      room('R05', 'ห้องโสตทัศนศึกษา', 'ห้องเรียน', 'อาคาร 2', 'ชั้น 2', 80, 14.4, 10.8, 4.8, 0.6, ['โปรเจกเตอร์', 'เครื่องเสียง'], 'av'),
      room('R06', 'ห้องคอมพิวเตอร์ 1', 'ห้องเรียน', 'อาคาร 2', 'ชั้น 3', 40, 12, 9.6, 4.8, 0.6, ['โปรเจกเตอร์', 'แอร์']),
    ],
    items: [
      item('B01', 'building', 'โต๊ะหน้าขาว', 'โต๊ะ', 'ตัว', 60, 10, { role: 'table', tableCm: 180, perSide: 3 }),
      item('B02', 'building', 'เก้าอี้', 'เก้าอี้', 'ตัว', 600, 20, { role: 'chair' }),
      item('B03', 'building', 'โต๊ะกลม', 'โต๊ะ', 'ตัว', 10, 2, { role: 'round' }),
      item('B04', 'building', 'ปลั๊กพ่วง', 'อื่น ๆ', 'ชุด', 15, 5),
      item('B05', 'building', 'กระดานไวท์บอร์ด', 'อื่น ๆ', 'แผ่น', 6, 1),
      item('B06', 'building', 'เวทีเสริมและโพเดียม', 'อื่น ๆ', 'ชุด', 2, 0, { role: 'stage' }),
      item('V01', 'av', 'โปรเจกเตอร์', 'ภาพ', 'เครื่อง', 0, 1),
      item('V02', 'av', 'ไมค์ไร้สาย', 'เสียง', 'ตัว', 0, 2),
      item('V03', 'av', 'ชุดเครื่องเสียงพกพา', 'เสียง', 'ชุด', 0, 1),
      item('V04', 'av', 'จอ LED', 'ภาพ', 'จอ', 0, 0),
      item('V05', 'av', 'โน้ตบุ๊ก', 'คอมพิวเตอร์', 'เครื่อง', 0, 1),
      item('V06', 'av', 'กล้องถ่ายภาพ', 'ถ่ายภาพ', 'ตัว', 0, 0),
    ],
    units: av.reduce((all, [itemId, code, n]) => all.concat(Array.from({ length: n }, (_, i) => (
      { code: code + '-' + String(i + 1).padStart(2, '0'), itemId: itemId, state: UNIT_STATES[0], updatedAt: now_() }))), []),
    approvers: [
      Object.assign({}, HEADS.building),
      Object.assign({}, HEADS.av),
      { id: 'S02', name: 'รองผู้อำนวยการ', short: 'รอง ผอ.', active: ACTIVE },
      { id: 'S03', name: 'ผู้อำนวยการ', short: 'ผอ.', active: ACTIVE },
    ],
    settings: Object.keys(DEFAULT_SETTINGS).map((key) => ({ key: key, value: DEFAULT_SETTINGS[key] })),
  };
}
