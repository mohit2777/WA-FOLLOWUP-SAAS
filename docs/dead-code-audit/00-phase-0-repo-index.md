# Phase 0 - Repository Index

Scope note: this audit scans repository-owned files and excludes generated/vendor/runtime output directories: `.git`, `.gitnexus`, `.next`, `.temp`, `.tmp`, `.turbo`, `.vercel`, `coverage`, `dist`, `node_modules`, `tmp`, generated files `tsconfig.tsbuildinfo`, and `docs/dead-code-audit`. Those excluded paths are not app-owned source and are not used for deletion recommendations.

Total repository files scanned: 450
Code files parsed for imports/symbols: 363
Candidate orphan files with zero inbound imports and no identified entrypoint: 65

## Module System

| Property | Value |
| --- | --- |
| Package module mode | commonjs-default package with Next/TypeScript ESM source transpilation |
| TypeScript module | esnext |
| TypeScript module resolution | bundler |
| Files using ESM imports/re-exports | 296 |
| Files using CommonJS require | 39 |
| Files using dynamic import | 2 |

## File Type Counts

| Language/Type | Files |
| --- | --- |
| example | 1 |
| javascript | 43 |
| json | 3 |
| local | 1 |
| markdown | 44 |
| package-json | 1 |
| prisma | 1 |
| sql | 29 |
| style | 2 |
| toml | 1 |
| tsx | 75 |
| typescript | 245 |
| unknown | 2 |
| yaml | 2 |

## Entrypoints Identified

