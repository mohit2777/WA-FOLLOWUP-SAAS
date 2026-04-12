# LeadFlow AI — Complete Integration Roadmap

> **Goal**: Connect every hand and leg of the app so it runs end-to-end in production.
> **Current deploy**: `wa-followup-saas-bmbj.vercel.app` on Vercel + Supabase

---

## PHASE 0: Fix the Meta Developer Account Error

**Your screenshot**: "Sorry, a temporary error has occurred" during Meta developer account phone verification.

| Option | Action |
|--------|--------|
| **Retry later** | Meta's SMS verification service has intermittent failures. Wait 15–30 min and retry |
| **Use credit card** | Click "adding a credit card" link at the bottom of that page — it's an alternative verification method |
| **Try different number** | If the number keeps failing, try a different mobile number |
| **Use a different browser** | Clear cookies or try incognito — Meta's SDK sometimes caches broken sessions |

**You MUST complete this step** — everything WhatsApp-related depends on having a Meta Developer account.

---

## PHASE 1: Platform Accounts (Create These First)

These are the external accounts you need BEFORE configuring any env vars.

### Step 1.1 — Meta Developer Account ← YOU ARE HERE
- **URL**: https://developers.facebook.com
- **Action**: Complete phone/credit card verification (fix the error in your screenshot)
- **Result**: Access to create Meta Apps

### Step 1.2 — Meta Business Account
- **URL**: https://business.facebook.com
- **Action**: Create a Business Account (or use existing one)
- **Why**: Required for WhatsApp Business API access
- **Result**: Business Account ID

### Step 1.3 — Stripe Account
- **URL**: https://dashboard.stripe.com/register
- **Action**: Create account, complete business verification
- **Why**: Billing, subscriptions, payment processing
- **Result**: API keys, webhook endpoint

### Step 1.4 — Resend Account
- **URL**: https://resend.com/signup
- **Action**: Create account
- **Why**: Transactional emails (invite, password reset, verification, notifications)
- **Result**: API key (`re_...`)

### Step 1.5 — Google Cloud Project
- **URL**: https://console.cloud.google.com
- **Action**: Create project, enable APIs
- **Why**: Google OAuth login + Google Calendar integration
- **Result**: OAuth Client ID + Secret

### Step 1.6 — AI Provider Account (at least one)
- **OpenAI**: https://platform.openai.com (RECOMMENDED — also needed for embeddings/RAG)
- **Anthropic**: https://console.anthropic.com (alternative)
- **Google AI**: https://aistudio.google.com (alternative)
- **Why**: AI lead qualification, follow-up generation, template variable auto-fill
- **Note**: Even if you pick Anthropic/Gemini as primary, you STILL need OpenAI for knowledge base embeddings

### Step 1.7 — Twilio Account (optional — for phone numbers)
- **URL**: https://www.twilio.com/try-twilio
- **Action**: Create account, verify
- **Why**: Phone number provisioning for Retell voice calls
- **Result**: Account SID + Auth Token

### Step 1.8 — Retell AI Account (optional — for voice calls)
- **URL**: https://www.retellai.com
- **Action**: Create account
- **Why**: AI-powered voice call follow-ups
- **Result**: API key

---

## PHASE 2: Meta App + WhatsApp Business API Setup

**Prerequisite**: Phase 1.1 (Meta Developer Account) + Phase 1.2 (Meta Business Account)

### Step 2.1 — Create a Meta App
1. Go to https://developers.facebook.com/apps/
2. Click **Create App**
3. Select **Business** type
4. Name it (e.g., "LeadFlow AI")
5. Link it to your Meta Business Account
6. **Result**: App ID (`META_APP_ID`) and App Secret (`META_APP_SECRET`)

### Step 2.2 — Add WhatsApp Product
1. In your Meta App dashboard → **Add Product** → **WhatsApp**
2. Click **Set Up**
3. This creates a WhatsApp Business Account (WABA) linked to your app
4. **Result**: WABA ID, test phone number, temporary access token

### Step 2.3 — Generate Permanent Access Token
1. Go to **Business Settings** → **System Users**
2. Create a System User (Admin role)
3. Generate a **permanent token** with permissions:
   - `whatsapp_business_management`
   - `whatsapp_business_messaging`
