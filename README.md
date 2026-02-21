# STL Viewer (3D Printer Bed 20x20 cm)

This is a minimal static web viewer that:
- โหลดไฟล์ STL
- แสดงบน "เตียง" ขนาด 200 x 200 mm (20 x 20 cm)
- หมุน/ซูมด้วยเมาส์หรือสัมผัส
- ปุ่ม view presets และ Fit-to-bed
- คลิกเพื่อเลือกโมเดล (ไฮไลท์)

การใช้งาน (สั้น):
1. เปิด `index.html` ในเบราว์เซอร์สมัยใหม่ (Chrome/Edge/Firefox)
2. หรือ serve โฟลเดอร์ด้วย static server (แนะนำ):

```bash
npx serve ./project
# หรือ
python -m http.server --directory project 8000
```

หมายเหตุ: หน้าใช้ Three.js จาก CDN (module). ถ้าอยากแพ็กเป็นโปรเจค Node หรือเพิ่มคุณสมบัติอื่น ๆ บอกได้เลย.

วิธีรัน (Windows) — สคริปต์อัตโนมัติ
 - ถ้าต้องการไฟล์สั่งรันอัตโนมัติ ผมเพิ่มสองไฟล์ในโฟลเดอร์ `project`:
	 - `start-server.bat` — สร้างหน้าต่าง CMD ใหม่รัน `python -m http.server 8000` แล้วเปิดเบราว์เซอร์ที่ `http://localhost:8000/`.
	 - `start-server.ps1` — PowerShell เวอร์ชันเดียวกัน (ใช้ `Start-Process`).
 - การใช้งาน: เปิด File Explorer ไปที่โฟลเดอร์ `project` แล้วดับเบิลคลิก `start-server.bat` (หรือรัน `start-server.ps1` ใน PowerShell ด้วยสิทธิ์ปกติ). 
 - หมายเหตุสำคัญ: อย่าเปิด URL เป็น `/project/index.html` ถ้าคุณรันสคริปต์จากภายในโฟลเดอร์ `project` — ให้เปิดที่ `http://localhost:8000/` แทน.

ถ้ายังติดปัญหา 404 ให้รันคำสั่งเหล่านี้ใน PowerShell เพื่อยืนยันตำแหน่งไฟล์ แล้วส่งผลลัพธ์มาให้ผมตรวจ:

```powershell
Get-Location
Get-ChildItem -Name
Get-ChildItem .\index.html
```

ผมพร้อมช่วยสร้างไฟล์ `.bat` ที่เปิดพาธอื่นหรือรันพอร์ตต่าง ๆ ให้ตามต้องการ
