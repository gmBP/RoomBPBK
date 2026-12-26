// การแสดงคำขอและตารางห้อง ใช้ทั้งหน้าครูและหน้าเจ้าหน้าที่

const isOver = (r) => r.date + ' ' + r.endTime <= thaiNow();
const isLive = (r) => ['รอเจ้าหน้าที่', 'รออนุมัติ', 'อนุมัติแล้ว'].includes(r.status);
const isWaiting = (r) => r.status === 'รอเจ้าหน้าที่' || r.status === 'รออนุมัติ';
const waitingSections = (r) => Object.keys(SECTION).filter((k) => r.sections[k] && r.sections[k].state === 'wait');
/** ขั้นที่รออยู่ตอนนี้ หัวหน้างานสองส่วนรอพร้อมกันได้ */
function waitingSteps(r) {
  const first = r.steps.find((s) => s.state === 'wait');
  return first && first.section ? r.steps.filter((s) => s.section && s.state === 'wait') : first ? [first] : [];
}
const quantity = (i) => (i.given === undefined ? i.qty : i.given);

/** { kind, text } สีและข้อความของสถานะ บอกด้วยว่ารอใคร */
function statusOf(r) {
  if (r.status === 'รอเจ้าหน้าที่') return { kind: 'wait', text: 'รอเจ้าหน้าที่ตรวจ' };
  if (r.status === 'รออนุมัติ') { const w = waitingSteps(r); return { kind: 'wait', text: w.length > 1 ? 'รอหัวหน้างาน 2 ส่วน' : 'รอ' + w[0].name }; }
  if (r.status === 'อนุมัติแล้ว') return isOver(r) ? { kind: 'off', text: 'เสร็จสิ้น', done: true } : { kind: 'ok', text: 'อนุมัติแล้ว' };
  return { kind: 'no', text: r.status };
}
const statusPill = (r) => { const s = statusOf(r); return s.done ? `<span class="pill off">${icon('ok')}เสร็จสิ้น</span>` : pill(s.kind, s.text); };

/** ทุกขั้นของคำขอ: 1 ส่งคำขอ, 2 เจ้าหน้าที่, 3 เป็นต้นไปตามขั้นอนุมัติ */
function stepsOf(r) {
  const checks = Object.values(r.sections);
  const last = checks.map((s) => s.at || '').sort().pop();
  const all = [{ short: 'ส่งคำขอ', name: 'ส่งคำขอ', state: 'ok', at: r.createdAt },
    { short: 'เจ้าหน้าที่', name: 'เจ้าหน้าที่ตรวจสอบ', state: checks.some((s) => s.state === 'no') ? 'no' : checks.some((s) => s.state === 'wait') ? 'wait' : 'ok', at: last },
    ...groupSteps(r.steps)];
  let stopped = r.status === 'ยกเลิก';
  let waiting = false;
  return all.map((s, i) => {
    const o = { short: s.short, name: s.name, at: s.at, step: s };
    if (s.state === 'ok') return { ...o, cls: 'done', text: i === 0 ? 'ส่งแล้ว' : i === all.length - 1 ? 'อนุมัติแล้ว' : 'ผ่านแล้ว' };
    if (s.state === 'no') { stopped = true; return { ...o, cls: 'no', text: 'ไม่อนุมัติ' }; }
    if (stopped || waiting) return { ...o, cls: 'todo', text: stopped ? '-' : 'ยังไม่ถึง', at: '' };
    waiting = true;
    return { ...o, cls: 'now', text: 'กำลังรอ', at: '' };
  });
}
const stepsHtml = (list) => `<ol class="steps">${list.map((s, i) => `<li class="${s.cls}${s.cls === 'done' || s.cls === 'now' && i ? ' reach' : ''}"><span class="dot">${i + 1}</span>${esc(s.short)}<em>${esc(s.text)}</em>${s.at ? `<small>${dayShort(s.at.slice(0, 10))}</small>` : ''}</li>`).join('')}</ol>`;
const headText = (r, s) => ({ wait: !isLive(r) ? 'ไม่ได้พิจารณา' : r.status === 'รออนุมัติ' ? 'กำลังรอ' : 'ยังไม่ถึง', ok: 'อนุมัติแล้ว', no: 'ไม่อนุมัติ' }[s.state]);
/** งานที่คำขอใช้ เมื่อถึงขั้นหัวหน้างานสองส่วนบอกผลของแต่ละคนแทน */
function sectionTags(r) {
  const heads = r.steps.filter((s) => s.section);
  if (heads.length > 1 && r.status !== 'รอเจ้าหน้าที่') return heads.map((s) => tag(s.section, s.name + ' · ' + headText(r, s))).join(' ');
  return Object.keys(SECTION).filter((k) => r.sections[k]).map((k) => tag(k, 'งาน' + SECTION[k])).join(' ');
}
const showTags = (r) => isLive(r) && (waitingSections(r).length > 0 || waitingSteps(r).some((s) => s.section));

