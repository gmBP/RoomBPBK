// เปิดเว็บในเครื่องโดยใช้ระบบหลังบ้านจริงกับบริการ Google จำลอง: npm start แล้วเปิด http://localhost:8080
const http = require('http');
const fs = require('fs');
const path = require('path');
const { pbkdf2Sync } = require('crypto');
const { createApp, OWNER } = require('./gas');
const { seedSample, SAMPLE_STAFF } = require('./sample');

const DOCS = path.join(__dirname, '..', 'docs');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };

// แปลงรหัสผ่านแบบเดียวกับ passwordKey ใน docs/staff.js
const keyOf = (email) => pbkdf2Sync('sample123', 'roombpbk|' + email, 600000, 32, 'sha256').toString('hex');
function seed(app) {
  const token = app.signIn(OWNER, keyOf(OWNER));
  seedSample(app, token, (email) => app.run('userVerifyCode', app.run('userRequestCode', email), app.code()).token);
  SAMPLE_STAFF.forEach(([email]) => app.run('staffSetPassword', token, email, keyOf(email)));
}

function start(port, options = {}) {
  const app = createApp({ now: null, ...options });
  if (options.sample !== false) seed(app);
  const server = http.createServer((req, res) => {
    if (req.method === 'POST') {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (x) => { body += x; });
      req.on('end', () => {
        const before = app.mail.length;
        const out = app.context.doPost({ postData: { contents: body } }).text;
        if (options.log) app.mail.slice(before).forEach((m) => console.log(`อีเมลถึง ${m.to}: ${m.subject}\n${m.body}\n`));
        setTimeout(() => res.setHeader('Content-Type', 'application/json').end(out), options.delay || 0);
      });
      return;
    }
    const name = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
    const file = path.join(DOCS, path.normalize(name));
    if (!file.startsWith(DOCS) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
    let body = fs.readFileSync(file);
    if (name === '/config.js') body = "const API_URL = '/exec';";
    if (name.endsWith('.html')) body = String(body).replace('connect-src ', "connect-src 'self' ");
    res.setHeader('Content-Type', TYPES[file.split('.').pop()] || 'application/octet-stream').end(body);
  });
  return new Promise((ok) => { server.listen(port, () => ok({ app, server })); });
}
module.exports = { start };

if (require.main === module) {
  start(Number(process.env.PORT) || 8080, { log: true, delay: 400 }).then(({ server }) => console.log(`http://localhost:${server.address().port}\nเจ้าหน้าที่ตัวอย่าง (รหัสผ่าน sample123 ทุกคน): ${[OWNER, ...SAMPLE_STAFF.map((x) => x[0])].join(' ')}\n`));
}
