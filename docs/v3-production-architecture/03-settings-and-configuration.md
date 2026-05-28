# Settings And Configuration

Date written: 2026-05-26 20:25 IST

Status: target settings and production-readiness contract for the v3 architecture reset.

Baseline:

- `docs/v3-production-architecture/00-current-app-inventory.md` records the current source-derived baseline.
- `docs/v3-production-architecture/01-product-operating-model.md` defines app-owned workflow and provider boundaries.
- `docs/v3-production-architecture/02-dashboard-and-roles.md` defines dashboard roles and operating surfaces.

This document defines what must be configured before a workspace can safely operate real WhatsApp lead conversion.

Implementation update, 2026-05-27:

Phase 11 is now implemented as a read-only production readiness gate. Settings now opens with a Readiness tab, calls `GET /api/settings/readiness`, and shows `productionTrafficAllowed` plus checks for workspace profile, WhatsApp, AI provider, worker runtime, durable storage, knowledge, assets, consultant routing, calendar mode, AI calling, and CRM. The gate reports readiness but does not block traffic yet.

## 1. Purpose

Settings is the control surface that decides whether a workspace is ready for production traffic.

It is not only a form page.

It must answer:

- Is this workspace identified correctly?
- Can Meta deliver inbound WhatsApp events to this workspace?
- Can the app send outbound WhatsApp messages for this workspace?
- Can Priya run with a real provider, real model, real memory, and real tools?
- Can the app safely use knowledge and assets?
- Can AI calling be triggered and reported back?
- Can CRM sync run without losing ownership of state?
- Can routing assign leads to consultants?
- Can the team see and recover failures?

The target is simple:

If a setting is required for production behavior, the dashboard must show whether it is ready, missing, failing, or intentionally disabled.

## 2. Current Settings Surface

The current Settings page has these tabs:

- Readiness
- Workspace
- WhatsApp
- Architecture
- AI Calling
- AI Prompts
- CRM Sync

The page currently shows readiness cards for:

- Production Gate
- Workspace Profile
- WhatsApp Channel
- AI Prompt Layer
- CRM Sync

The Readiness tab now shows a broader workspace readiness report. The top cards still summarize major local sections.

Current save and test paths exist for:

- workspace profile
- WhatsApp configuration
- Meta phone and template discovery
- WhatsApp embedded signup
- WhatsApp token renewal check
- AI provider, model, and key
- live model metadata fetch
- GitHub Copilot device login
- production-style Priya dry run
- AI architecture toggles
- AI calling connection
- CRM configuration
- CRM connection test
- workspace deletion

This is a strong base.

The issue is not that Settings is empty. The issue is that readiness is not yet complete enough to be the single production gate.

## 3. Production Readiness Principle

A workspace should have a clear traffic state:

- Draft
- Ready for internal test
- Ready for WhatsApp inbound
- Ready for WhatsApp outbound
- Ready for AI replies
- Ready for human handoff
- Ready for AI calling
- Ready for CRM sync
- Production ready
- Paused
- Broken

Today, Settings has several local readiness checks, but it does not yet produce one clear workspace readiness result.

Target:

Settings should calculate a readiness report and show exactly which area blocks production traffic.

Example:

```text
Workspace readiness: not production ready
Blocking:
- WhatsApp outbound has no successful send test.
- Priya dry run failed on finalizePriyaWhatsAppTurn.
- No active consultant exists for routing.
Non-blocking:
- CRM is disabled.
- AI calling is disabled.
```

## 4. Configuration Ownership

Settings should be split into three ownership classes.

### Workspace-editable configuration

These are business-specific values the workspace can safely edit:

- workspace name
- business description
- business type
- target audience
- offer summary
- value proposition
- tone guidance
- booking guidance
- escalation guidance
- prohibited claims
- supported languages
- timezone
- WhatsApp agent tone layer
- follow-up writer guidance
- CRM sync policy
- notification preferences

### Admin-only operational configuration

These are sensitive operational values:

- Meta phone number ID
- WhatsApp Business Account ID
- Meta app ID
- Meta app secret or webhook secret
- Meta access token
- WhatsApp verify token
- AI provider
- AI model
- AI provider API key
- GitHub Copilot connection
- Vapi or Bolna trigger keys
- CRM credentials
- architecture capability toggles
- API keys
- workspace deletion

### App-locked configuration

These must not be workspace-editable:

