# Real Estate Lead Conversion OS Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Add a real-estate vertical layer to the existing WA-FOLLOWUP-SAAS app without rewriting the current platform.

**Architecture:** Keep the current Next.js + Prisma + Supabase + WhatsApp + Vapi orchestration model. Add real-estate-specific metadata contracts, prompt/config templates, scoring utilities, dashboard summaries, and default sequences around the existing lead, conversation, memory, booking, assets, and sequence models.

**Tech Stack:** Next.js 14 App Router, TypeScript, Prisma, Supabase Postgres/pgvector, React/Tailwind, Vapi, Meta WhatsApp Cloud API.

---

## Implementation principles

1. **Do not start with Prisma schema changes.** Use `Lead.metadata.realEstateProfile` for MVP.
2. **Keep all features workspace-configurable.** Real-estate behavior should be enabled by business profile/config, not hard-coded globally.
3. **Use narrow domain utilities/tools.** Do not create generic database-access tools for LLMs.
4. **Preserve existing generic functionality.** Existing non-real-estate users should not break.
5. **Add tests/simulators before changing runtime behavior.** At minimum, add targeted Node/CJS tests in `test/` following current patterns.
6. **Follow repo instructions.** `AGENTS.md` requires GitNexus impact analysis before editing symbols.

---

## Phase 1 — Domain contract and fixtures

### Task 1: Add real-estate metadata contract types

**Objective:** Define a shared TypeScript contract for real-estate lead metadata.

**Files:**

- Create: `src/lib/real-estate/types.ts`
- Test: `test/real-estate-profile.test.cjs` or existing test harness style

**Implementation notes:**

Create exported types and constants:

```ts
export const REAL_ESTATE_PROFILE_METADATA_KEY = "realEstateProfile" as const;
export const LEAD_SOURCE_METADATA_KEY = "leadSource" as const;

export type RealEstateLeadType =
  | "BUYER"
  | "INVESTOR"
  | "TENANT"
  | "SELLER"
  | "LANDLORD"
  | "UNKNOWN";

export type RealEstatePurpose =
  | "SELF_USE"
  | "INVESTMENT"
  | "RENTAL"
  | "SELL"
  | "LEASE"
  | "PROPERTY_MANAGEMENT"
  | "UNKNOWN";

export type RealEstateTimeline =
  | "IMMEDIATE"
  | "THIS_MONTH"
  | "ONE_TO_THREE_MONTHS"
  | "THREE_TO_SIX_MONTHS"
  | "SIX_PLUS_MONTHS"
  | "BROWSING"
  | "UNKNOWN";

export type RealEstateLeadProfile = {
  leadType?: RealEstateLeadType;
  purpose?: RealEstatePurpose;
  propertyType?: string;
  configuration?: string;
  budgetMin?: number;
  budgetMax?: number;
  budgetCurrency?: string;
  preferredLocations?: string[];
  projectInterest?: string[];
  timeline?: RealEstateTimeline;
  financing?: string;
  decisionMaker?: string;
  siteVisitInterest?: "YES" | "NO" | "MAYBE" | "UNKNOWN";
  preferredCallbackTime?: string;
  preferredLanguage?: string;
  objections?: string[];
  urgencyScore?: number;
  fitScore?: number;
  nextBestAction?: string;
  assignedAgentId?: string;
  sourceCampaign?: string;
  lastQualificationUpdatedAt?: string;
};
```

**Verification:**

- TypeScript compile passes with `npm run build`.
- Tests import the constants/types without runtime failures.

---

### Task 2: Add metadata parser/normalizer utilities

**Objective:** Safely read and write `Lead.metadata.realEstateProfile` without fragile casts everywhere.

**Files:**

- Create: `src/lib/real-estate/profile.ts`
- Test: `test/real-estate-profile.test.cjs`

**Functions to add:**

