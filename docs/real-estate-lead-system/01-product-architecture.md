# Real Estate Lead Conversion OS — Product Architecture

> **For Hermes/coding agents:** Use `subagent-driven-development` if implementing this plan task-by-task. This is the target product architecture, not a greenfield rewrite.

## Goal

Package the existing WA-FOLLOWUP-SAAS app as a real-estate agency lead conversion operating system.

## Core product promise

Real-estate agencies lose money because leads are slow to receive replies, agents waste time on unqualified buyers, and follow-up is inconsistent. This system should:

- respond instantly on WhatsApp;
- qualify the buyer/investor/tenant/seller;
- answer project/property questions from knowledge base;
- send assets such as brochures, floor plans, maps, and photos;
- follow up automatically;
- call hot leads using Vapi AI;
- book sales calls or site visits;
- show agents a prioritized sales cockpit.

## High-level architecture

```text
Lead Sources
  - WhatsApp click-to-chat
  - Facebook/Instagram lead ads
  - Website forms
  - Property portals
  - Manual CSV/import/API
        |
        v
Lead Intake/API Layer
  - normalize lead source
  - find/create Lead
  - store source/campaign metadata
  - create Conversation if WhatsApp
        |
        v
App-Owned Orchestrator
  - AutomationJob
  - LeadAutomationState
  - ProviderEvent dedupe
  - SequenceEnrollment
  - channel policy checks
        |
        +--> WhatsApp AI Agent
        |     - qualify
        |     - answer using RAG
        |     - send assets
        |     - book appointment
        |     - request human handoff
        |
        +--> Follow-Up Sequence Engine
        |     - wait nodes
        |     - WhatsApp free text/templates
        |     - AI calls
        |     - stop conditions
        |
        +--> Vapi Voice Agent
        |     - call hot/non-responsive leads
        |     - qualify by voice
        |     - book or request callback
        |     - update status/outcome
        |
        +--> Agent Dashboard
        |     - hot leads
        |     - inbox
        |     - bookings/site visits
        |     - next best action
        |     - agent accountability
        |
        +--> CRM Sync
              - HubSpot/Salesforce/LeadSquared
```

## Existing repo components to preserve

- `src/app/api/webhooks/whatsapp/route.ts`: inbound WhatsApp webhook.
- `src/lib/services/pipeline.ts`: core orchestration for inbound messages, sequences, bookings, calls, CRM sync.
- `src/lib/ai/chat-agent-tools.ts`: WhatsApp tool definitions.
- `src/lib/ai/context.ts`: unified context builder.
- `src/lib/ai/compose-agent-prompt.ts`: prompt layering.
- `src/lib/vapi.ts` and `src/lib/vapi-events.ts`: Vapi setup, calls, events.
- `prisma/schema.prisma`: source of truth for current database models.
- `src/app/(dashboard)/dashboard/*`: existing operator UI surfaces.

## Domain model for real estate MVP

Use the existing `Lead.metadata` JSON first. Do **not** add Prisma models until the MVP dashboard and agent behavior prove value.

Recommended object:

```ts
type RealEstateLeadProfile = {
  leadType?: "BUYER" | "INVESTOR" | "TENANT" | "SELLER" | "LANDLORD" | "UNKNOWN";
  purpose?: "SELF_USE" | "INVESTMENT" | "RENTAL" | "SELL" | "LEASE" | "PROPERTY_MANAGEMENT" | "UNKNOWN";
  propertyType?: "APARTMENT" | "VILLA" | "PLOT" | "COMMERCIAL" | "OFFICE" | "RETAIL" | "UNKNOWN";
  configuration?: string; // e.g. 2BHK, 3BHK, 4BHK, villa, 200 sq yd plot
  budgetMin?: number;
  budgetMax?: number;
  budgetCurrency?: string; // default workspace currency
  preferredLocations?: string[];
  projectInterest?: string[];
  timeline?: "IMMEDIATE" | "THIS_MONTH" | "ONE_TO_THREE_MONTHS" | "THREE_TO_SIX_MONTHS" | "SIX_PLUS_MONTHS" | "BROWSING" | "UNKNOWN";
  financing?: "CASH" | "LOAN_PRE_APPROVED" | "LOAN_REQUIRED" | "NOT_DECIDED" | "UNKNOWN";
  decisionMaker?: "SELF" | "SPOUSE" | "FAMILY" | "COMPANY" | "INVESTOR_GROUP" | "UNKNOWN";
  siteVisitInterest?: "YES" | "NO" | "MAYBE" | "UNKNOWN";
  preferredCallbackTime?: string;
  preferredLanguage?: string;
  objections?: string[];
  urgencyScore?: number; // 0-100 derived score component
  fitScore?: number; // 0-100 derived score component
  nextBestAction?: string;
  assignedAgentId?: string;
  sourceCampaign?: string;
  lastQualificationUpdatedAt?: string;
};
```

Store under:

```json
{
  "realEstateProfile": { ... },
  "leadSource": {
    "provider": "facebook|website|whatsapp|portal|manual|api",
    "campaign": "...",
    "adId": "...",
    "formId": "..."
  }
}
```

## Lead lifecycle

Map real-estate sales stages onto existing models:

- New inquiry: `Lead.status = NEW`
- Qualification in progress: `Lead.status = QUALIFYING`
- Buyer profile complete: `Lead.status = QUALIFIED`
- Engaged but not booked: `Lead.status = INTERESTED`
- Site visit/call booked: `Lead.status = BOOKED`
- Sale/rental closed: `Lead.status = CONVERTED`
- Not a fit: `Lead.status = NOT_INTERESTED` or `LOST`
- Needs human: `LeadAutomationState.status = HANDOFF_REQUIRED` and `Conversation.isAiEnabled = false`

Avoid adding many new lead statuses initially. Use tags/metadata for real-estate-specific stages like `visited`, `negotiation`, `loan_pending`, `documentation_pending`.

## Scoring model

Use `Lead.score` as a 0-100 commercial priority score.

Suggested scoring:

- Budget known: +20
- Preferred location known: +15
- Property type/configuration known: +15
- Timeline under 30 days: +20
- Wants site visit/call: +20
- Financing ready/pre-approved/cash: +10
- Asked price/payment/floor plan/project detail: +10
- Has clear objection to handle: +5
- Just browsing: -20
- Unresponsive for 48+ hours: -15
- Not interested: set to 0

Score bands:

- 80-100: hot lead; human or AI call quickly.
- 60-79: qualified; follow up and try to book.
- 40-59: nurture.
- 0-39: low priority or stop.

## WhatsApp AI behavior

The WhatsApp agent should move each lead toward one outcome:

- qualified profile;
- booked site visit/sales call;
- human handoff;
- nurture sequence;
- stop/lost.

Conversation rules:

1. Ask 1-2 questions at a time, not a long form.
2. Prioritize budget, location, property type/configuration, and timeline.
3. Use knowledge base for factual property/project/pricing/process questions.
4. Use business assets for brochures, images, maps, floor plans, payment plan visuals.
5. Never guarantee appreciation, availability, legal status, discounts, or exact pricing unless present in approved knowledge.
6. Handoff for negotiation, legal/compliance, angry users, exact live availability, high-value leads, or user asking for a human.
7. After giving value, ask for the next small commitment: call, site visit, callback time, preferred location, or budget confirmation.

## Vapi AI calling behavior

Vapi should be a channel specialist, not the orchestrator.

Trigger AI calls when:

- score >= 80 and no human has contacted quickly;
- lead asked for a callback;
- qualified lead stopped replying;
- lead has site visit intent but did not book;
- sequence reaches an AI call node;
- human operator manually triggers call later.

Do not call:

- not-interested leads;
- already booked leads unless reminder/confirmation logic exists;
- low-score cold leads;
- outside legal/consent policy for the target market.

Call outcomes:

- `BOOKED`: booking/site visit created.
- `INTERESTED`: continue WhatsApp/human follow-up.
- `CALLBACK_REQUESTED`: create next action/callback time in metadata/memory.
- `NOT_INTERESTED`: stop or mark not interested.
- `VOICEMAIL`: send WhatsApp follow-up if allowed.

## Default real-estate sequences

### Sequence A — New lead no reply

1. Initial WhatsApp AI reply immediately.
2. Wait 15 minutes.
3. Ask buyer purpose/budget/location.
4. Wait 2 hours.
5. Offer to shortlist options.
6. Wait 24 hours.
7. Use approved WhatsApp template if outside 24-hour window.
8. If score/source is valuable, schedule Vapi call.
9. End or nurture.

### Sequence B — Qualified but not booked

1. Wait 30 minutes after qualification.
2. Ask whether today/tomorrow works for call/site visit.
3. Wait 4 hours.
4. Send relevant brochure/floor plan/project asset if available.
5. Wait 24 hours.
6. Trigger Vapi call.
7. If no answer, send callback follow-up.
8. Handoff high-value leads.

### Sequence C — Site visit/call booked

1. Send confirmation.
2. Reminder 24 hours before.
3. Reminder 2 hours before.
4. After visit/call, ask if they want pricing/payment plan/similar options.
5. Handoff to human for negotiation.

### Sequence D — Long-term nurture

Weekly or bi-weekly only:

- new matching project;
- price/payment update;
- location insight;
- investment/rental yield note if approved;
- festival/limited offer only if true and approved.

## Human handoff rules

Set `Conversation.isAiEnabled = false` and `LeadAutomationState.status = HANDOFF_REQUIRED` when:

- lead asks for an agent/human;
- lead wants negotiation/discount;
- lead asks legal/document/payment commitment questions;
- lead is angry or confused;
- AI has no RAG match for factual answer;
- high-value lead threshold is reached;
- site visit is requested and human confirmation is required;
- compliance risk is detected.

The handoff summary should include:

- lead profile;
- budget/location/configuration/timeline;
- latest objection;
- last AI response;
- recommended next message/call script;
- why handoff happened.

## What should not be built yet

Avoid these until a real client/demo validates the core flow:

- full property inventory CRUD system;
- complex agent commission module;
- ad-spend attribution engine;
- custom CRM replacement;
- multi-channel omnichannel inbox beyond WhatsApp/Vapi;
- broad generic agent builder;
- generic database tools for the LLM.
