# 09 - Consultant Routing And Performance

Date: 2026-05-26
Timezone: Asia/Kolkata
Status: Source-based architecture doc; Phase 9 implemented for routing visibility and handoff operations on 2026-05-27

Implementation note, 2026-05-27:

- `src/lib/consultants.ts` is now the owner for consultant routing policy display, capacity metadata interpretation, handoff claim/accept/resolve actions, assignment timeline details, performance metrics, and fairness reporting.
- The automatic assignment rule has not been changed. It still chooses the active consultant with the fewest non-terminal assigned leads, then lower sort order, then older consultant profile.
- Capacity is visible in the dashboard but intentionally not enforced by automatic routing yet.
- Consultants can claim unassigned handoffs, accept assigned handoffs, and resolve handoffs from the Consultant Desk.
- Lead Detail now shows consultant assignment and handoff routing history from durable timeline events.
- The Consultants page now shows routing policy, fairness, capacity fields, active load, handoffs, overdue work, bookings, no-shows, and conversion rate.
- Remaining scope: true working-hours enforcement, first-class handoff records, escalation, and deeper date-range analytics still require a later schema/policy slice.

This document explains how the current app assigns leads to consultants, what the dashboard shows to consultants and admins, what is realistically working, what is weak, and what the production version should become.

This is not a proposal written from imagination. It is based on the current source areas listed at the end.

## 1. What Consultants Mean In This App

A consultant is the human advisor who takes over after automation has created enough lead context, or when the lead explicitly needs a person.

In a production lead-conversion system, a consultant is not just a name on a lead. A consultant should be treated as an operational owner with:

- A lead queue.
- A booking calendar.
- A handoff workload.
- A response responsibility.
- A conversion record.
- Availability and capacity.
- Performance visibility.

The current app has the beginning of this model, but it is not complete.

## 2. Current Source Reality

The current app already has these consultant structures:

- A workspace can create consultant profiles.
- A consultant can be linked to a user account or email.
- A lead can have one assigned consultant.
- A booking can have one consultant.
- The app can automatically choose a consultant when needed.
- The app can manually assign or unassign a consultant from a lead detail page.
- A consultant-facing "My Leads" page exists.
- Admins have a "Consultants" page.
- The lead routing system can move qualified leads into human handoff.

The current app does not yet have a complete production performance system:

- No consultant capacity rules.
- No working hours or availability rules.
- No accepted handoff action.
- No explicit ownership transfer event beyond assignment.
- No SLA tracking.
- No consultant-level conversion analytics.
- No response-time measurement per consultant.
- No fairness report.
- No routing audit page explaining why a consultant received a lead.

## 3. Consultant Data Model

The current consultant record contains:

- Workspace ownership.
- Optional user link.
- Name.
- Email.
- Phone.
- Title.
- Bio.
- Active/inactive flag.
- Sort order.
- Flexible metadata.
- Assigned leads.
- Bookings.

This means the app can identify who the consultant is and connect them to leads and bookings.

What is missing:

- Working hours.
- Maximum active lead load.
- Maximum daily handoffs.
- Maximum daily bookings.
- Out-of-office state.
- Skill or project specialization.
- Language support.
- Territory or project assignment.
- SLA policy.

Because these are missing, the app can distribute work only by current lead count. It cannot know whether a consultant is actually available.

## 4. Current Assignment Rule

When the app needs a consultant and no specific consultant is requested, it chooses the active consultant with the fewest assigned non-terminal leads.

The app treats these lead statuses as not counting against active load:

- Converted.
- Lost.
- Not interested.

The app then sorts by:

1. Lowest active assigned lead count.
2. Lower sort order.
3. Earlier created consultant profile.

This is a reasonable basic equal-distribution rule.

It is not enough for production because it ignores:

- Consultant availability.
- Consultant capacity.
- Recent handoff volume.
- Upcoming calendar load.
- Project specialization.
- Manual routing overrides.
- Leads already in booked state.
- Leads that are stale and still assigned.

## 5. Where Assignment Happens Today

Consultant assignment currently happens in several business flows.

