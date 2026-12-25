// รวม src/*.gs เป็นไฟล์เดียว ให้วางใน Apps Script ครั้งเดียว
// ใช้: npm run bundle -- <รหัสชีต> <รหัสโฟลเดอร์> ผลอยู่ที่ dist/apps-script/Code.gs (มีรหัสชีต ห้าม commit)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const [sheetId, folderId] = process.argv.slice(2);
if (![sheetId, folderId].every((id) => /^[\w-]{20,}$/.test(id || ''))) {
  console.error('ใช้: npm run bundle -- <รหัสชีต> <รหัสโฟลเดอร์>');
  process.exit(1);
}

const install = `/** ขั้นแรก: เลือก install แล้วกด Run หนึ่งครั้ง รันซ้ำได้ ข้อมูลเดิมไม่หาย */
function install() {
  const ids = { SHEET_ID: '${sheetId}', FOLDER_ID: '${folderId}' };
  const shared = [['ชีต', DriveApp.getFileById(ids.SHEET_ID)], ['โฟลเดอร์', DriveApp.getFolderById(ids.FOLDER_ID)]]
    .filter(([, f]) => f.getSharingAccess() !== DriveApp.Access.PRIVATE).map(([name]) => name);
  if (shared.length) throw new Error('ยังติดตั้งไม่ได้: เปลี่ยนการแชร์ของ' + shared.join('และ') + 'เป็น "จำกัด" (Restricted) ก่อน เพราะจะมีเบอร์โทรและอีเมล');
  PropertiesService.getScriptProperties().setProperties(ids);
  setup();
  console.log('ติดตั้งเสร็จแล้ว ขั้นต่อไปกด Deploy > New deployment');
}
`;
const src = path.join(root, 'src');
const files = fs.readdirSync(src).filter((f) => f.endsWith('.gs')).sort();
const out = path.join(root, 'dist', 'apps-script');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'Code.gs'), [install, ...files.map((f) => `// ===== ${f} =====\n${fs.readFileSync(path.join(src, f), 'utf8')}`)].join('\n'));
console.log('สร้าง dist/apps-script/Code.gs แล้ว');
