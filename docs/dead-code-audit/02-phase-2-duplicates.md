# Phase 2 - Duplicate And Superseded Code Detection

Function-like bodies compared: 1768
Exact duplicate groups found: 22
Near duplicate pairs found: 0
Versioned/superseded naming candidates found: 1
Commented-out code candidates found: 0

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

## Versioned Or Superseded Naming Candidates

| Kind | File | Name | Evidence |
| --- | --- | --- | --- |
| file | prisma/migrations/20260502034500_add_gemini_embedding_provider_and_new_defaults/migration.sql | migration.sql | Version/history naming pattern in file path. |

## Commented-Out Code

_None found._


Evidence artifact: `artifacts/phase-2-duplicates.json`.
