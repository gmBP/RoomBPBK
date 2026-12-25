// สร้างหน้าตัวอย่างที่ลองกดได้ทุกหน้าโดยไม่ต้องติดตั้ง: npm run demo แล้วเปิด dist/demo ผ่านเว็บเซิร์ฟเวอร์
// ใช้หน้าเว็บจริงจาก docs/ และระบบหลังบ้านจริงจาก src/ ทำงานกับบริการ Google จำลองในเบราว์เซอร์ ข้อมูลหายเมื่อปิดหน้า
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'demo');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const write = (name, text) => { fs.mkdirSync(path.dirname(path.join(OUT, name)), { recursive: true }); fs.writeFileSync(path.join(OUT, name), text); };

fs.rmSync(OUT, { recursive: true, force: true });
for (const name of fs.readdirSync(path.join(ROOT, 'docs'), { recursive: true })) {
  const from = path.join(ROOT, 'docs', name);
  if (fs.statSync(from).isDirectory() || name === '.nojekyll' || name === 'config.js') continue;
  // หน้าครูใช้ชื่อ teacher.html เพราะ index.html เป็นหน้าเลือกบทบาท และนโยบายความปลอดภัยของหน้าใช้ของที่เก็บหน้าตัวอย่างแทน
  if (name.endsWith('.html')) write(name === 'index.html' ? 'teacher.html' : name, fs.readFileSync(from, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace('src="config.js"', 'src="shim.js"').replace(/\?v=\d+"/g, '"'));
  else { fs.mkdirSync(path.dirname(path.join(OUT, name)), { recursive: true }); fs.copyFileSync(from, path.join(OUT, name)); }
}
for (const f of fs.readdirSync(path.join(__dirname, 'demo'))) write(f, read('tools', 'demo', f));
write('google.js', read('test', 'google.js'));
write('sample.js', read('test', 'sample.js'));
const gs = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.gs')).sort().map((f) => `// ---------- src/${f} ----------\n${read('src', f)}`).join('\n');
write('backend.js', `// ระบบหลังบ้านจาก src/ ห่อไว้ในฟังก์ชันเพื่อรับบริการจำลอง\nfunction createBackend(services, Date, console) {\n  const { ${['Session', 'PropertiesService', 'CacheService', 'LockService', 'MailApp', 'SpreadsheetApp', 'DriveApp', 'ScriptApp', 'Utilities', 'ContentService'].join(', ')} } = services;\n${gs}\n  return { doPost, setup };\n}\n`);
console.log('สร้างแล้วที่ ' + path.relative(process.cwd(), OUT));
