# WhatsApp Chat Agent End-to-End Diagnosis

Date: 2026-05-24

## Bottom Line

The WhatsApp LLM is configured. The current failure is not "no AI key". The message gets a blue tick because the webhook marks the inbound WhatsApp message as read immediately, before the AI reply is generated. The reply is missing because the queued AI job is being processed inside a Vercel serverless cron request, the real WhatsApp prompt is too heavy, NVIDIA times out on the direct advisor call, the code then starts the slower tool-agent path, and Vercel kills the function at 60 seconds. The job remains `LEASED`, the trace remains `RUNNING`, and the provider event remains `PENDING`.

## Evidence Checked

- GitNexus index was rebuilt and used to trace the WhatsApp webhook, automation worker, and chat-agent dependency graph.
- Production Vercel logs were checked for the failed WhatsApp turn.
- Production database state was checked through Vercel production envs and Prisma.
- Vercel cron configuration was checked with `npx vercel crons ls`.
- The code paths below were read directly:
  - `src/app/api/webhooks/whatsapp/route.ts`
  - `src/lib/automation/whatsapp-queue-policy.ts`
  - `src/lib/automation/runner.ts`
  - `src/lib/automation/process.ts`
  - `src/lib/automation/jobs.ts`
  - `src/lib/services/whatsapp-agent.ts`
  - `src/lib/ai/context.ts`
  - `src/lib/ai/llm.ts`
  - `src/lib/ai/chat-agent.ts`
  - `src/lib/ai/runtime-validation.ts`
  - `src/lib/whatsapp.ts`
  - `scripts/automation-worker.mjs`
  - `.github/workflows/sequence-cron.yml`
  - `prisma/schema.prisma`

## Actual Production Failure

Latest failed inbound message:

- Message content: `V`
- Lead: `cmpgvig1u00046fijai65nk86`
- Workspace: `cmpcejlip0003qd3f7jy00d9k`
- Provider event: `cmpjinn4m00025pmt8ogn763k`
- Automation job: `cmpjinun7000e5pmt7xqxnqly`
- Agent trace: `cmpjinu29000c5pmtgwjnev1k`
- LLM provider: `NVIDIA`
- LLM model: `meta/llama-3.3-70b-instruct`

Current production database state:

- `ProviderEvent` is still `PENDING`.
- `AutomationJob` is still `LEASED`.
- `AutomationJob.attempts` is still `0`.
- `AgentTurnTrace` is still `RUNNING`.
- `AgentTurnTrace.completedAt` is `null`.
- Latest WhatsApp outbound message is older than this failed turn.
- There are also `APPLY_LEAD_ROUTING` jobs stuck in `PENDING`.

Production log sequence:

1. `2026-05-24T08:29:22Z` - WhatsApp read receipt succeeded with typing indicator.
2. `2026-05-24T08:29:32Z` - `PROCESS_INBOUND_MESSAGE` job was enqueued.
3. `2026-05-24T08:29:39Z` - same-app queue kick timed out.
4. `2026-05-24T08:30:02Z` - real WhatsApp prompt built with `systemPromptLength: 20497`.
5. `2026-05-24T08:30:18Z` - NVIDIA direct advisor call timed out after `15000ms`.
6. `2026-05-24T08:30:18Z` - code started tool-agent with 8 tools and the same 20k prompt.
7. Vercel killed the request with `Task timed out after 60 seconds`.

The AI settings test passed because it used a tiny validation prompt, not the real WhatsApp runtime path. The test prompt was around 600 characters and 4 simulated tools. The real WhatsApp turn used a 20,497 character prompt, reference context, conversation history, and 8 tools.

## Actual End-to-End Flow

### 1. Meta Sends the Inbound Webhook

The route is `src/app/api/webhooks/whatsapp/route.ts`. The webhook function has `maxDuration = 60` at line 35. The POST handler parses the Meta payload, splits message events from status events, and resolves the active workspace WhatsApp config by phone number ID.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:35`
- `src/app/api/webhooks/whatsapp/route.ts:314`
- `src/app/api/webhooks/whatsapp/route.ts:445-451`

### 2. Webhook Signature Is Verified Per Phone Number

The code rejects events if the workspace has no webhook secret, if Meta does not send a signature, or if the signature is invalid.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:216-260`

