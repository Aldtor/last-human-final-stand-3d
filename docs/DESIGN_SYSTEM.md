# Last Human: Final Stand 3D — Design System Specification

> **Version:** 1.0.0  
> **Target Runtime:** Android WebView (`Three.js` WebGL + Hardware-Accelerated CSS)  
> **Viewport Envelope:** Portrait-first `390×844` (safe-area aware) scaling cleanly up to tablet and desktop (`1280px+`)  
> **Status:** Production Specification — Single Source of Truth for UI, Motion, Materiality & Accessibility

---

## Table of Contents

1. [System Overview & Responsive Envelope](#1-system-overview--responsive-envelope)
2. [Color & Surface Foundations (Minimalism & Muji Restraint)](#2-color--surface-foundations-minimalism--muji-restraint)
3. [Typography System (Pentagram Editorial Discipline)](#3-typography-system-pentagram-editorial-discipline)
4. [Spacing, Borders, Radii & Precision Grid (Linear)](#4-spacing-borders-radii--precision-grid-linear)
5. [Material Stack — Hybrid Glass + Tactile System](#5-material-stack--hybrid-glass--tactile-system)
6. [Master `:root` Design Token Reference](#6-master-root-design-token-reference)
7. [Domain-Specific Component Benchmarks & Recipes](#7-domain-specific-component-benchmarks--recipes)
   - [7.1 Title / Landing Screen (Stripe)](#71-title--landing-screen-stripe)
   - [7.2 Shelter Dashboard (Notion)](#72-shelter-dashboard-notion)
   - [7.3 Navigation & Action State Grammar (Aesop + Shopify)](#73-navigation--action-state-grammar-aesop--shopify)
   - [7.4 Search & Filter Chip Architecture (Airbnb)](#74-search--filter-chip-architecture-airbnb)
   - [7.5 Interactive 3-Step Onboarding (Duolingo)](#75-interactive-3-step-onboarding-duolingo)
   - [7.6 Micro-Interactions & Tactile Feedback (Framer)](#76-micro-interactions--tactile-feedback-framer)
   - [7.7 Battle HUD, Gauges & Shortcut Badges (Linear + Skeuomorphism)](#77-battle-hud-gauges--shortcut-badges-linear--skeuomorphism)
8. [Motion & Animation System (Apple)](#8-motion--animation-system-apple)
9. [WCAG 2.1 Contrast Matrix & Regression Guards](#9-wcag-21-contrast-matrix--regression-guards)
10. [Android WebView Performance & QA Checklist](#10-android-webview-performance--qa-checklist)

---

## 1. System Overview & Responsive Envelope

**Last Human: Final Stand 3D** pairs a warm, atmospheric 3D post-apocalyptic highway (`#gl-canvas`) with a calm, high-craft UI shell that feels simultaneously **luminous and weightless** (translucent glass layers reacting to the sunset/biome lighting behind them) and **physically grounded** (plump clay cushions, brushed steel corner rivets, recessed beveled gauges, extruded mechanical push-buttons).

### Core Mandate
The **3D battlefield is always the star**. Every UI surface earns its pixels by either:
- Delivering at-a-glance tactical clarity without obstructing the road center (`x: 20%–80%`), or
- Providing tactile, calm meta-progression screens (`Shelter`, `Heroes`, `Map`) that float over the live 3D scene instead of replacing it with opaque walls.

### Responsive Breakpoints & Container Rules

| Tier | Width Range | Layout Behavior | Max Content Width |
| :--- | :--- | :--- | :--- |
| **Compact Phone** | `< 420px` | Single-column lists, 2-col building grid, compact `49×49px` skill keys, `#wall-status` min-width `142px`, tight `10px–12px` gutters | `100%` |
| **Portrait Reference** | `390px × 844px` | Primary design target; floating `#bottom-nav` capsule inset `10px` left/right + `--safe-bot`; `56×56px` skill keys | `100%` |
| **Large Phone / Phablet** | `421px – 639px` | Standard `12px–16px` gutters, comfortable KPI strip spacing, full `56×56px` skill keys | `100%` |
| **Tablet Portrait** | `640px – 1023px` | Meta sheets centered with side margins, 3-col building grid optional, `#bottom-nav` constrained to `max-width: 520px` | `640px` |
| **Desktop / Wide** | `≥ 1024px` | Centered HUD rails & meta column, mouse hover states enabled (`@media (hover: hover)`), keyboard shortcut badges visible (`A/D`, `1-3`, `P`) | `720px` (meta) / `100%` (3D) |

### Z-Index Layering Stack

```css
:root {
  --z-gl-canvas:      1;   /* Three.js 3D battlefield */
  --z-hud-canvas:    12;   /* 2D floating damage numbers / hit markers */
  --z-battle-hud:    22;   /* Wave gauge, boss bar, wall integrity, skill bar */
  --z-screen:        30;   /* Title & meta sheets (Shelter / Heroes / Map) */
  --z-bottom-nav:    35;   /* Floating liquid-glass capsule dock */
  --z-top-bar:       40;   /* Scrap, Bio-Cores, Stage pill, ?, Sound, Pause */
  --z-toast:         50;   /* Transient combat banners & stat pop notifications */
  --z-modal:         60;   /* Victory/Defeat, Pause & Onboarding porcelain modals */
  --z-loading:       80;   /* Boot progress overlay */
}
```

---

## 2. Color & Surface Foundations (Minimalism & Muji Restraint)

Inspired by **Muji restraint**, the palette avoids garish arcade neon overload in favor of **calm, tactile warm-neutral earth tones** anchored by four disciplined semantic accents. Unnecessary chrome is stripped away so sunlight, asphalt, dust, and squad silhouettes carry visual weight.

### Core Warm-Neutral Earth Palette

| Token | Hex | Role | Usage |
| :--- | :--- | :--- | :--- |
| `--parchment` | `#faf7f2` | Warm light base | Porcelain modal glass base, onboarding surface |
| `--parchment-ink` | `#fffdf9` | Crisp warm white | Primary text on dark smoky glass & HUD |
| `--parchment-muted` | `#f2eae0` | Soft sand ink | Secondary copy on dark smoky glass (`AAA`) |
| `--parchment-subtle` | `#c7bcae` | Warm taupe ink | Tertiary captions & placeholders on dark glass (`AA`) |
| `--stone-950` | `#0f0d0b` | Deep volcanic base | App background behind WebGL canvas |
| `--stone-900` | `#1c1714` | Warm stone charcoal | Smoky glass tint base, primary ink on light porcelain modals |
| `--stone-700` | `#4a3d33` | Roasted umber | Secondary body text on light porcelain modals (`AAA`) |
| `--stone-600` | `#57493d` | Clay slate | Supporting descriptions on porcelain onboarding (`AA`) |
| `--stone-500` | `#6b5b4e` | Muted stone caption | Metadata / micro labels on porcelain modals (`AA`) |
| `--slate-muted` | `#94a3b8` | Cool muted slate | Rivets, neutral dividers, Dead Highway swatch, disabled chrome |

### Semantic Tactical Accents (Restrained, High-Legibility)

| Family | Dark Glass Text Token | Light Porcelain Text Token | Metallic Fill / Gradient Anchor | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Brushed Amber** (Primary / Economy / Scrap) | `--amber-soft: #fde68a` | `--amber-ink: #92400e` | `--amber: #f5a623` (`#fef08a → #f59e0b → #ea580c`) | Primary CTAs, Scrap currency, current stage, Victory, power |
| **Moss Emerald** (Success / Squad / Health) | `--emerald-soft: #a7f3d0` | `--emerald-ink: #065f46` | `--emerald: #34d399` (`#d1fae5 → #34d399 → #059669`) | Active squad, cleared nodes, collect rewards, positive deltas |
| **Oxidized Rust** (Hazard / Boss / Defeat) | `--rust-soft: #fecaca` | `--rust-ink: #991b1b` | `--rust: #ef4444` (`#fca5a5 → #ef4444 → #991b1b`) | Boss health bar, quarantine warning, Defeat, destructive reset |
| **Bio-Core Cyan** (Premium / Tech / Cryo) | `--cyan-soft: #67e8f9` | `--cyan-ink: #0f766e` | `--cyan: #22d3ee` (`#cffafe → #22d3ee → #0891b2`) | Bio-Cores currency, Endless mode, Plasma Rail, Cryo skill |

### Five Wasteland District Swatches (Synchronized with `game3d.js`)

| District | Boss | Swatch Token | Hex | Weather / Mood |
| :--- | :--- | :--- | :--- | :--- |
| **1. Dusty Outskirts** | Subject Zero | `--zone-dust` | `#e8a25d` | Sunset dust storm (worst-case sun-flare contrast test!) |
| **2. Bio-Refinery** | Acid Goliath | `--zone-bio` | `#4ade80` | Toxic emerald spores |
| **3. Dead Highway** | Iron Juggernaut | `--zone-ash` | `#94a3b8` | Overcast ash & slate |
| **4. Red Quarantine** | Crimson Butcher | `--zone-red` | `#ef4444` | Embers & oxidized rust |
| **5. Midnight Citadel** | Overlord X | `--zone-citadel` | `#38bdf8` | Storm rain & cobalt horizon |

### Muji Restraint Rules
1. **One dominant accent per view** — Amber drives primary actions; Emerald, Cyan, and Rust appear strictly for semantic meaning (never decorative rainbows).
2. **Never stack two bright saturated cards side-by-side** — Keep 80%+ of screen area calm smoky crystal or warm porcelain; reserve glossy gradients for interactive CTAs, coin medallions, and active gauges.
3. **Earn every divider** — Prefer `8px–12px` spacing and surface tone shifts over nested boxes inside boxes.

---

## 3. Typography System (Pentagram Editorial Discipline)

Typography follows **Pentagram clarity**: crisp condensed display headlines paired with restrained, legible geometric sans body copy and tabular monospace metadata. Fonts rely exclusively on **zero-download system stacks** so Android WebView renders instantaneously offline with zero FOUT or layout shift.

### Font Families

```css
:root {
  --font-disp: 'Roboto Condensed', 'Arial Narrow', Impact, system-ui, sans-serif;
  --font-ui:   'Roboto', 'Segoe UI', system-ui, -apple-system, sans-serif;
  --font-mono: ui-monospace, 'Roboto Mono', 'SFMono-Regular', Menlo, monospace;
}
```

### Editorial Type Scale

| Role | Token | Size (`clamp` where fluid) | Weight | Line Height | Letter Spacing | Case & Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Display XL** | `--type-display-xl` | `clamp(44px, 11vw, 62px)` | `900` | `0.92` | `-0.02em` | Title logo only; tight optical tracking |
| **Display LG** | `--type-display-lg` | `clamp(30px, 7.5vw, 38px)` | `900` | `1.00` | `0.02em` | Modal titles (`Victory`, `Defeat`, `Paused`) |
| **Title** | `--type-title` | `22px` | `900` | `1.12` | `0.04em` | Screen headers (`Shelter Base`, `Hero Squad`) |
| **Heading** | `--type-heading` | `14.5px` | `800` | `1.25` | `-0.01em` | Card titles, Hero names, Onboarding step titles |
| **Body** | `--type-body` | `13px` | `600` | `1.45` | `0.00em` | Modal body, onboarding steps, descriptions |
| **Label** | `--type-label` | `11px` | `800` | `1.20` | `0.04em` | Stats, buttons, KPI values, action affordances |
| **Micro / Eyebrow** | `--type-micro` | `9.5px–10px` | `900` | `1.15` | `0.14em` | **UPPERCASE** eyebrows, role tags, nav labels |
| **Mono / Shortcut** | `--type-mono` | `10px` | `800` | `1.00` | `0.04em` | Keycaps (`A/D`, `1-3`, `P`), version/save codes |

### Numeric & Contrast Hierarchy Rules
- **Always enforce `font-variant-numeric: tabular-nums`** on Scrap, Bio-Cores, Power, Scrap/min, wave percentage, Wall HP, damage combos, timers, and upgrade costs so numbers never jitter horizontally during rapid updates.
- **No text below `9px`**. The minimum readable glyph on a `390×844` Android device is `9.5px` uppercase (`0.14em` tracking) for micro badges; `11px` for body/stat details.
- **Shadow Restraint:** Dark smoky glass uses *subtle* anchor shadow `0 1px 3px rgba(0,0,0,0.62)` as polish only — **never** rely on `text-shadow` to rescue unreadable contrast. Light porcelain modals use *zero* dark text-shadow (at most a crisp `0 1px 0 rgba(255,255,255,0.65)` letterpress highlight).

---

## 4. Spacing, Borders, Radii & Precision Grid (Linear)

Inspired by **Linear UI precision**, every layout rhythm locks to a strict **4px base grid**, `1px` crisp hairlines, disciplined corner nesting, and unambiguous state dots.

### Spacing Scale

| Token | Value | Primary Application |
| :--- | :--- | :--- |
| `--space-1` | `4px` | Inline icon-to-text gap, chip row tight gap, progress inner track padding |
| `--space-2` | `8px` | Top-bar group gap, compact card element gap, KPI strip column gap |
| `--space-3` | `12px` | Screen edge gutters, card grid gap, stacked list gap |
| `--space-4` | `16px` | Standard modal inner gutter, section divider spacing, header bottom gap |
| `--space-5` | `20px` | Modal viewport padding, hero stack vertical spacing |
| `--space-6` | `24px` | Feature block padding, onboarding card internal breathing room |
| `--space-8` | `32px` | Major vertical separation on Title screen & desktop containers |

### Nested Radius Formula (`outer = inner + padding`)
- Pill / Capsule / Chip / Meter Track: `--radius-pill: 999px`
- Porcelain Modal & Onboarding Shell: `--radius-modal: 30px`
- Floating Bottom Dock Capsule: `--radius-dock: 25px`
- Cards (`b-card`, `h-card`, `zone-card`, `depot-card`): `--radius-card: 22px`
- Primary CTA & Dock Active Pill: `--radius-btn: 18px` (`dock: 19px`)
- Stage Node & Mini Button & Icon Cushion: `--radius-sm: 13px–14px`
- Keycap Shortcut Badge: `--radius-key: 5px`

### Hairline Borders, Status Dots & Keyboard Shortcut Badges

```css
/* 1px crisp hairline rules (Linear precision) */
--hairline-dark:  1px solid rgba(255, 255, 255, 0.16);
--hairline-glass: 1px solid rgba(255, 255, 255, 0.34);
--hairline-light: 1px solid rgba(28, 23, 20, 0.12);

/* Consistent 8px semantic status dot */
.status-dot {
  width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.72);
  box-shadow: 0 0 8px currentColor;
}
.status-dot.ready   { color: #34d399; background: #34d399; }
.status-dot.alert   { color: #ef4444; background: #ef4444; }
.status-dot.current { color: #f5a623; background: #f5a623; }
.status-dot.locked  { color: #94a3b8; background: #64748b; box-shadow: none; }

/* Crisp keyboard shortcut keycap (hidden on coarse touch-only viewports) */
.kbd {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 18px; height: 17px; padding: 0 5px;
  border-radius: var(--radius-key);
  font-family: var(--font-mono); font-size: 9.5px; font-weight: 800;
  color: #fffdf9;
  background: rgba(28, 23, 20, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.38);
  box-shadow: 0 1.5px 0 rgba(0, 0, 0, 0.55);
}
@media (hover: none) and (pointer: coarse) {
  .kbd.desktop-only { display: none; }
}
```

Usage across the app: `A/D` (steer squad), `1` `2` `3` (trigger hero skills), `P` (pause/resume).

---

## 5. Material Stack — Hybrid Glass + Tactile System

The signature look of **Last Human: Final Stand 3D** fuses **five complementary material disciplines** so UI never looks flat, sterile, or muddy against dynamic 3D lighting.

### 5.1 Expo Glass / Apple Liquid Glass

Liquid Glass surfaces simulate curved optical slabs floating in front of the live 3D scene:
1. **Multi-layer `backdrop-filter`** combining Gaussian blur and chroma boost (`blur(18px–28px) saturate(170%–200%)`).
2. **Continuous translucent refraction borders** — top/left edges catch warm skylight (`rgba(255,255,255,0.68)`), bottom/right edges settle softer so light appears to bend across a beveled rim.
3. **Subtle specular corner sheen** via a `::before` pseudo-element (`radial-gradient(ellipse at 22% 0%, rgba(255,255,255,0.34), transparent 52%)`). Always `pointer-events: none`.
4. **Floating dock continuity** — `#bottom-nav` sits *above* the continuous scrolling `.meta-screen` (`padding-bottom: calc(96px + var(--safe-bot))`), so scrolled cards visibly refract beneath the floating high-saturation glass capsule.

### 5.2 Bespoke Glass Recipes (Context-Tailored)

Never reuse one generic blur slab everywhere. Apply the exact glass recipe matched to its lighting context and contrast requirement:

| Recipe Class | Purpose | Opacity / Tint Base | Backdrop Filter | Border | Ink Family |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`.glass-hud`** | Battle pills, wave bar, wall console, drag hint, banner toast | **Dark smoky** `rgba(28, 23, 20, 0.68–0.78)` | `blur(16px) saturate(175%)` | `1px solid rgba(255,255,255,0.46)` | Light ink (`#fffdf9`) |
| **`.glass-sheet`** | Full-height meta backdrops (`#screen-shelter`, `#screen-heroes`, `#screen-map`) | **Continuous smoky veil** `rgba(24, 19, 16, 0.66 → 0.54 → 0.70)` | `blur(22px) saturate(165%)` | None (edge-to-edge) | Light ink (`#fffdf9`) |
| **`.glass-card`** | Building cards, hero cards, zone cards, credits, KPI tiles | **Smoky crystal slab** `rgba(28, 23, 20, 0.68)` + soft specular rim | `blur(18px) saturate(180%)` | `1.5px solid rgba(255,255,255,0.38)` | Light ink (`#fffdf9`) |
| **`.glass-modal`** | Victory/Defeat, Pause & 3-Step Onboarding | **Luminous porcelain frosted glass** `rgba(250, 247, 242, 0.86–0.92)` | `blur(28px) saturate(190%)` | `1.5px solid rgba(255,255,255,0.86)` | **DARK INK ONLY** (`#1c1714`) |
| **`.glass-dock`** | Floating `#bottom-nav` capsule over scrolling sheet | **High-saturation smoky capsule** `rgba(20, 16, 13, 0.76)` | `blur(28px) saturate(210%)` | `1.5px solid rgba(255,255,255,0.62)` | Light ink (`#fffdf9`) |

```css
/* Context-Tailored Bespoke Glass Recipes */
.glass-hud {
  background: linear-gradient(160deg, rgba(46, 36, 29, 0.70) 0%, rgba(28, 23, 20, 0.68) 60%, rgba(18, 14, 11, 0.76) 100%);
  backdrop-filter: blur(16px) saturate(175%);
  -webkit-backdrop-filter: blur(16px) saturate(175%);
  border: 1px solid rgba(255, 255, 255, 0.46);
  color: var(--parchment-ink);
}

.glass-sheet {
  background: linear-gradient(180deg, rgba(24, 19, 16, 0.66) 0%, rgba(24, 19, 16, 0.54) 38%, rgba(18, 13, 10, 0.70) 100%);
  backdrop-filter: blur(22px) saturate(165%);
  -webkit-backdrop-filter: blur(22px) saturate(165%);
}

.glass-card {
  position: relative;
  overflow: hidden;
  background: linear-gradient(155deg, rgba(58, 46, 38, 0.62) 0%, rgba(28, 23, 20, 0.68) 58%, rgba(22, 17, 14, 0.74) 100%);
  backdrop-filter: blur(18px) saturate(180%);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  border: 1.5px solid rgba(255, 255, 255, 0.38);
  box-shadow: var(--clay-card);
  color: var(--parchment-ink);
}
.glass-card::before {
  content: "";
  position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse at 18% 0%, rgba(255, 255, 255, 0.22), transparent 52%);
}

.glass-modal {
  position: relative;
  overflow: hidden;
  background:
    var(--rivets),
    linear-gradient(155deg, rgba(255, 253, 249, 0.90) 0%, rgba(250, 247, 242, 0.84) 55%, rgba(246, 239, 230, 0.88) 100%);
  backdrop-filter: blur(28px) saturate(190%);
  -webkit-backdrop-filter: blur(28px) saturate(190%);
  border: 1.5px solid rgba(255, 255, 255, 0.86);
  box-shadow: var(--clay-modal);
  color: var(--stone-900);
}
.glass-modal::before {
  content: "";
  position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(ellipse at 22% 0%, rgba(255, 255, 255, 0.72), transparent 52%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.26) 0%, transparent 45%, rgba(255, 255, 255, 0.10) 100%);
}

.glass-dock {
  background: linear-gradient(170deg, rgba(44, 34, 27, 0.74) 0%, rgba(20, 16, 13, 0.78) 60%, rgba(14, 10, 8, 0.84) 100%);
  backdrop-filter: blur(28px) saturate(210%);
  -webkit-backdrop-filter: blur(28px) saturate(210%);
  border: 1.5px solid rgba(255, 255, 255, 0.62);
  box-shadow: var(--clay-modal);
}
```

> **Opacity Safety Rule:** Never drop smoky glass dark tint below `0.66` alpha when floating over the bright sunset horizon (`#f4a259` / `#ffe4a8`). Old low-alpha values (`0.24`) wash out to `#c9b283` and fail WCAG at `2.03:1`.

### 5.3 Claymorphism (Plump Dual-Shadow Pillow System)

Four calibrated shadow tokens combine **soft outer elevation** with **upper inner highlight + lower inner bounce** so panels feel soft, molded, and thumb-friendly rather than razor-sharp wireframe boxes:

- `--clay-card` — Standard slab (`b-card`, `h-card`, `zone-card`, `depot-card`, `#wall-status`)
- `--clay-pill` — Compact raised lozenge (resource pills, search input, eyebrow badge, toast, reward boxes)
- `--clay-modal` — Deep buoyant elevation (`#modal-backdrop .modal-card`, `#onboarding-card`, `#bottom-nav`)
- `--clay-cushion` — Plump 3D rounded icon cushion (`.b-icon`, onboarding icon medallion, hero avatar bezel)

### 5.4 Glassmorphism (Layered Luminous Hairlines)
All translucent slabs receive dual hairline cues:
1. A crisp outer `1px–1.5px` semi-opaque white rim (`--glass-border` / `--glass-border-strong`).
2. An internal top specular edge via `inset 0 2px–3px rgba(255,255,255,0.34–0.78)` so stacked cards maintain separation even when scrolled directly over matching terrain colors.

### 5.5 Skeuomorphism (Tactile Hardware Details)

1. **Smooth Circular Domed Steel Rivets (`--rivets`, `circle 4.5px`)**  
   Four corner fasteners inset `14px` from every edge of flagship crates (`depot-card`) and porcelain modals (`.modal-card`). Rendered with radial gradients for metallic specular dome highlight and subtle bezel occlusion. Keep rivets strictly to hero crates/modals — never clutter dense grids.
2. **Metallic Coin & Bio-Core Medallions (`.res-dot`)**  
   `17×17px` circular raised discs with bright top-left specular point (`34% 28%`), `1.5px` rim highlight, inner shadow ring, and drop shadow:
   - Scrap coin: `#fef9c3 → #fbbf24 → #b45309`
   - Bio-Core gem: `#ecfeff → #22d3ee → #0e7490`
3. **Recessed Beveled Meter Gauges + Glossy Lens + Diagonal Hazard Stripes**  
   `.progress-track`, `.boss-track`, `.wall-track`, and `.load-bar` share a sunken inner trough (`inset 0 3px 6px rgba(0,0,0,0.55)`), a top `42%`-height glossy lens strip (`::after`), and diagonal `repeating-linear-gradient(-45deg, ...)` chevrons inside active fills.
4. **Tactile 3D Extruded Push-Buttons (`translateY` Press Travel)**  
   Physical lipped bottom shadow acts as button travel height:
   - Primary / Skill Key: `6px` extruded lip (`box-shadow: 0 6px 0 #9a3412`), compresses `translateY(4px)` to `0 2px 0` on `:active`.
   - Secondary / Mini: `4px–5px` extruded lip, compresses `translateY(3px)` to `0 1px–2px 0` on `:active`.
   - Stage Node: `3.5px` extruded lip, compresses `translateY(2px)` on `:active`.

---

## 6. Master `:root` Design Token Reference

Drop-in consolidated token block for `web/public/index.html`:

```css
:root {
  /* ─── Core Warm-Neutral Earth Palette (Muji) ─── */
  --bg-deep:            #0f0d0b;
  --parchment:          #faf7f2;
  --parchment-ink:      #fffdf9;
  --parchment-muted:    #f2eae0;
  --parchment-subtle:   #c7bcae;
  --stone-900:          #1c1714;
  --stone-700:          #4a3d33;
  --stone-600:          #57493d;
  --stone-500:          #6b5b4e;
  --slate-muted:        #94a3b8;

  /* ─── Semantic Accents ─── */
  --amber:              #f5a623;
  --amber-soft:         #fde68a;
  --amber-ink:          #92400e;
  --amber-lip:          #9a3412;

  --emerald:            #34d399;
  --emerald-soft:       #a7f3d0;
  --emerald-ink:        #065f46;
  --emerald-lip:        #065f46;

  --rust:               #ef4444;
  --rust-soft:          #fecaca;
  --rust-ink:           #991b1b;

  --cyan:               #22d3ee;
  --cyan-soft:          #67e8f9;
  --cyan-ink:           #0f766e;
  --cyan-lip:           #155e75;

  /* ─── District Swatches ─── */
  --zone-dust:          #e8a25d;
  --zone-bio:           #4ade80;
  --zone-ash:           #94a3b8;
  --zone-red:           #ef4444;
  --zone-citadel:       #38bdf8;

  /* ─── Bespoke Liquid Glass Blur & Rim Tokens ─── */
  --glass-blur-hud:     blur(16px) saturate(175%);
  --glass-blur:         blur(18px) saturate(180%);
  --glass-blur-sheet:   blur(22px) saturate(165%);
  --glass-blur-heavy:   blur(28px) saturate(210%);
  --glass-border:       rgba(255, 255, 255, 0.38);
  --glass-border-strong:rgba(255, 255, 255, 0.62);
  --glass-border-modal: rgba(255, 255, 255, 0.86);

  /* ─── Claymorphism Dual Shadow Tokens ─── */
  --clay-card:
    0 12px 24px rgba(0, 0, 0, 0.28),
    0 3px 6px rgba(0, 0, 0, 0.18),
    inset 0 2.5px 5px rgba(255, 255, 255, 0.32),
    inset 0 -5px 9px rgba(0, 0, 0, 0.26);
  --clay-pill:
    0 8px 16px rgba(0, 0, 0, 0.24),
    inset 0 2.5px 4px rgba(255, 255, 255, 0.44),
    inset 0 -3px 6px rgba(0, 0, 0, 0.22);
  --clay-modal:
    0 28px 66px rgba(0, 0, 0, 0.38),
    0 8px 18px rgba(0, 0, 0, 0.20),
    inset 0 4px 12px rgba(255, 255, 255, 0.82),
    inset 0 -7px 14px rgba(48, 30, 18, 0.18);
  --clay-cushion:
    0 8px 16px rgba(0, 0, 0, 0.26),
    inset 0 3px 6px rgba(255, 255, 255, 0.68),
    inset 0 -4px 7px rgba(146, 64, 14, 0.28);

  /* ─── Skeuomorphic Domed Steel Corner Rivets (circle 4.5px) ─── */
  --rivets:
    radial-gradient(circle 4.5px at 14px 14px, #f9fafb 0%, #cbd5e1 42%, #64748b 78%, rgba(30,41,59,0.65) 95%, transparent 100%),
    radial-gradient(circle 4.5px at calc(100% - 14px) 14px, #f9fafb 0%, #cbd5e1 42%, #64748b 78%, rgba(30,41,59,0.65) 95%, transparent 100%),
    radial-gradient(circle 4.5px at 14px calc(100% - 14px), #f9fafb 0%, #cbd5e1 42%, #64748b 78%, rgba(30,41,59,0.65) 95%, transparent 100%),
    radial-gradient(circle 4.5px at calc(100% - 14px) calc(100% - 14px), #f9fafb 0%, #cbd5e1 42%, #64748b 78%, rgba(30,41,59,0.65) 95%, transparent 100%);

  /* ─── Typography (Pentagram) ─── */
  --font-disp:          'Roboto Condensed', 'Arial Narrow', Impact, system-ui, sans-serif;
  --font-ui:            'Roboto', 'Segoe UI', system-ui, -apple-system, sans-serif;
  --font-mono:          ui-monospace, 'Roboto Mono', 'SFMono-Regular', Menlo, monospace;

  /* ─── Spacing & Radii (Linear) ─── */
  --space-1:            4px;
  --space-2:            8px;
  --space-3:            12px;
  --space-4:            16px;
  --space-5:            20px;
  --space-6:            24px;
  --space-8:            32px;

  --radius-key:         5px;
  --radius-sm:          14px;
  --radius-btn:         18px;
  --radius-card:        22px;
  --radius-dock:        25px;
  --radius-modal:       30px;
  --radius-pill:        999px;

  /* ─── Motion & Springs (Apple / Framer) ─── */
  --ease-apple:         cubic-bezier(0.22, 1, 0.36, 1);
  --spring-snappy:      cubic-bezier(0.34, 1.38, 0.64, 1);
  --spring-bouncy:      cubic-bezier(0.24, 1.56, 0.56, 1);
  --dur-press:          90ms;
  --dur-fast:           180ms;
  --dur-mid:            280ms;
  --dur-slow:           420ms;

  /* ─── Safe Areas & Layering ─── */
  --safe-top:           env(safe-area-inset-top, 0px);
  --safe-bot:           env(safe-area-inset-bottom, 0px);
  --z-gl-canvas:        1;
  --z-hud-canvas:       12;
  --z-battle-hud:       22;
  --z-screen:           30;
  --z-bottom-nav:       35;
  --z-top-bar:          40;
  --z-toast:            50;
  --z-modal:            60;
  --z-loading:          80;
}
```

---

## 7. Domain-Specific Component Benchmarks & Recipes

### 7.1 Title / Landing Screen (Stripe)

The `#screen-title` opening screen borrows **Stripe's crisp editorial hero stack**: generous open center framing the live 3D highway squad, a soft luminous/dark balanced top scrim for guaranteed legibility over sun flare, one disciplined value proposition, compact proof pills, and a high-contrast primary + secondary CTA pair.

#### Structure
1. **Top Scrim + Eyebrow Badge** — `☣ 3D Infected Zone` inside a compact dark-tinted amber/rust glass pill (`backdrop-filter: var(--glass-blur-hud)`).
2. **Display Logo + Subtitle** — `LAST HUMAN` (`--type-display-xl`, tight `-0.02em` tracking) above `FINAL STAND 3D` (`--type-micro` / condensed sub, `0.24em` tracking).
3. **1-Line Value Proposition** — Crisp concise line beneath the subtitle (`Hold the highway. Multiply your squad. Reclaim the wasteland.`), capped at `max-width: 290px`.
4. **Compact Feature Proof Pills** — Horizontal pill row: `3D Rigs` · `6 Weapons` · `5 Districts`.
5. **CTA Pair (`max-width: 280px`)** — Primary amber extruded push-button (`Deploy Now`) + Secondary smoky glass button (`Enter Shelter`).
6. **Subtle Credits Line** — Quiet `9.5px` line at bottom safe-area edge.

```css
#screen-title {
  display: flex; flex-direction: column;
  justify-content: space-between; align-items: center;
  padding: calc(54px + var(--safe-top)) var(--space-5) calc(24px + var(--safe-bot));
  /* Dual scrim keeps upper typography AAA over #ffe4a8 sun flare while center stays clear */
  background: linear-gradient(
    180deg,
    rgba(16, 11, 8, 0.72) 0%,
    rgba(16, 11, 8, 0.34) 28%,
    rgba(16, 11, 8, 0.00) 54%,
    rgba(16, 11, 8, 0.52) 82%,
    rgba(16, 11, 8, 0.78) 100%
  );
}
.hero-value-prop {
  max-width: 290px; margin-top: var(--space-2);
  font-size: 13px; font-weight: 600; line-height: 1.4;
  color: var(--parchment-muted);
}
.proof-row {
  display: flex; align-items: center; justify-content: center;
  flex-wrap: wrap; gap: 6px; margin-top: var(--space-3);
}
.proof-pill {
  padding: 4px 10px; border-radius: var(--radius-pill);
  background: rgba(28, 23, 20, 0.68);
  backdrop-filter: var(--glass-blur-hud);
  border: 1px solid rgba(255, 255, 255, 0.36);
  color: var(--parchment-ink);
  font-size: 10px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase;
}
```

---

### 7.2 Shelter Dashboard (Notion)

`#screen-shelter` organizes base progression with **Notion's calm modular scannability**: a glanceable 4-cell KPI strip at the top, a riveted Supply Drop callout block with hazard stripe accent, hairline section dividers, quick-filter chips, and crisp 2-column building cards displaying unambiguous property tags (`Level`, `Current Output`, `Next Upgrade`, `Cost`).

#### Modular Anatomy
1. **Sheet Header** — `Shelter Base`, 1-line subtitle, and compact `PWR` badge (`tabular-nums`).
2. **Modular 4-Cell KPI Strip** (`.kpi-strip`):
   - `Power` (`PWR`, amber accent)
   - `Scrap/min` (Scavenger Depot rate, amber accent)
   - `Start Squad` (Base troops + Barracks, emerald accent)
   - `Cleared` (`X / 15` stages, cyan accent)
3. **Supply Drop Callout Block** (`.depot-card`) — Riveted (`--rivets`) hazard-striped crate with title, ready Scrap readout (`+0 Scrap ready`), and Emerald `Collect` button.
4. **Hairline Section Divider** (`.section-divider`) — Uppercase label (`Outpost Facilities`) + `1px solid rgba(255,255,255,0.16)` rule stretching right.
5. **Search + Quick Filter Chips** — See Section 7.4 (`All`, `Economy`, `Combat`, `Squad`).
6. **2-Column Building Cards** (`.building-grid`):
   - Plump `--clay-cushion` icon medallion (`.b-icon`) + `LVL` pill tag
   - Building Name (13.5px bold)
   - Current stat tag (`.b-stat`, `--emerald-soft`)
   - Next level delta (`.b-next`, `--parchment-muted`)
   - Extruded upgrade CTA showing exact Scrap cost or `MAXED` state

```css
.kpi-strip {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2);
  margin-bottom: var(--space-3);
}
.kpi-tile {
  padding: 9px 8px; border-radius: 16px;
  background: rgba(28, 23, 20, 0.68);
  backdrop-filter: var(--glass-blur);
  border: 1px solid rgba(255, 255, 255, 0.28);
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.22);
  display: flex; flex-direction: column; gap: 2px; text-align: center;
}
.kpi-tile .kpi-val {
  font-size: 14px; font-weight: 900; font-variant-numeric: tabular-nums;
  color: var(--parchment-ink); line-height: 1.1;
}
.kpi-tile .kpi-lbl {
  font-size: 9px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
  color: var(--parchment-subtle);
}
.section-divider {
  display: flex; align-items: center; gap: 10px;
  margin: var(--space-4) 0 var(--space-2);
  font-size: 10px; font-weight: 900; letter-spacing: 0.14em; text-transform: uppercase;
  color: var(--parchment-subtle);
}
.section-divider::after {
  content: ""; flex: 1; height: 1px; background: rgba(255, 255, 255, 0.16);
}
```

*(On widths `< 360px`, `.kpi-strip` wraps cleanly to `grid-template-columns: repeat(2, 1fr)` so labels never truncate.)*

---

### 7.3 Navigation & Action State Grammar (Aesop + Shopify)

Borrowed from **Aesop's calm spatial signposting** and **Shopify's unmistakable commerce affordances**, navigation labels are always single clear words and every actionable control maps to exactly one visual state.

#### Floating Capsule Navigation (`#bottom-nav`)
- **4 fixed destinations:** `Shelter · Heroes · Map · Deploy`
- First 3 tabs share a single sliding glass active-tab pill indicator (`.nav-indicator`, see Section 7.6).
- `Deploy` is permanently anchored right as a distinct amber 3D extruded launch key so the core combat loop is always one thumb tap away.
- Notification dot (`.nav-dot`) appears strictly when the player can *afford* an upgrade/recruit or has ready Supply Drop Scrap.

#### Unambiguous Action State Matrix

| State | Visual Treatment | Label Pattern | Interaction |
| :--- | :--- | :--- | :--- |
| **Enabled (Affordable)** | Solid extruded Amber/Cyan/Emerald button with crisp dark ink (`≥ 7.7:1`) | `Upgrade · 120` / `Recruit · 20` / `Collect` | Active click, `translateY` press + glint sweep |
| **Insufficient Funds** | Flat frosted slate (`rgba(255,255,255,0.14)`), muted text (`#d6cec4`, `5.75:1`), no drop lip | `120 Scrap` (still shows exact cost!) | `disabled`, `cursor: not-allowed` |
| **Maxed** | Calm emerald-tinted flat badge with hairline border, no lip | `✓ Maxed` | Non-interactive terminal state |
| **Locked** | Dark stone recessed tile (`rgba(18,14,11,0.72)`), muted slate dot + lock glyph | `🔒 Clear 1-2` (states unlock rule) | `disabled` |
| **Equipped / Deployed** | Emerald hairline border (`rgba(167,243,208,0.82)`), soft emerald tint card wash, check badge | `✓ Deployed` / `Remove` | Toggles squad slot cleanly |

---

### 7.4 Search & Filter Chip Architecture (Airbnb)

Meta lists (`Shelter`, `Heroes`, `Map`) stay calm and scannable with a **compact pill search bar** + **horizontally scrollable filter chip row** enhanced by smooth edge fade masks using registered CSS `@property` custom properties and scroll-driven animation.

#### Filter Taxonomy per Screen

| Screen | Search Placeholder | Filter Chips |
| :--- | :--- | :--- |
| **Shelter** | `Search facilities…` | `All` · `Economy` (`hq`, `depot`) · `Combat` (`lab`, `wall`) · `Squad` (`barracks`, `medbay`) |
| **Heroes** | `Search heroes or skills…` | `All` · `Captain` · `Gunner` · `Cryo` · `Medic` · `Squad` (currently deployed) |
| **Map** | `Search districts or bosses…` | `All` · `Current` · `Cleared` · `Locked` |

#### Pill Search Input Recipe

```css
.search-pill {
  position: relative;
  display: flex; align-items: center; gap: var(--space-2);
  height: 38px; padding: 0 10px 0 13px;
  border-radius: var(--radius-pill);
  background: rgba(28, 23, 20, 0.72);
  backdrop-filter: var(--glass-blur-hud);
  border: 1px solid rgba(255, 255, 255, 0.34);
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.35);
  margin-bottom: var(--space-2);
  transition: border-color var(--dur-fast) var(--ease-apple);
}
.search-pill:focus-within { border-color: var(--amber-soft); }
.search-pill input {
  flex: 1; min-width: 0; border: 0; outline: 0; background: transparent;
  color: var(--parchment-ink); font-family: var(--font-ui);
  font-size: 13px; font-weight: 600;
  user-select: text; -webkit-user-select: text; /* Override global game lock */
}
.search-pill input::placeholder { color: var(--parchment-subtle); }
.search-clear {
  width: 24px; height: 24px; border-radius: 50%; border: 0;
  background: rgba(255, 255, 255, 0.18); color: var(--parchment-ink);
  font-size: 14px; line-height: 1; display: grid; place-items: center;
  cursor: pointer; opacity: 0; pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease-apple), transform var(--dur-fast) var(--spring-snappy);
}
.search-pill.has-value .search-clear { opacity: 1; pointer-events: auto; }
```

#### Scrollable Chip Row with Edge Fade Masks (`@property` + Scroll-Driven Animation)

```css
@property --fade-start {
  syntax: '<length>';
  inherits: false;
  initial-value: 0px;
}
@property --fade-end {
  syntax: '<length>';
  inherits: false;
  initial-value: 28px;
}

.chip-row {
  display: flex; align-items: center; gap: 6px;
  overflow-x: auto; overflow-y: hidden;
  padding: 2px 2px var(--space-2);
  margin-bottom: var(--space-2);
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  /* Progressive edge fade mask */
  -webkit-mask-image: linear-gradient(
    to right,
    transparent 0,
    #000 var(--fade-start),
    #000 calc(100% - var(--fade-end)),
    transparent 100%
  );
  mask-image: linear-gradient(
    to right,
    transparent 0,
    #000 var(--fade-start),
    #000 calc(100% - var(--fade-end)),
    transparent 100%
  );
}
.chip-row::-webkit-scrollbar { display: none; }

@supports (animation-timeline: scroll()) {
  @keyframes chip-edge-fade {
    0%   { --fade-start: 0px;  --fade-end: 28px; }
    12%  { --fade-start: 28px; --fade-end: 28px; }
    88%  { --fade-start: 28px; --fade-end: 28px; }
    100% { --fade-start: 28px; --fade-end: 0px;  }
  }
  .chip-row {
    animation: chip-edge-fade linear both;
    animation-timeline: scroll(self inline);
  }
}

.filter-chip {
  flex: 0 0 auto; white-space: nowrap;
  padding: 6px 13px; border-radius: var(--radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(28, 23, 20, 0.68);
  color: var(--parchment-muted);
  font-size: 11px; font-weight: 800; letter-spacing: 0.03em;
  cursor: pointer;
  transition: transform var(--dur-press) var(--spring-snappy),
              background var(--dur-fast) var(--ease-apple),
              color var(--dur-fast) var(--ease-apple);
}
.filter-chip.active {
  background: linear-gradient(180deg, #fef08a 0%, #f5a623 100%);
  border-color: rgba(255, 248, 208, 0.85);
  color: #2c1403;
  box-shadow: 0 2px 0 #9a3412, 0 4px 10px rgba(245, 166, 35, 0.28);
}
.filter-chip:active { transform: scale(0.95); }
```

*(Fallback for WebView engines without `animation-timeline: scroll()`: toggle `.at-start` / `.at-end` via a tiny `scroll` listener setting `--fade-start` / `--fade-end` directly.)*

---

### 7.5 Interactive 3-Step Onboarding (Duolingo)

Modeled after **Duolingo's friendly, tactile momentum**, first-time players receive a compact, playful 3-step walkthrough inside a **luminous porcelain modal** (`.glass-modal`) — always skippable and replayable anytime via the top-bar **`?` button** (`#btn-help`).

#### Step Blueprint

| Step | Title | 3D-Clay Icon Medallion | Concise Copy (≤ 2 lines) | Interactive Cue |
| :--- | :--- | :--- | :--- | :--- |
| **1 of 3** | **Steer & Multiply** | `🛡️` (Amber clay cushion) | Drag across the highway (or use `A`/`D`) to dodge hazards and pass through `+` / `×` multiplier gates. | Bouncy horizontal steer wobble animation |
| **2 of 3** | **Weapons & Strikes** | `💥` (Rust/Amber cushion) | Smash crates to swap between 6 weapons. When hero gauges glow, tap keys `1`–`3` to unleash Strikes. | Glowing pulsing skill key demo |
| **3 of 3** | **Shelter & Heroes** | `🏰` (Emerald cushion) | Spend Scrap on Shelter upgrades and Bio-Cores to deploy Vance, Marcus, Elena & Sera for deeper runs. | Mini progress bar & icon hop |

#### Controls & Progress Dots
- **Top row:** Progress dots (active dot elongates into `22×7px` amber capsule) + quiet text `Skip` button (`#57493d` on porcelain).
- **Center:** `76×76px` bouncy 3D-clay icon medallion (`--clay-cushion`) + heading (`#1c1714`) + crisp 2-line description (`#4a3d33`).
- **Footer row:** `Back` porcelain secondary button (hidden on Step 1) + extruded amber `Next` button (`Let's Go!` on Step 3).

```css
.onboard-medallion {
  width: 76px; height: 76px; margin: 0 auto var(--space-4);
  border-radius: 24px; display: grid; place-items: center; font-size: 36px;
  background: linear-gradient(145deg, #fef08a 0%, #fbbf24 48%, #ea580c 100%);
  border: 2px solid rgba(255, 255, 255, 0.88);
  box-shadow: var(--clay-cushion);
  animation: medallionBounce 0.55s var(--spring-bouncy);
}
.onboard-dots { display: flex; justify-content: center; gap: 7px; margin-bottom: var(--space-4); }
.onboard-dot {
  width: 7px; height: 7px; border-radius: var(--radius-pill);
  background: rgba(28, 23, 20, 0.22);
  transition: width var(--dur-mid) var(--spring-snappy), background var(--dur-fast) ease;
}
.onboard-dot.active { width: 22px; background: var(--amber-ink); }
@keyframes medallionBounce {
  0%   { transform: scale(0.6) translateY(10px); opacity: 0; }
  100% { transform: scale(1) translateY(0); opacity: 1; }
}
```

---

### 7.6 Micro-Interactions & Tactile Feedback (Framer)

Inspired by **Framer's spring-driven responsiveness**, micro-interactions remain brief (`90ms–420ms`), GPU-composited (`transform`, `opacity` only), and physically informative.

1. **Sliding Active-Tab Pill Indicator inside `#bottom-nav`**  
   Instead of abruptly switching background color, a shared `.nav-indicator` pill glides between tabs `0` (`Shelter`), `1` (`Heroes`), and `2` (`Map`) via `transform: translateX(calc(var(--active-idx, 0) * (100% + 6px)))` with `--spring-snappy`.
2. **Primary Button Glint Sheen Sweep**  
   A diagonal `25°` specular light stripe travels across `.btn-primary` on hover or idle pulse every `4.5s` without distracting from combat.
3. **Animated Numeric Stat Pops (Upgrade / Collect)**  
   When Scrap, Bio-Cores, or Power updates, apply `.stat-pop` (`scale(1.18) → 1`) with `--spring-bouncy` plus an optional subtle `+N` floating chip inside the resource pill.
4. **Card Tactile Lift & Press**  
   On pointer-capable desktops (`@media (hover: hover)`), interactive cards lift `-2px` on hover; on touch & click, cards compress gently (`scale(0.985)`) with crisp rebound.

```css
/* 1. Sliding Active-Tab Pill inside #bottom-nav (3 meta slots + Deploy key) */
#bottom-nav { position: relative; }
.nav-indicator {
  position: absolute; top: 6px; bottom: 6px; left: 6px;
  width: calc((100% - 30px) / 4); /* 4 equal columns, 3×6px gaps + 12px pad */
  border-radius: 19px;
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.36), rgba(255, 250, 240, 0.14));
  border: 1px solid rgba(255, 255, 255, 0.64);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.22), inset 0 2.5px 4px rgba(255, 255, 255, 0.56);
  transform: translateX(calc(var(--active-tab-idx, 0) * (100% + 6px)));
  transition: transform var(--dur-mid) var(--spring-snappy), opacity var(--dur-fast) ease;
  pointer-events: none; z-index: 0;
}
#bottom-nav .nav-btn { position: relative; z-index: 1; }

/* 2. Glint Sheen Sweep on Primary Extruded Buttons */
.btn-primary { position: relative; overflow: hidden; }
.btn-primary::after {
  content: "";
  position: absolute; top: -15%; bottom: -15%; left: -45%; width: 32%;
  transform: skewX(-24deg);
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.58), transparent);
  pointer-events: none;
  animation: btnGlint 4.6s var(--ease-apple) infinite;
}
@keyframes btnGlint {
  0%, 72% { transform: translateX(0) skewX(-24deg); opacity: 0; }
  76%     { opacity: 1; }
  100%    { transform: translateX(520%) skewX(-24deg); opacity: 0; }
}

/* 3. Numeric Stat Pop on Upgrade / Collect */
.stat-pop { animation: statPop 340ms var(--spring-bouncy); }
@keyframes statPop {
  0%   { transform: scale(1); }
  40%  { transform: scale(1.2); color: #fef08a; }
  100% { transform: scale(1); }
}

/* 4. Subtle Card Lift & Press */
@media (hover: hover) {
  .b-card:hover, .h-card:hover, .zone-card:hover {
    transform: translateY(-2px);
    transition: transform var(--dur-fast) var(--spring-snappy);
  }
}
.b-card:active, .h-card:active, .zone-card:active {
  transform: scale(0.985);
}
```

---

### 7.7 Battle HUD, Gauges & Shortcut Badges (Linear + Skeuomorphism)

- **Top Resource Bar (`#top-bar`)**: Scrap coin pill, Bio-Core gem pill, Stage pill (`STG 1-1`), and tactile square buttons (`?` replay onboarding, `🔊` mute, `⏸` pause).
- **Progress Gauge (`#hud-progress-wrap`)**: Recessed beveled trough with glossy `42%` lens overlay + amber-to-rust diagonal hazard stripe fill.
- **Boss Bar (`#boss-bar-wrap`)**: Dark crimson glass pill badge (`rgba(127,29,29,0.82)` + `#fee2e2` text, `5.53:1` over flare) over thick `15px` red-striped gauge.
- **Banner Toast (`#banner-toast`)**: **CRITICAL:** Must use `.glass-hud` dark smoky surface (`rgba(28, 23, 20, 0.78)`) with `#fef08a` or `#fffdf9` text (`8.19:1`–`9.39:1` over sun flare) — *never* `--glass-bg-modal` light porcelain with pale cream text.
- **Bottom Console (`#battle-bottom`)**: `#wall-status` card (`glass-dock` + active weapon chip + recessed sky-to-emerald Wall Integrity gauge) opposite `#skill-bar` (`56×56px` extruded push-keys with `.kbd` badges `1`, `2`, `3` and rising cooldown shade).
- **Drag Hint (`#drag-hint`)**: Compact smoky glass pill above the console reading `⇄ DRAG OR USE [A] [D] TO MOVE`.

---

## 8. Motion & Animation System (Apple)

Animations feel **silky, weighted, and interruptible** — fast out of the gate with long, calm deceleration (`--ease-apple`) or crisp physical bounce (`--spring-snappy` / `--spring-bouncy`).

### Curve Library
- `--ease-apple: cubic-bezier(0.22, 1, 0.36, 1)` — Sheets, cross-fades, scrims, toast fades, scroll masks
- `--spring-snappy: cubic-bezier(0.34, 1.38, 0.64, 1)` — Active tab indicator, chip selection, hover lift
- `--spring-bouncy: cubic-bezier(0.24, 1.56, 0.56, 1)` — Onboarding medallion, numeric stat pops, reward unlocks

### Modal & Onboarding Entry/Exit (`@starting-style` + `allow-discrete` + Fallback)

```css
/* Native discrete entry/exit animation (Chromium 117+ / modern Android WebView) */
#modal-backdrop,
#onboarding-backdrop {
  display: none;
  opacity: 0;
  transition:
    opacity var(--dur-mid) var(--ease-apple),
    display var(--dur-mid) allow-discrete;
}
#modal-backdrop.active,
#onboarding-backdrop.active {
  display: flex;
  opacity: 1;
}
#modal-backdrop .modal-card,
#onboarding-backdrop .modal-card {
  transform: translateY(18px) scale(0.94);
  opacity: 0;
  transition:
    transform var(--dur-mid) var(--spring-snappy),
    opacity var(--dur-fast) var(--ease-apple);
}
#modal-backdrop.active .modal-card,
#onboarding-backdrop.active .modal-card {
  transform: translateY(0) scale(1);
  opacity: 1;
}

@starting-style {
  #modal-backdrop.active,
  #onboarding-backdrop.active { opacity: 0; }
  #modal-backdrop.active .modal-card,
  #onboarding-backdrop.active .modal-card {
    transform: translateY(18px) scale(0.94);
    opacity: 0;
  }
}

/* Fallback for older WebView engines lacking allow-discrete */
#modal-backdrop[data-closing],
#onboarding-backdrop[data-closing] {
  display: flex;
  opacity: 0;
  pointer-events: none;
}
#modal-backdrop[data-closing] .modal-card,
#onboarding-backdrop[data-closing] .modal-card {
  transform: translateY(14px) scale(0.96);
  opacity: 0;
}
```

### Staggered Card Reveals & Smooth View Cross-Fades

```css
/* View cross-fade when switching Shelter / Heroes / Map */
.screen-overlay.meta-screen.active {
  animation: sheetReveal var(--dur-mid) var(--ease-apple) both;
}
@keyframes sheetReveal {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* Staggered card entrance (capped at 6 visible items so lists feel instant) */
.screen-overlay.active .stagger-item {
  animation: cardStagger var(--dur-mid) var(--ease-apple) backwards;
  animation-delay: calc(min(var(--i, 0), 6) * 42ms);
}
@keyframes cardStagger {
  from { opacity: 0; transform: translateY(12px) scale(0.98); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
```

### Mandatory Reduced-Motion Compliance

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  .btn-primary::after { display: none; }
  .skill-btn.ready { animation: none; }
  .nav-indicator { transition: none; }
  #modal-backdrop .modal-card,
  #onboarding-backdrop .modal-card { transform: none !important; }
}
```

---

## 9. WCAG 2.1 Contrast Matrix & Regression Guards

Every ratio below is mathematically calculated against **worst-case composited real backgrounds** from Zone 1 (*Dusty Outskirts* sunset sky `#f4a259` and bright sun flare `#ffe4a8`) as well as dark asphalt (`#1c1714`).

### A. Dark Smoky Glass Surfaces (Light Ink Family)

| Component / Surface | Worst-Case Composited BG | Foreground Token | Ratio | WCAG Grade |
| :--- | :--- | :--- | :--- | :--- |
| `.glass-card` (68% `#1c1714` / sun `#f4a259`) | `#61432a` | `--parchment-ink` (`#fffdf9`) | **8.82:1** | **AAA** |
| `.glass-card` (68% `#1c1714` / sun `#f4a259`) | `#61432a` | `--parchment-muted` (`#f2eae0`) | **7.52:1** | **AAA** |
| `.glass-card` (68% `#1c1714` / sun `#f4a259`) | `#61432a` | `--parchment-subtle` (`#c7bcae`) | **4.79:1** | **AA** |
| `.glass-card` (68% `#1c1714` / sun `#f4a259`) | `#61432a` | `--amber-soft` (`#fde68a`) | **7.19:1** | **AAA** |
| `.glass-card` (68% `#1c1714` / sun `#f4a259`) | `#61432a` | `--emerald-soft` (`#a7f3d0`) | **6.98:1** | **AA** |
| `.glass-card` (68% `#1c1714` / sun `#f4a259`) | `#61432a` | `--cyan-soft` (`#67e8f9`) | **6.18:1** | **AA** |
| `.glass-card` (72% `#1c1714` / flare `#ffe4a8`) | `#5c503d` | `--parchment-ink` (`#fffdf9`) | **7.74:1** | **AAA** |
| `.glass-card` (72% `#1c1714` / flare `#ffe4a8`) | `#5c503d` | `--amber-soft` (`#fde68a`) | **6.32:1** | **AA** |
| `.glass-card` (72% `#1c1714` / flare `#ffe4a8`) | `#5c503d` | `--rust-soft` (`#fecaca`) | **5.44:1** | **AA** |
| `.glass-sheet` (66% `#181310` / sun `#f4a259`) | `#634429` | `--parchment-ink` (`#fffdf9`) | **8.65:1** | **AAA** |
| `.glass-dock` (76% `#14100d` / sun `#f4a259`) | `#4a331f` | `--parchment-ink` (`#fffdf9`) | **11.58:1** | **AAA** |
| `.glass-dock` (76% `#14100d` / sun `#f4a259`) | `#4a331f` | Inactive label (`#e5dcd0`) | **8.67:1** | **AAA** |
| `.glass-hud` pill (68% `#1c1714` / flare `#ffe4a8`) | `#655943` | `--parchment-ink` (`#fffdf9`) | **6.75:1** | **AA** |
| `.glass-hud` stage pill (68% / flare `#ffe4a8`) | `#655943` | `#fef08a` | **5.89:1** | **AA** |
| `#banner-toast` (78% `#1c1714` / flare `#ffe4a8`) | `#4e4435` | `--parchment-ink` / `#fef08a` | **9.39:1 / 8.19:1** | **AAA** |
| `#boss-name` badge (`#7f1d1d` 82% / flare) | `#974239` | `#fee2e2` | **5.53:1** | **AA** |
| `#screen-title` top scrim (68% `#100b08` / flare) | `#5c503b` | `--parchment-ink` (`#fffdf9`) | **7.75:1** | **AAA** |
| Disabled `.btn-sm` on smoky glass | `#61432a` | `#d6cec4` | **5.75:1** | **AA** |
| Locked `.stage-node` (72% `#181310` / sun) | `#563b24` | `#d6cec4` | **6.59:1** | **AA** |

### B. Light Porcelain Modal Surfaces (Dark Ink Family ONLY)

| Component / Surface | Worst-Case Composited BG | Foreground Token | Ratio | WCAG Grade |
| :--- | :--- | :--- | :--- | :--- |
| `.glass-modal` (86% `#faf7f2` / dark `#1c1714`) | `#dbd8d3` | `--stone-900` (`#1c1714`) | **12.50:1** | **AAA** |
| `.glass-modal` (86% `#faf7f2` / dark `#1c1714`) | `#dbd8d3` | `--stone-700` (`#4a3d33`) | **7.36:1** | **AAA** |
| `.glass-modal` Win Title (86% / dark) | `#dbd8d3` | `--amber-ink` (`#92400e`) | **4.99:1** | **AA** |
| `.glass-modal` Lose Title (86% / dark) | `#dbd8d3` | `--rust-ink` (`#991b1b`) | **5.85:1** | **AA** |
| `.glass-modal` Emerald Action (86% / dark) | `#dbd8d3` | `--emerald-ink` (`#065f46`) | **5.41:1** | **AA** |
| `.glass-modal` (86% `#faf7f2` / sun `#f4a259`) | `#f9ebdd` | `--stone-900` (`#1c1714`) | **15.19:1** | **AAA** |
| `.glass-modal` (86% `#faf7f2` / sun `#f4a259`) | `#f9ebdd` | `--stone-700` (`#4a3d33`) | **8.95:1** | **AAA** |
| `.glass-modal` Secondary Button (88% `#f5f1ea`) | `#dbd7d0` | `#24160c` | **12.25:1** | **AAA** |
| Onboarding Porcelain (92% `#faf7f2` / dark) | `#e8e5e0` | `--stone-900` (`#1c1714`) | **14.14:1** | **AAA** |
| Onboarding Porcelain (92% `#faf7f2` / dark) | `#e8e5e0` | `--stone-600` (`#57493d`) | **6.89:1** | **AA** |
| Onboarding Porcelain (92% `#faf7f2` / dark) | `#e8e5e0` | `--stone-500` (`#6b5b4e`) | **5.17:1** | **AA** |

### C. Extruded CTA Push-Buttons (High-Contrast Dark Ink)

| Button Variant | Surface Anchor | Ink Color | Ratio | WCAG Grade |
| :--- | :--- | :--- | :--- | :--- |
| Primary / Amber (`.btn-primary`, `.btn-sm`) | `#f59e0b` (mid) | `#2c1403` | **8.09:1** | **AAA** |
| Bio-Core / Cyan (`.btn-sm.cyan`) | `#22d3ee` | `#04242b` | **8.99:1** | **AAA** |
| Collect / Emerald (`.btn-sm.emerald`) | `#34d399` | `#052e20` | **7.70:1** | **AAA** |

### D. Explicit Contrast Regression Guards (NEVER Ship These)

| Anti-Pattern / Known Regression | Composited BG | Offending FG | Ratio | Fix Required |
| :--- | :--- | :--- | :--- | :--- |
| **Old `#banner-toast`** (cream on light porcelain over sun) | `#f8dabe` | `#fffbeb` | **1.28:1 FAIL** | Always use `.glass-hud` (`78% #1c1714`) with `#fffdf9` / `#fef08a` (`≥ 8.19:1`). |
| **Pale yellow on porcelain modal** | `#f9ebdd` | `#fef08a` | **1.01:1 FAIL** | Always use `--amber-ink` (`#92400e`) inside `.glass-modal`. |
| **White text on porcelain modal** | `#f9ebdd` | `#fffdf9` | **1.15:1 FAIL** | Never inherit `--text-main` into `.glass-modal`; reset `color: var(--stone-900)`. |
| **Lighter amber win heading on dark-backed porcelain** | `#dbd8d3` | `#b45309` | **3.53:1 FAIL (AA)** | Darken Win modal title from `#b45309` to `--amber-ink` (`#92400e`, `4.99:1`). |
| **Raw white text directly on sunset sun flare** | `#f4a259` | `#fffdf9` | **2.03:1 FAIL** | Every overlay text node must sit inside a `≥ 66%` dark scrim or `.glass-hud` pill. |
| **Low-alpha smoky glass (`0.24`) over flare** | `#c9b283` | `#fffdf9` | **2.03:1 FAIL** | Keep smoky card/HUD tint alpha `≥ 0.68` over bright biomes. |
| **Teal link `#0f766e` on dark-backed porcelain** | `#dbd8d3` | `#0f766e` | **3.85:1 FAIL (AA)** | Use `#065f46` (`5.41:1`) for small body accents on porcelain modals. |

---

## 10. Android WebView Performance & QA Checklist

- **Blur Layer Budget:** Keep simultaneous visible `backdrop-filter` surfaces ≤ 12 per frame during 3D gameplay (meta screens run paused/low-intensity behind the sheet so full blur stacks stay smooth at 60 fps on mid-range Android GPUs).
- **Compositor-Only Motion:** Animate strictly `transform`, `opacity`, and `filter`; never animate `width`, `height`, `top`, `left`, or `backdrop-filter` blur radius during active transitions.
- **Touch Target Floor:** All interactive icon buttons, filter chips, clear `×` buttons, and bottom-nav slots maintain comfortable tap ergonomics (minimum `38×38px` visual with `44×44px` hit area via padding or `::before` expander).
- **Safe-Area Insets:** Always combine `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` with `viewport-fit=cover` so notches and gesture bars never overlap `#top-bar`, `#bottom-nav`, or `#battle-bottom`.
- **Input Selection Override:** Global `user-select: none` protects gameplay dragging, so `.search-pill input` explicitly restores `user-select: text` for Android keyboard copy/paste.
- **Pre-Release Visual QA Gate:**
  1. Test every overlay at **`390×844`** in **Zone 1 (Dusty Outskirts)** directly over the brightest sunset sun flare (`#ffe4a8`).
  2. Verify zero pale-on-light text inside Victory, Defeat, Pause, and Onboarding porcelain modals.
  3. Confirm `#bottom-nav` sliding indicator glides smoothly between `Shelter`, `Heroes`, and `Map` and snaps cleanly when `Deploy` is pressed.
  4. Verify horizontal chip rows fade smoothly at both edges without clipping the last chip label.
  5. Toggle OS `prefers-reduced-motion: reduce` and confirm all glints, bounces, pulses, and spring scales settle instantly.
