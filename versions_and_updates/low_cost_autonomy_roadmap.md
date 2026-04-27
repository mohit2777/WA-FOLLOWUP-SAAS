# Low-Cost Production Autonomy Roadmap

## Goal

Make the system run with minimal human intervention after initial setup:

- qualify inbound leads consistently
- follow up on time
- stay compliant with WhatsApp rules
- use AI only inside safe guardrails
- recover automatically from transient provider failures
- keep infrastructure cost low

This roadmap is intentionally optimized for the current stack:

- Next.js on Vercel
- Supabase Postgres + pgvector
- Prisma
- WhatsApp Cloud API
- Vapi

The design avoids adding Kafka, Temporal, SQS, or Redis in phase 1 unless load proves they are necessary.

---

## Core Principles

1. AI is not the workflow engine.
   - AI may classify, summarize, personalize, and suggest.
   - State transitions, retries, stop conditions, compliance rules, and timing must be deterministic.

2. Webhooks should ingest fast and return fast.
   - Provider webhooks should persist the event, enqueue work, and exit.
   - Heavy work should happen in workers, not inside request handlers.

3. Every provider interaction must be idempotent.
   - Duplicate webhooks, retried cron runs, and partial failures must not create duplicate messages, calls, or bookings.

4. Use the database as the first durable queue.
   - Postgres-backed jobs are the lowest-cost reliable option for this codebase.
   - If scale later demands it, the job interface can be moved to a managed queue without changing business rules.

5. Factual answers must be grounded.
   - Pricing, policies, procedures, and eligibility answers should require RAG support or trigger handoff.

---

## Immediate Fix Applied

The sequence cron schedule in `vercel.json` was running once per day. It now runs every 5 minutes:

- before: `0 2 * * *`
- now: `*/5 * * * *`

This is the lowest-cost reliable default. It is usually enough for follow-up automation without paying for high-frequency infra too early.

---

## Recommended Target Architecture

### Phase 1 Architecture

Use three durable loops:

1. Webhook ingestion
   - WhatsApp inbound webhook
   - WhatsApp delivery/status webhook
   - Vapi webhook

2. Job worker
   - Vercel cron every 5 minutes
   - processes due jobs from Postgres using leasing and idempotency

3. Reconciliation worker
   - Vercel cron every 30-60 minutes
   - checks for stuck calls, unsynced template approvals, failed sends, and stale sequence state

### Why this is the best low-cost path

- reuses Supabase Postgres you already pay for
- avoids always-on worker cost
- durable enough for moderate SaaS volume
- lets you ship reliability before adding more infrastructure

---

## Exact Schema Changes

Add the following models and enums to `prisma/schema.prisma`.

### 1. Durable automation state per lead

```prisma
model LeadAutomationState {
  id                  String   @id @default(cuid())
  workspaceId         String
  leadId              String   @unique
  status              AutomationStatus @default(ACTIVE)
  activeSequenceId    String?
  activeEnrollmentId  String?
  currentStepKey      String?
  lastInboundAt       DateTime?
  lastOutboundAt      DateTime?
  nextActionAt        DateTime?
  replyRequired       Boolean  @default(false)
  quietHoursDeferredUntil DateTime?
  handoffReason       HandoffReason?
  lastAiConfidence    Float?
  lastAiDecision      Json?
  metadata            Json?
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  lead      Lead      @relation(fields: [leadId], references: [id], onDelete: Cascade)

  @@index([workspaceId, status, nextActionAt])
}
```

```prisma
enum AutomationStatus {
  ACTIVE
  PAUSED
  WAITING_FOR_REPLY
  WAITING_FOR_CALL_RESULT
  HANDOFF_REQUIRED
  STOPPED
  COMPLETED
}

enum HandoffReason {
  LOW_CONFIDENCE
  NO_RAG_MATCH
  DELIVERY_FAILURE
  TEMPLATE_NOT_APPROVED
  BOOKING_CONFLICT
  CUSTOMER_REQUESTED_HUMAN
  HIGH_VALUE_LEAD
  COMPLIANCE_RISK
}
```

