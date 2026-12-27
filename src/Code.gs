// ระบบหลังบ้าน: หน้าเว็บอยู่บน GitHub Pages (โฟลเดอร์ docs/) และเรียกเข้ามาทาง doPost
//
// ลิงก์นี้เปิดสาธารณะ ใครก็เรียกได้ ทุกคำสั่งจึงต้องตรวจข้อมูลและสิทธิ์เอง
// คำสั่ง submitRequest/getMyRequests ต้องมี token ของครูที่ยืนยันอีเมลแล้ว
// คำสั่ง getDocument/getFile/sendScreen ต้องมีรหัสจากเครื่องที่ส่งคำขอหรือลิงก์ในอีเมล คำสั่ง staff* ต้องมี token ของเจ้าหน้าที่

// เป็นฟังก์ชันเพราะ Apps Script โหลดไฟล์ทีละไฟล์ ค่าที่อ้างถึงไฟล์อื่นจึงต้องอ่านตอนใช้งาน
function actions_() {
  return {
    // ทุกคน
    getBoard: getBoard_, getPhotos: getPhotos_, userRequestCode: userRequestCode_, userVerifyCode: userVerifyCode_,
    // ครูที่ยืนยันอีเมลแล้ว
    submitRequest: submitRequest_, getMyRequests: getMyRequests_,
    // ผู้ที่มีรหัสของคำขอ
    getDocument: getDocument_, getFile: getFile_, sendScreen: sendScreen_,
    // เจ้าหน้าที่
    staffSignIn: staffSignIn_, staffRequestCode: staffRequestCode_, staffVerifyCode: staffVerifyCode_,
    staffChangePassword: staffChangePassword_, staffSetPassword: staffSetPassword_,
    staffLoad: staffLoad_, staffBook: staffBook_, staffCheck: staffCheck_, staffDecide: staffDecide_, staffUndo: staffUndo_,
    staffEdit: staffEdit_, staffCancel: staffCancel_, staffReady: staffReady_, staffFile: staffFile_, staffScreen: staffScreen_,
    staffSaveRoom: staffSaveRoom_, staffSavePhoto: staffSavePhoto_, staffSaveItem: staffSaveItem_,
    staffSaveStaff: staffSaveStaff_, staffSaveSettings: staffSaveSettings_,
  };
}

function doGet() { return ContentService.createTextOutput('ระบบจองห้องโรงเรียน: ' + SITE_URL); }

function doPost(e) {
  let out;
  try {
    const call = JSON.parse(e.postData.contents);
    const actions = actions_();
    if (!Object.prototype.hasOwnProperty.call(actions, call.action)) throw userError_('ไม่รู้จักคำสั่งนี้');
    out = { data: actions[call.action].apply(null, call.args) };
  } catch (err) {
    if (!err.forUser) console.error(err.stack || err);
    out = { error: err.forUser ? err.message : 'ระบบขัดข้อง กรุณาลองใหม่หรือติดต่อเจ้าหน้าที่', signIn: !!err.signIn };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** ข้อผิดพลาดที่แสดงให้ผู้ใช้เห็นได้ ส่วนข้อผิดพลาดอื่นเก็บไว้ใน log เท่านั้น */
function userError_(message) { return Object.assign(new Error(message), { forUser: true }); }

// ---------- ตรวจข้อมูลที่รับเข้ามา ใช้ร่วมกันทุกไฟล์ ----------

function text_(value, label, max, required) {
  const s = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  if (required && !s) throw userError_('กรุณากรอก' + label);
  if (s.length > max) throw userError_(label + 'ยาวเกิน ' + max + ' ตัวอักษร');
  return s;
}

function oneOf_(value, list, label) {
  if (list.indexOf(value) < 0) throw userError_('กรุณาเลือก' + label);
  return value;
}

function whole_(value, label, min, max) {
  const n = Number(value);
  if (value === '' || value === null || !Number.isInteger(n) || n < min || n > max) throw userError_(label + 'ต้องเป็นตัวเลข ' + min + '-' + max);
  return n;
}

function metres_(value, label, min, max) {
  const n = Number(value);
  if (value === '' || value === null || !(n >= min && n <= max)) throw userError_(label + 'ต้องอยู่ระหว่าง ' + min + '-' + max + ' เมตร');
  return Math.round(n * 100) / 100;
}

function date_(value, label) {
  const s = String(value || '');
  const d = new Date(s + 'T00:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(s) || isNaN(d) || d.toISOString().slice(0, 10) !== s) throw userError_('กรุณาระบุ' + label);
  return s;
}

function time_(value, label) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw userError_('กรุณาระบุ' + label);
  return String(value);
}

function checkEmail_(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+$/.test(email.split('@')[0]) || email.split('@').slice(1).join('@') !== DOMAIN) {
    throw userError_('กรุณาใช้อีเมลโรงเรียนที่ลงท้ายด้วย @' + DOMAIN);
  }
  return email;
}
