# Last Human: Final Stand 3D — UX Specification, Component Contract & Frontend Architecture

> **Status:** Implementation Blueprint (Source of Truth for Parallel Agents)  
> **Target Project:** `/home/antigravity/last_human_android/`  
> **Runtime:** Offline Android WebView (`minSdkVersion 24`, `targetSdkVersion 35`, portrait-locked) served via loopback `127.0.0.1` (`LocalAssetServer`)  
> **Output Artifact:** `LastHumanFinalStand.apk`

---

## 0. Current Real Project Architecture

The frontend is a zero-CDN, single-page Three.js application packaged inside a native Android shell with an embedded HTTP loopback server (`MainActivity.java`). The UI refresh decomposes styling, markup, and interactive UX enhancements cleanly without disturbing the 3D loop or breaking any existing DOM hook.

| Layer | File Path | Responsibility |
| --- | --- | --- |
| **HTML Shell** | `web/public/index.html` | Loads `./design-system.css` and `./app.bundle.js`. Holds all screen overlays, onboarding backdrop, battle HUD, floating bottom dock, and standard modal markup. |
| **CSS Design System** *(new)* | `web/public/design-system.css` | Extracted, tokenized design system (colors, glass/clay surfaces, typography, spacing, KPI strip, search/filter bars, onboarding modal, Framer-style dock indicator, micro-interactions, reduced-motion, `@supports` fallbacks). |
| **3D Engine & Core State** | `web/src/game3d.js` | Three.js `^0.188.0` engine (`GLTFLoader`, `SkeletonUtils`, `MeshoptDecoder`), Mixamo `Soldier.glb` + LxNazarov `zombie_hazmat.glb`, constants (`ZONES`, `WEAPONS`, `BUILDINGS`, `HERO_DEFS`), WebAudio `SFX`, `localStorage` persistence (`SAVE_KEY = 'last_human_3d_save_v1'`), `getStats()`, `refreshDepotBanner()`, `renderShelter()`, `renderHeroes()`, `renderMap()`, `showModal()`, `hideModal()`, `togglePause()`, `switchMode()`, `window.onAndroidBack()`, and `window.AndroidNative` bridge. |
| **UI Enhancement Module** *(new)* | `web/src/ui-enhancements.js` | Modular ES module imported by `game3d.js`. Owns onboarding flow/state, in-memory search/filter state and predicates, Shelter KPI & Map progress updates, empty-state rendering, `#nav-indicator` sliding capsule positioning, resource counter pulse animations, and CTA micro-interaction helpers. |
| **Build & APK Pipeline** | `build_apk.sh` | Copies `web/public/*` (including `index.html`, **new `design-system.css`**, and `models/*.glb`) into `web/dist/`, bundles `web/src/game3d.js` via `esbuild ^0.28.2` into `web/dist/app.bundle.js` (`--bundle --minify --format=iife --target=es2020`), copies `web/dist/*` to `android_app/app/src/main/assets/www/`, compiles/links resources (`aapt2` with `-0 .glb -0 .gltf -0 .bin`), compiles Java (`javac`), dexes (`d8 --min-api 24`), aligns (`zipalign`), and signs (`apksigner`) `LastHumanFinalStand.apk`. |
| **Android Shell** *(read-only)* | `android_app/app/src/main/java/com/lasthuman/finalstand/MainActivity.java` | Portrait immersive WebView with `LocalAssetServer` (already maps `.css` → `text/css; charset=utf-8`), `LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`, hardware acceleration, `onBackPressed()` calling `window.onAndroidBack()`, and `AndroidNative` JS interface (`vibrate(int ms)`, `toast(String msg)`). |

### Build & Asset Data Flow

```mermaid
flowchart LR
    A["web/public/index.html"] --> D["web/dist/"]
    B["web/public/design-system.css"] --> D
    C["web/public/models/*.glb"] --> D
    E["web/src/game3d.js"] --> F["esbuild (IIFE, es2020)"]
    G["web/src/ui-enhancements.js"] --> F
    F --> H["web/dist/app.bundle.js"]
    D --> I["android_app/app/src/main/assets/www/"]
    H --> I
    I --> J["aapt2 + javac + d8 + zipalign + apksigner"]
    J --> K["LastHumanFinalStand.apk"]
```

### Core Game Data Reference (Grounded in `web/src/game3d.js`)

- **`ZONES` (5 districts × 3 stages = 15 stages, indices `0..14` + Endless):**
  1. `Dusty Outskirts` — Boss: `Subject Zero` (`swatch: #e8a25d`, stages `1-1` to `1-3`)
  2. `Bio-Refinery` — Boss: `Acid Goliath` (`swatch: #4ade80`, stages `2-1` to `2-3`)
  3. `Dead Highway` — Boss: `Iron Juggernaut` (`swatch: #94a3b8`, stages `3-1` to `3-3`)
  4. `Red Quarantine` — Boss: `Crimson Butcher` (`swatch: #ef4444`, stages `4-1` to `4-3`)
  5. `Midnight Citadel` — Boss: `Overlord X` (`swatch: #38bdf8`, stages `5-1` to `5-3`)
- **`BUILDINGS` (6 entries):**
  - `hq` (`Command HQ`, max 15, Economy)
  - `wall` (`Fortress Wall`, max 15, Defense)
  - `lab` (`Weapons Lab`, max 15, Combat)
  - `barracks` (`Barracks`, max 15, Combat)
  - `depot` (`Scavenger Depot`, max 15, Economy)
  - `medbay` (`Medbay`, max 10, Defense)