### 2. Durable job queue

```prisma
model AutomationJob {
  id              String   @id @default(cuid())
  workspaceId     String
  leadId          String?
  type            AutomationJobType
  status          AutomationJobStatus @default(PENDING)
  priority        Int      @default(100)
  runAt           DateTime @default(now())
  leaseExpiresAt  DateTime?
  attempts        Int      @default(0)
  maxAttempts     Int      @default(6)
  dedupeKey       String?  @unique
  payload         Json
  lastError       String?  @db.Text
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)

  @@index([status, runAt, priority])
  @@index([workspaceId, leadId, status])
}
```

```prisma
enum AutomationJobType {
  PROCESS_INBOUND_MESSAGE
  ADVANCE_SEQUENCE
  SEND_WHATSAPP_MESSAGE
  START_VAPI_CALL
  PROCESS_VAPI_RESULT
  ATTEMPT_BOOKING
  SYNC_TEMPLATE_STATUS
  RECONCILE_WHATSAPP_MESSAGE
  RECONCILE_VAPI_CALL
  CRM_SYNC
}

enum AutomationJobStatus {
  PENDING
  LEASED
  SUCCEEDED
  FAILED
  DEAD_LETTER
}
```

### 3. Provider event ledger for idempotency

```prisma
model ProviderEvent {
  id              String   @id @default(cuid())
  workspaceId     String?
  provider        ProviderEventSource
  externalEventId String
  eventType       String
  payload         Json
  receivedAt      DateTime @default(now())
  processedAt     DateTime?
  processStatus   ProviderProcessStatus @default(PENDING)
  error           String?  @db.Text

  @@unique([provider, externalEventId])
  @@index([provider, processStatus, receivedAt])
}
```

```prisma
enum ProviderEventSource {
  WHATSAPP
  VAPI
}

enum ProviderProcessStatus {
  PENDING
  PROCESSED
  FAILED
}
```

### 4. Outbound delivery tracking

```prisma
model OutboundMessage {
  id                String   @id @default(cuid())
  workspaceId       String
  leadId            String
  conversationId    String?
  provider          String
  channel           String
  externalMessageId String?  @unique
  templateId        String?
  templateName      String?
  sendMode          String
  status            DeliveryStatus @default(QUEUED)
  content           String   @db.Text
  variableData      Json?
  failedReason      String?  @db.Text
  sentAt            DateTime?
  deliveredAt       DateTime?
  readAt            DateTime?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  @@index([workspaceId, leadId, status, createdAt])
  @@index([externalMessageId])
}
```

```prisma
enum DeliveryStatus {
  QUEUED
  SENT
  DELIVERED
  READ
  FAILED
}
```

### 5. Workspace automation policy

This can live in `Workspace.metadata` first to keep schema churn low, then become a dedicated table later if needed.

Suggested keys:

```json
{
  "automationPolicy": {
    "timezone": "Asia/Kolkata",
    "businessHours": { "start": "09:00", "end": "18:00" },
    "quietHours": { "start": "20:00", "end": "09:00" },
    "maxFollowUpsPerLead": 6,
    "minGapHoursBetweenTouches": 18,
    "stopOnReply": true,
    "stopOnBooked": true,
    "requireRagForFacts": true,
    "lowConfidenceThreshold": 0.65,
    "vipLeadScoreThreshold": 85
  }
}
```

---

## Runtime Changes by File

### New modules

- `src/lib/automation/jobs.ts`
  - enqueue job
  - lease due jobs
  - complete job
  - retry job with exponential backoff
  - send to dead letter state

- `src/lib/automation/policy.ts`
  - quiet hours
  - business hours
  - max follow-ups
  - compliance rules

- `src/lib/automation/state-machine.ts`
  - deterministic transition logic
  - transition guards
  - next job scheduling

- `src/lib/automation/handlers/`
  - `process-inbound.ts`
  - `advance-sequence.ts`
  - `send-message.ts`
  - `start-call.ts`
  - `process-call-result.ts`
  - `reconcile.ts`

### Existing files to refactor

