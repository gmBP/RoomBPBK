// คำสั่งของเจ้าหน้าที่

function staffLoad_(token) {
  const me = requireStaff_(token);
  const mine = password_(me.email);
  const manage = me.role === ROLE.FULL;
  const viewer = me.role === ROLE.VIEWER;
  const staff = read_('staff');
  const bookedBy = {};
  const history = read_('history');
  history.forEach((h) => { if (h.action === 'เจ้าหน้าที่จองแทน') bookedBy[h.no] = h.who; });
  const settings = settings_();
  const named = namePending_();
  return {
    now: now_(),
    me: Object.assign({ owner: isOwner_(me.email), password: mine ? (mine.given ? 'given' : 'own') : 'none' }, me),
    can: {
      check: CHECKERS.indexOf(me.role) >= 0, building: worksOn_(me, 'building'), av: worksOn_(me, 'av'), manage: manage,
      record: recorderRoles_().indexOf(me.role) >= 0, book: !viewer,
    },
    requests: read_('requests').reverse().map((r) => Object.assign(clean_(r), named(r), {
      files: (r.files || []).map((f) => f.name), screenFile: r.screenFile ? r.screenFile.name : '',
      bookedBy: bookedBy[r.no] || '', key: viewer ? '' : docKey_(r),
    })),
    rooms: read_('rooms').map(clean_),
    closures: read_('closures').map(clean_),
    items: stock_().map(clean_),
    units: read_('units').map(clean_),
    announcement: settings.announcement,
    recorders: settings.recorders,
    recorderChoices: RECORDERS,
    checker: checker_(),
    // ชื่อและอีเมลผู้อนุมัติเห็นเฉพาะคนที่แก้ได้
    approvers: approvers_().map((x) => (manage ? x : { id: x.id, name: x.name, short: x.short, person: x.person, active: x.active, section: x.section })),
    signatures: manage ? currentSignatures_() : null,
    owners: ['building', 'av'].reduce((o, k) => { o[k] = staff.filter((x) => worksOn_(x, k)).map((x) => x.name || x.email); return o; }, {}),
    staff: manage ? staff.map((x) => Object.assign(clean_(x), isOwner_(me.email) ? { hasPassword: !!password_(x.email.toLowerCase()) } : {})) : null,
    history: viewer ? [] : history.filter((h) => h.no !== '-').slice(-60).reverse().map((h) => ({ at: h.at, no: h.no, action: h.action, detail: h.detail.slice(0, 200) })),
  };
}

/** เจ้าหน้าที่จองให้ตัวเองหรือจองแทนผู้อื่น คำขอยังต้องผ่านทุกขั้น */
function staffBook_(token, input) { return createRequest_(input, requireStaff_(token, [ROLE.BUILDING, ROLE.AV, ROLE.FULL])); }

/** แก้คำขอภายใต้ lock: ตรวจว่าไม่มีใครแก้ไปก่อน แล้วให้ change ทำงาน จากนั้นคำนวณสถานะและบันทึก */
function change_(no, seen, me, change) {
  let r;
  withLock_(() => {
    r = findRequest_(no);
    if (r.updatedAt !== String(seen)) throw userError_('มีการแก้ไขคำขอนี้ระหว่างที่ท่านเปิดอยู่ กรุณาโหลดหน้าใหม่แล้วลองอีกครั้ง');
    const line = change(r);
    r.updatedAt = now_();
    // แก้สองครั้งในวินาทีเดียวกัน updatedAt ต้องยังต่างกัน ไม่เช่นนั้นการตรวจข้างบนจะไม่เจอ
    if (r.updatedAt === String(seen)) { Utilities.sleep(1000); r.updatedAt = now_(); }
    save_('requests', r);
    log_(r.no, me.email, line[0], line[1]);
  });
  return r;
}

function reason_(input, label) { return text_([input.reason, input.note].filter(Boolean).join(': '), label || 'เหตุผล', 500, true); }

/**
 * ขั้นที่ 2 เจ้าหน้าที่คนเดียวบันทึกผลทุกส่วนที่คำขอใช้ในครั้งเดียว
 * input = { updatedAt, note, building: { ok, roomId, owner, given, reason }, av: { ok, owner, given, reason } }
 */