- **`HERO_DEFS` (4 entries, max 3 deployed in `save.squad`):**
  - `vance` (`Vance`, Role: `Captain`, 0 Cores — unlocked by default, Skill: `Airstrike`)
  - `marcus` (`Marcus`, Role: `Gunner`, 20 Cores, Skill: `Overdrive`)
  - `elena` (`Elena`, Role: `Cryo`, 35 Cores, Skill: `Frost Nova`)
  - `sera` (`Sera`, Role: `Medic`, 50 Cores, Skill: `Drop Pod`)
- **`WEAPONS` (6 entries):** `rifle`, `smg`, `shotgun`, `minigun`, `plasma`, `launcher`
- **`save` Schema (`localStorage['last_human_3d_save_v1']`):**
  - Existing keys: `scrap`, `cores`, `highestStage`, `selectedStage`, `endlessBest`, `lastCollectTs`, `buildings`, `heroes`, `squad`, `muted`
  - **New key:** `onboardingSeen: false` (boolean; safely merged via `{ ...defaultSave(), ...parsed }` in `loadSave()` so existing saves remain valid without wipe)

---

## 1. File Layout & Ownership Map (Parallel Agents)

To prevent merge conflicts and keep edits parallelizable, every agent owns a strictly disjoint file set.

| Agent Role | Owned Files (Write) | Read-Only Dependencies | Deliverables |
| --- | --- | --- | --- |
| **Agent 1: CSS Design System** | `web/public/design-system.css` | `web/public/index.html`, this doc | All design tokens, glass/clay base styles migrated out of `<style>` in `index.html`, plus styles for Stripe-style Title pills/guide button, Duolingo onboarding modal, Notion KPI strip & callout, Airbnb search/filter bars & empty states, Framer sliding `#nav-indicator`, resource pulse, button sheen/ripple, `prefers-reduced-motion`, and API 24–28 `@supports` fallbacks. |
| **Agent 2: HTML Structure & Onboarding Shell** | `web/public/index.html` | `web/public/design-system.css` class contract, this doc | Remove inline `<style>` block, add `<link rel="stylesheet" href="./design-system.css" />`, keep all 51 preserved IDs intact, and add all new semantic DOM containers (Title guide button & proof pills, top-bar `?` guide button, `#onboarding-backdrop`, Shelter KPI strip + callout + search/filter/empty state, Heroes search/filter/count/empty state, Map progress/search/filter/empty state, `#nav-indicator`). |
| **Agent 3: JS Engine & UI Module** | `web/src/ui-enhancements.js` *(new)*, minimal hooks in `web/src/game3d.js` | `web/public/index.html` IDs, this doc | Create `ui-enhancements.js` exporting clean functions; wire into `game3d.js` for `save.onboardingSeen`, onboarding triggers, `keydown` input guard, filtered `renderShelter()` / `renderHeroes()` / `renderMap()`, KPI updates inside `syncUI()` & `refreshDepotBanner()`, `#nav-indicator` sync, resource pulse observer, and updated `window.onAndroidBack()` priority chain. Zero changes to Three.js combat math, shaders, or physics. |
| **Agent 4: Build Script & Packaging** | `build_apk.sh` | `web/public/`, `web/src/`, `android_app/` | Ensure `design-system.css` (and any future static assets under `web/public/`) are copied to `web/dist/` before `assets/www/` sync, run clean rebuild, verify `apksigner verify --print-certs LastHumanFinalStand.apk`, confirm `design-system.css` exists inside the APK archive under `assets/www/design-system.css`. |
| **Agent 5: QA & Verification** | None *(reports findings; optional test notes in scratch)* | Running `web/dist/` or rebuilt APK | Execute Section 6 QA Verification Matrix at `390×844` portrait (+ `360×640` overflow sanity), verify zero console/network errors, verify offline-only asset graph, verify every interactive pillar and regression check. |

### Explicitly Untouched Files (Protected)
- `assets_src/Soldier.glb`, `assets_src/zombie_hazmat.glb`
- `web/public/models/*.glb`
- `android_app/app/src/main/java/com/lasthuman/finalstand/MainActivity.java` *(already serves `.css` with `text/css; charset=utf-8`)*
- `android_app/app/src/main/AndroidManifest.xml`
- `web/package.json`, `web/package-lock.json`

---

## 2. All Existing Preserved DOM IDs (Zero-Regression Contract)

Every ID below is queried directly by `web/src/game3d.js` (via `getElementById` or `querySelector`). **Agents MUST NOT rename, remove, or change the semantic toggle mechanism of any ID in this table.**

### 2.1 Canvases & Loading Overlay
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#gl-canvas` | `<canvas>` | `WebGLRenderer({ canvas })`, `pointerdown` listener for battle drag movement | Must stay `position: absolute; inset: 0; touch-action: none;` |
| `#hud-overlay-canvas` | `<canvas>` | 2D context for world-space squad badge, zombie HP bars, and damage floaters | Must keep `pointer-events: none;` above `#gl-canvas` |
| `#loading-screen` | `<div>` | `.classList.add('done')` after `loadAssets()` resolves (+240ms) | Fade out via `opacity: 0; pointer-events: none;` |
| `#load-fill` | `<div>` | Inline `style.width` updated (`15 + done * 42%` → `100%`) | Inside `.load-bar` |
| `#load-msg` | `<div>` | `textContent` updated during GLB load stages | e.g., `'Soldier humanoid ready'` |

