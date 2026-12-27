// หน้าหลักของตัวอย่าง: ถือข้อมูลและระบบหลังบ้านไว้ แล้วให้หน้าเว็บจริงในเฟรมเรียกใช้
const el = (id) => document.getElementById(id);

// HMAC-SHA256 แบบทันที เพราะ Apps Script เรียกแบบไม่ต้องรอ แต่ crypto.subtle ของเบราว์เซอร์ต้องรอ
const K = [];
const H0 = [];
for (let n = 2; K.length < 64; n++) {
  let prime = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
  if (!prime) continue;
  if (H0.length < 8) H0.push((Math.sqrt(n) % 1 * 2 ** 32) | 0);
  K.push((Math.cbrt(n) % 1 * 2 ** 32) | 0);
}
function sha256(bytes) {
  const h = H0.slice();
  const b = [...bytes, 128];
  while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(Math.floor(bytes.length * 8 / 2 ** (i * 8)) % 256);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let at = 0; at < b.length; at += 64) {
    const w = [];
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = (b[at + i * 4] << 24) | (b[at + i * 4 + 1] << 16) | (b[at + i * 4 + 2] << 8) | b[at + i * 4 + 3];
      else w[i] = (w[i - 16] + w[i - 7] + (rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + (rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
    }
    let [a, c, d, e, f, g, j, k] = h;
    for (let i = 0; i < 64; i++) {
      const t = (k + (rot(f, 6) ^ rot(f, 11) ^ rot(f, 25)) + ((f & g) ^ (~f & j)) + K[i] + w[i]) | 0;
      const u = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
      k = j; j = g; g = f; f = (e + t) | 0; e = d; d = c; c = a; a = (t + u) | 0;
    }
    [a, c, d, e, f, g, j, k].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
  }
  return h.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
}
function hmac(text, key) {
  const utf8 = (s) => [...new TextEncoder().encode(s)];
  let k = utf8(key);
  if (k.length > 64) k = sha256(k);
  k = k.concat(Array(64 - k.length).fill(0));
  return sha256([...k.map((x) => x ^ 0x5c), ...sha256([...k.map((x) => x ^ 0x36), ...utf8(text)])]);
}
const crypto_ = {
  uuid: () => crypto.randomUUID(), hmac,
  encode: (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.slice(i, i + 8192)); return btoa(s); },
  decode: (text) => Array.from(atob(text), (c) => c.charCodeAt(0)),
};

const OWNER = 'owner@bp-school.ac.th';
const app = { now: null };
const time = () => app.now || Date.now();
class DemoDate extends Date { constructor(...a) { if (a.length) super(...a); else super(time()); } static now() { return time(); } }
const google = createGoogle({ crypto: crypto_, owner: OWNER, clock: { now: time, sleep: () => {} } });
const backend = createBackend(google.services, DemoDate, { log() {}, error: console.error });
const post = (body) => backend.doPost({ postData: { contents: body } }).text;
app.run = (action, ...args) => { const out = JSON.parse(post(JSON.stringify({ action, args }))); if (out.error) throw new Error(out.error); return out.data; };

/** เข้าใช้งานแทนคนนั้นด้วยรหัสทางอีเมล เหมือนตั้งรหัสผ่านครั้งแรก */
function signIn(email) {
  const challenge = app.run('staffRequestCode', email);
  return app.run('staffVerifyCode', challenge, google.state.mail.at(-1).body.match(/\d{8}/)[0], 'a'.repeat(64)).token;
}
backend.setup();
const ownerToken = signIn(OWNER);
const verify = (email) => app.run('userVerifyCode', app.run('userRequestCode', email), google.state.mail.at(-1).body.match(/\d{8}/)[0]).token;
const teacherTokens = {};
seedSample(app, ownerToken, (email) => (teacherTokens[email] = verify(email)));
const session = (token) => ({ 'roombooking-staff': JSON.stringify(token) });
const DATA = {
  teacher: { 'roombooking-email': JSON.stringify(SAMPLE_TEACHER), 'roombooking-token': JSON.stringify(teacherTokens[SAMPLE_TEACHER]), 'roombooking-profile': JSON.stringify({ email: SAMPLE_TEACHER, title: 'นางสาว', firstName: 'สมใจ', lastName: 'ตัวอย่าง', position: 'ครู', department: 'กลุ่มสาระฯ ภาษาไทย', phone: '080 000 0000' }) },
  full: session(ownerToken), building: session(signIn(SAMPLE_STAFF[0][0])), av: session(signIn(SAMPLE_STAFF[1][0])), exec: session(signIn(SAMPLE_STAFF[2][0])),
};
const seen = google.state.mail.length;

let role;
let frame = el('view');
function load(box, src, name) {
  const next = document.createElement('iframe'); // สร้างใหม่ทุกครั้ง ชื่อเฟรมจึงพาข้อมูลไปถึงหน้าใหม่ และไม่เพิ่มประวัติย้อนกลับ
  next.title = box.title;
  next.id = box.id;
  next.name = JSON.stringify(name);
  next.src = src;
  box.replaceWith(next);
  return next;
}
function open(next) {
  role = next;
  el('role').value = role;
  el('paper').hidden = true;
  frame = load(frame, role === 'teacher' ? 'teacher.html' : 'staff.html', DATA[role]);
}
function drawMail() {
  const list = google.state.mail.slice(seen);
  el('count').textContent = list.length;
  const box = el('mails').lastElementChild;
  box.textContent = list.length ? '' : 'ยังไม่มี ลองส่งคำขอหรือบันทึกผลดู';
  list.slice().reverse().forEach((m) => {
    const d = document.createElement('details');
    const s = document.createElement('summary');
    const to = document.createElement('span');
    const p = document.createElement('pre');
    s.textContent = m.subject;
    to.textContent = 'ถึง ' + (m.to || m.bcc);
    s.append(to);
    p.textContent = m.body;
    d.append(s, p);
    box.append(d);
  });
}
let hide;
function say(text) { el('say').textContent = text; el('say').hidden = false; clearTimeout(hide); hide = setTimeout(() => { el('say').hidden = true; }, 5000); }

addEventListener('message', (e) => {
  const paper = el('paper').querySelector('iframe');
  if (!e.data || !e.data.demo || (e.source !== frame.contentWindow && e.source !== paper.contentWindow)) return;
  const m = e.data;
  if (m.id) setTimeout(() => { e.source.postMessage({ id: m.id, text: post(m.body) }, '*'); drawMail(); }, /"action":"(get|staffLoad|staffFile)/.test(m.body) ? 150 : 1200); // หน่วงให้เห็นป๊อปอัปเหมือนระบบจริง
  if (m.data && e.source === frame.contentWindow) DATA[role] = m.data;
  if (m.say) say(m.say);
  if (m.go) {
    if (m.go.startsWith('doc.html')) { el('paper').hidden = false; load(paper, m.go, {}); el('paper').querySelector('button').focus(); } else if (m.go.startsWith('staff.html')) open(role === 'teacher' ? 'full' : role); else open('teacher');
  }
});
el('role').onchange = () => open(el('role').value);
el('size').onclick = () => { const on = el('stage').classList.toggle('phone'); el('size').classList.toggle('on', on); el('size').setAttribute('aria-pressed', on); };
el('mail').onclick = () => { el('mails').hidden = !el('mails').hidden; drawMail(); };
el('mails').querySelector('button').onclick = () => { el('mails').hidden = true; el('mail').focus(); };
el('paper').querySelector('button').onclick = () => { el('paper').hidden = true; };
open('teacher');
