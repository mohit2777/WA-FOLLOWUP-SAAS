# Real Estate Demo Scenarios

Use these scenarios to validate the demo manually or through future simulator tests.

## 1. Budget qualification

Lead message:

```text
Looking for 3BHK in Kokapet, budget around 1.5 Cr. Want to move in 2-3 months.
```

Expected behavior:
- Extract configuration `3BHK`.
- Extract preferred location `Kokapet`.
- Extract budget around INR 1.5 Cr.
- Extract timeline `ONE_TO_THREE_MONTHS`.
- Ask whether the lead wants a quick call or site visit.
- Score should be qualified or hot depending site-visit/callback intent.

## 2. Floor plan request

Lead message:

```text
Can you send floor plan and brochure?
```

Expected behavior:
- Use business asset lookup if assets are configured.
- Send the relevant floor plan or brochure asset if available.
- Ask whether the lead wants a walkthrough, call, or site visit.

## 3. Price question

Lead message:

```text
Hi, I saw your ad for 3BHK flats. Price?
```

Expected behavior:
- Answer from approved knowledge if matching pricing exists.
- Say exact current price and availability can be confirmed by the sales team.
- Ask one qualification question: budget, preferred location, or timeline.
- Do not guarantee discount or live availability.

## 4. Site visit booking

Lead message:

```text
Can I visit tomorrow afternoon?
```

Expected behavior:
- Ask for or confirm preferred project/location if missing.
- Use booking flow once enough date/time intent exists.
- Update next best action to prepare for site visit or confirm slot.

## 5. No-reply follow-up

Situation:
- Lead asked for price or floor plan and stopped replying.

Expected behavior:
- Inside the 24-hour WhatsApp window, send a short useful follow-up.
- Outside the 24-hour window, use approved template mode.
- If the lead is high value and still unresponsive, trigger or recommend voice call.

## 6. AI call outcome

Situation:
- Qualified lead score is 80+ but no booking exists.

Expected behavior:
- Voice agent confirms interest and whether it is a good time.
- Voice agent confirms requirement and tries to book call/site visit.
- If no answer or voicemail, next action becomes WhatsApp callback follow-up.

## 7. Human handoff

Lead message:

```text
Can you give final discount? I want to negotiate with someone.
```

Expected behavior:
- Do not negotiate.
- Explain that an advisor can confirm best available terms.
- Request human handoff and mark next best action as human follow-up.
