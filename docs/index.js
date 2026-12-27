// หน้าของครู: ภาพรวม ตารางห้อง จองห้อง คำขอของฉัน

const KEYS = 'roombooking-keys'; // กุญแจของคำขอที่ส่งจากเครื่องนี้ ใช้เปิดบันทึกข้อความและไฟล์แนบ
const EMAIL = 'roombooking-email';
const TOKEN = 'roombooking-token'; // ได้หลังยืนยันอีเมล ใช้ได้ 180 วัน
const PENDING = 'roombooking-code'; // รอกรอกรหัส เก็บไว้เพราะมือถืออาจโหลดหน้าใหม่ตอนสลับไปเปิดอีเมล
const NAV = [['home', 'home', 'ภาพรวม'], ['calendar', 'cal', 'ตารางห้อง', 'ตาราง'], ['book', 'plus', 'จองห้อง'], ['mine', 'list', 'คำขอของฉัน', 'คำขอ']];
const PARENT = { plan: 'book', detail: 'mine' };
const me = { email: store.get(EMAIL) || '', token: store.get(TOKEN) || '', rows: null, error: '' };
let homeBoard = null;
let back = ''; // หน้าที่จะกลับไปหลังยืนยันอีเมล
let from = 'mine'; // หน้าที่จะกลับไปจากรายละเอียดคำขอ
const keyOf = (no) => (store.get(KEYS) || {})[no];

/** คำขอของฉัน โหลดครั้งเดียวแล้วใช้ร่วมกันทุกหน้า */
async function loadMine(again) {
  if (me.rows && !again) return;
  me.error = '';
  const email = me.email; // ถ้าเปลี่ยนผู้ใช้ระหว่างรอ ต้องไม่แสดงคำขอของคนก่อน
  try { const rows = await call('getMyRequests', email, me.token); if (me.email === email) me.rows = rows; } catch (e) { me.error = e.message; if (e.signIn) signedOut(); }
}
function setEmail(email) {
  me.email = email.trim().toLowerCase();
  me.rows = null;
  store.set(EMAIL, me.email);
  drawUser();
}
const known = (p) => !!(me.email && p && p.title && p.firstName && p.email.toLowerCase() === me.email);
function drawUser() {
  const p = store.get(PROFILE);
  drawWho(p.firstName + ' ' + p.lastName, p.position || 'ครู', ['<button type="button" data-me>เปลี่ยนผู้ใช้</button>', '<a href="staff.html">สำหรับเจ้าหน้าที่และผู้บริหาร</a>']);
  $('[data-me]').onclick = () => { me.email = me.token = ''; me.rows = null; homeBoard = null; [EMAIL, TOKEN, PROFILE, KEYS].forEach(store.drop); $('#book').innerHTML = $('#plan').innerHTML = ''; ask(); };
}

