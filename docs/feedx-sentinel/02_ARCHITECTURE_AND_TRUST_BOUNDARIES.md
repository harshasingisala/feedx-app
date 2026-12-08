# FEEDX Architecture & Trust Boundaries

**Audit Scope:** Division A — Offensive Security, Architecture & Supabase/RLS Audit  
**Workspace:** `feedx_application-main`  
**Status:** Read-only code & SQL inspection (no source modifications)

---

## 1. System Architecture Overview

FEEDX is a multi-tenant React Native (Expo) mobile & web application backed by Supabase (PostgreSQL + PostgREST + GoTrue Auth + Realtime + Storage + Deno Edge Functions) and an external Google Apps Script Web App for OTP delivery/verification and Google Sheets event registration sync.

### Core Layers
1. **Client Layer (`app/`, `components/`, `context/`, `services/`, `lib/`):**
   - Expo Router screens for Students, Faculty, College Admins (`admin`, `inst_admin`, `college_admin`, `campus_admin`), and Super Admins (`super_admin`).
   - Direct Supabase PostgREST queries, RPC calls, Realtime subscriptions, and Edge Function invocations via `lib/supabase.ts` using the public `anon` key and user JWT.
   - Local state & offline caching via `AsyncStorage` and Zustand (`useAuthStore`).
2. **External Integration Layer (`lib/supabase.ts`, `services/supabaseService.js`):**
   - `GOOGLE_APPS_SCRIPT_URL`: Hardcoded Google Apps Script Web App URL used for `send_otp`, `verify_otp`, and `pushToGoogleSheets` event registration sync.
3. **Edge Function Layer (`supabase/functions/*/index.ts`):**
   - 6 Deno Edge Functions running with `SUPABASE_SERVICE_ROLE_KEY`:
     - Unauthenticated: `check-login-eligibility`, `verify-identity`, `complete-activation`
     - Admin-authenticated: `create-student`, `send-notification`, `validate-internship`
4. **Database & Storage Layer (`supabase/*.sql`):**
   - PostgreSQL with Row Level Security (RLS), `SECURITY DEFINER` RPCs (`award_student_activity`, `convert_tokens_to_gold_coins`, `redeem_reward`, `create_college_admin`, `update_admin_password`, `delete_college_admin`, `get_student_email_for_login`, `cancel_event_registration_secure`, `set_auth_password_direct`, `reconcile_student_to_auth_id`, `change_user_password_by_admin`).
   - Supabase Storage buckets (`profile-photos`, `support-attachments`, `uploads`, `community-images1`, `resumes`).

---

## 2. Architecture & Trust-Boundary Diagram

```mermaid
flowchart TB
    subgraph TB1["Trust Boundary 1: Untrusted Client Device (Expo RN / Web)"]
        UI["Screens: login, admin-issues, verify-qr, ticket"]
        CTX["UserContext & useAuthStore (AsyncStorage / MMKV)"]
        SVC["Client Services: supabaseService.js, gamificationService.ts, idService.ts"]
        UI --> CTX --> SVC
    end

    subgraph TB2["Trust Boundary 2: Public Network & External Services"]
        GAS["Google Apps Script Web App\n(OTP & Google Sheets Sync)\n[Unauthenticated Endpoint]"]
    end

    subgraph TB3["Trust Boundary 3: Supabase Edge & API Gateway"]
        AUTH["Supabase GoTrue Auth\n(/auth/v1/*)"]
        POSTGREST["Supabase PostgREST & Realtime\n(Anon Key + User JWT)"]
        STORAGE["Supabase Storage\n(5 Public Buckets)"]
        EF_PUB["Public Edge Functions (service_role)\n- check-login-eligibility\n- verify-identity\n- complete-activation"]
        EF_ADM["Admin Edge Functions (JWT + service_role)\n- create-student\n- send-notification\n- validate-internship"]
    end

    subgraph TB4["Trust Boundary 4: PostgreSQL Data & Privilege Layer"]
        RLS["RLS Policies\n(public.users, students, issues, student_wallets, ...)"]
        RPC["SECURITY DEFINER RPCs\n(award_student_activity, create_college_admin, ...)"]
        DB[("PostgreSQL Tables\n& auth.users")]
        RLS --> DB
        RPC --> DB
    end

    SVC -->|"Anon/JWT HTTPS"| AUTH
    SVC -->|"Anon/JWT HTTPS"| POSTGREST
    SVC -->|"Anon/JWT HTTPS"| STORAGE
    SVC -->|"Unauthenticated POST"| GAS
    SVC -->|"Anon HTTPS"| EF_PUB
    SVC -->|"Bearer JWT HTTPS"| EF_ADM

    POSTGREST --> RLS
    POSTGREST --> RPC
    EF_PUB -->|"service_role (Bypasses RLS)"| DB
    EF_ADM -->|"service_role (Bypasses RLS)"| DB
```

---

## 3. Trust Boundary Analysis

| Boundary | Transition | Current Enforcement | Key Gaps Identified |
| :--- | :--- | :--- | :--- |
| **TB1 → TB3 (PostgREST)** | Untrusted client → Database tables | RLS policies + `SECURITY DEFINER` RPCs | `fix_streak_and_wallet_permissions.sql` grants `ALL` with `USING (true)` to `anon`/`authenticated`; `rls.sql` allows users to `UPDATE` own `users.role` and `issues`; `production_security_audit_patch.sql` Section B (closing `students`/`users` public read) is commented out. |
| **TB1 → TB3 (Edge Public)** | Unauthenticated client → `service_role` Edge Functions | `pin_number` + `date_of_birth` check, IP+PIN rate limit, 32-byte `activation_token` | `check-login-eligibility` leaks account existence & email; `verify-identity` rate limit relies on spoofable `X-Forwarded-For`/`X-Real-IP` headers. |
| **TB1 → TB3 (Edge Admin)** | Admin client → `service_role` Edge Functions | JWT `auth.getUser()` + `users.role` check | `validate-internship` has no `college_id` scoping; `create-student` allows `body.college_id` fallback if `actor.college_id` is null. |
| **TB1 → TB2 (External)** | Client → Google Apps Script | None (hardcoded URL in `lib/supabase.ts:44`) | Unauthenticated HTTP POST for OTP send/verify and Google Sheets sync; no HMAC/API key. |
| **TB1 (Client-Side)** | UI/Service → Local State / Offline | `isAdminRole()`, `AsyncStorage` | Role gates, college isolation (`admin-issues.tsx`), QR verification (`verify-qr.tsx`), and gamification fallbacks (`gamificationService.ts`) are enforced client-side. |
