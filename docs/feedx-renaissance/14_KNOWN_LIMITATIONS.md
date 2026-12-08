# FEEDX Project Renaissance — Known Limitations & Pre-Existing Issues

1. **`app.json` Expo Doctor Warning:** `android.edgeToEdgeEnabled` triggers a schema warning in `npx expo-doctor` (19/20 checks passed); pre-existing in baseline `app.json` and preserved per metadata immutability.
2. **Pre-Existing ESLint Errors:** `npm run lint` (`expo lint`) reports 101 errors / 37 warnings, predominantly pre-existing `react-hooks/set-state-in-effect` and `react-hooks/immutability` rules in untouched/business-logic hooks (`useEffect` data loaders and Reanimated shared-value callbacks). The 1 newly introduced `rules-of-hooks` error in `FeedxBrandMark.tsx` was fixed.
3. **Unreferenced Legacy Files:** `screens/AdminScreen.js` and `screens/CollegeDetailScreen.js` are unused in `app/` routing and left untouched.
4. **Secondary Decorative Subcomponents:** `SeasonProgramCard.tsx`, `RewardEarnedPopup.tsx`, `ProjectDetailModal.tsx`, and `ShareCardTemplates.tsx` retain minor secondary accent hexes; core user journeys are fully migrated.
5. **No Automated Unit/E2E Suite:** Repository has no `jest` / `detox` / `maestro` test suite in `package.json`; verification relies on `tsc`, `expo lint`, `expo-doctor`, `expo export`, Gradle Android build, and live emulator QA.
