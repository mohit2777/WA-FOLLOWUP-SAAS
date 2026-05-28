# Unified Memory

Date written: 2026-05-26 21:10 IST

Status: target memory contract for the v3 architecture reset.

Baseline:

- `00-current-app-inventory.md` records the real current app.
- `01-product-operating-model.md` defines the app-owned workflow boundary.
- `04-lead-conversation-and-handoff.md` defines lead and conversation ownership.
- `05-whatsapp-agent-contract.md` defines Priya's live-tool contract.

This document defines how memory should work across WhatsApp, Priya, AI calling, handoff, bookings, routing, and dashboard visibility.

## 1. Purpose

Memory is what keeps the system from acting like every message is a new conversation.

The target memory system must answer:

- who is this lead?
- which workspace owns the lead?
- what did the lead say before?
- what did the app send before?
- what did Priya last ask?
- what facts are already known?
- what questions are still open?
- was an image, call, booking, or handoff already done?
- what should a consultant know when taking over?
- what should Priya avoid repeating?

Memory must not become a second source of business truth.

The database remains the source of truth.

Memory is a read model built from database truth.

## 2. Current Source Reality

The app currently has several memory layers:

1. Raw activity records
   - conversations
   - messages
   - outbound messages
   - call logs
   - bookings
   - lead timeline events
   - provider events
   - agent traces

2. Durable lead memory
   - `LeadMemory`
   - summary
   - latest intent
   - relationship stage
   - next best action
   - extracted facts
   - open questions
   - latest interaction timestamps

3. Interaction memory
   - recent messages
   - oldest messages
   - recent outbound sends
   - call summaries
   - bookings
   - recent timeline
   - last assistant action

4. Compact Priya session memory
   - workspace plus phone session key
   - lead snapshot
   - durable summary
   - known preferences
   - open questions
   - recent messages
   - last assistant action

This is the right shape.

The main target is to make the ownership explicit and expose it clearly in dashboard and traces.

## 3. Memory Identity

The logical identity of a WhatsApp memory session is:

```text
workspace ID + normalized phone number
```

This is correct because the same phone number can exist in multiple customer workspaces.

The production session key should not expose the raw phone number.

Current Priya session key shape:

```text
wa:{workspaceId}:{digest}
```

Current source behavior:

- phone is normalized by keeping digits and plus sign
- workspace ID is sanitized
- digest uses HMAC when a secret is available
- fallback digest uses SHA-256 when no secret is available
- only the first 32 digest characters are used

This is good enough for production logs because the raw phone number does not appear in the session key.

Target rule:

Every memory view must be isolated by workspace.

No memory lookup should ever read another workspace's lead, even when the phone number is the same.

## 4. Memory Ownership

The app owns memory.

Priya can read memory.

Priya cannot write durable memory directly.

The app writes memory after events:

- inbound WhatsApp message stored
- Priya reply sent
- manual reply sent
- human handoff changed
- consultant assigned
- call started or completed
- booking created or updated
- routing state changed
- outbound follow-up sent
- voice tool finished

The database owns the facts.

The memory builder compresses those facts.

Priya uses the compressed version.

## 5. Raw Activity Records

Raw activity records are the base memory.

They include:

- `Message`
- `OutboundMessage`
- `CallLog`
- `Booking`
- `LeadTimelineEvent`
- `AgentTurnTrace`
- `ProviderEvent`
- `LeadAutomationState`

These records should never be replaced by a memory summary.

If the memory summary is wrong, the app should be able to rebuild it from raw records.

Target:

- Raw records are append-first and audit-friendly.
- Memory is derived from them.
- Operators can inspect the underlying records when memory looks wrong.

## 6. Durable Lead Memory

Durable lead memory is stored in `LeadMemory`.

It contains:

- summary
- latest user intent
- relationship stage
- next best action
- last inbound time
- last outbound time
- last call time
- last interaction time
- last call outcome
- last channel
- extracted facts
- open questions

Current refresh behavior:

