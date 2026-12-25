// ส่วนที่ทุกหน้าใช้ร่วมกัน: ไอคอน วันที่ไทย การเรียกระบบหลังบ้าน และป๊อปอัปบันทึก
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

const ICONS = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>', inbox: '<path d="M4 13l3-8h10l3 8v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  door: '<path d="M6 21V4h12v17M3 21h18M14 12h1"/>', bars: '<path d="M5 20V11M12 20V4M19 20v-6"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', off: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>', free: '<circle cx="12" cy="12" r="8" stroke-dasharray="4 3.4"/>', busy: '<circle cx="12" cy="12" r="4.5" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', edit: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>', eye: '<path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.500"/>',
  left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>', up: '<path d="M6 14l6-6 6 6"/>', down: '<path d="M6 10l6 6 6-6"/>', get: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', clip: '<path d="M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l7-7"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.300h16M4 14.600h16M9.300 4v16M14.600 4v16"/>', turn: '<path d="M19 12a7 7 0 11-2.200-5.100"/><path d="M19 3v5h-5"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5 5 0 010 10H9"/>', users: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20v-1a6 6 0 0112 0v1M16 5a3.500 3.500 0 010 6.500M18 14.500a6 6 0 013 5V20"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const pill = (kind, text) => `<span class="pill ${kind}">${icon({ free: 'free', wait: 'clock', ok: 'ok', no: 'x', off: 'off', busy: 'busy' }[kind])}${esc(text)}</span>`;
const SECTION = { building: 'อาคารสถานที่', av: 'โสตฯ' };
/** รวมหัวหน้างานสองส่วนเป็นขั้นเดียว parts = ขั้นย่อยของแต่ละส่วน */
function groupSteps(steps) {
  const heads = steps.filter((s) => s.section);
  if (heads.length < 2) return steps;
  const any = (state) => heads.some((s) => s.state === state);
  return [{ short: 'หัวหน้างาน', name: 'หัวหน้างานทั้งสองส่วน', state: any('no') ? 'no' : any('wait') ? 'wait' : 'ok', at: heads.map((s) => s.at || '').sort().pop(), parts: heads }, ...steps.filter((s) => !s.section)];
}
/** ชื่อสิทธิ์ที่แสดง ในชีตยังใช้คำเดิม */
const roleName = (role) => (role === SECTION.building ? 'เจ้าหน้าที่' : role);
const recorderName = (x) => x.replace(SECTION.building, 'เจ้าหน้าที่');
const tag = (section, text) => `<span class="tag ${section}">${icon(section === 'av' ? 'screen' : 'door')}${esc(text)}</span>`;
const note = (kind, text) => `<div class="note ${kind}">${icon({ ok: 'ok', no: 'x' }[kind] || 'info')}<span>${text}</span></div>`;
const empty = (text) => `<p class="empty">${esc(text)}</p>`;

// เบราว์เซอร์ตัดบรรทัดคำไทยบางคำผิดที่ เช่น สถาน|ที่ จึงแทรกตัวเชื่อมที่มองไม่เห็นตรง | เฉพาะข้อความที่แสดง ไม่แตะค่าในฟอร์ม
const KEEP = ['เจ้า|หน้าที่', 'สถาน|ที่', 'ผู้|อำนวย|การ', 'โปร|เจ|ก|เตอร์', 'โสต|ทัศนศึกษา', 'พก|พา', 'ที่|นั่ง', 'ราย|ละเอียด', 'ผู้|เข้า|ร่วม', 'ผู้|บริหาร', 'ผู้|ขอ', 'แจ้ง|เตือน', 'ไวท์|บอร์ด', 'ห้อง|สมุด', 'ไทม์|ไลน์', 'ไม่|พอ', 'ไม่|ได้', 'ปลั๊ก|พ่วง', 'หัวหน้า|งาน',
  'เก้า|อี้', 'เครื่อง|เสียง', 'โรง|เรียน', 'ประ|ชุม', 'ทาง|เดิน', 'บาง|พลี', 'ใบ|อนุญาต', 'วัตถุ|ประสงค์', 'พรุ่ง|นี้', 'อัตรา|การ|ใช้', 'วันที่|ใช้', 'ไม่|อนุมัติ', 'การใช้|ห้อง', 'พัฒนา|ผู้|เรียน'];