function staffCheck_(token, no, input) {
  const me = requireStaff_(token, CHECKERS);
  const parts = Object.keys(SECTION).filter((k) => input[k]);
  if (!parts.length) throw userError_('กรุณาเลือกผลตรวจ');
  const note = text_(input.note, 'หมายเหตุ', 500);
  const r = change_(no, input.updatedAt, me, (r) => {
    if (r.status !== STATUS.CHECK) throw userError_('คำขอนี้ไม่ได้อยู่ในขั้นตรวจของเจ้าหน้าที่');
    const requests = read_('requests');
    const checker = checker_();
    const done = (k, x) => Object.assign(r.sections[k], { person: checker.name || checker.first, at: now_(), by: me.name, note: note }, x);
    const missing = Object.keys(r.sections).find((k) => r.sections[k].state === 'wait' && !input[k]);
    if (missing) throw userError_('กรุณาบันทึกผลของ' + SECTION[missing] + 'ด้วย ถ้าไม่เห็นช่องนี้ให้โหลดหน้าใหม่');
    parts.forEach((k) => {
      const part = input[k];
      const at = r.sections[k];
      if (!at) throw userError_('คำขอนี้ไม่มีงานของ' + SECTION[k]);
      if (at.state !== 'wait') throw userError_(SECTION[k] + 'บันทึกผลไปแล้ว');
      done(k, { state: part.ok ? 'ok' : 'no', owner: text_(part.owner, 'ผู้ดูแลงาน', 100) });
      if (!part.ok) {
        at.note = r.reason = reason_({ reason: part.reason, note: note }, 'เหตุผลที่จัดให้ไม่ได้');
        return;
      }
      if (k === 'building' && part.roomId && part.roomId !== r.roomId) moveRoom_(r, find_('rooms', part.roomId, 'ห้องที่เลือก'), requests);
      give_(r, k, part.given || {}, requests);
    });
    // ห้องที่ย้ายไปอาจมีอีกส่วนดูแล ผู้ตรวจคนเดียวกันเลือกห้องนั้นเองจึงถือว่าตรวจแล้ว
    Object.keys(r.sections).filter((k) => r.sections[k].state === 'wait').forEach((k) => done(k, { state: 'ok' }));
    r.status = status_(r);
    return ['เจ้าหน้าที่ตรวจ', parts.map((k) => SECTION[k] + ': ' + (input[k].ok ? 'จัดให้ได้' : 'จัดให้ไม่ได้')).join(', ') + (note ? ' ' + note : '')];
  });
  const mailed = r.status === STATUS.REJECTED ? mailRequester_(r, 'ไม่อนุมัติคำขอใช้ห้อง', 'คำขอใช้ห้องของท่านไม่ได้รับอนุมัติ')
    : announce_(r, 'เจ้าหน้าที่ตรวจแล้ว');
  if (r.status === STATUS.REJECTED) mailStaff_(r, 'ยกเลิกงานเตรียมห้อง', 'เจ้าหน้าที่ตรวจแล้วจัดให้ไม่ได้ ไม่ต้องเตรียมงาน');
  return { mailed: mailed, status: statusText_(r) };
}

/** ย้ายห้อง ผังที่จัดไว้ใช้กับห้องใหม่ไม่ได้จึงล้างออก และถ้าห้องใหม่มีส่วนอื่นดูแล หัวหน้าของส่วนนั้นต้องอนุมัติด้วย */
function moveRoom_(r, room, requests) {
  checkRoom_(room, r, requests);
  r.roomId = room.id;
  r.roomName = room.name;
  r.layout = null;
  if (r.sections[room.section]) return;
  r.sections[room.section] = { state: 'wait' };
  const head = approvers_().find((x) => x.section === room.section);
  if (head.active === INACTIVE || r.steps.some((s) => s.id === head.id)) return;
  // หัวหน้าอาคารสถานที่อยู่แรกสุด หัวหน้าโสตฯ ต่อจากหัวหน้าอาคารสถานที่
  r.steps.splice(room.section === 'av' ? r.steps.findIndex((s) => s.id === HEADS.building.id) + 1 : 0, 0, newStep_(head));
}

function give_(r, section, given, requests) {
  const free = freeItems_(stock_(), r, requests);
  r.items.filter((i) => i.section === section).forEach((i) => {
    if (given[i.id] !== undefined) i.given = whole_(given[i.id], 'จำนวน' + i.name + 'ที่จัดให้', 0, i.qty);
    if (quantity_(i) > (free[i.id] || 0)) throw userError_(i.name + 'ช่วงเวลานี้เหลือ ' + (free[i.id] || 0) + ' ' + i.unit);
  });
}

