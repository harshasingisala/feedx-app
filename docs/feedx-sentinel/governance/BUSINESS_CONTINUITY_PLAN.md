# FEEDX Business Continuity & Disaster Recovery Plan

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Owner:** `[MANAGEMENT CONFIRMATION REQUIRED — ENGINEERING / OPS LEAD]`  
**Status:** Draft — Pending RTO/RPO Confirmation & Backup Verification

---

## 1. Critical Dependencies & Single Points of Failure
Based on `02_ARCHITECTURE_AND_TRUST_BOUNDARIES.md` and `THIRD_PARTY_PROCESSOR_REGISTER.csv`:
1. **Supabase (`ktontqbfcinzqvalxyqd.supabase.co`):** Primary PostgreSQL DB, GoTrue Auth, Edge Functions, and Storage buckets.
2. **Google Apps Script (`lib/supabase.ts:44`):** Email OTP dispatch (`send_otp`, `verify_otp`) and Google Sheets event sync.
3. **Cloudinary (`kctzl9wq`):** Legacy fallback image host.
4. **Expo / EAS Build Pipeline:** Mobile binary distribution (note: OTA updates are disabled via `updates.ENABLED=false` in `AndroidManifest.xml`).

---

## 2. Recovery Objectives
- **Recovery Time Objective (RTO):** `[MANAGEMENT CONFIRMATION REQUIRED — e.g., 4 hours for Auth/DB; 24 hours for non-critical community features]`
- **Recovery Point Objective (RPO):** `[MANAGEMENT CONFIRMATION REQUIRED — e.g., 1 hour / Point-in-Time Recovery (PITR) on Supabase]`

---

## 3. Backup & Contingency Procedures
1. **Supabase Database & Storage:**
   - `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` Confirm Supabase plan tier supports automated daily backups and Point-in-Time Recovery (PITR), and verify periodic restore testing.
   - Maintain version-controlled SQL schema and RLS migrations in `supabase/` (after reconciling conflicting scripts).
2. **Google Apps Script Outage / Quota Exhaustion:**
   - If `GOOGLE_APPS_SCRIPT_URL` fails or hits Google Workspace daily email/execution quotas, `send_otp` and event sync degrade.
   - **Contingency:** Migrate OTP delivery to Supabase Auth native email/SMTP provider and decouple Google Sheets sync into an asynchronous retry queue in a Supabase Edge Function.
3. **Client Offline Resilience:**
   - `MMKV` / `AsyncStorage` caches local roadmap progress (`poly_roadmap_*`) and preferences; however, authenticated actions and Digital ID verification require live Supabase connectivity.
4. **Emergency Communication:**
   - During prolonged P1 outages (> 2 hours), notify Participating Institutions and post status updates via `[MANAGEMENT CONFIRMATION REQUIRED — STATUS PAGE OR OFFICIAL CHANNEL]`.
