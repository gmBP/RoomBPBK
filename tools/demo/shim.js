// ใช้แทน config.js ในหน้าตัวอย่าง: ส่งคำสั่งไปที่ระบบจำลองในหน้าหลักแทนการเรียก Apps Script
const API_URL = 'demo';
{
  const wait = {};
  let last = 0;
  const tell = (m) => parent.postMessage({ demo: true, ...m }, '*');
  window.fetch = (url, { body }) => new Promise((ok) => { const id = ++last; wait[id] = (text) => ok({ json: async () => JSON.parse(text) }); tell({ id, body }); });
  addEventListener('message', (e) => { if (e.source === parent && wait[e.data.id]) { wait[e.data.id](e.data.text); delete wait[e.data.id]; } });

  // ข้อมูลในเครื่องเก็บไว้ที่หน้าหลัก ส่งมาทางชื่อของเฟรม
  let data = {};
  try { data = JSON.parse(window.name) || {}; } catch (e) { /* เปิดหน้านี้เองโดยไม่ผ่านหน้าหลัก */ }
  const area = { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; tell({ data }); }, removeItem: (k) => { delete data[k]; tell({ data }); } };
  for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { value: area });

  window.print = () => tell({ say: 'หน้าตัวอย่างพิมพ์ไม่ได้ ระบบจริงจะเปิดหน้าต่างพิมพ์และบันทึกเป็น PDF ได้' });
  addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.getAttribute('href').startsWith('tel:')) return;
    e.preventDefault();
    if (a.href.startsWith('https://mail.google.com/')) tell({ say: 'หน้าตัวอย่างไม่ส่งอีเมลจริง กดปุ่ม "อีเมล" มุมขวาบนเพื่อดูรหัส' });
    else if (a.hasAttribute('download')) tell({ say: 'หน้าตัวอย่างดาวน์โหลดไฟล์ไม่ได้ ระบบจริงดาวน์โหลดได้ตามปกติ' }); else tell({ go: a.getAttribute('href') });
  }, true);
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.download) tell({ say: 'หน้าตัวอย่างดาวน์โหลดไฟล์ไม่ได้ ระบบจริงดาวน์โหลดได้ตามปกติ' }); else click.call(this); };
}
