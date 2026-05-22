# Real Estate Lead System Improvement Pack

> **For coding agents:** Read this file first, then read the linked documents in order. This pack converts the current generic WhatsApp/Vapi lead-follow-up SaaS into a real-estate agency lead conversion operating system.

## Goal

Turn the existing WA-FOLLOWUP-SAAS product into a sellable real-estate lead conversion system that helps agencies:

- respond instantly to inbound WhatsApp/property leads;
- qualify buyers, investors, tenants, sellers, and landlords;
- answer project/property questions using knowledge base data;
- send brochures, floor plans, project images, and maps from business assets;
- trigger AI calls for hot or non-responsive qualified leads;
- book sales calls/site visits;
- show agents exactly who to call next from the dashboard;
- sync important outcomes to CRM.

## Current repo baseline

The current app already has strong foundations:

- `Workspace` multi-tenant model.
- WhatsApp Cloud API configuration and webhook handling.
- AI tool-calling WhatsApp agent.
- Vapi outbound AI calling.
- `Lead`, `Conversation`, `Message`, `LeadMemory`, `LeadTimelineEvent`.
- `AutomationJob` and `LeadAutomationState` for durable orchestration.
- `Sequence`, `SequenceNode`, `SequenceEnrollment` for follow-ups.
- `KnowledgeBase`, `KnowledgeDocument`, `DocumentChunk` for RAG.
- `BusinessAsset` for images/floor plans/brochure visuals.
- `Booking` for calls/site visits.
- `CrmConfig` and `CrmSyncLog` for CRM sync.
- Dashboard pages for leads, conversations, bookings, analytics, settings, sequences, assets, knowledge base, and traces.

Do **not** rewrite the product. Improve it in-place around a real-estate vertical.

## Read order

1. [`01-product-architecture.md`](./01-product-architecture.md)
   - Product architecture, workflows, lead lifecycle, scoring, WhatsApp and Vapi behavior.
2. [`02-implementation-plan.md`](./02-implementation-plan.md)
   - Bite-sized implementation tasks with exact repo paths and verification steps.
3. [`03-agent-prompts-and-config.md`](./03-agent-prompts-and-config.md)
   - Real-estate workspace profile, WhatsApp prompt, Vapi prompt, scoring rules, sequence templates.
4. [`04-dashboard-and-data-contracts.md`](./04-dashboard-and-data-contracts.md)
   - Lead metadata schema, dashboard UI requirements, API/data contract guidance.
5. [`05-demo-and-sales-flow.md`](./05-demo-and-sales-flow.md)
   - Demo flow and positioning for selling to agencies.
6. [`06-sequence-builder-and-templates.md`](./06-sequence-builder-and-templates.md)
   - Starter sequence templates and the backend requirements for a real if/else builder.

## Rules for coding agents

Before changing code in this repo:

1. Read `AGENTS.md` in the repo root.
2. Use GitNexus impact analysis before editing any function/class/method as required by `AGENTS.md`.
3. Prefer small changes that preserve the existing architecture.
4. Use `Lead.metadata.realEstateProfile` for MVP before adding new Prisma models.
5. Do not add broad generic “database tools” to AI agents. Use narrow domain tools.
6. Keep WhatsApp and Vapi as channel specialists; the app/database remain the source of truth.
7. Do not break existing generic lead-follow-up behavior. Real-estate features should be additive/config-driven.
8. Add tests or simulator coverage for every behavioral change.

## MVP success definition

A real-estate agency owner should be able to watch this demo and immediately understand the value:

1. A new lead arrives from WhatsApp/ad/website.
2. The AI replies instantly.
3. The AI qualifies budget, location, property type, purpose, and timeline.
4. The AI answers property/project questions using uploaded knowledge.
5. The AI sends a relevant brochure/floor-plan/image asset when useful.
6. The system scores the lead and marks the next best action.
7. A hot or non-responsive qualified lead gets an AI call.
8. A site visit/sales call is booked.
9. The dashboard shows the agent who to call first and why.

## Commercial positioning

Do not describe this as “AI chatbot software.” The sellable outcome is:

> “We help real-estate agencies convert more property inquiries into qualified calls and site visits by responding instantly on WhatsApp, qualifying leads automatically, following up consistently, and showing agents which buyers to call first.”
