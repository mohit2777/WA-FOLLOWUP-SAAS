# Fresh Supabase Setup

This repo already includes the Supabase client packages and helper files:

- `@supabase/supabase-js`
- `@supabase/ssr`
- `src/utils/supabase/client.ts`
- `src/utils/supabase/server.ts`
- `src/utils/supabase/middleware.ts`

The app still uses `NextAuth` for authentication, so do not replace the repo middleware with a generic Supabase Auth middleware flow.

## 1. Create the database schema

Run the full schema SQL from:

- [reset-schema.sql](../supabase/reset-schema.sql)

Recommended path:

1. Open the new Supabase project.
2. Go to `SQL Editor`.
3. Paste the contents of `supabase/reset-schema.sql`.
4. Run it once on the empty database.

After running the SQL, confirm at minimum that `User`, `SecurityThrottle`,
`Workspace`, `AutomationJob`, `AgentTurnTrace`, `WhatsAppConfig`, and
`VapiConfig` exist. Admin login depends on `User` and `SecurityThrottle` before
the app can validate `ADMIN_LOGIN_ID` and `ADMIN_PASSWORD`.

This creates:

- all enums
- all tables
- indexes
- foreign keys
- text-search knowledge tables; no vector extension is required

## 1.5. Supabase Storage buckets

This repo uses two public Supabase Storage buckets:

- `knowledge-base`
- `business-assets`

With a valid `SUPABASE_SERVICE_ROLE_KEY`, the app will now auto-create and
configure these buckets on first upload if they are missing.

If you want to provision them manually in the Supabase dashboard instead:

1. Go to `Storage`.
2. Create bucket `knowledge-base`.
3. Create bucket `business-assets`.
4. Mark both buckets as `Public`.

If these buckets are missing, knowledge-base and asset uploads will fail in
hosted production even when the database schema is correct.

## 2. Environment variables

### Known values for the new project

These are already known from the new project details:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tlxgqgmndtgczpbdbsdk.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_NjCHoEjbCcms0GS7_1g4-w_87bWaUNX
DIRECT_URL=postgresql://postgres:[PASSWORD]@db.tlxgqgmndtgczpbdbsdk.supabase.co:5432/postgres?schema=public&sslmode=require
SUPABASE_URL=https://tlxgqgmndtgczpbdbsdk.supabase.co
```

### Values you still need to copy from the new Supabase project

You still need the new project's:

- `SUPABASE_SERVICE_ROLE_KEY`
- transaction-pooler connection string for `DATABASE_URL`

For production/serverless, do not use the direct database hostname as `DATABASE_URL`.

Use the Supabase `Connect` screen and copy the transaction-pooler URI, then set:

```env
DATABASE_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@[POOLER_HOST]:6543/postgres?pgbouncer=true&connection_limit=1
```

Use the direct host only for:

- `DIRECT_URL`
- manual admin tooling
- migrations from environments that can reach the direct DB host

### Repo-specific env block

Fill this block into Vercel and your local `.env.local` after you copy the missing values:

```env
APP_URL=https://leveromate.me
NEXTAUTH_URL=https://leveromate.me
NEXTAUTH_SECRET=replace-with-your-secret

DATABASE_URL=copy-the-new-supabase-transaction-pooler-uri-here
DIRECT_URL=postgresql://postgres:[PASSWORD]@db.tlxgqgmndtgczpbdbsdk.supabase.co:5432/postgres?schema=public&sslmode=require

NEXT_PUBLIC_SUPABASE_URL=https://tlxgqgmndtgczpbdbsdk.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_NjCHoEjbCcms0GS7_1g4-w_87bWaUNX
SUPABASE_SERVICE_ROLE_KEY=copy-the-new-project-service-role-key-here
SUPABASE_URL=https://tlxgqgmndtgczpbdbsdk.supabase.co

CRON_SECRET=replace-with-your-secret
VAPI_SERVER_SECRET=replace-with-your-secret
WHATSAPP_VERIFY_TOKEN=replace-with-your-secret
```

## 3. Important notes

- `SUPABASE_SERVICE_ROLE_KEY` is required for:
  - knowledge base uploads
  - business asset uploads
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is enough for browser-side Supabase helpers
- this repo's auth session flow is still `NextAuth`, not Supabase Auth
- Provider credentials for Meta, AI models, email, calendar, and phone tooling are workspace-owned. Do not add those as deployment-level Vercel env vars.
- if you want to run Prisma directly against the fresh DB later, use the direct host in `DIRECT_URL`
