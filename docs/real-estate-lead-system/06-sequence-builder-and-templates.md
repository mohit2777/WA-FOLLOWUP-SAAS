# Real-Estate Sequence Builder Notes

## Current Production-Safe Templates

The app now ships starter templates for the existing sequence runtime:

1. **New Lead No Reply**
   - Wait 15 minutes.
   - Send a WhatsApp nudge.
   - Wait 2 hours.
   - Trigger AI callback.

2. **Qualified, Not Booked**
   - Wait 30 minutes.
   - Ask for call/site-visit timing.
   - Wait 4 hours.
   - Offer a shortlist.
   - Wait 20 hours.
   - Trigger AI callback.

3. **Booked Call / Visit Reminder**
   - Confirm the booking.
   - Send a scheduled reminder.
   - End.

4. **Hot Lead Fast Callback**
   - Wait 15 minutes.
   - Trigger AI callback.

5. **Long-Term Nurture**
   - Send one useful follow-up after 7 days.
   - End.

These templates use only runtime-supported nodes: `TRIGGER`, `WAIT`, `SEND_MESSAGE`, `SCHEDULED_MESSAGE`, `AI_CALL`, and `END`.

## What the Current Runtime Really Does

- The visual builder stores React Flow nodes/edges in `Sequence.flowData`.
- The API also syncs executable rows into `SequenceNode`.
- `startSequence` begins at the trigger and executes the first connected node.
- `executeSequenceNode` runs one node and either schedules future work or advances to the next edge.
- `WAIT` and `SCHEDULED_MESSAGE` store `scheduledNodeId` and `executeAt` in `SequenceEnrollment.metadata`.
- `/api/cron/sequences` executes due scheduled nodes.
- Inbound WhatsApp replies cancel active sequence enrollments through `cancelSequencesOnReply`.
- `AI_CALL` currently places the call and completes the sequence.

## Why Full If/Else Is Not Just UI

The current validator intentionally blocks branching:

- multiple outgoing edges are rejected;
- `AI_CALL` nodes are terminal;
- condition nodes do not exist;
- edge labels do not affect runtime execution.

So a decorative if/else canvas without backend changes would be dangerous. Users could build flows that look valid but cannot execute.

## Required Future Nodes

For the simple drag-and-drop builder a non-technical operator can use, add these node types:

1. **Wait for Reply**
   - Inputs: minutes/hours/days.
   - Branches:
     - `no_reply`
     - `replied`
   - Runtime rule: if the lead replies, stop/cancel pending no-reply work; if the timeout passes, continue the no-reply branch.

2. **Condition**
   - Inputs: one simple rule group.
   - Branches:
     - `yes`
     - `no`
   - Supported checks:
     - lead status is/is not;
     - score above/below;
     - missing required real-estate fields;
     - consultant assigned;
     - booking exists;
     - latest call outcome;
     - call attempts count;
     - WhatsApp 24-hour window available;
     - business hours available.

3. **AI Call Attempt**
   - Inputs: provider, max attempts, retry delay, business-hours window.
   - Branches:
     - `answered_qualified`
     - `answered_unqualified`
     - `no_answer`
     - `failed`
     - `max_attempts`

4. **Assign Consultant**
   - Inputs: assignment mode.
   - Actions:
     - assign available consultant;
     - preserve existing consultant;
     - write assignment into lead memory.

5. **Stop / Handoff**
   - Inputs: reason.
   - Actions:
     - stop automation;
     - mark handoff required if needed;
     - cancel pending WhatsApp/call jobs.

## Recommended Drag-and-Drop UX

The builder should expose cards with plain labels:

- **Wait**
- **Ask on WhatsApp**
- **If / Else**
- **Call Lead**
- **Assign Consultant**
- **Stop**

Operators should not choose database fields directly. The UI should show simple rules:

- “If lead replied”
- “If budget is missing”
- “If score is above 75”
- “If call was not answered”
- “If consultant is already assigned”
- “If appointment is already booked”

Each branch edge should be labelled visually on the canvas, for example:

- `YES`
- `NO`
- `NO REPLY`
- `ANSWERED`
- `NO ANSWER`

## Production Guardrails

The custom builder must enforce:

- no infinite loops unless a max attempt count exists;
- every branch has a fallback path;
- calls cannot happen without a valid phone number and active voice provider;
- WhatsApp free text cannot be sent outside the 24-hour window without a template;
- booked, converted, lost, and opted-out leads stop automatically;
- consultant-qualified leads cannot be called again by automation;
- scheduled jobs must be idempotent and keyed by `workspaceId`, `leadId`, and node execution ID.

## Backend Work Required Before Full If/Else

1. Add new Prisma enum values for branchable nodes.
2. Add a migration.
3. Extend sequence validation to allow multiple outgoing edges only for branchable nodes.
4. Store branch keys on React Flow edges.
5. Update `executeSequenceNode` to select the correct next edge.
6. Update cron/job execution to use a lock or lease per due step.
7. Add pipeline tests for every branch and retry path.

Until this is done, templates should stay linear and the deterministic lead-routing engine should own no-reply call escalation.