### Manual Lead Update

When an admin or operator opens a lead and selects a consultant, the app assigns that consultant directly.

The app then:

- Writes the consultant onto the lead.
- Records an assignment timeline event.
- Refreshes lead memory.

This part is real and useful.

### Lead Intake

When a lead enters through the intake path and includes an assigned consultant, the app attaches that consultant.

If no consultant is included, lead routing may later assign one if the lead becomes qualified or needs a handoff.

### Booking

When the app books a lead and the lead has no consultant yet, it tries to assign one before creating the booking.

This is important because a confirmed booking should have a human owner where possible.

### AI Calling

Before starting an AI call, the app tries to assign a consultant.

This allows the voice agent to mention the assigned consultant when appropriate, and it gives the call outcome a human owner after the call.

### Lead Routing

The deterministic routing system assigns consultants when:

- A lead becomes qualified enough.
- A hot lead needs a priority AI callback.
- A completed AI call needs consultant handoff.
- A terminal qualified state still needs an owner.

This is the main app-owned routing layer.

### Human Handoff

When WhatsApp or conversation state enters human handoff, the app can stop automation and mark the lead as needing a person.

However, handoff does not always guarantee a consultant is assigned immediately. The consultant desk currently shows unassigned handoff alerts separately.

## 6. Current Handoff Behavior

The app has a real handoff concept:

- WhatsApp conversation AI can be disabled.
- Lead automation state can become handoff required.
- Routing jobs can be cancelled.
- The consultant desk can show unassigned handoffs.
- The lead detail page can be opened by a human.

This means the app can stop the bot from continuing a lead conversation and surface that lead for manual review.

What is missing:

- A consultant cannot clearly "accept" a handoff.
- There is no owner acknowledgement timestamp.
- There is no handoff SLA timer.
- There is no escalation if nobody accepts.
- The consultant desk shows unassigned handoffs, but does not provide a one-click claim action.
- There is no separate handoff queue state such as open, assigned, accepted, resolved.

The current handoff model is functional for a small team, but not enough for a production sales operation.

## 7. Current Consultant Dashboard

The app has a consultant-facing page called "My Leads".

It shows:

- Assigned leads.
- Upcoming bookings.
- Count of qualified assigned leads.
- Count of unassigned handoff alerts.
- Lead status.
- Lead score.
- Lead phone.
- Last update time.
- Whether handoff is required.
- Priya brief.
- Known qualification fields.
- Missing qualification fields.
- What Priya asked for.
- Next best action for the consultant.
- Latest WhatsApp message.
- Latest AI call.
- Next booking.
- A button to mark a lead qualified.

This page is useful because it gives the consultant a concise work queue instead of forcing them to inspect every lead manually.

Current weakness:

- It does not let the consultant send a WhatsApp reply.
- It does not let the consultant accept or claim an unassigned handoff.
- It does not let the consultant update next action except marking qualified.
- It does not show overdue leads.
- It does not sort by urgency.
- It does not show SLA breach status.
- It does not show why the lead was assigned to this consultant.
- It does not show consultant performance.

## 8. Current Admin Consultants Page

The admin consultants page can:

- List consultants.
- Create a consultant.
- Show active or inactive state.
- Show number of assigned leads.
- Show number of bookings.
- Refresh the list.

The page does not yet provide a complete consultant operations panel.

Missing:

- Edit consultant from the list.
- Link consultant to a workspace user from the page.
- Toggle active/inactive from the page.
- Set working hours.
- Set capacity.
- Set project specialization.
- See today workload.
- See handoff workload.
- See response SLA.
- See conversion performance.
- See fair distribution over time.

The API can update consultant records, but the page does not expose the full management surface.

## 9. Current Lead Detail Assignment

The lead detail page can load active consultants and assign or remove the consultant for that lead.

This matters because manual override is necessary in a real business.

The current manual assignment flow is valid, but it should eventually show:

- Why the current consultant was selected.
- Who assigned the consultant.
- When it happened.
- Whether the assignment came from automatic routing or manual override.
- Whether the consultant has accepted the handoff.

