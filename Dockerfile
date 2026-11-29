# ---------- مرحله ۱: وابستگی‌ها ----------
FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile
RUN bunx prisma generate

# ---------- مرحله ۲: ساخت نسخه تولید ----------
FROM oven/bun:1 AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=file:/app/db/custom.db
RUN bun run build
# این تصویر برای اجرای prisma db push و seed نیز استفاده می‌شود (docker-compose سرویس db-init)

# ---------- مرحله ۳: اجرا ----------
FROM oven/bun:1-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8094
ENV HOSTNAME=0.0.0.0
ENV DATABASE_URL=file:/app/db/custom.db
RUN mkdir -p /app/db
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 8094
CMD ["bun", "server.js"]
