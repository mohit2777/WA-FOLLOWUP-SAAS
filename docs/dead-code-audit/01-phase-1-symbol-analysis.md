# Phase 1 - Symbol-Level Dead Code Detection

Total code files parsed: 363
Total symbols extracted: 2935
Dead symbol candidates found: 11

Reference evidence is static lexical evidence from imports, identifiers, properties, re-exports, and string-keyed access. Dynamic/reflection evidence downgrades removal confidence.

## Dead Symbol Candidates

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

## Full Symbol Index

| File | Symbol | Type | Lines | Exported | Entry Point | Reference Count | Reference Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| eslint.config.mjs | __dirname | variable | 5-5 | no | framework/tooling configuration entrypoint | 1 | eslint.config.mjs:7 |
| eslint.config.mjs | compat | variable | 6-8 | no | framework/tooling configuration entrypoint | 1 | eslint.config.mjs:14 |
| eslint.config.mjs | config | variable | 10-15 | no | framework/tooling configuration entrypoint | 1 | eslint.config.mjs:17 |
| next.config.js | nextConfig | variable | 2-51 | no | framework/tooling configuration entrypoint | 1 | next.config.js:53 |
| scripts/automation-worker.mjs | baseUrl | variable | 19-22 | no | package script entrypoint | 3 | scripts/automation-worker.mjs:34, scripts/automation-worker.mjs:58, scripts/automation-worker.mjs:72 |
| scripts/automation-worker.mjs | cronSecret | variable | 23-23 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:39, scripts/automation-worker.mjs:75 |
| scripts/automation-worker.mjs | concurrency | variable | 26-26 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:60, scripts/automation-worker.mjs:81 |
| scripts/automation-worker.mjs | limit | variable | 27-27 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:59, scripts/automation-worker.mjs:80 |
| scripts/automation-worker.mjs | pollMs | variable | 28-28 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:61, scripts/automation-worker.mjs:123 |
| scripts/automation-worker.mjs | idlePollMs | variable | 29-29 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:62, scripts/automation-worker.mjs:123 |
| scripts/automation-worker.mjs | stopping | variable | 44-44 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:53, scripts/automation-worker.mjs:66 |
| scripts/automation-worker.mjs | activeRequests | variable | 45-45 | no | package script entrypoint | 6 | scripts/automation-worker.mjs:71, scripts/automation-worker.mjs:87, scripts/automation-worker.mjs:114, scripts/automation-worker.mjs:133, scripts/automation-worker.mjs:134, scripts/automation-worker.mjs:136 |
| scripts/automation-worker.mjs | totalProcessed | variable | 46-46 | no | package script entrypoint | 3 | scripts/automation-worker.mjs:101, scripts/automation-worker.mjs:106, scripts/automation-worker.mjs:143 |
| scripts/automation-worker.mjs | totalCycles | variable | 47-47 | no | package script entrypoint | 5 | scripts/automation-worker.mjs:68, scripts/automation-worker.mjs:97, scripts/automation-worker.mjs:107, scripts/automation-worker.mjs:118, scripts/automation-worker.mjs:142 |
| scripts/automation-worker.mjs | consecutiveIdleCycles | variable | 48-48 | no | package script entrypoint | 5 | scripts/automation-worker.mjs:99, scripts/automation-worker.mjs:102, scripts/automation-worker.mjs:111, scripts/automation-worker.mjs:115, scripts/automation-worker.mjs:123 |
| scripts/automation-worker.mjs | clampNumber | function | 146-150 | no | package script entrypoint | 4 | scripts/automation-worker.mjs:26, scripts/automation-worker.mjs:27, scripts/automation-worker.mjs:28, scripts/automation-worker.mjs:29 |
| scripts/automation-worker.mjs | sleep | function | 152-154 | no | package script entrypoint | 2 | scripts/automation-worker.mjs:128, scripts/automation-worker.mjs:137 |
| scripts/list-users.js | PrismaClient | variable | 1-1 | no |  | 1 | scripts/list-users.js:2 |
| scripts/list-users.js | p | variable | 2-2 | no |  | 2 | scripts/list-users.js:5, scripts/list-users.js:9 |
| scripts/list-users.js | main | function | 4-10 | no |  | 1 | scripts/list-users.js:12 |
| scripts/run-tests.js | spawnSync | variable | 1-1 | no |  | 1 | scripts/run-tests.js:7 |
| scripts/run-tests.js | os | variable | 2-2 | no |  | 1 | scripts/run-tests.js:21 |
| scripts/run-tests.js | path | variable | 3-3 | no |  | 1 | scripts/run-tests.js:6 |
| scripts/run-tests.js | command | variable | 5-5 | no |  | 1 | scripts/run-tests.js:7 |
| scripts/run-tests.js | script | variable | 6-6 | no |  | 1 | scripts/run-tests.js:7 |
| scripts/run-tests.js | result | variable | 7-10 | no |  | 6 | scripts/run-tests.js:12, scripts/run-tests.js:13, scripts/run-tests.js:17, scripts/run-tests.js:18, scripts/run-tests.js:21, scripts/run-tests.js:22 |
| scripts/seed-test.js | PrismaClient | variable | 1-1 | no |  | 1 | scripts/seed-test.js:2 |
| scripts/seed-test.js | p | variable | 2-2 | no |  | 7 | scripts/seed-test.js:6, scripts/seed-test.js:18, scripts/seed-test.js:20, scripts/seed-test.js:34, scripts/seed-test.js:49, scripts/seed-test.js:62, ... 1 more |
| scripts/seed-test.js | main | function | 4-79 | no |  | 1 | scripts/seed-test.js:81 |
| scripts/seed-thinkbig-demo.js | fs | variable | 3-3 | no | package script entrypoint | 6 | scripts/seed-thinkbig-demo.js:494, scripts/seed-thinkbig-demo.js:545, scripts/seed-thinkbig-demo.js:912, scripts/seed-thinkbig-demo.js:916, scripts/seed-thinkbig-demo.js:1043, scripts/seed-thinkbig-demo.js:1046 |
| scripts/seed-thinkbig-demo.js | path | variable | 4-4 | no | package script entrypoint | 19 | scripts/seed-thinkbig-demo.js:10, scripts/seed-thinkbig-demo.js:11, scripts/seed-thinkbig-demo.js:12, scripts/seed-thinkbig-demo.js:13, scripts/seed-thinkbig-demo.js:14, scripts/seed-thinkbig-demo.js:15, ... 13 more |
| scripts/seed-thinkbig-demo.js | crypto | variable | 5-5 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:1152 |
| scripts/seed-thinkbig-demo.js | bcrypt | variable | 7-7 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:250 |
| scripts/seed-thinkbig-demo.js | PrismaClient | variable | 8-8 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:115 |
| scripts/seed-thinkbig-demo.js | ROOT_DIR | variable | 10-10 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:11, scripts/seed-thinkbig-demo.js:911 |
| scripts/seed-thinkbig-demo.js | DEMO_DIR | variable | 11-11 | no | package script entrypoint | 6 | scripts/seed-thinkbig-demo.js:12, scripts/seed-thinkbig-demo.js:14, scripts/seed-thinkbig-demo.js:15, scripts/seed-thinkbig-demo.js:16, scripts/seed-thinkbig-demo.js:535, scripts/seed-thinkbig-demo.js:638 |
| scripts/seed-thinkbig-demo.js | KNOWLEDGE_DIR | variable | 12-12 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:13, scripts/seed-thinkbig-demo.js:488 |
| scripts/seed-thinkbig-demo.js | KNOWLEDGE_FILES_DIR | variable | 13-13 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:493 |
| scripts/seed-thinkbig-demo.js | ASSET_FILES_DIR | variable | 14-14 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:544 |
| scripts/seed-thinkbig-demo.js | PROMPTS_DIR | variable | 15-15 | no | package script entrypoint | 3 | scripts/seed-thinkbig-demo.js:337, scripts/seed-thinkbig-demo.js:340, scripts/seed-thinkbig-demo.js:375 |
| scripts/seed-thinkbig-demo.js | DATABASE_DIR | variable | 16-16 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:18 |
| scripts/seed-thinkbig-demo.js | DEFAULT_SEQUENCE_PATH | variable | 17-20 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:568 |
| scripts/seed-thinkbig-demo.js | CHUNK_SIZE | variable | 22-22 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:775 |
| scripts/seed-thinkbig-demo.js | CHUNK_OVERLAP | variable | 23-23 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:775 |
| scripts/seed-thinkbig-demo.js | DEFAULT_WORKSPACE_NAME | variable | 25-25 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:140 |
| scripts/seed-thinkbig-demo.js | DEFAULT_WORKSPACE_SLUG | variable | 26-26 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:143 |
| scripts/seed-thinkbig-demo.js | DEFAULT_EMAIL | variable | 27-27 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:130 |
| scripts/seed-thinkbig-demo.js | DEFAULT_LOGIN_ID | variable | 28-28 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:133 |
| scripts/seed-thinkbig-demo.js | DEFAULT_KNOWLEDGE_BASE_NAME | variable | 29-29 | no | package script entrypoint | 3 | scripts/seed-thinkbig-demo.js:466, scripts/seed-thinkbig-demo.js:472, scripts/seed-thinkbig-demo.js:477 |
| scripts/seed-thinkbig-demo.js | BUSINESS_DESCRIPTION | variable | 31-32 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:35, scripts/seed-thinkbig-demo.js:288 |
| scripts/seed-thinkbig-demo.js | BUSINESS_PROFILE | variable | 34-68 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:289 |
| scripts/seed-thinkbig-demo.js | AGENT_ARCHITECTURE | variable | 70-103 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:290 |
| scripts/seed-thinkbig-demo.js | bootstrapArgs | variable | 105-105 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:109, scripts/seed-thinkbig-demo.js:110 |
| scripts/seed-thinkbig-demo.js | prisma | variable | 115-115 | no | package script entrypoint | 24 | scripts/seed-thinkbig-demo.js:124, scripts/seed-thinkbig-demo.js:251, scripts/seed-thinkbig-demo.js:262, scripts/seed-thinkbig-demo.js:282, scripts/seed-thinkbig-demo.js:300, scripts/seed-thinkbig-demo.js:317, ... 18 more |
| scripts/seed-thinkbig-demo.js | main | function | 127-247 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:117 |
| scripts/seed-thinkbig-demo.js | upsertUser | function | 249-279 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:175 |
| scripts/seed-thinkbig-demo.js | upsertWorkspace | function | 281-314 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:182 |
| scripts/seed-thinkbig-demo.js | upsertMembership | function | 316-328 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:187 |
| scripts/seed-thinkbig-demo.js | upsertAIConfig | function | 330-371 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:188 |
| scripts/seed-thinkbig-demo.js | upsertVapiConfig | function | 373-411 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:194 |
| scripts/seed-thinkbig-demo.js | upsertWhatsAppConfig | function | 413-457 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:197 |
| scripts/seed-thinkbig-demo.js | seedKnowledgeBase | function | 459-531 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:200 |
| scripts/seed-thinkbig-demo.js | seedBusinessAssets | function | 533-565 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:203 |
| scripts/seed-thinkbig-demo.js | seedDefaultSequence | function | 567-635 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:204 |
| scripts/seed-thinkbig-demo.js | seedLeads | function | 637-714 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:207 |
| scripts/seed-thinkbig-demo.js | ensureDemoConversation | function | 716-754 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:704 |
| scripts/seed-thinkbig-demo.js | indexDocument | function | 756-805 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:515 |
| scripts/seed-thinkbig-demo.js | extractDocumentText | function | 807-816 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:496 |
| scripts/seed-thinkbig-demo.js | parseCsvFile | function | 818-832 | no | package script entrypoint | 3 | scripts/seed-thinkbig-demo.js:487, scripts/seed-thinkbig-demo.js:534, scripts/seed-thinkbig-demo.js:638 |
| scripts/seed-thinkbig-demo.js | parseCsv | function | 834-879 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:820 |
| scripts/seed-thinkbig-demo.js | parseArgs | function | 881-908 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:105, scripts/seed-thinkbig-demo.js:128 |
| scripts/seed-thinkbig-demo.js | loadEnvFile | function | 910-938 | no | package script entrypoint | 3 | scripts/seed-thinkbig-demo.js:107, scripts/seed-thinkbig-demo.js:108, scripts/seed-thinkbig-demo.js:110 |
| scripts/seed-thinkbig-demo.js | readString | function | 940-947 | no | package script entrypoint | 21 | scripts/seed-thinkbig-demo.js:130, scripts/seed-thinkbig-demo.js:132, scripts/seed-thinkbig-demo.js:135, scripts/seed-thinkbig-demo.js:139, scripts/seed-thinkbig-demo.js:142, scripts/seed-thinkbig-demo.js:146, ... 15 more |
| scripts/seed-thinkbig-demo.js | readBoolean | function | 949-967 | no | package script entrypoint | 4 | scripts/seed-thinkbig-demo.js:129, scripts/seed-thinkbig-demo.js:137, scripts/seed-thinkbig-demo.js:161, scripts/seed-thinkbig-demo.js:163 |
| scripts/seed-thinkbig-demo.js | assertDatabaseUrlPresent | function | 969-975 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:166 |
| scripts/seed-thinkbig-demo.js | normalizeChatProvider | function | 977-987 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:145 |
| scripts/seed-thinkbig-demo.js | normalizeDocumentSource | function | 989-995 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:495 |
| scripts/seed-thinkbig-demo.js | toDbSequenceNodeType | function | 997-1022 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:625 |
| scripts/seed-thinkbig-demo.js | defaultChatModel | function | 1024-1031 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:150 |
| scripts/seed-thinkbig-demo.js | inferMimeType | function | 1033-1040 | no | package script entrypoint | 3 | scripts/seed-thinkbig-demo.js:510, scripts/seed-thinkbig-demo.js:522, scripts/seed-thinkbig-demo.js:557 |
| scripts/seed-thinkbig-demo.js | readRequiredFile | function | 1042-1047 | no | package script entrypoint | 5 | scripts/seed-thinkbig-demo.js:336, scripts/seed-thinkbig-demo.js:339, scripts/seed-thinkbig-demo.js:374, scripts/seed-thinkbig-demo.js:568, scripts/seed-thinkbig-demo.js:819 |
| scripts/seed-thinkbig-demo.js | splitTags | function | 1049-1054 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:558 |
| scripts/seed-thinkbig-demo.js | normalizePhone | function | 1056-1058 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:645, scripts/seed-thinkbig-demo.js:650 |
| scripts/seed-thinkbig-demo.js | leadStatusFor | function | 1060-1065 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:653, scripts/seed-thinkbig-demo.js:667 |
| scripts/seed-thinkbig-demo.js | leadScoreFor | function | 1067-1074 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:654, scripts/seed-thinkbig-demo.js:668 |
| scripts/seed-thinkbig-demo.js | leadMetadata | function | 1076-1087 | no | package script entrypoint | 4 | scripts/seed-thinkbig-demo.js:662, scripts/seed-thinkbig-demo.js:676, scripts/seed-thinkbig-demo.js:690, scripts/seed-thinkbig-demo.js:699 |
| scripts/seed-thinkbig-demo.js | nextBestActionFor | function | 1089-1097 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:688, scripts/seed-thinkbig-demo.js:697 |
| scripts/seed-thinkbig-demo.js | openQuestionsFor | function | 1099-1104 | no | package script entrypoint | 2 | scripts/seed-thinkbig-demo.js:691, scripts/seed-thinkbig-demo.js:700 |
| scripts/seed-thinkbig-demo.js | starterMessageFor | function | 1106-1114 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:708 |
| scripts/seed-thinkbig-demo.js | normalizeText | function | 1116-1123 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:774 |
| scripts/seed-thinkbig-demo.js | splitIntoChunks | function | 1125-1149 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:775 |
| scripts/seed-thinkbig-demo.js | generatePassword | function | 1151-1153 | no | package script entrypoint | 1 | scripts/seed-thinkbig-demo.js:136 |
| scripts/seed-thinkbig-demo.js | isPlainObject | function | 1155-1157 | no | package script entrypoint | 3 | scripts/seed-thinkbig-demo.js:287, scripts/seed-thinkbig-demo.js:626, scripts/seed-thinkbig-demo.js:627 |
| scripts/set-super-admin.js | PrismaClient | variable | 1-1 | no |  | 1 | scripts/set-super-admin.js:2 |
| scripts/set-super-admin.js | p | variable | 2-2 | no |  | 2 | scripts/set-super-admin.js:5, scripts/set-super-admin.js:11 |
| scripts/set-super-admin.js | main | function | 4-12 | no |  | 1 | scripts/set-super-admin.js:14 |
| scripts/simulate-demo.ts | BASE_URL | variable | 25-25 | no |  | 2 | scripts/simulate-demo.ts:26, scripts/simulate-demo.ts:76 |
| scripts/simulate-demo.ts | API_URL | variable | 26-26 | no |  | 1 | scripts/simulate-demo.ts:42 |
| scripts/simulate-demo.ts | getArg | function | 29-34 | no |  | 8 | scripts/simulate-demo.ts:25, scripts/simulate-demo.ts:66, scripts/simulate-demo.ts:81, scripts/simulate-demo.ts:87, scripts/simulate-demo.ts:88, scripts/simulate-demo.ts:97, ... 2 more |
| scripts/simulate-demo.ts | hasFlag | function | 36-38 | no |  | 3 | scripts/simulate-demo.ts:96, scripts/simulate-demo.ts:108, scripts/simulate-demo.ts:114 |
| scripts/simulate-demo.ts | simulate | function | 41-53 | no |  | 5 | scripts/simulate-demo.ts:84, scripts/simulate-demo.ts:99, scripts/simulate-demo.ts:121, scripts/simulate-demo.ts:133, scripts/simulate-demo.ts:176 |
| scripts/simulate-demo.ts | printJSON | function | 55-58 | no |  | 3 | scripts/simulate-demo.ts:91, scripts/simulate-demo.ts:103, scripts/simulate-demo.ts:122 |
| scripts/simulate-demo.ts | printSep | function | 60-62 | no |  | 1 | scripts/simulate-demo.ts:78 |
| scripts/simulate-demo.ts | main | function | 65-129 | no |  | 1 | scripts/simulate-demo.ts:202 |
| scripts/simulate-demo.ts | runConversation | function | 131-160 | no |  | 2 | scripts/simulate-demo.ts:116, scripts/simulate-demo.ts:128 |
| scripts/simulate-demo.ts | runCallLifecycle | function | 162-196 | no |  | 2 | scripts/simulate-demo.ts:109, scripts/simulate-demo.ts:118 |
| scripts/simulate-demo.ts | sleep | function | 198-200 | no |  | 3 | scripts/simulate-demo.ts:117, scripts/simulate-demo.ts:119, scripts/simulate-demo.ts:192 |
| scripts/test-pipelines.mjs | __filename | variable | 8-8 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:9 |
| scripts/test-pipelines.mjs | __dirname | variable | 9-9 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:10 |
| scripts/test-pipelines.mjs | repoRoot | variable | 10-10 | no | package script entrypoint | 5 | scripts/test-pipelines.mjs:39, scripts/test-pipelines.mjs:42, scripts/test-pipelines.mjs:121, scripts/test-pipelines.mjs:537, scripts/test-pipelines.mjs:617 |
| scripts/test-pipelines.mjs | DEFAULT_PORT | variable | 12-12 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:31, scripts/test-pipelines.mjs:779 |
| scripts/test-pipelines.mjs | DEFAULT_DATABASE_URL | variable | 13-14 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:52, scripts/test-pipelines.mjs:787 |
| scripts/test-pipelines.mjs | DEFAULT_ENV | variable | 15-23 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:45 |
| scripts/test-pipelines.mjs | args | variable | 25-25 | no | package script entrypoint | 11 | scripts/test-pipelines.mjs:26, scripts/test-pipelines.mjs:31, scripts/test-pipelines.mjs:32, scripts/test-pipelines.mjs:33, scripts/test-pipelines.mjs:34, scripts/test-pipelines.mjs:35, ... 5 more |
| scripts/test-pipelines.mjs | port | variable | 31-31 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:32, scripts/test-pipelines.mjs:536 |
| scripts/test-pipelines.mjs | baseUrl | variable | 32-32 | no | package script entrypoint | 7 | scripts/test-pipelines.mjs:80, scripts/test-pipelines.mjs:444, scripts/test-pipelines.mjs:502, scripts/test-pipelines.mjs:527, scripts/test-pipelines.mjs:528, scripts/test-pipelines.mjs:730, ... 1 more |
| scripts/test-pipelines.mjs | shouldStartServer | variable | 33-33 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:78 |
| scripts/test-pipelines.mjs | shouldStartDb | variable | 34-34 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:61 |
| scripts/test-pipelines.mjs | shouldResetDb | variable | 35-35 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:106 |
| scripts/test-pipelines.mjs | envFile | variable | 36-36 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:41, scripts/test-pipelines.mjs:42 |
| scripts/test-pipelines.mjs | resultFile | variable | 37-39 | no | package script entrypoint | 3 | scripts/test-pipelines.mjs:84, scripts/test-pipelines.mjs:85, scripts/test-pipelines.mjs:86 |
| scripts/test-pipelines.mjs | main | function | 58-96 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:810 |
| scripts/test-pipelines.mjs | syncDatabaseSchema | function | 98-114 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:73 |
| scripts/test-pipelines.mjs | assertDockerDaemonReady | function | 116-140 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:62 |
| scripts/test-pipelines.mjs | seedWorkspace | function | 142-194 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:74 |
| scripts/test-pipelines.mjs | seedMockRuntimeConfig | function | 196-255 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:188 |
| scripts/test-pipelines.mjs | runPipelines | function | 257-450 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:83 |
| scripts/test-pipelines.mjs | runCheck | function | 452-474 | no | package script entrypoint | 8 | scripts/test-pipelines.mjs:260, scripts/test-pipelines.mjs:276, scripts/test-pipelines.mjs:303, scripts/test-pipelines.mjs:330, scripts/test-pipelines.mjs:363, scripts/test-pipelines.mjs:394, ... 2 more |
| scripts/test-pipelines.mjs | inspectLead | function | 476-484 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:289, scripts/test-pipelines.mjs:315 |
| scripts/test-pipelines.mjs | summarizeLeadInspection | function | 486-499 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:300, scripts/test-pipelines.mjs:327 |
| scripts/test-pipelines.mjs | postSimulation | function | 501-519 | no | package script entrypoint | 9 | scripts/test-pipelines.mjs:261, scripts/test-pipelines.mjs:277, scripts/test-pipelines.mjs:304, scripts/test-pipelines.mjs:331, scripts/test-pipelines.mjs:364, scripts/test-pipelines.mjs:395, ... 3 more |
| scripts/test-pipelines.mjs | startNextServer | function | 521-563 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:79 |
| scripts/test-pipelines.mjs | waitForDatabase | function | 565-588 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:72 |
| scripts/test-pipelines.mjs | waitForHttp | function | 590-612 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:80 |
| scripts/test-pipelines.mjs | runCommand | function | 614-631 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:63, scripts/test-pipelines.mjs:110 |
| scripts/test-pipelines.mjs | assert | function | 633-640 | no | package script entrypoint | 34 | scripts/test-pipelines.mjs:265, scripts/test-pipelines.mjs:266, scripts/test-pipelines.mjs:267, scripts/test-pipelines.mjs:284, scripts/test-pipelines.mjs:285, scripts/test-pipelines.mjs:286, ... 28 more |
| scripts/test-pipelines.mjs | assertSafeDatabaseUrl | function | 642-679 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:59 |
| scripts/test-pipelines.mjs | loadEnvFile | function | 681-706 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:42 |
| scripts/test-pipelines.mjs | redactDatabaseUrl | function | 708-718 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:443, scripts/test-pipelines.mjs:676 |
| scripts/test-pipelines.mjs | normalizeBaseUrl | function | 720-722 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:32 |
| scripts/test-pipelines.mjs | printSummary | function | 724-743 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:86 |
| scripts/test-pipelines.mjs | stopProcess | function | 745-754 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:93 |
| scripts/test-pipelines.mjs | commandName | function | 756-762 | no | package script entrypoint | 5 | scripts/test-pipelines.mjs:63, scripts/test-pipelines.mjs:110, scripts/test-pipelines.mjs:118, scripts/test-pipelines.mjs:536, scripts/test-pipelines.mjs:540 |
| scripts/test-pipelines.mjs | needsShell | function | 764-766 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:540, scripts/test-pipelines.mjs:620 |
| scripts/test-pipelines.mjs | printHelp | function | 768-789 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:27 |
| scripts/test-pipelines.mjs | parseArgs | function | 791-804 | no | package script entrypoint | 1 | scripts/test-pipelines.mjs:25 |
| scripts/test-pipelines.mjs | sleep | function | 806-808 | no | package script entrypoint | 2 | scripts/test-pipelines.mjs:579, scripts/test-pipelines.mjs:604 |
| src/app/(admin)/admin/AdminShell.tsx | adminNavItems | variable | 21-25 | no |  | 3 | src/app/(admin)/admin/AdminShell.tsx:42, src/app/(admin)/admin/AdminShell.tsx:46, src/app/(admin)/admin/AdminShell.tsx:124 |
| src/app/(admin)/admin/AdminShell.tsx | AdminShell | function | 27-230 | yes |  | 1 | src/app/(admin)/admin/layout.tsx:45 |
| src/app/(admin)/admin/customers/[id]/page.tsx | CustomerDetail | interface | 20-52 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/customers/[id]/page.tsx:59 |
| src/app/(admin)/admin/customers/[id]/page.tsx | Tab | type | 54-54 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/customers/[id]/page.tsx:63, src/app/(admin)/admin/customers/[id]/page.tsx:290 |
| src/app/(admin)/admin/customers/[id]/page.tsx | CustomerDetailPage | function | 56-412 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(admin)/admin/customers/[id]/page.tsx | StatCard | function | 413-431 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(admin)/admin/customers/[id]/page.tsx:267, src/app/(admin)/admin/customers/[id]/page.tsx:268, src/app/(admin)/admin/customers/[id]/page.tsx:269, src/app/(admin)/admin/customers/[id]/page.tsx:270, src/app/(admin)/admin/customers/[id]/page.tsx:271 |
| src/app/(admin)/admin/customers/[id]/page.tsx | OverviewCard | function | 433-446 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/customers/[id]/page.tsx:305, src/app/(admin)/admin/customers/[id]/page.tsx:324, src/app/(admin)/admin/customers/[id]/page.tsx:326, src/app/(admin)/admin/customers/[id]/page.tsx:355 |
| src/app/(admin)/admin/customers/[id]/page.tsx | Row | function | 448-455 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/customers/[id]/page.tsx:327, src/app/(admin)/admin/customers/[id]/page.tsx:328, src/app/(admin)/admin/customers/[id]/page.tsx:332, src/app/(admin)/admin/customers/[id]/page.tsx:336 |
| src/app/(admin)/admin/customers/[id]/page.tsx | SectionTitle | function | 457-470 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/customers/[id]/page.tsx:368, src/app/(admin)/admin/customers/[id]/page.tsx:395 |
| src/app/(admin)/admin/customers/[id]/page.tsx | Field | function | 472-491 | no | Next.js app route/page/layout entrypoint | 10 | src/app/(admin)/admin/customers/[id]/page.tsx:307, src/app/(admin)/admin/customers/[id]/page.tsx:370, src/app/(admin)/admin/customers/[id]/page.tsx:371, src/app/(admin)/admin/customers/[id]/page.tsx:372, src/app/(admin)/admin/customers/[id]/page.tsx:373, src/app/(admin)/admin/customers/[id]/page.tsx:374, ... 4 more |
| src/app/(admin)/admin/customers/[id]/page.tsx | TextArea | function | 493-515 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(admin)/admin/customers/[id]/page.tsx:314, src/app/(admin)/admin/customers/[id]/page.tsx:401, src/app/(admin)/admin/customers/[id]/page.tsx:402 |
| src/app/(admin)/admin/customers/[id]/page.tsx | Toggle | function | 517-536 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/customers/[id]/page.tsx:377 |
| src/app/(admin)/admin/customers/[id]/page.tsx | SaveButton | function | 538-555 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(admin)/admin/customers/[id]/page.tsx:322, src/app/(admin)/admin/customers/[id]/page.tsx:382, src/app/(admin)/admin/customers/[id]/page.tsx:403 |
| src/app/(admin)/admin/customers/page.tsx | Customer | interface | 21-33 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/customers/page.tsx:37, src/app/(admin)/admin/customers/page.tsx:133 |
| src/app/(admin)/admin/customers/page.tsx | CustomersPage | function | 35-416 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(admin)/admin/customers/page.tsx | SummaryCard | function | 418-463 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(admin)/admin/customers/page.tsx:212, src/app/(admin)/admin/customers/page.tsx:218, src/app/(admin)/admin/customers/page.tsx:224 |
| src/app/(admin)/admin/customers/page.tsx | MetricPill | function | 465-478 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(admin)/admin/customers/page.tsx:292, src/app/(admin)/admin/customers/page.tsx:293, src/app/(admin)/admin/customers/page.tsx:297 |
| src/app/(admin)/admin/expenditure/page.tsx | WorkspaceExpenditure | interface | 13-24 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/expenditure/page.tsx:44 |
| src/app/(admin)/admin/expenditure/page.tsx | Expenditure | interface | 26-51 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/expenditure/page.tsx:54 |
| src/app/(admin)/admin/expenditure/page.tsx | ExpenditurePage | function | 53-299 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(admin)/admin/layout.tsx | AdminLayout | function | 9-46 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(admin)/admin/loading.tsx | AdminLoading | function | 1-7 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(admin)/admin/overview/page.tsx | Metrics | interface | 29-41 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/overview/page.tsx:70, src/app/(admin)/admin/overview/page.tsx:818 |
| src/app/(admin)/admin/overview/page.tsx | Expenditure | interface | 43-61 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:71 |
| src/app/(admin)/admin/overview/page.tsx | LoadState | type | 63-63 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/overview/page.tsx:72, src/app/(admin)/admin/overview/page.tsx:78 |
| src/app/(admin)/admin/overview/page.tsx | AttentionTone | type | 64-64 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/overview/page.tsx:624, src/app/(admin)/admin/overview/page.tsx:828 |
| src/app/(admin)/admin/overview/page.tsx | StatTone | type | 65-65 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(admin)/admin/overview/page.tsx:479, src/app/(admin)/admin/overview/page.tsx:729, src/app/(admin)/admin/overview/page.tsx:941 |
| src/app/(admin)/admin/overview/page.tsx | REFRESH_SHIMMER_MS | variable | 67-67 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:110 |
| src/app/(admin)/admin/overview/page.tsx | AdminOverviewPage | function | 69-400 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(admin)/admin/overview/page.tsx | PageHeader | function | 402-460 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:190 |
| src/app/(admin)/admin/overview/page.tsx | StatCard | function | 462-531 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/overview/page.tsx:197, src/app/(admin)/admin/overview/page.tsx:209, src/app/(admin)/admin/overview/page.tsx:221, src/app/(admin)/admin/overview/page.tsx:233 |
| src/app/(admin)/admin/overview/page.tsx | Panel | function | 533-558 | no | Next.js app route/page/layout entrypoint | 8 | src/app/(admin)/admin/overview/page.tsx:248, src/app/(admin)/admin/overview/page.tsx:292, src/app/(admin)/admin/overview/page.tsx:294, src/app/(admin)/admin/overview/page.tsx:304, src/app/(admin)/admin/overview/page.tsx:308, src/app/(admin)/admin/overview/page.tsx:352, ... 2 more |
| src/app/(admin)/admin/overview/page.tsx | PanelLink | function | 560-567 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/overview/page.tsx:252, src/app/(admin)/admin/overview/page.tsx:312 |
| src/app/(admin)/admin/overview/page.tsx | CoverageRow | function | 569-610 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/overview/page.tsx:255, src/app/(admin)/admin/overview/page.tsx:265, src/app/(admin)/admin/overview/page.tsx:275, src/app/(admin)/admin/overview/page.tsx:283 |
| src/app/(admin)/admin/overview/page.tsx | AttentionItem | function | 612-655 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:297 |
| src/app/(admin)/admin/overview/page.tsx | CompactStat | function | 657-703 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/overview/page.tsx:315, src/app/(admin)/admin/overview/page.tsx:324, src/app/(admin)/admin/overview/page.tsx:333, src/app/(admin)/admin/overview/page.tsx:342 |
| src/app/(admin)/admin/overview/page.tsx | CostLine | function | 705-712 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(admin)/admin/overview/page.tsx:372, src/app/(admin)/admin/overview/page.tsx:376, src/app/(admin)/admin/overview/page.tsx:380 |
| src/app/(admin)/admin/overview/page.tsx | MiniCost | function | 714-721 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(admin)/admin/overview/page.tsx:385, src/app/(admin)/admin/overview/page.tsx:389 |
| src/app/(admin)/admin/overview/page.tsx | Sparkline | function | 723-744 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:522 |
| src/app/(admin)/admin/overview/page.tsx | CountUpNumber | function | 746-788 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/overview/page.tsx:359, src/app/(admin)/admin/overview/page.tsx:509, src/app/(admin)/admin/overview/page.tsx:601, src/app/(admin)/admin/overview/page.tsx:691 |
| src/app/(admin)/admin/overview/page.tsx | AdminOverviewSkeleton | function | 790-816 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:151 |
| src/app/(admin)/admin/overview/page.tsx | buildAttentionItems | function | 818-896 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:148 |
| src/app/(admin)/admin/overview/page.tsx | coverage | function | 898-904 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/overview/page.tsx:182, src/app/(admin)/admin/overview/page.tsx:183, src/app/(admin)/admin/overview/page.tsx:184, src/app/(admin)/admin/overview/page.tsx:185 |
| src/app/(admin)/admin/overview/page.tsx | progressClass | function | 906-911 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:596 |
| src/app/(admin)/admin/overview/page.tsx | progressStyle | function | 913-918 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:597 |
| src/app/(admin)/admin/overview/page.tsx | delayStyle | function | 920-922 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(admin)/admin/overview/page.tsx:495, src/app/(admin)/admin/overview/page.tsx:547, src/app/(admin)/admin/overview/page.tsx:638, src/app/(admin)/admin/overview/page.tsx:800 |
| src/app/(admin)/admin/overview/page.tsx | buildSparklinePoints | function | 924-939 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:732 |
| src/app/(admin)/admin/overview/page.tsx | toneColor | function | 941-946 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:739 |
| src/app/(admin)/admin/overview/page.tsx | formatLastRefreshed | function | 948-963 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:186 |
| src/app/(admin)/admin/overview/page.tsx | formatCount | function | 965-967 | no | Next.js app route/page/layout entrypoint | 18 | src/app/(admin)/admin/overview/page.tsx:200, src/app/(admin)/admin/overview/page.tsx:201, src/app/(admin)/admin/overview/page.tsx:212, src/app/(admin)/admin/overview/page.tsx:213, src/app/(admin)/admin/overview/page.tsx:224, src/app/(admin)/admin/overview/page.tsx:225, ... 12 more |
| src/app/(admin)/admin/overview/page.tsx | formatCurrency | function | 969-976 | no | Next.js app route/page/layout entrypoint | 7 | src/app/(admin)/admin/overview/page.tsx:236, src/app/(admin)/admin/overview/page.tsx:361, src/app/(admin)/admin/overview/page.tsx:374, src/app/(admin)/admin/overview/page.tsx:378, src/app/(admin)/admin/overview/page.tsx:382, src/app/(admin)/admin/overview/page.tsx:387, ... 1 more |
| src/app/(admin)/admin/overview/page.tsx | wait | function | 978-980 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:112 |
| src/app/(admin)/admin/overview/page.tsx | easeOutCubic | function | 982-984 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:773 |
| src/app/(admin)/admin/overview/page.tsx | prefersReducedMotion | function | 986-991 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(admin)/admin/overview/page.tsx:759 |
| src/app/(admin)/admin/overview/page.tsx | joinClasses | function | 993-995 | no | Next.js app route/page/layout entrypoint | 8 | src/app/(admin)/admin/overview/page.tsx:441, src/app/(admin)/admin/overview/page.tsx:489, src/app/(admin)/admin/overview/page.tsx:503, src/app/(admin)/admin/overview/page.tsx:524, src/app/(admin)/admin/overview/page.tsx:596, src/app/(admin)/admin/overview/page.tsx:641, ... 2 more |
| src/app/(admin)/admin/page.tsx | AdminLoginPage | function | 7-34 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(auth)/invite/[token]/page.tsx | InviteDetails | interface | 9-14 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(auth)/invite/[token]/page.tsx:22 |
| src/app/(auth)/invite/[token]/page.tsx | InviteAcceptPage | function | 16-192 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(auth)/verify-email/page.tsx | VerifyEmailContent | function | 8-149 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(auth)/verify-email/page.tsx:154 |
| src/app/(auth)/verify-email/page.tsx | VerifyEmailPage | function | 151-157 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/admin/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/admin/page.tsx | AuditEntry | interface | 14-23 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/admin/page.tsx:34 |
| src/app/(dashboard)/dashboard/admin/page.tsx | Member | interface | 25-30 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/admin/page.tsx:33 |
| src/app/(dashboard)/dashboard/admin/page.tsx | AdminPage | function | 32-267 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/agents/[agentId]/page.tsx | AgentDetailsPage | function | 9-25 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/agents/page.tsx | AgentsIndexPage | function | 6-92 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/agents/page.tsx | SummaryTile | function | 94-112 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/agents/page.tsx:28, src/app/(dashboard)/dashboard/agents/page.tsx:33, src/app/(dashboard)/dashboard/agents/page.tsx:38 |
| src/app/(dashboard)/dashboard/ai-traces/[traceId]/page.tsx | AiTraceDetailsPage | function | 3-11 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/ai-traces/page.tsx | AiTracesPage | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/analytics/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/analytics/page.tsx | AnalyticsData | interface | 20-57 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/analytics/page.tsx:60 |
| src/app/(dashboard)/dashboard/analytics/page.tsx | AnalyticsPage | function | 59-324 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/api-keys/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/api-keys/page.tsx | ApiKeyItem | interface | 16-24 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/api-keys/page.tsx:27 |
| src/app/(dashboard)/dashboard/api-keys/page.tsx | ApiKeysPage | function | 26-287 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/assets/page.tsx | BusinessAsset | type | 20-40 | no | Next.js app route/page/layout entrypoint | 9 | src/app/(dashboard)/dashboard/assets/page.tsx:46, src/app/(dashboard)/dashboard/assets/page.tsx:57, src/app/(dashboard)/dashboard/assets/page.tsx:64, src/app/(dashboard)/dashboard/assets/page.tsx:78, src/app/(dashboard)/dashboard/assets/page.tsx:124, src/app/(dashboard)/dashboard/assets/page.tsx:186, ... 3 more |
| src/app/(dashboard)/dashboard/assets/page.tsx | AssetSearchResult | type | 42-47 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/assets/page.tsx:70, src/app/(dashboard)/dashboard/assets/page.tsx:146 |
| src/app/(dashboard)/dashboard/assets/page.tsx | initialForm | variable | 49-54 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/assets/page.tsx:62, src/app/(dashboard)/dashboard/assets/page.tsx:65, src/app/(dashboard)/dashboard/assets/page.tsx:127 |
| src/app/(dashboard)/dashboard/assets/page.tsx | AssetsPage | function | 56-361 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/assets/page.tsx | AssetCard | function | 363-423 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/assets/page.tsx:283, src/app/(dashboard)/dashboard/assets/page.tsx:327 |
| src/app/(dashboard)/dashboard/assets/page.tsx | FilePicker | function | 425-454 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/assets/page.tsx:301, src/app/(dashboard)/dashboard/assets/page.tsx:347 |
| src/app/(dashboard)/dashboard/assets/page.tsx | Field | function | 456-478 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/assets/page.tsx:296, src/app/(dashboard)/dashboard/assets/page.tsx:297, src/app/(dashboard)/dashboard/assets/page.tsx:342, src/app/(dashboard)/dashboard/assets/page.tsx:343 |
| src/app/(dashboard)/dashboard/assets/page.tsx | TextAreaField | function | 480-502 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/assets/page.tsx:299, src/app/(dashboard)/dashboard/assets/page.tsx:300, src/app/(dashboard)/dashboard/assets/page.tsx:345, src/app/(dashboard)/dashboard/assets/page.tsx:346 |
| src/app/(dashboard)/dashboard/assets/page.tsx | StatCard | function | 504-511 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/assets/page.tsx:241, src/app/(dashboard)/dashboard/assets/page.tsx:242, src/app/(dashboard)/dashboard/assets/page.tsx:243, src/app/(dashboard)/dashboard/assets/page.tsx:244 |
| src/app/(dashboard)/dashboard/assets/page.tsx | SmallButton | function | 513-522 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/assets/page.tsx:414, src/app/(dashboard)/dashboard/assets/page.tsx:416, src/app/(dashboard)/dashboard/assets/page.tsx:418 |
| src/app/(dashboard)/dashboard/assets/page.tsx | Notice | function | 524-530 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/assets/page.tsx:273 |
| src/app/(dashboard)/dashboard/assets/page.tsx | Modal | function | 532-556 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/assets/page.tsx:339, src/app/(dashboard)/dashboard/assets/page.tsx:357 |
| src/app/(dashboard)/dashboard/billing/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/bookings/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/bookings/page.tsx | BookingStatus | type | 23-23 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/bookings/page.tsx:30, src/app/(dashboard)/dashboard/bookings/page.tsx:89, src/app/(dashboard)/dashboard/bookings/page.tsx:214, src/app/(dashboard)/dashboard/bookings/page.tsx:573 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | Booking | interface | 25-53 | no | Next.js app route/page/layout entrypoint | 10 | src/app/(dashboard)/dashboard/bookings/page.tsx:103, src/app/(dashboard)/dashboard/bookings/page.tsx:128, src/app/(dashboard)/dashboard/bookings/page.tsx:191, src/app/(dashboard)/dashboard/bookings/page.tsx:222, src/app/(dashboard)/dashboard/bookings/page.tsx:258, src/app/(dashboard)/dashboard/bookings/page.tsx:280, ... 4 more |
| src/app/(dashboard)/dashboard/bookings/page.tsx | LeadOption | interface | 55-61 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/bookings/page.tsx:104, src/app/(dashboard)/dashboard/bookings/page.tsx:147 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | CreateForm | type | 63-71 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/bookings/page.tsx:79, src/app/(dashboard)/dashboard/bookings/page.tsx:108 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | RescheduleDraft | type | 73-77 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/bookings/page.tsx:112, src/app/(dashboard)/dashboard/bookings/page.tsx:568, src/app/(dashboard)/dashboard/bookings/page.tsx:570 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | initialCreateForm | variable | 79-87 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/bookings/page.tsx:108, src/app/(dashboard)/dashboard/bookings/page.tsx:199 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | statusClass | variable | 89-94 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/bookings/page.tsx:595 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | filterLabels | variable | 96-100 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/bookings/page.tsx:106, src/app/(dashboard)/dashboard/bookings/page.tsx:468, src/app/(dashboard)/dashboard/bookings/page.tsx:479, src/app/(dashboard)/dashboard/bookings/page.tsx:488 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | BookingsPage | function | 102-523 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/bookings/page.tsx | PageHeader | function | 525-554 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/bookings/page.tsx:314, src/app/(dashboard)/dashboard/bookings/page.tsx:326 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | BookingRow | function | 556-770 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/bookings/page.tsx:496 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | CalendarStateBadge | function | 772-800 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/bookings/page.tsx:600 |
| src/app/(dashboard)/dashboard/bookings/page.tsx | formatDateTimeInput | function | 802-807 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/bookings/page.tsx:294, src/app/(dashboard)/dashboard/bookings/page.tsx:295 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | ConsultantLead | type | 20-59 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/consultant/page.tsx:88, src/app/(dashboard)/dashboard/consultant/page.tsx:129, src/app/(dashboard)/dashboard/consultant/page.tsx:524, src/app/(dashboard)/dashboard/consultant/page.tsx:583, src/app/(dashboard)/dashboard/consultant/page.tsx:665, src/app/(dashboard)/dashboard/consultant/page.tsx:714 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | RealEstateDataPointKey | type | 61-67 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/consultant/page.tsx:73, src/app/(dashboard)/dashboard/consultant/page.tsx:74, src/app/(dashboard)/dashboard/consultant/page.tsx:75, src/app/(dashboard)/dashboard/consultant/page.tsx:136, src/app/(dashboard)/dashboard/consultant/page.tsx:145, src/app/(dashboard)/dashboard/consultant/page.tsx:698 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | QualificationIntelligence | type | 69-79 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultant/page.tsx:58, src/app/(dashboard)/dashboard/consultant/page.tsx:582 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | ConsultantPayload | type | 81-134 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultant/page.tsx:166, src/app/(dashboard)/dashboard/consultant/page.tsx:183 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | dataPointLabels | variable | 136-143 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultant/page.tsx:625, src/app/(dashboard)/dashboard/consultant/page.tsx:700 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | dataPointOrder | variable | 145-152 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultant/page.tsx:585 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | statusClass | variable | 154-163 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultant/page.tsx:413 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | ConsultantDeskPage | function | 165-517 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/consultant/page.tsx | HandoffAlert | function | 519-576 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultant/page.tsx:370 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | PriyaBrief | function | 578-652 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultant/page.tsx:481 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | BriefField | function | 654-663 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/consultant/page.tsx:633, src/app/(dashboard)/dashboard/consultant/page.tsx:637, src/app/(dashboard)/dashboard/consultant/page.tsx:641 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | formatConsultantBookingValue | function | 665-696 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultant/page.tsx:505 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | formatDataPointList | function | 698-702 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultant/page.tsx:635, src/app/(dashboard)/dashboard/consultant/page.tsx:639 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | StatCard | function | 704-711 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/consultant/page.tsx:317, src/app/(dashboard)/dashboard/consultant/page.tsx:321, src/app/(dashboard)/dashboard/consultant/page.tsx:325, src/app/(dashboard)/dashboard/consultant/page.tsx:329 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | isHandoffAccepted | function | 713-722 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultant/page.tsx:446, src/app/(dashboard)/dashboard/consultant/page.tsx:459 |
| src/app/(dashboard)/dashboard/consultant/page.tsx | MiniPanel | function | 724-742 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/consultant/page.tsx:487, src/app/(dashboard)/dashboard/consultant/page.tsx:492, src/app/(dashboard)/dashboard/consultant/page.tsx:501 |
| src/app/(dashboard)/dashboard/consultants/page.tsx | ConsultantCapacity | type | 19-24 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultants/page.tsx:33 |
| src/app/(dashboard)/dashboard/consultants/page.tsx | Consultant | type | 26-61 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/consultants/page.tsx:64, src/app/(dashboard)/dashboard/consultants/page.tsx:189, src/app/(dashboard)/dashboard/consultants/page.tsx:523 |
| src/app/(dashboard)/dashboard/consultants/page.tsx | ConsultantsPayload | type | 63-82 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultants/page.tsx:92, src/app/(dashboard)/dashboard/consultants/page.tsx:118 |
| src/app/(dashboard)/dashboard/consultants/page.tsx | CapacityDraft | type | 84-89 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/consultants/page.tsx:97, src/app/(dashboard)/dashboard/consultants/page.tsx:236 |
| src/app/(dashboard)/dashboard/consultants/page.tsx | ConsultantsPage | function | 91-475 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/consultants/page.tsx | Field | function | 477-503 | no | Next.js app route/page/layout entrypoint | 8 | src/app/(dashboard)/dashboard/consultants/page.tsx:320, src/app/(dashboard)/dashboard/consultants/page.tsx:326, src/app/(dashboard)/dashboard/consultants/page.tsx:331, src/app/(dashboard)/dashboard/consultants/page.tsx:336, src/app/(dashboard)/dashboard/consultants/page.tsx:341, src/app/(dashboard)/dashboard/consultants/page.tsx:425, ... 2 more |
| src/app/(dashboard)/dashboard/consultants/page.tsx | PolicyItem | function | 505-512 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/consultants/page.tsx:287, src/app/(dashboard)/dashboard/consultants/page.tsx:288, src/app/(dashboard)/dashboard/consultants/page.tsx:292, src/app/(dashboard)/dashboard/consultants/page.tsx:293 |
| src/app/(dashboard)/dashboard/consultants/page.tsx | Metric | function | 514-521 | no | Next.js app route/page/layout entrypoint | 10 | src/app/(dashboard)/dashboard/consultants/page.tsx:303, src/app/(dashboard)/dashboard/consultants/page.tsx:304, src/app/(dashboard)/dashboard/consultants/page.tsx:305, src/app/(dashboard)/dashboard/consultants/page.tsx:306, src/app/(dashboard)/dashboard/consultants/page.tsx:416, src/app/(dashboard)/dashboard/consultants/page.tsx:417, ... 4 more |
| src/app/(dashboard)/dashboard/consultants/page.tsx | StatusPill | function | 523-546 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/consultants/page.tsx:399 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | MAX_MEDIA_FILES | variable | 45-45 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:290, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:292, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:998 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | MB | variable | 46-46 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:275, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:276, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:277, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:538 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | ACCEPTED_MEDIA_TYPES | variable | 47-68 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:69, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:270, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:301 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | MEDIA_ACCEPT | variable | 69-69 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:867 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | MediaKind | type | 71-71 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:76, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:82, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:266, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:274, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:542 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | MediaDraft | type | 73-79 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:144, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:151, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:296 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | MessageMedia | type | 81-88 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:97, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:549 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | Message | interface | 90-99 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:133, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:418, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:419 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | Lead | interface | 101-112 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:132 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | CallLog | interface | 114-123 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:135 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | ConversationData | interface | 125-137 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:146, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:174 |
| src/app/(dashboard)/dashboard/conversations/[id]/page.tsx | ConversationThreadPage | function | 139-1196 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/conversations/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/conversations/page.tsx | ConversationItem | interface | 20-40 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/conversations/page.tsx:43, src/app/(dashboard)/dashboard/conversations/page.tsx:68 |
| src/app/(dashboard)/dashboard/conversations/page.tsx | ConversationsApiResponse | interface | 42-44 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/conversations/page.tsx:104 |
| src/app/(dashboard)/dashboard/conversations/page.tsx | statusConfig | variable | 46-55 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/conversations/page.tsx:292, src/app/(dashboard)/dashboard/conversations/page.tsx:296, src/app/(dashboard)/dashboard/conversations/page.tsx:325 |
| src/app/(dashboard)/dashboard/conversations/page.tsx | sortOptions | variable | 57-65 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/conversations/page.tsx:279 |
| src/app/(dashboard)/dashboard/conversations/page.tsx | ConversationsPage | function | 67-471 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/conversations/page.tsx | StatCard | function | 473-489 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/conversations/page.tsx:250, src/app/(dashboard)/dashboard/conversations/page.tsx:255, src/app/(dashboard)/dashboard/conversations/page.tsx:260 |
| src/app/(dashboard)/dashboard/knowledge-base/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | KBDocument | type | 23-39 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:45, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:97, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:288, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:293, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:303 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | KnowledgeBase | type | 41-54 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:83, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:112, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:161 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | SearchResult | type | 56-73 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:102, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:241 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | initialDocForm | variable | 75-80 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:93, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:98, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:314 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | KnowledgeBasePage | function | 82-677 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | getSourceTypeForFile | function | 679-686 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:205, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:325, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:605 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | StatCard | function | 688-695 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:373, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:374, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:375, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:376, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:377 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | StatusBadge | function | 697-708 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:485 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | SmallButton | function | 710-727 | no | Next.js app route/page/layout entrypoint | 7 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:501, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:502, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:504, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:505, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:507, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:508, ... 1 more |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | ToggleButton | function | 729-746 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:575, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:577, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:578, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:580 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | PrimaryAction | function | 748-769 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:591, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:597, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:620, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:626, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:665, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:671 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | Notice | function | 771-777 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:369, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:406, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:663 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | Modal | function | 779-803 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:524, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:547, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:551, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:630, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:634, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:673 |
| src/app/(dashboard)/dashboard/knowledge-base/page.tsx | formatBytes | function | 805-809 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:330, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:605 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | LeadDetail | interface | 34-99 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:126, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:1055, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:1137 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | ConsultantOption | interface | 101-109 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:47, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:70, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:133, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:160 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | statusColors | variable | 111-120 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:421 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | LeadDetailPage | function | 122-1050 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | RoutingHistory | function | 1052-1101 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:964 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | readRoutingPolicy | function | 1103-1113 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:1081 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | readDetail | function | 1115-1117 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:1080, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:1112 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | StatCard | function | 1119-1135 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:540, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:545, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:550, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:555 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | describeBookingCalendarState | function | 1137-1189 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:716 |
| src/app/(dashboard)/dashboard/leads/[id]/page.tsx | formatDuration | function | 1191-1195 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:803 |
| src/app/(dashboard)/dashboard/leads/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/leads/page.tsx | Lead | interface | 9-22 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/leads/page.tsx:25, src/app/(dashboard)/dashboard/leads/page.tsx:74 |
| src/app/(dashboard)/dashboard/leads/page.tsx | LeadsResponse | interface | 24-32 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/page.tsx:96 |
| src/app/(dashboard)/dashboard/leads/page.tsx | ImportResponse | interface | 34-41 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/leads/page.tsx:84, src/app/(dashboard)/dashboard/leads/page.tsx:129 |
| src/app/(dashboard)/dashboard/leads/page.tsx | getInitials | function | 43-49 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/page.tsx:298 |
| src/app/(dashboard)/dashboard/leads/page.tsx | statusColors | variable | 51-60 | no | Next.js app route/page/layout entrypoint | 7 | src/app/(dashboard)/dashboard/leads/page.tsx:302, src/app/(dashboard)/dashboard/leads/page.tsx:303, src/app/(dashboard)/dashboard/leads/page.tsx:304, src/app/(dashboard)/dashboard/leads/page.tsx:305, src/app/(dashboard)/dashboard/leads/page.tsx:306, src/app/(dashboard)/dashboard/leads/page.tsx:307, ... 1 more |
| src/app/(dashboard)/dashboard/leads/page.tsx | statuses | variable | 62-71 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/leads/page.tsx:221 |
| src/app/(dashboard)/dashboard/leads/page.tsx | LeadsPage | function | 73-407 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/notifications/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/notifications/page.tsx | NotificationPrefs | interface | 14-25 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/notifications/page.tsx:27, src/app/(dashboard)/dashboard/notifications/page.tsx:86, src/app/(dashboard)/dashboard/notifications/page.tsx:113 |
| src/app/(dashboard)/dashboard/notifications/page.tsx | defaultPrefs | variable | 27-38 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/notifications/page.tsx:86 |
| src/app/(dashboard)/dashboard/notifications/page.tsx | SECTIONS | variable | 40-83 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/notifications/page.tsx:165 |
| src/app/(dashboard)/dashboard/notifications/page.tsx | NotificationsPage | function | 85-208 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/page.tsx | DashboardData | interface | 24-89 | no | Next.js app route/page/layout entrypoint | 8 | src/app/(dashboard)/dashboard/page.tsx:123, src/app/(dashboard)/dashboard/page.tsx:137, src/app/(dashboard)/dashboard/page.tsx:409, src/app/(dashboard)/dashboard/page.tsx:527, src/app/(dashboard)/dashboard/page.tsx:534, src/app/(dashboard)/dashboard/page.tsx:555, ... 2 more |
| src/app/(dashboard)/dashboard/page.tsx | WorkerTimestamp | type | 91-99 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/page.tsx:84, src/app/(dashboard)/dashboard/page.tsx:85, src/app/(dashboard)/dashboard/page.tsx:86, src/app/(dashboard)/dashboard/page.tsx:545 |
| src/app/(dashboard)/dashboard/page.tsx | Tone | type | 101-101 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/page.tsx:114, src/app/(dashboard)/dashboard/page.tsx:312, src/app/(dashboard)/dashboard/page.tsx:452, src/app/(dashboard)/dashboard/page.tsx:528 |
| src/app/(dashboard)/dashboard/page.tsx | statusStyles | variable | 103-112 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:668 |
| src/app/(dashboard)/dashboard/page.tsx | toneStyles | variable | 114-120 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/page.tsx:318, src/app/(dashboard)/dashboard/page.tsx:473, src/app/(dashboard)/dashboard/page.tsx:499 |
| src/app/(dashboard)/dashboard/page.tsx | DashboardPage | function | 122-244 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/page.tsx | PageHeader | function | 246-278 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/page.tsx:165, src/app/(dashboard)/dashboard/page.tsx:196 |
| src/app/(dashboard)/dashboard/page.tsx | MetricTile | function | 280-310 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/page.tsx:202, src/app/(dashboard)/dashboard/page.tsx:209, src/app/(dashboard)/dashboard/page.tsx:216 |
| src/app/(dashboard)/dashboard/page.tsx | SystemTile | function | 312-339 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:223 |
| src/app/(dashboard)/dashboard/page.tsx | PipelinePanel | function | 341-407 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:227 |
| src/app/(dashboard)/dashboard/page.tsx | SystemPanel | function | 409-524 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:231 |
| src/app/(dashboard)/dashboard/page.tsx | getWorkerTone | function | 526-532 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:473 |
| src/app/(dashboard)/dashboard/page.tsx | formatWorkerMode | function | 534-543 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:480 |
| src/app/(dashboard)/dashboard/page.tsx | formatWorkerTimestamp | function | 545-553 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/page.tsx:483, src/app/(dashboard)/dashboard/page.tsx:486, src/app/(dashboard)/dashboard/page.tsx:490 |
| src/app/(dashboard)/dashboard/page.tsx | RecentLeadsPanel | function | 555-587 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:239 |
| src/app/(dashboard)/dashboard/page.tsx | BookingsPanel | function | 589-631 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:240 |
| src/app/(dashboard)/dashboard/page.tsx | PanelHeader | function | 633-645 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/page.tsx:558, src/app/(dashboard)/dashboard/page.tsx:596 |
| src/app/(dashboard)/dashboard/page.tsx | EmptyPanel | function | 647-661 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/page.tsx:561, src/app/(dashboard)/dashboard/page.tsx:599 |
| src/app/(dashboard)/dashboard/page.tsx | StatusBadge | function | 663-674 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:580 |
| src/app/(dashboard)/dashboard/page.tsx | QuickLink | function | 676-694 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/page.tsx:265, src/app/(dashboard)/dashboard/page.tsx:266 |
| src/app/(dashboard)/dashboard/page.tsx | DashboardSkeleton | function | 696-711 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:159 |
| src/app/(dashboard)/dashboard/page.tsx | getSystemHealth | function | 713-755 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:189 |
| src/app/(dashboard)/dashboard/page.tsx | statusBarClass | function | 757-769 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:383 |
| src/app/(dashboard)/dashboard/page.tsx | formatStatus | function | 771-777 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/page.tsx:385, src/app/(dashboard)/dashboard/page.tsx:397, src/app/(dashboard)/dashboard/page.tsx:551, src/app/(dashboard)/dashboard/page.tsx:671 |
| src/app/(dashboard)/dashboard/page.tsx | formatNumber | function | 779-781 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/page.tsx:204, src/app/(dashboard)/dashboard/page.tsx:211, src/app/(dashboard)/dashboard/page.tsx:218, src/app/(dashboard)/dashboard/page.tsx:357, src/app/(dashboard)/dashboard/page.tsx:399, src/app/(dashboard)/dashboard/page.tsx:503 |
| src/app/(dashboard)/dashboard/page.tsx | formatClock | function | 783-788 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/page.tsx:460 |
| src/app/(dashboard)/dashboard/page.tsx | formatDateTime | function | 790-797 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/page.tsx:518, src/app/(dashboard)/dashboard/page.tsx:552, src/app/(dashboard)/dashboard/page.tsx:611 |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | LeadOption | type | 6-12 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/prompt-preview/page.tsx:48, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:77 |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | PreviewResponse | type | 14-45 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/prompt-preview/page.tsx:50, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:292 |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | PromptPreviewPage | function | 47-290 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | formatPriyaOwnership | function | 292-329 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/prompt-preview/page.tsx:210 |
| src/app/(dashboard)/dashboard/prompt-preview/page.tsx | PreviewCard | function | 331-346 | no | Next.js app route/page/layout entrypoint | 12 | src/app/(dashboard)/dashboard/prompt-preview/page.tsx:189, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:197, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:204, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:208, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:215, src/app/(dashboard)/dashboard/prompt-preview/page.tsx:222, ... 6 more |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | nodeTypes | variable | 54-61 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:681 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | toolboxItems | variable | 63-94 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:569 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | defaultNodeData | variable | 96-110 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:287 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | TemplateRecord | type | 112-137 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:183, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:723, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:869, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:986, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1164, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1318 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | SequenceRecord | type | 139-160 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:163, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:168, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:182, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:368 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | SequenceResponse | type | 162-166 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:359 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | LoadSequenceResponse | type | 168-170 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:218, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:229 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | nodeCounter | variable | 172-172 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:173 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | getNodeId | variable | 173-173 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:284 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | SequenceBuilderInner | function | 175-710 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1481 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | NodeConfigPanel | function | 712-804 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:696 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | WaitConfig | function | 806-858 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:757 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | SendMessageConfig | function | 860-978 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:761 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | TemplateDetails | function | 980-1162 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:946, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1411 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | TemplateMetaReturnLog | function | 1164-1277 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1139 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | TemplateLogLine | function | 1279-1288 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1208, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1214, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1220 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | asTemplateRecord | function | 1290-1294 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1165 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | formatTemplateDate | function | 1296-1299 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1216, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1222, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1257 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | formatTemplateLogValue | function | 1301-1307 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:1238 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | ScheduledMessageConfig | function | 1309-1440 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:772 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | ValidationList | function | 1442-1476 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:601, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:608, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:627, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:634 |
| src/app/(dashboard)/dashboard/sequences/[id]/page.tsx | SequenceBuilderPage | function | 1478-1484 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/sequences/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/sequences/page.tsx | Sequence | interface | 28-42 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/sequences/page.tsx:52, src/app/(dashboard)/dashboard/sequences/page.tsx:157 |
| src/app/(dashboard)/dashboard/sequences/page.tsx | ApiError | type | 44-49 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/sequences/page.tsx:167 |
| src/app/(dashboard)/dashboard/sequences/page.tsx | SequencesPage | function | 51-454 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/sequences/page.tsx | StatCard | function | 456-478 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/sequences/page.tsx:218, src/app/(dashboard)/dashboard/sequences/page.tsx:219, src/app/(dashboard)/dashboard/sequences/page.tsx:220, src/app/(dashboard)/dashboard/sequences/page.tsx:221 |
| src/app/(dashboard)/dashboard/settings/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/settings/page.tsx | SettingsResponse | type | 40-80 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:438 |
| src/app/(dashboard)/dashboard/settings/page.tsx | WhatsAppTokenRenewalLog | type | 82-90 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:98 |
| src/app/(dashboard)/dashboard/settings/page.tsx | WhatsAppTokenRenewalState | type | 92-99 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:66, src/app/(dashboard)/dashboard/settings/page.tsx:276 |
| src/app/(dashboard)/dashboard/settings/page.tsx | GitHubDeviceFlowState | type | 101-108 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:254 |
| src/app/(dashboard)/dashboard/settings/page.tsx | MetaPhoneNumberOption | type | 110-117 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:234, src/app/(dashboard)/dashboard/settings/page.tsx:679, src/app/(dashboard)/dashboard/settings/page.tsx:3291 |
| src/app/(dashboard)/dashboard/settings/page.tsx | MetaTemplateOption | type | 119-130 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:236, src/app/(dashboard)/dashboard/settings/page.tsx:682, src/app/(dashboard)/dashboard/settings/page.tsx:3305 |
| src/app/(dashboard)/dashboard/settings/page.tsx | CrmConfigResponse | type | 132-143 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:442 |
| src/app/(dashboard)/dashboard/settings/page.tsx | AIModelMetadataResponse | type | 145-149 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:768 |
| src/app/(dashboard)/dashboard/settings/page.tsx | AIModelCatalogItem | type | 151-155 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:775 |
| src/app/(dashboard)/dashboard/settings/page.tsx | LLMToolTestCheck | type | 157-163 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:174 |
| src/app/(dashboard)/dashboard/settings/page.tsx | LLMToolTestResult | type | 165-176 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:250, src/app/(dashboard)/dashboard/settings/page.tsx:1057, src/app/(dashboard)/dashboard/settings/page.tsx:3011 |
| src/app/(dashboard)/dashboard/settings/page.tsx | ReadinessStatus | type | 178-178 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/settings/page.tsx:192, src/app/(dashboard)/dashboard/settings/page.tsx:3137, src/app/(dashboard)/dashboard/settings/page.tsx:3138, src/app/(dashboard)/dashboard/settings/page.tsx:3144 |
| src/app/(dashboard)/dashboard/settings/page.tsx | WorkspaceReadinessReport | type | 180-196 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:256, src/app/(dashboard)/dashboard/settings/page.tsx:446, src/app/(dashboard)/dashboard/settings/page.tsx:1093 |
| src/app/(dashboard)/dashboard/settings/page.tsx | Tab | type | 198-205 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/settings/page.tsx:207, src/app/(dashboard)/dashboard/settings/page.tsx:219, src/app/(dashboard)/dashboard/settings/page.tsx:608, src/app/(dashboard)/dashboard/settings/page.tsx:611, src/app/(dashboard)/dashboard/settings/page.tsx:636, src/app/(dashboard)/dashboard/settings/page.tsx:2680 |
| src/app/(dashboard)/dashboard/settings/page.tsx | VALID_TABS | variable | 207-215 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:608 |
| src/app/(dashboard)/dashboard/settings/page.tsx | SettingsPage | function | 217-2709 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/settings/page.tsx | Field | function | 2711-2738 | no | Next.js app route/page/layout entrypoint | 9 | src/app/(dashboard)/dashboard/settings/page.tsx:1518, src/app/(dashboard)/dashboard/settings/page.tsx:1736, src/app/(dashboard)/dashboard/settings/page.tsx:1746, src/app/(dashboard)/dashboard/settings/page.tsx:1756, src/app/(dashboard)/dashboard/settings/page.tsx:1786, src/app/(dashboard)/dashboard/settings/page.tsx:1820, ... 3 more |
| src/app/(dashboard)/dashboard/settings/page.tsx | SecretField | function | 2740-2790 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(dashboard)/dashboard/settings/page.tsx:1767, src/app/(dashboard)/dashboard/settings/page.tsx:1801, src/app/(dashboard)/dashboard/settings/page.tsx:2178, src/app/(dashboard)/dashboard/settings/page.tsx:2453, src/app/(dashboard)/dashboard/settings/page.tsx:2477 |
| src/app/(dashboard)/dashboard/settings/page.tsx | getAiApiKeyPlaceholder | function | 2792-2818 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2185 |
| src/app/(dashboard)/dashboard/settings/page.tsx | getDefaultChatModelForProvider | function | 2820-2822 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:294, src/app/(dashboard)/dashboard/settings/page.tsx:2161 |
| src/app/(dashboard)/dashboard/settings/page.tsx | getNormalizedChatProvider | function | 2824-2834 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:355, src/app/(dashboard)/dashboard/settings/page.tsx:507, src/app/(dashboard)/dashboard/settings/page.tsx:2821 |
| src/app/(dashboard)/dashboard/settings/page.tsx | getAiApiKeyHelperText | function | 2836-2858 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2189 |
| src/app/(dashboard)/dashboard/settings/page.tsx | formatDateTimeLabel | function | 2860-2870 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/settings/page.tsx:1475, src/app/(dashboard)/dashboard/settings/page.tsx:2077, src/app/(dashboard)/dashboard/settings/page.tsx:2085, src/app/(dashboard)/dashboard/settings/page.tsx:2301, src/app/(dashboard)/dashboard/settings/page.tsx:2323, src/app/(dashboard)/dashboard/settings/page.tsx:2873 |
| src/app/(dashboard)/dashboard/settings/page.tsx | formatOptionalDateTime | function | 2872-2874 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:2038, src/app/(dashboard)/dashboard/settings/page.tsx:2043, src/app/(dashboard)/dashboard/settings/page.tsx:2049 |
| src/app/(dashboard)/dashboard/settings/page.tsx | getTokenRenewalStatusLabel | function | 2876-2897 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:2028, src/app/(dashboard)/dashboard/settings/page.tsx:2074 |
| src/app/(dashboard)/dashboard/settings/page.tsx | getTokenRenewalStatusClass | function | 2899-2913 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2024 |
| src/app/(dashboard)/dashboard/settings/page.tsx | formatRenewalAction | function | 2915-2921 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2081 |
| src/app/(dashboard)/dashboard/settings/page.tsx | TokenRenewalStat | function | 2923-2938 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:2033, src/app/(dashboard)/dashboard/settings/page.tsx:2041, src/app/(dashboard)/dashboard/settings/page.tsx:2047 |
| src/app/(dashboard)/dashboard/settings/page.tsx | TextAreaField | function | 2940-2967 | no | Next.js app route/page/layout entrypoint | 9 | src/app/(dashboard)/dashboard/settings/page.tsx:1503, src/app/(dashboard)/dashboard/settings/page.tsx:1544, src/app/(dashboard)/dashboard/settings/page.tsx:1557, src/app/(dashboard)/dashboard/settings/page.tsx:1570, src/app/(dashboard)/dashboard/settings/page.tsx:1583, src/app/(dashboard)/dashboard/settings/page.tsx:1596, ... 3 more |
| src/app/(dashboard)/dashboard/settings/page.tsx | SelectField | function | 2969-3006 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(dashboard)/dashboard/settings/page.tsx:1528, src/app/(dashboard)/dashboard/settings/page.tsx:1856, src/app/(dashboard)/dashboard/settings/page.tsx:1873, src/app/(dashboard)/dashboard/settings/page.tsx:2144, src/app/(dashboard)/dashboard/settings/page.tsx:2165 |
| src/app/(dashboard)/dashboard/settings/page.tsx | LLMConnectionTestResult | function | 3008-3098 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2374 |
| src/app/(dashboard)/dashboard/settings/page.tsx | StatusCard | function | 3100-3135 | no | Next.js app route/page/layout entrypoint | 5 | src/app/(dashboard)/dashboard/settings/page.tsx:2613, src/app/(dashboard)/dashboard/settings/page.tsx:2626, src/app/(dashboard)/dashboard/settings/page.tsx:2635, src/app/(dashboard)/dashboard/settings/page.tsx:2646, src/app/(dashboard)/dashboard/settings/page.tsx:2655 |
| src/app/(dashboard)/dashboard/settings/page.tsx | ReadinessBadge | function | 3137-3163 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:1468 |
| src/app/(dashboard)/dashboard/settings/page.tsx | RouteBlock | function | 3165-3206 | no | Next.js app route/page/layout entrypoint | 7 | src/app/(dashboard)/dashboard/settings/page.tsx:1511, src/app/(dashboard)/dashboard/settings/page.tsx:1970, src/app/(dashboard)/dashboard/settings/page.tsx:1975, src/app/(dashboard)/dashboard/settings/page.tsx:1980, src/app/(dashboard)/dashboard/settings/page.tsx:1985, src/app/(dashboard)/dashboard/settings/page.tsx:2313, ... 1 more |
| src/app/(dashboard)/dashboard/settings/page.tsx | parseLines | function | 3208-3213 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:997 |
| src/app/(dashboard)/dashboard/settings/page.tsx | parseDelimitedList | function | 3215-3220 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:998 |
| src/app/(dashboard)/dashboard/settings/page.tsx | mergeCurrentOption | function | 3222-3232 | no | Next.js app route/page/layout entrypoint | 3 | src/app/(dashboard)/dashboard/settings/page.tsx:374, src/app/(dashboard)/dashboard/settings/page.tsx:1531, src/app/(dashboard)/dashboard/settings/page.tsx:3288 |
| src/app/(dashboard)/dashboard/settings/page.tsx | buildModelFetchFingerprint | function | 3234-3246 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:324 |
| src/app/(dashboard)/dashboard/settings/page.tsx | formatDurationMs | function | 3248-3258 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:3039, src/app/(dashboard)/dashboard/settings/page.tsx:3081 |
| src/app/(dashboard)/dashboard/settings/page.tsx | buildModelSelectOptions | function | 3260-3274 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:357 |
| src/app/(dashboard)/dashboard/settings/page.tsx | buildLiveModelSelectOptions | function | 3276-3289 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:3273 |
| src/app/(dashboard)/dashboard/settings/page.tsx | buildMetaPhoneNumberLabel | function | 3291-3303 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:379 |
| src/app/(dashboard)/dashboard/settings/page.tsx | buildMetaTemplateLabel | function | 3305-3312 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:396 |
| src/app/(dashboard)/dashboard/team/loading.tsx | Loading | function | 3-5 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/test/page.tsx | SimulationResult | type | 20-25 | no | Next.js app route/page/layout entrypoint | 4 | src/app/(dashboard)/dashboard/test/page.tsx:89, src/app/(dashboard)/dashboard/test/page.tsx:109, src/app/(dashboard)/dashboard/test/page.tsx:121, src/app/(dashboard)/dashboard/test/page.tsx:123 |
| src/app/(dashboard)/dashboard/test/page.tsx | MessageEntry | type | 27-31 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/test/page.tsx:91 |
| src/app/(dashboard)/dashboard/test/page.tsx | TestTab | type | 33-33 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/test/page.tsx:87, src/app/(dashboard)/dashboard/test/page.tsx:304 |
| src/app/(dashboard)/dashboard/test/page.tsx | SequenceFlow | type | 34-34 | no | Next.js app route/page/layout entrypoint | 2 | src/app/(dashboard)/dashboard/test/page.tsx:60, src/app/(dashboard)/dashboard/test/page.tsx:104 |
| src/app/(dashboard)/dashboard/test/page.tsx | SCENARIOS | variable | 36-57 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/test/page.tsx:325 |
| src/app/(dashboard)/dashboard/test/page.tsx | SEQUENCE_FLOWS | variable | 59-84 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/test/page.tsx:469 |
| src/app/(dashboard)/dashboard/test/page.tsx | TestSimulatorPage | function | 86-621 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/(dashboard)/dashboard/test/page.tsx | Panel | function | 623-641 | no | Next.js app route/page/layout entrypoint | 10 | src/app/(dashboard)/dashboard/test/page.tsx:320, src/app/(dashboard)/dashboard/test/page.tsx:352, src/app/(dashboard)/dashboard/test/page.tsx:356, src/app/(dashboard)/dashboard/test/page.tsx:402, src/app/(dashboard)/dashboard/test/page.tsx:406, src/app/(dashboard)/dashboard/test/page.tsx:460, ... 4 more |
| src/app/(dashboard)/dashboard/test/page.tsx | Field | function | 643-656 | no | Next.js app route/page/layout entrypoint | 10 | src/app/(dashboard)/dashboard/test/page.tsx:361, src/app/(dashboard)/dashboard/test/page.tsx:368, src/app/(dashboard)/dashboard/test/page.tsx:369, src/app/(dashboard)/dashboard/test/page.tsx:376, src/app/(dashboard)/dashboard/test/page.tsx:379, src/app/(dashboard)/dashboard/test/page.tsx:392, ... 4 more |
| src/app/(dashboard)/dashboard/test/page.tsx | PrimaryButton | function | 658-682 | no | Next.js app route/page/layout entrypoint | 10 | src/app/(dashboard)/dashboard/test/page.tsx:344, src/app/(dashboard)/dashboard/test/page.tsx:351, src/app/(dashboard)/dashboard/test/page.tsx:394, src/app/(dashboard)/dashboard/test/page.tsx:401, src/app/(dashboard)/dashboard/test/page.tsx:452, src/app/(dashboard)/dashboard/test/page.tsx:459, ... 4 more |
| src/app/(dashboard)/dashboard/test/page.tsx | StatusSummary | function | 684-917 | no | Next.js app route/page/layout entrypoint | 1 | src/app/(dashboard)/dashboard/test/page.tsx:530 |
| src/app/(dashboard)/dashboard/test/page.tsx | StatusCard | function | 919-932 | no | Next.js app route/page/layout entrypoint | 24 | src/app/(dashboard)/dashboard/test/page.tsx:688, src/app/(dashboard)/dashboard/test/page.tsx:703, src/app/(dashboard)/dashboard/test/page.tsx:707, src/app/(dashboard)/dashboard/test/page.tsx:724, src/app/(dashboard)/dashboard/test/page.tsx:728, src/app/(dashboard)/dashboard/test/page.tsx:744, ... 18 more |
| src/app/(dashboard)/dashboard/test/page.tsx | TwoColumnRow | function | 934-947 | no | Next.js app route/page/layout entrypoint | 13 | src/app/(dashboard)/dashboard/test/page.tsx:689, src/app/(dashboard)/dashboard/test/page.tsx:690, src/app/(dashboard)/dashboard/test/page.tsx:691, src/app/(dashboard)/dashboard/test/page.tsx:695, src/app/(dashboard)/dashboard/test/page.tsx:699, src/app/(dashboard)/dashboard/test/page.tsx:701, ... 7 more |
| src/app/(dashboard)/dashboard/test/page.tsx | StatItem | function | 949-956 | no | Next.js app route/page/layout entrypoint | 6 | src/app/(dashboard)/dashboard/test/page.tsx:867, src/app/(dashboard)/dashboard/test/page.tsx:868, src/app/(dashboard)/dashboard/test/page.tsx:869, src/app/(dashboard)/dashboard/test/page.tsx:870, src/app/(dashboard)/dashboard/test/page.tsx:871, src/app/(dashboard)/dashboard/test/page.tsx:872 |
| src/app/(dashboard)/dashboard/test/page.tsx | StatusBadge | function | 958-990 | no | Next.js app route/page/layout entrypoint | 9 | src/app/(dashboard)/dashboard/test/page.tsx:693, src/app/(dashboard)/dashboard/test/page.tsx:710, src/app/(dashboard)/dashboard/test/page.tsx:754, src/app/(dashboard)/dashboard/test/page.tsx:772, src/app/(dashboard)/dashboard/test/page.tsx:795, src/app/(dashboard)/dashboard/test/page.tsx:833, ... 3 more |
| src/app/(dashboard)/layout.tsx | DashboardLayout | function | 6-23 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/account/route.ts | DELETE | function | 8-71 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/account/route.ts | GET | function | 74-118 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/config/route.ts | mask | function | 12-16 | no | Next.js app route/page/layout entrypoint | 6 | src/app/api/admin/customers/[id]/config/route.ts:114, src/app/api/admin/customers/[id]/config/route.ts:115, src/app/api/admin/customers/[id]/config/route.ts:116, src/app/api/admin/customers/[id]/config/route.ts:125, src/app/api/admin/customers/[id]/config/route.ts:131, src/app/api/admin/customers/[id]/config/route.ts:160 |
| src/app/api/admin/customers/[id]/config/route.ts | PUT | function | 19-71 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/config/route.ts | GET | function | 74-173 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/impersonate/route.ts | POST | function | 8-61 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/members/[memberId]/route.ts | PATCH | function | 15-194 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/members/[memberId]/route.ts | DELETE | function | 197-271 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/members/route.ts | GET | function | 15-69 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/members/route.ts | POST | function | 72-199 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/route.ts | getWorkspaceDescription | function | 7-14 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/admin/customers/[id]/route.ts:79, src/app/api/admin/customers/[id]/route.ts:141 |
| src/app/api/admin/customers/[id]/route.ts | GET | function | 17-84 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/route.ts | PATCH | function | 86-144 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/[id]/route.ts | DELETE | function | 147-168 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/route.ts | getWorkspaceDescription | function | 7-14 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/customers/route.ts:38 |
| src/app/api/admin/customers/route.ts | GET | function | 17-50 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/customers/route.ts | POST | function | 53-100 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/expenditure/route.ts | DEFAULT_WHATSAPP_COST_PER_MESSAGE | variable | 6-6 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/expenditure/route.ts:154 |
| src/app/api/admin/expenditure/route.ts | DEFAULT_AI_CALL_COST_PER_MINUTE | variable | 7-7 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/expenditure/route.ts:158 |
| src/app/api/admin/expenditure/route.ts | DEFAULT_FALLBACK_CALL_DURATION_MINUTES | variable | 8-8 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/expenditure/route.ts:162 |
| src/app/api/admin/expenditure/route.ts | DEFAULT_AI_COST_PER_1K_TOKENS | variable | 9-9 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/expenditure/route.ts:166 |
| src/app/api/admin/expenditure/route.ts | DEFAULT_ESTIMATED_AI_TOKENS_PER_WHATSAPP_MESSAGE | variable | 10-10 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/expenditure/route.ts:170 |
| src/app/api/admin/expenditure/route.ts | readNumberEnv | function | 12-24 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/admin/expenditure/route.ts:152, src/app/api/admin/expenditure/route.ts:156, src/app/api/admin/expenditure/route.ts:160, src/app/api/admin/expenditure/route.ts:164, src/app/api/admin/expenditure/route.ts:168 |
| src/app/api/admin/expenditure/route.ts | roundCurrency | function | 26-28 | no | Next.js app route/page/layout entrypoint | 10 | src/app/api/admin/expenditure/route.ts:137, src/app/api/admin/expenditure/route.ts:140, src/app/api/admin/expenditure/route.ts:141, src/app/api/admin/expenditure/route.ts:142, src/app/api/admin/expenditure/route.ts:143, src/app/api/admin/expenditure/route.ts:249, ... 4 more |
| src/app/api/admin/expenditure/route.ts | estimateAiCost | function | 30-40 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/admin/expenditure/route.ts:128, src/app/api/admin/expenditure/route.ts:240 |
| src/app/api/admin/expenditure/route.ts | estimateCallCost | function | 42-62 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/admin/expenditure/route.ts:118, src/app/api/admin/expenditure/route.ts:230 |
| src/app/api/admin/expenditure/route.ts | summarizeWorkspaceExpenditure | function | 64-146 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/admin/expenditure/route.ts:267 |
| src/app/api/admin/expenditure/route.ts | GET | function | 148-326 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/metrics/route.ts | GET | function | 6-57 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/admin/system-health/route.ts | HealthStatus | type | 12-12 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/admin/system-health/route.ts:16, src/app/api/admin/system-health/route.ts:24 |
| src/app/api/admin/system-health/route.ts | HealthCheck | type | 14-19 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/admin/system-health/route.ts:22, src/app/api/admin/system-health/route.ts:73 |
| src/app/api/admin/system-health/route.ts | pushCheck | function | 21-29 | no | Next.js app route/page/layout entrypoint | 18 | src/app/api/admin/system-health/route.ts:78, src/app/api/admin/system-health/route.ts:86, src/app/api/admin/system-health/route.ts:94, src/app/api/admin/system-health/route.ts:102, src/app/api/admin/system-health/route.ts:120, src/app/api/admin/system-health/route.ts:130, ... 12 more |
| src/app/api/admin/system-health/route.ts | hasValue | function | 31-33 | no | Next.js app route/page/layout entrypoint | 13 | src/app/api/admin/system-health/route.ts:36, src/app/api/admin/system-health/route.ts:81, src/app/api/admin/system-health/route.ts:82, src/app/api/admin/system-health/route.ts:89, src/app/api/admin/system-health/route.ts:90, src/app/api/admin/system-health/route.ts:97, ... 7 more |
| src/app/api/admin/system-health/route.ts | normalizeOrigin | function | 35-45 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/admin/system-health/route.ts:75, src/app/api/admin/system-health/route.ts:76 |
| src/app/api/admin/system-health/route.ts | GET | function | 47-303 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/agents/[agentId]/route.ts | GET | function | 10-61 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-calling/tools/book/route.ts | POST | variable | 3-3 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-calling/tools/finalize-call/route.ts | POST | variable | 3-3 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-calling/tools/handoff/route.ts | POST | variable | 3-3 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-calling/tools/interaction-memory/route.ts | POST | variable | 3-3 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-calling/tools/lead-status/route.ts | POST | variable | 3-3 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-calling/tools/rag/route.ts | POST | variable | 3-3 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-traces/[traceId]/route.ts | GET | function | 7-40 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/ai-traces/route.ts | GET | function | 7-32 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/analytics/route.ts | GET | function | 5-167 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/api-keys/route.ts | hashKey | function | 8-10 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/api-keys/route.ts:77 |
| src/app/api/api-keys/route.ts | GET | function | 13-45 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/api-keys/route.ts | POST | function | 48-120 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/api-keys/route.ts | DELETE | function | 123-168 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/assets/[id]/route.ts | PATCH | function | 13-64 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/assets/[id]/route.ts | DELETE | function | 66-96 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/assets/[id]/route.ts | resolveAssetAccess | function | 98-125 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/assets/[id]/route.ts:17, src/app/api/assets/[id]/route.ts:70 |
| src/app/api/assets/[id]/route.ts | readJsonPayload | function | 127-140 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/assets/[id]/route.ts:25 |
| src/app/api/assets/[id]/route.ts | readMultipartPayload | function | 142-162 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/assets/[id]/route.ts:24 |
| src/app/api/assets/[id]/route.ts | has | function | 164-166 | no | Next.js app route/page/layout entrypoint | 15 | src/app/api/assets/[id]/route.ts:132, src/app/api/assets/[id]/route.ts:133, src/app/api/assets/[id]/route.ts:134, src/app/api/assets/[id]/route.ts:135, src/app/api/assets/[id]/route.ts:136, src/app/api/assets/[id]/route.ts:148, ... 9 more |
| src/app/api/assets/[id]/route.ts | readOptionalString | function | 168-170 | no | Next.js app route/page/layout entrypoint | 9 | src/app/api/assets/[id]/route.ts:131, src/app/api/assets/[id]/route.ts:132, src/app/api/assets/[id]/route.ts:133, src/app/api/assets/[id]/route.ts:134, src/app/api/assets/[id]/route.ts:147, src/app/api/assets/[id]/route.ts:148, ... 3 more |
| src/app/api/assets/public/[token]/route.ts | GET | function | 8-62 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/assets/route.ts | GET | function | 16-48 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/assets/route.ts | POST | function | 50-145 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/assets/test/route.ts | POST | function | 8-54 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/audit-logs/route.ts | GET | function | 5-56 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/auth/[...nextauth]/route.ts | GET | variable | 2-2 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/auth/[...nextauth]/route.ts | POST | variable | 2-2 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/auth/register/route.ts | POST | function | 3-8 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/auth/resend-verification/route.ts | POST | function | 7-56 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/auth/verify-email/route.ts | POST | function | 8-55 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/health/route.ts | GET | function | 14-105 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/jobs/[jobId]/cancel/route.ts | dynamic | variable | 10-10 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/jobs/[jobId]/cancel/route.ts | POST | function | 12-48 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/jobs/[jobId]/cancel/route.ts | readRequestJson | function | 50-56 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/automation/jobs/[jobId]/cancel/route.ts:23 |
| src/app/api/automation/jobs/[jobId]/retry/route.ts | dynamic | variable | 10-10 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/jobs/[jobId]/retry/route.ts | POST | function | 12-47 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/provider-events/[eventId]/replay/route.ts | dynamic | variable | 10-10 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/provider-events/[eventId]/replay/route.ts | POST | function | 12-42 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/recovery/_utils.ts | requireAutomationRecoveryAdmin | function | 7-38 | yes |  | 4 | src/app/api/automation/jobs/[jobId]/cancel/route.ts:18, src/app/api/automation/jobs/[jobId]/retry/route.ts:18, src/app/api/automation/provider-events/[eventId]/replay/route.ts:18, src/app/api/automation/recovery/route.ts:13 |
| src/app/api/automation/recovery/_utils.ts | automationRecoveryErrorResponse | function | 40-51 | yes |  | 4 | src/app/api/automation/jobs/[jobId]/cancel/route.ts:46, src/app/api/automation/jobs/[jobId]/retry/route.ts:45, src/app/api/automation/provider-events/[eventId]/replay/route.ts:40, src/app/api/automation/recovery/route.ts:21 |
| src/app/api/automation/recovery/route.ts | dynamic | variable | 9-9 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/automation/recovery/route.ts | GET | function | 11-23 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/billing/route.ts | GET | function | 4-31 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/bookings/[id]/route.ts | PATCH | function | 13-95 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/bookings/[id]/route.ts | resolveBookingAccess | function | 97-121 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/bookings/[id]/route.ts:18 |
| src/app/api/bookings/[id]/route.ts | readRequiredStatus | function | 123-133 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/bookings/[id]/route.ts:26 |
| src/app/api/bookings/[id]/route.ts | readRequiredString | function | 135-141 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/bookings/[id]/route.ts:55, src/app/api/bookings/[id]/route.ts:124 |
| src/app/api/bookings/[id]/route.ts | readOptionalString | function | 143-145 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/bookings/[id]/route.ts:23, src/app/api/bookings/[id]/route.ts:31, src/app/api/bookings/[id]/route.ts:56, src/app/api/bookings/[id]/route.ts:57, src/app/api/bookings/[id]/route.ts:136 |
| src/app/api/bookings/route.ts | GET | function | 14-42 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/bookings/route.ts | POST | function | 44-96 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/bookings/route.ts | resolveBookingAccess | function | 98-122 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/bookings/route.ts:15, src/app/api/bookings/route.ts:45 |
| src/app/api/bookings/route.ts | readRequiredString | function | 124-130 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/bookings/route.ts:50, src/app/api/bookings/route.ts:51, src/app/api/bookings/route.ts:52 |
| src/app/api/bookings/route.ts | readOptionalString | function | 132-134 | no | Next.js app route/page/layout entrypoint | 6 | src/app/api/bookings/route.ts:57, src/app/api/bookings/route.ts:58, src/app/api/bookings/route.ts:61, src/app/api/bookings/route.ts:62, src/app/api/bookings/route.ts:63, src/app/api/bookings/route.ts:125 |
| src/app/api/bookings/route.ts | bookingErrorResponse | function | 136-145 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/bookings/route.ts:94 |
| src/app/api/consultants/[id]/route.ts | PATCH | function | 10-105 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/consultants/[id]/route.ts | mergeConsultantMetadata | function | 107-120 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/consultants/[id]/route.ts:84 |
| src/app/api/consultants/[id]/route.ts | asRecord | function | 122-126 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/consultants/[id]/route.ts:111, src/app/api/consultants/[id]/route.ts:116, src/app/api/consultants/[id]/route.ts:117 |
| src/app/api/consultants/handoffs/[leadId]/route.ts | POST | function | 12-82 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/consultants/handoffs/[leadId]/route.ts | readAction | function | 84-87 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/consultants/handoffs/[leadId]/route.ts:39 |
| src/app/api/consultants/handoffs/[leadId]/route.ts | readOptionalString | function | 89-91 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/consultants/handoffs/[leadId]/route.ts:47 |
| src/app/api/consultants/me/route.ts | leadInclude | variable | 16-44 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/consultants/me/route.ts:47, src/app/api/consultants/me/route.ts:121, src/app/api/consultants/me/route.ts:177 |
| src/app/api/consultants/me/route.ts | ConsultantDeskLead | type | 46-48 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/consultants/me/route.ts:101 |
| src/app/api/consultants/me/route.ts | isRecord | function | 50-52 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/consultants/me/route.ts:74, src/app/api/consultants/me/route.ts:75, src/app/api/consultants/me/route.ts:78 |
| src/app/api/consultants/me/route.ts | readString | function | 54-56 | no | Next.js app route/page/layout entrypoint | 6 | src/app/api/consultants/me/route.ts:81, src/app/api/consultants/me/route.ts:88, src/app/api/consultants/me/route.ts:89, src/app/api/consultants/me/route.ts:90, src/app/api/consultants/me/route.ts:94, src/app/api/consultants/me/route.ts:97 |
| src/app/api/consultants/me/route.ts | readDataPointKeys | function | 58-71 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/consultants/me/route.ts:92, src/app/api/consultants/me/route.ts:93 |
| src/app/api/consultants/me/route.ts | buildQualificationIntelligence | function | 73-99 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/consultants/me/route.ts:104 |
| src/app/api/consultants/me/route.ts | enrichLeadForDesk | function | 101-106 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/consultants/me/route.ts:184, src/app/api/consultants/me/route.ts:196 |
| src/app/api/consultants/me/route.ts | GET | function | 108-201 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/consultants/route.ts | GET | function | 11-22 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/consultants/route.ts | POST | function | 24-95 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/[id]/route.ts | logger | variable | 20-20 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/conversations/[id]/route.ts:44, src/app/api/conversations/[id]/route.ts:64, src/app/api/conversations/[id]/route.ts:247, src/app/api/conversations/[id]/route.ts:342, src/app/api/conversations/[id]/route.ts:603 |
| src/app/api/conversations/[id]/route.ts | MAX_MANUAL_MESSAGE_CHARS | variable | 21-21 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/conversations/[id]/route.ts:90, src/app/api/conversations/[id]/route.ts:123 |
| src/app/api/conversations/[id]/route.ts | MAX_MEDIA_CAPTION_CHARS | variable | 22-22 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/conversations/[id]/route.ts:93, src/app/api/conversations/[id]/route.ts:518 |
| src/app/api/conversations/[id]/route.ts | dynamic | variable | 24-24 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/[id]/route.ts | clampNumber | function | 26-37 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/[id]/route.ts:173 |
| src/app/api/conversations/[id]/route.ts | errorMessage | function | 39-41 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/conversations/[id]/route.ts:49, src/app/api/conversations/[id]/route.ts:411 |
| src/app/api/conversations/[id]/route.ts | jsonError | function | 43-52 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/conversations/[id]/route.ts:267, src/app/api/conversations/[id]/route.ts:368, src/app/api/conversations/[id]/route.ts:637 |
| src/app/api/conversations/[id]/route.ts | refreshLeadMemoryInBackground | function | 54-71 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/conversations/[id]/route.ts:350, src/app/api/conversations/[id]/route.ts:610 |
| src/app/api/conversations/[id]/route.ts | trimText | function | 73-79 | no | Next.js app route/page/layout entrypoint | 4 | src/app/api/conversations/[id]/route.ts:90, src/app/api/conversations/[id]/route.ts:93, src/app/api/conversations/[id]/route.ts:123, src/app/api/conversations/[id]/route.ts:518 |
| src/app/api/conversations/[id]/route.ts | getFileName | function | 81-83 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/conversations/[id]/route.ts:106, src/app/api/conversations/[id]/route.ts:514 |
| src/app/api/conversations/[id]/route.ts | parseManualReplyRequest | function | 85-126 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/[id]/route.ts:408 |
| src/app/api/conversations/[id]/route.ts | buildMediaMessageContent | function | 128-134 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/[id]/route.ts:534 |
| src/app/api/conversations/[id]/route.ts | buildMediaMetadata | function | 136-156 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/[id]/route.ts:541 |
| src/app/api/conversations/[id]/route.ts | GET | function | 161-269 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/[id]/route.ts | PATCH | function | 274-370 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/[id]/route.ts | POST | function | 375-639 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/media/[...path]/route.ts | dynamic | variable | 6-6 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/media/[...path]/route.ts | guessContentType | function | 8-24 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/media/[...path]/route.ts:38 |
| src/app/api/conversations/media/[...path]/route.ts | GET | function | 26-47 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/route.ts | logger | variable | 7-7 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/route.ts:131 |
| src/app/api/conversations/route.ts | dynamic | variable | 9-9 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/conversations/route.ts | clampNumber | function | 11-22 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/conversations/route.ts:43, src/app/api/conversations/route.ts:44 |
| src/app/api/conversations/route.ts | errorMessage | function | 24-26 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/conversations/route.ts:133 |
| src/app/api/conversations/route.ts | GET | function | 28-137 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/crm/route.ts | GET | function | 8-50 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/crm/route.ts | PUT | function | 53-102 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/crm/route.ts | POST | function | 105-144 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/crm/sync/route.ts | POST | function | 8-98 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/crm/sync/route.ts | GET | function | 101-125 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/cron/sequences/route.ts | maxDuration | variable | 33-33 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/cron/sequences/route.ts | GET | function | 44-786 | yes | Next.js app route/page/layout entrypoint | 1 | src/lib/test-simulator/sequence-smoke.ts:292 |
| src/app/api/cron/sequences/route.ts | POST | function | 788-840 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/dashboard/activity/route.ts | dynamic | variable | 9-9 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/dashboard/activity/route.ts | logger | variable | 11-11 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/dashboard/activity/route.ts:301, src/app/api/dashboard/activity/route.ts:321 |
| src/app/api/dashboard/activity/route.ts | LeadSnapshot | type | 13-18 | no | Next.js app route/page/layout entrypoint | 7 | src/app/api/dashboard/activity/route.ts:27, src/app/api/dashboard/activity/route.ts:341, src/app/api/dashboard/activity/route.ts:350, src/app/api/dashboard/activity/route.ts:359, src/app/api/dashboard/activity/route.ts:366, src/app/api/dashboard/activity/route.ts:396, ... 1 more |
| src/app/api/dashboard/activity/route.ts | DashboardActivityItem | type | 20-30 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/dashboard/activity/route.ts:176, src/app/api/dashboard/activity/route.ts:367, src/app/api/dashboard/activity/route.ts:397 |
| src/app/api/dashboard/activity/route.ts | ActivitySourceError | type | 32-35 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/dashboard/activity/route.ts:39, src/app/api/dashboard/activity/route.ts:144 |
| src/app/api/dashboard/activity/route.ts | ActivitySourceResult | type | 37-40 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:314 |
| src/app/api/dashboard/activity/route.ts | GET | function | 42-307 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/dashboard/activity/route.ts | loadActivitySource | function | 309-334 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/dashboard/activity/route.ts:65, src/app/api/dashboard/activity/route.ts:93, src/app/api/dashboard/activity/route.ts:113, src/app/api/dashboard/activity/route.ts:123, src/app/api/dashboard/activity/route.ts:155 |
| src/app/api/dashboard/activity/route.ts | leadSnapshot | function | 336-348 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/dashboard/activity/route.ts:174, src/app/api/dashboard/activity/route.ts:179, src/app/api/dashboard/activity/route.ts:216 |
| src/app/api/dashboard/activity/route.ts | emptyLead | function | 350-357 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/dashboard/activity/route.ts:197, src/app/api/dashboard/activity/route.ts:260 |
| src/app/api/dashboard/activity/route.ts | leadLabel | function | 359-361 | no | Next.js app route/page/layout entrypoint | 7 | src/app/api/dashboard/activity/route.ts:186, src/app/api/dashboard/activity/route.ts:187, src/app/api/dashboard/activity/route.ts:267, src/app/api/dashboard/activity/route.ts:268, src/app/api/dashboard/activity/route.ts:368, src/app/api/dashboard/activity/route.ts:398, ... 1 more |
| src/app/api/dashboard/activity/route.ts | describeJob | function | 363-391 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:198 |
| src/app/api/dashboard/activity/route.ts | describeTrace | function | 393-409 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:217 |
| src/app/api/dashboard/activity/route.ts | describeTool | function | 411-431 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:244 |
| src/app/api/dashboard/activity/route.ts | toolDisplayName | function | 433-450 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:418 |
| src/app/api/dashboard/activity/route.ts | toolDescription | function | 452-543 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:428 |
| src/app/api/dashboard/activity/route.ts | asToolRecords | function | 545-560 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:242 |
| src/app/api/dashboard/activity/route.ts | asRecord | function | 562-566 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/dashboard/activity/route.ts:412, src/app/api/dashboard/activity/route.ts:512, src/app/api/dashboard/activity/route.ts:534, src/app/api/dashboard/activity/route.ts:548, src/app/api/dashboard/activity/route.ts:552 |
| src/app/api/dashboard/activity/route.ts | readToolTimestamp | function | 568-574 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/activity/route.ts:251 |
| src/app/api/dashboard/activity/route.ts | previewText | function | 576-582 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/dashboard/activity/route.ts:188, src/app/api/dashboard/activity/route.ts:271 |
| src/app/api/dashboard/route.ts | GET | function | 7-186 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/dashboard/route.ts | readQueryCount | function | 188-191 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/dashboard/route.ts:130 |
| src/app/api/inngest/route.ts | maxDuration | variable | 6-6 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/inngest/route.ts | GET | variable | 8-11 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/inngest/route.ts | POST | variable | 8-11 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/inngest/route.ts | PUT | variable | 8-11 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/ai/metadata/route.ts | ChatProvider | type | 18-26 | no | Next.js app route/page/layout entrypoint | 4 | src/app/api/integrations/ai/metadata/route.ts:28, src/app/api/integrations/ai/metadata/route.ts:48, src/app/api/integrations/ai/metadata/route.ts:130, src/app/api/integrations/ai/metadata/route.ts:187 |
| src/app/api/integrations/ai/metadata/route.ts | RuntimeAIConfig | type | 27-36 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/metadata/route.ts:129 |
| src/app/api/integrations/ai/metadata/route.ts | MetadataResponse | type | 38-42 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/metadata/route.ts:113 |
| src/app/api/integrations/ai/metadata/route.ts | trim | function | 44-46 | no | Next.js app route/page/layout entrypoint | 12 | src/app/api/integrations/ai/metadata/route.ts:45, src/app/api/integrations/ai/metadata/route.ts:45, src/app/api/integrations/ai/metadata/route.ts:133, src/app/api/integrations/ai/metadata/route.ts:143, src/app/api/integrations/ai/metadata/route.ts:149, src/app/api/integrations/ai/metadata/route.ts:150, ... 6 more |
| src/app/api/integrations/ai/metadata/route.ts | normalizeChatProvider | function | 48-58 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/metadata/route.ts:100 |
| src/app/api/integrations/ai/metadata/route.ts | POST | function | 60-63 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/ai/metadata/route.ts | handleRequest | function | 65-125 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/metadata/route.ts:62 |
| src/app/api/integrations/ai/metadata/route.ts | resolveLiveChatApiKey | function | 127-185 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/metadata/route.ts:101 |
| src/app/api/integrations/ai/metadata/route.ts | resolveLiveChatModels | function | 187-208 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/metadata/route.ts:107 |
| src/app/api/integrations/ai/test/route.ts | RuntimeAIConfig | type | 12-21 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/integrations/ai/test/route.ts:132, src/app/api/integrations/ai/test/route.ts:136 |
| src/app/api/integrations/ai/test/route.ts | logger | variable | 23-23 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/integrations/ai/test/route.ts:93, src/app/api/integrations/ai/test/route.ts:109 |
| src/app/api/integrations/ai/test/route.ts | trim | function | 25-27 | no | Next.js app route/page/layout entrypoint | 4 | src/app/api/integrations/ai/test/route.ts:26, src/app/api/integrations/ai/test/route.ts:26, src/app/api/integrations/ai/test/route.ts:80, src/app/api/integrations/ai/test/route.ts:137 |
| src/app/api/integrations/ai/test/route.ts | normalizeChatProvider | function | 29-39 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/test/route.ts:77 |
| src/app/api/integrations/ai/test/route.ts | POST | function | 41-129 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/ai/test/route.ts | buildRuntimeConfig | function | 131-146 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/ai/test/route.ts:86 |
| src/app/api/integrations/github/device/poll/route.ts | DEVICE_COOKIE_NAME | variable | 9-9 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/integrations/github/device/poll/route.ts:21, src/app/api/integrations/github/device/poll/route.ts:37, src/app/api/integrations/github/device/poll/route.ts:53 |
| src/app/api/integrations/github/device/poll/route.ts | DeviceCookiePayload | type | 11-18 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/integrations/github/device/poll/route.ts:29, src/app/api/integrations/github/device/poll/route.ts:50 |
| src/app/api/integrations/github/device/poll/route.ts | parseCookie | function | 20-33 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/github/device/poll/route.ts:73 |
| src/app/api/integrations/github/device/poll/route.ts | clearDeviceCookie | function | 35-46 | no | Next.js app route/page/layout entrypoint | 6 | src/app/api/integrations/github/device/poll/route.ts:75, src/app/api/integrations/github/device/poll/route.ts:87, src/app/api/integrations/github/device/poll/route.ts:111, src/app/api/integrations/github/device/poll/route.ts:140, src/app/api/integrations/github/device/poll/route.ts:160, src/app/api/integrations/github/device/poll/route.ts:168 |
| src/app/api/integrations/github/device/poll/route.ts | writeDeviceCookie | function | 48-65 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/github/device/poll/route.ts:133 |
| src/app/api/integrations/github/device/poll/route.ts | POST | function | 67-180 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/github/device/start/route.ts | DEVICE_COOKIE_NAME | variable | 7-7 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/github/device/start/route.ts:66 |
| src/app/api/integrations/github/device/start/route.ts | DeviceCookiePayload | type | 9-16 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/github/device/start/route.ts:50 |
| src/app/api/integrations/github/device/start/route.ts | POST | function | 18-86 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/github/disconnect/route.ts | POST | function | 7-44 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/github/token/route.ts | trimOrNull | function | 7-9 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/github/token/route.ts:32 |
| src/app/api/integrations/github/token/route.ts | POST | function | 11-63 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/vapi/metadata/route.ts | trimOrNull | function | 17-24 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/integrations/vapi/metadata/route.ts:254, src/app/api/integrations/vapi/metadata/route.ts:277, src/app/api/integrations/vapi/metadata/route.ts:279 |
| src/app/api/integrations/vapi/metadata/route.ts | findLinkedAssistantId | function | 26-35 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/vapi/metadata/route.ts:146 |
| src/app/api/integrations/vapi/metadata/route.ts | createEmptyFieldOptions | function | 37-51 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/vapi/metadata/route.ts:56 |
| src/app/api/integrations/vapi/metadata/route.ts | mergeVapiAssistantFieldOptions | function | 53-106 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/integrations/vapi/metadata/route.ts:168 |
| src/app/api/integrations/vapi/metadata/route.ts | addUniqueOption | function | 108-115 | no | Next.js app route/page/layout entrypoint | 8 | src/app/api/integrations/vapi/metadata/route.ts:63, src/app/api/integrations/vapi/metadata/route.ts:64, src/app/api/integrations/vapi/metadata/route.ts:65, src/app/api/integrations/vapi/metadata/route.ts:66, src/app/api/integrations/vapi/metadata/route.ts:67, src/app/api/integrations/vapi/metadata/route.ts:71, ... 2 more |
| src/app/api/integrations/vapi/metadata/route.ts | mergeStringList | function | 117-121 | no | Next.js app route/page/layout entrypoint | 8 | src/app/api/integrations/vapi/metadata/route.ts:74, src/app/api/integrations/vapi/metadata/route.ts:75, src/app/api/integrations/vapi/metadata/route.ts:80, src/app/api/integrations/vapi/metadata/route.ts:81, src/app/api/integrations/vapi/metadata/route.ts:86, src/app/api/integrations/vapi/metadata/route.ts:90, ... 2 more |
| src/app/api/integrations/vapi/metadata/route.ts | mergeStringMap | function | 123-133 | no | Next.js app route/page/layout entrypoint | 4 | src/app/api/integrations/vapi/metadata/route.ts:76, src/app/api/integrations/vapi/metadata/route.ts:82, src/app/api/integrations/vapi/metadata/route.ts:94, src/app/api/integrations/vapi/metadata/route.ts:99 |
| src/app/api/integrations/vapi/metadata/route.ts | loadVapiMetadata | function | 135-171 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/integrations/vapi/metadata/route.ts:210, src/app/api/integrations/vapi/metadata/route.ts:275 |
| src/app/api/integrations/vapi/metadata/route.ts | GET | function | 173-231 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/vapi/metadata/route.ts | POST | function | 233-293 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/whatsapp/metadata/route.ts | GET | function | 11-59 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/whatsapp/metadata/route.ts | POST | function | 61-112 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/integrations/whatsapp/metadata/route.ts | loadMetadata | function | 114-152 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/integrations/whatsapp/metadata/route.ts:53, src/app/api/integrations/whatsapp/metadata/route.ts:106 |
| src/app/api/invite/[token]/route.ts | hashToken | function | 6-8 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/invite/[token]/route.ts:16, src/app/api/invite/[token]/route.ts:57 |
| src/app/api/invite/[token]/route.ts | GET | function | 11-44 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/invite/[token]/route.ts | POST | function | 47-119 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | PATCH | function | 13-77 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | DELETE | function | 79-113 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | resolveKnowledgeAccess | function | 115-142 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/knowledge-base/documents/[documentId]/route.ts:17, src/app/api/knowledge-base/documents/[documentId]/route.ts:83 |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | has | function | 144-146 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/knowledge-base/documents/[documentId]/route.ts:47, src/app/api/knowledge-base/documents/[documentId]/route.ts:48, src/app/api/knowledge-base/documents/[documentId]/route.ts:49, src/app/api/knowledge-base/documents/[documentId]/route.ts:50, src/app/api/knowledge-base/documents/[documentId]/route.ts:51 |
| src/app/api/knowledge-base/documents/[documentId]/route.ts | readOptionalString | function | 148-150 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/knowledge-base/documents/[documentId]/route.ts:23, src/app/api/knowledge-base/documents/[documentId]/route.ts:47, src/app/api/knowledge-base/documents/[documentId]/route.ts:48, src/app/api/knowledge-base/documents/[documentId]/route.ts:49, src/app/api/knowledge-base/documents/[documentId]/route.ts:50 |
| src/app/api/knowledge-base/route.ts | GET | function | 9-26 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/route.ts | POST | function | 28-76 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/test/route.ts | POST | function | 11-59 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/upload/route.ts | maxDuration | variable | 27-27 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/upload/route.ts | MAX_FILE_SIZE | variable | 29-29 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/knowledge-base/upload/route.ts:160, src/app/api/knowledge-base/upload/route.ts:165 |
| src/app/api/knowledge-base/upload/route.ts | logger | variable | 30-30 | no | Next.js app route/page/layout entrypoint | 24 | src/app/api/knowledge-base/upload/route.ts:41, src/app/api/knowledge-base/upload/route.ts:54, src/app/api/knowledge-base/upload/route.ts:72, src/app/api/knowledge-base/upload/route.ts:81, src/app/api/knowledge-base/upload/route.ts:100, src/app/api/knowledge-base/upload/route.ts:121, ... 18 more |
| src/app/api/knowledge-base/upload/route.ts | getSupabase | function | 32-34 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/knowledge-base/upload/route.ts:415 |
| src/app/api/knowledge-base/upload/route.ts | POST | function | 36-363 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/knowledge-base/upload/route.ts | readJsonPayload | function | 365-382 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/knowledge-base/upload/route.ts:97 |
| src/app/api/knowledge-base/upload/route.ts | readMultipartPayload | function | 384-400 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/knowledge-base/upload/route.ts:98 |
| src/app/api/knowledge-base/upload/route.ts | uploadKnowledgeFile | function | 402-491 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/knowledge-base/upload/route.ts:214 |
| src/app/api/leads/[id]/memory/rebuild/route.ts | dynamic | variable | 16-16 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/[id]/memory/rebuild/route.ts | POST | function | 18-150 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/[id]/memory/rebuild/route.ts | readRequestJson | function | 152-158 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/leads/[id]/memory/rebuild/route.ts:34 |
| src/app/api/leads/[id]/route.ts | GET | function | 14-89 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/[id]/route.ts | PATCH | function | 91-213 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/export/route.ts | GET | function | 14-63 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/export/route.ts | POST | function | 66-213 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/export/route.ts | escapeCsv | function | 215-220 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/leads/export/route.ts:41, src/app/api/leads/export/route.ts:42, src/app/api/leads/export/route.ts:43, src/app/api/leads/export/route.ts:44, src/app/api/leads/export/route.ts:47 |
| src/app/api/leads/export/route.ts | parseCsv | function | 222-254 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/leads/export/route.ts:90 |
| src/app/api/leads/export/route.ts | findIndex | function | 256-260 | no | Next.js app route/page/layout entrypoint | 12 | src/app/api/leads/export/route.ts:99, src/app/api/leads/export/route.ts:100, src/app/api/leads/export/route.ts:101, src/app/api/leads/export/route.ts:102, src/app/api/leads/export/route.ts:103, src/app/api/leads/export/route.ts:104, ... 6 more |
| src/app/api/leads/export/route.ts | safeJsonParse | function | 262-269 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/leads/export/route.ts:284 |
| src/app/api/leads/export/route.ts | readBoolean | function | 271-274 | no | Next.js app route/page/layout entrypoint | 4 | src/app/api/leads/export/route.ts:128, src/app/api/leads/export/route.ts:129, src/app/api/leads/export/route.ts:130, src/app/api/leads/export/route.ts:133 |
| src/app/api/leads/export/route.ts | buildImportMetadata | function | 276-307 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/leads/export/route.ts:157 |
| src/app/api/leads/export/route.ts | buildRealEstateProfileFromRow | function | 309-351 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/leads/export/route.ts:175 |
| src/app/api/leads/route.ts | GET | function | 13-73 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/route.ts | POST | function | 75-175 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/leads/route.ts | resolveLeadWriteAccess | function | 177-204 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/leads/route.ts:76 |
| src/app/api/notifications/route.ts | GET | function | 6-44 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/notifications/route.ts | PUT | function | 47-86 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/prompt-preview/route.ts | GET | function | 30-215 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/prompt-preview/route.ts | objectToStringRecord | function | 217-221 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/prompt-preview/route.ts:160 |
| src/app/api/sequences/[id]/route.ts | GET | function | 8-51 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/sequences/[id]/route.ts | PUT | function | 53-176 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/sequences/[id]/route.ts | DELETE | function | 178-202 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/sequences/route.ts | GET | function | 9-50 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/sequences/route.ts | POST | function | 52-136 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/settings/readiness/route.ts | GET | function | 7-23 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/settings/route.ts | trimOrNull | function | 25-32 | no | Next.js app route/page/layout entrypoint | 37 | src/app/api/settings/route.ts:367, src/app/api/settings/route.ts:369, src/app/api/settings/route.ts:381, src/app/api/settings/route.ts:382, src/app/api/settings/route.ts:392, src/app/api/settings/route.ts:394, ... 31 more |
| src/app/api/settings/route.ts | normalizeChatProvider | function | 34-48 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/settings/route.ts:679 |
| src/app/api/settings/route.ts | getAppBaseUrl | function | 50-56 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/settings/route.ts:638, src/app/api/settings/route.ts:849 |
| src/app/api/settings/route.ts | logger | variable | 58-58 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/settings/route.ts:329, src/app/api/settings/route.ts:749, src/app/api/settings/route.ts:783 |
| src/app/api/settings/route.ts | getErrorMessage | function | 60-62 | no | Next.js app route/page/layout entrypoint | 4 | src/app/api/settings/route.ts:69, src/app/api/settings/route.ts:87, src/app/api/settings/route.ts:331, src/app/api/settings/route.ts:753 |
| src/app/api/settings/route.ts | isDatabaseSchemaError | function | 64-80 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/settings/route.ts:89, src/app/api/settings/route.ts:787, src/app/api/settings/route.ts:797 |
| src/app/api/settings/route.ts | explainAISettingsError | function | 82-116 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/settings/route.ts:757, src/app/api/settings/route.ts:791 |
| src/app/api/settings/route.ts | GET | function | 119-335 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/settings/route.ts | PUT | function | 337-916 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/stripe/checkout/route.ts | POST | function | 4-12 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/stripe/portal/route.ts | POST | function | 4-12 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/stripe/webhook/route.ts | POST | function | 3-8 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/team/[memberId]/route.ts | PATCH | function | 5-16 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/team/[memberId]/route.ts | DELETE | function | 19-30 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/team/invitations/[inviteId]/route.ts | DELETE | function | 5-16 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/team/route.ts | GET | function | 7-38 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/team/route.ts | POST | function | 41-48 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/templates/route.ts | GET | function | 11-37 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/templates/route.ts | POST | function | 39-111 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/templates/route.ts | PUT | function | 113-154 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/templates/route.ts | DELETE | function | 156-183 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/test/simulate/route.ts | POST | function | 14-69 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/vapi/browser-assistant/route.ts | GET | function | 8-45 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/vapi/tools/book/route.ts | BookingPayload | type | 7-13 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/book/route.ts:15, src/app/api/vapi/tools/book/route.ts:34 |
| src/app/api/vapi/tools/book/route.ts | readBookingPayload | function | 15-29 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/book/route.ts:85, src/app/api/vapi/tools/book/route.ts:91 |
| src/app/api/vapi/tools/book/route.ts | bookLead | function | 31-65 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/book/route.ts:82, src/app/api/vapi/tools/book/route.ts:88 |
| src/app/api/vapi/tools/book/route.ts | POST | function | 67-95 | yes | Next.js app route/page/layout entrypoint | 1 | src/lib/test-simulator/full-customer-journey.ts:168 |
| src/app/api/vapi/tools/finalize-call/route.ts | getAuthHeader | function | 18-20 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/vapi/tools/finalize-call/route.ts:33 |
| src/app/api/vapi/tools/finalize-call/route.ts | POST | function | 22-93 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/vapi/tools/handoff/route.ts | requestHumanHandoff | function | 9-76 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/handoff/route.ts:101, src/app/api/vapi/tools/handoff/route.ts:107 |
| src/app/api/vapi/tools/handoff/route.ts | readHandoffPayload | function | 78-84 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/handoff/route.ts:104, src/app/api/vapi/tools/handoff/route.ts:110 |
| src/app/api/vapi/tools/handoff/route.ts | POST | function | 86-114 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/vapi/tools/handoff/route.ts | mapHandoffReason | function | 116-129 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/vapi/tools/handoff/route.ts:15 |
| src/app/api/vapi/tools/interaction-memory/route.ts | VAPI_MEMORY_FETCH_LIMITS | variable | 10-17 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/vapi/tools/interaction-memory/route.ts:32 |
| src/app/api/vapi/tools/interaction-memory/route.ts | VAPI_MEMORY_FORMAT_LIMITS | variable | 19-22 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/vapi/tools/interaction-memory/route.ts:39 |
| src/app/api/vapi/tools/interaction-memory/route.ts | lookupInteractionMemory | function | 24-47 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/interaction-memory/route.ts:67, src/app/api/vapi/tools/interaction-memory/route.ts:73 |
| src/app/api/vapi/tools/interaction-memory/route.ts | readQuery | function | 49-53 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/interaction-memory/route.ts:70, src/app/api/vapi/tools/interaction-memory/route.ts:76 |
| src/app/api/vapi/tools/interaction-memory/route.ts | POST | function | 55-80 | yes | Next.js app route/page/layout entrypoint | 1 | src/lib/test-simulator/full-customer-journey.ts:115 |
| src/app/api/vapi/tools/lead-status/route.ts | readLeadStatusPayload | function | 7-14 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/lead-status/route.ts:32, src/app/api/vapi/tools/lead-status/route.ts:41 |
| src/app/api/vapi/tools/lead-status/route.ts | POST | function | 16-53 | yes | Next.js app route/page/layout entrypoint | 1 | src/lib/test-simulator/full-customer-journey.ts:198 |
| src/app/api/vapi/tools/rag/route.ts | RagContext | type | 10-12 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/vapi/tools/rag/route.ts:112 |
| src/app/api/vapi/tools/rag/route.ts | normalizeVapiMaxResults | function | 14-21 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/rag/route.ts:62, src/app/api/vapi/tools/rag/route.ts:138 |
| src/app/api/vapi/tools/rag/route.ts | handlePreToolBody | function | 23-109 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/vapi/tools/rag/route.ts:117, src/app/api/vapi/tools/rag/route.ts:118 |
| src/app/api/vapi/tools/rag/route.ts | POST | function | 111-163 | yes | Next.js app route/page/layout entrypoint | 1 | src/lib/test-simulator/full-customer-journey.ts:141 |
| src/app/api/webhooks/bolna/route.ts | getAuthHeader | function | 19-25 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/webhooks/bolna/route.ts:84, src/app/api/webhooks/bolna/route.ts:86 |
| src/app/api/webhooks/bolna/route.ts | readString | function | 27-35 | no | Next.js app route/page/layout entrypoint | 5 | src/app/api/webhooks/bolna/route.ts:50, src/app/api/webhooks/bolna/route.ts:52, src/app/api/webhooks/bolna/route.ts:103, src/app/api/webhooks/bolna/route.ts:104, src/app/api/webhooks/bolna/route.ts:106 |
| src/app/api/webhooks/bolna/route.ts | readNestedRecord | function | 37-45 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/webhooks/bolna/route.ts:98, src/app/api/webhooks/bolna/route.ts:99, src/app/api/webhooks/bolna/route.ts:100 |
| src/app/api/webhooks/bolna/route.ts | buildExternalEventId | function | 47-65 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/bolna/route.ts:107 |
| src/app/api/webhooks/bolna/route.ts | POST | function | 67-207 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/webhooks/vapi/route.ts | getAuthHeader | function | 16-18 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/webhooks/vapi/route.ts:93, src/app/api/webhooks/vapi/route.ts:95 |
| src/app/api/webhooks/vapi/route.ts | isTranscriptMessage | function | 20-25 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/webhooks/vapi/route.ts:43, src/app/api/webhooks/vapi/route.ts:106 |
| src/app/api/webhooks/vapi/route.ts | isFinalTranscriptMessage | function | 27-38 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/vapi/route.ts:106 |
| src/app/api/webhooks/vapi/route.ts | buildExternalEventId | function | 40-74 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/vapi/route.ts:115 |
| src/app/api/webhooks/vapi/route.ts | POST | function | 76-220 | yes | Next.js app route/page/layout entrypoint | 2 | src/lib/test-simulator/full-customer-journey.ts:227, src/lib/test-simulator/sequence-smoke.ts:220 |
| src/app/api/webhooks/whatsapp/route.ts | maxDuration | variable | 34-34 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/webhooks/whatsapp/route.ts | WHATSAPP_QUEUE_KICK_SOURCE | variable | 36-36 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/webhooks/whatsapp/route.ts:69, src/app/api/webhooks/whatsapp/route.ts:817 |
| src/app/api/webhooks/whatsapp/route.ts | WHATSAPP_QUEUE_KICK_TIMEOUT_MS | variable | 37-37 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:818 |
| src/app/api/webhooks/whatsapp/route.ts | WHATSAPP_READ_RECEIPT_TIMEOUT_MS | variable | 38-38 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:117 |
| src/app/api/webhooks/whatsapp/route.ts | WHATSAPP_GRAPH_API_URL | variable | 39-39 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:109 |
| src/app/api/webhooks/whatsapp/route.ts | QueuedWhatsAppAiJobDispatch | type | 41-43 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:362 |
| src/app/api/webhooks/whatsapp/route.ts | recordQueueDispatchFailureDiagnostics | function | 45-87 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:834 |
| src/app/api/webhooks/whatsapp/route.ts | markInboundMessageAsReadSafely | function | 89-151 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:491 |
| src/app/api/webhooks/whatsapp/route.ts | refreshLeadMemorySafely | function | 153-173 | no | Next.js app route/page/layout entrypoint | 3 | src/app/api/webhooks/whatsapp/route.ts:759, src/app/api/webhooks/whatsapp/route.ts:774, src/app/api/webhooks/whatsapp/route.ts:788 |
| src/app/api/webhooks/whatsapp/route.ts | collectStatusUpdates | function | 175-201 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:349 |
| src/app/api/webhooks/whatsapp/route.ts | mapWhatsAppDeliveryStatus | function | 203-214 | no | Next.js app route/page/layout entrypoint | 1 | src/app/api/webhooks/whatsapp/route.ts:414 |
| src/app/api/webhooks/whatsapp/route.ts | verifyWebhookForPhoneId | function | 216-265 | no | Next.js app route/page/layout entrypoint | 2 | src/app/api/webhooks/whatsapp/route.ts:383, src/app/api/webhooks/whatsapp/route.ts:473 |
| src/app/api/webhooks/whatsapp/route.ts | GET | function | 267-315 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/webhooks/whatsapp/route.ts | POST | function | 317-863 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/whatsapp/embedded-signup/route.ts | POST | function | 9-66 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/whatsapp/embedded-signup/route.ts | GET | function | 69-75 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/workspaces/route.ts | GET | function | 9-14 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/workspaces/route.ts | POST | function | 17-22 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/workspaces/route.ts | DELETE | function | 25-82 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/api/workspaces/switch/route.ts | POST | function | 6-31 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/error.tsx | Error | function | 5-41 | yes | Next.js app route/page/layout entrypoint | 1 | src/app/error.tsx:9 |
| src/app/layout.tsx | metadata | variable | 5-9 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/layout.tsx | RootLayout | function | 11-24 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/not-found.tsx | NotFound | function | 3-29 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/page.tsx | HomePage | function | 6-22 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/privacy/page.tsx | PrivacyPage | function | 4-96 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/app/terms/page.tsx | TermsPage | function | 4-89 | yes | Next.js app route/page/layout entrypoint | 0 |  |
| src/components/admin/customer-access-manager.tsx | MemberRole | type | 6-6 | no |  | 5 | src/components/admin/customer-access-manager.tsx:10, src/components/admin/customer-access-manager.tsx:27, src/components/admin/customer-access-manager.tsx:36, src/components/admin/customer-access-manager.tsx:358, src/components/admin/customer-access-manager.tsx:461 |
| src/components/admin/customer-access-manager.tsx | WorkspaceAccessMember | type | 8-21 | no |  | 6 | src/components/admin/customer-access-manager.tsx:63, src/components/admin/customer-access-manager.tsx:80, src/components/admin/customer-access-manager.tsx:94, src/components/admin/customer-access-manager.tsx:112, src/components/admin/customer-access-manager.tsx:154, src/components/admin/customer-access-manager.tsx:196 |
| src/components/admin/customer-access-manager.tsx | MemberDraft | type | 23-29 | no |  | 3 | src/components/admin/customer-access-manager.tsx:63, src/components/admin/customer-access-manager.tsx:81, src/components/admin/customer-access-manager.tsx:96 |
| src/components/admin/customer-access-manager.tsx | CreateAccountForm | type | 31-37 | no |  | 2 | src/components/admin/customer-access-manager.tsx:39, src/components/admin/customer-access-manager.tsx:86 |
| src/components/admin/customer-access-manager.tsx | EMPTY_FORM | variable | 39-45 | no |  | 2 | src/components/admin/customer-access-manager.tsx:86, src/components/admin/customer-access-manager.tsx:163 |
| src/components/admin/customer-access-manager.tsx | randomPassword | function | 47-61 | no |  | 2 | src/components/admin/customer-access-manager.tsx:383, src/components/admin/customer-access-manager.tsx:473 |
| src/components/admin/customer-access-manager.tsx | toDraft | function | 63-71 | no |  | 1 | src/components/admin/customer-access-manager.tsx:97 |
| src/components/admin/customer-access-manager.tsx | CustomerAccessManager | function | 73-523 | yes |  | 1 | src/app/(admin)/admin/customers/[id]/page.tsx:360 |
| src/components/admin/customer-access-manager.tsx | Field | function | 525-555 | no |  | 8 | src/components/admin/customer-access-manager.tsx:316, src/components/admin/customer-access-manager.tsx:326, src/components/admin/customer-access-manager.tsx:336, src/components/admin/customer-access-manager.tsx:364, src/components/admin/customer-access-manager.tsx:438, src/components/admin/customer-access-manager.tsx:443, ... 2 more |
| src/components/admin/customer-access-manager.tsx | SelectField | function | 557-584 | no |  | 2 | src/components/admin/customer-access-manager.tsx:346, src/components/admin/customer-access-manager.tsx:453 |
| src/components/agents/agent-blueprint-node.tsx | AgentBlueprintNodeData | type | 7-20 | yes |  | 13 | src/components/agents/agent-blueprint-node.tsx:22, src/components/agents/agent-blueprint-node.tsx:37, src/components/agents/agent-blueprint-node.tsx:48, src/components/agents/agent-transparency-client.tsx:171, src/components/agents/agent-transparency-client.tsx:390, src/components/agents/agent-transparency-client.tsx:618, ... 7 more |
| src/components/agents/agent-blueprint-node.tsx | toneClasses | variable | 22-35 | no |  | 1 | src/components/agents/agent-blueprint-node.tsx:53 |
| src/components/agents/agent-blueprint-node.tsx | badgeClasses | variable | 37-44 | no |  | 1 | src/components/agents/agent-blueprint-node.tsx:65 |
| src/components/agents/agent-blueprint-node.tsx | AgentBlueprintNode | function | 46-101 | yes |  | 2 | src/components/agents/agent-transparency-client.tsx:42, src/components/ai-traces/trace-detail-client.tsx:32 |
| src/components/agents/agent-transparency-client.tsx | LeadOption | type | 33-39 | no |  | 1 | src/components/agents/agent-transparency-client.tsx:68 |
| src/components/agents/agent-transparency-client.tsx | nodeTypes | variable | 41-43 | no |  | 1 | src/components/agents/agent-transparency-client.tsx:375 |
| src/components/agents/agent-transparency-client.tsx | toneCardClasses | variable | 45-52 | no |  | 1 | src/components/agents/agent-transparency-client.tsx:946 |
| src/components/agents/agent-transparency-client.tsx | toneBadgeClasses | variable | 54-61 | no |  | 2 | src/components/agents/agent-transparency-client.tsx:362, src/components/agents/agent-transparency-client.tsx:953 |
| src/components/agents/agent-transparency-client.tsx | AgentTransparencyClient | function | 63-615 | yes |  | 1 | src/app/(dashboard)/dashboard/agents/[agentId]/page.tsx:21 |
| src/components/agents/agent-transparency-client.tsx | buildBlueprintGraph | function | 617-830 | no |  | 1 | src/components/agents/agent-transparency-client.tsx:174 |
| src/components/agents/agent-transparency-client.tsx | createEdge | function | 832-845 | no |  | 7 | src/components/agents/agent-transparency-client.tsx:670, src/components/agents/agent-transparency-client.tsx:719, src/components/agents/agent-transparency-client.tsx:744, src/components/agents/agent-transparency-client.tsx:754, src/components/agents/agent-transparency-client.tsx:783, src/components/agents/agent-transparency-client.tsx:792, ... 1 more |
| src/components/agents/agent-transparency-client.tsx | previewBullets | function | 847-856 | no |  | 2 | src/components/agents/agent-transparency-client.tsx:663, src/components/agents/agent-transparency-client.tsx:712 |
| src/components/agents/agent-transparency-client.tsx | miniMapColor | function | 858-874 | no |  | 1 | src/components/agents/agent-transparency-client.tsx:390 |
| src/components/agents/agent-transparency-client.tsx | formatTokenLabel | function | 876-880 | no |  | 9 | src/components/agents/agent-transparency-client.tsx:239, src/components/agents/agent-transparency-client.tsx:429, src/components/agents/agent-transparency-client.tsx:448, src/components/agents/agent-transparency-client.tsx:472, src/components/agents/agent-transparency-client.tsx:486, src/components/agents/agent-transparency-client.tsx:662, ... 3 more |
| src/components/agents/agent-transparency-client.tsx | StatChip | function | 882-900 | no |  | 3 | src/components/agents/agent-transparency-client.tsx:254, src/components/agents/agent-transparency-client.tsx:259, src/components/agents/agent-transparency-client.tsx:264 |
| src/components/agents/agent-transparency-client.tsx | DetailSection | function | 902-927 | no |  | 12 | src/components/agents/agent-transparency-client.tsx:406, src/components/agents/agent-transparency-client.tsx:414, src/components/agents/agent-transparency-client.tsx:416, src/components/agents/agent-transparency-client.tsx:433, src/components/agents/agent-transparency-client.tsx:437, src/components/agents/agent-transparency-client.tsx:454, ... 6 more |
| src/components/agents/agent-transparency-client.tsx | SurfaceCard | function | 929-968 | no |  | 2 | src/components/agents/agent-transparency-client.tsx:423, src/components/agents/agent-transparency-client.tsx:444 |
| src/components/ai-traces/trace-detail-client.tsx | nodeTypes | variable | 31-33 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:373 |
| src/components/ai-traces/trace-detail-client.tsx | statusClasses | variable | 35-40 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:285 |
| src/components/ai-traces/trace-detail-client.tsx | toneCardClasses | variable | 42-49 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:425 |
| src/components/ai-traces/trace-detail-client.tsx | toneBadgeClasses | variable | 51-58 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:432 |
| src/components/ai-traces/trace-detail-client.tsx | TraceDetailClient | function | 60-635 | yes |  | 1 | src/app/(dashboard)/dashboard/ai-traces/[traceId]/page.tsx:10 |
| src/components/ai-traces/trace-detail-client.tsx | DetailSection | function | 637-660 | no |  | 12 | src/components/ai-traces/trace-detail-client.tsx:404, src/components/ai-traces/trace-detail-client.tsx:412, src/components/ai-traces/trace-detail-client.tsx:414, src/components/ai-traces/trace-detail-client.tsx:447, src/components/ai-traces/trace-detail-client.tsx:451, src/components/ai-traces/trace-detail-client.tsx:507, ... 6 more |
| src/components/ai-traces/trace-detail-client.tsx | Metric | function | 662-671 | no |  | 4 | src/components/ai-traces/trace-detail-client.tsx:314, src/components/ai-traces/trace-detail-client.tsx:315, src/components/ai-traces/trace-detail-client.tsx:319, src/components/ai-traces/trace-detail-client.tsx:325 |
| src/components/ai-traces/trace-detail-client.tsx | TraceMetric | function | 673-680 | no |  | 6 | src/components/ai-traces/trace-detail-client.tsx:466, src/components/ai-traces/trace-detail-client.tsx:467, src/components/ai-traces/trace-detail-client.tsx:471, src/components/ai-traces/trace-detail-client.tsx:479, src/components/ai-traces/trace-detail-client.tsx:483, src/components/ai-traces/trace-detail-client.tsx:487 |
| src/components/ai-traces/trace-detail-client.tsx | EmptyState | function | 682-688 | no |  | 3 | src/components/ai-traces/trace-detail-client.tsx:505, src/components/ai-traces/trace-detail-client.tsx:534, src/components/ai-traces/trace-detail-client.tsx:581 |
| src/components/ai-traces/trace-detail-client.tsx | edge | function | 690-702 | no |  | 6 | src/components/ai-traces/trace-detail-client.tsx:223, src/components/ai-traces/trace-detail-client.tsx:224, src/components/ai-traces/trace-detail-client.tsx:225, src/components/ai-traces/trace-detail-client.tsx:226, src/components/ai-traces/trace-detail-client.tsx:227, src/components/ai-traces/trace-detail-client.tsx:228 |
| src/components/ai-traces/trace-detail-client.tsx | miniMapColor | function | 704-719 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:388 |
| src/components/ai-traces/trace-detail-client.tsx | truncate | function | 721-726 | no |  | 2 | src/components/ai-traces/trace-detail-client.tsx:130, src/components/ai-traces/trace-detail-client.tsx:529 |
| src/components/ai-traces/trace-detail-client.tsx | formatDateTime | function | 728-733 | no |  | 3 | src/components/ai-traces/trace-detail-client.tsx:314, src/components/ai-traces/trace-detail-client.tsx:317, src/components/ai-traces/trace-detail-client.tsx:322 |
| src/components/ai-traces/trace-detail-client.tsx | describeFallback | function | 735-743 | no |  | 2 | src/components/ai-traces/trace-detail-client.tsx:215, src/components/ai-traces/trace-detail-client.tsx:327 |
| src/components/ai-traces/trace-detail-client.tsx | readTraceMemory | function | 745-762 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:233 |
| src/components/ai-traces/trace-detail-client.tsx | readString | function | 764-766 | no |  | 1 | src/components/ai-traces/trace-detail-client.tsx:753 |
| src/components/ai-traces/trace-detail-client.tsx | readNumber | function | 768-770 | no |  | 2 | src/components/ai-traces/trace-detail-client.tsx:758, src/components/ai-traces/trace-detail-client.tsx:759 |
| src/components/ai-traces/trace-list-client.tsx | statusClasses | variable | 10-15 | no |  | 1 | src/components/ai-traces/trace-list-client.tsx:205 |
| src/components/ai-traces/trace-list-client.tsx | TraceListClient | function | 17-266 | yes |  | 1 | src/app/(dashboard)/dashboard/ai-traces/page.tsx:4 |
| src/components/ai-traces/trace-list-client.tsx | SummaryCard | function | 268-277 | no |  | 4 | src/components/ai-traces/trace-list-client.tsx:133, src/components/ai-traces/trace-list-client.tsx:134, src/components/ai-traces/trace-list-client.tsx:135, src/components/ai-traces/trace-list-client.tsx:136 |
| src/components/ai-traces/trace-list-client.tsx | Metric | function | 279-288 | no |  | 3 | src/components/ai-traces/trace-list-client.tsx:242, src/components/ai-traces/trace-list-client.tsx:243, src/components/ai-traces/trace-list-client.tsx:247 |
| src/components/ai-traces/trace-list-client.tsx | formatDateTime | function | 290-295 | no |  | 1 | src/components/ai-traces/trace-list-client.tsx:230 |
| src/components/auth/portal-login-card.tsx | PortalMode | type | 8-8 | no |  | 2 | src/components/auth/portal-login-card.tsx:15, src/components/auth/portal-login-card.tsx:140 |
| src/components/auth/portal-login-card.tsx | PortalLoginCardContent | function | 10-137 | no |  | 1 | src/components/auth/portal-login-card.tsx:146 |
| src/components/auth/portal-login-card.tsx | PortalLoginCard | function | 139-149 | yes |  | 2 | src/app/(admin)/admin/page.tsx:28, src/app/page.tsx:16 |
| src/components/dashboard/dashboard-shell.tsx | MemberRole | type | 37-37 | no |  | 4 | src/components/dashboard/dashboard-shell.tsx:43, src/components/dashboard/dashboard-shell.tsx:47, src/components/dashboard/dashboard-shell.tsx:48, src/components/dashboard/dashboard-shell.tsx:88 |
| src/components/dashboard/dashboard-shell.tsx | NavItem | type | 38-45 | no |  | 2 | src/components/dashboard/dashboard-shell.tsx:57, src/components/dashboard/dashboard-shell.tsx:78 |
| src/components/dashboard/dashboard-shell.tsx | hasRole | function | 47-55 | no |  | 1 | src/components/dashboard/dashboard-shell.tsx:102 |
| src/components/dashboard/dashboard-shell.tsx | navItems | variable | 57-76 | no |  | 1 | src/components/dashboard/dashboard-shell.tsx:99 |
| src/components/dashboard/dashboard-shell.tsx | navSections | variable | 78-78 | no |  | 1 | src/components/dashboard/dashboard-shell.tsx:152 |
| src/components/dashboard/dashboard-shell.tsx | DashboardShell | function | 80-245 | yes |  | 2 | src/app/(dashboard)/layout.tsx:15, src/app/(dashboard)/layout.tsx:21 |
| src/components/dashboard/live-activity-card.tsx | ActivitySeverity | type | 20-20 | no |  | 4 | src/components/dashboard/live-activity-card.tsx:25, src/components/dashboard/live-activity-card.tsx:49, src/components/dashboard/live-activity-card.tsx:57, src/components/dashboard/live-activity-card.tsx:239 |
| src/components/dashboard/live-activity-card.tsx | DashboardActivityItem | type | 22-37 | no |  | 4 | src/components/dashboard/live-activity-card.tsx:40, src/components/dashboard/live-activity-card.tsx:66, src/components/dashboard/live-activity-card.tsx:252, src/components/dashboard/live-activity-card.tsx:311 |
| src/components/dashboard/live-activity-card.tsx | ActivityResponse | type | 39-47 | no |  | 1 | src/components/dashboard/live-activity-card.tsx:87 |
| src/components/dashboard/live-activity-card.tsx | severityClasses | variable | 49-55 | no |  | 2 | src/components/dashboard/live-activity-card.tsx:244, src/components/dashboard/live-activity-card.tsx:271 |
| src/components/dashboard/live-activity-card.tsx | dotClasses | variable | 57-63 | no |  | 1 | src/components/dashboard/live-activity-card.tsx:259 |
| src/components/dashboard/live-activity-card.tsx | LiveActivityCard | function | 65-237 | yes |  | 1 | src/app/(dashboard)/dashboard/page.tsx:236 |
| src/components/dashboard/live-activity-card.tsx | Pill | function | 239-250 | no |  | 3 | src/components/dashboard/live-activity-card.tsx:166, src/components/dashboard/live-activity-card.tsx:167, src/components/dashboard/live-activity-card.tsx:168 |
| src/components/dashboard/live-activity-card.tsx | ActivityRow | function | 252-309 | no |  | 1 | src/components/dashboard/live-activity-card.tsx:230 |
| src/components/dashboard/live-activity-card.tsx | ActivityIcon | function | 311-332 | no |  | 1 | src/components/dashboard/live-activity-card.tsx:274 |
| src/components/dashboard/live-activity-card.tsx | formatClock | function | 334-340 | no |  | 1 | src/components/dashboard/live-activity-card.tsx:186 |
| src/components/dashboard/live-activity-card.tsx | formatRelative | function | 342-372 | no |  | 1 | src/components/dashboard/live-activity-card.tsx:278 |
| src/components/dashboard/reliability-control-room.tsx | RecoveryResponse | type | 16-18 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:145 |
| src/components/dashboard/reliability-control-room.tsx | RecoveryView | type | 20-42 | no |  | 4 | src/components/dashboard/reliability-control-room.tsx:17, src/components/dashboard/reliability-control-room.tsx:127, src/components/dashboard/reliability-control-room.tsx:376, src/components/dashboard/reliability-control-room.tsx:643 |
| src/components/dashboard/reliability-control-room.tsx | QueueTotals | type | 44-51 | no |  | 2 | src/components/dashboard/reliability-control-room.tsx:30, src/components/dashboard/reliability-control-room.tsx:53 |
| src/components/dashboard/reliability-control-room.tsx | QueueTypeState | type | 53-57 | no |  | 3 | src/components/dashboard/reliability-control-room.tsx:31, src/components/dashboard/reliability-control-room.tsx:32, src/components/dashboard/reliability-control-room.tsx:400 |
| src/components/dashboard/reliability-control-room.tsx | WorkerTimestamp | type | 59-66 | no |  | 4 | src/components/dashboard/reliability-control-room.tsx:25, src/components/dashboard/reliability-control-room.tsx:26, src/components/dashboard/reliability-control-room.tsx:27, src/components/dashboard/reliability-control-room.tsx:650 |
| src/components/dashboard/reliability-control-room.tsx | LeadSnapshot | type | 68-75 | no |  | 3 | src/components/dashboard/reliability-control-room.tsx:85, src/components/dashboard/reliability-control-room.tsx:104, src/components/dashboard/reliability-control-room.tsx:657 |
| src/components/dashboard/reliability-control-room.tsx | DeadLetterJob | type | 77-94 | no |  | 2 | src/components/dashboard/reliability-control-room.tsx:40, src/components/dashboard/reliability-control-room.tsx:451 |
| src/components/dashboard/reliability-control-room.tsx | ProviderEventItem | type | 96-118 | no |  | 2 | src/components/dashboard/reliability-control-room.tsx:41, src/components/dashboard/reliability-control-room.tsx:520 |
| src/components/dashboard/reliability-control-room.tsx | ActionState | type | 120-124 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:131 |
| src/components/dashboard/reliability-control-room.tsx | ReliabilityControlRoom | function | 126-347 | yes |  | 1 | src/app/(dashboard)/dashboard/page.tsx:234 |
| src/components/dashboard/reliability-control-room.tsx | HealthTile | function | 349-374 | no |  | 4 | src/components/dashboard/reliability-control-room.tsx:268, src/components/dashboard/reliability-control-room.tsx:274, src/components/dashboard/reliability-control-room.tsx:280, src/components/dashboard/reliability-control-room.tsx:292 |
| src/components/dashboard/reliability-control-room.tsx | WorkerPanel | function | 376-398 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:306 |
| src/components/dashboard/reliability-control-room.tsx | QueueByTypeTable | function | 400-443 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:307 |
| src/components/dashboard/reliability-control-room.tsx | DeadLetterList | function | 445-513 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:311 |
| src/components/dashboard/reliability-control-room.tsx | ProviderEventList | function | 515-586 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:334 |
| src/components/dashboard/reliability-control-room.tsx | ActionButton | function | 588-612 | no |  | 3 | src/components/dashboard/reliability-control-room.tsx:491, src/components/dashboard/reliability-control-room.tsx:498, src/components/dashboard/reliability-control-room.tsx:572 |
| src/components/dashboard/reliability-control-room.tsx | ListHeader | function | 614-621 | no |  | 2 | src/components/dashboard/reliability-control-room.tsx:458, src/components/dashboard/reliability-control-room.tsx:526 |
| src/components/dashboard/reliability-control-room.tsx | EmptyState | function | 623-630 | no |  | 3 | src/components/dashboard/reliability-control-room.tsx:408, src/components/dashboard/reliability-control-room.tsx:460, src/components/dashboard/reliability-control-room.tsx:528 |
| src/components/dashboard/reliability-control-room.tsx | Fact | function | 632-641 | no |  | 5 | src/components/dashboard/reliability-control-room.tsx:381, src/components/dashboard/reliability-control-room.tsx:382, src/components/dashboard/reliability-control-room.tsx:386, src/components/dashboard/reliability-control-room.tsx:390, src/components/dashboard/reliability-control-room.tsx:394 |
| src/components/dashboard/reliability-control-room.tsx | formatWorkerMode | function | 643-648 | no |  | 1 | src/components/dashboard/reliability-control-room.tsx:381 |
| src/components/dashboard/reliability-control-room.tsx | formatWorkerTimestamp | function | 650-655 | no |  | 3 | src/components/dashboard/reliability-control-room.tsx:384, src/components/dashboard/reliability-control-room.tsx:388, src/components/dashboard/reliability-control-room.tsx:392 |
| src/components/dashboard/reliability-control-room.tsx | leadLabel | function | 657-659 | no |  | 2 | src/components/dashboard/reliability-control-room.tsx:478, src/components/dashboard/reliability-control-room.tsx:554 |
| src/components/dashboard/reliability-control-room.tsx | formatJobType | function | 661-667 | no |  | 4 | src/components/dashboard/reliability-control-room.tsx:424, src/components/dashboard/reliability-control-room.tsx:467, src/components/dashboard/reliability-control-room.tsx:561, src/components/dashboard/reliability-control-room.tsx:670 |
| src/components/dashboard/reliability-control-room.tsx | formatStatus | function | 669-671 | no |  | 3 | src/components/dashboard/reliability-control-room.tsx:537, src/components/dashboard/reliability-control-room.tsx:562, src/components/dashboard/reliability-control-room.tsx:653 |
| src/components/dashboard/reliability-control-room.tsx | formatDuration | function | 673-676 | no |  | 2 | src/components/dashboard/reliability-control-room.tsx:285, src/components/dashboard/reliability-control-room.tsx:287 |
| src/components/dashboard/reliability-control-room.tsx | formatDateTime | function | 678-685 | no |  | 4 | src/components/dashboard/reliability-control-room.tsx:394, src/components/dashboard/reliability-control-room.tsx:470, src/components/dashboard/reliability-control-room.tsx:544, src/components/dashboard/reliability-control-room.tsx:654 |
| src/components/memory/lead-memory-panel.tsx | refreshClasses | variable | 18-23 | no |  | 1 | src/components/memory/lead-memory-panel.tsx:79 |
| src/components/memory/lead-memory-panel.tsx | LeadMemoryPanel | function | 25-266 | yes |  | 2 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:1035, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:533 |
| src/components/memory/lead-memory-panel.tsx | MemoryRebuildActions | function | 268-317 | no |  | 2 | src/components/memory/lead-memory-panel.tsx:46, src/components/memory/lead-memory-panel.tsx:88 |
| src/components/memory/lead-memory-panel.tsx | Metric | function | 319-326 | no |  | 3 | src/components/memory/lead-memory-panel.tsx:113, src/components/memory/lead-memory-panel.tsx:117, src/components/memory/lead-memory-panel.tsx:121 |
| src/components/memory/lead-memory-panel.tsx | formatDateTime | function | 328-337 | no |  | 5 | src/components/memory/lead-memory-panel.tsx:104, src/components/memory/lead-memory-panel.tsx:115, src/components/memory/lead-memory-panel.tsx:119, src/components/memory/lead-memory-panel.tsx:202, src/components/memory/lead-memory-panel.tsx:250 |
| src/components/real-estate/lead-profile-summary.tsx | LeadProfileSummaryProps | type | 16-20 | no |  | 1 | src/components/real-estate/lead-profile-summary.tsx:86 |
| src/components/real-estate/lead-profile-summary.tsx | hasProfile | function | 22-24 | no |  | 1 | src/components/real-estate/lead-profile-summary.tsx:93 |
| src/components/real-estate/lead-profile-summary.tsx | scoreBand | function | 26-31 | no |  | 1 | src/components/real-estate/lead-profile-summary.tsx:88 |
| src/components/real-estate/lead-profile-summary.tsx | bandClass | function | 33-44 | no |  | 2 | src/components/real-estate/lead-profile-summary.tsx:105, src/components/real-estate/lead-profile-summary.tsx:135 |
| src/components/real-estate/lead-profile-summary.tsx | readable | function | 46-48 | no |  | 4 | src/components/real-estate/lead-profile-summary.tsx:155, src/components/real-estate/lead-profile-summary.tsx:167, src/components/real-estate/lead-profile-summary.tsx:168, src/components/real-estate/lead-profile-summary.tsx:174 |
| src/components/real-estate/lead-profile-summary.tsx | formatBudget | function | 50-69 | no |  | 2 | src/components/real-estate/lead-profile-summary.tsx:116, src/components/real-estate/lead-profile-summary.tsx:147 |
| src/components/real-estate/lead-profile-summary.tsx | joinList | function | 71-73 | no |  | 3 | src/components/real-estate/lead-profile-summary.tsx:116, src/components/real-estate/lead-profile-summary.tsx:152, src/components/real-estate/lead-profile-summary.tsx:175 |
| src/components/real-estate/lead-profile-summary.tsx | propertyNeed | function | 75-80 | no |  | 2 | src/components/real-estate/lead-profile-summary.tsx:112, src/components/real-estate/lead-profile-summary.tsx:154 |
| src/components/real-estate/lead-profile-summary.tsx | LeadProfileSummary | function | 82-195 | yes |  | 2 | src/app/(dashboard)/dashboard/leads/[id]/page.tsx:531, src/app/(dashboard)/dashboard/leads/page.tsx:325 |
| src/components/real-estate/lead-profile-summary.tsx | SummaryItem | function | 197-215 | no |  | 4 | src/components/real-estate/lead-profile-summary.tsx:144, src/components/real-estate/lead-profile-summary.tsx:149, src/components/real-estate/lead-profile-summary.tsx:154, src/components/real-estate/lead-profile-summary.tsx:155 |
| src/components/real-estate/lead-profile-summary.tsx | Field | function | 217-224 | no |  | 6 | src/components/real-estate/lead-profile-summary.tsx:167, src/components/real-estate/lead-profile-summary.tsx:168, src/components/real-estate/lead-profile-summary.tsx:169, src/components/real-estate/lead-profile-summary.tsx:170, src/components/real-estate/lead-profile-summary.tsx:174, src/components/real-estate/lead-profile-summary.tsx:175 |
| src/components/sequences/nodes/AICallNode.tsx | AICallNode | function | 6-36 | yes |  | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:59 |
| src/components/sequences/nodes/EndNode.tsx | EndNode | function | 6-33 | yes |  | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:60 |
| src/components/sequences/nodes/ScheduledMessageNode.tsx | ScheduledMessageNode | function | 6-50 | yes |  | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:58 |
| src/components/sequences/nodes/SendMessageNode.tsx | SendMessageNode | function | 6-76 | yes |  | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:57 |
| src/components/sequences/nodes/TriggerNode.tsx | TriggerNode | function | 6-29 | yes |  | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:55 |
| src/components/sequences/nodes/WaitNode.tsx | formatWaitLabel | function | 6-12 | no |  | 1 | src/components/sequences/nodes/WaitNode.tsx:35 |
| src/components/sequences/nodes/WaitNode.tsx | WaitNode | function | 14-46 | yes |  | 1 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:56 |
| src/components/settings/agent-architecture-panel.tsx | ArchitectureResponse | type | 8-10 | no |  | 1 | src/components/settings/agent-architecture-panel.tsx:93 |
| src/components/settings/agent-architecture-panel.tsx | WorkspaceAgentArchitectureState | type | 12-45 | no |  | 3 | src/components/settings/agent-architecture-panel.tsx:9, src/components/settings/agent-architecture-panel.tsx:47, src/components/settings/agent-architecture-panel.tsx:83 |
| src/components/settings/agent-architecture-panel.tsx | defaultArchitecture | variable | 47-80 | no |  | 1 | src/components/settings/agent-architecture-panel.tsx:84 |
| src/components/settings/agent-architecture-panel.tsx | AgentArchitecturePanel | function | 82-519 | yes |  | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2699 |
| src/components/settings/agent-architecture-panel.tsx | ArchitectureSection | function | 521-544 | no |  | 8 | src/components/settings/agent-architecture-panel.tsx:169, src/components/settings/agent-architecture-panel.tsx:240, src/components/settings/agent-architecture-panel.tsx:242, src/components/settings/agent-architecture-panel.tsx:344, src/components/settings/agent-architecture-panel.tsx:346, src/components/settings/agent-architecture-panel.tsx:434, ... 2 more |
| src/components/settings/agent-architecture-panel.tsx | ToggleRow | function | 546-571 | no |  | 24 | src/components/settings/agent-architecture-panel.tsx:173, src/components/settings/agent-architecture-panel.tsx:184, src/components/settings/agent-architecture-panel.tsx:198, src/components/settings/agent-architecture-panel.tsx:212, src/components/settings/agent-architecture-panel.tsx:226, src/components/settings/agent-architecture-panel.tsx:246, ... 18 more |
| src/components/settings/ai-calling-settings-panel.tsx | CallingProvider | type | 24-24 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:39 |
| src/components/settings/ai-calling-settings-panel.tsx | ProviderGuide | type | 26-36 | no |  | 3 | src/components/settings/ai-calling-settings-panel.tsx:680, src/components/settings/ai-calling-settings-panel.tsx:737, src/components/settings/ai-calling-settings-panel.tsx:805 |
| src/components/settings/ai-calling-settings-panel.tsx | VoiceConnectionForm | type | 38-49 | no |  | 6 | src/components/settings/ai-calling-settings-panel.tsx:52, src/components/settings/ai-calling-settings-panel.tsx:56, src/components/settings/ai-calling-settings-panel.tsx:62, src/components/settings/ai-calling-settings-panel.tsx:80, src/components/settings/ai-calling-settings-panel.tsx:304, src/components/settings/ai-calling-settings-panel.tsx:307 |
| src/components/settings/ai-calling-settings-panel.tsx | SettingsResponse | type | 51-60 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:106 |
| src/components/settings/ai-calling-settings-panel.tsx | EMPTY_CONNECTION_FORM | variable | 62-73 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:81 |
| src/components/settings/ai-calling-settings-panel.tsx | AICallingSettingsPanel | function | 75-295 | yes |  | 2 | src/app/(admin)/admin/customers/[id]/page.tsx:390, src/app/(dashboard)/dashboard/settings/page.tsx:2701 |
| src/components/settings/ai-calling-settings-panel.tsx | VoiceConnectionCard | function | 297-470 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:234 |
| src/components/settings/ai-calling-settings-panel.tsx | ProviderChoice | function | 472-497 | no |  | 2 | src/components/settings/ai-calling-settings-panel.tsx:353, src/components/settings/ai-calling-settings-panel.tsx:364 |
| src/components/settings/ai-calling-settings-panel.tsx | ConnectionField | function | 499-522 | no |  | 4 | src/components/settings/ai-calling-settings-panel.tsx:387, src/components/settings/ai-calling-settings-panel.tsx:398, src/components/settings/ai-calling-settings-panel.tsx:420, src/components/settings/ai-calling-settings-panel.tsx:428 |
| src/components/settings/ai-calling-settings-panel.tsx | SecretField | function | 524-561 | no |  | 2 | src/components/settings/ai-calling-settings-panel.tsx:379, src/components/settings/ai-calling-settings-panel.tsx:412 |
| src/components/settings/ai-calling-settings-panel.tsx | buildRoutes | function | 563-581 | no |  | 2 | src/components/settings/ai-calling-settings-panel.tsx:91, src/components/settings/ai-calling-settings-panel.tsx:583 |
| src/components/settings/ai-calling-settings-panel.tsx | buildProviderGuides | function | 583-681 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:92 |
| src/components/settings/ai-calling-settings-panel.tsx | buildPromptContract | function | 683-696 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:93 |
| src/components/settings/ai-calling-settings-panel.tsx | MiniSignal | function | 698-711 | no |  | 4 | src/components/settings/ai-calling-settings-panel.tsx:225, src/components/settings/ai-calling-settings-panel.tsx:226, src/components/settings/ai-calling-settings-panel.tsx:227, src/components/settings/ai-calling-settings-panel.tsx:228 |
| src/components/settings/ai-calling-settings-panel.tsx | StepCard | function | 713-731 | no |  | 4 | src/components/settings/ai-calling-settings-panel.tsx:244, src/components/settings/ai-calling-settings-panel.tsx:249, src/components/settings/ai-calling-settings-panel.tsx:254, src/components/settings/ai-calling-settings-panel.tsx:259 |
| src/components/settings/ai-calling-settings-panel.tsx | ProviderSetupCard | function | 733-803 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:268 |
| src/components/settings/ai-calling-settings-panel.tsx | buildSetupPack | function | 805-823 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:271 |
| src/components/settings/ai-calling-settings-panel.tsx | IntegrationChip | function | 825-841 | no |  | 3 | src/components/settings/ai-calling-settings-panel.tsx:768, src/components/settings/ai-calling-settings-panel.tsx:773, src/components/settings/ai-calling-settings-panel.tsx:778 |
| src/components/settings/ai-calling-settings-panel.tsx | SimpleFlowCard | function | 843-871 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:277 |
| src/components/settings/ai-calling-settings-panel.tsx | ContextKeysCard | function | 873-913 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:278 |
| src/components/settings/ai-calling-settings-panel.tsx | CopyBlock | function | 915-927 | no |  | 1 | src/components/settings/ai-calling-settings-panel.tsx:291 |
| src/components/settings/ai-calling-settings-panel.tsx | CopyButton | function | 929-956 | no |  | 2 | src/components/settings/ai-calling-settings-panel.tsx:794, src/components/settings/ai-calling-settings-panel.tsx:920 |
| src/components/settings/prompt-editor-field.tsx | PromptEditorField | function | 7-127 | yes |  | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:2378, src/app/(dashboard)/dashboard/settings/page.tsx:2406 |
| src/components/ui/skeleton.tsx | Skeleton | function | 1-7 | yes |  | 13 | src/components/ui/skeleton.tsx:14, src/components/ui/skeleton.tsx:15, src/components/ui/skeleton.tsx:22, src/components/ui/skeleton.tsx:23, src/components/ui/skeleton.tsx:31, src/components/ui/skeleton.tsx:38, ... 7 more |
| src/components/ui/skeleton.tsx | DashboardSkeleton | function | 9-49 | yes |  | 13 | src/app/(dashboard)/dashboard/admin/loading.tsx:4, src/app/(dashboard)/dashboard/analytics/loading.tsx:4, src/app/(dashboard)/dashboard/api-keys/loading.tsx:4, src/app/(dashboard)/dashboard/billing/loading.tsx:4, src/app/(dashboard)/dashboard/bookings/loading.tsx:4, src/app/(dashboard)/dashboard/conversations/loading.tsx:4, ... 7 more |
| src/components/ui/skeleton.tsx | CardSkeleton | function | 51-60 | yes |  | 0 |  |
| src/components/workspace-switcher.tsx | Workspace | type | 10-10 | no |  | 4 | src/components/workspace-switcher.tsx:17, src/components/workspace-switcher.tsx:20, src/components/workspace-switcher.tsx:21, src/components/workspace-switcher.tsx:33 |
| src/components/workspace-switcher.tsx | WorkspaceSwitcher | function | 12-117 | yes |  | 1 | src/components/dashboard/dashboard-shell.tsx:148 |
| src/lib/admin-user.ts | normalizeIdentifier | function | 4-6 | no |  | 1 | src/lib/admin-user.ts:35 |
| src/lib/admin-user.ts | getAdminLoginId | function | 8-14 | yes |  | 2 | src/lib/admin-user.ts:17, src/lib/admin-user.ts:34 |
| src/lib/admin-user.ts | getNormalizedAdminLoginId | function | 16-19 | yes |  | 2 | src/lib/admin-user.ts:22, src/lib/auth.ts:37 |
| src/lib/admin-user.ts | isReservedAdminLoginId | function | 21-24 | yes |  | 2 | src/app/api/admin/customers/[id]/members/[memberId]/route.ts:92, src/app/api/admin/customers/[id]/members/route.ts:90 |
| src/lib/admin-user.ts | getAdminPassword | function | 26-28 | yes |  | 1 | src/lib/auth.ts:38 |
| src/lib/admin-user.ts | getAdminEmail | function | 30-37 | yes |  | 1 | src/lib/admin-user.ts:44 |
| src/lib/admin-user.ts | getAdminDisplayName | function | 39-41 | yes |  | 2 | src/lib/admin-user.ts:45, src/lib/auth.ts:65 |
| src/lib/admin-user.ts | ensureAdminUser | function | 43-67 | yes |  | 2 | src/app/api/admin/customers/route.ts:66, src/lib/auth.ts:59 |
| src/lib/admin.ts | requireSuperAdmin | function | 5-21 | yes |  | 15 | src/app/api/admin/customers/[id]/config/route.ts:24, src/app/api/admin/customers/[id]/config/route.ts:79, src/app/api/admin/customers/[id]/impersonate/route.ts:13, src/app/api/admin/customers/[id]/members/[memberId]/route.ts:20, src/app/api/admin/customers/[id]/members/[memberId]/route.ts:202, src/app/api/admin/customers/[id]/members/route.ts:20, ... 9 more |
| src/lib/admin/customer-config-sections.ts | AdminConfigBody | type | 8-8 | no |  | 1 | src/lib/admin/customer-config-sections.ts:16 |
| src/lib/admin/customer-config-sections.ts | AdminConfigSectionResult | type | 10-12 | yes |  | 4 | src/app/api/admin/customers/[id]/config/route.ts:43, src/lib/admin/customer-config-sections.ts:48, src/lib/admin/customer-config-sections.ts:91, src/lib/admin/customer-config-sections.ts:284 |
| src/lib/admin/customer-config-sections.ts | AdminConfigSectionContext | type | 14-17 | no |  | 3 | src/lib/admin/customer-config-sections.ts:48, src/lib/admin/customer-config-sections.ts:91, src/lib/admin/customer-config-sections.ts:284 |
| src/lib/admin/customer-config-sections.ts | isMaskedSecret | function | 19-21 | no |  | 7 | src/lib/admin/customer-config-sections.ts:69, src/lib/admin/customer-config-sections.ts:73, src/lib/admin/customer-config-sections.ts:77, src/lib/admin/customer-config-sections.ts:97, src/lib/admin/customer-config-sections.ts:101, src/lib/admin/customer-config-sections.ts:317, ... 1 more |
| src/lib/admin/customer-config-sections.ts | trimOrNull | function | 23-27 | no |  | 47 | src/lib/admin/customer-config-sections.ts:61, src/lib/admin/customer-config-sections.ts:63, src/lib/admin/customer-config-sections.ts:69, src/lib/admin/customer-config-sections.ts:73, src/lib/admin/customer-config-sections.ts:78, src/lib/admin/customer-config-sections.ts:81, ... 41 more |
| src/lib/admin/customer-config-sections.ts | normalizeChatProvider | function | 29-43 | no |  | 1 | src/lib/admin/customer-config-sections.ts:298 |
| src/lib/admin/customer-config-sections.ts | handleWhatsAppConfigSection | function | 45-86 | yes |  | 1 | src/app/api/admin/customers/[id]/config/route.ts:46 |
| src/lib/admin/customer-config-sections.ts | handleCallingConfigSection | function | 88-279 | yes |  | 1 | src/app/api/admin/customers/[id]/config/route.ts:50 |
| src/lib/admin/customer-config-sections.ts | handleAiConfigSection | function | 281-359 | yes |  | 1 | src/app/api/admin/customers/[id]/config/route.ts:53 |
| src/lib/agent-transparency.ts | TRANSPARENCY_AGENT_IDS | variable | 36-39 | yes |  | 2 | src/lib/agent-transparency.ts:41, src/lib/agent-transparency.ts:134 |
| src/lib/agent-transparency.ts | TransparencyAgentId | type | 41-41 | yes |  | 5 | src/app/(dashboard)/dashboard/agents/[agentId]/page.tsx:22, src/components/agents/agent-transparency-client.tsx:66, src/lib/agent-transparency.ts:66, src/lib/agent-transparency.ts:133, src/lib/agent-transparency.ts:160 |
| src/lib/agent-transparency.ts | RuntimeBlockKind | type | 43-49 | no |  | 1 | src/lib/agent-transparency.ts:96 |
| src/lib/agent-transparency.ts | ToolSurfaceKind | type | 51-56 | no |  | 1 | src/lib/agent-transparency.ts:104 |
| src/lib/agent-transparency.ts | ToolAvailability | type | 58-58 | no |  | 1 | src/lib/agent-transparency.ts:105 |
| src/lib/agent-transparency.ts | AgentTransparencyPayload | type | 60-125 | yes |  | 8 | src/components/agents/agent-transparency-client.tsx:70, src/components/agents/agent-transparency-client.tsx:617, src/lib/agent-transparency.ts:259, src/lib/agent-transparency.ts:319, src/lib/agent-transparency.ts:387, src/lib/agent-transparency.ts:446, ... 2 more |
| src/lib/agent-transparency.ts | TransparencyAgentMeta | type | 127-127 | no |  | 2 | src/lib/agent-transparency.ts:258, src/lib/agent-transparency.ts:318 |
| src/lib/agent-transparency.ts | WorkspaceSnapshot | type | 129-131 | no |  | 6 | src/lib/agent-transparency.ts:257, src/lib/agent-transparency.ts:317, src/lib/agent-transparency.ts:386, src/lib/agent-transparency.ts:443, src/lib/agent-transparency.ts:773, src/lib/agent-transparency.ts:799 |
| src/lib/agent-transparency.ts | isTransparencyAgentId | function | 133-135 | yes |  | 2 | src/app/(dashboard)/dashboard/agents/[agentId]/page.tsx:16, src/app/api/agents/[agentId]/route.ts:34 |
| src/lib/agent-transparency.ts | listTransparencyAgents | function | 137-156 | yes |  | 3 | src/app/(dashboard)/dashboard/agents/page.tsx:7, src/lib/agent-transparency.ts:127, src/lib/agent-transparency.ts:168 |
| src/lib/agent-transparency.ts | buildAgentTransparencyPayload | function | 158-181 | yes |  | 1 | src/app/api/agents/[agentId]/route.ts:40 |
| src/lib/agent-transparency.ts | loadWorkspaceSnapshot | function | 183-254 | no |  | 2 | src/lib/agent-transparency.ts:130, src/lib/agent-transparency.ts:163 |
| src/lib/agent-transparency.ts | buildQualificationPayload | function | 256-314 | no |  | 1 | src/lib/agent-transparency.ts:175 |
| src/lib/agent-transparency.ts | buildVoicePayload | function | 316-384 | no |  | 1 | src/lib/agent-transparency.ts:177 |
| src/lib/agent-transparency.ts | buildQualificationRuntimeBlocks | function | 386-439 | no |  | 1 | src/lib/agent-transparency.ts:303 |
| src/lib/agent-transparency.ts | buildVoiceRuntimeBlocks | function | 442-546 | no |  | 1 | src/lib/agent-transparency.ts:343 |
| src/lib/agent-transparency.ts | buildQualificationTools | function | 548-648 | no |  | 1 | src/lib/agent-transparency.ts:304 |
| src/lib/agent-transparency.ts | buildVoiceTools | function | 650-720 | no |  | 1 | src/lib/agent-transparency.ts:376 |
| src/lib/agent-transparency.ts | buildQualificationKnowledgeContext | function | 722-750 | no |  | 1 | src/lib/agent-transparency.ts:423 |
| src/lib/agent-transparency.ts | formatConversationHistory | function | 752-763 | no |  | 1 | src/lib/agent-transparency.ts:433 |
| src/lib/agent-transparency.ts | mapPromptLayers | function | 765-771 | no |  | 2 | src/lib/agent-transparency.ts:268, src/lib/agent-transparency.ts:328 |
| src/lib/agent-transparency.ts | mapKnowledge | function | 773-797 | no |  | 2 | src/lib/agent-transparency.ts:305, src/lib/agent-transparency.ts:377 |
| src/lib/agent-transparency.ts | mapLead | function | 799-811 | no |  | 2 | src/lib/agent-transparency.ts:294, src/lib/agent-transparency.ts:366 |
| src/lib/agent-transparency.ts | promptLayerTone | function | 813-828 | no |  | 1 | src/lib/agent-transparency.ts:768 |
| src/lib/agent-transparency.ts | promptLayerSource | function | 830-845 | no |  | 1 | src/lib/agent-transparency.ts:769 |
| src/lib/agent-transparency.ts | objectToStringRecord | function | 847-851 | no |  | 1 | src/lib/agent-transparency.ts:507 |
| src/lib/ai-calling-tool-route.ts | createAICallingToolRoute | function | 8-12 | yes |  | 6 | src/app/api/ai-calling/tools/book/route.ts:3, src/app/api/ai-calling/tools/finalize-call/route.ts:3, src/app/api/ai-calling/tools/handoff/route.ts:3, src/app/api/ai-calling/tools/interaction-memory/route.ts:3, src/app/api/ai-calling/tools/lead-status/route.ts:3, src/app/api/ai-calling/tools/rag/route.ts:3 |
| src/lib/ai-calling-tools.ts | handleAICallingToolRequest | function | 13-41 | yes |  | 1 | src/lib/ai-calling-tool-route.ts:10 |
| src/lib/ai-calling-tools.ts | executeAICallingToolRequestBody | function | 43-48 | yes |  | 5 | src/app/api/vapi/tools/finalize-call/route.ts:38, src/app/api/vapi/tools/finalize-call/route.ts:72, src/app/api/vapi/tools/lead-status/route.ts:31, src/app/api/vapi/tools/lead-status/route.ts:40, src/lib/ai-calling-tools.ts:31 |
| src/lib/ai-calling-tools.ts | getAuthHeader | function | 50-57 | no |  | 1 | src/lib/ai-calling-tools.ts:26 |
| src/lib/ai-calling.ts | BOLNA_API_BASE | variable | 3-3 | no |  | 1 | src/lib/ai-calling.ts:64 |
| src/lib/ai-calling.ts | AICallingProvider | type | 5-5 | yes |  | 14 | src/app/api/webhooks/bolna/route.ts:75, src/lib/ai-calling.ts:23, src/lib/ai-calling.ts:27, src/lib/ai-calling.ts:389, src/lib/services/ai-call-outcome-policy.ts:92, src/lib/services/ai-call-outcome-policy.ts:319, ... 8 more |
| src/lib/ai-calling.ts | CreateBolnaCallInput | type | 7-15 | no |  | 1 | src/lib/ai-calling.ts:39 |
| src/lib/ai-calling.ts | AICallingToolRoute | type | 17-21 | yes |  | 1 | src/lib/ai-calling.ts:87 |
| src/lib/ai-calling.ts | normalizeAICallingProvider | function | 23-25 | yes |  | 6 | src/app/api/settings/route.ts:448, src/lib/admin/customer-config-sections.ts:106, src/lib/admin/customer-config-sections.ts:107, src/lib/sequences/server-validation.ts:129, src/lib/services/ai-calling-tool-operations.ts:393, src/lib/services/vapi-calls.ts:118 |
| src/lib/ai-calling.ts | getAICallingProviderLabel | function | 27-29 | yes |  | 0 |  |
| src/lib/ai-calling.ts | getAppBaseUrlFromEnv | function | 31-37 | yes |  | 1 | src/lib/services/vapi-calls.ts:49 |
| src/lib/ai-calling.ts | createBolnaCall | function | 39-85 | yes |  | 1 | src/lib/services/vapi-calls.ts:344 |
| src/lib/ai-calling.ts | getAICallingToolRoutes | function | 87-123 | yes |  | 2 | src/lib/ai-calling.ts:134, src/lib/ai-calling.ts:167 |
| src/lib/ai-calling.ts | getAICallingWebhookUrls | function | 125-131 | yes |  | 0 |  |
| src/lib/ai-calling.ts | buildAICallingPromptToolContract | function | 133-158 | yes |  | 1 | src/lib/services/vapi-calls.ts:357 |
| src/lib/ai-calling.ts | buildBolnaCustomFunctionTemplates | function | 160-376 | yes |  | 0 |  |
| src/lib/ai-calling.ts | verifyAICallingToolRequest | function | 378-385 | yes |  | 1 | src/lib/ai-calling-tools.ts:26 |
| src/lib/ai-calling.ts | verifyAICallingWebhookRequest | function | 387-401 | yes |  | 1 | src/app/api/webhooks/bolna/route.ts:84 |
| src/lib/ai-calling.ts | verifySharedSecret | function | 403-438 | no |  | 2 | src/lib/ai-calling.ts:379, src/lib/ai-calling.ts:396 |
| src/lib/ai-calling.ts | buildBolnaToolApiConfig | function | 440-451 | no |  | 6 | src/lib/ai-calling.ts:185, src/lib/ai-calling.ts:213, src/lib/ai-calling.ts:246, src/lib/ai-calling.ts:283, src/lib/ai-calling.ts:320, src/lib/ai-calling.ts:361 |
| src/lib/ai-calling.ts | parseJsonObject | function | 453-466 | no |  | 1 | src/lib/ai-calling.ts:74 |
| src/lib/ai-calling.ts | isMockBolnaKey | function | 468-471 | no |  | 1 | src/lib/ai-calling.ts:55 |
| src/lib/ai/agent-decision.ts | IntentCategory | type | 11-21 | yes |  | 3 | src/lib/ai/agent-decision.ts:36, src/lib/ai/agent-decision.ts:135, src/lib/ai/agent-decision.ts:152 |
| src/lib/ai/agent-decision.ts | SelectedAction | type | 23-28 | yes |  | 2 | src/lib/ai/agent-decision.ts:48, src/lib/ai/agent-decision.ts:86 |
| src/lib/ai/agent-decision.ts | AgentDecision | type | 30-62 | yes |  | 1 | src/lib/ai/agent-decision.ts:75 |
| src/lib/ai/agent-decision.ts | buildAgentDecision | function | 64-130 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:396 |
| src/lib/ai/agent-decision.ts | INTENT_PATTERNS | variable | 132-146 | no |  | 1 | src/lib/ai/agent-decision.ts:155 |
| src/lib/ai/agent-decision.ts | detectIntent | function | 148-187 | no |  | 1 | src/lib/ai/agent-decision.ts:98 |
| src/lib/ai/agent-decision.ts | assessHumanReviewNeed | function | 189-216 | no |  | 1 | src/lib/ai/agent-decision.ts:104 |
| src/lib/ai/chat-agent-types.ts | ToolJsonSchema | type | 3-3 | yes |  | 3 | src/lib/ai/chat-agent-types.ts:16, src/lib/ai/chat-agent.ts:1230, src/lib/ai/chat-agent.ts:1327 |
| src/lib/ai/chat-agent-types.ts | AgentConversationMessage | type | 5-5 | yes |  | 5 | src/lib/ai/chat-agent-types.ts:36, src/lib/ai/follow-up-template-agent.ts:739, src/lib/ai/turn-trace.ts:31, src/lib/ai/turn-trace.ts:194, src/lib/ai/turn-trace.ts:370 |
| src/lib/ai/chat-agent-types.ts | AgentToolExecutionOutcome | type | 7-11 | yes |  | 1 | src/lib/ai/chat-agent-types.ts:19 |
| src/lib/ai/chat-agent-types.ts | AgentToolDefinition | type | 13-20 | yes |  | 6 | src/lib/ai/chat-agent-types.ts:37, src/lib/ai/chat-agent.ts:693, src/lib/ai/chat-agent.ts:843, src/lib/ai/follow-up-template-agent.ts:289, src/lib/ai/turn-trace.ts:225, src/lib/services/priya-whatsapp-tools.ts:48 |
| src/lib/ai/chat-agent-types.ts | AgentToolExecutionRecord | type | 22-28 | yes |  | 38 | src/app/api/dashboard/activity/route.ts:411, src/app/api/dashboard/activity/route.ts:545, src/app/api/dashboard/activity/route.ts:568, src/lib/ai/agent-decision.ts:72, src/lib/ai/chat-agent-types.ts:45, src/lib/ai/chat-agent-types.ts:46, ... 32 more |
| src/lib/ai/chat-agent-types.ts | ToolAgentRunInput | type | 30-48 | yes |  | 11 | src/lib/ai/chat-agent.ts:40, src/lib/ai/chat-agent.ts:73, src/lib/ai/chat-agent.ts:96, src/lib/ai/chat-agent.ts:300, src/lib/ai/chat-agent.ts:467, src/lib/ai/chat-agent.ts:490, ... 5 more |
| src/lib/ai/chat-agent-types.ts | ToolAgentRunResult | type | 50-56 | yes |  | 8 | src/lib/ai/chat-agent.ts:41, src/lib/ai/chat-agent.ts:97, src/lib/ai/chat-agent.ts:306, src/lib/ai/chat-agent.ts:468, src/lib/ai/chat-agent.ts:491, src/lib/ai/chat-agent.ts:648, ... 2 more |
| src/lib/ai/chat-agent.ts | logger | variable | 30-30 | no |  | 24 | src/lib/ai/chat-agent.ts:42, src/lib/ai/chat-agent.ts:133, src/lib/ai/chat-agent.ts:212, src/lib/ai/chat-agent.ts:232, src/lib/ai/chat-agent.ts:241, src/lib/ai/chat-agent.ts:269, ... 18 more |
| src/lib/ai/chat-agent.ts | TOOL_AGENT_PROVIDER_TIMEOUT_MS | variable | 31-31 | no |  | 7 | src/lib/ai/chat-agent.ts:479, src/lib/ai/chat-agent.ts:873, src/lib/ai/chat-agent.ts:881, src/lib/ai/chat-agent.ts:889, src/lib/ai/chat-agent.ts:901, src/lib/ai/chat-agent.ts:905, ... 1 more |
| src/lib/ai/chat-agent.ts | GITHUB_COPILOT_TOOL_AGENT_TIMEOUT_MS | variable | 32-32 | no |  | 5 | src/lib/ai/chat-agent.ts:1088, src/lib/ai/chat-agent.ts:1088, src/lib/ai/chat-agent.ts:1091, src/lib/ai/chat-agent.ts:1098, src/lib/ai/chat-agent.ts:1100 |
| src/lib/ai/chat-agent.ts | ToolModeRequest | type | 34-37 | no |  | 4 | src/lib/ai/chat-agent.ts:914, src/lib/ai/chat-agent.ts:916, src/lib/ai/chat-agent.ts:1022, src/lib/ai/chat-agent.ts:1120 |
| src/lib/ai/chat-agent.ts | runToolAgent | function | 39-70 | yes |  | 3 | src/lib/ai/follow-up-template-agent.ts:215, src/lib/ai/runtime-validation.ts:145, src/lib/services/whatsapp-agent.ts:1580 |
| src/lib/ai/chat-agent.ts | runProviderToolAgent | function | 72-93 | no |  | 1 | src/lib/ai/chat-agent.ts:53 |
| src/lib/ai/chat-agent.ts | runOpenAICompatibleToolAgent | function | 95-297 | no |  | 2 | src/lib/ai/chat-agent.ts:79, src/lib/ai/chat-agent.ts:85 |
| src/lib/ai/chat-agent.ts | runAnthropicToolAgent | function | 299-464 | no |  | 2 | src/lib/ai/chat-agent.ts:87, src/lib/ai/chat-agent.ts:482 |
| src/lib/ai/chat-agent.ts | runGitHubCopilotAnthropicToolAgent | function | 466-487 | no |  | 1 | src/lib/ai/chat-agent.ts:78 |
| src/lib/ai/chat-agent.ts | runGeminiToolAgent | function | 489-644 | no |  | 1 | src/lib/ai/chat-agent.ts:89 |
| src/lib/ai/chat-agent.ts | runMockToolAgent | function | 646-690 | no |  | 1 | src/lib/ai/chat-agent.ts:52 |
| src/lib/ai/chat-agent.ts | executeTool | function | 692-764 | no |  | 4 | src/lib/ai/chat-agent.ts:259, src/lib/ai/chat-agent.ts:421, src/lib/ai/chat-agent.ts:600, src/lib/ai/chat-agent.ts:672 |
| src/lib/ai/chat-agent.ts | notifyToolProgress | function | 766-783 | no |  | 2 | src/lib/ai/chat-agent.ts:715, src/lib/ai/chat-agent.ts:757 |
| src/lib/ai/chat-agent.ts | buildFallbackAgentResult | function | 785-808 | no |  | 7 | src/lib/ai/chat-agent.ts:248, src/lib/ai/chat-agent.ts:296, src/lib/ai/chat-agent.ts:410, src/lib/ai/chat-agent.ts:463, src/lib/ai/chat-agent.ts:594, src/lib/ai/chat-agent.ts:643, ... 1 more |
| src/lib/ai/chat-agent.ts | buildFinalAgentResult | function | 810-829 | no |  | 4 | src/lib/ai/chat-agent.ts:280, src/lib/ai/chat-agent.ts:442, src/lib/ai/chat-agent.ts:624, src/lib/ai/chat-agent.ts:802 |
| src/lib/ai/chat-agent.ts | buildReferenceContextEnvelope | function | 831-840 | no |  | 3 | src/lib/ai/chat-agent.ts:108, src/lib/ai/chat-agent.ts:311, src/lib/ai/chat-agent.ts:524 |
| src/lib/ai/chat-agent.ts | buildToolRepairNotice | function | 842-866 | no |  | 3 | src/lib/ai/chat-agent.ts:230, src/lib/ai/chat-agent.ts:392, src/lib/ai/chat-agent.ts:577 |
| src/lib/ai/chat-agent.ts | createOpenAICompatibleClient | function | 868-906 | no |  | 1 | src/lib/ai/chat-agent.ts:101 |
| src/lib/ai/chat-agent.ts | executeWithOptionalToolMode | function | 908-946 | no |  | 3 | src/lib/ai/chat-agent.ts:172, src/lib/ai/chat-agent.ts:1068, src/lib/ai/chat-agent.ts:1160 |
| src/lib/ai/chat-agent.ts | isUnsupportedToolModeError | function | 948-970 | no |  | 1 | src/lib/ai/chat-agent.ts:927 |
| src/lib/ai/chat-agent.ts | collectToolModeErrorText | function | 972-1005 | no |  | 2 | src/lib/ai/chat-agent.ts:938, src/lib/ai/chat-agent.ts:949 |
| src/lib/ai/chat-agent.ts | createGitHubCopilotToolChatCompletion | function | 1007-1084 | no |  | 1 | src/lib/ai/chat-agent.ts:151 |
| src/lib/ai/chat-agent.ts | getGitHubCopilotToolAgentTimeoutMs | function | 1086-1104 | no |  | 1 | src/lib/ai/chat-agent.ts:1019 |
| src/lib/ai/chat-agent.ts | createGitHubModelsToolChatCompletion | function | 1106-1176 | no |  | 1 | src/lib/ai/chat-agent.ts:162 |
| src/lib/ai/chat-agent.ts | readOpenAIMessageContent | function | 1178-1208 | no |  | 1 | src/lib/ai/chat-agent.ts:200 |
| src/lib/ai/chat-agent.ts | safeParseToolArguments | function | 1210-1220 | no |  | 1 | src/lib/ai/chat-agent.ts:258 |
| src/lib/ai/chat-agent.ts | safeObject | function | 1222-1228 | no |  | 15 | src/lib/ai/chat-agent.ts:420, src/lib/ai/chat-agent.ts:603, src/lib/ai/chat-agent.ts:635, src/lib/ai/chat-agent.ts:680, src/lib/ai/chat-agent.ts:681, src/lib/ai/chat-agent.ts:682, ... 9 more |
| src/lib/ai/chat-agent.ts | normalizeToolParametersForStrictProvider | function | 1230-1232 | no |  | 1 | src/lib/ai/chat-agent.ts:122 |
| src/lib/ai/chat-agent.ts | normalizeStrictJsonSchema | function | 1234-1267 | no |  | 3 | src/lib/ai/chat-agent.ts:1231, src/lib/ai/chat-agent.ts:1252, src/lib/ai/chat-agent.ts:1263 |
| src/lib/ai/chat-agent.ts | tryParseJson | function | 1269-1275 | no |  | 2 | src/lib/ai/chat-agent.ts:1050, src/lib/ai/chat-agent.ts:1142 |
| src/lib/ai/chat-agent.ts | readProviderErrorMessage | function | 1277-1297 | no |  | 2 | src/lib/ai/chat-agent.ts:1053, src/lib/ai/chat-agent.ts:1145 |
| src/lib/ai/chat-agent.ts | requireFinalPayload | function | 1299-1310 | no |  | 3 | src/lib/ai/chat-agent.ts:268, src/lib/ai/chat-agent.ts:430, src/lib/ai/chat-agent.ts:609 |
| src/lib/ai/chat-agent.ts | extractSuggestedResponse | function | 1312-1325 | no |  | 8 | src/lib/ai/chat-agent.ts:277, src/lib/ai/chat-agent.ts:284, src/lib/ai/chat-agent.ts:439, src/lib/ai/chat-agent.ts:446, src/lib/ai/chat-agent.ts:621, src/lib/ai/chat-agent.ts:628, ... 2 more |
| src/lib/ai/chat-agent.ts | toGeminiSchema | function | 1327-1362 | no |  | 3 | src/lib/ai/chat-agent.ts:511, src/lib/ai/chat-agent.ts:1346, src/lib/ai/chat-agent.ts:1358 |
| src/lib/ai/chat-agent.ts | readSchemaType | function | 1364-1379 | no |  | 1 | src/lib/ai/chat-agent.ts:1328 |
| src/lib/ai/chat-agent.ts | looksLikeKnowledgeQuestion | function | 1381-1394 | no |  | 1 | src/lib/ai/chat-agent.ts:671 |
| src/lib/ai/chat-agent.ts | summarizeKnowledgeContext | function | 1396-1408 | no |  | 1 | src/lib/ai/chat-agent.ts:685 |
| src/lib/ai/chat-agent.ts | previewText | function | 1410-1419 | no |  | 20 | src/lib/ai/chat-agent.ts:222, src/lib/ai/chat-agent.ts:237, src/lib/ai/chat-agent.ts:246, src/lib/ai/chat-agent.ts:276, src/lib/ai/chat-agent.ts:384, src/lib/ai/chat-agent.ts:399, ... 14 more |
| src/lib/ai/chat-agent.ts | previewLatestUserMessage | function | 1421-1427 | no |  | 1 | src/lib/ai/chat-agent.ts:140 |
| src/lib/ai/chat-agent.ts | previewLatestAnthropicUserMessage | function | 1429-1457 | no |  | 1 | src/lib/ai/chat-agent.ts:338 |
| src/lib/ai/chat-agent.ts | previewLatestGeminiRequest | function | 1459-1473 | no |  | 1 | src/lib/ai/chat-agent.ts:549 |
| src/lib/ai/context.ts | logger | variable | 27-27 | no |  | 6 | src/lib/ai/context.ts:170, src/lib/ai/context.ts:191, src/lib/ai/context.ts:251, src/lib/ai/context.ts:260, src/lib/ai/context.ts:369, src/lib/ai/context.ts:418 |
| src/lib/ai/context.ts | LeadMemoryRecord | type | 29-39 | no |  | 1 | src/lib/ai/context.ts:52 |
| src/lib/ai/context.ts | LeadWithOptionalMemory | type | 41-54 | no |  | 1 | src/lib/ai/context.ts:358 |
| src/lib/ai/context.ts | UnifiedContext | interface | 56-109 | yes |  | 17 | src/lib/agent-transparency.ts:230, src/lib/agent-transparency.ts:722, src/lib/agent-transparency.ts:752, src/lib/ai/context.ts:125, src/lib/ai/context.ts:440, src/lib/ai/follow-up-template-agent.ts:70, ... 11 more |
| src/lib/ai/context.ts | buildUnifiedContext | function | 116-353 | yes |  | 18 | src/app/api/cron/sequences/route.ts:282, src/app/api/cron/sequences/route.ts:406, src/app/api/cron/sequences/route.ts:511, src/app/api/prompt-preview/route.ts:131, src/lib/agent-transparency.ts:233, src/lib/ai/runtime-validation.ts:107, ... 12 more |
| src/lib/ai/context.ts | loadLeadWithOptionalMemory | function | 355-393 | no |  | 1 | src/lib/ai/context.ts:135 |
| src/lib/ai/context.ts | listBusinessAssetsSafely | function | 395-423 | no |  | 1 | src/lib/ai/context.ts:158 |
| src/lib/ai/context.ts | queryRequiresKnowledgeLookup | function | 425-434 | no |  | 2 | src/lib/ai/context.ts:189, src/lib/ai/context.ts:196 |
| src/lib/ai/context.ts | formatContextForPrompt | function | 440-522 | yes |  | 5 | src/app/api/prompt-preview/route.ts:139, src/lib/ai/follow-up-template-agent.ts:163, src/lib/ai/follow-up.ts:76, src/lib/ai/runtime-validation.ts:127, src/lib/whatsapp-templates.ts:786 |
| src/lib/ai/context.ts | diffInWholeDays | function | 524-529 | no |  | 3 | src/lib/ai/context.ts:325, src/lib/ai/context.ts:329, src/lib/ai/context.ts:333 |
| src/lib/ai/context.ts | formatDateTimeForZone | function | 531-542 | no |  | 1 | src/lib/ai/context.ts:308 |
| src/lib/ai/context.ts | formatDateForZone | function | 544-551 | no |  | 1 | src/lib/ai/context.ts:309 |
| src/lib/ai/context.ts | truncateContextMessage | function | 553-560 | no |  | 1 | src/lib/ai/context.ts:208 |
| src/lib/ai/follow-up-template-agent.ts | logger | variable | 33-33 | no |  | 2 | src/lib/ai/follow-up-template-agent.ts:124, src/lib/ai/follow-up-template-agent.ts:302 |
| src/lib/ai/follow-up-template-agent.ts | FollowUpTemplatePlanMode | type | 35-39 | yes |  | 2 | src/lib/ai/follow-up-template-agent.ts:42, src/lib/ai/follow-up-template-agent.ts:511 |
| src/lib/ai/follow-up-template-agent.ts | FollowUpTemplateAgentPlan | type | 41-49 | yes |  | 4 | src/lib/ai/follow-up-template-agent.ts:99, src/lib/ai/follow-up-template-agent.ts:215, src/lib/ai/follow-up-template-agent.ts:289, src/lib/ai/follow-up-template-agent.ts:545 |
| src/lib/ai/follow-up-template-agent.ts | FollowUpTemplateSequenceNodeType | type | 51-53 | yes |  | 1 | src/lib/ai/follow-up-template-agent.ts:59 |
| src/lib/ai/follow-up-template-agent.ts | FollowUpTemplateSequenceExecution | type | 55-61 | yes |  | 1 | src/lib/ai/follow-up-template-agent.ts:80 |
| src/lib/ai/follow-up-template-agent.ts | FollowUpTemplateAgentInput | type | 63-81 | yes |  | 3 | src/lib/ai/follow-up-template-agent.ts:98, src/lib/ai/follow-up-template-agent.ts:571, src/lib/ai/follow-up-template-agent.ts:739 |
| src/lib/ai/follow-up-template-agent.ts | TemplateInventoryItem | type | 83-95 | no |  | 4 | src/lib/ai/follow-up-template-agent.ts:145, src/lib/ai/follow-up-template-agent.ts:287, src/lib/ai/follow-up-template-agent.ts:288, src/lib/ai/follow-up-template-agent.ts:666 |
| src/lib/ai/follow-up-template-agent.ts | runFollowUpTemplateAgent | function | 97-282 | yes |  | 2 | src/app/api/cron/sequences/route.ts:412, src/lib/services/sequences.ts:678 |
| src/lib/ai/follow-up-template-agent.ts | buildFollowUpTemplateTools | function | 284-568 | no |  | 1 | src/lib/ai/follow-up-template-agent.ts:147 |
| src/lib/ai/follow-up-template-agent.ts | assertFollowUpTemplateSequenceExecution | function | 570-664 | no |  | 1 | src/lib/ai/follow-up-template-agent.ts:103 |
| src/lib/ai/follow-up-template-agent.ts | loadTemplateInventory | function | 666-692 | no |  | 1 | src/lib/ai/follow-up-template-agent.ts:307 |
| src/lib/ai/follow-up-template-agent.ts | buildFollowUpTemplateSystemPrompt | function | 694-737 | no |  | 1 | src/lib/ai/follow-up-template-agent.ts:156 |
| src/lib/ai/follow-up-template-agent.ts | buildConversationHistory | function | 739-777 | no |  | 1 | src/lib/ai/follow-up-template-agent.ts:168 |
| src/lib/ai/follow-up-template-agent.ts | coerceDraftArgs | function | 779-813 | no |  | 1 | src/lib/ai/follow-up-template-agent.ts:381 |
| src/lib/ai/follow-up.ts | FollowUpResult | interface | 7-12 | yes |  | 2 | src/lib/ai/follow-up.ts:51, src/lib/ai/follow-up.ts:105 |
| src/lib/ai/follow-up.ts | DEFAULT_FOLLOW_UP_PROMPT | variable | 14-36 | yes |  | 10 | src/app/api/cron/sequences/route.ts:424, src/app/api/cron/sequences/route.ts:431, src/app/api/cron/sequences/route.ts:522, src/app/api/cron/sequences/route.ts:529, src/app/api/prompt-preview/route.ts:88, src/lib/ai/follow-up.ts:84, ... 4 more |
| src/lib/ai/follow-up.ts | logger | variable | 38-38 | no |  | 2 | src/lib/ai/follow-up.ts:52, src/lib/ai/follow-up.ts:88 |
| src/lib/ai/follow-up.ts | generateFollowUp | function | 44-131 | yes |  | 2 | src/app/api/cron/sequences/route.ts:512, src/lib/services/sequences.ts:991 |
| src/lib/ai/github-runtime.ts | GITHUB_MODELS_INFERENCE_BASE_URL | variable | 5-5 | no |  | 1 | src/lib/ai/github-runtime.ts:228 |
| src/lib/ai/github-runtime.ts | GITHUB_MODELS_CATALOG_URL | variable | 6-6 | no |  | 1 | src/lib/ai/github-runtime.ts:229 |
| src/lib/ai/github-runtime.ts | GITHUB_MODELS_API_VERSION | variable | 7-7 | no |  | 1 | src/lib/ai/github-runtime.ts:112 |
| src/lib/ai/github-runtime.ts | COPILOT_TOKEN_URL | variable | 8-8 | no |  | 1 | src/lib/ai/github-runtime.ts:317 |
| src/lib/ai/github-runtime.ts | DEFAULT_COPILOT_API_BASE_URL | variable | 9-9 | no |  | 1 | src/lib/ai/github-runtime.ts:240 |
| src/lib/ai/github-runtime.ts | COPILOT_API_VERSION | variable | 10-10 | no |  | 1 | src/lib/ai/github-runtime.ts:104 |
| src/lib/ai/github-runtime.ts | COPILOT_EDITOR_VERSION | variable | 11-11 | no |  | 1 | src/lib/ai/github-runtime.ts:101 |
| src/lib/ai/github-runtime.ts | COPILOT_EDITOR_PLUGIN_VERSION | variable | 12-12 | no |  | 1 | src/lib/ai/github-runtime.ts:102 |
| src/lib/ai/github-runtime.ts | COPILOT_USER_AGENT | variable | 13-13 | no |  | 1 | src/lib/ai/github-runtime.ts:103 |
| src/lib/ai/github-runtime.ts | COPILOT_REFRESH_MARGIN_MS | variable | 14-14 | no |  | 1 | src/lib/ai/github-runtime.ts:257 |
| src/lib/ai/github-runtime.ts | COPILOT_MIN_USABLE_TOKEN_MS | variable | 15-15 | no |  | 3 | src/lib/ai/github-runtime.ts:263, src/lib/ai/github-runtime.ts:276, src/lib/ai/github-runtime.ts:291 |
| src/lib/ai/github-runtime.ts | COPILOT_NEGATIVE_CACHE_TTL_MS | variable | 16-16 | no |  | 1 | src/lib/ai/github-runtime.ts:287 |
| src/lib/ai/github-runtime.ts | DEFAULT_COPILOT_TOKEN_EXCHANGE_TIMEOUT_MS | variable | 17-17 | no |  | 1 | src/lib/ai/github-runtime.ts:84 |
| src/lib/ai/github-runtime.ts | CachedCopilotRuntime | type | 19-22 | no |  | 1 | src/lib/ai/github-runtime.ts:43 |
| src/lib/ai/github-runtime.ts | GitHubRuntimeMode | type | 24-24 | yes |  | 1 | src/lib/ai/github-runtime.ts:27 |
| src/lib/ai/github-runtime.ts | GitHubRuntimeConfig | type | 26-33 | yes |  | 5 | src/lib/ai/github-runtime.ts:20, src/lib/ai/github-runtime.ts:224, src/lib/ai/github-runtime.ts:237, src/lib/ai/github-runtime.ts:238, src/lib/ai/github-runtime.ts:412 |
| src/lib/ai/github-runtime.ts | GitHubRuntimePreference | type | 35-35 | yes |  | 1 | src/lib/ai/github-runtime.ts:375 |
| src/lib/ai/github-runtime.ts | GitHubCopilotHeaderMessage | type | 37-40 | no |  | 1 | src/lib/ai/github-runtime.ts:177 |
| src/lib/ai/github-runtime.ts | logger | variable | 42-42 | no |  | 6 | src/lib/ai/github-runtime.ts:68, src/lib/ai/github-runtime.ts:264, src/lib/ai/github-runtime.ts:277, src/lib/ai/github-runtime.ts:288, src/lib/ai/github-runtime.ts:292, src/lib/ai/github-runtime.ts:390 |
| src/lib/ai/github-runtime.ts | copilotRuntimeCache | variable | 43-43 | no |  | 2 | src/lib/ai/github-runtime.ts:256, src/lib/ai/github-runtime.ts:303 |
| src/lib/ai/github-runtime.ts | copilotNegativeCache | variable | 44-44 | no |  | 3 | src/lib/ai/github-runtime.ts:261, src/lib/ai/github-runtime.ts:287, src/lib/ai/github-runtime.ts:307 |
| src/lib/ai/github-runtime.ts | trimOrNull | function | 46-53 | no |  | 4 | src/lib/ai/github-runtime.ts:198, src/lib/ai/github-runtime.ts:377, src/lib/ai/github-runtime.ts:414, src/lib/ai/github-runtime.ts:429 |
| src/lib/ai/github-runtime.ts | readBoundedNumberEnv | function | 55-77 | no |  | 2 | src/lib/ai/github-runtime.ts:80, src/lib/ai/github-runtime.ts:82 |
| src/lib/ai/github-runtime.ts | getCopilotTokenExchangeTimeoutMs | function | 79-91 | no |  | 1 | src/lib/ai/github-runtime.ts:324 |
| src/lib/ai/github-runtime.ts | hashToken | function | 93-95 | no |  | 1 | src/lib/ai/github-runtime.ts:254 |
| src/lib/ai/github-runtime.ts | buildCopilotHeaders | function | 97-106 | no |  | 2 | src/lib/ai/github-runtime.ts:248, src/lib/ai/github-runtime.ts:321 |
| src/lib/ai/github-runtime.ts | buildGitHubModelsHeaders | function | 108-114 | no |  | 1 | src/lib/ai/github-runtime.ts:230 |
| src/lib/ai/github-runtime.ts | resolveCopilotProxyHost | function | 116-132 | no |  | 1 | src/lib/ai/github-runtime.ts:146 |
| src/lib/ai/github-runtime.ts | deriveCopilotApiBaseUrlFromToken | function | 134-152 | yes |  | 2 | src/lib/ai/github-runtime.ts:240, src/lib/ai/github-runtime.ts:382 |
| src/lib/ai/github-runtime.ts | normalizeBaseUrl | function | 154-156 | no |  | 1 | src/lib/ai/github-runtime.ts:239 |
| src/lib/ai/github-runtime.ts | containsGitHubCopilotImageContent | function | 158-174 | no |  | 3 | src/lib/ai/github-runtime.ts:160, src/lib/ai/github-runtime.ts:172, src/lib/ai/github-runtime.ts:182 |
| src/lib/ai/github-runtime.ts | buildGitHubCopilotDynamicHeaders | function | 176-191 | yes |  | 4 | src/lib/ai/chat-agent.ts:477, src/lib/ai/chat-agent.ts:1029, src/lib/ai/llm.ts:324, src/lib/ai/llm.ts:420 |
| src/lib/ai/github-runtime.ts | parseCopilotTokenResponse | function | 193-222 | no |  | 1 | src/lib/ai/github-runtime.ts:301 |
| src/lib/ai/github-runtime.ts | buildModelsRuntime | function | 224-233 | no |  | 1 | src/lib/ai/github-runtime.ts:407 |
| src/lib/ai/github-runtime.ts | buildCopilotRuntime | function | 235-251 | no |  | 2 | src/lib/ai/github-runtime.ts:302, src/lib/ai/github-runtime.ts:384 |
| src/lib/ai/github-runtime.ts | exchangeGitHubTokenForCopilotRuntime | function | 253-309 | no |  | 1 | src/lib/ai/github-runtime.ts:388 |
| src/lib/ai/github-runtime.ts | fetchCopilotTokenExchange | function | 311-343 | no |  | 1 | src/lib/ai/github-runtime.ts:274 |
| src/lib/ai/github-runtime.ts | isTransientHttpStatus | function | 345-353 | no |  | 1 | src/lib/ai/github-runtime.ts:327 |
| src/lib/ai/github-runtime.ts | isTransientCopilotExchangeError | function | 355-367 | no |  | 1 | src/lib/ai/github-runtime.ts:335 |
| src/lib/ai/github-runtime.ts | delay | function | 369-371 | no |  | 2 | src/lib/ai/github-runtime.ts:328, src/lib/ai/github-runtime.ts:338 |
| src/lib/ai/github-runtime.ts | resolveGitHubRuntime | function | 373-408 | yes |  | 6 | src/lib/ai/chat-agent.ts:469, src/lib/ai/chat-agent.ts:1017, src/lib/ai/chat-agent.ts:1116, src/lib/ai/llm.ts:306, src/lib/ai/llm.ts:409, src/lib/integration-metadata.ts:409 |
| src/lib/ai/github-runtime.ts | normalizeGitHubRuntimeModelId | function | 410-424 | yes |  | 5 | src/lib/ai/chat-agent.ts:470, src/lib/ai/chat-agent.ts:1018, src/lib/ai/chat-agent.ts:1117, src/lib/ai/llm.ts:307, src/lib/integration-metadata.ts:446 |
| src/lib/ai/github-runtime.ts | isGitHubCopilotAnthropicModel | function | 426-431 | yes |  | 2 | src/lib/ai/chat-agent.ts:77, src/lib/ai/llm.ts:310 |
| src/lib/ai/llm.ts | LLMProvider | type | 14-22 | yes |  | 29 | src/app/api/cron/sequences/route.ts:284, src/app/api/cron/sequences/route.ts:416, src/app/api/cron/sequences/route.ts:513, src/app/api/integrations/ai/test/route.ts:13, src/app/api/integrations/ai/test/route.ts:29, src/app/api/integrations/ai/test/route.ts:133, ... 23 more |
| src/lib/ai/llm.ts | ChatMessage | interface | 24-27 | yes |  | 23 | src/lib/ai/chat-agent-types.ts:5, src/lib/ai/context.ts:58, src/lib/ai/context.ts:204, src/lib/ai/follow-up.ts:83, src/lib/ai/llm.ts:41, src/lib/ai/llm.ts:114, ... 17 more |
| src/lib/ai/llm.ts | LLMResponse | interface | 29-32 | yes |  | 10 | src/lib/ai/llm.ts:43, src/lib/ai/llm.ts:116, src/lib/ai/llm.ts:142, src/lib/ai/llm.ts:177, src/lib/ai/llm.ts:209, src/lib/ai/llm.ts:240, ... 4 more |
| src/lib/ai/llm.ts | logger | variable | 34-34 | no |  | 1 | src/lib/ai/llm.ts:45 |
| src/lib/ai/llm.ts | CHAT_COMPLETION_TIMEOUT_MS | variable | 35-35 | no |  | 8 | src/lib/ai/llm.ts:90, src/lib/ai/llm.ts:117, src/lib/ai/llm.ts:143, src/lib/ai/llm.ts:213, src/lib/ai/llm.ts:244, src/lib/ai/llm.ts:276, ... 2 more |
| src/lib/ai/llm.ts | chatCompletion | function | 37-109 | yes |  | 5 | src/lib/ai/follow-up.ts:96, src/lib/ai/qualify.ts:135, src/lib/ai/summarize.ts:43, src/lib/automation/memory.ts:487, src/lib/whatsapp-templates.ts:804 |
| src/lib/ai/llm.ts | openAIChat | function | 111-135 | no |  | 1 | src/lib/ai/llm.ts:71 |
| src/lib/ai/llm.ts | anthropicChat | function | 137-170 | no |  | 1 | src/lib/ai/llm.ts:73 |
| src/lib/ai/llm.ts | geminiChat | function | 172-202 | no |  | 1 | src/lib/ai/llm.ts:75 |
| src/lib/ai/llm.ts | openRouterChat | function | 204-233 | no |  | 1 | src/lib/ai/llm.ts:85 |
| src/lib/ai/llm.ts | groqChat | function | 235-265 | no |  | 1 | src/lib/ai/llm.ts:81 |
| src/lib/ai/llm.ts | nvidiaChat | function | 267-297 | no |  | 1 | src/lib/ai/llm.ts:83 |
| src/lib/ai/llm.ts | githubChat | function | 299-384 | no |  | 2 | src/lib/ai/llm.ts:77, src/lib/ai/llm.ts:79 |
| src/lib/ai/llm.ts | withChatCompletionTimeout | function | 386-406 | no |  | 1 | src/lib/ai/llm.ts:67 |
| src/lib/ai/llm.ts | githubCopilotAnthropicChat | function | 408-447 | no |  | 1 | src/lib/ai/llm.ts:311 |
| src/lib/ai/llm.ts | buildGitHubResponsesInput | function | 449-463 | no |  | 1 | src/lib/ai/llm.ts:338 |
| src/lib/ai/llm.ts | readResponsesOutputText | function | 465-501 | no |  | 1 | src/lib/ai/llm.ts:351 |
| src/lib/ai/llm.ts | readChatMessageContent | function | 503-531 | no |  | 5 | src/lib/ai/llm.ts:132, src/lib/ai/llm.ts:230, src/lib/ai/llm.ts:262, src/lib/ai/llm.ts:294, src/lib/ai/llm.ts:381 |
| src/lib/ai/llm.ts | mapTokenUsage | function | 533-559 | no |  | 6 | src/lib/ai/llm.ts:133, src/lib/ai/llm.ts:231, src/lib/ai/llm.ts:263, src/lib/ai/llm.ts:295, src/lib/ai/llm.ts:352, src/lib/ai/llm.ts:382 |
| src/lib/ai/llm.ts | tryParseJson | function | 561-567 | no |  | 1 | src/lib/ai/llm.ts:371 |
| src/lib/ai/llm.ts | readProviderErrorMessage | function | 569-589 | no |  | 1 | src/lib/ai/llm.ts:374 |
| src/lib/ai/llm.ts | mockChatCompletion | function | 591-653 | no |  | 1 | src/lib/ai/llm.ts:56 |
| src/lib/ai/llm.ts | buildMockQualificationResponse | function | 655-781 | no |  | 1 | src/lib/ai/llm.ts:603 |
| src/lib/ai/llm.ts | extractKnowledgeContext | function | 783-791 | no |  | 1 | src/lib/ai/llm.ts:662 |
| src/lib/ai/llm.ts | extractKnowledgeSnippet | function | 793-810 | no |  | 1 | src/lib/ai/llm.ts:663 |
| src/lib/ai/llm.ts | extractCompany | function | 812-827 | no |  | 1 | src/lib/ai/llm.ts:666 |
| src/lib/ai/llm.ts | buildNeedsList | function | 829-843 | no |  | 1 | src/lib/ai/llm.ts:669 |
| src/lib/ai/llm.ts | inferPrimaryNeed | function | 845-853 | no |  | 4 | src/lib/ai/llm.ts:612, src/lib/ai/llm.ts:626, src/lib/ai/llm.ts:640, src/lib/ai/llm.ts:641 |
| src/lib/ai/llm.ts | inferInterestLevel | function | 855-861 | no |  | 2 | src/lib/ai/llm.ts:626, src/lib/ai/llm.ts:636 |
| src/lib/ai/llm.ts | extractNamedField | function | 863-872 | no |  | 1 | src/lib/ai/llm.ts:611 |
| src/lib/ai/llm.ts | previewText | function | 874-881 | no |  | 3 | src/lib/ai/llm.ts:60, src/lib/ai/llm.ts:96, src/lib/ai/llm.ts:888 |
| src/lib/ai/llm.ts | summarizeMessages | function | 883-890 | no |  | 1 | src/lib/ai/llm.ts:51 |
| src/lib/ai/memory-prompt.ts | formatLeadMemoryPromptBlock | function | 3-85 | yes |  | 0 |  |
| src/lib/ai/memory-prompt.ts | formatStructuredFacts | function | 87-119 | no |  | 1 | src/lib/ai/memory-prompt.ts:58 |
| src/lib/ai/model-defaults.ts | ChatProvider | type | 3-11 | yes |  | 7 | src/app/(dashboard)/dashboard/settings/page.tsx:2824, src/lib/ai/model-defaults.ts:30, src/lib/ai/model-defaults.ts:89, src/lib/ai/model-defaults.ts:94, src/lib/ai/model-defaults.ts:101, src/lib/ai/model-defaults.ts:109, ... 1 more |
| src/lib/ai/model-defaults.ts | UserFacingChatProvider | type | 13-19 | yes |  | 5 | src/lib/ai/model-defaults.ts:21, src/lib/ai/model-defaults.ts:42, src/lib/ai/model-defaults.ts:95, src/lib/ai/model-defaults.ts:97, src/lib/ai/model-defaults.ts:127 |
| src/lib/ai/model-defaults.ts | USER_FACING_CHAT_PROVIDERS | variable | 21-28 | yes |  | 1 | src/lib/ai/model-defaults.ts:96 |
| src/lib/ai/model-defaults.ts | DEFAULT_CHAT_MODEL_BY_PROVIDER | variable | 30-39 | yes |  | 1 | src/lib/ai/model-defaults.ts:90 |
| src/lib/ai/model-defaults.ts | CURATED_CHAT_MODELS_BY_PROVIDER | variable | 41-87 | yes |  | 1 | src/lib/ai/model-defaults.ts:103 |
| src/lib/ai/model-defaults.ts | getDefaultChatModel | function | 89-91 | yes |  | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:2821, src/lib/ai/model-defaults.ts:145 |
| src/lib/ai/model-defaults.ts | isUserFacingChatProvider | function | 93-99 | yes |  | 2 | src/lib/ai/model-defaults.ts:102, src/lib/ai/model-defaults.ts:135 |
| src/lib/ai/model-defaults.ts | getCuratedChatModelOptions | function | 101-105 | yes |  | 4 | src/app/(dashboard)/dashboard/settings/page.tsx:354, src/lib/integration-metadata.ts:480, src/lib/integration-metadata.ts:513, src/lib/integration-metadata.ts:537 |
| src/lib/ai/model-defaults.ts | normalizeChatProvider | function | 107-123 | yes |  | 1 | src/lib/ai/model-defaults.ts:128 |
| src/lib/ai/model-defaults.ts | normalizeUserFacingChatProvider | function | 125-136 | yes |  | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:499 |
| src/lib/ai/model-defaults.ts | normalizeChatModelForProvider | function | 138-157 | yes |  | 6 | src/app/(dashboard)/dashboard/settings/page.tsx:506, src/app/api/integrations/ai/test/route.ts:78, src/app/api/settings/route.ts:309, src/app/api/settings/route.ts:700, src/lib/admin/customer-config-sections.ts:302, src/lib/ai/runtime-config.ts:162 |
| src/lib/ai/priya-contract.ts | PRIYA_STATUS_SIGNALS | variable | 7-15 | yes |  | 2 | src/lib/ai/priya-contract.ts:25, src/lib/ai/priya-contract.ts:277 |
| src/lib/ai/priya-contract.ts | PRIYA_TOOL_REQUEST_TYPES | variable | 17-23 | yes |  | 1 | src/lib/ai/priya-contract.ts:26 |
| src/lib/ai/priya-contract.ts | PriyaStatusSignal | type | 25-25 | yes |  | 4 | src/lib/ai/priya-contract.ts:52, src/lib/ai/priya-contract.ts:218, src/lib/ai/priya-contract.ts:275, src/lib/ai/priya-contract.ts:278 |
| src/lib/ai/priya-contract.ts | PriyaToolRequestType | type | 26-26 | yes |  | 2 | src/lib/ai/priya-contract.ts:39, src/lib/ai/priya-contract.ts:265 |
| src/lib/ai/priya-contract.ts | PriyaCollectedData | type | 28-36 | yes |  | 5 | src/lib/ai/priya-contract.ts:49, src/lib/ai/priya-contract.ts:104, src/lib/ai/priya-contract.ts:232, src/lib/ai/priya-contract.ts:309, src/lib/ai/priya-contract.ts:319 |
| src/lib/ai/priya-contract.ts | PriyaToolRequest | type | 38-45 | yes |  | 12 | src/lib/ai/priya-contract.ts:55, src/lib/ai/priya-contract.ts:247, src/lib/ai/qualify.ts:44, src/lib/services/priya-whatsapp-tools.ts:273, src/lib/services/priya-whatsapp-tools.ts:298, src/lib/services/priya-whatsapp-tools.ts:300, ... 6 more |
| src/lib/ai/priya-contract.ts | PriyaWhatsAppAgentOutput | type | 47-56 | yes |  | 10 | src/lib/ai/priya-contract.ts:116, src/lib/ai/priya-contract.ts:156, src/lib/ai/priya-contract.ts:297, src/lib/ai/priya-contract.ts:315, src/lib/ai/runtime-validation.ts:145, src/lib/ai/runtime-validation.ts:211, ... 4 more |
| src/lib/ai/priya-contract.ts | PRIYA_WHATSAPP_JSON_RESPONSE_CONTRACT | variable | 58-102 | yes |  | 2 | src/app/api/prompt-preview/route.ts:113, src/lib/ai/qualify.ts:78 |
| src/lib/ai/priya-contract.ts | DATA_POINT_KEYS | variable | 104-111 | no |  | 2 | src/lib/ai/priya-contract.ts:310, src/lib/ai/priya-contract.ts:320 |
| src/lib/ai/priya-contract.ts | normalizePriyaWhatsAppAgentOutput | function | 113-140 | yes |  | 2 | src/lib/ai/qualify.ts:146, src/lib/services/priya-whatsapp-tools.ts:251 |
| src/lib/ai/priya-contract.ts | looksLikePriyaWhatsAppAgentOutput | function | 142-153 | yes |  | 1 | src/lib/ai/qualify.ts:144 |
| src/lib/ai/priya-contract.ts | priyaOutputToQualificationResult | function | 155-215 | yes |  | 2 | src/lib/ai/qualify.ts:145, src/lib/services/whatsapp-agent.ts:1607 |
| src/lib/ai/priya-contract.ts | mapPriyaStatusSignalToQualificationStatus | function | 217-230 | yes |  | 1 | src/lib/ai/priya-contract.ts:158 |
| src/lib/ai/priya-contract.ts | normalizeCollectedData | function | 232-245 | no |  | 1 | src/lib/ai/priya-contract.ts:123 |
| src/lib/ai/priya-contract.ts | normalizeToolRequests | function | 247-263 | no |  | 1 | src/lib/ai/priya-contract.ts:138 |
| src/lib/ai/priya-contract.ts | normalizeToolRequestType | function | 265-273 | no |  | 1 | src/lib/ai/priya-contract.ts:252 |
| src/lib/ai/priya-contract.ts | normalizeStatusSignal | function | 275-282 | no |  | 1 | src/lib/ai/priya-contract.ts:133 |
| src/lib/ai/priya-contract.ts | normalizeScoreSignal | function | 284-288 | no |  | 1 | src/lib/ai/priya-contract.ts:132 |
| src/lib/ai/priya-contract.ts | normalizeConfidence | function | 290-294 | no |  | 1 | src/lib/ai/priya-contract.ts:137 |
| src/lib/ai/priya-contract.ts | mapPriyaOutputToNextAction | function | 296-307 | no |  | 1 | src/lib/ai/priya-contract.ts:161 |
| src/lib/ai/priya-contract.ts | buildNeedsFromCollectedData | function | 309-313 | no |  | 1 | src/lib/ai/priya-contract.ts:165 |
| src/lib/ai/priya-contract.ts | firstImageToolRequest | function | 315-317 | no |  | 2 | src/lib/ai/priya-contract.ts:209, src/lib/ai/priya-contract.ts:210 |
| src/lib/ai/priya-contract.ts | buildFallbackLeadSummary | function | 319-324 | no |  | 1 | src/lib/ai/priya-contract.ts:131 |
| src/lib/ai/priya-contract.ts | asRecord | function | 326-330 | no |  | 4 | src/lib/ai/priya-contract.ts:117, src/lib/ai/priya-contract.ts:143, src/lib/ai/priya-contract.ts:233, src/lib/ai/priya-contract.ts:251 |
| src/lib/ai/priya-contract.ts | readString | function | 332-334 | no |  | 17 | src/lib/ai/priya-contract.ts:119, src/lib/ai/priya-contract.ts:120, src/lib/ai/priya-contract.ts:121, src/lib/ai/priya-contract.ts:129, src/lib/ai/priya-contract.ts:130, src/lib/ai/priya-contract.ts:145, ... 11 more |
| src/lib/ai/priya-live-tool-prompt.ts | PRIYA_LIVE_TOOL_NAMES | variable | 3-9 | yes |  | 1 | src/app/api/prompt-preview/route.ts:114 |
| src/lib/ai/priya-live-tool-prompt.ts | buildDirectPriyaLiveToolSystemPrompt | function | 11-13 | yes |  | 4 | src/app/api/prompt-preview/route.ts:84, src/lib/agent-transparency.ts:275, src/lib/services/whatsapp-agent.ts:799, src/lib/services/whatsapp-agent.ts:1584 |
| src/lib/ai/priya-live-tool-prompt.ts | buildDirectPriyaLiveToolInstructionLayer | function | 15-25 | yes |  | 5 | src/app/api/prompt-preview/route.ts:82, src/lib/agent-transparency.ts:267, src/lib/ai/priya-live-tool-prompt.ts:12, src/lib/ai/priya-live-tool-prompt.ts:43, src/lib/services/whatsapp-agent.ts:804 |
| src/lib/ai/priya-live-tool-prompt.ts | buildDirectPriyaLiveToolPromptLayers | function | 27-46 | yes |  | 2 | src/lib/agent-transparency.ts:269, src/lib/services/whatsapp-agent.ts:802 |
| src/lib/ai/priya-memory.ts | PriyaCompactMemory | type | 5-31 | yes |  | 4 | src/lib/ai/priya-memory.ts:71, src/lib/ai/priya-memory.ts:106, src/lib/ai/priya-memory.ts:117, src/lib/services/priya-whatsapp-tools.ts:35 |
| src/lib/ai/priya-memory.ts | buildPriyaMemorySessionKey | function | 33-47 | yes |  | 1 | src/lib/ai/priya-memory.ts:53 |
| src/lib/ai/priya-memory.ts | buildPriyaMemorySessionKeyFromEnv | function | 49-61 | yes |  | 5 | src/lib/agent-transparency.ts:402, src/lib/ai/runtime-validation.ts:118, src/lib/lead-memory-dashboard-view.ts:98, src/lib/services/whatsapp-agent.ts:773, src/lib/services/whatsapp-agent.ts:1557 |
| src/lib/ai/priya-memory.ts | normalizePhoneForPriyaSession | function | 63-66 | yes |  | 1 | src/lib/ai/priya-memory.ts:39 |
| src/lib/ai/priya-memory.ts | buildCompactPriyaMemory | function | 68-104 | yes |  | 4 | src/lib/agent-transparency.ts:406, src/lib/ai/runtime-validation.ts:122, src/lib/services/whatsapp-agent.ts:777, src/lib/services/whatsapp-agent.ts:1561 |
| src/lib/ai/priya-memory.ts | summarizeCompactPriyaMemory | function | 106-115 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:843 |
| src/lib/ai/priya-memory.ts | formatPriyaMemoryForPrompt | function | 117-153 | yes |  | 3 | src/lib/agent-transparency.ts:413, src/lib/ai/runtime-validation.ts:124, src/lib/services/whatsapp-agent.ts:1565 |
| src/lib/ai/priya-memory.ts | readKnownPreferences | function | 155-166 | no |  | 1 | src/lib/ai/priya-memory.ts:72 |
| src/lib/ai/priya-memory.ts | sanitizeSessionPart | function | 168-170 | no |  | 1 | src/lib/ai/priya-memory.ts:38 |
| src/lib/ai/priya-memory.ts | truncate | function | 172-176 | no |  | 1 | src/lib/ai/priya-memory.ts:93 |
| src/lib/ai/prompting.ts | AgentChannel | type | 11-14 | no |  | 5 | src/lib/ai/prompting.ts:29, src/lib/ai/prompting.ts:64, src/lib/ai/prompting.ts:226, src/lib/ai/prompting.ts:285, src/lib/ai/prompting.ts:305 |
| src/lib/ai/prompting.ts | SystemPromptLayer | type | 16-26 | yes |  | 7 | src/lib/agent-transparency.ts:91, src/lib/agent-transparency.ts:765, src/lib/agent-transparency.ts:813, src/lib/agent-transparency.ts:830, src/lib/ai/priya-live-tool-prompt.ts:30, src/lib/ai/prompting.ts:127, ... 1 more |
| src/lib/ai/prompting.ts | composeChannelSystemPrompt | function | 28-61 | yes |  | 6 | src/app/api/cron/sequences/route.ts:421, src/app/api/cron/sequences/route.ts:519, src/app/api/prompt-preview/route.ts:86, src/lib/services/sequences.ts:669, src/lib/services/sequences.ts:1002, src/lib/vapi.ts:574 |
| src/lib/ai/prompting.ts | buildChannelSystemPromptLayers | function | 63-128 | yes |  | 2 | src/lib/agent-transparency.ts:329, src/lib/ai/prompting.ts:35 |
| src/lib/ai/prompting.ts | buildTemporalContextSection | function | 130-190 | yes |  | 0 |  |
| src/lib/ai/prompting.ts | buildBusinessProfileSection | function | 192-224 | no |  | 1 | src/lib/ai/prompting.ts:77 |
| src/lib/ai/prompting.ts | buildChannelOverlay | function | 226-283 | no |  | 1 | src/lib/ai/prompting.ts:81 |
| src/lib/ai/prompting.ts | buildAgentIdentityIntro | function | 285-302 | no |  | 1 | src/lib/ai/prompting.ts:227 |
| src/lib/ai/prompting.ts | buildCapabilitySection | function | 304-403 | no |  | 1 | src/lib/ai/prompting.ts:82 |
| src/lib/ai/prompting.ts | formatDateTime | function | 405-416 | no |  | 4 | src/lib/ai/prompting.ts:138, src/lib/ai/prompting.ts:144, src/lib/ai/prompting.ts:153, src/lib/ai/prompting.ts:162 |
| src/lib/ai/prompting.ts | formatDate | function | 418-425 | no |  | 1 | src/lib/ai/prompting.ts:139 |
| src/lib/ai/prompting.ts | yesNo | function | 427-429 | no |  | 24 | src/lib/ai/prompting.ts:313, src/lib/ai/prompting.ts:316, src/lib/ai/prompting.ts:319, src/lib/ai/prompting.ts:322, src/lib/ai/prompting.ts:325, src/lib/ai/prompting.ts:334, ... 18 more |
| src/lib/ai/qualify.ts | QualificationResult | interface | 18-48 | yes |  | 47 | src/lib/ai/priya-contract.ts:157, src/lib/ai/priya-contract.ts:219, src/lib/ai/priya-contract.ts:298, src/lib/ai/qualify.ts:88, src/lib/ai/qualify.ts:150, src/lib/ai/qualify.ts:273, ... 41 more |
| src/lib/ai/qualify.ts | QualificationPromptOptions | type | 50-53 | no |  | 1 | src/lib/ai/qualify.ts:87 |
| src/lib/ai/qualify.ts | DEFAULT_QUALIFICATION_SYSTEM_PROMPT | variable | 55-75 | yes |  | 5 | src/app/api/prompt-preview/route.ts:78, src/lib/agent-transparency.ts:261, src/lib/ai/qualify.ts:101, src/lib/services/whatsapp-agent.ts:792, src/lib/services/whatsapp-agent.ts:976 |
| src/lib/ai/qualify.ts | QUALIFICATION_JSON_RESPONSE_CONTRACT | variable | 77-78 | yes |  | 1 | src/lib/ai/qualify.ts:103 |
| src/lib/ai/qualify.ts | qualifyLead | function | 80-175 | yes |  | 0 |  |
| src/lib/ai/qualify.ts | extractJsonObjectFromText | function | 177-198 | no |  | 1 | src/lib/ai/qualify.ts:138 |
| src/lib/ai/qualify.ts | findFirstBalancedJsonObject | function | 200-237 | no |  | 2 | src/lib/ai/qualify.ts:185, src/lib/ai/qualify.ts:247 |
| src/lib/ai/qualify.ts | buildSafeUnparsedSuggestedResponse | function | 239-264 | no |  | 1 | src/lib/ai/qualify.ts:152 |
| src/lib/ai/qualify.ts | containsInternalQualificationFields | function | 266-270 | no |  | 1 | src/lib/ai/qualify.ts:255 |
| src/lib/ai/qualify.ts | normalizeQualificationResult | function | 272-324 | no |  | 1 | src/lib/ai/qualify.ts:150 |
| src/lib/ai/qualify.ts | normalizeStatus | function | 326-338 | no |  | 1 | src/lib/ai/qualify.ts:276 |
| src/lib/ai/qualify.ts | normalizeNextAction | function | 340-354 | no |  | 1 | src/lib/ai/qualify.ts:277 |
| src/lib/ai/qualify.ts | buildDefaultSuggestedResponse | function | 356-364 | no |  | 2 | src/lib/ai/qualify.ts:263, src/lib/ai/qualify.ts:285 |
| src/lib/ai/qualify.ts | looksLikeKnowledgeQuestion | function | 366-379 | no |  | 1 | src/lib/ai/qualify.ts:96 |
| src/lib/ai/qualify.ts | buildConversationMessages | function | 381-388 | yes |  | 0 |  |
| src/lib/ai/rag.ts | CHUNK_SIZE | variable | 7-7 | no |  | 1 | src/lib/ai/rag.ts:63 |
| src/lib/ai/rag.ts | CHUNK_OVERLAP | variable | 8-8 | no |  | 1 | src/lib/ai/rag.ts:63 |
| src/lib/ai/rag.ts | DEFAULT_MIN_SCORE | variable | 9-9 | no |  | 2 | src/lib/ai/rag.ts:234, src/lib/ai/rag.ts:257 |
| src/lib/ai/rag.ts | MAX_SEARCH_CANDIDATES | variable | 10-10 | no |  | 2 | src/lib/ai/rag.ts:362, src/lib/ai/rag.ts:391 |
| src/lib/ai/rag.ts | logger | variable | 11-11 | no |  | 9 | src/lib/ai/rag.ts:52, src/lib/ai/rag.ts:65, src/lib/ai/rag.ts:114, src/lib/ai/rag.ts:132, src/lib/ai/rag.ts:157, src/lib/ai/rag.ts:186, ... 3 more |
| src/lib/ai/rag.ts | DocumentProcessingOptions | interface | 13-20 | yes |  | 4 | src/lib/ai/rag.ts:50, src/lib/ai/rag.ts:130, src/lib/ai/rag.ts:184, src/lib/ai/rag.ts:479 |
| src/lib/ai/rag.ts | KnowledgeMatch | interface | 22-33 | yes |  | 8 | src/lib/ai/context.ts:97, src/lib/ai/context.ts:233, src/lib/ai/rag.ts:219, src/lib/ai/rag.ts:254, src/lib/ai/rag.ts:276, src/lib/ai/rag.ts:305, ... 2 more |
| src/lib/ai/rag.ts | RawKnowledgeChunk | type | 35-45 | no |  | 1 | src/lib/ai/rag.ts:344 |
| src/lib/ai/rag.ts | processTextDocument | function | 47-125 | yes |  | 4 | src/lib/ai/rag.ts:164, src/lib/ai/rag.ts:194, src/lib/services/knowledge.ts:344, src/lib/test-simulator/fixtures.ts:212 |
| src/lib/ai/rag.ts | processCSVDocument | function | 127-179 | yes |  | 2 | src/lib/services/knowledge.ts:364, src/lib/services/knowledge.ts:412 |
| src/lib/ai/rag.ts | processTXTDocument | function | 181-209 | yes |  | 2 | src/lib/services/knowledge.ts:385, src/lib/services/knowledge.ts:438 |
| src/lib/ai/rag.ts | searchKnowledgeBaseDetailed | function | 211-244 | yes |  | 8 | src/app/api/vapi/tools/rag/route.ts:57, src/app/api/vapi/tools/rag/route.ts:88, src/app/api/vapi/tools/rag/route.ts:141, src/lib/ai/context.ts:245, src/lib/ai/rag.ts:315, src/lib/services/ai-calling-tool-operations.ts:116, ... 2 more |
| src/lib/ai/rag.ts | searchKnowledgeBaseLexical | function | 246-308 | no |  | 1 | src/lib/ai/rag.ts:220 |
| src/lib/ai/rag.ts | searchKnowledgeBase | function | 310-320 | yes |  | 0 |  |
| src/lib/ai/rag.ts | formatKnowledgeMatches | function | 322-340 | yes |  | 7 | src/app/api/vapi/tools/rag/route.ts:73, src/app/api/vapi/tools/rag/route.ts:104, src/app/api/vapi/tools/rag/route.ts:158, src/lib/ai/context.ts:250, src/lib/ai/rag.ts:319, src/lib/services/ai-calling-tool-operations.ts:133, ... 1 more |
| src/lib/ai/rag.ts | readSearchableKnowledgeChunks | function | 342-406 | no |  | 1 | src/lib/ai/rag.ts:265 |
| src/lib/ai/rag.ts | recordKnowledgeSearchUsage | function | 408-430 | no |  | 1 | src/lib/ai/rag.ts:221 |
| src/lib/ai/rag.ts | parseCsvRows | function | 432-474 | no |  | 1 | src/lib/ai/rag.ts:139 |
| src/lib/ai/rag.ts | buildChunkMetadata | function | 476-492 | no |  | 1 | src/lib/ai/rag.ts:85 |
| src/lib/ai/rag.ts | normalizeLabels | function | 494-496 | no |  | 1 | src/lib/ai/rag.ts:255 |
| src/lib/ai/rag.ts | normalizeText | function | 498-505 | no |  | 1 | src/lib/ai/rag.ts:62 |
| src/lib/ai/rag.ts | tokenizeForSearch | function | 507-512 | no |  | 1 | src/lib/ai/rag.ts:258 |
| src/lib/ai/rag.ts | scoreLexicalMatch | function | 514-556 | no |  | 1 | src/lib/ai/rag.ts:277 |
| src/lib/ai/rag.ts | countTokenHits | function | 558-570 | no |  | 1 | src/lib/ai/rag.ts:550 |
| src/lib/ai/rag.ts | splitIntoChunks | function | 572-594 | no |  | 1 | src/lib/ai/rag.ts:63 |
| src/lib/ai/runtime-config.ts | AIConfigRuntimeShape | type | 15-24 | no |  | 7 | src/lib/ai/runtime-config.ts:62, src/lib/ai/runtime-config.ts:82, src/lib/ai/runtime-config.ts:98, src/lib/ai/runtime-config.ts:111, src/lib/ai/runtime-config.ts:135, src/lib/ai/runtime-config.ts:158, ... 1 more |
| src/lib/ai/runtime-config.ts | logger | variable | 26-26 | no |  | 9 | src/lib/ai/runtime-config.ts:170, src/lib/ai/runtime-config.ts:194, src/lib/ai/runtime-config.ts:224, src/lib/ai/runtime-config.ts:274, src/lib/ai/runtime-config.ts:308, src/lib/ai/runtime-config.ts:347, ... 3 more |
| src/lib/ai/runtime-config.ts | GITHUB_RUNTIME_TOKEN_SELECT | variable | 27-35 | no |  | 1 | src/lib/ai/runtime-config.ts:129 |
| src/lib/ai/runtime-config.ts | trimOrNull | function | 37-44 | no |  | 10 | src/lib/ai/runtime-config.ts:89, src/lib/ai/runtime-config.ts:99, src/lib/ai/runtime-config.ts:175, src/lib/ai/runtime-config.ts:176, src/lib/ai/runtime-config.ts:178, src/lib/ai/runtime-config.ts:190, ... 4 more |
| src/lib/ai/runtime-config.ts | normalizeChatProvider | function | 46-60 | no |  | 1 | src/lib/ai/runtime-config.ts:161 |
| src/lib/ai/runtime-config.ts | hasGitHubRuntimeFields | function | 62-79 | no |  | 1 | src/lib/ai/runtime-config.ts:137 |
| src/lib/ai/runtime-config.ts | readManualGitHubToken | function | 81-96 | no |  | 3 | src/lib/ai/runtime-config.ts:255, src/lib/ai/runtime-config.ts:296, src/lib/ai/runtime-config.ts:385 |
| src/lib/ai/runtime-config.ts | readUsableStoredGitHubToken | function | 98-109 | no |  | 2 | src/lib/ai/runtime-config.ts:306, src/lib/ai/runtime-config.ts:374 |
| src/lib/ai/runtime-config.ts | isRefreshTokenExpired | function | 111-116 | no |  | 1 | src/lib/ai/runtime-config.ts:305 |
| src/lib/ai/runtime-config.ts | formatDate | function | 118-120 | no |  | 7 | src/lib/ai/runtime-config.ts:277, src/lib/ai/runtime-config.ts:311, src/lib/ai/runtime-config.ts:312, src/lib/ai/runtime-config.ts:350, src/lib/ai/runtime-config.ts:351, src/lib/ai/runtime-config.ts:368, ... 1 more |
| src/lib/ai/runtime-config.ts | errorMessage | function | 122-124 | no |  | 4 | src/lib/ai/runtime-config.ts:369, src/lib/ai/runtime-config.ts:380, src/lib/ai/runtime-config.ts:393, src/lib/ai/runtime-config.ts:399 |
| src/lib/ai/runtime-config.ts | loadLatestGitHubRuntimeTokenState | function | 126-131 | no |  | 2 | src/lib/ai/runtime-config.ts:283, src/lib/ai/runtime-config.ts:359 |
| src/lib/ai/runtime-config.ts | loadAIConfigForRuntime | function | 133-154 | yes |  | 1 | src/lib/ai/runtime-config.ts:160 |
| src/lib/ai/runtime-config.ts | resolveChatConfig | function | 156-247 | yes |  | 12 | src/app/api/cron/sequences/route.ts:200, src/app/api/integrations/ai/metadata/route.ts:139, src/app/api/integrations/ai/test/route.ts:84, src/app/api/settings/route.ts:240, src/app/api/settings/route.ts:716, src/lib/admin/customer-config-sections.ts:319, ... 6 more |
| src/lib/ai/runtime-config.ts | resolveGitHubModelsAccessToken | function | 249-419 | yes |  | 1 | src/lib/ai/runtime-config.ts:165 |
| src/lib/ai/runtime-validation.ts | ValidationResult | type | 20-26 | no |  | 1 | src/lib/ai/runtime-validation.ts:57 |
| src/lib/ai/runtime-validation.ts | RuntimeValidationCheck | type | 28-34 | yes |  | 6 | src/lib/ai/runtime-validation.ts:45, src/lib/ai/runtime-validation.ts:355, src/lib/ai/runtime-validation.ts:403, src/lib/ai/runtime-validation.ts:444, src/lib/ai/runtime-validation.ts:446, src/lib/ai/runtime-validation.ts:484 |
| src/lib/ai/runtime-validation.ts | RuntimeProductionDryRunResult | type | 36-47 | yes |  | 2 | src/lib/ai/runtime-validation.ts:81, src/lib/ai/runtime-validation.ts:490 |
| src/lib/ai/runtime-validation.ts | DRY_RUN_MESSAGE | variable | 49-50 | no |  | 3 | src/lib/ai/runtime-validation.ts:110, src/lib/ai/runtime-validation.ts:139, src/lib/ai/runtime-validation.ts:317 |
| src/lib/ai/runtime-validation.ts | validateWhatsAppAgentRuntime | function | 52-74 | yes |  | 1 | src/app/api/settings/route.ts:733 |
| src/lib/ai/runtime-validation.ts | runWhatsAppAgentProductionDryRun | function | 76-209 | yes |  | 2 | src/app/api/integrations/ai/test/route.ts:88, src/lib/ai/runtime-validation.ts:58 |
| src/lib/ai/runtime-validation.ts | buildFallbackPriyaDryRunOutput | function | 211-233 | no |  | 1 | src/lib/ai/runtime-validation.ts:162 |
| src/lib/ai/runtime-validation.ts | buildProductionDryRunSystemPrompt | function | 235-268 | no |  | 1 | src/lib/ai/runtime-validation.ts:149 |
| src/lib/ai/runtime-validation.ts | createDiagnosticLead | function | 270-347 | no |  | 1 | src/lib/ai/runtime-validation.ts:97 |
| src/lib/ai/runtime-validation.ts | cleanupDiagnosticLead | function | 349-353 | no |  | 1 | src/lib/ai/runtime-validation.ts:206 |
| src/lib/ai/runtime-validation.ts | createRuntimeValidationChecks | function | 355-400 | no |  | 1 | src/lib/ai/runtime-validation.ts:84 |
| src/lib/ai/runtime-validation.ts | markToolExecutionChecks | function | 402-441 | no |  | 1 | src/lib/ai/runtime-validation.ts:172 |
| src/lib/ai/runtime-validation.ts | markRuntimeCheck | function | 443-460 | no |  | 8 | src/lib/ai/runtime-validation.ts:99, src/lib/ai/runtime-validation.ts:129, src/lib/ai/runtime-validation.ts:166, src/lib/ai/runtime-validation.ts:174, src/lib/ai/runtime-validation.ts:191, src/lib/ai/runtime-validation.ts:407, ... 2 more |
| src/lib/ai/runtime-validation.ts | validateRequiredToolOrder | function | 462-479 | no |  | 1 | src/lib/ai/runtime-validation.ts:173 |
| src/lib/ai/runtime-validation.ts | buildRuntimeDryRunResult | function | 481-506 | no |  | 2 | src/lib/ai/runtime-validation.ts:181, src/lib/ai/runtime-validation.ts:195 |
| src/lib/ai/runtime-validation.ts | getRuntimeValidationErrorMessage | function | 508-510 | no |  | 2 | src/lib/ai/runtime-validation.ts:193, src/lib/ai/runtime-validation.ts:202 |
| src/lib/ai/summarize.ts | SUMMARIZE_PROMPT | variable | 4-14 | no |  | 1 | src/lib/ai/summarize.ts:39 |
| src/lib/ai/summarize.ts | summarizeConversation | function | 20-45 | yes |  | 1 | src/lib/ai/follow-up.ts:66 |
| src/lib/ai/temperature.ts | logger | variable | 3-3 | no |  | 1 | src/lib/ai/temperature.ts:89 |
| src/lib/ai/temperature.ts | normalizeModelId | function | 5-12 | no |  | 1 | src/lib/ai/temperature.ts:15 |
| src/lib/ai/temperature.ts | shouldSendTemperature | function | 14-27 | yes |  | 1 | src/lib/ai/temperature.ts:80 |
| src/lib/ai/temperature.ts | collectErrorMessages | function | 29-57 | no |  | 1 | src/lib/ai/temperature.ts:60 |
| src/lib/ai/temperature.ts | isUnsupportedTemperatureError | function | 59-71 | yes |  | 1 | src/lib/ai/temperature.ts:85 |
| src/lib/ai/temperature.ts | executeWithOptionalTemperature | function | 73-97 | yes |  | 9 | src/lib/ai/chat-agent.ts:179, src/lib/ai/chat-agent.ts:345, src/lib/ai/chat-agent.ts:1075, src/lib/ai/chat-agent.ts:1167, src/lib/ai/llm.ts:118, src/lib/ai/llm.ts:216, ... 3 more |
| src/lib/ai/trace-attribution.ts | FailureAttribution | type | 8-14 | yes |  | 2 | src/lib/ai/trace-attribution.ts:23, src/lib/ai/trace-attribution.ts:110 |
| src/lib/ai/trace-attribution.ts | attributeFailure | function | 20-105 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:1519 |
| src/lib/ai/trace-attribution.ts | describeAttribution | function | 110-125 | yes |  | 0 |  |
| src/lib/ai/turn-trace.ts | logger | variable | 14-14 | no |  | 1 | src/lib/ai/turn-trace.ts:252 |
| src/lib/ai/turn-trace.ts | AGENT_TRACE_IDS | variable | 16-18 | yes |  | 1 | src/app/api/webhooks/whatsapp/route.ts:654 |
| src/lib/ai/turn-trace.ts | TracePromptLayer | type | 20-27 | yes |  | 4 | src/lib/ai/turn-trace.ts:103, src/lib/ai/turn-trace.ts:185, src/lib/ai/turn-trace.ts:369, src/lib/ai/turn-trace.ts:563 |
| src/lib/ai/turn-trace.ts | TraceRuntimeContext | type | 29-40 | yes |  | 4 | src/lib/ai/turn-trace.ts:104, src/lib/ai/turn-trace.ts:195, src/lib/ai/turn-trace.ts:371, src/lib/ai/turn-trace.ts:564 |
| src/lib/ai/turn-trace.ts | TraceToolCatalogEntry | type | 42-47 | yes |  | 4 | src/lib/ai/turn-trace.ts:106, src/lib/ai/turn-trace.ts:226, src/lib/ai/turn-trace.ts:373, src/lib/ai/turn-trace.ts:566 |
| src/lib/ai/turn-trace.ts | AgentTurnTraceListItem | type | 49-72 | yes |  | 2 | src/components/ai-traces/trace-list-client.tsx:18, src/lib/ai/turn-trace.ts:474 |
| src/lib/ai/turn-trace.ts | AgentTurnTraceDetail | type | 74-113 | yes |  | 4 | src/components/ai-traces/trace-detail-client.tsx:61, src/components/ai-traces/trace-detail-client.tsx:735, src/components/ai-traces/trace-detail-client.tsx:745, src/lib/ai/turn-trace.ts:575 |
| src/lib/ai/turn-trace.ts | mapPromptLayerSource | function | 115-130 | no |  | 1 | src/lib/ai/turn-trace.ts:188 |
| src/lib/ai/turn-trace.ts | sanitizeJsonValue | function | 132-169 | no |  | 3 | src/lib/ai/turn-trace.ts:142, src/lib/ai/turn-trace.ts:151, src/lib/ai/turn-trace.ts:172 |
| src/lib/ai/turn-trace.ts | jsonObject | function | 171-173 | no |  | 14 | src/lib/ai/turn-trace.ts:280, src/lib/ai/turn-trace.ts:300, src/lib/ai/turn-trace.ts:337, src/lib/ai/turn-trace.ts:382, src/lib/ai/turn-trace.ts:383, src/lib/ai/turn-trace.ts:384, ... 8 more |
| src/lib/ai/turn-trace.ts | asRecord | function | 175-179 | no |  | 5 | src/lib/ai/turn-trace.ts:281, src/lib/ai/turn-trace.ts:338, src/lib/ai/turn-trace.ts:564, src/lib/ai/turn-trace.ts:568, src/lib/ai/turn-trace.ts:572 |
| src/lib/ai/turn-trace.ts | asArray | function | 181-183 | no |  | 4 | src/lib/ai/turn-trace.ts:563, src/lib/ai/turn-trace.ts:565, src/lib/ai/turn-trace.ts:566, src/lib/ai/turn-trace.ts:567 |
| src/lib/ai/turn-trace.ts | decoratePromptLayers | function | 185-190 | yes |  | 2 | src/lib/ai/follow-up-template-agent.ts:169, src/lib/services/whatsapp-agent.ts:801 |
| src/lib/ai/turn-trace.ts | buildTraceRuntimeContextSnapshot | function | 192-213 | yes |  | 2 | src/lib/ai/follow-up-template-agent.ts:197, src/lib/services/whatsapp-agent.ts:826 |
| src/lib/ai/turn-trace.ts | truncateTraceText | function | 215-222 | no |  | 4 | src/lib/ai/turn-trace.ts:201, src/lib/ai/turn-trace.ts:203, src/lib/ai/turn-trace.ts:206, src/lib/ai/turn-trace.ts:209 |
| src/lib/ai/turn-trace.ts | buildTraceToolCatalog | function | 224-233 | yes |  | 2 | src/lib/ai/follow-up-template-agent.ts:207, src/lib/services/whatsapp-agent.ts:837 |
| src/lib/ai/turn-trace.ts | upsertQueuedAgentTurnTrace | function | 235-310 | yes |  | 2 | src/app/api/webhooks/whatsapp/route.ts:650, src/lib/ai/follow-up-template-agent.ts:105 |
| src/lib/ai/turn-trace.ts | attachAutomationJobToTrace | function | 312-319 | yes |  | 1 | src/app/api/webhooks/whatsapp/route.ts:690 |
| src/lib/ai/turn-trace.ts | recordAgentTurnTraceDiagnostics | function | 321-345 | yes |  | 2 | src/app/api/webhooks/whatsapp/route.ts:64, src/lib/automation/recovery.ts:893 |
| src/lib/ai/turn-trace.ts | markAgentTurnTraceRunning | function | 347-362 | yes |  | 2 | src/lib/ai/follow-up-template-agent.ts:122, src/lib/automation/process.ts:51 |
| src/lib/ai/turn-trace.ts | recordAgentTurnTracePrepared | function | 364-390 | yes |  | 2 | src/lib/ai/follow-up-template-agent.ts:190, src/lib/services/whatsapp-agent.ts:819 |
| src/lib/ai/turn-trace.ts | recordAgentTurnTraceToolProgress | function | 392-403 | yes |  | 4 | src/lib/ai/follow-up-template-agent.ts:235, src/lib/services/whatsapp-agent.ts:900, src/lib/services/whatsapp-agent.ts:924, src/lib/services/whatsapp-agent.ts:1598 |
| src/lib/ai/turn-trace.ts | recordAgentTurnTraceSucceeded | function | 405-432 | yes |  | 4 | src/lib/ai/follow-up-template-agent.ts:243, src/lib/services/whatsapp-agent.ts:183, src/lib/services/whatsapp-agent.ts:282, src/lib/services/whatsapp-agent.ts:1466 |
| src/lib/ai/turn-trace.ts | recordAgentTurnTraceFailed | function | 434-454 | yes |  | 4 | src/app/api/webhooks/whatsapp/route.ts:739, src/lib/ai/follow-up-template-agent.ts:273, src/lib/automation/jobs.ts:741, src/lib/services/whatsapp-agent.ts:1512 |
| src/lib/ai/turn-trace.ts | listAgentTurnTraces | function | 456-500 | yes |  | 1 | src/app/api/ai-traces/route.ts:29 |
| src/lib/ai/turn-trace.ts | getAgentTurnTraceDetail | function | 502-576 | yes |  | 1 | src/app/api/ai-traces/[traceId]/route.ts:31 |
| src/lib/ai/whatsapp-direct-advisor.ts | ConversationEntry | type | 1-4 | no |  | 1 | src/lib/ai/whatsapp-direct-advisor.ts:21 |
| src/lib/ai/whatsapp-direct-advisor.ts | BusinessProfileLike | type | 6-17 | no |  | 2 | src/lib/ai/whatsapp-direct-advisor.ts:51, src/lib/ai/whatsapp-direct-advisor.ts:140 |
| src/lib/ai/whatsapp-direct-advisor.ts | classifyDirectWhatsAppAdvisorPath | function | 19-46 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:955 |
| src/lib/ai/whatsapp-direct-advisor.ts | buildDirectWhatsAppAdvisorPrompt | function | 48-89 | yes |  | 4 | src/app/api/prompt-preview/route.ts:77, src/lib/agent-transparency.ts:262, src/lib/services/whatsapp-agent.ts:793, src/lib/services/whatsapp-agent.ts:1548 |
| src/lib/ai/whatsapp-direct-advisor.ts | normalizeWhatsAppAdvisorText | function | 91-96 | no |  | 1 | src/lib/ai/whatsapp-direct-advisor.ts:23 |
| src/lib/ai/whatsapp-direct-advisor.ts | asksForPriorInteractionMemory | function | 98-102 | no |  | 1 | src/lib/ai/whatsapp-direct-advisor.ts:33 |
| src/lib/ai/whatsapp-direct-advisor.ts | asksForVisualAsset | function | 104-130 | no |  | 1 | src/lib/ai/whatsapp-direct-advisor.ts:37 |
| src/lib/ai/whatsapp-direct-advisor.ts | asksForHumanHandoff | function | 132-136 | no |  | 1 | src/lib/ai/whatsapp-direct-advisor.ts:41 |
| src/lib/ai/whatsapp-direct-advisor.ts | formatBusinessProfileForAdvisorPrompt | function | 138-165 | no |  | 1 | src/lib/ai/whatsapp-direct-advisor.ts:54 |
| src/lib/ai/whatsapp-fast-path.ts | WhatsAppFastPathHistoryEntry | type | 3-6 | yes |  | 1 | src/lib/ai/whatsapp-fast-path.ts:10 |
| src/lib/ai/whatsapp-fast-path.ts | buildContextualShortReplyQualificationResult | function | 8-41 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:2243 |
| src/lib/ai/whatsapp-fast-path.ts | isPropertyIntentChoicePrompt | function | 43-47 | yes |  | 1 | src/lib/ai/whatsapp-fast-path.ts:24 |
| src/lib/ai/whatsapp-fast-path.ts | isAffirmativeContinuation | function | 49-53 | no |  | 1 | src/lib/ai/whatsapp-fast-path.ts:13 |
| src/lib/ai/whatsapp-fast-path.ts | isSimpleAcknowledgement | function | 55-59 | no |  | 1 | src/lib/ai/whatsapp-fast-path.ts:14 |
| src/lib/ai/whatsapp-fast-path.ts | isSimpleGreeting | function | 61-65 | no |  | 1 | src/lib/ai/whatsapp-fast-path.ts:15 |
| src/lib/ai/whatsapp-property-intent.ts | normalizeWhatsAppIntentText | function | 1-5 | yes |  | 2 | src/lib/ai/whatsapp-property-intent.ts:8, src/lib/ai/whatsapp-property-intent.ts:28 |
| src/lib/ai/whatsapp-property-intent.ts | hasPropertySearchIntent | function | 7-25 | yes |  | 2 | src/lib/ai/whatsapp-property-intent.ts:29, src/lib/services/whatsapp-agent.ts:2405 |
| src/lib/ai/whatsapp-property-intent.ts | buildPropertyNeedFallbackReply | function | 27-58 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:2855 |
| src/lib/ai/whatsapp-property-intent.ts | extractConfiguration | function | 60-75 | no |  | 1 | src/lib/ai/whatsapp-property-intent.ts:34 |
| src/lib/ai/whatsapp-property-intent.ts | hasBudgetSignal | function | 77-81 | no |  | 2 | src/lib/ai/whatsapp-property-intent.ts:45, src/lib/ai/whatsapp-property-intent.ts:53 |
| src/lib/ai/whatsapp-property-intent.ts | hasLocationSignal | function | 83-87 | no |  | 2 | src/lib/ai/whatsapp-property-intent.ts:45, src/lib/ai/whatsapp-property-intent.ts:49 |
| src/lib/api-key-auth.ts | hashApiKey | function | 5-7 | yes |  | 1 | src/lib/api-key-auth.ts:14 |
| src/lib/api-key-auth.ts | authenticateWorkspaceApiKey | function | 9-34 | yes |  | 1 | src/app/api/leads/route.ts:184 |
| src/lib/api-key-auth.ts | readBearerToken | function | 36-43 | yes |  | 1 | src/app/api/leads/route.ts:179 |
| src/lib/audit.ts | AuditAction | type | 4-58 | yes |  | 1 | src/lib/audit.ts:63 |
| src/lib/audit.ts | AuditLogParams | interface | 60-67 | no |  | 1 | src/lib/audit.ts:69 |
| src/lib/audit.ts | createAuditLog | function | 69-94 | yes |  | 32 | src/app/api/admin/customers/[id]/impersonate/route.ts:47, src/app/api/admin/customers/[id]/members/[memberId]/route.ts:169, src/app/api/admin/customers/[id]/members/[memberId]/route.ts:261, src/app/api/admin/customers/[id]/members/route.ts:174, src/app/api/api-keys/route.ts:95, src/app/api/api-keys/route.ts:153, ... 26 more |
| src/lib/auth.config.ts | authConfig | variable | 3-32 | no |  | 1 | src/lib/auth.config.ts:34 |
| src/lib/auth.ts | handlers | variable | 21-150 | yes |  | 1 | src/app/api/auth/[...nextauth]/route.ts:2 |
| src/lib/auth.ts | auth | variable | 21-150 | yes |  | 6 | src/app/(admin)/admin/layout.tsx:20, src/app/(admin)/admin/page.tsx:8, src/app/api/workspaces/switch/route.ts:7, src/app/page.tsx:7, src/lib/admin.ts:6, src/lib/session.ts:7 |
| src/lib/auth.ts | signIn | variable | 21-150 | yes |  | 0 |  |
| src/lib/auth.ts | signOut | variable | 21-150 | yes |  | 0 |  |
| src/lib/automation/dispatch.ts | logger | variable | 16-16 | no |  | 2 | src/lib/automation/dispatch.ts:145, src/lib/automation/dispatch.ts:354 |
| src/lib/automation/dispatch.ts | DispatchProvider | type | 18-18 | no |  | 3 | src/lib/automation/dispatch.ts:27, src/lib/automation/dispatch.ts:285, src/lib/automation/dispatch.ts:311 |
| src/lib/automation/dispatch.ts | DispatchStatus | type | 19-19 | no |  | 1 | src/lib/automation/dispatch.ts:312 |
| src/lib/automation/dispatch.ts | DispatchableAutomationJob | type | 21-24 | yes |  | 8 | src/lib/automation/dispatch.ts:43, src/lib/automation/dispatch.ts:73, src/lib/automation/dispatch.ts:195, src/lib/automation/dispatch.ts:212, src/lib/automation/dispatch.ts:213, src/lib/automation/dispatch.ts:291, ... 2 more |
| src/lib/automation/dispatch.ts | AutomationImmediateDispatchResult | type | 26-31 | yes |  | 2 | src/lib/automation/dispatch.ts:34, src/lib/automation/dispatch.ts:49 |
| src/lib/automation/dispatch.ts | AutomationImmediateDispatchBatchResult | type | 33-40 | yes |  | 3 | src/lib/automation/dispatch.ts:80, src/lib/automation/dispatch.ts:220, src/lib/automation/dispatch.ts:293 |
| src/lib/automation/dispatch.ts | dispatchAutomationJobImmediately | function | 42-69 | yes |  | 6 | src/app/api/webhooks/bolna/route.ts:159, src/app/api/webhooks/vapi/route.ts:172, src/lib/automation/recovery.ts:263, src/lib/automation/recovery.ts:437, src/lib/automation/recovery.ts:479, src/lib/services/lead-routing.ts:931 |
| src/lib/automation/dispatch.ts | dispatchAutomationJobsImmediately | function | 71-186 | yes |  | 3 | src/app/api/webhooks/whatsapp/route.ts:42, src/app/api/webhooks/whatsapp/route.ts:815, src/lib/automation/dispatch.ts:50 |
| src/lib/automation/dispatch.ts | shouldDispatchAutomationJobNow | function | 188-192 | yes |  | 3 | src/lib/automation/dispatch.ts:83, src/lib/automation/dispatch.ts:85, src/lib/services/lead-routing.ts:927 |
| src/lib/automation/dispatch.ts | toQueuedJob | function | 194-209 | no |  | 1 | src/lib/automation/dispatch.ts:120 |
| src/lib/automation/dispatch.ts | dispatchThroughCronFallback | function | 211-281 | no |  | 3 | src/lib/automation/dispatch.ts:151, src/lib/automation/dispatch.ts:164, src/lib/automation/dispatch.ts:176 |
| src/lib/automation/dispatch.ts | buildBatchResult | function | 283-305 | no |  | 3 | src/lib/automation/dispatch.ts:133, src/lib/automation/dispatch.ts:236, src/lib/automation/dispatch.ts:270 |
| src/lib/automation/dispatch.ts | markDispatchMetadata | function | 307-360 | no |  | 4 | src/lib/automation/dispatch.ts:89, src/lib/automation/dispatch.ts:122, src/lib/automation/dispatch.ts:225, src/lib/automation/dispatch.ts:255 |
| src/lib/automation/dispatch.ts | asPayloadRecord | function | 362-366 | no |  | 2 | src/lib/automation/dispatch.ts:331, src/lib/automation/dispatch.ts:338 |
| src/lib/automation/jobs.ts | DEFAULT_LEASE_MS | variable | 9-9 | no |  | 3 | src/lib/automation/jobs.ts:324, src/lib/automation/jobs.ts:456, src/lib/automation/jobs.ts:625 |
| src/lib/automation/jobs.ts | logger | variable | 10-10 | no |  | 21 | src/lib/automation/jobs.ts:109, src/lib/automation/jobs.ts:130, src/lib/automation/jobs.ts:137, src/lib/automation/jobs.ts:265, src/lib/automation/jobs.ts:304, src/lib/automation/jobs.ts:327, ... 15 more |
| src/lib/automation/jobs.ts | readProviderEventIdFromJob | function | 12-17 | no |  | 2 | src/lib/automation/jobs.ts:64, src/lib/automation/jobs.ts:724 |
| src/lib/automation/jobs.ts | readTraceIdFromJob | function | 19-22 | no |  | 2 | src/lib/automation/jobs.ts:61, src/lib/automation/jobs.ts:725 |
| src/lib/automation/jobs.ts | buildLeadJobKey | function | 24-26 | no |  | 1 | src/lib/automation/jobs.ts:205 |
| src/lib/automation/jobs.ts | hasActiveLeaseForSameLead | function | 28-44 | no |  | 3 | src/lib/automation/jobs.ts:425, src/lib/automation/jobs.ts:500, src/lib/automation/jobs.ts:620 |
| src/lib/automation/jobs.ts | markInboundJobsSuperseded | function | 46-149 | no |  | 3 | src/lib/automation/jobs.ts:173, src/lib/automation/jobs.ts:214, src/lib/automation/jobs.ts:248 |
| src/lib/automation/jobs.ts | supersedePendingInboundMessageJobsForLead | function | 151-180 | yes |  | 1 | src/app/api/webhooks/whatsapp/route.ts:692 |
| src/lib/automation/jobs.ts | compactPendingInboundMessageJobs | function | 182-219 | yes |  | 1 | src/lib/automation/runner.ts:239 |
| src/lib/automation/jobs.ts | isInboundMessageJobSuperseded | function | 221-241 | yes |  | 1 | src/lib/automation/process.ts:56 |
| src/lib/automation/jobs.ts | markInboundMessageJobSuperseded | function | 243-253 | yes |  | 1 | src/lib/automation/process.ts:57 |
| src/lib/automation/jobs.ts | enqueueAutomationJob | function | 255-320 | yes |  | 6 | src/app/api/webhooks/bolna/route.ts:137, src/app/api/webhooks/vapi/route.ts:152, src/app/api/webhooks/whatsapp/route.ts:669, src/lib/automation/recovery.ts:925, src/lib/services/lead-routing.ts:896, src/lib/services/lead-routing.ts:924 |
| src/lib/automation/jobs.ts | leaseDueAutomationJobs | function | 322-401 | yes |  | 2 | src/lib/automation/runner.ts:245, src/lib/automation/runner.ts:246 |
| src/lib/automation/jobs.ts | leaseDueAutomationJobsSerial | function | 404-452 | no |  | 1 | src/lib/automation/jobs.ts:399 |
| src/lib/automation/jobs.ts | leaseAutomationJobsByIds | function | 454-535 | yes |  | 2 | src/lib/automation/runner.ts:289, src/lib/automation/runner.ts:290 |
| src/lib/automation/jobs.ts | recoverExpiredAutomationLeases | function | 537-596 | yes |  | 1 | src/lib/automation/runner.ts:236 |
| src/lib/automation/jobs.ts | leaseNextDueAutomationJobForLead | function | 598-655 | yes |  | 1 | src/lib/automation/runner.ts:92 |
| src/lib/automation/jobs.ts | completeAutomationJob | function | 657-668 | yes |  | 1 | src/lib/automation/runner.ts:124 |
| src/lib/automation/jobs.ts | recordAutomationJobWorkerRun | function | 670-709 | yes |  | 2 | src/lib/automation/runner.ts:119, src/lib/automation/runner.ts:134 |
| src/lib/automation/jobs.ts | failAutomationJob | function | 711-799 | yes |  | 1 | src/lib/automation/runner.ts:140 |
| src/lib/automation/jobs.ts | asPayloadRecord | function | 801-805 | no |  | 2 | src/lib/automation/jobs.ts:685, src/lib/automation/jobs.ts:692 |
| src/lib/automation/jobs.ts | touchLeadAutomationState | function | 807-834 | yes |  | 35 | src/app/api/conversations/[id]/route.ts:325, src/app/api/conversations/[id]/route.ts:588, src/app/api/cron/sequences/route.ts:348, src/app/api/cron/sequences/route.ts:610, src/app/api/cron/sequences/route.ts:679, src/app/api/vapi/tools/handoff/route.ts:32, ... 29 more |
| src/lib/automation/jobs.ts | recordProviderEvent | function | 836-886 | yes |  | 4 | src/app/api/webhooks/bolna/route.ts:109, src/app/api/webhooks/vapi/route.ts:125, src/app/api/webhooks/whatsapp/route.ts:396, src/app/api/webhooks/whatsapp/route.ts:503 |
| src/lib/automation/jobs.ts | markProviderEventProcessed | function | 888-898 | yes |  | 6 | src/app/api/webhooks/whatsapp/route.ts:432, src/app/api/webhooks/whatsapp/route.ts:804, src/lib/automation/process.ts:63, src/lib/automation/process.ts:82, src/lib/automation/process.ts:136, src/lib/automation/process.ts:159 |
| src/lib/automation/jobs.ts | markProviderEventFailed | function | 900-912 | yes |  | 9 | src/app/api/webhooks/bolna/route.ts:197, src/app/api/webhooks/vapi/route.ts:210, src/app/api/webhooks/whatsapp/route.ts:440, src/app/api/webhooks/whatsapp/route.ts:749, src/lib/automation/jobs.ts:765, src/lib/automation/process.ts:86, ... 3 more |
| src/lib/automation/jobs.ts | buildDeadLetterSummary | function | 914-939 | no |  | 1 | src/lib/automation/jobs.ts:769 |
| src/lib/automation/jobs.ts | buildDeadLetterSource | function | 941-961 | no |  | 1 | src/lib/automation/jobs.ts:770 |
| src/lib/automation/memory.ts | logger | variable | 18-18 | no |  | 4 | src/lib/automation/memory.ts:113, src/lib/automation/memory.ts:327, src/lib/automation/memory.ts:359, src/lib/automation/memory.ts:382 |
| src/lib/automation/memory.ts | LeadMemoryRecord | type | 20-31 | no |  | 1 | src/lib/automation/memory.ts:42 |
| src/lib/automation/memory.ts | LeadWithOptionalMemory | type | 33-43 | no |  | 1 | src/lib/automation/memory.ts:371 |
| src/lib/automation/memory.ts | LEAD_MEMORY_PROMPT | variable | 45-69 | no |  | 1 | src/lib/automation/memory.ts:482 |
| src/lib/automation/memory.ts | LeadMemorySnapshot | type | 71-78 | no |  | 2 | src/lib/automation/memory.ts:232, src/lib/automation/memory.ts:508 |
| src/lib/automation/memory.ts | recordLeadTimelineEvent | function | 80-123 | yes |  | 38 | src/app/api/conversations/[id]/route.ts:311, src/app/api/leads/[id]/memory/rebuild/route.ts:67, src/app/api/leads/[id]/memory/rebuild/route.ts:108, src/app/api/leads/[id]/route.ts:164, src/app/api/vapi/tools/handoff/route.ts:48, src/app/api/webhooks/whatsapp/route.ts:583, ... 32 more |
| src/lib/automation/memory.ts | refreshLeadMemory | function | 125-149 | yes |  | 21 | src/app/api/conversations/[id]/route.ts:59, src/app/api/leads/[id]/memory/rebuild/route.ts:54, src/app/api/leads/[id]/route.ts:188, src/app/api/vapi/tools/handoff/route.ts:64, src/app/api/webhooks/whatsapp/route.ts:160, src/lib/automation/outbound.ts:112, ... 15 more |
| src/lib/automation/memory.ts | refreshLeadMemoryInternal | function | 151-337 | no |  | 1 | src/lib/automation/memory.ts:133 |
| src/lib/automation/memory.ts | recordMemoryRefreshFailure | function | 339-366 | no |  | 1 | src/lib/automation/memory.ts:140 |
| src/lib/automation/memory.ts | loadLeadWithOptionalMemory | function | 368-403 | no |  | 1 | src/lib/automation/memory.ts:159 |
| src/lib/automation/memory.ts | generateLeadMemorySnapshot | function | 405-498 | no |  | 1 | src/lib/automation/memory.ts:239 |
| src/lib/automation/memory.ts | parseLeadMemorySnapshot | function | 500-540 | no |  | 1 | src/lib/automation/memory.ts:494 |
| src/lib/automation/memory.ts | buildFallbackLeadMemory | function | 542-614 | no |  | 1 | src/lib/automation/memory.ts:222 |
| src/lib/automation/memory.ts | extractLatestUserIntent | function | 616-624 | no |  | 1 | src/lib/automation/memory.ts:254 |
| src/lib/automation/memory.ts | extractOpenQuestions | function | 626-636 | no |  | 1 | src/lib/automation/memory.ts:268 |
| src/lib/automation/memory.ts | sanitizeQuestions | function | 638-642 | no |  | 2 | src/lib/automation/memory.ts:267, src/lib/automation/memory.ts:635 |
| src/lib/automation/memory.ts | deriveRelationshipStage | function | 644-670 | no |  | 1 | src/lib/automation/memory.ts:259 |
| src/lib/automation/memory.ts | deriveNextBestAction | function | 672-690 | no |  | 1 | src/lib/automation/memory.ts:264 |
| src/lib/automation/memory.ts | detectLastChannel | function | 692-708 | no |  | 2 | src/lib/automation/memory.ts:298, src/lib/automation/memory.ts:316 |
| src/lib/automation/memory.ts | getLatestDate | function | 710-719 | no |  | 2 | src/lib/automation/memory.ts:215, src/lib/automation/memory.ts:697 |
| src/lib/automation/memory.ts | mergeExtractedFacts | function | 721-746 | no |  | 1 | src/lib/automation/memory.ts:271 |
| src/lib/automation/memory.ts | isJsonObject | function | 748-750 | no |  | 2 | src/lib/automation/memory.ts:729, src/lib/automation/memory.ts:733 |
| src/lib/automation/memory.ts | safeJsonStringify | function | 752-758 | no |  | 1 | src/lib/automation/memory.ts:466 |
| src/lib/automation/memory.ts | truncate | function | 760-764 | no |  | 5 | src/lib/automation/memory.ts:455, src/lib/automation/memory.ts:580, src/lib/automation/memory.ts:584, src/lib/automation/memory.ts:623, src/lib/automation/memory.ts:633 |
| src/lib/automation/outbound.ts | logger | variable | 7-7 | no |  | 4 | src/lib/automation/outbound.ts:25, src/lib/automation/outbound.ts:102, src/lib/automation/outbound.ts:131, src/lib/automation/outbound.ts:152 |
| src/lib/automation/outbound.ts | createOutboundMessageRecord | function | 9-124 | yes |  | 10 | src/app/api/conversations/[id]/route.ts:466, src/app/api/cron/sequences/route.ts:321, src/app/api/cron/sequences/route.ts:589, src/lib/business-assets.ts:497, src/lib/leads/intake.ts:337, src/lib/services/lead-routing.ts:739, ... 4 more |
| src/lib/automation/outbound.ts | updateOutboundMessageStatus | function | 126-191 | yes |  | 1 | src/app/api/webhooks/whatsapp/route.ts:416 |
| src/lib/automation/process.ts | logger | variable | 26-26 | no |  | 2 | src/lib/automation/process.ts:30, src/lib/automation/process.ts:188 |
| src/lib/automation/process.ts | processAutomationJob | function | 28-228 | yes |  | 1 | src/lib/automation/runner.ts:118 |
| src/lib/automation/queue-kick.ts | logger | variable | 8-8 | no |  | 4 | src/lib/automation/queue-kick.ts:26, src/lib/automation/queue-kick.ts:63, src/lib/automation/queue-kick.ts:71, src/lib/automation/queue-kick.ts:79 |
| src/lib/automation/queue-kick.ts | getAppBaseUrl | function | 10-14 | no |  | 1 | src/lib/automation/queue-kick.ts:34 |
| src/lib/automation/queue-kick.ts | kickAutomationQueueProcessing | function | 16-85 | yes |  | 3 | src/lib/automation/dispatch.ts:249, src/lib/automation/runner.ts:20, src/lib/automation/runner.ts:20 |
| src/lib/automation/recovery.ts | logger | variable | 23-23 | no |  | 7 | src/lib/automation/recovery.ts:348, src/lib/automation/recovery.ts:369, src/lib/automation/recovery.ts:864, src/lib/automation/recovery.ts:886, src/lib/automation/recovery.ts:903, src/lib/automation/recovery.ts:1071, ... 1 more |
| src/lib/automation/recovery.ts | RECOVERABLE_JOB_STATUSES | variable | 25-28 | no |  | 2 | src/lib/automation/recovery.ts:201, src/lib/automation/recovery.ts:224 |
| src/lib/automation/recovery.ts | CANCELABLE_JOB_STATUSES | variable | 29-34 | no |  | 2 | src/lib/automation/recovery.ts:287, src/lib/automation/recovery.ts:319 |
| src/lib/automation/recovery.ts | DEAD_LETTER_LIMIT | variable | 35-35 | no |  | 1 | src/lib/automation/recovery.ts:106 |
| src/lib/automation/recovery.ts | PROVIDER_EVENT_LIMIT | variable | 36-36 | no |  | 1 | src/lib/automation/recovery.ts:126 |
| src/lib/automation/recovery.ts | LeadSnapshot | type | 38-45 | no |  | 4 | src/lib/automation/recovery.ts:57, src/lib/automation/recovery.ts:596, src/lib/automation/recovery.ts:782, src/lib/automation/recovery.ts:1139 |
| src/lib/automation/recovery.ts | LinkedJobSnapshot | type | 47-54 | no |  | 7 | src/lib/automation/recovery.ts:150, src/lib/automation/recovery.ts:497, src/lib/automation/recovery.ts:526, src/lib/automation/recovery.ts:580, src/lib/automation/recovery.ts:781, src/lib/automation/recovery.ts:809, ... 1 more |
| src/lib/automation/recovery.ts | AutomationJobForRecovery | type | 56-58 | no |  | 4 | src/lib/automation/recovery.ts:525, src/lib/automation/recovery.ts:742, src/lib/automation/recovery.ts:848, src/lib/automation/recovery.ts:1046 |
| src/lib/automation/recovery.ts | ReliabilityControlRoomView | type | 60-62 | yes |  | 0 |  |
| src/lib/automation/recovery.ts | AutomationRecoveryError | class | 64-74 | yes |  | 16 | src/app/api/automation/recovery/_utils.ts:41, src/lib/automation/recovery.ts:199, src/lib/automation/recovery.ts:202, src/lib/automation/recovery.ts:237, src/lib/automation/recovery.ts:260, src/lib/automation/recovery.ts:285, ... 10 more |
| src/lib/automation/recovery.ts | getReliabilityControlRoom | function | 76-189 | yes |  | 3 | src/app/api/automation/health/route.ts:37, src/app/api/automation/recovery/route.ts:18, src/lib/automation/recovery.ts:61 |
| src/lib/automation/recovery.ts | retryAutomationJob | function | 191-275 | yes |  | 2 | src/app/api/automation/jobs/[jobId]/retry/route.ts:23, src/lib/automation/recovery.ts:459 |
| src/lib/automation/recovery.ts | cancelAutomationJob | function | 277-396 | yes |  | 1 | src/app/api/automation/jobs/[jobId]/cancel/route.ts:24 |
| src/lib/automation/recovery.ts | replayProviderEvent | function | 398-491 | yes |  | 1 | src/app/api/automation/provider-events/[eventId]/replay/route.ts:23 |
| src/lib/automation/recovery.ts | loadProviderEventLinkedJobs | function | 493-505 | no |  | 1 | src/lib/automation/recovery.ts:142 |
| src/lib/automation/recovery.ts | findAutomationJobForProviderEvent | function | 507-521 | no |  | 2 | src/lib/automation/recovery.ts:424, src/lib/automation/recovery.ts:500 |
| src/lib/automation/recovery.ts | loadTraceLinks | function | 523-575 | no |  | 2 | src/lib/automation/recovery.ts:146, src/lib/automation/recovery.ts:743 |
| src/lib/automation/recovery.ts | loadProviderEventLeadMap | function | 577-614 | no |  | 1 | src/lib/automation/recovery.ts:153 |
| src/lib/automation/recovery.ts | buildQueueStateByType | function | 616-690 | no |  | 1 | src/lib/automation/recovery.ts:158 |
| src/lib/automation/recovery.ts | buildQueueTotals | function | 692-714 | no |  | 1 | src/lib/automation/recovery.ts:175 |
| src/lib/automation/recovery.ts | buildReplyLatency | function | 716-739 | no |  | 1 | src/lib/automation/recovery.ts:163 |
| src/lib/automation/recovery.ts | mapDeadLetterJob | function | 741-777 | no |  | 1 | src/lib/automation/recovery.ts:165 |
| src/lib/automation/recovery.ts | mapProviderEvent | function | 779-805 | no |  | 1 | src/lib/automation/recovery.ts:168 |
| src/lib/automation/recovery.ts | isProviderEventReplayable | function | 807-827 | no |  | 1 | src/lib/automation/recovery.ts:787 |
| src/lib/automation/recovery.ts | loadAutomationJobForRecovery | function | 829-845 | no |  | 2 | src/lib/automation/recovery.ts:197, src/lib/automation/recovery.ts:283 |
| src/lib/automation/recovery.ts | resetLinkedProviderAndTrace | function | 847-910 | no |  | 1 | src/lib/automation/recovery.ts:244 |
| src/lib/automation/recovery.ts | createProviderEventReplayJob | function | 912-966 | no |  | 1 | src/lib/automation/recovery.ts:467 |
| src/lib/automation/recovery.ts | buildProviderReplayJobPayload | function | 968-998 | no |  | 1 | src/lib/automation/recovery.ts:922 |
| src/lib/automation/recovery.ts | buildRecoveryPayload | function | 1000-1043 | no |  | 3 | src/lib/automation/recovery.ts:210, src/lib/automation/recovery.ts:304, src/lib/automation/recovery.ts:943 |
| src/lib/automation/recovery.ts | recordRecoveryTimeline | function | 1045-1078 | no |  | 2 | src/lib/automation/recovery.ts:245, src/lib/automation/recovery.ts:377 |
| src/lib/automation/recovery.ts | recordProviderReplayTimeline | function | 1080-1113 | no |  | 2 | src/lib/automation/recovery.ts:443, src/lib/automation/recovery.ts:477 |
| src/lib/automation/recovery.ts | mapLinkedJob | function | 1115-1124 | no |  | 1 | src/lib/automation/recovery.ts:501 |
| src/lib/automation/recovery.ts | mapJobActionSnapshot | function | 1126-1137 | no |  | 4 | src/lib/automation/recovery.ts:272, src/lib/automation/recovery.ts:394, src/lib/automation/recovery.ts:447, src/lib/automation/recovery.ts:488 |
| src/lib/automation/recovery.ts | mapLead | function | 1139-1148 | no |  | 2 | src/lib/automation/recovery.ts:761, src/lib/automation/recovery.ts:797 |
| src/lib/automation/recovery.ts | readProviderEventIdFromPayload | function | 1150-1153 | no |  | 4 | src/lib/automation/recovery.ts:267, src/lib/automation/recovery.ts:342, src/lib/automation/recovery.ts:749, src/lib/automation/recovery.ts:852 |
| src/lib/automation/recovery.ts | readTraceIdFromPayload | function | 1155-1158 | no |  | 6 | src/lib/automation/recovery.ts:266, src/lib/automation/recovery.ts:356, src/lib/automation/recovery.ts:441, src/lib/automation/recovery.ts:533, src/lib/automation/recovery.ts:745, src/lib/automation/recovery.ts:872 |
| src/lib/automation/recovery.ts | readLeadIdFromProviderPayload | function | 1160-1182 | no |  | 3 | src/lib/automation/recovery.ts:589, src/lib/automation/recovery.ts:785, src/lib/automation/recovery.ts:921 |
| src/lib/automation/recovery.ts | normalizeRecoveryReason | function | 1184-1189 | no |  | 1 | src/lib/automation/recovery.ts:303 |
| src/lib/automation/recovery.ts | redactError | function | 1191-1197 | no |  | 6 | src/lib/automation/recovery.ts:252, src/lib/automation/recovery.ts:760, src/lib/automation/recovery.ts:767, src/lib/automation/recovery.ts:794, src/lib/automation/recovery.ts:1037, src/lib/automation/recovery.ts:1121 |
| src/lib/automation/recovery.ts | asRecord | function | 1199-1203 | no |  | 15 | src/lib/automation/recovery.ts:970, src/lib/automation/recovery.ts:971, src/lib/automation/recovery.ts:1013, src/lib/automation/recovery.ts:1014, src/lib/automation/recovery.ts:1151, src/lib/automation/recovery.ts:1156, ... 9 more |
| src/lib/automation/recovery.ts | readString | function | 1205-1207 | no |  | 4 | src/lib/automation/recovery.ts:1152, src/lib/automation/recovery.ts:1157, src/lib/automation/recovery.ts:1169, src/lib/automation/recovery.ts:1179 |
| src/lib/automation/recovery.ts | sanitizeJsonValue | function | 1209-1237 | no |  | 7 | src/lib/automation/recovery.ts:979, src/lib/automation/recovery.ts:989, src/lib/automation/recovery.ts:1019, src/lib/automation/recovery.ts:1064, src/lib/automation/recovery.ts:1096, src/lib/automation/recovery.ts:1217, ... 1 more |
| src/lib/automation/runner.ts | logger | variable | 22-22 | no |  | 5 | src/lib/automation/runner.ts:38, src/lib/automation/runner.ts:100, src/lib/automation/runner.ts:127, src/lib/automation/runner.ts:229, src/lib/automation/runner.ts:280 |
| src/lib/automation/runner.ts | processLeasedAutomationJobs | function | 24-78 | no |  | 2 | src/lib/automation/runner.ts:247, src/lib/automation/runner.ts:291 |
| src/lib/automation/runner.ts | processSingleAutomationJobWithDrain | function | 80-114 | no |  | 1 | src/lib/automation/runner.ts:62 |
| src/lib/automation/runner.ts | processSingleAutomationJob | function | 116-143 | no |  | 2 | src/lib/automation/runner.ts:85, src/lib/automation/runner.ts:108 |
| src/lib/automation/runner.ts | groupJobsByWorkspaceThenLead | function | 150-170 | no |  | 1 | src/lib/automation/runner.ts:36 |
| src/lib/automation/runner.ts | interleaveWorkspaceGroups | function | 180-209 | no |  | 1 | src/lib/automation/runner.ts:50 |
| src/lib/automation/runner.ts | normalizeWorkerConcurrency | function | 211-213 | no |  | 1 | src/lib/automation/runner.ts:31 |
| src/lib/automation/runner.ts | getLeadDrainLimit | function | 215-217 | no |  | 1 | src/lib/automation/runner.ts:90 |
| src/lib/automation/runner.ts | processDueAutomationJobsBatch | function | 219-268 | yes |  | 3 | src/app/api/cron/sequences/route.ts:746, src/app/api/cron/sequences/route.ts:823, src/lib/inngest/functions/automation.ts:108 |
| src/lib/automation/runner.ts | processAutomationJobsByIds | function | 270-310 | yes |  | 1 | src/lib/inngest/functions/automation.ts:78 |
| src/lib/automation/runtime-status.ts | RecentAutomationJob | type | 10-16 | no |  | 3 | src/lib/automation/runtime-status.ts:83, src/lib/automation/runtime-status.ts:106, src/lib/automation/runtime-status.ts:128 |
| src/lib/automation/runtime-status.ts | AutomationWorkerRuntimeStatus | type | 18-26 | yes |  | 2 | src/lib/automation/runtime-status.ts:40, src/lib/automation/runtime-status.ts:72 |
| src/lib/automation/runtime-status.ts | WorkerTimestamp | type | 28-36 | yes |  | 6 | src/lib/automation/runtime-status.ts:23, src/lib/automation/runtime-status.ts:24, src/lib/automation/runtime-status.ts:25, src/lib/automation/runtime-status.ts:84, src/lib/automation/runtime-status.ts:107, src/lib/automation/runtime-status.ts:129 |
| src/lib/automation/runtime-status.ts | getAutomationWorkerRuntimeStatus | function | 38-66 | yes |  | 3 | src/app/api/dashboard/route.ts:119, src/lib/automation/recovery.ts:139, src/lib/settings-readiness.ts:59 |
| src/lib/automation/runtime-status.ts | getWorkerReadiness | function | 68-81 | no |  | 1 | src/lib/automation/runtime-status.ts:59 |
| src/lib/automation/runtime-status.ts | findLatestDispatch | function | 83-104 | no |  | 1 | src/lib/automation/runtime-status.ts:62 |
| src/lib/automation/runtime-status.ts | findLatestWorkerRun | function | 106-126 | no |  | 1 | src/lib/automation/runtime-status.ts:63 |
| src/lib/automation/runtime-status.ts | findLatestRecoverySweep | function | 128-148 | no |  | 1 | src/lib/automation/runtime-status.ts:64 |
| src/lib/automation/runtime-status.ts | isRecoverySweepSource | function | 150-156 | no |  | 1 | src/lib/automation/runtime-status.ts:133 |
| src/lib/automation/runtime-status.ts | sortTimestamps | function | 158-162 | no |  | 3 | src/lib/automation/runtime-status.ts:103, src/lib/automation/runtime-status.ts:125, src/lib/automation/runtime-status.ts:147 |
| src/lib/automation/runtime-status.ts | asRecord | function | 164-168 | no |  | 3 | src/lib/automation/runtime-status.ts:86, src/lib/automation/runtime-status.ts:109, src/lib/automation/runtime-status.ts:131 |
| src/lib/automation/runtime-status.ts | readString | function | 170-172 | no |  | 15 | src/lib/automation/runtime-status.ts:87, src/lib/automation/runtime-status.ts:88, src/lib/automation/runtime-status.ts:94, src/lib/automation/runtime-status.ts:95, src/lib/automation/runtime-status.ts:96, src/lib/automation/runtime-status.ts:97, ... 9 more |
| src/lib/automation/whatsapp-queue-policy.ts | WhatsAppQueuePolicyEnv | type | 1-1 | yes |  | 8 | src/lib/automation/whatsapp-queue-policy.ts:9, src/lib/automation/whatsapp-queue-policy.ts:28, src/lib/automation/whatsapp-queue-policy.ts:43, src/lib/automation/whatsapp-queue-policy.ts:50, src/lib/automation/whatsapp-queue-policy.ts:60, src/lib/automation/whatsapp-queue-policy.ts:66, ... 2 more |
| src/lib/automation/whatsapp-queue-policy.ts | AutomationDispatchProvider | type | 2-2 | yes |  | 5 | src/lib/automation/dispatch.ts:35, src/lib/automation/dispatch.ts:215, src/lib/automation/dispatch.ts:284, src/lib/automation/dispatch.ts:310, src/lib/automation/whatsapp-queue-policy.ts:67 |
| src/lib/automation/whatsapp-queue-policy.ts | TRUE_VALUES | variable | 4-4 | no |  | 1 | src/lib/automation/whatsapp-queue-policy.ts:16 |
| src/lib/automation/whatsapp-queue-policy.ts | FALSE_VALUES | variable | 5-5 | no |  | 1 | src/lib/automation/whatsapp-queue-policy.ts:20 |
| src/lib/automation/whatsapp-queue-policy.ts | readBooleanEnv | function | 7-25 | yes |  | 2 | src/lib/automation/whatsapp-queue-policy.ts:45, src/lib/automation/whatsapp-queue-policy.ts:52 |
| src/lib/automation/whatsapp-queue-policy.ts | readBoundedNumber | function | 27-40 | no |  | 2 | src/lib/automation/whatsapp-queue-policy.ts:79, src/lib/automation/whatsapp-queue-policy.ts:91 |
| src/lib/automation/whatsapp-queue-policy.ts | shouldProcessInlineWhatsAppJobs | function | 42-47 | yes |  | 0 |  |
| src/lib/automation/whatsapp-queue-policy.ts | shouldFallbackInlineWhenQueueKickFails | function | 49-57 | yes |  | 0 |  |
| src/lib/automation/whatsapp-queue-policy.ts | hasAutomationQueueDispatchSecret | function | 59-63 | yes |  | 3 | src/lib/automation/dispatch.ts:223, src/lib/automation/queue-kick.ts:22, src/lib/automation/runtime-status.ts:43 |
| src/lib/automation/whatsapp-queue-policy.ts | getAutomationDispatchProvider | function | 65-74 | yes |  | 2 | src/lib/automation/dispatch.ts:81, src/lib/automation/runtime-status.ts:41 |
| src/lib/automation/whatsapp-queue-policy.ts | getInlineWhatsAppJobLimit | function | 76-86 | yes |  | 0 |  |
| src/lib/automation/whatsapp-queue-policy.ts | getInlineWhatsAppJobConcurrency | function | 88-98 | yes |  | 0 |  |
| src/lib/automation/worker-policy.ts | DEFAULT_WORKER_CONCURRENCY | variable | 1-1 | no |  | 1 | src/lib/automation/worker-policy.ts:24 |
| src/lib/automation/worker-policy.ts | DEFAULT_JOB_BATCH_SIZE | variable | 2-2 | no |  | 1 | src/lib/automation/worker-policy.ts:31 |
| src/lib/automation/worker-policy.ts | DEFAULT_LEAD_DRAIN_LIMIT | variable | 3-3 | no |  | 1 | src/lib/automation/worker-policy.ts:39 |
| src/lib/automation/worker-policy.ts | DEFAULT_WORKER_POLL_MS | variable | 4-4 | no |  | 1 | src/lib/automation/worker-policy.ts:47 |
| src/lib/automation/worker-policy.ts | DEFAULT_REPLY_SLA_MS | variable | 5-5 | no |  | 1 | src/lib/automation/worker-policy.ts:55 |
| src/lib/automation/worker-policy.ts | DEFAULT_CANDIDATE_SCAN_MULTIPLIER | variable | 6-6 | no |  | 1 | src/lib/automation/worker-policy.ts:69 |
| src/lib/automation/worker-policy.ts | EnvLike | type | 8-8 | no |  | 8 | src/lib/automation/worker-policy.ts:10, src/lib/automation/worker-policy.ts:20, src/lib/automation/worker-policy.ts:29, src/lib/automation/worker-policy.ts:37, src/lib/automation/worker-policy.ts:45, src/lib/automation/worker-policy.ts:53, ... 2 more |
| src/lib/automation/worker-policy.ts | readNumber | function | 10-13 | no |  | 6 | src/lib/automation/worker-policy.ts:24, src/lib/automation/worker-policy.ts:31, src/lib/automation/worker-policy.ts:39, src/lib/automation/worker-policy.ts:47, src/lib/automation/worker-policy.ts:55, src/lib/automation/worker-policy.ts:66 |
| src/lib/automation/worker-policy.ts | clampInteger | function | 15-17 | no |  | 8 | src/lib/automation/worker-policy.ts:26, src/lib/automation/worker-policy.ts:30, src/lib/automation/worker-policy.ts:38, src/lib/automation/worker-policy.ts:46, src/lib/automation/worker-policy.ts:54, src/lib/automation/worker-policy.ts:65, ... 2 more |
| src/lib/automation/worker-policy.ts | getAutomationWorkerConcurrency | function | 19-27 | yes |  | 7 | src/app/api/automation/health/route.ts:27, src/app/api/cron/sequences/route.ts:748, src/app/api/cron/sequences/route.ts:809, src/app/api/cron/sequences/route.ts:810, src/lib/automation/queue-kick.ts:54, src/lib/automation/runner.ts:212, ... 1 more |
| src/lib/automation/worker-policy.ts | getAutomationJobBatchSize | function | 29-35 | yes |  | 5 | src/app/api/automation/health/route.ts:28, src/app/api/cron/sequences/route.ts:71, src/app/api/cron/sequences/route.ts:806, src/lib/automation/runner.ts:225, src/lib/automation/worker-policy.ts:87 |
| src/lib/automation/worker-policy.ts | getAutomationLeadDrainLimit | function | 37-43 | yes |  | 2 | src/app/api/automation/health/route.ts:75, src/lib/automation/runner.ts:216 |
| src/lib/automation/worker-policy.ts | getAutomationWorkerPollMs | function | 45-51 | yes |  | 1 | src/app/api/automation/health/route.ts:76 |
| src/lib/automation/worker-policy.ts | getWhatsAppReplySlaMs | function | 53-59 | yes |  | 1 | src/lib/automation/recovery.ts:79 |
| src/lib/automation/worker-policy.ts | getAutomationCandidateScanLimit | function | 61-76 | yes |  | 3 | src/app/api/automation/health/route.ts:29, src/lib/automation/jobs.ts:325, src/lib/automation/runner.ts:228 |
| src/lib/automation/worker-policy.ts | getAutomationKickLimit | function | 78-90 | yes |  | 1 | src/lib/automation/queue-kick.ts:53 |
| src/lib/bolna-events.ts | logger | variable | 9-9 | no |  | 1 | src/lib/bolna-events.ts:35 |
| src/lib/bolna-events.ts | BolnaServerMessage | type | 11-11 | yes |  | 4 | src/app/api/webhooks/bolna/route.ts:47, src/app/api/webhooks/bolna/route.ts:82, src/lib/bolna-events.ts:27, src/lib/bolna-events.ts:136 |
| src/lib/bolna-events.ts | FINAL_BOLNA_STATUSES | variable | 13-25 | no |  | 1 | src/lib/bolna-events.ts:65 |
| src/lib/bolna-events.ts | processBolnaServerMessage | function | 27-134 | yes |  | 2 | src/lib/automation/process.ts:133, src/lib/automation/process.ts:156 |
| src/lib/bolna-events.ts | readBolnaCallId | function | 136-147 | yes |  | 3 | src/app/api/webhooks/bolna/route.ts:48, src/app/api/webhooks/bolna/route.ts:91, src/lib/bolna-events.ts:28 |
| src/lib/bolna-events.ts | mapBolnaStatus | function | 149-170 | no |  | 1 | src/lib/bolna-events.ts:63 |
| src/lib/bolna-events.ts | deriveBolnaOutcome | function | 172-213 | no |  | 1 | src/lib/bolna-events.ts:72 |
| src/lib/bolna-events.ts | buildBolnaBookingRequest | function | 215-249 | no |  | 1 | src/lib/bolna-events.ts:113 |
| src/lib/bolna-events.ts | readTranscript | function | 251-271 | no |  | 1 | src/lib/bolna-events.ts:66 |
| src/lib/bolna-events.ts | readRecordingUrl | function | 273-285 | no |  | 1 | src/lib/bolna-events.ts:68 |
| src/lib/bolna-events.ts | readDurationSeconds | function | 287-303 | no |  | 1 | src/lib/bolna-events.ts:69 |
| src/lib/bolna-events.ts | readDate | function | 305-310 | no |  | 1 | src/lib/bolna-events.ts:70 |
| src/lib/bolna-events.ts | readRecord | function | 312-315 | no |  | 3 | src/lib/bolna-events.ts:71, src/lib/bolna-events.ts:283, src/lib/bolna-events.ts:298 |
| src/lib/bolna-events.ts | readString | function | 317-320 | no |  | 16 | src/lib/bolna-events.ts:29, src/lib/bolna-events.ts:67, src/lib/bolna-events.ts:138, src/lib/bolna-events.ts:177, src/lib/bolna-events.ts:178, src/lib/bolna-events.ts:221, ... 10 more |
| src/lib/bolna-events.ts | readBoolean | function | 322-329 | no |  | 4 | src/lib/bolna-events.ts:194, src/lib/bolna-events.ts:197, src/lib/bolna-events.ts:200, src/lib/bolna-events.ts:203 |
| src/lib/bolna-events.ts | readUnknown | function | 331-338 | no |  | 6 | src/lib/bolna-events.ts:257, src/lib/bolna-events.ts:288, src/lib/bolna-events.ts:299, src/lib/bolna-events.ts:313, src/lib/bolna-events.ts:318, src/lib/bolna-events.ts:323 |
| src/lib/bolna-events.ts | asRecord | function | 340-344 | no |  | 3 | src/lib/bolna-events.ts:62, src/lib/bolna-events.ts:264, src/lib/bolna-events.ts:314 |
| src/lib/bolna-events.ts | normalizeStatus | function | 346-348 | no |  | 3 | src/lib/bolna-events.ts:64, src/lib/bolna-events.ts:150, src/lib/bolna-events.ts:207 |
| src/lib/business-asset-storage.ts | LOCAL_SCHEME | variable | 9-9 | no |  | 4 | src/lib/business-asset-storage.ts:55, src/lib/business-asset-storage.ts:59, src/lib/business-asset-storage.ts:85, src/lib/business-asset-storage.ts:102 |
| src/lib/business-asset-storage.ts | getLocalStorageRoot | function | 11-21 | no |  | 1 | src/lib/business-asset-storage.ts:44 |
| src/lib/business-asset-storage.ts | normalizeRelativePath | function | 23-40 | no |  | 2 | src/lib/business-asset-storage.ts:43, src/lib/business-asset-storage.ts:55 |
| src/lib/business-asset-storage.ts | resolveAbsolutePath | function | 42-52 | no |  | 3 | src/lib/business-asset-storage.ts:73, src/lib/business-asset-storage.ts:86, src/lib/business-asset-storage.ts:103 |
| src/lib/business-asset-storage.ts | toLocalBusinessAssetUrl | function | 54-56 | yes |  | 1 | src/lib/business-asset-storage.ts:78 |
| src/lib/business-asset-storage.ts | isLocalBusinessAssetUrl | function | 58-60 | yes |  | 3 | src/lib/business-asset-storage.ts:84, src/lib/business-asset-storage.ts:98, src/lib/business-assets.ts:426 |
| src/lib/business-asset-storage.ts | assertBusinessAssetStorageReady | function | 62-70 | yes |  | 1 | src/lib/business-assets.ts:43 |
| src/lib/business-asset-storage.ts | saveBusinessAssetFile | function | 72-81 | yes |  | 1 | src/lib/business-assets.ts:97 |
| src/lib/business-asset-storage.ts | readBusinessAssetFile | function | 83-95 | yes |  | 1 | src/app/api/assets/public/[token]/route.ts:43 |
| src/lib/business-asset-storage.ts | deleteLocalBusinessAssetFile | function | 97-105 | yes |  | 1 | src/lib/business-assets.ts:651 |
| src/lib/business-assets.ts | MAX_IMAGE_FILE_SIZE | variable | 24-24 | no |  | 1 | src/lib/business-assets.ts:45 |
| src/lib/business-assets.ts | logger | variable | 25-25 | no |  | 7 | src/lib/business-assets.ts:161, src/lib/business-assets.ts:191, src/lib/business-assets.ts:293, src/lib/business-assets.ts:328, src/lib/business-assets.ts:472, src/lib/business-assets.ts:514, ... 1 more |
| src/lib/business-assets.ts | getSupabase | function | 27-29 | no |  | 2 | src/lib/business-assets.ts:66, src/lib/business-assets.ts:664 |
| src/lib/business-assets.ts | getAppBaseUrl | function | 31-37 | no |  | 1 | src/lib/business-assets.ts:430 |
| src/lib/business-assets.ts | uploadBusinessAssetFile | function | 39-104 | yes |  | 2 | src/app/api/assets/route.ts:80, src/lib/business-assets.ts:235 |
| src/lib/business-assets.ts | generateBusinessAssetPublicToken | function | 106-108 | yes |  | 1 | src/app/api/assets/route.ts:96 |
| src/lib/business-assets.ts | listWorkspaceAssetCatalog | function | 110-169 | yes |  | 3 | src/lib/business-assets.ts:206, src/lib/services/priya-whatsapp-tools.ts:489, src/lib/services/whatsapp-agent.ts:1885 |
| src/lib/business-assets.ts | listWorkspaceBusinessAssetsForDashboard | function | 171-199 | yes |  | 1 | src/app/api/assets/route.ts:31 |
| src/lib/business-assets.ts | searchBusinessAssetsForOperations | function | 201-215 | yes |  | 1 | src/app/api/assets/test/route.ts:28 |
| src/lib/business-assets.ts | updateBusinessAsset | function | 217-264 | yes |  | 2 | src/app/api/assets/[id]/route.ts:34, src/lib/business-assets.ts:270 |
| src/lib/business-assets.ts | disableBusinessAsset | function | 266-275 | yes |  | 1 | src/app/api/assets/[id]/route.ts:30 |
| src/lib/business-assets.ts | deleteBusinessAsset | function | 277-301 | yes |  | 1 | src/app/api/assets/[id]/route.ts:75 |
| src/lib/business-assets.ts | getWorkspaceAssetCatalogItem | function | 303-337 | yes |  | 1 | src/lib/services/priya-whatsapp-tools.ts:487 |
| src/lib/business-assets.ts | normalizeAssetSearchText | function | 339-345 | no |  | 5 | src/lib/business-assets.ts:118, src/lib/business-assets.ts:120, src/lib/business-assets.ts:357, src/lib/business-assets.ts:358, src/lib/business-assets.ts:359 |
| src/lib/business-assets.ts | scoreAssetSearchMatch | function | 347-390 | no |  | 1 | src/lib/business-assets.ts:153 |
| src/lib/business-assets.ts | buildAssetCatalogText | function | 392-420 | yes |  | 1 | src/lib/ai/context.ts:514 |
| src/lib/business-assets.ts | buildBusinessAssetPublicUrl | function | 422-431 | yes |  | 5 | src/app/api/assets/route.ts:113, src/lib/business-assets.ts:181, src/lib/business-assets.ts:213, src/lib/business-assets.ts:262, src/lib/business-assets.ts:490 |
| src/lib/business-assets.ts | parseBusinessAssetTags | function | 433-446 | yes |  | 3 | src/app/api/assets/[id]/route.ts:135, src/app/api/assets/[id]/route.ts:155, src/app/api/assets/route.ts:69 |
| src/lib/business-assets.ts | sendBusinessAssetMessage | function | 448-574 | yes |  | 3 | src/app/api/cron/sequences/route.ts:568, src/lib/services/sequences.ts:1082, src/lib/services/whatsapp-agent.ts:1306 |
| src/lib/business-assets.ts | summarizeAssetUsage | function | 576-634 | no |  | 1 | src/lib/business-assets.ts:177 |
| src/lib/business-assets.ts | markBusinessAssetUsed | function | 636-648 | no |  | 1 | src/lib/business-assets.ts:513 |
| src/lib/business-assets.ts | deleteStoredBusinessAssetFile | function | 650-672 | no |  | 1 | src/lib/business-assets.ts:292 |
| src/lib/business-assets.ts | getSupabaseBusinessAssetPath | function | 674-686 | no |  | 1 | src/lib/business-assets.ts:659 |
| src/lib/calendar.ts | CalendarProvider | type | 4-4 | yes |  | 5 | src/lib/calendar.ts:329, src/lib/services/booking.ts:224, src/lib/services/booking.ts:263, src/lib/services/booking.ts:860, src/lib/services/booking.ts:905 |
| src/lib/calendar.ts | TimeSlot | interface | 6-9 | yes |  | 6 | src/lib/calendar.ts:27, src/lib/calendar.ts:56, src/lib/calendar.ts:79, src/lib/calendar.ts:195, src/lib/calendar.ts:211, src/lib/calendar.ts:299 |
| src/lib/calendar.ts | BookingRequest | interface | 11-18 | yes |  | 4 | src/lib/calendar.ts:28, src/lib/calendar.ts:126, src/lib/calendar.ts:250, src/lib/calendar.ts:312 |
| src/lib/calendar.ts | BookingResult | interface | 20-24 | yes |  | 4 | src/lib/calendar.ts:28, src/lib/calendar.ts:126, src/lib/calendar.ts:250, src/lib/calendar.ts:312 |
| src/lib/calendar.ts | CalendarClient | interface | 26-30 | yes |  | 4 | src/lib/calendar.ts:34, src/lib/calendar.ts:169, src/lib/calendar.ts:295, src/lib/calendar.ts:333 |
| src/lib/calendar.ts | GoogleCalendarClient | class | 34-165 | yes |  | 1 | src/lib/calendar.ts:340 |
| src/lib/calendar.ts | GoogleCalendarClient.getAvailableSlots | method | 53-124 | no |  | 0 |  |
| src/lib/calendar.ts | GoogleCalendarClient.createBooking | method | 126-157 | no |  | 0 |  |
| src/lib/calendar.ts | GoogleCalendarClient.cancelBooking | method | 159-164 | no |  | 0 |  |
| src/lib/calendar.ts | OutlookCalendarClient | class | 169-293 | yes |  | 1 | src/lib/calendar.ts:346 |
| src/lib/calendar.ts | OutlookCalendarClient.fetch | method | 177-190 | no |  | 7 | src/lib/calendar.ts:178, src/lib/calendar.ts:201, src/lib/calendar.ts:201, src/lib/calendar.ts:251, src/lib/calendar.ts:251, src/lib/calendar.ts:291, ... 1 more |
| src/lib/calendar.ts | OutlookCalendarClient.getAvailableSlots | method | 192-248 | no |  | 0 |  |
| src/lib/calendar.ts | OutlookCalendarClient.createBooking | method | 250-288 | no |  | 0 |  |
| src/lib/calendar.ts | OutlookCalendarClient.cancelBooking | method | 290-292 | no |  | 0 |  |
| src/lib/calendar.ts | MockCalendarClient | class | 295-324 | yes |  | 1 | src/lib/calendar.ts:335 |
| src/lib/calendar.ts | MockCalendarClient.getAvailableSlots | method | 296-310 | no |  | 0 |  |
| src/lib/calendar.ts | MockCalendarClient.createBooking | method | 312-319 | no |  | 0 |  |
| src/lib/calendar.ts | MockCalendarClient.cancelBooking | method | 321-323 | no |  | 0 |  |
| src/lib/calendar.ts | createCalendarClient | function | 328-352 | yes |  | 5 | src/lib/services/booking.ts:223, src/lib/services/booking.ts:262, src/lib/services/booking.ts:859, src/lib/services/booking.ts:904, src/lib/services/booking.ts:1028 |
| src/lib/consultants.ts | logger | variable | 8-8 | no |  | 4 | src/lib/consultants.ts:149, src/lib/consultants.ts:209, src/lib/consultants.ts:450, src/lib/consultants.ts:567 |
| src/lib/consultants.ts | ROUTING_POLICY_ID | variable | 9-9 | no |  | 1 | src/lib/consultants.ts:584 |
| src/lib/consultants.ts | HANDOFF_SLA_HOURS | variable | 10-10 | no |  | 2 | src/lib/consultants.ts:591, src/lib/consultants.ts:599 |
| src/lib/consultants.ts | STALE_ACTIVE_LEAD_HOURS | variable | 11-11 | no |  | 2 | src/lib/consultants.ts:592, src/lib/consultants.ts:602 |
| src/lib/consultants.ts | TERMINAL_LEAD_STATUSES | variable | 13-17 | no |  | 1 | src/lib/consultants.ts:680 |
| src/lib/consultants.ts | ConsultantOperationError | class | 19-33 | yes |  | 8 | src/app/api/consultants/handoffs/[leadId]/route.ts:74, src/lib/consultants.ts:351, src/lib/consultants.ts:354, src/lib/consultants.ts:361, src/lib/consultants.ts:371, src/lib/consultants.ts:495, ... 2 more |
| src/lib/consultants.ts | ConsultantCapacity | type | 35-40 | yes |  | 2 | src/lib/consultants.ts:922, src/lib/consultants.ts:962 |
| src/lib/consultants.ts | ConsultantSnapshot | type | 42-45 | yes |  | 3 | src/lib/ai/context.ts:53, src/lib/ai/context.ts:107, src/lib/consultants.ts:48 |
| src/lib/consultants.ts | formatConsultantForPrompt | function | 47-63 | yes |  | 1 | src/lib/ai/context.ts:448 |
| src/lib/consultants.ts | assignConsultantToLead | function | 65-223 | yes |  | 6 | src/app/api/leads/[id]/route.ts:130, src/lib/consultants.ts:384, src/lib/leads/intake.ts:170, src/lib/services/booking.ts:620, src/lib/services/lead-routing.ts:990, src/lib/services/vapi-calls.ts:155 |
| src/lib/consultants.ts | unassignConsultantFromLead | function | 225-281 | yes |  | 1 | src/app/api/leads/[id]/route.ts:147 |
| src/lib/consultants.ts | getConsultantForWorkspaceUser | function | 283-309 | yes |  | 2 | src/app/api/consultants/handoffs/[leadId]/route.ts:25, src/app/api/consultants/me/route.ts:146 |
| src/lib/consultants.ts | claimConsultantHandoff | function | 311-463 | yes |  | 1 | src/app/api/consultants/handoffs/[leadId]/route.ts:49 |
| src/lib/consultants.ts | resolveConsultantHandoff | function | 465-580 | yes |  | 1 | src/app/api/consultants/handoffs/[leadId]/route.ts:42 |
| src/lib/consultants.ts | getConsultantRoutingPolicy | function | 582-594 | yes |  | 5 | src/lib/consultants.ts:103, src/lib/consultants.ts:127, src/lib/consultants.ts:141, src/lib/consultants.ts:769, src/lib/consultants.ts:877 |
| src/lib/consultants.ts | getConsultantOperationsOverview | function | 596-783 | yes |  | 2 | src/app/api/consultants/me/route.ts:151, src/app/api/consultants/route.ts:20 |
| src/lib/consultants.ts | normalizeConsultantPayload | function | 785-815 | yes |  | 2 | src/app/api/consultants/[id]/route.ts:37, src/app/api/consultants/route.ts:39 |
| src/lib/consultants.ts | consultantSelect | variable | 817-826 | no |  | 5 | src/lib/consultants.ts:118, src/lib/consultants.ts:295, src/lib/consultants.ts:305, src/lib/consultants.ts:346, src/lib/consultants.ts:835 |
| src/lib/consultants.ts | selectLeastLoadedConsultant | function | 828-899 | no |  | 1 | src/lib/consultants.ts:123 |
| src/lib/consultants.ts | asRecord | function | 901-905 | no |  | 11 | src/lib/consultants.ts:395, src/lib/consultants.ts:397, src/lib/consultants.ts:513, src/lib/consultants.ts:515, src/lib/consultants.ts:700, src/lib/consultants.ts:704, ... 5 more |
| src/lib/consultants.ts | readString | function | 907-909 | no |  | 8 | src/lib/consultants.ts:704, src/lib/consultants.ts:708, src/lib/consultants.ts:787, src/lib/consultants.ts:788, src/lib/consultants.ts:789, src/lib/consultants.ts:790, ... 2 more |
| src/lib/consultants.ts | normalizeOptionalText | function | 911-913 | no |  | 6 | src/lib/consultants.ts:521, src/lib/consultants.ts:558, src/lib/consultants.ts:928, src/lib/consultants.ts:929, src/lib/consultants.ts:949, src/lib/consultants.ts:950 |
| src/lib/consultants.ts | asJsonObject | function | 915-920 | no |  | 1 | src/lib/consultants.ts:795 |
| src/lib/consultants.ts | readConsultantCapacity | function | 922-931 | yes |  | 3 | src/lib/consultants.ts:678, src/lib/consultants.ts:864, src/lib/consultants.ts:867 |
| src/lib/consultants.ts | buildCapacityMetadata | function | 933-953 | no |  | 1 | src/lib/consultants.ts:794 |
| src/lib/consultants.ts | readNullablePositiveInteger | function | 955-960 | no |  | 4 | src/lib/consultants.ts:926, src/lib/consultants.ts:927, src/lib/consultants.ts:947, src/lib/consultants.ts:948 |
| src/lib/consultants.ts | getCapacityState | function | 962-965 | no |  | 2 | src/lib/consultants.ts:734, src/lib/consultants.ts:865 |
| src/lib/consultants.ts | percentage | function | 967-970 | no |  | 1 | src/lib/consultants.ts:748 |
| src/lib/consultants.ts | averageTimeToFirstActionMinutes | function | 972-988 | no |  | 2 | src/lib/consultants.ts:742, src/lib/consultants.ts:743 |
| src/lib/consultants.ts | readDate | function | 990-994 | no |  | 1 | src/lib/consultants.ts:978 |
| src/lib/consultants.ts | compactJsonObject | function | 996-1003 | no |  | 8 | src/lib/consultants.ts:414, src/lib/consultants.ts:418, src/lib/consultants.ts:433, src/lib/consultants.ts:532, src/lib/consultants.ts:536, src/lib/consultants.ts:551, ... 2 more |
| src/lib/conversation-media.ts | LOCAL_SCHEME | variable | 16-16 | no |  | 1 | src/lib/conversation-media.ts:150 |
| src/lib/conversation-media.ts | ConversationMediaKind | type | 18-18 | yes |  | 2 | src/lib/conversation-media.ts:21, src/lib/conversation-media.ts:31 |
| src/lib/conversation-media.ts | StoredConversationMedia | type | 20-28 | yes |  | 3 | src/app/api/conversations/[id]/route.ts:128, src/app/api/conversations/[id]/route.ts:139, src/lib/conversation-media.ts:196 |
| src/lib/conversation-media.ts | MediaRule | type | 30-33 | yes |  | 2 | src/lib/conversation-media.ts:60, src/lib/conversation-media.ts:162 |
| src/lib/conversation-media.ts | MB | variable | 35-35 | no |  | 20 | src/lib/conversation-media.ts:61, src/lib/conversation-media.ts:62, src/lib/conversation-media.ts:63, src/lib/conversation-media.ts:64, src/lib/conversation-media.ts:65, src/lib/conversation-media.ts:66, ... 14 more |
| src/lib/conversation-media.ts | CONVERSATION_MEDIA_MAX_FILES | variable | 36-36 | yes |  | 2 | src/app/api/conversations/[id]/route.ts:98, src/app/api/conversations/[id]/route.ts:100 |
| src/lib/conversation-media.ts | CONVERSATION_MEDIA_ACCEPT | variable | 37-58 | yes |  | 0 |  |
| src/lib/conversation-media.ts | MIME_RULES | variable | 60-90 | no |  | 1 | src/lib/conversation-media.ts:163 |
| src/lib/conversation-media.ts | getLocalStorageRoot | function | 92-102 | no |  | 1 | src/lib/conversation-media.ts:139 |
| src/lib/conversation-media.ts | getAppBaseUrl | function | 104-110 | no |  | 1 | src/lib/conversation-media.ts:159 |
| src/lib/conversation-media.ts | hasSupabaseStorageConfig | function | 112-116 | no |  | 1 | src/lib/conversation-media.ts:208 |
| src/lib/conversation-media.ts | normalizeRelativePath | function | 118-135 | no |  | 3 | src/lib/conversation-media.ts:138, src/lib/conversation-media.ts:150, src/lib/conversation-media.ts:154 |
| src/lib/conversation-media.ts | resolveAbsolutePath | function | 137-147 | no |  | 2 | src/lib/conversation-media.ts:245, src/lib/conversation-media.ts:261 |
| src/lib/conversation-media.ts | toLocalConversationMediaUrl | function | 149-151 | no |  | 1 | src/lib/conversation-media.ts:255 |
| src/lib/conversation-media.ts | toPublicLocalConversationMediaUrl | function | 153-160 | no |  | 1 | src/lib/conversation-media.ts:254 |
| src/lib/conversation-media.ts | getConversationMediaRule | function | 162-164 | yes |  | 1 | src/lib/conversation-media.ts:171 |
| src/lib/conversation-media.ts | validateConversationMediaFile | function | 166-189 | yes |  | 2 | src/app/api/conversations/[id]/route.ts:105, src/lib/conversation-media.ts:197 |
| src/lib/conversation-media.ts | saveConversationMediaFile | function | 191-258 | yes |  | 1 | src/app/api/conversations/[id]/route.ts:512 |
| src/lib/conversation-media.ts | readConversationMediaFile | function | 260-262 | yes |  | 1 | src/app/api/conversations/media/[...path]/route.ts:34 |
| src/lib/conversations.ts | getOrCreateActiveConversation | function | 6-58 | yes |  | 3 | src/app/api/webhooks/whatsapp/route.ts:538, src/lib/leads/intake.ts:304, src/lib/services/lead-routing.ts:683 |
| src/lib/crm.ts | CrmProvider | type | 1-1 | yes |  | 5 | src/app/api/crm/sync/route.ts:46, src/lib/crm.ts:17, src/lib/crm.ts:23, src/lib/crm.ts:316, src/lib/services/crm-sync.ts:65 |
| src/lib/crm.ts | extractErrorMessage | function | 6-13 | no |  | 9 | src/lib/crm.ts:142, src/lib/crm.ts:153, src/lib/crm.ts:163, src/lib/crm.ts:217, src/lib/crm.ts:227, src/lib/crm.ts:236, ... 3 more |
| src/lib/crm.ts | ALLOWED_CRM_DOMAINS | variable | 17-21 | no |  | 1 | src/lib/crm.ts:59 |
| src/lib/crm.ts | validateCrmUrl | function | 23-67 | no |  | 2 | src/lib/crm.ts:350, src/lib/crm.ts:360 |
| src/lib/crm.ts | CrmLeadData | interface | 71-81 | yes |  | 10 | src/app/api/crm/sync/route.ts:52, src/lib/crm.ts:91, src/lib/crm.ts:92, src/lib/crm.ts:108, src/lib/crm.ts:149, src/lib/crm.ts:182, ... 4 more |
| src/lib/crm.ts | CrmSyncResult | interface | 83-88 | yes |  | 2 | src/lib/crm.ts:91, src/lib/crm.ts:92 |
| src/lib/crm.ts | CrmClient | interface | 90-94 | no |  | 4 | src/lib/crm.ts:98, src/lib/crm.ts:172, src/lib/crm.ts:244, src/lib/crm.ts:322 |
| src/lib/crm.ts | createSalesforceClient | function | 98-168 | no |  | 1 | src/lib/crm.ts:351 |
| src/lib/crm.ts | createHubSpotClient | function | 172-240 | no |  | 1 | src/lib/crm.ts:354 |
| src/lib/crm.ts | createLeadSquaredClient | function | 244-311 | no |  | 1 | src/lib/crm.ts:363 |
| src/lib/crm.ts | CrmConfigData | interface | 315-320 | yes |  | 1 | src/lib/crm.ts:322 |
| src/lib/crm.ts | createCrmClient | function | 322-369 | yes |  | 3 | src/app/api/crm/route.ts:138, src/app/api/crm/sync/route.ts:45, src/lib/services/crm-sync.ts:64 |
| src/lib/dashboard-bootstrap.ts | DashboardWorkspaceSummary | type | 5-11 | yes |  | 4 | src/components/dashboard/dashboard-shell.tsx:89, src/components/workspace-switcher.tsx:10, src/lib/dashboard-bootstrap.ts:20, src/lib/dashboard-bootstrap.ts:21 |
| src/lib/dashboard-bootstrap.ts | DashboardBootstrap | type | 13-22 | yes |  | 1 | src/lib/dashboard-bootstrap.ts:24 |
| src/lib/dashboard-bootstrap.ts | getDashboardBootstrap | function | 24-69 | yes |  | 2 | src/app/(dashboard)/layout.tsx:11, src/app/api/workspaces/route.ts:10 |
| src/lib/database-url.ts | RuntimeDatabaseUrlEnv | type | 1-1 | no |  | 1 | src/lib/database-url.ts:29 |
| src/lib/database-url.ts | RuntimeDatabaseUrlLogger | type | 3-6 | no |  | 1 | src/lib/database-url.ts:30 |
| src/lib/database-url.ts | readBoundedNumber | function | 8-17 | no |  | 2 | src/lib/database-url.ts:56, src/lib/database-url.ts:77 |
| src/lib/database-url.ts | readUrlNumber | function | 19-26 | no |  | 2 | src/lib/database-url.ts:62, src/lib/database-url.ts:83 |
| src/lib/database-url.ts | resolvePrismaRuntimeDatabaseUrl | function | 28-103 | yes |  | 1 | src/lib/db.ts:9 |
| src/lib/db.ts | logger | variable | 6-6 | no |  | 1 | src/lib/db.ts:9 |
| src/lib/db.ts | globalForPrisma | variable | 7-7 | no |  | 2 | src/lib/db.ts:12, src/lib/db.ts:27 |
| src/lib/db.ts | runtimeDatabaseUrl | variable | 9-9 | no |  | 2 | src/lib/db.ts:15, src/lib/db.ts:19 |
| src/lib/db.ts | prisma | variable | 11-24 | yes |  | 697 | src/app/(admin)/admin/layout.tsx:30, src/app/(admin)/admin/page.tsx:12, src/app/api/account/route.ts:23, src/app/api/account/route.ts:44, src/app/api/account/route.ts:52, src/app/api/account/route.ts:81, ... 691 more |
| src/lib/email.ts | EmailPayload | type | 1-5 | no |  | 1 | src/lib/email.ts:50 |
| src/lib/email.ts | reportWorkspaceEmailNotConfigured | function | 7-11 | no |  | 5 | src/lib/email.ts:20, src/lib/email.ts:28, src/lib/email.ts:37, src/lib/email.ts:46, src/lib/email.ts:51 |
| src/lib/email.ts | sendInviteEmail | function | 13-22 | yes |  | 0 |  |
| src/lib/email.ts | sendWelcomeEmail | function | 24-30 | yes |  | 1 | src/app/api/auth/verify-email/route.ts:42 |
| src/lib/email.ts | sendVerificationEmail | function | 32-39 | yes |  | 0 |  |
| src/lib/email.ts | sendResendVerificationEmail | function | 41-48 | yes |  | 1 | src/app/api/auth/resend-verification/route.ts:42 |
| src/lib/email.ts | sendEmail | function | 50-53 | yes |  | 1 | src/lib/notifications.ts:56 |
| src/lib/github-models-auth.ts | GITHUB_DEVICE_CODE_URL | variable | 5-5 | no |  | 1 | src/lib/github-models-auth.ts:186 |
| src/lib/github-models-auth.ts | GITHUB_ACCESS_TOKEN_URL | variable | 6-6 | no |  | 2 | src/lib/github-models-auth.ts:243, src/lib/github-models-auth.ts:437 |
| src/lib/github-models-auth.ts | GITHUB_VIEWER_URL | variable | 7-7 | no |  | 1 | src/lib/github-models-auth.ts:321 |
| src/lib/github-models-auth.ts | GITHUB_COPILOT_DEVICE_CLIENT_ID | variable | 11-11 | no |  | 4 | src/lib/github-models-auth.ts:173, src/lib/github-models-auth.ts:178, src/lib/github-models-auth.ts:194, src/lib/github-models-auth.ts:251 |
| src/lib/github-models-auth.ts | GITHUB_COPILOT_DEVICE_SCOPE | variable | 12-12 | no |  | 1 | src/lib/github-models-auth.ts:195 |
| src/lib/github-models-auth.ts | ALGORITHM | variable | 13-13 | no |  | 2 | src/lib/github-models-auth.ts:353, src/lib/github-models-auth.ts:382 |
| src/lib/github-models-auth.ts | IV_LENGTH | variable | 14-14 | no |  | 1 | src/lib/github-models-auth.ts:351 |
| src/lib/github-models-auth.ts | DEFAULT_REFRESH_BUFFER_MS | variable | 15-15 | no |  | 1 | src/lib/github-models-auth.ts:119 |
| src/lib/github-models-auth.ts | DEFAULT_GITHUB_AUTH_TIMEOUT_MS | variable | 16-16 | no |  | 1 | src/lib/github-models-auth.ts:110 |
| src/lib/github-models-auth.ts | TOKEN_EXPIRY_GRACE_MS | variable | 17-17 | no |  | 1 | src/lib/github-models-auth.ts:424 |
| src/lib/github-models-auth.ts | logger | variable | 19-19 | no |  | 1 | src/lib/github-models-auth.ts:96 |
| src/lib/github-models-auth.ts | GitHubTokenResponse | type | 21-31 | no |  | 3 | src/lib/github-models-auth.ts:242, src/lib/github-models-auth.ts:436, src/lib/github-models-auth.ts:460 |
| src/lib/github-models-auth.ts | GitHubDeviceCodeResponse | type | 33-41 | no |  | 1 | src/lib/github-models-auth.ts:185 |
| src/lib/github-models-auth.ts | GitHubDeviceFlowStart | type | 43-49 | yes |  | 1 | src/lib/github-models-auth.ts:235 |
| src/lib/github-models-auth.ts | GitHubDeviceFlowPollResult | type | 51-72 | yes |  | 1 | src/lib/github-models-auth.ts:241 |
| src/lib/github-models-auth.ts | trimOrNull | function | 74-81 | no |  | 9 | src/lib/github-models-auth.ts:173, src/lib/github-models-auth.ts:211, src/lib/github-models-auth.ts:212, src/lib/github-models-auth.ts:213, src/lib/github-models-auth.ts:342, src/lib/github-models-auth.ts:461, ... 3 more |
| src/lib/github-models-auth.ts | readBoundedNumberEnv | function | 83-105 | no |  | 2 | src/lib/github-models-auth.ts:108, src/lib/github-models-auth.ts:117 |
| src/lib/github-models-auth.ts | getGitHubAuthTimeoutMs | function | 107-114 | no |  | 1 | src/lib/github-models-auth.ts:130 |
| src/lib/github-models-auth.ts | getGitHubTokenRefreshBufferMs | function | 116-123 | yes |  | 1 | src/lib/github-models-auth.ts:416 |
| src/lib/github-models-auth.ts | fetchGitHubJson | function | 125-146 | no |  | 4 | src/lib/github-models-auth.ts:185, src/lib/github-models-auth.ts:242, src/lib/github-models-auth.ts:320, src/lib/github-models-auth.ts:436 |
| src/lib/github-models-auth.ts | isAbortError | function | 148-155 | no |  | 1 | src/lib/github-models-auth.ts:141 |
| src/lib/github-models-auth.ts | getGitHubModelsEncryptionKey | function | 157-170 | no |  | 2 | src/lib/github-models-auth.ts:354, src/lib/github-models-auth.ts:383 |
| src/lib/github-models-auth.ts | isGitHubModelsDeviceFlowConfigured | function | 172-174 | yes |  | 1 | src/app/api/integrations/github/device/start/route.ts:38 |
| src/lib/github-models-auth.ts | refreshGitHubModelsUserAccessToken | function | 176-182 | yes |  | 1 | src/lib/ai/runtime-config.ts:329 |
| src/lib/github-models-auth.ts | startGitHubModelsDeviceFlow | function | 184-236 | yes |  | 1 | src/app/api/integrations/github/device/start/route.ts:49 |
| src/lib/github-models-auth.ts | pollGitHubModelsDeviceFlow | function | 238-317 | yes |  | 1 | src/app/api/integrations/github/device/poll/route.ts:121 |
| src/lib/github-models-auth.ts | fetchGitHubViewerLogin | function | 319-348 | yes |  | 1 | src/lib/github-models-connection.ts:20 |
| src/lib/github-models-auth.ts | encryptGitHubRefreshToken | function | 350-366 | yes |  | 2 | src/lib/ai/runtime-config.ts:338, src/lib/github-models-connection.ts:31 |
| src/lib/github-models-auth.ts | decryptGitHubRefreshToken | function | 368-397 | yes |  | 1 | src/lib/ai/runtime-config.ts:300 |
| src/lib/github-models-auth.ts | expiresAtFromSeconds | function | 399-409 | yes |  | 2 | src/lib/github-models-auth.ts:468, src/lib/github-models-auth.ts:470 |
| src/lib/github-models-auth.ts | shouldRefreshGitHubToken | function | 411-417 | yes |  | 3 | src/lib/ai/runtime-config.ts:257, src/lib/ai/runtime-config.ts:288, src/lib/ai/runtime-config.ts:363 |
| src/lib/github-models-auth.ts | isGitHubTokenExpired | function | 419-425 | yes |  | 2 | src/lib/ai/runtime-config.ts:108, src/lib/ai/runtime-config.ts:272 |
| src/lib/github-models-auth.ts | requestGitHubToken | function | 427-458 | no |  | 2 | src/lib/github-models-auth.ts:72, src/lib/github-models-auth.ts:177 |
| src/lib/github-models-auth.ts | mapGitHubTokenResponse | function | 460-476 | no |  | 2 | src/lib/github-models-auth.ts:315, src/lib/github-models-auth.ts:457 |
| src/lib/github-models-connection.ts | ConnectWorkspaceToGitHubModelsInput | type | 8-15 | no |  | 1 | src/lib/github-models-connection.ts:18 |
| src/lib/github-models-connection.ts | connectWorkspaceToGitHubModels | function | 17-68 | yes |  | 2 | src/app/api/integrations/github/device/poll/route.ts:152, src/app/api/integrations/github/token/route.ts:41 |
| src/lib/github-models-connection.ts | disconnectWorkspaceFromGitHubModels | function | 70-106 | yes |  | 1 | src/app/api/integrations/github/disconnect/route.ts:28 |
| src/lib/github-models-connection.ts | pickPreferredGitHubChatModel | function | 108-116 | no |  | 1 | src/lib/github-models-connection.ts:22 |
| src/lib/http.ts | readJsonResponse | function | 1-26 | yes |  | 54 | src/app/(dashboard)/dashboard/assets/page.tsx:78, src/app/(dashboard)/dashboard/assets/page.tsx:124, src/app/(dashboard)/dashboard/assets/page.tsx:146, src/app/(dashboard)/dashboard/assets/page.tsx:174, src/app/(dashboard)/dashboard/assets/page.tsx:192, src/app/(dashboard)/dashboard/assets/page.tsx:205, ... 48 more |
| src/lib/http.ts | readJsonErrorMessage | function | 28-43 | yes |  | 0 |  |
| src/lib/inngest/client.ts | inngest | variable | 3-6 | yes |  | 4 | src/app/api/inngest/route.ts:9, src/lib/inngest/events.ts:44, src/lib/inngest/functions/automation.ts:52, src/lib/inngest/functions/automation.ts:95 |
| src/lib/inngest/events.ts | AUTOMATION_JOB_QUEUED_EVENT | variable | 5-5 | yes |  | 2 | src/lib/inngest/events.ts:33, src/lib/inngest/functions/automation.ts:56 |
| src/lib/inngest/events.ts | AutomationJobQueuedEventData | type | 7-16 | yes |  | 2 | src/lib/inngest/events.ts:19, src/lib/inngest/events.ts:37 |
| src/lib/inngest/events.ts | QueuedAutomationJobForDispatch | type | 18-21 | yes |  | 1 | src/lib/inngest/events.ts:28 |
| src/lib/inngest/events.ts | hasInngestEventDispatchConfig | function | 23-25 | yes |  | 2 | src/lib/automation/dispatch.ts:116, src/lib/automation/runtime-status.ts:42 |
| src/lib/inngest/events.ts | dispatchQueuedAutomationJobsWithInngest | function | 27-46 | yes |  | 1 | src/lib/automation/dispatch.ts:118 |
| src/lib/inngest/functions/automation.ts | INNGEST_AUTOMATION_JOB_LEASE_MS | variable | 8-8 | no |  | 2 | src/lib/inngest/functions/automation.ts:80, src/lib/inngest/functions/automation.ts:110 |
| src/lib/inngest/functions/automation.ts | INNGEST_AUTOMATION_SWEEP_SOURCE | variable | 9-9 | no |  | 1 | src/lib/inngest/functions/automation.ts:111 |
| src/lib/inngest/functions/automation.ts | readBoundedPositiveInteger | function | 11-23 | no |  | 3 | src/lib/inngest/functions/automation.ts:26, src/lib/inngest/functions/automation.ts:35, src/lib/inngest/functions/automation.ts:44 |
| src/lib/inngest/functions/automation.ts | getWorkspaceAutomationConcurrency | function | 25-32 | no |  | 1 | src/lib/inngest/functions/automation.ts:64 |
| src/lib/inngest/functions/automation.ts | getAutomationSweepLimit | function | 34-41 | no |  | 1 | src/lib/inngest/functions/automation.ts:109 |
| src/lib/inngest/functions/automation.ts | getAutomationSweepConcurrency | function | 43-50 | no |  | 1 | src/lib/inngest/functions/automation.ts:112 |
| src/lib/inngest/functions/automation.ts | processQueuedAutomationJob | variable | 52-93 | yes |  | 1 | src/lib/inngest/functions/automation.ts:126 |
| src/lib/inngest/functions/automation.ts | sweepDueAutomationJobs | variable | 95-123 | yes |  | 1 | src/lib/inngest/functions/automation.ts:127 |
| src/lib/inngest/functions/automation.ts | automationFunctions | variable | 125-128 | yes |  | 1 | src/app/api/inngest/route.ts:10 |
| src/lib/integration-metadata.ts | META_GRAPH_URL | variable | 7-7 | no |  | 2 | src/lib/integration-metadata.ts:120, src/lib/integration-metadata.ts:141 |
| src/lib/integration-metadata.ts | VAPI_API_BASE | variable | 8-8 | no |  | 1 | src/lib/integration-metadata.ts:633 |
| src/lib/integration-metadata.ts | MetaPhoneNumberSummary | type | 10-17 | yes |  | 1 | src/lib/integration-metadata.ts:131 |
| src/lib/integration-metadata.ts | MetaTemplateSummary | type | 19-29 | yes |  | 2 | src/lib/integration-metadata.ts:138, src/lib/whatsapp-templates.ts:230 |
| src/lib/integration-metadata.ts | MetaTemplateComponent | type | 31-34 | no |  | 4 | src/lib/integration-metadata.ts:43, src/lib/integration-metadata.ts:153, src/lib/integration-metadata.ts:157, src/lib/integration-metadata.ts:161 |
| src/lib/integration-metadata.ts | MetaTemplatePage | type | 36-46 | no |  | 1 | src/lib/integration-metadata.ts:144 |
| src/lib/integration-metadata.ts | VapiPhoneNumberSummary | type | 48-55 | yes |  | 2 | src/app/api/integrations/vapi/metadata/route.ts:27, src/lib/integration-metadata.ts:198 |
| src/lib/integration-metadata.ts | VapiToolSummary | type | 57-65 | yes |  | 1 | src/lib/integration-metadata.ts:220 |
| src/lib/integration-metadata.ts | VapiAssistantFieldOptions | type | 67-79 | yes |  | 4 | src/app/api/integrations/vapi/metadata/route.ts:37, src/lib/integration-metadata.ts:97, src/lib/integration-metadata.ts:709, src/lib/integration-metadata.ts:756 |
| src/lib/integration-metadata.ts | VapiAssistantMetadataSummary | type | 81-98 | yes |  | 3 | src/app/api/integrations/vapi/metadata/route.ts:54, src/app/api/integrations/vapi/metadata/route.ts:147, src/lib/integration-metadata.ts:667 |
| src/lib/integration-metadata.ts | AIModelSummary | type | 100-104 | yes |  | 9 | src/app/api/integrations/ai/metadata/route.ts:41, src/lib/integration-metadata.ts:292, src/lib/integration-metadata.ts:296, src/lib/integration-metadata.ts:351, src/lib/integration-metadata.ts:493, src/lib/integration-metadata.ts:533, ... 3 more |
| src/lib/integration-metadata.ts | listMetaPhoneNumbers | function | 106-132 | yes |  | 1 | src/app/api/integrations/whatsapp/metadata/route.ts:122 |
| src/lib/integration-metadata.ts | listMetaTemplates | function | 134-183 | yes |  | 2 | src/app/api/integrations/whatsapp/metadata/route.ts:126, src/lib/whatsapp-templates.ts:209 |
| src/lib/integration-metadata.ts | listVapiPhoneNumbers | function | 185-199 | yes |  | 1 | src/app/api/integrations/vapi/metadata/route.ts:141 |
| src/lib/integration-metadata.ts | listVapiTools | function | 201-221 | yes |  | 1 | src/app/api/integrations/vapi/metadata/route.ts:142 |
| src/lib/integration-metadata.ts | listVapiAssistants | function | 223-238 | yes |  | 1 | src/app/api/integrations/vapi/metadata/route.ts:143 |
| src/lib/integration-metadata.ts | getVapiAssistantMetadata | function | 240-250 | yes |  | 1 | src/app/api/integrations/vapi/metadata/route.ts:153 |
| src/lib/integration-metadata.ts | listOpenAiModels | function | 252-293 | yes |  | 1 | src/app/api/integrations/ai/metadata/route.ts:190 |
| src/lib/integration-metadata.ts | listAnthropicModels | function | 295-345 | yes |  | 1 | src/app/api/integrations/ai/metadata/route.ts:192 |
| src/lib/integration-metadata.ts | listGeminiModels | function | 347-403 | yes |  | 1 | src/app/api/integrations/ai/metadata/route.ts:194 |
| src/lib/integration-metadata.ts | listGitHubModels | function | 405-494 | yes |  | 2 | src/app/api/integrations/ai/metadata/route.ts:196, src/lib/github-models-connection.ts:21 |
| src/lib/integration-metadata.ts | listGroqModels | function | 496-534 | yes |  | 1 | src/app/api/integrations/ai/metadata/route.ts:198 |
| src/lib/integration-metadata.ts | listNvidiaModels | function | 536-542 | yes |  | 1 | src/app/api/integrations/ai/metadata/route.ts:200 |
| src/lib/integration-metadata.ts | listOpenRouterModels | function | 544-611 | yes |  | 1 | src/app/api/integrations/ai/metadata/route.ts:201 |
| src/lib/integration-metadata.ts | metaFetchJson | function | 613-630 | no |  | 2 | src/lib/integration-metadata.ts:110, src/lib/integration-metadata.ts:144 |
| src/lib/integration-metadata.ts | vapiFetchJson | function | 632-651 | no |  | 4 | src/lib/integration-metadata.ts:186, src/lib/integration-metadata.ts:202, src/lib/integration-metadata.ts:224, src/lib/integration-metadata.ts:244 |
| src/lib/integration-metadata.ts | extractTemplateTokens | function | 653-659 | no |  | 2 | src/lib/integration-metadata.ts:173, src/lib/integration-metadata.ts:662 |
| src/lib/integration-metadata.ts | extractVapiPromptPlaceholders | function | 661-663 | no |  | 1 | src/lib/integration-metadata.ts:678 |
| src/lib/integration-metadata.ts | mapVapiAssistantMetadata | function | 665-705 | no |  | 2 | src/lib/integration-metadata.ts:236, src/lib/integration-metadata.ts:249 |
| src/lib/integration-metadata.ts | collectVapiAssistantFieldOptions | function | 707-754 | no |  | 1 | src/lib/integration-metadata.ts:671 |
| src/lib/integration-metadata.ts | createEmptyVapiFieldOptions | function | 756-770 | no |  | 1 | src/lib/integration-metadata.ts:710 |
| src/lib/integration-metadata.ts | readFallbackConfigList | function | 772-784 | no |  | 3 | src/lib/integration-metadata.ts:717, src/lib/integration-metadata.ts:728, src/lib/integration-metadata.ts:739 |
| src/lib/integration-metadata.ts | addUniqueOption | function | 786-792 | no |  | 8 | src/lib/integration-metadata.ts:721, src/lib/integration-metadata.ts:722, src/lib/integration-metadata.ts:732, src/lib/integration-metadata.ts:733, src/lib/integration-metadata.ts:746, src/lib/integration-metadata.ts:747, ... 2 more |
| src/lib/integration-metadata.ts | addMappedOption | function | 794-806 | no |  | 4 | src/lib/integration-metadata.ts:723, src/lib/integration-metadata.ts:734, src/lib/integration-metadata.ts:749, src/lib/integration-metadata.ts:750 |
| src/lib/integration-metadata.ts | readModelSystemPrompt | function | 808-819 | no |  | 1 | src/lib/integration-metadata.ts:677 |
| src/lib/integration-metadata.ts | readMessageContent | function | 821-841 | no |  | 2 | src/lib/integration-metadata.ts:816, src/lib/integration-metadata.ts:818 |
| src/lib/integration-metadata.ts | dedupeModels | function | 843-852 | no |  | 2 | src/lib/integration-metadata.ts:344, src/lib/integration-metadata.ts:402 |
| src/lib/integration-metadata.ts | readOptionalString | function | 854-856 | no |  | 43 | src/lib/integration-metadata.ts:215, src/lib/integration-metadata.ts:274, src/lib/integration-metadata.ts:327, src/lib/integration-metadata.ts:333, src/lib/integration-metadata.ts:386, src/lib/integration-metadata.ts:387, ... 37 more |
| src/lib/integration-metadata.ts | asRecord | function | 858-862 | no |  | 12 | src/lib/integration-metadata.ts:668, src/lib/integration-metadata.ts:669, src/lib/integration-metadata.ts:670, src/lib/integration-metadata.ts:672, src/lib/integration-metadata.ts:711, src/lib/integration-metadata.ts:712, ... 6 more |
| src/lib/integration-metadata.ts | readStringArray | function | 864-872 | no |  | 5 | src/lib/integration-metadata.ts:378, src/lib/integration-metadata.ts:453, src/lib/integration-metadata.ts:454, src/lib/integration-metadata.ts:455, src/lib/integration-metadata.ts:581 |
| src/lib/integration-metadata.ts | isProbablyOpenAiChatModel | function | 874-898 | no |  | 1 | src/lib/integration-metadata.ts:280 |
| src/lib/integration-metadata.ts | isProbablyGitHubChatModel | function | 900-924 | no |  | 1 | src/lib/integration-metadata.ts:469 |
| src/lib/integration-metadata.ts | isProbablyGitHubNonChatModel | function | 926-941 | no |  | 1 | src/lib/integration-metadata.ts:906 |
| src/lib/integration-metadata.ts | isProbablyOpenRouterChatModel | function | 943-957 | no |  | 1 | src/lib/integration-metadata.ts:594 |
| src/lib/integration-metadata.ts | isProbablyOpenRouterNonChatModel | function | 959-970 | no |  | 1 | src/lib/integration-metadata.ts:948 |
| src/lib/knowledge-base/upload-limits.ts | MAX_KNOWLEDGE_BASE_FILE_BYTES | variable | 1-1 | yes |  | 1 | src/app/api/knowledge-base/upload/route.ts:29 |
| src/lib/knowledge-base/upload-limits.ts | MAX_VERCEL_SAFE_UPLOAD_BYTES | variable | 4-4 | yes |  | 2 | src/app/(dashboard)/dashboard/knowledge-base/page.tsx:329, src/app/(dashboard)/dashboard/knowledge-base/page.tsx:330 |
| src/lib/knowledge-storage.ts | LOCAL_SCHEME | variable | 9-9 | no |  | 3 | src/lib/knowledge-storage.ts:69, src/lib/knowledge-storage.ts:73, src/lib/knowledge-storage.ts:92 |
| src/lib/knowledge-storage.ts | getLocalStorageRoot | function | 11-21 | no |  | 1 | src/lib/knowledge-storage.ts:44 |
| src/lib/knowledge-storage.ts | normalizeRelativePath | function | 23-40 | no |  | 2 | src/lib/knowledge-storage.ts:43, src/lib/knowledge-storage.ts:69 |
| src/lib/knowledge-storage.ts | resolveAbsolutePath | function | 42-52 | no |  | 2 | src/lib/knowledge-storage.ts:80, src/lib/knowledge-storage.ts:93 |
| src/lib/knowledge-storage.ts | hasSupabaseStorageConfig | function | 54-58 | yes |  | 11 | src/app/api/admin/system-health/route.ts:133, src/app/api/admin/system-health/route.ts:134, src/app/api/admin/system-health/route.ts:142, src/app/api/admin/system-health/route.ts:143, src/app/api/admin/system-health/route.ts:149, src/app/api/knowledge-base/upload/route.ts:413, ... 5 more |
| src/lib/knowledge-storage.ts | assertKnowledgeBaseStorageReady | function | 60-66 | yes |  | 1 | src/app/api/knowledge-base/upload/route.ts:411 |
| src/lib/knowledge-storage.ts | toLocalKnowledgeFileUrl | function | 68-70 | yes |  | 1 | src/lib/knowledge-storage.ts:85 |
| src/lib/knowledge-storage.ts | isLocalKnowledgeFileUrl | function | 72-74 | yes |  | 1 | src/lib/knowledge-storage.ts:91 |
| src/lib/knowledge-storage.ts | saveKnowledgeBaseFile | function | 76-88 | yes |  | 1 | src/app/api/knowledge-base/upload/route.ts:480 |
| src/lib/knowledge-storage.ts | readKnowledgeBaseFile | function | 90-102 | yes |  | 2 | src/lib/services/knowledge.ts:399, src/lib/services/knowledge.ts:425 |
| src/lib/latency-trace.ts | LatencyTraceSnapshot | type | 1-5 | yes |  | 4 | src/lib/latency-trace.ts:11, src/lib/services/whatsapp-agent.ts:1246, src/lib/services/whatsapp-agent.ts:1457, src/lib/services/whatsapp-agent.ts:1506 |
| src/lib/latency-trace.ts | LatencyTrace | type | 7-12 | yes |  | 1 | src/lib/latency-trace.ts:14 |
| src/lib/latency-trace.ts | createLatencyTrace | function | 14-58 | yes |  | 2 | src/lib/services/whatsapp-agent.ts:110, src/lib/services/whatsapp-agent.ts:167 |
| src/lib/lead-interaction-memory.ts | LeadInteractionMemory | type | 6-57 | yes |  | 14 | src/lib/ai/agent-decision.ts:73, src/lib/ai/context.ts:74, src/lib/ai/memory-prompt.ts:4, src/lib/lead-interaction-memory.ts:128, src/lib/lead-interaction-memory.ts:369, src/lib/lead-interaction-memory.ts:568, ... 8 more |
| src/lib/lead-interaction-memory.ts | InteractionMemoryMessage | type | 59-72 | yes |  | 8 | src/lib/lead-interaction-memory.ts:51, src/lib/lead-interaction-memory.ts:52, src/lib/lead-interaction-memory.ts:496, src/lib/lead-interaction-memory.ts:567, src/lib/lead-interaction-memory.ts:632, src/lib/lead-interaction-memory.ts:633, ... 2 more |
| src/lib/lead-interaction-memory.ts | InteractionMemoryOutbound | type | 74-85 | yes |  | 4 | src/lib/lead-interaction-memory.ts:53, src/lib/lead-interaction-memory.ts:524, src/lib/lead-interaction-memory.ts:659, src/lib/lead-memory-dashboard-view.ts:58 |
| src/lib/lead-interaction-memory.ts | InteractionMemoryCall | type | 87-97 | yes |  | 4 | src/lib/lead-interaction-memory.ts:54, src/lib/lead-interaction-memory.ts:550, src/lib/lead-interaction-memory.ts:668, src/lib/lead-memory-dashboard-view.ts:59 |
| src/lib/lead-interaction-memory.ts | InteractionMemoryBooking | type | 99-108 | yes |  | 3 | src/lib/lead-interaction-memory.ts:55, src/lib/lead-interaction-memory.ts:679, src/lib/lead-memory-dashboard-view.ts:60 |
| src/lib/lead-interaction-memory.ts | InteractionMemoryTimelineEvent | type | 110-116 | yes |  | 2 | src/lib/lead-interaction-memory.ts:56, src/lib/lead-memory-dashboard-view.ts:61 |
| src/lib/lead-interaction-memory.ts | getLeadInteractionMemory | function | 118-366 | yes |  | 5 | src/app/api/vapi/tools/interaction-memory/route.ts:29, src/lib/ai/context.ts:160, src/lib/lead-memory-dashboard-view.ts:71, src/lib/services/ai-calling-tool-operations.ts:86, src/lib/services/whatsapp-agent.ts:1979 |
| src/lib/lead-interaction-memory.ts | formatLeadInteractionMemoryForPrompt | function | 368-485 | yes |  | 3 | src/app/api/vapi/tools/interaction-memory/route.ts:37, src/lib/ai/context.ts:298, src/lib/services/ai-calling-tool-operations.ts:95 |
| src/lib/lead-interaction-memory.ts | normalizeMessage | function | 487-512 | no |  | 2 | src/lib/lead-interaction-memory.ts:307, src/lib/lead-interaction-memory.ts:308 |
| src/lib/lead-interaction-memory.ts | normalizeOutboundMessage | function | 514-538 | no |  | 1 | src/lib/lead-interaction-memory.ts:346 |
| src/lib/lead-interaction-memory.ts | normalizeCallLog | function | 540-564 | no |  | 1 | src/lib/lead-interaction-memory.ts:347 |
| src/lib/lead-interaction-memory.ts | buildLastAssistantAction | function | 566-629 | no |  | 1 | src/lib/lead-interaction-memory.ts:343 |
| src/lib/lead-interaction-memory.ts | dedupeMessages | function | 631-637 | no |  | 1 | src/lib/lead-interaction-memory.ts:344 |
| src/lib/lead-interaction-memory.ts | formatLastAssistantAction | function | 639-650 | no |  | 1 | src/lib/lead-interaction-memory.ts:405 |
| src/lib/lead-interaction-memory.ts | formatMessageLine | function | 652-657 | no |  | 2 | src/lib/lead-interaction-memory.ts:434, src/lib/lead-interaction-memory.ts:443 |
| src/lib/lead-interaction-memory.ts | formatOutboundLine | function | 659-666 | no |  | 1 | src/lib/lead-interaction-memory.ts:452 |
| src/lib/lead-interaction-memory.ts | formatCallLine | function | 668-677 | no |  | 1 | src/lib/lead-interaction-memory.ts:461 |
| src/lib/lead-interaction-memory.ts | formatBookingLine | function | 679-687 | no |  | 1 | src/lib/lead-interaction-memory.ts:470 |
| src/lib/lead-interaction-memory.ts | asRecord | function | 689-693 | no |  | 2 | src/lib/lead-interaction-memory.ts:497, src/lib/lead-interaction-memory.ts:525 |
| src/lib/lead-interaction-memory.ts | readString | function | 695-698 | no |  | 7 | src/lib/lead-interaction-memory.ts:505, src/lib/lead-interaction-memory.ts:506, src/lib/lead-interaction-memory.ts:507, src/lib/lead-interaction-memory.ts:508, src/lib/lead-interaction-memory.ts:509, src/lib/lead-interaction-memory.ts:535, ... 1 more |
| src/lib/lead-interaction-memory.ts | clampLimit | function | 700-706 | no |  | 6 | src/lib/lead-interaction-memory.ts:129, src/lib/lead-interaction-memory.ts:130, src/lib/lead-interaction-memory.ts:131, src/lib/lead-interaction-memory.ts:132, src/lib/lead-interaction-memory.ts:133, src/lib/lead-interaction-memory.ts:134 |
| src/lib/lead-interaction-memory.ts | truncate | function | 708-714 | no |  | 5 | src/lib/lead-interaction-memory.ts:502, src/lib/lead-interaction-memory.ts:531, src/lib/lead-interaction-memory.ts:559, src/lib/lead-interaction-memory.ts:561, src/lib/lead-interaction-memory.ts:611 |
| src/lib/lead-memory-dashboard-view.ts | LeadMemoryDashboardView | type | 19-63 | yes |  | 6 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:136, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:98, src/components/memory/lead-memory-panel.tsx:18, src/components/memory/lead-memory-panel.tsx:31, src/lib/lead-memory-dashboard-view.ts:69, src/lib/lead-memory-dashboard-view.ts:167 |
| src/lib/lead-memory-dashboard-view.ts | getLeadMemoryDashboardView | function | 65-161 | yes |  | 4 | src/app/api/conversations/[id]/route.ts:242, src/app/api/leads/[id]/memory/rebuild/route.ts:94, src/app/api/leads/[id]/memory/rebuild/route.ts:135, src/app/api/leads/[id]/route.ts:82 |
| src/lib/lead-memory-dashboard-view.ts | deriveRefreshState | function | 163-181 | no |  | 1 | src/lib/lead-memory-dashboard-view.ts:113 |
| src/lib/lead-memory-dashboard-view.ts | findLatestActivityAt | function | 183-205 | no |  | 1 | src/lib/lead-memory-dashboard-view.ts:102 |
| src/lib/lead-memory-dashboard-view.ts | flattenKnownPreferences | function | 207-221 | no |  | 1 | src/lib/lead-memory-dashboard-view.ts:138 |
| src/lib/lead-memory-dashboard-view.ts | formatPreferenceValue | function | 223-244 | no |  | 2 | src/lib/lead-memory-dashboard-view.ts:214, src/lib/lead-memory-dashboard-view.ts:232 |
| src/lib/lead-memory-health.ts | MEMORY_REFRESH_FAILED_SOURCE | variable | 1-1 | yes |  | 3 | src/lib/automation/memory.ts:351, src/lib/lead-memory-dashboard-view.ts:187, src/lib/lead-memory-health.ts:6 |
| src/lib/lead-memory-health.ts | MEMORY_REBUILD_SOURCE | variable | 2-2 | yes |  | 2 | src/app/api/leads/[id]/memory/rebuild/route.ts:71, src/lib/lead-memory-dashboard-view.ts:185 |
| src/lib/lead-memory-health.ts | MEMORY_REBUILD_FAILED_SOURCE | variable | 3-3 | yes |  | 3 | src/app/api/leads/[id]/memory/rebuild/route.ts:112, src/lib/lead-memory-dashboard-view.ts:186, src/lib/lead-memory-health.ts:7 |
| src/lib/lead-memory-health.ts | MEMORY_FAILURE_SOURCES | variable | 5-8 | yes |  | 3 | src/app/api/dashboard/route.ts:101, src/app/api/dashboard/route.ts:109, src/lib/lead-memory-dashboard-view.ts:87 |
| src/lib/lead-memory-health.ts | LeadMemoryRefreshMode | type | 10-10 | yes |  | 13 | src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:159, src/app/(dashboard)/dashboard/conversations/[id]/page.tsx:484, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:137, src/app/(dashboard)/dashboard/leads/[id]/page.tsx:367, src/components/memory/lead-memory-panel.tsx:33, src/components/memory/lead-memory-panel.tsx:34, ... 7 more |
| src/lib/lead-memory-health.ts | normalizeLeadMemoryRefreshMode | function | 12-16 | yes |  | 1 | src/app/api/leads/[id]/memory/rebuild/route.ts:35 |
| src/lib/lead-memory-health.ts | formatMemoryError | function | 18-20 | yes |  | 2 | src/app/api/leads/[id]/memory/rebuild/route.ts:106, src/lib/automation/memory.ts:345 |
| src/lib/lead-memory-health.ts | truncateMemoryEventText | function | 22-27 | yes |  | 2 | src/app/api/leads/[id]/memory/rebuild/route.ts:106, src/lib/automation/memory.ts:345 |
| src/lib/leads/intake.ts | LEAD_STATUSES | variable | 13-22 | no |  | 1 | src/lib/leads/intake.ts:427 |
| src/lib/leads/intake.ts | LeadIntakeAccess | type | 24-28 | yes |  | 1 | src/lib/leads/intake.ts:30 |
| src/lib/leads/intake.ts | LeadIntakeInput | type | 30-56 | yes |  | 1 | src/lib/leads/intake.ts:66 |
| src/lib/leads/intake.ts | LeadIntakeResult | type | 58-63 | yes |  | 3 | src/lib/leads/intake.ts:67, src/lib/leads/intake.ts:454, src/lib/leads/intake.ts:459 |
| src/lib/leads/intake.ts | ingestWorkspaceLead | function | 65-282 | yes |  | 2 | src/app/api/leads/export/route.ts:164, src/app/api/leads/route.ts:119 |
| src/lib/leads/intake.ts | sendInitialTemplate | function | 284-360 | no |  | 1 | src/lib/leads/intake.ts:196 |
| src/lib/leads/intake.ts | buildLeadIntakeMetadata | function | 362-392 | no |  | 1 | src/lib/leads/intake.ts:87 |
| src/lib/leads/intake.ts | normalizeLeadPhone | function | 394-400 | yes |  | 2 | src/app/api/leads/export/route.ts:146, src/lib/leads/intake.ts:68 |
| src/lib/leads/intake.ts | normalizeTags | function | 402-412 | yes |  | 2 | src/lib/leads/intake.ts:106, src/lib/leads/intake.ts:121 |
| src/lib/leads/intake.ts | normalizeMetadata | function | 414-419 | yes |  | 4 | src/lib/leads/intake.ts:370, src/lib/leads/intake.ts:371, src/lib/leads/intake.ts:372, src/lib/leads/intake.ts:384 |
| src/lib/leads/intake.ts | readString | function | 421-423 | yes |  | 29 | src/app/api/leads/export/route.ts:131, src/app/api/leads/export/route.ts:132, src/app/api/leads/export/route.ts:134, src/app/api/leads/route.ts:83, src/app/api/leads/route.ts:85, src/app/api/leads/route.ts:92, ... 23 more |
| src/lib/leads/intake.ts | normalizeLeadStatus | function | 425-430 | no |  | 2 | src/lib/leads/intake.ts:108, src/lib/leads/intake.ts:114 |
| src/lib/leads/intake.ts | normalizeLeadScore | function | 432-444 | no |  | 1 | src/lib/leads/intake.ts:115 |
| src/lib/leads/intake.ts | LeadIntakeValidationError | class | 446-451 | yes |  | 4 | src/app/api/leads/export/route.ts:193, src/app/api/leads/route.ts:154, src/lib/leads/intake.ts:70, src/lib/leads/intake.ts:190 |
| src/lib/leads/intake.ts | LeadInitialWhatsAppError | class | 453-467 | yes |  | 3 | src/app/api/leads/export/route.ts:196, src/app/api/leads/route.ts:158, src/lib/leads/intake.ts:237 |
| src/lib/logging.ts | LogLevel | type | 5-5 | no |  | 5 | src/lib/logging.ts:17, src/lib/logging.ts:36, src/lib/logging.ts:47, src/lib/logging.ts:185, src/lib/logging.ts:201 |
| src/lib/logging.ts | JsonValue | type | 7-13 | no |  | 6 | src/lib/logging.ts:12, src/lib/logging.ts:13, src/lib/logging.ts:103, src/lib/logging.ts:157, src/lib/logging.ts:160, src/lib/logging.ts:178 |
| src/lib/logging.ts | LogContext | type | 15-15 | no |  | 13 | src/lib/logging.ts:175, src/lib/logging.ts:187, src/lib/logging.ts:188, src/lib/logging.ts:201, src/lib/logging.ts:222, src/lib/logging.ts:224, ... 7 more |
| src/lib/logging.ts | LEVEL_PRIORITY | variable | 17-22 | no |  | 1 | src/lib/logging.ts:48 |
| src/lib/logging.ts | SENSITIVE_KEYS | variable | 24-34 | no |  | 1 | src/lib/logging.ts:61 |
| src/lib/logging.ts | resolveLogLevel | function | 36-43 | no |  | 1 | src/lib/logging.ts:45 |
| src/lib/logging.ts | ACTIVE_LEVEL | variable | 45-45 | no |  | 1 | src/lib/logging.ts:48 |
| src/lib/logging.ts | shouldLog | function | 47-49 | no |  | 1 | src/lib/logging.ts:202 |
| src/lib/logging.ts | truncateString | function | 51-57 | no |  | 1 | src/lib/logging.ts:142 |
| src/lib/logging.ts | isSensitiveKey | function | 59-64 | no |  | 1 | src/lib/logging.ts:129 |
| src/lib/logging.ts | maskPhone | function | 66-72 | no |  | 1 | src/lib/logging.ts:135 |
| src/lib/logging.ts | maskEmail | function | 74-86 | no |  | 1 | src/lib/logging.ts:139 |
| src/lib/logging.ts | serializeError | function | 88-97 | no |  | 1 | src/lib/logging.ts:117 |
| src/lib/logging.ts | sanitizeValue | function | 99-173 | no |  | 4 | src/lib/logging.ts:117, src/lib/logging.ts:152, src/lib/logging.ts:164, src/lib/logging.ts:176 |
| src/lib/logging.ts | sanitizeObject | function | 175-182 | no |  | 2 | src/lib/logging.ts:194, src/lib/logging.ts:195 |
| src/lib/logging.ts | buildPayload | function | 184-199 | no |  | 1 | src/lib/logging.ts:206 |
| src/lib/logging.ts | emit | function | 201-216 | no |  | 7 | src/lib/logging.ts:228, src/lib/logging.ts:231, src/lib/logging.ts:234, src/lib/logging.ts:237, src/lib/logging.ts:244, src/lib/logging.ts:248, ... 1 more |
| src/lib/logging.ts | createCorrelationId | function | 218-220 | yes |  | 9 | src/app/api/cron/sequences/route.ts:45, src/app/api/cron/sequences/route.ts:789, src/app/api/knowledge-base/upload/route.ts:40, src/app/api/webhooks/bolna/route.ts:76, src/app/api/webhooks/vapi/route.ts:84, src/app/api/webhooks/whatsapp/route.ts:275, ... 3 more |
| src/lib/logging.ts | createLogger | function | 222-265 | yes |  | 55 | src/app/api/conversations/[id]/route.ts:20, src/app/api/conversations/route.ts:7, src/app/api/cron/sequences/route.ts:46, src/app/api/cron/sequences/route.ts:790, src/app/api/dashboard/activity/route.ts:11, src/app/api/integrations/ai/test/route.ts:23, ... 49 more |
| src/lib/mock-mode.ts | isMockValue | function | 1-17 | yes |  | 2 | src/lib/mock-mode.ts:24, src/lib/test-simulator/whatsapp.ts:41 |
| src/lib/mock-mode.ts | isNonProduction | function | 19-21 | yes |  | 6 | src/lib/ai/runtime-config.ts:192, src/lib/ai/runtime-config.ts:200, src/lib/ai/runtime-config.ts:222, src/lib/ai/runtime-config.ts:230, src/lib/ai/runtime-config.ts:412, src/lib/mock-mode.ts:24 |
| src/lib/mock-mode.ts | shouldUseMockService | function | 23-25 | yes |  | 9 | src/lib/ai/chat-agent.ts:51, src/lib/ai/llm.ts:52, src/lib/ai/llm.ts:55, src/lib/calendar.ts:334, src/lib/crm.ts:323, src/lib/vapi.ts:158, ... 3 more |
| src/lib/notifications.ts | NotificationType | type | 4-14 | yes |  | 3 | src/lib/notifications.ts:29, src/lib/notifications.ts:48, src/lib/notifications.ts:78 |
| src/lib/notifications.ts | sendNotification | function | 20-65 | yes |  | 1 | src/lib/notifications.ts:91 |
| src/lib/notifications.ts | notifyWorkspaceMembers | function | 70-101 | yes |  | 0 |  |
| src/lib/permissions.ts | ROLE_LEVEL | variable | 5-9 | no |  | 1 | src/lib/permissions.ts:16 |
| src/lib/permissions.ts | hasWorkspaceRole | function | 11-17 | yes |  | 3 | src/app/api/integrations/github/device/poll/route.ts:110, src/lib/permissions.ts:28, src/lib/test-simulator/auth.ts:96 |
| src/lib/permissions.ts | getWorkspaceMembershipWithRole | function | 19-33 | yes |  | 48 | src/app/api/agents/[agentId]/route.ts:20, src/app/api/ai-traces/[traceId]/route.ts:17, src/app/api/ai-traces/route.ts:13, src/app/api/api-keys/route.ts:17, src/app/api/api-keys/route.ts:52, src/app/api/api-keys/route.ts:127, ... 42 more |
| src/lib/prisma-errors.ts | isPrismaKnownRequestError | function | 3-7 | yes |  | 3 | src/lib/conversations.ts:38, src/lib/prisma-errors.ts:13, src/lib/prisma-errors.ts:49 |
| src/lib/prisma-errors.ts | isMissingTableError | function | 9-32 | yes |  | 12 | src/app/api/assets/public/[token]/route.ts:25, src/app/api/assets/route.ts:36, src/app/api/assets/route.ts:118, src/lib/ai/context.ts:365, src/lib/ai/context.ts:414, src/lib/automation/memory.ts:112, ... 6 more |
| src/lib/prisma-errors.ts | isMissingColumnError | function | 34-71 | yes |  | 4 | src/lib/ai/rag.ts:365, src/lib/business-assets.ts:644, src/lib/services/knowledge.ts:94, src/lib/settings-readiness.ts:320 |
| src/lib/production-schema-repair.ts | logger | variable | 4-4 | no |  | 1 | src/lib/production-schema-repair.ts:83 |
| src/lib/production-schema-repair.ts | whatsappTokenRenewalSchemaPromise | variable | 6-6 | no |  | 4 | src/lib/production-schema-repair.ts:79, src/lib/production-schema-repair.ts:80, src/lib/production-schema-repair.ts:82, src/lib/production-schema-repair.ts:89 |
| src/lib/production-schema-repair.ts | addConstraintIfMissing | function | 8-27 | no |  | 2 | src/lib/production-schema-repair.ts:65, src/lib/production-schema-repair.ts:71 |
| src/lib/production-schema-repair.ts | repairWhatsAppTokenRenewalSchema | function | 29-76 | no |  | 1 | src/lib/production-schema-repair.ts:80 |
| src/lib/production-schema-repair.ts | ensureWhatsAppTokenRenewalSchema | function | 78-90 | yes |  | 2 | src/app/api/settings/route.ts:121, src/app/api/webhooks/whatsapp/route.ts:325 |
| src/lib/prompt-config.ts | SelectOption | type | 9-12 | yes |  | 9 | src/app/(dashboard)/dashboard/settings/page.tsx:255, src/app/(dashboard)/dashboard/settings/page.tsx:2979, src/app/(dashboard)/dashboard/settings/page.tsx:3222, src/app/(dashboard)/dashboard/settings/page.tsx:3261, src/app/(dashboard)/dashboard/settings/page.tsx:3262, src/app/(dashboard)/dashboard/settings/page.tsx:3277, ... 3 more |
| src/lib/prompt-config.ts | WORKSPACE_TIMEZONE_OPTIONS | variable | 14-27 | yes |  | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:1532 |
| src/lib/prompt-config.ts | AI_PROVIDER_OPTIONS | variable | 29-36 | yes |  | 1 | src/app/(dashboard)/dashboard/settings/page.tsx:2147 |
| src/lib/prompt-config.ts | WHATSAPP_PROMPT_VARIABLE_GROUPS | variable | 38-127 | yes |  | 2 | src/app/(dashboard)/dashboard/settings/page.tsx:2382, src/app/(dashboard)/dashboard/settings/page.tsx:2410 |
| src/lib/prompt-template.ts | buildWorkspacePromptTemplateValues | function | 3-29 | yes |  | 1 | src/lib/ai/prompting.ts:72 |
| src/lib/prompt-template.ts | renderPromptTemplate | function | 31-39 | yes |  | 9 | src/app/api/prompt-preview/route.ts:177, src/app/api/prompt-preview/route.ts:179, src/app/api/prompt-preview/route.ts:184, src/app/api/prompt-preview/route.ts:189, src/lib/agent-transparency.ts:526, src/lib/agent-transparency.ts:537, ... 3 more |
| src/lib/prompt-template.ts | formatDateTime | function | 41-52 | no |  | 1 | src/lib/prompt-template.ts:27 |
| src/lib/prompt-template.ts | formatDate | function | 54-61 | no |  | 1 | src/lib/prompt-template.ts:26 |
| src/lib/rate-limit.ts | RateLimitConfig | interface | 3-6 | yes |  | 2 | src/lib/rate-limit.ts:60, src/lib/request-security.ts:12 |
| src/lib/rate-limit.ts | RATE_LIMITS | variable | 8-13 | yes |  | 10 | src/app/api/auth/resend-verification/route.ts:10, src/app/api/auth/verify-email/route.ts:13, src/app/api/knowledge-base/upload/route.ts:52, src/app/api/vapi/tools/finalize-call/route.ts:26, src/app/api/webhooks/bolna/route.ts:71, src/app/api/webhooks/vapi/route.ts:80, ... 4 more |
| src/lib/rate-limit.ts | RateLimitResult | interface | 15-19 | yes |  | 1 | src/lib/rate-limit.ts:61 |
| src/lib/rate-limit.ts | THROTTLE_SCOPE | variable | 21-24 | no |  | 3 | src/lib/rate-limit.ts:55, src/lib/rate-limit.ts:171, src/lib/rate-limit.ts:177 |
| src/lib/rate-limit.ts | LOGIN_LOCKOUT | variable | 26-29 | no |  | 8 | src/lib/rate-limit.ts:23, src/lib/rate-limit.ts:156, src/lib/rate-limit.ts:163, src/lib/rate-limit.ts:164, src/lib/rate-limit.ts:171, src/lib/rate-limit.ts:171, ... 2 more |
| src/lib/rate-limit.ts | lastCleanupAt | variable | 31-31 | no |  | 2 | src/lib/rate-limit.ts:35, src/lib/rate-limit.ts:36 |
| src/lib/rate-limit.ts | maybeCleanupSecurityThrottle | function | 33-51 | no |  | 3 | src/lib/rate-limit.ts:62, src/lib/rate-limit.ts:125, src/lib/rate-limit.ts:152 |
| src/lib/rate-limit.ts | getRateLimitScope | function | 53-56 | no |  | 1 | src/lib/rate-limit.ts:66 |
| src/lib/rate-limit.ts | checkRateLimit | function | 58-115 | yes |  | 3 | src/app/api/auth/resend-verification/route.ts:10, src/app/api/knowledge-base/upload/route.ts:52, src/lib/request-security.ts:14 |
| src/lib/rate-limit.ts | getRateLimitKey | function | 117-120 | yes |  | 3 | src/app/api/auth/resend-verification/route.ts:10, src/app/api/knowledge-base/upload/route.ts:52, src/lib/request-security.ts:15 |
| src/lib/rate-limit.ts | checkLoginLockout | function | 122-149 | yes |  | 1 | src/lib/auth.ts:48 |
| src/lib/rate-limit.ts | recordFailedLogin | function | 151-183 | yes |  | 4 | src/lib/auth.ts:71, src/lib/auth.ts:92, src/lib/auth.ts:102, src/lib/auth.ts:107 |
| src/lib/rate-limit.ts | clearLoginAttempts | function | 185-189 | yes |  | 2 | src/lib/auth.ts:60, src/lib/auth.ts:111 |
| src/lib/real-estate/lead-update.ts | RealEstateLeadUpdate | type | 17-29 | yes |  | 1 | src/lib/real-estate/lead-update.ts:99 |
| src/lib/real-estate/lead-update.ts | isRecord | function | 31-33 | no |  | 2 | src/lib/real-estate/lead-update.ts:43, src/lib/real-estate/lead-update.ts:67 |
| src/lib/real-estate/lead-update.ts | hasProfileFields | function | 35-37 | no |  | 2 | src/lib/real-estate/lead-update.ts:126, src/lib/real-estate/lead-update.ts:127 |
| src/lib/real-estate/lead-update.ts | mergeGenericExtractedInfo | function | 39-57 | no |  | 1 | src/lib/real-estate/lead-update.ts:100 |
| src/lib/real-estate/lead-update.ts | mergeStructuredQualificationInfo | function | 59-89 | no |  | 1 | src/lib/real-estate/lead-update.ts:114 |
| src/lib/real-estate/lead-update.ts | buildRealEstateLeadUpdate | function | 91-176 | yes |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:129 |
| src/lib/real-estate/next-action.ts | normalize | function | 7-9 | no |  | 2 | src/lib/real-estate/next-action.ts:26, src/lib/real-estate/next-action.ts:27 |
| src/lib/real-estate/next-action.ts | action | function | 11-17 | no |  | 13 | src/lib/real-estate/next-action.ts:16, src/lib/real-estate/next-action.ts:30, src/lib/real-estate/next-action.ts:38, src/lib/real-estate/next-action.ts:46, src/lib/real-estate/next-action.ts:54, src/lib/real-estate/next-action.ts:62, ... 7 more |
| src/lib/real-estate/next-action.ts | recommendRealEstateNextAction | function | 19-124 | yes |  | 2 | src/components/real-estate/lead-profile-summary.tsx:89, src/lib/real-estate/lead-update.ts:153 |
| src/lib/real-estate/profile.ts | MINIMUM_QUALIFICATION_FIELDS | variable | 14-21 | no |  | 1 | src/lib/real-estate/profile.ts:23 |
| src/lib/real-estate/profile.ts | MinimumQualificationField | type | 23-23 | no |  | 2 | src/lib/real-estate/profile.ts:180, src/lib/real-estate/profile.ts:181 |
| src/lib/real-estate/profile.ts | isRecord | function | 25-27 | no |  | 3 | src/lib/real-estate/profile.ts:86, src/lib/real-estate/profile.ts:152, src/lib/real-estate/profile.ts:165 |
| src/lib/real-estate/profile.ts | cleanString | function | 29-31 | no |  | 3 | src/lib/real-estate/profile.ts:61, src/lib/real-estate/profile.ts:73, src/lib/real-estate/profile.ts:122 |
| src/lib/real-estate/profile.ts | cleanNumber | function | 33-42 | no |  | 3 | src/lib/real-estate/profile.ts:45, src/lib/real-estate/profile.ts:128, src/lib/real-estate/profile.ts:129 |
| src/lib/real-estate/profile.ts | cleanScore | function | 44-51 | no |  | 2 | src/lib/real-estate/profile.ts:130, src/lib/real-estate/profile.ts:131 |
| src/lib/real-estate/profile.ts | cleanStringList | function | 53-67 | no |  | 3 | src/lib/real-estate/profile.ts:138, src/lib/real-estate/profile.ts:139, src/lib/real-estate/profile.ts:140 |
| src/lib/real-estate/profile.ts | cleanEnum | function | 69-81 | no |  | 4 | src/lib/real-estate/profile.ts:91, src/lib/real-estate/profile.ts:92, src/lib/real-estate/profile.ts:93, src/lib/real-estate/profile.ts:94 |
| src/lib/real-estate/profile.ts | normalizeRealEstateProfile | function | 83-147 | yes |  | 6 | src/lib/real-estate/lead-update.ts:108, src/lib/real-estate/lead-update.ts:118, src/lib/real-estate/lead-update.ts:142, src/lib/real-estate/lead-update.ts:160, src/lib/real-estate/profile.ts:156, src/lib/real-estate/profile.ts:167 |
| src/lib/real-estate/profile.ts | getRealEstateProfile | function | 149-159 | yes |  | 3 | src/components/real-estate/lead-profile-summary.tsx:87, src/lib/real-estate/lead-update.ts:104, src/lib/real-estate/profile.ts:166 |
| src/lib/real-estate/profile.ts | mergeRealEstateProfile | function | 161-176 | yes |  | 2 | src/lib/leads/intake.ts:388, src/lib/real-estate/lead-update.ts:168 |
| src/lib/real-estate/profile.ts | getRealEstateMissingFields | function | 178-208 | yes |  | 3 | src/components/real-estate/lead-profile-summary.tsx:90, src/lib/real-estate/next-action.ts:69, src/lib/real-estate/profile.ts:213 |
| src/lib/real-estate/profile.ts | hasMinimumRealEstateQualification | function | 210-214 | yes |  | 0 |  |
| src/lib/real-estate/qualification-contract.ts | REAL_ESTATE_QUALIFICATION_METADATA_KEY | variable | 3-4 | yes |  | 4 | src/app/api/consultants/me/route.ts:75, src/app/api/consultants/me/route.ts:76, src/lib/real-estate/lead-update.ts:84, src/lib/services/lead-routing.ts:1168 |
| src/lib/real-estate/qualification-contract.ts | REAL_ESTATE_DATA_POINT_KEYS | variable | 6-13 | yes |  | 8 | src/app/api/consultants/me/route.ts:63, src/app/api/consultants/me/route.ts:79, src/lib/real-estate/qualification-contract.ts:29, src/lib/real-estate/qualification-contract.ts:117, src/lib/real-estate/qualification-contract.ts:143, src/lib/real-estate/qualification-contract.ts:277, ... 2 more |
| src/lib/real-estate/qualification-contract.ts | REAL_ESTATE_INTENTS | variable | 15-26 | yes |  | 2 | src/lib/real-estate/qualification-contract.ts:32, src/lib/real-estate/qualification-contract.ts:155 |
| src/lib/real-estate/qualification-contract.ts | RealEstateDataPointKey | type | 28-29 | yes |  | 25 | src/app/api/consultants/me/route.ts:58, src/app/api/consultants/me/route.ts:68, src/app/api/consultants/me/route.ts:84, src/lib/ai/priya-contract.ts:177, src/lib/ai/priya-contract.ts:186, src/lib/ai/qualify.ts:37, ... 19 more |
| src/lib/real-estate/qualification-contract.ts | RealEstateQualificationIntent | type | 31-32 | yes |  | 4 | src/lib/ai/qualify.ts:34, src/lib/real-estate/qualification-contract.ts:41, src/lib/real-estate/qualification-contract.ts:151, src/lib/real-estate/qualification-contract.ts:157 |
| src/lib/real-estate/qualification-contract.ts | RealEstateQualificationDataPoints | type | 34-37 | yes |  | 10 | src/lib/ai/qualify.ts:36, src/lib/real-estate/qualification-contract.ts:43, src/lib/real-estate/qualification-contract.ts:114, src/lib/real-estate/qualification-contract.ts:115, src/lib/real-estate/qualification-contract.ts:120, src/lib/real-estate/qualification-contract.ts:125, ... 4 more |
| src/lib/real-estate/qualification-contract.ts | StructuredQualificationFields | type | 39-48 | yes |  | 1 | src/lib/real-estate/qualification-contract.ts:67 |
| src/lib/real-estate/qualification-contract.ts | StructuredQualificationInput | type | 50-63 | no |  | 2 | src/lib/real-estate/qualification-contract.ts:66, src/lib/real-estate/qualification-contract.ts:261 |
| src/lib/real-estate/qualification-contract.ts | buildStructuredQualificationFields | function | 65-110 | yes |  | 5 | src/lib/ai/priya-contract.ts:191, src/lib/ai/qualify.ts:163, src/lib/ai/qualify.ts:292, src/lib/real-estate/lead-update.ts:72, src/lib/services/whatsapp-agent.ts:1048 |
| src/lib/real-estate/qualification-contract.ts | normalizeRealEstateDataPoints | function | 112-121 | yes |  | 2 | src/lib/real-estate/qualification-contract.ts:68, src/lib/real-estate/qualification-contract.ts:126 |
| src/lib/real-estate/qualification-contract.ts | buildRealEstateDataPointsFromProfile | function | 123-138 | yes |  | 1 | src/lib/real-estate/qualification-contract.ts:70 |
| src/lib/real-estate/qualification-contract.ts | getMissingRealEstateDataPoints | function | 140-144 | yes |  | 1 | src/lib/real-estate/qualification-contract.ts:74 |
| src/lib/real-estate/qualification-contract.ts | normalizeRealEstateIntent | function | 146-196 | yes |  | 1 | src/lib/real-estate/qualification-contract.ts:77 |
| src/lib/real-estate/qualification-contract.ts | profilePatchFromStructuredDataPoints | function | 198-258 | yes |  | 1 | src/lib/real-estate/lead-update.ts:106 |
| src/lib/real-estate/qualification-contract.ts | dataPointsFromExtractedInfo | function | 260-267 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:69 |
| src/lib/real-estate/qualification-contract.ts | normalizeDataPointKeys | function | 269-283 | no |  | 2 | src/lib/real-estate/qualification-contract.ts:72, src/lib/real-estate/qualification-contract.ts:76 |
| src/lib/real-estate/qualification-contract.ts | shouldTriggerCallAfterNoReply | function | 285-294 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:104 |
| src/lib/real-estate/qualification-contract.ts | buildDefaultConsultantNextBestAction | function | 296-311 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:85 |
| src/lib/real-estate/qualification-contract.ts | buildDefaultSummary | function | 313-323 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:96 |
| src/lib/real-estate/qualification-contract.ts | formatBudgetDataPoint | function | 325-337 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:127 |
| src/lib/real-estate/qualification-contract.ts | parseBudgetDataPoint | function | 339-365 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:202 |
| src/lib/real-estate/qualification-contract.ts | detectBudgetMultiplier | function | 367-375 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:345 |
| src/lib/real-estate/qualification-contract.ts | normalizeTimeline | function | 377-395 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:213 |
| src/lib/real-estate/qualification-contract.ts | splitListDataPoint | function | 397-406 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:218 |
| src/lib/real-estate/qualification-contract.ts | normalizeFinancingValue | function | 408-420 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:254 |
| src/lib/real-estate/qualification-contract.ts | readCleanString | function | 422-424 | no |  | 10 | src/lib/real-estate/qualification-contract.ts:84, src/lib/real-estate/qualification-contract.ts:95, src/lib/real-estate/qualification-contract.ts:118, src/lib/real-estate/qualification-contract.ts:152, src/lib/real-estate/qualification-contract.ts:223, src/lib/real-estate/qualification-contract.ts:232, ... 4 more |
| src/lib/real-estate/qualification-contract.ts | isRecord | function | 426-428 | no |  | 1 | src/lib/real-estate/qualification-contract.ts:116 |
| src/lib/real-estate/scoring.ts | hasText | function | 6-8 | no |  | 2 | src/lib/real-estate/scoring.ts:19, src/lib/real-estate/scoring.ts:29 |
| src/lib/real-estate/scoring.ts | hasKnownBudget | function | 10-12 | no |  | 1 | src/lib/real-estate/scoring.ts:67 |
| src/lib/real-estate/scoring.ts | hasKnownLocation | function | 14-16 | no |  | 1 | src/lib/real-estate/scoring.ts:72 |
| src/lib/real-estate/scoring.ts | hasKnownPropertyNeed | function | 18-20 | no |  | 1 | src/lib/real-estate/scoring.ts:77 |
| src/lib/real-estate/scoring.ts | hasNearTermTimeline | function | 22-24 | no |  | 1 | src/lib/real-estate/scoring.ts:82 |
| src/lib/real-estate/scoring.ts | hasSiteVisitOrCallInterest | function | 26-31 | no |  | 1 | src/lib/real-estate/scoring.ts:87 |
| src/lib/real-estate/scoring.ts | hasReadyFinancing | function | 33-36 | no |  | 1 | src/lib/real-estate/scoring.ts:92 |
| src/lib/real-estate/scoring.ts | scoreBand | function | 38-43 | no |  | 1 | src/lib/real-estate/scoring.ts:117 |
| src/lib/real-estate/scoring.ts | clampScore | function | 45-47 | no |  | 1 | src/lib/real-estate/scoring.ts:112 |
| src/lib/real-estate/scoring.ts | calculateRealEstateLeadScore | function | 49-119 | yes |  | 1 | src/lib/real-estate/lead-update.ts:146 |
| src/lib/real-estate/sequence-templates.ts | RealEstateSequenceTemplateKey | type | 3-9 | yes |  | 3 | src/app/(dashboard)/dashboard/sequences/page.tsx:61, src/lib/real-estate/sequence-templates.ts:12, src/lib/real-estate/sequence-templates.ts:303 |
| src/lib/real-estate/sequence-templates.ts | RealEstateSequenceTemplate | type | 11-21 | yes |  | 3 | src/lib/real-estate/sequence-templates.ts:33, src/lib/real-estate/sequence-templates.ts:51, src/lib/real-estate/sequence-templates.ts:304 |
| src/lib/real-estate/sequence-templates.ts | edge | function | 23-31 | no |  | 17 | src/lib/real-estate/sequence-templates.ts:97, src/lib/real-estate/sequence-templates.ts:98, src/lib/real-estate/sequence-templates.ts:99, src/lib/real-estate/sequence-templates.ts:100, src/lib/real-estate/sequence-templates.ts:164, src/lib/real-estate/sequence-templates.ts:165, ... 11 more |
| src/lib/real-estate/sequence-templates.ts | BLANK_SEQUENCE_TEMPLATE | variable | 33-49 | yes |  | 2 | src/lib/real-estate/sequence-templates.ts:298, src/lib/real-estate/sequence-templates.ts:307 |
| src/lib/real-estate/sequence-templates.ts | REAL_ESTATE_SEQUENCE_TEMPLATES | variable | 51-295 | yes |  | 1 | src/lib/real-estate/sequence-templates.ts:299 |
| src/lib/real-estate/sequence-templates.ts | SEQUENCE_CREATE_TEMPLATES | variable | 297-300 | yes |  | 2 | src/app/(dashboard)/dashboard/sequences/page.tsx:245, src/lib/real-estate/sequence-templates.ts:306 |
| src/lib/real-estate/sequence-templates.ts | getSequenceCreateTemplate | function | 302-309 | yes |  | 2 | src/app/(dashboard)/dashboard/sequences/page.tsx:117, src/app/(dashboard)/dashboard/sequences/page.tsx:235 |
| src/lib/real-estate/signals.ts | REAL_ESTATE_TERMS | variable | 1-22 | no |  | 1 | src/lib/real-estate/signals.ts:43 |
| src/lib/real-estate/signals.ts | COMMERCIAL_QUESTION_TERMS | variable | 24-39 | no |  | 1 | src/lib/real-estate/signals.ts:48 |
| src/lib/real-estate/signals.ts | hasRealEstateIntent | function | 41-44 | yes |  | 1 | src/lib/real-estate/lead-update.ts:128 |
| src/lib/real-estate/signals.ts | askedRealEstatePriceOrAssetQuestion | function | 46-49 | yes |  | 1 | src/lib/real-estate/lead-update.ts:149 |
| src/lib/real-estate/types.ts | REAL_ESTATE_PROFILE_METADATA_KEY | variable | 1-1 | yes |  | 2 | src/lib/real-estate/profile.ts:157, src/lib/real-estate/profile.ts:174 |
| src/lib/real-estate/types.ts | LEAD_SOURCE_METADATA_KEY | variable | 2-2 | yes |  | 0 |  |
| src/lib/real-estate/types.ts | REAL_ESTATE_LEAD_TYPES | variable | 4-11 | yes |  | 2 | src/lib/real-estate/profile.ts:91, src/lib/real-estate/types.ts:40 |
| src/lib/real-estate/types.ts | REAL_ESTATE_PURPOSES | variable | 13-21 | yes |  | 2 | src/lib/real-estate/profile.ts:92, src/lib/real-estate/types.ts:41 |
| src/lib/real-estate/types.ts | REAL_ESTATE_TIMELINES | variable | 23-31 | yes |  | 2 | src/lib/real-estate/profile.ts:93, src/lib/real-estate/types.ts:42 |
| src/lib/real-estate/types.ts | REAL_ESTATE_SITE_VISIT_INTEREST | variable | 33-38 | yes |  | 2 | src/lib/real-estate/profile.ts:96, src/lib/real-estate/types.ts:44 |
| src/lib/real-estate/types.ts | RealEstateLeadType | type | 40-40 | yes |  | 2 | src/lib/real-estate/profile.ts:99, src/lib/real-estate/types.ts:47 |
| src/lib/real-estate/types.ts | RealEstatePurpose | type | 41-41 | yes |  | 2 | src/lib/real-estate/profile.ts:100, src/lib/real-estate/types.ts:48 |
| src/lib/real-estate/types.ts | RealEstateTimeline | type | 42-42 | yes |  | 3 | src/lib/real-estate/profile.ts:101, src/lib/real-estate/qualification-contract.ts:377, src/lib/real-estate/types.ts:56 |
| src/lib/real-estate/types.ts | RealEstateSiteVisitInterest | type | 43-44 | yes |  | 2 | src/lib/real-estate/profile.ts:104, src/lib/real-estate/types.ts:59 |
| src/lib/real-estate/types.ts | RealEstateLeadProfile | type | 46-69 | yes |  | 26 | src/components/real-estate/lead-profile-summary.tsx:22, src/components/real-estate/lead-profile-summary.tsx:50, src/components/real-estate/lead-profile-summary.tsx:75, src/lib/ai/qualify.ts:43, src/lib/real-estate/lead-update.ts:21, src/lib/real-estate/lead-update.ts:35, ... 20 more |
| src/lib/real-estate/types.ts | RealEstateLeadSource | type | 71-77 | yes |  | 0 |  |
| src/lib/real-estate/types.ts | RealEstateScoreBand | type | 79-79 | yes |  | 5 | src/components/real-estate/lead-profile-summary.tsx:26, src/components/real-estate/lead-profile-summary.tsx:33, src/lib/real-estate/lead-update.ts:22, src/lib/real-estate/scoring.ts:38, src/lib/real-estate/scoring.ts:54 |
| src/lib/real-estate/types.ts | RealEstateActionPriority | type | 80-80 | yes |  | 2 | src/lib/real-estate/next-action.ts:13, src/lib/real-estate/next-action.ts:25 |
| src/lib/real-estate/workspace-template.ts | realEstateWorkspaceBusinessProfile | variable | 6-32 | yes |  | 0 |  |
| src/lib/real-estate/workspace-template.ts | realEstateAgentArchitectureDefaults | variable | 34-67 | yes |  | 0 |  |
| src/lib/real-estate/workspace-template.ts | realEstateKnowledgeDocumentLabels | variable | 69-84 | yes |  | 0 |  |
| src/lib/real-estate/workspace-template.ts | realEstateAssetTags | variable | 86-99 | yes |  | 0 |  |
| src/lib/redaction.ts | SENSITIVE_TEXT_PATTERNS | variable | 1-11 | no |  | 1 | src/lib/redaction.ts:14 |
| src/lib/redaction.ts | redactSensitiveText | function | 13-18 | yes |  | 29 | src/app/api/dashboard/activity/route.ts:205, src/app/api/dashboard/activity/route.ts:224, src/app/api/dashboard/activity/route.ts:270, src/app/api/dashboard/activity/route.ts:577, src/lib/ai/chat-agent.ts:790, src/lib/ai/turn-trace.ts:162, ... 23 more |
| src/lib/request-security.ts | getRequestIp | function | 5-7 | yes |  | 1 | src/lib/request-security.ts:15 |
| src/lib/request-security.ts | enforceRateLimit | function | 9-37 | yes |  | 8 | src/app/api/auth/verify-email/route.ts:10, src/app/api/vapi/tools/finalize-call/route.ts:23, src/app/api/webhooks/bolna/route.ts:68, src/app/api/webhooks/vapi/route.ts:77, src/app/api/webhooks/whatsapp/route.ts:268, src/app/api/webhooks/whatsapp/route.ts:318, ... 2 more |
| src/lib/sequences/server-validation.ts | mergeValidation | function | 15-26 | no |  | 1 | src/lib/sequences/server-validation.ts:219 |
| src/lib/sequences/server-validation.ts | validateSequenceActivationForWorkspace | function | 28-220 | yes |  | 3 | src/app/api/sequences/[id]/route.ts:40, src/app/api/sequences/[id]/route.ts:111, src/app/api/sequences/route.ts:31 |
| src/lib/sequences/validation.ts | FLOW_NODE_TYPE_TO_DB | variable | 1-8 | yes |  | 4 | src/lib/sequences/validation.ts:19, src/lib/sequences/validation.ts:20, src/lib/sequences/validation.ts:101, src/lib/sequences/validation.ts:114 |
| src/lib/sequences/validation.ts | DB_NODE_TYPE_TO_FLOW | variable | 10-17 | yes |  | 2 | src/lib/sequences/validation.ts:105, src/lib/sequences/validation.ts:106 |
| src/lib/sequences/validation.ts | FlowNodeType | type | 19-19 | yes |  | 4 | src/lib/sequences/validation.ts:20, src/lib/sequences/validation.ts:24, src/lib/sequences/validation.ts:96, src/lib/sequences/validation.ts:102 |
| src/lib/sequences/validation.ts | SequenceNodeType | type | 20-20 | yes |  | 2 | src/lib/sequences/validation.ts:45, src/lib/sequences/validation.ts:112 |
| src/lib/sequences/validation.ts | SequenceFlowNode | type | 22-27 | yes |  | 5 | src/app/(dashboard)/dashboard/sequences/page.tsx:125, src/lib/sequences/validation.ts:72, src/lib/sequences/validation.ts:118, src/lib/sequences/validation.ts:136, src/lib/sequences/validation.ts:220 |
| src/lib/sequences/validation.ts | SequenceFlowEdge | type | 29-33 | yes |  | 2 | src/lib/sequences/validation.ts:73, src/lib/sequences/validation.ts:156 |
| src/lib/sequences/validation.ts | SequenceDefinitionInput | type | 35-41 | yes |  | 3 | src/lib/sequences/server-validation.ts:30, src/lib/sequences/validation.ts:129, src/lib/sequences/validation.ts:213 |
| src/lib/sequences/validation.ts | SequenceBuilderNode | type | 43-49 | yes |  | 1 | src/lib/sequences/validation.ts:119 |
| src/lib/sequences/validation.ts | SequenceValidationIssue | type | 51-56 | yes |  | 10 | src/lib/sequences/server-validation.ts:17, src/lib/sequences/server-validation.ts:18, src/lib/sequences/server-validation.ts:33, src/lib/sequences/server-validation.ts:34, src/lib/sequences/validation.ts:60, src/lib/sequences/validation.ts:61, ... 4 more |
| src/lib/sequences/validation.ts | SequenceValidationResult | type | 58-69 | yes |  | 6 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:164, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:169, src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:196, src/lib/sequences/server-validation.ts:16, src/lib/sequences/server-validation.ts:19, src/lib/sequences/validation.ts:214 |
| src/lib/sequences/validation.ts | NormalizedDefinition | type | 71-74 | no |  | 1 | src/lib/sequences/validation.ts:129 |
| src/lib/sequences/validation.ts | addIssue | function | 76-88 | no |  | 23 | src/lib/sequences/validation.ts:226, src/lib/sequences/validation.ts:238, src/lib/sequences/validation.ts:248, src/lib/sequences/validation.ts:258, src/lib/sequences/validation.ts:274, src/lib/sequences/validation.ts:278, ... 17 more |
| src/lib/sequences/validation.ts | asRecord | function | 90-94 | no |  | 6 | src/lib/sequences/validation.ts:123, src/lib/sequences/validation.ts:138, src/lib/sequences/validation.ts:147, src/lib/sequences/validation.ts:148, src/lib/sequences/validation.ts:158, src/lib/sequences/validation.ts:301 |
| src/lib/sequences/validation.ts | toFlowNodeType | function | 96-110 | yes |  | 2 | src/lib/sequences/validation.ts:113, src/lib/sequences/validation.ts:139 |
| src/lib/sequences/validation.ts | toDbNodeType | function | 112-115 | yes |  | 6 | src/lib/sequences/server-validation.ts:47, src/lib/sequences/server-validation.ts:50, src/lib/sequences/validation.ts:122, src/lib/sequences/validation.ts:270, src/lib/sequences/validation.ts:271, src/lib/sequences/validation.ts:300 |
| src/lib/sequences/validation.ts | buildSequenceNodesFromFlowNodes | function | 117-127 | yes |  | 2 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:348, src/app/(dashboard)/dashboard/sequences/page.tsx:124 |
| src/lib/sequences/validation.ts | normalizeDefinition | function | 129-176 | no |  | 1 | src/lib/sequences/validation.ts:215 |
| src/lib/sequences/validation.ts | isNonNegativeInteger | function | 178-180 | no |  | 2 | src/lib/sequences/validation.ts:368, src/lib/sequences/validation.ts:400 |
| src/lib/sequences/validation.ts | hasText | function | 182-184 | no |  | 5 | src/lib/sequences/validation.ts:379, src/lib/sequences/validation.ts:388, src/lib/sequences/validation.ts:409, src/lib/sequences/validation.ts:418, src/lib/sequences/validation.ts:427 |
| src/lib/sequences/validation.ts | hasCycle | function | 186-210 | no |  | 1 | src/lib/sequences/validation.ts:467 |
| src/lib/sequences/validation.ts | validateSequenceDefinition | function | 212-501 | yes |  | 5 | src/app/(dashboard)/dashboard/sequences/[id]/page.tsx:199, src/app/api/sequences/[id]/route.ts:107, src/app/api/sequences/route.ts:104, src/lib/sequences/server-validation.ts:32, src/lib/services/sequences.ts:122 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceCallOutcome | type | 14-21 | yes |  | 9 | src/lib/bolna-events.ts:175, src/lib/bolna-events.ts:191, src/lib/services/ai-call-outcome-policy.ts:98, src/lib/services/ai-call-outcome-policy.ts:383, src/lib/services/ai-call-outcome-policy.ts:474, src/lib/services/ai-call-outcome-policy.ts:490, ... 3 more |
| src/lib/services/ai-call-outcome-policy.ts | VoiceLeadStatus | type | 23-31 | yes |  | 5 | src/lib/services/ai-call-outcome-policy.ts:77, src/lib/services/ai-call-outcome-policy.ts:122, src/lib/services/ai-call-outcome-policy.ts:321, src/lib/services/ai-call-outcome-policy.ts:475, src/lib/services/ai-calling-tool-operations.ts:298 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceAutomationStatus | type | 33-37 | yes |  | 3 | src/lib/services/ai-call-outcome-policy.ts:78, src/lib/services/ai-call-outcome-policy.ts:123, src/lib/services/ai-call-outcome-policy.ts:460 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceCallStatusObservation | type | 39-45 | yes |  | 6 | src/lib/bolna-events.ts:149, src/lib/services/ai-call-outcome-policy.ts:97, src/lib/services/ai-call-outcome-policy.ts:120, src/lib/services/ai-call-outcome-policy.ts:642, src/lib/vapi-events.ts:283, src/lib/vapi-events.ts:301 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceOutcomeSource | type | 47-51 | yes |  | 1 | src/lib/services/ai-call-outcome-policy.ts:91 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceBookingDisposition | type | 53-56 | yes |  | 2 | src/lib/services/ai-call-outcome-policy.ts:67, src/lib/services/ai-call-outcome-policy.ts:703 |
| src/lib/services/ai-call-outcome-policy.ts | ConfirmedVoiceBooking | type | 58-63 | yes |  | 3 | src/lib/services/ai-call-outcome-policy.ts:68, src/lib/services/ai-call-outcome-policy.ts:614, src/lib/services/ai-call-outcome-policy.ts:702 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceLeadStateDecision | type | 65-79 | yes |  | 5 | src/lib/services/ai-call-outcome-policy.ts:121, src/lib/services/ai-call-outcome-policy.ts:124, src/lib/services/ai-call-outcome-policy.ts:387, src/lib/services/ai-call-outcome-policy.ts:491, src/lib/services/ai-call-outcome-policy.ts:666 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceBookingRequest | type | 81-88 | yes |  | 3 | src/lib/services/ai-call-outcome-policy.ts:107, src/lib/services/ai-call-outcome-policy.ts:548, src/lib/services/ai-call-outcome-policy.ts:549 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceOutcomeObservation | type | 90-116 | yes |  | 5 | src/lib/services/ai-call-outcome-policy.ts:134, src/lib/services/ai-call-outcome-policy.ts:506, src/lib/services/ai-call-outcome-policy.ts:641, src/lib/services/ai-call-outcome-policy.ts:650, src/lib/services/ai-call-outcome-policy.ts:665 |
| src/lib/services/ai-call-outcome-policy.ts | VoiceOutcomeApplicationResult | type | 118-131 | yes |  | 2 | src/lib/services/ai-call-outcome-policy.ts:135, src/lib/services/ai-call-outcome-policy.ts:667 |
| src/lib/services/ai-call-outcome-policy.ts | applyVoiceCallOutcome | function | 133-314 | yes |  | 3 | src/lib/bolna-events.ts:96, src/lib/services/ai-calling-tool-operations.ts:322, src/lib/vapi-events.ts:235 |
| src/lib/services/ai-call-outcome-policy.ts | recordVoiceLeadStatusObservation | function | 316-378 | yes |  | 1 | src/lib/services/ai-calling-tool-operations.ts:293 |
| src/lib/services/ai-call-outcome-policy.ts | decideVoiceLeadState | function | 380-456 | yes |  | 1 | src/lib/services/ai-call-outcome-policy.ts:139 |
| src/lib/services/ai-call-outcome-policy.ts | mapVoiceLeadStatusToAutomationStatus | function | 458-471 | yes |  | 1 | src/lib/services/ai-call-outcome-policy.ts:453 |
| src/lib/services/ai-call-outcome-policy.ts | mapOutcomeToLeadStatus | function | 473-487 | yes |  | 1 | src/lib/services/ai-call-outcome-policy.ts:442 |
| src/lib/services/ai-call-outcome-policy.ts | mapOutcomeToStoredCallOutcome | function | 489-504 | yes |  | 2 | src/lib/services/ai-call-outcome-policy.ts:410, src/lib/services/ai-call-outcome-policy.ts:448 |
| src/lib/services/ai-call-outcome-policy.ts | attemptBookingFromVoiceObservation | function | 506-545 | no |  | 1 | src/lib/services/ai-call-outcome-policy.ts:138 |
| src/lib/services/ai-call-outcome-policy.ts | normalizeVoiceBookingRequest | function | 547-566 | yes |  | 2 | src/lib/services/ai-call-outcome-policy.ts:507, src/lib/services/ai-calling-tool-operations.ts:144 |
| src/lib/services/ai-call-outcome-policy.ts | findCallLog | function | 568-609 | no |  | 2 | src/lib/services/ai-call-outcome-policy.ts:137, src/lib/services/ai-call-outcome-policy.ts:326 |
| src/lib/services/ai-call-outcome-policy.ts | findFutureConfirmedBooking | function | 611-638 | no |  | 1 | src/lib/services/ai-call-outcome-policy.ts:390 |
| src/lib/services/ai-call-outcome-policy.ts | normalizeFinalCallStatus | function | 640-645 | no |  | 1 | src/lib/services/ai-call-outcome-policy.ts:151 |
| src/lib/services/ai-call-outcome-policy.ts | mergeCallMetadata | function | 647-662 | no |  | 1 | src/lib/services/ai-call-outcome-policy.ts:168 |
| src/lib/services/ai-call-outcome-policy.ts | buildObservationRecord | function | 664-693 | no |  | 1 | src/lib/services/ai-call-outcome-policy.ts:152 |
| src/lib/services/ai-call-outcome-policy.ts | appendBounded | function | 695-698 | no |  | 2 | src/lib/services/ai-call-outcome-policy.ts:350, src/lib/services/ai-call-outcome-policy.ts:657 |
| src/lib/services/ai-call-outcome-policy.ts | resolveBookingDisposition | function | 700-708 | no |  | 1 | src/lib/services/ai-call-outcome-policy.ts:400 |
| src/lib/services/ai-call-outcome-policy.ts | asRecord | function | 710-714 | no |  | 3 | src/lib/services/ai-call-outcome-policy.ts:349, src/lib/services/ai-call-outcome-policy.ts:351, src/lib/services/ai-call-outcome-policy.ts:652 |
| src/lib/services/ai-call-outcome-policy.ts | cleanOptionalString | function | 716-718 | no |  | 6 | src/lib/services/ai-call-outcome-policy.ts:553, src/lib/services/ai-call-outcome-policy.ts:554, src/lib/services/ai-call-outcome-policy.ts:555, src/lib/services/ai-call-outcome-policy.ts:556, src/lib/services/ai-call-outcome-policy.ts:557, src/lib/services/ai-call-outcome-policy.ts:558 |
| src/lib/services/ai-call-outcome-policy.ts | getProviderLabel | function | 720-722 | no |  | 2 | src/lib/services/ai-call-outcome-policy.ts:178, src/lib/services/ai-call-outcome-policy.ts:276 |
| src/lib/services/ai-calling-call-route.ts | handleAICallingCallPost | function | 8-69 | yes |  | 4 | src/app/api/ai-calling/calls/route.ts:1, src/app/api/ai-calling/calls/route.ts:1, src/app/api/vapi/calls/route.ts:1, src/app/api/vapi/calls/route.ts:1 |
| src/lib/services/ai-calling-tool-operations.ts | AICallingToolName | type | 28-34 | yes |  | 3 | src/lib/ai-calling-tools.ts:15, src/lib/ai-calling-tools.ts:44, src/lib/services/ai-calling-tool-operations.ts:61 |
| src/lib/services/ai-calling-tool-operations.ts | MEMORY_FETCH_LIMITS | variable | 36-43 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:89 |
| src/lib/services/ai-calling-tool-operations.ts | MEMORY_FORMAT_LIMITS | variable | 45-48 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:95 |
| src/lib/services/ai-calling-tool-operations.ts | ALLOWED_LEAD_STATUSES | variable | 50-58 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:289 |
| src/lib/services/ai-calling-tool-operations.ts | executeAICallingToolOperation | function | 60-80 | yes |  | 1 | src/lib/ai-calling-tools.ts:47 |
| src/lib/services/ai-calling-tool-operations.ts | lookupInteractionMemory | function | 82-102 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:66 |
| src/lib/services/ai-calling-tool-operations.ts | lookupKnowledgeBase | function | 104-135 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:68 |
| src/lib/services/ai-calling-tool-operations.ts | bookCustomerAppointment | function | 137-191 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:70 |
| src/lib/services/ai-calling-tool-operations.ts | requestHumanHandoff | function | 193-276 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:72 |
| src/lib/services/ai-calling-tool-operations.ts | updateLeadStatus | function | 278-303 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:74 |
| src/lib/services/ai-calling-tool-operations.ts | finalizeAiCallOutcome | function | 305-365 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:76 |
| src/lib/services/ai-calling-tool-operations.ts | getVoiceArchitecture | function | 367-374 | no |  | 4 | src/lib/services/ai-calling-tool-operations.ts:111, src/lib/services/ai-calling-tool-operations.ts:139, src/lib/services/ai-calling-tool-operations.ts:195, src/lib/services/ai-calling-tool-operations.ts:280 |
| src/lib/services/ai-calling-tool-operations.ts | ToolContext | type | 376-381 | no |  | 2 | src/lib/services/ai-calling-tool-operations.ts:383, src/lib/services/ai-calling-tool-operations.ts:401 |
| src/lib/services/ai-calling-tool-operations.ts | readToolContext | function | 383-399 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:402 |
| src/lib/services/ai-calling-tool-operations.ts | readVerifiedToolContext | function | 401-405 | no |  | 6 | src/lib/services/ai-calling-tool-operations.ts:83, src/lib/services/ai-calling-tool-operations.ts:105, src/lib/services/ai-calling-tool-operations.ts:138, src/lib/services/ai-calling-tool-operations.ts:194, src/lib/services/ai-calling-tool-operations.ts:279, src/lib/services/ai-calling-tool-operations.ts:306 |
| src/lib/services/ai-calling-tool-operations.ts | normalizeMaxResults | function | 407-414 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:121 |
| src/lib/services/ai-calling-tool-operations.ts | readStringField | function | 416-426 | no |  | 21 | src/lib/services/ai-calling-tool-operations.ts:85, src/lib/services/ai-calling-tool-operations.ts:106, src/lib/services/ai-calling-tool-operations.ts:145, src/lib/services/ai-calling-tool-operations.ts:146, src/lib/services/ai-calling-tool-operations.ts:147, src/lib/services/ai-calling-tool-operations.ts:148, ... 15 more |
| src/lib/services/ai-calling-tool-operations.ts | readNumberField | function | 428-432 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:287 |
| src/lib/services/ai-calling-tool-operations.ts | readBooleanField | function | 434-444 | no |  | 3 | src/lib/services/ai-calling-tool-operations.ts:310, src/lib/services/ai-calling-tool-operations.ts:311, src/lib/services/ai-calling-tool-operations.ts:312 |
| src/lib/services/ai-calling-tool-operations.ts | readStringArrayField | function | 446-466 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:120 |
| src/lib/services/ai-calling-tool-operations.ts | readUnknownField | function | 468-471 | no |  | 5 | src/lib/services/ai-calling-tool-operations.ts:121, src/lib/services/ai-calling-tool-operations.ts:417, src/lib/services/ai-calling-tool-operations.ts:429, src/lib/services/ai-calling-tool-operations.ts:435, src/lib/services/ai-calling-tool-operations.ts:447 |
| src/lib/services/ai-calling-tool-operations.ts | asRecord | function | 473-477 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:469 |
| src/lib/services/ai-calling-tool-operations.ts | getBookingSource | function | 479-481 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:168 |
| src/lib/services/ai-calling-tool-operations.ts | getToolSource | function | 483-485 | no |  | 4 | src/lib/services/ai-calling-tool-operations.ts:227, src/lib/services/ai-calling-tool-operations.ts:244, src/lib/services/ai-calling-tool-operations.ts:301, src/lib/services/ai-calling-tool-operations.ts:327 |
| src/lib/services/ai-calling-tool-operations.ts | getProviderLabel | function | 487-489 | no |  | 2 | src/lib/services/ai-calling-tool-operations.ts:246, src/lib/services/ai-calling-tool-operations.ts:247 |
| src/lib/services/ai-calling-tool-operations.ts | mapHandoffReason | function | 491-504 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:202 |
| src/lib/services/ai-calling-tool-operations.ts | normalizeOutcome | function | 506-522 | no |  | 1 | src/lib/services/ai-calling-tool-operations.ts:307 |
| src/lib/services/booking.ts | logger | variable | 15-15 | no |  | 9 | src/lib/services/booking.ts:160, src/lib/services/booking.ts:626, src/lib/services/booking.ts:698, src/lib/services/booking.ts:711, src/lib/services/booking.ts:764, src/lib/services/booking.ts:778, ... 3 more |
| src/lib/services/booking.ts | OPERATIONAL_BOOKING_STATUSES | variable | 17-22 | yes |  | 3 | src/app/api/bookings/[id]/route.ts:125, src/lib/services/booking.ts:25, src/lib/services/booking.ts:1174 |
| src/lib/services/booking.ts | OperationalBookingStatus | type | 24-25 | yes |  | 9 | src/app/api/bookings/[id]/route.ts:123, src/app/api/bookings/[id]/route.ts:125, src/app/api/bookings/[id]/route.ts:132, src/lib/services/booking.ts:342, src/lib/services/booking.ts:348, src/lib/services/booking.ts:729, ... 3 more |
| src/lib/services/booking.ts | BookingSource | type | 27-27 | no |  | 1 | src/lib/services/booking.ts:158 |
| src/lib/services/booking.ts | BookingActor | type | 29-33 | no |  | 4 | src/lib/services/booking.ts:344, src/lib/services/booking.ts:422, src/lib/services/booking.ts:614, src/lib/services/booking.ts:1195 |
| src/lib/services/booking.ts | BOOKING_OPERATIONS_INCLUDE | variable | 35-58 | yes |  | 5 | src/app/api/bookings/route.ts:36, src/lib/services/booking.ts:61, src/lib/services/booking.ts:383, src/lib/services/booking.ts:505, src/lib/services/booking.ts:600 |
| src/lib/services/booking.ts | BookingForOperations | type | 60-62 | no |  | 3 | src/lib/services/booking.ts:560, src/lib/services/booking.ts:839, src/lib/services/booking.ts:884 |
| src/lib/services/booking.ts | BookingOperationError | class | 64-74 | yes |  | 12 | src/app/api/bookings/[id]/route.ts:80, src/app/api/bookings/[id]/route.ts:86, src/app/api/bookings/[id]/route.ts:126, src/app/api/bookings/[id]/route.ts:138, src/app/api/bookings/route.ts:127, src/app/api/bookings/route.ts:137, ... 6 more |
| src/lib/services/booking.ts | formatBookingReply | function | 76-102 | yes |  | 0 |  |
| src/lib/services/booking.ts | inferPreferredTimeWindow | function | 104-116 | yes |  | 0 |  |
| src/lib/services/booking.ts | extractPreferredDate | function | 118-121 | yes |  | 0 |  |
| src/lib/services/booking.ts | extractPreferredTime | function | 123-146 | yes |  | 0 |  |
| src/lib/services/booking.ts | bookLeadUsingCalendar | function | 148-337 | yes |  | 5 | src/app/api/bookings/route.ts:54, src/app/api/vapi/tools/book/route.ts:36, src/lib/automation/process.ts:171, src/lib/services/ai-call-outcome-policy.ts:517, src/lib/services/ai-calling-tool-operations.ts:159 |
| src/lib/services/booking.ts | updateBookingOperationalStatus | function | 339-414 | yes |  | 1 | src/app/api/bookings/[id]/route.ts:27 |
| src/lib/services/booking.ts | rescheduleBooking | function | 416-547 | yes |  | 1 | src/app/api/bookings/[id]/route.ts:52 |
| src/lib/services/booking.ts | getBookingOperationsView | function | 549-558 | yes |  | 1 | src/app/api/bookings/route.ts:87 |
| src/lib/services/booking.ts | formatBookingForOperations | function | 560-595 | yes |  | 4 | src/app/api/bookings/route.ts:40, src/lib/services/booking.ts:413, src/lib/services/booking.ts:546, src/lib/services/booking.ts:557 |
| src/lib/services/booking.ts | loadBookingForOperations | function | 597-608 | no |  | 3 | src/lib/services/booking.ts:347, src/lib/services/booking.ts:424, src/lib/services/booking.ts:553 |
| src/lib/services/booking.ts | ensureBookingConsultant | function | 610-635 | no |  | 3 | src/lib/services/booking.ts:214, src/lib/services/booking.ts:354, src/lib/services/booking.ts:464 |
| src/lib/services/booking.ts | applyConfirmedBookingEffects | function | 637-723 | no |  | 3 | src/lib/services/booking.ts:306, src/lib/services/booking.ts:528, src/lib/services/booking.ts:734 |
| src/lib/services/booking.ts | applyBookingStatusSideEffects | function | 725-786 | no |  | 1 | src/lib/services/booking.ts:404 |
| src/lib/services/booking.ts | clearBookedLeadStatusIfNoFutureBooking | function | 788-837 | no |  | 1 | src/lib/services/booking.ts:753 |
| src/lib/services/booking.ts | cancelExternalCalendarEventIfPossible | function | 839-881 | no |  | 1 | src/lib/services/booking.ts:365 |
| src/lib/services/booking.ts | createReplacementCalendarEvent | function | 883-973 | no |  | 1 | src/lib/services/booking.ts:471 |
| src/lib/services/booking.ts | buildCalendarDescription | function | 975-987 | no |  | 2 | src/lib/services/booking.ts:252, src/lib/services/booking.ts:914 |
| src/lib/services/booking.ts | buildBookingMetadata | function | 989-1025 | no |  | 3 | src/lib/services/booking.ts:290, src/lib/services/booking.ts:374, src/lib/services/booking.ts:494 |
| src/lib/services/booking.ts | findBestBookingSlot | function | 1027-1062 | no |  | 1 | src/lib/services/booking.ts:222 |
| src/lib/services/booking.ts | findLocalFallbackBookingSlot | function | 1064-1100 | no |  | 1 | src/lib/services/booking.ts:235 |
| src/lib/services/booking.ts | parsePreferredDate | function | 1102-1113 | no |  | 2 | src/lib/services/booking.ts:1035, src/lib/services/booking.ts:1069 |
| src/lib/services/booking.ts | parsePreferredTime | function | 1115-1142 | no |  | 2 | src/lib/services/booking.ts:1036, src/lib/services/booking.ts:1070 |
| src/lib/services/booking.ts | matchesPreferredTime | function | 1144-1152 | no |  | 1 | src/lib/services/booking.ts:1046 |
| src/lib/services/booking.ts | matchesTimeWindow | function | 1154-1171 | no |  | 1 | src/lib/services/booking.ts:1049 |
| src/lib/services/booking.ts | assertOperationalStatus | function | 1173-1181 | no |  | 1 | src/lib/services/booking.ts:346 |
| src/lib/services/booking.ts | parseOperationDate | function | 1183-1193 | no |  | 2 | src/lib/services/booking.ts:425, src/lib/services/booking.ts:427 |
| src/lib/services/booking.ts | normalizeActor | function | 1195-1201 | no |  | 2 | src/lib/services/booking.ts:350, src/lib/services/booking.ts:429 |
| src/lib/services/booking.ts | normalizeOptionalText | function | 1203-1205 | no |  | 5 | src/lib/services/booking.ts:373, src/lib/services/booking.ts:399, src/lib/services/booking.ts:475, src/lib/services/booking.ts:493, src/lib/services/booking.ts:523 |
| src/lib/services/booking.ts | asRecord | function | 1207-1211 | no |  | 2 | src/lib/services/booking.ts:561, src/lib/services/booking.ts:993 |
| src/lib/services/booking.ts | isJsonRecord | function | 1213-1215 | no |  | 1 | src/lib/services/booking.ts:995 |
| src/lib/services/booking.ts | compactJsonObject | function | 1217-1224 | no |  | 2 | src/lib/services/booking.ts:997, src/lib/services/booking.ts:1009 |
| src/lib/services/booking.ts | readString | function | 1226-1228 | no |  | 3 | src/lib/services/booking.ts:563, src/lib/services/booking.ts:566, src/lib/services/booking.ts:584 |
| src/lib/services/booking.ts | safeErrorMessage | function | 1230-1232 | no |  | 2 | src/lib/services/booking.ts:878, src/lib/services/booking.ts:968 |
| src/lib/services/crm-sync.ts | logger | variable | 11-11 | no |  | 1 | src/lib/services/crm-sync.ts:19 |
| src/lib/services/crm-sync.ts | syncLeadToCrm | function | 13-124 | yes |  | 3 | src/lib/automation/process.ts:207, src/lib/services/booking.ts:706, src/lib/services/whatsapp-post-turn-decision.ts:193 |
| src/lib/services/knowledge.ts | logger | variable | 13-13 | no |  | 9 | src/lib/services/knowledge.ts:98, src/lib/services/knowledge.ts:287, src/lib/services/knowledge.ts:315, src/lib/services/knowledge.ts:338, src/lib/services/knowledge.ts:355, src/lib/services/knowledge.ts:376, ... 3 more |
| src/lib/services/knowledge.ts | KnowledgeOperationError | class | 15-24 | yes |  | 8 | src/app/api/knowledge-base/documents/[documentId]/route.ts:68, src/app/api/knowledge-base/documents/[documentId]/route.ts:104, src/app/api/knowledge-base/test/route.ts:50, src/lib/services/knowledge.ts:143, src/lib/services/knowledge.ts:194, src/lib/services/knowledge.ts:213, ... 2 more |
| src/lib/services/knowledge.ts | listKnowledgeOperationsOverview | function | 26-47 | yes |  | 1 | src/app/api/knowledge-base/route.ts:21 |
| src/lib/services/knowledge.ts | KnowledgeDocumentOverviewRow | type | 49-66 | no |  | 2 | src/lib/services/knowledge.ts:32, src/lib/services/knowledge.ts:70 |
| src/lib/services/knowledge.ts | readKnowledgeDocumentOverviewRows | function | 68-133 | no |  | 1 | src/lib/services/knowledge.ts:31 |
| src/lib/services/knowledge.ts | searchKnowledgeForOperations | function | 135-173 | yes |  | 1 | src/app/api/knowledge-base/test/route.ts:27 |
| src/lib/services/knowledge.ts | updateKnowledgeDocument | function | 175-245 | yes |  | 1 | src/app/api/knowledge-base/documents/[documentId]/route.ts:44 |
| src/lib/services/knowledge.ts | reprocessKnowledgeDocument | function | 247-266 | yes |  | 1 | src/app/api/knowledge-base/documents/[documentId]/route.ts:26 |
| src/lib/services/knowledge.ts | deleteKnowledgeDocument | function | 268-278 | yes |  | 1 | src/app/api/knowledge-base/documents/[documentId]/route.ts:88 |
| src/lib/services/knowledge.ts | processKnowledgeDocument | function | 280-482 | yes |  | 3 | src/app/api/knowledge-base/upload/route.ts:283, src/lib/services/knowledge.ts:236, src/lib/services/knowledge.ts:258 |
| src/lib/services/knowledge.ts | getKnowledgeDocumentForOperation | function | 484-504 | no |  | 5 | src/lib/services/knowledge.ts:185, src/lib/services/knowledge.ts:244, src/lib/services/knowledge.ts:252, src/lib/services/knowledge.ts:265, src/lib/services/knowledge.ts:272 |
| src/lib/services/knowledge.ts | summarizeKnowledgeBaseReadiness | function | 506-527 | no |  | 1 | src/lib/services/knowledge.ts:44 |
| src/lib/services/lead-routing.ts | logger | variable | 27-27 | no |  | 1 | src/lib/services/lead-routing.ts:972 |
| src/lib/services/lead-routing.ts | ROUTING_SOURCE | variable | 29-29 | no |  | 24 | src/lib/services/lead-routing.ts:85, src/lib/services/lead-routing.ts:101, src/lib/services/lead-routing.ts:182, src/lib/services/lead-routing.ts:205, src/lib/services/lead-routing.ts:223, src/lib/services/lead-routing.ts:261, ... 18 more |
| src/lib/services/lead-routing.ts | WHATSAPP_FOLLOW_UP_DELAY_MINUTES | variable | 30-30 | no |  | 2 | src/lib/services/lead-routing.ts:420, src/lib/services/lead-routing.ts:494 |
| src/lib/services/lead-routing.ts | AI_CALL_DELAY_MINUTES | variable | 31-31 | no |  | 2 | src/lib/services/lead-routing.ts:421, src/lib/services/lead-routing.ts:495 |
| src/lib/services/lead-routing.ts | HOT_LEAD_AI_CALL_DELAY_MINUTES | variable | 32-32 | no |  | 1 | src/lib/services/lead-routing.ts:330 |
| src/lib/services/lead-routing.ts | AI_NO_ANSWER_RETRY_DELAY_MINUTES | variable | 33-33 | no |  | 1 | src/lib/services/lead-routing.ts:241 |
| src/lib/services/lead-routing.ts | MAX_AI_CALL_ATTEMPTS | variable | 34-34 | no |  | 6 | src/lib/services/lead-routing.ts:240, src/lib/services/lead-routing.ts:277, src/lib/services/lead-routing.ts:624, src/lib/services/lead-routing.ts:1025, src/lib/services/lead-routing.ts:1116, src/lib/services/lead-routing.ts:1148 |
| src/lib/services/lead-routing.ts | HOT_LEAD_SCORE_THRESHOLD | variable | 35-35 | no |  | 1 | src/lib/services/lead-routing.ts:1127 |
| src/lib/services/lead-routing.ts | WHATSAPP_FREE_TEXT_WINDOW_MS | variable | 36-36 | no |  | 1 | src/lib/services/lead-routing.ts:702 |
| src/lib/services/lead-routing.ts | REAL_ESTATE_DATA_POINT_SET | variable | 37-37 | no |  | 1 | src/lib/services/lead-routing.ts:1372 |
| src/lib/services/lead-routing.ts | TERMINAL_LEAD_STATUSES | variable | 39-44 | no |  | 3 | src/lib/services/lead-routing.ts:166, src/lib/services/lead-routing.ts:597, src/lib/services/lead-routing.ts:653 |
| src/lib/services/lead-routing.ts | QUALIFIED_LEAD_STATUSES | variable | 46-46 | no |  | 2 | src/lib/services/lead-routing.ts:167, src/lib/services/lead-routing.ts:1161 |
| src/lib/services/lead-routing.ts | RoutingQualificationState | type | 48-54 | no |  | 5 | src/lib/services/lead-routing.ts:1101, src/lib/services/lead-routing.ts:1166, src/lib/services/lead-routing.ts:1183, src/lib/services/lead-routing.ts:1195, src/lib/services/lead-routing.ts:1261 |
| src/lib/services/lead-routing.ts | LeadRoutingTrigger | type | 56-63 | yes |  | 8 | src/lib/services/lead-routing.ts:65, src/lib/services/lead-routing.ts:78, src/lib/services/lead-routing.ts:133, src/lib/services/lead-routing.ts:986, src/lib/services/lead-routing.ts:1100, src/lib/services/lead-routing.ts:1333, ... 2 more |
| src/lib/services/lead-routing.ts | LEAD_ROUTING_TRIGGERS | variable | 65-73 | no |  | 1 | src/lib/services/lead-routing.ts:1338 |
| src/lib/services/lead-routing.ts | enqueueLeadRoutingEvaluationJob | function | 75-109 | yes |  | 2 | src/lib/services/whatsapp-agent.ts:1180, src/lib/services/whatsapp-agent.ts:1182 |
| src/lib/services/lead-routing.ts | processLeadRoutingEvaluationJob | function | 111-128 | yes |  | 1 | src/lib/automation/process.ts:121 |
| src/lib/services/lead-routing.ts | evaluateAndApplyLeadRouting | function | 130-572 | yes |  | 7 | src/app/api/leads/[id]/route.ts:177, src/lib/leads/intake.ts:256, src/lib/services/ai-call-outcome-policy.ts:295, src/lib/services/ai-calling-tool-operations.ts:263, src/lib/services/booking.ts:758, src/lib/services/lead-routing.ts:121, ... 1 more |
| src/lib/services/lead-routing.ts | shouldStartScheduledAICall | function | 574-636 | yes |  | 1 | src/lib/automation/process.ts:103 |
| src/lib/services/lead-routing.ts | sendDeterministicWhatsAppMessage | function | 638-783 | yes |  | 1 | src/lib/automation/process.ts:203 |
| src/lib/services/lead-routing.ts | cancelDeterministicRoutingJobsForLead | function | 785-791 | yes |  | 6 | src/app/api/conversations/[id]/route.ts:337, src/app/api/conversations/[id]/route.ts:598, src/lib/services/ai-call-outcome-policy.ts:265, src/lib/services/ai-calling-tool-operations.ts:234, src/lib/services/booking.ts:693, src/lib/services/priya-whatsapp-tools.ts:624 |
| src/lib/services/lead-routing.ts | scheduleWhatsAppFollowUp | function | 793-832 | no |  | 2 | src/lib/services/lead-routing.ts:426, src/lib/services/lead-routing.ts:500 |
| src/lib/services/lead-routing.ts | scheduleAiCallback | function | 834-879 | no |  | 4 | src/lib/services/lead-routing.ts:243, src/lib/services/lead-routing.ts:332, src/lib/services/lead-routing.ts:470, src/lib/services/lead-routing.ts:519 |
| src/lib/services/lead-routing.ts | enqueueDeterministicRoutingJob | function | 881-921 | no |  | 3 | src/lib/services/lead-routing.ts:92, src/lib/services/lead-routing.ts:812, src/lib/services/lead-routing.ts:854 |
| src/lib/services/lead-routing.ts | dispatchDueRoutingJob | function | 923-935 | no |  | 3 | src/lib/services/lead-routing.ts:897, src/lib/services/lead-routing.ts:915, src/lib/services/lead-routing.ts:919 |
| src/lib/services/lead-routing.ts | cancelPendingRoutingJobs | function | 937-981 | no |  | 3 | src/lib/services/lead-routing.ts:159, src/lib/services/lead-routing.ts:615, src/lib/services/lead-routing.ts:790 |
| src/lib/services/lead-routing.ts | ensureConsultantAssigned | function | 983-996 | no |  | 6 | src/lib/services/lead-routing.ts:168, src/lib/services/lead-routing.ts:236, src/lib/services/lead-routing.ts:297, src/lib/services/lead-routing.ts:326, src/lib/services/lead-routing.ts:373, src/lib/services/lead-routing.ts:628 |
| src/lib/services/lead-routing.ts | loadRoutingSnapshot | function | 998-1089 | no |  | 3 | src/lib/services/lead-routing.ts:145, src/lib/services/lead-routing.ts:586, src/lib/services/lead-routing.ts:647 |
| src/lib/services/lead-routing.ts | shouldSchedulePriorityAiCall | function | 1091-1124 | no |  | 1 | src/lib/services/lead-routing.ts:325 |
| src/lib/services/lead-routing.ts | isPriorityVoiceLead | function | 1126-1128 | no |  | 1 | src/lib/services/lead-routing.ts:1111 |
| src/lib/services/lead-routing.ts | hasActiveBooking | function | 1130-1132 | no |  | 3 | src/lib/services/lead-routing.ts:196, src/lib/services/lead-routing.ts:597, src/lib/services/lead-routing.ts:1117 |
| src/lib/services/lead-routing.ts | isHumanHandoffActive | function | 1134-1142 | no |  | 5 | src/lib/services/lead-routing.ts:215, src/lib/services/lead-routing.ts:398, src/lib/services/lead-routing.ts:614, src/lib/services/lead-routing.ts:659, src/lib/services/lead-routing.ts:1118 |
| src/lib/services/lead-routing.ts | shouldRetryAiCall | function | 1144-1158 | no |  | 1 | src/lib/services/lead-routing.ts:235 |
| src/lib/services/lead-routing.ts | isQualifiedEnough | function | 1160-1162 | no |  | 5 | src/lib/services/lead-routing.ts:250, src/lib/services/lead-routing.ts:296, src/lib/services/lead-routing.ts:372, src/lib/services/lead-routing.ts:601, src/lib/services/lead-routing.ts:654 |
| src/lib/services/lead-routing.ts | readRoutingQualification | function | 1164-1180 | no |  | 1 | src/lib/services/lead-routing.ts:151 |
| src/lib/services/lead-routing.ts | shouldScheduleQualificationFollowUp | function | 1182-1192 | no |  | 2 | src/lib/services/lead-routing.ts:496, src/lib/services/lead-routing.ts:1205 |
| src/lib/services/lead-routing.ts | shouldTriggerCallAfterNoReply | function | 1194-1206 | no |  | 2 | src/lib/services/lead-routing.ts:423, src/lib/services/lead-routing.ts:497 |
| src/lib/services/lead-routing.ts | getFormSubmissionRoutingAction | function | 1208-1223 | no |  | 1 | src/lib/services/lead-routing.ts:484 |
| src/lib/services/lead-routing.ts | getFormSubmissionDecisionAction | function | 1225-1240 | no |  | 1 | src/lib/services/lead-routing.ts:456 |
| src/lib/services/lead-routing.ts | getWhatsAppInboundRoutingAction | function | 1242-1257 | no |  | 2 | src/lib/services/lead-routing.ts:548, src/lib/services/lead-routing.ts:562 |
| src/lib/services/lead-routing.ts | buildQualificationFollowUpText | function | 1259-1278 | no |  | 1 | src/lib/services/lead-routing.ts:510 |
| src/lib/services/lead-routing.ts | buildDefaultFollowUpText | function | 1280-1287 | no |  | 3 | src/lib/services/lead-routing.ts:692, src/lib/services/lead-routing.ts:825, src/lib/services/lead-routing.ts:1271 |
| src/lib/services/lead-routing.ts | formatDataPointList | function | 1289-1296 | no |  | 1 | src/lib/services/lead-routing.ts:1276 |
| src/lib/services/lead-routing.ts | formatDataPointLabel | function | 1298-1313 | no |  | 1 | src/lib/services/lead-routing.ts:1290 |
| src/lib/services/lead-routing.ts | addMinutes | function | 1315-1317 | no |  | 6 | src/lib/services/lead-routing.ts:241, src/lib/services/lead-routing.ts:330, src/lib/services/lead-routing.ts:420, src/lib/services/lead-routing.ts:421, src/lib/services/lead-routing.ts:494, src/lib/services/lead-routing.ts:495 |
| src/lib/services/lead-routing.ts | firstName | function | 1319-1321 | no |  | 2 | src/lib/services/lead-routing.ts:1263, src/lib/services/lead-routing.ts:1281 |
| src/lib/services/lead-routing.ts | asRecord | function | 1323-1327 | no |  | 5 | src/lib/services/lead-routing.ts:112, src/lib/services/lead-routing.ts:575, src/lib/services/lead-routing.ts:639, src/lib/services/lead-routing.ts:1167, src/lib/services/lead-routing.ts:1168 |
| src/lib/services/lead-routing.ts | readString | function | 1329-1331 | no |  | 13 | src/lib/services/lead-routing.ts:113, src/lib/services/lead-routing.ts:114, src/lib/services/lead-routing.ts:126, src/lib/services/lead-routing.ts:580, src/lib/services/lead-routing.ts:581, src/lib/services/lead-routing.ts:640, ... 7 more |
| src/lib/services/lead-routing.ts | readLeadRoutingTrigger | function | 1333-1341 | no |  | 1 | src/lib/services/lead-routing.ts:115 |
| src/lib/services/lead-routing.ts | readNumber | function | 1343-1346 | no |  | 1 | src/lib/services/lead-routing.ts:623 |
| src/lib/services/lead-routing.ts | readBoolean | function | 1348-1350 | no |  | 1 | src/lib/services/lead-routing.ts:591 |
| src/lib/services/lead-routing.ts | readOptionalBoolean | function | 1352-1362 | no |  | 2 | src/lib/services/lead-routing.ts:593, src/lib/services/lead-routing.ts:1174 |
| src/lib/services/lead-routing.ts | readDataPointKeys | function | 1364-1380 | no |  | 2 | src/lib/services/lead-routing.ts:1175, src/lib/services/lead-routing.ts:1176 |
| src/lib/services/lead-routing.ts | readDate | function | 1382-1388 | no |  | 3 | src/lib/services/lead-routing.ts:125, src/lib/services/lead-routing.ts:605, src/lib/services/lead-routing.ts:663 |
| src/lib/services/priya-whatsapp-tools.ts | logger | variable | 26-26 | no |  | 4 | src/lib/services/priya-whatsapp-tools.ts:426, src/lib/services/priya-whatsapp-tools.ts:629, src/lib/services/priya-whatsapp-tools.ts:650, src/lib/services/priya-whatsapp-tools.ts:663 |
| src/lib/services/priya-whatsapp-tools.ts | WorkspaceAgentArchitecture | type | 27-27 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:34 |
| src/lib/services/priya-whatsapp-tools.ts | PriyaToolExecutionContext | type | 29-36 | no |  | 5 | src/lib/services/priya-whatsapp-tools.ts:38, src/lib/services/priya-whatsapp-tools.ts:272, src/lib/services/priya-whatsapp-tools.ts:386, src/lib/services/priya-whatsapp-tools.ts:449, src/lib/services/priya-whatsapp-tools.ts:578 |
| src/lib/services/priya-whatsapp-tools.ts | PriyaLiveToolContext | type | 38-38 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:47 |
| src/lib/services/priya-whatsapp-tools.ts | PriyaLiveToolState | type | 40-44 | no |  | 2 | src/lib/services/priya-whatsapp-tools.ts:49, src/lib/services/priya-whatsapp-tools.ts:313 |
| src/lib/services/priya-whatsapp-tools.ts | createPriyaWhatsAppLiveTools | function | 46-269 | yes |  | 3 | src/lib/ai/runtime-validation.ts:135, src/lib/services/whatsapp-agent.ts:782, src/lib/services/whatsapp-agent.ts:1572 |
| src/lib/services/priya-whatsapp-tools.ts | executeLeadContextLookup | function | 271-295 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:73 |
| src/lib/services/priya-whatsapp-tools.ts | buildToolRequest | function | 297-309 | no |  | 4 | src/lib/services/priya-whatsapp-tools.ts:71, src/lib/services/priya-whatsapp-tools.ts:93, src/lib/services/priya-whatsapp-tools.ts:124, src/lib/services/priya-whatsapp-tools.ts:167 |
| src/lib/services/priya-whatsapp-tools.ts | buildFinalToolRequests | function | 311-352 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:255 |
| src/lib/services/priya-whatsapp-tools.ts | normalizeFinalToolRequest | function | 354-378 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:317 |
| src/lib/services/priya-whatsapp-tools.ts | readArg | function | 380-383 | no |  | 12 | src/lib/services/priya-whatsapp-tools.ts:168, src/lib/services/priya-whatsapp-tools.ts:169, src/lib/services/priya-whatsapp-tools.ts:303, src/lib/services/priya-whatsapp-tools.ts:304, src/lib/services/priya-whatsapp-tools.ts:305, src/lib/services/priya-whatsapp-tools.ts:306, ... 6 more |
| src/lib/services/priya-whatsapp-tools.ts | executeKnowledgeLookup | function | 385-446 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:95 |
| src/lib/services/priya-whatsapp-tools.ts | executeImageRequest | function | 448-575 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:125 |
| src/lib/services/priya-whatsapp-tools.ts | executeHumanHandoffRequest | function | 577-686 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:171 |
| src/lib/services/priya-whatsapp-tools.ts | normalizeHandoffReason | function | 688-703 | no |  | 1 | src/lib/services/priya-whatsapp-tools.ts:582 |
| src/lib/services/sequences.ts | logger | variable | 31-31 | no |  | 29 | src/lib/services/sequences.ts:41, src/lib/services/sequences.ts:82, src/lib/services/sequences.ts:106, src/lib/services/sequences.ts:174, src/lib/services/sequences.ts:199, src/lib/services/sequences.ts:250, ... 23 more |
| src/lib/services/sequences.ts | SequenceNodeExecutionResult | type | 33-38 | yes |  | 4 | src/lib/services/sequences.ts:104, src/lib/services/sequences.ts:179, src/lib/services/sequences.ts:183, src/lib/services/sequences.ts:197 |
| src/lib/services/sequences.ts | enrollInDefaultSequence | function | 40-97 | yes |  | 0 |  |
| src/lib/services/sequences.ts | startSequence | function | 100-158 | yes |  | 3 | src/lib/services/sequences.ts:76, src/lib/test-simulator/full-customer-journey.ts:90, src/lib/test-simulator/sequence-smoke.ts:164 |
| src/lib/services/sequences.ts | SequenceNodeFailureHandler | type | 160-163 | no |  | 1 | src/lib/services/sequences.ts:175 |
| src/lib/services/sequences.ts | SequenceNodeHandlerContext | type | 165-176 | no |  | 7 | src/lib/services/sequences.ts:320, src/lib/services/sequences.ts:396, src/lib/services/sequences.ts:415, src/lib/services/sequences.ts:490, src/lib/services/sequences.ts:1142, src/lib/services/sequences.ts:1220, ... 1 more |
| src/lib/services/sequences.ts | SequenceNodeHandlerOutcome | type | 178-180 | no |  | 8 | src/lib/services/sequences.ts:184, src/lib/services/sequences.ts:188, src/lib/services/sequences.ts:397, src/lib/services/sequences.ts:416, src/lib/services/sequences.ts:491, src/lib/services/sequences.ts:1143, ... 2 more |
| src/lib/services/sequences.ts | sequenceNodeReturn | function | 182-186 | no |  | 16 | src/lib/services/sequences.ts:467, src/lib/services/sequences.ts:486, src/lib/services/sequences.ts:512, src/lib/services/sequences.ts:545, src/lib/services/sequences.ts:569, src/lib/services/sequences.ts:625, ... 10 more |
| src/lib/services/sequences.ts | sequenceNodeContinue | function | 188-190 | no |  | 2 | src/lib/services/sequences.ts:940, src/lib/services/sequences.ts:1138 |
| src/lib/services/sequences.ts | executeSequenceNode | function | 193-393 | yes |  | 4 | src/app/api/cron/sequences/route.ts:715, src/lib/automation/process.ts:94, src/lib/services/sequences.ts:148, src/lib/services/sequences.ts:360 |
| src/lib/services/sequences.ts | executeSequenceNodeType | function | 395-412 | no |  | 1 | src/lib/services/sequences.ts:332 |
| src/lib/services/sequences.ts | handleWaitSequenceNode | function | 414-487 | no |  | 1 | src/lib/services/sequences.ts:400 |
| src/lib/services/sequences.ts | handleSendMessageSequenceNode | function | 489-1139 | no |  | 1 | src/lib/services/sequences.ts:402 |
| src/lib/services/sequences.ts | handleAiCallSequenceNode | function | 1141-1217 | no |  | 1 | src/lib/services/sequences.ts:404 |
| src/lib/services/sequences.ts | handleScheduledMessageSequenceNode | function | 1219-1294 | no |  | 1 | src/lib/services/sequences.ts:406 |
| src/lib/services/sequences.ts | handleEndSequenceNode | function | 1296-1309 | no |  | 1 | src/lib/services/sequences.ts:408 |
| src/lib/services/sequences.ts | cancelSequencesOnReply | function | 1311-1341 | yes |  | 1 | src/app/api/webhooks/whatsapp/route.ts:607 |
| src/lib/services/vapi-calls.ts | logger | variable | 30-30 | no |  | 6 | src/lib/services/vapi-calls.ts:87, src/lib/services/vapi-calls.ts:160, src/lib/services/vapi-calls.ts:177, src/lib/services/vapi-calls.ts:259, src/lib/services/vapi-calls.ts:504, src/lib/services/vapi-calls.ts:520 |
| src/lib/services/vapi-calls.ts | TriggerAICallResult | type | 32-46 | yes |  | 2 | src/lib/services/sequences.ts:1154, src/lib/services/vapi-calls.ts:85 |
| src/lib/services/vapi-calls.ts | getAppBaseUrl | function | 48-50 | yes |  | 2 | src/lib/services/vapi-calls.ts:245, src/lib/services/vapi-calls.ts:357 |
| src/lib/services/vapi-calls.ts | AI_CALL_BLOCKED_LEAD_STATUSES | variable | 52-58 | no |  | 1 | src/lib/services/vapi-calls.ts:65 |
| src/lib/services/vapi-calls.ts | getAiCallBlockedReason | function | 60-78 | no |  | 1 | src/lib/services/vapi-calls.ts:139 |
| src/lib/services/vapi-calls.ts | triggerAICall | function | 80-211 | yes |  | 3 | src/lib/automation/process.ts:111, src/lib/services/ai-calling-call-route.ts:42, src/lib/services/sequences.ts:1156 |
| src/lib/services/vapi-calls.ts | triggerVapiCall | function | 213-319 | no |  | 1 | src/lib/services/vapi-calls.ts:201 |
| src/lib/services/vapi-calls.ts | triggerBolnaCall | function | 321-398 | no |  | 1 | src/lib/services/vapi-calls.ts:189 |
| src/lib/services/vapi-calls.ts | persistStartedCall | function | 400-471 | no |  | 2 | src/lib/services/vapi-calls.ts:295, src/lib/services/vapi-calls.ts:374 |
| src/lib/services/vapi-calls.ts | TriggerProviderInput | type | 473-505 | no |  | 2 | src/lib/services/vapi-calls.ts:213, src/lib/services/vapi-calls.ts:321 |
| src/lib/services/vapi-calls.ts | PersistStartedCallInput | type | 507-521 | no |  | 1 | src/lib/services/vapi-calls.ts:400 |
| src/lib/services/vapi-calls.ts | readCallStringField | function | 523-533 | no |  | 2 | src/lib/services/vapi-calls.ts:536, src/lib/services/vapi-calls.ts:546 |
| src/lib/services/vapi-calls.ts | readProviderCallId | function | 535-543 | no |  | 2 | src/lib/services/vapi-calls.ts:284, src/lib/services/vapi-calls.ts:363 |
| src/lib/services/vapi-calls.ts | readProviderCallStatus | function | 545-547 | no |  | 2 | src/lib/services/vapi-calls.ts:293, src/lib/services/vapi-calls.ts:372 |
| src/lib/services/vapi-calls.ts | buildCallContextMetadata | function | 549-556 | no |  | 2 | src/lib/services/vapi-calls.ts:315, src/lib/services/vapi-calls.ts:394 |
| src/lib/services/vapi-calls.ts | asRecord | function | 558-562 | no |  | 1 | src/lib/services/vapi-calls.ts:343 |
| src/lib/services/vapi-tool-handler.ts | VapiToolHandlerMode | type | 18-18 | no |  | 3 | src/lib/services/vapi-tool-handler.ts:23, src/lib/services/vapi-tool-handler.ts:81, src/lib/services/vapi-tool-handler.ts:104 |
| src/lib/services/vapi-tool-handler.ts | VapiToolContextInput | type | 20-28 | yes |  | 1 | src/lib/services/vapi-tool-handler.ts:72 |
| src/lib/services/vapi-tool-handler.ts | VapiDirectBodyInput | type | 30-35 | yes |  | 1 | src/lib/services/vapi-tool-handler.ts:88 |
| src/lib/services/vapi-tool-handler.ts | VapiToolCallInput | type | 37-47 | yes |  | 1 | src/lib/services/vapi-tool-handler.ts:91 |
| src/lib/services/vapi-tool-handler.ts | VapiPreToolBodyInput | type | 49-53 | yes |  | 1 | src/lib/services/vapi-tool-handler.ts:85 |
| src/lib/services/vapi-tool-handler.ts | VapiPreparedToolContextInput | type | 55-63 | yes |  | 1 | src/lib/services/vapi-tool-handler.ts:76 |
| src/lib/services/vapi-tool-handler.ts | VapiToolHandlerConfig | type | 65-95 | yes |  | 2 | src/lib/services/vapi-tool-handler.ts:102, src/lib/services/vapi-tool-handler.ts:125 |
| src/lib/services/vapi-tool-handler.ts | getAuthHeader | function | 97-99 | no |  | 1 | src/lib/services/vapi-tool-handler.ts:136 |
| src/lib/services/vapi-tool-handler.ts | getContextErrorMessage | function | 101-111 | no |  | 2 | src/lib/services/vapi-tool-handler.ts:175, src/lib/services/vapi-tool-handler.ts:248 |
| src/lib/services/vapi-tool-handler.ts | disabledToolResults | function | 113-121 | no |  | 1 | src/lib/services/vapi-tool-handler.ts:254 |
| src/lib/services/vapi-tool-handler.ts | handleVapiToolRequest | function | 123-320 | yes |  | 5 | src/app/api/vapi/tools/book/route.ts:68, src/app/api/vapi/tools/handoff/route.ts:87, src/app/api/vapi/tools/interaction-memory/route.ts:56, src/app/api/vapi/tools/lead-status/route.ts:17, src/app/api/vapi/tools/rag/route.ts:112 |
| src/lib/services/whatsapp-agent.ts | logger | variable | 91-91 | no |  | 38 | src/lib/services/whatsapp-agent.ts:159, src/lib/services/whatsapp-agent.ts:205, src/lib/services/whatsapp-agent.ts:215, src/lib/services/whatsapp-agent.ts:253, src/lib/services/whatsapp-agent.ts:300, src/lib/services/whatsapp-agent.ts:384, ... 32 more |
| src/lib/services/whatsapp-agent.ts | WHATSAPP_AGENT_SOFT_DEADLINE_MS | variable | 92-92 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1129 |
| src/lib/services/whatsapp-agent.ts | POST_REPLY_ROUTING_TIMEOUT_MS | variable | 93-93 | no |  | 1 | src/lib/services/whatsapp-agent.ts:493 |
| src/lib/services/whatsapp-agent.ts | WhatsAppConversationHistoryEntry | type | 95-98 | no |  | 3 | src/lib/services/whatsapp-agent.ts:129, src/lib/services/whatsapp-agent.ts:742, src/lib/services/whatsapp-agent.ts:870 |
| src/lib/services/whatsapp-agent.ts | WhatsAppRuntimeArchitecture | type | 99-99 | no |  | 5 | src/lib/services/whatsapp-agent.ts:630, src/lib/services/whatsapp-agent.ts:739, src/lib/services/whatsapp-agent.ts:868, src/lib/services/whatsapp-agent.ts:1282, src/lib/services/whatsapp-agent.ts:1541 |
| src/lib/services/whatsapp-agent.ts | WhatsAppClient | type | 100-100 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1283 |
| src/lib/services/whatsapp-agent.ts | WhatsAppAgentRun | type | 101-107 | no |  | 4 | src/lib/services/whatsapp-agent.ts:117, src/lib/services/whatsapp-agent.ts:874, src/lib/services/whatsapp-agent.ts:1235, src/lib/services/whatsapp-agent.ts:1446 |
| src/lib/services/whatsapp-agent.ts | WhatsAppUnifiedContext | type | 108-108 | no |  | 4 | src/lib/services/whatsapp-agent.ts:128, src/lib/services/whatsapp-agent.ts:740, src/lib/services/whatsapp-agent.ts:869, src/lib/services/whatsapp-agent.ts:1041 |
| src/lib/services/whatsapp-agent.ts | WhatsAppResolvedRuntimeConfig | type | 109-109 | no |  | 3 | src/lib/services/whatsapp-agent.ts:134, src/lib/services/whatsapp-agent.ts:866, src/lib/services/whatsapp-agent.ts:1073 |
| src/lib/services/whatsapp-agent.ts | WhatsAppLatencyTrace | type | 110-110 | no |  | 4 | src/lib/services/whatsapp-agent.ts:631, src/lib/services/whatsapp-agent.ts:746, src/lib/services/whatsapp-agent.ts:871, src/lib/services/whatsapp-agent.ts:1545 |
| src/lib/services/whatsapp-agent.ts | WhatsAppDeterministicTurn | type | 111-113 | no |  | 2 | src/lib/services/whatsapp-agent.ts:130, src/lib/services/whatsapp-agent.ts:867 |
| src/lib/services/whatsapp-agent.ts | WhatsAppBusinessProfile | type | 114-114 | no |  | 2 | src/lib/services/whatsapp-agent.ts:133, src/lib/services/whatsapp-agent.ts:865 |
| src/lib/services/whatsapp-agent.ts | WhatsAppAgentExecutionResult | type | 115-126 | no |  | 1 | src/lib/services/whatsapp-agent.ts:872 |
| src/lib/services/whatsapp-agent.ts | WhatsAppAgentTurnContext | type | 127-131 | no |  | 1 | src/lib/services/whatsapp-agent.ts:632 |
| src/lib/services/whatsapp-agent.ts | WhatsAppPromptRuntimeContext | type | 132-135 | no |  | 1 | src/lib/services/whatsapp-agent.ts:747 |
| src/lib/services/whatsapp-agent.ts | handleIncomingMessage | function | 137-622 | yes |  | 3 | src/lib/automation/process.ts:69, src/lib/test-simulator/demo-conversation.ts:163, src/lib/test-simulator/whatsapp.ts:142 |
| src/lib/services/whatsapp-agent.ts | buildWhatsAppAgentTurnContext | function | 624-728 | no |  | 1 | src/lib/services/whatsapp-agent.ts:322 |
| src/lib/services/whatsapp-agent.ts | prepareWhatsAppAgentRuntimeAndPrompt | function | 730-854 | no |  | 1 | src/lib/services/whatsapp-agent.ts:333 |
| src/lib/services/whatsapp-agent.ts | executeWhatsAppAgentTurn | function | 856-1036 | no |  | 1 | src/lib/services/whatsapp-agent.ts:354 |
| src/lib/services/whatsapp-agent.ts | buildLeadFacingWhatsAppQualification | function | 1038-1067 | no |  | 1 | src/lib/services/whatsapp-agent.ts:432 |
| src/lib/services/whatsapp-agent.ts | recordWhatsAppFallbackTimelineNotes | function | 1069-1126 | no |  | 1 | src/lib/services/whatsapp-agent.ts:478 |
| src/lib/services/whatsapp-agent.ts | getRemainingPostReplyBudget | function | 1128-1131 | no |  | 1 | src/lib/services/whatsapp-agent.ts:491 |
| src/lib/services/whatsapp-agent.ts | runPostReplyTaskWithTimeout | function | 1133-1167 | no |  | 1 | src/lib/services/whatsapp-agent.ts:498 |
| src/lib/services/whatsapp-agent.ts | enqueueRoutingRecoveryIfDeferred | function | 1169-1217 | no |  | 1 | src/lib/services/whatsapp-agent.ts:532 |
| src/lib/services/whatsapp-agent.ts | isPostReplyRoutingDeferred | function | 1219-1226 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1176 |
| src/lib/services/whatsapp-agent.ts | schedulePostReplyMaintenance | function | 1228-1273 | no |  | 1 | src/lib/services/whatsapp-agent.ts:560 |
| src/lib/services/whatsapp-agent.ts | sendAndPersistWhatsAppReply | function | 1275-1437 | no |  | 1 | src/lib/services/whatsapp-agent.ts:440 |
| src/lib/services/whatsapp-agent.ts | recordSuccessfulWhatsAppTurnTrace | function | 1439-1498 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1264 |
| src/lib/services/whatsapp-agent.ts | recordFailedWhatsAppTurnTrace | function | 1500-1526 | no |  | 1 | src/lib/services/whatsapp-agent.ts:611 |
| src/lib/services/whatsapp-agent.ts | runDirectWhatsAppAdvisorQualification | function | 1528-1628 | no |  | 1 | src/lib/services/whatsapp-agent.ts:970 |
| src/lib/services/whatsapp-agent.ts | buildFallbackPriyaOutput | function | 1630-1651 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1594 |
| src/lib/services/whatsapp-agent.ts | assertPriyaLiveTurnFinalized | function | 1653-1664 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1606 |
| src/lib/services/whatsapp-agent.ts | buildPriorityTruncatedReferenceContext | function | 1672-1734 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1553 |
| src/lib/services/whatsapp-agent.ts | buildTemporalContextSection | function | 1736-1752 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1709 |
| src/lib/services/whatsapp-agent.ts | compactPromptText | function | 1754-1760 | no |  | 4 | src/lib/services/whatsapp-agent.ts:835, src/lib/services/whatsapp-agent.ts:1685, src/lib/services/whatsapp-agent.ts:1696, src/lib/services/whatsapp-agent.ts:1729 |
| src/lib/services/whatsapp-agent.ts | detectStaleInboundTurn | function | 1762-1807 | no |  | 1 | src/lib/services/whatsapp-agent.ts:176 |
| src/lib/services/whatsapp-agent.ts | selectDeterministicWhatsAppTurn | function | 1809-1863 | no |  | 3 | src/lib/services/whatsapp-agent.ts:112, src/lib/services/whatsapp-agent.ts:670, src/lib/services/whatsapp-agent.ts:703 |
| src/lib/services/whatsapp-agent.ts | buildDeterministicAssetTurn | function | 1865-1943 | no |  | 2 | src/lib/services/whatsapp-agent.ts:1819, src/lib/services/whatsapp-agent.ts:1848 |
| src/lib/services/whatsapp-agent.ts | buildSyntheticToolRecord | function | 1945-1958 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1922 |
| src/lib/services/whatsapp-agent.ts | buildDeterministicMemoryRecallTurn | function | 1960-2045 | no |  | 2 | src/lib/services/whatsapp-agent.ts:1818, src/lib/services/whatsapp-agent.ts:1835 |
| src/lib/services/whatsapp-agent.ts | detectInteractionMemoryIntent | function | 2047-2078 | no |  | 2 | src/lib/services/whatsapp-agent.ts:1971, src/lib/services/whatsapp-agent.ts:2461 |
| src/lib/services/whatsapp-agent.ts | buildInteractionMemoryReply | function | 2080-2139 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2001 |
| src/lib/services/whatsapp-agent.ts | detectAssetSendIntent | function | 2141-2182 | no |  | 2 | src/lib/services/whatsapp-agent.ts:1876, src/lib/services/whatsapp-agent.ts:2465 |
| src/lib/services/whatsapp-agent.ts | matchVisualAssetTerm | function | 2184-2189 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2151, src/lib/services/whatsapp-agent.ts:2170 |
| src/lib/services/whatsapp-agent.ts | buildAssetSearchQuery | function | 2191-2199 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2157, src/lib/services/whatsapp-agent.ts:2179 |
| src/lib/services/whatsapp-agent.ts | buildAssetTagHints | function | 2201-2217 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2158, src/lib/services/whatsapp-agent.ts:2180 |
| src/lib/services/whatsapp-agent.ts | isShortAssetConfirmation | function | 2219-2223 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2162, src/lib/services/whatsapp-agent.ts:2348 |
| src/lib/services/whatsapp-agent.ts | buildAssetConfirmationReply | function | 2225-2235 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1903 |
| src/lib/services/whatsapp-agent.ts | buildFastPathQualificationResult | function | 2237-2326 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1822 |
| src/lib/services/whatsapp-agent.ts | shouldUseLightContextForFastPath | function | 2328-2340 | no |  | 1 | src/lib/services/whatsapp-agent.ts:636 |
| src/lib/services/whatsapp-agent.ts | isContextualShortReply | function | 2342-2364 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2255 |
| src/lib/services/whatsapp-agent.ts | isAffirmativeContinuation | function | 2366-2370 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2337, src/lib/services/whatsapp-agent.ts:2349 |
| src/lib/services/whatsapp-agent.ts | normalizeInboundText | function | 2372-2376 | no |  | 5 | src/lib/services/whatsapp-agent.ts:2048, src/lib/services/whatsapp-agent.ts:2145, src/lib/services/whatsapp-agent.ts:2242, src/lib/services/whatsapp-agent.ts:2329, src/lib/services/whatsapp-agent.ts:2456 |
| src/lib/services/whatsapp-agent.ts | truncateForLeadReply | function | 2378-2384 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2105, src/lib/services/whatsapp-agent.ts:2137 |
| src/lib/services/whatsapp-agent.ts | isSimpleGreeting | function | 2386-2390 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2285, src/lib/services/whatsapp-agent.ts:2335 |
| src/lib/services/whatsapp-agent.ts | isSimpleAcknowledgement | function | 2392-2396 | no |  | 3 | src/lib/services/whatsapp-agent.ts:2298, src/lib/services/whatsapp-agent.ts:2336, src/lib/services/whatsapp-agent.ts:2347 |
| src/lib/services/whatsapp-agent.ts | hasActionableWhatsAppIntent | function | 2398-2453 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2254, src/lib/services/whatsapp-agent.ts:2330 |
| src/lib/services/whatsapp-agent.ts | shouldPrefetchKnowledgeForInboundMessage | function | 2455-2506 | no |  | 1 | src/lib/services/whatsapp-agent.ts:633 |
| src/lib/services/whatsapp-agent.ts | selectWhatsAppAgentConversationHistory | function | 2508-2530 | no |  | 2 | src/lib/services/whatsapp-agent.ts:664, src/lib/services/whatsapp-agent.ts:697 |
| src/lib/services/whatsapp-agent.ts | sumConversationChars | function | 2532-2536 | no |  | 3 | src/lib/services/whatsapp-agent.ts:762, src/lib/services/whatsapp-agent.ts:763, src/lib/services/whatsapp-agent.ts:2512 |
| src/lib/services/whatsapp-agent.ts | findToolResult | function | 2538-2551 | no |  | 1 | src/lib/services/whatsapp-agent.ts:413 |
| src/lib/services/whatsapp-agent.ts | readQualificationAssetCaption | function | 2553-2559 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1305 |
| src/lib/services/whatsapp-agent.ts | parseQualificationJsonFromText | function | 2561-2582 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2682, src/lib/services/whatsapp-agent.ts:2813 |
| src/lib/services/whatsapp-agent.ts | safeParseQualificationCandidate | function | 2584-2631 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2575 |
| src/lib/services/whatsapp-agent.ts | findFirstBalancedJsonObject | function | 2633-2679 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2571, src/lib/services/whatsapp-agent.ts:2696 |
| src/lib/services/whatsapp-agent.ts | isInternalJsonPayload | function | 2681-2689 | no |  | 6 | src/lib/services/whatsapp-agent.ts:1063, src/lib/services/whatsapp-agent.ts:2718, src/lib/services/whatsapp-agent.ts:2812, src/lib/services/whatsapp-agent.ts:2822, src/lib/services/whatsapp-agent.ts:2861, src/lib/services/whatsapp-agent.ts:2867 |
| src/lib/services/whatsapp-agent.ts | stripInternalJsonFromLeadReply | function | 2691-2703 | no |  | 3 | src/lib/services/whatsapp-agent.ts:2714, src/lib/services/whatsapp-agent.ts:2716, src/lib/services/whatsapp-agent.ts:2821 |
| src/lib/services/whatsapp-agent.ts | buildReplyForParsedQualification | function | 2705-2731 | no |  | 2 | src/lib/services/whatsapp-agent.ts:2816, src/lib/services/whatsapp-agent.ts:2834 |
| src/lib/services/whatsapp-agent.ts | clampQualificationScore | function | 2733-2738 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2601 |
| src/lib/services/whatsapp-agent.ts | normalizeQualificationStatus | function | 2740-2754 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2602 |
| src/lib/services/whatsapp-agent.ts | normalizeQualificationNextAction | function | 2756-2770 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2606 |
| src/lib/services/whatsapp-agent.ts | normalizeQualificationExtractedInfo | function | 2772-2796 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2605 |
| src/lib/services/whatsapp-agent.ts | buildLeadFacingReply | function | 2798-2840 | no |  | 1 | src/lib/services/whatsapp-agent.ts:1043 |
| src/lib/services/whatsapp-agent.ts | ensureLeadFacingReply | function | 2842-2884 | no |  | 5 | src/lib/services/whatsapp-agent.ts:2815, src/lib/services/whatsapp-agent.ts:2823, src/lib/services/whatsapp-agent.ts:2827, src/lib/services/whatsapp-agent.ts:2833, src/lib/services/whatsapp-agent.ts:2839 |
| src/lib/services/whatsapp-agent.ts | isStarterQualificationReply | function | 2886-2890 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2862 |
| src/lib/services/whatsapp-agent.ts | buildKnowledgeBackedFallbackReply | function | 2892-2922 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2871 |
| src/lib/services/whatsapp-agent.ts | extractShortTopic | function | 2924-2932 | no |  | 1 | src/lib/services/whatsapp-agent.ts:2907 |
| src/lib/services/whatsapp-post-turn-decision.ts | WhatsAppRuntimeArchitecture | type | 19-19 | no |  | 3 | src/lib/services/whatsapp-post-turn-decision.ts:93, src/lib/services/whatsapp-post-turn-decision.ts:257, src/lib/services/whatsapp-post-turn-decision.ts:428 |
| src/lib/services/whatsapp-post-turn-decision.ts | WhatsAppToolResult | type | 20-20 | no |  | 3 | src/lib/services/whatsapp-post-turn-decision.ts:92, src/lib/services/whatsapp-post-turn-decision.ts:263, src/lib/services/whatsapp-post-turn-decision.ts:396 |
| src/lib/services/whatsapp-post-turn-decision.ts | WhatsAppLatencyTrace | type | 21-23 | no |  | 2 | src/lib/services/whatsapp-post-turn-decision.ts:96, src/lib/services/whatsapp-post-turn-decision.ts:226 |
| src/lib/services/whatsapp-post-turn-decision.ts | BookingDecision | type | 25-31 | no |  | 4 | src/lib/services/whatsapp-post-turn-decision.ts:52, src/lib/services/whatsapp-post-turn-decision.ts:343, src/lib/services/whatsapp-post-turn-decision.ts:371, src/lib/services/whatsapp-post-turn-decision.ts:426 |
| src/lib/services/whatsapp-post-turn-decision.ts | WhatsAppPostTurnDecision | type | 33-82 | yes |  | 9 | src/lib/services/whatsapp-agent.ts:1249, src/lib/services/whatsapp-agent.ts:1460, src/lib/services/whatsapp-post-turn-decision.ts:97, src/lib/services/whatsapp-post-turn-decision.ts:225, src/lib/services/whatsapp-post-turn-decision.ts:268, src/lib/services/whatsapp-post-turn-decision.ts:397, ... 3 more |
| src/lib/services/whatsapp-post-turn-decision.ts | logger | variable | 84-84 | no |  | 4 | src/lib/services/whatsapp-post-turn-decision.ts:188, src/lib/services/whatsapp-post-turn-decision.ts:198, src/lib/services/whatsapp-post-turn-decision.ts:206, src/lib/services/whatsapp-post-turn-decision.ts:244 |
| src/lib/services/whatsapp-post-turn-decision.ts | applyWhatsAppPostTurnLeadDecision | function | 86-219 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:419 |
| src/lib/services/whatsapp-post-turn-decision.ts | applyWhatsAppPostReplyAutomationDecision | function | 221-253 | yes |  | 1 | src/lib/services/whatsapp-agent.ts:469 |
| src/lib/services/whatsapp-post-turn-decision.ts | buildWhatsAppPostTurnDecision | function | 255-338 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:138 |
| src/lib/services/whatsapp-post-turn-decision.ts | decideDurableStatus | function | 340-365 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:275 |
| src/lib/services/whatsapp-post-turn-decision.ts | decideBookingPolicy | function | 367-392 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:270 |
| src/lib/services/whatsapp-post-turn-decision.ts | decideHandoff | function | 394-422 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:280 |
| src/lib/services/whatsapp-post-turn-decision.ts | decideAutomation | function | 424-475 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:284 |
| src/lib/services/whatsapp-post-turn-decision.ts | recordWhatsAppPostTurnDecisionTimeline | function | 477-527 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:177 |
| src/lib/services/whatsapp-post-turn-decision.ts | hasBookingIntent | function | 529-551 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:382 |
| src/lib/services/whatsapp-post-turn-decision.ts | normalizeHandoffReason | function | 553-563 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:402 |
| src/lib/services/whatsapp-post-turn-decision.ts | clampScore | function | 565-568 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:269 |
| src/lib/services/whatsapp-post-turn-decision.ts | toTimelineJsonValue | function | 570-584 | no |  | 1 | src/lib/services/whatsapp-post-turn-decision.ts:335 |
| src/lib/session.ts | getCurrentUser | function | 6-10 | yes |  | 88 | src/app/api/account/route.ts:9, src/app/api/account/route.ts:75, src/app/api/agents/[agentId]/route.ts:15, src/app/api/ai-traces/[traceId]/route.ts:12, src/app/api/ai-traces/route.ts:8, src/app/api/analytics/route.ts:6, ... 82 more |
| src/lib/session.ts | requireUser | function | 12-16 | yes |  | 2 | src/lib/session.ts:19, src/lib/session.ts:49 |
| src/lib/session.ts | getCurrentWorkspace | function | 18-46 | yes |  | 0 |  |
| src/lib/session.ts | requireWorkspaceAccess | function | 48-62 | yes |  | 0 |  |
| src/lib/session.ts | getWorkspaceForAPI | function | 68-86 | yes |  | 27 | src/app/api/account/route.ts:78, src/app/api/analytics/route.ts:9, src/app/api/audit-logs/route.ts:9, src/app/api/automation/health/route.ts:20, src/app/api/bookings/[id]/route.ts:107, src/app/api/bookings/route.ts:108, ... 21 more |
| src/lib/settings-readiness.ts | ReadinessStatus | type | 8-8 | yes |  | 1 | src/lib/settings-readiness.ts:13 |
| src/lib/settings-readiness.ts | WorkspaceReadinessCheck | type | 10-16 | yes |  | 5 | src/lib/settings-readiness.ts:27, src/lib/settings-readiness.ts:80, src/lib/settings-readiness.ts:266, src/lib/settings-readiness.ts:267, src/lib/settings-readiness.ts:272 |
| src/lib/settings-readiness.ts | WorkspaceReadinessReport | type | 18-28 | yes |  | 1 | src/lib/settings-readiness.ts:32 |
| src/lib/settings-readiness.ts | getWorkspaceReadinessReport | function | 30-263 | yes |  | 1 | src/app/api/settings/readiness/route.ts:21 |
| src/lib/settings-readiness.ts | pushCheck | function | 265-270 | no |  | 11 | src/lib/settings-readiness.ts:82, src/lib/settings-readiness.ts:95, src/lib/settings-readiness.ts:123, src/lib/settings-readiness.ts:133, src/lib/settings-readiness.ts:151, src/lib/settings-readiness.ts:165, ... 5 more |
| src/lib/settings-readiness.ts | summarize | function | 272-279 | no |  | 1 | src/lib/settings-readiness.ts:252 |
| src/lib/settings-readiness.ts | isBlockingCheck | function | 281-294 | no |  | 1 | src/lib/settings-readiness.ts:254 |
| src/lib/settings-readiness.ts | getKnowledgeReadinessStats | function | 296-336 | no |  | 1 | src/lib/settings-readiness.ts:55 |
| src/lib/storage-safety.ts | isHostedEphemeralRuntime | function | 1-3 | yes |  | 1 | src/lib/storage-safety.ts:8 |
| src/lib/storage-safety.ts | isStrictProductionStorageMode | function | 5-10 | yes |  | 11 | src/app/api/admin/system-health/route.ts:74, src/app/api/knowledge-base/upload/route.ts:455, src/app/api/knowledge-base/upload/route.ts:468, src/lib/business-asset-storage.ts:64, src/lib/business-assets.ts:83, src/lib/business-assets.ts:89, ... 5 more |
| src/lib/storage-safety.ts | getDurableStorageRequirementMessage | function | 12-14 | yes |  | 3 | src/lib/business-asset-storage.ts:66, src/lib/conversation-media.ts:241, src/lib/knowledge-storage.ts:63 |
| src/lib/stripe.ts | PlanConfig | interface | 1-15 | yes |  | 3 | src/lib/stripe.ts:19, src/lib/stripe.ts:29, src/lib/stripe.ts:88 |
| src/lib/stripe.ts | TRIAL_DAYS | variable | 17-17 | yes |  | 0 |  |
| src/lib/stripe.ts | INTERNAL_LIMITS | variable | 19-27 | no |  | 2 | src/lib/stripe.ts:34, src/lib/stripe.ts:93 |
| src/lib/stripe.ts | PLANS | variable | 29-42 | yes |  | 0 |  |
| src/lib/stripe.ts | getStripeClient | function | 44-46 | yes |  | 0 |  |
| src/lib/stripe.ts | createOrGetStripeCustomer | function | 48-50 | yes |  | 0 |  |
| src/lib/stripe.ts | createCheckoutSession | function | 52-54 | yes |  | 0 |  |
| src/lib/stripe.ts | createPortalSession | function | 56-58 | yes |  | 0 |  |
| src/lib/stripe.ts | getWorkspacePlan | function | 60-62 | yes |  | 2 | src/app/api/knowledge-base/route.ts:43, src/app/api/sequences/route.ts:89 |
| src/lib/stripe.ts | TrialInfo | interface | 64-70 | yes |  | 1 | src/lib/stripe.ts:72 |
| src/lib/stripe.ts | getTrialInfo | function | 72-80 | yes |  | 0 |  |
| src/lib/stripe.ts | createTrialSubscription | function | 82-84 | yes |  | 0 |  |
| src/lib/stripe.ts | checkPlanLimit | function | 86-97 | yes |  | 2 | src/app/api/knowledge-base/route.ts:50, src/app/api/sequences/route.ts:96 |
| src/lib/supabase-storage.ts | MANAGED_STORAGE_BUCKET_SPECS | variable | 3-45 | yes |  | 2 | src/lib/supabase-storage.ts:48, src/lib/supabase-storage.ts:134 |
| src/lib/supabase-storage.ts | ManagedStorageBucketName | type | 47-48 | yes |  | 3 | src/lib/supabase-storage.ts:79, src/lib/supabase-storage.ts:101, src/lib/supabase-storage.ts:131 |
| src/lib/supabase-storage.ts | ManagedStorageBucketStatus | type | 50-55 | no |  | 1 | src/lib/supabase-storage.ts:103 |
| src/lib/supabase-storage.ts | StorageBucketEnsureCache | type | 57-57 | no |  | 1 | src/lib/supabase-storage.ts:61 |
| src/lib/supabase-storage.ts | getSupabaseServiceClient | function | 65-76 | yes |  | 6 | src/app/api/admin/system-health/route.ts:151, src/app/api/knowledge-base/upload/route.ts:33, src/lib/business-assets.ts:28, src/lib/conversation-media.ts:209, src/lib/supabase-storage.ts:80, src/lib/supabase-storage.ts:102 |
| src/lib/supabase-storage.ts | ensureManagedStorageBucket | function | 78-98 | yes |  | 3 | src/app/api/knowledge-base/upload/route.ts:421, src/lib/business-assets.ts:67, src/lib/conversation-media.ts:210 |
| src/lib/supabase-storage.ts | inspectManagedStorageBucket | function | 100-128 | yes |  | 4 | src/app/api/admin/system-health/route.ts:153, src/app/api/admin/system-health/route.ts:154, src/lib/supabase-storage.ts:135, src/lib/supabase-storage.ts:153 |
| src/lib/supabase-storage.ts | ensureManagedStorageBucketInner | function | 130-178 | no |  | 1 | src/lib/supabase-storage.ts:89 |
| src/lib/supabase-storage.ts | sameMimeTypeSet | function | 180-194 | no |  | 1 | src/lib/supabase-storage.ts:158 |
| src/lib/supabase-storage.ts | isBucketMissingError | function | 196-199 | no |  | 1 | src/lib/supabase-storage.ts:107 |
| src/lib/supabase-storage.ts | isBucketAlreadyExistsError | function | 201-204 | no |  | 1 | src/lib/supabase-storage.ts:144 |
| src/lib/supabase-storage.ts | getEnsureCache | function | 206-212 | no |  | 1 | src/lib/supabase-storage.ts:83 |
| src/lib/test-simulator/auth.ts | SimulationType | type | 7-13 | yes |  | 3 | src/lib/test-simulator/auth.ts:20, src/lib/test-simulator/auth.ts:29, src/lib/test-simulator/auth.ts:30 |
| src/lib/test-simulator/auth.ts | SimulatorActor | type | 15-18 | yes |  | 4 | src/lib/test-simulator/auth.ts:45, src/lib/test-simulator/auth.ts:56, src/lib/test-simulator/auth.ts:79, src/lib/test-simulator/auth.ts:100 |
| src/lib/test-simulator/auth.ts | ADVANCED_PRODUCTION_SIMULATION_TYPES | variable | 20-23 | no |  | 1 | src/lib/test-simulator/auth.ts:30 |
| src/lib/test-simulator/auth.ts | isProduction | function | 25-27 | yes |  | 4 | src/lib/test-simulator/auth.ts:39, src/lib/test-simulator/auth.ts:104, src/lib/test-simulator/auth.ts:122, src/lib/test-simulator/whatsapp.ts:51 |
| src/lib/test-simulator/auth.ts | isAdvancedProductionSimulationType | function | 29-31 | no |  | 1 | src/lib/test-simulator/auth.ts:104 |
| src/lib/test-simulator/auth.ts | isAdvancedProductionSimulationEnabled | function | 33-35 | no |  | 1 | src/lib/test-simulator/auth.ts:105 |
| src/lib/test-simulator/auth.ts | requireSimulatorActor | function | 37-57 | yes |  | 1 | src/app/api/test/simulate/route.ts:15 |
| src/lib/test-simulator/auth.ts | resolveWorkspaceIdForAuthorization | function | 59-76 | no |  | 1 | src/lib/test-simulator/auth.ts:116 |
| src/lib/test-simulator/auth.ts | assertSimulationAccess | function | 78-97 | no |  | 1 | src/lib/test-simulator/auth.ts:133 |
| src/lib/test-simulator/auth.ts | authorizeSimulationRequest | function | 99-148 | yes |  | 1 | src/app/api/test/simulate/route.ts:34 |
| src/lib/test-simulator/demo-conversation.ts | DEMO_SCENARIOS | variable | 7-52 | no |  | 2 | src/lib/test-simulator/demo-conversation.ts:81, src/lib/test-simulator/demo-conversation.ts:86 |
| src/lib/test-simulator/demo-conversation.ts | handleDemoConversation | function | 54-221 | yes |  | 1 | src/app/api/test/simulate/route.ts:49 |
| src/lib/test-simulator/fixtures.ts | SimulationFixture | type | 6-19 | yes |  | 3 | src/lib/test-simulator/fixtures.ts:331, src/lib/test-simulator/fixtures.ts:551, src/lib/test-simulator/sequence-smoke.ts:82 |
| src/lib/test-simulator/fixtures.ts | ensureSimulationFixture | function | 21-238 | yes |  | 2 | src/lib/test-simulator/full-customer-journey.ts:28, src/lib/test-simulator/sequence-smoke.ts:37 |
| src/lib/test-simulator/fixtures.ts | ensureSimulationTemplate | function | 240-309 | no |  | 1 | src/lib/test-simulator/fixtures.ts:222 |
| src/lib/test-simulator/fixtures.ts | ensureSimulationSequences | function | 311-570 | no |  | 1 | src/lib/test-simulator/fixtures.ts:223 |
| src/lib/test-simulator/fixtures.ts | recreateSimulationSequence | function | 572-623 | no |  | 1 | src/lib/test-simulator/fixtures.ts:559 |
| src/lib/test-simulator/fixtures.ts | resetLeadState | function | 625-660 | yes |  | 2 | src/lib/test-simulator/full-customer-journey.ts:34, src/lib/test-simulator/sequence-smoke.ts:119 |
| src/lib/test-simulator/fixtures.ts | callVapiToolRoute | function | 662-683 | yes |  | 6 | src/lib/test-simulator/full-customer-journey.ts:114, src/lib/test-simulator/full-customer-journey.ts:141, src/lib/test-simulator/full-customer-journey.ts:167, src/lib/test-simulator/full-customer-journey.ts:197, src/lib/test-simulator/full-customer-journey.ts:226, src/lib/test-simulator/sequence-smoke.ts:219 |
| src/lib/test-simulator/full-customer-journey.ts | handleFullCustomerJourney | function | 16-346 | yes |  | 1 | src/app/api/test/simulate/route.ts:51 |
| src/lib/test-simulator/inspection.ts | buildLeadInspectionData | function | 4-128 | yes |  | 2 | src/lib/test-simulator/inspection.ts:205, src/lib/test-simulator/sequence-smoke.ts:275 |
| src/lib/test-simulator/inspection.ts | buildWorkspaceInspectionData | function | 130-191 | no |  | 1 | src/lib/test-simulator/inspection.ts:218 |
| src/lib/test-simulator/inspection.ts | handleCheckStatus | function | 194-220 | yes |  | 1 | src/app/api/test/simulate/route.ts:55 |
| src/lib/test-simulator/sequence-smoke.ts | SequenceSmokeFlow | type | 14-14 | yes |  | 5 | src/lib/test-simulator/sequence-smoke.ts:16, src/lib/test-simulator/sequence-smoke.ts:24, src/lib/test-simulator/sequence-smoke.ts:42, src/lib/test-simulator/sequence-smoke.ts:55, src/lib/test-simulator/sequence-smoke.ts:83 |
| src/lib/test-simulator/sequence-smoke.ts | SEQUENCE_SMOKE_FLOWS | variable | 16-20 | no |  | 3 | src/lib/test-simulator/sequence-smoke.ts:41, src/lib/test-simulator/sequence-smoke.ts:47, src/lib/test-simulator/sequence-smoke.ts:54 |
| src/lib/test-simulator/sequence-smoke.ts | handleSequenceSmokeTest | function | 22-78 | yes |  | 1 | src/app/api/test/simulate/route.ts:53 |
| src/lib/test-simulator/sequence-smoke.ts | runSequenceSmokeFlow | function | 80-277 | no |  | 1 | src/lib/test-simulator/sequence-smoke.ts:60 |
| src/lib/test-simulator/sequence-smoke.ts | runSequenceCronSimulation | function | 279-299 | no |  | 1 | src/lib/test-simulator/sequence-smoke.ts:194 |
| src/lib/test-simulator/vapi.ts | handleVapiSimulation | function | 7-128 | yes |  | 1 | src/app/api/test/simulate/route.ts:47 |
| src/lib/test-simulator/whatsapp.ts | getSimulatorDeliveryReadiness | function | 8-62 | yes |  | 2 | src/lib/test-simulator/demo-conversation.ts:97, src/lib/test-simulator/whatsapp.ts:135 |
| src/lib/test-simulator/whatsapp.ts | handleWhatsAppSimulation | function | 64-215 | yes |  | 3 | src/app/api/test/simulate/route.ts:45, src/lib/test-simulator/full-customer-journey.ts:36, src/lib/test-simulator/full-customer-journey.ts:60 |
| src/lib/tokens.ts | EMAIL_VERIFICATION_EXPIRY_HOURS | variable | 4-4 | no |  | 1 | src/lib/tokens.ts:26 |
| src/lib/tokens.ts | generateSecureToken | function | 6-8 | no |  | 1 | src/lib/tokens.ts:19 |
| src/lib/tokens.ts | hashToken | function | 10-12 | no |  | 2 | src/lib/tokens.ts:20, src/lib/tokens.ts:34 |
| src/lib/tokens.ts | createEmailVerificationToken | function | 14-31 | yes |  | 1 | src/app/api/auth/resend-verification/route.ts:41 |
| src/lib/tokens.ts | validateEmailVerificationToken | function | 33-62 | yes |  | 1 | src/app/api/auth/verify-email/route.ts:26 |
| src/lib/upload-validation.ts | SafeImageFile | type | 1-4 | yes |  | 1 | src/lib/upload-validation.ts:32 |
| src/lib/upload-validation.ts | KnowledgeSourceType | type | 6-6 | yes |  | 1 | src/lib/upload-validation.ts:71 |
| src/lib/upload-validation.ts | TEXT_CONTROL_CHAR_LIMIT | variable | 8-8 | no |  | 1 | src/lib/upload-validation.ts:129 |
| src/lib/upload-validation.ts | sanitizeStoredFileName | function | 10-19 | yes |  | 4 | src/app/api/knowledge-base/upload/route.ts:154, src/lib/conversation-media.ts:202, src/lib/upload-validation.ts:26, src/lib/upload-validation.ts:108 |
| src/lib/upload-validation.ts | normalizeFileNameExtension | function | 21-30 | yes |  | 2 | src/app/api/knowledge-base/upload/route.ts:196, src/lib/business-assets.ts:56 |
| src/lib/upload-validation.ts | inspectImageFileBuffer | function | 32-65 | yes |  | 1 | src/lib/business-assets.ts:50 |
| src/lib/upload-validation.ts | inspectKnowledgeFile | function | 67-101 | yes |  | 1 | src/app/api/knowledge-base/upload/route.ts:174 |
| src/lib/upload-validation.ts | safeContentDispositionInline | function | 103-110 | yes |  | 2 | src/app/api/assets/public/[token]/route.ts:50, src/app/api/conversations/media/[...path]/route.ts:40 |
| src/lib/upload-validation.ts | isLikelyTextBuffer | function | 112-130 | no |  | 1 | src/lib/upload-validation.ts:80 |
| src/lib/user-credentials.ts | LOGIN_ID_PATTERN | variable | 3-3 | no |  | 1 | src/lib/user-credentials.ts:12 |
| src/lib/user-credentials.ts | EMAIL_PATTERN | variable | 4-4 | no |  | 1 | src/lib/user-credentials.ts:29 |
| src/lib/user-credentials.ts | normalizeLoginId | function | 6-8 | yes |  | 4 | src/lib/admin-user.ts:18, src/lib/admin-user.ts:23, src/lib/auth.ts:46, src/lib/user-credentials.ts:11 |
| src/lib/user-credentials.ts | validateLoginId | function | 10-21 | yes |  | 2 | src/app/api/admin/customers/[id]/members/[memberId]/route.ts:88, src/app/api/admin/customers/[id]/members/route.ts:86 |
| src/lib/user-credentials.ts | normalizeEmail | function | 23-25 | yes |  | 1 | src/lib/user-credentials.ts:28 |
| src/lib/user-credentials.ts | validateEmailAddress | function | 27-37 | yes |  | 2 | src/app/api/admin/customers/[id]/members/[memberId]/route.ts:71, src/app/api/admin/customers/[id]/members/route.ts:102 |
| src/lib/user-credentials.ts | validatePasswordStrength | function | 39-55 | yes |  | 2 | src/app/api/admin/customers/[id]/members/[memberId]/route.ts:114, src/app/api/admin/customers/[id]/members/route.ts:97 |
| src/lib/user-credentials.ts | hashPassword | function | 57-59 | yes |  | 2 | src/app/api/admin/customers/[id]/members/[memberId]/route.ts:118, src/app/api/admin/customers/[id]/members/route.ts:138 |
| src/lib/utils.ts | cn | function | 4-6 | yes |  | 31 | src/app/(admin)/admin/AdminShell.tsx:61, src/app/(admin)/admin/AdminShell.tsx:94, src/app/(admin)/admin/AdminShell.tsx:134, src/app/(admin)/admin/AdminShell.tsx:142, src/app/(dashboard)/dashboard/page.tsx:272, src/app/(dashboard)/dashboard/page.tsx:316, ... 25 more |
| src/lib/utils.ts | formatPhoneNumber | function | 8-18 | yes |  | 0 |  |
| src/lib/utils.ts | generateSlug | function | 20-26 | yes |  | 1 | src/app/api/admin/customers/route.ts:77 |
| src/lib/utils.ts | truncate | function | 28-31 | yes |  | 7 | src/components/agents/agent-transparency-client.tsx:642, src/components/agents/agent-transparency-client.tsx:736, src/components/agents/agent-transparency-client.tsx:774, src/components/agents/agent-transparency-client.tsx:775, src/components/agents/agent-transparency-client.tsx:812, src/components/agents/agent-transparency-client.tsx:853, ... 1 more |
| src/lib/vapi-events.ts | logger | variable | 10-10 | no |  | 4 | src/lib/vapi-events.ts:48, src/lib/vapi-events.ts:77, src/lib/vapi-events.ts:189, src/lib/vapi-events.ts:225 |
| src/lib/vapi-events.ts | VapiServerMessage | type | 12-44 | yes |  | 13 | src/app/api/webhooks/vapi/route.ts:20, src/app/api/webhooks/vapi/route.ts:27, src/app/api/webhooks/vapi/route.ts:40, src/app/api/webhooks/vapi/route.ts:91, src/lib/vapi-events.ts:46, src/lib/vapi-events.ts:187, ... 7 more |
| src/lib/vapi-events.ts | processVapiServerMessage | function | 46-180 | yes |  | 3 | src/lib/automation/process.ts:134, src/lib/automation/process.ts:157, src/lib/test-simulator/vapi.ts:112 |
| src/lib/vapi-events.ts | enrichVapiAnalysis | function | 182-281 | no |  | 1 | src/lib/vapi-events.ts:160 |
| src/lib/vapi-events.ts | mapVapiStatus | function | 283-297 | no |  | 2 | src/lib/vapi-events.ts:123, src/lib/vapi-events.ts:131 |
| src/lib/vapi-events.ts | mapEndedReasonToStatus | function | 299-310 | no |  | 2 | src/lib/vapi-events.ts:146, src/lib/vapi-events.ts:242 |
| src/lib/vapi-events.ts | deriveOutcome | function | 312-338 | no |  | 1 | src/lib/vapi-events.ts:216 |
| src/lib/vapi-events.ts | buildVapiBookingRequest | function | 340-352 | no |  | 1 | src/lib/vapi-events.ts:252 |
| src/lib/vapi-events.ts | isTranscriptMessage | function | 354-359 | no |  | 1 | src/lib/vapi-events.ts:86 |
| src/lib/vapi-events.ts | resolveTranscriptEventLine | function | 361-373 | no |  | 1 | src/lib/vapi-events.ts:87 |
| src/lib/vapi-events.ts | appendTranscriptFragment | function | 375-390 | no |  | 1 | src/lib/vapi-events.ts:99 |
| src/lib/vapi-events.ts | resolveMessageTranscript | function | 392-397 | no |  | 2 | src/lib/vapi-events.ts:137, src/lib/vapi-events.ts:218 |
| src/lib/vapi-events.ts | resolveTranscriptText | function | 399-434 | no |  | 4 | src/lib/vapi-events.ts:219, src/lib/vapi-events.ts:362, src/lib/vapi-events.ts:394, src/lib/vapi-events.ts:395 |
| src/lib/vapi-events.ts | resolveArtifactMessages | function | 436-440 | no |  | 2 | src/lib/vapi-events.ts:154, src/lib/vapi-events.ts:224 |
| src/lib/vapi-events.ts | resolveMessageRecordingUrl | function | 442-448 | no |  | 2 | src/lib/vapi-events.ts:138, src/lib/vapi-events.ts:221 |
| src/lib/vapi-events.ts | resolveRecordingUrl | function | 450-480 | no |  | 5 | src/lib/vapi-events.ts:222, src/lib/vapi-events.ts:444, src/lib/vapi-events.ts:445, src/lib/vapi-events.ts:446, src/lib/vapi-events.ts:473 |
| src/lib/vapi-events.ts | resolveEndedAt | function | 482-490 | no |  | 2 | src/lib/vapi-events.ts:141, src/lib/vapi-events.ts:248 |
| src/lib/vapi-events.ts | resolveCallDurationSeconds | function | 492-520 | no |  | 2 | src/lib/vapi-events.ts:142, src/lib/vapi-events.ts:223 |
| src/lib/vapi-events.ts | asRecord | function | 522-526 | no |  | 4 | src/lib/vapi-events.ts:84, src/lib/vapi-events.ts:215, src/lib/vapi-events.ts:414, src/lib/vapi-events.ts:455 |
| src/lib/vapi-events.ts | readString | function | 528-531 | no |  | 17 | src/lib/vapi-events.ts:140, src/lib/vapi-events.ts:345, src/lib/vapi-events.ts:346, src/lib/vapi-events.ts:347, src/lib/vapi-events.ts:349, src/lib/vapi-events.ts:350, ... 11 more |
| src/lib/vapi-phone.ts | E164_PHONE_PATTERN | variable | 1-1 | no |  | 1 | src/lib/vapi-phone.ts:17 |
| src/lib/vapi-phone.ts | normalizeVapiCustomerNumber | function | 3-18 | yes |  | 2 | src/lib/vapi.ts:125, src/lib/vapi.ts:289 |
| src/lib/vapi-placeholders.ts | PromptVariableDefinition | type | 1-5 | yes |  | 3 | src/lib/prompt-config.ts:4, src/lib/prompt-config.ts:4, src/lib/vapi-placeholders.ts:10 |
| src/lib/vapi-placeholders.ts | PromptVariableGroup | type | 7-11 | yes |  | 3 | src/lib/prompt-config.ts:5, src/lib/prompt-config.ts:38, src/lib/vapi-placeholders.ts:53 |
| src/lib/vapi-placeholders.ts | VAPI_OUTBOUND_VARIABLE_KEYS | variable | 13-51 | yes |  | 2 | src/lib/vapi.ts:96, src/lib/vapi.ts:1095 |
| src/lib/vapi-placeholders.ts | VAPI_PROMPT_VARIABLE_GROUPS | variable | 53-331 | yes |  | 3 | src/app/api/integrations/vapi/metadata/route.ts:169, src/lib/prompt-config.ts:7, src/lib/prompt-config.ts:7 |
| src/lib/vapi-simulator-auth.ts | SIMULATOR_VAPI_SERVER_SECRET | variable | 1-1 | no |  | 2 | src/lib/vapi-simulator-auth.ts:17, src/lib/vapi-simulator-auth.ts:18 |
| src/lib/vapi-simulator-auth.ts | resolveSimulatorVapiServerSecret | function | 3-19 | yes |  | 1 | src/lib/test-simulator/fixtures.ts:667 |
| src/lib/vapi-tooling.ts | VapiToolCall | type | 3-13 | yes |  | 13 | src/lib/services/vapi-tool-handler.ts:24, src/lib/services/vapi-tool-handler.ts:40, src/lib/services/vapi-tool-handler.ts:43, src/lib/services/vapi-tool-handler.ts:59, src/lib/services/vapi-tool-handler.ts:114, src/lib/vapi-tooling.ts:17, ... 7 more |
| src/lib/vapi-tooling.ts | MAX_TOOL_RESULT_CHARS | variable | 15-15 | no |  | 3 | src/lib/vapi-tooling.ts:127, src/lib/vapi-tooling.ts:131, src/lib/vapi-tooling.ts:133 |
| src/lib/vapi-tooling.ts | getVapiToolCalls | function | 17-21 | yes |  | 2 | src/app/api/vapi/tools/finalize-call/route.ts:50, src/lib/services/vapi-tool-handler.ts:207 |
| src/lib/vapi-tooling.ts | getVapiToolName | function | 23-25 | yes |  | 4 | src/app/api/vapi/tools/finalize-call/route.ts:66, src/lib/services/vapi-tool-handler.ts:119, src/lib/services/vapi-tool-handler.ts:288, src/lib/vapi-tooling.ts:113 |
| src/lib/vapi-tooling.ts | getVapiToolArgs | function | 27-45 | yes |  | 3 | src/app/api/vapi/tools/finalize-call/route.ts:71, src/lib/services/vapi-tool-handler.ts:297, src/lib/vapi-tooling.ts:66 |
| src/lib/vapi-tooling.ts | getVapiCallMetadata | function | 47-51 | yes |  | 1 | src/lib/vapi-tooling.ts:59 |
| src/lib/vapi-tooling.ts | getVapiContextValue | function | 53-79 | yes |  | 6 | src/app/api/vapi/tools/finalize-call/route.ts:51, src/app/api/vapi/tools/finalize-call/route.ts:52, src/lib/services/vapi-tool-handler.ts:153, src/lib/services/vapi-tool-handler.ts:154, src/lib/services/vapi-tool-handler.ts:210, src/lib/services/vapi-tool-handler.ts:216 |
| src/lib/vapi-tooling.ts | vapiToolResult | function | 81-89 | yes |  | 3 | src/app/api/vapi/tools/finalize-call/route.ts:79, src/lib/services/vapi-tool-handler.ts:304, src/lib/vapi-tooling.ts:102 |
| src/lib/vapi-tooling.ts | vapiToolError | function | 91-99 | yes |  | 5 | src/app/api/vapi/tools/finalize-call/route.ts:82, src/lib/services/vapi-tool-handler.ts:120, src/lib/services/vapi-tool-handler.ts:307, src/lib/vapi-tooling.ts:102, src/lib/vapi-tooling.ts:121 |
| src/lib/vapi-tooling.ts | vapiToolResultsResponse | function | 101-105 | yes |  | 4 | src/app/api/vapi/tools/finalize-call/route.ts:92, src/lib/services/vapi-tool-handler.ts:253, src/lib/services/vapi-tool-handler.ts:319, src/lib/vapi-tooling.ts:120 |
| src/lib/vapi-tooling.ts | vapiToolErrorResponse | function | 107-123 | yes |  | 4 | src/app/api/vapi/tools/finalize-call/route.ts:56, src/lib/services/vapi-tool-handler.ts:226, src/lib/services/vapi-tool-handler.ts:245, src/lib/services/vapi-tool-handler.ts:274 |
| src/lib/vapi-tooling.ts | serializeVapiToolPayload | function | 125-135 | yes |  | 1 | src/lib/vapi-tooling.ts:87 |
| src/lib/vapi-tooling.ts | toVapiErrorMessage | function | 137-147 | yes |  | 1 | src/lib/vapi-tooling.ts:97 |
| src/lib/vapi-tooling.ts | sanitizeSingleLine | function | 149-151 | no |  | 1 | src/lib/vapi-tooling.ts:154 |
| src/lib/vapi-tooling.ts | truncateSingleLine | function | 153-160 | no |  | 6 | src/lib/vapi-tooling.ts:127, src/lib/vapi-tooling.ts:131, src/lib/vapi-tooling.ts:133, src/lib/vapi-tooling.ts:139, src/lib/vapi-tooling.ts:143, src/lib/vapi-tooling.ts:146 |
| src/lib/vapi-tooling.ts | asRecord | function | 162-166 | no |  | 7 | src/lib/vapi-tooling.ts:18, src/lib/vapi-tooling.ts:38, src/lib/vapi-tooling.ts:44, src/lib/vapi-tooling.ts:48, src/lib/vapi-tooling.ts:49, src/lib/vapi-tooling.ts:50, ... 1 more |
| src/lib/vapi-tooling.ts | findStringValue | function | 168-177 | no |  | 3 | src/lib/vapi-tooling.ts:60, src/lib/vapi-tooling.ts:67, src/lib/vapi-tooling.ts:73 |
| src/lib/vapi.ts | VAPI_API_BASE | variable | 12-12 | no |  | 1 | src/lib/vapi.ts:682 |
| src/lib/vapi.ts | VAPI_TOOL_TIMEOUT_SECONDS | variable | 13-13 | no |  | 5 | src/lib/vapi.ts:734, src/lib/vapi.ts:819, src/lib/vapi.ts:860, src/lib/vapi.ts:909, src/lib/vapi.ts:973 |
| src/lib/vapi.ts | VAPI_MEMORY_TOOL_TIMEOUT_SECONDS | variable | 14-14 | no |  | 1 | src/lib/vapi.ts:765 |
| src/lib/vapi.ts | VAPI_TOOL_MAX_TOKENS | variable | 15-15 | no |  | 6 | src/lib/vapi.ts:704, src/lib/vapi.ts:746, src/lib/vapi.ts:777, src/lib/vapi.ts:831, src/lib/vapi.ts:872, src/lib/vapi.ts:921 |
| src/lib/vapi.ts | LeadContext | type | 17-27 | yes |  | 1 | src/lib/vapi.ts:259 |
| src/lib/vapi.ts | VapiConfigShape | type | 29-48 | yes |  | 6 | src/lib/vapi.ts:102, src/lib/vapi.ts:347, src/lib/vapi.ts:551, src/lib/vapi.ts:569, src/lib/vapi.ts:584, src/lib/vapi.ts:980 |
| src/lib/vapi.ts | UnifiedContextShape | type | 50-94 | yes |  | 2 | src/lib/vapi.ts:260, src/lib/vapi.ts:1068 |
| src/lib/vapi.ts | VapiOutboundVariableKey | type | 96-96 | no |  | 2 | src/lib/vapi.ts:97, src/lib/vapi.ts:1093 |
| src/lib/vapi.ts | VapiOutboundVariableValues | type | 97-97 | no |  | 2 | src/lib/vapi.ts:1094, src/lib/vapi.ts:1099 |
| src/lib/vapi.ts | ProvisionAssistantInput | type | 99-105 | no |  | 2 | src/lib/vapi.ts:202, src/lib/vapi.ts:432 |
| src/lib/vapi.ts | CreateCallInput | type | 107-118 | no |  | 1 | src/lib/vapi.ts:120 |
| src/lib/vapi.ts | createVapiCall | function | 120-170 | yes |  | 1 | src/lib/services/vapi-calls.ts:266 |
| src/lib/vapi.ts | getVapiCall | function | 172-199 | yes |  | 1 | src/lib/vapi-events.ts:213 |
| src/lib/vapi.ts | provisionWorkspaceVapiAssistant | function | 201-234 | yes |  | 3 | src/app/api/settings/route.ts:631, src/app/api/settings/route.ts:845, src/lib/services/vapi-calls.ts:238 |
| src/lib/vapi.ts | listWorkspaceKnowledgeCatalog | function | 236-254 | yes |  | 1 | src/lib/vapi.ts:262 |
| src/lib/vapi.ts | buildOutboundAssistantOverrides | function | 256-344 | yes |  | 3 | src/app/api/prompt-preview/route.ts:143, src/lib/agent-transparency.ts:490, src/lib/services/vapi-calls.ts:170 |
| src/lib/vapi.ts | buildBrowserAssistant | function | 346-401 | yes |  | 1 | src/app/api/vapi/browser-assistant/route.ts:43 |
| src/lib/vapi.ts | verifyVapiRequest | function | 403-430 | yes |  | 3 | src/app/api/vapi/tools/finalize-call/route.ts:33, src/app/api/webhooks/vapi/route.ts:93, src/lib/services/vapi-tool-handler.ts:136 |
| src/lib/vapi.ts | buildSavedAssistant | function | 432-548 | no |  | 1 | src/lib/vapi.ts:209 |
| src/lib/vapi.ts | buildVoiceMessageTemplates | function | 550-566 | yes |  | 4 | src/app/api/prompt-preview/route.ts:169, src/app/api/prompt-preview/route.ts:209, src/lib/agent-transparency.ts:447, src/lib/vapi.ts:445 |
| src/lib/vapi.ts | buildVoicePromptTemplate | function | 568-581 | yes |  | 4 | src/app/api/prompt-preview/route.ts:163, src/app/api/prompt-preview/route.ts:203, src/lib/agent-transparency.ts:337, src/lib/vapi.ts:439 |
| src/lib/vapi.ts | buildVoiceBasePromptTemplate | function | 583-640 | yes |  | 2 | src/lib/agent-transparency.ts:324, src/lib/vapi.ts:576 |
| src/lib/vapi.ts | createVapiAssistant | function | 642-650 | no |  | 1 | src/lib/vapi.ts:222 |
| src/lib/vapi.ts | updateVapiAssistant | function | 652-661 | no |  | 1 | src/lib/vapi.ts:221 |
| src/lib/vapi.ts | updateVapiPhoneNumber | function | 663-672 | no |  | 1 | src/lib/vapi.ts:225 |
| src/lib/vapi.ts | vapiRequest | function | 674-697 | no |  | 5 | src/lib/vapi.ts:166, src/lib/vapi.ts:196, src/lib/vapi.ts:646, src/lib/vapi.ts:657, src/lib/vapi.ts:668 |
| src/lib/vapi.ts | buildKnowledgeLookupTool | function | 699-739 | no |  | 1 | src/lib/vapi.ts:450 |
| src/lib/vapi.ts | buildInteractionMemoryTool | function | 741-770 | no |  | 2 | src/lib/vapi.ts:449, src/lib/vapi.ts:452 |
| src/lib/vapi.ts | buildBookingTool | function | 772-824 | no |  | 1 | src/lib/vapi.ts:455 |
| src/lib/vapi.ts | buildHumanHandoffTool | function | 826-865 | no |  | 1 | src/lib/vapi.ts:458 |
| src/lib/vapi.ts | buildLeadStatusTool | function | 867-914 | no |  | 1 | src/lib/vapi.ts:461 |
| src/lib/vapi.ts | buildFinalizeCallTool | function | 916-978 | no |  | 1 | src/lib/vapi.ts:463 |
| src/lib/vapi.ts | buildTranscriberConfig | function | 980-1014 | no |  | 2 | src/lib/vapi.ts:359, src/lib/vapi.ts:535 |
| src/lib/vapi.ts | buildVoiceToolRules | function | 1016-1066 | yes |  | 1 | src/lib/vapi.ts:590 |
| src/lib/vapi.ts | buildConversationExcerpt | function | 1068-1090 | no |  | 1 | src/lib/vapi.ts:269 |
| src/lib/vapi.ts | buildCompleteOutboundVariableValues | function | 1092-1100 | no |  | 1 | src/lib/vapi.ts:275 |
| src/lib/vapi.ts | buildKnowledgeCatalogText | function | 1102-1122 | no |  | 1 | src/lib/vapi.ts:340 |
| src/lib/vapi.ts | normalizeKeywords | function | 1124-1129 | no |  | 1 | src/lib/vapi.ts:988 |
| src/lib/vapi.ts | normalizeKeyterms | function | 1131-1133 | no |  | 1 | src/lib/vapi.ts:989 |
| src/lib/vapi.ts | truncateText | function | 1135-1141 | no |  | 2 | src/lib/vapi.ts:268, src/lib/vapi.ts:1079 |
| src/lib/voice-tool-security.ts | assertLeadBelongsToWorkspace | function | 4-24 | yes |  | 5 | src/app/api/vapi/tools/interaction-memory/route.ts:61, src/app/api/vapi/tools/rag/route.ts:38, src/app/api/vapi/tools/rag/route.ts:120, src/lib/services/ai-calling-tool-operations.ts:403, src/lib/voice-tool-security.ts:30 |
| src/lib/voice-tool-security.ts | getWorkspaceAgentArchitectureForLead | function | 26-38 | yes |  | 3 | src/app/api/vapi/tools/book/route.ts:73, src/app/api/vapi/tools/handoff/route.ts:92, src/app/api/vapi/tools/lead-status/route.ts:22 |
| src/lib/whatsapp-embedded.ts | META_GRAPH_URL | variable | 5-5 | no |  | 5 | src/lib/whatsapp-embedded.ts:45, src/lib/whatsapp-embedded.ts:63, src/lib/whatsapp-embedded.ts:80, src/lib/whatsapp-embedded.ts:93, src/lib/whatsapp-embedded.ts:173 |
| src/lib/whatsapp-embedded.ts | logger | variable | 6-6 | no |  | 1 | src/lib/whatsapp-embedded.ts:156 |
| src/lib/whatsapp-embedded.ts | EmbeddedSignupExchangeResult | interface | 24-30 | no |  | 2 | src/lib/whatsapp-embedded.ts:42, src/lib/whatsapp-embedded.ts:115 |
| src/lib/whatsapp-embedded.ts | exchangeEmbeddedSignupCode | function | 36-108 | yes |  | 1 | src/app/api/whatsapp/embedded-signup/route.ts:37 |
| src/lib/whatsapp-embedded.ts | saveEmbeddedSignupResult | function | 113-163 | yes |  | 1 | src/app/api/whatsapp/embedded-signup/route.ts:43 |
| src/lib/whatsapp-embedded.ts | registerWebhook | function | 168-188 | yes |  | 0 |  |
| src/lib/whatsapp-embedded.ts | generateVerifyToken | function | 190-199 | no |  | 1 | src/lib/whatsapp-embedded.ts:121 |
| src/lib/whatsapp-inbound.ts | NormalizedWhatsAppInboundMessage | interface | 3-10 | yes |  | 7 | src/lib/whatsapp-inbound.ts:14, src/lib/whatsapp-inbound.ts:108, src/lib/whatsapp-inbound.ts:173, src/lib/whatsapp-inbound.ts:223, src/lib/whatsapp-inbound.ts:277, src/lib/whatsapp-inbound.ts:341, ... 1 more |
| src/lib/whatsapp-inbound.ts | normalizeInboundWhatsAppMessage | function | 12-89 | yes |  | 1 | src/app/api/webhooks/whatsapp/route.ts:489 |
| src/lib/whatsapp-inbound.ts | WhatsAppMediaPayload | type | 91-98 | no |  | 1 | src/lib/whatsapp-inbound.ts:102 |
| src/lib/whatsapp-inbound.ts | normalizeMediaPayload | function | 100-169 | no |  | 4 | src/lib/whatsapp-inbound.ts:32, src/lib/whatsapp-inbound.ts:36, src/lib/whatsapp-inbound.ts:40, src/lib/whatsapp-inbound.ts:44 |
| src/lib/whatsapp-inbound.ts | normalizeLocationMessage | function | 171-219 | no |  | 1 | src/lib/whatsapp-inbound.ts:66 |
| src/lib/whatsapp-inbound.ts | normalizeContactsMessage | function | 221-273 | no |  | 1 | src/lib/whatsapp-inbound.ts:68 |
| src/lib/whatsapp-inbound.ts | normalizeInteractiveMessage | function | 275-337 | no |  | 1 | src/lib/whatsapp-inbound.ts:70 |
| src/lib/whatsapp-inbound.ts | normalizeButtonMessage | function | 339-368 | no |  | 1 | src/lib/whatsapp-inbound.ts:72 |
| src/lib/whatsapp-inbound.ts | normalizeReactionMessage | function | 370-397 | no |  | 1 | src/lib/whatsapp-inbound.ts:74 |
| src/lib/whatsapp-inbound.ts | summarizeContactCard | function | 399-411 | no |  | 1 | src/lib/whatsapp-inbound.ts:225 |
| src/lib/whatsapp-inbound.ts | normalizeText | function | 413-419 | no |  | 36 | src/lib/whatsapp-inbound.ts:15, src/lib/whatsapp-inbound.ts:18, src/lib/whatsapp-inbound.ts:58, src/lib/whatsapp-inbound.ts:59, src/lib/whatsapp-inbound.ts:109, src/lib/whatsapp-inbound.ts:110, ... 30 more |
| src/lib/whatsapp-templates.ts | logger | variable | 14-14 | no |  | 1 | src/lib/whatsapp-templates.ts:193 |
| src/lib/whatsapp-templates.ts | META_GRAPH_VERSION | variable | 16-16 | no |  | 2 | src/lib/whatsapp-templates.ts:577, src/lib/whatsapp-templates.ts:656 |
| src/lib/whatsapp-templates.ts | SEED_TEMPLATE_LEARNING_MARKDOWN | variable | 18-41 | no |  | 2 | src/lib/whatsapp-templates.ts:466, src/lib/whatsapp-templates.ts:483 |
| src/lib/whatsapp-templates.ts | TemplateVariableDefinition | type | 43-47 | yes |  | 3 | src/lib/ai/follow-up-template-agent.ts:91, src/lib/ai/follow-up-template-agent.ts:686, src/lib/whatsapp-templates.ts:58 |
| src/lib/whatsapp-templates.ts | AgentTemplateDraftInput | type | 49-62 | yes |  | 3 | src/lib/ai/follow-up-template-agent.ts:782, src/lib/whatsapp-templates.ts:287, src/lib/whatsapp-templates.ts:371 |
| src/lib/whatsapp-templates.ts | TemplateDraftValidationResult | type | 64-69 | yes |  | 1 | src/lib/whatsapp-templates.ts:288 |
| src/lib/whatsapp-templates.ts | PrebuiltTemplate | interface | 73-85 | yes |  | 1 | src/lib/whatsapp-templates.ts:87 |
| src/lib/whatsapp-templates.ts | PREBUILT_TEMPLATES | variable | 87-155 | yes |  | 1 | src/lib/whatsapp-templates.ts:166 |
| src/lib/whatsapp-templates.ts | seedPrebuiltTemplates | function | 159-190 | yes |  | 1 | src/app/api/templates/route.ts:23 |
| src/lib/whatsapp-templates.ts | syncMetaTemplatesForWorkspace | function | 192-226 | yes |  | 1 | src/lib/ai/follow-up-template-agent.ts:301 |
| src/lib/whatsapp-templates.ts | upsertRemoteTemplate | function | 228-284 | no |  | 1 | src/lib/whatsapp-templates.ts:217 |
| src/lib/whatsapp-templates.ts | validateTemplateDraft | function | 286-368 | yes |  | 3 | src/lib/ai/follow-up-template-agent.ts:382, src/lib/whatsapp-templates.ts:373, src/lib/whatsapp-templates.ts:524 |
| src/lib/whatsapp-templates.ts | createAgentGeneratedTemplateDraft | function | 370-402 | yes |  | 1 | src/lib/ai/follow-up-template-agent.ts:392 |
| src/lib/whatsapp-templates.ts | recordTemplateLearning | function | 404-448 | yes |  | 5 | src/lib/ai/follow-up-template-agent.ts:465, src/lib/whatsapp-templates.ts:539, src/lib/whatsapp-templates.ts:611, src/lib/whatsapp-templates.ts:690, src/lib/whatsapp-templates.ts:705 |
| src/lib/whatsapp-templates.ts | renderTemplateLearningMarkdown | function | 450-484 | yes |  | 1 | src/lib/ai/follow-up-template-agent.ts:139 |
| src/lib/whatsapp-templates.ts | getUniqueTemplateName | function | 486-505 | no |  | 1 | src/lib/whatsapp-templates.ts:378 |
| src/lib/whatsapp-templates.ts | submitTemplateToMeta | function | 509-641 | yes |  | 2 | src/app/api/templates/route.ts:60, src/lib/ai/follow-up-template-agent.ts:444 |
| src/lib/whatsapp-templates.ts | syncTemplateStatus | function | 645-725 | yes |  | 4 | src/app/api/cron/sequences/route.ts:224, src/app/api/templates/route.ts:71, src/lib/automation/process.ts:198, src/lib/services/sequences.ts:583 |
| src/lib/whatsapp-templates.ts | isWithin24HourWindow | function | 729-747 | yes |  | 3 | src/app/api/cron/sequences/route.ts:382, src/lib/services/sequences.ts:549, src/lib/whatsapp-templates.ts:849 |
| src/lib/whatsapp-templates.ts | VARIABLE_GEN_PROMPT | variable | 751-766 | no |  | 1 | src/lib/whatsapp-templates.ts:800 |
| src/lib/whatsapp-templates.ts | generateTemplateVariables | function | 768-826 | yes |  | 2 | src/app/api/cron/sequences/route.ts:283, src/lib/services/sequences.ts:812 |
| src/lib/whatsapp-templates.ts | sendTemplateMessage | function | 830-917 | yes |  | 4 | src/app/api/cron/sequences/route.ts:299, src/lib/services/sequences.ts:842, src/lib/whatsapp-templates.ts:902, src/lib/whatsapp-templates.ts:902 |
| src/lib/whatsapp-templates.ts | normalizeTemplateName | function | 919-926 | no |  | 4 | src/lib/whatsapp-templates.ts:243, src/lib/whatsapp-templates.ts:248, src/lib/whatsapp-templates.ts:378, src/lib/whatsapp-templates.ts:929 |
| src/lib/whatsapp-templates.ts | humanizeTemplateName | function | 928-934 | no |  | 1 | src/lib/whatsapp-templates.ts:249 |
| src/lib/whatsapp-templates.ts | normalizeTemplateStatus | function | 936-949 | no |  | 3 | src/lib/whatsapp-templates.ts:252, src/lib/whatsapp-templates.ts:267, src/lib/whatsapp-templates.ts:274 |
| src/lib/whatsapp-templates.ts | normalizeTemplateCategory | function | 951-961 | no |  | 2 | src/lib/whatsapp-templates.ts:250, src/lib/whatsapp-templates.ts:265 |
| src/lib/whatsapp-templates.ts | normalizeWhitespace | function | 963-969 | no |  | 2 | src/lib/whatsapp-templates.ts:291, src/lib/whatsapp-templates.ts:387 |
| src/lib/whatsapp-templates.ts | extractTemplateVariableNames | function | 971-981 | no |  | 1 | src/lib/whatsapp-templates.ts:292 |
| src/lib/whatsapp-templates.ts | exampleForVariable | function | 983-993 | no |  | 1 | src/lib/whatsapp-templates.ts:236 |
| src/lib/whatsapp-token-renewal.ts | META_GRAPH_VERSION | variable | 6-6 | no |  | 9 | src/lib/whatsapp-token-renewal.ts:6, src/lib/whatsapp-token-renewal.ts:6, src/lib/whatsapp-token-renewal.ts:7, src/lib/whatsapp-token-renewal.ts:164, src/lib/whatsapp-token-renewal.ts:199, src/lib/whatsapp-token-renewal.ts:231, ... 3 more |
| src/lib/whatsapp-token-renewal.ts | META_GRAPH_URL | variable | 7-7 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:414, src/lib/whatsapp-token-renewal.ts:427 |
| src/lib/whatsapp-token-renewal.ts | DAY_MS | variable | 8-8 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:514 |
| src/lib/whatsapp-token-renewal.ts | HOUR_MS | variable | 9-9 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:518 |
| src/lib/whatsapp-token-renewal.ts | logger | variable | 11-11 | no |  | 3 | src/lib/whatsapp-token-renewal.ts:100, src/lib/whatsapp-token-renewal.ts:326, src/lib/whatsapp-token-renewal.ts:362 |
| src/lib/whatsapp-token-renewal.ts | MetaTokenDebugData | type | 13-23 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:179, src/lib/whatsapp-token-renewal.ts:418 |
| src/lib/whatsapp-token-renewal.ts | MetaTokenExchangeResult | type | 25-29 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:433 |
| src/lib/whatsapp-token-renewal.ts | RenewalSource | type | 31-35 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:58, src/lib/whatsapp-token-renewal.ts:120 |
| src/lib/whatsapp-token-renewal.ts | WhatsAppTokenRenewalResult | type | 37-54 | yes |  | 2 | src/lib/whatsapp-token-renewal.ts:78, src/lib/whatsapp-token-renewal.ts:125 |
| src/lib/whatsapp-token-renewal.ts | renewDueWhatsAppAccessTokens | function | 56-115 | yes |  | 1 | src/app/api/cron/sequences/route.ts:753 |
| src/lib/whatsapp-token-renewal.ts | checkAndRenewWhatsAppAccessToken | function | 117-407 | yes |  | 3 | src/app/api/settings/route.ts:403, src/lib/whatsapp-embedded.ts:152, src/lib/whatsapp-token-renewal.ts:85 |
| src/lib/whatsapp-token-renewal.ts | debugMetaAccessToken | function | 409-420 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:181, src/lib/whatsapp-token-renewal.ts:318 |
| src/lib/whatsapp-token-renewal.ts | exchangeForLongLivedMetaToken | function | 422-434 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:302 |
| src/lib/whatsapp-token-renewal.ts | fetchMetaJson | function | 436-455 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:418, src/lib/whatsapp-token-renewal.ts:433 |
| src/lib/whatsapp-token-renewal.ts | formatMetaError | function | 457-472 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:448 |
| src/lib/whatsapp-token-renewal.ts | updateRenewalState | function | 474-488 | no |  | 7 | src/lib/whatsapp-token-renewal.ts:133, src/lib/whatsapp-token-renewal.ts:153, src/lib/whatsapp-token-renewal.ts:188, src/lib/whatsapp-token-renewal.ts:218, src/lib/whatsapp-token-renewal.ts:247, src/lib/whatsapp-token-renewal.ts:283, ... 1 more |
| src/lib/whatsapp-token-renewal.ts | createRenewalLog | function | 490-511 | no |  | 6 | src/lib/whatsapp-token-renewal.ts:159, src/lib/whatsapp-token-renewal.ts:193, src/lib/whatsapp-token-renewal.ts:224, src/lib/whatsapp-token-renewal.ts:257, src/lib/whatsapp-token-renewal.ts:347, src/lib/whatsapp-token-renewal.ts:388 |
| src/lib/whatsapp-token-renewal.ts | getRenewalWindowMs | function | 513-515 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:279 |
| src/lib/whatsapp-token-renewal.ts | getCheckIntervalMs | function | 517-519 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:63 |
| src/lib/whatsapp-token-renewal.ts | getPositiveEnvNumber | function | 521-524 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:514, src/lib/whatsapp-token-renewal.ts:518 |
| src/lib/whatsapp-token-renewal.ts | epochSecondsToDate | function | 526-530 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:214, src/lib/whatsapp-token-renewal.ts:324 |
| src/lib/whatsapp-token-renewal.ts | clampNumber | function | 532-534 | no |  | 1 | src/lib/whatsapp-token-renewal.ts:62 |
| src/lib/whatsapp-token-renewal.ts | trimOrNull | function | 536-542 | no |  | 4 | src/lib/whatsapp-token-renewal.ts:128, src/lib/whatsapp-token-renewal.ts:129, src/lib/whatsapp-token-renewal.ts:130, src/lib/whatsapp-token-renewal.ts:307 |
| src/lib/whatsapp-token-renewal.ts | getErrorMessage | function | 544-546 | no |  | 2 | src/lib/whatsapp-token-renewal.ts:187, src/lib/whatsapp-token-renewal.ts:381 |
| src/lib/whatsapp.ts | WHATSAPP_API_URL | variable | 5-5 | no |  | 1 | src/lib/whatsapp.ts:167 |
| src/lib/whatsapp.ts | DEFAULT_WHATSAPP_API_TIMEOUT_MS | variable | 6-6 | no |  | 1 | src/lib/whatsapp.ts:352 |
| src/lib/whatsapp.ts | WhatsAppApiErrorPayload | type | 8-18 | no |  | 1 | src/lib/whatsapp.ts:23 |
| src/lib/whatsapp.ts | formatWhatsAppApiError | function | 20-43 | no |  | 3 | src/lib/whatsapp.ts:194, src/lib/whatsapp.ts:221, src/lib/whatsapp.ts:268 |
| src/lib/whatsapp.ts | WhatsAppMessage | interface | 45-61 | yes |  | 8 | src/lib/whatsapp-inbound.ts:13, src/lib/whatsapp-inbound.ts:172, src/lib/whatsapp-inbound.ts:222, src/lib/whatsapp-inbound.ts:276, src/lib/whatsapp-inbound.ts:340, src/lib/whatsapp-inbound.ts:371, ... 2 more |
| src/lib/whatsapp.ts | WhatsAppMediaPayload | interface | 63-70 | yes |  | 5 | src/lib/whatsapp.ts:51, src/lib/whatsapp.ts:52, src/lib/whatsapp.ts:53, src/lib/whatsapp.ts:54, src/lib/whatsapp.ts:55 |
| src/lib/whatsapp.ts | WhatsAppLocationPayload | interface | 72-78 | yes |  | 1 | src/lib/whatsapp.ts:56 |
| src/lib/whatsapp.ts | WhatsAppContactCard | interface | 80-104 | yes |  | 2 | src/lib/whatsapp-inbound.ts:399, src/lib/whatsapp.ts:57 |
| src/lib/whatsapp.ts | WhatsAppInteractivePayload | interface | 106-117 | yes |  | 1 | src/lib/whatsapp.ts:58 |
| src/lib/whatsapp.ts | WhatsAppButtonPayload | interface | 119-122 | yes |  | 1 | src/lib/whatsapp.ts:59 |
| src/lib/whatsapp.ts | WhatsAppReactionPayload | interface | 124-127 | yes |  | 1 | src/lib/whatsapp.ts:60 |
| src/lib/whatsapp.ts | WhatsAppWebhookPayload | interface | 129-149 | yes |  | 3 | src/app/api/webhooks/whatsapp/route.ts:175, src/app/api/webhooks/whatsapp/route.ts:336, src/lib/whatsapp.ts:314 |
| src/lib/whatsapp.ts | WhatsAppOutboundMediaType | type | 151-151 | yes |  | 1 | src/lib/whatsapp.ts:154 |
| src/lib/whatsapp.ts | WhatsAppOutboundMediaMessage | type | 153-158 | yes |  | 1 | src/lib/whatsapp.ts:240 |
| src/lib/whatsapp.ts | WhatsAppClient | class | 160-344 | yes |  | 3 | src/app/api/webhooks/whatsapp/route.ts:249, src/app/api/webhooks/whatsapp/route.ts:348, src/lib/whatsapp.ts:370 |
| src/lib/whatsapp.ts | WhatsAppClient.sendTextMessage | method | 176-196 | no |  | 1 | src/lib/whatsapp.ts:361 |
| src/lib/whatsapp.ts | WhatsAppClient.sendTemplateMessage | method | 198-224 | no |  | 1 | src/lib/whatsapp.ts:362 |
| src/lib/whatsapp.ts | WhatsAppClient.sendImageMessage | method | 226-236 | no |  | 1 | src/lib/whatsapp.ts:363 |
| src/lib/whatsapp.ts | WhatsAppClient.sendMediaMessage | method | 238-271 | no |  | 3 | src/lib/whatsapp.ts:231, src/lib/whatsapp.ts:231, src/lib/whatsapp.ts:364 |
| src/lib/whatsapp.ts | WhatsAppClient.markAsRead | method | 273-279 | no |  | 1 | src/lib/whatsapp.ts:365 |
| src/lib/whatsapp.ts | WhatsAppClient.getProfilePictureUrl | method | 281-290 | no |  | 1 | src/lib/whatsapp.ts:366 |
| src/lib/whatsapp.ts | WhatsAppClient.verifyWebhookSignature | method | 292-312 | no |  | 0 |  |
| src/lib/whatsapp.ts | WhatsAppClient.parseWebhook | method | 314-343 | no |  | 0 |  |
| src/lib/whatsapp.ts | getWhatsAppApiTimeoutMs | function | 346-353 | no |  | 1 | src/lib/whatsapp.ts:168 |
| src/lib/whatsapp.ts | createWhatsAppClient | function | 355-371 | yes |  | 8 | src/app/api/conversations/[id]/route.ts:438, src/app/api/cron/sequences/route.ts:381, src/lib/leads/intake.ts:311, src/lib/services/lead-routing.ts:690, src/lib/services/sequences.ts:515, src/lib/services/whatsapp-agent.ts:100, ... 2 more |
| src/lib/workspace-admin.ts | WorkspaceDbClient | type | 3-3 | no |  | 1 | src/lib/workspace-admin.ts:6 |
| src/lib/workspace-admin.ts | deleteWorkspaceCascade | function | 5-45 | yes |  | 3 | src/app/api/account/route.ts:54, src/app/api/admin/customers/[id]/route.ts:164, src/app/api/workspaces/route.ts:71 |
| src/lib/workspace-profile.ts | WorkspaceBusinessProfile | interface | 3-15 | yes |  | 12 | src/lib/ai/prompting.ts:32, src/lib/ai/prompting.ts:67, src/lib/ai/prompting.ts:194, src/lib/prompt-template.ts:5, src/lib/real-estate/workspace-template.ts:6, src/lib/workspace-profile.ts:78, ... 6 more |
| src/lib/workspace-profile.ts | WorkspaceOrchestrationProfile | interface | 17-23 | yes |  | 3 | src/lib/workspace-profile.ts:54, src/lib/workspace-profile.ts:65, src/lib/workspace-profile.ts:368 |
| src/lib/workspace-profile.ts | WorkspaceWhatsAppQualificationProfile | interface | 25-33 | yes |  | 3 | src/lib/workspace-profile.ts:55, src/lib/workspace-profile.ts:66, src/lib/workspace-profile.ts:387 |
| src/lib/workspace-profile.ts | WorkspaceWhatsAppFollowUpProfile | interface | 35-42 | yes |  | 3 | src/lib/workspace-profile.ts:56, src/lib/workspace-profile.ts:67, src/lib/workspace-profile.ts:406 |
| src/lib/workspace-profile.ts | WorkspaceVapiVoiceProfile | interface | 44-51 | yes |  | 3 | src/lib/workspace-profile.ts:57, src/lib/workspace-profile.ts:68, src/lib/workspace-profile.ts:428 |
| src/lib/workspace-profile.ts | WorkspaceAgentArchitecture | interface | 53-58 | yes |  | 11 | src/lib/agent-transparency.ts:549, src/lib/agent-transparency.ts:651, src/lib/ai/prompting.ts:33, src/lib/ai/prompting.ts:68, src/lib/ai/prompting.ts:306, src/lib/real-estate/workspace-template.ts:34, ... 5 more |
| src/lib/workspace-profile.ts | WorkspaceVapiManagementMode | type | 60-62 | yes |  | 4 | src/lib/workspace-profile.ts:118, src/lib/workspace-profile.ts:205, src/lib/workspace-profile.ts:219, src/lib/workspace-profile.ts:446 |
| src/lib/workspace-profile.ts | WorkspaceAgentArchitectureInput | type | 64-69 | yes |  | 3 | src/lib/workspace-profile.ts:218, src/lib/workspace-profile.ts:294, src/lib/workspace-profile.ts:304 |
| src/lib/workspace-profile.ts | WorkspaceMetadataShape | type | 71-76 | no |  | 3 | src/lib/workspace-profile.ts:137, src/lib/workspace-profile.ts:170, src/lib/workspace-profile.ts:210 |
| src/lib/workspace-profile.ts | EMPTY_PROFILE | variable | 78-81 | no |  | 2 | src/lib/workspace-profile.ts:134, src/lib/workspace-profile.ts:140 |
| src/lib/workspace-profile.ts | DEFAULT_AGENT_ARCHITECTURE | variable | 83-116 | no |  | 7 | src/lib/workspace-profile.ts:167, src/lib/workspace-profile.ts:176, src/lib/workspace-profile.ts:183, src/lib/workspace-profile.ts:187, src/lib/workspace-profile.ts:193, src/lib/workspace-profile.ts:197, ... 1 more |
| src/lib/workspace-profile.ts | DEFAULT_VAPI_MANAGEMENT_MODE | variable | 118-119 | no |  | 2 | src/lib/workspace-profile.ts:207, src/lib/workspace-profile.ts:449 |
| src/lib/workspace-profile.ts | getWorkspaceDescription | function | 121-128 | yes |  | 3 | src/app/api/settings/route.ts:247, src/lib/workspace-profile.ts:141, src/lib/workspace-profile.ts:146 |
| src/lib/workspace-profile.ts | getWorkspaceBusinessProfile | function | 130-161 | yes |  | 19 | src/app/api/cron/sequences/route.ts:426, src/app/api/cron/sequences/route.ts:524, src/app/api/prompt-preview/route.ts:74, src/app/api/settings/route.ts:248, src/lib/agent-transparency.ts:228, src/lib/ai/context.ts:305, ... 13 more |
| src/lib/workspace-profile.ts | getWorkspaceAgentArchitecture | function | 163-201 | yes |  | 25 | src/app/api/cron/sequences/route.ts:396, src/app/api/cron/sequences/route.ts:501, src/app/api/prompt-preview/route.ts:75, src/app/api/settings/route.ts:249, src/app/api/vapi/tools/rag/route.ts:49, src/app/api/vapi/tools/rag/route.ts:125, ... 19 more |
| src/lib/workspace-profile.ts | getWorkspaceVapiManagementMode | function | 203-212 | yes |  | 7 | src/app/api/settings/route.ts:250, src/app/api/settings/route.ts:290, src/app/api/settings/route.ts:300, src/app/api/settings/route.ts:507, src/app/api/settings/route.ts:839, src/lib/sequences/server-validation.ts:169, ... 1 more |
| src/lib/workspace-profile.ts | mergeWorkspaceMetadataWithBusinessProfile | function | 214-273 | yes |  | 3 | src/app/api/settings/route.ts:580, src/app/api/settings/route.ts:814, src/app/api/settings/route.ts:888 |
| src/lib/workspace-profile.ts | normalizeBusinessProfile | function | 275-291 | yes |  | 2 | src/app/api/settings/route.ts:820, src/lib/workspace-profile.ts:242 |
| src/lib/workspace-profile.ts | normalizeAgentArchitecture | function | 293-300 | yes |  | 2 | src/app/api/settings/route.ts:824, src/app/api/settings/route.ts:892 |
| src/lib/workspace-profile.ts | mergeAgentArchitecture | function | 302-324 | no |  | 2 | src/lib/workspace-profile.ts:259, src/lib/workspace-profile.ts:296 |
| src/lib/workspace-profile.ts | compactBusinessProfile | function | 326-335 | no |  | 1 | src/lib/workspace-profile.ts:249 |
| src/lib/workspace-profile.ts | readString | function | 337-339 | no |  | 9 | src/lib/workspace-profile.ts:149, src/lib/workspace-profile.ts:150, src/lib/workspace-profile.ts:151, src/lib/workspace-profile.ts:152, src/lib/workspace-profile.ts:153, src/lib/workspace-profile.ts:154, ... 3 more |
| src/lib/workspace-profile.ts | readStringArray | function | 341-346 | no |  | 2 | src/lib/workspace-profile.ts:157, src/lib/workspace-profile.ts:158 |
| src/lib/workspace-profile.ts | cleanOptionalString | function | 348-350 | no |  | 9 | src/lib/workspace-profile.ts:279, src/lib/workspace-profile.ts:280, src/lib/workspace-profile.ts:281, src/lib/workspace-profile.ts:282, src/lib/workspace-profile.ts:283, src/lib/workspace-profile.ts:284, ... 3 more |
| src/lib/workspace-profile.ts | cleanStringArray | function | 352-360 | no |  | 2 | src/lib/workspace-profile.ts:287, src/lib/workspace-profile.ts:288 |
| src/lib/workspace-profile.ts | cleanBoolean | function | 362-364 | no |  | 24 | src/lib/workspace-profile.ts:375, src/lib/workspace-profile.ts:376, src/lib/workspace-profile.ts:377, src/lib/workspace-profile.ts:378, src/lib/workspace-profile.ts:379, src/lib/workspace-profile.ts:394, ... 18 more |
| src/lib/workspace-profile.ts | normalizeOrchestrationProfile | function | 366-383 | no |  | 2 | src/lib/workspace-profile.ts:184, src/lib/workspace-profile.ts:309 |
| src/lib/workspace-profile.ts | normalizeWhatsAppQualificationProfile | function | 385-402 | no |  | 2 | src/lib/workspace-profile.ts:188, src/lib/workspace-profile.ts:313 |
| src/lib/workspace-profile.ts | normalizeWhatsAppFollowUpProfile | function | 404-424 | no |  | 2 | src/lib/workspace-profile.ts:194, src/lib/workspace-profile.ts:317 |
| src/lib/workspace-profile.ts | normalizeVapiVoiceProfile | function | 426-442 | no |  | 2 | src/lib/workspace-profile.ts:198, src/lib/workspace-profile.ts:321 |
| src/lib/workspace-profile.ts | normalizeVapiManagementMode | function | 444-450 | no |  | 2 | src/lib/workspace-profile.ts:211, src/lib/workspace-profile.ts:267 |
| src/lib/workspace-profile.ts | stripUndefined | function | 452-456 | no |  | 4 | src/lib/workspace-profile.ts:374, src/lib/workspace-profile.ts:393, src/lib/workspace-profile.ts:412, src/lib/workspace-profile.ts:434 |
| src/lib/workspace.ts | ACTIVE_WORKSPACE_COOKIE | variable | 3-3 | no |  | 2 | src/lib/workspace.ts:7, src/lib/workspace.ts:12 |
| src/lib/workspace.ts | getActiveWorkspaceId | function | 5-8 | yes |  | 3 | src/lib/dashboard-bootstrap.ts:44, src/lib/session.ts:21, src/lib/session.ts:69 |
| src/lib/workspace.ts | setActiveWorkspaceId | function | 10-19 | yes |  | 3 | src/app/api/admin/customers/[id]/impersonate/route.ts:44, src/app/api/workspaces/route.ts:75, src/app/api/workspaces/switch/route.ts:28 |
| src/middleware.ts | auth | variable | 6-6 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:122 |
| src/middleware.ts | exactPublicPaths | variable | 8-14 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:112 |
| src/middleware.ts | publicPrefixes | variable | 15-25 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:113 |
| src/middleware.ts | PUBLIC_STATIC_FILE_PATTERN | variable | 26-27 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:30 |
| src/middleware.ts | isPublicStaticFilePath | function | 29-31 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:117 |
| src/middleware.ts | getCanonicalOrigin | function | 33-42 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:88 |
| src/middleware.ts | isVercelAppHost | function | 44-46 | no | framework/tooling configuration entrypoint | 1 | src/middleware.ts:99 |
| src/middleware.ts | applySecurityHeaders | function | 48-69 | no | framework/tooling configuration entrypoint | 4 | src/middleware.ts:75, src/middleware.ts:106, src/middleware.ts:130, src/middleware.ts:137 |
| src/middleware.ts | continueRequest | function | 71-83 | no | framework/tooling configuration entrypoint | 2 | src/middleware.ts:119, src/middleware.ts:144 |
| src/middleware.ts | middleware | function | 85-145 | yes | framework/tooling configuration entrypoint | 0 |  |
| src/middleware.ts | config | variable | 147-149 | yes | framework/tooling configuration entrypoint | 0 |  |
| src/utils/supabase/client.ts | supabaseUrl | variable | 3-3 | no |  | 1 | src/utils/supabase/client.ts:10 |
| src/utils/supabase/client.ts | supabaseKey | variable | 4-6 | no |  | 1 | src/utils/supabase/client.ts:11 |
| src/utils/supabase/client.ts | createClient | variable | 8-12 | yes |  | 0 |  |
| src/utils/supabase/middleware.ts | supabaseUrl | variable | 4-4 | no |  | 1 | src/utils/supabase/middleware.ts:18 |
| src/utils/supabase/middleware.ts | supabaseKey | variable | 5-7 | no |  | 1 | src/utils/supabase/middleware.ts:19 |
| src/utils/supabase/middleware.ts | createClient | variable | 9-39 | yes |  | 0 |  |
| src/utils/supabase/server.ts | supabaseUrl | variable | 4-4 | no |  | 1 | src/utils/supabase/server.ts:11 |
| src/utils/supabase/server.ts | supabaseKey | variable | 5-7 | no |  | 1 | src/utils/supabase/server.ts:12 |
| src/utils/supabase/server.ts | createClient | variable | 9-31 | yes |  | 0 |  |
| tailwind.config.ts | config | variable | 3-62 | no | framework/tooling configuration entrypoint | 1 | tailwind.config.ts:64 |
| test/agent-identity-prompt.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 6 | test/agent-identity-prompt.test.cjs:15, test/agent-identity-prompt.test.cjs:16, test/agent-identity-prompt.test.cjs:17, test/agent-identity-prompt.test.cjs:18, test/agent-identity-prompt.test.cjs:22, test/agent-identity-prompt.test.cjs:26 |
| test/agent-identity-prompt.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/agent-identity-prompt.test.cjs:7 |
| test/agent-identity-prompt.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/agent-identity-prompt.test.cjs:7 |
| test/agent-identity-prompt.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/agent-identity-prompt.test.cjs:10, test/agent-identity-prompt.test.cjs:21 |
| test/agent-identity-prompt.test.cjs | read | function | 6-8 | no | test runner entrypoint | 5 | test/agent-identity-prompt.test.cjs:11, test/agent-identity-prompt.test.cjs:12, test/agent-identity-prompt.test.cjs:13, test/agent-identity-prompt.test.cjs:23, test/agent-identity-prompt.test.cjs:26 |
| test/ai-call-webhook-dispatch.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 15 | test/ai-call-webhook-dispatch.test.cjs:194, test/ai-call-webhook-dispatch.test.cjs:195, test/ai-call-webhook-dispatch.test.cjs:204, test/ai-call-webhook-dispatch.test.cjs:205, test/ai-call-webhook-dispatch.test.cjs:206, test/ai-call-webhook-dispatch.test.cjs:207, ... 9 more |
| test/ai-call-webhook-dispatch.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/ai-call-webhook-dispatch.test.cjs:10 |
| test/ai-call-webhook-dispatch.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/ai-call-webhook-dispatch.test.cjs:9 |
| test/ai-call-webhook-dispatch.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/ai-call-webhook-dispatch.test.cjs:173, test/ai-call-webhook-dispatch.test.cjs:211 |
| test/ai-call-webhook-dispatch.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/ai-call-webhook-dispatch.test.cjs:11, test/ai-call-webhook-dispatch.test.cjs:13, test/ai-call-webhook-dispatch.test.cjs:14 |
| test/ai-call-webhook-dispatch.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/ai-call-webhook-dispatch.test.cjs:133 |
| test/ai-call-webhook-dispatch.test.cjs | transpile | function | 8-18 | no | test runner entrypoint | 1 | test/ai-call-webhook-dispatch.test.cjs:34 |
| test/ai-call-webhook-dispatch.test.cjs | createLoggerStub | function | 20-31 | no | test runner entrypoint | 1 | test/ai-call-webhook-dispatch.test.cjs:36 |
| test/ai-call-webhook-dispatch.test.cjs | loadWebhookRoute | function | 33-149 | no | test runner entrypoint | 2 | test/ai-call-webhook-dispatch.test.cjs:175, test/ai-call-webhook-dispatch.test.cjs:213 |
| test/ai-call-webhook-dispatch.test.cjs | createState | function | 151-158 | no | test runner entrypoint | 2 | test/ai-call-webhook-dispatch.test.cjs:174, test/ai-call-webhook-dispatch.test.cjs:212 |
| test/ai-call-webhook-dispatch.test.cjs | plain | function | 160-162 | no | test runner entrypoint | 2 | test/ai-call-webhook-dispatch.test.cjs:195, test/ai-call-webhook-dispatch.test.cjs:228 |
| test/ai-call-webhook-dispatch.test.cjs | createRequest | function | 164-171 | no | test runner entrypoint | 2 | test/ai-call-webhook-dispatch.test.cjs:178, test/ai-call-webhook-dispatch.test.cjs:216 |
| test/ai-calling-contract.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 50 | test/ai-calling-contract.test.cjs:48, test/ai-calling-contract.test.cjs:59, test/ai-calling-contract.test.cjs:67, test/ai-calling-contract.test.cjs:68, test/ai-calling-contract.test.cjs:69, test/ai-calling-contract.test.cjs:79, ... 44 more |
| test/ai-calling-contract.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 2 | test/ai-calling-contract.test.cjs:10, test/ai-calling-contract.test.cjs:39 |
| test/ai-calling-contract.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 2 | test/ai-calling-contract.test.cjs:9, test/ai-calling-contract.test.cjs:39 |
| test/ai-calling-contract.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 8 | test/ai-calling-contract.test.cjs:46, test/ai-calling-contract.test.cjs:65, test/ai-calling-contract.test.cjs:72, test/ai-calling-contract.test.cjs:95, test/ai-calling-contract.test.cjs:114, test/ai-calling-contract.test.cjs:131, ... 2 more |
| test/ai-calling-contract.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/ai-calling-contract.test.cjs:11, test/ai-calling-contract.test.cjs:13, test/ai-calling-contract.test.cjs:14 |
| test/ai-calling-contract.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/ai-calling-contract.test.cjs:19 |
| test/ai-calling-contract.test.cjs | loadTsModule | function | 8-34 | no | test runner entrypoint | 1 | test/ai-calling-contract.test.cjs:36 |
| test/ai-calling-contract.test.cjs | aiCalling | variable | 36-36 | no | test runner entrypoint | 8 | test/ai-calling-contract.test.cjs:47, test/ai-calling-contract.test.cjs:66, test/ai-calling-contract.test.cjs:73, test/ai-calling-contract.test.cjs:96, test/ai-calling-contract.test.cjs:176, test/ai-calling-contract.test.cjs:177, ... 2 more |
| test/ai-calling-contract.test.cjs | readSrc | function | 38-40 | no | test runner entrypoint | 8 | test/ai-calling-contract.test.cjs:106, test/ai-calling-contract.test.cjs:115, test/ai-calling-contract.test.cjs:116, test/ai-calling-contract.test.cjs:132, test/ai-calling-contract.test.cjs:139, test/ai-calling-contract.test.cjs:140, ... 2 more |
| test/ai-calling-contract.test.cjs | plain | function | 42-44 | no | test runner entrypoint | 1 | test/ai-calling-contract.test.cjs:49 |
| test/ai-runtime-test-button.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 25 | test/ai-runtime-test-button.test.cjs:15, test/ai-runtime-test-button.test.cjs:16, test/ai-runtime-test-button.test.cjs:17, test/ai-runtime-test-button.test.cjs:18, test/ai-runtime-test-button.test.cjs:19, test/ai-runtime-test-button.test.cjs:21, ... 19 more |
| test/ai-runtime-test-button.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/ai-runtime-test-button.test.cjs:7 |
| test/ai-runtime-test-button.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/ai-runtime-test-button.test.cjs:7 |
| test/ai-runtime-test-button.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/ai-runtime-test-button.test.cjs:10, test/ai-runtime-test-button.test.cjs:40 |
| test/ai-runtime-test-button.test.cjs | read | function | 6-8 | no | test runner entrypoint | 4 | test/ai-runtime-test-button.test.cjs:11, test/ai-runtime-test-button.test.cjs:12, test/ai-runtime-test-button.test.cjs:13, test/ai-runtime-test-button.test.cjs:41 |
| test/automation-worker-policy.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 14 | test/automation-worker-policy.test.cjs:38, test/automation-worker-policy.test.cjs:39, test/automation-worker-policy.test.cjs:40, test/automation-worker-policy.test.cjs:41, test/automation-worker-policy.test.cjs:42, test/automation-worker-policy.test.cjs:46, ... 8 more |
| test/automation-worker-policy.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/automation-worker-policy.test.cjs:17 |
| test/automation-worker-policy.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/automation-worker-policy.test.cjs:9 |
| test/automation-worker-policy.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 4 | test/automation-worker-policy.test.cjs:37, test/automation-worker-policy.test.cjs:45, test/automation-worker-policy.test.cjs:66, test/automation-worker-policy.test.cjs:84 |
| test/automation-worker-policy.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/automation-worker-policy.test.cjs:18, test/automation-worker-policy.test.cjs:20, test/automation-worker-policy.test.cjs:21 |
| test/automation-worker-policy.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/automation-worker-policy.test.cjs:26 |
| test/automation-worker-policy.test.cjs | loadPolicyModule | function | 8-33 | no | test runner entrypoint | 1 | test/automation-worker-policy.test.cjs:35 |
| test/automation-worker-policy.test.cjs | policy | variable | 35-35 | no | test runner entrypoint | 14 | test/automation-worker-policy.test.cjs:38, test/automation-worker-policy.test.cjs:39, test/automation-worker-policy.test.cjs:40, test/automation-worker-policy.test.cjs:41, test/automation-worker-policy.test.cjs:42, test/automation-worker-policy.test.cjs:47, ... 8 more |
| test/batch-e-hardening.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 6 | test/batch-e-hardening.test.cjs:218, test/batch-e-hardening.test.cjs:219, test/batch-e-hardening.test.cjs:230, test/batch-e-hardening.test.cjs:239, test/batch-e-hardening.test.cjs:240, test/batch-e-hardening.test.cjs:241 |
| test/batch-e-hardening.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 2 | test/batch-e-hardening.test.cjs:17, test/batch-e-hardening.test.cjs:93 |
| test/batch-e-hardening.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 2 | test/batch-e-hardening.test.cjs:9, test/batch-e-hardening.test.cjs:85 |
| test/batch-e-hardening.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/batch-e-hardening.test.cjs:199, test/batch-e-hardening.test.cjs:227 |
| test/batch-e-hardening.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 6 | test/batch-e-hardening.test.cjs:18, test/batch-e-hardening.test.cjs:20, test/batch-e-hardening.test.cjs:21, test/batch-e-hardening.test.cjs:94, test/batch-e-hardening.test.cjs:96, test/batch-e-hardening.test.cjs:97 |
| test/batch-e-hardening.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 2 | test/batch-e-hardening.test.cjs:32, test/batch-e-hardening.test.cjs:144 |
| test/batch-e-hardening.test.cjs | loadServerValidationHarness | function | 8-82 | no | test runner entrypoint | 1 | test/batch-e-hardening.test.cjs:200 |
| test/batch-e-hardening.test.cjs | loadKnowledgeHarness | function | 84-197 | no | test runner entrypoint | 1 | test/batch-e-hardening.test.cjs:228 |
| test/booking-operations.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 42 | test/booking-operations.test.cjs:13, test/booking-operations.test.cjs:14, test/booking-operations.test.cjs:15, test/booking-operations.test.cjs:16, test/booking-operations.test.cjs:17, test/booking-operations.test.cjs:18, ... 36 more |
| test/booking-operations.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/booking-operations.test.cjs:7 |
| test/booking-operations.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/booking-operations.test.cjs:7 |
| test/booking-operations.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/booking-operations.test.cjs:10, test/booking-operations.test.cjs:27, test/booking-operations.test.cjs:51 |
| test/booking-operations.test.cjs | read | function | 6-8 | no | test runner entrypoint | 7 | test/booking-operations.test.cjs:11, test/booking-operations.test.cjs:28, test/booking-operations.test.cjs:29, test/booking-operations.test.cjs:30, test/booking-operations.test.cjs:52, test/booking-operations.test.cjs:53, ... 1 more |
| test/consultant-routing-performance.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 43 | test/consultant-routing-performance.test.cjs:13, test/consultant-routing-performance.test.cjs:14, test/consultant-routing-performance.test.cjs:15, test/consultant-routing-performance.test.cjs:16, test/consultant-routing-performance.test.cjs:17, test/consultant-routing-performance.test.cjs:18, ... 37 more |
| test/consultant-routing-performance.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/consultant-routing-performance.test.cjs:7 |
| test/consultant-routing-performance.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/consultant-routing-performance.test.cjs:7 |
| test/consultant-routing-performance.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/consultant-routing-performance.test.cjs:10, test/consultant-routing-performance.test.cjs:29, test/consultant-routing-performance.test.cjs:50 |
| test/consultant-routing-performance.test.cjs | read | function | 6-8 | no | test runner entrypoint | 8 | test/consultant-routing-performance.test.cjs:11, test/consultant-routing-performance.test.cjs:30, test/consultant-routing-performance.test.cjs:31, test/consultant-routing-performance.test.cjs:32, test/consultant-routing-performance.test.cjs:51, test/consultant-routing-performance.test.cjs:52, ... 2 more |
| test/dashboard-truth-cleanup.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 39 | test/dashboard-truth-cleanup.test.cjs:13, test/dashboard-truth-cleanup.test.cjs:14, test/dashboard-truth-cleanup.test.cjs:31, test/dashboard-truth-cleanup.test.cjs:32, test/dashboard-truth-cleanup.test.cjs:33, test/dashboard-truth-cleanup.test.cjs:34, ... 33 more |
| test/dashboard-truth-cleanup.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/dashboard-truth-cleanup.test.cjs:7 |
| test/dashboard-truth-cleanup.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/dashboard-truth-cleanup.test.cjs:7 |
| test/dashboard-truth-cleanup.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 4 | test/dashboard-truth-cleanup.test.cjs:18, test/dashboard-truth-cleanup.test.cjs:45, test/dashboard-truth-cleanup.test.cjs:61, test/dashboard-truth-cleanup.test.cjs:76 |
| test/dashboard-truth-cleanup.test.cjs | read | function | 6-8 | no | test runner entrypoint | 6 | test/dashboard-truth-cleanup.test.cjs:19, test/dashboard-truth-cleanup.test.cjs:46, test/dashboard-truth-cleanup.test.cjs:47, test/dashboard-truth-cleanup.test.cjs:62, test/dashboard-truth-cleanup.test.cjs:63, test/dashboard-truth-cleanup.test.cjs:77 |
| test/dashboard-truth-cleanup.test.cjs | extractBetween | function | 10-16 | no | test runner entrypoint | 2 | test/dashboard-truth-cleanup.test.cjs:20, test/dashboard-truth-cleanup.test.cjs:25 |
| test/database-url.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 7 | test/database-url.test.cjs:45, test/database-url.test.cjs:46, test/database-url.test.cjs:47, test/database-url.test.cjs:48, test/database-url.test.cjs:55, test/database-url.test.cjs:61, ... 1 more |
| test/database-url.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/database-url.test.cjs:10 |
| test/database-url.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/database-url.test.cjs:9 |
| test/database-url.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/database-url.test.cjs:39, test/database-url.test.cjs:51, test/database-url.test.cjs:64 |
| test/database-url.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/database-url.test.cjs:11, test/database-url.test.cjs:13, test/database-url.test.cjs:14 |
| test/database-url.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/database-url.test.cjs:19 |
| test/database-url.test.cjs | loadDatabaseUrlModule | function | 8-31 | no | test runner entrypoint | 1 | test/database-url.test.cjs:33 |
| test/database-url.test.cjs | resolvePrismaRuntimeDatabaseUrl | variable | 33-33 | no | test runner entrypoint | 4 | test/database-url.test.cjs:40, test/database-url.test.cjs:52, test/database-url.test.cjs:57, test/database-url.test.cjs:66 |
| test/database-url.test.cjs | poolerUrl | function | 35-37 | no | test runner entrypoint | 4 | test/database-url.test.cjs:41, test/database-url.test.cjs:53, test/database-url.test.cjs:58, test/database-url.test.cjs:65 |
| test/final-cleanup-review.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 14 | test/final-cleanup-review.test.cjs:38, test/final-cleanup-review.test.cjs:39, test/final-cleanup-review.test.cjs:45, test/final-cleanup-review.test.cjs:46, test/final-cleanup-review.test.cjs:47, test/final-cleanup-review.test.cjs:48, ... 8 more |
| test/final-cleanup-review.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 4 | test/final-cleanup-review.test.cjs:9, test/final-cleanup-review.test.cjs:13, test/final-cleanup-review.test.cjs:30, test/final-cleanup-review.test.cjs:38 |
| test/final-cleanup-review.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 5 | test/final-cleanup-review.test.cjs:6, test/final-cleanup-review.test.cjs:9, test/final-cleanup-review.test.cjs:18, test/final-cleanup-review.test.cjs:29, test/final-cleanup-review.test.cjs:35 |
| test/final-cleanup-review.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 5 | test/final-cleanup-review.test.cjs:21, test/final-cleanup-review.test.cjs:21, test/final-cleanup-review.test.cjs:34, test/final-cleanup-review.test.cjs:42, test/final-cleanup-review.test.cjs:53 |
| test/final-cleanup-review.test.cjs | repoRoot | variable | 6-6 | no | test runner entrypoint | 3 | test/final-cleanup-review.test.cjs:9, test/final-cleanup-review.test.cjs:29, test/final-cleanup-review.test.cjs:35 |
| test/final-cleanup-review.test.cjs | read | function | 8-10 | no | test runner entrypoint | 1 | test/final-cleanup-review.test.cjs:54 |
| test/final-cleanup-review.test.cjs | collectFiles | function | 12-26 | no | test runner entrypoint | 2 | test/final-cleanup-review.test.cjs:20, test/final-cleanup-review.test.cjs:29 |
| test/final-cleanup-review.test.cjs | readActiveSource | function | 28-32 | no | test runner entrypoint | 2 | test/final-cleanup-review.test.cjs:36, test/final-cleanup-review.test.cjs:43 |
| test/inngest-automation-functions.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 8 | test/inngest-automation-functions.test.cjs:13, test/inngest-automation-functions.test.cjs:14, test/inngest-automation-functions.test.cjs:15, test/inngest-automation-functions.test.cjs:16, test/inngest-automation-functions.test.cjs:17, test/inngest-automation-functions.test.cjs:18, ... 2 more |
| test/inngest-automation-functions.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/inngest-automation-functions.test.cjs:7 |
| test/inngest-automation-functions.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/inngest-automation-functions.test.cjs:7 |
| test/inngest-automation-functions.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 1 | test/inngest-automation-functions.test.cjs:10 |
| test/inngest-automation-functions.test.cjs | read | function | 6-8 | no | test runner entrypoint | 1 | test/inngest-automation-functions.test.cjs:11 |
| test/knowledge-assets-operations.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 85 | test/knowledge-assets-operations.test.cjs:16, test/knowledge-assets-operations.test.cjs:17, test/knowledge-assets-operations.test.cjs:18, test/knowledge-assets-operations.test.cjs:19, test/knowledge-assets-operations.test.cjs:20, test/knowledge-assets-operations.test.cjs:21, ... 79 more |
| test/knowledge-assets-operations.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/knowledge-assets-operations.test.cjs:7 |
| test/knowledge-assets-operations.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/knowledge-assets-operations.test.cjs:7 |
| test/knowledge-assets-operations.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 5 | test/knowledge-assets-operations.test.cjs:10, test/knowledge-assets-operations.test.cjs:42, test/knowledge-assets-operations.test.cjs:74, test/knowledge-assets-operations.test.cjs:88, test/knowledge-assets-operations.test.cjs:129 |
| test/knowledge-assets-operations.test.cjs | read | function | 6-8 | no | test runner entrypoint | 16 | test/knowledge-assets-operations.test.cjs:11, test/knowledge-assets-operations.test.cjs:12, test/knowledge-assets-operations.test.cjs:13, test/knowledge-assets-operations.test.cjs:14, test/knowledge-assets-operations.test.cjs:43, test/knowledge-assets-operations.test.cjs:44, ... 10 more |
| test/latency-trace.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 7 | test/latency-trace.test.cjs:50, test/latency-trace.test.cjs:51, test/latency-trace.test.cjs:52, test/latency-trace.test.cjs:53, test/latency-trace.test.cjs:54, test/latency-trace.test.cjs:55, ... 1 more |
| test/latency-trace.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/latency-trace.test.cjs:16 |
| test/latency-trace.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/latency-trace.test.cjs:9 |
| test/latency-trace.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 1 | test/latency-trace.test.cjs:39 |
| test/latency-trace.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/latency-trace.test.cjs:17, test/latency-trace.test.cjs:19, test/latency-trace.test.cjs:20 |
| test/latency-trace.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/latency-trace.test.cjs:25 |
| test/latency-trace.test.cjs | loadLatencyTraceModule | function | 8-35 | no | test runner entrypoint | 1 | test/latency-trace.test.cjs:37 |
| test/latency-trace.test.cjs | createLatencyTrace | variable | 37-37 | no | test runner entrypoint | 1 | test/latency-trace.test.cjs:40 |
| test/lead-routing-policy.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 12 | test/lead-routing-policy.test.cjs:16, test/lead-routing-policy.test.cjs:17, test/lead-routing-policy.test.cjs:18, test/lead-routing-policy.test.cjs:22, test/lead-routing-policy.test.cjs:23, test/lead-routing-policy.test.cjs:24, ... 6 more |
| test/lead-routing-policy.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/lead-routing-policy.test.cjs:7 |
| test/lead-routing-policy.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/lead-routing-policy.test.cjs:8 |
| test/lead-routing-policy.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/lead-routing-policy.test.cjs:13, test/lead-routing-policy.test.cjs:28 |
| test/lead-routing-policy.test.cjs | readLeadRoutingSource | function | 6-11 | no | test runner entrypoint | 2 | test/lead-routing-policy.test.cjs:14, test/lead-routing-policy.test.cjs:29 |
| test/lead-routing-simulation.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 46 | test/lead-routing-simulation.test.cjs:448, test/lead-routing-simulation.test.cjs:449, test/lead-routing-simulation.test.cjs:450, test/lead-routing-simulation.test.cjs:451, test/lead-routing-simulation.test.cjs:452, test/lead-routing-simulation.test.cjs:453, ... 40 more |
| test/lead-routing-simulation.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/lead-routing-simulation.test.cjs:22 |
| test/lead-routing-simulation.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 3 | test/lead-routing-simulation.test.cjs:14, test/lead-routing-simulation.test.cjs:385, test/lead-routing-simulation.test.cjs:385 |
| test/lead-routing-simulation.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 9 | test/lead-routing-simulation.test.cjs:429, test/lead-routing-simulation.test.cjs:462, test/lead-routing-simulation.test.cjs:492, test/lead-routing-simulation.test.cjs:540, test/lead-routing-simulation.test.cjs:593, test/lead-routing-simulation.test.cjs:653, ... 3 more |
| test/lead-routing-simulation.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/lead-routing-simulation.test.cjs:23, test/lead-routing-simulation.test.cjs:25, test/lead-routing-simulation.test.cjs:26 |
| test/lead-routing-simulation.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/lead-routing-simulation.test.cjs:199 |
| test/lead-routing-simulation.test.cjs | WORKSPACE_ID | variable | 8-8 | no | test runner entrypoint | 15 | test/lead-routing-simulation.test.cjs:225, test/lead-routing-simulation.test.cjs:237, test/lead-routing-simulation.test.cjs:252, test/lead-routing-simulation.test.cjs:263, test/lead-routing-simulation.test.cjs:436, test/lead-routing-simulation.test.cjs:478, ... 9 more |
| test/lead-routing-simulation.test.cjs | LEAD_ID | variable | 9-9 | no | test runner entrypoint | 17 | test/lead-routing-simulation.test.cjs:224, test/lead-routing-simulation.test.cjs:437, test/lead-routing-simulation.test.cjs:454, test/lead-routing-simulation.test.cjs:479, test/lead-routing-simulation.test.cjs:521, test/lead-routing-simulation.test.cjs:534, ... 11 more |
| test/lead-routing-simulation.test.cjs | loadLeadRoutingHarness | function | 11-220 | no | test runner entrypoint | 9 | test/lead-routing-simulation.test.cjs:431, test/lead-routing-simulation.test.cjs:464, test/lead-routing-simulation.test.cjs:494, test/lead-routing-simulation.test.cjs:542, test/lead-routing-simulation.test.cjs:595, test/lead-routing-simulation.test.cjs:655, ... 3 more |
| test/lead-routing-simulation.test.cjs | createState | function | 222-270 | no | test runner entrypoint | 1 | test/lead-routing-simulation.test.cjs:12 |
| test/lead-routing-simulation.test.cjs | createPrismaStub | function | 272-403 | no | test runner entrypoint | 1 | test/lead-routing-simulation.test.cjs:13 |
| test/lead-routing-simulation.test.cjs | buildLeadSnapshot | function | 405-427 | no | test runner entrypoint | 1 | test/lead-routing-simulation.test.cjs:275 |
| test/nvidia-provider.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 13 | test/nvidia-provider.test.cjs:15, test/nvidia-provider.test.cjs:16, test/nvidia-provider.test.cjs:17, test/nvidia-provider.test.cjs:18, test/nvidia-provider.test.cjs:19, test/nvidia-provider.test.cjs:27, ... 7 more |
| test/nvidia-provider.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/nvidia-provider.test.cjs:7 |
| test/nvidia-provider.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/nvidia-provider.test.cjs:7 |
| test/nvidia-provider.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/nvidia-provider.test.cjs:10, test/nvidia-provider.test.cjs:22, test/nvidia-provider.test.cjs:34 |
| test/nvidia-provider.test.cjs | read | function | 6-8 | no | test runner entrypoint | 9 | test/nvidia-provider.test.cjs:11, test/nvidia-provider.test.cjs:12, test/nvidia-provider.test.cjs:13, test/nvidia-provider.test.cjs:23, test/nvidia-provider.test.cjs:24, test/nvidia-provider.test.cjs:25, ... 3 more |
| test/priya-contract-memory.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 29 | test/priya-contract-memory.test.cjs:78, test/priya-contract-memory.test.cjs:82, test/priya-contract-memory.test.cjs:83, test/priya-contract-memory.test.cjs:84, test/priya-contract-memory.test.cjs:85, test/priya-contract-memory.test.cjs:86, ... 23 more |
| test/priya-contract-memory.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/priya-contract-memory.test.cjs:10 |
| test/priya-contract-memory.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/priya-contract-memory.test.cjs:9 |
| test/priya-contract-memory.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 4 | test/priya-contract-memory.test.cjs:56, test/priya-contract-memory.test.cjs:89, test/priya-contract-memory.test.cjs:118, test/priya-contract-memory.test.cjs:138 |
| test/priya-contract-memory.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/priya-contract-memory.test.cjs:11, test/priya-contract-memory.test.cjs:13, test/priya-contract-memory.test.cjs:14 |
| test/priya-contract-memory.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/priya-contract-memory.test.cjs:20 |
| test/priya-contract-memory.test.cjs | loadModule | function | 8-41 | no | test runner entrypoint | 4 | test/priya-contract-memory.test.cjs:57, test/priya-contract-memory.test.cjs:90, test/priya-contract-memory.test.cjs:119, test/priya-contract-memory.test.cjs:139 |
| test/priya-contract-memory.test.cjs | qualificationContractMock | variable | 43-54 | no | test runner entrypoint | 2 | test/priya-contract-memory.test.cjs:58, test/priya-contract-memory.test.cjs:91 |
| test/real-estate-profile.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 44 | test/real-estate-profile.test.cjs:72, test/real-estate-profile.test.cjs:73, test/real-estate-profile.test.cjs:74, test/real-estate-profile.test.cjs:98, test/real-estate-profile.test.cjs:99, test/real-estate-profile.test.cjs:112, ... 38 more |
| test/real-estate-profile.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/real-estate-profile.test.cjs:19 |
| test/real-estate-profile.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 2 | test/real-estate-profile.test.cjs:31, test/real-estate-profile.test.cjs:56 |
| test/real-estate-profile.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 11 | test/real-estate-profile.test.cjs:71, test/real-estate-profile.test.cjs:80, test/real-estate-profile.test.cjs:111, test/real-estate-profile.test.cjs:134, test/real-estate-profile.test.cjs:150, test/real-estate-profile.test.cjs:150, ... 5 more |
| test/real-estate-profile.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/real-estate-profile.test.cjs:20, test/real-estate-profile.test.cjs:22, test/real-estate-profile.test.cjs:23 |
| test/real-estate-profile.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/real-estate-profile.test.cjs:36 |
| test/real-estate-profile.test.cjs | createTsLoader | function | 8-57 | no | test runner entrypoint | 1 | test/real-estate-profile.test.cjs:59 |
| test/real-estate-profile.test.cjs | loadRealEstateModule | variable | 59-59 | no | test runner entrypoint | 6 | test/real-estate-profile.test.cjs:60, test/real-estate-profile.test.cjs:61, test/real-estate-profile.test.cjs:62, test/real-estate-profile.test.cjs:63, test/real-estate-profile.test.cjs:64, test/real-estate-profile.test.cjs:65 |
| test/real-estate-profile.test.cjs | profile | variable | 60-60 | no | test runner entrypoint | 14 | test/real-estate-profile.test.cjs:72, test/real-estate-profile.test.cjs:73, test/real-estate-profile.test.cjs:75, test/real-estate-profile.test.cjs:91, test/real-estate-profile.test.cjs:112, test/real-estate-profile.test.cjs:130, ... 8 more |
| test/real-estate-profile.test.cjs | scoring | variable | 61-61 | no | test runner entrypoint | 3 | test/real-estate-profile.test.cjs:135, test/real-estate-profile.test.cjs:152, test/real-estate-profile.test.cjs:165 |
| test/real-estate-profile.test.cjs | nextAction | variable | 62-62 | no | test runner entrypoint | 7 | test/real-estate-profile.test.cjs:175, test/real-estate-profile.test.cjs:188, test/real-estate-profile.test.cjs:196, test/real-estate-profile.test.cjs:209, test/real-estate-profile.test.cjs:235, test/real-estate-profile.test.cjs:290, ... 1 more |
| test/real-estate-profile.test.cjs | leadUpdate | variable | 63-63 | no | test runner entrypoint | 2 | test/real-estate-profile.test.cjs:274, test/real-estate-profile.test.cjs:323 |
| test/real-estate-profile.test.cjs | qualificationContract | variable | 64-64 | no | test runner entrypoint | 2 | test/real-estate-profile.test.cjs:219, test/real-estate-profile.test.cjs:246 |
| test/real-estate-profile.test.cjs | workspaceTemplate | variable | 65-65 | no | test runner entrypoint | 4 | test/real-estate-profile.test.cjs:258, test/real-estate-profile.test.cjs:262, test/real-estate-profile.test.cjs:266, test/real-estate-profile.test.cjs:268 |
| test/real-estate-profile.test.cjs | plain | function | 67-69 | no | test runner entrypoint | 13 | test/real-estate-profile.test.cjs:72, test/real-estate-profile.test.cjs:73, test/real-estate-profile.test.cjs:75, test/real-estate-profile.test.cjs:99, test/real-estate-profile.test.cjs:112, test/real-estate-profile.test.cjs:131, ... 7 more |
| test/real-estate-sequence-templates.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 4 | test/real-estate-sequence-templates.test.cjs:71, test/real-estate-sequence-templates.test.cjs:85, test/real-estate-sequence-templates.test.cjs:86, test/real-estate-sequence-templates.test.cjs:104 |
| test/real-estate-sequence-templates.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/real-estate-sequence-templates.test.cjs:19 |
| test/real-estate-sequence-templates.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 3 | test/real-estate-sequence-templates.test.cjs:31, test/real-estate-sequence-templates.test.cjs:34, test/real-estate-sequence-templates.test.cjs:59 |
| test/real-estate-sequence-templates.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/real-estate-sequence-templates.test.cjs:68, test/real-estate-sequence-templates.test.cjs:81, test/real-estate-sequence-templates.test.cjs:92 |
| test/real-estate-sequence-templates.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/real-estate-sequence-templates.test.cjs:20, test/real-estate-sequence-templates.test.cjs:22, test/real-estate-sequence-templates.test.cjs:23 |
| test/real-estate-sequence-templates.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/real-estate-sequence-templates.test.cjs:39 |
| test/real-estate-sequence-templates.test.cjs | createSrcLoader | function | 8-60 | no | test runner entrypoint | 1 | test/real-estate-sequence-templates.test.cjs:62 |
| test/real-estate-sequence-templates.test.cjs | loadSrcModule | variable | 62-62 | no | test runner entrypoint | 2 | test/real-estate-sequence-templates.test.cjs:63, test/real-estate-sequence-templates.test.cjs:66 |
| test/real-estate-sequence-templates.test.cjs | REAL_ESTATE_SEQUENCE_TEMPLATES | variable | 63-65 | no | test runner entrypoint | 2 | test/real-estate-sequence-templates.test.cjs:69, test/real-estate-sequence-templates.test.cjs:102 |
| test/real-estate-sequence-templates.test.cjs | BLANK_SEQUENCE_TEMPLATE | variable | 63-65 | no | test runner entrypoint | 1 | test/real-estate-sequence-templates.test.cjs:83 |
| test/real-estate-sequence-templates.test.cjs | validateSequenceDefinition | variable | 66-66 | no | test runner entrypoint | 2 | test/real-estate-sequence-templates.test.cjs:70, test/real-estate-sequence-templates.test.cjs:82 |
| test/reliability-control-room.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 42 | test/reliability-control-room.test.cjs:212, test/reliability-control-room.test.cjs:213, test/reliability-control-room.test.cjs:214, test/reliability-control-room.test.cjs:215, test/reliability-control-room.test.cjs:216, test/reliability-control-room.test.cjs:217, ... 36 more |
| test/reliability-control-room.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 2 | test/reliability-control-room.test.cjs:9, test/reliability-control-room.test.cjs:14 |
| test/reliability-control-room.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 2 | test/reliability-control-room.test.cjs:9, test/reliability-control-room.test.cjs:13 |
| test/reliability-control-room.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 5 | test/reliability-control-room.test.cjs:200, test/reliability-control-room.test.cjs:230, test/reliability-control-room.test.cjs:239, test/reliability-control-room.test.cjs:289, test/reliability-control-room.test.cjs:330 |
| test/reliability-control-room.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/reliability-control-room.test.cjs:15, test/reliability-control-room.test.cjs:17, test/reliability-control-room.test.cjs:18 |
| test/reliability-control-room.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/reliability-control-room.test.cjs:24 |
| test/reliability-control-room.test.cjs | read | function | 8-10 | no | test runner entrypoint | 10 | test/reliability-control-room.test.cjs:201, test/reliability-control-room.test.cjs:202, test/reliability-control-room.test.cjs:203, test/reliability-control-room.test.cjs:204, test/reliability-control-room.test.cjs:205, test/reliability-control-room.test.cjs:208, ... 4 more |
| test/reliability-control-room.test.cjs | loadModule | function | 12-47 | no | test runner entrypoint | 1 | test/reliability-control-room.test.cjs:145 |
| test/reliability-control-room.test.cjs | createLoggerMock | function | 49-64 | no | test runner entrypoint | 1 | test/reliability-control-room.test.cjs:150 |
| test/reliability-control-room.test.cjs | baseJob | function | 66-97 | no | test runner entrypoint | 3 | test/reliability-control-room.test.cjs:240, test/reliability-control-room.test.cjs:290, test/reliability-control-room.test.cjs:354 |
| test/reliability-control-room.test.cjs | loadRecoveryWithState | function | 99-198 | no | test runner entrypoint | 3 | test/reliability-control-room.test.cjs:268, test/reliability-control-room.test.cjs:312, test/reliability-control-room.test.cjs:379 |
| test/settings-readiness-gate.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 29 | test/settings-readiness-gate.test.cjs:13, test/settings-readiness-gate.test.cjs:14, test/settings-readiness-gate.test.cjs:15, test/settings-readiness-gate.test.cjs:16, test/settings-readiness-gate.test.cjs:17, test/settings-readiness-gate.test.cjs:18, ... 23 more |
| test/settings-readiness-gate.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/settings-readiness-gate.test.cjs:7 |
| test/settings-readiness-gate.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/settings-readiness-gate.test.cjs:7 |
| test/settings-readiness-gate.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/settings-readiness-gate.test.cjs:10, test/settings-readiness-gate.test.cjs:32, test/settings-readiness-gate.test.cjs:40 |
| test/settings-readiness-gate.test.cjs | read | function | 6-8 | no | test runner entrypoint | 3 | test/settings-readiness-gate.test.cjs:11, test/settings-readiness-gate.test.cjs:33, test/settings-readiness-gate.test.cjs:41 |
| test/unified-memory-dashboard-view.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 38 | test/unified-memory-dashboard-view.test.cjs:141, test/unified-memory-dashboard-view.test.cjs:142, test/unified-memory-dashboard-view.test.cjs:143, test/unified-memory-dashboard-view.test.cjs:144, test/unified-memory-dashboard-view.test.cjs:145, test/unified-memory-dashboard-view.test.cjs:146, ... 32 more |
| test/unified-memory-dashboard-view.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 2 | test/unified-memory-dashboard-view.test.cjs:9, test/unified-memory-dashboard-view.test.cjs:14 |
| test/unified-memory-dashboard-view.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 2 | test/unified-memory-dashboard-view.test.cjs:9, test/unified-memory-dashboard-view.test.cjs:13 |
| test/unified-memory-dashboard-view.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/unified-memory-dashboard-view.test.cjs:45, test/unified-memory-dashboard-view.test.cjs:159 |
| test/unified-memory-dashboard-view.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/unified-memory-dashboard-view.test.cjs:15, test/unified-memory-dashboard-view.test.cjs:17, test/unified-memory-dashboard-view.test.cjs:18 |
| test/unified-memory-dashboard-view.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/unified-memory-dashboard-view.test.cjs:24 |
| test/unified-memory-dashboard-view.test.cjs | read | function | 8-10 | no | test runner entrypoint | 9 | test/unified-memory-dashboard-view.test.cjs:160, test/unified-memory-dashboard-view.test.cjs:161, test/unified-memory-dashboard-view.test.cjs:162, test/unified-memory-dashboard-view.test.cjs:163, test/unified-memory-dashboard-view.test.cjs:164, test/unified-memory-dashboard-view.test.cjs:165, ... 3 more |
| test/unified-memory-dashboard-view.test.cjs | loadModule | function | 12-43 | no | test runner entrypoint | 1 | test/unified-memory-dashboard-view.test.cjs:47 |
| test/vapi-phone.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 6 | test/vapi-phone.test.cjs:31, test/vapi-phone.test.cjs:32, test/vapi-phone.test.cjs:33, test/vapi-phone.test.cjs:37, test/vapi-phone.test.cjs:38, test/vapi-phone.test.cjs:39 |
| test/vapi-phone.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/vapi-phone.test.cjs:10 |
| test/vapi-phone.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/vapi-phone.test.cjs:9 |
| test/vapi-phone.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/vapi-phone.test.cjs:30, test/vapi-phone.test.cjs:36 |
| test/vapi-phone.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/vapi-phone.test.cjs:11, test/vapi-phone.test.cjs:13, test/vapi-phone.test.cjs:14 |
| test/vapi-phone.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/vapi-phone.test.cjs:19 |
| test/vapi-phone.test.cjs | loadVapiPhoneModule | function | 8-26 | no | test runner entrypoint | 1 | test/vapi-phone.test.cjs:28 |
| test/vapi-phone.test.cjs | phone | variable | 28-28 | no | test runner entrypoint | 6 | test/vapi-phone.test.cjs:31, test/vapi-phone.test.cjs:32, test/vapi-phone.test.cjs:33, test/vapi-phone.test.cjs:37, test/vapi-phone.test.cjs:38, test/vapi-phone.test.cjs:39 |
| test/vapi-simulator-auth.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 4 | test/vapi-simulator-auth.test.cjs:40, test/vapi-simulator-auth.test.cjs:41, test/vapi-simulator-auth.test.cjs:50, test/vapi-simulator-auth.test.cjs:54 |
| test/vapi-simulator-auth.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/vapi-simulator-auth.test.cjs:16 |
| test/vapi-simulator-auth.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/vapi-simulator-auth.test.cjs:9 |
| test/vapi-simulator-auth.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/vapi-simulator-auth.test.cjs:37, test/vapi-simulator-auth.test.cjs:44, test/vapi-simulator-auth.test.cjs:53 |
| test/vapi-simulator-auth.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/vapi-simulator-auth.test.cjs:17, test/vapi-simulator-auth.test.cjs:19, test/vapi-simulator-auth.test.cjs:20 |
| test/vapi-simulator-auth.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/vapi-simulator-auth.test.cjs:25 |
| test/vapi-simulator-auth.test.cjs | loadSimulatorAuthModule | function | 8-33 | no | test runner entrypoint | 1 | test/vapi-simulator-auth.test.cjs:35 |
| test/vapi-simulator-auth.test.cjs | auth | variable | 35-35 | no | test runner entrypoint | 3 | test/vapi-simulator-auth.test.cjs:40, test/vapi-simulator-auth.test.cjs:50, test/vapi-simulator-auth.test.cjs:55 |
| test/whatsapp-agent-production-contract.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 122 | test/whatsapp-agent-production-contract.test.cjs:13, test/whatsapp-agent-production-contract.test.cjs:14, test/whatsapp-agent-production-contract.test.cjs:15, test/whatsapp-agent-production-contract.test.cjs:16, test/whatsapp-agent-production-contract.test.cjs:17, test/whatsapp-agent-production-contract.test.cjs:18, ... 116 more |
| test/whatsapp-agent-production-contract.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/whatsapp-agent-production-contract.test.cjs:7 |
| test/whatsapp-agent-production-contract.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/whatsapp-agent-production-contract.test.cjs:7 |
| test/whatsapp-agent-production-contract.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 16 | test/whatsapp-agent-production-contract.test.cjs:10, test/whatsapp-agent-production-contract.test.cjs:24, test/whatsapp-agent-production-contract.test.cjs:40, test/whatsapp-agent-production-contract.test.cjs:55, test/whatsapp-agent-production-contract.test.cjs:66, test/whatsapp-agent-production-contract.test.cjs:81, ... 10 more |
| test/whatsapp-agent-production-contract.test.cjs | read | function | 6-8 | no | test runner entrypoint | 25 | test/whatsapp-agent-production-contract.test.cjs:11, test/whatsapp-agent-production-contract.test.cjs:25, test/whatsapp-agent-production-contract.test.cjs:41, test/whatsapp-agent-production-contract.test.cjs:42, test/whatsapp-agent-production-contract.test.cjs:56, test/whatsapp-agent-production-contract.test.cjs:67, ... 19 more |
| test/whatsapp-direct-advisor.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 19 | test/whatsapp-direct-advisor.test.cjs:44, test/whatsapp-direct-advisor.test.cjs:45, test/whatsapp-direct-advisor.test.cjs:54, test/whatsapp-direct-advisor.test.cjs:55, test/whatsapp-direct-advisor.test.cjs:64, test/whatsapp-direct-advisor.test.cjs:65, ... 13 more |
| test/whatsapp-direct-advisor.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/whatsapp-direct-advisor.test.cjs:17 |
| test/whatsapp-direct-advisor.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/whatsapp-direct-advisor.test.cjs:9 |
| test/whatsapp-direct-advisor.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 6 | test/whatsapp-direct-advisor.test.cjs:38, test/whatsapp-direct-advisor.test.cjs:48, test/whatsapp-direct-advisor.test.cjs:58, test/whatsapp-direct-advisor.test.cjs:68, test/whatsapp-direct-advisor.test.cjs:78, test/whatsapp-direct-advisor.test.cjs:88 |
| test/whatsapp-direct-advisor.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/whatsapp-direct-advisor.test.cjs:18, test/whatsapp-direct-advisor.test.cjs:20, test/whatsapp-direct-advisor.test.cjs:21 |
| test/whatsapp-direct-advisor.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/whatsapp-direct-advisor.test.cjs:26 |
| test/whatsapp-direct-advisor.test.cjs | loadDirectAdvisorModule | function | 8-34 | no | test runner entrypoint | 1 | test/whatsapp-direct-advisor.test.cjs:36 |
| test/whatsapp-direct-advisor.test.cjs | directAdvisor | variable | 36-36 | no | test runner entrypoint | 6 | test/whatsapp-direct-advisor.test.cjs:39, test/whatsapp-direct-advisor.test.cjs:49, test/whatsapp-direct-advisor.test.cjs:59, test/whatsapp-direct-advisor.test.cjs:69, test/whatsapp-direct-advisor.test.cjs:79, test/whatsapp-direct-advisor.test.cjs:89 |
| test/whatsapp-fast-path.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 7 | test/whatsapp-fast-path.test.cjs:46, test/whatsapp-fast-path.test.cjs:47, test/whatsapp-fast-path.test.cjs:48, test/whatsapp-fast-path.test.cjs:59, test/whatsapp-fast-path.test.cjs:71, test/whatsapp-fast-path.test.cjs:72, ... 1 more |
| test/whatsapp-fast-path.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/whatsapp-fast-path.test.cjs:17 |
| test/whatsapp-fast-path.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/whatsapp-fast-path.test.cjs:9 |
| test/whatsapp-fast-path.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/whatsapp-fast-path.test.cjs:37, test/whatsapp-fast-path.test.cjs:51, test/whatsapp-fast-path.test.cjs:62 |
| test/whatsapp-fast-path.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/whatsapp-fast-path.test.cjs:18, test/whatsapp-fast-path.test.cjs:20, test/whatsapp-fast-path.test.cjs:21 |
| test/whatsapp-fast-path.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/whatsapp-fast-path.test.cjs:26 |
| test/whatsapp-fast-path.test.cjs | loadFastPathModule | function | 8-33 | no | test runner entrypoint | 1 | test/whatsapp-fast-path.test.cjs:35 |
| test/whatsapp-fast-path.test.cjs | fastPath | variable | 35-35 | no | test runner entrypoint | 3 | test/whatsapp-fast-path.test.cjs:38, test/whatsapp-fast-path.test.cjs:52, test/whatsapp-fast-path.test.cjs:63 |
| test/whatsapp-production-queue-pipeline.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 43 | test/whatsapp-production-queue-pipeline.test.cjs:524, test/whatsapp-production-queue-pipeline.test.cjs:526, test/whatsapp-production-queue-pipeline.test.cjs:528, test/whatsapp-production-queue-pipeline.test.cjs:529, test/whatsapp-production-queue-pipeline.test.cjs:530, test/whatsapp-production-queue-pipeline.test.cjs:534, ... 37 more |
| test/whatsapp-production-queue-pipeline.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/whatsapp-production-queue-pipeline.test.cjs:10 |
| test/whatsapp-production-queue-pipeline.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/whatsapp-production-queue-pipeline.test.cjs:9 |
| test/whatsapp-production-queue-pipeline.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 3 | test/whatsapp-production-queue-pipeline.test.cjs:487, test/whatsapp-production-queue-pipeline.test.cjs:567, test/whatsapp-production-queue-pipeline.test.cjs:578 |
| test/whatsapp-production-queue-pipeline.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/whatsapp-production-queue-pipeline.test.cjs:11, test/whatsapp-production-queue-pipeline.test.cjs:13, test/whatsapp-production-queue-pipeline.test.cjs:14 |
| test/whatsapp-production-queue-pipeline.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 2 | test/whatsapp-production-queue-pipeline.test.cjs:328, test/whatsapp-production-queue-pipeline.test.cjs:457 |
| test/whatsapp-production-queue-pipeline.test.cjs | transpile | function | 8-19 | no | test runner entrypoint | 3 | test/whatsapp-production-queue-pipeline.test.cjs:120, test/whatsapp-production-queue-pipeline.test.cjs:360, test/whatsapp-production-queue-pipeline.test.cjs:568 |
| test/whatsapp-production-queue-pipeline.test.cjs | createLoggerStub | function | 21-34 | no | test runner entrypoint | 2 | test/whatsapp-production-queue-pipeline.test.cjs:122, test/whatsapp-production-queue-pipeline.test.cjs:362 |
| test/whatsapp-production-queue-pipeline.test.cjs | createPipelineState | function | 36-72 | no | test runner entrypoint | 2 | test/whatsapp-production-queue-pipeline.test.cjs:488, test/whatsapp-production-queue-pipeline.test.cjs:579 |
| test/whatsapp-production-queue-pipeline.test.cjs | createWebhookPrismaStub | function | 74-117 | no | test runner entrypoint | 1 | test/whatsapp-production-queue-pipeline.test.cjs:123 |
| test/whatsapp-production-queue-pipeline.test.cjs | loadWebhookRoute | function | 119-357 | no | test runner entrypoint | 2 | test/whatsapp-production-queue-pipeline.test.cjs:489, test/whatsapp-production-queue-pipeline.test.cjs:582 |
| test/whatsapp-production-queue-pipeline.test.cjs | loadAutomationProcess | function | 359-475 | no | test runner entrypoint | 1 | test/whatsapp-production-queue-pipeline.test.cjs:490 |
| test/whatsapp-production-queue-pipeline.test.cjs | createWebhookRequest | function | 477-485 | no | test runner entrypoint | 2 | test/whatsapp-production-queue-pipeline.test.cjs:493, test/whatsapp-production-queue-pipeline.test.cjs:585 |
| test/whatsapp-property-intent.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 9 | test/whatsapp-property-intent.test.cjs:39, test/whatsapp-property-intent.test.cjs:40, test/whatsapp-property-intent.test.cjs:41, test/whatsapp-property-intent.test.cjs:42, test/whatsapp-property-intent.test.cjs:48, test/whatsapp-property-intent.test.cjs:49, ... 3 more |
| test/whatsapp-property-intent.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/whatsapp-property-intent.test.cjs:17 |
| test/whatsapp-property-intent.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/whatsapp-property-intent.test.cjs:9 |
| test/whatsapp-property-intent.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/whatsapp-property-intent.test.cjs:38, test/whatsapp-property-intent.test.cjs:45 |
| test/whatsapp-property-intent.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/whatsapp-property-intent.test.cjs:18, test/whatsapp-property-intent.test.cjs:20, test/whatsapp-property-intent.test.cjs:21 |
| test/whatsapp-property-intent.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/whatsapp-property-intent.test.cjs:26 |
| test/whatsapp-property-intent.test.cjs | loadPropertyIntentModule | function | 8-34 | no | test runner entrypoint | 1 | test/whatsapp-property-intent.test.cjs:36 |
| test/whatsapp-property-intent.test.cjs | intent | variable | 36-36 | no | test runner entrypoint | 5 | test/whatsapp-property-intent.test.cjs:39, test/whatsapp-property-intent.test.cjs:40, test/whatsapp-property-intent.test.cjs:41, test/whatsapp-property-intent.test.cjs:42, test/whatsapp-property-intent.test.cjs:46 |
| test/whatsapp-queue-policy.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 29 | test/whatsapp-queue-policy.test.cjs:39, test/whatsapp-queue-policy.test.cjs:40, test/whatsapp-queue-policy.test.cjs:44, test/whatsapp-queue-policy.test.cjs:51, test/whatsapp-queue-policy.test.cjs:60, test/whatsapp-queue-policy.test.cjs:67, ... 23 more |
| test/whatsapp-queue-policy.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/whatsapp-queue-policy.test.cjs:17 |
| test/whatsapp-queue-policy.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/whatsapp-queue-policy.test.cjs:9 |
| test/whatsapp-queue-policy.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 8 | test/whatsapp-queue-policy.test.cjs:38, test/whatsapp-queue-policy.test.cjs:50, test/whatsapp-queue-policy.test.cjs:59, test/whatsapp-queue-policy.test.cjs:95, test/whatsapp-queue-policy.test.cjs:125, test/whatsapp-queue-policy.test.cjs:147, ... 2 more |
| test/whatsapp-queue-policy.test.cjs | ts | variable | 5-5 | no | test runner entrypoint | 3 | test/whatsapp-queue-policy.test.cjs:18, test/whatsapp-queue-policy.test.cjs:20, test/whatsapp-queue-policy.test.cjs:21 |
| test/whatsapp-queue-policy.test.cjs | vm | variable | 6-6 | no | test runner entrypoint | 1 | test/whatsapp-queue-policy.test.cjs:26 |
| test/whatsapp-queue-policy.test.cjs | loadPolicyModule | function | 8-34 | no | test runner entrypoint | 1 | test/whatsapp-queue-policy.test.cjs:36 |
| test/whatsapp-queue-policy.test.cjs | policy | variable | 36-36 | no | test runner entrypoint | 29 | test/whatsapp-queue-policy.test.cjs:39, test/whatsapp-queue-policy.test.cjs:41, test/whatsapp-queue-policy.test.cjs:45, test/whatsapp-queue-policy.test.cjs:52, test/whatsapp-queue-policy.test.cjs:61, test/whatsapp-queue-policy.test.cjs:68, ... 23 more |
| test/worker-dispatch-cutover.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 24 | test/worker-dispatch-cutover.test.cjs:14, test/worker-dispatch-cutover.test.cjs:15, test/worker-dispatch-cutover.test.cjs:16, test/worker-dispatch-cutover.test.cjs:17, test/worker-dispatch-cutover.test.cjs:18, test/worker-dispatch-cutover.test.cjs:19, ... 18 more |
| test/worker-dispatch-cutover.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/worker-dispatch-cutover.test.cjs:7 |
| test/worker-dispatch-cutover.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/worker-dispatch-cutover.test.cjs:7 |
| test/worker-dispatch-cutover.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 4 | test/worker-dispatch-cutover.test.cjs:10, test/worker-dispatch-cutover.test.cjs:23, test/worker-dispatch-cutover.test.cjs:35, test/worker-dispatch-cutover.test.cjs:43 |
| test/worker-dispatch-cutover.test.cjs | read | function | 6-8 | no | test runner entrypoint | 12 | test/worker-dispatch-cutover.test.cjs:11, test/worker-dispatch-cutover.test.cjs:12, test/worker-dispatch-cutover.test.cjs:24, test/worker-dispatch-cutover.test.cjs:25, test/worker-dispatch-cutover.test.cjs:26, test/worker-dispatch-cutover.test.cjs:36, ... 6 more |
| test/workspace-admin-delete.test.cjs | assert | variable | 1-1 | no | test runner entrypoint | 4 | test/workspace-admin-delete.test.cjs:28, test/workspace-admin-delete.test.cjs:38, test/workspace-admin-delete.test.cjs:47, test/workspace-admin-delete.test.cjs:48 |
| test/workspace-admin-delete.test.cjs | fs | variable | 2-2 | no | test runner entrypoint | 1 | test/workspace-admin-delete.test.cjs:6 |
| test/workspace-admin-delete.test.cjs | path | variable | 3-3 | no | test runner entrypoint | 1 | test/workspace-admin-delete.test.cjs:7 |
| test/workspace-admin-delete.test.cjs | test | variable | 4-4 | no | test runner entrypoint | 2 | test/workspace-admin-delete.test.cjs:11, test/workspace-admin-delete.test.cjs:36 |
| test/workspace-admin-delete.test.cjs | source | variable | 6-9 | no | test runner entrypoint | 3 | test/workspace-admin-delete.test.cjs:29, test/workspace-admin-delete.test.cjs:37, test/workspace-admin-delete.test.cjs:46 |


Evidence artifact: `artifacts/phase-1-symbols.json`.
