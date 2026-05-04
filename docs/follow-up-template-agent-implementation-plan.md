# Follow-Up Template Agent Implementation Plan

## Goal

Build the AI Follow-Up Generator Agent as a production workflow that can:

1. Review the current WhatsApp message templates available in Meta and the local database.
2. Decide whether an existing approved template fits the lead-specific follow-up need.
3. Generate variable values for an approved template when the template fits.
4. Generate a new Meta-compliant template when no approved template fits.
5. Submit the new template to Meta for approval.
6. Sync Meta approval status and use the template only after it is approved.
7. Capture Meta rejection reasons as durable learnings.
8. Use those learnings in future template generation.
9. Surface each action in live agent logs and AI traces.

The workflow must keep provider credentials and Meta side effects server-owned. The LLM can decide and draft, but the app must validate, persist, submit, sync, and send.

## Current Code Findings

### Existing Follow-Up Writer

File: `src/lib/ai/follow-up.ts`

- `generateFollowUp()` writes a single personalized WhatsApp follow-up message.
- It receives the unified lead context, sequence position, and optional custom prompt.
- It returns JSON with `message`, `tone`, `reasoning`, and `assetId`.
- It does not know which Meta templates exist.
- It does not choose approved templates.
- It does not create or submit templates.
- It does not learn from Meta rejection reasons.

### Existing Sequence Execution

Files:

- `src/lib/services/pipeline.ts`
- `src/app/api/cron/sequences/route.ts`

Current behavior:

- `SEND_MESSAGE` nodes can send an approved template if a template is manually selected.
- If no template is selected and the lead is inside the 24-hour WhatsApp window, the system can generate free text.
- If the lead is outside the 24-hour window, free text is blocked and the step fails unless a template is already configured.
- `generateTemplateVariables()` can fill variables for an existing template.

Missing behavior:

- The follow-up agent cannot autonomously inspect approved Meta templates.
- The follow-up agent cannot select a matching template.
- The follow-up agent cannot create a new template when needed.
- The sequence engine cannot pause cleanly for template approval and resume after approval.
- Rejection reasons are stored only on the template, not converted into reusable learning guidance.

### Existing Template System

Files:

- `src/lib/whatsapp-templates.ts`
- `src/app/api/templates/route.ts`
- `src/lib/integration-metadata.ts`
- `src/app/api/integrations/whatsapp/metadata/route.ts`

Current behavior:

- Local templates are stored in `WhatsAppTemplate`.
- Prebuilt templates are seeded when `/api/templates` is loaded.
- Templates can be created manually in the dashboard.
- Templates can be submitted to Meta.
- Template status can be synced from Meta.
- Meta template metadata can be fetched from the connected WhatsApp Business Account.

Missing behavior:

- Remote Meta templates are not automatically imported into local storage for agent use.
- The template selector is manual, not agentic.
- There is no template fit scoring.
- There is no retry/revision loop for rejected templates.
- There is no durable learning model.

### Existing Observability

Files:

- `prisma/schema.prisma`
- `src/lib/ai/turn-trace.ts`
- `src/app/api/dashboard/activity/route.ts`
- `src/components/dashboard/live-activity-card.tsx`

Current behavior:

- `AgentTurnTrace` records WhatsApp chatbot traces.
- Dashboard activity shows messages, jobs, traces, tool executions, and outbound delivery.

Missing behavior:

- Follow-up template agent runs do not get a first-class trace.
- Template selection, draft creation, Meta submission, sync, rejection learning, and template send are not shown as tool-level actions.

## Meta API Constraints To Respect

Sources checked:

- Meta Cloud API overview: `https://meta-preview.mintlify.io/docs/whatsapp/cloud-api/overview`
- Meta-hosted WhatsApp SDK template send reference: `https://whatsapp.github.io/WhatsApp-Nodejs-SDK/api-reference/messages/template/`
- Meta Postman WhatsApp Business Platform parameter object: `https://www.postman.com/meta/whatsapp-business-platform/folder/ww43riu/parameter-object`

