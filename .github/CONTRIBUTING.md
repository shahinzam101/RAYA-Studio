# مشارکت در رایا استودیو | Contributing

<div dir="rtl">

از همراهی شما برای بهتر کردن **RAYA Studio | رایا** سپاسگزاریم. پیش از ارسال تغییر یا Pull Request، نگاهی به فایل‌های [AGENTS.md](../AGENTS.md) و [فهرست مستندات](../docs/README.md) بیندازید.

## پیش‌نیازهای محیط توسعه

- **Go 1.26+** (برای اجرای تست‌های `-race` کامپایلر C سازگار با x64 لازم است)
- **Node.js 22+** و `npm`
- **ویندوز x64** برای ساخت نهایی با `windres.exe` (از MinGW-w64) و نصب‌کنندهٔ **Inno Setup 6.3+**

## راه‌اندازی و بررسی محلی

</div>

```powershell
Set-Location app
npm ci
go mod download

# Checks
npm run typecheck
npm run check:js
node --test tests/obs.test.js
go vet ./...
go test -race -count=1 ./...

# Isolated dev server (never touches %APPDATA%)
go run . -no-browser -addr 127.0.0.1:18766 -data-dir .\.test-data
```

<div dir="rtl">

## اصول کلیدی پروژه

- **حفظ شفافیت `/overlay`**: خروجی OBS حتی هنگام اتصال مجدد یا راه‌اندازی تازه باید کاملاً شفاف بماند.
- **جداسازی Preview و LIVE**: ویرایش طرح‌ها و پروژه‌های غیرفعال نباید خروجی روی آنتن را تغییر دهد.
- **استقلال تم**: ظاهر نرم‌افزار (App Theme) کاملاً مستقل از تم پخش هر پروژه (Broadcast Theme) است.
- **بدون وابستگی ابری در اجرا**: رایا برای گرافیک و تبدیل گفتار فارسی (TinyASR) کاملاً آفلاین کار می‌کند.
- **حفظ رفتار قبلی و تست**: پیش از ثبت تغییرات، همهٔ تست‌های Go و بررسی‌های JS/TS باید با موفقیت پاس شوند.

## ساخت نسخهٔ دسکتاپ ویندوز

</div>

```powershell
cmd /c build-desktop.bat
ISCC.exe packaging\inno\RAYA-Studio.iss
```

---

**English Summary:** From the app directory, install dependencies with `npm ci` and `go mod download`, verify with `npm run typecheck`, `npm run check:js`, `node --test tests/obs.test.js`, `go vet ./...`, and `go test -race -count=1 ./...`, and keep `/overlay` transparency, Preview/LIVE isolation, and offline execution intact. See [AGENTS.md](../AGENTS.md) for detailed architecture rules.
