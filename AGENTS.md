# Agent Operating Guide

Purpose: read this file before working in this repo. It defines how to use repo memory files, how to reason about architecture, and which tools to use for safer actions.

Last updated: 2026-05-28

## Required First Read

Before planning or editing, read these files if they exist:

1. `agents.md`
2. `discussion.md`
3. `architectural_decisions.md`
4. `docs/12-source-code-ai-agent-calling-tool-audit.md`
5. `docs/11-current-system-plain-language-walkthrough.md`
6. `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

If `discussion.md`, `agents.md`, or `architectural_decisions.md` does not exist, create it before continuing.

If historical uppercase files such as `AGENTS.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CHANGELOG.md`, or `CONTEXT.md` are missing or deleted, do not silently restore them. Treat the deletion as user-owned state and ask only if the task requires those files.

## Memory File Roles

### `discussion.md`

Stores current conversation summary, product direction, active disagreements, user preferences, and open questions.

Update it when:

- the user changes product direction
- an architecture decision becomes likely but not finalized
- an audit identifies a major source of truth
- a future task depends on something discussed in chat

### `architectural_decisions.md`

Stores timestamped architecture decisions and implementation changes.

Update it when:

- a decision is made
- a runtime behavior changes
- a prompt/tool contract changes
- a database/schema/provider path changes
- a risk is accepted
- a recommendation is overridden

Keep entries clear:

- timestamp
- decision
- previous state
- new state
- files changed
- reason
- risks
- validation
- follow-up

### `docs/12-source-code-ai-agent-calling-tool-audit.md`

Use this as the current source-code audit for WhatsApp agent, chatbot prompt, tool-agent, AI calling, and Vapi/Bolna tool behavior.

Do not treat it as implementation truth if source code later changes. Re-audit code when changing runtime behavior.

### `docs/11-current-system-plain-language-walkthrough.md`

Use this for broad system orientation only. For implementation decisions, inspect source code directly.

### `docs/13-n8n-style-agent-tools-memory-deep-dive.md`

Use this for the current n8n-style Priya tool and memory direction.

The accepted framing is:

- n8n is a useful agent architecture pattern.
- The app should remain the workflow engine and source of truth.
- Priya may use n8n-style narrow tools and session memory.
- Memory should be scoped by workspace plus normalized phone, preferably using a privacy-safe session key.
- Durable business memory remains in the app database.

## How To Reason About This App

This is a production lead-conversion SaaS, not a demo.

Think in event flows:

- external webhook received
- workspace identified
- provider signature or secret verified
- database record created or updated
- job queued or processed
- agent decision made
- provider request sent
- provider callback received
- app state updated
- dashboard/operator visibility exposed

Do not think only in files.

Before changing behavior, map:

- who calls this
- what this calls
- what database state it owns
- what provider it talks to
- what happens on timeout
- what happens on duplicate event
- what happens on retry
- what the dashboard can see
- what the consultant/operator can do

## Current Architecture Direction

The current direction is to simplify WhatsApp agent ownership.

Target ownership:

- App owns workflow, routing, calls, follow-ups, status normalization, booking finality, consultant assignment, and CRM sync.
- Priya WhatsApp agent owns lead-facing reply and extraction only.
- Tools perform narrow verified actions.
- Database owns durable state.
- Dashboard exposes every decision and failure.

Avoid adding more autonomous agent tools until ownership is clarified.

## Preferred WhatsApp Agent Shape

There should be one smart lightweight WhatsApp agent.

The agent should output:

- exact reply to send
- data/preferences collected
- lead summary
- score signal or interest signal
- status signal
- human handoff request
- confidence

The app should compute:

- durable score
- durable lead status
- no-reply follow-up
- AI call scheduling
- consultant handoff
- booking progression
- CRM sync

## Prompt Layer Rules

Use two prompt layers.

### Workspace-Editable Layer

Contains:

- tone
- identity
- business profile
- fields to collect
- how to ask naturally
- workspace-specific guidance

Must not contain:

- app JSON protocol
- database table names
- provider names unless the workspace requires them
- internal routing rules
- tool schemas

### App-Bound Layer

Contains:

- exact output JSON contract
- tool usage rules
- safety rules
- "what agent owns" and "what app owns"
- never-leak rules

This layer is controlled by the app and should stay stable.

## Tool Guidance

Use tools narrowly.

Good WhatsApp tools:

- read lead context
- read knowledge
- request image send
- request human handoff

Avoid giving WhatsApp agent direct tools for:

- starting AI calls
- enrolling sequences
- directly changing durable lead status
- directly booking final appointments without app validation
- CRM sync
- broad workflow decisions

## Special Tool Usage

Use `rg` or `rg --files` first for source search.

Do not use GitNexus in this repo unless the user explicitly re-enables it. The user asked to avoid GitNexus and rely on source inspection, `rg`, tests, and direct impact mapping.

Use `apply_patch` for manual file edits.

Do not use destructive git commands unless explicitly requested.

Do not revert user changes. Current worktree may intentionally contain deleted historical docs.

## Before Editing Runtime

State:

- what will change
- what it connects to
- what could break
- what will not be touched

For risky changes, wait for confirmation.

Runtime behavior rule:

- Do not add hardcoded lead-facing chatbot replies, provider recovery replies, or broad shortcut answers without first stating the exact behavior change to the user.
- Speed work must optimize the real pipe: webhook storage, dispatch, job lease, Priya execution, outbound dedupe/send, and trace visibility.
- Priya owns wording for normal conversation turns. App-owned deterministic replies are allowed only for narrow utility cases that do not impersonate business advice, such as simple date/day answers or already-defined media/memory confirmations.

## Rewrite Instead Of Layering

When changing a runtime flow, do not leave the old behavior in place and add a second competing path beside it.

Expected behavior:

- Identify the old flow that the new flow replaces.
- Completely remove obsolete branches, prompts, tool contracts, and fallback paths that would keep competing ownership alive.
- Rewrite the affected section into one clear flow with one owner.
- Do not isolate the old flow as a fallback unless the user explicitly approves that exception.
- Keep only compatibility adapters that are required for existing callers, and label them as temporary migration adapters in comments or docs.
- If deleting the old path is risky because callers are unclear, stop and map the callers first instead of stacking another patch on top.

This does not mean broad refactors are allowed by default. It means when a requested change replaces behavior, the replacement should be clean and complete inside the scoped area, not an accumulation of old plus new logic.

## Complete What You Touch

When you start a phase or touch a production path, finish the scoped path to a production-grade state before moving on.

Expected behavior:

- Do not leave a touched feature half-wired with only UI, only API, or only docs.
- If you add an operator action, include the backend action, UI state, failure visibility, audit/timeline trail where relevant, tests, and memory docs.
- If production-grade completion is blocked, stop, state the blocker, and record the residual risk in `CONTEXT.md` and `architectural_decisions.md`.
- Avoid "we will handle it later" for work you already changed unless the remaining piece is explicitly outside the selected scope.

## Correct Known Risks In Scope

When a risk is visible inside the phase or production path currently being touched, correct it in the same slice instead of only documenting it.

Expected behavior:

- Do not knowingly ship a touched flow with a preventable duplicate-owner, hidden-failure, or stale-dashboard risk.
- If correcting the risk would expand beyond the selected scope, state the boundary clearly before proceeding.
- If the risk is outside the selected scope, record it in `CONTEXT.md` and `architectural_decisions.md` with the reason it was not changed.

## Tidy The Touched Scope

After implementing a replacement, do a cleanup pass in the same touched scope before final validation.

Expected behavior:

- Remove obsolete code, duplicate UI, stale labels, dead imports, old branches, and redundant helper paths that the new implementation has replaced.
- Keep one clear owner for each behavior.
- Do not keep the old path "just in case" unless the user explicitly accepts that risk.
- Do not delete uncertain code blindly. Trace references first; if the owner is unclear, stop and map it instead of guessing.
- The cleanup is scoped. Do not use this rule as permission for broad unrelated refactors.

## High-Risk Scoped Work Without Duplication

When the user approves proceeding through a high-risk area, proceed, but do not create duplicate affected paths.

Expected behavior:

- Build the affected-area map first: callers, downstream services, database state, provider boundaries, dashboard surfaces, tests, and docs.
- Keep the work scoped to the selected production path, but update all callers and contracts inside that path.
- Do not duplicate code to support the new path if the old path is being replaced.
- Remove obsolete provider-specific branches, stale labels, old writers, and dead helpers from the touched scope after the replacement works.
- If a shared helper avoids duplication inside the touched scope, create or reuse that helper instead of copying logic into each provider adapter.
- Record the affected areas, behavior change, risk accepted, validation, and remaining risk in `discussion.md`, `architectural_decisions.md`, `CHANGELOG.md`, and `CONTEXT.md`.
- If the risk is outside the selected scope, leave it alone but record why it was not changed.

## After Editing

Report:

- files changed
- behavior changed
- what to test
- validation run
- remaining risk

Update `discussion.md` and `architectural_decisions.md` when the change is significant.

## Push After Code Changes

After code changes in this repo, do not leave the work local.

Expected behavior:

- Validate the touched path first.
- Commit the completed change.
- Push to `main` unless the user explicitly names another branch or says not to push.
- If deployment or migration is also required, state whether that was done separately from the Git push.

For documentation-only changes, push when the docs record operating rules, runtime decisions, deployment notes, or other repo memory that future code work depends on.