This part is correct. The webhook is not blindly accepting unsigned WhatsApp events.

### 3. App Marks the Message Read and Requests Typing

The route marks the inbound message as read before saving the message and before AI processing. If the message is eligible for AI dispatch, it also requests Meta's typing indicator.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:86-130`
- `src/app/api/webhooks/whatsapp/route.ts:487-493`

This explains the blue tick. Blue tick only means the app received the webhook and called Meta's read receipt API. It does not mean the AI replied.

### 4. Provider Event, Lead, Conversation, and Inbound Message Are Stored

After read receipt, the webhook records a `ProviderEvent`, finds or creates the lead, finds or creates the WhatsApp conversation, stores the inbound `Message`, records a timeline event, cancels active sequences on reply, and updates automation state.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:499-505`
- `src/app/api/webhooks/whatsapp/route.ts:514-539`
- `src/app/api/webhooks/whatsapp/route.ts:541-600`
- `src/app/api/webhooks/whatsapp/route.ts:603-621`

This is mostly correct, but too much of it happens before the webhook returns.

### 5. The AI Reply Is Enqueued as a Database Job

If the conversation has AI enabled, the webhook creates an `AgentTurnTrace`, enqueues a `PROCESS_INBOUND_MESSAGE` automation job, and marks the provider event as deferred.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:645-685`
- `src/app/api/webhooks/whatsapp/route.ts:697`
- `src/app/api/webhooks/whatsapp/route.ts:712-726`
- `prisma/schema.prisma:761-784`
- `prisma/schema.prisma:811-828`
- `prisma/schema.prisma:842-887`

This design is conceptually correct: webhook intake should be separated from AI processing. The failure is in how the queue is drained.

### 6. Production Inline Processing Is Disabled

Inline WhatsApp job processing is disabled in production. Queue kick fallback is also disabled in production.

Relevant code:

- `src/lib/automation/whatsapp-queue-policy.ts:41-56`

This is the right decision. Running the full AI agent inside the webhook would make Meta webhooks slow and unreliable.

### 7. The Webhook Kicks the Queue With a Same-App HTTP Call

