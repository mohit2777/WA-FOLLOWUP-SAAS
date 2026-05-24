# V2 Product Contract

## What This System Is

LeadFlow AI is a lead-conversion system for real estate agencies. It receives leads from WhatsApp first, then later from forms, ads, imports, and calls. It replies fast, qualifies the lead through Priya, records everything, follows up when the lead goes silent, and gives a consultant the exact next action needed to convert the lead.

## The One Promise

If a real lead messages the agency, the system must not lose the lead.

That means:

- the inbound message is saved
- the lead is tied to the correct workspace
- Priya replies or a visible failure is recorded
- the qualification state is updated
- the consultant can see what happened
- follow-up continues when the lead goes silent

## Who Uses It

Agency owner:

- configures workspace settings
- sees health, failures, and conversion state
- knows whether the system is working

Consultant:

- sees assigned leads
- sees Priya's summary
- sees missing qualification fields
- knows what to say next
- marks lead progress after human contact

Lead:

- sends WhatsApp messages
- receives natural replies from Priya
- never sees internal JSON, scores, or debug text
- gets connected to a consultant when qualified

## What Counts As Success

The first production success is not a full platform.

The first success is:

1. One agency connects one WhatsApp number.
2. A lead sends a WhatsApp message.
3. The message is stored under the correct workspace.
4. Priya replies quickly.
5. Priya stores structured qualification data.
6. The dashboard shows the lead, conversation, qualification, and job trace.
7. If the lead does not reply, the system schedules the next action.
8. If anything fails, the operator can see why.

## What V2 Must Not Become

V2 must not become another pile of integrations.

Do not start with:

- n8n as the core runtime
- Inngest as required infrastructure
- Supabase as required infrastructure
- Vercel serverless as the WhatsApp runtime
- drag-and-drop automation builder
- embeddings
- PDF parsing
- many voice providers
- ads integrations
- billing
- advanced analytics

Those can come later only after the WhatsApp conversion loop is reliable.

## Product Rule

Every feature must answer one question:

Does this help an agency convert more real leads with less manual follow-up?

If the answer is no, it does not belong in v1.
