# Vapi Orchestration Prototype

## Summary

This update fully pivots the voice layer from Retell to Vapi for your internal operations tool.

The new scaffold connects:

- WhatsApp + existing AI context flow
- Vapi outbound calling
- Vapi browser Web SDK testing
- Workspace knowledge base with labeled RAG documents
- Frontend settings for Vapi configuration and test calls
- CRM sync on booked outcomes
- Auto-provisioned Vapi assistants per workspace

## What Changed

### Database schema

`prisma/schema.prisma`

- Added `VapiConfig` for workspace-level Vapi settings
- Removed `RetellConfig`
- Added assistant sync fields to `VapiConfig`
- Added `providerCallId` and `provider` to `CallLog`
- Added `Booking.source` and `Booking.metadata`
- Split `AIConfig.systemPrompt` into `chatSystemPrompt` and `followUpPrompt`
- Extended knowledge-base metadata with `description`, `label`, `guide`, `fileName`, and `mimeType`
- Extended supported document source types with `CSV` and `TXT`

### Vapi server integration

- `src/lib/vapi.ts`
  - Vapi REST helpers
  - saved assistant provisioning and syncing
  - outbound assistant overrides per lead
  - browser assistant builder
  - booking and RAG tool definitions
  - custom keyword normalization
  - Vapi request verification

- `src/app/api/vapi/calls/route.ts`
  - authenticated outbound test-call trigger

- `src/app/api/vapi/browser-assistant/route.ts`
  - authenticated browser Web SDK assistant bootstrap

- `src/app/api/vapi/tools/rag/route.ts`
  - Vapi custom tool endpoint for labeled knowledge lookup

- `src/app/api/webhooks/vapi/route.ts`
  - handles `status-update` and `end-of-call-report`
  - writes call transcript, summary, structured analysis, and lead outcome updates
  - auto-books and syncs CRM when the outcome is `BOOKED`

- `src/app/api/vapi/tools/book/route.ts`
  - Vapi custom tool endpoint for booking
  - shared booking logic with WhatsApp

### RAG and knowledge-base improvements

- `src/lib/ai/rag.ts`
  - improved chunking pipeline
  - support for PDF, CSV, TXT, and raw text
  - labeled search with guide-aware formatting

- `src/lib/ai/embeddings.ts`
  - resolves an OpenAI embeddings key even if the main LLM provider is different

- `src/lib/ai/context.ts`
  - tighter decision logic for when conversational AI should pull knowledge context

- `src/app/api/knowledge-base/upload/route.ts`
  - supports multipart upload for PDF, CSV, TXT
  - stores `label` and `guide`
  - falls back to local disk storage if Supabase Storage is unavailable

- `src/app/(dashboard)/dashboard/knowledge-base/page.tsx`
  - new UI for labeled uploads and raw-text knowledge entries

- `src/lib/knowledge-storage.ts`
  - local storage fallback for uploaded knowledge files

### Frontend settings

- `src/components/settings/vapi-settings-panel.tsx`
  - Vapi credentials
  - assistant sync status
  - assistant settings
  - model/voice/transcriber settings
  - custom keywords and keyterms
  - outbound call test
  - browser SDK test

- `src/app/(dashboard)/dashboard/settings/page.tsx`
  - removes Retell
  - adds dedicated workspace, WhatsApp, Vapi, AI, and CRM sections

- `src/app/(admin)/admin/customers/[id]/page.tsx`
  - adds admin controls for Vapi and separate AI prompts per customer

## Verified Locally

- `npx prisma db push --skip-generate`
- `npx tsc --noEmit`
- `npm run build`

Both passed successfully.

A local pgvector Postgres container is running at:

- `postgresql://postgres:postgres@localhost:54329/leadflow`

A local dev server is also running at:

- `http://localhost:3000`

## Required Manual Steps

1. Fill the Vapi-related environment variables for real calling
2. Configure an active Vapi workspace record from the Settings UI
3. Configure WhatsApp credentials or embedded signup per workspace
4. Upload labeled knowledge documents before testing RAG-based call behavior
5. Connect a CRM and calendar for real booking sync

## New Environment Variables

See `.env.example` for the exact names:

- `VAPI_API_KEY`
- `VAPI_PUBLIC_KEY`
- `VAPI_PHONE_NUMBER_ID`
- `VAPI_SERVER_SECRET`

You will also need an OpenAI embeddings key available for document indexing and retrieval.
