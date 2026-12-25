// อีเมลทั้งหมดส่งด้วย MailApp จากบัญชีที่ deploy ระบบ

const SITE_URL = 'https://gmbp.github.io/RoomBPBK/';
const SENDER = 'ระบบจองห้องโรงเรียน';

function esc_(s) { return String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'); }

function thaiDate_(iso) {
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const [y, m, d] = iso.split('-').map(Number);
  return d + ' ' + months[m - 1] + ' ' + (y + 543);
}

/** ข้อความสถานะที่บอกด้วยว่ารอใคร เช่น รอหัวหน้างานโสตฯ หรือ รอรองผู้อำนวยการ */
function statusText_(r) {
  if (r.status === STATUS.CHECK) return 'รอเจ้าหน้าที่ตรวจ';
  if (r.status === STATUS.WAIT) return 'รอ' + waitingSteps_(r).map((s) => s.name).join('และ');
  return r.status;
}

/** คืนค่า true ถ้าส่งได้ ข้อมูลถูกบันทึกไปแล้วก่อนส่ง ดังนั้นอีเมลพลาดต้องไม่ทำให้การบันทึกล้ม */
function send_(to, subject, heading, rows, detail, note, link) {
  if (!to) return false;
  const text = [heading, ''].concat(rows.map((x) => x[0] + ': ' + x[1]), detail ? ['', detail] : [], link ? ['', link[0] + ': ' + link[1]] : [], ['', note]);
  const html = '<div style="font-family:\'Noto Sans Thai\',Tahoma,sans-serif;font-size:16px;color:#142339;max-width:560px">'
    + '<h2 style="font-size:20px;color:#0A2F6E">' + esc_(heading) + '</h2><table cellpadding="4">'
    + rows.map((x) => '<tr><td style="color:#475A78;vertical-align:top;white-space:nowrap">' + esc_(x[0]) + '</td><td>' + esc_(x[1]) + '</td></tr>').join('')
    + '</table>'
    + (detail ? '<p style="white-space:pre-line">' + esc_(detail) + '</p>' : '')
    + (link ? '<p><a style="color:#0E4BA6" href="' + esc_(link[1]) + '">' + esc_(link[0]) + '</a></p>' : '')
    + '<p style="color:#475A78;font-size:14px">' + esc_(note) + '</p></div>';
  try {
    MailApp.sendEmail({ to: to, subject: subject, body: text.join('\n'), htmlBody: html, name: SENDER });
    return true;
  } catch (e) {
    console.error('ส่งอีเมลไม่สำเร็จ: ' + e.message);
    return false;
  }
}

function requestRows_(r) {
  const rows = [['เลขที่', r.no], ['สถานะ', statusText_(r)], ['กิจกรรม', r.title], ['ห้อง', r.roomName],
    ['วันและเวลา', thaiDate_(r.date) + ' ' + r.startTime + '-' + r.endTime + ' น.'], ['ผู้เข้าร่วม', r.people + ' คน']];
  if ((r.items || []).length) rows.push(['อุปกรณ์', r.items.map((i) => i.name + ' ' + quantity_(i) + ' ' + i.unit).join(', ')]);
  if (r.screen) rows.push(['ภาพขึ้นจอ', r.screen + (r.screenFile ? '' : ' (ยังไม่ได้แนบภาพ)')]);
  if (r.reason) rows.push(['เหตุผล', r.reason]);
  return rows;
}

function mailRequester_(r, subject, heading, detail) {
  return send_(r.email, subject + ' เลขที่ ' + r.no, heading, requestRows_(r), detail,
    'หากข้อมูลไม่ถูกต้องหรือต้องการยกเลิก กรุณาติดต่อเจ้าหน้าที่งานอาคารสถานที่ ดูสถานะได้ที่ ' + SITE_URL,
    r.status === STATUS.APPROVED ? ['เปิดบันทึกข้อความ อค-01 (พิมพ์หรือบันทึกเป็น PDF ได้)', SITE_URL + 'doc.html#no=' + encodeURIComponent(r.no) + '&k=' + docKey_(r)] : null);
}

/** อีเมลเจ้าหน้าที่ที่ดูแลส่วนใดส่วนหนึ่งในรายการนี้ */
function staffEmails_(sections) {
  return read_('staff').filter((x) => sections.some((k) => worksOn_(x, k))).map((x) => x.email).join(',');
}
const staffLink_ = (r) => ['เปิดคำขอนี้', SITE_URL + 'staff.html#no=' + encodeURIComponent(r.no)];
/** แจ้งเจ้าหน้าที่ผู้ตรวจ และผู้ดูแลงานโสตฯ เมื่อคำขอใช้งานโสตฯ */
function mailStaff_(r, subject, heading, detail) {
  const sections = Object.keys(r.sections);
  return send_(staffEmails_(sections), subject + ' เลขที่ ' + r.no, heading,
    [['ผู้ขอ', r.name + ' (' + r.department + ')'], ['งานที่เกี่ยวข้อง', sections.map((k) => SECTION[k]).join(' และ ')]].concat(requestRows_(r)), detail,
    'อีเมลนี้ส่งถึงเจ้าหน้าที่ที่ดูแลงานในคำขอนี้', staffLink_(r));
}

/** แจ้งผู้อนุมัติขั้นถัดไป เฉพาะขั้นที่ใส่อีเมลไว้ในหน้าตั้งค่า */
function mailApprover_(r) {
  if (r.status !== STATUS.WAIT) return;
  const rows = approvers_();
  waitingSteps_(r).forEach((step) => {
    const row = rows.find((x) => x.id === step.id);
    if (row && row.email) send_(row.email, 'คำขอใช้ห้องรอพิจารณา เลขที่ ' + r.no, 'มีคำขอใช้ห้องรอ' + step.name + 'พิจารณา', [['ผู้ขอ', r.name + ' (' + r.department + ')']].concat(requestRows_(r)), '',
      'เจ้าหน้าที่จะนำคำขอเสนอและบันทึกผลในระบบ ท่านไม่ต้องเข้าสู่ระบบ');
  });
}

/** ทำงานเองทุกวันราว 15.00 น. แจ้งงานของวันพรุ่งนี้ให้เจ้าหน้าที่และผู้ขอ (setup เป็นผู้ตั้งเวลา) */
function remindTomorrow() {
  const d = new Date(today_() + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  const tomorrow = d.toISOString().slice(0, 10);
  const jobs = read_('requests').filter((r) => r.status === STATUS.APPROVED && r.date === tomorrow).sort((a, b) => (a.startTime < b.startTime ? -1 : 1));
  // ผู้ตรวจได้งานทุกส่วนในฉบับเดียว ผู้ดูแลโสตฯ ได้เฉพาะงานโสตฯ
  [CHECKERS, [ROLE.AV]].forEach((roles) => {
    const own = Object.keys(SECTION).filter((k) => worksOn_({ role: roles[0] }, k));
    const mine = jobs.filter((r) => own.some((k) => r.sections[k]));
    if (!mine.length) return;
    send_(read_('staff').filter((x) => roles.indexOf(x.role) >= 0).map((x) => x.email).join(','), 'งานเตรียมห้องวันที่ ' + thaiDate_(tomorrow), 'พรุ่งนี้มีงาน' + (own.length > 1 ? '' : SECTION[own[0]]) + ' ' + mine.length + ' รายการ',
      mine.map((r) => [r.startTime + '-' + r.endTime, r.roomName + ' · ' + r.title + ' (' + r.no + ')'
        + r.items.filter((i) => own.indexOf(i.section) >= 0).map((i) => ' · ' + i.name + ' ' + quantity_(i)).join('')
        + (r.screen ? ' · ' + r.screen + (r.screenFile ? '' : ' ยังไม่มีภาพ') : '')]), '',
      'บันทึกว่าเตรียมแล้วได้ที่ ' + SITE_URL + 'staff.html');
  });
  jobs.forEach((r) => mailRequester_(r, 'พรุ่งนี้ท่านจองห้องไว้', 'พรุ่งนี้ท่านจองห้องไว้', r.screen && !r.screenFile ? 'ท่านยังไม่ได้แนบภาพป้ายขึ้นจอ กรุณาส่งให้งานโสตฯ' : ''));
}
