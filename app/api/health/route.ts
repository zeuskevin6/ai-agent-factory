import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
// Vercel: disable caching so this always reflects live state
export const revalidate = 0;

export async function GET() {
  const start = Date.now();
  const checks: Record<string, { ok: boolean; latencyMs?: number; error?: string }> = {};

  // Database check
  try {
    const dbStart = Date.now();
    await db.$queryRaw`SELECT 1`;
    checks.database = { ok: true, latencyMs: Date.now() - dbStart };
  } catch (err) {
    checks.database = {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown DB error",
    };
  }

  // Env var sanity check (no secret values exposed)
  const requiredEnvVars = [
    "DATABASE_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    "VAPI_API_KEY",
    "META_WHATSAPP_TOKEN",
    "OPENAI_API_KEY",
  ];
  const missingEnv = requiredEnvVars.filter((k) => !process.env[k]);
  checks.config = {
    ok: missingEnv.length === 0,
    error: missingEnv.length > 0 ? `Missing: ${missingEnv.join(", ")}` : undefined,
  };

  const allOk = Object.values(checks).every((c) => c.ok);
  const status = allOk ? 200 : 503;

  return NextResponse.json(
    {
      status: allOk ? "ok" : "degraded",
      uptime: process.uptime(),
      totalLatencyMs: Date.now() - start,
      checks,
      version: process.env.npm_package_version ?? "0.1.0",
    },
    { status }
  );
}
