# FEEDX Project Renaissance — Baseline Audit

**Date:** 2026-12-09  
**Branch:** `harsha` (branched from `main` baseline commit `1c3cdd1`)  
**Framework:** Expo ~58.1.1 / React Native 0.88.1 / React 19.3.0 / Expo Router ~58.0.34 / TypeScript ~6.0.3  
**Backend:** Supabase (`@supabase/supabase-js` ^2.105.3), React Query (`@tanstack/react-query` ^5.101.2), Zustand (`^5.0.14`)

---

## 1. Repository & Git Baseline
- Initialized Git in `feedx_application-main`, committed 600 baseline files on `main` (`1c3cdd1`), and created `harsha`.
- Installed dependencies via `npm ci --legacy-peer-deps` (exit code 0).
- Baseline TypeScript check (`npx tsc --noEmit`): **PASS (`TSC_EXIT=0`)**.

## 2. Architecture & Route Summary
- **`app/`**: 98 files total (91 screen/redirect routes + 6 `_layout.tsx` files + 1 `+html.tsx`).
- **`screens/`**: 37 screen implementation files imported by `app/` route wrappers.
- **Unique User-Facing Screens / Routes**: 90 distinct navigable routes (after excluding 6 `_layout.tsx` files, `+html.tsx`, and 1 duplicate/redirect wrapper count noted in `02_SCREEN_INVENTORY.md`), plus supporting modals/sheets/overlays inside `components/` (e.g., Daily Streak Engine modal, PostCommentSheet, PostOptionsSheet, CreatePollModal, CertificateModal, ProjectDetailModal, JoinProjectBottomSheet, FeedxAlertModal, FeedbackModal).
- **Roles (`utils/roles.ts`, `context/UserContext.tsx`)**:
  - `student` (default authenticated user)
  - `faculty` (`isFaculty` flag in `UserContext`, shares authenticated `(tabs)` and organizer/admin tools where authorized)
  - `admin` / `inst_admin` / `college_admin` / `campus_admin` (`isAdminRole()` -> `/(tabs)/admin` & `/admin/*`)
  - `super_admin` (`isSuperAdminRole()` -> `/super-admin/*`)

## 3. Baseline Visual & System Gaps
1. **Fragmented Colour Tokens**:
   - `context/ThemeContext.tsx` uses `#3D83F6` (v2.5 blue) and `#FA7416` (v2.5 orange) instead of the Project Renaissance tokens (`#0B63F6` primary blue, `#FF963D` warm orange, `#DCE9FF` active blue lens, `#E2E8F0` neutral border).
   - `constants/theme.ts` and `theme/colors.js` still contain legacy `#4F46E5` indigo and `#0F172A` dark-only defaults.
   - 25 of 44 `components/ui/*` files and several `components/innovation/*`, `components/admin/*`, `app/super-admin/*` files do not consume `useTheme()` and hardcode `#4F46E5`, `#0F172A`, `#1E293B`, `#F59E0B`, `#10B981`, `#8B5CF6`.
2. **Missing Approved Typography**:
   - Zero `@expo-google-fonts/*` packages or `.ttf`/`.otf` files in baseline. `Bricolage Grotesque` and `Golos Text` are not loaded; system fallback fonts are used everywhere.
3. **Navigation Capsule**:
   - `app/(tabs)/_layout.tsx` uses a docked full-width rectangular bar (`borderRadius: 0`, `bottom: 0`) rather than the approved floating capsule (`height: 66`, `borderRadius: 33`, `inset: 12`, frosted surface + `#DCE9FF` active lens).
   - `app/super-admin/_layout.tsx` uses a hardcoded `#000000` bar with `#F59E0B` amber tint, visually disconnected from FEEDX's light/dark theme system.
4. **Brand Assets**:
   - `FEEDX_Vector_Brand_Kit.zip` provides official SVG & PNG FX monogram and FEEDX wordmark/horizontal lockups, not yet integrated into `assets/brand/` or `FeedxAppLogo.tsx`.

## 4. Backend-Sensitive Files (Locked — Zero Modification)
- `supabase/` (122 files: SQL schemas, migrations, RLS, Edge Functions)
- `api/client.ts` (1 file)
- `lib/` (4 files: `supabase.ts`, `apiClient.ts`, `queryPersist.ts`, `requestQueue.ts`)
- `services/` (23 files)
- **Total locked backend-sensitive files:** 150 files.
