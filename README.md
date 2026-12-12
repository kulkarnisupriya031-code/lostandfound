# Community Lost and Found Information System

An academic community web platform developed by Computer Science and Engineering students of **Basaveshwar Engineering College, Bagalkote** to connect students, teachers/staff, security guards, library staff, shopkeepers, local community members, and campus visitors through one trusted lost-and-found recovery portal.

## Technology Stack

- **Frontend**: React, TypeScript, Tailwind CSS, Vite, Lucide Icons
- **Backend & Database**: Supabase (`@supabase/supabase-js`)
  - **PostgreSQL** with UUID primary keys, triggers, atomic RPC workflows, and Row Level Security (RLS)
  - **Supabase Auth** for email/password sign-up, login, email verification, and password reset
  - **Supabase Storage** (`item-images` bucket) for item photographs
  - **Supabase Realtime** for live platform messages and notifications

---

## Folder Structure

```text
├── .env.example
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql        # 13 core tables + contact_messages, indexes, tracking ID triggers
│       ├── 002_rls_and_functions.sql     # RLS policies, privacy views, auth profile sync, atomic RPCs, Realtime
│       └── 003_storage_and_seed.sql      # item-images Storage bucket + 7 user_roles + 12 item_categories
└── src/
    ├── assets/images/                    # Campus and reference media
    ├── components/                       # Navbar, Footer, ItemCard, StatCard, StatusIndicator, FeedbackStates
    ├── context/                          # AuthContext (Supabase Auth + Realtime unread counters)
    ├── hooks/                            # useRealtimeNotifications, useRealtimeMessages
    ├── layouts/                          # PublicLayout, DashboardLayout
    ├── pages/                            # All 27 public, auth, item, interaction, custodian, and admin pages
    ├── services/                         # supabaseClient, authService, itemsService, matchingService,
    │                                     # claimsService, messagingService, notificationsService,
    │                                     # storageService, adminService, contactService
    └── utils/                            # matching, roles, format
```

---

## Supabase Setup Guide

### 1. Create a Supabase Project
1. Sign in to [Supabase](https://supabase.com) and create a new project.
2. Open **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **Publishable / anon key** (`VITE_SUPABASE_ANON_KEY`)

> Never place the `service_role` key in `.env` or frontend code.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase credentials:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
```

### 3. Run SQL Migrations
Open the **Supabase SQL Editor** (or use `supabase db push` with the Supabase CLI) and execute the migrations in order:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_and_functions.sql`
3. `supabase/migrations/003_storage_and_seed.sql`
4. `supabase/migrations/004_grants_and_permissions.sql`

These migrations automatically create:
- All tables (`user_roles`, `profiles`, `item_categories`, `lost_items`, `found_items`, `item_images`, `claims`, `conversations`, `conversation_participants`, `messages`, `notifications`, `recovery_records`, `admin_actions`, `contact_messages`)
- Row Level Security policies on every table
- Privacy-safe public views (`lost_items_public`, `found_items_public`) that redact sensitive identifying details and never expose personal emails or phone numbers
- The `item-images` Storage bucket and Storage RLS policies
- Seed reference rows for the 7 roles and 12 categories
- Realtime publications for `messages` and `notifications`

### 4. Configure Auth URLs
In **Supabase Dashboard → Authentication → URL Configuration**:
- Set **Site URL** to your local/production app URL (e.g., `http://localhost:3000`).
- Add redirect URLs for password recovery and email confirmation (`http://localhost:3000/login`, `http://localhost:3000/forgot-password?mode=reset`).

### 5. Run Locally
```bash
npm install
npm run dev
```

### 6. Claiming the First Administrator Account
Public registration intentionally blocks creating an `administrator` account. Once your Supabase migrations are applied and zero administrators exist yet:
1. Open `/login` in the app.
2. Expand the **First-Run Administrator Setup** card at the bottom of the Sign In page.
3. Submit your administrator details — the `claim_first_administrator` PostgreSQL RPC promotes that first account securely and disables itself permanently afterward.
