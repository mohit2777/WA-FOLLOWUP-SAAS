# Bookings And Calendar

Date written: 2026-05-26 21:45 IST

Status: target booking and calendar contract for the v3 architecture reset.

Implementation note, 2026-05-27:

- Phase 8 is implemented for booking operations.
- `src/lib/services/booking.ts` now owns booking creation, dashboard status changes, reschedule, calendar sync state, timeline records, lead-status correction, memory refresh, routing effects, and booked CRM sync.
- `POST /api/bookings` and `PATCH /api/bookings/[id]` delegate to that service.
- The Bookings dashboard now supports manual create, confirm, cancel, complete, no-show, and reschedule actions.
- Lead Detail and Consultant Desk now show local-only versus calendar-backed booking state.
- External calendar reschedule uses create-new-event plus best-effort old-event cancellation because native provider update is not exposed yet; failure/review state is stored in booking metadata and shown in the dashboard.

Baseline:

- `01-product-operating-model.md` defines app-owned workflow.
- `04-lead-conversation-and-handoff.md` defines lead and conversation lifecycle.
- `06-unified-memory.md` defines booking memory.
- `07-ai-calling.md` defines call outcomes that can create bookings.

This document defines what counts as a booking, who can create it, how calendar integration should behave, and where the current booking system is still thin or risky.

## 1. Purpose

Bookings are the conversion handoff point.

In this app, a booking means the lead has a scheduled meeting, call, site visit, or consultation that the business team can act on.

Target principle:

```text
Lead status BOOKED must mean a real Booking record exists, or the dashboard must show a booking-needed exception.
```

The app owns booking finality.

Priya, Vapi, Bolna, and consultants can express booking intent.

The app creates and owns the booking record.

## 2. Current Source Reality

The app already has a real booking service:

- `src/lib/services/booking.ts`

It also has:

- `Booking` model
- `CalendarConfig` model
- Google Calendar client
- Outlook Calendar client
- mock calendar client
- local fallback booking slot
- Bookings dashboard page
- Bookings API
- booking memory integration
- booking timeline events
- CRM sync after booking
- routing cancellation after booking

Current booking sources:

- `WHATSAPP`
- `VAPI`
- `BOLNA`
- `MANUAL`

Current booking statuses:

- `CONFIRMED`
- `CANCELLED`
- `COMPLETED`
- `NO_SHOW`

Current dashboard shows:

- upcoming bookings
- past bookings
- all bookings
- title
- start and end time
- status
- lead name and phone
- consultant
- meeting link

Current dashboard does not yet provide enough operating actions.

## 3. What Counts As Booked

Target rule:

A lead is booked only when there is an app-owned `Booking` record.

That record should have:

- workspace ID
- lead ID
- consultant ID when assigned
- title
- start time
- end time
- status
- source
- calendar event ID if created externally
- meeting link if available
- notes
- metadata explaining how it was created

If a provider says "booking scheduled" but no `Booking` record exists:

- the lead should not silently become booked
- the system should create a visible exception
- the lead can be marked interested or handoff required
- a consultant should be told to confirm the booking manually

## 4. Booking Ownership

The app owns:

- booking creation
- duplicate booking guard
- calendar slot search
- fallback slot creation
- calendar event creation
- booking status
- meeting link storage
- consultant assignment
- lead status update to booked
- timeline event
- sequence completion
- routing cancellation
- CRM sync trigger
- memory refresh

Priya WhatsApp can:

- identify that the lead wants a call or visit
- collect preferred date
- collect preferred time window
- ask for missing timing detail
- output booking intent through collected data or status signal

Priya WhatsApp should not:

- directly create final booking
- expose `bookCustomerAppointment` as a normal WhatsApp production tool
- decide by herself that the lead is durably booked

Voice providers can:

- call `bookCustomerAppointment` when the caller explicitly agrees
- provide booking preferences
- provide call summary

The app still owns whether booking succeeds.

## 5. Current Booking Service Flow

