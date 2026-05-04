# AI Memory And Vapi Calling Plan

## Why This Exists

The chatbot was able to send the logo, but when the lead asked what had just been sent, the agent behaved like it had no memory. The database already stored the event; the missing piece was an explicit interaction-memory layer that the agent can read before answering.

## Best-Practice Pattern Used

- Keep short-term memory as recent conversation state for immediate continuity.
- Keep long-term memory in persistent database records, not inside one giant prompt.
- Give agents read-only tools to retrieve older or cross-channel context on demand.
- Keep action tools separate from memory tools so the model cannot confuse "read history" with "send a message" or "book a call".
- Use compact summaries in the default prompt, and retrieve deeper raw context only when needed.
- Keep tool outputs structured and small enough for real-time channels.

References used:

- OpenAI function calling: https://platform.openai.com/docs/guides/function-calling
- OpenAI Agents SDK sessions: https://openai.github.io/openai-agents-python/sessions/
- LangGraph memory overview: https://docs.langchain.com/oss/python/langgraph/memory
- Vapi tools: https://docs.vapi.ai/tools/
- Vapi custom tools: https://docs.vapi.ai/tools/custom-tools
- Vapi dynamic variables / assistant overrides: https://docs.vapi.ai/assistants/dynamic-variables
- Vapi server URLs: https://docs.vapi.ai/server-url/setting-server-urls

## Implemented Now

### Shared Interaction Memory Service

`src/lib/lead-interaction-memory.ts` now builds a structured memory package for one lead:

- oldest stored WhatsApp messages
- recent WhatsApp transcript
- last assistant action, including sent images/assets
- outbound/follow-up sends
- Vapi call summaries and transcript excerpts
- bookings
- lead timeline events
- durable `LeadMemory` summary and open questions

The prompt gets a compact version. The full database remains queryable through the tool layer instead of being dumped into every model call.

### WhatsApp Chatbot Memory Tool

The WhatsApp agent now has `lookupInteractionMemory`.

Use cases:

- "What did you send just now?"
- "Do you remember our previous chats?"
- "What happened on the last call?"
- "Did I already book?"
- "What was discussed earlier?"

The tool returns structured context and the last assistant action. The system prompt now tells the agent to use it before asking the lead to repeat information.

### Deterministic Continuity Path

For obvious memory questions, the server answers directly from saved memory before the LLM runs. This reduces latency and prevents dumb replies for simple continuity questions.

Example expected behavior:

Lead: "What have you sent just now?"

Bot: "Mohit, I just sent the brand logo here on WhatsApp."

### Vapi Read-Only Memory Tool

A new Vapi tool endpoint is available:

`/api/vapi/tools/interaction-memory`

The saved Vapi assistant now includes `lookupInteractionMemory`, so the voice agent can fetch prior WhatsApp messages, previous call summaries/transcripts, follow-up history, and bookings during calls.

## Vapi Calling Infrastructure Plan

### 1. Before Call

The app should build an outbound call context with:

- lead profile
- latest WhatsApp summary
- last assistant action
- open questions
- previous Vapi call outcome
- current booking status
- current date/time and timezone
- knowledge-base catalog labels

This is already partly done through `buildOutboundAssistantOverrides`; it now includes the interaction-memory context too.

### 2. During Call

The Vapi assistant should have these tools:

- `lookupInteractionMemory`: reads prior chats, follow-ups, call summaries/transcripts, and bookings.
- `lookupKnowledgeBase`: answers business facts from RAG.
- `bookCustomerAppointment`: books the meeting.
- `updateLeadStatus`: records qualified/interested/not interested/lost.
- `requestHumanHandoff`: escalates to a human.
- `endCall`: ends the call when enabled.

The voice prompt should require memory lookup when the caller asks about previous interactions, and knowledge lookup when the caller asks factual business questions.

### 3. After Call

The Vapi webhook should save:

- transcript
- summary
- structured outcome
- booking result
- follow-up need
- objections
- next step

Then `refreshLeadMemory({ mode: "full" })` should run so the durable memory improves after each completed call.

### 4. Follow-Up Generator

The follow-up generator should use the same memory service before creating follow-ups:

- check recent WhatsApp context
- check previous calls
- check last sent template/free text
- avoid repeating the same message
- use approved Meta templates when aligned
- generate a new template only when no approved template fits

## Clarifications Needed Before Larger Vapi Refactor

- Should every outbound Vapi call always start by calling `lookupInteractionMemory`, or only when the lead asks about prior context?
- Should call transcripts be fully available to the voice agent, or should we only expose summaries plus short transcript excerpts for privacy and latency?
- Should the Vapi memory tool be visible/toggleable in the Agent Architecture UI, or treated as mandatory read-only infrastructure?
- Should the same memory tool also be exposed on the dashboard for humans to inspect lead history?

## Production Direction

The durable architecture should be:

- Raw event log: messages, outbound sends, call logs, bookings, timeline events.
- Summarized memory: `LeadMemory`.
- Retrieval tools: `lookupInteractionMemory`, `lookupKnowledgeBase`, business action tools.
- Prompt: small persona/rules plus compact memory summary.
- Traces: every memory/tool/action step recorded for debugging.

This keeps the app reliable without turning the prompt into a giant, fragile wall of text.
