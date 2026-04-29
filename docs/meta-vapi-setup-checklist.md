# Meta + Vapi Setup Checklist

## WhatsApp

1. In Meta, create or open the app that owns the WhatsApp Cloud API number.
2. In Meta Webhooks, set:
   - Callback URL: `https://your-domain.com/api/webhooks/whatsapp`
   - Verify Token: use the same value you save in this app
   - App Secret / Webhook Secret: use the same value you save in this app
3. In this app, open `Dashboard -> Settings -> WhatsApp`.
4. Enter or confirm:
   - `Business Account ID`
   - `Access Token`
   - `Verify Token`
   - `Webhook Secret`
5. Click `Load Meta Numbers & Templates`.
6. Select the live Meta phone number from the dropdown.
7. Review the remote template preview and variable tokens from the template dropdown.
8. Save the WhatsApp config.

## Vapi

1. In Vapi, connect or buy the phone number you want to use.
2. In this app, open `Dashboard -> Settings -> Vapi`.
3. Enter or confirm:
   - `Vapi API Key`
   - `Vapi Public Key`
4. Click `Load Vapi Numbers`.
5. Select the outbound Vapi phone number from the dropdown.
6. Adjust prompt, model, voice, transcriber, and language settings.
7. Save the Vapi config so the assistant can be synced automatically from this app.

## Prompt Preview

1. Open `Dashboard -> Prompt Preview`.
2. Review:
   - WhatsApp qualification prompt
   - WhatsApp follow-up prompt
   - Vapi system prompt
   - Vapi first / voicemail / end-call messages
3. Select a lead to preview:
   - unified lead context
   - resolved Vapi runtime variables
   - rendered Vapi prompt and call messages

## Important Notes

- The app now helps you select `phoneNumberId` values from live provider metadata.
- `Business Account ID`, tokens, and secrets still come from Meta or Vapi and must exist before discovery can run.
- Vapi variable placeholders use `{{variableName}}` syntax and are filled by this app at call time.
- WhatsApp AI prompts use picker-based placeholders and server-built context; WhatsApp approved template variables remain template-specific.