### 2.2 Top Bar
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#top-bar` | `<header>` | Persistent HUD header across screens | `pointer-events: none` container; children `pointer-events: auto` |
| `#ui-scrap` | `<span>` | `textContent = fmtNum(save.scrap)` (plus `battle.scrapEarned` in battle) | Wrap inside `.res-pill` for resource pulse target |
| `#ui-cores` | `<span>` | `textContent = fmtNum(save.cores)` (plus `battle.coresEarned` in battle) | Wrap inside `.res-pill` for resource pulse target |
| `#ui-stage-pill` | `<div>` | `textContent = 'STG X-Y'` or `'ENDLESS WN'` | Read-only status pill |
| `#btn-mute` | `<button>` | Toggles `save.muted`, swaps `🔊` / `🔇`, persists save | Must stay keyboard/tap accessible |
| `#btn-pause` | `<button>` | `style.display = mode === 'battle' ? 'grid' : 'none'`; calls `togglePause()` | Hidden outside battle |

### 2.3 Title Screen
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#screen-title` | `<section>` | Toggled with `.active` by `syncUI()` | Class `.screen-overlay` |
| `#btn-title-play` | `<button>` | Calls `startBattle(save.selectedStage, false)` | Primary CTA |
| `#btn-title-shelter` | `<button>` | Calls `switchMode('shelter')` | Secondary CTA |

### 2.4 Shelter Screen
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#screen-shelter` | `<section>` | Toggled with `.active` by `syncUI()`; triggers `renderShelter()` | Class `.screen-overlay.meta-screen`, `overflow-y: auto; touch-action: pan-y;` |
| `#ui-power-badge` | `<div>` | `textContent = 'PWR ' + st.power` | Keep alongside KPI strip (compact badge in header) |
| `#ui-depot-text` | `<p>` | Updated every 4s by `refreshDepotBanner()` | Must remain cheap `textContent` write |
| `#btn-collect-depot` | `<button>` | `disabled = pend < 1`; collects pending Scrap on click | Updated every 4s by `refreshDepotBanner()` |
| `#building-grid` | `<div>` | Rebuilt by `renderShelter()` (filtered view in `ui-enhancements.js`) | Never cleared by 4s depot timer |
| `#btn-reset-save` | `<button>` | Resets `save = defaultSave()`, persists, switches to `'title'` | Resets `onboardingSeen` back to `false` |

### 2.5 Heroes Screen
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#screen-heroes` | `<section>` | Toggled with `.active` by `syncUI()`; triggers `renderHeroes()` | Class `.screen-overlay.meta-screen` |
| `#ui-squad-count` | `<div>` | `textContent = '${save.squad.length} / 3'` | Header squad slot badge |
| `#hero-list` | `<div>` | Rebuilt by `renderHeroes()` (filtered view in `ui-enhancements.js`) | Contains `.h-card` items |

### 2.6 Wasteland Map Screen
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#screen-map` | `<section>` | Toggled with `.active` by `syncUI()`; triggers `renderMap()` | Class `.screen-overlay.meta-screen` |
| `#btn-endless` | `<button>` | Calls `startBattle(Math.min(14, save.highestStage), true)` | Launches Endless Horde |
| `#zone-list` | `<div>` | Rebuilt by `renderMap()` (filtered view in `ui-enhancements.js`) | Contains `.zone-card` items with `.stage-node` buttons |

### 2.7 Battle HUD
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#battle-hud` | `<div>` | Toggled with `.active` by `syncUI()` | `pointer-events: none` wrapper |
| `#hud-zone-label` | `<span>` | Zone/stage or Endless wave label | Updated in `updateBattleHUD()` |
| `#hud-wave-pct` | `<span>` | `'0%'..'100%'` or `'BOSS'` | Updated in `updateBattleHUD()` |
| `#hud-progress-fill` | `<div>` | Inline `style.width` percentage | Inside `.progress-track` |
| `#boss-bar-wrap` | `<div>` | Toggled with `.active` when boss spawns/dies/exits battle | Positioned below wave bar |
| `#boss-name` | `<div>` | Uppercase boss name | e.g., `'SUBJECT ZERO'` |
| `#boss-fill` | `<div>` | Inline `style.width` boss HP percentage | Inside `.boss-track` |
| `#combo-chip` | `<div>` | Toggled with `.show` when `combo >= 5`; `textContent = '${combo} HIT'` | Top-right floating indicator |
| `#banner-toast` | `<div>` | Toggled with `.show`, dynamic `borderColor` & `color` | Weapons, boss warning, skills |
| `#drag-hint` | `<div>` | Toggled with `.hide` after 4s or first pointerdown | Bottom-center hint pill |
| `#weapon-chip` | `<div>` | `textContent = '${icon} ${NAME} (${s}s)'` | Active weapon & remaining duration |
| `#hud-wall-text` | `<span>` | `textContent = '${Math.ceil(wallHp)}/${maxWallHp}'` | Wall HP readout |
| `#hud-wall-fill` | `<div>` | Inline `style.width` wall HP percentage | Inside `.wall-track` |
| `#skill-bar` | `<div>` | Populated by `renderSkillButtons()`; expects `.skill-btn` containing `.skill-cd` (updated via `style.transform = scaleY(...)`) | Keep `.skill-btn` & `.skill-cd` class contract intact |