/** แจ้งผู้ขอเมื่อคำขอเดินหน้า และเมื่ออนุมัติครบแจ้งเจ้าหน้าที่ที่ต้องเตรียมงานด้วย told = ผู้อนุมัติที่รออยู่ได้รับแจ้งไปแล้ว */
function announce_(r, heading, told) {
  if (!told) mailApprover_(r);
  if (r.status !== STATUS.APPROVED) return mailRequester_(r, 'สถานะคำขอใช้ห้อง: ' + statusText_(r), heading);
  mailStaff_(r, 'อนุมัติแล้ว เตรียมงานได้', 'คำขอนี้อนุมัติครบทุกขั้นแล้ว');
  return mailRequester_(r, 'อนุมัติคำขอใช้ห้องแล้ว', 'คำขอใช้ห้องของท่านอนุมัติครบทุกขั้นแล้ว');
}

/** ขั้นที่ 3 เป็นต้นไป เจ้าหน้าที่บันทึกผลแทนผู้อนุมัติ input = { updatedAt, stepId, ok, reason, note } */
function staffDecide_(token, no, input) {
  const me = requireStaff_(token, recorderRoles_());
  const note = text_(input.note, 'ความเห็น', 500);
  let step;
  const r = change_(no, input.updatedAt, me, (r) => {
    step = waitingSteps_(r).find((s) => s.id === input.stepId);
    if (r.status !== STATUS.WAIT || !step) throw userError_('คำขอนี้ไม่ได้อยู่ในขั้นที่ท่านบันทึก');
    const row = approvers_().find((x) => x.id === step.id) || {};
    Object.assign(step, { state: input.ok === true ? 'ok' : 'no', at: now_(), by: me.name, person: row.person || '', note: note });
    if (step.state === 'no') step.note = r.reason = reason_(input, 'เหตุผลที่ไม่อนุมัติ');
    r.status = status_(r);
    return ['บันทึกผล' + step.name, (step.state === 'ok' ? 'อนุมัติ' : 'ไม่อนุมัติ') + (step.note ? ' ' + step.note : '')];
  });
  if (r.status !== STATUS.REJECTED) return { mailed: announce_(r, step.name + 'เห็นชอบแล้ว', !!step.section && waitingSteps_(r).some((s) => s.section)), status: statusText_(r) };
  mailStaff_(r, 'ยกเลิกงานเตรียมห้อง', step.name + 'ไม่อนุมัติคำขอนี้ ไม่ต้องเตรียมงาน');
  return { mailed: mailRequester_(r, 'ไม่อนุมัติคำขอใช้ห้อง', 'คำขอใช้ห้องของท่านไม่ได้รับอนุมัติ'), status: statusText_(r) };
}

/** แก้ผลที่บันทึกผิด: ย้อนขั้นล่าสุดกลับไปรอ หรือยกเลิกการยกเลิก */
function staffUndo_(token, no, seen) {
  const me = requireStaff_(token, recorderRoles_());
  let what;
  const r = change_(no, seen, me, (r) => {
    if (r.status === STATUS.CANCELLED) {
      what = 'การยกเลิก';
    } else {
      const step = r.steps.filter((s) => s.state !== 'wait').sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).pop();
      const checked = Object.keys(r.sections).filter((k) => r.sections[k].state !== 'wait');
      if (step) {
        what = step.name;
        r.steps[r.steps.indexOf(step)] = newStep_(step);
      } else if (checked.length) {
        what = 'เจ้าหน้าที่ผู้ตรวจ';
        checked.forEach((k) => { r.sections[k] = { state: 'wait' }; });
        r.items.forEach((i) => { delete i.given; });
      } else throw userError_('คำขอนี้ยังไม่มีผลให้ย้อน');
    }
    const wasActive = isActive_(r);
    r.reason = '';
    r.status = status_(r);
    // ระหว่างที่คำขอหยุดอยู่ ห้องหรืออุปกรณ์อาจถูกคนอื่นจองไปแล้ว
    if (!wasActive && isActive_(r)) {
      const requests = read_('requests');
      checkRoom_(find_('rooms', r.roomId, 'ห้องของคำขอ'), r, requests);
      Object.keys(SECTION).forEach((k) => give_(r, k, {}, requests));
    }
    return ['ย้อนผล', what];
  });
  return { mailed: mailRequester_(r, 'แก้ไขผลคำขอใช้ห้อง', 'เจ้าหน้าที่ย้อนผลของ' + what + ' คำขอกลับมารอพิจารณา'), status: statusText_(r) };
}

