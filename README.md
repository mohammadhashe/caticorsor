# Cat Cursor
![The cat](docs/demo.gif)

[**⬇ Download for Windows / دانلود برای ویندوز**](../../releases/latest)

**Release:** set `version` in package.json, then push a matching tag (`git tag v1.3.0 && git push origin v1.3.0`). Installed copies update themselves from GitHub Releases; the portable exe does not.

**انتشار:** نسخه را در package.json تغییر دهید و تگ همان نسخه را push کنید. نسخهٔ نصبی خودش آپدیت می‌شود.
A small cat, drawn entirely in code, that follows your pointer on Windows.

**Run locally** (Node 20+): `npm install`, then `npm start`. Test: `npm test`. Build: `npm run dist` (output in `dist/`).

**GitHub Actions:** every push builds on Windows and uploads the artifact `cat-cursor-windows` (Actions tab → run → Artifacts).

**Use:** run the Setup exe (no admin) or the Portable exe. Right-click the tray cat for pause, color, size, sound, start with Windows and quit. Click the cat to make it purr; click elsewhere and it swats. Sound is off by default.

**Limits:** the exe is unsigned, so SmartScreen may warn (More info → Run anyway). Exclusive-fullscreen games cover the cat. Clicks inside admin apps may not be detected.

**New:** sits on the active window, hunts a fast pointer, yarn and fish (tray), Ctrl+drag to carry, types along (key contents are never read), break reminder, focus mode, personalities, patterns and hats, hides in fullscreen.

---
<div dir="rtl">

## گربهٔ نشانگر
گربه‌ای کوچک که کاملاً با کد رسم می‌شود و در ویندوز دنبال موس می‌آید.

**اجرا روی سیستم خودتان** (Node نسخهٔ ۲۰ به بالا): اول `npm install` و بعد `npm start`. ساخت فایل exe با `npm run dist` (خروجی در پوشهٔ `dist`).

**گیت‌هاب:** با هر push نسخهٔ ویندوز ساخته می‌شود. از تب Actions، اجرای موردنظر را باز کنید و فایل `cat-cursor-windows` را دانلود کنید.

**نصب و استفاده:** فایل Setup (بدون دسترسی ادمین) یا Portable را اجرا کنید. روی آیکون گربه کنار ساعت راست‌کلیک کنید تا منو باز شود. کلیک روی گربه باعث خرخر می‌شود و کلیک جای دیگر باعث پنجه زدن. صدا در حالت پیش‌فرض خاموش است.

**محدودیت‌ها:** فایل امضای دیجیتال ندارد و ممکن است SmartScreen هشدار بدهد (More info و بعد Run anyway). بازی‌های تمام‌صفحه گربه را می‌پوشانند.

**تازه‌ها:** نشستن روی پنجرهٔ فعال، شکار موس، کاموا و ماهی از منوی تری، بلندکردن با Ctrl و کشیدن، تایپ‌کردن همراه شما (محتوای کلیدها خوانده نمی‌شود)، یادآور استراحت، حالت تمرکز، شخصیت، طرح و کلاه، و پنهان‌شدن در حالت تمام‌صفحه.

</div>