Important constraints:

- Outside the 24-hour customer service window, WhatsApp requires approved templates.
- Templates are associated with the WhatsApp Business Account.
- Templates must be created, reviewed, and approved before use.
- Template sends fill component parameters dynamically.
- Text template parameters must remain short and valid for the component limits.
- Template review can be asynchronous, so the sequence must wait and retry instead of pretending a newly submitted template is immediately usable.

## Target Architecture

### Three AI Layers

1. WhatsApp Chatbot Agent
   - Triggered by inbound WhatsApp messages.
   - Uses RAG, assets, booking, handoff, qualification, sequence enrollment, reply, and finalize tools.
   - Must reply in real time when configured correctly.

2. AI Follow-Up Generator Agent
   - Triggered by sequence follow-up nodes and scheduled follow-up retries.
   - Decides whether to use free text, an approved template, or a newly generated template.
   - Uses Meta template tools and local learning memory.
   - Does not handle live inbound chat.

3. Vapi Call Briefing Layer
   - Builds the voice call briefing from previous interactions, preferences, lead memory, and business context.
   - Injects the briefing into a fixed voice persona and Vapi tool guide.
   - Does not write WhatsApp follow-up templates.

### Follow-Up Template Agent Tool Contract

The follow-up agent should receive a strict tool guide that describes these actions:

- `inspectAvailableTemplates`
  - Server loads local templates and current Meta templates.
  - The agent uses this inventory to decide whether a template can safely be reused.

- `useExistingTemplate`
  - Agent selects an approved template by ID and gives a fit reason.
  - Server validates that the template is approved and belongs to the workspace.

- `draftNewMetaTemplate`
  - Agent proposes a compliant template draft.
  - Server validates name, body, variables, category, and placeholders.
  - Server saves it locally as `DRAFT`.

- `submitTemplateForApproval`
  - Server submits the saved draft to Meta.
  - Server stores `PENDING` status and Meta template ID.
  - Server increments approval attempt counters.

- `recordTemplateLearning`
  - Server stores Meta rejection reasons and corrected guidance in durable database rows.
  - The agent reads the latest learning Markdown on every future draft.

- `finalizeFollowUpPlan`
  - Agent returns one of:
    - `SEND_FREE_TEXT`
    - `SEND_APPROVED_TEMPLATE`
    - `WAITING_FOR_TEMPLATE_APPROVAL`
    - `ESCALATE_TO_HUMAN`

## Production Design Decision: Learning Storage

The user-facing concept is a `learnings.md` file. In production, deployed files are not a safe runtime write target. A Vercel serverless function can read bundled files, but runtime writes are not durable across deployments and instances.

Therefore the implementation uses:

1. A seed Markdown file: `docs/whatsapp-template-agent-learnings.md`
   - Stable base rules and examples packaged with the app.

2. A database-backed learning log: `WhatsAppTemplateLearning`
   - Stores Meta rejection reasons, corrected guidance, and success notes.
   - Rendered into Markdown at runtime and injected into the agent prompt.

This preserves the `learnings.md` behavior while making it production-safe.

## Database Changes

Update `WhatsAppTemplate`:

- `generatedByAgent Boolean @default(false)`
- `agentRationale String? @db.Text`
- `approvalAttemptCount Int @default(0)`
- `lastSubmittedAt DateTime?`
- `lastSyncedAt DateTime?`
- `sourceTemplateId String?`
- `metadata Json?`

Add `WhatsAppTemplateLearning`:

- `id`
- `workspaceId`
- `templateId`
- `source`
- `title`
- `lesson`
- `correction`
- `rejectionReason`
- `metadata`
- `createdAt`

Indexes:

- `@@index([workspaceId, createdAt])`
- `@@index([workspaceId, source])`
- `@@index([templateId])`

## Runtime Changes

### `src/lib/whatsapp-templates.ts`

Add:

