# Meta + Vapi Setup Reference

## Recommended operating model

- Keep Meta as the WhatsApp transport layer.
- Keep Vapi as the live call runtime.
- Keep prompts, memory, RAG, booking, lead status, and orchestration inside this app.

This repo is already structured that way.

## WhatsApp dashboard fields

In Meta Developer Dashboard / WhatsApp Manager, the app needs:

- Webhook URL: `/api/webhooks/whatsapp`
- Verify token: the same value you save in this app as `verifyToken`
- App secret / webhook secret: the same value you save in this app as `webhookSecret`
- Phone Number ID: save into `WhatsAppConfig.phoneNumberId`
- Business Account ID: save into `WhatsAppConfig.businessAccountId`
- Access token: save into `WhatsAppConfig.accessToken`

## WhatsApp template variables

WhatsApp template variables are not global prompt variables.
They belong to an approved template and must match the template components.

In this repo:

- templates are stored in `WhatsAppTemplate`
- template variables are stored in `WhatsAppTemplate.variables`
- the app submits templates using named parameters
- the app fills variable values automatically at send time

Important distinction:

- Vapi variables are runtime prompt placeholders
- WhatsApp template variables are approved message-template parameters

## Vapi dashboard fields

In Vapi, the lowest-effort setup is:

- create/connect the phone number in Vapi
- copy the `phoneNumberId`
- copy the API key
- optionally copy the public key for browser tests

Then save those into this app. The app provisions and updates the saved assistant automatically.

App-side values:

- Webhook URL used by the assistant server: `/api/webhooks/vapi`
- RAG tool route: `/api/vapi/tools/rag`
- Booking tool route: `/api/vapi/tools/book`
- server secret: `VAPI_SERVER_SECRET`

When a saved Vapi assistant ID is available, the app can load these fields from
Vapi's Assistant API:

- `model.provider`
- `model.model`
- `voice.provider`
- `voice.voiceId`
- `transcriber.provider`
- `transcriber.model` or `transcriber.speechModel`
- `transcriber.language`
- first, voicemail, end-call, and system prompt text

Vapi assistant `metadata` is an arbitrary assistant-level object. It is useful
for stored labels or IDs, but it is not where call-time dynamic variable values
are set.

## Vapi variables used by this app

The app passes these through `assistantOverrides.variableValues` at call start.
Every key below is always included in the Vapi call request. When the app does
not have a value, it sends an empty string instead of omitting the key.

- `workspaceName`
- `workspaceId`
- `leadId`
- `businessDescription`
- `businessType`
- `targetAudience`
- `offerSummary`
- `valueProposition`
- `toneGuidelines`
- `bookingInstructions`
- `escalationInstructions`
- `prohibitedClaims`
- `supportedLanguages`
- `workspaceTimezone`
- `leadName`
- `leadCompany`
- `leadPhone`
- `leadEmail`
- `leadStatus`
- `leadScore`
- `leadTags`
- `currentDate`
- `currentDateTime`
- `lastInboundAt`
- `lastOutboundAt`
- `lastCallAt`
- `lastCallOutcome`
- `daysSinceLastInbound`
- `daysSinceLastOutbound`
- `daysSinceLastCall`
- `nextBestAction`
- `knowledgeCatalog`
- `conversationSummary`

Vapi also provides:

- `{{now}}` as a built-in current UTC datetime variable
- `{{date}}`, `{{time}}`, `{{month}}`, `{{day}}`, and `{{year}}`
- `{{customer.number}}`
- `{{phoneNumber.number}}`
- `{{phoneNumber.name}}`
- `{{call.id}}`
- `{{call.type}}`
- `{{transport.conversationType}}`

## Research notes

- Vapi dynamic variables use Liquid-style `{{variable}}` placeholders and are supplied at call creation time through `assistantOverrides.variableValues`.
- Vapi documents `{{now}}` as a built-in default variable.
- WhatsApp template sends require template `components` and parameter values that match the approved template definition.

## Sources

- Vapi dynamic variables: https://docs.vapi.ai/assistants/dynamic-variables
- Vapi variable substitution behavior: https://docs.vapi.ai/chat/variable-substitution
- Vapi provider/transcriber notes: https://docs.vapi.ai/customization/provider-keys
- Meta WhatsApp template object and components:
  - https://whatsapp.github.io/WhatsApp-Nodejs-SDK/api-reference/messages/template/
  - https://whatsapp.github.io/WhatsApp-Nodejs-SDK/api-reference/types/TemplateObject
  - https://whatsapp.github.io/WhatsApp-Nodejs-SDK/api-reference/types/component_object/
