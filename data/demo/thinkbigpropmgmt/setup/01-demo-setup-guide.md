# ThinkBig Demo Setup Guide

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

## 7. Functional Test Order

1. Ask a general buyer question
2. Ask for a project shortlist by budget
3. Ask for NRI investment guidance
4. Ask a property-management owner question
5. Ask for a property image
6. Ask to book a call or site visit
7. Trigger Vapi outbound call
8. Ask a question that should be escalated

Use `tests/test-scenarios.md`.
