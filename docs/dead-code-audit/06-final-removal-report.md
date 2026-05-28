# Phase 6 - Structured Removal Report

This report reflects the current tree after any approved cleanup already performed. It does not authorize deletion of review-required items.

## Summary

| Metric | Count |
| --- | --- |
| Total files scanned | 450 |
| Total symbols analyzed | 2935 |
| Dead symbols found | 11 |
| Duplicate code blocks found | 25 |
| Unused imports found | 0 |
| Estimated lines removable from green candidates | 0 |

## Dead Symbols Table

| File | Symbol | Type | Lines | Risk | Reason |
| --- | --- | --- | --- | --- | --- |
| src/lib/calendar.ts | GoogleCalendarClient.getAvailableSlots | method | 53-124 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | GoogleCalendarClient.createBooking | method | 126-157 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | GoogleCalendarClient.cancelBooking | method | 159-164 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | OutlookCalendarClient.getAvailableSlots | method | 192-248 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | OutlookCalendarClient.createBooking | method | 250-288 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | OutlookCalendarClient.cancelBooking | method | 290-292 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | MockCalendarClient.getAvailableSlots | method | 296-310 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | MockCalendarClient.createBooking | method | 312-319 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/calendar.ts | MockCalendarClient.cancelBooking | method | 321-323 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/whatsapp.ts | WhatsAppClient.verifyWebhookSignature | method | 292-312 | Review required | Methods can be invoked through object shape or framework callbacks. |
| src/lib/whatsapp.ts | WhatsAppClient.parseWebhook | method | 314-343 | Review required | Methods can be invoked through object shape or framework callbacks. |

## Duplicate Code Table

| Dead Version | Canonical Version | Similarity | Action |
| --- | --- | --- | --- |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx#StatCard (688-695) | src/app/(dashboard)/dashboard/assets/page.tsx#StatCard (504-511) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx#Notice (771-777) | src/app/(dashboard)/dashboard/assets/page.tsx#Notice (524-530) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx#Modal (779-803) | src/app/(dashboard)/dashboard/assets/page.tsx#Modal (532-556) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx#StatCard (1119-1135) | src/app/(dashboard)/dashboard/conversations/page.tsx#StatCard (473-489) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/components/dashboard/reliability-control-room.tsx#formatDateTime (678-685) | src/app/(dashboard)/dashboard/page.tsx#formatDateTime (790-797) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/admin/customers/route.ts#getWorkspaceDescription (7-14) | src/app/api/admin/customers/[id]/route.ts#getWorkspaceDescription (7-14) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/workspace-profile.ts#getWorkspaceDescription (121-128) | src/app/api/admin/customers/[id]/route.ts#getWorkspaceDescription (7-14) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/knowledge-base/documents/[documentId]/route.ts#resolveKnowledgeAccess (115-142) | src/app/api/assets/[id]/route.ts#resolveAssetAccess (98-125) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/bookings/route.ts#resolveBookingAccess (98-122) | src/app/api/bookings/[id]/route.ts#resolveBookingAccess (97-121) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/bookings/route.ts#readRequiredString (124-130) | src/app/api/bookings/[id]/route.ts#readRequiredString (135-141) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/conversations/route.ts#clampNumber (11-22) | src/app/api/conversations/[id]/route.ts#clampNumber (26-37) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/integrations/ai/test/route.ts#normalizeChatProvider (29-39) | src/app/api/integrations/ai/metadata/route.ts#normalizeChatProvider (48-58) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/integration-metadata.ts#createEmptyVapiFieldOptions (756-770) | src/app/api/integrations/vapi/metadata/route.ts#createEmptyFieldOptions (37-51) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/admin/customer-config-sections.ts#normalizeChatProvider (29-43) | src/app/api/settings/route.ts#normalizeChatProvider (34-48) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/ai/runtime-config.ts#normalizeChatProvider (46-60) | src/app/api/settings/route.ts#normalizeChatProvider (34-48) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/stripe/portal/route.ts#POST (4-12) | src/app/api/stripe/checkout/route.ts#POST (4-12) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/app/api/team/[memberId]/route.ts#DELETE (19-30) | src/app/api/team/[memberId]/route.ts#PATCH (5-16) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/services/ai-calling-tool-operations.ts#mapHandoffReason (491-504) | src/app/api/vapi/tools/handoff/route.ts#mapHandoffReason (116-129) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/ai/llm.ts#readProviderErrorMessage (569-589) | src/lib/ai/chat-agent.ts#readProviderErrorMessage (1277-1297) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/ai/qualify.ts#looksLikeKnowledgeQuestion (366-379) | src/lib/ai/chat-agent.ts#looksLikeKnowledgeQuestion (1381-1394) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/ai/prompting.ts#formatDateTime (405-416) | src/lib/ai/context.ts#formatDateTimeForZone (531-542) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/prompt-template.ts#formatDateTime (41-52) | src/lib/ai/context.ts#formatDateTimeForZone (531-542) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/services/whatsapp-agent.ts#normalizeQualificationStatus (2740-2754) | src/lib/ai/qualify.ts#normalizeStatus (326-338) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/services/whatsapp-agent.ts#normalizeQualificationNextAction (2756-2770) | src/lib/ai/qualify.ts#normalizeNextAction (340-354) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |
| src/lib/services/booking.ts#compactJsonObject (1217-1224) | src/lib/consultants.ts#compactJsonObject (996-1003) | 100% | Review raw exact duplicate; canonical ownership is not proven by static scan. |

## Unused Imports Table

_None found._

## Commented-Out Code

_None found._

## Recommended Deletion Order

_None found._


## Safety Notes

- Green items, when present, are candidate removals only until explicitly approved.
- Yellow items require human review because static imports alone cannot prove runtime use.
- Red items are not deletion candidates without explicit confirmation.
- Migrations, seed files, schema definitions, framework entrypoints, and provider/config surfaces are protected even when static inbound imports are zero.

Evidence artifact: `artifacts/phase-6-final-report-data.json`.
