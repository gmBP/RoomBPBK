// ไฟล์แนบและภาพขึ้นจอ เก็บใน Google Drive

const MAX_FILES = 3;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** รับเฉพาะ PDF/JPG/PNG โดยดูจากเนื้อไฟล์ ไม่เชื่อนามสกุล */
function storeFiles_(list, imageOnly) {
  if (!list) return [];
  if (!Array.isArray(list) || list.length > MAX_FILES) throw userError_('แนบไฟล์ได้ไม่เกิน ' + MAX_FILES + ' ไฟล์');
  const blobs = list.map((f) => {
    const data = String(f.data);
    if (data.length > MAX_FILE_BYTES * 4 / 3 + 4) throw userError_('ไฟล์แนบต้องไม่เกิน 10 MB ต่อไฟล์');
    const type = data.startsWith('JVBERi0') && !imageOnly ? ['application/pdf', '.pdf'] : data.startsWith('/9j/') ? ['image/jpeg', '.jpg']
      : data.startsWith('iVBORw0KGgo') ? ['image/png', '.png'] : null;
    if (!type) throw userError_(imageOnly ? 'ภาพขึ้นจอต้องเป็นไฟล์ JPG หรือ PNG' : 'แนบได้เฉพาะไฟล์ PDF, JPG หรือ PNG');
    const name = (text_(f.name, 'ชื่อไฟล์', 200).replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|]/g, ' ').trim() || 'ไฟล์แนบ') + type[1];
    return Utilities.newBlob(Utilities.base64Decode(data), type[0], name);
  });
  const id = PropertiesService.getScriptProperties().getProperty('FOLDER_ID');
  if (blobs.length && !id) throw userError_('ยังไม่ได้ตั้งค่าโฟลเดอร์ไฟล์แนบ ให้เจ้าของระบบรันฟังก์ชัน setup ก่อน');
  return blobs.map((b) => ({ name: b.getName(), file: DriveApp.getFolderById(id).createFile(b) }));
}
function fileRow_(f) { return { id: f.file.getId(), name: f.name }; }

/** which = 'screen' หรือลำดับไฟล์แนบ */
function openFile_(r, which) {
  const f = which === 'screen' ? r.screenFile : (r.files || [])[Number(which)];
  if (!f) throw userError_('ไม่พบไฟล์แนบ');
  const blob = DriveApp.getFileById(f.id).getBlob();
  return { name: f.name, type: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}
function getFile_(no, key, which) { return openFile_(requestByKey_(no, key), which); }
function staffFile_(token, no, which) { requireStaff_(token); return openFile_(findRequest_(no), which); }

/** แนบหรือเปลี่ยนภาพป้ายหลังส่งคำขอ */
function sendScreen_(no, key, file) { return saveScreen_(requestByKey_(no, key).no, file, null); }
function staffScreen_(token, no, file) { return saveScreen_(String(no), file, requireStaff_(token, [ROLE.BUILDING, ROLE.AV, ROLE.FULL])); }

function saveScreen_(no, file, me) {
  const saved = storeFiles_([file], true);
  let r;
  try {
    withLock_(() => {
      r = findRequest_(no);
      if (!r.screen) throw userError_('คำขอนี้ไม่ได้ขอขึ้นภาพบนจอ');
      if (!isActive_(r) || r.date < today_()) throw userError_('คำขอนี้สิ้นสุดแล้ว เปลี่ยนภาพไม่ได้');
      r.screenFile = fileRow_(saved[0]);
      r.updatedAt = now_();
      save_('requests', r);
      log_(r.no, me ? me.email : r.email, 'แนบภาพขึ้นจอ', r.screenFile.name);
    });
  } catch (e) {
    saved.forEach((f) => f.file.setTrashed(true));
    throw e;
  }
  return { mailed: me ? true : mailStaff_(r, 'ภาพป้ายขึ้นจอ', 'ผู้ขอแนบหรือเปลี่ยนภาพป้ายขึ้นจอแล้ว') };
}