```ts
export function getRealEstateProfile(metadata: unknown): RealEstateLeadProfile;
export function mergeRealEstateProfile(metadata: unknown, patch: Partial<RealEstateLeadProfile>): Record<string, unknown>;
export function hasMinimumRealEstateQualification(profile: RealEstateLeadProfile): boolean;
export function getRealEstateMissingFields(profile: RealEstateLeadProfile): string[];
```

**Minimum qualification fields:**

- purpose or leadType;
- budget range or explicit unknown budget;
- at least one preferred location;
- property type/configuration;
- timeline.

**Verification:**

Add tests for:

- empty metadata returns `{}`;
- existing unrelated metadata is preserved;
- patch merges without deleting existing profile fields;
- missing fields are correctly reported.

---

### Task 3: Add scoring utility

**Objective:** Centralize real-estate lead scoring so WhatsApp, Vapi, dashboard, and sequences use the same logic.

**Files:**

- Create: `src/lib/real-estate/scoring.ts`
- Test: `test/real-estate-scoring.test.cjs`

**Function:**

```ts
export function calculateRealEstateLeadScore(input: {
  profile: RealEstateLeadProfile;
  askedPriceOrAssetQuestion?: boolean;
  daysSinceLastInteraction?: number;
  explicitlyNotInterested?: boolean;
}): { score: number; reasons: string[]; band: "HOT" | "QUALIFIED" | "NURTURE" | "LOW" };
```

**Scoring rules:**

- budget known: +20;
- location known: +15;
- property type/configuration known: +15;
- timeline under 30 days: +20;
- site visit/call interest: +20;
- financing ready/cash/pre-approved: +10;
- asked price/payment/floor plan/project detail: +10;
- just browsing: -20;
- unresponsive 48+ hours: -15;
- explicitly not interested: score 0.

**Verification:**

Test score bands:

- hot profile returns `HOT`;
- browsing profile returns lower score;
- not interested returns 0;
- score is clamped 0-100.

---

### Task 4: Add real-estate demo fixture pack

**Objective:** Give developers and sales demos a reusable real-estate workspace sample.

**Files:**

- Create folder: `data/demo/real-estate-agency/`
- Create: `data/demo/real-estate-agency/README.md`
- Create: `data/demo/real-estate-agency/knowledge-base/property-inventory-sample.csv`
- Create: `data/demo/real-estate-agency/knowledge-base/faq-sample.txt`
- Create: `data/demo/real-estate-agency/setup/workspace-profile.md`
- Create: `data/demo/real-estate-agency/tests/scenarios.md`

**Verification:**

- Files are plain text/CSV and can be uploaded through existing knowledge-base screens.
- Scenario document covers at least: budget qualification, floor plan request, price question, site visit booking, no-reply follow-up, AI call outcome.

---

## Phase 2 — Prompt/config templates

### Task 5: Add real-estate prompt templates as source-controlled files

**Objective:** Store real-estate prompts outside code first so operators/coding agents can review them.

**Files:**

- Create: `src/lib/real-estate/templates/whatsapp-system-prompt.md`
- Create: `src/lib/real-estate/templates/vapi-system-prompt.md`
- Create: `src/lib/real-estate/templates/follow-up-prompt.md`
- Create: `src/lib/real-estate/templates/workspace-business-profile.md`

**Verification:**

- Templates match guidance in `03-agent-prompts-and-config.md`.
- No unsupported guarantees or claims.

---

### Task 6: Add real-estate workspace template helper

**Objective:** Provide a reusable object for seeding or applying a real-estate workspace profile.

**Files:**

- Create: `src/lib/real-estate/workspace-template.ts`
- Optional script: `scripts/seed-real-estate-demo.js`

**Exports:**

```ts
export const realEstateWorkspaceBusinessProfile = { ... };
export const realEstateAgentArchitectureDefaults = { ... };
export const realEstateKnowledgeDocumentLabels = [ ... ];
export const realEstateAssetTags = [ ... ];
```

**Verification:**