const KEEP_MAP = Object.fromEntries(KEEP.map((w) => [w.replaceAll('|', ''), w.replaceAll('|', '\u2060')]));
const KEEP_RE = new RegExp(Object.keys(KEEP_MAP).join('|'), 'g');
function keepWords(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('option,textarea,script,svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  while (walk.nextNode()) {
    const t = walk.currentNode.data;
    const next = t.replace(KEEP_RE, (w) => KEEP_MAP[w]);
    if (next !== t) walk.currentNode.data = next;
  }
}

/** ใส่ HTML ลงใน el ตำแหน่งและความกว้างที่คำนวณมาอยู่ใน data-css เพราะนโยบายความปลอดภัยของหน้าไม่ยอมให้ใส่ style ใน HTML */
function show(el, html) {
  const node = typeof el === 'string' ? $(el) : el;
  node.innerHTML = html;
  $$('[data-css]', node).forEach((x) => { x.style.cssText = x.dataset.css; });
  keepWords(node);
  return node;
}

// ---------- เก็บข้อมูลในเครื่อง ใช้ต่อได้แม้เบราว์เซอร์ปิดการเก็บข้อมูล ----------
const memory = {};
const store = {
  get(key, area) {
    let s;
    try { s = (area || localStorage).getItem(key); } catch (e) { s = memory[key]; }
    try { return JSON.parse(s || null); } catch (e) { return null; }
  },
  set(key, value, area) {
    const s = JSON.stringify(value);
    memory[key] = s;
    try { (area || localStorage).setItem(key, s); } catch (e) { /* เหลือเฉพาะใน memory */ }
  },
  drop(key) {
    delete memory[key];
    for (const area of ['localStorage', 'sessionStorage']) try { window[area].removeItem(key); } catch (e) { /* ไม่มีอะไรให้ลบ */ }
  },
};

// ---------- วันที่และเวลา ใช้เวลาไทยเสมอ ไม่ขึ้นกับการตั้งค่าเครื่อง ----------
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const thaiNow = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const today = () => thaiNow().slice(0, 10);
const clock = () => thaiNow().slice(11);
const weekday = (iso) => new Date(iso + 'T00:00:00Z').getUTCDay();
function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function addMonths(month, n) { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); }
const daysIn = (month) => Number(addDays(addMonths(month, 1) + '-01', -1).slice(8));
const parts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { y: y + 543, m, d }; };
const dayShort = (iso) => { const p = parts(iso); return p.d + ' ' + MONTHS_SHORT[p.m - 1]; };
const dayYear = (iso) => dayShort(iso) + ' ' + parts(iso).y;
const dayFull = (iso) => DAYS_SHORT[weekday(iso)] + ' ' + dayYear(iso);
const dayLong = (iso) => { const p = parts(iso); return DAYS[weekday(iso)] + ' ' + p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y; };
const monthName = (month) => MONTHS[Number(month.slice(5, 7)) - 1] + ' ' + (Number(month.slice(0, 4)) + 543);
const hm = (t) => t.replace(':', '.');
const span = (o) => hm(o.startTime) + '–' + hm(o.endTime);
const stamp = (at) => dayYear(at.slice(0, 10)) + ' ' + hm(at.slice(11, 16)) + ' น.';

// ---------- เรียกระบบหลังบ้าน ----------
// ส่งแบบ text/plain เพื่อไม่ให้เบราว์เซอร์ส่ง preflight ซึ่ง Apps Script ตอบไม่ได้
async function call(action, ...args) {
  if (!API_URL) throw new Error('ระบบกำลังติดตั้ง ยังใช้งานไม่ได้ในขณะนี้'); // ใส่ลิงก์ /exec ใน config.js
  let out;
  try {
    const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ action, args }), credentials: 'omit' });
    out = await res.json();
  } catch (e) {
    throw Object.assign(new Error('ติดต่อระบบไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'), { offline: true });
  }
  if (out.error) throw Object.assign(new Error(out.error), { signIn: out.signIn });
  return out.data;
}