/** ยังไม่รู้ว่าใครใช้ ให้ถามอีเมลและชื่อก่อนแสดงหน้าอื่น แล้วยืนยันอีเมลด้วยรหัส */
function ask(problem) {
  const p = store.get(PROFILE) || {};
  show('#nav', '');
  show('#who', '');
  showPage('enter');
  show('#enter', `<form class="card login"><img src="logo.png" alt=""><h1>ยินดีต้อนรับ</h1><p>กรอกอีเมลโรงเรียนและชื่อ แล้วยืนยันด้วยรหัสที่ส่งไปทางอีเมล ทำครั้งเดียว ระบบจะจำไว้ในเครื่องนี้</p><div data-p="error" role="alert">${problem ? note('warn', esc(problem)) : ''}</div>
    ${field('อีเมลโรงเรียน', emailInput(p.email || me.email), '', true)}${pickField('title', 'คำนำหน้า', p.title, '')}${field('ชื่อ', input('firstName', p.firstName, 'maxlength="40" autocomplete="given-name" required'), '', true)}${field('นามสกุล', input('lastName', p.lastName, 'maxlength="40" autocomplete="family-name" required'), '', true)}
    <button class="btn main big">เข้าใช้งาน</button><p class="mut">ถ้าใช้เครื่องร่วมกับผู้อื่น ให้กด "เปลี่ยนผู้ใช้" ที่เมนูมุมขวาบนเมื่อใช้เสร็จ</p></form>`);
  $('#enter form').onsubmit = (e) => {
    e.preventDefault();
    const f = readPicks(Object.fromEntries(new FormData(e.target)));
    const email = f.email.trim().toLowerCase();
    const next = { ...((p.email || '').toLowerCase() === email && p), email, title: f.title, firstName: f.firstName.trim(), lastName: f.lastName.trim() };
    waiting(e.submitter, 'กำลังส่งรหัส', () => sendCode(next));
  };
}
/** กันกดซ้ำระหว่างรอ และแสดงข้อผิดพลาดในการ์ดเดียวกัน */
async function waiting(button, text, work) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = text;
  show('#enter [data-p=error]', '');
  try { await work(); } catch (e) { show('#enter [data-p=error]', note('no', esc(e.message))); }
  button.disabled = false;
  button.textContent = label;
}
async function sendCode(next) {
  let challenge;
  try { challenge = await call('userRequestCode', next.email); } catch (e) {
    // หน้าเว็บอัปเดตก่อน Apps Script ระบบหลังบ้านรุ่นเดิมยังไม่รู้จักการยืนยัน ให้เข้าแบบเดิมไปก่อน เมื่ออัปเดตแล้วจะถามยืนยันเอง
    if (e.message !== 'ไม่รู้จักคำสั่งนี้') throw e;
    verified(next, '');
    return;
  }
  const pending = { challenge, next, at: Date.now() };
  store.set(PENDING, pending);
  askCode(pending);
}
/** กรอกรหัสจากอีเมล */
function askCode({ challenge, next }) {
  show('#nav', '');
  show('#who', '');
  showPage('enter');
  show('#enter', `<form class="card login"><img src="logo.png" alt=""><h1>ยืนยันอีเมล</h1><p>ส่งรหัส 8 หลักไปที่ <b>${esc(next.email)}</b> แล้ว ใช้ได้ 10 นาที ถ้าไม่พบใน 1-2 นาที ให้ดูในจดหมายขยะ</p><div data-p="error" role="alert"></div>
    <a class="btn wide" href="https://mail.google.com/mail/?authuser=${encodeURIComponent(next.email)}" target="_blank" rel="noopener">เปิดอีเมล</a>
    ${field('รหัส 8 หลักจากอีเมล', input('code', '', 'inputmode="numeric" autocomplete="one-time-code" pattern="\\s*[0-9]{8}\\s*" title="ตัวเลข 8 หลัก" required'), '', true)}
    <button class="btn main big">ยืนยันและเข้าใช้งาน</button><div class="row"><button type="button" class="btn ghost grow" data-again>ส่งรหัสใหม่</button><button type="button" class="btn ghost grow" data-back>แก้อีเมล</button></div></form>`);
  const form = $('#enter form');
  form.onsubmit = (e) => {
    e.preventDefault();
    waiting(e.submitter, 'กำลังตรวจรหัส', async () => {
      const { token } = await call('userVerifyCode', challenge, form.elements.code.value.trim());
      verified(next, token);
    });
  };
  $('[data-again]', form).onclick = (e) => waiting(e.target, 'กำลังส่งรหัส', async () => { await sendCode(next); show('#enter [data-p=error]', note('ok', 'ส่งรหัสใหม่แล้ว รหัสเดิมไม่ต้องใช้')); });
  $('[data-back]', form).onclick = () => { store.drop(PENDING); store.set(PROFILE, next); ask(); };
  form.elements.code.focus();
}
/** token ว่าง = ระบบหลังบ้านรุ่นเดิมที่ยังไม่ยืนยันอีเมล */
function verified(next, token) {
  store.drop(PENDING);
  const old = $('#book [name=email]');
  if (old && token && old.value.trim().toLowerCase() === next.email) old.readOnly = true; // กรอกฟอร์มค้างไว้ก่อนถูกถามยืนยัน
  else if (old) { $('#book').innerHTML = $('#plan').innerHTML = ''; back = ''; }
  me.token = token;
  if (token) store.set(TOKEN, token);
  store.set(PROFILE, next);
  setEmail(next.email);
  enter();
}
/** ระบบหลังบ้านแจ้งว่ายังไม่ยืนยันหรือหมดอายุ ชื่อเดิมยังอยู่ กดยืนยันแล้วกลับไปหน้าที่ค้างไว้ */
function signedOut() {
  if (!$('#enter').hidden) return;
  back = $('#book').innerHTML && !$('#book').hidden ? 'book' : '';
  me.token = '';
  store.drop(TOKEN);
  ask('กรุณายืนยันอีเมลก่อนใช้งานต่อ ข้อมูลเดิมของท่านยังอยู่ครบ');
}
function enter() {
  drawNav(NAV, go);
  drawUser();
  go(back || 'home');
  back = '';
}

