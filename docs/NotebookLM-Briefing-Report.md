# AI Agent Factory — Complete Technical & Business Reference

## 1. Executive Summary
The AI Agent Factory is a private, single-operator platform designed to deploy production-grade AI voice and chat agents for Small and Medium-Sized Businesses (SMBs) with extreme efficiency. The platform targets high-value verticals such as dental clinics, salons, law firms, and real estate agencies. By utilizing a reusable template and workspace system, the architecture aims to reduce the onboarding time for new clients significantly—targeting a 1/10th reduction in deployment time by the 11th client. The strategic goal is to onboard 10–50 clients within the first year by leveraging managed components (Vapi, n8n, Supabase) to avoid the common pitfall of over-engineering custom infrastructure.

## 2. Full System Architecture
The platform is a cloud-first SaaS where all client traffic terminates at managed services (Vercel/Supabase). It is built with a focus on multi-tenancy from day one, using a workspace-based isolation model.

### Core Components and Tech Stack
| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend + API** | Next.js 15 (App Router) | Utilizing server actions for admin CRUD operations. |
| **Authentication** | Clerk | Manages single operator and future team seats; organizations map to workspaces. |
| **Database** | Supabase (Postgres + pgvector) | Single database for relational and vector data; RLS enforces tenant isolation. |
| **ORM** | Prisma | Standard for database management and schema definition. |
| **Voice Engine** | Vapi | Managed service for voice with per-minute billing and webhook tools. |
| **Chat Channel** | Meta WhatsApp Cloud API | Direct integration for WhatsApp communication. |
| **LLM Orchestration** | OpenAI + Anthropic | Configurable per agent to avoid vendor lock-in. |
| **Embeddings** | OpenAI text-embedding-3-small | Cost-effective solution for SMB knowledge bases. |
| **Workflow Automation** | n8n (Self-hosted) | Visual editor with 400+ integrations for business logic. |
| **Queue Management** | Upstash Redis | Handles ingestion jobs and asynchronous webhooks. |
| **Storage** | Supabase Storage | Houses knowledge base source files (PDFs, docs). |
| **Hosting** | Vercel & Railway | Minimal operational overhead for application and automation hosting. |

### Architectural Modules
*   **Tenancy System:** Every data row is tied to a `workspace_id`. Supabase Row Level Security (RLS) ensures that tenants cannot access each other's data.
*   **Template Engine:** Agents are defined by versioned JSON specs containing industry-specific system prompts, voice configurations, tools, and FAQ pairs.
*   **Agent Builder:** A thin layer that writes agent configurations to Vapi and registers Meta webhooks.
*   **Knowledge Base (KB):** An ingestion pipeline that chunks and embeds PDFs, DOCX files, and URLs into pgvector for retrieval via custom tools.
*   **Workflow Bridge:** The platform fires typed events (e.g., `appointment.requested`) to n8n, which handles external integrations like Google Calendar or CRM updates.

## 3. Production Readiness Assessment
The system is designed for rapid deployment, with a target onboarding time of under two hours per client. Production readiness is verified through a rigorous 8-step process:
1.  Successful workspace creation.
2.  Template selection and KB ingestion.
3.  Vapi number provisioning and live call testing.
4.  Verification of agent intent (answering FAQs and booking appointments).
5.  Verification of n8n automation (e.g., Google Calendar sync).
6.  WhatsApp message parity testing.
7.  Validation of multi-tenant isolation (zero cross-tenant leakage).
8.  Security verification of webhook signatures.

### Risks and Mitigations
*   **Verification Friction:** Mitigated by providing client walkthroughs for Meta/WhatsApp approval.
*   **Scaling Costs:** Mitigated by tracking Vapi minutes per workspace and passing costs through to client billing.
*   **Performance:** Potential migration to Pinecone if pgvector exceeds 100k chunks per workspace.
*   **Reliability:** Running n8n on Railway with automated backups.

