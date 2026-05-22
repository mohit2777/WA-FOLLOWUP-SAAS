# Priya JSON Output Contract

Priya has two outputs on every WhatsApp turn:

1. `replyToLead.message` is the exact text sent to the lead on WhatsApp.
2. The final stored JSON is the system state used by routing, memory, consultants, and voice calling.

The app sends only the lead-facing message to WhatsApp. It stores the rest.

## Fields

```json
{
  "message": "Lead-facing WhatsApp text",
  "score": 0,
  "status": "NEEDS_MORE_INFO",
  "intent": "BUY",
  "summary": "Lead wants a 3BHK in Kokapet and still needs loan approval confirmation.",
  "dataPoints": {
    "budget": "1.5 Cr",
    "timeline": "this month",
    "location": "Kokapet",
    "propertyType": "3BHK apartment",
    "purpose": "self use",
    "loanApproval": null
  },
  "missingDataPoints": ["loanApproval"],
  "askedFor": ["loanApproval"],
  "consultantNextBestAction": "Confirm loan approval status, then offer a call or site visit.",
  "shouldTriggerCall": true
}
```

## How Each Field Works

- `message`: the exact WhatsApp reply. It must be natural human text, not JSON.
- `score`: 0 to 100 lead score.
- `status`: `QUALIFIED`, `INTERESTED`, `NEEDS_MORE_INFO`, or `NOT_INTERESTED`.
- `intent`: the lead's current intent, such as `BUY`, `RENT`, `INVEST`, `PROPERTY_MANAGEMENT`, `BOOK_CALL`, or `SITE_VISIT`.
- `summary`: short internal summary for Priya, the voice agent, and consultants.
- `dataPoints`: the six deterministic real-estate fields the system tracks.
- `missingDataPoints`: every data point still unknown after the turn.
- `askedFor`: the one or two data points Priya asked the lead to provide in this reply.
- `consultantNextBestAction`: short instruction for the human consultant.
- `shouldTriggerCall`: true when the app should call only after WhatsApp follow-up gets no reply.

## Runtime Sync

- WhatsApp inbound: Priya reads memory, prior messages, calls, bookings, and stored data points, replies naturally, then stores this JSON.
- Database: the app writes the structured state to lead metadata under `realEstateQualification` and keeps `realEstateProfile` in sync for scoring.
- Follow-up: if required fields are still missing, the existing deterministic router schedules WhatsApp follow-up and an AI call if the lead does not reply.
- Voice call: Vapi/Bolna tools can read the same memory and should use the summary, data points, missing fields, and assigned consultant context.
- Consultant: the dashboard can use `consultantNextBestAction`, `summary`, and `realEstateProfile` to decide the next human step.