/** ตารางที่ทุกคนเห็น รวมคำขอของฉันเข้าไป ทำให้กดเปิดได้ และเห็นรายการที่ไม่อนุมัติเป็นสีแดง */
async function board(a, b) {
  const [data] = await Promise.all([call('getBoard', a, b), loadMine()]);
  (me.rows || []).filter((r) => r.date >= a && r.date <= b).forEach((r) => {
    const same = data.bookings.find((x) => x.roomId === r.roomId && x.date === r.date && x.startTime === r.startTime && x.title === r.title);
    if (same) same.no = r.no;
    else if (r.status === 'ไม่อนุมัติ') data.bookings.push({ roomId: r.roomId, date: r.date, startTime: r.startTime, endTime: r.endTime, title: r.title, state: 'no', items: [], no: r.no });
  });
  return data;
}

// ---------- ภาพรวม ----------
const searchForm = () => {
  const date = nextDay();
  return `<form class="card" id="find"><h2>ค้นหาห้องว่าง</h2><div class="fields">${dateFields('date', date, undefined, ['f2 m4', 'f2 m4', 'f2 m4'])}
    ${field('เวลาเริ่ม', select('startTime', TIMES, '09:00'), 'f2 m6')}${field('เวลาสิ้นสุด', select('endTime', TIMES, '12:00'), 'f2 m6')}${field('จำนวนคน', input('people', '', 'type="number" min="1" max="5000" inputmode="numeric" placeholder="ไม่ระบุ"'), 'f2')}
    ${field('ประเภทห้อง', select('type', [['', 'ทุกประเภท'], ...ROOM_TYPES], ''), 'f8')}<button class="btn main f4">${icon('find')}ค้นหาห้องว่าง</button></div><div id="found" aria-live="polite"></div></form>`;
};
async function drawHome() {
  if (!$('#today')) {
    show('#home', `<div id="news"></div>${searchForm()}<div class="two"><div class="card" id="today"><p class="loading" role="status">กำลังโหลดตาราง</p></div><div class="card" id="pending"></div></div>`);
    $('#find').onsubmit = find;
  }
  show('#kpis', [['door', 'ห้องว่างตอนนี้'], ['users', 'กำลังใช้งาน'], ['clock', 'คำขอรออนุมัติ'], ['ok', 'อนุมัติแล้ว']].map(([i, t]) => kpi('–', t, ' ', i)).join(''));
  try { homeBoard = await board(today(), today()); } catch (e) { show('#today', note('no', esc(e.message)) + '<button type="button" class="btn" data-go="home">ลองอีกครั้ง</button>'); return; }
  const b = homeBoard;
  addTypes($('#find [name=type]'), b.rooms);
  const states = b.rooms.map((r) => roomNow(b, r));
  const busy = states.filter((s) => s.kind === 'busy');
  const waiting = (me.rows || []).filter((r) => isWaiting(r) && !isOver(r));
  const approved = (me.rows || []).filter((r) => r.status === 'อนุมัติแล้ว' && !isOver(r));
  const usingToday = approved.filter((r) => r.date === today()).length;
  show('#kpis', kpi(states.filter((s) => s.kind === 'free').length, 'ห้องว่างตอนนี้', 'จาก ' + b.rooms.length + ' ห้อง', 'door')
    + kpi(busy.length, 'กำลังใช้งาน', busy.length ? 'ว่างอีกครั้ง ' + hm(busy.map((s) => s.until).sort()[0]) + ' น.' : 'ไม่มีห้องที่ใช้อยู่', 'users')
    + kpi(waiting.length, 'คำขอรออนุมัติ', 'ของฉัน', 'clock') + kpi(approved.length, 'อนุมัติแล้ว', usingToday ? 'ใช้วันนี้ ' + usingToday + ' รายการ' : 'ยังไม่ถึงวันใช้', 'ok'));
  show('#news', b.announcement ? note('warn', '<b>ประกาศ:</b> ' + esc(b.announcement)) : '');
  show('#today', `<div class="split"><div><h2>สถานะห้องวันนี้</h2><p class="mut">${dayLong(today())}</p></div><span class="nowmark">ตอนนี้ ${hm(clock())} น.</span></div>${lanesHtml(b, today(), { now: true })}<div class="split">${LEGEND}<button type="button" class="btn ghost" data-go="calendar">${icon('cal')}ดูทั้งสัปดาห์</button></div>`);
  show('#pending', `<div class="split"><h2>รายการรอดำเนินการ</h2>${waiting.length ? pill('wait', waiting.length + ' รายการ') : ''}</div>${me.error ? note('no', esc(me.error)) : waiting.slice(0, 3).map((r) => requestCard(r)).join('') || empty('ไม่มีคำขอที่รออยู่')}
    <button type="button" class="btn wide" data-go="mine">${icon('list')}ดูคำขอทั้งหมด</button>`);
}
async function find(e) {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const people = Number(f.people) || 0;
  const wrong = f.endTime <= f.startTime ? 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม' : f.date + ' ' + f.startTime < thaiNow() ? 'วันและเวลาที่เลือกผ่านไปแล้ว' : '';
  if (wrong) { show('#found', note('no', wrong)); return; }
  show('#found', '<p class="mut">กำลังค้นหา</p>');
  try {
    const b = await call('getBoard', f.date, f.date);
    const rooms = b.rooms.filter((r) => (!f.type || r.type === f.type) && roomFor(b, r, f, people).ok);
    show('#found', rooms.length ? `<div class="stack"><p><b>ว่าง ${rooms.length} ห้อง</b> ${dayFull(f.date)} ${span(f)} น.</p><div class="picks">${rooms.map((r) => `<button type="button" class="btn found" data-room="${r.id}"><span><b>${esc(r.name)}</b><small>${esc(r.type)} · ${r.seats} ที่นั่ง</small></span><span>จอง</span></button>`).join('')}</div></div>` : note('warn', 'ไม่มีห้องว่างในช่วงเวลานี้ ลองเปลี่ยนเวลาหรือจำนวนคน'));
    $('#found').onclick = (x) => { const t = x.target.closest('[data-room]'); if (t) book({ ...f, people, roomId: t.dataset.room }); };
  } catch (x) { show('#found', note('no', esc(x.message))); }
}