## 4. Complete Capabilities List
*   **Multi-Channel Support:** Integrated voice via Vapi and chat via Meta WhatsApp Cloud API.
*   **Industry-Specific Templates:** Pre-configured templates for Dental, Salon/Spa, Law, and Real Estate.
*   **RAG-Powered Knowledge Base:** Ability to ingest PDFs, URLs, and raw text for context-aware responses.
*   **Automated Booking:** Integration with n8n to handle real-world scheduling and CRM updates.
*   **Operator Dashboard:** Full control over workspaces, templates, agents, and conversation transcripts (audio + text).
*   **Deterministic Prompt Assembly:** Combines industry templates with specific business identity and rules.
*   **Analytics and Monitoring:** Call volume tracking, booking conversion rates, and KB miss-rate analytics.

## 5. Missing Capabilities and Advanced Roadmap
### Current Non-Goals (Out of Scope for MVP)
*   Web chat widgets, SMS, Instagram, or Messenger.
*   Multi-language voice support.
*   Agent-to-agent collaboration.
*   White-labeling or public marketplace features.

### Advanced Roadmap
*   **Phase 4 (Operator Polish):** Implementation of billing meters for Stripe usage reporting and health monitoring for webhook failures.
*   **Phase 5 (Scale Enablers):** Per-workspace API keys for n8n authentication and bulk KB re-embedding jobs.
*   **Call Quality Score (Post-MVP):** A high-ROI automation that uses a nightly LLM job to score transcripts against a rubric, flagging the bottom 5% of conversations for prompt or KB iteration.

## 6. Setup and Usage Guide
The platform follows a streamlined 9-step onboarding pipeline:
1.  **Create Workspace:** Initialize the tenant via the dashboard form.
2.  **Select Template:** Choose an industry starter (e.g., Dental).
3.  **Define Identity:** Fill in business-specific fields (hours, services, locations).
4.  **Ingest Knowledge:** Drag and drop documentation for auto-ingestion.
5.  **Provision Voice:** Provision a Vapi phone number or import an existing one.
6.  **Connect Chat:** Link a WhatsApp number via Meta Business Manager.
7.  **Link Automation:** Connect the workspace-specific n8n webhook URL.
8.  **Sandbox Test:** Use the in-dashboard preview to test voice and chat.
9.  **Go Live:** Toggle the agent to production status.

## 7. Business Model and Pricing Strategy
The platform is designed to be a "factory" for an individual operator to manage multiple clients.
*   **Targeting:** Focus on 10–50 SMB clients in the first year.
*   **Billing Infrastructure:** Integrated with Stripe for both fixed subscriptions and metered usage.
*   **Cost Management:** The platform tracks Vapi minutes, LLM tokens, and Meta message counts per workspace to ensure accurate pass-through billing or margin calculation.

## 8. Technical Stack Justification
The stack was chosen to minimize the "ops surface" for a solo operator:
*   **Managed Services:** Vapi and Meta Cloud API handle the heavy lifting of telephony and messaging, preventing the operator from getting bogged down in custom voice stacks.
*   **Unified Database:** Supabase allows for relational data and vector embeddings to coexist, simplifying the architecture.
*   **Separation of Concerns:** The platform acts as the **agent runtime**, while n8n is the **business automation engine**. This prevents the core platform from becoming cluttered with custom business logic for every individual client.

## 9. Security Architecture
*   **Tenant Isolation:** Enforced via Supabase RLS. Every database query is restricted by `workspace_id` linked to the current user's session.
*   **Webhook Security:** All incoming webhooks from Vapi and Meta require signature verification to ensure authenticity.
*   **Authentication:** Clerk handles secure session management and organization mapping, ensuring only the operator (super-admin) or authorized workspace users can access specific data.

## 10. Development Provenance
The planning for this platform was conducted by the **Claude Opus 4.7** model, focusing on architectural integrity and strategic risk mitigation. The technical implementation was executed by the **Claude Sonnet 4.6** model, ensuring high-quality code and adherence to the defined technical stack.