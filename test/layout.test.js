// ทดสอบตัวช่วยสร้างผังห้องใน docs/layout.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Plan, planRoom } = require('../docs/layout.js');

const ITEMS = [
  { id: 'B01', role: 'table', usable: 60, tableCm: 180, perSide: 3 },
  { id: 'B02', role: 'chair', usable: 600 },
  { id: 'B03', role: 'round', usable: 10 },
];
const HALL = { id: 'R03', name: 'หอประชุม', seats: 500, width: 24, length: 18, stageWidth: 8.4, stageDepth: 1.8 };
const MEETING = { id: 'R01', name: 'ห้องประชุม', seats: 60, width: 14.4, length: 9.6, stageWidth: 4.8, stageDepth: 0.6 };

const zone = (R, more) => ({ pat: 'row', m: 1, k: 1, w: 1, g: 1, p: 1, tot: 0, y0: Plan.front(R), n: 0, per: 3, gp: 6, base: [], id: 1, z: 1, ...more });
function make(R, more) {
  const s = zone(R, more);
  return Plan.build(R, { ...s, ...Plan.suggest(R, s, true) });
}
const problems = (R, items, n) => Plan.check(R, items, n, 3).list.filter((x) => !x.ok).map((x) => x.text);

test('เก้าอี้ชุดละ 5 ตัว 2 ชุด 10 แถว ได้ 100 ที่ และเวทีโล่ง', () => {
  const R = planRoom(HALL, ITEMS);
  const { items } = Plan.build(R, zone(R, { m: 5, k: 2, w: 10, g: 2 }));
  assert.equal(items.length, 20);
  assert.equal(Plan.seats(R, items, 3), 100);
  assert.deepEqual(problems(R, items, 100), []);
});

test('โต๊ะหน้าขาวนั่งได้ 3 คนต่อด้าน และ 6 คนเมื่อจัดสองด้าน', () => {
  const R = planRoom(HALL, ITEMS);
  const table = { id: 1, t: 'tb', x: 5, y: 8, r: 0, m: 1, z: 1 };
  assert.equal(Plan.seats(R, [{ ...table, s: 1 }], 3), 3);
  assert.equal(Plan.seats(R, [{ ...table, s: 2 }], 3), 6);
});

test('ผังที่ระบบแนะนำมีที่นั่งพอ ไม่ทับกัน และไม่เกินโต๊ะเก้าอี้ที่มี', () => {
  const cases = [[MEETING, 'group', 48], [MEETING, 'class', 24], [MEETING, 'row', 60], [MEETING, 'u', 18], [HALL, 'group', 120], [HALL, 'class', 90], [HALL, 'row', 300]];
  for (const [room, pat, n] of cases) {
    const R = planRoom(room, ITEMS);
    assert.deepEqual(problems(R, make(R, { pat, n }).items, n), [], `${room.name} ${pat} ${n} คน`);
  }
});

test('ห้องโล่งไม่มีของในผัง', () => {
  const R = planRoom(HALL, ITEMS);
  assert.deepEqual(make(R, { pat: 'none', n: 100 }).items, []);
});

test('ขอมากกว่าที่วางได้ ระบบบอกว่าได้กี่ที่', () => {
  const R = planRoom(MEETING, ITEMS);
  const built = Plan.build(R, zone(R, { m: 5, k: 2, w: 40, g: 2 }));
  assert.match(built.note, /พื้นที่วางได้/);
  assert.ok(Plan.seats(R, built.items, 3) < 400);
});

test('ของทับกัน ขวางเวที และโต๊ะไม่พอ ถูกแจ้งเตือน', () => {
  const R = planRoom(HALL, ITEMS, { B01: 1, B02: 600, B03: 10 });
  const table = { t: 'tb', r: 0, s: 1, m: 1, z: 1 };
  const items = [{ ...table, id: 1, x: 18, y: 0 }, { ...table, id: 2, x: 19, y: 0 }];
  const text = problems(R, items, 1).join(' ');
  assert.match(text, /ทับกัน/);
  assert.match(text, /ขวางเวที/);
  assert.match(text, /โต๊ะไม่พอ/);
});

test('บันทึกแล้วเปิดใหม่ได้ผังเดิม', () => {
  const R = planRoom(HALL, ITEMS);
  const { items } = make(R, { pat: 'class', n: 60 });
  const saved = JSON.parse(JSON.stringify(Plan.save(R, items, 3)));
  assert.equal(saved.seats, Plan.seats(R, items, 3));
  assert.deepEqual(Plan.save(R, Plan.load(saved), 3), saved);
});
