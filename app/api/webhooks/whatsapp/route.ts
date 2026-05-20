import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { rateLimit } from "@/lib/middleware/rate-limit";
import { logger } from "@/lib/monitoring/logger";

function verifyMetaSignature(body: string, signature: string): boolean {
  const appSecret = process.env.META_APP_SECRET;

  if (!appSecret) {
    if (process.env.NODE_ENV === "production") {
      logger.error("META_APP_SECRET is not set — rejecting all WhatsApp requests");
      return false;
    }
    return true; // Dev-only: allow without secret
  }

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(body).digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}

// Meta webhook verification (GET) — required during setup
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    token === process.env.META_WEBHOOK_VERIFY_TOKEN &&
    challenge
  ) {
    logger.info("WhatsApp webhook verified successfully");
    return new NextResponse(challenge, { status: 200 });
  }

  logger.warn("WhatsApp webhook verification failed", { mode, hasToken: !!token });
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

// Incoming messages (POST)
export async function POST(req: NextRequest) {
  // Rate limit: 500 req/min (WhatsApp can be high volume)
  const limited = await rateLimit(req, { prefix: "whatsapp", maxRequests: 500, windowSec: 60 });
  if (limited) return limited;

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";

  if (!verifyMetaSignature(rawBody, signature)) {
    logger.warn("WhatsApp webhook: invalid signature", { ip: req.headers.get("x-forwarded-for") });
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  logger.info("WhatsApp webhook received", { objectType: payload.object });

  // TODO (Phase 2): route to workspace by phone number ID, run agent tools
  // Handler: lib/chat/whatsapp/webhook-handler.ts

  // Meta requires 200 within 20s
  return NextResponse.json({ status: "ok" });
}