Current `bookLeadUsingCalendar` flow:

1. App receives workspace ID, lead ID, optional attendee details, preferred date, preferred time, preferred time window, notes, title, and source.
2. App loads the lead.
3. App loads active calendar config, if any.
4. App checks for an existing future confirmed booking.
5. If a future confirmed booking exists, it returns that booking and marks `alreadyBooked`.
6. If lead does not exist, it returns failure.
7. If the lead has no consultant, app tries to assign one.
8. If calendar is configured, app searches calendar slots.
9. If calendar is not configured, app creates a local fallback slot.
10. If no slot exists, it returns failure.
11. App creates external calendar event when calendar is configured.
12. App creates local `Booking`.
13. App updates lead status to `BOOKED`.
14. App records `BOOKING_CREATED`.
15. App records `LEAD_STATUS_UPDATED`.
16. App completes active sequences.
17. App cancels deterministic routing jobs.
18. App triggers CRM sync for booked.
19. App refreshes memory in full mode.
20. App returns booking result.

This is a solid production base.

## 6. Calendar Config

Current `CalendarConfig` supports:

- workspace ID
- provider
- access token
- refresh token
- calendar ID
- active flag
- expiry

Current provider enum:

- `GOOGLE`
- `OUTLOOK`
- `CALENDLY`

Current source reality:

- Google Calendar client exists.
- Outlook Calendar client exists.
- Mock calendar client exists.
- Calendly provider enum exists, but runtime throws an error that Calendly is not yet available.

Target:

- Settings must show calendar readiness.
- Active calendar config must be tested.
- Calendar token expiry must be visible.
- Calendar failure must not silently create confusion.

## 7. Local Fallback Booking

If no active calendar config exists, the booking service creates a local fallback slot.

Current local fallback behavior:

- uses preferred date if supplied
- uses preferred exact time if supplied
- otherwise picks a time based on preferred time window
- defaults to 10:00 for morning/anytime, 14:00 for afternoon, 18:00 for evening
- creates a 30-minute booking
- no external calendar event ID is stored
- metadata marks `calendarConfigured` false and provider `LOCAL`

This is useful for demos and resilience.

But in production, local fallback must be labeled clearly.

Target dashboard wording:

```text
Local booking only. No external calendar event was created.
```

Operators should not assume a Google/Outlook meeting exists when `calendarEventId` is null.

## 8. Booking From WhatsApp

Target WhatsApp booking behavior:

1. Lead asks for call, site visit, or meeting.
2. Priya answers naturally and collects missing date/time details.
3. Priya finalizes with booking intent and collected timing information.
4. App-owned routing or booking service decides whether enough information exists.
5. App creates booking or asks for the missing detail.
6. If booking succeeds, app sends confirmation and records booking.
7. If booking cannot be created, app asks human or sends safe fallback.

Current source reality:

- Normal Priya contract no longer exposes booking as an approved live WhatsApp tool.
- But `src/lib/services/whatsapp-agent.ts` still contains an auto-booking repair path.
- If qualification result says `BOOK_CALL` and architecture allows auto-booking, the app can create a synthetic `bookCustomerAppointment` tool record and call `bookLeadUsingCalendar`.

This is app-owned execution, but it is not clean product architecture.

Why it is risky:

- Priya's adapter can still influence `nextAction`.
- Booking may happen inside the WhatsApp agent turn instead of an explicit app booking policy.
- Dashboard may make it look like a tool was used even though it was server repair.

Target cleanup:

- move WhatsApp booking decision into explicit app-owned booking/routing policy
- stop calling it a model tool in the active WhatsApp contract
- show booking source as app policy, not Priya tool-agent action

## 9. Booking From AI Calls

AI calls can create bookings through:

- live voice `bookCustomerAppointment` tool
- Vapi end-of-call analysis
- Bolna final event extraction
- final voice call tool result

Current good behavior:

- Vapi and Bolna callback processors attempt actual booking when outcome is booked.
- If booking fails, they downgrade lead state away from booked.

