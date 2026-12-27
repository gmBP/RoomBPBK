const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp, booking, OWNER } = require('./gas');

const ME = 'teacher@bp-school.ac.th';
const BUILDING = 'building@bp-school.ac.th';
const AV = 'av@bp-school.ac.th';
const EXEC = 'exec@bp-school.ac.th';
const PNG = 'iVBORw0KGgoAAAANSUhEUg==';
const PROJECTOR = [{ id: 'V01', qty: 1 }];

/** ระบบที่มีเจ้าหน้าที่ครบทุกสิทธิ์ */
function school(opts) {
  const app = createApp(opts);
  app.full = app.signIn();
  app.run('staffSaveStaff', app.full, {
    seen: app.run('staffLoad', app.full).staff,
    rows: [{ email: OWNER, name: 'กมล', role: 'สิทธิ์เต็ม' }, { email: BUILDING, name: 'อาคาร', role: 'อาคารสถานที่' },
      { email: AV, name: 'โสต', role: 'โสตฯ' }, { email: EXEC, name: 'บริหาร', role: 'ผู้บริหาร' }],
  });
  app.building = app.signIn(BUILDING);
  app.av = app.signIn(AV);
  app.exec = app.signIn(EXEC);
  app.mail.length = 0;
  app.get = (no) => app.run('staffLoad', app.full).requests.find((r) => r.no === no);
  app.check = (token, no, input) => app.run('staffCheck', token, no, { updatedAt: app.get(no).updatedAt, ...input });
  app.decide = (token, no, input) => app.run('staffDecide', token, no, { updatedAt: app.get(no).updatedAt, stepId: (app.get(no).steps.find((s) => s.state === 'wait') || {}).id, ok: true, ...input });
  app.pass = (token, no) => app.check(token, no, Object.keys(app.get(no).sections).reduce((o, k) => ({ ...o, [k]: { ok: true } }), {}));
  app.approve = (no) => {
    app.pass(app.full, no);
    while (app.get(no).status === 'รออนุมัติ') app.decide(app.full, no);
  };
  app.to = () => app.mail.map((m) => m.to);
  return app;
}
const send = (app, extra) => { const input = booking(extra); return app.run('submitRequest', input, app.user(input.email)); };
const mineOf = (app, email = ME) => app.run('getMyRequests', email, app.user(email));

test('เลขที่เริ่ม 001 ใหม่วันที่ 1 ต.ค. ตามเวลาไทย', () => {
  const app = createApp({ now: '2026-09-30T16:59:59Z' });
  assert.equal(send(app).no, '001/2569');
  app.now += 1000;
  assert.equal(send(app, { startTime: '13:00', endTime: '14:00' }).no, '001/2570');
});

test('โค้ดทำงานได้ไม่ว่า Apps Script โหลดไฟล์ลำดับใด และรัน setup ซ้ำข้อมูลไม่เพิ่ม', () => {
  const app = createApp({ reverse: true });
  app.context.setup();
  assert.equal(app.run('getBoard', '2026-12-24', '2026-12-31').rooms.length, 6);
  assert.equal(app.google.triggers.length, 1);
});

test('ข้อมูลไม่ถูกต้องถูกปฏิเสธ และไม่ส่งอีเมล', () => {
  const app = createApp();
  for (const bad of [{ email: 'a@gmail.com' }, { email: 'a@bp-school.ac.th.evil.com' }, { email: 'x,b@bp-school.ac.th' }, { endTime: '08:00' }, { date: '2026-12-23' }, { date: '2026-02-30' },
    { date: '2026-12-24', startTime: '08:00' }, { date: '2028-12-24' }, { title: ' ' }, { people: 0 }, { people: '4.5' }, { people: 61 }, { roomId: 'R99' }, { startTime: '06:00' },
    { policy: false }, { screen: 'จอยักษ์' }, { items: [{ id: 'V01', qty: 99 }] }, { items: [{ id: 'V01', qty: 1 }, { id: 'V01', qty: 1 }] }, { items: [{ id: 'X', qty: 1 }] },
    { layout: { roomId: 'R02', items: [['tb', 0, 0, 0, 1, 1]] } }, { files: [{ name: 'a.exe', data: 'TVqQ' }] }]) {
    assert.throws(() => send(app, bad), /กรุณา|ต้อง|เกิน|ผ่านไป|จองล่วงหน้า|เปิดให้จอง|เหลือ|ไม่ถูกต้อง|ไม่พบ|ไม่ตรง|เฉพาะ/, JSON.stringify(bad));
  }
  assert.equal(app.mail.length, 0);
  assert.equal(Object.keys(app.google.files).length, 0);
});

test('จองห้องเดียวกันเวลาซ้อนกันไม่ได้ แต่ต่อเวลากันหรือคนละห้องได้', () => {
  const app = createApp();
  send(app);
  assert.throws(() => send(app, { startTime: '11:30', endTime: '13:00' }), /มีผู้จองแล้ว/);
  send(app, { startTime: '12:00', endTime: '13:00' });
  send(app, { roomId: 'R03' });
});

