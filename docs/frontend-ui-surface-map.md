# Frontend UI Surface Map

Last updated: May 4, 2026

This is the current frontend inventory of the app based on the actual Next.js routes and dashboard navigation in the repository.

Build status:
- `npm run build` passes locally
- There is still a non-blocking Next lint warning about raw `<img>` usage on some pages

Important note:
- This document is a UI surface inventory, not a full behavioral test report
- It tells us what exists in the frontend, who can access it, and what each page is supposed to do
- The backend production audit plan lives in [docs/production-function-audit-plan.md](/d:/follow%20up%20system/docs/production-function-audit-plan.md:1)

## 1. Entry, Auth, and Public Pages

### `/`
Purpose:
- Main sign-in entry point

UI behavior:
- Shows the `PortalLoginCard` sign-in surface
- If already signed in:
  - super admin redirects to `/admin/overview`
  - regular workspace user redirects to `/dashboard`

### `/forgot-password`
Purpose:
- Start credential recovery flow

UI actions:
- Enter email
- Submit recovery request
- Success state confirms link was sent

### `/reset-password?token=...`
Purpose:
- Set a new login ID and password

UI actions:
- Enter new login ID
- Enter new password
- Confirm password
- Submit reset

### `/verify-email?token=...`
Purpose:
- Verify email address

UI actions:
- Auto-runs verification from token
- Shows success or failure state
- Supports resend verification email on failure

### `/invite/[token]`
Purpose:
- Accept workspace invitation

UI actions:
- View invitation details
- Accept invite
- Switch account if needed

### `/privacy`
Purpose:
- Privacy policy

### `/terms`
Purpose:
- Terms of service

## 2. Dashboard Shell

Main layout file:
- [src/app/(dashboard)/layout.tsx](/d:/follow%20up%20system/src/app/(dashboard)/layout.tsx:55)

Global UI elements:
- Sidebar navigation
- Workspace switcher
- Mobile menu
- Sidebar collapse
- Sign out

Role-based navigation:
- `MEMBER+`: Overview, Leads, Inbox, Bookings, Analytics, Notifications
- `ADMIN+`: Sequences, Knowledge Base, Assets, Prompt Preview, API Keys, Settings
- `Super Admin only`: Admin, Test Simulator

## 3. Workspace User Dashboard Pages

### `/dashboard`
Purpose:
- Workspace overview

UI actions:
- View KPI cards
- View recent leads
- Open lead detail
- View upcoming bookings
- Open bookings
- View lead pipeline distribution

### `/dashboard/leads`
Purpose:
- Lead list

UI actions:
- Search leads
- Filter by status
- Paginate results
- Open lead detail

### `/dashboard/leads/[id]`
Purpose:
- Lead detail and history

UI actions:
- View lead identity, status, score
- Sync lead to CRM
- See whether AI or a human currently owns the main conversation
- Open the live inbox thread
- Trigger human handoff or re-enable AI for the main thread
- Tab through:
  - conversation
  - bookings
  - AI calls
  - sequences
- Open meeting links
- Open sequence editor from enrolled sequences

### `/dashboard/conversations`
Purpose:
- WhatsApp inbox

UI actions:
- Search by name, phone, email, or company
- Filter by lead status
- Refresh inbox
- View avatar/status/last message preview
- See whether AI or a human owns each thread
- Trigger human handoff directly from the list
- Re-enable AI directly from the list
- Open conversation thread

### `/dashboard/conversations/[id]`
Purpose:
- Full conversation thread with intervention controls

UI actions:
- View message history
- Poll for updates
- Open lead profile
- Send manual outbound message
- Toggle AI active vs human mode
- Update lead status from the thread
- View explicit ownership state banner
- View lead summary in sidebar
- View Vapi call logs, summaries, and transcripts

Risk level:
- High
- This is one of the most important real-client operational pages

### `/dashboard/sequences`
Purpose:
- Sequence library

UI actions:
- View all follow-up sequences
- Create sequence
- Activate or pause sequence
- Open sequence flow editor
- Refresh sequence readiness
- See whether a sequence is actually activation-ready

### `/dashboard/sequences/[id]`
Purpose:
- Sequence flow builder

UI actions:
- Edit flow graph
- Add and configure nodes
- Save flow
- Activate or pause
- Set as default
- Delete nodes
- Work with message nodes, wait nodes, scheduled message nodes, AI call nodes, and end nodes
- Submit WhatsApp templates for approval
- Check template approval status
- See live draft validation errors and warnings
- See server/runtime readiness checks after save
- Review recent enrollments without leaving the builder

Risk level:
- High
- This page controls live orchestration logic

### `/dashboard/knowledge-base`
Purpose:
- Manage RAG data

UI actions:
- Create knowledge base
- Upload raw text
- Upload file documents
- Label documents
- Add usage guide text for retrieval behavior
- View existing KBs and documents

Production behavior:
- File upload accepts only valid PDF, CSV, and TXT content
- The backend now validates file content before storage, so a renamed or spoofed file should show a clear upload error

### `/dashboard/assets`
Purpose:
- Manage business images used by AI

UI actions:
- Upload image asset
- Add title
- Add tags
- Add description
- Add usage notes
- View uploaded assets

Production behavior:
- Image upload accepts only real JPG, PNG, and WEBP files
- Existing public previews are served with safer headers and sanitized filenames