/** ชื่อผู้อนุมัติและผลของขั้นหนึ่ง */
function decided(r, s) {
  if (s.by) return `<p class="mut">${s.person ? esc(s.person) + ' · ' : ''}${esc(s.by)} บันทึกแทน · ${stamp(s.at)}</p>${s.note ? `<p>${esc(s.note)}</p>` : ''}`;
  return s.person && isLive(r) ? `<p>ผู้อนุมัติ ${esc(s.person)}</p>` : '';
}
/** ขั้นที่ 2 เจ้าหน้าที่คนเดียวตรวจทุกส่วน คำขอเก่าที่แต่ละส่วนตรวจคนละครั้งแสดงแยกกัน */
function checkLines(r) {
  const parts = Object.keys(SECTION).filter((k) => r.sections[k]).map((k) => ({ k, ...r.sections[k] }));
  const seen = [];
  parts.forEach((x) => { const same = seen.find((g) => g[0].by === x.by && g[0].at === x.at && g[0].state === x.state && g[0].note === x.note); if (same) same.push(x); else seen.push([x]); });
  return seen.map((g) => {
    const x = g[0];
    const extra = g.flatMap((y) => [y.owner && `ผู้ดูแลงาน${SECTION[y.k]} ${esc(y.owner)}`, y.ready && `เตรียมงาน${SECTION[y.k]}แล้ว ${stamp(y.ready)}`]).filter(Boolean);
    return `<p>${g.map((y) => tag(y.k, 'งาน' + SECTION[y.k])).join(' ')}${x.state === 'no' ? ' <b class="bad-text">จัดให้ไม่ได้</b>' : ''}</p>${x.person && (x.by || isLive(r)) ? `<p>ผู้ตรวจ ${esc(x.person)}</p>` : ''}${x.by ? `<p class="mut">${x.person === x.by ? '' : esc(x.by) + ' บันทึก · '}${stamp(x.at)}${extra.map((t) => '<br>' + t).join('')}</p>` : ''}${x.note ? `<p>${esc(x.note)}</p>` : ''}`;
  }).join('');
}

function timelineHtml(r) {
  return `<ol class="line">${stepsOf(r).map((s, i) => {
    let body = '';
    if (i === 0) body = `<p class="mut">${r.name ? esc(r.name) + ' · ' : ''}${stamp(r.createdAt)}</p><p>ออกเลขที่ ${esc(r.no)}</p>`;
    else if (i === 1) body = checkLines(r);
    else if (s.step.parts) body = s.step.parts.map((x) => `<p>${tag(x.section, x.name + ' · ' + headText(r, x))}</p>${decided(r, x)}`).join('');
    else body = decided(r, s.step);
    return `<li class="${s.cls}"><span class="dot">${i + 1}</span><b>${esc(s.name)}</b><em>${esc(s.text)}</em>${body}</li>`;
  }).join('')}</ol>`;
}

