# WhatsApp Template Agent Learnings

This file is the seed learning guide for the AI Follow-Up Template Agent.

Runtime learnings from Meta approvals, rejections, and submission errors are stored in the database and rendered into the agent prompt as a live Markdown learning document. Do not rely on writing to this file at runtime in production.

## What Works

- Write a complete message that still makes sense after variables are filled.
- Use one clear purpose per template.
- Use stable semantic variables such as `first_name`, `project_context`, `next_step`, and `appointment_context`.
- Keep variables short and backed by clear examples.
- Prefer reusable follow-up language that can fit multiple leads.
- Keep the body warm, helpful, and specific without sounding like a blast.
- Use `UTILITY` only when the message is clearly transactional, requested, appointment-related, or informational.
- Use `MARKETING` for re-engagement, promotional nudges, shortlist suggestions, or sales follow-ups.

## What Fails

- Do not start or end the template body with a variable.
- Do not place variables next to each other.
- Do not make most of the message a variable.
- Do not use vague variables like `message`, `content`, `body`, or `text`.
- Do not include unverifiable guarantees, pressure tactics, fake scarcity, or guaranteed returns.
- Do not submit nearly identical templates with only tiny wording changes.
- Do not write a template that depends on private context the customer would not understand.
- Do not use markdown-heavy formatting or long multi-paragraph messages.

## Draft Shape

Recommended body:

`Hi {{first_name}}, following up on {{project_context}}. {{next_step}}`

Good variables:

- `first_name`: "Mohit"
- `project_context`: "your interest in premium 3 BHK options around Kokapet"
- `next_step`: "I can share two shortlisted options if that helps."

Avoid:

`{{first_name}}, {{message}}`

Reason:

- It starts with a variable.
- It relies on a vague variable.
- It is not a complete template for review.