- Priya JSON output contract
- Priya live-tool names
- Priya finalizer requirement
- tool schemas
- webhook verification rules
- retry policy
- queue leasing rules
- durable state transitions
- tenant isolation rules
- provider event dedupe rules
- exact database ownership rules
- CRM sync execution rules
- routing state machine
- call outcome normalization

This split matters because the workspace should control business language, but not the internal protocol that keeps the app reliable.

## 5. Current Source Reality

The current Settings source uses these records and services:

- `Workspace`
- `Workspace.metadata`
- `WhatsAppConfig`
- `WhatsAppTokenRenewalLog`
- `AIConfig`
- `VapiConfig`
- `CrmConfig`
- `NotificationPreference`
- `ApiKey`
- `AuditLog`
- GitHub Copilot connection fields inside `AIConfig`

Current endpoints involved:

- `GET /api/settings`
- `PUT /api/settings`
- `POST /api/integrations/ai/metadata`
- `POST /api/integrations/ai/test`
- `GET /api/integrations/whatsapp/metadata`
- `POST /api/integrations/whatsapp/metadata`
- `POST /api/whatsapp/embedded-signup`
- `GET /api/crm`
- `PUT /api/crm`
- `POST /api/crm`
- `GET /api/api-keys`
- `POST /api/api-keys`
- `DELETE /api/api-keys`
- `GET /api/notifications`
- `PUT /api/notifications`
- `DELETE /api/workspaces`

Current permission pattern:

- Settings generally requires Admin or Owner level workspace access.
- API keys require Admin level access.
- CRM config requires Admin level access.
- Workspace deletion requires Owner level access.
- Embedded signup requires Owner or Admin.

This is directionally correct.

## 6. Settings Readiness Matrix

This is the target production readiness matrix.

| Area | Current state | Target readiness gate | Production blocker |
| --- | --- | --- | --- |
| Workspace identity | Partially checked | Name, business type, timezone, business profile basics | Blocks AI production readiness |
| WhatsApp inbound | Configured by Meta fields and webhook values | Verified webhook challenge and signature path | Blocks inbound traffic |
| WhatsApp outbound | Configured by token and phone ID | Successful send test to safe target or test number | Blocks AI replies |
| WhatsApp token | Token renewal exists | Valid or non-expiring token, renewal logs visible | Blocks outbound if invalid |
| Templates | Meta discovery exists | Approved templates loaded and mapped for outside 24-hour window | Blocks out-of-window follow-up |
| AI provider | Provider/model/key exists | Live model fetch or production dry run passes | Blocks AI replies |
| Priya prompt | Editable prompt exists | Two-part prompt visible: editable layer plus app-locked layer | Blocks production confidence |
| Priya tools | Dry run checks tools | Required tools available and traceable | Blocks AI replies |
| Memory | Runtime has memory | Memory enabled, scoped, visible in dry run | Blocks high-quality AI replies |
| Knowledge | Separate page exists | At least one active ready knowledge base if factual answers required | Warning or blocker by policy |
| Assets | Separate page exists | Active approved assets available if image sending is enabled | Warning or blocker by policy |
| AI calling | Vapi/Bolna connection exists | Provider trigger credentials plus webhook/tool setup verified | Blocks AI calling only |
| CRM | Config and test exist | Connection test passes and sync policy is clear | Blocks CRM sync only |
| Routing | Consultant page exists | At least one active consultant and routing policy | Blocks human handoff/routing |
| Notifications | Preferences exist | Actionable work notifications enabled for owners | Warning |
| API keys | Create/revoke exists | Scoped keys and usage visibility | Blocks external intake if API intake is used |
| Audit | Settings update audit exists | All sensitive config changes audited | Should always be required |

## 7. Workspace Tab

### What it controls today

The Workspace tab controls:

- workspace name
- business description
- workspace ID display
- business type
- timezone
- target audience
- offer summary
- value proposition
- tone guidelines
- booking instructions
- escalation instructions
- prohibited claims
- supported languages
- workspace deletion

Current readiness rule:

- Workspace is considered ready when workspace name, business type, and timezone exist.

### What works today

The Workspace tab already collects the core business profile that Priya, follow-up writing, and AI calling need.

The business profile is stored inside workspace metadata, which keeps it workspace-scoped.

The tab also exposes the workspace ID for debugging integrations.