/** การ์ดคำขอแบบย่อ actions = HTML ของปุ่มด้านล่าง */
function requestCard(r, who, actions = '') {
  return `<article class="req"><div class="split"><h3><button type="button" class="titlelink" data-open="${esc(r.no)}">${esc(r.title)}</button></h3>${statusPill(r)}</div>
    <p class="mut">${esc(r.no)}${who && r.name ? ' · ' + esc(r.name) : ''}<br>${esc(r.roomName)} · ${r.date === today() ? 'วันนี้' : dayFull(r.date)} ${span(r)} น.</p>
    ${stepsHtml(stepsOf(r))}${showTags(r) ? `<div class="row">${sectionTags(r)}</div>` : ''}${r.reason ? `<p class="bad-text">เหตุผล: ${esc(r.reason)}</p>` : ''}${actions}</article>`;
}

/** ตารางคำขอบนคอม การ์ดบนมือถือ action(r) = ปุ่มท้ายแถว */
function requestTable(rows, who, action) {
  if (!rows.length) return empty('ไม่มีคำขอที่ตรงกับที่เลือก');
  return `<div class="only-d scroll"><table class="reqs"><thead><tr><th>เลขที่</th><th>${who ? 'กิจกรรมและผู้ขอ' : 'กิจกรรม'}</th><th>ห้อง</th><th>วันและเวลา</th><th>สถานะและลำดับอนุมัติ</th><th><span class="vh">เปิด</span></th></tr></thead><tbody>${rows.map((r) => `<tr>
    <td><b>${esc(r.no)}</b></td><td><button type="button" class="titlelink" data-open="${esc(r.no)}">${esc(r.title)}</button>${who ? `<br><span class="mut">${esc(r.name)}</span>` : ''}${r.reason ? `<br><span class="bad-text">เหตุผล: ${esc(r.reason)}</span>` : ''}</td>
    <td>${esc(r.roomName)}</td><td>${r.date === today() ? '<b class="bad-text">วันนี้</b>' : dayFull(r.date)}<br>${span(r)} น.</td>
    <td><div class="stack">${`<div>${statusPill(r)}</div>`}${stepsHtml(stepsOf(r))}${showTags(r) ? `<div class="row">${sectionTags(r)}</div>` : ''}</div></td><td>${action(r)}</td></tr>`).join('')}</tbody></table></div>
    <div class="only-m stack">${rows.map((r) => requestCard(r, who, action(r))).join('')}</div>`;
}