- `src/app/api/webhooks/whatsapp/route.ts`
  - persist provider event first
  - stop doing full business logic inline
  - enqueue `PROCESS_INBOUND_MESSAGE`
  - parse `statuses` as well as `messages`

- `src/app/api/webhooks/vapi/route.ts`
  - persist provider event first
  - enqueue `PROCESS_VAPI_RESULT`
  - do not rely on webhook order

- `src/lib/services/pipeline.ts`
  - keep business logic helpers
  - remove direct orchestration responsibility over time
  - split message generation from state transitions

- `src/lib/whatsapp.ts`
  - add parsing for outbound status callbacks
  - normalize failed delivery reasons

- `src/lib/whatsapp-templates.ts`
  - add approval sync batch helper
  - add fallback approved template selection

- `src/lib/ai/qualify.ts`
  - add strict `zod` validation
  - return confidence score
  - return `needsHuman`, `requiresRag`, and `recommendedNextStep`

- `src/lib/ai/follow-up.ts`
  - add strict `zod` validation
  - generate only copy, not workflow actions

- `src/lib/ai/context.ts`
  - expose whether KB retrieval returned strong matches
  - include label hints and retrieval confidence

---

## API Changes

### Keep existing routes

- `POST /api/webhooks/whatsapp`
- `POST /api/webhooks/vapi`
- `GET /api/cron/sequences`

### Add routes

- `GET /api/cron/automation`
  - leases and processes due jobs

- `GET /api/cron/reconcile`
  - repairs stuck jobs, stale calls, failed deliveries, template status drift

- `POST /api/internal/automation/replay`
  - restricted admin route to replay dead-letter jobs

### Route responsibilities

- webhooks only ingest and enqueue
- cron routes only lease/process due jobs
- no route should both ingest external traffic and execute long business workflows

---

## Deterministic Lead Lifecycle

Target lifecycle:

1. inbound message arrives
2. provider event stored idempotently
3. inbound job created
4. worker builds unified context
5. if factual question and strong RAG match exists:
   - answer using grounded response
6. if factual question and weak/no RAG match:
   - handoff or safe fallback
7. if qualification confidence is high:
   - update lead status
   - either continue chat, enroll sequence, or attempt booking
8. if confidence is low:
   - mark `HANDOFF_REQUIRED`
   - notify workspace
9. if follow-up is scheduled:
   - create `ADVANCE_SEQUENCE` or `SEND_WHATSAPP_MESSAGE` job with `runAt`
10. if call is required:
   - create `START_VAPI_CALL`
   - move automation state to `WAITING_FOR_CALL_RESULT`
11. when Vapi result arrives:
   - process call outcome
   - branch to booking, follow-up, stop, or handoff

---

## AI Guardrails

### Qualification output contract

Use `zod` to validate this shape:

```ts
{
  status: "QUALIFIED" | "INTERESTED" | "NOT_INTERESTED" | "NEEDS_MORE_INFO",
  confidence: number,
  nextAction: "BOOK_CALL" | "FOLLOW_UP" | "DISQUALIFY" | "ASK_MORE" | "HANDOFF",
  needsHuman: boolean,
  requiresRag: boolean,
  extractedInfo: {...},
  suggestedResponse: string
}
```

### Follow-up output contract

Use `zod` to validate:

```ts
{
  message: string,
  confidence: number,
  shouldSend: boolean,
  reason: string
}
```

### Guardrail rules

- if model output fails validation, do not send
- if confidence is below threshold, do not send
- if factual answer is requested and no strong KB match exists, do not answer from memory
- if lead asks for a human, stop automation immediately
- if lead is high-value, prefer handoff over repeated AI nudges

---

## RAG Best Practices for This Repo

### Keep current storage

Retain Supabase + pgvector. It is already the lowest-cost practical option here.

### Improve behavior

1. Add a retrieval confidence threshold in `searchKnowledgeBaseDetailed()`.
2. Return both:
   - `matches`
   - `hasStrongGrounding`
3. Tag documents consistently by labels like:
   - pricing
   - policies
   - procedures
   - faq
   - product
