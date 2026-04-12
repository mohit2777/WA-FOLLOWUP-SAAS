# Super Admin Dashboard

## Date: Session 7

## Changes Made

### 1. User Model Update
- Added `isSuperAdmin Boolean @default(false)` field to User model in Prisma schema
- Pushed schema to database
- Set `mppatelelectric@gmail.com` as super admin

### 2. Public Registration Disabled
- `/api/auth/register` now returns 403 "Registration is currently disabled"
- `/register` page redirected to `/login` via middleware
- Accounts are now created exclusively by the super admin

### 3. Auth Config Updated
- JWT token now carries `isSuperAdmin` flag
- Session callback propagates `isSuperAdmin` to client
- Credentials provider returns `isSuperAdmin` from database

### 4. Middleware Protection
- `/admin` and `/api/admin` routes gated behind `isSuperAdmin` check
- Non-admin users redirected to `/dashboard`

### 5. Admin API Routes Created
- `GET /api/admin/customers` — List all workspaces with owners and stats
- `POST /api/admin/customers` — Create new customer account (name, email, password, workspace)
- `GET /api/admin/customers/[id]` — Full customer workspace details
- `DELETE /api/admin/customers/[id]` — Deactivate workspace
- `GET /api/admin/metrics` — Platform-wide metrics (users, leads, messages, calls, subscriptions)
- `GET /api/admin/expenditure` — Estimated platform costs (WhatsApp, Retell calls, AI processing, Twilio numbers)

### 6. Admin Dashboard Pages Created
- `src/app/(admin)/admin/layout.tsx` — Red-themed admin layout with sidebar (Dashboard, Customers, Expenditure)
- `src/app/(admin)/admin/page.tsx` — Platform overview with 8 stat cards, recent activity, expenditure summary, plan breakdown
- `src/app/(admin)/admin/customers/page.tsx` — Customer list with search, plan badges, create modal
- `src/app/(admin)/admin/customers/[id]/page.tsx` — Individual customer detail (stats, owner info, subscription, WhatsApp/Retell config, team members)
- `src/app/(admin)/admin/expenditure/page.tsx` — Expenditure breakdown (this month, last month, all-time, per-customer costs table, cost rates)

### 7. Helper Files
- `src/lib/admin.ts` — `requireSuperAdmin()` helper for API route protection
- `scripts/list-users.js` — Utility to list all users
- `scripts/set-super-admin.js` — Utility to promote a user to super admin

## Files Modified
- `prisma/schema.prisma` — Added isSuperAdmin to User
- `src/lib/auth.config.ts` — JWT + session carry isSuperAdmin
- `src/lib/auth.ts` — Credentials provider returns isSuperAdmin
- `src/middleware.ts` — Admin route protection + register redirect
- `src/app/api/auth/register/route.ts` — Disabled (returns 403)

## Files Created
- `src/lib/admin.ts`
- `src/app/api/admin/customers/route.ts`
- `src/app/api/admin/customers/[id]/route.ts`
- `src/app/api/admin/metrics/route.ts`
- `src/app/api/admin/expenditure/route.ts`
- `src/app/(admin)/admin/layout.tsx`
- `src/app/(admin)/admin/page.tsx`
- `src/app/(admin)/admin/loading.tsx`
- `src/app/(admin)/admin/customers/page.tsx`
- `src/app/(admin)/admin/customers/[id]/page.tsx`
- `src/app/(admin)/admin/expenditure/page.tsx`
- `scripts/list-users.js`
- `scripts/set-super-admin.js`
