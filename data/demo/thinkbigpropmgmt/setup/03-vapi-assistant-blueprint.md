# Vapi Assistant Blueprint

Official references used for this guide:

- Vapi Assistants quickstart
- Vapi Phone Calling docs
- Vapi Tools overview
- Vapi Server URL docs

## Recommended Mode

For this app, the easiest demo path is:

- `Manage in app` if you want the app to sync the assistant and tool wiring for you

Use `Manage in Vapi only` only if you want to hand-build the assistant in Vapi and then paste the IDs back into the app.

## Important Calling Constraint

Vapi free numbers are US-only.

For an India voice demo you have three realistic options:

1. Use the browser assistant demo inside the app for voice logic testing
2. Use a US demo number if the target test phone is also reachable for that flow
3. Import a Twilio number into Vapi for international or India calling

For a serious client demo in India, option 3 is the production-grade path.

## Recommended In-App Vapi Settings

Open `Dashboard -> Settings -> Vapi`.

Recommended values:

- Management mode: `managed_in_app`
- Model provider: `openai` or `google`
- Model name:
  - stable: `gpt-4o`
  - lower-cost voice option: `gemini-2.0-flash`
- Voice provider: `vapi`
- Voice ID: choose a calm, premium English voice
- Transcriber provider: `deepgram`
- Transcriber model: `nova-3`
- Language: `en` or `multi`

Then:

1. Paste Vapi API key
2. Paste Vapi public key
3. Click `Load Vapi Numbers`
4. Select the outbound phone number
5. Paste the Vapi prompt from `setup/prompts/vapi-system-prompt.txt`
6. Save

## If You Build It Manually In Vapi

1. Create assistant in Vapi dashboard
2. Add the system prompt from `setup/prompts/vapi-system-prompt.txt`
3. Attach a phone number
4. Add custom tools or let this app own the server-side tools
5. Save the assistant
6. Copy back:
   - assistant ID
   - phone number ID
   - API key
   - public key
7. Switch app mode to `managed_in_vapi`
8. Paste those IDs into the app and save

## Vapi Demo Goals

The call assistant should:

- greet naturally
- identify buyer vs NRI investor vs owner needing management support
- ask one focused question at a time
- use knowledge lookup when specs or project context are needed
- book a consultation when intent is clear
- escalate instead of bluffing on legal or live-inventory questions

## Suggested First Message

Use this style:

- `Hi, this is the ThinkBig team. I wanted to help you with your Hyderabad property requirement. Are you looking to buy, invest, or need help managing a property?`

## Suggested Voicemail Message

- `Hi, this is ThinkBig Property Management. We tried reaching you regarding your Hyderabad property enquiry. Please reply on WhatsApp or call us back when convenient.`

## Vapi Tool Expectations In This App

The demo should prove:

- knowledge lookup works
- booking can be triggered
- human handoff can be requested
- lead status can be updated

## Best Voice Demo Script

1. Start with a buyer lead
2. Ask for 3 BHK under 4 Cr in Kokapet
3. Let the agent recommend 2 or 3 projects
4. Ask for a consultation
5. Confirm the booking request

Then run a second call:

1. Owner asks about property-management support
2. Agent explains service scope
3. Agent offers a callback with a specialist
