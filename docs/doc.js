// ใบอนุญาตใช้ห้อง ขนาด A4 เปิดจากลิงก์ doc.html#no=เลขที่&k=กุญแจ (อยู่หลัง # จึงไม่ถูกส่งไปที่เว็บอื่น)
const link = new URLSearchParams(location.hash.slice(1));
const u = (text, cls = '') => `<span class="u ${cls}">${esc(text)}</span>`;
const line = (...list) => '<div class="ln">' + list.map((p) => (p.startsWith('<') ? p : `<span class="w">${p}</span>`)).join('') + '</div>';
const sign = (label, name, title, at) => `<div class="sg"><div class="ln"><span class="w">ลงชื่อ</span><span class="s"></span><span class="w">${label}</span></div><div>(${name ? esc(name) : '.'.repeat(44)})</div><div>${esc(title)}</div>${at ? `<div class="sm">${dayLong(at.slice(0, 10))}</div>` : ''}</div>`;
const box = (on, text) => `<span class="box2${on ? ' x' : ''}"></span>${text}`;

function paper(r) {
  const items = r.items.map((i) => `${i.name} ${i.given === undefined ? i.qty : i.given} ${i.unit}`).join(', ');
  const checks = Object.keys(SECTION).filter((k) => r.sections[k]).map((k) => {
    const s = r.sections[k];
    return `<div>${box(s.state === 'ok', SECTION[k] + ' ' + { ok: 'ตรวจแล้ว จัดให้ได้', no: 'จัดให้ไม่ได้', wait: 'ยังไม่ได้ตรวจ' }[s.state])}${s.at ? ` <span class="sm">${stamp(s.at)}</span>` : ''}${s.note ? `<div class="in">หมายเหตุ ${esc(s.note)}</div>` : ''}</div>`;
  }).join('');
  return `<div class="top"><img src="garuda.png" alt="ตราครุฑ"><h1>ใบอนุญาตใช้ห้อง</h1><b>${esc(r.no)}</b></div>
    ${line('<b class="w">ส่วนราชการ</b>', u('กลุ่มบริหารทั่วไป โรงเรียนบางพลีราษฎร์บำรุง'))}${line('<b class="w">วันที่ขอ</b>', u(dayLong(r.createdAt.slice(0, 10))))}<hr>
    ${line('ข้าพเจ้า', u(r.name), 'ตำแหน่ง', u(r.position))}${line('สังกัด', u(r.department, 'wide'), 'ติดต่อ', u(r.phone))}
    ${line('ขออนุญาตใช้', u(r.roomName + (r.place ? ' (' + r.place + ')' : '')))}${line('เพื่อ', u(r.kind + ': ' + r.title))}
    ${line('วันที่ใช้', u(dayLong(r.date), 'wide'), 'เวลา', u(span(r) + ' น.'))}${line('ผู้เข้าร่วม', u(r.people), 'คน', 'จัดห้องแบบ', u((r.setup || '-') + (r.layout ? ` ${r.layout.seats} ที่นั่ง` : ''), 'wide'))}
    ${line('อุปกรณ์', u(items || 'ไม่ได้ขอเพิ่ม'))}${r.screen ? line('ภาพขึ้นจอ', u(r.screen + ' ' + r.screenAt)) : ''}${r.detail ? line('รายละเอียด', u(r.detail)) : ''}
    ${sign('ผู้ขอใช้ห้อง', r.name, '', '')}
    <div class="part2"><b>1. เจ้าหน้าที่ตรวจสอบ</b><div class="in">${checks}</div></div>
    ${r.steps.map((s, i) => `<div class="opg"><div><b>${i + 2}. ${esc(s.name)}</b><div class="in">${box(s.state === 'ok', 'อนุมัติ')} &nbsp; ${box(s.state === 'no', 'ไม่อนุมัติ')}${s.note ? `<br>${esc(s.note)}` : ''}</div></div>${sign('', s.person, s.name, s.at)}</div>`).join('')}
    <p class="sm foot">${r.approved ? 'ผลการอนุมัติบันทึกในระบบจองห้องแล้ว' : `<b>ยังใช้แทนใบอนุญาตไม่ได้ สถานะตอนนี้: ${esc(r.status)}</b>`}</p>`;
}

$('#print').onclick = () => print();
call('getDocument', link.get('no'), link.get('k')).then((r) => {
  document.title = (r.approved ? 'ใบอนุญาตใช้ห้อง ' : 'คำขอใช้ห้อง ') + r.no.replace('/', '-');
  $('#msg').innerHTML = '';
  $('#a4').hidden = false;
  show('#a4', paper(r) + (r.layout ? `<div class="page2"><h1>ผัง${esc(r.roomName)}</h1><p>${esc(r.no)} · ${dayLong(r.date)} ${span(r)} น. · ${r.layout.seats} ที่นั่ง · ${planNeeds(r.layout)}</p>${planSvg(r.layout)}</div>` : ''));
}, (e) => show('#msg', note('no', esc(e.message))));
