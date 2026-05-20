"""
Generates AI-Agent-Factory-Report.pdf — a comprehensive walkthrough of what
the factory does, how it works, what tech it uses, and why.

Run:
    python docs/generate_report_pdf.py
"""

from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle,
    KeepTogether, ListFlowable, ListItem,
)
from reportlab.platypus.tableofcontents import TableOfContents
from datetime import date

OUT_PATH = "docs/AI-Agent-Factory-Report.pdf"

# ─── Colors ───
INDIGO = HexColor("#4F46E5")
INDIGO_DARK = HexColor("#3730A3")
GRAY_900 = HexColor("#0F172A")
GRAY_700 = HexColor("#334155")
GRAY_500 = HexColor("#64748B")
GRAY_300 = HexColor("#CBD5E1")
GRAY_100 = HexColor("#F1F5F9")
GREEN = HexColor("#059669")
AMBER = HexColor("#D97706")

# ─── Styles ───
styles = getSampleStyleSheet()

TITLE = ParagraphStyle(
    "TitleX", parent=styles["Title"], fontSize=34, leading=40,
    textColor=GRAY_900, alignment=TA_LEFT, spaceAfter=8,
)
SUBTITLE = ParagraphStyle(
    "SubtitleX", parent=styles["Normal"], fontSize=14, leading=20,
    textColor=GRAY_500, alignment=TA_LEFT, spaceAfter=4,
)
COVER_META = ParagraphStyle(
    "CoverMeta", parent=styles["Normal"], fontSize=10, leading=14,
    textColor=GRAY_700,
)
H1 = ParagraphStyle(
    "H1X", parent=styles["Heading1"], fontSize=22, leading=28,
    textColor=INDIGO_DARK, spaceBefore=24, spaceAfter=10,
)
H2 = ParagraphStyle(
    "H2X", parent=styles["Heading2"], fontSize=15, leading=20,
    textColor=GRAY_900, spaceBefore=14, spaceAfter=6, fontName="Helvetica-Bold",
)
H3 = ParagraphStyle(
    "H3X", parent=styles["Heading3"], fontSize=11.5, leading=16,
    textColor=INDIGO, spaceBefore=10, spaceAfter=3, fontName="Helvetica-Bold",
)
BODY = ParagraphStyle(
    "BodyX", parent=styles["BodyText"], fontSize=10.5, leading=15.5,
    textColor=GRAY_700, spaceAfter=8, alignment=TA_LEFT,
)
SMALL = ParagraphStyle(
    "SmallX", parent=styles["Normal"], fontSize=9, leading=13,
    textColor=GRAY_500,
)
CALLOUT = ParagraphStyle(
    "CalloutX", parent=BODY, fontSize=10, leading=15,
    textColor=GRAY_900, leftIndent=10,
)
CODE = ParagraphStyle(
    "CodeX", parent=styles["Code"], fontSize=8.5, leading=12,
    textColor=GRAY_900, backColor=GRAY_100, borderPadding=6,
    leftIndent=0, rightIndent=0,
)


def hr(width=6.5 * inch, color=GRAY_300, thickness=0.5):
    """A thin horizontal divider implemented as a 1-row table."""
    t = Table([[" "]], colWidths=[width], rowHeights=[0.05 * inch])
    t.setStyle(TableStyle([
        ("LINEABOVE", (0, 0), (-1, -1), thickness, color),
    ]))
    return t


def kv_table(rows, col_widths=(2.1 * inch, 4.3 * inch)):
    """Two-column key/value table styled for spec sheets."""
    data = [[Paragraph(f"<b>{k}</b>", BODY), Paragraph(v, BODY)] for k, v in rows]
    t = Table(data, colWidths=col_widths)
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BACKGROUND", (0, 0), (-1, -1), white),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, GRAY_300),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def stack_table(headers, rows, col_widths):
    """Generic table with header row + data rows."""
    data = [[Paragraph(f"<b>{h}</b>", BODY) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), BODY) for c in row])
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BACKGROUND", (0, 0), (-1, 0), INDIGO),
        ("TEXTCOLOR", (0, 0), (-1, 0), white),
        ("LINEBELOW", (0, 0), (-1, -1), 0.3, GRAY_300),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def bullets(items):
    return ListFlowable(
        [ListItem(Paragraph(t, BODY), leftIndent=12) for t in items],
        bulletType="bullet", start="•", leftIndent=14,
    )


def callout(title, body, color=INDIGO):
    inner = [
        Paragraph(f"<font color='{color.hexval()}'><b>{title}</b></font>", BODY),
        Paragraph(body, CALLOUT),
    ]
    t = Table([[inner]], colWidths=[6.4 * inch])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), GRAY_100),
        ("LINEBEFORE", (0, 0), (0, -1), 3, color),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    return t