const fileButton = (which, name) => `<button type="button" class="titlelink" data-file="${which}">${esc(name)}</button>`;
/** รายละเอียดคำขอ canOpen = เปิดไฟล์แนบได้หรือไม่ */
function infoHtml(r, room, canOpen) {
  const file = (which, name) => (canOpen ? fileButton(which, name) : esc(name));
  const rows = [['เลขที่', esc(r.no)], ['ห้อง', esc(r.roomName) + (room && room.building ? ` (${esc([room.building, room.floor].filter(Boolean).join(' '))})` : '')], ['วันที่', dayLong(r.date)], ['เวลา', span(r) + ' น.'], ['ผู้เข้าร่วม', r.people + ' คน'],
    ['ประเภท', esc(r.kind)], ['จัดห้อง', esc(r.setup || '-') + (r.layout ? ` ${r.layout.seats} ที่นั่ง · <button type="button" class="titlelink" data-plan>ดูผัง</button>` : '')]];
  if (r.name) rows.push(['ผู้ขอ', esc(r.name)], ['สังกัด', esc(r.department)]);
  if (r.phone) rows.push(['โทร', `<a href="tel:${esc(r.phone.replace(/[^\d+]/g, ''))}">${esc(r.phone)}</a>`]);
  if (r.bookedBy) rows.push(['จองโดย', esc(r.bookedBy)]);
  if (r.detail) rows.push(['รายละเอียด', esc(r.detail)]);
  if (r.screen) rows.push(['ภาพขึ้นจอ', esc(r.screen) + (r.screenAt ? ' · ' + esc(r.screenAt) : '') + ' · ' + (r.screenFile ? file('screen', r.screenFile) : '<b class="bad-text">ยังไม่ได้แนบภาพ</b>')]);
  if (r.files.length) rows.push(['ไฟล์แนบ', r.files.map((f, i) => file(i, f)).join('<br>')]);
  if (r.reason) rows.push(['เหตุผล', `<b class="bad-text">${esc(r.reason)}</b>`]);
  return `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
}
function gearHtml(r) {
  if (!r.items.length) return '<p class="mut">ไม่ได้ขออุปกรณ์เพิ่ม</p>';
  return Object.keys(SECTION).filter((k) => r.items.some((i) => i.section === k)).map((k) => `<div>${tag(k, SECTION[k])}</div><ul class="list">${r.items.filter((i) => i.section === k).map((i) => {
    const s = r.sections[k] || {};
    return `<li><span>${esc(i.name)} ${i.qty} ${esc(i.unit)}</span>${s.state !== 'ok' ? pill(isLive(r) ? 'wait' : 'off', isLive(r) ? 'รอตรวจ' : 'ไม่ได้จัด') : quantity(i) < i.qty ? pill('wait', 'จัดได้ ' + quantity(i)) : pill('ok', 'จัดได้')}</li>`;
  }).join('')}</ul>`).join('');
}
function openPlan(r) {
  const box = document.createElement('dialog');
  box.className = 'wide';
  show(box, `<div class="stack"><div class="split"><div><h2>ผัง${esc(r.roomName)}</h2><p class="mut">${r.layout.seats} ที่นั่ง · ${planNeeds(r.layout)}</p></div><button class="btn main" data-close>ปิด</button></div>${planSvg(r.layout)}</div>`);
  document.body.append(box);
  $('[data-close]', box).onclick = () => box.close();
  box.onclose = () => box.remove();
  box.showModal();
}

// ---------- ห้องว่างหรือไม่ ----------
const overlap = (a, b) => a.date === b.date && a.startTime < b.endTime && b.startTime < a.endTime;
const closureOn = (closures, roomId, slot) => closures.find((c) => (c.roomId === roomId || c.roomId === '*') && c.startDate <= slot.date && c.endDate >= slot.date
  && (!c.startTime || (c.startTime < slot.endTime && slot.startTime < c.endTime)));

/** สถานะห้องในช่วงเวลาที่เลือก { ok, kind, text } */
function roomFor(board, room, slot, people) {
  if (room.active === 'ปิด') return { kind: 'off', text: 'ปิดรับจอง' };
  if (slot.startTime < room.openFrom || slot.endTime > room.openTo) return { kind: 'off', text: 'เปิด ' + hm(room.openFrom) + '–' + hm(room.openTo) };
  const off = closureOn(board.closures, room.id, slot);
  if (off) return { kind: 'off', text: 'ปิดใช้งาน: ' + off.reason };
  const hit = board.bookings.find((b) => b.roomId === room.id && overlap(b, slot));
  if (hit) return { kind: 'off', text: 'ไม่ว่าง ' + span(hit) };
  if (people > room.seats) return { kind: 'off', text: 'ที่นั่งไม่พอ' };
  return { ok: true, kind: 'free', text: 'ว่าง' };
}
/** สถานะห้องตอนนี้ */
function roomNow(board, room) {
  const now = clock();
  const slot = { date: today(), startTime: now, endTime: now + '~' }; // ช่วงเวลาสั้นที่สุดที่เริ่มตอนนี้
  if (room.active === 'ปิด' || closureOn(board.closures, room.id, slot)) return { kind: 'off', text: 'ปิดใช้งาน' };
  const mine = board.bookings.filter((b) => b.roomId === room.id && b.date === slot.date).sort((a, b) => (a.startTime < b.startTime ? -1 : 1));
  const using = mine.find((b) => b.state === 'ok' && b.startTime <= now && b.endTime > now);
  if (using) return { kind: 'busy', text: 'ใช้ถึง ' + hm(using.endTime), until: using.endTime };
  const next = mine.find((b) => b.startTime > now);
  return { kind: 'free', text: next ? 'ว่างถึง ' + hm(next.startTime) : 'ว่าง' };
}
/** จำนวนอุปกรณ์ที่เหลือในช่วงเวลานั้น */
function freeItems(board, slot) {
  const used = {};
  board.bookings.filter((b) => overlap(b, slot)).forEach((b) => b.items.forEach(([id, n]) => { used[id] = (used[id] || 0) + n; }));
  return Object.fromEntries(board.items.map((i) => [i.id, Math.max(0, i.usable - (used[i.id] || 0))]));
}

const LEGEND = `<div class="row">${pill('free', 'ว่าง')}${pill('wait', 'รออนุมัติ')}${pill('ok', 'อนุมัติแล้ว')}${pill('no', 'ไม่อนุมัติ')}${pill('off', 'ปิดใช้งาน')}</div>`;
const KIND_ICON = { wait: 'clock', ok: 'ok', no: 'x', off: 'off' };

/** ตารางเวลาของวัน แยกแถวตามห้อง opts = { rooms, ask: ช่วงเวลาที่ขอ, now: แสดงสถานะตอนนี้ท้ายแถว } */
function lanesHtml(board, date, opts = {}) {
  const rooms = opts.rooms || board.rooms.filter((r) => r.active !== 'ปิด' || closureOn(board.closures, r.id, { date, startTime: '00:00', endTime: '24:00' }));
  if (!rooms.length) return empty('ไม่มีห้องที่ตรงกับที่เลือก');
  const list = board.bookings.filter((b) => b.date === date);
  const from = Math.min(7, ...list.map((b) => Number(b.startTime.slice(0, 2))));
  const to = Math.max(18, ...list.map((b) => Math.ceil(Number(b.endTime.slice(0, 2)) + Number(b.endTime.slice(3)) / 60)));
  const at = (t) => { const [h, m] = t.split(':').map(Number); return Math.min(100, Math.max(0, (h + m / 60 - from) / (to - from) * 100)); };
  const hours = Array.from({ length: to - from - 1 }, (_, i) => from + 1 + i);
  /** near = ช่องอื่นในแถวเดียวกัน ถ้าช่องแคบจนอ่านชื่อไม่ได้และข้าง ๆ ว่าง ให้วางชื่อไว้นอกช่อง */
  const slot = (kind, startTime, endTime, title, no, near = []) => {
    const l = at(startTime);
    const end = at(endTime);
    const label = `${esc(title)} ${hm(startTime)}–${hm(endTime)}`;
    const text = `${esc(title)}<small>${hm(startTime)}–${hm(endTime)}</small>`;
    const free = (a, b) => a >= 0 && b <= 100 && !near.some((x) => at(x.startTime) < b && at(x.endTime) > a);
    const side = end - l >= 30 ? '' : free(end + 0.1, end + 36) ? `left:${end}%` : free(l - 36, l - 0.1) ? `right:${100 - l}%;text-align:right` : '';
    return `<${no ? `button type="button" data-open="${esc(no)}" aria-label="${label}"` : 'div'} class="slot ${kind}${side ? ' bare' : ''}" title="${label}" data-css="left:${l}%;width:${Math.max(1.5, end - l)}%">${icon(KIND_ICON[kind])}${side ? '' : `<span>${text}</span>`}</${no ? 'button' : 'div'}>${side ? `<span class="out" data-css="${side}">${text}</span>` : ''}`;
  };
  return `<div class="lanes${opts.now ? '' : ' slim'}"><div class="lane head"><span></span><div class="track">${hours.filter((h) => h % 2 === 0).map((h) => `<i data-css="left:${at(h + ':00')}%">${String(h).padStart(2, '0')}</i>`).join('')}</div></div>
    ${rooms.map((room) => {
      const offs = board.closures.filter((c) => (c.roomId === room.id || c.roomId === '*') && c.startDate <= date && c.endDate >= date);
      const mine = list.filter((b) => b.roomId === room.id);
      const s = opts.now ? roomNow(board, room) : null;
      return `<div class="lane"><b>${esc(room.name)}<small>${room.seats} ที่นั่ง</small></b><div class="track">${hours.map((h) => `<u data-css="left:${at(h + ':00')}%"></u>`).join('')}
        ${offs.map((c) => slot('off', c.startTime || String(from).padStart(2, '0') + ':00', c.endTime || to + ':00', c.reason)).join('')}${mine.map((b) => slot(b.state, b.startTime, b.endTime, b.title, b.no, [...mine, ...offs.map((c) => ({ startTime: c.startTime || '00:00', endTime: c.endTime || '24:00' }))].filter((x) => x !== b))).join('')}
        ${opts.ask && opts.ask.roomId === room.id ? `<div class="slot ask" data-css="left:${at(opts.ask.startTime)}%;width:${at(opts.ask.endTime) - at(opts.ask.startTime)}%"></div>` : ''}
        ${date === today() ? `<s data-css="left:${at(clock())}%"></s>` : ''}</div>${s ? pill(s.kind, s.text) : ''}</div>`;
    }).join('')}</div>`;
}

// ---------- ปฏิทิน วัน สัปดาห์ เดือน ----------
/**
 * หน้าตารางห้อง host = { load(from, to) → board, book(roomId, date), canBook }
 * รายการที่มี no กดเปิดรายละเอียดได้ (หน้าเจ้าหน้าที่ หรือคำขอของตนเอง)
 */
function calendarPage(box, host) {
  const s = { view: 'week', date: today(), type: '', state: '', picked: today() };
  let run = 0;
  const range = () => {
    if (s.view === 'day') return [s.date, s.date];
    if (s.view === 'month') return [s.date.slice(0, 7) + '-01', s.date.slice(0, 7) + '-' + daysIn(s.date.slice(0, 7))];
    const monday = addDays(s.date, -((weekday(s.date) + 6) % 7));
    return [monday, addDays(monday, 6)];
  };
  const title = ([a, b]) => {
    if (s.view === 'day') return dayLong(a);
    if (s.view === 'month') return monthName(a);
    const end = addDays(b, -2);
    return a.slice(0, 7) === end.slice(0, 7) ? parts(a).d + '–' + parts(end).d + ' ' + monthName(a) : dayShort(a) + '–' + dayYear(end);
  };
  const move = (n) => { s.date = s.view === 'month' ? addMonths(s.date.slice(0, 7), n) + '-01' : addDays(s.date, s.view === 'week' ? n * 7 : n); s.picked = s.date; draw(); };
  const chip = (e) => `<${e.no ? `button type="button" data-open="${esc(e.no)}"` : 'div'} class="ev ${e.state}">${icon(KIND_ICON[e.state])}<span>${esc(e.title)}<small>${e.startTime ? span(e) : 'ทั้งวัน'}</small></span></${e.no ? 'button' : 'div'}>`;
  /** รายการของห้องในวันนั้น รวมช่วงปิด */
  const events = (board, room, date) => [
    ...board.closures.filter((c) => (c.roomId === room.id || c.roomId === '*') && c.startDate <= date && c.endDate >= date).map((c) => ({ state: 'off', title: c.reason, startTime: c.startTime, endTime: c.endTime, all: !c.startTime })),
    ...board.bookings.filter((b) => b.roomId === room.id && b.date === date)].sort((a, b) => ((a.startTime || '') < (b.startTime || '') ? -1 : 1));

  function weekHtml(board, rooms, [from]) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter((d, i) => i < 5 || board.bookings.some((b) => b.date === d));
    if (!days.includes(s.picked)) s.picked = days.includes(today()) ? today() : days[0];
    const canAdd = (room, date, list) => host.canBook && date >= today() && room.active !== 'ปิด' && !list.some((e) => e.all);
    const desk = `<div class="scroll only-d"><table class="week"><thead><tr><th>ห้อง</th>${days.map((d) => `<th class="${d === today() ? 'today' : ''}">${DAYS_SHORT[weekday(d)]} ${dayShort(d)}${d === today() ? ' · วันนี้' : ''}</th>`).join('')}</tr></thead><tbody>${rooms.map((room) => `<tr><td>${esc(room.name)}<small>${room.seats} ที่นั่ง</small></td>${days.map((d) => {
      const list = events(board, room, d);
      const live = list.filter((e) => e.state !== 'no');
      return `<td class="${d === today() ? 'today' : ''}">${list.map(chip).join('')}${canAdd(room, d, list) ? `<button type="button" class="ev free ${live.length ? 'more' : ''}" data-book="${room.id}|${d}" aria-label="จอง${esc(room.name)} ${dayFull(d)}">${icon('plus')}${live.length ? 'เวลาอื่น' : 'ว่าง'}</button>` : list.length ? '' : `<div class="ev past">${room.active === 'ปิด' ? 'ปิดรับจอง' : 'ไม่มีการจอง'}</div>`}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
    const agenda = rooms.flatMap((room) => events(board, room, s.picked).map((e) => ({ ...e, room }))).sort((a, b) => ((a.startTime || '') < (b.startTime || '') ? -1 : 1));
    const phone = `<div class="only-m stack"><div class="mweek" data-css="grid-template-columns:minmax(74px,1.5fr) repeat(${days.length},minmax(0,1fr))"><b></b>${days.map((d) => `<button type="button" class="d ${d === s.picked ? 'on' : ''}" data-day="${d}" aria-pressed="${d === s.picked}">${DAYS_SHORT[weekday(d)]}<br>${parts(d).d}</button>`).join('')}
      ${rooms.map((room) => `<b>${esc(room.name.replace(/^ห้อง/, ''))}</b>${days.map((d) => {
        const list = events(board, room, d);
        const e = list.find((x) => x.state !== 'no') || list[0];
        const label = `${esc(room.name)} ${dayFull(d)} ${e ? { wait: 'รออนุมัติ', ok: 'อนุมัติแล้ว', no: 'ไม่อนุมัติ', off: 'ปิดใช้งาน' }[e.state] : 'ว่าง'}`;
        return e ? `<button type="button" class="ev c ${e.state}" data-day="${d}" aria-label="${label}">${icon(KIND_ICON[e.state])}</button>` : canAdd(room, d, list) ? `<button type="button" class="ev c free" data-book="${room.id}|${d}" aria-label="${label} กดเพื่อจอง">${icon('plus')}</button>` : '<span class="ev c past">–</span>';
      }).join('')}`).join('')}</div>
      <div><h2>${dayFull(s.picked)}</h2>${agenda.map((e) => `<div class="agenda"><span><b>${e.startTime ? hm(e.startTime) : 'ทั้งวัน'}</b><br><span class="mut">${e.startTime ? hm(e.endTime) : ''}</span></span><span>${e.no ? `<button type="button" class="titlelink" data-open="${esc(e.no)}">${esc(e.title)}</button>` : `<b>${esc(e.title)}</b>`}<br><span class="mut">${esc(e.room.name)}</span><br>${pill(e.state, { wait: 'รออนุมัติ', ok: 'อนุมัติแล้ว', no: 'ไม่อนุมัติ', off: 'ปิดใช้งาน' }[e.state])}</span></div>`).join('') || empty('ไม่มีการจองในวันนี้')}</div></div>`;
    return desk + phone;
  }
  function monthHtml(board, rooms, [from, to]) {
    const lead = (weekday(from) + 6) % 7;
    let html = [1, 2, 3, 4, 5, 6, 0].map((d) => `<b>${DAYS_SHORT[d]}</b>`).join('') + '<span></span>'.repeat(lead);
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const list = rooms.flatMap((room) => events(board, room, d).map((e) => ({ ...e, room })));
      html += `<button type="button" class="${d === today() ? 'today' : ''}" data-goto="${d}" aria-label="${dayLong(d)} มี ${list.length} รายการ"><span>${parts(d).d}</span>${list.slice(0, 3).map((e) => `<span class="mini ${e.state}">${e.startTime ? hm(e.startTime) + ' ' : ''}${esc(e.room.name.replace(/^ห้อง/, ''))}</span>`).join('')}${list.length > 3 ? `<span class="mut">+${list.length - 3}</span>` : ''}</button>`;
    }
    return `<div class="month">${html}</div><p class="mut">กดที่วันเพื่อดูตารางเวลาของวันนั้น</p>`;
  }
  async function draw() {
    const mine = ++run;
    const r = range();
    const filters = `<div class="row calbar">${`<div class="seg" role="group" aria-label="มุมมอง">${[['day', 'วัน'], ['week', 'สัปดาห์'], ['month', 'เดือน']].map(([k, t]) => `<button type="button" data-view="${k}" class="${s.view === k ? 'on' : ''}" aria-pressed="${s.view === k}">${t}</button>`).join('')}</div>`}
      <div class="row grow calmove"><button type="button" class="btn icon" data-move="-1" aria-label="ก่อนหน้า">${icon('left')}</button><h2 class="calname" aria-live="polite">${title(r)}</h2><button type="button" class="btn icon" data-move="1" aria-label="ถัดไป">${icon('right')}</button><button type="button" class="btn ghost" data-move="0">วันนี้</button></div>
      <div class="row calpick"><div>${select('type', [['', 'ทุกประเภทห้อง'], ...ROOM_TYPES], s.type, 'aria-label="ประเภทห้อง"')}</div><div>${select('state', [['', 'ทุกสถานะ'], ['wait', 'รออนุมัติ'], ['ok', 'อนุมัติแล้ว'], ['no', 'ไม่อนุมัติ'], ['off', 'ปิดใช้งาน']], s.state, 'aria-label="สถานะ"')}</div></div></div>${LEGEND}`;
    const frame = (body) => show(box, `<div class="split"><h1>ตารางห้อง</h1>${host.canBook ? `<button type="button" class="btn main only-d" data-book="|${s.view === 'day' && s.date >= today() ? s.date : ''}">${icon('plus')}จองห้อง</button>` : ''}</div><div class="card">${filters}${body}</div>`);
    frame('<p class="loading" role="status">กำลังโหลดตาราง</p>');
    try {
      const board = await host.load(r[0], r[1]);
      if (mine !== run) return;
      const rooms = board.rooms.filter((x) => !s.type || x.type === s.type);
      const view = s.state ? { ...board, bookings: board.bookings.filter((b) => b.state === s.state), closures: s.state === 'off' ? board.closures : [] } : board;
      const body = s.view === 'day' ? lanesHtml(view, s.date, { rooms }) : s.view === 'week' ? weekHtml(view, rooms, r) : monthHtml(view, rooms, r);
      frame(body);
      addTypes($('[name=type]', box), board.rooms, s.type);
    } catch (e) { if (mine === run) frame(note('no', esc(e.message))); }
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.view) { s.view = d.view; draw(); } else if (d.move) { if (d.move === '0') { s.date = s.picked = today(); draw(); } else move(Number(d.move)); } else if (d.day) { s.picked = d.day; draw(); } else if (d.goto) { s.view = 'day'; s.date = d.goto; draw(); } else if (d.book !== undefined) host.book(...d.book.split('|'));
  });
  box.addEventListener('change', (e) => { if (e.target.name === 'type' || e.target.name === 'state') { s[e.target.name] = e.target.value; draw(); } });
  return { draw, show: (view, date) => { s.view = view; s.date = s.picked = date || s.date; draw(); } };
}
const ROOM_TYPES = ['ห้องประชุม', 'ห้องเรียน', 'ห้องกิจกรรม'];
/** เพิ่มประเภทที่โรงเรียนตั้งเองลงในช่องกรอง เมื่อรู้ว่ามีสถานที่อะไรบ้าง */
function addTypes(el, rooms, value = el.value) {
  const has = [...el.options].map((o) => o.value);
  new Set(rooms.map((r) => r.type)).forEach((t) => { if (!has.includes(t)) el.add(new Option(t, t)); });
  el.value = value;
}
