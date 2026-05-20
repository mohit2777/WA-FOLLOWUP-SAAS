# ThinkBig Demo Pack

This folder is a ready-to-load demo package for `https://thinkbigpropmgmt.in/`.

It is designed for this app's current capabilities:

- Knowledge base uploads accept `TXT`, `CSV`, and `PDF`
- Business assets currently support image uploads
- WhatsApp works best with inbound text for demo testing
- Vapi can handle live voice, booking, handoff, and knowledge lookup

## Automated Seed

From the repo root, run this to create the demo login, workspace profile,
prompts, knowledge documents, image assets, default follow-up sequence, Vapi
shell config, and sample leads:

```bash
npm run demo:seed:thinkbig -- \
  --email demo@thinkbigpropmgmt.in \
  --login-id thinkbig-demo \
  --password "replace-with-a-secure-password" \
  --embedding-api-key "sk-replace-with-openai-key"
```

See `setup/01-demo-setup-guide.md` for production-safe provider options,
GitHub Copilot connection notes, and the manual fallback setup.

## Folder Map

- `knowledge-base/document-manifest.csv`
  Upload checklist for each KB file with the exact `title`, `label`, and `guide` values to paste into the app.
- `knowledge-base/files/`
  KB-ready `TXT` and `CSV` files.
- `assets/files/`
  Downloaded site images for business-asset upload. The pack includes logo,
  Hyderabad map, representative project visuals, and one image for every
  visible public-site project record.
- `assets/descriptions/image-description-manifest.csv`
  Metadata for each image: title, description, usage guide, tags, and source URL.
- `database/`
  Database-facing fixtures: default follow-up sequence, import map, seed env
  template, and workspace-profile reference.
- `brochures/`
  Public brochure assets pulled from the site.
- `setup/`
  Step-by-step setup guides plus ready-made prompt files.
- `tests/`
  Scenario-based test plan and sample demo leads.
- `sources/research-notes.md`
  Research summary, public-site observations, and source caveats.

## Recommended Demo Order

1. Fill the workspace profile first.
2. Configure WhatsApp with the Meta test number.
3. Configure Vapi. For India calling, import a Twilio number into Vapi. For quick testing, use browser or a US demo number.
4. Create one knowledge base, then upload the files in `knowledge-base/files/` using `knowledge-base/document-manifest.csv`.
5. Upload the image set in `assets/files/` using `assets/descriptions/image-description-manifest.csv`.
6. Seed or create the default sequence from `database/default-follow-up-sequence.json`.
7. Paste the prompts from `setup/prompts/`.
8. Run the scenarios in `tests/test-scenarios.md`.

## Demo Positioning

This pack assumes the demo story is:

- ThinkBig helps premium home buyers in West Hyderabad
- ThinkBig also supports NRI investors
- ThinkBig also offers property-management help for owners
- The AI should qualify, shortlist, answer project questions, send the right image, and book a consultation
- The catalog now covers 22 public-site project records, so demo questions can range from practical premium buyers to ultra-luxury and ready-to-move leads.

## Important Demo Caveats

- Inbound WhatsApp media is not the best primary demo path right now. Use inbound text messages.
- Business assets are image-focused. The brochure PDF is included for operator use, but the current asset uploader is for images.
- Some public-site contact details differ between the main site and the NRI microsite. See `sources/research-notes.md` and choose one preferred live contact path before the demo.
