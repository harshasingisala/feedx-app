# FEEDX Project Renaissance — Approved Design Language

## 1. Three-Colour Brand Architecture
| Role | Hex | Usage |
|---|---|---|
| **Primary Blue** | `#0B63F6` | Primary CTAs, active navigation, links, progress bars, identity cards, focus rings, administrative primary actions |
| **Pure White** | `#FFFFFF` | Primary light-theme canvas, content cards, forms, operational surfaces |
| **Warm Orange** | `#FF963D` | Streaks, rewards, achievement indicators, featured notices, milestones (provisional pending website reference) |

### Supporting & Derived Tokens
| Token | Light | Dark | Usage |
|---|---|---|---|
| `background` | `#FFFFFF` | `#0F172A` | Screen canvas |
| `surface` | `#F8FAFC` | `#111827` | Subtle grouped surface |
| `card` | `#FFFFFF` | `#1E293B` | Card surface |
| `cardElevated` | `#FFFFFF` | `#243047` | Elevated modal/sheet surface |
| `blueSurface` / `blueTint` | `#F0F5FF` | `rgba(11, 99, 246, 0.14)` | Light blue container / banner |
| `activeBlueLens` | `#DCE9FF` | `rgba(11, 99, 246, 0.24)` | Active tab pill / selected filter lens |
| `pressedBlue` | `#064CC4` | `#064CC4` | Active pressed state for primary blue |
| `orangeSurface` / `orangeTint` | `#FFF1E5` | `rgba(255, 150, 61, 0.14)` | Streak / reward / notice surface |
| `orangeDark` | `#A94300` | `#FDBA74` | Accessible orange text on light/dark surfaces |
| `textPrimary` | `#101626` | `#FFFFFF` | Primary ink |
| `textSecondary` | `#525866` | `rgba(255, 255, 255, 0.72)` | Secondary copy |
| `textMuted` | `#6B7280` | `rgba(255, 255, 255, 0.48)` | Metadata / captions |
| `border` | `#E2E8F0` | `rgba(255, 255, 255, 0.08)` | Hairline borders |
| `danger` | `#DC2626` | `#F87171` | Destructive actions & validation errors only |

## 2. Typography Hierarchy
- **Display & Headings:** `Bricolage Grotesque` (`600` SemiBold, `700` Bold, `800` ExtraBold)
- **Body, Forms, Navigation, Metadata & Tables:** `Golos Text` (`400` Regular, `500` Medium, `600` SemiBold, `700` Bold)

| Role | Family | Weight | Size / Line Height |
|---|---|---|---|
| Display heading | Bricolage Grotesque | 800 | 30–36sp / 36–42 |
| Page title | Bricolage Grotesque | 700 | 24–28sp / 30–34 |
| Section heading | Bricolage Grotesque | 700 | 19–22sp / 24–26 |
| Card title | Bricolage Grotesque | 600 | 16–18sp / 20–22 |
| Major metric | Bricolage Grotesque | 700–800 | 28–36sp / 34–40 |
| Body | Golos Text | 400 | 14–16sp / 20–23 |
| Primary button | Golos Text | 500 | 14–15sp / 20 |
| Secondary button | Golos Text | 500 | 13–14sp / 18 |
| Metadata | Golos Text | 400–500 | 11–12sp / 15–16 |
| Navigation | Golos Text | 500 | 11sp / 14 |

## 3. Rounded Geometry & Spacing (4dp Grid)
- **Spacing scale:** `4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48`
- **Screen horizontal padding:** `20dp` (`16dp` on narrow `<= 360dp` screens)
- **Radii:**
  - Primary / Secondary buttons: `height / 2` (`25dp` for `50dp` default button)
  - Standard card: `22dp`
  - Hero / Digital ID / Profile identity card: `24dp`
  - Search & Text inputs: `24–26dp`
  - Quick-access tiles: `16–18dp`
  - Bottom sheet: `28dp`
  - Navigation capsule: `33dp` (`height: 66dp`, `inset: 12dp`, `bottom: safeArea + 8dp`)
  - Filter chips: `999dp` (pill)
  - Icon buttons: circular (`size / 2`)
