# FEEDX Project Renaissance — Before / After Transformation Register

| Area | Before (Baseline `1c3cdd1`) | After (`harsha`) | Reason | Evidence |
|---|---|---|---|---|
| **Colour Palette** | Mixed `#4F46E5` indigo, `#3D83F6` blue, `#FA7416` orange, `#8B5CF6` purple, `#10B981` green, `#F59E0B` amber | Unified 3-colour architecture: `#0B63F6` primary blue, `#FFFFFF` white, `#FF963D` warm orange (`#FFF1E5` / `#A94300`) | Cohesive recognisable FEEDX identity | `ThemeContext.tsx`, `theme.ts` |
| **Typography** | System fallback fonts (`useFonts` unused) | **Bricolage Grotesque** (600/700/800) + **Golos Text** (400/500/600/700) loaded at boot | Editorial hierarchy & readable UI | `app/_layout.tsx`, `Typography.tsx` |
| **Brand Logo** | Raster `icon.png` only | Official SVG vector `FeedxBrandMark` (`fx` & `horizontal`) from `FEEDX_Vector_Brand_Kit.zip` | Razor-sharp vector identity | `assets/brand/`, `FeedxBrandMark.tsx` |
| **Buttons** | `14dp` radius, blue-to-amber gradient | `50dp` height, `25dp` capsule radius, solid `#0B63F6` / `#F0F5FF` / `#FF963D` / `#DC2626` | Tactile signature rounded geometry | `components/ui/Buttons.tsx` |
| **Inputs** | `14dp` radius, hardcoded dark placeholders | `24dp` pill-rounded inputs, `useTheme()`, `#0B63F6` focus border | Light/dark parity & accessibility | `FormInput.tsx`, `FormSelect.tsx`, `FormTextArea.tsx` |
| **Student Navigation** | Full-width docked rectangular bar (`radius: 0`) | Floating 5-tab capsule (`66dp` height, `33dp` radius, `12dp` inset, `BlurView` + `#DCE9FF` lens) | Non-negotiable founder nav spec | `app/(tabs)/_layout.tsx` |
| **Home Campus Hub & Missions** | Dark blue gradient banner, dark-brown XP pill, green/purple mission buttons | `#F0F5FF` light-blue Campus Hub + equal white Academics/Placements buttons + soft-orange streak + `#0B63F6` missions | Exact Home UI alignment | `HomeBanner.tsx`, `DailyChallengesCard.tsx` |
| **Error & Alert Dialogs** | `14dp` buttons, `#10B981`/`#F59E0B`/`#EF4444` hardcoded styles | `24dp` cards, `25dp` pill buttons, `Bricolage` + `Golos`, `#0B63F6` / `#FF963D` / `#DC2626` | Unified error/prompt/warning system | `ErrorState.tsx`, `ErrorRetryView.tsx`, `FeedxAlertModal.tsx`, `FeedbackModal.tsx` |
| **Admin & Super Admin** | Hardcoded `#000000` / `#0F172A` / `#F59E0B` amber dark-only consoles | Theme-aware Light/Dark/System command surfaces with `#0B63F6` primary actions | One product across every role | `app/(tabs)/admin/*`, `app/super-admin/*` |
