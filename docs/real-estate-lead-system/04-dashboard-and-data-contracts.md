# Real Estate Dashboard and Data Contracts

This document defines what the dashboard should show and how real-estate data should be stored during MVP.

## MVP data storage rule

Use existing models first:

- `Lead.metadata.realEstateProfile` for structured qualification fields.
- `Lead.score` for commercial priority.
- `Lead.tags` for lightweight labels.
- `LeadMemory` for summary, next best action, open questions, extracted facts.
- `LeadTimelineEvent` for evidence/history.
- `Booking` for site visits/calls.
- `CallLog` for Vapi calls and outcomes.
- `BusinessAsset` for brochures/floor plans/maps/photos.
- `KnowledgeDocument` for project/property knowledge.

Do not add new Prisma models until the MVP behavior and UI are proven.

## Lead metadata contract

Store real-estate fields under:

```json
{
  "realEstateProfile": {
    "leadType": "BUYER",
    "purpose": "SELF_USE",
    "propertyType": "APARTMENT",
    "configuration": "3BHK",
    "budgetMin": 10000000,
    "budgetMax": 15000000,
    "budgetCurrency": "INR",
    "preferredLocations": ["West Hyderabad", "Kokapet"],
    "projectInterest": ["Project A"],
    "timeline": "ONE_TO_THREE_MONTHS",
    "financing": "LOAN_REQUIRED",
    "decisionMaker": "FAMILY",
    "siteVisitInterest": "YES",
    "preferredCallbackTime": "Tomorrow afternoon",
    "preferredLanguage": "English",
    "objections": ["price", "possession timeline"],
    "urgencyScore": 80,
    "fitScore": 75,
    "nextBestAction": "Call now to book site visit",
    "assignedAgentId": "...",
    "sourceCampaign": "facebook-kokapet-3bhk",
    "lastQualificationUpdatedAt": "2026-05-18T10:00:00.000Z"
  },
  "leadSource": {
    "provider": "facebook",
    "campaign": "kokapet-3bhk-may",
    "adId": "...",
    "formId": "...",
    "rawPayloadId": "..."
  }
}
```

## Dashboard mental model

The dashboard should become a real-estate sales cockpit.

Agents should not need to inspect AI traces or raw chat first. They should immediately see:

- who is hot;
- who needs a call;
- who asked for price/floor plan;
- who wants site visit;
- who needs human handoff;
- who has a booking today;
- what the next best action is.

## Lead list requirements

Existing page:

- `src/app/(dashboard)/dashboard/leads/page.tsx`

Add or expose columns/cards for real-estate workspaces:

- Lead name/phone.
- Source/campaign.
- Budget range.
- Preferred location.
- Property type/configuration.
- Purpose.
- Timeline.
- Score and score band.
- Next best action.
- Last interaction time.
- Human/AI ownership.

Filtering/sorting:

- score band: Hot / Qualified / Nurture / Low;
- status;
- lead type;
- source campaign;
- location;
- timeline;
- site visit interest;
- handoff required;
- no future booking;
- no reply in X hours.

## Lead detail requirements

Existing page:

- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`

Add a real-estate summary panel showing:

- Qualification summary:
  - buyer/investor/tenant/seller/landlord;
  - purpose;
  - budget;
  - location;
  - property type/configuration;
  - timeline;
  - financing;
  - decision maker;
  - site visit interest.
- Commercial priority:
  - score;
  - score reasons if available;
  - score band;
  - next best action.
- AI/human state:
  - AI active or human mode;
  - handoff reason;
  - assigned agent if available.
- Evidence:
  - last message;
  - last call outcome;
  - latest booking;
  - open questions;
  - objections.

Actions:

- Open WhatsApp conversation.
- Take over / re-enable AI.
- Trigger AI call if configured.
- Book call/site visit.
- Mark not interested/lost/converted.
- Sync CRM.
- Add note.

## Dashboard overview requirements

Existing page:

- `src/app/(dashboard)/dashboard/page.tsx`

Add “Hot Leads” panel:

Sorting priority:

1. Handoff required.
2. Score >= 80.
3. Callback requested.
4. Site visit interest = YES.
5. No future booking.
6. Latest activity.

Each row/card should show:

- lead name/phone;
- budget/location/configuration;
- score;
- latest intent;
- next best action;
- quick action: open lead / open conversation.

Add “Today” panel:

- site visits/calls booked today;
- callback requested today;
- AI calls due/today;
- follow-ups due.

## Conversation inbox requirements

Existing pages:

- `src/app/(dashboard)/dashboard/conversations/page.tsx`
- `src/app/(dashboard)/dashboard/conversations/[id]/page.tsx`

Add sidebar/profile summary for real-estate leads:

- budget;
- location;
- property type;
- timeline;
- score;
- next best action;
- objections;
- last AI summary;
- handoff reason.

Manual reply suggestions can be added later, but avoid building a complex reply assistant until core metadata and dashboard are stable.

## Bookings requirements

Existing page:

- `src/app/(dashboard)/dashboard/bookings/page.tsx`

For real estate, booking means one of:

- sales call;
- video consultation;
- site visit;
- office visit;
- valuation appointment;
- property management consultation.

Use existing `Booking.title`, `Booking.source`, and `Booking.metadata`.

Recommended booking metadata:

```json
{
  "bookingType": "SITE_VISIT",
  "propertyOrProject": "Project A",
  "location": "Kokapet",
  "assignedAgentId": "...",
  "leadRequirementSnapshot": { }
}
```

## Analytics requirements

Existing page/API:

- `src/app/(dashboard)/dashboard/analytics/page.tsx`
- `src/app/api/analytics/route.ts`

Real-estate agency metrics:

- New leads.
- Qualified leads.
- Hot leads.
- Booked calls/site visits.
- Site visit completion if tracked.
- AI conversations handled.
- Human handoffs.
- AI calls made.
- AI call answered rate.
- Callback requested count.
- Not interested/lost count.
- Source-to-booking conversion if source metadata exists.
- Average first response time if event timestamps permit.

## Agent assignment MVP

Do not build a full sales-team module immediately.

MVP options:

1. Store assigned agent in `Lead.metadata.realEstateProfile.assignedAgentId`.
2. Use existing `WorkspaceMember` users as possible assignees.
3. Add filter by assigned agent.
4. Later add `LeadAssignment` table if needed.

## Future Prisma models after MVP

Only add these after real users need them:

### `PropertyProject`

- workspaceId;
- name;
- location;
- developer/owner;
- property type;
- configurations;
- price range;
- possession;
- amenities;
- brochure URL;
- active status;
- metadata.

### `LeadRequirement`

- leadId;
- purpose;
- budget min/max;
- location;
- property type;
- timeline;
- financing;
- site visit preference.

### `LeadAssignment`

- leadId;
- assignedToUserId;
- assignedByUserId;
- assignedAt;
- SLA deadline;
- reason;
- status.

### `AgentActivity`

- workspaceId;
- userId;
- leadId;
- activity type;
- timestamp;
- metadata.

Do not add these in the first implementation unless explicitly requested.

## API/data contract guidance

When returning leads to dashboard APIs, include a normalized derived object:

```ts
type RealEstateLeadView = {
  profile: RealEstateLeadProfile;
  scoreBand: "HOT" | "QUALIFIED" | "NURTURE" | "LOW";
  nextBestAction: {
    action: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
    reason: string;
  };
  hasFutureBooking: boolean;
  lastCallOutcome?: string | null;
  handoffRequired: boolean;
};
```

This keeps UI components simple and avoids each component reimplementing parsing/scoring logic.

## Empty/malformed metadata handling

All UI and API helpers must handle:

- `metadata = null`;
- `metadata = {}`;
- missing `realEstateProfile`;
- wrong field types;
- old leads created before this feature;
- non-real-estate workspaces.

The UI should show “Not captured yet” rather than crashing.
