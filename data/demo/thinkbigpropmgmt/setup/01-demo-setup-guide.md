# ThinkBig Demo Setup Guide

## 0. Automated Demo Account Seed

Use this when you want the app to create the demo login, workspace profile,
prompts, knowledge documents, business assets, default follow-up sequence, Vapi
prompt shell, and test leads from the files in this folder.

Prerequisites:

- Apply the latest Prisma/Supabase migrations first.
- Set `DATABASE_URL` in `.env` or in the shell running the command.
- If you want to seed against a specific pulled env file, pass
  `--demo-env-file .env.vercel.production`.
- Use a real OpenAI or OpenRouter embedding key if you want the knowledge base
  indexed immediately.
- Use the dashboard GitHub device-login card after seeding if GitHub Copilot is
  the chat provider.
- Start from `database/demo-env.template` if you want a clean seed-time env file.

Recommended production-style seed:

```bash
npm run demo:seed:thinkbig -- \
  --email demo@thinkbigpropmgmt.in \
  --login-id thinkbig-demo \
  --password "replace-with-a-secure-password" \
  --provider GITHUB \
  --model gpt-5-mini \
  --embedding-provider OPENAI \
  --embedding-model text-embedding-3-small \
  --embedding-api-key "sk-replace-with-openai-key"
```

Local dry/demo seed with mock providers:

```bash
npm run demo:seed:thinkbig -- \
  --email demo@thinkbigpropmgmt.in \
  --login-id thinkbig-demo \
  --password "replace-with-a-secure-password" \
  --use-mock-providers
```

The script intentionally leaves WhatsApp and Vapi inactive unless real
credentials are supplied. That keeps the demo account honest: seeded content is
ready, but production messaging only starts after real provider credentials are
connected.

The default follow-up sequence is seeded from
`database/default-follow-up-sequence.json` and is inactive by default. Activate
it only after WhatsApp and Vapi or Bolna calling are configured, or rerun with
`--activate-sequence true` after those credentials are working.

## 1. Workspace Profile

Open `Dashboard -> Settings -> Workspace` and set the workspace profile before any AI testing.

Recommended values:

- Workspace name: `ThinkBig Property Management Demo`
- Business type: `Premium real estate advisory and property management`
- Target audience: `Luxury home buyers, NRI investors, and property owners in Hyderabad`
- Offer summary: `Project shortlisting, site-visit coordination, NRI investment guidance, and property-management support`
- Value proposition: `High-context advisory, premium inventory access, risk-aware guidance, and smooth booking coordination`
- Supported languages: `English, Hindi`
- Timezone: `Asia/Kolkata`

Recommended tone guidelines:

- Warm, polished, consultative
- One question at a time
- Never pushy
- Confident on public facts, careful on legal and financial specifics

Recommended booking instructions:

- Offer a consultation when the lead shows clear project interest, asks for site visit, asks for callback, or requests property-management help
- Collect name, phone, budget, location preference, and preferred time slot
- If the user wants a call instead of chat, book a callback instead of over-chatting

Recommended escalation instructions:

- Escalate for final price negotiation
- Escalate for legal verification questions
- Escalate for tax, TDS, FEMA, or power-of-attorney specifics
- Escalate if the user asks for exact current inventory or a custom payment plan

Recommended prohibited claims:

- Do not guarantee appreciation
- Do not guarantee loan approval
- Do not claim live inventory or discounts unless confirmed by a human
- Do not present legal or tax content as professional advice

## 2. WhatsApp First

Use `setup/02-whatsapp-test-number-checklist.md`.

## 3. Vapi Next

Use `setup/03-vapi-assistant-blueprint.md`.

## 4. Prompt Load

Paste the prompts from:

- `setup/prompts/whatsapp-chat-prompt.txt`
- `setup/prompts/whatsapp-follow-up-prompt.txt`
- `setup/prompts/vapi-system-prompt.txt`

## 5. Knowledge Base Upload

1. Create one knowledge base named `ThinkBig Demo KB`.
2. Upload the files in `knowledge-base/files/`.
3. For each upload, use the exact `title`, `label`, and `guide` values from `knowledge-base/document-manifest.csv`.

Recommended upload order:

1. `01-company-overview.txt`
2. `02-buying-process-and-services.txt`
3. `03-property-catalog.csv`
4. `04-investment-and-nri-showcase.txt`
5. `05-property-management-insights.txt`
6. `06-contact-and-faq.txt`
7. `07-qualification-matrix.csv`
8. `08-trilight-rise-the-9-brochure.pdf`

## 6. Business Asset Upload

1. Go to `Dashboard -> Assets`.
2. Upload the files in `assets/files/`.
3. Use the matching row from `assets/descriptions/image-description-manifest.csv` for:
   - title
   - description
   - usage guide
   - tags

The automated seed creates these asset rows directly with public ThinkBig URLs.
Manual upload is needed only if you want the app to host copies in Supabase
Storage instead of using the public site URLs.

## 7. Default Follow-up Sequence

The database fixture lives at `database/default-follow-up-sequence.json`.

Production activation checklist:

1. WhatsApp can receive and send a real test message.
2. The chat AI provider is connected.
3. Vapi or Bolna calling is connected if the AI callback node remains enabled.
4. A seeded test lead can be enrolled without errors.

## 8. Functional Test Order

1. Ask a general buyer question
2. Ask for a project shortlist by budget
3. Ask for NRI investment guidance
4. Ask a property-management owner question
5. Ask for a property image
6. Ask to book a call or site visit
7. Trigger Vapi outbound call
8. Ask a question that should be escalated

Use `tests/test-scenarios.md`.