If a job was queued, the webhook fires `kickAutomationQueueProcessing` without awaiting it. That function POSTs back to the same app at `/api/cron/sequences`.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:804-858`
- `src/lib/automation/runner.ts:307-372`

This is the weak point. It is a best-effort kick, not a durable worker. In the failed production turn, this kick timed out.

### 8. The Cron Endpoint Runs the Real Worker Code

The cron POST handler checks `CRON_SECRET`, then awaits `processDueAutomationJobsBatch`.

Relevant code:

- `src/app/api/cron/sequences/route.ts:788-840`
- `src/lib/automation/runner.ts:214-263`

This means the "worker" is still a Vercel function request. Long LLM work is happening inside an HTTP request with a platform timeout.

### 9. The Job Processor Calls the WhatsApp Agent

For `PROCESS_INBOUND_MESSAGE`, the processor marks the trace running, checks if the job was superseded, calls `handleIncomingMessage`, then marks the provider event processed only after the whole AI turn succeeds.

Relevant code:

- `src/lib/automation/process.ts:45-90`

If the runtime is killed by Vercel, the catch block does not run. That is why the provider event remains `PENDING` and the trace remains `RUNNING`.

### 10. The WhatsApp Agent Builds Context and Prompt

The agent loads lead context, message history, calls, workspace metadata, assets, and optional interaction memory.

Relevant code:

- `src/lib/services/whatsapp-agent.ts:630-731`
- `src/lib/ai/context.ts:116-204`

For short messages, the code first tries a light context. If no deterministic turn is found, it rebuilds rich context with memory.

Relevant code:

- `src/lib/services/whatsapp-agent.ts:637-654`
- `src/lib/services/whatsapp-agent.ts:685-725`

In production, the failed `V` message triggered this expensive rebuild and still did not produce a deterministic reply.

### 11. The Agent Resolves the Workspace LLM and Builds Tool Prompt

The runtime config resolves the provider and model from workspace AI settings.

Relevant code:

- `src/lib/ai/runtime-config.ts:156-235`
- `src/lib/services/whatsapp-agent.ts:772-820`

Production logs confirm this resolved to:

- Provider: `NVIDIA`
- Model: `meta/llama-3.3-70b-instruct`
- Key source: `workspace_ai_config`
- Stored API key: present

### 12. The Agent First Tries Direct Advisor LLM

The direct advisor path calls `runDirectWhatsAppAdvisorQualification`, which uses the generic chat completion gateway.

Relevant code:

- `src/lib/services/whatsapp-agent.ts:968-1021`
- `src/lib/ai/llm.ts:35`
- `src/lib/ai/llm.ts:66-90`
- `src/lib/ai/llm.ts:267-291`
- `src/lib/ai/llm.ts:386-405`

The timeout is hardcoded at 15 seconds. In production, NVIDIA timed out after 15,004ms.

### 13. After Direct Advisor Timeout, the Agent Starts Tool-Agent

If direct advisor fails, the code falls through to `runToolAgent` with required tools.

Relevant code:

- `src/lib/services/whatsapp-agent.ts:1031-1064`
- `src/lib/ai/chat-agent.ts:96-250`
- `src/lib/ai/chat-agent.ts:1109-1123`

For the failed turn, this used:

- 20,497 character system prompt.
- 1,344 character reference context.
- 12 selected conversation messages.
- 8 tools.
- `toolChoice: "required"`.
- `parallelToolCalls: true`.
- NVIDIA client timeout of 12 seconds per provider call.

This happened after the system had already spent about 15 seconds on the direct advisor call and a large amount of time on database/context work. Vercel killed the request before any fallback or WhatsApp send could complete.

### 14. Reply Sending Was Never Reached

The actual outbound WhatsApp send happens only after the agent produces a qualification result.

Relevant code:

- `src/lib/services/whatsapp-agent.ts:463-474`
- `src/lib/services/whatsapp-agent.ts:1592-1727`
- `src/lib/whatsapp.ts:176-195`

Because the process died during AI execution, `sendTextMessage` was never called for the failed message.

### 15. Meta Delivery Status Updates Are Handled Separately

Outbound delivery/read statuses from Meta are processed in the same webhook route. They update `OutboundMessage` status and mark the provider event processed.

Relevant code:

- `src/app/api/webhooks/whatsapp/route.ts:360-438`

This path is not the cause of the missing reply. It only works after an outbound message exists.

## What Is Correct

- Signature validation exists and rejects missing/invalid signatures: `src/app/api/webhooks/whatsapp/route.ts:216-260`.
- Inbound messages are deduped by WhatsApp message ID: `src/app/api/webhooks/whatsapp/route.ts:541-563`.
- AI work is queued instead of intentionally running inline in production: `src/lib/automation/whatsapp-queue-policy.ts:41-56`.
- Automation jobs have leases, retry attempts, and dead-letter states: `prisma/schema.prisma:761-784`, `src/lib/automation/jobs.ts:670-724`.
- Job leasing avoids two active jobs for the same lead at once: `src/lib/automation/jobs.ts:344-388`.
- The outbound WhatsApp send uses Meta Cloud API and records `Message` plus `OutboundMessage`: `src/lib/services/whatsapp-agent.ts:1683-1702`.
- Status webhooks update outbound delivery state: `src/app/api/webhooks/whatsapp/route.ts:409-429`.

## What Is Broken or Vulnerable

### 1. No Durable Production Worker Is Actually Running

Code:

- `src/lib/automation/whatsapp-queue-policy.ts:41-56`
- `src/app/api/webhooks/whatsapp/route.ts:829-858`
- `src/lib/automation/runner.ts:307-372`
- `scripts/automation-worker.mjs:19-42`
- `.github/workflows/sequence-cron.yml:1-31`

Why it is wrong:

The system correctly queues the AI job, but production depends on a best-effort same-app HTTP kick or an external cron/worker. Vercel currently has no cron jobs configured. The repo has a GitHub Actions cron file, but the local machine cannot verify GitHub workflow secrets because GitHub CLI is not authenticated, and production DB state proves the queue is not continuously drained.

Production failure:

Jobs can sit `PENDING` or expired `LEASED` until another request happens to kick the processor.

Why you should care:

At scale, messages will be accepted and marked read, but replies will randomly stop when queue draining is not active.

### 2. The Queue Processor Is Still a Vercel Request

Code:

- `src/app/api/cron/sequences/route.ts:822-835`
- `src/lib/automation/runner.ts:214-263`

Why it is wrong:

The cron endpoint awaits the full processing batch. That includes database context loading, LLM calls, tool calls, WhatsApp sends, memory refresh, and routing. This is not a real worker process; it is an HTTP request with a hard platform timeout.

Production failure:

The failed turn hit `Vercel Runtime Timeout Error: Task timed out after 60 seconds`.

Why you should care:

One slow LLM turn can kill the request and leave job state inconsistent.

### 3. Direct Advisor Timeout Falls Through to a Slower Path

Code:

- `src/lib/services/whatsapp-agent.ts:968-1021`
- `src/lib/services/whatsapp-agent.ts:1031-1064`
- `src/lib/ai/llm.ts:35`
- `src/lib/ai/chat-agent.ts:32`

Why it is wrong:

After spending 15 seconds on direct advisor, the system starts the full tool-agent path with the same large runtime context. That is backwards for WhatsApp. After a direct LLM timeout, the system should send a safe deterministic reply or requeue a slower advisory job, not start another expensive LLM loop in the same request.

Production failure:

Direct advisor timed out at 15 seconds. Tool-agent started at 08:30:18. Vercel killed the request before a reply was sent.

Why you should care:

The fallback exists in code, but it is too late to help under serverless timeout.

### 4. Fallback Reply Is Unreachable When Vercel Kills the Function

Code:

- `src/lib/services/whatsapp-agent.ts:1066-1165`
- `src/lib/services/whatsapp-agent.ts:3049-3119`
- `src/lib/services/whatsapp-agent.ts:614-624`

Why it is wrong:

The code can build a technical fallback only if JavaScript catches an error. Vercel runtime timeout kills the function. No catch block runs.

Production failure:

Trace remains `RUNNING`, provider event remains `PENDING`, and no fallback WhatsApp message is recorded.

Why you should care:

Leads can get permanent silence after the app already showed blue tick.

### 5. Read Receipt Happens Before Reply Is Guaranteed

Code:

- `src/app/api/webhooks/whatsapp/route.ts:86-130`
- `src/app/api/webhooks/whatsapp/route.ts:487-493`

Why it is risky:

This is good for instant blue tick and typing indicator, but it creates a bad customer experience if reply generation fails later.

Production failure:

The lead sees read/blue tick, but no reply arrives.

Why you should care:

Blue tick without reply feels worse than a delayed reply because the lead knows the business "saw" the message.

### 6. Webhook Still Takes Too Long Before Returning

Code:

- `src/app/api/webhooks/whatsapp/route.ts:499-726`
- `src/app/api/webhooks/whatsapp/route.ts:868`

Why it is wrong:

Even though AI is queued, the webhook still does many DB operations, cancels sequences, creates traces, and enqueues jobs before returning. The failed production webhook took about 14.2 seconds.

Production failure:

Meta webhook delivery becomes vulnerable to retries and timeout pressure under load.

Why you should care:

With many simultaneous WhatsApp messages, webhook intake itself can become the bottleneck.

### 7. Queue Kick Failure Is Recorded, Not Recovered

Code:

- `src/app/api/webhooks/whatsapp/route.ts:834-858`
- `src/lib/automation/runner.ts:366-372`

Why it is wrong:

If the same-app queue kick times out or fails, the code records diagnostics but does not guarantee another processor will pick up the job.

Production failure:

The log shows `queue_kick_failed`, and the job is still leased/running later.

Why you should care:

This is a silent reliability gap. The app can know queue dispatch failed and still leave the user with no reply.

### 8. Provider Event State Depends on Full AI Success

Code:

- `src/app/api/webhooks/whatsapp/route.ts:697`
- `src/lib/automation/process.ts:83-90`

Why it is wrong:

The provider event is marked processed only after `handleIncomingMessage` finishes. If the serverless runtime is killed, the event remains `PENDING` forever until another recovery path fixes it.

Production failure:

Latest inbound `ProviderEvent` is still `PENDING`.

Why you should care:

Operations views cannot trust `PENDING` to mean "not started"; it may mean "started and died".

### 9. Stale Lease Recovery Only Runs When the Processor Runs

Code:

- `src/lib/automation/runner.ts:231-241`
- `src/lib/automation/jobs.ts:537-590`

Why it is wrong:

Expired leases are recovered at the start of a processing batch. If no cron/worker is running, recovery never happens.

Production failure:

The latest job lease expired at `2026-05-24T08:31:08Z`, but it is still `LEASED`.

Why you should care:

The system can stall permanently after one timeout.

### 10. One-Letter or Noisy Replies Are Sent to the Heavy LLM Path

Code:

- `src/lib/services/whatsapp-agent.ts:2744-2785`
- `src/lib/services/whatsapp-agent.ts:2802-2868`

Why it is wrong:

The lead replied `V`. The previous bot question was basically "buy, rent/lease, or property-management?" A one-letter unclear reply should get an immediate clarification response. Instead, it missed deterministic handling and went to the full LLM path.

Production failure:

A one-character message triggered rich context rebuild, a 20k prompt, direct advisor timeout, and tool-agent startup.

Why you should care:

High-frequency WhatsApp conversations contain typos, one-letter replies, stickers, and short acknowledgements. These must not burn a full AI turn by default.

### 11. Prompt Size Is Too Large for a Live WhatsApp Reply SLA

Code:

- `src/lib/services/whatsapp-agent.ts:793-820`
- `src/lib/ai/compose-agent-prompt.ts:87-94`
- `src/lib/ai/chat-agent-tools.ts:180-1118`

Why it is wrong:

The real production prompt was 20,497 characters before reference context. That is too large for a fast WhatsApp turn, especially on an OpenAI-compatible NVIDIA hosted model with strict timeouts.

Production failure:

The same model passed the tiny test but timed out on the real prompt.

Why you should care:

Latency grows with prompt size, tool schema size, model queue time, and number of LLM rounds.

### 12. The AI Settings Test Gives a False Sense of Safety

Code:

- `src/app/api/integrations/ai/test/route.ts:84-99`
- `src/lib/ai/runtime-validation.ts:224-239`
- `src/lib/ai/runtime-validation.ts:282-320`
- `src/lib/ai/runtime-validation.ts:578-590`

Why it is wrong:

The test checks a basic direct chat and a small simulated tool loop. It does not load real lead memory, real prompt layers, real WhatsApp history, real workspace knowledge, real trace writing, or real WhatsApp send.

Production failure:

AI test passed in about 13.2 seconds while the real WhatsApp job failed.

Why you should care:

The test proves "provider can answer", not "production WhatsApp agent can reply within SLA".

### 13. Phone Number ID Is Not Uniquely Enforced

Code:

- `prisma/schema.prisma:188-212`
- `src/app/api/webhooks/whatsapp/route.ts:445-451`

Why it is risky:

`WhatsAppConfig.workspaceId` is unique, but `phoneNumberId` is not unique. The webhook uses `findFirst({ phoneNumberId, isActive: true })`. If two active workspaces ever store the same phone number ID, routing is nondeterministic.

Production failure:

No current evidence that this caused the latest failed message. This is a workspace isolation vulnerability.

Why you should care:

Multi-workspace SaaS must make cross-workspace message routing impossible at the database level, not just by UI discipline.

### 14. Current Scale Controls Are Theoretical Without a Worker

Code:

- `src/lib/automation/worker-policy.ts:1-7`
- `src/lib/automation/runner.ts:24-78`
- `scripts/automation-worker.mjs:19-86`

Why it is wrong:

The code has concurrency defaults and fair workspace grouping, but those only matter when a real worker is running. On Vercel, multiple inbound webhooks can spawn multiple same-app kicks, each trying to process queue work inside separate function requests.

Production failure:

One failed message already stalled the queue. At 1000 WhatsApp conversations, this will produce thundering-herd queue kicks, slow DB leasing, and many stuck leases.

Why you should care:

The current architecture cannot be sold as reliable high-volume WhatsApp automation until queue execution is moved to a durable worker.

## Why Blue Tick Happens but Reply Does Not

The blue tick happens here:

- `src/app/api/webhooks/whatsapp/route.ts:487-493`

The app sends Meta:

- `status: "read"`
- `message_id`
- `typing_indicator` when AI dispatch is expected

The reply would happen here:

- `src/lib/services/whatsapp-agent.ts:1683-1702`

That code was never reached. The runtime died in the AI stage:

- Direct advisor timeout: `src/lib/services/whatsapp-agent.ts:968-1021`
- Tool-agent started after timeout: `src/lib/services/whatsapp-agent.ts:1031-1064`
- Vercel killed the function before reply send.

## Correct Architecture

### Required Production Shape

The correct architecture is:

1. Webhook intake returns fast.
2. Webhook stores the inbound event and message.
3. Webhook marks read and typing if desired.
4. Webhook enqueues a durable job.
5. A real worker process drains the queue continuously.
6. The worker has a longer runtime than Vercel route handlers.
7. The worker sends the WhatsApp reply.
8. The worker updates trace, provider event, lead memory, routing, and dashboard data.
9. A separate recovery loop marks stale jobs and stale traces as retryable or failed.

### What This Means in This Codebase

Use the existing database queue as the source of truth, but stop pretending a Vercel route is a worker.

Minimum viable production fix:

1. Run `scripts/automation-worker.mjs` as a separate always-on process on a worker host.
2. Keep `/api/cron/sequences` as an emergency/manual drain endpoint only.
3. Add a stale-job monitor that runs even when no WhatsApp messages arrive.
4. Reduce WhatsApp turn budget to one LLM path per message.
5. After direct advisor timeout, send deterministic fallback or requeue, do not start tool-agent in the same request.
6. Add deterministic clarification for ambiguous short replies like `V`.
7. Replace the AI settings test with a production-path simulation that loads real prompt composition and checks reply SLA.

Better long-term fix:

1. Move automation jobs to a proper queue system such as Redis/BullMQ, Upstash QStash, Inngest, or another durable worker platform.
2. Keep Prisma DB as business state, not the only job execution engine.
3. Use one worker group for WhatsApp replies and another for slow post-reply work like memory refresh, lead routing, analytics, and sequence scheduling.
4. Enforce per-lead ordering in the queue.
5. Enforce per-workspace concurrency limits.
6. Add a job heartbeat so a killed worker is detected without waiting for the next cron.

## Immediate Fix Order

1. Start a real production worker for `PROCESS_INBOUND_MESSAGE` and recovery. Without this, every other fix is partial.
2. Change timeout behavior so direct advisor timeout does not fall through to tool-agent in the same request.
3. Add deterministic handling for short unclear replies after menu questions.
4. Shrink the WhatsApp prompt and tool schema used for normal live turns.
5. Add stale trace/job recovery that marks old `RUNNING` traces and expired `LEASED` jobs visibly.
6. Make the AI settings test run the real WhatsApp prompt path with current workspace context and an SLA threshold.
7. Add a unique database constraint for active `phoneNumberId` routing or enforce it in application writes.
8. Add dashboard alerts for `ProviderEvent.PENDING`, `AutomationJob.LEASED`, and `AgentTurnTrace.RUNNING` older than the reply SLA.

## What Not To Do

- Do not simply raise the 15 second LLM timeout. That makes the Vercel 60 second failure more likely.
- Do not put full AI processing back into the webhook. That will make Meta webhook intake unreliable.
- Do not trust the AI settings test as proof that WhatsApp production replies work.
- Do not add more prompt layers before reducing the current 20k prompt.
- Do not rely on inbound messages to recover expired queue leases.

## Current Operational Recovery

For the current stuck production state:

1. The latest job `cmpjinun7000e5pmt7xqxnqly` is expired but still `LEASED`.
2. The latest trace `cmpjinu29000c5pmtgwjnev1k` is still `RUNNING`.
3. The latest inbound provider event `cmpjinn4m00025pmt8ogn763k` is still `PENDING`.

Running the existing cron endpoint can recover the lease, but it may repeat the same heavy AI path and time out again. Recovery should be paired with either a real worker or a temporary deterministic reply strategy.

## Final Diagnosis

The system is not failing because WhatsApp or the LLM is disconnected. WhatsApp receives the message, Meta read receipt works, the database stores the lead/message/job, and NVIDIA responds in the small integration test. The production path fails because queue execution is not durable and the real WhatsApp AI turn is too heavy for a Vercel request. The architecture must move from "webhook kicks a serverless cron request" to "webhook enqueues, worker drains, recovery loop supervises".