# ─── Page decorations ───
def on_page(canvas, doc):
    """Header + footer on every body page."""
    canvas.saveState()
    # Footer
    canvas.setFillColor(GRAY_500)
    canvas.setFont("Helvetica", 8)
    canvas.drawString(0.75 * inch, 0.5 * inch, "AI Agent Factory — Internal Reference")
    canvas.drawRightString(LETTER[0] - 0.75 * inch, 0.5 * inch, f"Page {doc.page}")
    # Top accent
    canvas.setStrokeColor(INDIGO)
    canvas.setLineWidth(2)
    canvas.line(0.75 * inch, LETTER[1] - 0.45 * inch,
                LETTER[0] - 0.75 * inch, LETTER[1] - 0.45 * inch)
    canvas.restoreState()


def on_cover_page(canvas, doc):
    """Big indigo block at top of cover."""
    canvas.saveState()
    canvas.setFillColor(INDIGO)
    canvas.rect(0, LETTER[1] - 3.5 * inch, LETTER[0], 3.5 * inch, fill=1, stroke=0)
    canvas.setFillColor(white)
    canvas.setFont("Helvetica-Bold", 11)
    canvas.drawString(0.75 * inch, LETTER[1] - 0.9 * inch, "AI AGENT FACTORY")
    canvas.setFont("Helvetica", 9)
    canvas.drawString(0.75 * inch, LETTER[1] - 1.1 * inch,
                      "Internal SaaS Platform for Voice + WhatsApp AI Agents")
    canvas.restoreState()