Workspace deletion has a typed confirmation and calls the workspace delete endpoint.

### What is missing

The current workspace readiness rule is too thin.

Name, business type, and timezone are not enough for a production AI workspace.

Production readiness should also evaluate:

- business description
- target audience
- offer summary
- value proposition
- tone guidance
- escalation guidance
- prohibited claims when the domain requires compliance
- supported languages if the workspace expects multilingual replies

### Target contract

Workspace settings should be the workspace-editable prompt layer source.

It should feed:

- Priya tone and identity
- fields to collect
- how to ask questions naturally
- business-specific guidance
- booking language
- escalation language
- prohibited claims
- supported languages
- timezone-aware date handling

It must not feed:

- tool schemas
- JSON output contract
- internal workflow rules
- database table names
- provider secrets
- routing algorithms

### Target UI state

Workspace tab should show:

- ready profile fields
- missing profile fields
- where each field is used
- last edited by
- last edited at
- preview of the rendered workspace prompt layer

## 8. WhatsApp Tab

### What it controls today

The WhatsApp tab controls:

- phone number ID
- WhatsApp Business Account ID
- Meta app ID
- access token
- verify token
- webhook secret or Meta app secret
- display number
- WhatsApp active toggle
- embedded signup
- Meta phone number discovery
- Meta template discovery
- webhook URL copy block
- token renewal state and logs

Current readiness rule:

If WhatsApp is active, the app requires:

- access token, stored or entered
- webhook secret, stored or entered
- phone number ID
- business account ID
- verification setup through embedded signup, verify token, or stored verify token

### What works today

The current WhatsApp tab is practical.

It lets an admin enter provider credentials manually or use embedded signup.

It can load phone numbers and templates from Meta.

It shows the webhook URL and the values that must be configured in Meta.

It saves the config and immediately checks or renews the Meta access token.

It shows token expiry, last check, last renewal, renewal status, renewal errors, and recent renewal logs.

### Current operational flow

When WhatsApp settings are saved:

1. The app stores the phone number ID, WABA ID, Meta app ID, access token, verify token, webhook secret, display number, and active state.
2. The app checks or renews the Meta access token.
3. The app returns a warning if token renewal is unhealthy.
4. The dashboard reloads settings and refreshes Meta discovery state.

When Meta metadata is loaded:

1. The app uses either draft credentials or saved credentials.
2. The app calls Meta to list phone numbers.
3. The app calls Meta to list templates.
4. The app marks whether each remote template already exists in the local template library.

When embedded signup is used:

1. The page loads the Facebook SDK.
2. Meta returns an authorization code.
3. The app exchanges the code for a token.
4. The app reads the WABA and phone number.
5. The app subscribes the app to the WABA.
6. The app stores the result in `WhatsAppConfig`.
7. The app generates a verify token.
8. The app marks embedded signup complete.

### What is missing

The current WhatsApp tab does not yet prove the full channel is production-ready.

Missing readiness checks:

- webhook verification challenge last succeeded
- latest inbound webhook from this phone number arrived
- latest inbound webhook signature was valid
- latest outbound send succeeded
- latest outbound delivery callback arrived
- current phone number belongs to exactly one active workspace
- approved template mapping is ready for outside 24-hour sends
- test send can be run without affecting a real lead

### Naming issue

The current field called "Webhook Secret" is also used as the Meta app secret for token debug and renewal.

For a production operator, that is confusing.

Target naming should distinguish:

- Meta App Secret, used for Meta token debug and signature verification
- Verify Token, used for webhook challenge
- Webhook URL, where Meta sends events
- Access Token, used for Graph API and outbound send

If the same saved value is intentionally used for signature verification and token renewal, the UI should say that clearly.

### Target contract

WhatsApp should have four readiness states:

1. Inactive
   - Channel is intentionally off.
   - Inbound events should not trigger Priya.
   - Outbound sends should be disabled except manual local records.

2. Configured
   - Required IDs and secrets are present.
   - Token is stored.
   - Webhook values are visible.

3. Verified
   - Meta challenge succeeded.
   - Signature verification succeeded recently.
   - Token is valid or non-expiring.

4. Send-ready
   - Outbound test succeeded.
   - Phone number maps to the workspace.
   - Templates required for follow-up are known.

Only Send-ready should allow full AI auto-reply production traffic.

## 9. AI Prompts Tab

### What it controls today

The AI Prompts tab controls:

- LLM provider
- model
- provider API key
- GitHub Copilot device login
- GitHub connection removal
- live model fetch
- production-style "Test LLM + Tools"
- WhatsApp Agent Instructions
- Follow-up Writer Instructions

Supported provider options today:

- GitHub Copilot
- OpenAI
- Groq
- NVIDIA NIM
- Gemini
- OpenRouter

Current readiness rule:

AI is ready when:

- provider exists
- model exists
- API key exists, or GitHub connection exists for GitHub provider

### What works today

This is much better than the earlier placeholder test.

The "Test LLM + Tools" action now performs a production-style Priya dry run:

1. It creates a temporary workspace-owned diagnostic lead.
2. It creates conversation messages and lead memory.
3. It loads real app context.
4. It builds compact Priya memory.
5. It calls the configured provider and model.
6. It exposes real Priya live tools.
7. It requires the production tool order:
   - `lookupLeadContext`
   - `lookupKnowledge`
   - `finalizePriyaWhatsAppTurn`
8. It shows the dry-run WhatsApp reply.
9. It deletes the temporary diagnostic lead afterward.
10. It does not send WhatsApp.

This is the correct direction.

### What is missing

The AI tab still mixes three things:

- provider connection
- workspace-editable prompt guidance
- app-bound tool/output contract

The target system needs to separate those visibly.

The page should show:

- Provider connection
- Runtime model
- Live model availability
- Production Priya dry run
- Workspace-editable Priya layer
- App-locked Priya instruction layer
- Tool policy
- Memory behavior
- Latest validation result
- Last runtime failure

### Two-part prompt contract

The current editable WhatsApp Agent Instructions should become the first prompt layer:

Workspace-editable layer:

- tone
- identity
- fields to collect
- how to collect them naturally
- business guidance
- language behavior
- prohibited claims
- escalation guidance

The app must own the second prompt layer:

App-bound layer:

- exact Priya output shape
- required finalizer tool
- available tool names
- tool usage rules
- WhatsApp safety rules
- what Priya owns
- what the app owns
- never-leak rules

The dashboard should let the admin view the app-bound layer, but not edit it from the workspace settings page.

### Target readiness checks

AI should not be considered production-ready until:

- provider credential resolves
- selected model is normalized for the provider
- live model metadata fetch succeeds or is intentionally unavailable for that provider
- production Priya dry run passes
- required finalizer tool is called
- required lead-context tool is called
- required knowledge tool is called in dry run
- dry-run reply is WhatsApp-safe
- prompt layer is not empty
- app-bound layer version is shown

### Important limitation

The dry run proves tool calling for a diagnostic case.

It does not prove:

- every lead will reply successfully
- every knowledge answer will be correct
- Meta send will succeed
- real WhatsApp latency will be acceptable
- production token limits will never be hit

The UI should say this clearly.

## 10. Architecture Tab

### What it controls today

The Architecture tab currently stores capability toggles in workspace metadata.

Shared context toggles:

- use durable lead memory
- use knowledge base retrieval
- use business asset catalog
- use temporal context
- require approved templates outside 24 hours

WhatsApp chatbot toggles:

- enable WhatsApp qualification layer
- allow knowledge-backed answers
- allow asset selection
- allow auto-booking
- allow sequence enrollment
- allow human handoff
- allow CRM sync on qualified leads

WhatsApp follow-up toggles:

- enable WhatsApp follow-up layer
- allow AI-generated free text
- allow template variable generation
- allow asset selection
- allow approved template sends outside 24 hours
- allow human handoff

Voice toggles:

- enable Vapi voice layer
- allow knowledge base tool
- allow booking tool
- allow human handoff tool
- allow lead status tool
- allow end call tool

### What works today

The architecture settings are stored per workspace and normalized through defaults.

This gives the app a workspace-specific capability policy.

### What is broken or stale

Some current WhatsApp toggles still imply older ownership:

- allow auto-booking
- allow sequence enrollment
- allow CRM sync on qualified leads

Those are app-owned workflow decisions. Priya should not directly own them.

Target wording should change from "let the qualifier do this" to "let the app perform this downstream action after validated Priya output."

### Target contract

Architecture settings should control capability policy, not agent authority.

Correct examples:

- "Allow Priya to use knowledge lookup."
- "Allow Priya to request an approved image."
- "Allow Priya to request human handoff."
- "Allow app-owned routing to auto-enroll sequence after qualification."
- "Allow app-owned CRM sync after accepted status change."

Incorrect examples:

- "Let Priya book final appointments."
- "Let Priya decide sequence enrollment."
- "Let Priya sync CRM."
- "Let Priya write durable status."

### Target readiness checks

The Architecture tab should show:

- which capabilities are enabled
- which capabilities are blocked by missing dependencies
- whether enabled capabilities are actually supported by current code
- whether a toggle affects Priya, app routing, follow-up, voice, or CRM
- latest trace proving the enabled capability was used

## 11. AI Calling Tab

### What it controls today

The AI Calling tab controls the trigger connection to either Vapi or Bolna.

For Vapi:

- active toggle
- Vapi API key
- Vapi phone number ID
- Vapi assistant ID

For Bolna:

- active toggle
- Bolna API key
- Bolna agent ID
- outbound phone number

The page also shows:

- provider setup guides
- webhook URLs
- app tool URLs
- labels every call must carry
- small prompt block to paste into the native provider
- reminder that the app decides when to call

### What works today

The direction is correct:

- voice, model, prompt, and provider behavior stay in the native platform
- the app stores only the few connection values needed to start outbound calls
- the app expects every call to carry workspace ID and lead ID
- provider callbacks and tool calls return data to the app

This keeps AI calling from being hidden inside Priya.

### What is missing

The current AI Calling tab is not yet a full production readiness gate.

Missing checks:

- Vapi API key test
- Vapi phone number ownership check
- Vapi assistant existence check
- Bolna API key test
- Bolna agent existence check
- outbound phone number validation
- webhook secret verification status
- latest provider callback received
- latest tool call succeeded
- latest final call outcome normalized
- whether calling is blocked because no active consultant or routing rule exists

### Target contract

AI Calling settings should define:

- whether calling is enabled
- which provider is selected
- what credentials launch calls
- what webhook receives call events
- what tool URLs the provider may call
- what labels every call must carry
- how provider events map back to workspace and lead
- whether voice tools are enabled by policy
- whether call outcome finalization is required

The call provider executes the call.

The app owns:

- when to call
- whether to retry
- whether to stop
- lead state changes
- booking state changes
- consultant routing after the call
- normalized call outcome

### Target readiness checks

AI calling is ready only when:

- provider is selected
- provider trigger credentials pass a connection test
- outbound caller identity is configured
- webhook URL is configured in provider
- webhook secret is configured
- workspace ID and lead ID labels are confirmed
- required app tool URLs are configured
- final call outcome tool or callback is verified
- at least one test call has produced a completed callback in the app

## 12. CRM Sync Tab

### What it controls today

The CRM tab controls:

- provider
- API key
- instance URL or host
- access token or secret key
- minimum score to sync
- CRM sync active toggle
- sync when lead is qualified
- sync when lead is booked
- test connection

Current readiness rule:

If CRM is active, the app requires:

- provider
- at least one stored or entered credential

### What works today

The CRM tab can save provider credentials and test the CRM client connection.

It does not expose raw secrets after save.

CRM can be disabled without blocking the rest of the workspace.

### What is missing

CRM settings are too generic for production operations.

Missing:

- provider-specific field mapping UI
- record type selection
- duplicate matching rule
- owner assignment rule
- last successful sync
- last failed sync
- sync log link
- retry failed sync
- dry run for one lead
- whether status/score threshold came from app policy

### Target contract

CRM settings should define:

- provider
- credentials
- active state
- lead sync trigger policy
- minimum score threshold
- field mapping
- duplicate matching
- owner assignment
- retry behavior
- failure visibility

CRM must never be the source of lead truth.

The app owns:

- lead status
- lead score
- booking status
- sync trigger
- sync log
- retry state

The CRM receives a copy of accepted app state.

## 13. API Keys

### Current reality

The API Keys page and API already support:

- list keys
- create key
- return raw key only once
- store only hash and prefix
- optional expiry
- revoke key
- audit create and revoke
- maximum 10 keys per workspace

This is a solid base.

### What is missing

The current API key model does not expose fine-grained scopes.

Production keys should not all have the same power.

Target scopes:

- lead intake
- lead read
- lead update
- conversation read
- message send
- booking read
- booking write
- CRM sync trigger
- analytics read
- admin settings write

