# WhatsApp Test Number Checklist

This app can work with a Meta test number for demo purposes.

Official references used for this guide:

- Meta Cloud API overview: test WABA and test phone number are created during getting started
- Meta getting started: add phone number flow and WhatsApp API setup

## Recommended Demo Path

Use the Meta test number first. It is faster than setting up a production number.

## Meta Side

1. Go to your Meta app dashboard.
2. Open `WhatsApp -> API Setup`.
3. Confirm the auto-created test account is present.
4. Copy these values:
   - temporary access token
   - test phone number ID
   - WhatsApp Business Account ID
5. Add and verify your personal WhatsApp number as an allowed recipient in the API Setup panel before testing outbound messages.
6. Open `WhatsApp -> Configuration` or the webhook section in the app dashboard.
7. Set the webhook callback URL to:
   - `https://your-live-domain/api/webhooks/whatsapp`
8. Set the verify token to the same value you store in the app.
9. Use your Meta app secret as the webhook secret.

## App Side

Open `Dashboard -> Settings -> WhatsApp`.

Fill:

- Phone Number ID: the Meta test phone number ID
- Business Account ID: the test WABA ID
- Access Token: the temporary token
- Verify Token: your chosen verification token
- Webhook Secret: the Meta app secret
- Display Number: the visible test number

Then:

1. Click `Load Meta Numbers & Templates`
2. Select the test phone number
3. Save the config
4. Keep WhatsApp active

## Demo Limit Notes

- The Meta test account is ideal for QA and demos, not final live production.
- Test resources bypass many normal restrictions, but you should still demo with realistic behavior.
- For best results, start with inbound text from your verified recipient number to open the conversation window.
- Use short, natural buyer messages for the first test.

## Best Demo Flow

1. Message the test number from your verified personal WhatsApp number:
   - `Hi, I am looking for a 3 BHK in Kokapet under 4 Cr`
2. Let the AI qualify in chat
3. Ask for project suggestions
4. Ask for an image
5. Ask for a consultation booking

## What To Avoid In The Demo

- Inbound media as the primary test path
- Broadcasting to multiple numbers
- Claims that the test number is the final business line

## If Meta UI Looks Different

Meta changes dashboard labels often. The stable anchors are:

- `WhatsApp -> API Setup`
- `WhatsApp -> Configuration`
- webhook callback URL
- verify token
- phone number ID
- WABA ID