Some of this is already stored in timeline details, but the dashboard does not fully expose it.

## 10. Current Analytics

The analytics page currently focuses on workspace-wide metrics:

- Total leads.
- New leads.
- Qualified leads.
- Booked leads.
- Qualification rate.
- Booking rate.
- AI call success rate.
- Conversations.
- Messages.
- Calls.
- Completed calls.
- Bookings.
- Estimated hours saved.
- Estimated savings.
- Average response minutes.
- Converted leads.
- Conversion rate.
- Lead status distribution.
- Recent leads.

This is not consultant performance analytics.

The app does not currently show, per consultant:

- Assigned leads.
- Active leads.
- Handoffs received.
- Handoffs accepted.
- Average handoff response time.
- Calls connected.
- Bookings created.
- Bookings attended.
- No-shows.
- Qualified-to-booked rate.
- Booked-to-converted rate.
- Lost rate.
- Manual follow-up count.
- Stale lead count.

Without these metrics, managers cannot tell whether routing is fair or whether consultants are performing.

## 11. What Equal Distribution Should Mean

The current rule is "least loaded active consultant".

The production rule should be more explicit:

1. Only active consultants are eligible.
2. Consultants outside working hours are skipped unless routing policy allows after-hours assignment.
3. Consultants at capacity are skipped.
4. Consultants already overloaded with handoffs are skipped.
5. The app checks project or lead specialization if configured.
6. The app chooses the eligible consultant with the lowest weighted load.
7. If there is a tie, the app uses stable round-robin ordering.
8. The app records why the consultant was chosen.
9. The app records when the consultant accepted or ignored the handoff.
10. The app escalates if nobody accepts within the configured SLA.

Weighted load should include:

- Active assigned leads.
- Open handoffs.
- Upcoming bookings.
- Recent assignments today.
- Overdue leads.

This is more accurate than counting assigned leads only.

## 12. Routing Ownership

The app should own consultant routing.

Priya should not assign consultants. The WhatsApp agent can say that a human advisor should take over, and it can request handoff. The app should decide which consultant gets the lead.

AI calling should not assign consultants either. The voice provider can report that the lead is interested, booked, or needs follow-up. The app should update the lead, create bookings, and route ownership.

The current architecture mostly follows this principle, but old tool descriptions and mixed flows still make the boundary less clear than it should be.

## 13. Booking Ownership

Bookings should use the same consultant ownership model.

Target rule:

- If the lead already has an assigned consultant, use that consultant for booking.
- If the lead has no consultant, assign one through the routing policy before booking.
- If no consultant is available, create the booking only if the workspace allows unassigned bookings.
- If an unassigned booking is created, flag it immediately for admin attention.

Current state:

- The app tries to assign a consultant before booking.
- If assignment fails, the booking can still proceed with no consultant.
- This may be acceptable as a fallback, but it should be visible as an operational risk.

## 14. Handoff Queue Target

The production handoff queue should be a first-class operating surface.

Each handoff should show:

- Lead name and phone.
- Source of handoff.
- Handoff reason.
- AI confidence.
- Lead summary.
- Missing fields.
- Last lead message.
- Current assigned consultant.
- Time since handoff.
- SLA state.
- Suggested next action.
- Claim or reassign action.

States should be:

- Open.
- Assigned.
- Accepted.
- In progress.
- Resolved.
- Escalated.

The current app has only the beginnings of this through lead automation state and consultant desk alerts.

## 15. Consultant Performance Target

The production dashboard should have a consultant performance view.

Recommended metrics:

- Assigned leads in selected date range.
- Active assigned leads.
- New handoffs received.
- Handoffs accepted.
- Average time to first human action.
- Average time from handoff to qualification.
- Bookings created.
- Booking completion rate.
- No-show rate.
- Leads marked converted.
- Leads lost or not interested.
- Conversion rate from assigned to booked.
- Conversion rate from assigned to converted.
- Overdue leads.
- Manual follow-up count.

The app should calculate these from durable records, not from AI text.

Required durable records:

- Lead assignment timeline.
- Handoff created event.
- Handoff accepted event.
- Human message or status update event.
- Booking records.
- Call outcomes.
- Lead status changes.

The current app already has some of these records, but not enough to produce a reliable performance report.

## 16. What Works Today

Realistically working:

- Consultants can be created.
- Consultants can be listed.
- Consultants can be manually assigned to leads.
- Leads remember their assigned consultant.
- Bookings can be connected to consultants.
- AI calls receive assigned consultant context.
- Routing can auto-assign the least-loaded active consultant.
- The consultant desk can show assigned leads and unassigned handoff alerts.
- Marking a lead qualified from the consultant desk is possible.
- Assignment writes timeline and refreshes memory.

This is a solid base.

## 17. What Is Broken Or Incomplete

Broken or incomplete:

- Equal routing is too simple for real workload balancing.
- No capacity model exists.
- No working-hours model exists.
- No handoff acceptance model exists.
- No SLA model exists.
- No consultant performance dashboard exists.
- The admin consultants page is mostly create/list, not operations management.
- The consultant desk is read-focused, not action-complete.
- Handoff alerts can remain unassigned without escalation.
- A booking can proceed without consultant assignment if assignment fails.
- Routing reasons are written into timeline details but not surfaced cleanly.
- There is no strong audit of why a lead was routed to a specific consultant.

## 18. What Should Be Built Later

Build in this order:

1. Add routing policy configuration to settings.
2. Add consultant capacity and working-hour fields.
3. Make handoff a clear operational record, not only a lead automation state.
4. Add claim, accept, reassign, resolve, and escalate actions.
5. Add consultant-level performance analytics.
6. Add routing audit visibility on lead detail and consultant dashboard.
7. Add stale lead and SLA breach tracking.
8. Add fair distribution reporting.

Do not start with charts. Start by making the underlying handoff and assignment records correct.

## 19. Production Rules

The app should follow these rules:

- A lead can have only one current assigned consultant.
- Every automatic assignment must write a durable routing reason.
- Every manual reassignment must write who changed it and why.
- Priya can request handoff, but cannot choose the consultant.
- Voice calls can report outcome, but cannot own routing.
- A confirmed booking should have a consultant when possible.
- Handoff should pause automation unless the workspace explicitly allows AI to continue.
- Performance metrics must come from durable app records, not from AI summaries.
- Fairness should be measured over time, not only at the moment of assignment.

## 20. Acceptance Criteria For Production

This area is production-ready when:

- Admin can configure active consultants, availability, and capacity.
- Every qualified or handoff-needed lead gets assigned or appears in an explicit unassigned queue.
- Consultants can claim or accept handoffs.
- SLA breaches are visible.
- Lead detail shows routing history.
- Manager can see consultant workload and conversion performance.
- Routing decisions are explainable.
- A consultant going inactive no longer receives new assignments.
- Existing assigned leads are not silently dropped when a consultant becomes inactive.
- The system can explain why a lead has no consultant.

## 21. Source Areas Checked

- `prisma/schema.prisma`
- `src/lib/consultants.ts`
- `src/lib/services/lead-routing.ts`
- `src/lib/services/booking.ts`
- `src/lib/services/vapi-calls.ts`
- `src/lib/leads/intake.ts`
- `src/app/api/consultants/route.ts`
- `src/app/api/consultants/[id]/route.ts`
- `src/app/api/consultants/me/route.ts`
- `src/app/api/leads/[id]/route.ts`
- `src/app/api/analytics/route.ts`
- `src/app/api/dashboard/route.ts`
- `src/app/(dashboard)/dashboard/consultants/page.tsx`
- `src/app/(dashboard)/dashboard/consultant/page.tsx`
- `src/app/(dashboard)/dashboard/analytics/page.tsx`
- `test/lead-routing-simulation.test.cjs`

## 22. Next Document

Next doc: knowledge base and assets upload.

That doc should explain what the app can currently ingest, what Priya and AI calling can actually use, how assets are validated before sending, and what is missing for production-grade knowledge operations.