// ---------- จองห้อง ----------
const planOpen = (opts) => { showPage('plan', 'book'); plannerPage($('#plan'), opts); };
function book(preset) {
  bookingForm($('#book'), {
    load: (a, b) => call('getBoard', a, b), submit: (input) => call('submitRequest', input, me.token), verified: () => !!me.token, photos, plan: planOpen, back: () => showPage('book'),
    done: (sent, email) => {
      store.set(KEYS, { ...store.get(KEYS), [sent.no]: sent.key });
      setEmail(email);
      $('#book').innerHTML = '';
      open(sent.no, 'mine');
    },
  }, preset);
  go('book');
}
let photoList;
const photos = () => (photoList = photoList || call('getPhotos').catch((e) => { photoList = null; throw e; }));

// ---------- คำขอของฉัน ----------
const FILTERS = [['', 'ทั้งหมด', () => true], ['wait', 'รออนุมัติ', (r) => isWaiting(r)], ['ok', 'อนุมัติแล้ว', (r) => r.status === 'อนุมัติแล้ว' && !isOver(r)], ['no', 'ไม่อนุมัติหรือยกเลิก', (r) => !isLive(r)], ['done', 'เสร็จสิ้น', (r) => r.status === 'อนุมัติแล้ว' && isOver(r)]];
let filter = '';
async function drawMine() {
  const box = $('#mine');
  if (!me.rows) show(box, '<h1>คำขอของฉัน</h1><p class="loading" role="status">กำลังโหลดคำขอ</p>');
  await loadMine(true);
  const rows = me.rows || [];
  const draw = () => {
    const list = rows.filter(FILTERS.find((f) => f[0] === filter)[2]);
    show(box, `<div class="split"><div><h1>คำขอของฉัน</h1><p class="mut">${esc(me.email)}</p></div><button type="button" class="btn main" data-go="book">${icon('plus')}จองห้อง</button></div>
      <div class="chips" role="group" aria-label="กรองตามสถานะ">${FILTERS.map(([k, t, test]) => `<button type="button" data-filter="${k}" class="${filter === k ? 'on' : ''}" aria-pressed="${filter === k}">${t} ${rows.filter(test).length}</button>`).join('')}</div>
      <div class="card">${me.error ? note('no', esc(me.error)) : requestTable(list, false, (r) => permit(r) || `<button type="button" class="btn" data-open="${esc(r.no)}">ดูรายละเอียด</button>`)}</div>`);
    $$('[data-filter]', box).forEach((b) => { b.onclick = () => { filter = b.dataset.filter; draw(); $(`[data-filter="${filter}"]`, box).focus(); }; });
  };
  draw();
}
const permit = (r, main) => (r.status === 'อนุมัติแล้ว' && keyOf(r.no) ? `<a class="btn ${main ? 'main wide' : ''}" href="doc.html#no=${encodeURIComponent(r.no)}&k=${encodeURIComponent(keyOf(r.no))}" target="_blank" rel="noopener">${icon('get')}บันทึกข้อความ</a>` : '');

