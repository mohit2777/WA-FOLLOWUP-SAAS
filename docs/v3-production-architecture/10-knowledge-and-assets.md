# 10 - Knowledge Base And Business Assets

Date: 2026-05-26
Timezone: Asia/Kolkata
Status: Source-based architecture doc

This document explains how the current app stores business knowledge, how the AI retrieves it, how image assets are uploaded and sent, what works, what is incomplete, and what a production-grade knowledge and asset system should become.

Implementation update, 2026-05-27:

Phase 10 is now implemented for the operations scope. Knowledge documents can be searched from the dashboard, edited, disabled, reprocessed, and deleted. Knowledge matches now carry document/chunk source attribution and no-match visibility for Priya and voice tools. Business assets can be searched, edited, disabled, deleted, and replaced from the dashboard. Asset sends update usage timestamps and write lead timeline records.

## 1. What Knowledge Means In This App

Knowledge is the workspace-owned information the AI can use before answering a lead.

For this app, knowledge should cover:

- Project details.
- Pricing ranges.
- Locations.
- Availability.
- Policies.
- FAQs.
- Offers.
- Site visit rules.
- Booking rules.
- Consultant guidance.
- Objection handling.

The important rule is this:

The AI should not invent business facts. When the lead asks a factual question, the AI should look up workspace knowledge first, then answer from what was found.

## 2. What Business Assets Mean In This App

Business assets are workspace-owned images that the app is allowed to send on WhatsApp.

Examples:

- Logo.
- Brochure image.
- Floor plan.
- Project photo.
- Site map.
- Location map.
- Ad creative.
- Building photo.
- Clinic photo.
- Trust image.

The current app correctly treats image sending as an app-owned action. The AI is not supposed to pass random image URLs. It should request a workspace asset, and the app should validate it before sending.

This is the right production boundary.

## 3. Current Knowledge Data Model

The current knowledge model has:

- Knowledge base.
- Knowledge document.
- Document chunk.

A knowledge base belongs to one workspace.

A knowledge document belongs to one knowledge base and contains:

- Title.
- Optional label.
- Optional usage guide.
- Source type.
- Raw text or file location.
- File name.
- File size.
- Mime type.
- Processing status.
- Chunk count.

A document chunk contains:

- Text content.
- Chunk position.
- Metadata.

Supported document statuses:

- Processing.
- Ready.
- Failed.

Supported source types:

- Raw text.
- CSV.
- TXT.

The current app does not support PDF, DOCX, images-as-knowledge, webpages, URLs, or embeddings.

## 4. Current Knowledge Upload Flow

An admin opens the Knowledge Base page and can:

- Create a knowledge base.
- Add a raw text document.
- Upload a CSV file.
- Upload a TXT file.
- Give the document a title.
- Give the document a label.
- Give the document a usage guide.
- See whether each document is ready, processing, or failed.
- See chunk count.

When a document is uploaded:

1. The app checks user access.
2. The app checks workspace role.
3. The app checks rate limits.
4. The app checks plan limits for knowledge bases.
5. The app verifies the knowledge base belongs to the workspace.
6. If it is a file, the app checks size and type.
7. The app rejects unsupported files.
8. The app stores the file in Supabase Storage when configured.
9. If durable storage is not configured and strict production mode is off, the app can fall back to local storage.
10. The app creates a knowledge document in processing state.
11. The app processes the document immediately.
12. The app splits text into chunks.
13. The app marks the document ready or failed.

This flow is real.

## 5. Current File Support

Supported:

- Raw text.
- CSV.
- TXT.

Rejected:

- PDF.
- Binary files.
- Files with null bytes.
- Files that do not look like text.
- Unsupported mime types.

For CSV, the app expects a header row and at least one data row. It converts each row into readable text using the column names.

For TXT, the app reads the file as UTF-8 text.

For raw text, the app stores and chunks the pasted content.

## 6. Current Knowledge Processing

The app normalizes the text and splits it into small searchable chunks.

Each chunk carries metadata such as:

- Chunk number.
- Total chunks.
- Document title.
- Label.
- Guide.
- Source type.
- File name.
- Mime type.
- Search mode.

The search mode is keyword search.

There is no vector database in the current source. There is no embedding generation. There is even a migration that removed embeddings from knowledge.

That means retrieval is simpler and cheaper, but less semantically intelligent.

## 7. Current Knowledge Search

When the app searches knowledge, it:

1. Looks only at ready documents in the workspace.
2. Optionally filters by labels.
3. Reads up to a capped number of chunks.
4. Tokenizes the query.
5. Scores matches against title, label, guide, and chunk content.
6. Returns the best matches.
7. Formats those matches into source blocks for the AI.

The current matching is lexical. It works best when the user's words appear in the document title, label, guide, or content.

It is weaker when:

- The lead uses synonyms.
- The question needs semantic understanding.
- The content is long and scattered.
- The document uses different wording from the lead.
- There are many similar projects or products.

## 8. Where Knowledge Is Used Today

Knowledge is available to several AI surfaces.

### WhatsApp Agent

Priya can use a live knowledge lookup tool when the latest message needs factual workspace information.

Target behavior:

- Lead asks project, pricing, policy, location, inventory, or availability question.
- Priya calls knowledge lookup.
- App returns relevant workspace snippets.
- Priya answers from those snippets.
- Priya does not invent facts that were not found.

Current source shows this direction is implemented in the live Priya tool layer.

### Unified Context

The app can build a unified context for AI that includes knowledge matches when knowledge is enabled and the current message requires lookup.

Current weakness:

The condition is broad. A current message usually causes knowledge search if knowledge is enabled, so the app may search even when the message is not truly factual.

### AI Calling

The voice calling tool layer exposes knowledge lookup to Vapi/Bolna-style calling flows.

The voice knowledge tool:

- Verifies workspace and lead ownership.
- Checks whether knowledge lookup is enabled for the workspace.
- Searches workspace knowledge.
- Returns matches and formatted context.

This is real and useful.

### Test Simulator And Older Agent Paths

There are still older tool descriptions and simulator paths that mention lookup tools.

Those should not be treated as the final architecture. The production target should keep one clear knowledge contract.

## 9. Current Business Asset Data Model

Business assets currently support images only.

Each asset contains:

- Workspace ownership.
- Title.
- Description.
- Usage guide.
- Asset type.
- File URL.
- File name.
- File size.
- Mime type.
- Tags.
- Active flag.
- Public token.

Supported asset type:

- Image.

Supported image file content:

- JPG.
- PNG.
- WEBP.

Maximum image upload size:

- 10 MB.

The app inspects the actual file signature, not only the extension. This is correct.

## 10. Current Asset Upload Flow

An admin opens the Business Assets page and can:

- Upload an image.
- Add title.
- Add tags.
- Add description.
- Add usage guide.
- See uploaded assets.
- See preview image.

When an asset is uploaded:

1. The app checks user access.
2. The app checks workspace role.
3. The app requires a title.
4. The app requires an image file.
5. The app checks size.
6. The app verifies actual image content.
7. The app stores the file in Supabase Storage when configured.
8. If durable storage is not configured and strict production mode is off, the app can fall back to local storage.
9. The app creates a business asset record.
10. The app creates a public token for local asset serving.
11. The dashboard can preview the asset.

This flow is real.

## 11. How Assets Are Sent On WhatsApp

The app sends only workspace-owned active assets.

The sending flow:

1. The AI requests an image or the app selects one from a known asset catalog.
2. The app validates the asset belongs to the same workspace.
3. The app checks the asset is active.
4. The app builds a public URL.
5. The app sends the image through WhatsApp.
6. The app records an outbound message.
7. The app records the assistant message in the conversation when a conversation exists.
8. The app refreshes lead memory.

This is the right model because it prevents the AI from sending arbitrary outside media.

## 12. Current Asset Search

The app can search image assets by:

- Title.
- Description.
- Usage guide.
- Tags.

The scoring prefers:

- Exact title match.
- Title containing the query.
- Exact tag match.
- Search terms appearing in the asset metadata.

This is good enough for a small curated asset library.

It is not enough for a large catalog because:

- There is no asset foldering.
- There is no project relation.
- There is no language or location relation.
- There is no asset approval workflow.
- There is no image freshness or expiry.
- There is no asset performance tracking.
- There is no asset-level delivery analytics.

## 13. Storage Reality

The app supports two storage modes:

- Supabase Storage.
- Local fallback storage.

In strict production mode, durable storage is required.

This is correct. Local storage is not reliable on hosted serverless environments because files can disappear between executions.

Production rule:

Knowledge and business assets must use durable object storage. Local fallback is acceptable only for local development.

## 14. Current Dashboard Reality

Knowledge Base page now supports:

- Create knowledge base.
- Add raw text.
- Upload CSV or TXT.
- Show ready/processing/failed state.
- Show labels and guide text.
- Show chunk count.
- Search/test a lead question from the dashboard.
- See source matches with document ID, chunk number, score, label, and preview.
- Edit document metadata.
- Edit raw text document content.
- Disable or enable a document.
- Reprocess a document.
- Delete a document and its chunks.
- See last searched and last matched timestamps.

Still missing:

- Per-answer source display inside every AI trace/lead activity record.
- Version history.
- Bulk upload.
- Import from website.
- PDF support.
- Document ownership.
- Retrieval quality score beyond the current lexical score.

Business Assets page now supports:

- Upload images.
- Show image grid.
- Add metadata.
- Preview uploaded assets.
- Search/test which workspace image matches an operator query.
- Edit asset metadata.
- Disable or enable an asset.
- Delete an asset from the catalog.
- Replace the image file.
- See send count and last used timestamp.

Still missing:

- Group assets by project or use case.
- Asset approval state.
- Delivery performance by campaign or consultant.
- Asset expiry/freshness policy.

## 15. What Works Today

Realistically working:

- Admin can create a knowledge base.
- Admin can upload raw text.
- Admin can upload CSV and TXT files.
- Documents are chunked and marked ready.
- Failed processing is recorded.
- Knowledge lookup searches active ready workspace documents.
- Dashboard knowledge test returns source matches.
- Admin can edit, disable, reprocess, and delete documents.
- WhatsApp agent can use knowledge lookup through the Priya tool layer.
- AI calling can use knowledge lookup if enabled.
- Admin can upload JPG, PNG, and WEBP assets.
- Uploaded assets can be previewed.
- Admin can edit, disable, delete, replace, and search assets.
- Priya can request an image send using a workspace-owned asset.
- The app records image sends into outbound messages and conversation history.
- The app records image sends into lead timeline and updates asset usage.
- Lead memory can include recent media sends.

## 16. What Is Broken Or Incomplete

Broken or incomplete:

- Knowledge retrieval is keyword-only.
- No PDF support.
- No website import.
- No version history.
- No bulk document management.
- No per-answer source display inside every AI trace/lead activity record.
- No guard that blocks AI factual answers when no knowledge match is found, except prompt/tool discipline.
- No knowledge freshness system.
- No confidence score for whether the retrieved document actually answers the question.
- No asset readiness or approval workflow.
- Asset usage analytics are limited to send count and last used time.
- No project-level grouping for assets.
- No reliable production storage unless Supabase Storage is configured.

## 17. Recommended Production Knowledge Contract

The production app should define one knowledge contract:

When a lead asks a factual business question:

1. AI requests knowledge lookup.
2. App searches workspace knowledge.
3. App returns matches with source names and confidence.
4. AI answers only from matches.
5. If no match is found, AI says it will check and routes to handoff or asks a safe next question.
6. App stores which sources were used in the turn trace.

The dashboard should show:

- What the lead asked.
- Which knowledge documents were used.
- Whether answer source confidence was low.
- Whether Priya had to answer without knowledge.
- Which documents are stale or never used.

## 18. Recommended Production Asset Contract

The production app should define one asset contract:

When a lead asks for a visual:

1. AI requests asset search.
2. App searches only active workspace assets.
3. AI chooses only an asset ID returned by the app.
4. App validates the asset again before sending.
5. App sends the image through WhatsApp.
6. App records the outbound media message.
7. App records the asset in memory.
8. App shows the media send in conversation and activity views.

The AI must never send arbitrary external image URLs.

The current source already moves in this direction. It should be kept.

## 19. What Should Be Built Later

Build later in this order:

1. Add per-answer knowledge source attribution to AI traces and lead activity.
2. Add strict no-source answer policy for factual questions.
3. Add project/category grouping for both knowledge and assets.
4. Add retrieval quality metrics.
5. Add asset approval/freshness policy.
6. Add PDF support only after the current text/CSV/TXT pipeline is stable.
7. Consider semantic search only when keyword retrieval becomes a real bottleneck.

Do not add embeddings first. The current issue is not only search intelligence. The bigger missing pieces are content operations, source attribution, and dashboard testing.

## 20. Production Rules

- Knowledge is workspace-owned.
- Assets are workspace-owned.
- AI must not invent facts when workspace knowledge is missing.
- AI must not send arbitrary media URLs.
- Only ready documents should be searchable.
- Failed documents should not be used.
- Asset sends must be recorded as outbound activity.
- Knowledge use must be traceable.
- Durable storage is required in production.
- Local file fallback is local development only.

## 21. Acceptance Criteria For Production

This area is production-ready for the current operations scope when:

- Admin can create, edit, disable, delete, and reprocess documents.
- Admin can test a question and see exactly which knowledge sources are returned.
- Priya and voice knowledge tools receive source IDs and safe no-match policy.
- Factual no-match behavior is safe and visible.
- Admin can edit, disable, delete, replace, and test assets.
- Asset sends are visible in the lead timeline and memory.
- The dashboard shows stale, failed, unused, and low-confidence documents.
- Production storage is durable and verified.
- WhatsApp image sends always use validated workspace assets.

Remaining before this area is fully mature:

- AI traces and lead activity should show which knowledge sources were used for each factual answer.
- Retrieval quality needs better scoring than lexical keyword matching.
- Asset and knowledge governance needs approval, versioning, and freshness rules.

## 22. Source Areas Checked

- `prisma/schema.prisma`
- `src/lib/services/knowledge.ts`
- `src/lib/ai/rag.ts`
- `src/lib/ai/context.ts`
- `src/lib/business-assets.ts`
- `src/lib/business-asset-storage.ts`
- `src/lib/knowledge-storage.ts`
- `src/lib/upload-validation.ts`
- `src/lib/knowledge-base/upload-limits.ts`
- `src/lib/services/priya-whatsapp-tools.ts`
- `src/lib/services/whatsapp-agent.ts`
- `src/lib/services/ai-calling-tool-operations.ts`
- `src/app/api/knowledge-base/route.ts`
- `src/app/api/knowledge-base/upload/route.ts`
- `src/app/api/knowledge-base/documents/[documentId]/route.ts`
- `src/app/api/knowledge-base/test/route.ts`
- `src/app/api/assets/route.ts`
- `src/app/api/assets/[id]/route.ts`
- `src/app/api/assets/test/route.ts`
- `src/app/api/assets/public/[token]/route.ts`
- `src/app/api/vapi/tools/rag/route.ts`
- `src/app/api/ai-calling/tools/rag/route.ts`
- `src/app/(dashboard)/dashboard/knowledge-base/page.tsx`
- `src/app/(dashboard)/dashboard/assets/page.tsx`
- `test/batch-e-hardening.test.cjs`
- `test/knowledge-assets-operations.test.cjs`
- `test/whatsapp-direct-advisor.test.cjs`
- `test/ai-calling-contract.test.cjs`

## 23. Next Document

Next doc: reliability and observability.

That doc should explain queues, retries, cron recovery, the app-owned worker, provider webhooks, trace visibility, stuck states, and what must change so WhatsApp, calls, bookings, and follow-ups run reliably at production latency.
