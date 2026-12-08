# FEEDX Production Deployment Guide

Version: `1.2.8` (`versionCode 14`)  
Package / Bundle ID: `com.bhanu121245.feedx`

---

## 1. Environment Variables

Create a local `.env` file (never commit `.env` to Git; use `.env.example` as reference):

```env
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
EXPO_PUBLIC_GOOGLE_APPS_SCRIPT_URL=<optional-otp-apps-script-url>
EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=<your-cloudinary-cloud-name>
EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=<your-unsigned-upload-preset>
```

Edge Function secrets (configured in Supabase Dashboard -> Edge Functions -> Secrets, or `supabase secrets set`):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

---

## 2. Supabase Database & Edge Functions Setup

### 2.1 Edge Functions Deployment
Deploy the 6 backend Edge Functions before enforcing strict client RLS lockouts:

```bash
supabase functions deploy check-login-eligibility
supabase functions deploy verify-identity
supabase functions deploy complete-activation
supabase functions deploy create-student
supabase functions deploy send-notification
supabase functions deploy validate-internship
```

### 2.2 SQL Hardening & Performance Indexes
Execute in the Supabase SQL Editor (all scripts below are additive and idempotent):

1. `supabase/production_security_hardening_v1.sql`
2. `supabase/production_security_audit_patch.sql`
3. `supabase/production_security_and_index_hardening.sql`

> Note: Keep Section B of `production_security_audit_patch.sql` commented out until client activation/forgot-password lookups exclusively use `verify-identity` / `check-login-eligibility` Edge Functions.

---

## 3. Pre-Release Automated Verification

Run all local code health, TypeScript, lint, and production audit checks:

```bash
npx tsc --noEmit
npx eslint .
node scripts/verify-production-audit.mjs
```

---

## 4. Web Production Export

Generate the static web bundle (`dist/`):

```bash
npx expo export --platform web
```

Deploy the `dist/` directory to Cloudflare Pages, Vercel, Netlify, or any static host with SPA fallback configured for `index.html`.

---

## 5. Android Standalone APK Build

### 5.1 Pre-Release Signing Advisory
In `android/app/build.gradle`, `buildTypes.release` currently uses `signingConfigs.debug` for rapid sideloading and QA distribution. Before publishing to Google Play Store, generate an upload keystore (`keytool -genkeypair ...`), store keystore credentials outside version control, and configure a dedicated `signingConfigs.release` block.

### 5.2 Export JS Bundle & Compile Release APK
Verify bundle compilation and build the standalone release APK:

```bash
npx expo export --platform android
cd android
./gradlew assembleRelease
```

On Windows PowerShell:

```powershell
cd android; .\gradlew.bat assembleRelease
```

Output APK path:

`android/app/build/outputs/apk/release/app-release.apk`
