# AI Calling Provider Setup

This app supports Vapi and Bolna.ai from one workspace setting surface:

- Dashboard -> Settings -> AI Calling
- The selected provider starts outbound calls.
- The app remains the source of truth for call logs, memory, bookings, handoff, lead status, and final outcome.
- Vapi remains supported through Vapi-compatible tool result endpoints.
- Bolna uses the provider-neutral direct tool endpoints.

## Runtime URLs

Use the production app origin in place of `https://YOUR_APP_DOMAIN`.

### Outbound call API used by this app

- App trigger endpoint: `POST https://YOUR_APP_DOMAIN/api/ai-calling/calls`
- Legacy Vapi trigger endpoint retained: `POST https://YOUR_APP_DOMAIN/api/vapi/calls`

### Provider end-call webhooks

- Vapi: `POST https://YOUR_APP_DOMAIN/api/webhooks/vapi`
- Bolna.ai: `POST https://YOUR_APP_DOMAIN/api/webhooks/bolna`

### Bolna/direct tool handler URLs

- `lookupInteractionMemory`: `POST https://YOUR_APP_DOMAIN/api/ai-calling/tools/interaction-memory`
- `lookupKnowledgeBase`: `POST https://YOUR_APP_DOMAIN/api/ai-calling/tools/rag`
- `bookCustomerAppointment`: `POST https://YOUR_APP_DOMAIN/api/ai-calling/tools/book`
- `requestHumanHandoff`: `POST https://YOUR_APP_DOMAIN/api/ai-calling/tools/handoff`
- `updateLeadStatus`: `POST https://YOUR_APP_DOMAIN/api/ai-calling/tools/lead-status`
- `finalizeAiCallOutcome`: `POST https://YOUR_APP_DOMAIN/api/ai-calling/tools/finalize-call`

### Vapi-compatible tool handler URLs

- `lookupInteractionMemory`: `POST https://YOUR_APP_DOMAIN/api/vapi/tools/interaction-memory`
- `lookupKnowledgeBase`: `POST https://YOUR_APP_DOMAIN/api/vapi/tools/rag`
- `bookCustomerAppointment`: `POST https://YOUR_APP_DOMAIN/api/vapi/tools/book`
- `requestHumanHandoff`: `POST https://YOUR_APP_DOMAIN/api/vapi/tools/handoff`
- `updateLeadStatus`: `POST https://YOUR_APP_DOMAIN/api/vapi/tools/lead-status`
- `finalizeAiCallOutcome`: `POST https://YOUR_APP_DOMAIN/api/vapi/tools/finalize-call`

## Auth

Set one shared server secret for provider callbacks and tools:

```env
AI_CALLING_TOOL_SECRET=
AI_CALLING_WEBHOOK_SECRET=
BOLNA_TOOL_SECRET=
BOLNA_WEBHOOK_SECRET=
VAPI_SERVER_SECRET=
```

The app accepts `Authorization: Bearer <secret>` and provider-specific secret headers. Provider API keys are not global envs; save them per workspace inside Settings -> AI Calling.

## Prompt Contract To Paste Into The Calling Agent

```text
AI CALLING TOOL CONTRACT

Call context variables supplied by this app:
- workspaceId: the workspace/client ID.
- leadId: the lead ID.
- providerCallId: the provider execution/call ID when available.
- callProvider: VAPI or BOLNA.

Required tool behavior:
1. Before the first substantive answer, call lookupInteractionMemory with workspaceId and leadId.
2. Before answering factual business, pricing, policy, project, inventory, or availability questions, call lookupKnowledgeBase.
3. Only call bookCustomerAppointment after the caller clearly agrees to book or schedule.
4. Call requestHumanHandoff when the caller asks for a person, compliance risk appears, or confidence is low.
5. Call updateLeadStatus when the caller clearly becomes interested, qualified, not interested, booked, converted, or lost.
6. Before ending the call, always call finalizeAiCallOutcome exactly once with outcome, summary, nextStep, followUpNeeded, and bookingScheduled.
7. If a tool fails, do not invent the result. Explain that the team will follow up and continue safely.
```

## Bolna Call Trigger Payload Used By The App

The app calls Bolna with:

```json
{
  "agent_id": "workspace bolnaAgentId",
  "recipient_phone_number": "lead.whatsappPhone",
  "from_phone_number": "workspace bolnaFromPhoneNumber",
  "user_data": {
    "workspaceId": "...",
    "leadId": "...",
    "conversationId": "...",
    "enrollmentId": "...",
    "callProvider": "BOLNA",
    "provider": "BOLNA",
    "toolContract": "AI CALLING TOOL CONTRACT..."
  },
  "agent_data": {
    "voice_id": "optional workspace bolnaVoiceId"
  }
}
```

The Bolna webhook should send the execution payload to `/api/webhooks/bolna`. The app maps the execution ID to `CallLog.providerCallId` and processes final status, transcript, recording URL, extracted data, outcome, lead status, and memory refresh.