test('อุปกรณ์นับรวมทุกคำขอในเวลาเดียวกัน', () => {
  const app = createApp();
  send(app, { items: [{ id: 'V01', qty: 4 }] });
  assert.throws(() => send(app, { roomId: 'R03', items: [{ id: 'V01', qty: 2 }] }), /โปรเจกเตอร์ช่วงเวลานี้เหลือ 1/);
  send(app, { roomId: 'R03', items: PROJECTOR });
  send(app, { roomId: 'R03', startTime: '13:00', endTime: '14:00', items: [{ id: 'V01', qty: 5 }] });
});

test('แจ้งเจ้าหน้าที่ทุกคำขอ และแจ้งผู้ดูแลโสตฯ เฉพาะคำขอที่ใช้งานโสตฯ', () => {
  const app = school();
  send(app);
  assert.deepEqual(app.to(), [ME, OWNER + ',' + BUILDING]);
  app.mail.length = 0;
  send(app, { roomId: 'R03', items: PROJECTOR });
  assert.deepEqual(app.to(), [ME, [OWNER, BUILDING, AV].join()]);
});

const HEADS = { building: 'head1@bp-school.ac.th', av: 'head2@bp-school.ac.th' };
/** ใส่อีเมลหัวหน้างานสองคนและรองผู้อำนวยการ */
function withHeads(app) {
  const { recorders, approvers } = app.run('staffLoad', app.full);
  app.run('staffSaveSettings', app.full, { announcement: '', recorders, approvers: approvers.map((x) => ({ ...x, person: x.name + ' ก', email: HEADS[x.section] || 'deputy@bp-school.ac.th' })) });
}
const ids = (app, no) => app.get(no).steps.map((s) => s.id);

test('คำขอไปเฉพาะหัวหน้างานที่เกี่ยวข้อง', () => {
  const app = school();
  withHeads(app);
  const only = send(app).no;
  assert.deepEqual(ids(app, only), ['S01', 'S02', 'S03']);
  const av = send(app, { roomId: 'R05' }).no;
  assert.deepEqual(ids(app, av), ['AV', 'S02', 'S03'], 'ห้องโสตฯ ที่ไม่ใช้ของอาคารสถานที่');
  app.mail.length = 0;
  assert.equal(app.pass(app.building, av).status, 'รอหัวหน้างานโสตฯ');
  assert.deepEqual(app.to(), [HEADS.av, ME]);
});

