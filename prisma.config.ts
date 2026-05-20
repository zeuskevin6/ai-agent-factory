import { defineConfig } from "prisma/config";

// Prisma reads `.env` by default. Next.js uses `.env.local`. Load it
// explicitly so DATABASE_URL / DIRECT_URL are populated for `prisma db push`,
// `prisma migrate`, and `prisma generate`.
//
// process.loadEnvFile is available on Node 20.12+ (Next.js 16 requires >= 20.9
// but the loadEnvFile backport is in 20.12). Falls back silently if .env.local
// is absent or the API is unavailable.
try {
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env.local");
  }
} catch {
  // .env.local doesn't exist — Prisma will fall back to .env or env vars
}

export default defineConfig({
  schema: "./prisma/schema.prisma",
  // datasource.url is used by `prisma migrate` and `prisma db push`.
  // Use DIRECT_URL (non-pooled) so migrations bypass PgBouncer transaction mode.
  datasource: {
    url: process.env.DIRECT_URL ?? "",
  },
});