Most keys should not be allowed to send WhatsApp messages or edit settings.

### Target contract

API keys are integration credentials, not provider settings.

The API Keys page should show:

- name
- prefix
- created by
- created at
- expires at
- last used at
- scopes
- active or revoked state

## 14. Notifications

### Current reality

Notification preferences exist per user and workspace.

Current preference types:

- new lead
- lead qualified
- lead score change
- sequence complete
- sequence failed
- new booking
- booking reminder
- weekly digest
- billing alerts
- team updates

### What is missing

Notifications are not yet the primary work-routing layer.

Production notifications must be actionable:

- human handoff needed
- assigned lead replied
- unassigned hot lead
- AI failed
- WhatsApp send failed
- CRM sync failed
- call failed
- call completed
- booking cancelled
- booking due today
- queue stuck

Each notification should link to the exact lead, conversation, booking, trace, or provider event.

## 15. Knowledge And Assets Configuration

Knowledge and assets live on their own dashboard pages, but Settings still needs to know whether they are ready for production AI.

### Current reality

Knowledge currently supports:

- knowledge bases
- raw text
- CSV
- TXT
- document status
- chunk count

Assets currently support:

- image upload
- PNG
- JPEG
- WEBP
- title
- description
- usage guide
- tags
- active state

### Target readiness role

Settings should not replace the Knowledge and Assets pages.

Settings should show readiness signals:

- at least one active ready knowledge base
- failed knowledge ingestion count
- latest knowledge test search result
- active approved image count
- failed asset upload count
- whether Priya image requests are enabled
- whether knowledge lookup is enabled

If knowledge lookup is enabled but no knowledge is ready, Settings should show a warning.

If image sending is enabled but no active image assets exist, Settings should show a warning.

## 16. Routing And Consultant Configuration

Routing settings are not yet a full first-class settings area.

That is a gap.

### Current reality

Consultant management exists on the Consultants page.

Assignment currently uses active consultant availability and a simple least-loaded strategy.

Settings does not yet expose a routing policy screen.

### Target contract

Settings should expose or link to routing readiness:

- at least one active consultant
- routing mode
- equal distribution enabled
- capacity limits
- unassigned queue behavior
- manual override policy
- handoff assignment policy
- booking assignment policy
- after-hours handling
- fallback owner

Routing is production-critical.

If WhatsApp AI can qualify leads but no consultant can receive handoffs, the workspace is not production-ready.

## 17. Calendar And Booking Configuration

The database has calendar configuration support, and bookings exist as records.

The current visible Settings page does not expose a full calendar readiness tab.

### Target contract

Booking/calendar settings should define:

- local-only booking mode
- Google Calendar connection
- Outlook Calendar connection
- Calendly connection
- active calendar
- booking owner rules
- timezone
- availability source
- reminder policy
- reschedule policy
- cancellation policy
- calendar sync failure recovery

Until calendar integration is ready, bookings can exist locally, but Settings should label that mode honestly.

## 18. Environment-Level Configuration

Some settings are not workspace-editable and must come from deployment environment variables.

Examples:

- app base URL
- auth URL
- cron secret
- App worker secret/configuration
- Vapi server secret
- AI calling tool secret
- Meta graph version
- Meta token renewal windows
- encryption secrets
- database URL
- storage credentials
- Stripe secrets if billing is active

Settings should not expose raw environment secrets.

Target:

Settings or Admin should show safe readiness indicators:

- configured
- missing
- invalid
- last checked

It should not show the secret value.

## 19. Secret Handling

Current behavior:

- WhatsApp access token, verify token, webhook secret, AI key, Vapi/Bolna keys, CRM keys are not shown raw after save.
- The UI shows "stored securely" style placeholders.
- API keys return raw key only once and store only hash.

Target behavior:

- never return provider secrets raw after save
- rotate secrets without deleting the full config
- show last changed time
- show last changed by
- show last successful use
- show last failure
- allow revoke or disconnect where needed
- audit all sensitive changes

## 20. Audit Requirements

Current behavior:

- `PUT /api/settings` writes a settings update audit log.
- API key create and revoke actions write audit logs.
- Workspace deletion writes an audit log before deletion.

Target:

Every sensitive setting change must record:

- workspace
- user
- action
- resource
- section changed
- secret changed flag, not secret value
- old high-level state
- new high-level state
- timestamp
- source IP or request context if available

