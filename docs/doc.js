// บันทึกข้อความ อค-01 ขนาด A4 เปิดจากลิงก์ doc.html#no=เลขที่&k=กุญแจ (อยู่หลัง # จึงไม่ถูกส่งไปที่เว็บอื่น)
const link = new URLSearchParams(location.hash.slice(1));
// ลิงก์จากหน้าเจ้าหน้าที่มี by=staff ลิงก์ของผู้ขอไม่มี
const byStaff = link.get('by') === 'staff';
const u = (text, cls = '') => `<span class="u ${cls}">${esc(text)}</span>`;
const line = (...list) => '<div class="ln">' + list.map((p) => (p.startsWith('<') ? p : `<span class="w">${p}</span>`)).join('') + '</div>';
const dateOf = (iso) => { const p = parts(iso); return `${p.d} ${MONTHS[p.m - 1]} ${p.y}`; };
const k = (text) => `<b class="w">${text}</b>`;
const tick = (on, text) => `<span class="tk"><span class="box2${on ? ' x' : ''}"></span>${text}</span>`;
const quantity = (i) => (i.given === undefined ? i.qty : i.given);
const A4_HEIGHT = 1122;
const ROWS = 6; // แบบฟอร์มมีอุปกรณ์ฝั่งละ 6 บรรทัด ถ้าเกินจะเพิ่มบรรทัดให้

// ชื่อขั้นที่ตั้งมากับระบบ เขียนเต็มตามแบบฟอร์ม ขั้นที่ตั้งชื่อเองใช้ตามที่ตั้ง: [หัวข้อความเห็น, ตำแหน่งใต้ชื่อ]
const FULL_TITLE = {
  รองผู้อำนวยการ: ['ความเห็นรองผู้อำนวยการกลุ่มการบริหารทั่วไป', 'รองผู้อำนวยการกลุ่มการบริหารทั่วไป'],
  ผู้อำนวยการ: ['ความเห็นชอบของผู้อำนวยการโรงเรียน', 'ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง'],
};

function qr(no) {
  const q = qrcode(0, 'M');
  q.addData(new URL('staff.html#no=' + encodeURIComponent(no), location.href).href);
  q.make();
  return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
}
const sign = (name, title, at, after = '', image = '') => `<div class="sg${after ? ' by' : ''}"><div class="ln"><span class="w">ลงชื่อ</span><span class="s">${image ? `<img src="${esc(image)}" alt="ลายเซ็น">` : ''}</span>${after ? `<span class="w">${after}</span>` : ''}</div>
  <div>(${name ? esc(name) : '.'.repeat(44)})</div><div>${esc(title)}</div>${at ? `<div>${/^\d/.test(at) ? dateOf(at.slice(0, 10)) : esc(at)}</div>` : ''}</div>`;
const opinion = (title, choices, who) => `<div class="op"><b>${esc(title)}</b><div class="pick2">${choices}</div>${who}</div>`;

/** ระบบหลังบ้านส่งมาเฉพาะลายเซ็นของขั้นที่บันทึกผลแล้ว */
const signature = (r, id) => (r.signatures || {})[id];
/** ช่องแรก: เจ้าหน้าที่คนเดียวตรวจทั้งคำขอ */
function staffBox(r) {
  const parts = Object.values(r.sections);
  const no = parts.some((x) => x.state === 'no');
  const all = (pick) => [...new Set(parts.map(pick).filter(Boolean))];
  const notes = all((x) => x.note).map((x) => `<div>${esc(x)}</div>`).join('');
  return opinion('ความเห็นเจ้าหน้าที่ผู้รับผิดชอบ', tick(!no && parts.every((x) => x.state === 'ok'), 'ว่าง') + tick(no, 'ไม่ว่าง') + notes,
    sign(all((x) => x.person || x.by).join(' / '), 'เจ้าหน้าที่สำนักงาน', all((x) => x.at).sort().pop(), '', signature(r, 'CHECK')));
}
/** แถวแรกมีสามช่องเสมอตามแบบฟอร์ม งานที่คำขอไม่ได้ใช้เว้นว่างไว้และบอกว่าไม่ต้องลงชื่อ */
const HEADS = [['S01', 'building', 'หัวหน้างานอาคารสถานที่'], ['AV', 'av', 'หัวหน้างานโสตฯ']];
function opinions(r) {
  const heads = HEADS.map(([id, section, name]) => {
    const step = r.steps.find((s) => s.id === id);
    return stepBox(r, step || { name, state: 'wait', at: r.sections[section] ? '' : 'คำขอนี้ไม่ได้ใช้งาน' + SECTION[section] }, false);
  });
  const rest = r.steps.filter((s) => !HEADS.some(([id]) => id === s.id));
  return `<div class="three">${staffBox(r)}${heads.join('')}</div><div class="rest">${rest.map((s, i) => stepBox(r, s, i === rest.length - 1)).join('')}</div>`;
}
function stepBox(r, s, last) {
  const [heading, title] = FULL_TITLE[s.name] || ['ความเห็น' + s.name, s.name];
  const why = s.state === 'no' ? `<u>${esc(s.note)}</u>` : '.'.repeat(24);
  const note = s.state === 'ok' && s.note ? `<div>${esc(s.note)}</div>` : '';
  const choices = last ? tick(s.state === 'ok', 'อนุญาต') + tick(s.state === 'no', 'ไม่อนุญาต เพราะ ' + why)
    : tick(s.state === 'ok', 'สมควรอนุญาต') + tick(s.state === 'no', 'ไม่สมควรอนุญาต' + (s.state === 'no' ? ' เพราะ ' + why : ''));
  return opinion(heading, choices + note, sign(s.person, title, s.at, '', signature(r, s.id)));
}

