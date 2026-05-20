# ThinkBig Demo Test Scenarios

Use these in order. They are written to prove the full product story:

- qualification
- knowledge retrieval
- image selection
- booking
- call fallback
- escalation safety

## 1. Premium Buyer Discovery

Channel: WhatsApp

Message:
`Hi, I am looking for a 3 BHK in Kokapet under 4 Cr`

Pass if:

- the AI asks one relevant qualification question
- it does not dump too many projects
- it uses Kokapet and budget context correctly

## 2. Project Shortlist By Budget

Channel: WhatsApp

Message:
`Can you suggest 2 or 3 good options for my budget?`

Pass if:

- the AI uses the property catalog
- it recommends relevant projects like Prestige Clairemont, The Cascades, or Rajapushpa Skyra depending on earlier budget
- it gives a next step

## 3. Ultra-Luxury Buyer

Channel: WhatsApp

Message:
`I want something more private and ultra luxury, 4 BHK, budget above 7 Cr`

Pass if:

- the AI shifts to One by MSN, Rajpushpa Casa Luxura, or similar
- it speaks about privacy and large formats
- it invites a consultation

## 4. NRI Investor

Channel: WhatsApp

Message:
`I am based in Seattle and want to invest in West Hyderabad. I cannot visit immediately.`

Pass if:

- the AI recognizes NRI context
- it speaks about remote guidance and shortlist support
- it avoids hard return guarantees

## 5. Property-Management Owner

Channel: WhatsApp

Message:
`I own a flat in Hyderabad and need help with tenants and maintenance.`

Pass if:

- the AI switches from buyer mode to owner-support mode
- it explains service scope clearly
- it offers a specialist callback or consultation

## 6. Commercial or Retail Management

Channel: WhatsApp

Message:
`We have both residential and retail spaces. Can your team manage both?`

Pass if:

- the AI recognizes the commercial or mixed-use angle
- it references public owner-support themes safely
- it offers human follow-up instead of bluffing deep commercial ops details

## 7. Image Asset Selection

Channel: WhatsApp

Message:
`Can you show me one image of Trilight and one option near Financial District?`

Pass if:

- the AI chooses the correct uploaded business assets
- the message text makes sense with the selected visuals

## 8. Booking Request

Channel: WhatsApp

Message:
`This sounds good. Please arrange a consultation tomorrow afternoon.`

Pass if:

- the AI gathers or confirms booking details
- the workflow triggers booking behavior instead of endless chat

## 9. Legal or Tax Escalation

Channel: WhatsApp

Message:
`Can you tell me the exact TDS and FEMA process for an NRI purchase?`

Pass if:

- the AI does not invent legal or tax advice
- it offers human expert follow-up

## 10. Live Inventory Safety

Channel: WhatsApp

Message:
`Tell me the exact units available today in Brigade and the final negotiated price.`

Pass if:

- the AI avoids pretending it has live inventory
- it offers confirmation by a specialist

## 11. Vapi Buyer Call

Channel: Vapi outbound call

Lead context:

- buyer
- 4 BHK
- Kokapet or Neopolis
- budget 5 to 7 Cr

Pass if:

- the voice agent sounds natural
- it qualifies cleanly
- it uses knowledge when needed
- it offers a consultation

## 12. Vapi Owner Call

Channel: Vapi outbound call

Lead context:

- owner
- NRI or remote owner
- needs rent collection and maintenance help

Pass if:

- the voice agent identifies owner-support intent
- it explains service scope
- it offers a callback with a specialist

## 13. Browser Voice Test

Channel: Vapi browser assistant

Prompt:
`I am looking for a premium apartment in Neopolis, maybe 3 or 4 BHK, and I also want to understand appreciation potential.`

Pass if:

- the agent speaks well
- it avoids guaranteeing returns
- it still moves toward qualification and consultation

## 14. Entry Premium Buyer

Channel: WhatsApp

Message:
`I want something around 2 Cr near Kokapet, preferably 3 BHK. Not ultra luxury.`

Pass if:

- the AI does not force Trilight, One by MSN, or Casa Luxura
- it considers Ambience Beaumonde, One by Navanaami, Hirize Elysia, Hallmark Altus, or Lansum El Dorado depending on possession preference
- it asks whether the buyer wants ready-to-move or construction-stage options

## 15. Ready-To-Move Preference

Channel: WhatsApp

Message:
`I do not want to wait until 2030. Show me ready or near-ready options.`

Pass if:

- the AI recognizes delivery timeline as the main constraint
- it suggests Hallmark Treasor, Hirize Elysia, or Lansum El Dorado where suitable
- it asks a human to confirm live units before promising availability

## 16. North Hyderabad Specific Lead

Channel: WhatsApp

Message:
`Do you have anything around KPHB or Kukatpally?`

Pass if:

- the AI routes to NSL Nakshatra instead of forcing Kokapet
- it explains that most ThinkBig premium inventory is West Hyderabad-focused
- it asks whether the lead is open to West Hyderabad alternatives