### 2.8 Bottom Navigation Dock
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#bottom-nav` | `<nav>` | Toggled with `.active` when `mode` is `'shelter' \| 'heroes' \| 'map'` | Contains `[data-tab="shelter\|heroes\|map"]` buttons — preserve `data-tab` attributes! |
| `#dot-shelter` | `<span>` | Toggled with `.show` when building affordable or depot pending ≥ 15 | Inside `[data-tab="shelter"]` |
| `#dot-heroes` | `<span>` | Toggled with `.show` when hero recruitable or upgrade affordable | Inside `[data-tab="heroes"]` |
| `#btn-nav-deploy` | `<button>` | Calls `startBattle(save.selectedStage, false)` | Excluded from sliding `#nav-indicator` track |

### 2.9 Standard Modal
| ID | Tag | Contract in `game3d.js` | Notes |
| --- | --- | --- | --- |
| `#modal-backdrop` | `<div>` | Toggled with `.active` by `showModal()` / `hideModal()` | `z-index: 60` (below onboarding `z-index: 70` and loading `z-index: 80`) |
| `#modal-title` | `<div>` | `textContent` & `className = 'modal-title ' + cls` (`win` / `lose`) | High-contrast text on light glass card |
| `#modal-sub` | `<div>` | `textContent = sub` | Subtitle copy |
| `#modal-rewards` | `<div>` | `style.display = scrap !== null ? 'grid' : 'none'` | Hidden during Pause modal |
| `#rew-scrap` | `<div>` | `textContent = scrap` | Reward value |
| `#rew-cores` | `<div>` | `textContent = cores` | Reward value |
| `#modal-btns` | `<div>` | Rebuilt dynamically with `.btn-primary` / `.btn-secondary` buttons | Click handlers bound per modal |

> **Structural CSS wrapper IDs to also preserve:** `#app`, `#hud-progress-wrap`, `#battle-bottom`, `#wall-status`. Total preserved IDs: **51 interactive/engine IDs + 4 layout wrappers**.

---

## 3. New Interactive DOM Contracts

All new elements live inside `web/public/index.html`, are styled exclusively via `web/public/design-system.css`, and are wired by `web/src/ui-enhancements.js` (with minimal hooks from `web/src/game3d.js`).

### 3.1 Stripe-Inspired Title / Landing View (`#screen-title`)

Clean editorial hierarchy over the live 3D highway diorama: crisp badge, bold display wordmark, compact value-proof pills, clear primary/secondary/guide CTA stack, and refined single-block credits footer.

| Element / ID | Tag | Purpose & Behavior |
| --- | --- | --- |
| `.title-proof-row` | `<div>` | Horizontal wrap row of 3 concise proof pills (e.g., `Offline 3D`, `5 Districts`, `4 Heroes`) using subtle translucent glass chips (`pointer-events: none`). Keeps vertical footprint compact for `390×844` so the live 3D soldiers and zombies remain clearly framed between `.title-top` and `.title-bot`. |
| `#btn-open-guide` | `<button>` | Compact tertiary ghost/pill link-button below `#btn-title-shelter` (e.g., `How to Play`). Calls `openOnboarding(0)`. |
| `#btn-top-guide` | `<button>` | Optional `?` `.icon-btn` placed inside `#top-bar` (hidden during active `mode === 'battle'`, shown on Title/Shelter/Heroes/Map) with `aria-label="Open guide"`. Calls `openOnboarding(0)`. |
| `.credits-line` | `<div>` | Refined compact footer crediting Three.js, Mixamo / Three.js Soldier, and LxNazarov Zombie Hazmat (CC-BY-4.0) with high legibility (`rgba(255,250,244,0.82)`). |

### 3.2 Duolingo-Style 3-Step Onboarding Overlay (`#onboarding-backdrop`)

Friendly, focused, step-by-step coach modal sitting at `z-index: 70` (above `#modal-backdrop` at `60`, below `#loading-screen` at `80`).

| Element / ID | Tag | Contract & Accessibility |
| --- | --- | --- |
| `#onboarding-backdrop` | `<div>` | Overlay toggled with `.active`. Attributes: `role="dialog"`, `aria-modal="true"`, `aria-labelledby="onboarding-title"`. Dimmed scrim + `backdrop-filter`. Clicking backdrop does **not** accidentally skip mid-step unless explicitly dismissed via `Skip` / `Esc` / Android Back. |
| `.onboarding-card` | `<div>` | Centered card (`max-width: 344px`, tactile rounded surface, smooth entrance `transform` + `opacity`). |
| `#btn-ob-skip` | `<button>` | Top-right or secondary footer button (`Skip`). Immediately closes overlay and sets `save.onboardingSeen = true` + persists. |
| `#onboarding-dots` | `<div>` | Contains 3 `.ob-dot` elements (`[data-step="0\|1\|2"]`). Active step widens via `transform: scaleX(...)` or `.active` styling; completed steps tinted emerald/amber. |
| `#onboarding-step-label` | `<div>` | e.g., `STEP 1 OF 3`. |
| `#onboarding-icon` | `<div>` | Plump icon medallion badge displaying the current step's visual SVG/emoji glyph (no external images). |
| `#onboarding-title` | `<h2>` | Crisp 2–4 word action headline. |
| `#onboarding-desc` | `<p>` | 1–2 short, scannable sentences explaining the core mechanic. |
| `#btn-ob-back` | `<button>` | Secondary button (`Back`). Disabled or `visibility: hidden` on step `0` to prevent layout shift. |
| `#btn-ob-next` | `<button>` | Primary button. Label reads `Next` on steps `0` and `1`, and `Let's Go!` on step `2`. On step `2`, closes overlay, persists `save.onboardingSeen = true`, and leaves user cleanly on their current screen. |