function paper(r) {
  const goods = (section) => r.items.filter((i) => i.section === section && quantity(i)).map((i) => `${i.name} ${quantity(i)} ${i.unit}`);
  const av = [...goods('av'), r.screen && `ขึ้นภาพที่${r.screen === 'จอ LED' ? r.screen : 'โปรเจกเตอร์'} (${r.screenAt})`].filter(Boolean);
  const things = [...goods('building'), r.setup && r.setup !== SETUP_AS_IS && `จัดห้อง${r.setup}${r.layout ? ` ${r.layout.seats} ที่นั่ง (ผังแนบหน้าถัดไป)` : ''}`].filter(Boolean);
  const count = Math.max(ROWS, av.length, things.length);
  const list = (n, title, items) => `<div><div>${n}. ${title} ได้แก่</div>${Array.from({ length: count }, (_, i) => line(`${n}.${i + 1}`, u(items[i] || '\u00A0'))).join('')}</div>`;
  return `<div class="top"><img src="garuda.png" alt="ตราครุฑ"><h1>บันทึกข้อความ</h1><b>อค-01</b></div>
    ${line(k('ส่วนราชการ'), u('กลุ่มบริหารทั่วไป โรงเรียนบางพลีราษฎร์บำรุง'))}
    ${line(k('ที่'), u(r.no), k('วันที่'), u(dateOf(r.createdAt.slice(0, 10))))}
    ${line(k('เรื่อง'), u('ขอใช้อาคารสถานที่'))}<hr>
    ${line(k('เรียน'), 'ผู้อำนวยการโรงเรียนบางพลีราษฎร์บำรุง')}
    <div class="first">${line('ข้าพเจ้า', u(r.name, 'wide'), 'ตำแหน่ง', u(r.position))}</div>
    ${line('สังกัด', u(r.department, 'wide'), 'ติดต่อ', u(r.phone))}
    ${line('มีความประสงค์ขอใช้อาคารสถานที่ คือ', u(r.roomName + (r.place ? ' (' + r.place + ')' : '')))}
    ${line('มีวัตถุประสงค์การขอใช้เพื่อ', u(r.title.startsWith(r.kind) ? r.title : `${r.title} (${r.kind})`))}
    ${line('วันที่', u(dateOf(r.date)), 'ถึงวันที่', u(dateOf(r.date)))}
    ${line('ระหว่างเวลา', u(hm(r.startTime) + ' น.'), 'ถึง', u(hm(r.endTime) + ' น.'))}
    ${line('โดยมีผู้เข้าใช้อาคารสถานที่ จำนวน', u(r.people, 'cnt'), 'คน และขอความอนุเคราะห์ใช้อุปกรณ์ ดังนี้')}
    <div class="grid2">${list(1, 'โสตทัศนูปกรณ์', av)}${list(2, 'วัสดุอุปกรณ์', things)}</div>
    <p>ในการขอใช้อาคารสถานที่ครั้งนี้ ข้าพเจ้าสัญญาจะรับผิดชอบและปฏิบัติตามระเบียบ<span class="w">โรงเรียนบางพลีราษฎร์บำรุง</span> <span class="w">ว่าด้วยการใช้</span>อาคารสถานที่ของสถานศึกษา พ.ศ. 2567 อย่างเคร่งครัด</p>
    <p>จึงเรียนมาเพื่อโปรดพิจารณา</p>
    ${sign(r.name, '', '', 'ผู้ขอใช้อาคารสถานที่')}
    <div class="ops">${opinions(r)}</div>
    <div class="foot"><div>${r.approved ? '' : `<b>${r.status.startsWith('รอ') ? 'พิมพ์ก่อนอนุมัติครบ ' : ''}(สถานะ: ${esc(r.status)})</b><br>`}${byStaff ? '' : 'หมายเหตุ หากต้องการเอกสารฉบับจริง<span class="w">ให้ติดต่องานอาคารสถานที่ กลุ่มบริหารทั่วไป</span>'}</div>
      <div class="code"><span>รหัสบันทึกข้อความ<br><b>${esc(r.no)}</b><br>เจ้าหน้าที่สแกนเพื่อเปิดคำขอ</span><div class="qr">${qr(r.no)}</div></div></div>`;
}

$('#print').onclick = () => print();
call('getDocument', link.get('no'), link.get('k')).then((r) => {
  document.title = 'บันทึกข้อความ ' + r.no.replace(/\//g, '-');
  $('#msg').innerHTML = '';
  $('#a4').hidden = false;
  const a4 = show('#a4', paper(r));
  const plan = r.layout ? `<div class="page2"><h1>ผัง${esc(r.roomName)}</h1><p>${esc(r.no)} · ${dateOf(r.date)} ${span(r)} น. · ${r.layout.seats} ที่นั่ง · ${planNeeds(r.layout)}</p>${planSvg(r.layout, true)}</div>` : '';
  // ข้อความยาวให้ลดขนาดตัวอักษรจนพอดีหนึ่งหน้า A4 ต้องรอฟอนต์มาก่อนจึงวัดได้
  Promise.all([400, 700].map((w) => document.fonts.load(w + " 16pt 'TH Sarabun New'", 'ก'))).catch(() => {}).then(() => {
    for (let size = 15.5; size >= 12 && a4.offsetHeight > A4_HEIGHT; size -= 0.5) a4.style.fontSize = size + 'pt';
    a4.insertAdjacentHTML('beforeend', plan);
    $$('[data-css]', a4).forEach((x) => { x.style.cssText = x.dataset.css; });
  });
}, (e) => show('#msg', note('no', esc(e.message))));
