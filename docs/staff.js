// หน้าเจ้าหน้าที่และผู้บริหาร: เข้าใช้งาน ภาพรวม คิวคำขอ และการบันทึกผล

const SESSION = 'roombooking-staff';
const FULL = 'สิทธิ์เต็ม';
let token = store.get(SESSION, sessionStorage) || store.get(SESSION);
let S; // ข้อมูลทั้งหมดจาก staffLoad
let loadedAt = 0;
const api = (action, ...args) => call(action, token, ...args);

// ---------- เข้าใช้งาน ----------
/** แปลงรหัสผ่านก่อนส่ง เพื่อไม่ให้รหัสผ่านจริงออกจากเครื่อง และเดาย้อนกลับได้ยาก */
async function passwordKey(email, password) {
  const bytes = (s) => new TextEncoder().encode(s);
  const base = await crypto.subtle.importKey('raw', bytes(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('roombpbk|' + email.trim().toLowerCase()), iterations: 600000 }, base, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const weak = (f) => (f.password.length < 8 || !/\p{L}/u.test(f.password) || !/\d/.test(f.password) ? 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว และมีทั้งตัวอักษรกับตัวเลข'
  : f.confirm !== undefined && f.confirm !== f.password ? 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' : '');
function keep(session, remember) {
  token = session.token;
  store.drop(SESSION);
  store.set(SESSION, token, remember ? undefined : sessionStorage);
}
const password = (name, auto) => `type="password" autocomplete="${auto}" required`;
const REMEMBER = '<label class="check"><input type="checkbox" name="remember" value="yes"><span>จำไว้ในเครื่องนี้ 30 วัน (เฉพาะเครื่องส่วนตัว)</span></label>';

function signedOut() {
  token = null;
  S = null;
  store.drop(SESSION);
  $('#nav').innerHTML = '';
  $('#who').innerHTML = '';
  showPage('login');
  show('#login', `<form class="card login"><img src="logo.png" alt=""><h1>เข้าใช้งานสำหรับเจ้าหน้าที่</h1>${linkNo() ? note('', 'เข้าใช้งานแล้วจะเปิดคำขอ ' + esc(linkNo()) + ' ให้ทันที') : ''}
    ${field('อีเมลเจ้าหน้าที่', input('email', '', 'type="email" autocomplete="username" required'))}${field('รหัสผ่าน', input('password', '', password('password', 'current-password')))}${REMEMBER}
    <button class="btn main big">เข้าใช้งาน</button><button type="button" class="btn" data-code>ตั้งรหัสผ่านครั้งแรก หรือลืมรหัสผ่าน</button><p class="mut">ใช้ได้เฉพาะอีเมลที่ผู้ดูแลเพิ่มในรายชื่อเจ้าหน้าที่แล้ว</p><a href="./">กลับไปหน้าจองห้อง</a></form>`);
  const form = $('#login form');
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    saving(['กำลังตรวจรหัสผ่าน', 'กำลังเปิดข้อมูล'], 'เข้าใช้งานไม่สำเร็จ', async () => {
      keep(await call('staffSignIn', f.email, await passwordKey(f.email, f.password), f.remember === 'yes'), f.remember === 'yes');
      await reload();
      return { title: 'เข้าใช้งานแล้ว', text: S.me.name, label: 'เริ่มใช้งาน', go: enter };
    });
  };
  $('[data-code]', form).onclick = () => {
    const email = form.elements.email;
    if (!email.reportValidity()) return;
    let challenge;
    saving(['กำลังส่งรหัสไปที่อีเมล'], 'ส่งรหัสไม่สำเร็จ', async () => {
      challenge = await call('staffRequestCode', email.value);
      return { title: 'ส่งรหัสแล้ว', text: 'เปิดอีเมล ' + email.value + '\nรหัสใช้ได้ 10 นาที', label: 'กรอกรหัส', go: () => verify(email.value, challenge) };
    });
  };
}
window.signedOut = signedOut;

function verify(email, challenge) {
  show('#login', `<form class="card login"><h1>ตั้งรหัสผ่าน</h1><p>กรอกรหัส 8 หลักที่ส่งไปที่ ${esc(email)} แล้วตั้งรหัสผ่านสำหรับใช้ครั้งต่อไป</p>
    ${field('รหัส 8 หลักจากอีเมล', input('code', '', 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" maxlength="8" required'))}
    ${field('รหัสผ่านใหม่', input('password', '', password('password', 'new-password')))}${field('รหัสผ่านใหม่อีกครั้ง', input('confirm', '', password('confirm', 'new-password')))}<p class="mut">อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข</p>${REMEMBER}
    <button class="btn main big">ตั้งรหัสผ่านและเข้าใช้งาน</button><button type="button" class="btn" data-back>ใช้อีเมลอื่นหรือขอรหัสใหม่</button></form>`);
  const form = $('#login form');
  $('[data-back]', form).onclick = signedOut;
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    saving(['กำลังตรวจรหัส', 'กำลังตั้งรหัสผ่าน'], 'ตั้งรหัสผ่านไม่สำเร็จ', async () => {
      if (weak(f)) throw new Error(weak(f));
      keep(await call('staffVerifyCode', challenge, f.code, await passwordKey(email, f.password), f.remember === 'yes'), f.remember === 'yes');
      await reload();
      return { title: 'ตั้งรหัสผ่านแล้ว', text: S.me.name, label: 'เริ่มใช้งาน', go: enter };
    });
  };
}
async function changePassword(first) {
  const f = await ask(first ? 'ตั้งรหัสผ่านของท่านเอง' : 'เปลี่ยนรหัสผ่าน', `${first ? '<p>ผู้ดูแลระบบตั้งรหัสผ่านชั่วคราวให้ กรุณาเปลี่ยนเป็นรหัสที่ท่านรู้คนเดียว</p>' : ''}${field('รหัสผ่านปัจจุบัน', input('current', '', password('current', 'current-password')))}
    ${field('รหัสผ่านใหม่', input('password', '', password('password', 'new-password')))}${field('รหัสผ่านใหม่อีกครั้ง', input('confirm', '', password('confirm', 'new-password')))}<p class="mut">อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข</p>`, 'บันทึกรหัสผ่าน');
  if (!f) return;
  saving(['กำลังตรวจรหัสผ่านเดิม', 'กำลังบันทึกรหัสผ่านใหม่'], 'เปลี่ยนรหัสผ่านไม่สำเร็จ', async () => {
    if (weak(f)) throw new Error(weak(f));
    const remember = !!store.get(SESSION);
    keep(await api('staffChangePassword', await passwordKey(S.me.email, f.current), await passwordKey(S.me.email, f.password), remember), remember);
    S.me.password = 'own';
    return { title: 'เปลี่ยนรหัสผ่านแล้ว', text: 'เครื่องอื่นที่เคยเข้าไว้ต้องเข้าใช้งานใหม่' };
  });
}

async function reload() { S = await api('staffLoad'); loadedAt = Date.now(); }
const linkNo = () => new URLSearchParams(location.hash.slice(1)).get('no');

// ---------- เมนูตามสิทธิ์ ----------
const isViewer = () => S.me.role === 'ผู้บริหาร';
const isAv = () => S.me.role === SECTION.av;
function navItems() {
  const home = ['home', 'home', 'ภาพรวม'];
  const cal = ['calendar', 'cal', 'ตารางห้อง', 'ตาราง'];
  const reports = ['reports', 'bars', 'รายงาน'];
  if (isViewer()) return [home, cal, reports];
  if (isAv()) return [home, cal, ['queue', 'inbox', 'คำขอ', 'คำขอ'], ['gear', 'mic', 'อุปกรณ์'], reports];
  return [home, cal, ['queue', 'inbox', 'คิวคำขอ', 'คิว'], ['rooms', 'grid', 'ข้อมูลหลัก', 'ข้อมูล'], reports];
}
const parentOf = (page) => ({ detail: 'queue', book: 'queue', plan: 'queue', stock: 'rooms', settings: 'rooms', gear: isAv() ? 'gear' : 'rooms' }[page] || page);
function enter() {
  drawNav(navItems(), go);
  drawWho(S.me.name, roleName(S.me.role), ['<button type="button" data-me="password">เปลี่ยนรหัสผ่าน</button>', '<a href="./">หน้าจองห้องของครู</a>', '<button type="button" data-me="out">ออกจากระบบ</button>']);
  $('[data-me=password]').onclick = () => changePassword();
  $('[data-me=out]').onclick = signedOut;
  const no = linkNo();
  if (no) { history.replaceState(null, '', location.pathname); open(no, 'home'); } else go('home');
  if (S.me.password === 'given') changePassword(true);
}

// ---------- ข้อมูลที่หลายหน้าใช้ ----------
const live = () => S.requests.filter(isLive);
const waitingList = () => S.requests.filter((r) => isWaiting(r) && !isOver(r)).sort(byUse);
const byUse = (a, b) => (a.date + a.startTime < b.date + b.startTime ? -1 : 1);
const mySections = () => Object.keys(SECTION).filter((k) => S.can[k]);
/** คำขอนี้รอให้คนที่เข้าใช้งานอยู่บันทึกผลหรือไม่ */
const canAct = (r) => !isOver(r) && (r.status === 'รอเจ้าหน้าที่' ? S.can.check !== false && waitingSections(r).some((k) => S.can[k]) : r.status === 'รออนุมัติ' && S.can.record);
/** ตารางในรูปแบบเดียวกับ getBoard แต่กดเปิดคำขอได้ และเห็นรายการที่ไม่อนุมัติ except = ไม่นับคำขอนี้ */
function boardOf(from, to, except) {
  return { rooms: S.rooms, closures: S.closures, items: S.items,
    bookings: S.requests.filter((r) => r.date >= from && r.date <= to && r.status !== 'ยกเลิก' && r.no !== except).map((r) => ({
      no: isViewer() ? '' : r.no, roomId: r.roomId, date: r.date, startTime: r.startTime, endTime: r.endTime, title: r.title,
      state: r.status === 'อนุมัติแล้ว' ? 'ok' : r.status === 'ไม่อนุมัติ' ? 'no' : 'wait', items: r.items.map((i) => [i.id, quantity(i)]) })) };
}
/** เฉพาะรายการที่ยังใช้ห้องจริง สำหรับตรวจว่าว่างหรือไม่ */
const busyBoard = (date, except) => { const b = boardOf(date, date, except); b.bookings = b.bookings.filter((x) => x.state !== 'no'); return b; };

/** บันทึกแล้วโหลดข้อมูลใหม่ work คืนผลจากระบบ then = ทำต่อหลังปิดป๊อปอัป */
function act(steps, failTitle, title, work, then) {
  return saving([...steps, 'กำลังโหลดข้อมูลล่าสุด'], failTitle, async () => {
    const out = (await work()) || {};
    // บันทึกสำเร็จแล้ว ถ้าโหลดใหม่ไม่ได้ต้องไม่บอกว่าบันทึกไม่สำเร็จ
    await reload().catch((e) => { if (e.signIn) throw e; });
    return { title, text: [out.status && 'สถานะตอนนี้: ' + out.status, out.mailed === false && MAIL_FAILED, out.text].filter(Boolean).join('\n'), go: () => then && then(out) };
  });
}

// ---------- ภาพรวม ----------
let prepDay = 0;
function drawHome() {
  if (isViewer()) { drawExec(); return; }
  const board = busyBoard(today());
  const waiting = waitingList();
  const mine = waiting.filter(canAct);
  const states = S.rooms.map((r) => roomNow(board, r));
  const todays = live().filter((r) => r.date === today());
  const off = states.filter((s) => s.kind === 'off').length;
  const urgent = mine.filter((r) => r.date === today());
  $('#heroTitle').textContent = isAv() && !mine.length ? 'งานโสตฯ ของโรงเรียน' : mine.length ? `มีคำขอรอท่าน ${mine.length} รายการ` : 'ไม่มีคำขอที่รอท่าน';
  $('#heroText').textContent = urgent.length ? `มี ${urgent.length} รายการที่ใช้ห้องวันนี้ ควรบันทึกผลก่อน ${hm(urgent[0].startTime)} น.` : dayLong(today());
  show('#heroGo', `<button type="button" class="btn" data-go="queue">${icon('inbox')}ไปที่คิวคำขอ</button><button type="button" class="btn glass" data-go="book">${icon('plus')}จองแทนผู้อื่น</button>`);
  if (isAv()) {
    const av = S.items.filter((i) => i.section === 'av');
    const sum = (k) => av.reduce((n, i) => n + i[k], 0);
    const jobs = todays.filter((r) => r.sections.av);
    const coming = waiting.filter((r) => r.sections.av);
    show('#kpis', kpi(coming.length, 'คำขอที่ใช้งานโสตฯ', 'รออนุมัติ', 'inbox') + kpi(jobs.length, 'งานวันนี้', 'ขึ้นภาพบนจอ ' + jobs.filter((r) => r.screen).length, 'screen')
      + kpi(sum('usable'), 'อุปกรณ์ใช้งานได้', 'จาก ' + sum('total') + ' ชิ้น', 'mic') + kpi(sum('broken'), 'ซ่อมหรือชำรุด', 'ยืมออก ' + sum('out'), 'off'));
  } else {
    show('#kpis', kpi(waiting.length, 'รอดำเนินการ', 'ใช้ห้องวันนี้ ' + waiting.filter((r) => r.date === today()).length, 'inbox') + kpi(todays.length, 'การจองวันนี้', 'อนุมัติแล้ว ' + todays.filter((r) => r.status === 'อนุมัติแล้ว').length, 'cal')
      + kpi(states.filter((s) => s.kind === 'free').length, 'ห้องว่างตอนนี้', 'จาก ' + S.rooms.length + ' ห้อง', 'door') + kpi(off, 'ห้องปิดใช้งาน', off ? 'ดูในตารางห้อง' : 'เปิดครบทุกห้อง', 'off'));
  }
  const cards = (mine.length ? mine : waiting).slice(0, 4);
  show('#home', `<div class="two"><div class="stack"><div class="card"><div class="split"><div><h2>สถานะห้องวันนี้</h2><p class="mut">${dayLong(today())}</p></div><span class="nowmark">ตอนนี้ ${hm(clock())} น.</span></div>${lanesHtml(boardOf(today(), today()), today(), { now: true })}<div class="split">${LEGEND}<button type="button" class="btn ghost" data-go="calendar">${icon('cal')}ดูทั้งสัปดาห์</button></div></div>
    <div class="card" id="prep"></div></div>
    <div class="stack"><div class="card"><div class="split"><h2>${mine.length ? 'รอท่านบันทึกผล' : 'รายการรอดำเนินการ'}</h2>${pill('wait', (mine.length || waiting.length) + ' รายการ')}</div>${cards.map((r) => requestCard(r, true, soon(r))).join('') || empty('ไม่มีคำขอที่รออยู่')}<button type="button" class="btn main wide" data-go="queue">${icon('inbox')}เปิดคิวคำขอ</button></div></div></div>`);
  drawPrep();
}
function soon(r) {
  const start = new Date(r.date + 'T' + r.startTime + ':00+07:00') - Date.now();
  if (start > 0 && start < 6 * 3600000) return `<p class="bad-text"><b>เริ่มใช้ห้องในอีก ${start < 3600000 ? Math.ceil(start / 60000) + ' นาที' : Math.floor(start / 3600000) + ' ชั่วโมง'}</b></p>`;
  return '';
}
function drawPrep() {
  const date = addDays(today(), prepDay);
  const own = mySections();
  const rows = live().filter((r) => r.date === date && own.some((k) => r.sections[k])).sort(byUse);
  const work = (r, k) => [...r.items.filter((i) => i.section === k && quantity(i)).map((i) => i.name + ' ' + quantity(i)), k === 'av' && r.screen && r.screen + (r.screenFile ? '' : ' (ยังไม่มีภาพ)'), k === 'building' && r.setup && r.setup !== SETUP_AS_IS && 'จัด' + r.setup].filter(Boolean).join(' · ') || (k === 'av' ? 'ดูแลห้อง' : 'เปิดห้อง');
  show('#prep', `<div class="split"><h2>งานเตรียมห้อง</h2><div class="seg" role="group" aria-label="วัน">${[[0, 'วันนี้'], [1, 'พรุ่งนี้']].map(([n, t]) => `<button type="button" data-prep="${n}" class="${prepDay === n ? 'on' : ''}" aria-pressed="${prepDay === n}">${t}</button>`).join('')}</div></div>
    ${rows.length ? `<table class="cardtable"><thead><tr><th>เวลา</th><th>ห้องและงาน</th><th>สิ่งที่ต้องเตรียม</th><th>สถานะ</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${span(r)}</td><td><button type="button" class="titlelink" data-open="${esc(r.no)}">${esc(r.roomName)}</button><br>${esc(r.title)}</td><td>${own.filter((k) => r.sections[k]).map((k) => (own.length > 1 ? `<b>${SECTION[k]}:</b> ` : '') + esc(work(r, k))).join('<br>')}</td>
      <td class="readies">${r.status !== 'อนุมัติแล้ว' ? pill('wait', 'รอผล') : own.filter((k) => r.sections[k]).map((k) => readyButton(r, k, own.length > 1)).join('')}</td></tr>`).join('')}</tbody></table>` : empty('ไม่มีงานที่ต้องเตรียม')}`);
  $$('[data-prep]').forEach((b) => { b.onclick = () => { prepDay = Number(b.dataset.prep); drawPrep(); }; });
}
const readyButton = (r, k, named) => `<button type="button" class="btn small ${r.sections[k].ready ? 'yes' : ''}" data-ready="${esc(r.no)}|${k}" aria-pressed="${!!r.sections[k].ready}">${icon(r.sections[k].ready ? 'ok' : 'clock')}${named ? SECTION[k] + ': ' : ''}${r.sections[k].ready ? 'เตรียมแล้ว' : 'กดเมื่อเตรียมเสร็จ'}</button>`;
function toggleReady(no, k) {
  const r = S.requests.find((x) => x.no === no);
  const on = !r.sections[k].ready;
  const page = $('main > section:not([hidden])').id;
  act(['กำลังบันทึก'], 'บันทึกไม่สำเร็จ', on ? 'บันทึกว่าเตรียมแล้ว' : 'เปลี่ยนเป็นยังไม่ได้เตรียม', () => api('staffReady', no, k, on), () => (page === 'detail' ? open(no) : drawHome()));
}

// ---------- คิวคำขอ ----------
const Q = { filter: '', text: '', room: '', sort: 'use', limit: 40 };
function queueFilters() {
  const waiting = waitingList();
  const steps = {}; // เรียงตามลำดับขั้น
  const at = (r) => groupSteps(r.steps).findIndex((s) => s.state === 'wait');
  waiting.filter((r) => r.status === 'รออนุมัติ').sort((a, b) => at(a) - at(b)).forEach((r) => waitingSteps(r).forEach((s) => { (steps[s.name] = steps[s.name] || []).push(r); }));
  const late = S.requests.filter((r) => isWaiting(r) && isOver(r));
  return [isAv() ? ['av', 'ใช้งานโสตฯ', waiting.filter((r) => r.sections.av)] : ['mine', 'รอท่านบันทึก', waiting.filter(canAct)], ['wait', 'รอดำเนินการ', waiting],
    ['check', 'รอเจ้าหน้าที่ตรวจ', waiting.filter((r) => r.status === 'รอเจ้าหน้าที่')],
    ...Object.keys(steps).map((n) => ['s' + n, 'รอ' + n, steps[n]]), ...(late.length ? [['late', 'เลยเวลาใช้แล้ว', late]] : []),
    ['ok', 'อนุมัติแล้ว', S.requests.filter((r) => r.status === 'อนุมัติแล้ว')], ['no', 'ไม่อนุมัติหรือยกเลิก', S.requests.filter((r) => !isLive(r))], ['all', 'ทั้งหมด', S.requests]];
}
function drawQueue() {
  const filters = queueFilters();
  if (!filters.some((f) => f[0] === Q.filter)) Q.filter = filters[0][2].length ? filters[0][0] : 'wait';
  show('#queue', `<div class="split"><h1>${isAv() ? 'คำขอ' : 'คิวคำขอ'}</h1><button type="button" class="btn" data-go="book">${icon('plus')}จองแทนผู้อื่น</button></div><div class="card">
    <div class="chips" role="group" aria-label="กรองตามสถานะ">${filters.map(([k, t, list]) => `<button type="button" data-filter="${esc(k)}" class="${Q.filter === k ? 'on' : ''}" aria-pressed="${Q.filter === k}">${esc(t)} ${list.length}</button>`).join('')}</div>
    <div class="row"><label class="search">${icon('find')}<span class="vh">ค้นหา</span><input name="text" type="search" value="${esc(Q.text)}" placeholder="ค้นหาเลขที่ ชื่อผู้ขอ หรือกิจกรรม"></label><div class="row pair"><div>${select('room', [['', 'ทุกห้อง'], ...S.rooms.map((r) => [r.id, r.name])], Q.room, 'aria-label="ห้อง"')}</div><div>${select('sort', [['use', 'ใช้ห้องเร็วสุดก่อน'], ['late', 'ใช้ห้องหลังสุดก่อน'], ['new', 'ส่งล่าสุดก่อน']], Q.sort, 'aria-label="เรียงตาม"')}</div></div></div><div id="rows"></div></div>
    ${note('', 'ผู้อนุมัติไม่ต้องเข้าระบบ เจ้าหน้าที่นำคำขอเสนอตามลำดับ แล้วบันทึกผลแทนในหน้านี้')}`);
  drawRows();
}
function drawRows() {
  const [, , list] = queueFilters().find((f) => f[0] === Q.filter);
  const text = Q.text.trim().toLowerCase();
  const rows = list.filter((r) => (!Q.room || r.roomId === Q.room) && (!text || [r.no, r.name, r.title, r.roomName].some((x) => x.toLowerCase().includes(text))));
  if (Q.sort !== 'new') rows.sort(byUse);
  if (Q.sort === 'late') rows.reverse();
  show('#rows', requestTable(rows.slice(0, Q.limit), true, (r) => (canAct(r) ? `<button type="button" class="btn main" data-open="${esc(r.no)}">${icon('edit')}บันทึกผล</button>` : `<button type="button" class="btn" data-open="${esc(r.no)}">${icon('eye')}ดู</button>`))
    + (rows.length > Q.limit ? `<button type="button" class="btn wide" data-more>แสดงเพิ่ม (เหลือ ${rows.length - Q.limit})</button>` : ''));
}
$('#queue').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filter],[data-more]');
  if (!b) return;
  if (b.dataset.more !== undefined) { Q.limit += 40; drawRows(); return; }
  Q.filter = b.dataset.filter;
  Q.limit = 40;
  drawQueue();
  $(`[data-filter="${CSS.escape(Q.filter)}"]`, $('#queue')).focus();
});
$('#queue').addEventListener('input', (e) => { if (e.target.name in Q) { Q[e.target.name] = e.target.value; Q.limit = 40; drawRows(); } });

// ---------- รายละเอียดและบันทึกผล ----------
const REASONS = ['ห้องหรืออุปกรณ์ไม่ว่าง', 'ห้องไม่เหมาะกับจำนวนคน', 'ห้องต้องเตรียมงานของโรงเรียน', 'ข้อมูลไม่ครบ กรุณาส่งใหม่', 'อื่น ๆ'];
let backTo = 'queue';
let screenUrl;
function open(no, back) {
  if (back && back !== 'detail') backTo = back;
  showPage('detail', parentOf('detail'));
  const box = $('#detail');
  const r = S.requests.find((x) => x.no === no);
  const top = `<button type="button" class="btn ghost back" data-go="${backTo}">${icon('left')}กลับ</button>`;
  if (!r) { show(box, top + note('no', 'ไม่พบคำขอ ' + esc(no))); return; }
  const room = S.rooms.find((x) => x.id === r.roomId);
  const acting = canAct(r);
  const board = boardOf(r.date, r.date, r.no);
  const near = S.rooms.filter((x) => x.id === r.roomId || (x.seats >= r.people && x.active !== 'ปิด')).sort((a, b) => (b.id === r.roomId) - (a.id === r.roomId)).slice(0, 6);
  const checking = acting && r.status === 'รอเจ้าหน้าที่';
  const canEdit = isLive(r) && !isOver(r) && S.can.building;
  const undoable = S.can.record && (r.status === 'ยกเลิก' || r.steps.some((s) => s.state !== 'wait') || Object.keys(r.sections).some((k) => r.sections[k].state !== 'wait' && S.can[k]));
  show(box, `${top}<div class="row"><h1>${esc(r.title)}</h1>${statusPill(r)}</div>
    <div class="card"><h2>ลำดับการอนุมัติ</h2>${stepsHtml(stepsOf(r))}<div class="row">${sectionTags(r)}</div></div>
    <div class="two even"><div class="stack">
      ${checking ? `<div class="card"><div class="split"><div><h2>ตรวจเวลาซ้ำ</h2><p class="mut">${dayLong(r.date)}</p></div><span class="askmark">ช่วงเวลาที่ขอ</span></div>${lanesHtml(board, r.date, { rooms: near, ask: r })}</div>` : ''}
      ${r.screen ? `<div class="card" id="screen"><div class="split"><h2>ภาพที่จะขึ้นจอ</h2><div class="row">${r.screenFile ? `<button type="button" class="btn" data-file="screen">${icon('eye')}เปิดภาพ</button>` : ''}${S.can.av && isLive(r) ? `<button type="button" class="btn" data-do="screen">${icon('clip')}${r.screenFile ? 'เปลี่ยนภาพ' : 'แนบภาพ'}</button>` : ''}</div></div><p>${esc(r.screen)} · ${esc(r.screenAt)}</p>${r.screenFile ? '<div data-img><p class="mut">กำลังโหลดภาพ</p></div>' : note('warn', 'ผู้ขอยังไม่ได้แนบภาพ')}</div>` : ''}
      <div class="card"><h2>ข้อมูลคำขอ</h2>${infoHtml(r, room, true)}</div>
      <div class="card"><h2>อุปกรณ์</h2>${gearHtml(r)}</div></div>
    <div class="stack">${acting ? `<form class="card" id="decide"></form>` : ''}
      ${r.status === 'อนุมัติแล้ว' && !isOver(r) && mySections().some((k) => r.sections[k]) ? `<div class="card"><h2>เตรียมงาน</h2><div class="row">${mySections().filter((k) => r.sections[k]).map((k) => readyButton(r, k, true)).join('')}</div></div>` : ''}
      ${!acting && isWaiting(r) && !isOver(r) ? note('', r.status === 'รอเจ้าหน้าที่' ? 'รอเจ้าหน้าที่ตรวจ' : 'รอ' + esc(waitingSteps(r).map((s) => s.name).join('และ')) + ' ผู้ที่บันทึกผลได้คือ' + esc(recorderName(S.recorders))) : ''}
      <div class="card"><h2>ไทม์ไลน์</h2>${timelineHtml(r)}</div>
      <div class="card"><h2>เอกสารและการแก้ไข</h2><a class="btn" href="doc.html#no=${encodeURIComponent(r.no)}&k=${encodeURIComponent(r.key)}&by=staff" target="_blank" rel="noopener">${icon('get')}พิมพ์บันทึกข้อความ อค-01</a>
        ${canEdit ? `<button type="button" class="btn" data-do="edit">${icon('edit')}แก้ไขวัน เวลา ห้อง</button>` : ''}${undoable ? `<button type="button" class="btn" data-do="undo">${icon('undo')}ย้อนผลล่าสุด</button>` : ''}${canEdit ? `<button type="button" class="btn danger" data-do="cancel">${icon('x')}ยกเลิกคำขอ</button>` : ''}</div></div></div>`);
  if (acting) { if (checking) checkForm($('#decide'), r); else decideForm($('#decide'), r); }
  box.onclick = (e) => {
    const f = e.target.closest('[data-file]');
    const d = e.target.closest('[data-do]');
    if (f) openFile(() => api('staffFile', r.no, f.dataset.file === 'screen' ? 'screen' : Number(f.dataset.file)));
    if (e.target.closest('[data-plan]')) openPlan(r);
    if (d) ({ edit: editRequest, undo: undoRequest, cancel: cancelRequest, screen: sendScreen }[d.dataset.do])(r);
  };
  if (r.screenFile) loadScreen(r);
}
async function loadScreen(r) {
  const box = $('#screen [data-img]');
  try {
    const f = await api('staffFile', r.no, 'screen');
    if (screenUrl) URL.revokeObjectURL(screenUrl);
    screenUrl = URL.createObjectURL(toBlob(f));
    const img = new Image();
    img.className = 'screen';
    img.alt = 'ภาพที่จะขึ้นจอ';
    img.onload = () => { show(box, `<p class="mut">${esc(f.name)} · ${img.naturalWidth} × ${img.naturalHeight} ${Math.abs(img.naturalWidth / img.naturalHeight - 16 / 9) < 0.03 ? '(16:9)' : 'ไม่ใช่ 16:9 จะมีขอบว่าง'}</p>`); box.prepend(img); };
    img.src = screenUrl;
  } catch (e) { show(box, note('no', esc(e.message))); }
}

const yesNo = (name, yes, no) => `<div class="choice" role="radiogroup"><label class="y"><input type="radio" name="${name}" value="yes" required>${icon('ok')}${yes}</label><label class="n"><input type="radio" name="${name}" value="no">${icon('x')}${no}</label></div>`;
const checkerName = () => (S.checker ? S.checker.name || S.checker.first : '');
const reasonField = (name) => `<div data-why="${name}" hidden>${field('เหตุผล', select(name + 'Reason', [['', 'เลือกเหตุผล'], ...REASONS], '', 'required disabled'), '', true)}</div>`;
/** เหตุผลแสดงเมื่อเลือกไม่อนุมัติ */
function watchWhy(form) {
  form.addEventListener('change', (e) => {
    const why = $(`[data-why="${e.target.name}"]`, form);
    if (!why) return;
    why.hidden = e.target.value !== 'no';
    $('select', why).disabled = why.hidden;
    $$(`[data-ok="${e.target.name}"]`, form).forEach((x) => { x.hidden = !why.hidden; $$('select', x).forEach((s) => { s.disabled = !why.hidden; }); });
  });
}
const NOTE = field('หมายเหตุถึงผู้ขอ', '<textarea name="note" maxlength="400" placeholder="ผู้ขอเห็นข้อความนี้ในไทม์ไลน์"></textarea>');

/** ขั้นที่ 2 เจ้าหน้าที่คนเดียวบันทึกผลเดียวของทั้งคำขอ */
function checkForm(form, r) {
  const use = waitingSections(r).filter((k) => S.can[k]);
  const board = busyBoard(r.date, r.no);
  const free = freeItems(board, r);
  show(form, `<h2>ขั้นที่ 2: เจ้าหน้าที่ตรวจ</h2>${checkerName() ? `<p>${esc(checkerName())}</p>` : ''}${yesNo('check', 'จัดให้ได้', 'จัดให้ไม่ได้')}${reasonField('check')}
    <div class="stack" data-ok="check">${use.map((k) => `<div class="part ${k}"><div>${tag(k, 'งาน' + SECTION[k])}</div><div class="stack">${k === 'building' ? `${field('ห้องที่จัดให้', select('roomId', S.rooms.filter((x) => x.id === r.roomId || roomFor(board, x, r, r.people).ok).map((x) => [x.id, `${x.name} (${x.seats} ที่นั่ง)`]), r.roomId), '', true)}<div data-room></div>` : ''}
      ${r.items.filter((i) => i.section === k).map((i) => { const max = Math.min(i.qty, free[i.id] || 0); return `<div class="gear"><div class="grow"><b>${esc(i.name)}</b><small>ขอ ${i.qty} ${esc(i.unit)} · ว่างช่วงนี้ ${free[i.id] || 0} ${esc(i.unit)}</small></div><span class="mut">จัดให้</span><input type="number" name="given_${i.id}" min="0" max="${max}" value="${max}" inputmode="numeric" aria-label="จำนวน${esc(i.name)}ที่จัดให้" required></div>`; }).join('')}
      ${r.items.some((i) => i.section === k && (free[i.id] || 0) < i.qty) ? note('warn', 'อุปกรณ์ไม่พอตามที่ขอ จัดให้เท่าที่มีหรือเลือกจัดให้ไม่ได้') : ''}${field(k === 'av' ? 'ผู้ดูแลหน้างาน' : 'ผู้จัดเตรียมห้อง', select(k + 'Owner', [['', 'ยังไม่กำหนด'], ...S.owners[k]], S.owners[k].includes(S.me.name) ? S.me.name : ''))}</div></div>`).join('')}</div>
    ${NOTE}<button class="btn main big wide">บันทึกผล</button>`);
  const roomNote = () => {
    if (!form.elements.roomId) return;
    const x = S.rooms.find((y) => y.id === form.elements.roomId.value);
    const s = roomFor(board, x, r, r.people);
    show($('[data-room]', form), s.ok ? note('ok', 'ห้องว่างตามเวลาที่ขอ ไม่ชนกับการจองอื่น' + (x.id !== r.roomId && r.layout ? ' ผังที่ผู้ขอจัดไว้จะถูกล้าง เพราะเปลี่ยนห้อง' : '')) : note('no', esc(x.name + ' ' + s.text)));
  };
  watchWhy(form);
  form.addEventListener('change', (e) => { if (e.target.name === 'roomId') roomNote(); });
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const input = { updatedAt: r.updatedAt, note: f.note };
    use.forEach((k) => {
      input[k] = f.check === 'yes' ? { ok: true, owner: f[k + 'Owner'], given: Object.fromEntries(r.items.filter((i) => i.section === k).map((i) => [i.id, Number(f['given_' + i.id])])), ...(k === 'building' ? { roomId: f.roomId } : {}) } : { ok: false, reason: f.checkReason };
    });
    act(['กำลังตรวจห้องและอุปกรณ์', 'กำลังบันทึกผล', 'กำลังส่งอีเมลแจ้ง'], 'บันทึกผลไม่สำเร็จ', 'บันทึกผลแล้ว', () => api('staffCheck', r.no, input), () => open(r.no));
  };
  roomNote();
}
function decideForm(form, r) {
  const list = waitingSteps(r);
  let step = list[0];
  const draw = () => {
    const at = groupSteps(r.steps).findIndex((s) => s === step || (s.parts || []).includes(step)) + 3;
    const person = (S.approvers.find((a) => a.id === step.id) || {}).person;
    show(form, `<h2>ขั้นที่ ${at}: บันทึกผลแทน${esc(step.name)}</h2>${list.length > 1 ? `<div class="seg" role="group" aria-label="หัวหน้างาน">${list.map((s, i) => `<button type="button" data-use="${i}" class="${s === step ? 'on' : ''}" aria-pressed="${s === step}">งาน${esc(SECTION[s.section])}</button>`).join('')}</div><p class="mut">บันทึกคนใดก่อนก็ได้ ต้องครบทั้งสองคนจึงเสนอขั้นต่อไป</p>` : ''}${person ? `<p>${esc(person)}</p>` : ''}${yesNo('result', 'อนุมัติ', 'ไม่อนุมัติ')}${reasonField('result')}${NOTE}<button class="btn main big wide">บันทึกผลและแจ้งผู้ขอ</button><p class="mut">บันทึกในชื่อของท่านว่าเป็นผู้บันทึกแทน</p>`);
  };
  form.onclick = (e) => { const b = e.target.closest('[data-use]'); if (b) { step = list[b.dataset.use]; draw(); } };
  draw();
  watchWhy(form);
  form.onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    act(['กำลังบันทึกผล', 'กำลังส่งอีเมลแจ้ง'], 'บันทึกผลไม่สำเร็จ', 'บันทึกผลแล้ว', () => api('staffDecide', r.no, { updatedAt: r.updatedAt, stepId: step.id, ok: f.result === 'yes', reason: f.resultReason, note: f.note }), () => open(r.no));
  };
}

async function editRequest(r) {
  const f = await ask('แก้ไขคำขอ ' + r.no, `<div class="fields">${field('ชื่อกิจกรรม', input('title', r.title, 'maxlength="150" required'), '', true)}${field('ห้อง', select('roomId', S.rooms.map((x) => [x.id, `${x.name} (${x.seats} ที่นั่ง)`]), r.roomId))}${dateFields('date', r.date, undefined, ['f4 m4', 'f4 m4', 'f4 m4'])}
    ${field('เวลาเริ่ม', select('startTime', timesWith(r.startTime), r.startTime), 'f6 m6')}${field('เวลาสิ้นสุด', select('endTime', timesWith(r.endTime), r.endTime), 'f6 m6')}${field('ผู้เข้าร่วม (คน)', input('people', r.people, 'type="number" min="1" max="5000" inputmode="numeric" required'), '', true)}${field('รายละเอียด', `<textarea name="detail" maxlength="1000">${esc(r.detail)}</textarea>`)}</div><p class="mut">ผลที่บันทึกไว้แล้วยังคงเดิม ผู้ขอได้รับอีเมลบอกสิ่งที่เปลี่ยน</p>`, 'บันทึกการแก้ไข');
  if (f) act(['กำลังตรวจห้องว่าง', 'กำลังบันทึก', 'กำลังส่งอีเมลแจ้ง'], 'แก้ไขไม่สำเร็จ', 'แก้ไขคำขอแล้ว', () => api('staffEdit', r.no, { ...f, people: Number(f.people), updatedAt: r.updatedAt }), () => open(r.no));
}
async function undoRequest(r) {
  if (await ask('ย้อนผลล่าสุด', '<p>ขั้นล่าสุดที่บันทึกไว้จะกลับไปรอพิจารณา และแจ้งผู้ขอทางอีเมล</p>', 'ย้อนผล')) act(['กำลังย้อนผล', 'กำลังส่งอีเมลแจ้ง'], 'ย้อนผลไม่สำเร็จ', 'ย้อนผลแล้ว', () => api('staffUndo', r.no, r.updatedAt), () => open(r.no));
}
async function cancelRequest(r) {
  const f = await ask('ยกเลิกคำขอ ' + r.no, `<p>ห้องจะว่างให้ผู้อื่นจองได้ทันที</p>${field('เหตุผล', input('reason', '', 'maxlength="300" required'), '', true)}`, 'ยกเลิกคำขอ', true);
  if (f) act(['กำลังยกเลิก', 'กำลังส่งอีเมลแจ้ง'], 'ยกเลิกไม่สำเร็จ', 'ยกเลิกคำขอแล้ว', () => api('staffCancel', r.no, { updatedAt: r.updatedAt, reason: f.reason }), () => open(r.no));
}
function sendScreen(r) {
  chooseFile('image/jpeg,image/png', (file) => act(['กำลังส่งภาพ'], 'แนบภาพไม่สำเร็จ', 'แนบภาพแล้ว', async () => { await openImage(file); return api('staffScreen', r.no, await upload(file)); }, () => open(r.no)));
}
/** รูปลายเซ็น: ลบพื้นกระดาษให้ใส ตัดขอบ แล้วย่อให้พอดีช่องในชีต */
async function signaturePicture(file) {
  const image = await openImage(file);
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const k = Math.min(1, 1200 / Math.max(image.width, image.height));
  const full = canvas(image.width * k, image.height * k);
  const { width: W, height: H } = full;
  const ctx = full.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H);
  const d = px.data;
  const light = (i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  let clear = false;
  for (let i = 3; i < d.length && !clear; i += 4) clear = d[i] < 128;
  if (!clear) {
    // แสงบนกระดาษไม่เท่ากันทั้งแผ่น จึงวัดสีกระดาษทีละช่อง
    const size = Math.max(24, Math.ceil(Math.max(W, H) / 14));
    const small = canvas(Math.ceil(W / size), Math.ceil(H / size));
    const sc = small.getContext('2d');
    for (let y = 0; y < small.height; y++) for (let x = 0; x < small.width; x++) {
      const list = [];
      for (let b = y * size; b < Math.min(H, (y + 1) * size); b += 3) for (let a = x * size; a < Math.min(W, (x + 1) * size); a += 3) list.push(light((b * W + a) * 4));
      const g = Math.round(list.sort((m, n) => m - n)[Math.floor(list.length * 0.85)]);
      sc.fillStyle = `rgb(${g},${g},${g})`;
      sc.fillRect(x, y, 1, 1);
    }
    const paper = canvas(W, H).getContext('2d');
    paper.drawImage(small, 0, 0, small.width * size, small.height * size);
    const bg = paper.getImageData(0, 0, W, H).data;
    for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (0.88 - light(i) / Math.max(1, bg[i])) / 0.25)));
    ctx.putImageData(px, 0, 0);
  }
  const rows = new Array(H).fill(0);
  const cols = new Array(W).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 90) { rows[y]++; cols[x]++; }
  const edge = (list) => [list.findIndex((n) => n > 1), list.length - 1 - [...list].reverse().findIndex((n) => n > 1)];
  const [top, bottom] = edge(rows);
  const [left, right] = edge(cols);
  if (top < 0 || left < 0) throw new Error('ไม่พบลายเซ็นในรูปนี้ กรุณาถ่ายหรือสแกนลายเซ็นบนกระดาษขาว');
  const w = right - left + 1;
  const h = bottom - top + 1;
  for (let max = 420; max > 80; max *= 0.8) {
    const s = Math.min(1, max / w, max / 2.6 / h);
    const out = canvas(w * s, h * s);
    out.getContext('2d').drawImage(full, left, top, w, h, 0, 0, out.width, out.height);
    const data = out.toDataURL('image/png');
    if (data.length <= 45000) return data;
  }
  throw new Error('ย่อรูปนี้ไม่สำเร็จ กรุณาเลือกรูปอื่น');
}
function chooseFile(accept, then) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && then(i.files[0]); i.click(); }

// ---------- จองแทนผู้อื่น ----------
function book(preset) {
  bookingForm($('#book'), {
    proxy: true, load: (a, b) => call('getBoard', a, b), submit: (input_) => api('staffBook', input_), back: () => showPage('book', 'queue'),
    plan: (opts) => { showPage('plan', 'queue'); plannerPage($('#plan'), opts); },
    done: async (sent) => { $('#book').innerHTML = ''; await reload().catch(() => {}); open(sent.no, 'queue'); },
  }, preset);
  go('book');
}

// ---------- เปลี่ยนหน้า ----------
const calendar = calendarPage($('#calendar'), { load: async (a, b) => boardOf(a, b), get canBook() { return !!S && S.can.book; }, book: (roomId, date) => book({ roomId, date }) });
const DRAW = { home: () => drawHome(), calendar: () => calendar.draw(), queue: () => drawQueue(), rooms: () => drawRoomsPage(), stock: () => drawStockPage('building'), gear: () => drawStockPage('av'), settings: () => drawSettings(), reports: () => drawReports() };
async function go(page) {
  if (page === 'book' && !$('#book').innerHTML) { book({}); return; }
  MANAGE.open = false;
  MANAGE.shut = innerWidth <= 1000 && !isAv(); // จอเล็กเริ่มแบบยุบ เห็นหัวข้อครบ
  showPage(page, parentOf(page));
  if (DRAW[page]) DRAW[page]();
  // ข้อมูลเก่ากว่า 1 นาทีให้โหลดใหม่ เฉพาะหน้าที่ไม่มีฟอร์มกรอกค้าง
  if (['home', 'calendar', 'queue'].includes(page) && Date.now() - loadedAt > 60000) {
    try { await reload(); if (!$('#' + page).hidden && !$('#' + page).contains(document.activeElement)) DRAW[page](); } catch (e) { if (e.signIn) signedOut(); }
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go],[data-open],[data-ready]');
  if (!b) return;
  if (b.dataset.go) go(b.dataset.go);
  else if (b.dataset.ready) toggleReady(...b.dataset.ready.split('|'));
  else open(b.dataset.open, $('main > section:not([hidden])').id);
});
addEventListener('hashchange', () => { if (S && linkNo()) enter(); });

addEventListener('DOMContentLoaded', async () => { // manage.js และ reports.js โหลดหลังไฟล์นี้
  if (!token) { signedOut(); return; }
  show('#login', '<p class="loading" role="status">กำลังโหลดข้อมูล</p>');
  try { await reload(); enter(); } catch (e) {
    if (e.signIn) { signedOut(); return; }
    show('#login', `<div class="card login">${note('no', esc(e.message))}<button type="button" class="btn">ลองอีกครั้ง</button></div>`);
    $('#login button').onclick = () => location.reload();
  }
});