1. The app loads lead, recent messages, recent calls, latest outbound message, latest booking, automation state, and AI config when needed.
2. It builds a fallback memory from these records.
3. In full mode, it may ask the configured model to compress memory into a JSON summary.
4. It merges old facts, lead metadata, generated facts, and booking facts.
5. It upserts `LeadMemory`.
6. If the memory table is missing, it logs and skips instead of crashing the whole flow.

Current modes:

- `light`: deterministic fallback memory, lower latency
- `full`: can call the model to produce a richer memory snapshot when AI config is available

Target:

- Light refresh should remain safe for post-reply and webhook paths.
- Full refresh should be reserved for background jobs, not the live WhatsApp critical path.
- Durable memory should never be the only record of what happened.

## 7. Interaction Memory

Interaction memory is the rich cross-channel read model.

It is built by `getLeadInteractionMemory`.

It loads:

- lead snapshot
- assigned consultant
- durable memory
- message counts
- outbound message counts
- call counts
- booking counts
- recent messages
- oldest messages
- outbound messages
- call logs
- bookings
- timeline events
- last assistant action

This is the memory a human or agent needs when the question is:

- what did we discuss before?
- what did you send me?
- did I already book?
- who is assigned?
- what was the call outcome?
- what was the last assistant action?

Target:

- Interaction memory should be used for continuity questions and handoff briefings.
- It should be available to dashboard and AI trace views.
- It should be redacted for sensitive values before prompt display.
- It should be bounded so it does not overload the model.

## 8. Compact Priya Session Memory

Compact Priya memory is the attached n8n-style memory for one WhatsApp turn.

It is built from unified context and the session key.

It includes:

- session key
- lead status
- lead score
- assigned consultant label
- durable summary
- known preferences
- open questions
- last eight recent messages
- last assistant action

It intentionally leaves out:

- raw phone number in the session key
- internal provider secrets
- raw asset IDs in prompt-facing last assistant action
- long full transcript
- unrelated workspace data

Current prompt block starts with:

```text
PRIYA SESSION MEMORY:
Use this as the attached n8n-style memory for this WhatsApp lead session.
The session key is internal and must never be mentioned to the lead.
Do not ask the lead to repeat facts already present in this memory.
```

Target:

- Priya should always receive compact memory before replying when memory is enabled.
- Priya should treat memory as read-only.
- Priya should not mention the session key.
- Priya should not ask for facts already present.

## 9. Unified Context

Unified context is the broader app-built package used by Priya, follow-up, and voice.

It includes:

- chat history
- call context
- durable lead memory
- interaction memory
- temporal context
- business assets
- knowledge context
- knowledge matches
- lead profile
- assigned consultant

Current source behavior:

- It loads lead, recent messages, completed calls, workspace metadata, business assets, and interaction memory in parallel.
- It checks architecture settings to decide whether lead memory, temporal context, business assets, and knowledge are allowed.
- It searches knowledge when the current message requires it and knowledge is enabled.
- It formats the result for prompt usage.

Target:

- Unified context should remain the app-owned context builder.
- Priya should not fetch broad context herself.
- Tools should only fill gaps when the preloaded context is not enough.
- Context loading should be route-aware so simple turns do not load more than needed.

## 10. Memory In The WhatsApp Path

For a normal WhatsApp message, the target flow is:

1. Meta webhook receives the message.
2. App stores provider event, lead, conversation, message, and timeline.
3. If AI is disabled or message is not dispatchable, app refreshes memory in light mode and stops.
4. If AI is enabled, app queues a WhatsApp job.
5. Worker builds unified context.
6. Worker builds compact Priya memory from unified context.
7. Priya receives compact memory before replying.
8. Priya may call `lookupLeadContext` if she needs more continuity.
9. App sends reply or enters handoff.
10. App refreshes durable memory after the reply or handoff.
11. Trace stores the memory summary used by Priya.

Current source does most of this.

The key target improvement is dashboard visibility:

- show what memory was loaded
- show which facts were already known
- show whether Priya repeated a question despite memory
- show whether memory refresh succeeded

## 11. Memory In Human Handoff

When human handoff happens, memory becomes an operator briefing.

Target handoff memory should show:

