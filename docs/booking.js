// ฟอร์มจองห้อง ใช้ทั้งหน้าครูและหน้าเจ้าหน้าที่ (จองแทนผู้อื่น)

const OTHER = 'อื่น ๆ โปรดระบุ';
// รายการเลือก แก้ได้ที่นี่ที่เดียว ชีตเก็บเป็นข้อความธรรมดา
const LISTS = {
  title: ['นาย', 'นาง', 'นางสาว', 'ดร.', 'ผศ.'],
  position: ['ครู', 'ผู้บริหารสถานศึกษา', 'บุคลากรทางการศึกษา', 'เจ้าหน้าที่', 'นักศึกษาฝึกประสบการณ์'],
  department: [...['ภาษาไทย', 'คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'สังคมศึกษา ศาสนา และวัฒนธรรม', 'สุขศึกษาและพลศึกษา', 'ศิลปะ', 'การงานอาชีพ', 'ภาษาต่างประเทศ'].map((x) => 'กลุ่มสาระฯ ' + x),
    'กิจกรรมพัฒนาผู้เรียน', 'งานแนะแนว', 'กลุ่มบริหารงานวิชาการ', 'กลุ่มบริหารงบประมาณ', 'กลุ่มบริหารงานบุคคล', 'กลุ่มบริหารทั่วไป'],
  kind: ['ประชุม', 'อบรมหรือสัมมนา', 'การเรียนการสอน', 'สอบหรือติวสอบ', 'กิจกรรมนักเรียน', 'ซ้อมการแสดง', 'รับรองแขกหรือศึกษาดูงาน', 'ประชุมผู้ปกครอง'],
};
const SCREEN_AT = ['ก่อนเริ่มงาน 30 นาที', 'ก่อนเริ่มงาน 15 นาที', 'เมื่อเริ่มงาน', 'ตลอดทั้งวัน'];
const PROFILE = 'roombooking-profile';
const PROFILE_FIELDS = ['email', 'title', 'firstName', 'lastName', 'position', 'department', 'phone'];

/** รายการเลือกที่มี "อื่น ๆ" ให้พิมพ์เอง */
function otherField(name, label, list, value, cls, must = true, extraCls = cls) {
  const known = !value || list.includes(value);
  return field(label, select(name, [['', 'เลือก' + label], ...list, OTHER], known ? value : OTHER, 'data-other' + (must ? ' required' : '')), cls, must)
    + `<label class="field ${extraCls}" ${known ? 'hidden' : ''}><span>ระบุ${label} <i aria-hidden="true">*</i></span><input name="${name}Other" maxlength="60" value="${known ? '' : esc(value)}" ${known ? 'disabled' : 'required'}></label>`;
}
const emailInput = (value, more = '') => input('email', value, 'type="email" autocomplete="email" placeholder="name@bp-school.ac.th" pattern="[^@\\s]+@bp-school\\.ac\\.th" title="อีเมลที่ลงท้ายด้วย @bp-school.ac.th" required ' + more);
const pickField = (name, label, value, cls) => otherField(name, label, LISTS[name], value, cls);
document.addEventListener('change', (e) => {
  if (!e.target.matches || !e.target.matches('[data-other]')) return;
  const extra = e.target.form.elements[e.target.name + 'Other'];
  extra.disabled = extra.parentNode.hidden = e.target.value !== OTHER;
  extra.required = !extra.disabled;
  if (!extra.disabled) extra.focus();
});
function readPicks(f) { Object.keys(f).forEach((k) => { if (f[k] === OTHER) f[k] = (f[k + 'Other'] || '').trim(); }); return f; }

/**
 * host = { load(from, to) → board, submit(input) → { no, mailed, key, sections }, proxy: จองแทนผู้อื่น, verified() → อีเมลยืนยันแล้ว แก้ในฟอร์มไม่ได้, photos() → รูปห้อง, done(no, key), plan(opts) เปิดหน้าจัดผัง, back() กลับมาฟอร์ม }
 * preset = { roomId, date, startTime, endTime, people }
 */
function bookingForm(box, host, preset = {}) {
  const profile = (!host.proxy && store.get(PROFILE)) || {};
  const date = preset.date && preset.date >= today() ? preset.date : nextDay();
  // จองของวันนี้หลัง 9 โมง ให้เริ่มที่เวลาถัดไป ไม่ใช่เวลาที่ผ่านไปแล้ว
  const later = date === today() && clock() >= '09:00' ? TIMES.findIndex((x) => x[0] > clock()) : -1;
  const from = preset.startTime || (later < 0 ? '09:00' : TIMES[later][0]);
  const to = preset.endTime || (later < 0 ? '12:00' : TIMES[Math.min(later + 2, TIMES.length - 1)][0]);
  const s = { board: null, day: '', roomId: preset.roomId || '', layout: null, files: [], screenFile: null, qty: {}, auto: {} };
  const photos = {};

  show(box, `<h1>${host.proxy ? 'จองแทนผู้อื่น' : 'จองห้อง'}</h1><form class="two" novalidate><div class="stack">
    <fieldset class="card"><h2>1. ผู้ขอใช้ห้อง</h2><p class="mut">${host.proxy ? 'กรอกข้อมูลของผู้ที่จะใช้ห้อง ระบบจะส่งอีเมลแจ้งผู้นั้น' : 'ระบบจำข้อมูลนี้ไว้ในเครื่อง ครั้งต่อไปไม่ต้องกรอกใหม่'}</p><div class="fields">
      ${pickField('title', 'คำนำหน้า', profile.title, 'f3 m5')}${field('ชื่อ', input('firstName', profile.firstName, 'maxlength="40" autocomplete="given-name" required'), 'f4 m7', true)}${field('นามสกุล', input('lastName', profile.lastName, 'maxlength="40" autocomplete="family-name" required'), 'f5', true)}
      ${pickField('position', 'ตำแหน่ง', profile.position, 'f5')}${pickField('department', 'สังกัด', profile.department, 'f7')}
      ${field('อีเมลโรงเรียน', emailInput(profile.email, host.verified && host.verified() ? 'readonly' : ''), 'f7', true)}${field('เบอร์ติดต่อ', input('phone', profile.phone, 'type="tel" maxlength="30" autocomplete="tel" required'), 'f5', true)}</div></fieldset>
    <fieldset class="card"><h2>2. วัน เวลา และจำนวนคน</h2><div class="fields">${dateFields('date', date, ['วันที่ใช้ห้อง', 'เดือน', 'ปี พ.ศ.'], ['f4 m4', 'f4 m4', 'f4 m4'])}
      ${field('เวลาเริ่ม', select('startTime', timesWith(from), from), 'f4 m6', true)}${field('เวลาสิ้นสุด', select('endTime', timesWith(to), to), 'f4 m6', true)}
      ${field('จำนวนผู้เข้าร่วม (คน)', input('people', preset.people || '', 'type="number" min="1" max="5000" inputmode="numeric" required'), 'f4', true)}</div></fieldset>
    <fieldset class="card"><div class="split"><h2>3. เลือกห้อง</h2><div>${select('type', [['', 'ทุกประเภทห้อง'], ...ROOM_TYPES], '', 'aria-label="ประเภทห้อง"')}</div></div><div data-p="rooms"></div></fieldset>
    <fieldset class="card"><h2>4. รูปแบบและผังห้อง</h2><div class="pats six" role="radiogroup" aria-label="รูปแบบจัดห้อง">${[['asis', SETUP_AS_IS], ...Object.entries(PATTERNS)].map(([k, v]) => `<label><input class="vh" type="radio" name="setup" value="${v}" ${k === 'asis' ? 'checked' : ''}>${patternIcon(k)}<span>${v}</span></label>`).join('')}</div><div data-p="plan"></div></fieldset>
    <fieldset class="card"><h2>5. วัตถุประสงค์</h2><div class="fields">${pickField('kind', 'ประเภทกิจกรรม', '', '')}
      ${field('ชื่อกิจกรรม', input('title2', '', 'maxlength="150" required'), '', true)}${field('รายละเอียดเพิ่มเติม', '<textarea name="detail" maxlength="1000"></textarea>')}</div><p class="mut">ชื่อกิจกรรมจะแสดงในตารางห้องที่ทุกคนเห็น</p></fieldset>
    <fieldset class="card"><h2>6. อุปกรณ์และงานที่ต้องเตรียม</h2><div class="stack" data-p="items"></div></fieldset>
    <fieldset class="card"><div class="row"><h2>7. ภาพขึ้นจอ (ถ้ามี)</h2>${tag('av', 'โสตฯ ดูแล')}</div><div class="fields">${field('แสดงภาพที่', select('screen', [['', 'ไม่ใช้'], 'จอ LED', 'ฉายด้วยโปรเจกเตอร์'], ''), 'f6')}<label class="field f6" data-p="screenAt" hidden><span>เริ่มขึ้นภาพ</span>${select('screenAt', SCREEN_AT, SCREEN_AT[0])}</label></div><div class="stack" data-p="screen" hidden></div></fieldset>
    <fieldset class="card"><h2>8. แนบไฟล์อื่น</h2><div class="stack" data-p="files"></div></fieldset></div>
    <aside class="card sum"><h2>สรุปคำขอ</h2><div data-p="sum"></div></aside></form>`);
  const form = $('form', box);
  const part = (name) => $(`[data-p=${name}]`, box);
  const el = form.elements;
  const slot = () => ({ date: el.date.value, startTime: el.startTime.value, endTime: el.endTime.value });
  const room = () => s.board && s.board.rooms.find((r) => r.id === s.roomId);
  const people = () => Number(el.people.value) || 0;

  async function loadDay() {
    const day = el.date.value;
    s.day = day;
    try {
      const board = await host.load(day, day);
      if (s.day !== day) return;
      s.board = board;
      addTypes(el.type, board.rooms);
      refresh();
    } catch (e) { show(part('rooms'), note('no', esc(e.message)) + '<p><button type="button" class="btn" data-do="reload">ลองอีกครั้ง</button></p>'); }
  }

  function drawRooms() {
    if (!s.board) { show(part('rooms'), '<p class="loading" role="status">กำลังดูห้องว่าง</p>'); return; }
    const t = slot();
    const rooms = s.board.rooms.filter((r) => (!el.type.value || r.type === el.type.value) && r.active !== 'ปิด').map((r) => ({ r, state: roomFor(s.board, r, t, people()) }));
    if (s.roomId && !rooms.some((x) => x.r.id === s.roomId && x.state.ok)) { const r = room(); s.lost = r ? `${r.name} ${roomFor(s.board, r, t, people()).text}` : ''; if (!el.type.value || !roomFor(s.board, r, t, people()).ok) pickRoom(''); }
    if (s.roomId) s.lost = '';
    const past = t.date + ' ' + t.startTime < thaiNow();
    const wrong = t.endTime <= t.startTime ? 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม' : past ? 'วันและเวลาที่เลือกผ่านไปแล้ว' : '';
    show(part('rooms'), wrong ? note('no', wrong) : `<div class="stack"><div class="picks" role="radiogroup" aria-label="ห้อง">${rooms.map(({ r, state }) => `<label class="pick"><input type="radio" name="roomId" value="${r.id}" ${s.roomId === r.id ? 'checked' : ''} ${state.ok ? '' : 'disabled'} required><span>${photos[r.id] ? `<img src="${photos[r.id]}" alt="">` : ''}<b>${esc(r.name)}</b><span class="mut">${esc(r.type)} · ${r.seats} ที่นั่ง</span><br>${pill(state.kind, state.text)}</span></label>`).join('')}</div>${s.roomId ? `${note('ok', esc(room().name) + ' ว่างในวันและเวลาที่เลือก')}` : s.lost ? `${note('warn', esc(s.lost) + ' กรุณาเลือกห้องใหม่')}` : ''}</div>`);
  }
  function pickRoom(id) {
    if (id !== s.roomId && s.layout) { s.layout = null; dropAuto(); }
    s.roomId = id;
  }
  /** จำนวนโต๊ะเก้าอี้ที่ได้มาจากผัง ถ้าผังถูกล้างต้องหายไปด้วย */
  function dropAuto() { Object.keys(s.auto).forEach((id) => { if (s.qty[id] === s.auto[id]) delete s.qty[id]; }); s.auto = {}; }

  function drawPlan() {
    const setup = el.setup.value;
    if (setup === PATTERNS.none) { show(part('plan'), note('', 'ห้องโล่ง ไม่ต้องสร้างผัง เจ้าหน้าที่จะเก็บโต๊ะและเก้าอี้ออกให้')); return; }
    const l = s.layout;
    show(part('plan'), `<div class="box planbox2"><div class="split"><div class="grow"><h3>${l ? 'ผังที่จัดไว้' : 'ตัวช่วยสร้างผังห้อง'}</h3><p class="mut">${l ? l.seats + ' ที่นั่ง · ' + planNeeds(l) : 'ลากวางโต๊ะและเก้าอี้ตามขนาดห้องจริง ระบบคำนวณจำนวนให้ ถ้าไม่สร้าง เจ้าหน้าที่จะจัดตามรูปแบบที่เลือก'}</p></div><button type="button" class="btn ${l ? '' : 'main'}" data-do="plan">${icon(l ? 'edit' : 'grid')}${l ? 'แก้ผัง' : 'สร้างผังห้อง'}</button></div>${l ? `<div class="miniplan">${planSvg(l)}</div>` : ''}</div>`);
    if (s.roomId && people() && part('planask')) part('planask').remove();
  }
  function drawItems() {
    if (!s.board) return;
    const free = freeItems(s.board, slot());
    const list = s.board.items.filter((i) => i.usable > 0 || s.qty[i.id]);
    show(part('items'), Object.keys(SECTION).map((k) => `<div>${tag(k, SECTION[k] + ' ดูแล')}</div><div class="picks">${list.filter((i) => i.section === k).map((i) => {
      const left = free[i.id];
      if (s.qty[i.id] > left) { if (left) s.qty[i.id] = left; else delete s.qty[i.id]; }
      const on = s.qty[i.id] > 0;
      return `<div class="gear"><label><input type="checkbox" data-item="${i.id}" ${on ? 'checked' : ''} ${left ? '' : 'disabled'}><span><b>${esc(i.name)}</b><small>${left ? `ว่างช่วงนี้ ${left} ${esc(i.unit)}` : 'ช่วงนี้ไม่ว่าง'}</small></span></label><input type="number" min="1" max="${left}" data-qty="${i.id}" value="${on ? s.qty[i.id] : 1}" ${on ? '' : 'disabled'} inputmode="numeric" aria-label="จำนวน${esc(i.name)}"></div>`;
    }).join('')}</div>`).join('') || '<p class="mut">ยังไม่มีอุปกรณ์ให้ขอใช้</p>');
  }
  function drawScreen() {
    const on = !!el.screen.value;
    part('screen').hidden = part('screenAt').hidden = !on;
    if (!on) return;
    const f = s.screenFile;
    show(part('screen'), (f ? `<div class="filerow"><img src="${f.url}" alt="ภาพที่จะขึ้นจอ"><span><b>${esc(f.file.name)}</b><br><span class="mut">${f.w} × ${f.h} ${Math.abs(f.w / f.h - 16 / 9) < 0.03 ? (f.w >= 1280 ? 'ใช้ขึ้นจอได้' : 'ภาพเล็ก อาจไม่คมชัด') : 'ไม่ใช่สัดส่วน 16:9 จะมีขอบว่าง'}</span></span><button type="button" class="btn icon ghost bad-text" data-do="dropScreen" aria-label="เอาภาพออก">${icon('x')}</button></div>`
      : `<div class="drop" data-drop="screen">${icon('clip')}<b>แนบภาพป้ายขึ้นจอ</b><span class="mut">JPG หรือ PNG แนวนอน 16:9 แนะนำ 1920 × 1080</span><button type="button" class="btn" data-do="chooseScreen">เลือกไฟล์</button></div>`) + '<p class="mut">ยังไม่มีภาพก็ส่งคำขอได้ แล้วแนบภาพภายหลังในหน้าคำขอของฉัน</p>');
  }
  function drawFiles() {
    show(part('files'), `${s.files.length < 3 ? `<div class="drop" data-drop="files">${icon('clip')}<b>ลากไฟล์มาวางที่นี่</b><span class="mut">JPG PNG PDF ไม่เกิน 3 ไฟล์ ไฟล์ละไม่เกิน 10 MB เช่น บันทึกข้อความ</span><button type="button" class="btn" data-do="chooseFiles">เลือกไฟล์</button></div>` : ''}
      ${s.files.map((f, i) => `<div class="filerow">${icon('clip')}<span>${esc(f.name)}</span><button type="button" class="btn icon ghost bad-text" data-remove="${i}" aria-label="เอา ${esc(f.name)} ออก">${icon('x')}</button></div>`).join('')}`);
  }
  const chosenItems = () => (s.board ? s.board.items.filter((i) => s.qty[i.id] > 0) : []);
  function sections() {
    const need = new Set(chosenItems().map((i) => i.section));
    if (room()) need.add(room().section);
    if (el.screen.value) need.add('av');
    if (s.layout) need.add('building');
    return Object.keys(SECTION).filter((k) => need.has(k));
  }
  function drawSum() {
    const checked = el.policy && el.policy.checked;
    const t = slot();
    const who = sections();
    const steps = groupSteps((s.board ? s.board.steps : []).filter((x) => !x.section || who.includes(x.section)));
    const list = [{ short: 'ส่งคำขอ', cls: 'now', text: 'เมื่อกดส่ง' }, { short: 'เจ้าหน้าที่', cls: 'todo', text: 'รอผล' }, ...steps.map((x) => ({ short: x.short, cls: 'todo', text: 'รอผล' }))];
    show(part('sum'), `<div class="stack"><dl>${[['ห้อง', room() ? room().name : '-'], ['วันที่', dayFull(t.date)], ['เวลา', span(t) + ' น.'], ['จำนวน', people() ? people() + ' คน' : '-'], ['อุปกรณ์', chosenItems().length + ' รายการ'], ['ไฟล์แนบ', s.files.length + (s.screenFile && el.screen.value ? 1 : 0) + ' ไฟล์']].map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><hr><h3>ลำดับการอนุมัติ</h3>${stepsHtml(list)}<hr>
      <h3>งานที่เกี่ยวข้อง</h3><div class="row">${who.map((k) => tag(k, SECTION[k])).join('') || '<span class="mut">เลือกห้องก่อน</span>'}</div>${who.length > 1 ? '<p class="mut">หัวหน้างานทั้งสองส่วนต้องอนุมัติครบ จึงเสนอขั้นต่อไป</p>' : ''}
      ${host.proxy ? '' : `<label class="check"><input type="checkbox" name="policy" value="yes" ${checked ? 'checked' : ''} required><span>ข้าพเจ้ารับทราบและจะปฏิบัติตามระเบียบการใช้ห้องของโรงเรียน</span></label>`}<button class="btn main big wide">ส่งคำขอ</button><p class="mut">หลังส่งแล้วแก้ไขเองไม่ได้ หากข้อมูลผิดให้ติดต่อเจ้าหน้าที่</p></div>`);
  }
  function refresh() { drawRooms(); drawPlan(); drawItems(); drawSum(); }

  const choose = (accept, multiple, then) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => then([...i.files]); i.click(); };
  async function setScreen([file]) {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('ภาพต้องไม่เกิน 10 MB');
      const image = await openImage(file);
      s.screenFile = { file, url: URL.createObjectURL(file), w: image.width, h: image.height };
      drawScreen();
      drawSum();
    } catch (e) { drawScreen(); part('screen').prepend(show(document.createElement('div'), note('no', esc(e.message)))); }
  }
  function addFiles(files) {
    const good = files.filter((f) => /\.(pdf|jpe?g|png)$/i.test(f.name) && f.size <= 10 * 1024 * 1024);
    s.files = s.files.concat(good).slice(0, 3);
    drawFiles();
    if (good.length < files.length) part('files').prepend(show(document.createElement('div'), note('no', 'บางไฟล์แนบไม่ได้ ใช้ได้เฉพาะ PDF, JPG, PNG ไม่เกิน 10 MB')));
    drawSum();
  }
  const openPlanner = () => host.plan({
    room: planRoom(room(), s.board.items, freeItems(s.board, slot())), people: people(), setup: el.setup.value, layout: s.layout, back: host.back,
    save: ({ setup, layout, people: n }) => {
      dropAuto();
      el.people.value = n;
      el.setup.value = setup;
      s.layout = layout;
      if (layout) {
        const stage = layout.items.some((i) => i[0] === 'st' || i[0] === 'pd') ? 1 : 0;
        const need = { table: layout.tables, round: layout.rounds, chair: layout.seats, stage };
        s.board.items.forEach((i) => { if (need[i.role]) s.qty[i.id] = s.auto[i.id] = need[i.role]; });
      }
      refresh();
      host.back();
    },
  });
  const acts = {
    reload: loadDay, chooseScreen: () => choose('image/jpeg,image/png', false, setScreen), dropScreen: () => { s.screenFile = null; drawScreen(); drawSum(); },
    chooseFiles: () => choose('application/pdf,image/jpeg,image/png', true, addFiles),
    plan: () => {
      const missing = [!s.roomId && 'เลือกห้อง (ข้อ 3)', !people() && 'ใส่จำนวนผู้เข้าร่วม (ข้อ 2)'].filter(Boolean);
      if (!missing.length) { openPlanner(); return; }
      const target = people() ? $('[name=roomId]:enabled', form) || el.type : el.people;
      if (part('planask')) part('planask').remove();
      const ask = document.createElement('div');
      ask.dataset.p = 'planask';
      ask.setAttribute('role', 'alert');
      show(ask, note('warn', 'ก่อนสร้างผังห้อง กรุณา' + missing.join(' และ') + ' ระบบจะใช้ขนาดห้องจริงคำนวณ'));
      $('h2', target.closest('fieldset')).after(ask);
      target.focus({ preventScroll: true });
      target.closest('fieldset').scrollIntoView({ block: 'start' });
    },
  };
  form.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.do) acts[b.dataset.do]();
    if (b.dataset.remove) { s.files.splice(Number(b.dataset.remove), 1); drawFiles(); drawSum(); }
  });
  form.addEventListener('dragover', (e) => { const d = e.target.closest('.drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  form.addEventListener('dragleave', (e) => { const d = e.target.closest('.drop'); if (d) d.classList.remove('over'); });
  form.addEventListener('drop', (e) => { const d = e.target.closest('.drop'); if (!d) return; e.preventDefault(); (d.dataset.drop === 'screen' ? setScreen : addFiles)([...e.dataTransfer.files]); });
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'date') { s.board = null; drawRooms(); loadDay(); }
    if (t.name === 'people') { drawRooms(); drawPlan(); drawSum(); }
    if (t.dataset.qty) { s.qty[t.dataset.qty] = Math.min(Number(t.max), Math.max(0, Math.floor(Number(t.value)) || 0)); drawSum(); }
  });
  form.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'startTime' && el.endTime.value <= t.value) { const next = TIMES.find((x) => x[0] > t.value); if (next) el.endTime.value = next[0]; }
    if (['startTime', 'endTime', 'type'].includes(t.name)) refresh();
    if (t.name === 'roomId') { pickRoom(t.value); refresh(); $(`[name=roomId][value="${t.value}"]`, form).focus(); }
    if (t.name === 'setup') { if (s.layout) { s.layout = null; dropAuto(); drawItems(); } drawPlan(); drawSum(); }
    if (t.name === 'screen') { drawScreen(); drawSum(); }
    if (t.dataset.item) { const q = $(`[data-qty="${t.dataset.item}"]`, form); q.disabled = !t.checked; if (t.checked) s.qty[t.dataset.item] = Number(q.value); else delete s.qty[t.dataset.item]; drawSum(); }
    if (t.dataset.qty) { t.value = Math.max(1, s.qty[t.dataset.qty] || 1); s.qty[t.dataset.qty] = Number(t.value); drawSum(); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!s.roomId && s.board) { const n = part('rooms'); n.scrollIntoView({ block: 'center' }); if (!$('.note', n)) n.append(show(document.createElement('div'), '<p></p>' + note('no', 'กรุณาเลือกห้องที่ว่าง'))); return; }
    if (!form.reportValidity()) return;
    const f = readPicks(Object.fromEntries(new FormData(form)));
    if (!host.proxy) store.set(PROFILE, Object.fromEntries(PROFILE_FIELDS.map((k) => [k, f[k].trim()])));
    const ok = await saving(['กำลังตรวจห้องว่าง', 'กำลังบันทึกคำขอและไฟล์แนบ', 'กำลังแจ้งเจ้าหน้าที่ทางอีเมล'], 'ส่งคำขอไม่สำเร็จ', async () => {
      const sent = await host.submit({
        email: f.email.trim(), name: f.title + f.firstName.trim() + ' ' + f.lastName.trim(), position: f.position, department: f.department, phone: f.phone,
        title: f.title2, kind: f.kind, detail: f.detail, setup: f.setup, people: Number(f.people), roomId: s.roomId, ...slot(), layout: s.layout,
        items: chosenItems().map((i) => ({ id: i.id, qty: s.qty[i.id] })), screen: f.screen, screenAt: f.screen ? f.screenAt : '',
        screenFile: f.screen && s.screenFile ? await upload(s.screenFile.file) : null, files: await Promise.all(s.files.map(upload)), policy: f.policy === 'yes',
      });
      return { title: 'ส่งคำขอเรียบร้อยแล้ว', text: 'เลขที่คำขอ ' + sent.no + (sent.mailed ? '\nแจ้งเจ้าหน้าที่แล้ว' : '\n' + MAIL_FAILED), label: 'ดูคำขอ', go: () => host.done(sent, f.email.trim()) };
    });
    if (!ok) loadDay(); // ห้องอาจเพิ่งถูกจอง ให้เห็นสถานะล่าสุด
  };
  drawRooms();
  drawPlan();
  drawFiles();
  drawSum();
  loadDay();
  if (host.photos) host.photos().then((list) => { list.filter((p) => p.slot === 'main').forEach((p) => { photos[p.roomId] = p.data; }); if (list.length && s.board) drawRooms(); }).catch(() => {});
}