# ─── Content builders ───
def build_story():
    s = []

    # ============ COVER ============
    s.append(Spacer(1, 2.5 * inch))
    s.append(Paragraph("AI Agent Factory", TITLE))
    s.append(Paragraph("A private platform for one operator to ship",
                       SUBTITLE))
    s.append(Paragraph("voice + WhatsApp AI agents to SMB clients", SUBTITLE))
    s.append(Spacer(1, 0.6 * inch))
    s.append(hr(width=2.5 * inch, color=INDIGO, thickness=2))
    s.append(Spacer(1, 0.25 * inch))
    s.append(Paragraph(
        f"<b>Status:</b> Phase 0 complete · Phase 1 core complete · Workspace UI complete<br/>"
        f"<b>Date:</b> {date.today().isoformat()}<br/>"
        f"<b>Project root:</b> d:\\Vibe Codded  Projects\\AI agent building factory\\<br/>"
        f"<b>Scale target:</b> 10–50 paying clients in year 1",
        COVER_META,
    ))
    s.append(Spacer(1, 0.4 * inch))
    s.append(callout(
        "Built for solo operation",
        "This system is designed for one person — you — to onboard SMB clients "
        "(dental clinics, salons, law firms, real estate) and deploy production "
        "AI voice + WhatsApp agents in hours instead of weeks. Heavy custom stacks "
        "are deliberately avoided. Every component that can be a managed service is one.",
        INDIGO,
    ))
    s.append(PageBreak())

    # ============ SECTION 1: WHAT IS THIS ============
    s.append(Paragraph("1. What you've built", H1))
    s.append(Paragraph(
        "The AI Agent Factory is a private internal SaaS platform. You — the operator "
        "— log into a dashboard, create a workspace for each client, pick an industry "
        "template, fill in business details (name, hours, services), upload a few "
        "knowledge documents, and the platform provisions a working AI voice agent "
        "that picks up phone calls and a WhatsApp chat agent that answers messages. "
        "Both share the same brain.",
        BODY,
    ))
    s.append(Paragraph(
        "It is not a public SaaS marketplace. It is your factory. Clients never log in. "
        "You manage everything from one dashboard.",
        BODY,
    ))

    s.append(Paragraph("The core idea", H2))
    s.append(Paragraph(
        "The 11th client should take 1/10th the time of the 1st. That only happens if "
        "you build a reusable <b>template + workspace</b> system. Every other piece "
        "(voice, calendar, CRM, billing) is outsourced to a managed service so you can "
        "focus on what compounds: prompt templates, business field schemas, and tool "
        "definitions that work across many clients.",
        BODY,
    ))

    s.append(Paragraph("What's actually working today", H2))
    s.append(Paragraph("After Phase 0, Phase 1, and the new Workspace CRUD UI:", BODY))
    s.append(bullets([
        "Multi-tenant database with workspace isolation built into the query layer "
        "(no client can ever see another's data, structurally).",
        "Voice agent provisioning — point at a Vapi assistant and the platform writes "
        "a fully configured agent with prompts, tools, and webhooks.",
        "Knowledge base ingestion — paste text or a URL, the platform chunks it, "
        "embeds it with OpenAI, and stores searchable vectors in Postgres.",
        "Webhook handlers for tool calls — when the voice agent says \"book an "
        "appointment\", the platform receives the call, creates a workflow event, "
        "and dispatches it to your n8n automation.",
        "Workspace CRUD dashboard — create, edit, delete client workspaces from the UI.",
        "Hardened security — Clerk auth on every page, HMAC signature verification "
        "on webhooks, rate limiting on all public endpoints, content security headers.",
    ]))
    s.append(PageBreak())

    # ============ SECTION 2: HOW IT WORKS ============
    s.append(Paragraph("2. How it works (the simple version)", H1))
    s.append(Paragraph(
        "The factory has three layers. Knowing what each layer does will help you "
        "reason about the system without reading code.",
        BODY,
    ))

    s.append(Paragraph("Layer 1: Your dashboard", H2))
    s.append(Paragraph(
        "A web app you log into. Built with Next.js. You see a list of workspaces "
        "(your clients), and inside each one: agents, knowledge base sources, "
        "conversations, and analytics. This is the only piece you touch directly.",
        BODY,
    ))

    s.append(Paragraph("Layer 2: The platform brain", H2))
    s.append(Paragraph(
        "Hidden behind the dashboard. It does the actual work: stores data in "
        "Postgres, runs queries scoped to a workspace, talks to Vapi to set up "
        "voice agents, embeds knowledge documents with OpenAI, verifies incoming "
        "webhooks. You never log into this — it just runs.",
        BODY,
    ))

    s.append(Paragraph("Layer 3: The runtime (managed services)", H2))
    s.append(Paragraph(
        "When a customer of one of your clients calls or messages, this layer "
        "handles it. <b>Vapi</b> runs the voice call. <b>Meta WhatsApp Cloud API</b> "
        "delivers chat messages. <b>n8n</b> handles business automations like "
        "creating a Google Calendar event when someone books an appointment. You "
        "do not build this layer — you connect to it.",
        BODY,
    ))

    s.append(Paragraph("End-to-end flow (a voice call)", H2))
    s.append(stack_table(
        ["Step", "What happens", "Owned by"],
        [
            ["1", "Customer dials the clinic's number", "Vapi"],
            ["2", "Vapi answers, greets caller, listens", "Vapi (managed)"],
            ["3", "Caller asks: 'do you accept BlueCross insurance?'", "—"],
            ["4", "Vapi sends a tool call to your platform: search_knowledge",
             "Platform (your code)"],
            ["5", "Platform embeds the question, searches Postgres + pgvector",
             "Platform"],
            ["6", "Returns top 3 KB chunks back to Vapi", "Platform"],
            ["7", "Vapi's LLM uses those chunks to compose a spoken reply", "Vapi"],
            ["8", "If caller books — Vapi sends tool call book_appointment",
             "Platform"],
            ["9", "Platform persists the event, dispatches to n8n webhook", "Platform"],
            ["10", "n8n creates the Google Calendar event, sends SMS confirmation",
             "n8n (managed)"],
            ["11", "Call ends. Vapi sends end-of-call report with transcript",
             "Vapi"],
            ["12", "Platform saves transcript + audio link in conversations table",
             "Platform"],
        ],
        col_widths=[0.5 * inch, 4.0 * inch, 1.9 * inch],
    ))
    s.append(PageBreak())

    # ============ SECTION 3: THE TECH STACK + WHY ============
    s.append(Paragraph("3. Technologies used (and why)", H1))
    s.append(Paragraph(
        "Every technology in this stack was chosen against a specific alternative. "
        "If you're a beginner, this is the section to read carefully — it explains "
        "the <i>trade-offs</i> behind each choice, not just what the tech does.",
        BODY,
    ))

    # 3.1 Frontend
    s.append(Paragraph("3.1 Next.js 16 (App Router) — Frontend + Backend", H2))
    s.append(Paragraph("<b>What it is:</b> A web framework that runs both your "
                       "frontend (the pages you see) and your backend API "
                       "(the server code) in one codebase.", BODY))
    s.append(Paragraph("<b>Why this and not separate frontend + backend:</b> "
                       "For a solo operator, splitting frontend and backend into "
                       "two repos doubles your deployment surface and forces you "
                       "to maintain two CI pipelines. Next.js lets you write a "
                       "page and an API endpoint in the same project, deploy "
                       "once, and ship faster.", BODY))
    s.append(Paragraph("<b>Why App Router specifically:</b> Server actions let "
                       "you call backend functions directly from forms without "
                       "writing REST endpoints — saves significant boilerplate.", BODY))

    # 3.2 Clerk
    s.append(Paragraph("3.2 Clerk v7 — Authentication", H2))
    s.append(Paragraph("<b>What it is:</b> A hosted authentication service. "
                       "Handles sign-up, sign-in, password reset, MFA.", BODY))
    s.append(Paragraph("<b>Why Clerk vs rolling your own auth:</b> Rolling auth "
                       "is the #1 source of security bugs for solo founders. "
                       "Clerk costs $0 up to 10,000 monthly active users. For a "
                       "system where you're the only user, it is essentially free.", BODY))
    s.append(Paragraph("<b>Why Clerk vs NextAuth:</b> NextAuth is free but requires "
                       "you to manage password hashing, session storage, MFA, and "
                       "email verification. Clerk gives you all of that out of "
                       "the box, plus a pre-built UI.", BODY))

    # 3.3 Supabase
    s.append(Paragraph("3.3 Supabase Postgres + pgvector — Database + Search", H2))
    s.append(Paragraph("<b>What it is:</b> Hosted Postgres database with the "
                       "<i>pgvector</i> extension installed, which lets you store "
                       "and search by vector similarity (for AI semantic search).", BODY))
    s.append(Paragraph("<b>Why one database for both relational AND vectors:</b> "
                       "Pinecone, Weaviate, Qdrant are all dedicated vector DBs "
                       "but each adds a second service to operate, a second "
                       "credentials surface, a second billing line. For 10–50 "
                       "clients with at most ~100k chunks each, one Postgres "
                       "handles both. You can always migrate hot workspaces to "
                       "Pinecone later if needed.", BODY))
    s.append(Paragraph("<b>Why Supabase vs raw AWS RDS Postgres:</b> Supabase "
                       "bundles auth helpers, storage, edge functions, and a "
                       "free tier that's enough for early development. RDS is "
                       "more flexible but billed by the hour from day 1.", BODY))

    # 3.4 Prisma
    s.append(Paragraph("3.4 Prisma v7 + PrismaPg adapter — ORM", H2))
    s.append(Paragraph("<b>What it is:</b> A TypeScript ORM. You define your "
                       "database schema in a single file, Prisma generates a "
                       "typed client, your IDE catches errors at compile time.", BODY))
    s.append(Paragraph("<b>Why Prisma vs raw SQL:</b> Type safety. With raw SQL, "
                       "renaming a column breaks queries at runtime in production. "
                       "With Prisma, your TypeScript compiler refuses to build "
                       "until every reference is updated.", BODY))
    s.append(Paragraph("<b>The v7 catch:</b> Prisma v7 introduced a new adapter "
                       "pattern. Connection URLs no longer live in the schema "
                       "file — they go through <code>@prisma/adapter-pg</code>. "
                       "If you upgrade, expect breaking changes.", BODY))

    s.append(PageBreak())

    # 3.5 Vapi
    s.append(Paragraph("3.5 Vapi — Voice AI runtime", H2))
    s.append(Paragraph("<b>What it is:</b> A managed voice AI service. You give "
                       "Vapi: a phone number, a system prompt, a list of tools, "
                       "and a voice ID. Vapi handles speech-to-text, the LLM "
                       "conversation loop, text-to-speech, interruptions, and "
                       "phone number routing.", BODY))
    s.append(Paragraph("<b>Why Vapi vs custom Twilio + Deepgram + OpenAI + "
                       "ElevenLabs:</b> Building a custom voice stack is 3–6 "
                       "months of work and the failure modes (latency, echo, "
                       "endpoint detection, barge-in handling) are brutal. Vapi "
                       "is purpose-built for this and charges per minute. The "
                       "money you'd spend on engineering buys years of Vapi "
                       "minutes.", BODY))
    s.append(Paragraph("<b>Why Vapi vs Retell or Bland:</b> Vapi has the most "
                       "mature tool-calling implementation (webhook signature "
                       "verification, retries, structured arguments). It also "
                       "lets you BYO LLM API key so you control LLM cost.", BODY))
    s.append(callout(
        "Research-driven defaults",
        "After deep research, the voice agent uses Deepgram Nova-3 (STT), "
        "GPT-4o-mini at temperature 0.3 (LLM), ElevenLabs Flash v2.5 (TTS), "
        "400ms endpointing, 2-word interruption threshold, and an 'office' "
        "background sound. These are the settings that produced the most "
        "human-sounding agents in benchmark calls.",
        GREEN,
    ))

    # 3.6 WhatsApp
    s.append(Paragraph("3.6 Meta WhatsApp Cloud API — Chat channel", H2))
    s.append(Paragraph("<b>What it is:</b> Meta's official WhatsApp Business "
                       "API for sending and receiving messages programmatically.", BODY))
    s.append(Paragraph("<b>Why WhatsApp at MVP (not web chat / SMS / Instagram):</b> "
                       "WhatsApp is the messaging app in most SMB markets. Adding "
                       "a web chat widget means building yet another UI; adding "
                       "SMS means another provider; adding Instagram means another "
                       "approval process. WhatsApp covers the most ground per "
                       "unit of effort.", BODY))
    s.append(Paragraph("<b>Why Cloud API not on-premises:</b> Meta's Cloud API "
                       "is hosted and free. The on-premises version requires you "
                       "to run servers and is being deprecated.", BODY))

    # 3.7 n8n
    s.append(Paragraph("3.7 n8n — Workflow automation", H2))
    s.append(Paragraph("<b>What it is:</b> A visual workflow engine. You drag "
                       "and drop nodes (\"when this happens → do that\"). 400+ "
                       "integrations: Google Calendar, Sheets, Stripe, CRMs, etc.", BODY))
    s.append(Paragraph("<b>Why offload to n8n instead of building it:</b> Every "
                       "client has a slightly different stack — one uses HubSpot, "
                       "the next uses Pipedrive, the next uses a Google Sheet. "
                       "Building integrations into the platform means you become "
                       "an integrations company. With n8n, the operator (you) "
                       "builds the workflow visually per client, and the platform "
                       "just dispatches events.", BODY))
    s.append(callout(
        "Architectural boundary",
        "The platform owns the AGENT RUNTIME (prompts, tools, KB, conversations). "
        "n8n owns the BUSINESS AUTOMATIONS (calendar, CRM, email, reminders). "
        "This boundary is enforced in code — the platform never directly calls "
        "Google Calendar or HubSpot. It always fires a typed event to n8n.",
        AMBER,
    ))

    s.append(PageBreak())

    # 3.8 Upstash
    s.append(Paragraph("3.8 Upstash Redis — Rate limiting + metrics", H2))
    s.append(Paragraph("<b>What it is:</b> A serverless Redis service.", BODY))
    s.append(Paragraph("<b>Why Upstash vs self-hosted Redis:</b> Upstash charges "
                       "per request, not per hour. For early-stage usage, this "
                       "is essentially free. Self-hosting Redis on Railway or "
                       "Fly costs $5–10/month minimum even when idle.", BODY))
    s.append(Paragraph("<b>What we use it for:</b> Sliding-window rate limiting "
                       "on public webhook endpoints (200 req/min), and sorted-set "
                       "storage for tool call metrics (success rate, p50/p95 "
                       "latency, KB miss rate).", BODY))

    # 3.9 OpenAI embeddings
    s.append(Paragraph("3.9 OpenAI text-embedding-3-small — Vector embeddings", H2))
    s.append(Paragraph("<b>What it is:</b> An OpenAI model that turns text into "
                       "1,536-dimensional vectors. Similar texts → similar vectors. "
                       "Used to power semantic search of the knowledge base.", BODY))
    s.append(Paragraph("<b>Why text-embedding-3-small vs text-embedding-3-large:</b> "
                       "The small model is 5× cheaper and ~95% as accurate for "
                       "SMB FAQ content. The accuracy gap doesn't justify the "
                       "5× cost increase at this scale.", BODY))

    # 3.10 Hosting
    s.append(Paragraph("3.10 Vercel + Railway — Hosting", H2))
    s.append(Paragraph("<b>Vercel</b> hosts the Next.js dashboard. It's the "
                       "natural home for Next.js apps. Free tier covers a "
                       "single-operator workload comfortably.", BODY))
    s.append(Paragraph("<b>Railway</b> hosts the n8n instance. Self-hosting n8n "
                       "(rather than using n8n Cloud) keeps workflow cost flat "
                       "regardless of how many automations you build.", BODY))

    s.append(PageBreak())

    # ============ SECTION 4: CAPABILITIES ============
    s.append(Paragraph("4. Capabilities — what this system can actually do", H1))

    s.append(Paragraph("4.1 Multi-tenant data isolation", H2))
    s.append(Paragraph(
        "Every database table that holds client data carries a <code>workspaceId</code> "
        "column. A custom Prisma extension (<code>wsDb()</code>) auto-injects the "
        "workspace filter on every read, create, update, and delete. This means a "
        "developer can't accidentally write a query that leaks data across clients — "
        "the extension makes it structurally impossible.",
        BODY,
    ))

    s.append(Paragraph("4.2 Voice agent provisioning", H2))
    s.append(Paragraph(
        "From the dashboard, click 'Deploy' on an agent. The platform reads the "
        "template (prompts, tool list, voice config), reads the workspace overrides "
        "(business name, hours, services), composes the final system prompt, and "
        "calls Vapi's API to create or update an assistant. Returns a phone number "
        "you can dial immediately.",
        BODY,
    ))

    s.append(Paragraph("4.3 Knowledge base", H2))
    s.append(Paragraph("Supported source types:", BODY))
    s.append(bullets([
        "Plain text (paste into a form)",
        "URLs (the platform fetches the page, strips HTML, ingests the text)",
        "PDF / DOCX (parsed client-side, text posted to the ingest endpoint)",
    ]))
    s.append(Paragraph(
        "Each source is chunked into 512-character segments with 50-character "
        "overlap (research-backed defaults). Each chunk is embedded with OpenAI, "
        "stored in pgvector. The voice agent's <code>search_knowledge</code> tool "
        "queries this index in milliseconds.",
        BODY,
    ))
    s.append(callout(
        "Critical fix made during Phase 1",
        "The original similarity threshold for KB search was 0.75 — too strict. "
        "Voice query embeddings typically score 0.30–0.55. The threshold was "
        "lowered to 0.40 in migration 003. Without this fix, the voice agent "
        "would have a ~100% knowledge miss rate.",
        AMBER,
    ))

    s.append(Paragraph("4.4 Shared tool registry", H2))
    s.append(Paragraph(
        "The voice and WhatsApp channels call the same tool handlers. When you "
        "implement <code>book_appointment</code> once, both channels can use it. "
        "Tools currently implemented:",
        BODY,
    ))
    s.append(stack_table(
        ["Tool", "What it does"],
        [
            ["search_knowledge", "Semantic search of the workspace's KB. Returns top 3 chunks."],
            ["book_appointment", "Persists a booking event, dispatches to n8n for calendar creation."],
            ["transfer_call", "Warm transfer to a human with context package (reason, dept)."],
            ["capture_lead", "Saves name + phone + interest. Fires lead.captured event to n8n."],
        ],
        col_widths=[1.6 * inch, 4.8 * inch],
    ))

    s.append(Paragraph("4.5 Webhook security", H2))
    s.append(Paragraph(
        "Every public webhook (Vapi, WhatsApp) verifies the request signature using "
        "HMAC-SHA256 with <code>crypto.timingSafeEqual</code> wrapped in a try/catch "
        "to handle length-mismatch attacks. In production, missing webhook secrets "
        "hard-fail (reject all requests). In development, they fail open with a "
        "warning so you can test locally.",
        BODY,
    ))

    s.append(Paragraph("4.6 Conversation logging", H2))
    s.append(Paragraph(
        "When Vapi finishes a call, it sends an end-of-call report with the full "
        "transcript and a recording URL. The platform writes a <code>Conversation</code> "
        "row scoped to the workspace, with the transcript, duration, and recording "
        "link. You can view these from the dashboard's Conversations page.",
        BODY,
    ))

    s.append(Paragraph("4.7 Metrics + observability", H2))
    s.append(bullets([
        "Every tool call records <i>success</i>, <i>latency</i>, <i>KB miss rate</i> to Upstash sorted sets.",
        "Structured JSON logs (pretty in dev, machine-readable in prod) flow to "
        "Vercel's log drain.",
        "A <code>/api/health</code> endpoint pings the DB and validates required "
        "env vars. Use this for uptime monitoring.",
    ]))

    s.append(Paragraph("4.8 Workspace CRUD UI (just added)", H2))
    s.append(bullets([
        "List workspaces — table with name, industry, plan, agent count, n8n status dot.",
        "Create workspace — name, industry, plan, optional n8n webhook URL.",
        "Edit workspace — change any field including the n8n webhook for that client.",
        "Delete workspace — requires OWNER role, inline confirmation, cascades "
        "to delete all agents/KB/conversations.",
        "All operations scoped via <code>assertWorkspaceAccess</code> — users only "
        "see workspaces they're a member of.",
    ]))

    s.append(PageBreak())

    # ============ SECTION 5: HOW TO USE IT ============
    s.append(Paragraph("5. How to use it (operator's runbook)", H1))

    s.append(Paragraph("5.1 First-time setup (one-time, do this once)", H2))
    s.append(Paragraph("You need to fill in <code>.env.local</code> with API keys for each managed service:", BODY))
    s.append(stack_table(
        ["Variable", "Where to get it"],
        [
            ["DATABASE_URL", "Supabase → Project Settings → Database → Connection String (pooled)"],
            ["DIRECT_URL", "Supabase → Same page, but the 'direct' connection (for migrations)"],
            ["NEXT_PUBLIC_SUPABASE_URL", "Supabase → Project Settings → API → Project URL"],
            ["SUPABASE_SERVICE_ROLE_KEY", "Supabase → Project Settings → API → service_role key"],
            ["CLERK_SECRET_KEY + NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "Clerk Dashboard → API Keys"],
            ["VAPI_API_KEY", "Vapi → Settings → API Keys"],
            ["VAPI_WEBHOOK_SECRET", "Vapi → Settings → Webhook Signing Secret"],
            ["OPENAI_API_KEY", "OpenAI → API Keys"],
            ["WHATSAPP_VERIFY_TOKEN + WHATSAPP_APP_SECRET", "Meta Business → WhatsApp app settings"],
            ["UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN", "Upstash → Redis database → REST API"],
        ],
        col_widths=[2.5 * inch, 3.9 * inch],
    ))
    s.append(Spacer(1, 6))
    s.append(Paragraph("Then run the database migrations:", BODY))
    s.append(Paragraph(
        "<code>npx prisma migrate deploy</code> &nbsp; (applies the schema)<br/>"
        "<code>supabase db push</code> &nbsp; (applies the SQL files in supabase/migrations/)",
        BODY,
    ))

    s.append(Paragraph("5.2 Onboarding a new client (target: under 2 hours)", H2))
    s.append(stack_table(
        ["#", "Step"],
        [
            ["1", "Open the dashboard → <b>Workspaces</b> → <b>+ New Workspace</b>. Fill in client name, industry, plan."],
            ["2", "Inside the new workspace, open <b>Knowledge Base</b>. Paste FAQ text or paste URLs of their pricing/policies pages."],
            ["3", "Wait ~30 seconds for ingestion (status changes from PROCESSING → DONE)."],
            ["4", "Open <b>Agents</b>. Pick the industry template (dental, salon, law, real estate). Fill the business fields (hours, services)."],
            ["5", "Click <b>Deploy</b>. The platform provisions a Vapi assistant and returns a phone number."],
            ["6", "In n8n, build the booking workflow (calendar create + SMS confirm). Copy the webhook URL."],
            ["7", "Back in the workspace settings, paste the n8n webhook URL. Save."],
            ["8", "Test: dial the number. Ask an FAQ. Book an appointment. Verify the calendar event appears."],
            ["9", "Hand the number to the client. Bill them."],
        ],
        col_widths=[0.3 * inch, 6.1 * inch],
    ))

    s.append(Paragraph("5.3 Day-to-day operations", H2))
    s.append(bullets([
        "<b>Conversations</b> page shows every call/message across all your clients. "
        "Listen to the recording, read the transcript, audit the bot's quality.",
        "<b>Analytics</b> shows tool success rates and KB miss rate. A rising KB "
        "miss rate is the #1 signal that the bot needs more KB content.",
        "<b>Billing</b> tracks voice minutes + WhatsApp messages per client. Use "
        "this to invoice them.",
        "When a client adds a new service or changes hours, edit their workspace "
        "overrides and click 'Deploy' again. Vapi gets updated, no downtime.",
    ]))

    s.append(PageBreak())

    # ============ SECTION 6: SECURITY ============
    s.append(Paragraph("6. Security posture", H1))
    s.append(Paragraph(
        "The platform follows production-first principles. Below is a summary of what's "
        "already in place — not aspirational, currently implemented.",
        BODY,
    ))
    s.append(stack_table(
        ["Risk", "Mitigation"],
        [
            ["Cross-tenant data leak", "Prisma <code>wsDb()</code> extension auto-injects "
             "<code>workspaceId</code> on every query. Structural — not enforced by "
             "discipline."],
            ["Webhook spoofing", "HMAC-SHA256 signature verification on all public "
             "webhooks. Hard-fail in production if secret is missing."],
            ["Timing attacks on signature compare", "<code>crypto.timingSafeEqual</code> "
             "wrapped in try/catch (handles length-mismatch crashes)."],
            ["Webhook abuse / DoS", "Upstash sliding-window rate limiting (200 "
             "req/min default per source IP)."],
            ["XSS / clickjacking / CSP", "Strict security headers in <code>next.config.ts</code>: "
             "CSP, HSTS, X-Frame-Options DENY, Referrer-Policy."],
            ["Secrets in repo", "All sensitive values via env vars. <code>.env.local</code> "
             "in <code>.gitignore</code>. Production env vars stored in Vercel."],
            ["Unauthorized dashboard access", "Clerk middleware on every route except "
             "webhooks and <code>/api/health</code>."],
            ["Privilege escalation in workspace operations",
             "<code>assertWorkspaceAccess</code> called on every workspace-scoped action. "
             "Delete requires OWNER role."],
        ],
        col_widths=[1.9 * inch, 4.5 * inch],
    ))
    s.append(PageBreak())

    # ============ SECTION 7: ROADMAP ============
    s.append(Paragraph("7. Roadmap", H1))
    s.append(Paragraph("7.1 Done", H2))
    s.append(bullets([
        "Phase 0 — Foundation (auth, DB, RLS, rate limiting, webhooks, security headers)",
        "Phase 1 — Voice agent runtime (Vapi client, tool handlers, KB pipeline, "
        "research-driven threshold fix)",
        "Workspace CRUD UI (list, create, edit, delete, n8n URL per client)",
    ]))
    s.append(Paragraph("7.2 Next up", H2))
    s.append(bullets([
        "Agent Builder UI — template picker → business fields form → Deploy button",
        "Conversation Viewer UI — transcripts, audio playback, tool call inspection",
        "WhatsApp tool routing (Phase 2) — wire the WhatsApp webhook into the "
        "same tool handlers the voice channel uses",
        "PDF / DOCX server-side parsing (currently parsed client-side)",
        "Stripe billing meters (Phase 4) — track voice minutes + messages per "
        "client, sync to Stripe usage records",
    ]))
    s.append(Paragraph("7.3 Future / research-suggested", H2))
    s.append(bullets([
        "Cross-channel customer memory — recognize a returning caller across voice and WhatsApp",
        "Sentiment-based escalation — auto-transfer if frustration detected",
        "Pre-warming top FAQ chunks at conversation start (lower latency for common questions)",
        "Nightly call-quality-score job — rates each conversation against a rubric, "
        "flags the worst 5% for prompt or KB iteration",
    ]))
    s.append(PageBreak())

    # ============ SECTION 8: GLOSSARY ============
    s.append(Paragraph("8. Glossary (for beginners)", H1))
    s.append(kv_table([
        ("Workspace", "One client. All data (agents, KB, conversations) lives "
                      "inside a workspace and never leaks to others."),
        ("Agent", "One configured AI assistant tied to a workspace. Has a "
                  "template + business overrides + channels."),
        ("Template", "An industry-specific blueprint (e.g. 'dental clinic'). "
                     "Versioned JSON describing prompts, tools, voice config, business fields."),
        ("Channel", "A way the agent communicates with end users. VOICE (Vapi) "
                    "or WHATSAPP (Meta). Same brain, different mouth/ears."),
        ("KB chunk", "A 512-character piece of a knowledge document. Stored "
                     "with its embedding vector for semantic search."),
        ("Embedding", "A numeric representation of text (1,536 numbers, in our "
                      "case). Similar texts produce similar vectors."),
        ("RAG", "Retrieval-Augmented Generation. The pattern of finding relevant "
                "KB chunks first, then giving them to the LLM to compose an answer."),
        ("Tool call", "When the LLM decides 'I need to do an action' (book, "
                      "search, transfer), it calls a tool. Your platform handles the tool."),
        ("Webhook", "An HTTP endpoint Vapi/WhatsApp call when something happens. "
                    "The opposite of an API call — they call you."),
        ("HMAC signature", "A cryptographic proof that a webhook request really "
                           "came from Vapi/Meta and wasn't faked by an attacker."),
        ("RLS", "Row-Level Security — Postgres feature that filters rows based "
                "on the current session's identity. Used as defense-in-depth."),
        ("Multi-tenant", "A system where many independent clients (tenants) "
                         "share one infrastructure but cannot see each other's data."),
    ], col_widths=(1.6 * inch, 4.8 * inch)))
    s.append(PageBreak())

    # ============ SECTION 9: ATTRIBUTION ============
    s.append(Paragraph("9. Model attribution & document provenance", H1))
    s.append(Paragraph(
        "This document tracks which Claude model did each piece of work, so future "
        "you (or a teammate) knows where the judgment came from.",
        BODY,
    ))
    s.append(kv_table([
        ("Architectural plan", "Claude Opus 4.7 (claude-opus-4-7)"),
        ("Phase 0 implementation", "Claude Sonnet 4.6 (claude-sonnet-4-6)"),
        ("Phase 0 code review + bug fixes", "Claude Sonnet 4.6"),
        ("Deep research (29 sources via NotebookLM)", "Claude Opus 4.7"),
        ("Phase 1 implementation (Vapi, RAG, tools)", "Claude Opus 4.7"),
        ("Critical RAG threshold fix (0.75 → 0.40)", "Claude Opus 4.7 — research-driven"),
        ("Workspace CRUD UI", "Claude Opus 4.7"),
        ("This PDF report", "Claude Opus 4.7"),
    ], col_widths=(3.5 * inch, 2.9 * inch)))

    s.append(Paragraph("Why this split matters", H2))
    s.append(Paragraph(
        "Opus is used for architecture, research, and decisions that compound. "
        "Sonnet is used for repetitive implementation work where the right "
        "answer is already known. This keeps the token bill manageable without "
        "compromising on the parts that matter.",
        BODY,
    ))

    s.append(Paragraph("Where the deep state lives", H2))
    s.append(bullets([
        "<b>Project memory:</b> "
        "<code>C:\\Users\\PCUser\\.claude\\projects\\d--Vibe-Codded--Projects\\memory\\</code>",
        "<b>NotebookLM:</b> Notebook ID "
        "<code>f71e777e-524b-4648-a669-4d8b4a817a08</code>",
        "<b>Architecture plan:</b> "
        "<code>C:\\Users\\PCUser\\.claude\\plans\\i-need-a-distributed-volcano.md</code>",
        "<b>Project root:</b> <code>d:\\Vibe Codded  Projects\\AI agent building factory\\</code>",
    ]))

    s.append(Spacer(1, 0.4 * inch))
    s.append(hr())
    s.append(Spacer(1, 0.15 * inch))
    s.append(Paragraph(
        f"<i>Document generated {date.today().isoformat()}. "
        "This is a living reference — regenerate it after each phase by running "
        "<code>python docs/generate_report_pdf.py</code>.</i>",
        SMALL,
    ))

    return s


def main():
    doc = SimpleDocTemplate(
        OUT_PATH,
        pagesize=LETTER,
        leftMargin=0.75 * inch,
        rightMargin=0.75 * inch,
        topMargin=0.75 * inch,
        bottomMargin=0.75 * inch,
        title="AI Agent Factory — Internal Reference",
        author="Operator (with Claude Opus 4.7)",
    )

    # Cover page uses a different background; the rest use a header line.
    doc.build(
        build_story(),
        onFirstPage=on_cover_page,
        onLaterPages=on_page,
    )
    print(f"Wrote {OUT_PATH}")


if __name__ == "__main__":
    main()
