﻿# ==================================================================
#  اسکریپت به‌روزرسانی سامانه 1605 — سرور ویندوز (بدون داکر)
#  اجرا در PowerShell:
#    powershell -ExecutionPolicy Bypass -File C:\1605\scripts\update-survey.ps1
#
#  هشدار مهم: اگر npm روی سرور با omit=dev یا production=true پیکربندی
#  شده باشد، devDependencies نصب نمی‌شوند و build با خطای
#  «Cannot find module '@tailwindcss/postcss'» شکست می‌خورد؛ برای همین
#  همهٔ نصب‌ها با --include=dev انجام می‌شوند. برای حذف دائمی این تنظیم:
#    npm config delete omit
#    npm config delete production
#
#  قواعد این اسکریپت:
#   1) قبل از build برنامه با pm2 stop متوقف می‌شود (قفل DLL موتور Prisma در ویندوز)
#   2) next build پوشهٔ .next را پاک می‌کند؛ قبل از build از نسخهٔ در حالِ
#      اجرا بکاپ گرفته می‌شود و در صورت شکست، نسخهٔ قبلی بازگردانی می‌شود
#   3) npm install فقط وقتی package.json تغییر کرده باشد اجرا می‌شود
# ==================================================================

Set-Location C:\1605
$ErrorActionPreference = "Stop"

function Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }

Step "1/9) دریافت کد جدید از گیت‌هاب"
git pull
if ($LASTEXITCODE -ne 0) { throw "git pull ناموفق بود" }

$pkgHash = (Get-FileHash package.json).Hash
$lastHash = if (Test-Path .last-install) { (Get-Content .last-install -Raw).Trim() } else { "" }

if ($pkgHash -ne $lastHash) {
    Step "2/9) package.json تغییر کرده است — نصب تمیز وابستگی‌ها"
    Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
    npm install --include=dev
    if ($LASTEXITCODE -ne 0) { throw "npm install ناموفق بود" }
    npm install --include=dev -D @tailwindcss/postcss tailwindcss
    if ($LASTEXITCODE -ne 0) { throw "نصب بسته‌های Tailwind ناموفق بود" }
    $pkgHash | Out-File .last-install -Encoding ascii
} else {
    Write-Host "package.json تغییر نکرده است — نصب وابستگی‌ها رد شد." -ForegroundColor Yellow
}

Step "3/9) به‌روزرسانی کلاینت Prisma"
npx prisma generate

Step "4/9) اعمال تغییرات دیتابیس (داده‌های فعلی حفظ می‌شود)"
npx prisma db push

Step "5/9) Seed داده مرجع نظرسنجی (استان‌ها، سؤال‌ها، نقش‌ها، ماتریس)"
npx --yes tsx scripts/seed-survey.ts

Step "6/9) توقف برنامه، بررسی وابستگی‌ها و بکاپ نسخهٔ در حالِ اجرا"
pm2 stop app1605

if (-not (Test-Path node_modules\@tailwindcss\postcss)) {
    Write-Host "بستهٔ @tailwindcss/postcss یافت نشد — نصب می‌شود..." -ForegroundColor Yellow
    npm install --include=dev -D @tailwindcss/postcss tailwindcss
}

$backup = "C:\1605\.deploy-backup"
if (Test-Path .next\standalone\server.js) {
    Remove-Item -Recurse -Force $backup -ErrorAction SilentlyContinue
    Copy-Item -Recurse -Force .next\standalone $backup
}

Step "7/9) ساخت نسخه پروداکشن"
npx next build
if ($LASTEXITCODE -ne 0) {
    Write-Host "خطا: build ناموفق بود." -ForegroundColor Red
    if (Test-Path "$backup\server.js") {
        Remove-Item -Recurse -Force .next\standalone -ErrorAction SilentlyContinue
        Copy-Item -Recurse -Force $backup .next\standalone
        pm2 restart app1605
        Write-Host "نسخهٔ قبلی بازگردانی و اجرا شد؛ علت خطای build را بررسی کنید." -ForegroundColor Yellow
    } else {
        Write-Host "بکاپی موجود نیست؛ باید build دستی تکرار شود." -ForegroundColor Red
    }
    exit 1
}

Step "8/9) کپی فایل‌های کنار نسخه standalone"
Copy-Item -Recurse -Force .next\static .next\standalone\.next\
Copy-Item -Recurse -Force public .next\standalone\
Copy-Item -Recurse -Force node_modules\.prisma .next\standalone\node_modules\
Copy-Item -Force .env .next\standalone\

Step "9/9) اجرای برنامه و بررسی وضعیت"
pm2 restart app1605
Start-Sleep -Seconds 4
pm2 status
pm2 logs app1605 --lines 15 --nostream
pm2 save

Write-Host "`nتمام شد — اگر وضعیت app1605 «online» بود، سامانه روی http://130.185.73.157:8094 به‌روز است." -ForegroundColor Green
Write-Host "بررسی: ورود با ادمین ← منوی «نظرسنجی» (داشبورد، سه فرم ثبت، آرشیو، انتقادات، الگو، سطح دسترسی، کلیدهای وب‌سرویس)" -ForegroundColor Green