4. **Result**: Permanent `WHATSAPP_ACCESS_TOKEN` (doesn't expire)

### Step 2.4 — Configure Webhook
1. In Meta App → **WhatsApp** → **Configuration**
2. Set **Callback URL**: `https://wa-followup-saas-bmbj.vercel.app/api/webhooks/whatsapp`
3. Set **Verify Token**: any string you choose → save as `WHATSAPP_VERIFY_TOKEN`
4. Subscribe to field: **messages**
5. **App Secret** → save as webhook secret in WhatsApp config (per-workspace)

### Step 2.5 — Register Phone Number
1. In WhatsApp → **Phone Numbers** → Add a phone number
2. Verify the number via SMS/voice call
3. **Result**: `WHATSAPP_PHONE_NUMBER_ID`
4. Set display name (requires Meta approval — takes 1-7 days)

### Step 2.6 — Embedded Signup Configuration (Optional — auto-provisions for customers)
1. In Meta App → **WhatsApp** → **Embedded Signup**
2. Create a Configuration
3. Set redirect URL: `https://wa-followup-saas-bmbj.vercel.app`
4. **Result**: `META_EMBEDDED_SIGNUP_CONFIG_ID`
5. This lets YOUR customers connect their own WhatsApp Business accounts through your app

### Step 2.7 — Request Advanced Access (for production)
1. In Meta App → **App Review** → **Permissions and Features**
2. Request **Advanced Access** for:
   - `whatsapp_business_management`
   - `whatsapp_business_messaging`
3. Submit app review (takes a few days)

---

## PHASE 3: Stripe Setup

**Prerequisite**: Phase 1.3 (Stripe Account)

### Step 3.1 — Create Products & Prices
Create 3 products in Stripe Dashboard → Products:

| Product | Monthly Price | Yearly Price |
|---------|--------------|--------------|
| **Growth** | $99/mo | $79/mo billed yearly ($948) |
| **Professional** | $199/mo | $159/mo billed yearly ($1,908) |
| **Enterprise** | $499/mo | $399/mo billed yearly ($4,788) |

For each: Create the product → Add both monthly and yearly Price objects → Copy the `price_` IDs.

### Step 3.2 — Configure Webhook
1. Stripe Dashboard → **Developers** → **Webhooks**
2. Add endpoint: `https://wa-followup-saas-bmbj.vercel.app/api/stripe/webhook`
3. Select events:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
   - `invoice.paid`
4. Copy the **Signing secret** (`whsec_...`) → save as `STRIPE_WEBHOOK_SECRET`

### Step 3.3 — Customer Portal
1. Stripe Dashboard → **Settings** → **Billing** → **Customer Portal**
2. Enable: cancel subscription, update payment method, view invoices
3. This powers the "Manage Billing" button in your app

---

## PHASE 4: Google OAuth Setup

**Prerequisite**: Phase 1.5 (Google Cloud Project)

### Step 4.1 — Create OAuth Credentials
1. Google Cloud Console → **APIs & Services** → **Credentials**
2. Create **OAuth Client ID** (Web Application)
3. Authorized redirect URI: `https://wa-followup-saas-bmbj.vercel.app/api/auth/callback/google`
4. **Result**: `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`

### Step 4.2 — Configure Consent Screen
1. **APIs & Services** → **OAuth consent screen**
2. Set app name, support email, authorized domains
3. Add scopes: `email`, `profile`, `openid`
4. For Calendar: also add `https://www.googleapis.com/auth/calendar.events`

### Step 4.3 — Enable APIs
Enable these APIs in your Google Cloud project:
- **Google+ API** or **People API** (for OAuth)
- **Google Calendar API** (for booking integration)

---

## PHASE 5: Resend Email Setup

**Prerequisite**: Phase 1.4 (Resend Account)

### Step 5.1 — Verify Domain
1. Resend Dashboard → **Domains** → Add your domain
2. Add DNS records (provided by Resend):
   - SPF record
   - DKIM record (2 CNAME records)
   - DMARC record (optional but recommended)
3. Wait for verification (usually minutes)
4. **Result**: Can send from `noreply@yourdomain.com`

### Step 5.2 — Get API Key
1. Resend Dashboard → **API Keys** → Create
2. **Result**: `RESEND_API_KEY` (`re_...`)

---

## PHASE 6: Vercel Environment Variables

**Prerequisite**: ALL previous phases completed

Go to **Vercel Dashboard** → your project → **Settings** → **Environment Variables**

Add ALL of these:

### Critical (app won't work without these)
```
NEXTAUTH_URL=https://wa-followup-saas-bmbj.vercel.app
NEXTAUTH_SECRET=<generate: openssl rand -base64 32>
DATABASE_URL=<from Supabase — pooled connection string with ?pgbouncer=true>
DIRECT_URL=<from Supabase — direct connection string>
NEXT_PUBLIC_SUPABASE_URL=<from Supabase project settings>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<from Supabase project settings>
SUPABASE_SERVICE_ROLE_KEY=<from Supabase project settings>
GOOGLE_CLIENT_ID=<from Phase 4.1>
GOOGLE_CLIENT_SECRET=<from Phase 4.1>
RESEND_API_KEY=<from Phase 5.2>
RESEND_FROM_EMAIL=noreply@yourdomain.com
APP_URL=https://wa-followup-saas-bmbj.vercel.app
CRON_SECRET=<generate: openssl rand -base64 32>
```

### Billing (required for subscriptions)
```
STRIPE_SECRET_KEY=<from Stripe Dashboard → Developers → API Keys>
STRIPE_WEBHOOK_SECRET=<from Phase 3.2>
STRIPE_STARTER_MONTHLY_PRICE_ID=<price_xxxxx from Phase 3.1>
STRIPE_STARTER_YEARLY_PRICE_ID=<price_xxxxx from Phase 3.1>
STRIPE_PRO_MONTHLY_PRICE_ID=<price_xxxxx from Phase 3.1>
STRIPE_PRO_YEARLY_PRICE_ID=<price_xxxxx from Phase 3.1>
STRIPE_ENTERPRISE_MONTHLY_PRICE_ID=<price_xxxxx from Phase 3.1>
STRIPE_ENTERPRISE_YEARLY_PRICE_ID=<price_xxxxx from Phase 3.1>
```

### WhatsApp (required for core messaging)
```
META_APP_ID=<from Phase 2.1>
META_APP_SECRET=<from Phase 2.1>
META_EMBEDDED_SIGNUP_CONFIG_ID=<from Phase 2.6>
WHATSAPP_VERIFY_TOKEN=<from Phase 2.4>
```

### Optional (per-workspace or fallback defaults)
```
OPENAI_API_KEY=<from Phase 1.6> ← RECOMMENDED even as fallback
WHATSAPP_ACCESS_TOKEN=<from Phase 2.3>
WHATSAPP_PHONE_NUMBER_ID=<from Phase 2.5>
WHATSAPP_BUSINESS_ACCOUNT_ID=<from Phase 2.2>
TWILIO_ACCOUNT_SID=<from Phase 1.7>
TWILIO_AUTH_TOKEN=<from Phase 1.7>
RETELL_API_KEY=<from Phase 1.8>
```

---

## PHASE 7: Database Setup

**Prerequisite**: Supabase project exists

### Step 7.1 — Enable pgvector Extension
1. Supabase Dashboard → **SQL Editor**
2. Run: `CREATE EXTENSION IF NOT EXISTS vector;`
3. This enables the 1536-dimensional embedding vectors for RAG/knowledge base

### Step 7.2 — Push Schema
```bash
npx prisma db push
```
Already done — schema is in sync.

### Step 7.3 — Verify Tables
Run in Supabase SQL Editor:
```sql
SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
```
Expected tables: User, Workspace, WorkspaceMember, WhatsAppConfig, RetellConfig, AIConfig, CrmConfig, CalendarConfig, Lead, Conversation, Message, Enrollment, CallLog, Booking, Document, DocumentChunk, Subscription, UsageRecord, AuditLog, ApiKey, NotificationPreference, Invitation, WhatsAppTemplate, etc.

---

## PHASE 8: Deploy & Verify

### Step 8.1 — Redeploy on Vercel
After setting all env vars:
1. Vercel Dashboard → **Deployments** → **Redeploy** (from latest commit)
2. Or push a new commit: `git push origin main`

### Step 8.2 — Verify Core Flows
Test each flow in order:

| # | Flow | How to Test | Success Criteria |
|---|------|-------------|-----------------|
| 1 | **Registration** | Register with email at `/register` | Account created, verification email received |
| 2 | **Email Verification** | Click link in verification email | Account verified, can login |
| 3 | **Google Login** | Click "Sign in with Google" | OAuth flow completes, redirects to dashboard |
| 4 | **Workspace Creation** | Auto-created on first login | Workspace appears, 14-day trial active |
| 5 | **Billing** | Go to `/dashboard/billing` → subscribe | Stripe checkout opens, subscription created |
| 6 | **WhatsApp Connect** | Settings → WhatsApp → Enter credentials OR use Embedded Signup | Config saved, webhook verified |
| 7 | **Send Test Message** | Settings → WhatsApp → Send test | WhatsApp message delivered |
| 8 | **Receive Message** | Reply from WhatsApp | Message appears in Conversations inbox |
| 9 | **AI Response** | Settings → AI → Configure provider → let AI respond | AI generates and sends follow-up |
| 10 | **Lead Creation** | Inbound message creates lead | Lead appears in `/dashboard/leads` |
| 11 | **Sequence Builder** | Create sequence with nodes | Flow saved, nodes render correctly |
| 12 | **Sequence Enrollment** | Enroll a lead in sequence | Enrollment created, cron processes it |
| 13 | **Template Message** | Use template node → submit to Meta | Template submitted, status syncs |
| 14 | **Knowledge Base** | Upload document → test RAG | Document chunked, AI uses context in responses |
| 15 | **Voice Call** | Settings → Voice → Configure Retell → make call | Call placed, CallLog created |
| 16 | **Calendar Booking** | Settings → Calendar → Connect Google → book | Booking created, calendar event created |
| 17 | **CRM Sync** | Settings → CRM → Configure → qualify lead | Lead synced to CRM |
| 18 | **Team Invite** | Dashboard → Team → Invite member | Invite email sent, member can join |
| 19 | **Cron Job** | Wait 5 min or trigger manually | Scheduled messages processed |
| 20 | **Super Admin** | Login as `mppatelelectric@gmail.com` → `/admin` | Admin dashboard accessible |

---

## PHASE 9: Production Hardening

### Step 9.1 — Custom Domain
1. Vercel → **Domains** → Add your custom domain (e.g., `app.leadflow.ai`)
2. Update DNS records (CNAME to `cname.vercel-dns.com`)
3. Update `NEXTAUTH_URL` and `APP_URL` to the new domain
4. Update Google OAuth redirect URI
5. Update Stripe webhook URL
6. Update WhatsApp webhook callback URL

### Step 9.2 — Stripe Live Mode
1. Complete Stripe business verification
2. Switch from `sk_test_` to `sk_live_` keys
3. Create new webhook with live signing secret
4. Create new Price objects in live mode

### Step 9.3 — Meta App Review
1. Submit your Meta App for App Review
2. Request advanced access for WhatsApp permissions
3. Move from test to production WhatsApp number

### Step 9.4 — WhatsApp Display Name Approval
1. In WhatsApp → Phone Numbers → Request display name
2. Meta reviews in ~1-7 business days
3. Required before you can message non-test users

---

## QUICK REFERENCE: Webhook URLs to Configure

| Service | Webhook URL | Where to Set |
|---------|-------------|--------------|
| **WhatsApp** | `https://<domain>/api/webhooks/whatsapp` | Meta App → WhatsApp → Configuration |
| **Stripe** | `https://<domain>/api/stripe/webhook` | Stripe Dashboard → Webhooks |
| **Retell** | `https://<domain>/api/webhooks/retell` | Retell Dashboard → Agent → Webhook |
| **Cron** | `https://<domain>/api/cron/sequences` | Vercel Cron (auto from vercel.json) |

---

## DEPENDENCY TREE (Order Matters)

```
Phase 1: Create Accounts (parallel)
  ├── 1.1 Meta Developer ← YOU ARE HERE (fix the error)
  ├── 1.2 Meta Business
  ├── 1.3 Stripe
  ├── 1.4 Resend
  ├── 1.5 Google Cloud
  ├── 1.6 AI Provider
  ├── 1.7 Twilio (optional)
  └── 1.8 Retell (optional)
      │
Phase 2: Meta App + WhatsApp (requires 1.1 + 1.2)
      │
Phase 3: Stripe Setup (requires 1.3)
      │
Phase 4: Google OAuth (requires 1.5)
      │
Phase 5: Resend Email (requires 1.4)
      │
Phase 6: Set ALL Vercel Env Vars (requires 2 + 3 + 4 + 5)
      │
Phase 7: Database Verification (requires Supabase)
      │
Phase 8: Deploy & Verify ALL Flows
      │
Phase 9: Production Hardening (custom domain, live keys, app review)
```

---

## BUGS FIXED IN THIS SESSION

| Issue | Fix | Files |
|-------|-----|-------|
| Supabase env var mismatch | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` → `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `client.ts`, `server.ts`, `middleware.ts` |
| Missing `CRON_SECRET` in .env.example | Added to `.env.example` | `.env.example` |
