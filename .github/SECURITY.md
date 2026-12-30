# امنیت و حریم خصوصی | Security Policy

<div dir="rtl">

**RAYA Studio | رایا** با رویکرد **محلی و آفلاین (Local-First)** طراحی شده است:

- **سرویس محلی محدود به Loopback**: سرور HTTP/WebSocket به‌صورت پیش‌فرض فقط روی `127.0.0.1:18765` گوش می‌دهد و در برابر درخواست‌های غیرهم‌مبدأ (Origin / CSRF guard) محافظت می‌شود.
- **رمز OBS WebSocket ذخیره نمی‌شود**: رمز اتصال محلی روی پورت `4455` فقط در حافظهٔ همان نشست نگه داشته می‌شود و روی دیسک یا فایل پروژه ذخیره نمی‌شود.
- **پردازش گفتار ۱۰۰٪ آفلاین**: موتور WebAssembly پروژهٔ TinyASR و مدل فارسی (`fa.tzf`) به‌همراه Silero VAD داخل یک Web Worker محلی اجرا می‌شوند و صدا به هیچ سرویس بیرونی ارسال نمی‌شود.
- **ایمن‌سازی فایل‌های بارگذاری‌شده**: فایل‌های تصویر و SVG ورودی از نظر نوع، حجم، ابعاد و محتوای امن اعتبارسنجی می‌شوند.
- **پشتیبانی از نسخه‌ها**: اصلاحات امنیتی روی آخرین نسخهٔ منتشرشده (در حال حاضر **`0.17.x`**) اعمال می‌شوند.

## گزارش آسیب‌پذیری امنیتی

اگر مشکل امنیتی پیدا کردید، لطفاً آن را در یک Issue عمومی منتشر نکنید و اطلاعات حساس (مانند رمز OBS یا توکن‌ها) را در گزارش‌ها درج نکنید. به‌صورت خصوصی با نگهدارندهٔ مخزن (`@shahinzam101`) تماس بگیرید یا از بخش **Security Advisories** گیت‌هاب (در صورت فعال بودن) استفاده کنید.

</div>

---

**English Summary:** RAYA Studio runs strictly on loopback (`127.0.0.1:18765`) with Origin/CSRF checks, never persists your OBS WebSocket password, and performs Persian speech recognition fully offline in a local Web Worker. Please avoid posting secrets or unpatched vulnerabilities in public issues; contact `@shahinzam101` directly to report a security issue.
