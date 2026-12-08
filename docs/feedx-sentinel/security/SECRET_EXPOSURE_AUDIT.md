# FEEDX Project Sentinel — Secret & Credential Exposure Audit

**Audit Date:** 2026-12-09  
**Branch:** `harsha` (`6e782be`)  
**Tooling:** Native `gitleaks` binary not installed in environment; executed full repository pattern scan (`Select-String` across `app/`, `screens/`, `components/`, `context/`, `lib/`, `api/`, `services/`, `scripts/`, `supabase/`, `app.json`) + manual inspection of `app.json` and `lib/supabase.ts`.

## 1. Findings Summary
| Asset / Credential | Location | Classification | Risk / Notes |
|---|---|---|---|
| `supabaseUrl` & `supabaseAnonKey` | `app.json:66-67` | **Public Client Config (Expected)** | Supabase `anon` key (`role: "anon"`) is designed for client distribution; security relies on PostgreSQL RLS policies. |
| `SUPABASE_SERVICE_ROLE_KEY` | `supabase/functions/*/index.ts` | **Server-Side Env Var (`Deno.env.get`)** | Referenced only in server-side Edge Functions; **never** embedded in client JS/TS or `app.json`. |
| `debug.keystore` | `android/app/debug.keystore` | **Standard Expo/RN Debug Keystore** | `.gitignore`d; used only for local debug/emulator builds, **not** production Play Store signing. |
| Hardcoded Test/Seed SQL Scripts | `supabase/create_student_*.sql`, `supabase/setup_bennyravula_superadmin.sql` | **Repository SQL Scripts (High Hygiene Risk)** | Contains hardcoded test/admin setup emails/passwords in `.sql` files in `supabase/`. Should be excluded from public repos or rotated before production. |
| Privileged API Keys (`sk-`, `AIza`, `postgres://`, `PRIVATE KEY`, `CLOUDINARY_API_SECRET`, `SMTP_PASS`) | Client codebase | **0 Found** | Zero privileged keys detected in client code. |

## 2. Remediation Recommendations
1. Remove or archive `supabase/create_student_*.sql`, `supabase/setup_bennyravula_superadmin.sql`, and `supabase/reset_test_environment_and_create_bhanu.sql` before any public/external repo handoff, and rotate any credentials used in those scripts.
2. Run `gitleaks detect --source . --verbose` in CI once `gitleaks` is added to the pipeline.