Current gap:

- live `finalizeAiCallOutcome` can still map to booked based on `bookingScheduled` without proving a booking record exists.

Target:

- all call booking claims must go through `bookLeadUsingCalendar`
- final `BOOKED` lead status requires booking record
- booked-without-record must become a visible exception

## 10. Manual Booking

The `BookingSource` enum supports `MANUAL`.

Current dashboard Bookings page is read-heavy.

Current visible page does not provide strong manual actions such as:

- create booking manually
- reschedule
- cancel
- mark completed
- mark no-show
- assign consultant
- open linked lead
- retry calendar sync
- copy meeting link

Target:

- manual booking should be a first-class dashboard action
- every manual booking should record actor, source, and timeline event
- manual changes should refresh memory and routing

## 11. Consultant Ownership

Bookings should belong to a lead and optionally a consultant.

Current behavior:

- booking service assigns consultant if the lead has none
- booking stores `consultantId`
- Bookings API includes consultant details

Target:

- booking owner should be clear
- consultant capacity should influence slot assignment later
- My Leads should show consultant-owned bookings
- performance metrics should credit consultant outcomes
- changing consultant after booking should be audited

Doc 09 defines consultant routing and performance.

## 12. Booking Status Lifecycle

Current status enum:

- `CONFIRMED`
- `CANCELLED`
- `COMPLETED`
- `NO_SHOW`

Target lifecycle:

```text
REQUESTED
PENDING_CONFIRMATION
CONFIRMED
RESCHEDULE_REQUESTED
RESCHEDULED
CANCELLED
COMPLETED
NO_SHOW
FAILED_TO_CREATE
```

Current enum is too small for a production operating surface.

The app can keep the current enum initially, but dashboard should at least distinguish:

- confirmed external calendar booking
- confirmed local-only booking
- provider claimed booking but no booking record
- booking creation failed
- cancelled
- completed
- no-show

## 13. Calendar Event Ownership

If `calendarEventId` exists:

- external provider created the event
- app should be able to cancel or update it through provider client
- meeting link may come from calendar provider

If `calendarEventId` is null:

- booking is local-only
- no external event was created
- consultant must create or confirm manually if needed

Target:

- dashboard must show external calendar state
- calendar failures must be recoverable
- calendar token expiry should block external booking but not necessarily local booking

## 14. Booking Memory

Bookings feed memory.

Current memory paths:

- `refreshLeadMemory` includes latest booking
- `getLeadInteractionMemory` includes bookings
- unified context includes booking details through interaction memory

Target:

- Priya should know a future booking already exists.
- Voice agent should know if a booking exists before trying to book again.
- Consultant handoff should show the next booking.
- Routing should stop duplicate booking attempts.

## 15. Routing After Booking

Current booking service:

- updates lead to booked
- completes active sequences
- cancels deterministic routing jobs
- triggers CRM sync
- refreshes memory

Target:

- booking created should close or pause automation
- no-reply follow-up should not continue as if lead is unbooked
- AI calls should not trigger after booking
- consultant should own follow-up around the scheduled meeting

## 16. CRM Sync After Booking

Current booking service triggers CRM sync with `booked`.

Target:

- CRM sync should happen only after app-owned booking creation
- CRM sync should not create booking truth
- failed CRM sync should not delete booking
- dashboard should show sync status beside booking or lead timeline

## 17. Bookings Dashboard

Current page supports:

- load bookings
- filter upcoming, past, all
- show date, time, lead, status, and meeting link
- retry on load failure

Target page should support:

- open linked lead
- open linked conversation
- show consultant owner
- show source
- show local-only versus calendar-backed
- show calendar provider
- show external event ID
- create manual booking
- reschedule
- cancel
- mark completed
- mark no-show
- retry calendar creation
- send confirmation WhatsApp message
- show linked call or Priya trace

## 18. Settings Readiness

Settings should include booking/calendar readiness.

Readiness should show:

- no calendar configured
- local-only booking enabled
- Google Calendar connected
- Outlook Calendar connected
- Calendly not available
- token expiry
- last calendar slot lookup
- last calendar create success
- last calendar create failure
- active booking owner policy
- timezone

Settings should not hide local fallback mode.

If a workspace wants production calendar booking, local fallback should be labeled as a warning unless intentionally enabled.

## 19. Current Working Parts

The current app already has:

- booking service
- booking model
- calendar config model
- Google Calendar client
- Outlook Calendar client
- mock calendar client
- local fallback booking
- duplicate future booking guard
- consultant assignment before booking
- booking timeline events
- lead status update to booked after booking creation
- sequence completion after booking
- routing cancellation after booking
- CRM sync trigger after booking
- memory refresh after booking
- booking API list
- dashboard bookings page
- booking sources for WhatsApp, Vapi, Bolna, and manual

## 20. Current Gaps

1. Bookings dashboard is mostly read-only.

2. Calendar configuration is not exposed as a strong readiness surface in Settings.

3. Local fallback booking can be useful but is not clearly labeled as local-only in dashboard.

4. Calendly exists in enum but is not implemented.

5. Current booking status enum is too small for production scheduling operations.

6. WhatsApp still has an auto-booking repair path that creates synthetic booking tool records.

7. Voice finalization can still imply booked without proving a booking record in one path.

8. There is no clear "booking creation failed" operational state.

9. There is no manual reschedule/cancel/complete/no-show flow visible on the bookings page.

10. Booking ownership is not yet tied deeply enough into consultant workload and performance.

11. Calendar event retry and recovery are not first-class dashboard actions.

## 21. What Should Change Later

Safe implementation order:

1. Add dashboard labels for local-only versus calendar-backed bookings.
2. Add booking detail view or expanded row.
3. Add Settings calendar readiness panel.
4. Add manual cancel, complete, and no-show actions.
5. Add manual create/reschedule flow.
6. Move WhatsApp auto-booking repair into explicit app-owned booking policy.
7. Enforce `BOOKED` requires booking record in voice finalizer path.
8. Add booking failure exception state.
9. Add calendar retry and reconnect behavior.
10. Connect bookings to consultant performance metrics.

## 22. Rules That Must Not Be Broken

Do not mark a lead booked unless a booking record exists or the exception is visible.

Do not let Priya directly finalize bookings.

Do not let provider analysis become booking truth without app validation.

Do not create duplicate future confirmed bookings for the same lead.

Do not hide local-only bookings as real calendar events.

Do not keep follow-up sequences active after a confirmed booking.

Do not continue AI call routing after booking.

Do not lose the source of a booking.

## 23. Acceptance Criteria

Booking is production-ready when:

1. Booking creation always goes through app-owned booking service.
2. Future duplicate booking guard works.
3. Consultant assignment is attempted before booking.
4. Calendar-backed and local-only bookings are visibly different.
5. Lead status `BOOKED` requires booking record.
6. Booking creation writes timeline.
7. Booking creation refreshes memory.
8. Booking creation stops conflicting routing and sequences.
9. Booking dashboard supports operational actions.
10. Calendar settings show readiness and failure state.

## 24. Source Areas Checked

This document is based on source inspection of:

- `src/lib/services/booking.ts`
- `src/lib/calendar.ts`
- `src/app/api/bookings/route.ts`
- `src/app/(dashboard)/dashboard/bookings/page.tsx`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/lib/vapi-events.ts`
- `src/lib/bolna-events.ts`
- `src/lib/automation/process.ts`
- `src/lib/services/lead-routing.ts`
- `src/lib/automation/memory.ts`
- `prisma/schema.prisma`
- `test/lead-routing-policy.test.cjs`
- `test/ai-calling-contract.test.cjs`

This document does not change code.

## 25. Next Document

The next document should be:

`09-consultant-routing-and-performance.md`

It should define:

- consultant role
- assignment policy
- equal distribution
- handoff queue
- booking ownership
- workload and capacity
- performance tracking
- current routing limits
