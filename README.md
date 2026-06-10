# Lead Qualification & Follow-Up System

A passive income generator, riding the AI era. This system automates top-of-funnel sales via WhatsApp chat, automated follow-ups, AI voice calling, and CRM sync.

It serves as an orchestration tool for running client-specific WhatsApp automation, Vapi voice agents, labeled knowledge bases, bookings, and CRM sync from one workspace-driven platform.

## Architecture

```text
Next.js 14 App Router
|- Frontend: dashboard, sequence builder, lead management, settings
|- API Routes: webhooks, admin, workspace CRUD, integrations
|- Service Layer: pipeline orchestration, sequence execution, booking sync
|
|- Supabase: PostgreSQL + Storage
|- Prisma ORM: schema and queries
|- NextAuth v5: email/password + Google OAuth
|
`- Integrations:
   |- Meta Cloud API (WhatsApp messaging)
   |- Vapi (AI voice calls)
   |- OpenAI / Anthropic / Gemini (LLM)
   |- Google Calendar / Outlook (booking)
   `- CRM providers
```

## Core Model

- Each client workspace has its own WhatsApp configuration
- Each client workspace has its own Vapi configuration and saved assistant
- WhatsApp chat and Vapi voice use separate prompts
- Each client workspace has its own knowledge base and free-form labels
- Booking can be completed from WhatsApp or Vapi and then synced to CRM

## Key Flows

### 1. WhatsApp Qualification

```text
Lead sends WhatsApp message
  -> Webhook receives message
  -> AI qualifies lead using chat prompt + RAG context
  -> Lead status and extracted data are updated
  -> Response is sent back on WhatsApp
  -> If ready to book, calendar booking is attempted
  -> If interested but not booked, follow-up sequence continues
```

### 2. Follow-Up Sequences

```text
Lead enrolled in sequence
  -> Execute nodes in order
  -> Wait -> Send WhatsApp Message -> Wait -> AI Phone Call (Vapi) -> Update Status -> End
```

### 3. Vapi Voice Calls

```text
No reply to follow-ups -> Trigger Vapi AI call
  -> Full conversation context is passed into assistant overrides
  -> Voice agent uses custom RAG and booking tools
  -> Call outcome is logged
  -> Bookings update the lead and sync CRM
```

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 15/16
- Docker Desktop or another way to run a local Postgres instance
- Meta Business account for WhatsApp Cloud API
- Vapi account
- At least one LLM API key

### Installation

```bash
npm install
cp .env.example .env.local
npx prisma migrate dev
npm run dev
```

For local development, a matching Postgres container can be started with:

```bash
docker run -d --name leadflow-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=leadflow \
  -p 54329:5432 \
  postgres:16

On Vercel Hobby, this project uses GitHub Actions instead of Vercel Cron for the
5-minute sequence worker. Configure these GitHub repository secrets before going
live:

- `CRON_TARGET_URL` = your deployed app base URL, for example `https://your-app.vercel.app`
- `CRON_SECRET` = the same value you configure in the app runtime environment
```

### WhatsApp Setup

1. Go to [Meta for Developers](https://developers.facebook.com)
2. Create a Business App and add the WhatsApp product
3. Configure webhook URL: `https://yourdomain.com/api/webhooks/whatsapp`
4. Complete embedded signup or enter credentials in `/dashboard/settings`

### Vapi Setup

1. Sign up at [vapi.ai](https://vapi.ai)
2. Create or connect a Vapi phone number
3. Configure webhook URL: `https://yourdomain.com/api/webhooks/vapi`
4. Add Vapi credentials and phone number ID in `/dashboard/settings`
5. Set `VAPI_SERVER_SECRET` for Vapi server events and tool calls

## Dashboard Pages

| Page | Path | Description |
|------|------|-------------|
| Overview | `/dashboard` | Stats, recent leads, upcoming bookings |
| Leads | `/dashboard/leads` | All leads with search and filters |
| Lead Detail | `/dashboard/leads/[id]` | Conversation, bookings, calls, sequences |
| Conversations | `/dashboard/conversations` | WhatsApp chat threads |
| Sequences | `/dashboard/sequences` | Follow-up sequence list |
| Sequence Editor | `/dashboard/sequences/[id]` | Drag-and-drop flow builder |
| Knowledge Base | `/dashboard/knowledge-base` | Upload CSV, TXT, or text data with labels and guides |
| Bookings | `/dashboard/bookings` | Scheduled meetings |
| Settings | `/dashboard/settings` | Workspace, WhatsApp, Vapi, AI, CRM |

## Sequence Node Types

| Node | Purpose | Config |
|------|---------|--------|
| Trigger | Entry point | - |
| Wait | Delay before next step | Hours, days, minutes |
| Send Message | Send WhatsApp message | Static text or template |
| AI Call | Trigger Vapi phone call | Uses full conversation context |
| End | Stop the sequence | - |

## Tech Stack

- Next.js 14
- TypeScript
- Prisma
- Supabase PostgreSQL
- NextAuth v5
- Tailwind CSS
- React Flow
- Vapi Web SDK

## License

Private - All rights reserved.
