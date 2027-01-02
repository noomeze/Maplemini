# MapleStory Mini — แยกไฟล์

โครงสร้าง:
- `index.html` — โครงสร้างหน้าเว็บ
- `style.css` — CSS
- `config.js` — ค่าคงที่และข้อมูลเกม (VIP, อาชีพ, ธาตุ, ไอเทม, แผนที่ ฯลฯ)
- `effects.js` — Pixel FX และ Audio Engine
- `main.js` — ระบบเกมหลักและการเชื่อมต่อ Firebase
- `town.js` — ระบบเมืองเฮเนซิส ผู้เล่นออนไลน์ แพลตฟอร์ม 4 ชั้น และจุดโต้ตอบ

## การเชื่อมต่อเมือง
ไฟล์ `town.js` อยู่ที่โฟลเดอร์รากเดียวกับ `index.html` ตาม import เดิมของโปรเจกต์
มีการเพิ่มเมธอดเชื่อมต่อ `drawBackgroundProps`, `drawForegroundProps` และ `setSpawnOffsetY` ให้ตรงกับจุดเรียกใช้ใน `main.js` โดยคงระบบเมืองเดิมไว้

## วิธีเปิด
ต้องเปิดผ่านเว็บเซิร์ฟเวอร์ (ไม่ควรเปิด `index.html` ด้วย `file://`) เพราะใช้ JavaScript ES Modules และ Firebase


หมายเหตุ: ชุดนี้จัดไฟล์ JavaScript ไว้ในโฟลเดอร์หลักทั้งหมด เพื่อให้ตรงกับการอัปโหลด GitHub แบบในภาพ (index.html, main.js, config.js, effects.js, town.js อยู่ระดับเดียวกัน)