4. For pricing/policy/procedure intents:
   - require `hasStrongGrounding === true`
   - otherwise handoff

### Cost controls

- retrieve only when needed
- use top 3-5 chunks
- cache repeated retrievals per lead for a short TTL inside job payload/state
- summarize long chat history before calling the LLM

---

## WhatsApp Compliance Automation

### Must implement

1. auto-detect 24-hour session window
2. auto-choose free text within window
3. auto-choose approved template outside window
4. auto-sync template statuses from Meta every few hours
5. auto-stop sending if no approved template exists
6. auto-detect opt-out phrases:
   - stop
   - unsubscribe
   - not interested
   - remove me

### Nice to keep low-cost

- use a daily or hourly template sync job instead of aggressive polling
- do not sync every template on every send

---

## Sequence Engine Changes

Current sequence behavior should evolve into:

1. sequence nodes create jobs, not direct side effects
2. wait nodes schedule `ADVANCE_SEQUENCE`
3. send nodes schedule `SEND_WHATSAPP_MESSAGE`
4. call nodes schedule `START_VAPI_CALL` and block until result
5. branch after call result:
   - `BOOKED` -> complete
   - `INTERESTED` -> continue
   - `CALLBACK_REQUESTED` -> schedule retry
   - `NOT_INTERESTED` -> stop
   - `NO_ANSWER` -> retry with limits

Do not continue past an AI call until the call outcome is processed.

---

## Observability and Alerts

### Add metrics

- inbound leads per day
- average first response time
- qualification rate
- booking rate
- outbound delivery success rate
- template rejection rate
- RAG miss rate
- low-confidence handoff rate
- stuck job count
- dead-letter job count
- call no-answer rate

### Add alerts

- more than 20 dead-letter jobs in 1 hour
- more than 10 failed outbound sends in 30 minutes
- more than 15 stuck jobs older than 30 minutes
- RAG miss rate above threshold for factual intents
- template approvals missing for active follow-up flows

### Low-cost alert path

Start with email notifications to workspace owners and super admin using the existing notification system.

---

## Rollout Plan

### PR 1: Scheduling and worker foundation

- fix cron schedule
- add `AutomationJob`, `ProviderEvent`, `OutboundMessage`, `LeadAutomationState`
- add job enqueue/lease/retry helpers
- add `GET /api/cron/automation`

### PR 2: WhatsApp webhook ingestion refactor

- persist webhook events idempotently
- enqueue inbound jobs
- parse delivery status callbacks
- track outbound status in `OutboundMessage`

### PR 3: AI guardrails

- add `zod` output validation
- add confidence thresholds
- add automatic handoff paths
- stop unsafe free-form factual answers

### PR 4: Sequence engine hardening

- make sequence nodes schedule jobs
- block on call results
- add retry and stop rules
- replace metadata-heavy flow control with durable state

### PR 5: Compliance and reconciliation

- template sync worker
- opt-out handling
- reconciliation cron for stuck calls/messages/jobs

### PR 6: Admin operations and reporting

- dead-letter replay UI
- automation health dashboard
- workspace automation policy editor

---

## Cost Notes

### Keep now

- Supabase Postgres
- Vercel cron
- existing AI providers

### Avoid for now

- Redis unless rate limiting or hot-path locking becomes a real issue
- managed queue unless job volume grows materially
- always-on workers
- over-calling the LLM for every message and every step

### Biggest cost savers

1. deterministic workflow, fewer wasted AI calls
2. RAG only when needed
3. template reuse with AI variable fill
4. short prompts and summarized history
5. batch reconciliation instead of per-event polling

---

## Exit Criteria

The system is "autonomous enough" when all of the following are true:

- inbound webhook returns fast and never performs long orchestration inline
- no duplicate sends occur on webhook retries or cron retries
- follow-ups are never missed because of cron timing or stale metadata
- AI calls do not race past sequence state
- pricing/policy answers are grounded or escalated
- Meta template rules are enforced automatically
- failed sends/calls are retried and then surfaced clearly
- operators only handle exceptions, not routine follow-up flow

