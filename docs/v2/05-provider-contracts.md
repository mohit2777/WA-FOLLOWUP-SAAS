# V2 Provider Contracts

## Core Rule

External providers are replaceable. The app owns the business state.

WhatsApp, LLM, and voice providers can send or receive events, but they do not own leads, qualification, routing, or consultant handoff.

## WhatsApp

Inbound webhook must provide:

- workspace-resolvable phone number id
- external message id
- sender phone
- message type
- message content
- timestamp
- raw payload

App must:

- verify the webhook
- dedupe by message id
- store provider event
- store inbound message
- enqueue worker job
- return fast

Worker sends:

- text message
- later media message if approved

Worker stores:

- outbound message id
- sent/delivered/read status when callbacks arrive
- failure reason if send fails

## LLM Provider

The LLM provider is used only through the Priya contract.

Required:

- API key
- model name
- timeout
- JSON-only response mode when available

The app must protect against:

- invalid JSON
- mixed text plus JSON
- slow response
- rate limit
- empty response
- provider outage

## Voice Provider

Voice provider is optional in v1.

When added, it must receive:

- lead id
- workspace id
- lead phone
- latest summary
- missing fields
- consultant assignment if any
- tool/webhook secret

Voice provider must return:

- call id
- status
- transcript
- summary
- qualification updates
- whether lead already spoke to consultant

The app decides whether to call again.

## Internal Provider Safety

Every provider callback must be verified.

Every callback must map to:

- workspace
- provider event
- lead if applicable
- job or trace if applicable

Unknown callbacks are saved as failed provider events, not ignored silently.

## Required V1 Environment

V1 needs only:

- database URL
- app URL
- auth secret
- admin seed credentials
- WhatsApp verify token
- WhatsApp access token
- WhatsApp phone number id
- LLM provider API key
- LLM model
- internal job/worker secret if exposed over HTTP

No Supabase, Inngest, Vercel cron, or n8n envs are required for the core runtime.
