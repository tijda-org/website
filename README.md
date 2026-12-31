# เว็บไซต์ TIJDA (www.tijda.org)

เนื้อหาทั้งหมดอยู่ในไฟล์ `.md` ส่วนไฟล์ HTML ถูกสร้างจาก `.md` โดยอัตโนมัติ จึงไม่ต้องแก้ HTML เอง

## แก้เนื้อหา

1. แก้ไฟล์ใน `content/th` แล้วแก้ไฟล์ชื่อเดียวกันใน `content/en`
2. ดูผลด้วย Live Server ใน VS Code หน้าเว็บบนเครื่องจะอ่าน `.md` ล่าสุดเสมอ
3. สร้าง HTML ใหม่ด้วยคำสั่ง `node tools/build.mjs` ในโฟลเดอร์นี้ (ต้องมี Node.js 20 ขึ้นไป)
4. อัปโหลดขึ้น GitHub

ถ้าข้ามข้อ 3 เว็บจริงจะยังแสดงเนื้อหาเดิม

| ต้องการ | แก้ที่ |
|---|---|
| เพิ่ม ลบ หรือสลับส่วนในหน้า | บรรทัด `![[sections/...]]` ในไฟล์ของหน้า เช่น `home.md` |
| ข้อความในแต่ละส่วน | `sections/` และ `activities/` |
| เมนู ชื่อเว็บ ท้ายเว็บ | `site.md` |
| ข่าว | สร้างไฟล์ใน `news/` ตามแบบ `website-open.md` แล้วใส่ `![[news/ชื่อไฟล์.md]]` ใน `sections/news-latest.md` และ `sections/news-all.md` |
| รายชื่อผู้สมัคร | `sections/applicants.md` |
| รูปกรรมการ | วางรูป 1:1 ทับไฟล์เดิมใน `img/committee` |

### รูปแบบที่ใช้ใน .md

- ปุ่ม `**[ข้อความ](membership.md)**` ลิงก์ `[ข้อความ](about.md)` รูป `![คำอธิบาย](img/ชื่อไฟล์.jpg)`
- `layout:` เลือกได้ `text`, `list`, `columns`, `people`, `steps`, `accordion`, `post` (`list` `columns` `people` `steps` `accordion` แยกแต่ละรายการด้วย `###`)
- ใน `accordion` บรรทัดที่มีแต่รูป `![คำบรรยาย](img/...)` จะแสดงเป็นรูปย่อที่ขยายเมื่อชี้เมาส์
- `collapse: closed` หรือ `open` ทำให้ซ่อนและแสดงได้ทั้งส่วน (ค่าคือสถานะตอนเปิดหน้า)
- `background: tint` พื้นสีอ่อน
- `sample: true` แสดงป้าย "ข้อมูลตัวอย่าง"
- `description:` คำอธิบายสำหรับผลค้นหา ถ้าไม่ใส่จะใช้ `lead`
- `logo:` ในไฟล์ของหน้า แสดงโลโก้แทนรูปแถบสีด้านขวาบน
- `event_start:` และ `event_end:` (เช่น `2027-01-31`) ในไฟล์ของหน้ากิจกรรม ส่งวันจัดงานให้ Google เมื่อประกาศวันแล้ว
- `figure:` รูปแถบสี ใส่หลายชื่อคั่นด้วยจุลภาคเพื่อสลับอัตโนมัติ ชื่อรูปทั้งหมดอยู่ใน `js/shapes.js`

## เผยแพร่ครั้งแรก

1. อัปโหลดทุกไฟล์ในโฟลเดอร์นี้ไปที่ชั้นบนสุดของ `tijda-org/website` รวมไฟล์ `.nojekyll` และ `CNAME`
2. ใน GitHub ไปที่ Settings > Pages ช่อง Custom domain ต้องเป็น `www.tijda.org` และเปิด Enforce HTTPS
3. ส่ง `https://www.tijda.org/sitemap.xml` ใน Google Search Console และ Bing Webmaster Tools

### ให้ GitHub สร้าง HTML ให้อัตโนมัติ (ไม่บังคับ)

เมื่อเปิดใช้แล้ว ไม่ต้องรัน `node tools/build.mjs` เองอีก

1. คัดลอก `tools/github-deploy.yml` ไปไว้ที่ `.github/workflows/deploy.yml` แล้วอัปโหลดขึ้น GitHub
2. ใน Settings > Pages > Source เลือก **GitHub Actions**

## โครงสร้าง

```
content/     เนื้อหา .md แยกตามภาษา
css/ js/ img/
tools/       ตัวสร้างหน้าเว็บ (build.mjs, render.js) และแบบ github-deploy.yml
*.html en/   หน้าเว็บที่สร้างแล้ว (ไทยอยู่ชั้นบนสุด อังกฤษอยู่ใน en/)
sitemap.xml robots.txt llms.txt llms-full.txt   สร้างอัตโนมัติ
```