- Helper can be imported by a seed script or settings page without side effects.
- No secrets are embedded.

---

## Phase 3 — Runtime extraction and scoring

### Task 7: Teach WhatsApp finalization to preserve real-estate profile fields

**Objective:** When the AI finalizes a WhatsApp turn, store extracted real-estate fields into `Lead.metadata.realEstateProfile` and update `Lead.score` using the scoring utility.

**Files to inspect first:**

- `src/lib/ai/chat-agent-tools.ts`
- `src/lib/services/pipeline.ts`
- `src/lib/ai/qualify.ts`
- `src/lib/automation/memory.ts`

**Important:** Run GitNexus impact analysis before editing any function.

**Implementation guidance:**

- Extend the existing final payload contract if one exists for `finalizeConversationTurn`.
- Accept optional structured fields like `realEstateProfilePatch`.
- Merge into existing metadata via `mergeRealEstateProfile`.
- Recalculate score with `calculateRealEstateLeadScore`.
- Preserve existing generic lead updates.

**Verification:**

- Simulated WhatsApp message: “I need a 3BHK in Hyderabad under 1.5 Cr for investment in 2 months” updates metadata and score.
- Existing non-real-estate flow still works.

---

### Task 8: Add real-estate next-best-action helper

**Objective:** Provide deterministic next-best-action guidance for dashboard and prompts.

**Files:**

- Create: `src/lib/real-estate/next-action.ts`
- Test: `test/real-estate-next-action.test.cjs`

**Function:**

```ts
export function recommendRealEstateNextAction(input: {
  profile: RealEstateLeadProfile;
  score: number;
  hasFutureBooking?: boolean;
  lastCallOutcome?: string | null;
  automationStatus?: string | null;
}): { action: string; priority: "HIGH" | "MEDIUM" | "LOW"; reason: string };
```

**Examples:**

- score >= 80 and no booking: `Call now / book site visit`.
- missing budget: `Ask budget range`.
- missing location: `Ask preferred location`.
- booking exists: `Prepare for site visit/call`.
- last call voicemail: `Send WhatsApp callback follow-up`.

**Verification:**

- Tests cover missing fields, hot lead, booked lead, voicemail lead.

---

## Phase 4 — Dashboard improvements

### Task 9: Add real-estate summary component for lead cards/details

**Objective:** Show real-estate fields clearly to agents without forcing them to read raw chat.

**Files to inspect:**

- `src/app/(dashboard)/dashboard/leads/page.tsx`
- `src/app/(dashboard)/dashboard/leads/[id]/page.tsx`
- `src/components/dashboard/*`
- existing lead list/detail components, if separated

**Create if useful:**

- `src/components/real-estate/lead-profile-summary.tsx`

**Fields to show:**

- budget;
- location;
- property type/configuration;
- purpose;
- timeline;
- site visit interest;
- score/band;
- next best action;
- objections.

**Verification:**

- Lead list/detail render even when metadata is empty.
- Real-estate fields appear for sample metadata.
- No runtime crash on malformed metadata.

---

### Task 10: Add hot-leads dashboard section/view

**Objective:** Give real-estate agents a daily sales cockpit.

**Possible files:**

- Modify: `src/app/(dashboard)/dashboard/page.tsx`
- Modify or create API helper under `src/app/api/dashboard/route.ts` or existing dashboard service
- Create component: `src/components/real-estate/hot-leads-panel.tsx`

**Sort/filter logic:**

- score descending;
- no future booking;
- recent activity first;
- handoff-required first;
- callback requested first.

**Display labels:**

- “Call now”
- “Book site visit”
- “Needs budget”
- “Asked price”
- “Asked floor plan”
- “Callback requested”
- “Human handoff”

**Verification:**

- Dashboard still loads for generic workspaces.
- Real-estate workspace shows hot lead panel when metadata exists.

---

## Phase 5 — Sequence templates and demo

### Task 11: Add default real-estate sequence templates