- current lead summary
- latest user intent
- known preferences
- open questions
- last Priya reply
- last assistant action
- recent messages
- last image sent
- call outcomes
- bookings
- handoff reason
- assigned consultant
- next suggested human action

Current source:

- handoff disables AI
- handoff records timeline
- handoff touches automation state
- handoff refreshes memory
- interaction memory can already return consultant, messages, calls, bookings, and timeline

Target UI:

- Inbox human mode should show a handoff brief.
- My Leads should show the same brief for assigned consultants.
- Lead Detail should show the durable memory and raw timeline separately.

## 12. Memory In AI Calling

AI calling needs memory before the call starts.

Current source:

- call trigger builds unified context
- Vapi/Bolna prompt paths can use lead memory and interaction memory
- voice tools can call interaction memory lookup
- call result processors refresh memory after completion

Target:

- app should preload memory into call context before asking Vapi or Bolna to call
- voice agent should not be forced to call memory as the first spoken action
- voice memory tool should exist for explicit continuity questions during a call
- call result should refresh durable memory after final state is accepted

Doc 07 defines AI calling in full.

## 13. Memory In Bookings

Bookings must feed memory.

Current source:

- booking service refreshes lead memory after booking creation
- interaction memory reads booking records
- durable memory can include latest booking status and time

Target:

- if a booking is confirmed, memory should include it
- if a booking is cancelled or no-show, memory should include it
- Priya should not ask to schedule something already booked
- consultant handoff should show the next booking
- routing should use booking memory to avoid duplicate booking attempts

Doc 08 defines bookings in full.

## 14. Memory In Routing

Routing should read durable state and memory, but should not rely only on memory.

Target:

- routing reads canonical lead, conversation, automation state, bookings, calls, and consultant assignment
- memory can help explain context
- memory should not be the only reason a call or booking happens
- routing decisions should be written back to timeline and automation state
- memory refresh should follow meaningful routing state changes

## 15. What Priya Can Read

Priya can read:

- compact Priya memory
- recent conversation history
- selected database context
- lead profile snapshot
- assigned consultant label
- previous call context
- booking context
- knowledge matches
- business asset catalog
- tool results

Priya cannot read:

- other workspace data
- raw provider secrets
- API keys
- internal queue internals
- billing secrets
- full unbounded transcript unless the app explicitly provides it
- raw phone in the session key

## 16. What Priya Can Write

Priya cannot write memory directly.

Priya can only return:

- reply
- collected data
- lead summary
- score signal
- status signal
- handoff signal
- confidence
- finalizer output

The app decides what becomes memory.

Target:

- the memory writer should take Priya output as one input
- it should also use raw messages, calls, bookings, timeline, and lead state
- it should not blindly trust model-generated memory facts

## 17. Memory Refresh Timing

Memory should refresh after meaningful events.

Current source refreshes memory after:

- stored inbound messages when AI does not run
- Priya reply path after send
- manual reply
- human handoff
- consultant assignment
- booking creation
- AI call result processing
- outbound follow-up sends
- voice tool operations
- lead status update APIs

Target refresh policy:

- Live webhook path: light refresh only.
- Post-reply maintenance: light refresh.
- Handoff: light refresh immediately.
- Call completion: light refresh immediately, optional full refresh later.
- Booking creation/update: light refresh immediately.
- Nightly or scheduled cleanup: optional full refresh for active leads.
- Before AI call: use latest memory and raw context; do not block too long on full refresh.

## 18. Privacy And Redaction

Memory can contain sensitive data.

Target privacy rules:

- session keys should not expose raw phone numbers
- prompt-facing memory should avoid raw internal IDs where possible
- trace display should redact sensitive values
- memory tools should only operate inside the workspace
- public provider tools should verify workspace and lead ownership
- dashboard should show human-useful context without leaking secrets
- exported memory should be scoped and auditable

Current source already:

- uses hashed Priya session keys
- redacts interaction memory text in several prompt-facing paths
- scopes memory by workspace and lead
- checks lead existence by workspace in memory loaders

Remaining risk:

- Some prompt/context blocks can still include consultant phone/email when present.
- That may be intended for Priya, but dashboard and trace exposure should be permission-aware later.

