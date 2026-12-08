# FEEDX Project Renaissance — Design Tokens Reference

**Source of Truth:** `context/ThemeContext.tsx`, `constants/theme.ts`, `theme/colors.js`, `constants/motion.ts`

## 1. Colour Tokens
| Token | Light Mode | Dark Mode | Role |
|---|---|---|---|
| `primary` | `#0B63F6` | `#0B63F6` | Primary CTAs, active nav, links, progress, focus |
| `pressedBlue` | `#064CC4` | `#064CC4` | Pressed primary blue state |
| `blueTint` / `primaryLight` | `#F0F5FF` | `rgba(11, 99, 246, 0.14)` | Campus Hub surface, info/blue badge bg |
| `activeBlueLens` | `#DCE9FF` | `rgba(11, 99, 246, 0.24)` | Active navigation pill, selected filter |
| `orange` | `#FF963D` | `#FF963D` | Streaks, rewards, achievement accents (provisional) |
| `orangeTint` | `#FFF1E5` | `rgba(255, 150, 61, 0.14)` | Streak/token/warning surface |
| `orangeDark` | `#A94300` | `#FDBA74` | Accessible orange text |
| `background` | `#FFFFFF` | `#0B1120` | Primary screen canvas |
| `surface` | `#F8FAFC` | `#111827` | Grouped surface |
| `card` | `#FFFFFF` | `#162033` | Card surface |
| `textPrimary` | `#101626` | `#FFFFFF` | Primary ink |
| `textSecondary` | `#525866` | `rgba(255, 255, 255, 0.74)` | Secondary copy |
| `textMuted` | `#6B7280` | `rgba(255, 255, 255, 0.50)` | Metadata |
| `border` / `cardBorder` | `#E2E8F0` | `rgba(255, 255, 255, 0.09)` | Hairline borders |
| `danger` | `#DC2626` | `#F87171` | Destructive actions & errors |

## 2. Typography Tokens (`FONT_FAMILY`)
- `display`: `BricolageGrotesque_800ExtraBold`
- `heading`: `BricolageGrotesque_700Bold`
- `subheading`: `BricolageGrotesque_600SemiBold`
- `body`: `GolosText_400Regular`
- `bodyMedium`: `GolosText_500Medium`
- `bodySemiBold`: `GolosText_600SemiBold`
- `bodyBold`: `GolosText_700Bold`

## 3. Spacing (4dp Grid) & Geometry (`RADIUS`)
- `SPACING`: `4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48`
- `RADIUS`: `tile: 16`, `card: 22`, `hero: 24`, `input: 24`, `button: 25`, `sheet: 28`, `navCapsule: 33`, `full: 999`
