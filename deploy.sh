#!/usr/bin/env bash
# استقرار سامانه روی سرور — 130.185.73.157:8094
# استفاده: ./deploy.sh          (اجرای استقرار)
#         SEED_DB=true ./deploy.sh   (با داده نمونه — فقط بار اول)

set -e
cd "$(dirname "$0")"

echo "== 1) دریافت آخرین تغییرات از مخزن =="
git pull origin main || git pull || true

echo "== 2) ساخت و اجرای سرویس‌ها (پورت 8094) =="
docker compose up -d --build

echo "== 3) وضعیت سرویس‌ها =="
docker compose ps

echo "انجام شد. سامانه روی آدرس http://130.185.73.157:8094 در دسترس است."
echo "ورود مدیر: admin / admin123"
