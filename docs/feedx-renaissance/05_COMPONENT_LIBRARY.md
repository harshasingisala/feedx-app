# FEEDX Project Renaissance — Shared Component Library

## Core UI Primitives (`components/ui/`)
1. **Typography (`Typography.tsx`)**: `FeedxText` with variants `display`, `pageTitle`, `sectionHeading`, `cardTitle`, `metric`, `body`, `bodyMedium`, `button`, `meta`, `nav` using `BricolageGrotesque` and `GolosText` + `allowFontScaling={true}`.
2. **Brand Marks (`FeedxBrandMark.tsx`, `FeedxAppLogo.tsx`)**: Official FX monogram and FEEDX horizontal vector lockups from `FEEDX_Vector_Brand_Kit.zip` rendered via `react-native-svg`, auto-adapting to Light/Dark/White-on-blue.
3. **Buttons (`Buttons.tsx`)**: `PrimaryButton` / `Button` (`50dp` height, `25dp` pill radius, `primary`, `secondary`, `tertiary`, `orange`, `danger`/`destructive`, `ghost`/`text`, `compact`, `selected`, `loading`) and `IconButton` (circular).
4. **Cards (`StandardCard.tsx`)**: `standard` (`22dp`), `hero` (`24dp`), `blue`, `orange`, `surface` variants.
5. **Form Controls (`FormInput.tsx`, `FormSelect.tsx`, `FormTextArea.tsx`)**: `24dp` rounded inputs, `#0B63F6` focus border animation, `#DC2626` validation states, `GolosText` typography.
6. **Error, Dialog & Warning Surfaces (`ErrorState.tsx`, `ErrorRetryView.tsx`, `FeedxAlertModal.tsx`, `FeedbackModal.tsx`)**: `24dp` modal/error cards, `25dp` pill CTAs, `BricolageGrotesque` titles, `GolosText` copy, `#0B63F6` info/success, `#FF963D`/`#FFF1E5`/`#A94300` warning, `#DC2626`/`#FEF2F2` error.
7. **Navigation (`app/(tabs)/_layout.tsx`, `app/super-admin/_layout.tsx`)**: Floating 5-tab student capsule (`height: 66`, `borderRadius: 33`, `inset: 12`, `BlurView` + opaque fallback, `#DCE9FF` active lens) and theme-aware Super Admin tab bar.