Settings changes should be visible in Admin or audit history.

## 21. Production Traffic Gate

The app should eventually calculate one workspace production gate.

### Required for WhatsApp AI production

- workspace profile ready
- WhatsApp inbound verified
- WhatsApp outbound verified
- AI provider ready
- production Priya dry run passed
- Priya prompt layer present
- app-bound Priya instruction layer current
- memory enabled or intentionally disabled
- handoff path ready
- at least one active consultant or fallback owner
- trace logging active
- queue/worker path healthy

### Required for AI calling production

- WhatsApp AI production ready, or explicit manual call mode
- calling provider active
- provider trigger credentials verified
- webhook/callback verified
- workspace ID and lead ID labels confirmed
- final call outcome path verified
- call failure handling visible

### Required for CRM production

- CRM active
- credentials verified
- trigger policy defined
- field mapping checked
- at least one sync dry run or connection test passed
- sync logs visible

### Required for sequence follow-up production

- WhatsApp outbound verified
- approved template policy defined
- template discovery complete
- follow-up prompt present
- outside 24-hour policy enabled if needed
- sequence failure notifications enabled

## 22. Current Gaps Against Target

1. Settings now shows one workspace readiness report, but it is still read-only and not yet enforced as a traffic block.

2. WhatsApp has good config and token renewal, but no visible full channel verification history for inbound, signature, outbound send, and delivery callbacks.

3. AI provider validation is now realistic, but prompt layers are not visually separated into workspace-editable and app-locked layers.

4. Architecture toggles still use wording that can imply Priya owns app workflow actions.

5. AI Calling stores trigger credentials, but does not yet verify full provider webhook/tool/final outcome readiness.

6. CRM saves and tests a connection, but does not yet expose field mapping, sync logs, retry, or per-lead dry run.

7. Routing readiness is now part of Settings, but the routing policy still lives on the Consultants page.

8. Calendar and booking readiness are now visible as local/external calendar mode, but full calendar reconnect/retry is still missing.

9. Knowledge and asset readiness are now summarized in Settings, but the detailed operations remain on the Knowledge and Assets pages.

10. API keys exist, but scopes are missing.

11. Notifications exist, but they are not yet tied to operational recovery events.

12. Some settings language still says or implies older agent ownership and must be rewritten to match the direct Priya live-tool model.

## 23. What Should Change Later

Do not immediately rewrite runtime code from this document alone.

The next runtime cleanup should happen after docs 04, 05, and 06 are accepted.

When Settings cleanup starts, the safest order is:

1. Add a read-only readiness report.
2. Rename confusing labels without changing behavior.
3. Separate Priya workspace prompt layer from app-bound instruction layer.
4. Update stale Architecture wording.
5. Add readiness links to Knowledge, Assets, Consultants, Bookings, and AI Traces.
6. Add missing verification actions one at a time.
7. Only then enforce production traffic blocking.

## 24. Source Areas Checked For This Document

This document is based on current source inspection of:

- `src/app/(dashboard)/dashboard/settings/page.tsx`
- `src/app/api/settings/route.ts`
- `src/app/api/integrations/ai/test/route.ts`
- `src/app/api/integrations/ai/metadata/route.ts`
- `src/app/api/integrations/whatsapp/metadata/route.ts`
- `src/app/api/whatsapp/embedded-signup/route.ts`
- `src/lib/whatsapp-embedded.ts`
- `src/lib/whatsapp-token-renewal.ts`
- `src/lib/ai/runtime-validation.ts`
- `src/lib/ai/runtime-config.ts`
- `src/components/settings/agent-architecture-panel.tsx`
- `src/components/settings/ai-calling-settings-panel.tsx`
- `src/lib/workspace-profile.ts`
- `src/lib/prompt-config.ts`
- `src/app/api/crm/route.ts`
- `src/app/api/api-keys/route.ts`
- `src/app/api/notifications/route.ts`
- `src/app/api/workspaces/route.ts`
- `prisma/schema.prisma`

This document does not change code.

## 25. Next Document

The next document should be:

`04-lead-conversation-and-handoff.md`

It should define:

- lead lifecycle
- conversation lifecycle
- AI mode
- human mode
- handoff reasons
- manual reply rules
- media reply rules
- lead timeline
- WhatsApp message ownership
- delivery failure handling
- where Priya decisions appear
- when the app refreshes memory
- what consultants see after handoff