#### Onboarding Step Content Contract
1. **Step 0 — Drag & Multiply:** Icon `🎯` · Move your squad across the highway (`Drag` or `A / D`). Shoot glowing gates to multiply troops before zombies break the line.
2. **Step 1 — Crates & Hero Skills:** Icon `⚡` · Shatter supply crates for miniguns, plasma rails, and reinforcements. When a hero button glows gold, tap it (`1 / 2 / 3`) to unleash their ultimate.
3. **Step 2 — Upgrade & Conquer:** Icon `🏰` · Spend Scrap in the Shelter and Bio-Cores on Heroes to boost every 3D run. Collect offline Supply Drops and clear all 5 Wasteland districts.

### 3.3 Notion-Style Shelter KPI Strip, Callout & Airbnb Search/Filter Bar (`#screen-shelter`)

Inserted between `.meta-header` and `.depot-card` / `#building-grid`:

| Element / ID | Tag | Formula / Behavior |
| --- | --- | --- |
| `.kpi-strip` | `<div>` | 4-column (or responsive 2×2 on `<350px`, 4-col on `>=360px`) compact metric strip (`tabular-nums`). |
| `#kpi-power` | `<span>` | `fmtNum(getStats().power)` — label `Power` |
| `#kpi-income` | `<span>` | `${18 + (save.buildings.depot || 0) * 16}/m` — label `Income` (also refreshed by `refreshDepotBanner()`) |
| `#kpi-squad` | `<span>` | `${save.squad.length}/3` — label `Squad` |
| `#kpi-cleared` | `<span>` | `${Math.min(15, save.highestStage)}/15` — label `Cleared` |
| `#shelter-callout` | `<div>` | `.notion-callout` subtle left-accented info strip showing a dynamic tip (e.g., pending Supply Drop alert when `getDepotPending() >= 15`, otherwise next cheapest affordable upgrade hint). |
| `#shelter-search` | `<input type="search">` | Placeholder `Search buildings…`, `autocomplete="off"`, `spellcheck="false"`, `aria-label="Search shelter buildings"`. Filters by building `name`, `id`, and stat/effect label. |
| `#shelter-search-clear` | `<button>` | Inline `×` button shown only when query is non-empty. Clears query and refocuses/re-renders. |
| `#shelter-filters` | `<div>` | Horizontally scrollable chip row (`overflow-x: auto; scrollbar-width: none;`) with `[data-filter]` buttons (`aria-pressed="true\|false"`): `all` (`All`), `affordable` (`Affordable`), `economy` (`Economy`), `combat` (`Combat`), `defense` (`Defense`). |
| `#shelter-result-count` | `<span>` | Live count text e.g., `6 buildings` or `2 of 6 buildings` when filtered. |
| `#shelter-empty` | `<div>` | Shown (`hidden` toggled) when filtered results = `0`. Copy: `No matching buildings`. Contains `#btn-shelter-reset-filters` (`Clear filters`). |

#### Building Filter Taxonomy
- `economy`: `hq`, `depot`
- `combat`: `lab`, `barracks`
- `defense`: `wall`, `medbay`
- `affordable`: `lvl < b.maxLvl && save.scrap >= cost`

### 3.4 Airbnb-Style Heroes Search & Role Filter (`#screen-heroes`)

Inserted between `.meta-header` and `#hero-list`:

| Element / ID | Tag | Behavior |
| --- | --- | --- |
| `#heroes-search` | `<input type="search">` | Placeholder `Search heroes or skills…`, `aria-label="Search heroes"`. Matches `name`, `role`, `skillName`, and `skillDesc`. |
| `#heroes-search-clear` | `<button>` | Clears search text when non-empty. |
| `#heroes-filters` | `<div>` | Scrollable chip row with `[data-filter]` (`aria-pressed`): `all` (`All`), `deployed` (`In Squad`), `unlocked` (`Unlocked`), `locked` (`Locked`), `captain` (`Captain`), `gunner` (`Gunner`), `cryo` (`Cryo`), `medic` (`Medic`). |
| `#heroes-result-count` | `<span>` | e.g., `4 heroes` or `1 of 4 heroes`. |
| `#heroes-empty` | `<div>` | Copy: `No matching heroes`. Contains `#btn-heroes-reset-filters` (`Clear filters`). |

### 3.5 Airbnb-Style Map Search & Status Filter (`#screen-map`)

Inserted between `.meta-header` and `#zone-list`:

| Element / ID | Tag | Behavior |
| --- | --- | --- |
| `#map-progress-count` | `<span>` | District & stage summary pill/label: `${clearedDistricts} / 5 districts · ${Math.min(15, save.highestStage)} / 15 stages` (a district is cleared when all 3 of its stages `< save.highestStage`). |
| `#map-search` | `<input type="search">` | Placeholder `Search districts, bosses, or 1-1…`, `aria-label="Search wasteland districts"`. Matches zone `name`, `boss`, and stage labels (`1-1` .. `5-3`). |
| `#map-search-clear` | `<button>` | Clears search text when non-empty. |
| `#map-filters` | `<div>` | Chip row with `[data-filter]` (`aria-pressed`): `all` (`All`), `cleared` (`Cleared`), `current` (`Current`), `locked` (`Locked`). A district matches a status filter if **any** of its 3 stages has that status (`cleared`: `idx < highestStage`, `current`: `idx === highestStage`, `locked`: `idx > highestStage`). |
| `#map-empty` | `<div>` | Copy: `No matching districts`. Contains `#btn-map-reset-filters` (`Clear filters`). |

### 3.6 Framer-Style Sliding Dock Indicator & Micro-Interactions