- `syncMetaTemplatesForWorkspace(workspaceId)`
- `validateTemplateDraft(input)`
- `createAgentGeneratedTemplateDraft(input)`
- `renderTemplateLearningMarkdown(workspaceId)`
- `recordTemplateLearning(input)`
- Better `submitTemplateToMeta()` metadata updates
- Better `syncTemplateStatus()` metadata updates and rejection learning

### New file: `src/lib/ai/follow-up-template-agent.ts`

Responsibilities:

- Build the follow-up template agent prompt.
- Include the current lead context.
- Include the current Meta/local approved template inventory.
- Include the rendered learning Markdown.
- Run the agent with model-callable tools through `runToolAgent()`.
- Return a delivery plan for the sequence engine.

### `src/lib/services/pipeline.ts`

Change `executeSequenceNode()`:

- For `SEND_MESSAGE` without a manually selected template:
  - If inside 24-hour window and free text is allowed, continue current AI free-text behavior.
  - If outside 24-hour window, call the follow-up template agent.
  - If an approved template is selected, generate variables and send it.
  - If a new template is submitted, mark sequence metadata as waiting for template approval and retry later.
  - If rejection is detected, record learning and allow a bounded revision attempt.

### `src/app/api/cron/sequences/route.ts`

Change scheduled delivery:

- Before failing on unapproved scheduled templates, sync status from Meta.
- If `PENDING`, reschedule instead of failing.
- If `REJECTED`, record learning and create a bounded revision plan if attempts remain.

### `src/app/api/dashboard/activity/route.ts`

Add tool labels:

- `inspectAvailableTemplates`
- `useExistingTemplate`
- `draftNewMetaTemplate`
- `submitTemplateForApproval`
- `recordTemplateLearning`
- `finalizeFollowUpPlan`

## Template Drafting Rules For The Agent

The agent must follow these rules when drafting templates:

- Use lowercase snake_case names only.
- Make names specific and versioned, for example `tb_followup_budget_match_v1`.
- Use a clear category:
  - `UTILITY` only for transactional, appointment, or requested information.
  - `MARKETING` for promotional, re-engagement, nudges, and sales follow-ups.
- Keep the body natural and complete after variables are filled.
- Never start or end the body with a variable.
- Never place two variables next to each other.
- Do not make the entire message mostly variables.
- Use 1 to 3 variables whenever possible.
- Every variable needs a clear example.
- Variables must have stable semantic names like `first_name`, `project_context`, `next_step`.
- Do not use vague variables like `message`, `text`, or `content`.
- Do not mention unverified claims, guaranteed ROI, guaranteed discounts, or pressure tactics.
- Do not include markdown tables or bullet-heavy formatting.
- Keep the body concise enough for WhatsApp.
- Prefer reusable language that can serve multiple leads.

## Failure And Retry Rules

- Do not send a non-approved template outside the 24-hour window.
- Do not repeatedly create unlimited revisions.
- Maximum automatic template revision attempts: 2 per sequence wait cycle.
- If the template is still rejected after retries, record learning and escalate the lead to handoff or mark the sequence step blocked.
- If Meta submission fails because credentials are missing, fail closed and log the exact reason.
- If Meta returns a rejection reason, store it as a learning entry.
- If Meta returns `PENDING`, reschedule a sync instead of marking the sequence failed.

## Verification Plan

1. Run `npm run build`.
2. Confirm Prisma client generation succeeds.
3. Confirm the new migration compiles.
4. Run a local or mocked sequence smoke path for:
   - inside 24-hour free text
   - outside 24-hour approved template selection
   - outside 24-hour new template submission
   - rejected template learning capture
5. Confirm dashboard live activity shows follow-up template agent tools.

## Implementation Checklist

- [x] Add Prisma schema fields and migration.
- [x] Add seed learning Markdown.
- [x] Extend WhatsApp template helpers.
- [x] Add follow-up template agent.
- [x] Integrate agent into sequence execution.
- [x] Improve scheduled template sync behavior.
- [x] Extend dashboard activity labels.
- [x] Build and fix TypeScript issues.
- [ ] Commit and push the scoped change.