/** แก้วัน เวลา ห้อง จำนวนคน และข้อความ ผลที่บันทึกไว้แล้วยังคงเดิม ผู้ขอได้รับอีเมลบอกสิ่งที่เปลี่ยน */
function staffEdit_(token, no, input) {
  const me = requireStaff_(token, [ROLE.BUILDING, ROLE.FULL]);
  const next = Object.assign(readWhen_(input), {
    people: whole_(input.people, 'จำนวนผู้เข้าร่วม', 1, 5000), title: text_(input.title, 'ชื่อกิจกรรม', 150, true), detail: text_(input.detail, 'รายละเอียด', 1000),
  });
  let changes;
  const r = change_(no, input.updatedAt, me, (r) => {
    if (!isActive_(r)) throw userError_('คำขอนี้สิ้นสุดแล้ว แก้ไขไม่ได้');
    const labels = { date: 'วันที่', startTime: 'เวลาเริ่ม', endTime: 'เวลาสิ้นสุด', people: 'ผู้เข้าร่วม', title: 'ชื่อกิจกรรม', detail: 'รายละเอียด', roomName: 'ห้อง' };
    const before = Object.assign({}, r);
    const moved = r.date !== next.date || r.startTime !== next.startTime || r.endTime !== next.endTime;
    Object.assign(r, next);
    if (moved) checkNotPast_(r);
    const requests = read_('requests');
    const room = find_('rooms', input.roomId, 'ห้องที่เลือก');
    if (room.id !== r.roomId) moveRoom_(r, room, requests); else checkRoom_(room, r, requests);
    if (moved) Object.keys(SECTION).forEach((k) => give_(r, k, {}, requests));
    changes = Object.keys(labels).filter((k) => String(before[k]) !== String(r[k])).map((k) => labels[k] + ': ' + (before[k] || '-') + ' → ' + (r[k] || '-')).join('\n');
    if (!changes) throw userError_('ยังไม่มีข้อมูลที่เปลี่ยน');
    r.status = status_(r);
    return ['แก้ไขคำขอ', changes];
  });
  mailStaff_(r, 'แก้ไขคำขอใช้ห้อง', 'มีการแก้ไขคำขอนี้', changes);
  return { mailed: mailRequester_(r, 'แก้ไขคำขอใช้ห้อง', 'เจ้าหน้าที่แก้ไขคำขอของท่าน', changes) };
}

function staffCancel_(token, no, input) {
  const me = requireStaff_(token, [ROLE.BUILDING, ROLE.FULL]);
  const reason = text_(input.reason, 'เหตุผลที่ยกเลิก', 500, true);
  const r = change_(no, input.updatedAt, me, (r) => {
    if (!isActive_(r)) throw userError_('คำขอนี้สิ้นสุดแล้ว');
    r.status = STATUS.CANCELLED;
    r.reason = reason;
    return ['ยกเลิกคำขอ', reason];
  });
  mailStaff_(r, 'ยกเลิกงานเตรียมห้อง', 'คำขอนี้ถูกยกเลิก ไม่ต้องเตรียมงาน');
  return { mailed: mailRequester_(r, 'ยกเลิกคำขอใช้ห้อง', 'คำขอใช้ห้องของท่านถูกยกเลิก') };
}

/** ทำเครื่องหมายว่าเตรียมห้องหรืออุปกรณ์เสร็จแล้ว */
function staffReady_(token, no, section, ready) {
  const me = requireStaff_(token);
  if (!SECTION[section] || !worksOn_(me, section)) throw userError_('ท่านบันทึกงานของส่วนนี้ไม่ได้');
  withLock_(() => {
    const r = findRequest_(no);
    if (r.status !== STATUS.APPROVED || !r.sections[section]) throw userError_('คำขอนี้ยังไม่ถึงขั้นเตรียมงาน');
    if (ready === true) r.sections[section].ready = now_(); else delete r.sections[section].ready;
    save_('requests', r);
    log_(r.no, me.email, ready === true ? 'เตรียมงานแล้ว' : 'ยังไม่ได้เตรียมงาน', SECTION[section]);
  });
}
