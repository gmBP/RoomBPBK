// จำลองบริการของ Google Apps Script เท่าที่ระบบใช้ ใช้ได้ทั้งใน Node (ทดสอบ) และในเบราว์เซอร์ (หน้าทดลองใช้)
// crypto = { uuid(), hmac(text, key) → bytes, encode(bytes) → base64, decode(base64) → bytes }

function createGoogle({ crypto, clock, owner }) {
  const state = { mail: [], mailDown: false, books: {}, props: {}, cache: {}, files: {}, triggers: [] };

  class Sheet {
    constructor() { this.rows = []; this.max = 1000; }
    getLastRow() { let n = this.rows.length; while (n && !(this.rows[n - 1] || []).some(Boolean)) n--; return n; }
    getMaxRows() { return this.max; }
    insertRowAfter() { this.max += 1; }
    setFrozenRows() {}
    getRange(row, col, height, width) {
      if (row < 1 || row + height - 1 > this.max) throw new Error('range out of bounds');
      let text = false;
      const range = {
        setNumberFormat: (f) => { text = f === '@'; return range; },
        setFontWeight: () => range,
        setValues: (values) => {
          values.forEach((v, i) => {
            if (v.length !== width) throw new Error('width mismatch');
            v.forEach((x) => {
              if (x.length > 50000) throw new Error('cell too long');
              if (x.startsWith('=')) throw new Error('formula written: ' + x);
              if (!text) throw new Error('value could be auto-converted: ' + x);
            });
            this.rows[row - 1 + i] = v.slice();
          });
          return range;
        },
        clearContent: () => { for (let i = 0; i < height; i++) this.rows[row - 1 + i] = []; return range; },
        getDisplayValues: () => Array.from({ length: height }, (_, i) => Array.from({ length: width }, (_x, j) => (this.rows[row - 1 + i] || [])[j] || '')),
      };
      return range;
    }
  }
  class Book {
    constructor() { this.sheets = {}; }
    getId() { return 'book'; }
    getUrl() { return 'url'; }
    getSheetByName(n) { return this.sheets[n] || null; }
    insertSheet(n) { return (this.sheets[n] = new Sheet()); }
  }
  const driveFile = (id) => ({ getId: () => id, getBlob: () => state.files[id], setTrashed: () => { delete state.files[id]; } });

  const services = {
    Session: { getEffectiveUser: () => ({ getEmail: () => owner }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => state.props[k] || null, setProperty: (k, v) => { state.props[k] = v; }, deleteProperty: (k) => { delete state.props[k]; },
    }) },
    CacheService: { getScriptCache: () => ({
      get: (k) => (state.cache[k] && state.cache[k].until > clock.now() ? state.cache[k].v : null),
      put: (k, v, s) => { state.cache[k] = { v, until: clock.now() + s * 1000 }; },
      remove: (k) => { delete state.cache[k]; },
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => { if (state.mailDown) throw new Error('quota'); state.mail.push(m); } },
    SpreadsheetApp: { flush() {}, openById: (id) => state.books[id], create: () => (state.books.book = new Book()) },
    DriveApp: {
      createFolder: () => ({ getId: () => 'folder' }),
      getFolderById: (id) => {
        if (id !== 'folder') throw new Error('no folder');
        return { createFile: (blob) => { const f = crypto.uuid(); state.files[f] = blob; return driveFile(f); } };
      },
      getFileById: driveFile,
    },
    ScriptApp: {
      getProjectTriggers: () => state.triggers.map((name) => ({ getHandlerFunction: () => name })),
      newTrigger: (name) => { const t = { timeBased: () => t, everyDays: () => t, atHour: () => t, inTimezone: () => t, create: () => { state.triggers.push(name); } }; return t; },
    },
    Utilities: {
      base64Decode: crypto.decode,
      base64Encode: crypto.encode,
      base64EncodeWebSafe: (b) => crypto.encode(b).replace(/\+/g, '-').replace(/\//g, '_'),
      computeHmacSha256Signature: crypto.hmac,
      newBlob: (bytes, type, name) => ({ getBytes: () => bytes, getContentType: () => type, getName: () => name }),
      getUuid: crypto.uuid,
      sleep: (ms) => clock.sleep(ms),
      formatDate: (d, tz, f) => {
        if (tz !== 'Asia/Bangkok' || f !== 'yyyy-MM-dd HH:mm:ss') throw new Error('unexpected format');
        return new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
      },
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (text) => { const out = { text, setMimeType: () => out }; return out; },
    },
  };
  return { state, services, Book };
}

if (typeof module !== 'undefined') module.exports = { createGoogle };