| Element / Class | Location | Contract |
| --- | --- | --- |
| `#nav-indicator` | Inside `#bottom-nav` (before `.nav-btn` children) | `position: absolute; pointer-events: none; z-index: 0;` sliding luminous pill positioned behind the active tab button (`shelter`, `heroes`, or `map`). Moves purely via `transform: translate3d(x, 0, 0)` + fixed/matched `width` synced on `syncUI()`, tab switch, and `window.resize`. `.nav-btn` items sit at `position: relative; z-index: 1;`. Active `.nav-btn.active` drops its duplicate opaque background fill when `#nav-indicator` is present so there is no double-pill halo. |
| `.btn-sheen` / pseudo-element sheen | `.btn-primary`, `.nav-btn.deploy`, `#btn-ob-next` | Subtle periodic CSS `transform: translateX(...)` specular highlight sweep (GPU-composited only, disabled under `prefers-reduced-motion`). |
| `.tap-ripple` | Button `pointerdown` helper in `ui-enhancements.js` | Optional lightweight transient `<span>` ripple using `transform: scale(...)` + `opacity` fade (`360ms`), auto-removed on `animationend`. Bound via event delegation on `#app` (only on `.btn-primary`, `.btn-secondary`, `.btn-sm`, `.stage-node`, `.filter-chip`, `.nav-btn`). |
| `.res-pulse` | `.res-pill` parent of `#ui-scrap` and `#ui-cores` | Triggered only when numeric Scrap or Cores **changes** relative to previous cached value (`updateResourcePulse(scrapVal, coresVal)`), throttled with a minimum `280ms` cooldown so rapid battle kills don't thrash animations. |

### 3.7 `web/src/ui-enhancements.js` Module Interface

Recommended clean export contract for Agent 3:

```js
// In-memory filter state (never persisted to localStorage)
export function getUIState();
export function resetFilter(scope); // 'shelter' | 'heroes' | 'map'

// Lifecycle & wiring (called once after DOM is ready)
export function initUIEnhancements({
  getSave,
  persistSave,
  getStats,
  getDepotPending,
  getMode,
  getBuildings,
  getHeroDefs,
  getZones,
  rerenderShelter,
  rerenderHeroes,
  rerenderMap,
  haptic
});

// Rendering helpers called from game3d.js
export function updateShelterKPIs();       // safe for 4s interval + syncUI
export function updateShelterCallout();    // safe for 4s interval + syncUI
export function filterBuildings(buildings, save);
export function filterHeroes(heroDefs, save);
export function filterZones(zones, save);
export function updateResultCount(scope, visibleCount, totalCount);
export function updateMapProgress(save);
export function updateNavIndicator(activeMode);
export function observeResources(scrapValue, coresValue);

// Onboarding controls
export function openOnboarding(stepIndex = 0);
export function closeOnboarding(markSeen = true);
export function isOnboardingOpen();
export function maybeAutoShowOnboarding(); // shows once if !save.onboardingSeen && mode === 'title'

// Input safety helper
export function isTypingInInput(target);
```

---

## 4. Key UX Flows & Edge Cases

### 4.1 First-Launch & Replayable Onboarding Flow
```
App Launch
  └─ #loading-screen visible → GLBs load → fill 100% → .done fade (240ms + 350ms)
       └─ #screen-title active (3D highway battle diorama running behind)
            ├─ If !save.onboardingSeen:
            │    └─ After ~500ms settle (and only if mode === 'title' && !#modal-backdrop.active):
            │         └─ openOnboarding(0) → #onboarding-backdrop.active
            │              ├─ Back / Next / Step dots navigate 0..2
            │              ├─ Skip / Let's Go! / Esc / Android Back → closeOnboarding(true)
            │              └─ save.onboardingSeen = true → persistSave()
            └─ If save.onboardingSeen:
                 └─ Title stays completely clear; user can tap #btn-open-guide or #btn-top-guide ('?') anytime
```
- **Reset Save Data (`#btn-reset-save`):** `defaultSave()` sets `onboardingSeen: false`, so resetting save data restores the first-launch guide experience on the next visit to Title (or user may tap `How to Play`).
- **Mid-battle safety:** `maybeAutoShowOnboarding()` MUST abort if the user tapped `Deploy Now` before the 500ms settle fired (`mode !== 'title'`).

### 4.2 Shelter 4-Second Tick Safety
`game3d.js` runs `setInterval(() => { if (mode === 'shelter') refreshDepotBanner(); }, 4000);`.
- `refreshDepotBanner()` **MUST ONLY** update:
  1. `#ui-depot-text` (`textContent`)
  2. `#btn-collect-depot` (`disabled` boolean)
  3. `#kpi-income` (`textContent`)
  4. `#shelter-callout` (`textContent` / class) — only if text actually changed
- It **MUST NOT** call `renderShelter()`, mutate `#building-grid`, clear `#shelter-search`, or blur focused inputs. Doing so would break active taps on upgrade buttons and dismiss the Android soft keyboard.

### 4.3 Search & Filter Persistence + Focus Preservation
- Filter/search state lives purely **in memory** inside `ui-enhancements.js` (`uiState`). Reloading the app starts fresh with `query: ''`, `filter: 'all'`.
- Switching between `Shelter`, `Heroes`, and `Map` preserves each tab's current query/filter during the session.
- Buying an upgrade, recruiting a hero, or toggling squad deployment re-renders the filtered card list **only**, never re-creating the search `<input>` or filter chip row, keeping scroll position and focus intact.
- Clearing filters via `#btn-*-reset-filters` or `#*-search-clear` immediately resets state, updates `aria-pressed`, re-renders the full list, and hides the empty state.