/**
 * ป๊อปอัประหว่างบันทึก กดอย่างอื่นไม่ได้จนกว่าจะเสร็จ
 * steps = ข้อความบอกสิ่งที่กำลังทำ เรียงตามลำดับ work() คืน { title, text, label, go } go = ทำอะไรต่อเมื่อกดปุ่ม
 *
 * Apps Script ไม่บอกความคืบหน้า วงแหวนจึงค่อย ๆ เต็มตามค่าประมาณ จะเต็มวงและขึ้นเครื่องหมายถูกเมื่อระบบตอบกลับว่าสำเร็จแล้วเท่านั้น
 */
let popup;
async function saving(steps, failTitle, work) {
  if (!popup) {
    popup = document.createElement('dialog');
    popup.id = 'saving';
    popup.setAttribute('aria-labelledby', 'savingTitle');
    popup.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="ring" cx="50" cy="50" r="44" pathLength="100"/><path class="tick" pathLength="100" d="M31 52l13 13 26-28"/><path class="cross" pathLength="100" d="M36 36l28 28M64 36L36 64"/></svg><h2 id="savingTitle" role="status"></h2><p></p><button type="button" class="btn main"></button>';
    document.body.append(popup);
  }
  const [ring, title, text, button] = ['.ring', 'h2', 'p', 'button'].map((s) => $(s, popup));
  const started = Date.now();
  const draw = () => {
    const part = 0.94 * (1 - Math.exp((started - Date.now()) / 2600));
    ring.style.strokeDashoffset = 100 - part * 100;
    const step = steps[Math.min(steps.length - 1, Math.floor(part * steps.length))];
    if (title.textContent !== step) title.textContent = step;
  };
  const stay = (e) => { if (e.type !== 'keydown' || e.key === 'Escape') e.preventDefault(); };
  const again = () => { if (!popup.open) popup.showModal(); }; // เบราว์เซอร์ยอมให้ปิดได้ถ้ากดย้อนกลับซ้ำ จึงเปิดคืน
  popup.className = '';
  button.hidden = true;
  text.textContent = 'กรุณารอสักครู่ อย่าเพิ่งปิดหน้านี้';
  draw();
  const timer = setInterval(draw, 100);
  for (const type of ['cancel', 'keydown']) popup.addEventListener(type, stay);
  popup.addEventListener('close', again);
  addEventListener('beforeunload', stay);
  if (!popup.open) popup.showModal();
  let result, error;
  try { result = await work(); } catch (e) { error = e; }
  // ให้เห็นวงแหวนเดินก่อนเต็ม แม้ระบบตอบกลับทันที
  await new Promise((ok) => setTimeout(ok, Math.max(0, 700 - (Date.now() - started))));
  clearInterval(timer);
  for (const type of ['cancel', 'keydown']) popup.removeEventListener(type, stay);
  popup.removeEventListener('close', again);
  removeEventListener('beforeunload', stay);
  ring.style.strokeDashoffset = 0;
  popup.className = error ? 'failed' : 'done';
  title.textContent = error ? failTitle : result.title;
  text.textContent = error ? error.message + (error.offline ? '\nรายการนี้อาจบันทึกไปแล้ว กรุณาตรวจรายการก่อนกดซ้ำ' : '') : result.text || '';
  button.textContent = error ? 'กลับไปแก้ไข' : result.label || 'ตกลง';
  button.hidden = false;
  button.onclick = () => popup.close();
  popup.addEventListener('close', () => { if (!error && result.go) result.go(); if (error && error.signIn && window.signedOut) window.signedOut(); }, { once: true });
  button.focus();
  return !error;
}
const MAIL_FAILED = 'บันทึกแล้ว แต่ส่งอีเมลแจ้งไม่สำเร็จ';

