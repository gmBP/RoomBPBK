// ข้อมูลตัวอย่างสำหรับทดลองใช้ในเครื่องและหน้าทดลอง ชื่อและอีเมลทั้งหมดสมมติขึ้น
// app = { now, run(action, ...args) } now = เวลาที่ระบบเห็น ถ้าเป็น null คือเวลาจริง

const SAMPLE_STAFF = [
  ['building@bp-school.ac.th', 'อาคาร ตัวอย่าง', 'อาคารสถานที่'], ['av@bp-school.ac.th', 'โสตฯ ตัวอย่าง', 'โสตฯ'], ['director@bp-school.ac.th', 'ผู้บริหาร ตัวอย่าง', 'ผู้บริหาร'],
];
const SAMPLE_TEACHER = 'teacher@bp-school.ac.th';

/** ownerToken = เข้าใช้งานในฐานะเจ้าของแล้ว user(email) = token ของครูที่ยืนยันอีเมลแล้ว */
function seedSample(app, ownerToken, user) {
  const real = Date.now();
  const DAY = 86400000;
  const iso = (ms) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
  /** วันทำการที่ n นับจากวันนี้ */
  const workday = (n) => { let t = real; const step = Math.sign(n); for (let left = Math.abs(n); left; ) { t += step * DAY; if (![0, 6].includes(new Date(iso(t)).getUTCDay())) left--; } return iso(t); };
  const at = (date, time) => { app.now = new Date(date + 'T' + time + ':00+07:00').getTime(); };
  const run = (...a) => app.run(...a);
  const load = () => run('staffLoad', ownerToken);

  const seen = load().staff.map(({ hasPassword, ...x }) => x);
  run('staffSaveStaff', ownerToken, { seen, rows: [...seen, ...SAMPLE_STAFF.map(([email, name, role]) => ({ email, name, role }))] });

  const PEOPLE = [['นางสาวสมใจ ตัวอย่าง', 'กลุ่มสาระฯ ภาษาไทย', SAMPLE_TEACHER], ['นายสมหมาย สมมติ', 'กลุ่มสาระฯ วิทยาศาสตร์และเทคโนโลยี', 'sommai@bp-school.ac.th'], ['นางสมศรี ทดลอง', 'กลุ่มบริหารงานวิชาการ', 'somsri@bp-school.ac.th'], ['นายสมชาย ทดสอบ', 'กิจกรรมพัฒนาผู้เรียน', 'somchai@bp-school.ac.th']];
  const tokens = PEOPLE.map((p) => user(p[2]));
  const send = (who, roomId, date, startTime, endTime, title, more = {}) => run('submitRequest', {
    email: PEOPLE[who][2], name: PEOPLE[who][0], position: 'ครู', department: PEOPLE[who][1], phone: '080 000 0000', title, kind: 'ประชุม', detail: '', roomId, date, startTime, endTime,
    people: 25, setup: 'ใช้ตามที่ห้องจัดไว้', layout: null, items: [], screen: '', files: [], policy: true, ...more,
  }, tokens[who]);
  const find = (no) => load().requests.find((r) => r.no === no);
  /** เดินคำขอไปถึงขั้นที่ level: 1 = เจ้าหน้าที่ตรวจแล้ว, 2 = หัวหน้างานครบ, 3 = รองผู้อำนวยการ, 4 = ผู้อำนวยการ */
  const advance = (no, level) => {
    const sent = app.now;
    const later = () => { app.now += 4 * 3600000; };
    let r = find(no);
    later();
    const parts = Object.fromEntries(Object.keys(r.sections).map((k) => [k, { ok: true, owner: k === 'av' ? 'โสตฯ ตัวอย่าง' : 'อาคาร ตัวอย่าง' }]));
    run('staffCheck', ownerToken, no, { updatedAt: r.updatedAt, ...parts });
    const passed = () => { r = find(no); return r.steps.every((s) => !s.section || s.state === 'ok') ? 2 + r.steps.filter((s) => !s.section && s.state === 'ok').length : 1; };
    while (passed() < level) { later(); run('staffDecide', ownerToken, no, { updatedAt: r.updatedAt, stepId: r.steps.find((s) => s.state === 'wait').id, ok: true }); }
    app.now = sent;
  };
  const mic = { id: 'V02', qty: 2 };
  const projector = { id: 'V01', qty: 1 };

  // ย้อนหลัง ให้หน้ารายงานมีข้อมูล
  const TITLES = [['R01', 'ประชุมกลุ่มสาระภาษาไทย', 40, [projector, mic]], ['R02', 'ประชุมหัวหน้าระดับ', 18, []], ['R03', 'กิจกรรมหน้าเสาธงรวม', 320, [{ id: 'V03', qty: 1 }, mic]], ['R04', 'ค่ายรักการอ่าน', 60, []], ['R05', 'ฉายสื่อวิทยาศาสตร์', 70, [mic]], ['R06', 'อบรมสื่อดิจิทัล', 35, [projector]], ['R01', 'ประชุมครูประจำเดือน', 58, [mic]]];
  const TIMES_ = [['08:30', '11:30'], ['13:00', '15:00'], ['09:00', '12:00'], ['14:00', '16:30']];
  for (let i = 0; i < 26; i++) {
    const [roomId, title, people, items] = TITLES[i % TITLES.length];
    const date = workday(-(2 + i * 2 % 41));
    const [a, b] = TIMES_[(i * 3 + Math.floor(i / 7)) % 4];
    at(iso(new Date(date).getTime() - 5 * DAY), '10:00');
    try { advance(send(i % 4, roomId, date, a, b, title, { people, items }).no, 4); } catch (e) { if (!/มีผู้จองแล้ว|เหลือ/.test(e.message)) throw e; }
  }

  // วันนี้และวันต่อ ๆ ไป
  at(iso(real - 3 * DAY), '09:15');
  const now = iso(real);
  const go = (level, ...a) => { const { no } = send(...a); if (level) advance(no, level); return no; };
  go(4, 0, 'R01', now, '09:00', '12:00', 'ประชุมกลุ่มสาระภาษาไทย', { people: 42, items: [projector, mic] });
  go(3, 1, 'R02', now, '13:00', '14:30', 'ประชุมระดับชั้น ม.4');
  go(4, 3, 'R03', now, '13:00', '16:00', 'ซ้อมพิธีปีใหม่', { people: 300, kind: 'ซ้อมการแสดง', items: [{ id: 'V03', qty: 1 }] });
  go(1, 0, 'R04', now, '16:00', '18:00', 'ติวสอบ ม.6', { people: 60, kind: 'สอบหรือติวสอบ' });
  go(4, 1, 'R05', now, '08:30', '11:30', 'ฉายสื่อวิทยาศาสตร์', { people: 70 });
  go(2, 0, 'R01', workday(2), '09:00', '12:00', 'อบรมครู: การใช้ AI ในห้องเรียน', { people: 54, kind: 'อบรมหรือสัมมนา', setup: 'เก้าอี้ล้วน', items: [projector, mic, { id: 'B02', qty: 54 }] });
  go(4, 2, 'R02', workday(1), '10:00', '12:00', 'ประชุมวิชาการประจำสัปดาห์', { people: 20 });
  const rejected = go(0, 0, 'R03', workday(3), '08:00', '12:00', 'กิจกรรมชุมนุมภาษาไทย', { people: 200, kind: 'กิจกรรมนักเรียน' });
  run('staffCheck', ownerToken, rejected, { updatedAt: find(rejected).updatedAt, building: { ok: false, reason: 'ห้องต้องเตรียมงานของโรงเรียน' } });
  at(iso(real - DAY), '14:20');
  go(0, 3, 'R03', workday(4), '08:30', '15:30', 'ปัจฉิมนิเทศ ม.6', { people: 420, kind: 'กิจกรรมนักเรียน', setup: 'เก้าอี้ล้วน', items: [{ id: 'V03', qty: 1 }, mic, { id: 'B02', qty: 420 }], screen: 'จอ LED', screenAt: 'ก่อนเริ่มงาน 30 นาที' });
  go(0, 2, 'R01', workday(1), '13:00', '15:30', 'ประชุมกรรมการสถานศึกษา', { people: 24, setup: 'ตัวยู', items: [mic, { id: 'B01', qty: 8 }] });
  go(0, 0, 'R04', workday(2), '13:00', '15:00', 'กิจกรรมรักการอ่าน', { people: 45, kind: 'กิจกรรมนักเรียน' });

  // ปิดห้องหนึ่งช่วง และอุปกรณ์บางชิ้นส่งซ่อม
  const data = load();
  const room = data.rooms.find((r) => r.id === 'R06');
  run('staffSaveRoom', ownerToken, { room, seen: room, closures: [{ roomId: 'R06', startDate: iso(real - DAY), endDate: iso(real + 6 * DAY), startTime: '', endTime: '', reason: 'ปิดปรับปรุงห้อง' }] });
  const item = data.items.find((i) => i.id === 'V01');
  run('staffSaveItem', ownerToken, { item, seen: item, units: data.units.filter((u) => u.itemId === 'V01').map((u, i) => (i === 4 ? { ...u, state: 'ส่งซ่อม', note: 'ภาพเป็นเส้น' } : u)) });
  const { recorders, approvers } = load();
  run('staffSaveSettings', ownerToken, { announcement: 'ห้องคอมพิวเตอร์ 1 ปิดปรับปรุง ช่วงนี้ใช้ห้องโสตทัศนศึกษาแทนได้', recorders, checker: 'นางสาวสุดา ตัวอย่าง',
    approvers: approvers.map((x, i) => ({ ...x, person: ['นายสมศักดิ์ ตัวอย่าง', 'นายวิทยา ตัวอย่าง', 'นางสาวสมหญิง ตัวอย่าง', 'นายสมชาย ตัวอย่าง'][i] || '' })) });
  app.now = null;
}

if (typeof module !== 'undefined') module.exports = { seedSample, SAMPLE_STAFF, SAMPLE_TEACHER };
