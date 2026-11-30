# ระบบการเงินและการอนุมัติเบิกจ่าย — Frontend (GitHub Pages)

หน้าเว็บสแตนด์อโลน (HTML/CSS/JS) ที่เรียก JSON API ของ Google Apps Script ด้วย `fetch()` แทน iframe / `google.script.run`

- `index.html` — หน้าเว็บ (สร้างอัตโนมัติจาก `Index.html` ของโปรเจกต์ Apps Script ด้วย `tools/build_frontend.js`)
- `api.js` — ตัวกลางแทน `google.script.run` (POST `text/plain`, `redirect: follow`, ไม่ส่งคุกกี้ข้ามโดเมน)

รองรับพารามิเตอร์จากลิงก์ LINE: `?tab=approval` (หรือ `?page=`), `?reqId=REQ-...` (หรือ `?id=`), `?filter=pending` (หรือ `?status=`)