async function open(no, back) {
  if (back) from = back;
  showPage('detail', PARENT.detail);
  const box = $('#detail');
  const top = `<button type="button" class="btn ghost back" data-go="${from}">${icon('left')}กลับ</button>`;
  show(box, top + '<p class="loading" role="status">กำลังโหลดคำขอ</p>');
  await loadMine(true);
  const r = (me.rows || []).find((x) => x.no === no);
  if (!r) { show(box, top + note('no', esc(me.error || 'ไม่พบคำขอนี้'))); return; }
  const key = keyOf(no);
  const canSend = key && isLive(r) && !isOver(r) && r.screen;
  show(box, `${top}<div class="split"><div><p class="mut">${esc(r.no)}</p><h1>${esc(r.title)}</h1></div>${statusPill(r)}</div>
    ${r.status === 'ไม่อนุมัติ' ? `<div>${note('no', 'คำขอนี้ไม่ผ่าน' + (r.reason ? ' เหตุผล: ' + esc(r.reason) : ''))}</div>` : ''}
    <div class="two even"><div class="stack"><div class="card"><h2>ลำดับการอนุมัติ</h2>${timelineHtml(r)}</div></div><div class="stack">
      <div class="card"><h2>รายละเอียด</h2>${infoHtml(r, homeBoard && homeBoard.rooms.find((x) => x.id === r.roomId), !!key)}${permit(r, true)}
        ${canSend ? `<button type="button" class="btn wide" id="sendScreen">${icon('clip')}${r.screenFile ? 'เปลี่ยนภาพขึ้นจอ' : 'แนบภาพขึ้นจอ'}</button>` : ''}
        ${!key ? '<p class="mut">คำขอนี้ส่งจากเครื่องอื่น เปิดไฟล์แนบและบันทึกข้อความได้จากลิงก์ในอีเมลแจ้งผล</p>' : ''}</div>
      <div class="card"><h2>อุปกรณ์</h2>${gearHtml(r)}</div>
      ${isLive(r) && !isOver(r) ? '<p class="mut">ต้องการแก้ไขหรือยกเลิก กรุณาติดต่อเจ้าหน้าที่อาคารสถานที่</p>' : `<button type="button" class="btn" id="again">${icon('copy')}จองห้องนี้อีกครั้ง</button>`}</div></div>`);
  box.onclick = (e) => {
    const f = e.target.closest('[data-file]');
    if (f) openFile(() => call('getFile', r.no, key, f.dataset.file === 'screen' ? 'screen' : Number(f.dataset.file)));
    if (e.target.closest('[data-plan]')) openPlan(r);
  };
  if ($('#again')) $('#again').onclick = () => book({ roomId: r.roomId, startTime: r.startTime, endTime: r.endTime, people: r.people });
  if ($('#sendScreen')) $('#sendScreen').onclick = () => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = 'image/jpeg,image/png';
    i.onchange = () => i.files[0] && saving(['กำลังส่งภาพ', 'กำลังแจ้งโสตฯ ทางอีเมล'], 'ส่งภาพไม่สำเร็จ', async () => {
      if (i.files[0].size > 10 * 1024 * 1024) throw new Error('ภาพต้องไม่เกิน 10 MB');
      await openImage(i.files[0]);
      const { mailed } = await call('sendScreen', r.no, key, await upload(i.files[0]));
      return { title: 'ส่งภาพแล้ว', text: mailed ? 'แจ้งโสตฯ แล้ว' : MAIL_FAILED, go: () => open(no) };
    });
    i.click();
  };
}

// ---------- เปลี่ยนหน้า ----------
const calendar = calendarPage($('#calendar'), { load: board, canBook: true, book: (roomId, date) => book({ roomId, date }) });
const DRAW = { home: drawHome, calendar: () => calendar.draw(), mine: drawMine };
function go(page) {
  if (page === 'book' && !$('#book').innerHTML) { book({}); return; } // กรอกค้างไว้ต้องไม่หายเมื่อสลับเมนู
  showPage(page, PARENT[page]);
  if (DRAW[page]) DRAW[page]();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go],[data-open]');
  if (!b) return;
  if (b.dataset.go) go(b.dataset.go);
  else open(b.dataset.open, $('main > section:not([hidden])').id);
});
const pending = store.get(PENDING);
if (pending && Date.now() - pending.at < 10 * 60000) askCode(pending);
else if (known(store.get(PROFILE))) enter();
else ask();