test('ใช้ทั้งสองงาน: เจ้าหน้าที่คนเดียวตรวจครั้งเดียว แล้วหัวหน้างานต้องอนุมัติครบทั้งคู่ก่อนไปรองผู้อำนวยการ', () => {
  const app = school();
  withHeads(app);
  const { no } = send(app, { items: PROJECTOR });
  assert.throws(() => app.decide(app.full, no), /ไม่ได้อยู่ในขั้น/);
  assert.throws(() => app.check(app.building, no, { building: { ok: true } }), /ผลของโสตฯ/);
  app.mail.length = 0;
  assert.equal(app.pass(app.building, no).status, 'รอหัวหน้างานอาคารสถานที่และหัวหน้างานโสตฯ');
  assert.deepEqual(app.to(), [HEADS.building, HEADS.av, ME]);
  assert.throws(() => app.pass(app.building, no), /ไม่ได้อยู่ในขั้น|เลือกผล/);
  assert.throws(() => app.decide(app.building, no, { stepId: 'S02' }), /ไม่ได้อยู่ในขั้น/);
  app.mail.length = 0;
  assert.equal(app.decide(app.building, no, { stepId: 'AV' }).status, 'รอหัวหน้างานอาคารสถานที่', 'ใครก่อนก็ได้');
  assert.deepEqual(app.to(), [ME], 'ไม่แจ้งหัวหน้าอีกคนซ้ำ');
  app.now += 60000;
  assert.equal(app.decide(app.building, no, { stepId: 'S01' }).status, 'รอรองผู้อำนวยการ');
  assert.equal(app.decide(app.building, no).status, 'รอผู้อำนวยการ');
  app.mail.length = 0;
  assert.equal(app.decide(app.building, no).status, 'อนุมัติแล้ว');
  assert.match(app.mail.find((m) => m.to === ME).htmlBody, /doc\.html#no=/);
  assert.equal(app.mail.length, 2, 'ผู้ขอและเจ้าหน้าที่');
});

test('หัวหน้างานคนเดียวไม่อนุมัติ คำขอหยุด และย้อนผลได้ทีละคนตามลำดับที่บันทึกจริง', () => {
  const app = school();
  const { no } = send(app, { items: [{ id: 'V01', qty: 2 }] });
  app.pass(app.full, no);
  app.decide(app.full, no, { stepId: 'AV' });
  app.now += 60000;
  app.decide(app.full, no, { stepId: 'S01', ok: false, reason: 'ไม่เหมาะสม' });
  assert.equal(app.get(no).status, 'ไม่อนุมัติ');
  const undo = () => app.run('staffUndo', app.full, no, app.get(no).updatedAt).status;
  assert.equal(undo(), 'รอหัวหน้างานอาคารสถานที่');
  assert.equal(undo(), 'รอหัวหน้างานอาคารสถานที่และหัวหน้างานโสตฯ');
  assert.equal(undo(), 'รอเจ้าหน้าที่ตรวจ');
  assert.deepEqual(Object.values(app.get(no).sections).map((x) => x.state), ['wait', 'wait']);
});

test('ผู้ดูแลโสตฯ และผู้บริหารตรวจคำขอไม่ได้', () => {
  const app = school();
  const { no } = send(app, { items: PROJECTOR });
  assert.throws(() => app.pass(app.av, no), /เฉพาะเจ้าหน้าที่ผู้ตรวจ/);
  assert.throws(() => app.pass(app.exec, no), /ดูได้อย่างเดียว/);
});

test('คำขอที่ค้างจากลำดับเดิมเดินต่อได้จนจบ', () => {
  const app = school();
  const old = (r) => { r.steps = r.steps.filter((s) => s.id !== 'AV').map(({ section, ...s }) => s); };
  const write = (no, change) => {
    const { rows } = app.sheet('คำขอ');
    const col = (name) => rows[0].findIndex((h) => String(h) === name);
    const row = rows.find((x) => String(x[0]) === no);
    const r = { steps: JSON.parse(row[col('ผลอนุมัติ')]), sections: JSON.parse(row[col('ผลตรวจของเจ้าหน้าที่')]) };
    change(r);
    row[col('ผลอนุมัติ')] = JSON.stringify(r.steps);
    row[col('ผลตรวจของเจ้าหน้าที่')] = JSON.stringify(r.sections);
  };
  // อาคารสถานที่ตรวจไปแล้ว เหลือโสตฯ
  const half = send(app, { items: PROJECTOR }).no;
  write(half, (r) => { old(r); r.sections.building = { state: 'ok', at: '2026-12-24 09:00:00', by: 'อาคาร' }; });
  assert.equal(app.check(app.building, half, { av: { ok: true } }).status, 'รอหัวหน้างานอาคารสถานที่');
  assert.equal(app.get(half).sections.building.by, 'อาคาร');
  while (app.get(half).status === 'รออนุมัติ') app.decide(app.full, half);
  assert.deepEqual([app.get(half).status, ids(app, half)], ['อนุมัติแล้ว', ['S01', 'S02', 'S03']]);
});

test('ชีตเดิมที่ยังไม่มีหัวหน้างานโสตฯ ได้ขั้นนี้เอง และชื่อเดิมไม่หาย', () => {
  const app = school();
  withHeads(app);
  const { rows } = app.sheet('ขั้นอนุมัติ');
  rows.splice(rows.findIndex((x) => x[0] === 'AV'), 1);
  assert.deepEqual(app.run('staffLoad', app.full).approvers.map((x) => [x.id, x.person]), [['S01', 'หัวหน้างานอาคารสถานที่ ก'], ['AV', ''], ['S02', 'รองผู้อำนวยการ ก'], ['S03', 'ผู้อำนวยการ ก']]);
  assert.deepEqual(ids(app, send(app, { items: PROJECTOR }).no), ['S01', 'AV', 'S02', 'S03']);
});

test('โสตฯ บันทึกผลแทนผู้อนุมัติไม่ได้ และตั้งให้เหลือเฉพาะสิทธิ์เต็มได้', () => {
  const app = school();
  const { no } = send(app);
  app.check(app.building, no, { building: { ok: true } });
  assert.throws(() => app.decide(app.av, no), /ทำได้เฉพาะ/);
  const s = app.run('staffLoad', app.full);
  app.run('staffSaveSettings', app.full, { announcement: '', recorders: s.recorderChoices[1], approvers: s.approvers });
  assert.throws(() => app.decide(app.building, no), /เฉพาะสิทธิ์เต็ม/);
  app.decide(app.full, no);
});

test('จัดให้ไม่ได้ต้องมีเหตุผล หยุดที่ขั้นนั้น และห้องกลับมาว่างทันที', () => {
  const app = school();
  const { no } = send(app, { items: PROJECTOR });
  const no_ = { ok: false, reason: 'อุปกรณ์ไม่พอ' };
  assert.throws(() => app.check(app.building, no, { building: { ok: false }, av: { ok: false } }), /เหตุผล/);
  app.mail.length = 0;
  app.check(app.building, no, { building: no_, av: no_, note: 'ส่งซ่อม' });
  assert.equal(app.get(no).status, 'ไม่อนุมัติ');
  assert.equal(app.get(no).reason, 'อุปกรณ์ไม่พอ: ส่งซ่อม');
  assert.deepEqual(app.to(), [ME, [OWNER, BUILDING, AV].join()], 'ผู้ขอและเจ้าหน้าที่');
  send(app, { items: PROJECTOR });
});

test('ย้อนผลที่บันทึกผิดได้ แต่ถ้าห้องถูกจองไปแล้วต้องไม่ชนกัน', () => {
  const app = school();
  const { no } = send(app);
  app.check(app.full, no, { building: { ok: true } });
  app.decide(app.full, no, { ok: false, reason: 'ไม่เหมาะสม' });
  app.run('staffUndo', app.full, no, app.get(no).updatedAt);
  assert.equal(app.get(no).status, 'รออนุมัติ');
  assert.equal(app.get(no).reason, '');
  app.decide(app.full, no, { ok: false, reason: 'ไม่เหมาะสม' });
  send(app);
  assert.throws(() => app.run('staffUndo', app.full, no, app.get(no).updatedAt), /มีผู้จองแล้ว/);
  assert.equal(app.get(no).status, 'ไม่อนุมัติ');
});

test('จัดอุปกรณ์ได้บางส่วน ส่วนที่ไม่ได้ใช้กลับไปว่าง', () => {
  const app = school();
  const { no } = send(app, { items: [{ id: 'V01', qty: 4 }] });
  assert.throws(() => app.check(app.building, no, { building: { ok: true }, av: { ok: true, given: { V01: 5 } } }), /0-4/);
  app.check(app.building, no, { building: { ok: true }, av: { ok: true, given: { V01: 2 } } });
  assert.equal(app.get(no).items[0].given, 2);
  send(app, { roomId: 'R03', items: [{ id: 'V01', qty: 3 }] });
});

test('ย้ายห้องตอนตรวจ: ห้องใหม่ต้องว่าง ผังเดิมถูกล้าง และห้องของโสตฯ ต้องให้หัวหน้างานโสตฯ อนุมัติด้วย', () => {
  const app = school();
  const layout = { roomId: 'R01', c: 24, r: 16, sw: 8, sh: 1, len: 3, per: 3, seats: 6, tables: 1, rounds: 0, items: [['tb', 3, 4, 0, 2, 1]] };
  const { no } = send(app, { layout });
  assert.deepEqual(app.get(no).layout, layout);
  send(app, { roomId: 'R04' });
  assert.throws(() => app.check(app.building, no, { building: { ok: true, roomId: 'R04' } }), /มีผู้จองแล้ว/);
  assert.throws(() => app.check(app.building, no, { building: { ok: true, roomId: 'R02' } }), /เกินความจุ/);
  assert.equal(app.check(app.building, no, { building: { ok: true, roomId: 'R05' } }).status, 'รอหัวหน้างานอาคารสถานที่และหัวหน้างานโสตฯ');
  assert.deepEqual(ids(app, no), ['S01', 'AV', 'S02', 'S03']);
  assert.equal(app.get(no).layout, null);
});

test('แก้คำขอที่มีคนอื่นแก้ไปแล้วไม่ได้', () => {
  const app = school();
  const { no } = send(app);
  const old = app.get(no).updatedAt;
  app.check(app.building, no, { building: { ok: true } });
  assert.throws(() => app.run('staffCancel', app.building, no, { updatedAt: old, reason: 'x' }), /โหลดหน้าใหม่/);
});

test('เจ้าหน้าที่แก้วันเวลาและยกเลิกได้ พร้อมแจ้งผู้ขอว่าเปลี่ยนอะไร', () => {
  const app = school();
  const { no } = send(app);
  send(app, { startTime: '13:00', endTime: '15:00' });
  const edit = (x) => app.run('staffEdit', app.building, no, { updatedAt: app.get(no).updatedAt, roomId: 'R01', date: '2026-12-28', startTime: '09:00', endTime: '12:00', people: 40, title: 'ประชุมกลุ่มสาระ', detail: '', ...x });
  assert.throws(() => edit({ endTime: '14:00' }), /มีผู้จองแล้ว/);
  assert.throws(() => edit({}), /ยังไม่มีข้อมูลที่เปลี่ยน/);
  app.mail.length = 0;
  edit({ endTime: '11:00' });
  assert.match(app.mail.find((m) => m.to === ME).body, /เวลาสิ้นสุด: 12:00 → 11:00/);
  app.run('staffCancel', app.building, no, { updatedAt: app.get(no).updatedAt, reason: 'ผู้ขอแจ้งยกเลิก' });
  assert.equal(app.get(no).status, 'ยกเลิก');
  assert.throws(() => edit({}), /สิ้นสุดแล้ว/);
});

test('ช่วงปิดใช้งานกันการจอง และบอกคำขอเดิมที่ชน', () => {
  const app = school();
  const { no } = send(app);
  const room = app.run('staffLoad', app.building).rooms[0];
  const close = { roomId: 'R01', startDate: '2026-12-28', endDate: '2026-12-31', startTime: '', endTime: '', reason: 'ปรับปรุง' };
  assert.deepEqual(app.run('staffSaveRoom', app.building, { room, seen: room, closures: [close] }).clashes, [no]);
  assert.throws(() => send(app, { date: '2026-12-29' }), /ปรับปรุง/);
  send(app, { roomId: 'R03', date: '2026-12-29' });
  const [saved] = app.run('staffLoad', app.building).closures;
  app.run('staffSaveRoom', app.building, { room, seen: room, closures: [{ ...saved, startTime: '13:00', endTime: '16:00' }] });
  send(app, { date: '2026-12-29' });
  assert.throws(() => send(app, { date: '2026-12-29', startTime: '15:00', endTime: '17:00' }), /ปรับปรุง/);
  app.run('staffSaveRoom', app.building, { room, seen: room, closures: [] });
  assert.equal(app.run('staffLoad', app.building).closures.length, 0);
});

test('ตั้งประเภทสถานที่เองได้ และครูเห็นประเภทนั้น', () => {
  const app = school();
  const room = app.run('staffLoad', app.building).rooms[0];
  const save = (type) => app.run('staffSaveRoom', app.building, { room: { ...room, id: '', name: 'ลานหน้าอาคาร', type }, closures: [] });
  for (const bad of ['', '   ', 'ก'.repeat(61)]) assert.throws(() => save(bad), /ประเภทสถานที่/);
  const { id } = save(' ลานกิจกรรม ');
  assert.equal(app.run('getBoard', '2026-12-28', '2026-12-28').rooms.find((r) => r.id === id).type, 'ลานกิจกรรม');
});

test('แก้ห้องต้องมีสิทธิ์ และไม่เขียนทับการแก้ของคนอื่น', () => {
  const app = school();
  const room = app.run('staffLoad', app.building).rooms[0];
  for (const t of [app.av, app.exec]) assert.throws(() => app.run('staffSaveRoom', t, { room, seen: room, closures: [] }), /เฉพาะ|อย่างเดียว/);
  app.run('staffSaveRoom', app.building, { room: { ...room, seats: 70 }, seen: room, closures: [] });
  assert.throws(() => app.run('staffSaveRoom', app.building, { room, seen: room, closures: [] }), /โหลดหน้าใหม่/);
  const added = app.run('staffSaveRoom', app.building, { room: { ...room, id: '', name: 'ห้องใหม่' }, closures: [] });
  assert.equal(added.id, 'R07');
  assert.equal(send(app, { roomId: 'R07', people: 60 }).no, '001/2570');
});

test('โสตฯ จัดการรายชิ้น ชำรุดแล้วยืมไม่ได้ และแจ้งเมื่อเหลือน้อย', () => {
  const app = school();
  const load = () => { const d = app.run('staffLoad', app.av); return { item: d.items.find((i) => i.id === 'V01'), units: d.units.filter((u) => u.itemId === 'V01') }; };
  const { item, units } = load();
  assert.equal(item.usable, 5);
  assert.throws(() => app.run('staffSaveItem', app.exec, { item, seen: item, units }), /อย่างเดียว/);
  const broken = units.map((u, i) => (i < 4 ? { ...u, state: 'ชำรุด', note: 'ภาพสั่น' } : u));
  app.run('staffSaveItem', app.av, { item, seen: item, units: broken });
  assert.deepEqual([load().item.usable, load().item.broken], [1, 4]);
  assert.match(app.mail.at(-1).subject, /เหลือน้อย/);
  assert.throws(() => send(app, { items: [{ id: 'V01', qty: 2 }] }), /เหลือ 1/);
  app.run('staffSaveItem', app.av, { item: load().item, seen: load().item, units: broken.slice(1) });
  assert.equal(load().units.length, 4);
});

test('ลำดับอนุมัติแก้ได้ คำขอเดิมยังเดินตามลำดับเดิม', () => {
  const app = school();
  const { no } = send(app);
  const s = app.run('staffLoad', app.full);
  const save = (approvers) => app.run('staffSaveSettings', app.full, { announcement: 'ปิดเทอม', recorders: s.recorders, approvers });
  const off = s.approvers.filter((x) => x.section).map((x) => ({ ...x, active: 'ปิด' }));
  save([...off, { ...s.approvers.at(-1), person: 'ผอ. สมชาย', email: EXEC }]);
  assert.equal(app.get(no).steps.length, 3);
  const next = send(app, { roomId: 'R03' });
  assert.deepEqual(app.get(next.no).steps.map((x) => x.short), ['ผอ.']);
  app.mail.length = 0;
  app.approve(next.no);
  assert.ok(app.to().includes(EXEC), 'แจ้งผู้อนุมัติที่ใส่อีเมลไว้');
  assert.equal(app.get(next.no).steps[0].person, 'ผอ. สมชาย');
  assert.equal(app.run('getBoard', '2026-12-24', '2026-12-31').announcement, 'ปิดเทอม');
  save([{ name: 'หัวหน้าใหม่', short: 'หน.', active: 'ใช้' }]);
  assert.deepEqual(app.run('staffLoad', app.full).approvers.map((x) => x.active), ['ปิด', 'ปิด', 'ใช้'], 'หัวหน้างานลบไม่ได้และยังปิดอยู่');
  assert.equal(app.run('staffLoad', app.full).approvers[2].id, 'S04', 'รหัสขั้นที่ลบแล้วไม่ถูกใช้ซ้ำ');
  save([]);
  const last = send(app, { roomId: 'R04' });
  app.check(app.building, last.no, { building: { ok: true } });
  assert.equal(app.get(last.no).status, 'อนุมัติแล้ว', 'ไม่มีขั้นอนุมัติ ผ่านเจ้าหน้าที่แล้วจบ');
});

test('ข้อมูลที่ทุกคนเห็นไม่มีชื่อ อีเมล เบอร์ หรือรหัสเอกสาร', () => {
  const app = createApp();
  const { key } = send(app);
  const board = JSON.stringify(app.run('getBoard', '2026-12-01', '2026-12-31'));
  for (const secret of [ME, 'ครู ทดสอบ', '081', key, OWNER]) assert.ok(!board.includes(secret), secret);
  const mine = JSON.stringify(mineOf(app));
  for (const secret of ['081', key]) assert.ok(!mine.includes(secret), secret);
  assert.deepEqual(mineOf(app, 'other@bp-school.ac.th'), []);
});

test('ไฟล์และเอกสารเปิดได้เฉพาะผู้มีรหัส และส่งภาพขึ้นจอภายหลังได้', () => {
  const app = school();
  const sent = send(app, { screen: 'จอ LED', screenAt: 'ก่อนเริ่มงาน 30 นาที', files: [{ name: 'กำหนดการ.pdf', data: 'JVBERi0xLjQ=' }] });
  assert.equal(app.run('getFile', sent.no, sent.key, 0).name, 'กำหนดการ.pdf');
  assert.throws(() => app.run('getFile', sent.no, 'x', 0), /ลิงก์นี้/);
  assert.throws(() => app.run('getDocument', sent.no, ''), /ลิงก์นี้/);
  assert.throws(() => app.run('getFile', sent.no, sent.key, 'screen'), /ไม่พบไฟล์/);
  assert.throws(() => app.run('sendScreen', sent.no, sent.key, { name: 'a.pdf', data: 'JVBERi0xLjQ=' }), /JPG หรือ PNG/);
  app.mail.length = 0;
  app.run('sendScreen', sent.no, sent.key, { name: 'ป้าย.png', data: PNG });
  assert.deepEqual(app.to(), [[OWNER, BUILDING, AV].join()]);
  assert.equal(app.run('staffFile', app.av, sent.no, 'screen').data, PNG);
  assert.equal(app.run('getDocument', sent.no, sent.key).phone, '081 000 0000');
  const { approvers, announcement, recorders } = app.run('staffLoad', app.full);
  app.run('staffSaveSettings', app.full, { announcement, recorders, approvers: approvers.map((x, i) => ({ ...x, person: 'ผู้อนุมัติ ' + (i + 1) })) });
  assert.deepEqual(app.run('getDocument', sent.no, sent.key).steps.map((s) => [s.person, s.state]), [1, 2, 3, 4].map((n) => ['ผู้อนุมัติ ' + n, 'wait']), 'ขั้นที่รอมีชื่อผู้อนุมัติไว้พิมพ์');
});

test('ขั้นที่ 2 มีชื่อเจ้าหน้าที่คนเดียว และจำชื่อไว้เมื่อบันทึกผล', () => {
  const app = school();
  const { no, key } = send(app, { screen: 'จอ LED', screenAt: 'ก่อนเริ่มงาน 30 นาที' });
  const people = () => Object.values(app.run('getDocument', no, key).sections).map((x) => x.person);
  const { approvers, recorders } = app.run('staffLoad', app.full);
  assert.deepEqual(people(), ['อาคาร', 'อาคาร'], 'ไม่ได้ตั้งชื่อ ใช้เจ้าหน้าที่คนแรก');
  const save = (x) => app.run('staffSaveSettings', app.full, { announcement: '', recorders, approvers, ...x });
  save({ checker: 'เจ้าหน้าที่ ก' });
  save({});
  assert.deepEqual(people(), ['เจ้าหน้าที่ ก', 'เจ้าหน้าที่ ก'], 'หน้าเว็บรุ่นเก่าบันทึกแล้วชื่อไม่หาย');
  app.pass(app.building, no);
  save({ checker: 'คนใหม่' });
  assert.deepEqual(people(), ['เจ้าหน้าที่ ก', 'เจ้าหน้าที่ ก']);
});

test('ลายเซ็นขึ้นในใบเฉพาะขั้นที่บันทึกผลแล้ว และผูกกับชื่อคน', () => {
  const app = school();
  // ชีตที่ติดตั้งก่อนมีลายเซ็นไม่มีแท็บนี้
  delete app.google.books.book.sheets['ลายเซ็น'];
  const png = (n) => 'data:image/png;base64,iVBORw0KGgo' + n;
  const { no, key } = send(app);
  const signs = () => app.run('getDocument', no, key).signatures;
  const { recorders, approvers } = app.run('staffLoad', app.full);
  const named = approvers.map((x) => ({ ...x, person: 'คุณ ' + x.id }));
  const save = (x) => app.run('staffSaveSettings', app.full, { announcement: '', recorders, approvers: named, ...x });
  assert.deepEqual(signs(), {}, 'ยังไม่มีแท็บก็เปิดใบได้');
  assert.throws(() => app.run('staffSaveSettings', app.full, { announcement: '', recorders, approvers, signatures: { S01: png('A') } }), /ใส่ชื่อ/);
  assert.throws(() => save({ signatures: { S01: 'data:image/svg+xml;base64,AAAA' } }), /ลายเซ็นไม่ถูกต้อง/);
  assert.throws(() => save({ signatures: { S01: png('A'.repeat(46000)) } }), /ใหญ่เกินไป/);
  assert.throws(() => app.run('staffSaveSettings', app.building, { signatures: { S01: png('A') } }), /เฉพาะสิทธิ์เต็ม/);
  save({ checker: 'ผู้ตรวจ', signatures: { CHECK: png('C'), S01: png('A'), S02: png('B') } });
  assert.deepEqual(signs(), {}, 'ขั้นที่ยังรอไม่มีลายเซ็น');
  app.pass(app.building, no);
  assert.deepEqual(signs(), { CHECK: png('C') });
  app.decide(app.full, no);
  assert.deepEqual(signs(), { CHECK: png('C'), S01: png('A') });
  // เปลี่ยนคน: คนใหม่ไม่ได้ลายเซ็นของคนเดิม ใบเก่ายังเหมือนเดิม
  save({ approvers: named.map((x) => (x.id === 'S01' ? { ...x, person: 'คนใหม่' } : x)) });
  assert.deepEqual(Object.keys(app.run('staffLoad', app.full).signatures).sort(), ['CHECK', 'S02']);
  assert.equal(signs().S01, png('A'));
  save({ signatures: { S01: '' } });
  assert.deepEqual(signs(), { CHECK: png('C') });
  for (const t of [app.building, app.av, app.exec]) assert.equal(app.run('staffLoad', t).signatures, null);
  for (const out of [mineOf(app), app.run('getBoard', '2026-12-01', '2026-12-31'), app.run('staffLoad', app.building)]) assert.ok(!JSON.stringify(out).includes('iVBOR'));
  assert.ok(!JSON.stringify(app.sheet('ประวัติ').rows).includes('iVBOR'));
  app.run('staffUndo', app.full, no, app.get(no).updatedAt);
  app.run('staffUndo', app.full, no, app.get(no).updatedAt);
  assert.deepEqual(signs(), {}, 'ย้อนผลแล้วลายเซ็นหายไป');
});

test('ผู้บริหารดูได้อย่างเดียว ไม่ได้รหัสเอกสารหรือรายชื่อเจ้าหน้าที่', () => {
  const app = school();
  const { no } = send(app);
  const d = app.run('staffLoad', app.exec);
  assert.deepEqual([d.requests[0].key, d.staff, d.can.book], ['', null, false]);
  const seen = app.get(no).updatedAt;
  for (const call of [['staffCancel', no, { updatedAt: seen, reason: 'x' }], ['staffUndo', no, seen], ['staffBook', booking()], ['staffReady', no, 'building', true], ['staffSaveSettings', {}], ['staffSaveStaff', {}]]) {
    assert.throws(() => app.run(call[0], app.exec, ...call.slice(1)), /อย่างเดียว|ไม่ได้/, call[0]);
  }
});

test('คำสั่งเจ้าหน้าที่ใช้ไม่ได้ถ้า token ปลอม หมดอายุ หรือถูกนำชื่อออก', () => {
  const app = school();
  const [email, exp, sig] = app.building.split('|');
  for (const t of [undefined, '', 'x', `${email}|${exp}`, `${email}|${Number(exp) + 1}|${sig}`, `${OWNER}|${exp}|${sig}`]) {
    assert.throws(() => app.run('staffLoad', t), (e) => e.signIn === true);
  }
  const { staff } = app.run('staffLoad', app.full);
  app.run('staffSaveStaff', app.full, { seen: staff, rows: staff.filter((x) => x.email !== BUILDING) });
  assert.throws(() => app.run('staffLoad', app.building), (e) => e.signIn === true);
  assert.throws(() => app.run('staffSaveStaff', app.full, { seen: app.run('staffLoad', app.full).staff, rows: staff.filter((x) => x.email !== OWNER) }), /ตัวเองไม่ได้/);
  app.now += 13 * 3600000;
  assert.throws(() => app.run('staffLoad', app.full), (e) => e.signIn === true);
});

test('รหัสผ่านผิด 5 ครั้งถูกล็อก และเปลี่ยนรหัสแล้วเครื่องเดิมใช้ต่อไม่ได้', () => {
  const app = school();
  const key = 'a'.repeat(64);
  const other = 'b'.repeat(64);
  assert.ok(app.run('staffSignIn', AV, key, true).token);
  assert.throws(() => app.run('staffSignIn', ME, key), /ไม่มีสิทธิ์/);
  app.run('staffChangePassword', app.av, key, other);
  assert.throws(() => app.run('staffLoad', app.av), (e) => e.signIn === true);
  for (let i = 0; i < 5; i++) assert.throws(() => app.run('staffSignIn', AV, key), /ไม่ถูกต้อง/);
  assert.throws(() => app.run('staffSignIn', AV, other), /รอ 15 นาที/);
  assert.throws(() => app.run('staffSetPassword', app.building, AV, key), /ผู้ดูแลระบบ/);
  app.run('staffSetPassword', app.full, AV, key);
  app.run('staffSignIn', AV, key);
});

test('คำสั่งที่เรียกจากอินเทอร์เน็ตได้มีเท่าที่กำหนด และข้อผิดพลาดภายในไม่เปิดเผยรายละเอียด', () => {
  const app = createApp();
  for (const a of ['setup', 'save_', 'remindTomorrow', 'constructor', 'toString', '__proto__', undefined]) assert.throws(() => app.run(a), /ไม่รู้จักคำสั่ง/, String(a));
  assert.match(app.post('not json').error, /ระบบขัดข้อง/);
  assert.match(app.post('{"action":"staffSaveStaff"').error, /ระบบขัดข้อง/);
});

test('ข้อความที่ขึ้นต้นด้วย = ไม่กลายเป็นสูตร และ HTML ในอีเมลถูก escape', () => {
  const app = createApp();
  send(app, { title: '=IMPORTXML("x")<img src=x>' });
  assert.equal(mineOf(app)[0].title, '=IMPORTXML("x")<img src=x>');
  assert.doesNotMatch(app.mail[0].htmlBody, /<img/);
});

test('อีเมลส่งไม่ได้ คำขอยังถูกบันทึกและแจ้งผู้ใช้', () => {
  const app = createApp();
  app.google.mailDown = true;
  assert.equal(send(app).mailed, false);
  assert.equal(mineOf(app).length, 1);
});

test('หัวคอลัมน์ถูกสลับ ระบบหยุดแทนที่จะเขียนผิดช่อง', () => {
  const app = createApp();
  app.sheet('คำขอ').rows[0].reverse();
  assert.throws(() => send(app), /หัวคอลัมน์/);
});

test('เตรียมงานแล้วบันทึกได้เฉพาะส่วนของตน และแจ้งงานของพรุ่งนี้', () => {
  const app = school();
  const { no } = send(app, { date: '2026-12-25', items: PROJECTOR });
  assert.throws(() => app.run('staffReady', app.building, no, 'building', true), /ยังไม่ถึง/);
  app.approve(no);
  app.run('staffReady', app.building, no, 'building', true);
  assert.throws(() => app.run('staffReady', app.av, no, 'building', true), /ไม่ได้/);
  app.run('staffReady', app.av, no, 'av', true);
  assert.ok(app.get(no).sections.building.ready);
  app.mail.length = 0;
  app.context.remindTomorrow();
  assert.deepEqual(app.to(), [OWNER + ',' + BUILDING, AV, ME]);
  assert.match(app.mail[1].body, /โปรเจกเตอร์ 1/);
});

test('เจ้าหน้าที่จองแทนได้ และเก็บว่าใครจอง', () => {
  const app = school();
  const { no } = app.run('staffBook', app.av, booking({ policy: undefined }));
  assert.equal(app.get(no).bookedBy, AV);
  assert.equal(app.get(no).status, 'รอเจ้าหน้าที่');
});

test('ครูยืนยันอีเมลด้วยรหัสก่อนส่งและดูคำขอ และใช้ชื่อคนอื่นไม่ได้', () => {
  const app = createApp();
  const other = 'other@bp-school.ac.th';
  for (const token of [undefined, '', 'x|9999999999999|y', app.full]) {
    for (const call of [['submitRequest', booking(), token], ['getMyRequests', ME, token]]) assert.throws(() => app.run(...call), (e) => e.signIn && /ยืนยันอีเมล/.test(e.message));
  }
  assert.throws(() => app.run('getMyRequests', ME, app.signIn()), /ยืนยันอีเมล/, 'token เจ้าหน้าที่ใช้แทนไม่ได้');
  assert.throws(() => app.run('userRequestCode', 'a@gmail.com'), /อีเมลโรงเรียน/);

  const challenge = app.run('userRequestCode', ' Teacher@bp-school.ac.th ');
  assert.equal(app.mail.at(-1).to, ME);
  assert.throws(() => app.run('staffVerifyCode', challenge, app.code(), 'a'.repeat(64)), /รหัสไม่ถูกต้อง/, 'รหัสของครูใช้ตั้งรหัสผ่านเจ้าหน้าที่ไม่ได้');
  const { email, token } = app.run('userVerifyCode', challenge, app.code());
  assert.equal(email, ME);
  assert.throws(() => app.run('userVerifyCode', challenge, app.code()), /รหัสไม่ถูกต้อง/, 'ใช้ซ้ำไม่ได้');
  assert.throws(() => app.run('staffLoad', token), /ส่วนเจ้าหน้าที่/);

  app.run('submitRequest', booking({ email: other }), token);
  assert.equal(app.run('getMyRequests', other, token).length, 1, 'ใช้อีเมลที่ยืนยัน ไม่ใช่อีเมลที่ส่งมา');
  assert.equal(mineOf(app, other).length, 0);
  assert.throws(() => app.run('getMyRequests', other, token.replace(ME, other)), /ยืนยันอีเมล/);
  app.now += 181 * 86400000;
  assert.throws(() => app.run('getMyRequests', ME, token), /ยืนยันอีเมล/);
});

test('รหัสยืนยันของครูผิด 5 ครั้งต้องขอใหม่ จำกัดการส่ง และแจ้งเมื่อส่งอีเมลไม่ได้', () => {
  const app = createApp();
  const challenge = app.run('userRequestCode', ME);
  const code = app.code();
  for (let i = 0; i < 5; i++) assert.throws(() => app.run('userVerifyCode', challenge, 'x'), /รหัสไม่ถูกต้อง/);
  assert.throws(() => app.run('userVerifyCode', challenge, code), /รหัสไม่ถูกต้อง/);
  assert.throws(() => app.run('userRequestCode', ME), /รอ 1 นาที/);
  for (let i = 0; i < 4; i++) { app.now += 61000; app.run('userRequestCode', ME); }
  app.now += 61000;
  assert.throws(() => app.run('userRequestCode', ME), /ครบ 5 ครั้ง/);
  const late = app.run('userRequestCode', 'late@bp-school.ac.th');
  app.now += 11 * 60000;
  assert.throws(() => app.run('userVerifyCode', late, app.code()), /หมดอายุ/);
  app.google.mailDown = true;
  assert.throws(() => app.run('userRequestCode', 'down@bp-school.ac.th'), /ส่งอีเมลรหัสไม่สำเร็จ/);
});
