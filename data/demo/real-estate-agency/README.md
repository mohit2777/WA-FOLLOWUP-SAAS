# Real Estate Agency Demo Pack

This pack is a generic real-estate demo fixture for WA-FOLLOWUP-SAAS. It is designed to be uploaded through the existing knowledge-base and asset screens without requiring live WhatsApp, Vapi, Meta, or AI provider credentials.

## What it demonstrates

- Instant WhatsApp qualification for property inquiries.
- Budget, location, configuration, purpose, and timeline capture.
- Safe answers for pricing, floor plan, amenities, location, and site-visit questions.
- Asset-led responses for brochure, floor plan, location map, and project images.
- Hot-lead scoring and next-best-action recommendations.
- AI call and human handoff scenarios.

## Suggested upload order

1. Upload `knowledge-base/property-inventory-sample.csv` with label `project_inventory`.
2. Upload `knowledge-base/faq-sample.txt` with label `faq`.
3. Apply the profile in `setup/workspace-profile.md` to the workspace business profile.
4. Add business assets tagged with `brochure`, `floor_plan`, `location_map`, `project_photo`, and `payment_plan`.
5. Run the scenarios in `tests/scenarios.md`.

## Demo promise

Show one simple path:

Inquiry -> instant WhatsApp reply -> qualification -> approved project answer/assets -> booking or site visit -> dashboard hot lead -> agent action.
