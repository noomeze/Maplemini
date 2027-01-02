MapleStory Mini - แก้ปัญหา TOWN_MAP_ID is not defined

ให้นำไฟล์ทั้ง 3 ไฟล์นี้ไปแทนที่ไฟล์เดิมในตำแหน่งเดิมของ GitHub Repository:
- config.js
- town.js
- main.js

สาเหตุที่แก้:
- ย้ายการประกาศ TOWN_MAP_ID ให้เป็น export กลางใน config.js
- town.js import TOWN_MAP_ID จาก config.js
- main.js import TOWN_MAP_ID จาก config.js แทน town.js

ตรวจสอบแล้ว:
- node --check config.js ผ่าน
- node --check town.js ผ่าน
- node --check main.js ผ่าน

หมายเหตุ: เป็นการตรวจ Syntax และการเชื่อมโยงชื่อ export/import ของไฟล์ที่ได้รับเท่านั้น
ยังไม่ได้ทดสอบการล็อกอิน Firebase และการเล่นจริงในเบราว์เซอร์