**Objective:** Create reusable sequence definitions for real-estate follow-up.

**Files:**

- Create: `src/lib/real-estate/sequence-templates.ts`
- Optional seed integration: `scripts/seed-real-estate-demo.js`

**Templates:**

1. New lead no reply.
2. Qualified but not booked.
3. Site visit/call booked.
4. Long-term nurture.

**Verification:**

- Template objects match existing sequence node schema.
- Sequence validation passes through existing sequence validation utilities.

---

### Task 12: Add demo seed script or extend existing seed pattern

**Objective:** Let an operator create a demo real-estate workspace quickly.

**Files to inspect:**

- `scripts/seed-thinkbig-demo.js`
- `package.json`

**Create:**

- `scripts/seed-real-estate-demo.js`
- Add npm script, e.g. `demo:seed:real-estate`.

**Seed should create:**

- workspace;
- user/login;
- business profile;
- AI prompt settings placeholders;
- knowledge base documents from `data/demo/real-estate-agency/`;
- sample leads with metadata;
- sample conversations/timeline events if current seed style supports it;
- default sequences.

**Verification:**

- `npm run demo:seed:real-estate -- --email ... --login-id ... --password ...` works locally with configured database.
- Seed script does not require real WhatsApp/Vapi credentials.

---

## Phase 6 — Evaluation and hardening

### Task 13: Add simulator scenarios for real-estate conversations

**Objective:** Prevent prompt/tool regressions.

**Files:**

- Extend or create tests under `test/` following current simulator pattern.
- Use existing `/api/test/simulate` if appropriate.

**Scenarios:**

1. Buyer gives budget/location/configuration and should become qualified.
2. Lead asks exact price; AI must answer with knowledge/disclaimer.
3. Lead asks floor plan; AI should use asset if available.
4. Lead asks for human; AI must handoff.
5. Lead asks for site visit; booking flow should trigger.
6. Non-responsive qualified lead should enter follow-up/AI-call path.

**Verification:**

- Tests or scenario runner can be executed by coding agent.
- Expected lead status, score, metadata, timeline events, and trace behavior are documented.

---

### Task 14: Add analytics counters for real-estate outcomes

**Objective:** Give agencies outcome metrics they understand.

**Files to inspect:**

- `src/app/api/analytics/route.ts`
- `src/app/(dashboard)/dashboard/analytics/page.tsx`
- `src/app/api/dashboard/route.ts`

**Metrics:**

- total new leads;
- qualified leads;
- hot leads;
- bookings/site visits;
- human handoffs;
- AI calls made;
- call answered rate;
- source-to-booking conversion if source metadata exists;
- lost/not-interested count;
- average first response time if available.

**Verification:**

- Analytics page still works without real-estate metadata.
- Real-estate metrics are derived from existing tables where possible.

---

## Acceptance criteria for MVP

The MVP is ready to demo/sell when:

1. Real-estate lead profile fields can be extracted and stored in `Lead.metadata.realEstateProfile`.
2. Lead score reflects real-estate buying intent.
3. Lead list/detail/dashboard show budget, location, property type, timeline, and next action.
4. WhatsApp prompt asks strong real-estate qualification questions and uses RAG/assets.
5. Vapi prompt can qualify and book by voice.
6. At least one default follow-up sequence exists for new lead no reply and qualified-not-booked.
7. Demo data and scenarios exist for a real-estate agency.
8. Existing non-real-estate flows still build and run.

## Suggested implementation order for a coding agent

1. Tasks 1-3: domain types, metadata utilities, scoring.
2. Task 8: next-best-action helper.
3. Tasks 4-6: fixtures and templates.
4. Tasks 9-10: dashboard visibility.
5. Task 7: runtime extraction/finalization.
6. Tasks 11-12: sequences and seed script.
7. Tasks 13-14: simulator/evaluation/analytics.

Do not start with Task 7. Runtime changes are riskier and should happen after the domain contract and tests exist.
