// รายงานการใช้ห้อง รายงานงานโสตฯ และภาพรวมของผู้บริหาร

const REPORT = { kind: '', period: '', type: '', department: '' };
const inPeriod = (r, p) => r.date.startsWith(p); // p = '2026-12' หรือ '2026'
const periodName = (p) => (p.length === 4 ? 'ปี พ.ศ. ' + (Number(p) + 543) : monthName(p));
const result = (r) => (r.status === 'อนุมัติแล้ว' ? 'ok' : isWaiting(r) ? 'wait' : r.status === 'ไม่อนุมัติ' ? 'no' : 'off');
const percent = (a, b) => (b ? Math.min(100, Math.round(a / b * 100)) : 0);

/** วันจันทร์ถึงศุกร์ในช่วง ไม่นับวันที่ปิดทุกห้อง และไม่นับวันที่ยังมาไม่ถึงของเดือนนี้ */
function workdays(p) {
  const months = p.length === 4 ? Array.from({ length: 12 }, (_, i) => p + '-' + String(i + 1).padStart(2, '0')) : [p];
  const days = months.flatMap((m) => Array.from({ length: daysIn(m) }, (_, i) => m + '-' + String(i + 1).padStart(2, '0')));
  const past = p > today().slice(0, p.length) ? days : days.filter((d) => d <= today());
  return past.filter((d) => ![0, 6].includes(weekday(d)) && !S.closures.some((c) => c.roomId === '*' && !c.startTime && c.startDate <= d && c.endDate >= d));
}
const hbars = (rows, unit = '') => { const max = Math.max(1, ...rows.map((r) => r[1])); return rows.length ? `<div class="stack tight">${rows.map(([t, n]) => `<div class="hbar"><span>${esc(t)}</span><i><i data-css="width:${n / (unit === '%' ? 100 : max) * 100}%"></i></i><b>${n}${unit}</b></div>`).join('')}</div>` : empty('ยังไม่มีข้อมูลในช่วงนี้'); };
function monthBars(rows, period) {
  const last = period.length === 4 ? (period === today().slice(0, 4) ? today().slice(0, 7) : period + '-12') : period;
  const list = Array.from({ length: 6 }, (_, i) => addMonths(last, i - 5)).map((m) => [m, rows.filter((r) => inPeriod(r, m)).length]);
  const max = Math.max(1, ...list.map((x) => x[1]));
  return `<div class="vbars" role="img" aria-label="${list.map(([m, n]) => monthName(m) + ' ' + n).join(', ')}">${list.map(([m, n]) => `<div class="${m === last ? 'on' : ''}">${n}<i data-css="height:${n / max * 82}%"></i></div>`).join('')}</div><div class="vlabels" aria-hidden="true">${list.map(([m]) => `<span>${MONTHS_SHORT[Number(m.slice(5)) - 1]}</span>`).join('')}</div>`;
}
function resultBar(rows, labels) {
  const n = labels.map(([, , test]) => rows.filter(test).length);
  return `<div class="meter tall" aria-hidden="true">${labels.map(([k], i) => (n[i] ? `<i class="${{ ok: 'a', wait: 'w', no: 'c', off: 'g' }[k]}" data-css="flex:${n[i]}"></i>` : '')).join('')}</div><div class="row">${labels.map(([k, t], i) => pill(k, t + ' ' + n[i])).join('')}</div>`;
}
const RESULTS = [['ok', 'อนุมัติแล้ว', (r) => result(r) === 'ok'], ['wait', 'รออนุมัติ', (r) => result(r) === 'wait'], ['no', 'ไม่อนุมัติ', (r) => result(r) === 'no'], ['off', 'ยกเลิก', (r) => result(r) === 'off']];
const usedDays = (rows, roomId) => new Set(rows.filter((r) => r.roomId === roomId && result(r) === 'ok').map((r) => r.date)).size;
function byDepartment(rows) {
  const n = {};
  rows.forEach((r) => { n[r.department] = (n[r.department] || 0) + 1; });
  const list = Object.entries(n).sort((a, b) => b[1] - a[1]).map(([d, x]) => [d.replace('กลุ่มสาระฯ ', ''), x]);
  return list.length > 6 ? [...list.slice(0, 5), ['หน่วยงานอื่น', list.slice(5).reduce((s, x) => s + x[1], 0)]] : list;
}
function heat(rows) {
  const ok = rows.filter((r) => result(r) === 'ok');
  const days = [1, 2, 3, 4, 5, 6, 0].filter((d) => (d && d < 6) || ok.some((r) => weekday(r.date) === d));
  const hours = Array.from({ length: 10 }, (_, i) => 8 + i);
  const n = (d, h) => { const t = String(h).padStart(2, '0'); return ok.filter((r) => weekday(r.date) === d && r.startTime < t + ':59' && r.endTime > t + ':00').length; };
  const max = Math.max(1, ...days.flatMap((d) => hours.map((h) => n(d, h))));
  return `<div class="heat"><span></span>${hours.map((h) => `<span>${String(h).padStart(2, '0')}</span>`).join('')}${days.map((d) => `<b>${DAYS_SHORT[d]}</b>${hours.map((h) => { const x = n(d, h); return `<span class="h${x ? Math.ceil(x / max * 5) : 0}">${x}</span>`; }).join('')}`).join('')}</div>`;
}
const table = (heads, rows, foot) => `<div class="scroll"><table class="nums"><thead><tr>${heads.map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td class="r">${c}</td>` : `<td><b>${esc(c)}</b></td>`)).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map((c, i) => `<td class="${i ? 'r' : ''}">${c}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;

function drawReports() {
  const box = $('#reports');
  const kinds = isAv() ? ['av'] : !S.can.av && !isViewer() ? ['rooms'] : ['rooms', 'av'];
  if (!kinds.includes(REPORT.kind)) REPORT.kind = kinds[0];
  const av = REPORT.kind === 'av';
  if (!REPORT.period) REPORT.period = today().slice(0, 7);
  const months = [...new Set([today().slice(0, 7), ...S.requests.map((r) => r.date.slice(0, 7))])].sort().reverse();
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const departments = [...new Set(S.requests.map((r) => r.department))].sort();
  const base = S.requests.filter((r) => (!REPORT.department || r.department === REPORT.department) && (av ? r.sections.av : true) && (!REPORT.type || (av ? r.items.some((i) => (S.items.find((x) => x.id === i.id) || {}).category === REPORT.type) : (S.rooms.find((x) => x.id === r.roomId) || {}).type === REPORT.type)));
  const rows = base.filter((r) => inPeriod(r, REPORT.period));
  const types = av ? [...new Set(S.items.filter((i) => i.section === 'av').map((i) => i.category))] : known(ROOM_TYPES, S.rooms.map((r) => r.type));
  show(box, `<div class="split"><h1>${av ? 'รายงานงานโสตฯ' : 'รายงานการใช้ห้อง'}</h1>${kinds.length > 1 ? `<div class="seg noprint" role="group" aria-label="รายงาน">${[['rooms', 'การใช้ห้อง'], ['av', 'งานโสตฯ']].map(([k, t]) => `<button type="button" data-kind="${k}" class="${REPORT.kind === k ? 'on' : ''}" aria-pressed="${REPORT.kind === k}">${t}</button>`).join('')}</div>` : ''}</div>
    <div class="card noprint"><div class="fields">${field('ช่วงเวลา', select('period', [...months.map((m) => [m, monthName(m)]), ...years.map((y) => [y, 'ทั้งปี พ.ศ. ' + (Number(y) + 543)])], REPORT.period), 'f3')}${field(av ? 'หมวดอุปกรณ์' : 'ประเภทห้อง', select('type', [['', av ? 'ทุกหมวด' : 'ทุกประเภท'], ...types], REPORT.type), 'f2')}${field('สังกัดผู้ขอ', select('department', [['', 'ทุกสังกัด'], ...departments], REPORT.department), 'f3')}
      <div class="row f4 grow"><button type="button" class="btn grow" data-out="print">${icon('get')}พิมพ์หรือ PDF</button><button type="button" class="btn grow" data-out="csv">${icon('get')}ส่งออก CSV</button></div></div></div>
    <p class="printonly">${esc(periodName(REPORT.period))} · ${esc(REPORT.type || 'ทุกประเภท')} · ${esc(REPORT.department || 'ทุกสังกัด')} · พิมพ์เมื่อ ${stamp(thaiNow())}</p>${av ? avReport(rows, base) : roomReport(rows, base)}`);
  box.onchange = (e) => { if (e.target.name in REPORT) { REPORT[e.target.name] = e.target.value; drawReports(); $(`[name=${e.target.name}]`, box).focus(); } };
  box.onclick = (e) => {
    const b = e.target.closest('[data-kind],[data-out]');
    if (!b) return;
    if (b.dataset.kind) { Object.assign(REPORT, { kind: b.dataset.kind, type: '' }); drawReports(); } else if (b.dataset.out === 'print') print(); else saveCsv(rows, av);
  };
}
function roomReport(rows, base) {
  const days = workdays(REPORT.period).length;
  const rooms = S.rooms.filter((r) => !REPORT.type || r.type === REPORT.type);
  const n = (room, k) => rows.filter((r) => r.roomId === room.id && result(r) === k).length;
  const list = rooms.map((room) => { const d = usedDays(rows, room.id); return [room.name, n(room, 'ok'), d, percent(d, days) + '%', n(room, 'wait'), n(room, 'no')]; });
  const sum = (i) => list.reduce((s, r) => s + r[i], 0);
  return `<div class="two even"><div class="stack"><div class="card"><h2>สรุปรายห้อง ${esc(periodName(REPORT.period))}</h2><p class="mut">อัตราการใช้ = วันที่ใช้ห้อง ÷ ${days} วันทำการ${REPORT.period === today().slice(0, REPORT.period.length) ? 'ถึงวันนี้' : ''}</p>${table(['ห้อง', 'อนุมัติ (ครั้ง)', 'วันที่ใช้', 'อัตราการใช้', 'รอผล', 'ไม่อนุมัติ'], list, ['รวม', sum(1), sum(2), percent(sum(2), days * rooms.length) + '%', sum(4), sum(5)])}</div>
    <div class="card"><h2>จำนวนคำขอรายเดือน</h2>${monthBars(base, REPORT.period)}</div></div>
    <div class="stack"><div class="card"><h2>ผลคำขอ ${rows.length} รายการ</h2>${resultBar(rows, RESULTS)}</div><div class="card"><h2>ช่วงเวลาที่ใช้ห้องมาก</h2><p class="mut">จำนวนครั้งที่มีการใช้ห้องในแต่ละชั่วโมง</p>${heat(rows)}</div><div class="card"><h2>แยกตามสังกัด</h2>${hbars(byDepartment(rows))}</div></div></div>`;
}
function avReport(rows, base) {
  const items = S.items.filter((i) => i.section === 'av' && (!REPORT.type || i.category === REPORT.type));
  const mine = (r) => r.items.filter((i) => i.section === 'av');
  const served = rows.filter((r) => r.sections.av.state === 'ok' && r.status !== 'ยกเลิก');
  const full = (r) => mine(r).every((i) => quantity(i) >= i.qty);
  const screens = served.filter((r) => r.screen);
  const c = items.map((i) => [i, counts(i)]);
  const sum = (k) => c.reduce((n, x) => n + x[1][k], 0);
  const good = (x) => percent(x.total - x.broken, x.total) + '%';
  const labels = [['ok', 'จัดให้ครบ', (r) => r.sections.av.state === 'ok' && r.status !== 'ยกเลิก' && full(r)], ['wait', 'จัดได้บางส่วน', (r) => r.sections.av.state === 'ok' && r.status !== 'ยกเลิก' && !full(r)], ['no', 'จัดให้ไม่ได้', (r) => r.sections.av.state === 'no'], ['off', 'ยังไม่ตรวจหรือยกเลิก', (r) => r.sections.av.state === 'wait' || (r.status === 'ยกเลิก' && r.sections.av.state === 'ok')]];
  return `<div class="kpis plain">${kpi(served.length, 'คำขอที่ให้บริการ', 'จาก ' + rows.length + ' คำขอ', 'inbox')}${kpi(percent(served.filter(full).length, served.length) + '%', 'จัดให้ครบตามที่ขอ', served.filter(full).length + ' จาก ' + served.length + ' คำขอ', 'ok')}${kpi(screens.length, 'งานที่ขึ้นภาพบนจอ', 'จอ LED ' + screens.filter((r) => r.screen === 'จอ LED').length + ' · โปรเจกเตอร์ ' + screens.filter((r) => r.screen !== 'จอ LED').length, 'screen')}${kpi(percent(sum('total') - sum('broken'), sum('total')) + '%', 'อุปกรณ์ใช้งานได้', (sum('total') - sum('broken')) + ' จาก ' + sum('total') + ' ชิ้น', 'mic')}</div>
    <div class="two even"><div class="stack"><div class="card"><h2>ความพร้อมใช้งานตอนนี้</h2><p class="mut">ใช้งานได้ = ทั้งหมดที่ไม่ได้ซ่อมหรือชำรุด</p>${table(['อุปกรณ์', 'ทั้งหมด', 'พร้อมใช้', 'ใช้อยู่', 'ซ่อมหรือชำรุด', 'ใช้งานได้'], c.map(([i, x]) => [i.name, x.total, x.ready, x.used, x.broken, good(x)]), ['รวม', sum('total'), sum('ready'), sum('used'), sum('broken'), good({ total: sum('total'), broken: sum('broken') })])}</div><div class="card"><h2>จำนวนคำขอรายเดือน</h2>${monthBars(base, REPORT.period)}</div></div>
    <div class="stack"><div class="card"><h2>ผลการให้บริการ ${rows.length} คำขอ</h2>${resultBar(rows, labels)}</div><div class="card"><h2>จำนวนครั้งที่ให้บริการแต่ละอุปกรณ์</h2>${hbars(items.map((i) => [i.name, served.filter((r) => r.items.some((x) => x.id === i.id && quantity(x))).length]).sort((a, b) => b[1] - a[1]))}</div>
      <div class="card"><h2>ความพร้อมแยกตามอุปกรณ์</h2>${STOCK_KEY}${c.map(([i, x]) => `<div><div class="split"><b>${esc(i.name)}</b><span class="mut">พร้อม ${x.ready} จาก ${x.total} ${esc(i.unit)}</span></div>${meter(x)}</div>`).join('')}</div></div></div>`;
}
function saveCsv(rows, av) {
  // ข้อความที่ขึ้นต้นด้วยเครื่องหมายสูตร Excel จะรันเป็นสูตร จึงใส่ ' นำหน้า
  const cell = (v) => { const s = String(v === undefined || v === null ? '' : v); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
  const heads = ['เลขที่', 'วันที่ใช้', 'เริ่ม', 'สิ้นสุด', 'ห้อง', 'กิจกรรม', 'ประเภท', 'ผู้ขอ', 'สังกัด', 'ผู้เข้าร่วม', 'สถานะ', 'อุปกรณ์', ...(av ? ['ผลตรวจโสตฯ', 'ภาพขึ้นจอ'] : [])];
  const lines = rows.map((r) => [r.no, r.date, r.startTime, r.endTime, r.roomName, r.title, r.kind, r.name, r.department, r.people, r.status, r.items.filter((i) => !av || i.section === 'av').map((i) => `${i.name} ขอ ${i.qty} จัดให้ ${quantity(i)}`).join('; '), ...(av ? [{ ok: 'จัดให้ได้', no: 'จัดให้ไม่ได้', wait: 'ยังไม่ตรวจ' }[r.sections.av.state], r.screen] : [])]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [heads, ...lines].map((l) => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = (av ? 'รายงานโสตฯ ' : 'รายงานใช้ห้อง ') + periodName(REPORT.period) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------- ภาพรวมของผู้บริหาร ----------
function drawExec() {
  const month = today().slice(0, 7);
  const rows = S.requests.filter((r) => inPeriod(r, month) && r.status !== 'ยกเลิก');
  const before = S.requests.filter((r) => inPeriod(r, addMonths(month, -1)) && r.status !== 'ยกเลิก').length;
  const days = workdays(month).length;
  const rate = S.rooms.map((r) => [r.name, percent(usedDays(rows, r.id), days)]);
  const waiting = waitingList();
  // เวลาตั้งแต่ส่งคำขอจนผู้อนุมัติคนสุดท้ายเห็นชอบ
  const took = rows.filter((r) => result(r) === 'ok' && r.steps.length).map((r) => (new Date(r.steps.map((s) => s.at).sort().pop().replace(' ', 'T')) - new Date(r.createdAt.replace(' ', 'T'))) / 86400000);
  const board = busyBoard(today());
  show('#heroTitle', 'ภาพรวมการใช้ห้อง<br>' + monthName(month));
  $('#heroText').textContent = 'หน้านี้ดูอย่างเดียว ข้อมูล ' + stamp(S.now);
  show('#heroGo', '');
  show('#kpis', kpi(rows.length, 'คำขอเดือนนี้', 'เดือนก่อน ' + before, 'cal') + kpi(percent(rate.reduce((s, x) => s + x[1], 0), rate.length * 100) + '%', 'อัตราการใช้ห้อง', 'เฉลี่ย ' + S.rooms.length + ' ห้อง', 'bars') + kpi(waiting.length, 'รออนุมัติ', 'ใช้ห้องวันนี้ ' + waiting.filter((r) => r.date === today()).length, 'clock')
    + kpi(took.length ? (took.reduce((a, b) => a + b, 0) / took.length).toFixed(1) : '–', 'วันต่อคำขอ', 'เวลาอนุมัติเฉลี่ย', 'ok'));
  show('#home', `<div class="two even"><div class="stack"><div class="card"><h2>จำนวนคำขอรายเดือน</h2>${monthBars(S.requests, month)}</div><div class="card"><h2>อัตราการใช้แต่ละห้อง</h2><p class="mut">วันที่ใช้ห้อง ÷ ${days} วันทำการถึงวันนี้</p>${hbars(rate.sort((a, b) => b[1] - a[1]), '%')}</div></div>
    <div class="stack"><div class="card"><h2>ห้องตอนนี้ ${hm(clock())} น.</h2><div class="cells">${S.rooms.map((r) => { const s = roomNow(board, r); return `<div>${esc(r.name)}${pill(s.kind, s.text)}</div>`; }).join('')}</div></div><div class="card"><h2>ผลคำขอเดือนนี้</h2>${resultBar(rows, RESULTS.slice(0, 3))}</div><div class="card"><h2>หน่วยงานที่ใช้ห้องมากที่สุด</h2>${hbars(byDepartment(rows))}</div></div></div>`);
}
