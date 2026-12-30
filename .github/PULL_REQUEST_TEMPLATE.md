## خلاصه / Summary

<!-- چه تغییری انجام شده و چرا؟ -->

## بخش‌های متأثر / Affected Areas

- [ ] Go Backend (`internal/`, `main.go`)
- [ ] Frontend / TypeScript UI (`web/_ts/`, `web/`)
- [ ] Broadcast Graphics / Overlay (`web/graphics.js`, `/overlay`, `/lcd`, `/prompt`)
- [ ] Captions / Podcast / OBS Sync
- [ ] Packaging / Installer / Docs

## چک‌لیست بررسی / Verification Checklist

- [ ] `npm run typecheck`
- [ ] `npm run check:js`
- [ ] `node --test tests/obs.test.js`
- [ ] `go vet ./...`
- [ ] `go test -race -count=1 ./...`
- [ ] شفافیت `/overlay` و جداسازی **Preview / LIVE** حفظ شده است
- [ ] ظاهر پنل (App Theme) با تم پخش پروژه (Broadcast Theme) مستقل باقی مانده است
- [ ] در صورت تغییر رفتار کاربری، `docs/CHANGELOG.md` یا مستندات مرتبط به‌روز شده‌اند
