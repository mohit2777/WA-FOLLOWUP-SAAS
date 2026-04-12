# Production Readiness Fixes — Commit `cd9cee5`

**Date:** $(date)
**Goal:** Convert from demo/prototype to real production SaaS — no dummy data, no disabled features, real customer registration, real payments.

---

## BLOCKER FIXES (6)

### 1. Registration Re-enabled
- **`src/middleware.ts`** — Removed `/register` → `/login` redirect that blocked all public signups
- **`src/app/api/auth/register/route.ts`** — Restored full registration route from git history (commit `2d38621`) with enhancements:
  - Rate limiting on registration attempts
  - Password strength validation (8+ chars, uppercase, lowercase, number)
  - Email normalization and duplicate detection
  - Resends verification email for unverified accounts
  - Transactional user + workspace creation
  - **NEW:** Auto-creates 14-day trial subscription via `createTrialSubscription()`

### 2. Landing Page Pricing Fixed
- **`src/app/page.tsx`** — Replaced incorrect pricing (Free $0 / Starter $29 / Pro $79 / Enterprise $199) with actual plans:
  - 14-Day Trial: $0 (500 leads, 10 sequences, 100 AI calls)
  - Growth: $99/mo (1,000 leads, 20 sequences, 250 AI calls)
  - Professional: $199/mo (10,000 leads, 100 sequences, 1,000 AI calls)
  - Enterprise: $499/mo (unlimited everything)
- All CTAs changed from "Get Started Free" → "Start Free Trial"

### 3. Stripe Checkout Plan Validation Fixed
- **`src/app/api/stripe/checkout/route.ts`** — Changed validation from `["starter", "professional", "enterprise"]` to `["growth", "professional", "enterprise"]` matching actual `PLANS` keys in stripe.ts

### 4. Plan Limit Enforcement Added
- **`src/app/api/sequences/route.ts`** — Added `checkPlanLimit()` + expired trial check before sequence creation
- **`src/app/api/knowledge-base/route.ts`** — Added `checkPlanLimit()` + expired trial check before KB creation
- **`src/app/api/webhooks/whatsapp/route.ts`** — Added `checkPlanLimit()` + expired trial check before lead creation from incoming WhatsApp messages
- All return 403 with clear upgrade messaging when limits exceeded

### 5. Calendly Error Fixed
- **`src/lib/calendar.ts`** — Changed `"Calendly integration coming soon"` to `"Calendly integration is not yet available. Please use Google Calendar or Outlook instead."`

### 6. APP_URL Localhost Fallback Removed
- **`src/lib/stripe.ts`** — Both `createCheckoutSession()` and `createPortalSession()` now throw if `NEXTAUTH_URL` is not set instead of silently using `http://localhost:3000`
- **`src/lib/email.ts`** — Logs critical error if `NEXTAUTH_URL` is not set (prevents broken email links)
- **`src/lib/stripe.ts`** — `getStripeClient()` now throws if `STRIPE_SECRET_KEY` is not set instead of creating a client with empty key

---

## WARNING FIXES (4)

### 7. Vercel Cron Configuration Added
- **`vercel.json`** (new file) — Added cron job to invoke `/api/cron/sequences` every 5 minutes for sequence node processing

### 8. Stripe Webhook `invoice.paid` Handler Added
- **`src/app/api/stripe/webhook/route.ts`** — Added `invoice.paid` event handler that updates subscription period dates on successful renewal payments

### 9. Admin/Test Nav Items Hidden from Regular Users
- **`src/app/(dashboard)/layout.tsx`** — Admin and Test Simulator sidebar links now only visible to super admin users (fetches session on mount to check `isSuperAdmin` flag)

### 10. Rate Limiter Serverless Documentation
- **`src/lib/rate-limit.ts`** — Added documentation clarifying the in-memory rate limiter has limited effectiveness on serverless platforms (Vercel) where each invocation gets fresh memory

---

## Files Changed (14)

| File | Change |
|------|--------|
| `src/middleware.ts` | Removed registration block |
| `src/app/api/auth/register/route.ts` | Full rewrite — restored working registration |
| `src/app/page.tsx` | Fixed pricing plans + CTAs |
| `src/app/api/stripe/checkout/route.ts` | Fixed plan name validation |
| `src/app/api/sequences/route.ts` | Added plan limit enforcement |
| `src/app/api/knowledge-base/route.ts` | Added plan limit enforcement |
| `src/app/api/webhooks/whatsapp/route.ts` | Added lead limit enforcement |
| `src/app/api/stripe/webhook/route.ts` | Added `invoice.paid` handler |
| `src/app/(dashboard)/layout.tsx` | Admin-only nav filtering |
| `src/lib/stripe.ts` | Removed localhost fallback, strict key check |
| `src/lib/email.ts` | Removed localhost fallback |
| `src/lib/calendar.ts` | Better Calendly error message |
| `src/lib/rate-limit.ts` | Serverless documentation |
| `vercel.json` | New — cron configuration |

---

## Environment Variables Required for Production

Ensure these are set in your Vercel dashboard:

| Variable | Purpose |
|----------|---------|
| `NEXTAUTH_URL` | **CRITICAL** — Full production URL (e.g., `https://yourdomain.com`) |
| `STRIPE_SECRET_KEY` | **CRITICAL** — Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `STRIPE_STARTER_MONTHLY_PRICE_ID` | Growth plan monthly Stripe Price ID |
| `STRIPE_STARTER_YEARLY_PRICE_ID` | Growth plan yearly Stripe Price ID |
| `STRIPE_PRO_MONTHLY_PRICE_ID` | Professional plan monthly Stripe Price ID |
| `STRIPE_PRO_YEARLY_PRICE_ID` | Professional plan yearly Stripe Price ID |
| `STRIPE_ENTERPRISE_MONTHLY_PRICE_ID` | Enterprise plan monthly Stripe Price ID |
| `STRIPE_ENTERPRISE_YEARLY_PRICE_ID` | Enterprise plan yearly Stripe Price ID |
| `CRON_SECRET` | Secret for cron job authentication |
| `RESEND_API_KEY` | Email sending via Resend |
| `RESEND_FROM_EMAIL` | Sender email address |