## 19. Dashboard Memory Views

### Conversation Detail

Should show:

- latest compact memory used by Priya
- known preferences
- open questions
- last assistant action
- recent messages used for context
- whether memory refresh succeeded

### Lead Detail

Should show:

- durable lead memory
- raw timeline
- bookings
- calls
- outbound messages
- last memory refresh time
- rebuild memory action later

### My Leads

Should show:

- handoff brief
- known preferences
- open questions
- next suggested action
- last Priya reply

### AI Traces

Should show:

- memory session key
- compact memory summary
- runtime context
- interaction memory context
- whether `lookupLeadContext` was called

### Settings

Should show:

- whether lead memory is enabled
- whether interaction memory is used
- whether compact Priya memory is enabled
- latest dry-run memory behavior

## 20. Current Working Parts

The current app already has:

- workspace plus phone lead identity
- `LeadMemory`
- memory refresh service
- light and full refresh modes
- fallback memory when full generation is unavailable
- interaction memory loader
- compact Priya memory builder
- privacy-safe Priya session key
- prompt-facing Priya memory block
- lead context lookup tool
- memory refresh after WhatsApp reply
- memory refresh after handoff
- memory refresh after booking
- memory refresh after AI call result
- memory in production dry run
- trace diagnostics for compact memory summary
- dashboard memory read model for operator inspection
- Lead Detail memory panel
- Conversation Detail compact handoff memory panel
- AI Trace Detail compact Priya memory section
- operator rebuild action for one lead in light or full mode
- audit and lead timeline records for memory rebuild attempts
- timeline failure records when background memory refresh fails
- Control Room counters for missing, stale, and failed memory

## 21. Current Gaps

1. Full memory refresh is now surfaced as an operator action, but scheduled full refresh should stay behind the later worker-dispatch/reliability work so it does not add another unsupervised background path.

2. Some memory is generated by model compression in full mode, but there is no visible confidence or source mapping.

3. Compact Priya memory is good for the agent, and human operators now get a basic handoff brief; the brief still needs assignment SLA and resolution state later.

4. Context loading can still be heavier than needed for very simple turns.

## 22. Target Rules That Must Not Be Broken

Do not share memory across workspaces.

Do not use raw phone numbers as external memory keys.

Do not let Priya write durable memory directly.

Do not treat memory summary as more authoritative than raw records.

Do not ask leads for facts already present in memory.

Do not force a memory lookup tool on every turn if compact memory is already loaded.

Do not hide memory refresh failures forever.

Do not use memory to bypass handoff state.

Do not let a stale memory summary schedule calls or bookings by itself.

## 23. Acceptance Criteria

Unified memory is production-ready when:

1. Every lead memory session is scoped by workspace and phone.
2. Priya receives compact memory before a normal reply.
3. Priya can call `lookupLeadContext` only inside the same workspace and lead.
4. Durable `LeadMemory` can be rebuilt from raw records.
5. Memory refresh happens after inbound, outbound, handoff, call, booking, and manual reply events.
6. Dashboard shows current durable memory and recent raw activity.
7. Human handoff shows a usable lead brief.
8. AI traces show memory summary and memory lookup tool usage.
9. Memory refresh failures are visible or recoverable.
10. No provider or external tool receives raw cross-tenant memory.

## 24. Source Areas Checked

This document is based on source inspection of:

- `src/lib/ai/priya-memory.ts`
- `src/lib/automation/memory.ts`
- `src/lib/ai/context.ts`
- `src/lib/lead-interaction-memory.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/vapi-calls.ts`
- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`
- `src/lib/services/booking.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/app/api/webhooks/whatsapp/route.ts`
- `src/app/api/conversations/[id]/route.ts`
- `src/app/api/leads/[id]/route.ts`
- `prisma/schema.prisma`

This document does not change code.

## 25. Next Document

The next document should be:

`07-ai-calling.md`

It should define:

- when the app starts a call
- Vapi and Bolna boundaries
- call state machine
- voice tool contract
- provider callback ownership
- booking and handoff from calls
- where current AI calling is split or risky
