// โหลดโค้ดใน src/ มารันกับบริการ Google จำลอง โดยไม่ต้อง deploy
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const nodeCrypto = require('crypto');
const { createGoogle } = require('./google');

const SRC = path.join(__dirname, '..', 'src');
const OWNER = 'owner@bp-school.ac.th';
const crypto = {
  uuid: () => nodeCrypto.randomUUID(),
  hmac: (text, key) => [...nodeCrypto.createHmac('sha256', key).update(text).digest()],
  encode: (bytes) => Buffer.from(bytes).toString('base64'),
  decode: (text) => [...Buffer.from(text, 'base64')],
};

/** now = เวลาคงที่สำหรับทดสอบ ถ้าเป็น null ใช้เวลาจริง */
function createApp({ now = '2026-12-24T03:00:00Z', reverse = false } = {}) {
  const app = { now: now && new Date(now).getTime() };
  const time = () => app.now || Date.now();
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(time()); }
    static now() { return time(); }
  }
  const google = createGoogle({ crypto, owner: OWNER, clock: { now: time, sleep: (ms) => { if (app.now) app.now += ms; } } });
  const context = vm.createContext({ Date: FakeDate, console: { log() {}, error: (e) => { app.lastError = e; } }, ...google.services });
  // ลำดับไฟล์ใน Apps Script ขึ้นกับหน้าแก้ไข โค้ดต้องใช้ได้ทุกลำดับ
  const sources = fs.readdirSync(SRC).filter((f) => f.endsWith('.gs')).sort();
  for (const f of reverse ? sources.reverse() : sources) vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), context, { filename: f });

  app.google = google.state;
  app.mail = google.state.mail;
  app.context = context;
  // เรียกเหมือนหน้าเว็บ: ส่งข้อความ JSON เข้า doPost แล้วอ่าน JSON กลับ
  app.post = (body) => JSON.parse(context.doPost({ postData: { contents: body } }).text);
  app.run = (action, ...args) => {
    const out = app.post(JSON.stringify({ action, args }));
    if (out.error) throw Object.assign(new Error(out.error), { signIn: out.signIn });
    return out.data;
  };
  app.sheet = (name) => google.state.books.book.getSheetByName(name);
  app.code = () => app.mail.at(-1).body.match(/\d{8}/)[0];
  app.signIn = (email = OWNER, key = 'a'.repeat(64)) => {
    const challenge = app.run('staffRequestCode', email);
    return app.run('staffVerifyCode', challenge, app.code(), key).token;
  };
  /** token ของครูที่ยืนยันอีเมลแล้ว ใช้ในชุดทดสอบเพื่อไม่ต้องขอรหัสทุกครั้ง */
  app.user = (email) => { const expires = time() + 86400000; return [email, expires, context.sign_(['user', email, expires].join('|'))].join('|'); };
  context.setup();
  return app;
}

const booking = (extra) => ({
  email: 'teacher@bp-school.ac.th', name: 'ครู ทดสอบ', position: 'ครู', department: 'ภาษาไทย', phone: '081 000 0000',
  title: 'ประชุมกลุ่มสาระ', kind: 'ประชุม', detail: '', roomId: 'R01', date: '2026-12-28', startTime: '09:00', endTime: '12:00',
  people: 40, setup: 'ห้องโล่ง', layout: null, items: [], screen: '', files: [], policy: true, ...extra,
});

module.exports = { createApp, booking, OWNER };
