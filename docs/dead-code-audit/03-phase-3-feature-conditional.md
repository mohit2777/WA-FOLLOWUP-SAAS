# Phase 3 - Feature Flag And Conditional Dead Code

Files scanned for conditional/deprecation evidence: 395
Conditional/flag/unreachable findings: 164

These are review-only findings. Environment-gated code is not dead just because it is gated.

| File | Line | Kind | Evidence |
| --- | --- | --- | --- |
| prisma/schema.prisma | 898 | deprecation-comment | // ─── AI CALLS (VAPI / LEGACY) ──────────────────────────────────────── |
| scripts/automation-worker.mjs | 19 | environment-or-feature-gated | const baseUrl = (process.env.APP_URL \|\| process.env.NEXTAUTH_URL \|\| "").replace( |
| scripts/automation-worker.mjs | 23 | environment-or-feature-gated | const cronSecret = process.env.CRON_SECRET; |
| scripts/automation-worker.mjs | 26 | environment-or-feature-gated | const concurrency = clampNumber(process.env.AUTOMATION_WORKER_CONCURRENCY, 20, 1, 64); |
| scripts/automation-worker.mjs | 27 | environment-or-feature-gated | const limit = clampNumber(process.env.AUTOMATION_JOB_BATCH_SIZE, 100, 1, 500); |
| scripts/automation-worker.mjs | 28 | environment-or-feature-gated | const pollMs = clampNumber(process.env.AUTOMATION_WORKER_POLL_MS, 150, 50, 10000); |
| scripts/automation-worker.mjs | 29 | environment-or-feature-gated | const idlePollMs = clampNumber(process.env.AUTOMATION_WORKER_IDLE_POLL_MS, 500, 100, 10000); |
| scripts/automation-worker.mjs | 32 | environment-or-feature-gated | process.env.AUTOMATION_WORKER_MODE = "true"; |
| scripts/seed-thinkbig-demo.js | 130 | environment-or-feature-gated | const email = readString(args.email, process.env.THINKBIG_DEMO_EMAIL) \|\| DEFAULT_EMAIL; |
| scripts/seed-thinkbig-demo.js | 132 | environment-or-feature-gated | readString(args["login-id"], process.env.THINKBIG_DEMO_LOGIN_ID) \|\| |
| scripts/seed-thinkbig-demo.js | 135 | environment-or-feature-gated | readString(args.password, process.env.THINKBIG_DEMO_PASSWORD) \|\| null; |
| scripts/seed-thinkbig-demo.js | 139 | environment-or-feature-gated | readString(args["workspace-name"], process.env.THINKBIG_DEMO_WORKSPACE_NAME) \|\| |
| scripts/seed-thinkbig-demo.js | 142 | environment-or-feature-gated | readString(args["workspace-slug"], process.env.THINKBIG_DEMO_WORKSPACE_SLUG) \|\| |
| scripts/seed-thinkbig-demo.js | 146 | environment-or-feature-gated | readString(args.provider, process.env.THINKBIG_DEMO_LLM_PROVIDER) \|\| "GITHUB" |
| scripts/seed-thinkbig-demo.js | 149 | environment-or-feature-gated | readString(args.model, process.env.THINKBIG_DEMO_LLM_MODEL) \|\| |
| scripts/seed-thinkbig-demo.js | 152 | environment-or-feature-gated | readString(args["api-key"], process.env.THINKBIG_DEMO_LLM_API_KEY) \|\| |
| scripts/seed-thinkbig-demo.js | 156 | environment-or-feature-gated | readString(args["whatsapp-access-token"], process.env.THINKBIG_DEMO_WHATSAPP_ACCESS_TOKEN) && |
| scripts/seed-thinkbig-demo.js | 157 | environment-or-feature-gated | readString(args["whatsapp-phone-number-id"], process.env.THINKBIG_DEMO_WHATSAPP_PHONE_NUMBER_ID) && |
| scripts/seed-thinkbig-demo.js | 158 | environment-or-feature-gated | readString(args["whatsapp-business-account-id"], process.env.THINKBIG_DEMO_WHATSAPP_BUSINESS_ACCOUNT_ID) && |
| scripts/seed-thinkbig-demo.js | 159 | environment-or-feature-gated | readString(args["whatsapp-verify-token"], process.env.THINKBIG_DEMO_WHATSAPP_VERIFY_TOKEN) |
| scripts/seed-thinkbig-demo.js | 163 | environment-or-feature-gated | readBoolean(process.env.THINKBIG_DEMO_ACTIVATE_SEQUENCE, false) |
| scripts/seed-thinkbig-demo.js | 377 | environment-or-feature-gated | const vapiApiKey = readString(undefined, process.env.THINKBIG_DEMO_VAPI_API_KEY); |
| scripts/seed-thinkbig-demo.js | 416 | environment-or-feature-gated | process.env.THINKBIG_DEMO_WHATSAPP_ACCESS_TOKEN |
| scripts/seed-thinkbig-demo.js | 420 | environment-or-feature-gated | process.env.THINKBIG_DEMO_WHATSAPP_PHONE_NUMBER_ID |
| scripts/seed-thinkbig-demo.js | 424 | environment-or-feature-gated | process.env.THINKBIG_DEMO_WHATSAPP_BUSINESS_ACCOUNT_ID |
| scripts/seed-thinkbig-demo.js | 428 | environment-or-feature-gated | process.env.THINKBIG_DEMO_WHATSAPP_VERIFY_TOKEN |
| scripts/seed-thinkbig-demo.js | 441 | environment-or-feature-gated | readString(args["whatsapp-display-phone"], process.env.THINKBIG_DEMO_WHATSAPP_DISPLAY_PHONE) \|\| |
| scripts/seed-thinkbig-demo.js | 452 | environment-or-feature-gated | readString(args["whatsapp-display-phone"], process.env.THINKBIG_DEMO_WHATSAPP_DISPLAY_PHONE) \|\| |
| scripts/seed-thinkbig-demo.js | 970 | environment-or-feature-gated | if (!process.env.DATABASE_URL) { |
| scripts/test-pipelines.mjs | 20 | environment-or-feature-gated | ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS: "true", |
| scripts/test-pipelines.mjs | 21 | environment-or-feature-gated | ENABLE_PRODUCTION_ADVANCED_SIMULATOR: "false", |
| scripts/test-pipelines.mjs | 51 | environment-or-feature-gated | if (!process.env.DATABASE_URL) { |
| scripts/test-pipelines.mjs | 52 | environment-or-feature-gated | process.env.DATABASE_URL = DEFAULT_DATABASE_URL; |
| scripts/test-pipelines.mjs | 54 | environment-or-feature-gated | if (!process.env.DIRECT_URL) { |
| scripts/test-pipelines.mjs | 55 | environment-or-feature-gated | process.env.DIRECT_URL = process.env.DATABASE_URL; |
| scripts/test-pipelines.mjs | 59 | environment-or-feature-gated | assertSafeDatabaseUrl(process.env.DATABASE_URL); |
| scripts/test-pipelines.mjs | 111 | environment-or-feature-gated | DATABASE_URL: process.env.DATABASE_URL, |
| scripts/test-pipelines.mjs | 112 | environment-or-feature-gated | DIRECT_URL: process.env.DIRECT_URL, |
| scripts/test-pipelines.mjs | 443 | environment-or-feature-gated | databaseUrl: redactDatabaseUrl(process.env.DATABASE_URL), |
| scripts/test-pipelines.mjs | 525 | environment-or-feature-gated | DATABASE_URL: process.env.DATABASE_URL, |
| scripts/test-pipelines.mjs | 526 | environment-or-feature-gated | DIRECT_URL: process.env.DIRECT_URL, |
| scripts/test-pipelines.mjs | 529 | environment-or-feature-gated | AUTH_SECRET: process.env.AUTH_SECRET, |
| scripts/test-pipelines.mjs | 530 | environment-or-feature-gated | NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET, |
| scripts/test-pipelines.mjs | 531 | environment-or-feature-gated | CRON_SECRET: process.env.CRON_SECRET, |
| scripts/test-pipelines.mjs | 532 | environment-or-feature-gated | VAPI_SERVER_SECRET: process.env.VAPI_SERVER_SECRET, |
| scripts/test-pipelines.mjs | 533 | environment-or-feature-gated | ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS: "true", |
| scripts/test-pipelines.mjs | 658 | environment-or-feature-gated | const allowNonStandard = process.env.PIPELINE_TEST_ALLOW_NONSTANDARD_DB === "true"; |
| src/app/api/admin/system-health/route.ts | 75 | environment-or-feature-gated | const appUrl = normalizeOrigin(process.env.APP_URL); |
| src/app/api/admin/system-health/route.ts | 76 | environment-or-feature-gated | const nextAuthUrl = normalizeOrigin(process.env.NEXTAUTH_URL); |
| src/app/api/admin/system-health/route.ts | 81 | environment-or-feature-gated | hasValue(process.env.DATABASE_URL) ? "pass" : "fail", |
| src/app/api/admin/system-health/route.ts | 82 | environment-or-feature-gated | hasValue(process.env.DATABASE_URL) |
| src/app/api/admin/system-health/route.ts | 89 | environment-or-feature-gated | hasValue(process.env.DIRECT_URL) ? "pass" : "fail", |
| src/app/api/admin/system-health/route.ts | 90 | environment-or-feature-gated | hasValue(process.env.DIRECT_URL) |
| src/app/api/admin/system-health/route.ts | 97 | environment-or-feature-gated | hasValue(process.env.NEXTAUTH_SECRET) ? "pass" : "fail", |
| src/app/api/admin/system-health/route.ts | 98 | environment-or-feature-gated | hasValue(process.env.NEXTAUTH_SECRET) |
| src/app/api/admin/system-health/route.ts | 116 | environment-or-feature-gated | appUrl: process.env.APP_URL \|\| null, |
| src/app/api/admin/system-health/route.ts | 117 | environment-or-feature-gated | nextAuthUrl: process.env.NEXTAUTH_URL \|\| null, |
| src/app/api/admin/system-health/route.ts | 123 | environment-or-feature-gated | hasValue(process.env.CRON_SECRET) ? "pass" : "fail", |
| src/app/api/admin/system-health/route.ts | 124 | environment-or-feature-gated | hasValue(process.env.CRON_SECRET) |
| src/app/api/admin/system-health/route.ts | 240 | environment-or-feature-gated | hasValue(process.env.WHATSAPP_VERIFY_TOKEN) ? "pass" : "fail", |
| src/app/api/admin/system-health/route.ts | 241 | environment-or-feature-gated | hasValue(process.env.WHATSAPP_VERIFY_TOKEN) |
| src/app/api/admin/system-health/route.ts | 267 | environment-or-feature-gated | hasValue(process.env.VAPI_SERVER_SECRET) ? "pass" : "fail", |
| src/app/api/admin/system-health/route.ts | 268 | environment-or-feature-gated | hasValue(process.env.VAPI_SERVER_SECRET) |
| src/app/api/cron/sequences/route.ts | 55 | environment-or-feature-gated | process.env.NODE_ENV !== "production" |
| src/app/api/cron/sequences/route.ts | 60 | environment-or-feature-gated | if (secret !== process.env.CRON_SECRET) { |
| src/app/api/cron/sequences/route.ts | 69 | environment-or-feature-gated | process.env.SEQUENCE_CRON_BATCH_SIZE \|\| "25" |
| src/app/api/cron/sequences/route.ts | 73 | environment-or-feature-gated | process.env.WHATSAPP_TOKEN_RENEWAL_BATCH_SIZE \|\| "10" |
| src/app/api/cron/sequences/route.ts | 380 | deprecation-comment | // --- Legacy free-text sending --- |
| src/app/api/cron/sequences/route.ts | 797 | environment-or-feature-gated | if (bearerToken !== process.env.CRON_SECRET) { |
| src/app/api/integrations/github/device/poll/route.ts | 40 | environment-or-feature-gated | secure: process.env.NODE_ENV === "production", |
| src/app/api/integrations/github/device/poll/route.ts | 56 | environment-or-feature-gated | secure: process.env.NODE_ENV === "production", |
| src/app/api/integrations/github/device/start/route.ts | 69 | environment-or-feature-gated | secure: process.env.NODE_ENV === "production", |
| src/app/api/settings/route.ts | 52 | environment-or-feature-gated | process.env.APP_URL \|\| |
| src/app/api/settings/route.ts | 53 | environment-or-feature-gated | process.env.NEXTAUTH_URL \|\| |
| src/app/api/settings/route.ts | 639 | environment-or-feature-gated | serverSecret: process.env.VAPI_SERVER_SECRET, |
| src/app/api/settings/route.ts | 850 | environment-or-feature-gated | serverSecret: process.env.VAPI_SERVER_SECRET, |
| src/app/api/vapi/tools/finalize-call/route.ts | 30 | environment-or-feature-gated | const expectedSecret = process.env.VAPI_SERVER_SECRET; |
| src/app/api/webhooks/vapi/route.ts | 93 | environment-or-feature-gated | if (!verifyVapiRequest(getAuthHeader(req), process.env.VAPI_SERVER_SECRET)) { |
| src/app/api/webhooks/whatsapp/route.ts | 287 | environment-or-feature-gated | const appVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN; |
| src/lib/admin-user.ts | 10 | environment-or-feature-gated | process.env.ADMIN_LOGIN_ID \|\| |
| src/lib/admin-user.ts | 11 | environment-or-feature-gated | process.env.ADMIN_USER_ID \|\| |
| src/lib/admin-user.ts | 27 | environment-or-feature-gated | return (process.env.ADMIN_PASSWORD \|\| "").trim(); |
| src/lib/admin-user.ts | 31 | environment-or-feature-gated | const explicit = (process.env.ADMIN_EMAIL \|\| "").trim(); |
| src/lib/admin-user.ts | 40 | environment-or-feature-gated | return (process.env.ADMIN_DISPLAY_NAME \|\| "LeadFlow Admin").trim(); |
| src/lib/ai-calling.ts | 33 | environment-or-feature-gated | process.env.APP_URL \|\| |
| src/lib/ai-calling.ts | 34 | environment-or-feature-gated | process.env.NEXTAUTH_URL \|\| |
| src/lib/ai-calling.ts | 380 | environment-or-feature-gated | process.env.AI_CALLING_TOOL_SECRET, |
| src/lib/ai-calling.ts | 381 | environment-or-feature-gated | process.env.BOLNA_TOOL_SECRET, |
| src/lib/ai-calling.ts | 382 | environment-or-feature-gated | process.env.BOLNA_WEBHOOK_SECRET, |
| src/lib/ai-calling.ts | 383 | environment-or-feature-gated | process.env.VAPI_SERVER_SECRET, |
| src/lib/ai-calling.ts | 393 | environment-or-feature-gated | ? [process.env.BOLNA_WEBHOOK_SECRET, process.env.BOLNA_TOOL_SECRET] |
| src/lib/ai-calling.ts | 394 | environment-or-feature-gated | : [process.env.VAPI_SERVER_SECRET]; |
| src/lib/ai-calling.ts | 398 | environment-or-feature-gated | process.env.AI_CALLING_WEBHOOK_SECRET, |
| src/lib/ai-calling.ts | 399 | environment-or-feature-gated | process.env.AI_CALLING_TOOL_SECRET, |
| src/lib/ai-calling.ts | 413 | environment-or-feature-gated | process.env.NODE_ENV !== "production" && |
| src/lib/ai-calling.ts | 414 | environment-or-feature-gated | process.env.ALLOW_UNSIGNED_VAPI_WEBHOOKS === "true" |
| src/lib/ai/chat-agent.ts | 1088 | environment-or-feature-gated | process.env.GITHUB_COPILOT_TOOL_AGENT_TIMEOUT_MS \|\| |
| src/lib/ai/chat-agent.ts | 1089 | environment-or-feature-gated | process.env.TOOL_AGENT_GITHUB_TIMEOUT_MS; |
| src/lib/ai/priya-memory.ts | 56 | environment-or-feature-gated | process.env.PRIYA_MEMORY_SECRET \|\| |
| src/lib/ai/priya-memory.ts | 57 | environment-or-feature-gated | process.env.ADMIN_CREDENTIALS_SECRET \|\| |
| src/lib/ai/priya-memory.ts | 58 | environment-or-feature-gated | process.env.NEXTAUTH_SECRET \|\| |
| src/lib/automation/queue-kick.ts | 12 | environment-or-feature-gated | process.env.APP_URL \|\| process.env.NEXTAUTH_URL \|\| "http://localhost:3000"; |
| src/lib/automation/queue-kick.ts | 33 | environment-or-feature-gated | const cronSecret = process.env.CRON_SECRET!.trim(); |
| src/lib/automation/queue-kick.ts | 40 | environment-or-feature-gated | input?.timeoutMs ?? Number(process.env.AUTOMATION_KICK_TIMEOUT_MS \|\| "45000") |
| src/lib/business-asset-storage.ts | 12 | environment-or-feature-gated | if (process.env.LOCAL_STORAGE_ROOT) { |
| src/lib/business-asset-storage.ts | 13 | environment-or-feature-gated | return path.join(process.env.LOCAL_STORAGE_ROOT, "business-assets"); |
| src/lib/business-asset-storage.ts | 16 | environment-or-feature-gated | if (process.env.VERCEL) { |
| src/lib/business-asset-storage.ts | 63 | environment-or-feature-gated | if (!process.env.NEXT_PUBLIC_SUPABASE_URL \|\| !process.env.SUPABASE_SERVICE_ROLE_KEY) { |
| src/lib/business-assets.ts | 33 | environment-or-feature-gated | process.env.APP_URL \|\| |
| src/lib/business-assets.ts | 34 | environment-or-feature-gated | process.env.NEXTAUTH_URL \|\| |
| src/lib/business-assets.ts | 675 | environment-or-feature-gated | const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, ""); |
| src/lib/conversation-media.ts | 93 | environment-or-feature-gated | if (process.env.LOCAL_STORAGE_ROOT) { |
| src/lib/conversation-media.ts | 94 | environment-or-feature-gated | return path.join(process.env.LOCAL_STORAGE_ROOT, "conversation-media"); |
| src/lib/conversation-media.ts | 97 | environment-or-feature-gated | if (process.env.VERCEL) { |
| src/lib/conversation-media.ts | 106 | environment-or-feature-gated | process.env.APP_URL \|\| |
| src/lib/conversation-media.ts | 107 | environment-or-feature-gated | process.env.NEXTAUTH_URL \|\| |
| src/lib/conversation-media.ts | 114 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY |
| src/lib/db.ts | 14 | environment-or-feature-gated | log: process.env.NODE_ENV === "development" ? ["query"] : [], |
| src/lib/db.ts | 26 | environment-or-feature-gated | if (process.env.NODE_ENV !== "production") { |
| src/lib/github-models-auth.ts | 159 | environment-or-feature-gated | process.env.GITHUB_TOKEN_ENCRYPTION_SECRET \|\| |
| src/lib/github-models-auth.ts | 160 | environment-or-feature-gated | process.env.ADMIN_CREDENTIALS_SECRET \|\| |
| src/lib/github-models-auth.ts | 161 | environment-or-feature-gated | process.env.NEXTAUTH_SECRET; |
| src/lib/inngest/client.ts | 4 | environment-or-feature-gated | id: process.env.INNGEST_APP_ID?.trim() \|\| "leadflow-ai", |
| src/lib/inngest/client.ts | 5 | environment-or-feature-gated | eventKey: process.env.INNGEST_EVENT_KEY?.trim(), |
| src/lib/inngest/functions/automation.ts | 101 | environment-or-feature-gated | cron: process.env.INNGEST_AUTOMATION_SWEEP_CRON \|\| "* * * * *", |
| src/lib/knowledge-storage.ts | 12 | environment-or-feature-gated | if (process.env.LOCAL_STORAGE_ROOT) { |
| src/lib/knowledge-storage.ts | 13 | environment-or-feature-gated | return process.env.LOCAL_STORAGE_ROOT; |
| src/lib/knowledge-storage.ts | 16 | environment-or-feature-gated | if (process.env.VERCEL) { |
| src/lib/knowledge-storage.ts | 56 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY |
| src/lib/logging.ts | 37 | environment-or-feature-gated | const raw = (process.env.LOG_LEVEL \|\| "").toLowerCase(); |
| src/lib/logging.ts | 42 | environment-or-feature-gated | return process.env.NODE_ENV === "production" ? "info" : "debug"; |
| src/lib/logging.ts | 93 | environment-or-feature-gated | process.env.LOG_STACKS === "false" |
| src/lib/mock-mode.ts | 20 | environment-or-feature-gated | return process.env.NODE_ENV !== "production"; |
| src/lib/services/vapi-calls.ts | 246 | environment-or-feature-gated | serverSecret: process.env.VAPI_SERVER_SECRET, |
| src/lib/services/vapi-tool-handler.ts | 135 | environment-or-feature-gated | const expectedSecret = process.env.VAPI_SERVER_SECRET; |
| src/lib/storage-safety.ts | 2 | environment-or-feature-gated | return Boolean(process.env.VERCEL); |
| src/lib/storage-safety.ts | 7 | environment-or-feature-gated | process.env.REQUIRE_DURABLE_STORAGE === "true" \|\| |
| src/lib/storage-safety.ts | 8 | environment-or-feature-gated | (process.env.NODE_ENV === "production" && isHostedEphemeralRuntime()) |
| src/lib/supabase-storage.ts | 66 | environment-or-feature-gated | const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL; |
| src/lib/supabase-storage.ts | 67 | environment-or-feature-gated | const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY; |
| src/lib/supabase-storage.ts | 82 | environment-or-feature-gated | const cacheKey = `${process.env.NEXT_PUBLIC_SUPABASE_URL \|\| "unknown"}:${bucketName}`; |
| src/lib/test-simulator/auth.ts | 26 | environment-or-feature-gated | return process.env.NODE_ENV === "production"; |
| src/lib/test-simulator/auth.ts | 34 | environment-or-feature-gated | return process.env.ENABLE_PRODUCTION_ADVANCED_SIMULATOR === "true"; |
| src/lib/test-simulator/auth.ts | 40 | environment-or-feature-gated | process.env.ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS === "true" |
| src/lib/test-simulator/sequence-smoke.ts | 280 | environment-or-feature-gated | const cronSecret = process.env.CRON_SECRET \|\| "mock_cron_secret"; |
| src/lib/test-simulator/sequence-smoke.ts | 281 | environment-or-feature-gated | if (!process.env.CRON_SECRET) { |
| src/lib/test-simulator/sequence-smoke.ts | 282 | environment-or-feature-gated | process.env.CRON_SECRET = cronSecret; |
| src/lib/vapi.ts | 410 | environment-or-feature-gated | process.env.NODE_ENV !== "production" && |
| src/lib/vapi.ts | 411 | environment-or-feature-gated | process.env.ALLOW_UNSIGNED_VAPI_WEBHOOKS === "true" |
| src/lib/whatsapp-embedded.ts | 170 | environment-or-feature-gated | (process.env.APP_URL \|\| process.env.NEXTAUTH_URL \|\| "http://localhost:3000").replace(/\/$/, "") |
| src/lib/whatsapp-token-renewal.ts | 6 | environment-or-feature-gated | const META_GRAPH_VERSION = process.env.META_GRAPH_VERSION \|\| "v21.0"; |
| src/lib/whatsapp.ts | 347 | environment-or-feature-gated | const configured = Number(process.env.WHATSAPP_API_TIMEOUT_MS \|\| ""); |
| src/lib/workspace.ts | 14 | environment-or-feature-gated | secure: process.env.NODE_ENV === "production", |
| src/middleware.ts | 34 | environment-or-feature-gated | const configuredOrigin = process.env.APP_URL \|\| process.env.NEXTAUTH_URL; |
| src/middleware.ts | 87 | environment-or-feature-gated | const isDev = process.env.NODE_ENV !== "production"; |
| src/utils/supabase/client.ts | 3 | environment-or-feature-gated | const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL; |
| src/utils/supabase/client.ts | 5 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY \|\| |
| src/utils/supabase/client.ts | 6 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; |
| src/utils/supabase/middleware.ts | 4 | environment-or-feature-gated | const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL; |
| src/utils/supabase/middleware.ts | 6 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY \|\| |
| src/utils/supabase/middleware.ts | 7 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; |
| src/utils/supabase/server.ts | 4 | environment-or-feature-gated | const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL; |
| src/utils/supabase/server.ts | 6 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY \|\| |
| src/utils/supabase/server.ts | 7 | environment-or-feature-gated | process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; |


Evidence artifact: `artifacts/phase-3-conditionals.json`.
