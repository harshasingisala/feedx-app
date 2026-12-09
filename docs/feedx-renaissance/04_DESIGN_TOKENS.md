# FEEDX Project Renaissance — Design Tokens Reference

**Source of Truth:** `context/ThemeContext.tsx`, `constants/theme.ts`, `theme/colors.js`, `constants/motion.ts`

## 1. Authoritative Brand & Semantic Palette
- **Primary Blue:** `#0055FF` (`pressedBlue: #0044CC`)
- **Accent Orange:** `#FF8000` (`orangeSecondary: #FFA347`)
- **Pure White:** `#FFFFFF`
- **Success (Semantic):** `#16A34A`
- **Error / Danger (Semantic):** `#DC2626`

## 2. Theme Colour Tokens (`ThemeContext.tsx` & `constants/theme.ts`)
| Token | Light Mode | Dark Mode | Role |
|---|---|---|---|
| `primary` | `#0055FF` | `#0055FF` | Primary CTAs, active nav, links, progress, focus |
| `primaryText` | `#0055FF` | `#75A5FF` | Accessible primary text & active tab label |
| `pressedBlue` | `#0044CC` | `#0044CC` | Pressed primary blue state |
| `blueTint` | `#EDF3FF` | `rgba(0, 85, 255, 0.16)` | Campus Hub surface, info/blue badge bg |
| `primaryLight` | `#EDF3FF` | `rgba(0, 85, 255, 0.18)` | Soft blue highlight surface |
| `activeBlueLens` | `#DCE9FF` | `rgba(0, 85, 255, 0.26)` | Active navigation pill, selected filter |
| `orange` / `secondary` / `accent` | `#FF8000` | `#FF8000` | Streaks, rewards, achievement & secondary accents |
| `orangeSecondary` | `#FFA347` | `#FFA347` | Secondary orange highlight |
| `orangeTint` | `#FFF1E2` | `rgba(255, 128, 0, 0.16)` | Streak/token/warning surface |
| `orangeDark` | `#B45309` | `#FFA347` | Accessible orange text |
| `success` | `#16A34A` | `#16A34A` | Confirmed success states |
| `successTint` | `#E8F8ED` | `rgba(22, 163, 74, 0.16)` | Success badge/banner surface |
| `successText` | `#166534` | `#4ADE80` | Accessible success text |
| `danger` | `#DC2626` | `#DC2626` | Destructive actions & genuine errors |
| `dangerTint` | `#FEECEC` | `rgba(220, 38, 38, 0.16)` | Error badge/banner surface |
| `dangerText` | `#B91C1C` | `#F87171` | Accessible error text |
| `background` | `#FFFFFF` | `#171717` | Primary screen canvas |
| `surface` | `#F5F6F8` | `#242424` | Grouped surface |
| `card` | `#FFFFFF` | `#242424` | Card surface |
| `cardElevated` | `#FFFFFF` | `#2C2C2C` | Elevated card / modal surface |
| `textPrimary` | `#111111` | `#FFFFFF` | Primary ink |
| `textSecondary` | `#525866` | `#C8C8C8` | Secondary copy |
| `textMuted` | `#6B7280` | `#9CA3AF` | Metadata & placeholders |
| `border` / `cardBorder` | `#E2E5EB` | `rgba(255, 255, 255, 0.10)` | Hairline borders |
| `borderStrong` | `#CBD5E1` | `rgba(255, 255, 255, 0.18)` | Emphasized borders & handles |
| `glassBg` / `navBg` | `rgba(255, 255, 255, 0.94)` | `rgba(36, 36, 36, 0.94)` | Translucent header & navigation bar |
| `tabActive` | `#0055FF` | `#75A5FF` | Active tab icon/label |
| `tabInactive` | `#525866` | `#9CA3AF` | Inactive tab icon/label |

## 3. Typography Tokens (`FONT_FAMILY` & `FONT` in `constants/theme.ts`)
- `display`: `BricolageGrotesque_800ExtraBold`
- `heading`: `BricolageGrotesque_700Bold`
- `subheading`: `BricolageGrotesque_600SemiBold`
- `body`: `GolosText_400Regular`
- `bodyMedium`: `GolosText_500Medium`
- `bodySemiBold`: `GolosText_600SemiBold`
- `bodyBold`: `GolosText_700Bold`
- `FONT.size` (scaled via `rf()`): `xs: 11`, `sm: 12`, `md: 14`, `base: 15`, `lg: 17`, `xl: 20`, `xxl: 24`, `title: 26`, `display: 32`

## 4. Spacing (4dp Grid) & Geometry (`SPACING` & `RADIUS` in `constants/theme.ts`)
- `SPACING` (scaled via `rs()`): `xxs: 4`, `xs: 4`, `sm: 8`, `ms: 12`, `md: 16`, `screen: 20`, `lg: 24`, `xl: 32`, `xxl: 40`, `xxxl: 48`
- `RADIUS` (scaled via `rs()`): `xs: 8`, `sm: 12`, `tile: 16`, `md: 18`, `card: 22`, `hero: 24`, `input: 24`, `button: 25`, `sheet: 28`, `navCapsule: 33`, `full: 999`

## 5. Motion Tokens (`constants/motion.ts`)
- `MOTION_DURATIONS`: `micro: 150`, `inputFocus: 140`, `fast: 180`, `nav: 220`, `normal: 240`, `page: 280`, `flip: 420`, `progressChange: 320`, `progressBar: 1200`, `countUp: 1000`
- `MOTION_SCALE`: `cardPress: 0.98`, `buttonPress: 0.97`, `tabActive: 1.04`, `iconPop: 1.15`
