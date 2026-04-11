# Lead Qualification & Follow-Up System

A multi-tenant SaaS for qualifying leads via WhatsApp and following up with AI phone calls (Retell AI). Features a drag-and-drop sequence builder, RAG-powered knowledge base, and multi-provider LLM support.

## Architecture

```
Next.js 14 App Router (Full-Stack)
├── Frontend: Dashboard, React Flow Sequence Builder, Lead Management
├── API Routes: Webhooks, CRUD, Auth
├── Inngest: Workflow execution, delayed steps, background jobs
│
├── Supabase: PostgreSQL + pgvector + Storage
├── Prisma ORM: Schema & queries
├── NextAuth v5: Email/password + Google OAuth
│
└── Integrations:
    ├── Meta Cloud API (WhatsApp messaging)
    ├── Retell AI (AI phone calls)
    ├── OpenAI / Anthropic / Gemini (LLM)
    └── Google Calendar / Outlook (Booking)
```

## Key Flows

### 1. Lead Qualification
```
Lead sends WhatsApp message
  → Webhook receives message
  → AI qualifies lead (score 0-100, uses knowledge base via RAG)
  → Status updated (NEW → QUALIFYING → INTERESTED/QUALIFIED/NOT_INTERESTED)
  → Response sent back via WhatsApp
  → If qualified → auto-books meeting
  → If interested → enrolls in follow-up sequence
  → If not interested → filters out
```

### 2. Follow-Up Sequences
```
Lead enrolled in sequence
  → Execute nodes in order:
    Wait → Send WhatsApp Message → Check Condition (replied?)
      → Yes: End sequence
      → No: Wait → AI Phone Call (Retell) → Update Status → End
```

### 3. AI Phone Calls
```
No reply to follow-ups → Trigger Retell AI call
  → Full conversation context passed to Retell agent
  → Call outcome logged (connected, voicemail, no_answer)
  → Lead status updated based on result
```

## Setup

### Prerequisites
- Node.js 18+
- Supabase project (with pgvector extension enabled)
- Meta Business account (WhatsApp Cloud API)
- Retell AI account
- At least one LLM API key (OpenAI required for embeddings)
- Inngest account (for workflow execution)

### Installation

```bash
# Install dependencies
npm install

# Copy and configure environment variables
cp .env.example .env.local
# Edit .env.local with your API keys

# Enable pgvector in Supabase SQL Editor:
# CREATE EXTENSION IF NOT EXISTS vector;

# Generate Prisma client and push schema
npx prisma generate
npx prisma db push

# Run development server
npm run dev
```

### Supabase Setup

1. Create a new Supabase project
2. Go to SQL Editor and run: `CREATE EXTENSION IF NOT EXISTS vector;`
3. Create a storage bucket named `knowledge-base` (public or private)
4. Copy your project URL, anon key, and service role key to `.env.local`

### WhatsApp Setup

1. Go to [Meta for Developers](https://developers.facebook.com)
2. Create a Business App → Add WhatsApp product
3. Get your Phone Number ID and Access Token
4. Set webhook URL: `https://yourdomain.com/api/webhooks/whatsapp`
5. Set verify token (same as `WHATSAPP_VERIFY_TOKEN` in .env)
6. Subscribe to `messages` webhook field

### Retell AI Setup

1. Sign up at [retellai.com](https://www.retellai.com)
2. Create an AI agent with your desired personality/script
3. Get your API key and Agent ID
4. Configure webhook URL: `https://yourdomain.com/api/webhooks/retell`

### Inngest Setup

1. Sign up at [inngest.com](https://www.inngest.com)
2. Get your signing key and event key
3. Add the Inngest serve endpoint: already at `/api/inngest`
4. Sync your functions via the Inngest dashboard

## Dashboard Pages

| Page | Path | Description |
|------|------|-------------|
| Overview | `/dashboard` | Stats, recent leads, upcoming bookings |
| Leads | `/dashboard/leads` | All leads with search, filters, pagination |
| Lead Detail | `/dashboard/leads/[id]` | Conversation, bookings, calls, sequences |
| Conversations | `/dashboard/conversations` | WhatsApp chat threads |
| Sequences | `/dashboard/sequences` | Follow-up sequence list |
| Sequence Editor | `/dashboard/sequences/[id]` | Drag-and-drop React Flow builder |
| Knowledge Base | `/dashboard/knowledge-base` | Upload text/PDF for RAG |
| Bookings | `/dashboard/bookings` | Scheduled meetings |
| Settings | `/dashboard/settings` | WhatsApp, Retell, AI, workspace config |

## Sequence Node Types

| Node | Purpose | Config |
|------|---------|--------|
| Trigger | Entry point (lead enrolled) | — |
| Wait | Delay before next step | Hours to wait |
| Send Message | Send WhatsApp message | Message text with {{name}} variables |
| AI Call | Trigger Retell phone call | Uses full conversation context |
| Condition | Branch based on lead behavior | replied / booked / score threshold |
| Update Status | Change lead status | Target status |
| End | Stop the sequence | — |

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: Supabase PostgreSQL + pgvector
- **ORM**: Prisma
- **Auth**: NextAuth.js v5
- **UI**: Tailwind CSS, shadcn/ui patterns
- **Flow Builder**: React Flow
- **Workflows**: Inngest
- **State**: Zustand (client-side)
- **Charts**: Recharts
- **Toasts**: Sonner

## Deployment

Deploy to Vercel:

```bash
# Push to GitHub, then connect to Vercel
# Add all .env variables to Vercel dashboard
# Prisma will auto-generate on build via postinstall
```

Environment variables needed in Vercel:
- All values from `.env.example`
- Set `DATABASE_URL` and `DIRECT_URL` to Supabase connection strings
- Use Supabase "Connection pooling" URL for `DATABASE_URL` on Vercel

## License

Private — All rights reserved.
