# Phase 5 - Risk Classification

Items classified: 76
Green safe candidates: 0
Yellow review required: 76
Red do-not-auto-remove: 0

| Kind | File | Name | Type | Lines | Risk | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| dead-symbol | src/lib/calendar.ts | GoogleCalendarClient.getAvailableSlots | method | 53-124 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | GoogleCalendarClient.createBooking | method | 126-157 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | GoogleCalendarClient.cancelBooking | method | 159-164 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | OutlookCalendarClient.getAvailableSlots | method | 192-248 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | OutlookCalendarClient.createBooking | method | 250-288 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | OutlookCalendarClient.cancelBooking | method | 290-292 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | MockCalendarClient.getAvailableSlots | method | 296-310 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | MockCalendarClient.createBooking | method | 312-319 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/calendar.ts | MockCalendarClient.cancelBooking | method | 321-323 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/whatsapp.ts | WhatsAppClient.verifyWebhookSignature | method | 292-312 | Review required | Methods can be invoked through object shape or framework callbacks. |
| dead-symbol | src/lib/whatsapp.ts | WhatsAppClient.parseWebhook | method | 314-343 | Review required | Methods can be invoked through object shape or framework callbacks. |
| orphan-file | .claude/skills/gitnexus/gitnexus-cli/SKILL.md | SKILL.md | markdown | 84 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | .claude/skills/gitnexus/gitnexus-debugging/SKILL.md | SKILL.md | markdown | 90 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | .claude/skills/gitnexus/gitnexus-exploring/SKILL.md | SKILL.md | markdown | 79 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | .claude/skills/gitnexus/gitnexus-guide/SKILL.md | SKILL.md | markdown | 65 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | .claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md | SKILL.md | markdown | 98 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | .claude/skills/gitnexus/gitnexus-refactoring/SKILL.md | SKILL.md | markdown | 122 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | .env.calling-secrets.local | .env.calling-secrets.local | local | 0 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | .env.example | .env.example | example | 0 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | .github/workflows/sequence-cron.yml | sequence-cron.yml | yaml | 42 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | .gitignore | .gitignore | unknown | 0 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | .vercelignore | .vercelignore | unknown | 0 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | .vscode/tasks.json | tasks.json | json | 15 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | agents.md | agents.md | markdown | 302 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | architectural_decisions.md | architectural_decisions.md | markdown | 1899 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | ARCHITECTURE.md | ARCHITECTURE.md | markdown | 43 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | CHANGELOG.md | CHANGELOG.md | markdown | 744 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | CLAUDE.md | CLAUDE.md | markdown | 29 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | CONTEXT.md | CONTEXT.md | markdown | 145 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | DECISIONS.md | DECISIONS.md | markdown | 33 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | discussion.md | discussion.md | markdown | 696 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docker-compose.pipeline-test.yml | docker-compose.pipeline-test.yml | yaml | 17 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | docs/11-current-system-plain-language-walkthrough.md | 11-current-system-plain-language-walkthrough.md | markdown | 1303 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/12-source-code-ai-agent-calling-tool-audit.md | 12-source-code-ai-agent-calling-tool-audit.md | markdown | 1106 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/13-n8n-style-agent-tools-memory-deep-dive.md | 13-n8n-style-agent-tools-memory-deep-dive.md | markdown | 771 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/14-production-chat-agent-plan.md | 14-production-chat-agent-plan.md | markdown | 538 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/00-current-app-inventory.md | 00-current-app-inventory.md | markdown | 1166 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/01-product-operating-model.md | 01-product-operating-model.md | markdown | 1221 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/02-dashboard-and-roles.md | 02-dashboard-and-roles.md | markdown | 1623 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/03-settings-and-configuration.md | 03-settings-and-configuration.md | markdown | 1276 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/04-lead-conversation-and-handoff.md | 04-lead-conversation-and-handoff.md | markdown | 657 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/05-whatsapp-agent-contract.md | 05-whatsapp-agent-contract.md | markdown | 852 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/06-unified-memory.md | 06-unified-memory.md | markdown | 699 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/07-ai-calling.md | 07-ai-calling.md | markdown | 812 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/08-bookings-and-calendar.md | 08-bookings-and-calendar.md | markdown | 627 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/09-consultant-routing-and-performance.md | 09-consultant-routing-and-performance.md | markdown | 549 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/10-knowledge-and-assets.md | 10-knowledge-and-assets.md | markdown | 577 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/11-reliability-and-observability.md | 11-reliability-and-observability.md | markdown | 699 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | docs/v3-production-architecture/12-build-cutover-plan.md | 12-build-cutover-plan.md | markdown | 902 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | package-lock.json | package-lock.json | json | 11967 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | README.md | README.md | markdown | 156 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | scripts/list-users.js | list-users.js | javascript | 13 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | scripts/run-tests.js | run-tests.js | javascript | 26 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | scripts/seed-test.js | seed-test.js | javascript | 85 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | scripts/set-super-admin.js | set-super-admin.js | javascript | 15 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | scripts/simulate-demo.ts | simulate-demo.ts | typescript | 206 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | src/lib/ai/memory-prompt.ts | memory-prompt.ts | typescript | 120 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | src/lib/automation/README.md | README.md | markdown | 24 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | src/lib/notifications.ts | notifications.ts | typescript | 102 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | src/lib/real-estate/templates/follow-up-prompt.md | follow-up-prompt.md | markdown | 34 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | src/lib/real-estate/templates/vapi-system-prompt.md | vapi-system-prompt.md | markdown | 31 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | src/lib/real-estate/templates/whatsapp-system-prompt.md | whatsapp-system-prompt.md | markdown | 60 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | src/lib/real-estate/templates/workspace-business-profile.md | workspace-business-profile.md | markdown | 33 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | src/lib/real-estate/workspace-template.ts | workspace-template.ts | typescript | 100 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | src/utils/supabase/client.ts | client.ts | typescript | 13 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | src/utils/supabase/middleware.ts | middleware.ts | typescript | 40 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | src/utils/supabase/server.ts | server.ts | typescript | 32 | Review required | Zero inbound import; needs human confirmation before file deletion. |
| orphan-file | supabase/migrations/001_email_queue.sql | 001_email_queue.sql | sql | 55 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | supabase/reset-schema.sql | reset-schema.sql | sql | 1604 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | versions_and_updates/changelog.md | changelog.md | markdown | 655 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | versions_and_updates/integration_roadmap.md | integration_roadmap.md | markdown | 372 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | versions_and_updates/low_cost_autonomy_roadmap.md | low_cost_autonomy_roadmap.md | markdown | 643 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | versions_and_updates/production_readiness_fixes.md | production_readiness_fixes.md | markdown | 100 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | versions_and_updates/super_admin_dashboard.md | super_admin_dashboard.md | markdown | 67 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | versions_and_updates/vapi_orchestration_prototype.md | vapi_orchestration_prototype.md | markdown | 137 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |
| orphan-file | WHATSAPP-CHAT-AGENT-DIAGNOSIS.md | WHATSAPP-CHAT-AGENT-DIAGNOSIS.md | markdown | 642 | Review required | Zero inbound import, but file type/path may be invoked outside static imports. |


Evidence artifact: `artifacts/phase-5-risk-classification.json`.
