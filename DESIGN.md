# DESIGN.md

## Visual Direction: Warm Editorial with High Contrast

1. **Structure and Typography (`Poppins` + `Montserrat`):**
   - `Montserrat` drives headlines and large numeric figures (`300`, `400`, `600`, `700`, tight `-0.025em` tracking), paired with `Poppins` for interface copy (`14px` compact body, `tabular-nums` on dates, live clocks, and progress counters).
   - Explicit font weight scale: `300`, `400`, `600`, `700`.
   - Clear hierarchy: warm neutral canvas separated cleanly from card surfaces, consistent interactive controls, minimum `44x44px` hit targets (`48px` primary mobile controls).
2. **Signature Interface Components:**
   - **Frosted Split Date Card (`FrostedDateCard`):** Split pane featuring a warm orange ambient orb behind a frosted surface (subtle spring pointer parallax), displaying large date numerals, live clock for the configured timezone, and daily task counts.
   - **Pill-Bridge Primary CTA:** Capsule action button joined to a circular arrow segment designating one primary action per screen (Sign in, Create account, Add task).
   - **Portal Select Menu (`KumiSelect`):** Solid portal-rendered dropdown (`bg-[var(--bg-surface)]`) with `16px` corners, smooth chevron rotation, course color swatches, semester tags, and full keyboard navigation.
   - **Blur Discipline:** `backdrop-filter: blur(...)` is strictly capped to two functional surfaces: the left pane of `FrostedDateCard` and the floating mobile bottom bar. Task rows, dialogs, and settings remain solid for crisp legibility across lighting conditions.

## Core Design Decisions

- **Color Palette:** Warm neutral canvas (`#F7F6F3` light / `#111113` dark) paired with a single Warm Orange accent (`#C2410C` light / `#FF7A33` dark) so active courses and overdue alerts draw attention cleanly.
- **Layout:** `248px` desktop sidebar and floating 5-tab mobile bottom dock, leaving clean top header space with a top-right profile trigger.
- **Typography:** Numerals, live clock, and headings in `Montserrat`; interface copy in `Poppins`.
- **Spacing & Radii:** `24px` radius for primary feature cards, `16px` to `18px` for task cards, and `9999px` full pill radius on primary buttons and active navigation tabs.
- **Icons:** Custom `1.75px` geometric stroke SVG set (`src/components/Icons.tsx`) tuned to match typeface geometry.
- **Motion & Interaction:** Page crossfades (`AnimatePresence`), shared `layoutId` pill indicators across nav and calendar tabs, pointer-reactive orb, `0.97` press scale, spring card swipes, and full `prefers-reduced-motion` support.

## WCAG AA Verified Color Tokens (`>= 4.5:1` body text, `>= 3:1` UI controls)

### Light Mode
- `--bg-canvas`: `#F7F6F3`
- `--bg-surface`: `#FFFFFF`
- `--bg-elevated`: `#EFECE6`
- `--text-primary`: `#18181B`
- `--text-muted`: `#52525B`
- `--accent`: `#C2410C`
- `--on-accent`: `#FFFFFF`
- `--orb-warm`: `#FF7A33`
- `--cta-bg`: `#18181B`
- `--cta-fg`: `#FFFFFF`
- `--danger`: `#B91C1C` / `--danger-bg`: `#FEF2F2`
- `--success`: `#15803D` / `--success-bg`: `#F0FDF4`
- `--warning`: `#A16207` / `--warning-bg`: `#FEFCE8`
- `--border-subtle`: `#E4E0D8`
- `--border-control`: `#8E8E93`
- `--glass-bg`: `rgba(255, 255, 255, 0.78)`
- `--glass-border`: `rgba(24, 24, 27, 0.10)`

### Dark Mode
- `--bg-canvas`: `#111113`
- `--bg-surface`: `#1C1C1F`
- `--bg-elevated`: `#26262A`
- `--text-primary`: `#F4F4F5`
- `--text-muted`: `#B0B0B8`
- `--accent`: `#FF7A33`
- `--on-accent`: `#111113`
- `--orb-warm`: `#E85D1A`
- `--cta-bg`: `#F4F4F5`
- `--cta-fg`: `#111113`
- `--danger`: `#FCA5A5` / `--danger-bg`: `#3B1518`
- `--success`: `#86EFAC` / `--success-bg`: `#112B1E`
- `--warning`: `#FCD34D` / `--warning-bg`: `#33250B`
- `--border-subtle`: `#2D2D33`
- `--border-control`: `#6B6B75`
- `--glass-bg`: `rgba(28, 28, 31, 0.82)`
- `--glass-border`: `rgba(244, 244, 245, 0.12)`

### 8 Course Label Tokens
- `terracotta`: `#C2410C` (Light) / `#FB923C` (Dark)
- `cobalt`: `#1D4ED8` (Light) / `#60A5FA` (Dark)
- `emerald`: `#15803D` (Light) / `#4ADE80` (Dark)
- `plum`: `#7E22CE` (Light) / `#C084FC` (Dark)
- `teal`: `#0F766E` (Light) / `#2DD4BF` (Dark)
- `crimson`: `#BE123C` (Light) / `#FB7185` (Dark)
- `amber`: `#A16207` (Light) / `#FBBF24` (Dark)
- `slate`: `#334155` (Light) / `#CBD5E1` (Dark)
