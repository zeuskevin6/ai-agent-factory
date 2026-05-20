import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { assertWorkspaceAccess } from "@/lib/tenancy/rls";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { agentId, workspaceId, messages } = await req.json();

  const access = await assertWorkspaceAccess(userId, workspaceId);
  if (!access) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const agent = await db.agent.findFirst({
    where: { id: agentId, workspaceId },
    include: { template: true },
  });
  if (!agent) return NextResponse.json({ error: "Agent not found" }, { status: 404 });

  const overrides = (agent.overridesJson as Record<string, unknown>) ?? {};
  const spec = (agent.template?.specJson as Record<string, unknown>) ?? {};

  const systemPrompt = [
    `You are ${overrides.businessName ?? spec.businessName ?? "an AI assistant"}.`,
    overrides.customPrompt ?? spec.defaultPrompt ?? "Be helpful, friendly and concise.",
    "\n[PREVIEW MODE — this is a test conversation, not a real customer]",
  ].join("\n");

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "OpenAI not configured" }, { status: 500 });
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.5,
      max_tokens: 300,
      messages: [
        { role: "system", content: systemPrompt },
        ...(messages as { role: string; content: string }[]),
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: `OpenAI error: ${err}` }, { status: 502 });
  }

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content ?? "Sorry, no response.";

  return NextResponse.json({ reply });
}