/** กล่องถามที่มีฟอร์ม คืนค่าที่กรอก หรือ null ถ้ายกเลิก */
function ask(title, body, okLabel, danger) {
  return new Promise((done) => {
    const box = document.createElement('dialog');
    box.setAttribute('aria-label', title);
    show(box, `<form method="dialog" class="stack"><h2>${esc(title)}</h2>${body}<div class="row"><button type="button" class="btn grow" data-no>กลับ</button><button class="btn grow ${danger ? 'danger' : 'main'}">${esc(okLabel)}</button></div></form>`);
    document.body.append(box);
    let answer = null;
    $('form', box).onsubmit = (e) => { answer = Object.fromEntries(new FormData(e.target)); };
    $('[data-no]', box).onclick = () => box.close();
    box.onclose = () => { box.remove(); done(answer); };
    box.showModal();
  });
}

// ---------- ช่องกรอก ----------
const option = (value, label, now) => `<option value="${esc(value)}"${String(value) === String(now === undefined || now === null ? '' : now) ? ' selected' : ''}>${esc(label)}</option>`;
/** list = ['ก', 'ข'] หรือ [['ค่า', 'ข้อความ']] */
const options = (list, now) => list.map((x) => (Array.isArray(x) ? option(x[0], x[1], now) : option(x, x, now))).join('');
const field = (label, control, cls = '', required = false) => `<label class="field ${cls}"><span>${esc(label)}${required ? ' <i aria-hidden="true">*</i>' : ''}</span>${control}</label>`;
const select = (name, list, now, more = '') => `<select name="${name}" ${more}>${options(list, now)}</select>`;
const input = (name, value, more = '') => `<input name="${name}" value="${esc(value)}" ${more}>`;
const TIMES = Array.from({ length: 33 }, (_, i) => String(6 + Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00')).map((t) => [t, hm(t) + ' น.']);
/** วันทำการถัดไปที่ยังจองช่วงเช้าได้ ใช้เป็นค่าเริ่มต้นของฟอร์ม */
function nextDay() { let d = clock() < '09:00' ? today() : addDays(today(), 1); while ([0, 6].includes(weekday(d))) d = addDays(d, 1); return d; }
/** รายการเวลา ถ้าค่าเดิมไม่ตรงครึ่งชั่วโมงให้เพิ่มเข้าไปด้วย */
const timesWith = (t) => (!t || TIMES.some((x) => x[0] === t) ? TIMES : [...TIMES, [t, hm(t) + ' น.']].sort((a, b) => (a[0] < b[0] ? -1 : 1)));

/** วันที่แบบเลือก วัน เดือน ปี พ.ศ. ค่ารวมอยู่ในช่องซ่อนชื่อ name */
function dateFields(name, iso, labels = ['วันที่', 'เดือน', 'ปี พ.ศ.'], cls = ['f2 m4', 'f3 m4', 'f2 m4']) {
  const p = parts(iso);
  const year = parts(today()).y;
  const years = [...new Set([p.y, year, year + 1])].sort();
  return field(labels[0], `<select data-date="${name}" data-part="d">${options(Array.from({ length: daysIn(iso.slice(0, 7)) }, (_, i) => i + 1), p.d)}</select><input type="hidden" name="${name}" value="${iso}">`, cls[0], true)
    + field(labels[1], `<select data-date="${name}" data-part="m">${options(MONTHS.map((m, i) => [i + 1, m]), p.m)}</select>`, cls[1], true)
    + field(labels[2], `<select data-date="${name}" data-part="y">${options(years, p.y)}</select>`, cls[2], true);
}
document.addEventListener('change', (e) => {
  const name = e.target.dataset && e.target.dataset.date;
  if (!name) return;
  const form = e.target.form;
  const get = (part) => $(`[data-date="${name}"][data-part="${part}"]`, form);
  const month = get('y').value - 543 + '-' + get('m').value.padStart(2, '0');
  const day = Math.min(get('d').value, daysIn(month));
  get('d').innerHTML = options(Array.from({ length: daysIn(month) }, (_, i) => i + 1), day);
  form.elements[name].value = month + '-' + String(day).padStart(2, '0');
  form.elements[name].dispatchEvent(new Event('input', { bubbles: true }));
}, true);

// ---------- ไฟล์ ----------
const readAsDataUrl = (file) => new Promise((ok, fail) => {
  const reader = new FileReader();
  reader.onload = () => ok(reader.result);
  reader.onerror = () => fail(new Error('อ่านไฟล์ไม่ได้ กรุณาเลือกใหม่'));
  reader.readAsDataURL(file);
});
const upload = async (file) => ({ name: file.name, data: (await readAsDataUrl(file)).split(',')[1] });
async function openImage(file) {
  try { return await createImageBitmap(file); } catch (e) { throw new Error('เปิดรูปนี้ไม่ได้ กรุณาใช้ไฟล์ JPG หรือ PNG'); }
}
function toBlob(f) { return new Blob([Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], { type: f.type }); }
/** รูปและ PDF เปิดในกล่อง พร้อมปุ่มดาวน์โหลด */
async function openFile(load) {
  const box = document.createElement('dialog');
  box.className = 'wide';
  show(box, '<p class="loading" role="status">กำลังเปิดไฟล์</p>');
  document.body.append(box);
  let url;
  box.onclose = () => { box.remove(); if (url) URL.revokeObjectURL(url); };
  box.showModal();
  try {
    const f = await load();
    url = URL.createObjectURL(toBlob(f));
    show(box, `<div class="stack"><div class="split"><h2>${esc(f.name)}</h2><div class="row"><a class="btn" download="${esc(f.name)}" href="${url}">${icon('get')}ดาวน์โหลด</a><button class="btn main" data-close>ปิด</button></div></div>
      ${f.type.startsWith('image/') ? `<img class="screen" src="${url}" alt="${esc(f.name)}">` : note('', 'ไฟล์ PDF กด "ดาวน์โหลด" เพื่อเปิดอ่าน')}</div>`);
  } catch (e) {
    show(box, `<div class="stack">${note('no', esc(e.message))}<button class="btn" data-close>ปิด</button></div>`);
  }
  $('[data-close]', box).onclick = () => box.close();
  $('[data-close]', box).focus();
}

// ---------- เมนู ----------
/** items = [[ชื่อหน้า, ไอคอน, ป้าย, ป้ายสั้นบนมือถือ]] */
function drawNav(items, onPick) {
  show('#nav', items.map(([page, ic, label, short]) => `<button type="button" data-page="${page}">${icon(ic)}<span class="only-d">${label}</span><span class="only-m">${short || label}</span></button>`).join(''));
  $('#nav').onclick = (e) => { const b = e.target.closest('[data-page]'); if (b) onPick(b.dataset.page); };
}
function markNav(page) {
  $$('#nav button').forEach((b) => { b.classList.toggle('on', b.dataset.page === page); if (b.dataset.page === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
/** สลับหน้า: แสดง section เดียว */
function showPage(name, navName) {
  $$('main > section').forEach((s) => { s.hidden = s.id !== name; });
  document.body.classList.toggle('home', name === 'home');
  markNav(navName || name);
  scrollTo(0, 0);
}
function drawWho(name, role, items) {
  show('#who', `<button type="button" aria-expanded="false" aria-label="เมนูผู้ใช้ ${esc(name)}"><b>${esc(name)}</b><small>${esc(role)}</small></button><div class="menu" hidden>${items.join('')}</div>`);
  const [button, menu] = $('#who').children;
  const toggle = (open) => { menu.hidden = !open; button.setAttribute('aria-expanded', String(open)); };
  button.onclick = () => toggle(menu.hidden);
  menu.onclick = () => toggle(false);
  $('#who').onkeydown = (e) => { if (e.key === 'Escape') { toggle(false); button.focus(); } };
  document.onclick = (e) => { if (!$('#who').contains(e.target)) toggle(false); };
}
const kpi = (n, label, sub, ic) => `<div class="kpi"><b>${esc(n)}</b>${icon(ic)}<strong>${esc(label)}</strong><span>${esc(sub)}</span></div>`;
keepWords(document.body);