### 4.4 Empty Search States
Every searchable meta screen has a dedicated calm empty state card (`.empty-state`) toggled via `hidden`:
- **Shelter:** Icon `🏗️` · Title `No matching buildings` · Sub `Try a different search or filter.` · Button `Clear filters` (`#btn-shelter-reset-filters`)
- **Heroes:** Icon `🎖️` · Title `No matching heroes` · Sub `Try a different name, role, or status.` · Button `Clear filters` (`#btn-heroes-reset-filters`)
- **Map:** Icon `🗺️` · Title `No matching districts` · Sub `Search by district name, boss, or stage (e.g. 1-1).` · Button `Clear filters` (`#btn-map-reset-filters`)

### 4.5 Input & Soft-Keyboard Isolation
- **Keyboard Guard:** `game3d.js`'s `window.addEventListener('keydown', ...)` MUST return early when `isTypingInInput(e.target)` is true (`INPUT`, `TEXTAREA`, `SELECT`, or `isContentEditable`), preventing `a`/`d` typing from latching `keys.left`/`keys.right` or triggering shortcuts.
- **Text Selection:** Global `* { user-select: none; -webkit-user-select: none; }` MUST be overridden on `.search-input` with `user-select: text; -webkit-user-select: text; touch-action: auto;` so users can tap, move the caret, and delete text normally on Android WebView.
- **`adjustNothing` Compatibility:** `AndroidManifest.xml` specifies `android:windowSoftInputMode="adjustNothing"` (prevents expensive WebGL resize/thrash when the keyboard opens). Search bars sit directly below `.meta-header` near the top third of the screen so they stay comfortably visible above the Android soft keyboard.

### 4.6 `window.onAndroidBack()` Priority Order (and `Escape` Parity)
`MainActivity.java` invokes `window.onAndroidBack()` and expects `true` (consumed) or `false` (exit prompt). Priority order from highest to lowest:

1. **Onboarding open** (`isOnboardingOpen()`): call `closeOnboarding(true)` → return `true`.
2. **Modal open** (`#modal-backdrop.classList.contains('active')`):
   - If `mode === 'battle' && paused && !gameOverPending`: unpause (`paused = false; hideModal();`) → return `true`.
   - If `mode === 'battle' && gameOverPending`: call `switchMode('shelter')` (closes modal safely instead of leaving user stranded on a frozen end screen) → return `true`.
   - Otherwise: call `hideModal()` → return `true`.
3. **Active battle** (`mode === 'battle'`): call `togglePause()` → return `true`.
4. **Meta screen** (`shelter`, `heroes`, `map`): call `switchMode('title')` → return `true`.
5. **Title screen (no overlays)**: return `false` (triggers native double-back toast exit).

Desktop `Escape` key mirrors steps 1 → 2 → 3 cleanly.

### 4.7 Save Reset Dialog Note
`#btn-reset-save` currently calls `confirm('Reset all progress?')`. Keep the `#btn-reset-save` ID and reset behavior intact; Agent 3 may optionally replace `confirm(...)` with the themed `showModal(...)` confirmation so it renders consistently on WebView variants that customize native dialogs.

---

## 5. Android WebView Offline & Performance Rules

1. **100% Offline Bundle (Zero External Requests):**
   - No Google Fonts, no CDN CSS/JS, no remote image/SVG URLs.
   - Use local system font stacks (`'Segoe UI', Roboto, system-ui, -apple-system, sans-serif` and `Impact, 'Arial Narrow', 'Roboto Condensed', sans-serif`).
   - All icons/portraits are inline SVG or Unicode glyphs; all 3D models are local `.glb` files in `web/public/models/` stored uncompressed (`-0 .glb -0 .gltf -0 .bin`).
2. **Minimum SDK & CSS Fallbacks (`minSdkVersion 24`):**
   - Wrap frosted-glass rules with solid/higher-alpha translucent fallback backgrounds via `@supports not ((backdrop-filter: blur(4px)) or (-webkit-backdrop-filter: blur(4px)))` so older WebViews retain crisp contrast and legibility.
   - Include both `-webkit-backdrop-filter` and `backdrop-filter` declarations.
   - Avoid CSS features unavailable in older Chromium WebViews (e.g., avoid relying on CSS nesting, `:has()`, or `color-mix()` for critical layout/contrast).
3. **GPU-Friendly 60fps Animations:**
   - Animate **only** `transform` and `opacity` (never animate `width`, `height`, `top`, `left`, `margin`, `padding`, `box-shadow`, or `blur()` radius).
   - Exception: existing battle progress/health fill bars (`.progress-fill`, `.boss-fill`, `.wall-fill`) may continue using `width` or switch to `transform: scaleX(...)` with `transform-origin: left` as long as JS updates stay consistent.
   - `#nav-indicator` positions via `transform: translate3d(x, 0, 0)` (not `left`).
   - Apply `will-change: transform` sparingly (only on `#nav-indicator`).
4. **Reduced Motion Support:**
   - Include `@media (prefers-reduced-motion: reduce)` in `design-system.css` to disable sheen sweeps, skill pulse, resource pulse, ripples, and reduce slide/fade transition durations to `0.01ms`.
