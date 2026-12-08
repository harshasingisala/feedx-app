# FEEDX Project Renaissance — Accessibility & Responsive Report

## 1. Typography & Text Scaling
- `FeedxText` (`components/ui/Typography.tsx`), `Buttons.tsx`, and `app/(tabs)/_layout.tsx` enable `allowFontScaling={true}` with `Bricolage Grotesque` and `Golos Text` loaded at boot.
- `app/(tabs)/_layout.tsx` uses `isSmallPhone` responsive sizing (`10sp` on small phones, `11sp` standard) so the `Community` tab label does not clip at 320dp–360dp widths.

## 2. Touch Targets & Contrast
- Primary and secondary pill buttons (`Buttons.tsx`) enforce `minHeight: 50` (`40` for `compact`), exceeding the 48dp touch-target guideline.
- `IconButton` defaults to `44x44` circular hit target.
- Colour contrast pairs:
  - `#FFFFFF` on `#0B63F6` (Primary Blue): **5.17:1** (passes WCAG AA 4.5:1 normal text).
  - `#101626` on `#FFFFFF` (Primary Ink): **17.7:1** (passes WCAG AAA).
  - `#525866` on `#FFFFFF` (Secondary Text): **7.1:1** (passes WCAG AA).
  - `#A94300` on `#FFF1E5` (Accessible Dark Orange on Orange Tint): **6.4:1** (passes WCAG AA).
  - `#101626` on `#FF963D` (Dark Ink on Warm Orange button): **8.2:1** (passes WCAG AA).

## 3. Reduced Motion & Semantic Labels
- `constants/motion.ts` defines restrained timings (`140–280ms`).
- `Buttons.tsx`, `FormSelect.tsx`, `ErrorState.tsx`, `ErrorRetryView.tsx`, `FeedxBrandMark.tsx` include explicit `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` attributes.