### `/dashboard/prompt-preview`
Purpose:
- Inspect rendered prompts and runtime context

UI actions:
- Select lead
- Refresh preview
- Inspect:
  - WhatsApp qualification prompt
  - WhatsApp follow-up prompt
  - Vapi prompt
  - resolved context
  - architecture JSON

Production behavior:
- This page is the transparency surface
- It should show what the runtime will send to the AI, but it should not become a separate editable source of truth

### `/dashboard/bookings`
Purpose:
- Booking list

UI actions:
- Filter bookings by status
- View meeting info
- Open meeting link

### `/dashboard/analytics`
Purpose:
- Workspace analytics and ROI

UI actions:
- Change period
- View KPI cards
- View ROI
- View conversion funnel
- View hours saved breakdown
- View recent leads

### `/dashboard/api-keys`
Purpose:
- Programmatic access control

UI actions:
- Create API key
- Copy newly created raw key
- Delete API key
- View existing keys

### `/dashboard/notifications`
Purpose:
- Notification preferences

UI actions:
- Toggle notification options
- Save notification preferences

### `/dashboard/settings`
Purpose:
- Main configuration center

Current tabs:
- Workspace
- WhatsApp
- Architecture
- Vapi
- AI
- CRM

Key UI actions:
- Edit workspace name and business profile
- Configure WhatsApp credentials
- Run WhatsApp Embedded Signup
- Load Meta numbers and templates
- Configure AI provider and prompts
- Configure CRM sync
- Configure Vapi
- Configure architecture toggles
- Delete workspace

Production behavior:
- Settings is the editable source for provider credentials, model selection, and base prompt text
- Prompt Preview is the place to inspect the resolved prompt layers, connected tools, and runtime context
- GitHub/Copilot model auth should remain separate from embeddings because GitHub does not provide embeddings for this app flow

Risk level:
- Very high
- Most integration failures will start here

### `/dashboard/admin`
Purpose:
- Workspace-level admin overview

UI actions:
- View workspace stats
- View team members
- Remove member
- View audit logs with pagination

Access:
- Super admin only from nav

### `/dashboard/test`
Purpose:
- Internal simulator

UI actions:
- Run demo conversation
- Send single WhatsApp message
- Simulate Vapi call events
- Check lead/workspace status

Important limitation:
- The backend test endpoint is disabled in production
- This is for development or controlled internal testing, not live production demos

## 4. Super Admin / Platform Pages

These are separate from normal workspace user pages.

### `/admin/overview`
Purpose:
- Platform overview

UI actions:
- View global metrics
- View expenditure summary

### `/admin/customers`
Purpose:
- Client workspace management

UI actions:
- Search clients
- Create new client
- Open client detail
- Delete client

### `/admin/customers/[id]`
Purpose:
- Client workspace control center

UI actions:
- Edit client profile
- Save client config
- Configure WhatsApp, AI, and Vapi at client level
- Impersonate client workspace
- Delete client

Production behavior:
- Client account passwords are no longer recoverable from the database
- After creating or rotating a password, the UI can show the new password once from local form state
- After refresh, the operator must rotate the password again if it needs to be shared

Risk level:
- Very high
- This is the operator control surface for real client handling

### `/admin/expenditure`
Purpose:
- Platform expenditure reporting

### `/admin`
Purpose:
- Admin landing route

## 5. Frontend Surfaces That Are Real vs Placeholder

Clearly real operational surfaces:
- Overview
- Leads
- Lead detail
- Conversations
- Conversation detail
- Sequences
- Sequence builder
- Knowledge Base
- Assets
- Prompt Preview
- Bookings
- Analytics
- API Keys
- Notifications
- Settings
- Admin customers
- Admin customer detail

Internal-use only:
- Test Simulator

## 6. Highest-Risk Frontend Pages For Real Clients

These should be tested first before client onboarding:
- Settings
- Conversations detail
- Sequences editor
- Knowledge Base
- Assets
- Prompt Preview
- Lead detail
- Admin customer detail

## 7. Production UI Verification Matrix

Before onboarding real clients, verify these frontend-to-backend contracts:

| UI Surface | What To Test | Expected Production Result |
| --- | --- | --- |
| Settings AI tab | Save provider, API key, model, embeddings provider/model | Saved config is used by the runtime pipeline and visible in Prompt Preview |
| Prompt Preview | Select a real lead and refresh | Prompt, tools, architecture, and context match the current workspace settings |
| Inbox thread | Send manual message and re-enable AI | Manual replies stay human-owned; re-enable AI flips the thread back to automation |
| Knowledge Base | Upload valid and invalid files | Valid PDF/CSV/TXT works; spoofed files fail before storage |
| Assets | Upload valid and invalid images | Valid JPG/PNG/WEBP works; HTML or wrong content renamed as image is rejected |
| Admin customer detail | Create and rotate client login | New password is shown once, but existing passwords are not retrievable after refresh |
| Test Simulator | Try production test endpoint | Production-only disabled endpoints stay blocked unless deliberately enabled |

## 8. What We Should Do Next

Next recommended step:
- execute the production UI verification matrix above against the deployed app and record pass/fail evidence

Suggested verification order:
1. Auth and session entry
2. Settings and integrations
3. Leads and conversations
4. Sequences and AI call flow
5. Knowledge Base and assets
6. Prompt Preview
7. Admin client-management surfaces