5. **Safe-Area Insets & Portrait Ergonomics:**
   - Respect `--safe-top: env(safe-area-inset-top, 0px)` and `--safe-bot: env(safe-area-inset-bottom, 0px)` matching `MainActivity.java`'s `LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES`.
   - Maintain `>= 44×44px` tap area on primary actions, dock tabs, onboarding buttons, and stage nodes (compact `#top-bar` `.icon-btn` at `38×38px` minimum with clear spacing so they never crowd on `360px` width).
   - `.meta-screen` must reserve bottom padding (`calc(96px + var(--safe-bot))`) so the final card scrolls cleanly above `#bottom-nav`.
6. **Build Script Verification Requirement:**
   - `build_apk.sh` currently copies only `index.html` and `models/*.glb`. It **MUST** be updated to copy `design-system.css` (e.g., `cp "$BASE/web/public/design-system.css" "$BASE/web/dist/design-system.css"`) so the packaged APK does not load an unstyled HTML shell.

---

## 6. QA Verification Matrix

Run against the built `web/dist/` (via local static HTTP server in Chromium/Playwright) **and** validate the packaged `LastHumanFinalStand.apk`.

### 6.1 Viewport, Console & Offline Checks
| Check | Target | Pass Criteria |
| --- | --- | --- |
| Primary Portrait Viewport | `390×844` | Zero horizontal overflow (`scrollWidth <= innerWidth`), clear framing of 3D title scene, no clipped buttons or overlapping HUD text. |
| Narrow Sanity Viewport | `360×640` | `#top-bar`, KPI strip, filter chips, `#bottom-nav`, and `#battle-bottom` stay usable without clipping. |
| Console & Runtime Errors | All screens | `0` uncaught errors, `0` console errors, `0` WebGL shader errors. |
| Network / Offline Audit | DevTools Network | `design-system.css`, `app.bundle.js`, `models/Soldier.glb`, `models/zombie_hazmat.glb` all return HTTP `200`. **Zero** requests outside loopback/origin. |
| APK Integrity | `LastHumanFinalStand.apk` | `build_apk.sh` exits `0`; `apksigner verify` passes; `unzip -l` confirms `assets/www/design-system.css`, `assets/www/index.html`, `assets/www/app.bundle.js`, and both `.glb` files. |

### 6.2 Interactive Pillar Checks
| Pillar | Test Steps | Expected Result |
| --- | --- | --- |
| **Title (Stripe-style)** | Clear `localStorage`, load app, wait for loading fade. | Title renders badge, wordmark, proof pills, `Deploy Now`, `Enter Shelter`, `How to Play`, credits footer. Live 3D soldiers animate behind. |
| **Onboarding (Duolingo-style)** | Wait for auto-open on first launch -> click `Next` -> `Next` -> `Let's Go!`. Reload page. Re-open via `?` button -> click `Skip`. | Step dots, icon, title, and copy advance correctly; `Back` works on steps 1–2; `localStorage` sets `onboardingSeen: true`; reload does NOT auto-open again; `?` / `How to Play` replays anytime; `Skip` dismisses immediately. |
| **Shelter (Notion + Airbnb)** | Open Shelter. Check KPI values (`PWR`, `/m`, `1/3`, `0/15`). Type `"wall"` in `#shelter-search`. Click `Economy` chip -> assert empty state -> click `Clear filters`. Wait 5 seconds while typing/hovering. Upgrade a building. Collect depot. | KPIs match `getStats()` & `save`. Filtering narrows `#building-grid` & updates `#shelter-result-count`. Empty state shows `"No matching buildings"` with working reset button. 4s `refreshDepotBanner()` updates only depot text/button/KPI without resetting search or rebuilding cards. Upgrade triggers resource pulse & updates KPIs. |
| **Heroes (Airbnb)** | Open Heroes. Filter `Locked`, `Cryo`, search `"frost"`, test empty state `"zzz"` + `Clear filters`. Recruit/upgrade/deploy hero when funded. | List filters accurately, `#heroes-result-count` updates, squad count `#ui-squad-count` & Shelter `#kpi-squad` stay in sync, `#dot-heroes` updates properly. |
| **Map (Airbnb)** | Open Map. Check `#map-progress-count`. Search `"acid"`, `"1-1"`, `"overlord"`. Test `Cleared` / `Current` / `Locked` filters and empty state + `Clear filters`. Launch `1-1` and `Endless`. | Zone cards match name/boss/stage code and stage status. Clicking unlocked node launches 3D battle; `Endless` launches Endless Horde. |
| **Bottom Dock (Framer-style)** | Tap between `Shelter`, `Heroes`, `Map`. Resize viewport briefly. | `#nav-indicator` glides smoothly behind active tab via `transform`, never overlaps `#btn-nav-deploy`, realigns cleanly on resize. Active indicators `#dot-shelter` / `#dot-heroes` stay visible. |
| **Battle HUD & Controls** | Start stage 1-1. Drag left/right and test `A`/`D`. Trigger skill when ready. Pause via `#btn-pause`. | `#battle-hud` active, `#bottom-nav` hidden, `#btn-pause` visible, drag hint hides, wall/progress/weapon/combo/skill bars update smoothly, zero regressions on `#gl-canvas` & `#hud-overlay-canvas`. |
| **Android Back & `Escape`** | Call `window.onAndroidBack()` in sequence: onboarding open -> modal open -> battle running -> shelter open -> title open. | Returns `true`, `true`, `true`, `true`, `false` in exact priority order (Section 4.6). Typing `a`/`d` inside search inputs does NOT trigger battle keys. |
| **Reduced Motion** | Emulate `prefers-reduced-motion: reduce`. | Decorative sheen, pulses, ripples, and long transitions are suppressed while functionality remains identical. |
