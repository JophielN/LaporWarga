# Image produksi LaporWarga — dipakai di Railway, Render, atau VPS.
# Foto disimpan di UPLOAD_DIR (default /data/uploads): pasang disk/volume permanen ke /data.

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma butuh OpenSSL
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# 1) Semua dependensi untuk build
FROM base AS deps
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# DATABASE_URL palsu hanya agar "prisma generate" (postinstall) bisa jalan saat build
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm ci

# 2) Build aplikasi
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm run build

# 3) Image akhir: hanya dependensi produksi + hasil build
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    UPLOAD_DIR=/data/uploads
COPY package.json package-lock.json prisma.config.ts next.config.ts ./
COPY prisma ./prisma
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
RUN mkdir -p /data/uploads && chown -R node:node /data /app/.next

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Terapkan migrasi database lalu jalankan server
CMD ["npm", "run", "start:prod"]
