# Real Estate Demo and Sales Flow

This document explains how to demo and sell the improved system to real-estate agencies.

## Positioning

Do not pitch this as “AI chatbot software.” Pitch the business outcome.

Recommended positioning:

> “We help real-estate agencies convert more property inquiries into qualified calls and site visits by responding instantly on WhatsApp, qualifying leads automatically, following up consistently, and showing agents which buyers to call first.”

## Target customer

Start with agencies that already receive inbound leads from:

- Facebook/Instagram ads;
- WhatsApp click-to-chat ads;
- property portals;
- website forms;
- walk-ins/phone inquiries;
- Google ads.

Best early ICP:

- 3-30 sales agents;
- already spends money on leads;
- owner complains about slow follow-up;
- WhatsApp is the main communication channel;
- no disciplined CRM usage;
- high lead leakage between inquiry and site visit.

Avoid first:

- agencies with no lead flow;
- agencies wanting a complete CRM replacement;
- agencies that need custom property inventory integrations before paying;
- agencies that do not use WhatsApp.

## Demo story

The demo should show one simple revenue path:

```text
Inquiry -> Instant WhatsApp reply -> Qualification -> Project answer/assets -> Booking/site visit -> Dashboard hot lead -> Agent action
```

## Demo scenario 1 — Buyer qualification

Lead message:

```text
Hi, I saw your ad for 3BHK flats. Price?
```

Expected AI behavior:

1. Acknowledge interest.
2. Use knowledge base for price guidance if available.
3. Avoid claiming exact live price unless known.
4. Ask budget/location/timeline.
5. Store:
   - project interest;
   - property type/configuration = 3BHK;
   - objection/question = price.
6. Score increases.

Expected dashboard result:

- Lead appears as new/qualifying.
- Real-estate profile shows “3BHK” and price interest.
- Next action asks budget/location or suggests call.

## Demo scenario 2 — Qualified hot lead

Lead message:

```text
Looking for 3BHK in Kokapet, budget around 1.5 Cr. Want to move in 2-3 months.
```

Expected AI behavior:

1. Extract budget, location, config, timeline.
2. Mark as qualified/hot.
3. Ask if they want a quick call or site visit.
4. If they give time, create booking.

Expected dashboard result:

- Score 80+.
- Hot lead panel shows this lead.
- Next best action: “Call now / book site visit.”
- Lead detail shows budget/location/config/timeline.

## Demo scenario 3 — Asset request

Lead message:

```text
Can you send floor plan and brochure?
```

Expected AI behavior:

1. Search/list business assets.
2. Send relevant floor plan/brochure image if available.
3. Reply briefly: “I sent the available floor plan/brochure above.”
4. Ask if they want a site visit/call.

Expected dashboard result:

- Timeline records asset send/outbound message.
- Conversation shows media response.
- Lead profile updates interest/next action.

## Demo scenario 4 — No reply follow-up

Situation:

- Lead asked for price but stopped replying.

Expected sequence:

1. Wait 15 minutes/2 hours depending sequence.
2. Send short WhatsApp follow-up inside 24h.
3. Outside 24h, use approved template.
4. If high value and still no reply, trigger Vapi call.

Expected dashboard result:

- Sequence enrollment visible.
- Outbound messages visible.
- AI call log appears if triggered.

## Demo scenario 5 — AI call

Situation:

- Qualified lead score >= 80 but no booking.

Expected Vapi behavior:

1. Call lead.
2. Confirm if good time.
3. Confirm requirement.
4. Offer call/site visit.
5. Book or mark callback requested/not interested.

Expected dashboard result:

- Call log transcript/summary.
- Lead status/outcome updated.
- Next best action updated.
- Booking created if confirmed.

## Demo scenario 6 — Human handoff

Lead message:

```text
Can you give final discount? I want to negotiate with someone.
```

Expected AI behavior:

1. Do not negotiate.
2. Say a sales advisor can confirm best available terms.
3. Request human handoff.
4. Disable AI for the conversation if current behavior supports this.

Expected dashboard result:

- Conversation marked human mode.
- Handoff required.
- Agent sees summary and recommended next action.

## Demo data checklist

Before demo, create/upload:

### Knowledge base

- project inventory CSV;
- pricing/payment plan info;
- location/connectivity note;
- FAQ;
- site visit process;
- legal/disclaimer note;
- objection handling note.

### Business assets

- project exterior image;
- floor plan;
- location map;
- brochure page image;
- amenities image;
- logo.

### Workspace profile

- business description;
- target audience;
- offer summary;
- tone;
- booking instructions;
- escalation instructions;
- prohibited claims;
- supported languages.

### Sequence setup

- new lead no reply;
- qualified but not booked;
- booking reminders;
- long-term nurture.

## Sales pitch script

Use this concise pitch:

```text
Most agencies pay for leads but lose them after the inquiry because response is slow, WhatsApp follow-up is inconsistent, and agents spend time on people who are not ready.

We install a WhatsApp AI lead conversion system for your agency.

It replies instantly, qualifies the buyer, answers project questions, sends brochures/floor plans, follows up automatically, calls hot leads with AI, books site visits, and gives your agents a dashboard of who to call first.

The goal is simple: more qualified calls and site visits from the leads you already pay for.
```

## Offer packaging

### Starter implementation

For first clients:

- setup: $300-$500;
- monthly: $150-$300/month.

Includes:

- one WhatsApp number/workspace;
- one real-estate qualification flow;
- one knowledge base setup;
- one default follow-up sequence;
- basic dashboard training;
- 1-2 rounds of prompt tuning.

### Agency/pro package

For larger agencies:

- setup: $1,000-$2,500;
- monthly: $500-$1,500/month.

Includes:

- multiple users/agents;
- richer knowledge base;
- Vapi AI calling;
- CRM sync;
- custom follow-up sequences;
- weekly reporting;
- ongoing optimization.

## Discovery questions for prospects

Ask agency owners:

1. How many leads do you get per month?
2. Where do leads come from?
3. How quickly does your team reply on WhatsApp?
4. How many leads become site visits?
5. How do you know which leads are hot?
6. Do agents consistently follow up after 1 day, 3 days, 7 days?
7. Do you have project brochures/pricing/floor plans in organized files?
8. Do you use CRM today? Which one?
9. Would more qualified site visits be worth paying for?

## Proof metrics to show after installation

Track weekly:

- leads received;
- AI response time;
- qualified leads;
- hot leads;
- calls/site visits booked;
- human handoffs;
- AI calls attempted/answered;
- lost/not interested;
- follow-ups sent;
- source-to-booking conversion.

## What to avoid promising

Do not promise:

- guaranteed sales;
- guaranteed ROI;
- guaranteed property appreciation;
- exact inventory/pricing if not integrated;
- legal/financial advice;
- replacing human sales agents.

Promise:

- faster response;
- better qualification;
- consistent follow-up;
- clearer agent priorities;
- fewer missed leads;
- more booked conversations/site visits when lead flow and offer are real.