| File | Reason |
| --- | --- |
| eslint.config.mjs | framework/tooling configuration entrypoint |
| next-env.d.ts | framework/tooling configuration entrypoint |
| next.config.js | framework/tooling configuration entrypoint |
| package.json | framework/tooling configuration entrypoint |
| postcss.config.js | framework/tooling configuration entrypoint |
| prisma/migrations/20260427091419_production_ready_baseline/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260428123000_store_admin_visible_credentials/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260429130000_add_lead_memory_timeline/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260429153000_add_business_assets/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260429193000_add_scale_indexes/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260430093000_embedding_provider_config/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260501094500_add_github_openrouter_llm_providers/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260501103000_add_github_embedding_provider/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260501121500_add_github_models_dashboard_auth/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260502034500_add_gemini_embedding_provider_and_new_defaults/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260503103000_add_agent_turn_traces/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260503154500_limit_embedding_providers_to_openai_openrouter/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260503173000_add_github_models_provider_split/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260504091500_remove_qualification_criteria_from_ai_config/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260504100000_clear_admin_visible_passwords/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260504123000_add_follow_up_template_agent_learning/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260504124500_add_groq_llm_provider/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260505103000_add_whatsapp_token_renewal/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260518172000_add_bolna_ai_calling/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260520041000_add_consultant_assignments/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260520093000_add_cancelled_automation_job_status/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260522103000_harden_workspace_ingestion_integrity/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260522183000_remove_embeddings_from_knowledge/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260523124500_add_apply_lead_routing_job/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260523153000_restrict_knowledge_sources_to_text_csv/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260524123000_add_nvidia_llm_provider/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/20260527223000_knowledge_asset_operations/migration.sql | Prisma schema/migration/seed implicit entrypoint |
| prisma/migrations/migration_lock.toml | Prisma schema/migration/seed implicit entrypoint |
| prisma/schema.prisma | Prisma schema/migration/seed implicit entrypoint |
| scripts/automation-worker.mjs | package script entrypoint |
| scripts/seed-thinkbig-demo.js | package script entrypoint |
| scripts/test-pipelines.mjs | package script entrypoint |
| src/app/(admin)/admin/customers/[id]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(admin)/admin/customers/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(admin)/admin/expenditure/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(admin)/admin/layout.tsx | Next.js app route/page/layout entrypoint |
| src/app/(admin)/admin/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(admin)/admin/overview/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(admin)/admin/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(auth)/invite/[token]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(auth)/verify-email/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/admin/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/admin/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/agents/[agentId]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/agents/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/ai-traces/[traceId]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/ai-traces/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/analytics/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/analytics/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/api-keys/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/api-keys/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/assets/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/billing/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/bookings/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/bookings/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/consultant/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/consultants/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/conversations/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/conversations/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/knowledge-base/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/leads/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/leads/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/notifications/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/notifications/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/sequences/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/sequences/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/settings/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/settings/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/team/loading.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/dashboard/test/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/(dashboard)/layout.tsx | Next.js app route/page/layout entrypoint |
| src/app/api/account/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/customers/[id]/config/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/customers/[id]/impersonate/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/customers/[id]/members/[memberId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/customers/[id]/members/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/customers/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/customers/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/expenditure/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/metrics/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/admin/system-health/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/agents/[agentId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/calls/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/tools/book/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/tools/finalize-call/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/tools/handoff/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/tools/interaction-memory/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/tools/lead-status/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-calling/tools/rag/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-traces/[traceId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/ai-traces/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/analytics/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/api-keys/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/assets/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/assets/public/[token]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/assets/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/assets/test/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/audit-logs/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/auth/[...nextauth]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/auth/register/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/auth/resend-verification/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/auth/verify-email/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/automation/health/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/automation/jobs/[jobId]/cancel/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/automation/jobs/[jobId]/retry/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/automation/provider-events/[eventId]/replay/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/automation/recovery/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/billing/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/bookings/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/bookings/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/consultants/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/consultants/handoffs/[leadId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/consultants/me/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/consultants/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/conversations/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/conversations/media/[...path]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/conversations/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/crm/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/crm/sync/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/cron/sequences/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/dashboard/activity/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/dashboard/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/inngest/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/ai/metadata/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/ai/test/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/github/device/poll/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/github/device/start/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/github/disconnect/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/github/token/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/vapi/metadata/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/integrations/whatsapp/metadata/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/invite/[token]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/knowledge-base/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/knowledge-base/test/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/knowledge-base/upload/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/leads/[id]/memory/rebuild/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/leads/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/leads/export/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/leads/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/notifications/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/prompt-preview/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/sequences/[id]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/sequences/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/settings/readiness/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/settings/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/stripe/checkout/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/stripe/portal/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/stripe/webhook/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/team/[memberId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/team/invitations/[inviteId]/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/team/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/templates/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/test/simulate/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/browser-assistant/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/calls/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/tools/book/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/tools/finalize-call/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/tools/handoff/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/tools/interaction-memory/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/tools/lead-status/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/vapi/tools/rag/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/webhooks/bolna/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/webhooks/vapi/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/webhooks/whatsapp/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/whatsapp/embedded-signup/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/workspaces/route.ts | Next.js app route/page/layout entrypoint |
| src/app/api/workspaces/switch/route.ts | Next.js app route/page/layout entrypoint |
| src/app/error.tsx | Next.js app route/page/layout entrypoint |
| src/app/layout.tsx | Next.js app route/page/layout entrypoint |
| src/app/not-found.tsx | Next.js app route/page/layout entrypoint |
| src/app/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/privacy/page.tsx | Next.js app route/page/layout entrypoint |
| src/app/terms/page.tsx | Next.js app route/page/layout entrypoint |
| src/middleware.ts | framework/tooling configuration entrypoint |
| tailwind.config.ts | framework/tooling configuration entrypoint |
| test/agent-identity-prompt.test.cjs | test runner entrypoint |
| test/ai-call-webhook-dispatch.test.cjs | test runner entrypoint |
| test/ai-calling-contract.test.cjs | test runner entrypoint |
| test/ai-runtime-test-button.test.cjs | test runner entrypoint |
| test/automation-worker-policy.test.cjs | test runner entrypoint |
| test/batch-e-hardening.test.cjs | test runner entrypoint |
| test/booking-operations.test.cjs | test runner entrypoint |
| test/consultant-routing-performance.test.cjs | test runner entrypoint |
| test/dashboard-truth-cleanup.test.cjs | test runner entrypoint |
| test/database-url.test.cjs | test runner entrypoint |
| test/final-cleanup-review.test.cjs | test runner entrypoint |
| test/inngest-automation-functions.test.cjs | test runner entrypoint |
| test/knowledge-assets-operations.test.cjs | test runner entrypoint |
| test/latency-trace.test.cjs | test runner entrypoint |
| test/lead-routing-policy.test.cjs | test runner entrypoint |
| test/lead-routing-simulation.test.cjs | test runner entrypoint |
| test/nvidia-provider.test.cjs | test runner entrypoint |
| test/priya-contract-memory.test.cjs | test runner entrypoint |
| test/real-estate-profile.test.cjs | test runner entrypoint |
| test/real-estate-sequence-templates.test.cjs | test runner entrypoint |
| test/reliability-control-room.test.cjs | test runner entrypoint |
| test/settings-readiness-gate.test.cjs | test runner entrypoint |
| test/unified-memory-dashboard-view.test.cjs | test runner entrypoint |
| test/vapi-phone.test.cjs | test runner entrypoint |
| test/vapi-simulator-auth.test.cjs | test runner entrypoint |
| test/whatsapp-agent-production-contract.test.cjs | test runner entrypoint |
| test/whatsapp-direct-advisor.test.cjs | test runner entrypoint |
| test/whatsapp-fast-path.test.cjs | test runner entrypoint |
| test/whatsapp-production-queue-pipeline.test.cjs | test runner entrypoint |
| test/whatsapp-property-intent.test.cjs | test runner entrypoint |
| test/whatsapp-queue-policy.test.cjs | test runner entrypoint |
| test/worker-dispatch-cutover.test.cjs | test runner entrypoint |
| test/workspace-admin-delete.test.cjs | test runner entrypoint |
| tsconfig.json | framework/tooling configuration entrypoint |

## Candidate Orphan Files

| File | Type | Lines | Reason |
| --- | --- | --- | --- |
| .claude/skills/gitnexus/gitnexus-cli/SKILL.md | markdown | 84 | Zero inbound imports and not an identified entrypoint. |
| .claude/skills/gitnexus/gitnexus-debugging/SKILL.md | markdown | 90 | Zero inbound imports and not an identified entrypoint. |
| .claude/skills/gitnexus/gitnexus-exploring/SKILL.md | markdown | 79 | Zero inbound imports and not an identified entrypoint. |
| .claude/skills/gitnexus/gitnexus-guide/SKILL.md | markdown | 65 | Zero inbound imports and not an identified entrypoint. |
| .claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md | markdown | 98 | Zero inbound imports and not an identified entrypoint. |
| .claude/skills/gitnexus/gitnexus-refactoring/SKILL.md | markdown | 122 | Zero inbound imports and not an identified entrypoint. |
| .env.calling-secrets.local | local | 0 | Zero inbound imports and not an identified entrypoint. |
| .env.example | example | 0 | Zero inbound imports and not an identified entrypoint. |
| .github/workflows/sequence-cron.yml | yaml | 42 | Zero inbound imports and not an identified entrypoint. |
| .gitignore | unknown | 0 | Zero inbound imports and not an identified entrypoint. |
| .vercelignore | unknown | 0 | Zero inbound imports and not an identified entrypoint. |
| .vscode/tasks.json | json | 15 | Zero inbound imports and not an identified entrypoint. |
| agents.md | markdown | 302 | Zero inbound imports and not an identified entrypoint. |
| architectural_decisions.md | markdown | 1899 | Zero inbound imports and not an identified entrypoint. |
| ARCHITECTURE.md | markdown | 43 | Zero inbound imports and not an identified entrypoint. |
| CHANGELOG.md | markdown | 744 | Zero inbound imports and not an identified entrypoint. |
| CLAUDE.md | markdown | 29 | Zero inbound imports and not an identified entrypoint. |
| CONTEXT.md | markdown | 145 | Zero inbound imports and not an identified entrypoint. |
| DECISIONS.md | markdown | 33 | Zero inbound imports and not an identified entrypoint. |
| discussion.md | markdown | 696 | Zero inbound imports and not an identified entrypoint. |
| docker-compose.pipeline-test.yml | yaml | 17 | Zero inbound imports and not an identified entrypoint. |
| docs/11-current-system-plain-language-walkthrough.md | markdown | 1303 | Zero inbound imports and not an identified entrypoint. |
| docs/12-source-code-ai-agent-calling-tool-audit.md | markdown | 1106 | Zero inbound imports and not an identified entrypoint. |
| docs/13-n8n-style-agent-tools-memory-deep-dive.md | markdown | 771 | Zero inbound imports and not an identified entrypoint. |
| docs/14-production-chat-agent-plan.md | markdown | 538 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/00-current-app-inventory.md | markdown | 1166 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/01-product-operating-model.md | markdown | 1221 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/02-dashboard-and-roles.md | markdown | 1623 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/03-settings-and-configuration.md | markdown | 1276 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/04-lead-conversation-and-handoff.md | markdown | 657 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/05-whatsapp-agent-contract.md | markdown | 852 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/06-unified-memory.md | markdown | 699 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/07-ai-calling.md | markdown | 812 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/08-bookings-and-calendar.md | markdown | 627 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/09-consultant-routing-and-performance.md | markdown | 549 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/10-knowledge-and-assets.md | markdown | 577 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/11-reliability-and-observability.md | markdown | 699 | Zero inbound imports and not an identified entrypoint. |
| docs/v3-production-architecture/12-build-cutover-plan.md | markdown | 902 | Zero inbound imports and not an identified entrypoint. |
| package-lock.json | json | 11967 | Zero inbound imports and not an identified entrypoint. |
| README.md | markdown | 156 | Zero inbound imports and not an identified entrypoint. |
| scripts/list-users.js | javascript | 13 | Zero inbound imports and not an identified entrypoint. |
| scripts/run-tests.js | javascript | 26 | Zero inbound imports and not an identified entrypoint. |
| scripts/seed-test.js | javascript | 85 | Zero inbound imports and not an identified entrypoint. |
| scripts/set-super-admin.js | javascript | 15 | Zero inbound imports and not an identified entrypoint. |
| scripts/simulate-demo.ts | typescript | 206 | Zero inbound imports and not an identified entrypoint. |
| src/lib/ai/memory-prompt.ts | typescript | 120 | Zero inbound imports and not an identified entrypoint. |
| src/lib/automation/README.md | markdown | 24 | Zero inbound imports and not an identified entrypoint. |
| src/lib/notifications.ts | typescript | 102 | Zero inbound imports and not an identified entrypoint. |
| src/lib/real-estate/templates/follow-up-prompt.md | markdown | 34 | Zero inbound imports and not an identified entrypoint. |
| src/lib/real-estate/templates/vapi-system-prompt.md | markdown | 31 | Zero inbound imports and not an identified entrypoint. |
| src/lib/real-estate/templates/whatsapp-system-prompt.md | markdown | 60 | Zero inbound imports and not an identified entrypoint. |
| src/lib/real-estate/templates/workspace-business-profile.md | markdown | 33 | Zero inbound imports and not an identified entrypoint. |
| src/lib/real-estate/workspace-template.ts | typescript | 100 | Zero inbound imports and not an identified entrypoint. |
| src/utils/supabase/client.ts | typescript | 13 | Zero inbound imports and not an identified entrypoint. |
| src/utils/supabase/middleware.ts | typescript | 40 | Zero inbound imports and not an identified entrypoint. |
| src/utils/supabase/server.ts | typescript | 32 | Zero inbound imports and not an identified entrypoint. |
| supabase/migrations/001_email_queue.sql | sql | 55 | Zero inbound imports and not an identified entrypoint. |
| supabase/reset-schema.sql | sql | 1604 | Zero inbound imports and not an identified entrypoint. |
| versions_and_updates/changelog.md | markdown | 655 | Zero inbound imports and not an identified entrypoint. |
| versions_and_updates/integration_roadmap.md | markdown | 372 | Zero inbound imports and not an identified entrypoint. |
| versions_and_updates/low_cost_autonomy_roadmap.md | markdown | 643 | Zero inbound imports and not an identified entrypoint. |
| versions_and_updates/production_readiness_fixes.md | markdown | 100 | Zero inbound imports and not an identified entrypoint. |
| versions_and_updates/super_admin_dashboard.md | markdown | 67 | Zero inbound imports and not an identified entrypoint. |
| versions_and_updates/vapi_orchestration_prototype.md | markdown | 137 | Zero inbound imports and not an identified entrypoint. |
| WHATSAPP-CHAT-AGENT-DIAGNOSIS.md | markdown | 642 | Zero inbound imports and not an identified entrypoint. |

## Every File Scanned

| File | Type | Lines | Last Modified |
| --- | --- | --- | --- |
| .claude/skills/gitnexus/gitnexus-cli/SKILL.md | markdown | 84 | 2026-05-24T08:43:24.764Z |
| .claude/skills/gitnexus/gitnexus-debugging/SKILL.md | markdown | 90 | 2026-05-24T08:43:24.740Z |
| .claude/skills/gitnexus/gitnexus-exploring/SKILL.md | markdown | 79 | 2026-05-24T08:43:24.733Z |
| .claude/skills/gitnexus/gitnexus-guide/SKILL.md | markdown | 65 | 2026-05-24T08:43:24.758Z |
| .claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md | markdown | 98 | 2026-05-24T08:43:24.745Z |
| .claude/skills/gitnexus/gitnexus-refactoring/SKILL.md | markdown | 122 | 2026-05-24T08:43:24.752Z |
| .env.calling-secrets.local | local | 0 | 2026-05-24T08:20:41.533Z |
| .env.example | example | 0 | 2026-05-22T02:02:57.833Z |
| .github/workflows/sequence-cron.yml | yaml | 42 | 2026-05-18T07:16:19.349Z |
| .gitignore | unknown | 0 | 2026-05-22T15:21:11.439Z |
| .vercelignore | unknown | 0 | 2026-05-18T12:01:46.895Z |
| .vscode/tasks.json | json | 15 | 2026-05-18T07:16:19.365Z |
| agents.md | markdown | 302 | 2026-05-27T13:40:20.647Z |
| architectural_decisions.md | markdown | 1899 | 2026-05-28T02:32:16.793Z |
| ARCHITECTURE.md | markdown | 43 | 2026-05-27T17:20:58.060Z |
| CHANGELOG.md | markdown | 744 | 2026-05-28T02:32:16.777Z |
| CLAUDE.md | markdown | 29 | 2026-05-27T17:22:40.270Z |
| CONTEXT.md | markdown | 145 | 2026-05-28T02:32:16.777Z |
| DECISIONS.md | markdown | 33 | 2026-05-27T17:21:11.741Z |
| discussion.md | markdown | 696 | 2026-05-28T02:24:45.406Z |
| docker-compose.pipeline-test.yml | yaml | 17 | 2026-05-22T15:04:40.480Z |
| docs/11-current-system-plain-language-walkthrough.md | markdown | 1303 | 2026-05-26T07:26:15.547Z |
| docs/12-source-code-ai-agent-calling-tool-audit.md | markdown | 1106 | 2026-05-27T13:39:52.132Z |
| docs/13-n8n-style-agent-tools-memory-deep-dive.md | markdown | 771 | 2026-05-26T10:29:32.026Z |
| docs/14-production-chat-agent-plan.md | markdown | 538 | 2026-05-26T11:26:05.107Z |
| docs/v3-production-architecture/00-current-app-inventory.md | markdown | 1166 | 2026-05-26T13:23:06.961Z |
| docs/v3-production-architecture/01-product-operating-model.md | markdown | 1221 | 2026-05-26T13:35:08.546Z |
| docs/v3-production-architecture/02-dashboard-and-roles.md | markdown | 1623 | 2026-05-26T14:46:37.837Z |
| docs/v3-production-architecture/03-settings-and-configuration.md | markdown | 1276 | 2026-05-27T17:20:17.152Z |
| docs/v3-production-architecture/04-lead-conversation-and-handoff.md | markdown | 657 | 2026-05-26T15:42:40.816Z |
| docs/v3-production-architecture/05-whatsapp-agent-contract.md | markdown | 852 | 2026-05-27T03:14:39.772Z |
| docs/v3-production-architecture/06-unified-memory.md | markdown | 699 | 2026-05-27T07:47:06.469Z |
| docs/v3-production-architecture/07-ai-calling.md | markdown | 812 | 2026-05-27T13:39:05.253Z |
| docs/v3-production-architecture/08-bookings-and-calendar.md | markdown | 627 | 2026-05-27T15:17:12.228Z |
| docs/v3-production-architecture/09-consultant-routing-and-performance.md | markdown | 549 | 2026-05-27T16:23:25.249Z |
| docs/v3-production-architecture/10-knowledge-and-assets.md | markdown | 577 | 2026-05-27T17:22:51.749Z |
| docs/v3-production-architecture/11-reliability-and-observability.md | markdown | 699 | 2026-05-27T12:03:51.324Z |
| docs/v3-production-architecture/12-build-cutover-plan.md | markdown | 902 | 2026-05-27T17:20:44.387Z |
| eslint.config.mjs | javascript | 18 | 2026-05-18T14:02:22.649Z |
| next-env.d.ts | typescript | 7 | 2026-05-18T13:49:25.433Z |
| next.config.js | javascript | 54 | 2026-05-19T09:47:22.353Z |
| package-lock.json | json | 11967 | 2026-05-24T11:27:27.620Z |
| package.json | package-json | 97 | 2026-05-24T11:27:27.443Z |
| postcss.config.js | javascript | 7 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260427091419_production_ready_baseline/migration.sql | sql | 984 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260428123000_store_admin_visible_credentials/migration.sql | sql | 3 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260429130000_add_lead_memory_timeline/migration.sql | sql | 76 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260429153000_add_business_assets/migration.sql | sql | 29 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260429193000_add_scale_indexes/migration.sql | sql | 21 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260430093000_embedding_provider_config/migration.sql | sql | 14 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260501094500_add_github_openrouter_llm_providers/migration.sql | sql | 3 | 2026-05-18T07:16:19.602Z |
| prisma/migrations/20260501103000_add_github_embedding_provider/migration.sql | sql | 2 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260501121500_add_github_models_dashboard_auth/migration.sql | sql | 7 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260502034500_add_gemini_embedding_provider_and_new_defaults/migration.sql | sql | 10 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260503103000_add_agent_turn_traces/migration.sql | sql | 60 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260503154500_limit_embedding_providers_to_openai_openrouter/migration.sql | sql | 26 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260503173000_add_github_models_provider_split/migration.sql | sql | 2 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260504091500_remove_qualification_criteria_from_ai_config/migration.sql | sql | 3 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260504100000_clear_admin_visible_passwords/migration.sql | sql | 4 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260504123000_add_follow_up_template_agent_learning/migration.sql | sql | 37 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260504124500_add_groq_llm_provider/migration.sql | sql | 2 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260505103000_add_whatsapp_token_renewal/migration.sql | sql | 40 | 2026-05-18T07:16:19.618Z |
| prisma/migrations/20260518172000_add_bolna_ai_calling/migration.sql | sql | 14 | 2026-05-18T11:35:42.828Z |
| prisma/migrations/20260520041000_add_consultant_assignments/migration.sql | sql | 53 | 2026-05-20T03:29:17.138Z |
| prisma/migrations/20260520093000_add_cancelled_automation_job_status/migration.sql | sql | 2 | 2026-05-20T08:14:21.501Z |
| prisma/migrations/20260522103000_harden_workspace_ingestion_integrity/migration.sql | sql | 242 | 2026-05-22T01:42:06.000Z |
| prisma/migrations/20260522183000_remove_embeddings_from_knowledge/migration.sql | sql | 13 | 2026-05-22T08:10:08.147Z |
| prisma/migrations/20260523124500_add_apply_lead_routing_job/migration.sql | sql | 2 | 2026-05-23T13:06:02.101Z |
| prisma/migrations/20260523153000_restrict_knowledge_sources_to_text_csv/migration.sql | sql | 21 | 2026-05-23T14:14:23.400Z |
| prisma/migrations/20260524123000_add_nvidia_llm_provider/migration.sql | sql | 2 | 2026-05-24T05:20:32.120Z |
| prisma/migrations/20260527223000_knowledge_asset_operations/migration.sql | sql | 18 | 2026-05-27T16:47:47.363Z |
| prisma/migrations/migration_lock.toml | toml | 0 | 2026-05-18T07:16:19.618Z |
| prisma/schema.prisma | prisma | 1240 | 2026-05-27T16:47:36.030Z |
| README.md | markdown | 156 | 2026-05-22T08:21:22.199Z |
| scripts/automation-worker.mjs | javascript | 155 | 2026-05-18T07:16:19.634Z |
| scripts/list-users.js | javascript | 13 | 2026-05-18T07:16:19.634Z |
| scripts/run-tests.js | javascript | 26 | 2026-05-22T15:08:13.598Z |
| scripts/seed-test.js | javascript | 85 | 2026-05-18T07:16:19.634Z |
| scripts/seed-thinkbig-demo.js | javascript | 1158 | 2026-05-22T08:19:24.832Z |
| scripts/set-super-admin.js | javascript | 15 | 2026-05-18T07:16:19.634Z |
| scripts/simulate-demo.ts | typescript | 206 | 2026-05-18T07:16:19.634Z |
| scripts/test-pipelines.mjs | javascript | 814 | 2026-05-22T15:18:45.987Z |
| src/app/(admin)/admin/AdminShell.tsx | tsx | 231 | 2026-05-20T09:04:18.930Z |
| src/app/(admin)/admin/customers/[id]/page.tsx | tsx | 556 | 2026-05-22T02:23:27.571Z |
| src/app/(admin)/admin/customers/page.tsx | tsx | 479 | 2026-05-20T09:07:54.478Z |
| src/app/(admin)/admin/expenditure/page.tsx | tsx | 300 | 2026-05-22T02:23:27.572Z |
| src/app/(admin)/admin/layout.tsx | tsx | 47 | 2026-05-20T09:03:38.513Z |
| src/app/(admin)/admin/loading.tsx | tsx | 8 | 2026-05-18T07:16:19.649Z |
| src/app/(admin)/admin/overview/overview.module.css | style | 818 | 2026-05-19T02:30:51.028Z |
| src/app/(admin)/admin/overview/page.tsx | tsx | 996 | 2026-05-19T02:37:16.550Z |
| src/app/(admin)/admin/page.tsx | tsx | 35 | 2026-05-18T07:16:19.649Z |
| src/app/(auth)/invite/[token]/page.tsx | tsx | 193 | 2026-05-18T07:16:19.655Z |
| src/app/(auth)/verify-email/page.tsx | tsx | 158 | 2026-05-18T07:16:19.657Z |
| src/app/(dashboard)/dashboard/admin/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.659Z |
| src/app/(dashboard)/dashboard/admin/page.tsx | tsx | 268 | 2026-05-18T07:16:19.660Z |
| src/app/(dashboard)/dashboard/agents/[agentId]/page.tsx | tsx | 26 | 2026-05-18T13:54:58.466Z |
| src/app/(dashboard)/dashboard/agents/page.tsx | tsx | 113 | 2026-05-27T01:56:03.112Z |
| src/app/(dashboard)/dashboard/ai-traces/[traceId]/page.tsx | tsx | 12 | 2026-05-18T13:54:58.469Z |
| src/app/(dashboard)/dashboard/ai-traces/page.tsx | tsx | 6 | 2026-05-18T07:16:19.666Z |
| src/app/(dashboard)/dashboard/analytics/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.666Z |
| src/app/(dashboard)/dashboard/analytics/page.tsx | tsx | 325 | 2026-05-18T07:16:19.667Z |
| src/app/(dashboard)/dashboard/api-keys/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.668Z |
| src/app/(dashboard)/dashboard/api-keys/page.tsx | tsx | 288 | 2026-05-18T07:16:19.669Z |
| src/app/(dashboard)/dashboard/assets/page.tsx | tsx | 557 | 2026-05-27T17:18:36.996Z |
| src/app/(dashboard)/dashboard/billing/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.671Z |
| src/app/(dashboard)/dashboard/bookings/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.673Z |
| src/app/(dashboard)/dashboard/bookings/page.tsx | tsx | 808 | 2026-05-27T14:54:15.214Z |
| src/app/(dashboard)/dashboard/consultant/page.tsx | tsx | 743 | 2026-05-27T16:13:26.666Z |
| src/app/(dashboard)/dashboard/consultants/page.tsx | tsx | 547 | 2026-05-27T16:21:41.863Z |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | tsx | 1197 | 2026-05-27T07:39:16.958Z |
| src/app/(dashboard)/dashboard/conversations/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.677Z |
| src/app/(dashboard)/dashboard/conversations/page.tsx | tsx | 490 | 2026-05-18T07:16:19.678Z |
| src/app/(dashboard)/dashboard/knowledge-base/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.680Z |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | tsx | 810 | 2026-05-27T17:16:29.778Z |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | tsx | 1196 | 2026-05-27T16:12:27.479Z |
| src/app/(dashboard)/dashboard/leads/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.682Z |
| src/app/(dashboard)/dashboard/leads/page.tsx | tsx | 408 | 2026-05-22T01:49:12.167Z |
| src/app/(dashboard)/dashboard/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.684Z |
| src/app/(dashboard)/dashboard/notifications/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.685Z |
| src/app/(dashboard)/dashboard/notifications/page.tsx | tsx | 209 | 2026-05-18T07:16:19.687Z |
| src/app/(dashboard)/dashboard/page.tsx | tsx | 798 | 2026-05-27T11:35:59.913Z |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | tsx | 347 | 2026-05-27T01:55:05.607Z |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | tsx | 1485 | 2026-05-22T16:44:48.885Z |
| src/app/(dashboard)/dashboard/sequences/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.692Z |
| src/app/(dashboard)/dashboard/sequences/page.tsx | tsx | 479 | 2026-05-22T15:36:51.015Z |
| src/app/(dashboard)/dashboard/settings/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.694Z |
| src/app/(dashboard)/dashboard/settings/page.tsx | tsx | 3313 | 2026-05-27T17:07:01.071Z |
| src/app/(dashboard)/dashboard/team/loading.tsx | tsx | 6 | 2026-05-18T07:16:19.697Z |
| src/app/(dashboard)/dashboard/test/page.tsx | tsx | 991 | 2026-05-22T12:11:51.536Z |
| src/app/(dashboard)/layout.tsx | tsx | 24 | 2026-05-18T07:16:19.699Z |
| src/app/api/account/route.ts | typescript | 119 | 2026-05-18T07:16:19.701Z |
| src/app/api/admin/customers/[id]/config/route.ts | typescript | 174 | 2026-05-22T08:06:30.791Z |
| src/app/api/admin/customers/[id]/impersonate/route.ts | typescript | 62 | 2026-05-22T02:23:27.575Z |
| src/app/api/admin/customers/[id]/members/[memberId]/route.ts | typescript | 272 | 2026-05-18T13:55:22.071Z |
| src/app/api/admin/customers/[id]/members/route.ts | typescript | 200 | 2026-05-18T13:55:22.071Z |
| src/app/api/admin/customers/[id]/route.ts | typescript | 169 | 2026-05-22T02:23:27.575Z |
| src/app/api/admin/customers/route.ts | typescript | 101 | 2026-05-18T07:16:19.710Z |
| src/app/api/admin/expenditure/route.ts | typescript | 327 | 2026-05-18T07:16:19.712Z |
| src/app/api/admin/metrics/route.ts | typescript | 58 | 2026-05-18T07:16:19.713Z |
| src/app/api/admin/system-health/route.ts | typescript | 304 | 2026-05-18T08:36:57.260Z |
| src/app/api/agents/[agentId]/route.ts | typescript | 62 | 2026-05-18T13:54:58.472Z |
| src/app/api/ai-calling/calls/route.ts | typescript | 2 | 2026-05-22T03:47:28.035Z |
| src/app/api/ai-calling/tools/book/route.ts | typescript | 4 | 2026-05-22T03:47:48.228Z |
| src/app/api/ai-calling/tools/finalize-call/route.ts | typescript | 4 | 2026-05-22T03:47:48.229Z |
| src/app/api/ai-calling/tools/handoff/route.ts | typescript | 4 | 2026-05-22T03:47:48.230Z |
| src/app/api/ai-calling/tools/interaction-memory/route.ts | typescript | 4 | 2026-05-22T03:47:48.231Z |
| src/app/api/ai-calling/tools/lead-status/route.ts | typescript | 4 | 2026-05-22T03:47:48.232Z |
| src/app/api/ai-calling/tools/rag/route.ts | typescript | 4 | 2026-05-22T03:47:48.232Z |
| src/app/api/ai-traces/[traceId]/route.ts | typescript | 41 | 2026-05-18T13:54:58.474Z |
| src/app/api/ai-traces/route.ts | typescript | 33 | 2026-05-18T07:16:19.718Z |
| src/app/api/analytics/route.ts | typescript | 168 | 2026-05-18T07:16:19.720Z |
| src/app/api/api-keys/route.ts | typescript | 169 | 2026-05-22T02:23:27.576Z |
| src/app/api/assets/[id]/route.ts | typescript | 171 | 2026-05-27T17:18:22.064Z |
| src/app/api/assets/public/[token]/route.ts | typescript | 63 | 2026-05-18T13:54:58.476Z |
| src/app/api/assets/route.ts | typescript | 146 | 2026-05-27T16:54:46.003Z |
| src/app/api/assets/test/route.ts | typescript | 55 | 2026-05-27T16:55:32.919Z |
| src/app/api/audit-logs/route.ts | typescript | 57 | 2026-05-18T07:16:19.726Z |
| src/app/api/auth/[...nextauth]/route.ts | typescript | 3 | 2026-05-18T07:16:19.728Z |
| src/app/api/auth/register/route.ts | typescript | 9 | 2026-05-18T07:16:19.729Z |
| src/app/api/auth/resend-verification/route.ts | typescript | 57 | 2026-05-18T07:16:19.730Z |
| src/app/api/auth/verify-email/route.ts | typescript | 56 | 2026-05-19T09:47:09.172Z |
| src/app/api/automation/health/route.ts | typescript | 106 | 2026-05-27T11:42:03.922Z |
| src/app/api/automation/jobs/[jobId]/cancel/route.ts | typescript | 57 | 2026-05-27T11:11:55.246Z |
| src/app/api/automation/jobs/[jobId]/retry/route.ts | typescript | 48 | 2026-05-27T11:11:55.246Z |
| src/app/api/automation/provider-events/[eventId]/replay/route.ts | typescript | 43 | 2026-05-27T11:11:55.246Z |
| src/app/api/automation/recovery/_utils.ts | typescript | 52 | 2026-05-27T11:09:30.086Z |
| src/app/api/automation/recovery/route.ts | typescript | 24 | 2026-05-27T11:11:55.246Z |
| src/app/api/billing/route.ts | typescript | 32 | 2026-05-18T07:16:19.735Z |
| src/app/api/bookings/[id]/route.ts | typescript | 146 | 2026-05-27T15:28:51.481Z |
| src/app/api/bookings/route.ts | typescript | 146 | 2026-05-27T15:28:51.479Z |
| src/app/api/consultants/[id]/route.ts | typescript | 127 | 2026-05-27T16:19:20.570Z |
| src/app/api/consultants/handoffs/[leadId]/route.ts | typescript | 92 | 2026-05-27T16:03:46.711Z |
| src/app/api/consultants/me/route.ts | typescript | 202 | 2026-05-27T16:04:36.932Z |
| src/app/api/consultants/route.ts | typescript | 96 | 2026-05-27T16:03:04.768Z |
| src/app/api/conversations/[id]/route.ts | typescript | 640 | 2026-05-27T07:20:16.668Z |
| src/app/api/conversations/media/[...path]/route.ts | typescript | 48 | 2026-05-18T13:56:10.439Z |
| src/app/api/conversations/route.ts | typescript | 138 | 2026-05-18T07:16:19.741Z |
| src/app/api/crm/route.ts | typescript | 145 | 2026-05-18T07:16:19.742Z |
| src/app/api/crm/sync/route.ts | typescript | 126 | 2026-05-22T02:23:27.576Z |
| src/app/api/cron/sequences/route.ts | typescript | 841 | 2026-05-27T17:11:20.498Z |
| src/app/api/dashboard/activity/route.ts | typescript | 583 | 2026-05-27T11:42:33.366Z |
| src/app/api/dashboard/route.ts | typescript | 192 | 2026-05-27T09:56:58.195Z |
| src/app/api/inngest/route.ts | typescript | 12 | 2026-05-24T10:07:23.604Z |
| src/app/api/integrations/ai/metadata/route.ts | typescript | 209 | 2026-05-24T05:19:51.385Z |
| src/app/api/integrations/ai/test/route.ts | typescript | 147 | 2026-05-26T10:39:21.334Z |
| src/app/api/integrations/github/device/poll/route.ts | typescript | 181 | 2026-05-18T07:16:19.753Z |
| src/app/api/integrations/github/device/start/route.ts | typescript | 87 | 2026-05-18T07:16:19.754Z |
| src/app/api/integrations/github/disconnect/route.ts | typescript | 45 | 2026-05-18T07:16:19.755Z |
| src/app/api/integrations/github/token/route.ts | typescript | 64 | 2026-05-18T07:16:19.756Z |
| src/app/api/integrations/vapi/metadata/route.ts | typescript | 294 | 2026-05-18T07:16:19.756Z |
| src/app/api/integrations/whatsapp/metadata/route.ts | typescript | 153 | 2026-05-18T07:16:19.756Z |
| src/app/api/invite/[token]/route.ts | typescript | 120 | 2026-05-18T13:56:10.448Z |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | typescript | 151 | 2026-05-27T16:54:05.576Z |
| src/app/api/knowledge-base/route.ts | typescript | 77 | 2026-05-27T16:53:28.856Z |
| src/app/api/knowledge-base/test/route.ts | typescript | 60 | 2026-05-27T16:54:20.430Z |
| src/app/api/knowledge-base/upload/route.ts | typescript | 492 | 2026-05-27T16:53:40.231Z |
| src/app/api/leads/[id]/memory/rebuild/route.ts | typescript | 159 | 2026-05-27T07:41:10.670Z |
| src/app/api/leads/[id]/route.ts | typescript | 214 | 2026-05-27T16:19:20.570Z |
| src/app/api/leads/export/route.ts | typescript | 352 | 2026-05-22T01:45:46.989Z |
| src/app/api/leads/route.ts | typescript | 205 | 2026-05-22T01:44:44.758Z |
| src/app/api/notifications/route.ts | typescript | 87 | 2026-05-22T02:23:27.577Z |
| src/app/api/prompt-preview/route.ts | typescript | 222 | 2026-05-27T01:54:45.085Z |
| src/app/api/sequences/[id]/route.ts | typescript | 203 | 2026-05-18T13:56:42.051Z |
| src/app/api/sequences/route.ts | typescript | 137 | 2026-05-22T02:23:27.578Z |
| src/app/api/settings/readiness/route.ts | typescript | 24 | 2026-05-27T17:03:54.287Z |
| src/app/api/settings/route.ts | typescript | 917 | 2026-05-28T02:21:18.172Z |
| src/app/api/stripe/checkout/route.ts | typescript | 13 | 2026-05-18T07:16:19.771Z |
| src/app/api/stripe/portal/route.ts | typescript | 13 | 2026-05-18T07:16:19.771Z |
| src/app/api/stripe/webhook/route.ts | typescript | 9 | 2026-05-18T07:16:19.771Z |
| src/app/api/team/[memberId]/route.ts | typescript | 31 | 2026-05-22T02:23:27.579Z |
| src/app/api/team/invitations/[inviteId]/route.ts | typescript | 17 | 2026-05-22T02:23:27.580Z |
| src/app/api/team/route.ts | typescript | 49 | 2026-05-18T07:16:19.771Z |
| src/app/api/templates/route.ts | typescript | 184 | 2026-05-22T16:43:43.987Z |
| src/app/api/test/simulate/route.ts | typescript | 70 | 2026-05-22T03:57:32.863Z |
| src/app/api/vapi/browser-assistant/route.ts | typescript | 46 | 2026-05-18T07:16:19.787Z |
| src/app/api/vapi/calls/route.ts | typescript | 2 | 2026-05-22T03:47:28.035Z |
| src/app/api/vapi/tools/book/route.ts | typescript | 96 | 2026-05-27T17:11:20.498Z |
| src/app/api/vapi/tools/finalize-call/route.ts | typescript | 94 | 2026-05-19T09:46:02.085Z |
| src/app/api/vapi/tools/handoff/route.ts | typescript | 130 | 2026-05-22T03:33:22.453Z |
| src/app/api/vapi/tools/interaction-memory/route.ts | typescript | 81 | 2026-05-22T03:33:39.418Z |
| src/app/api/vapi/tools/lead-status/route.ts | typescript | 54 | 2026-05-27T03:47:44.565Z |
| src/app/api/vapi/tools/rag/route.ts | typescript | 164 | 2026-05-27T16:49:23.548Z |
| src/app/api/webhooks/bolna/route.ts | typescript | 208 | 2026-05-27T03:50:32.708Z |
| src/app/api/webhooks/vapi/route.ts | typescript | 221 | 2026-05-27T03:50:32.707Z |
| src/app/api/webhooks/whatsapp/route.ts | typescript | 864 | 2026-05-27T17:11:20.498Z |
| src/app/api/whatsapp/embedded-signup/route.ts | typescript | 76 | 2026-05-18T08:37:52.879Z |
| src/app/api/workspaces/route.ts | typescript | 83 | 2026-05-22T02:23:27.579Z |
| src/app/api/workspaces/switch/route.ts | typescript | 32 | 2026-05-18T13:51:15.856Z |
| src/app/error.tsx | tsx | 42 | 2026-05-18T07:16:19.803Z |
| src/app/globals.css | style | 387 | 2026-05-20T09:11:42.953Z |
| src/app/layout.tsx | tsx | 25 | 2026-05-20T09:02:22.174Z |
| src/app/not-found.tsx | tsx | 30 | 2026-05-18T07:16:19.803Z |
| src/app/page.tsx | tsx | 23 | 2026-05-18T07:16:19.803Z |
| src/app/privacy/page.tsx | tsx | 97 | 2026-05-18T07:16:19.819Z |
| src/app/terms/page.tsx | tsx | 90 | 2026-05-18T07:16:19.819Z |
| src/components/admin/customer-access-manager.tsx | tsx | 585 | 2026-05-18T07:16:19.819Z |
| src/components/agents/agent-blueprint-node.tsx | tsx | 102 | 2026-05-18T07:16:19.819Z |
| src/components/agents/agent-transparency-client.tsx | tsx | 969 | 2026-05-18T07:16:19.819Z |
| src/components/ai-traces/trace-detail-client.tsx | tsx | 771 | 2026-05-27T07:19:42.035Z |
| src/components/ai-traces/trace-list-client.tsx | tsx | 296 | 2026-05-18T07:16:19.819Z |
| src/components/auth/portal-login-card.tsx | tsx | 150 | 2026-05-20T09:11:00.166Z |
| src/components/dashboard/dashboard-shell.tsx | tsx | 246 | 2026-05-20T09:05:00.310Z |
| src/components/dashboard/live-activity-card.tsx | tsx | 373 | 2026-05-18T07:16:19.819Z |
| src/components/dashboard/reliability-control-room.tsx | tsx | 686 | 2026-05-27T11:35:38.101Z |
| src/components/memory/lead-memory-panel.tsx | tsx | 338 | 2026-05-27T07:38:21.446Z |
| src/components/real-estate/lead-profile-summary.tsx | tsx | 225 | 2026-05-18T11:01:06.561Z |
| src/components/sequences/nodes/AICallNode.tsx | tsx | 37 | 2026-05-18T07:16:19.819Z |
| src/components/sequences/nodes/EndNode.tsx | tsx | 34 | 2026-05-18T07:16:19.835Z |
| src/components/sequences/nodes/ScheduledMessageNode.tsx | tsx | 51 | 2026-05-18T07:16:19.835Z |
| src/components/sequences/nodes/SendMessageNode.tsx | tsx | 77 | 2026-05-18T07:16:19.835Z |
| src/components/sequences/nodes/TriggerNode.tsx | tsx | 30 | 2026-05-18T07:16:19.835Z |
| src/components/sequences/nodes/WaitNode.tsx | tsx | 47 | 2026-05-18T07:16:19.835Z |
| src/components/settings/agent-architecture-panel.tsx | tsx | 572 | 2026-05-27T01:55:27.077Z |
| src/components/settings/ai-calling-settings-panel.tsx | tsx | 957 | 2026-05-27T03:47:27.095Z |
| src/components/settings/prompt-editor-field.tsx | tsx | 128 | 2026-05-18T07:16:19.835Z |
| src/components/ui/skeleton.tsx | tsx | 61 | 2026-05-18T07:16:19.835Z |
| src/components/workspace-switcher.tsx | tsx | 118 | 2026-05-18T07:16:19.835Z |
| src/lib/admin-user.ts | typescript | 68 | 2026-05-18T07:16:19.835Z |
| src/lib/admin.ts | typescript | 22 | 2026-05-18T07:16:19.835Z |
| src/lib/admin/customer-config-sections.ts | typescript | 360 | 2026-05-24T05:19:15.737Z |
| src/lib/agent-transparency.ts | typescript | 852 | 2026-05-27T03:47:27.095Z |
| src/lib/ai-calling-tool-route.ts | typescript | 13 | 2026-05-22T03:47:48.227Z |
| src/lib/ai-calling-tools.ts | typescript | 58 | 2026-05-22T03:49:46.981Z |
| src/lib/ai-calling.ts | typescript | 472 | 2026-05-27T13:32:10.394Z |
| src/lib/ai/agent-decision.ts | typescript | 217 | 2026-05-27T11:56:55.342Z |
| src/lib/ai/chat-agent-types.ts | typescript | 57 | 2026-05-18T07:16:19.851Z |
| src/lib/ai/chat-agent.ts | typescript | 1474 | 2026-05-28T02:21:18.178Z |
| src/lib/ai/context.ts | typescript | 561 | 2026-05-22T08:02:01.227Z |
| src/lib/ai/follow-up-template-agent.ts | typescript | 814 | 2026-05-18T07:16:19.851Z |
| src/lib/ai/follow-up.ts | typescript | 132 | 2026-05-18T07:16:19.860Z |
| src/lib/ai/github-runtime.ts | typescript | 432 | 2026-05-22T08:16:29.458Z |
| src/lib/ai/llm.ts | typescript | 891 | 2026-05-24T05:18:51.256Z |
| src/lib/ai/memory-prompt.ts | typescript | 120 | 2026-05-22T11:53:59.309Z |
| src/lib/ai/model-defaults.ts | typescript | 158 | 2026-05-24T05:18:29.209Z |
| src/lib/ai/priya-contract.ts | typescript | 335 | 2026-05-26T09:51:48.883Z |
| src/lib/ai/priya-live-tool-prompt.ts | typescript | 47 | 2026-05-27T02:30:37.879Z |
| src/lib/ai/priya-memory.ts | typescript | 177 | 2026-05-26T10:05:13.110Z |
| src/lib/ai/prompting.ts | typescript | 430 | 2026-05-27T02:27:52.897Z |
| src/lib/ai/qualify.ts | typescript | 389 | 2026-05-27T02:27:42.372Z |
| src/lib/ai/rag.ts | typescript | 595 | 2026-05-27T16:48:56.780Z |
| src/lib/ai/runtime-config.ts | typescript | 420 | 2026-05-24T05:19:08.201Z |
| src/lib/ai/runtime-validation.ts | typescript | 511 | 2026-05-27T02:22:42.508Z |
| src/lib/ai/summarize.ts | typescript | 46 | 2026-05-18T07:16:19.868Z |
| src/lib/ai/temperature.ts | typescript | 98 | 2026-05-18T07:16:19.869Z |
| src/lib/ai/trace-attribution.ts | typescript | 126 | 2026-05-27T15:19:02.101Z |
| src/lib/ai/turn-trace.ts | typescript | 577 | 2026-05-18T07:16:19.871Z |
| src/lib/ai/whatsapp-direct-advisor.ts | typescript | 166 | 2026-05-26T10:27:29.534Z |
| src/lib/ai/whatsapp-fast-path.ts | typescript | 66 | 2026-05-22T13:32:28.547Z |
| src/lib/ai/whatsapp-property-intent.ts | typescript | 88 | 2026-05-18T07:16:19.871Z |
| src/lib/api-key-auth.ts | typescript | 44 | 2026-05-20T03:32:48.234Z |
| src/lib/audit.ts | typescript | 95 | 2026-05-27T17:18:08.691Z |
| src/lib/auth.config.ts | typescript | 35 | 2026-05-19T09:58:42.271Z |
| src/lib/auth.ts | typescript | 151 | 2026-05-18T07:16:19.874Z |
| src/lib/automation/dispatch.ts | typescript | 367 | 2026-05-27T10:07:57.091Z |
| src/lib/automation/jobs.ts | typescript | 962 | 2026-05-27T12:12:45.135Z |
| src/lib/automation/memory.ts | typescript | 765 | 2026-05-27T07:40:44.113Z |
| src/lib/automation/outbound.ts | typescript | 192 | 2026-05-18T07:16:19.874Z |
| src/lib/automation/process.ts | typescript | 229 | 2026-05-27T17:11:07.348Z |
| src/lib/automation/queue-kick.ts | typescript | 86 | 2026-05-27T09:42:10.708Z |
| src/lib/automation/README.md | markdown | 24 | 2026-05-27T11:23:52.237Z |
| src/lib/automation/recovery.ts | typescript | 1238 | 2026-05-27T11:19:38.632Z |
| src/lib/automation/runner.ts | typescript | 311 | 2026-05-27T09:50:10.001Z |
| src/lib/automation/runtime-status.ts | typescript | 173 | 2026-05-27T10:05:41.390Z |
| src/lib/automation/whatsapp-queue-policy.ts | typescript | 99 | 2026-05-27T09:43:29.171Z |
| src/lib/automation/worker-policy.ts | typescript | 91 | 2026-05-18T07:16:19.874Z |
| src/lib/bolna-events.ts | typescript | 349 | 2026-05-27T12:40:55.317Z |
| src/lib/business-asset-storage.ts | typescript | 106 | 2026-05-27T17:18:08.688Z |
| src/lib/business-assets.ts | typescript | 687 | 2026-05-27T17:18:08.690Z |
| src/lib/calendar.ts | typescript | 353 | 2026-05-18T08:39:29.515Z |
| src/lib/consultants.ts | typescript | 1004 | 2026-05-28T02:21:18.183Z |
| src/lib/conversation-media.ts | typescript | 263 | 2026-05-18T07:16:19.874Z |
| src/lib/conversations.ts | typescript | 59 | 2026-05-22T01:42:18.896Z |
| src/lib/crm.ts | typescript | 370 | 2026-05-18T07:16:19.874Z |
| src/lib/dashboard-bootstrap.ts | typescript | 70 | 2026-05-18T13:51:15.854Z |
| src/lib/database-url.ts | typescript | 104 | 2026-05-21T03:49:19.876Z |
| src/lib/db.ts | typescript | 29 | 2026-05-21T03:48:32.198Z |
| src/lib/email.ts | typescript | 54 | 2026-05-18T08:44:09.608Z |
| src/lib/github-models-auth.ts | typescript | 477 | 2026-05-18T07:16:19.874Z |
| src/lib/github-models-connection.ts | typescript | 117 | 2026-05-22T08:15:16.853Z |
| src/lib/http.ts | typescript | 44 | 2026-05-18T07:16:19.890Z |
| src/lib/inngest/client.ts | typescript | 7 | 2026-05-24T10:07:23.602Z |
| src/lib/inngest/events.ts | typescript | 47 | 2026-05-24T10:10:51.800Z |
| src/lib/inngest/functions/automation.ts | typescript | 129 | 2026-05-24T11:30:32.903Z |
| src/lib/integration-metadata.ts | typescript | 971 | 2026-05-24T05:20:02.766Z |
| src/lib/knowledge-base/upload-limits.ts | typescript | 5 | 2026-05-22T08:01:18.227Z |
| src/lib/knowledge-storage.ts | typescript | 103 | 2026-05-18T07:16:19.890Z |
| src/lib/latency-trace.ts | typescript | 59 | 2026-05-23T07:45:25.911Z |
| src/lib/lead-interaction-memory.ts | typescript | 715 | 2026-05-27T07:16:20.288Z |
| src/lib/lead-memory-dashboard-view.ts | typescript | 245 | 2026-05-27T07:41:34.314Z |
| src/lib/lead-memory-health.ts | typescript | 28 | 2026-05-27T07:33:57.765Z |
| src/lib/leads/intake.ts | typescript | 468 | 2026-05-22T01:49:55.115Z |
| src/lib/logging.ts | typescript | 266 | 2026-05-18T07:16:19.890Z |
| src/lib/mock-mode.ts | typescript | 26 | 2026-05-18T07:16:19.890Z |
| src/lib/notifications.ts | typescript | 102 | 2026-05-18T07:16:19.890Z |
| src/lib/permissions.ts | typescript | 34 | 2026-05-18T07:16:19.890Z |
| src/lib/prisma-errors.ts | typescript | 72 | 2026-05-27T17:12:50.100Z |
| src/lib/production-schema-repair.ts | typescript | 91 | 2026-05-18T07:16:19.902Z |
| src/lib/prompt-config.ts | typescript | 128 | 2026-05-24T05:18:38.484Z |
| src/lib/prompt-template.ts | typescript | 62 | 2026-05-18T07:16:19.903Z |
| src/lib/rate-limit.ts | typescript | 190 | 2026-05-19T09:42:57.201Z |
| src/lib/real-estate/lead-update.ts | typescript | 177 | 2026-05-22T11:57:11.411Z |
| src/lib/real-estate/next-action.ts | typescript | 125 | 2026-05-22T11:53:37.679Z |
| src/lib/real-estate/profile.ts | typescript | 215 | 2026-05-22T11:53:30.325Z |
| src/lib/real-estate/qualification-contract.ts | typescript | 429 | 2026-05-22T12:00:26.525Z |
| src/lib/real-estate/scoring.ts | typescript | 120 | 2026-05-18T10:23:47.253Z |
| src/lib/real-estate/sequence-templates.ts | typescript | 310 | 2026-05-22T15:35:14.566Z |
| src/lib/real-estate/signals.ts | typescript | 50 | 2026-05-18T11:02:14.217Z |
| src/lib/real-estate/templates/follow-up-prompt.md | markdown | 34 | 2026-05-18T10:28:52.512Z |
| src/lib/real-estate/templates/vapi-system-prompt.md | markdown | 31 | 2026-05-18T10:28:39.608Z |
| src/lib/real-estate/templates/whatsapp-system-prompt.md | markdown | 60 | 2026-05-24T13:03:19.132Z |
| src/lib/real-estate/templates/workspace-business-profile.md | markdown | 33 | 2026-05-18T10:28:05.608Z |
| src/lib/real-estate/types.ts | typescript | 81 | 2026-05-18T10:22:50.629Z |
| src/lib/real-estate/workspace-template.ts | typescript | 100 | 2026-05-18T10:27:49.634Z |
| src/lib/redaction.ts | typescript | 19 | 2026-05-18T07:16:19.904Z |
| src/lib/request-security.ts | typescript | 38 | 2026-05-19T09:42:51.571Z |
| src/lib/sequences/server-validation.ts | typescript | 221 | 2026-05-23T13:27:45.004Z |
| src/lib/sequences/validation.ts | typescript | 502 | 2026-05-18T07:16:19.908Z |
| src/lib/services/ai-call-outcome-policy.ts | typescript | 723 | 2026-05-27T13:26:31.212Z |
| src/lib/services/ai-calling-call-route.ts | typescript | 70 | 2026-05-27T17:11:20.502Z |
| src/lib/services/ai-calling-tool-operations.ts | typescript | 523 | 2026-05-27T16:49:13.555Z |
| src/lib/services/booking.ts | typescript | 1233 | 2026-05-27T15:28:51.484Z |
| src/lib/services/crm-sync.ts | typescript | 125 | 2026-05-20T08:08:08.167Z |
| src/lib/services/knowledge.ts | typescript | 528 | 2026-05-27T17:01:26.705Z |
| src/lib/services/lead-routing.ts | typescript | 1389 | 2026-05-27T10:07:29.394Z |
| src/lib/services/priya-whatsapp-tools.ts | typescript | 704 | 2026-05-27T16:49:05.754Z |
| src/lib/services/sequences.ts | typescript | 1343 | 2026-05-28T02:21:18.178Z |
| src/lib/services/vapi-calls.ts | typescript | 563 | 2026-05-22T08:02:27.702Z |
| src/lib/services/vapi-tool-handler.ts | typescript | 321 | 2026-05-22T03:46:36.811Z |
| src/lib/services/whatsapp-agent.ts | typescript | 2935 | 2026-05-28T02:21:18.215Z |
| src/lib/services/whatsapp-post-turn-decision.ts | typescript | 585 | 2026-05-27T03:11:01.151Z |
| src/lib/session.ts | typescript | 87 | 2026-05-18T13:51:15.853Z |
| src/lib/settings-readiness.ts | typescript | 337 | 2026-05-27T17:03:44.075Z |
| src/lib/storage-safety.ts | typescript | 15 | 2026-05-18T07:16:19.919Z |
| src/lib/stripe.ts | typescript | 98 | 2026-05-18T07:16:19.920Z |
| src/lib/supabase-storage.ts | typescript | 213 | 2026-05-22T08:20:20.991Z |
| src/lib/test-simulator/auth.ts | typescript | 149 | 2026-05-22T15:04:30.180Z |
| src/lib/test-simulator/demo-conversation.ts | typescript | 222 | 2026-05-27T17:11:41.576Z |
| src/lib/test-simulator/fixtures.ts | typescript | 684 | 2026-05-22T08:14:12.429Z |
| src/lib/test-simulator/full-customer-journey.ts | typescript | 347 | 2026-05-28T02:21:18.178Z |
| src/lib/test-simulator/inspection.ts | typescript | 221 | 2026-05-22T03:57:32.862Z |
| src/lib/test-simulator/sequence-smoke.ts | typescript | 300 | 2026-05-27T17:11:29.870Z |
| src/lib/test-simulator/vapi.ts | typescript | 129 | 2026-05-22T03:57:32.847Z |
| src/lib/test-simulator/whatsapp.ts | typescript | 216 | 2026-05-27T17:11:29.864Z |
| src/lib/tokens.ts | typescript | 63 | 2026-05-18T07:16:19.922Z |
| src/lib/upload-validation.ts | typescript | 131 | 2026-05-22T08:26:25.236Z |
| src/lib/user-credentials.ts | typescript | 60 | 2026-05-18T07:16:19.924Z |
| src/lib/utils.ts | typescript | 32 | 2026-05-18T07:16:19.925Z |
| src/lib/vapi-events.ts | typescript | 532 | 2026-05-27T12:42:54.485Z |
| src/lib/vapi-phone.ts | typescript | 19 | 2026-05-18T07:16:19.927Z |
| src/lib/vapi-placeholders.ts | typescript | 332 | 2026-05-20T03:35:42.174Z |
| src/lib/vapi-simulator-auth.ts | typescript | 20 | 2026-05-18T07:16:19.929Z |
| src/lib/vapi-tooling.ts | typescript | 178 | 2026-05-18T07:16:19.930Z |
| src/lib/vapi.ts | typescript | 1142 | 2026-05-27T13:32:35.176Z |
| src/lib/voice-tool-security.ts | typescript | 39 | 2026-05-19T09:43:09.730Z |
| src/lib/whatsapp-embedded.ts | typescript | 200 | 2026-05-18T08:37:41.656Z |
| src/lib/whatsapp-inbound.ts | typescript | 420 | 2026-05-18T07:16:19.932Z |
| src/lib/whatsapp-templates.ts | typescript | 994 | 2026-05-20T08:08:08.167Z |
| src/lib/whatsapp-token-renewal.ts | typescript | 547 | 2026-05-18T08:36:57.260Z |
| src/lib/whatsapp.ts | typescript | 372 | 2026-05-18T07:16:19.934Z |
| src/lib/workspace-admin.ts | typescript | 46 | 2026-05-18T07:16:19.935Z |
| src/lib/workspace-profile.ts | typescript | 457 | 2026-05-18T07:16:19.936Z |
| src/lib/workspace.ts | typescript | 20 | 2026-05-18T13:51:15.851Z |
| src/middleware.ts | typescript | 150 | 2026-05-24T12:04:21.163Z |
| src/utils/supabase/client.ts | typescript | 13 | 2026-05-18T07:16:19.940Z |
| src/utils/supabase/middleware.ts | typescript | 40 | 2026-05-18T07:16:19.941Z |
| src/utils/supabase/server.ts | typescript | 32 | 2026-05-18T07:16:19.942Z |
| supabase/migrations/001_email_queue.sql | sql | 55 | 2026-05-18T07:16:19.947Z |
| supabase/reset-schema.sql | sql | 1604 | 2026-05-24T05:20:23.116Z |
| tailwind.config.ts | typescript | 65 | 2026-05-18T07:16:19.949Z |
| test/agent-identity-prompt.test.cjs | javascript | 28 | 2026-05-27T02:26:02.707Z |
| test/ai-call-webhook-dispatch.test.cjs | javascript | 244 | 2026-05-27T03:52:09.088Z |
| test/ai-calling-contract.test.cjs | javascript | 181 | 2026-05-27T13:29:57.650Z |
| test/ai-runtime-test-button.test.cjs | javascript | 48 | 2026-05-27T12:00:05.797Z |
| test/automation-worker-policy.test.cjs | javascript | 94 | 2026-05-18T07:16:19.950Z |
| test/batch-e-hardening.test.cjs | javascript | 246 | 2026-05-27T17:24:10.125Z |
| test/booking-operations.test.cjs | javascript | 74 | 2026-05-27T15:11:54.457Z |
| test/consultant-routing-performance.test.cjs | javascript | 76 | 2026-05-27T16:19:34.177Z |
| test/dashboard-truth-cleanup.test.cjs | javascript | 89 | 2026-05-27T11:59:03.996Z |
| test/database-url.test.cjs | javascript | 73 | 2026-05-21T03:48:50.084Z |
| test/final-cleanup-review.test.cjs | javascript | 63 | 2026-05-27T17:15:38.272Z |
| test/inngest-automation-functions.test.cjs | javascript | 22 | 2026-05-24T11:30:42.998Z |
| test/knowledge-assets-operations.test.cjs | javascript | 141 | 2026-05-27T17:18:50.502Z |
| test/latency-trace.test.cjs | javascript | 58 | 2026-05-23T07:48:32.601Z |
| test/lead-routing-policy.test.cjs | javascript | 40 | 2026-05-23T12:21:06.341Z |
| test/lead-routing-simulation.test.cjs | javascript | 749 | 2026-05-27T10:22:43.573Z |
| test/nvidia-provider.test.cjs | javascript | 48 | 2026-05-24T05:21:05.364Z |
| test/priya-contract-memory.test.cjs | javascript | 187 | 2026-05-26T10:05:34.200Z |
| test/real-estate-profile.test.cjs | javascript | 347 | 2026-05-22T11:55:33.944Z |
| test/real-estate-sequence-templates.test.cjs | javascript | 112 | 2026-05-22T15:40:12.124Z |
| test/reliability-control-room.test.cjs | javascript | 396 | 2026-05-27T11:58:41.131Z |
| test/settings-readiness-gate.test.cjs | javascript | 53 | 2026-05-27T17:15:38.256Z |
| test/unified-memory-dashboard-view.test.cjs | javascript | 195 | 2026-05-27T07:42:55.672Z |
| test/vapi-phone.test.cjs | javascript | 41 | 2026-05-18T07:16:19.950Z |
| test/vapi-simulator-auth.test.cjs | javascript | 59 | 2026-05-18T07:16:19.950Z |
| test/whatsapp-agent-production-contract.test.cjs | javascript | 244 | 2026-05-27T11:59:37.511Z |
| test/whatsapp-direct-advisor.test.cjs | javascript | 108 | 2026-05-26T10:26:59.461Z |
| test/whatsapp-fast-path.test.cjs | javascript | 75 | 2026-05-22T13:31:58.838Z |
| test/whatsapp-production-queue-pipeline.test.cjs | javascript | 630 | 2026-05-27T17:11:59.743Z |
| test/whatsapp-property-intent.test.cjs | javascript | 54 | 2026-05-18T07:16:19.950Z |
| test/whatsapp-queue-policy.test.cjs | javascript | 197 | 2026-05-27T10:00:31.047Z |
| test/worker-dispatch-cutover.test.cjs | javascript | 61 | 2026-05-27T11:58:22.424Z |
| test/workspace-admin-delete.test.cjs | javascript | 54 | 2026-05-18T07:16:19.950Z |
| tsconfig.json | json | 24 | 2026-05-18T13:51:24.860Z |
| versions_and_updates/changelog.md | markdown | 655 | 2026-05-22T08:37:50.663Z |
| versions_and_updates/integration_roadmap.md | markdown | 372 | 2026-05-18T08:44:09.608Z |
| versions_and_updates/low_cost_autonomy_roadmap.md | markdown | 643 | 2026-05-18T07:16:19.959Z |
| versions_and_updates/production_readiness_fixes.md | markdown | 100 | 2026-05-18T08:45:28.615Z |
| versions_and_updates/super_admin_dashboard.md | markdown | 67 | 2026-05-18T07:16:19.960Z |
| versions_and_updates/vapi_orchestration_prototype.md | markdown | 137 | 2026-05-18T07:16:19.960Z |
| WHATSAPP-CHAT-AGENT-DIAGNOSIS.md | markdown | 642 | 2026-05-24T09:11:15.396Z |


Evidence artifacts: `artifacts/phase-0-repo-index.json`, `artifacts/phase-0-dependency-graph.json`.
