# Last Human: Final Stand 3D (Android)

An original 3D zombie lane-runner shooter, interactive 3D shelter camp builder, and hero squad progression game packaged as a 100% offline Android APK.

## Features (v2.0)
- **4 Real Rigged 3D Models (100% Offline):**
  - `Soldier.glb` (Mixamo / `mrdoob/three.js`) — rifle squad & Captain Vance
  - `Xbot.glb` (Mixamo / `mrdoob/three.js`) — distinct cyber-armored elite heroes (Marcus, Elena, Sera)
  - `zombie_hazmat.glb` (**LxNazarov**, Sketchfab, **CC-BY-4.0**) — walkers, runners, spitters, brutes, bosses
  - `RobotExpressive.glb` (**Tomás Laulhé / Quaternius**, Don McCurdy mods, **CC0-1.0**) — Armored Riot Mech-Zombies (with ballistic shields) & patrolling 3D Shelter Sentinel
- **Interactive 3D Isometric Shelter Camp:** Tap any of the 6 multi-part 3D buildings (`HQ`, `Wall`, `Lab`, `Barracks`, `Depot`, `Medbay`) or its floating label pill, drag to orbit, and upgrade directly—or toggle to **Cards** (Notion KPI strip, riveted Supply Drop callout, Airbnb search/filters) and **Missions** (Daily Missions + Win Streak bonus).
- **Combat Depth:** Math multiplier gates, explosive barrels with chain reactions, weapon crates (`Rifle`, `Dual SMG`, `Riot Shotgun`, `Vulcan Minigun`, `Plasma Rail`, `Frag Launcher`), destructible road barricades, parachuting airborne supply drops, and **3-phase boss AI** (Slam → Acid Volley → Enraged Twin-Lane Slam).
- **Progression & Audio:** Daily Missions, Win Streaks (up to `+50%` Scrap), Hero Star-Up Ranks (`1★–5★`), Weapon Mastery (`LV 1–10` Armory), Duolingo-style 3-step interactive onboarding, and an adaptive offline procedural synth music loop (`🎵` toggle).
- **Hybrid Design System:** Expo/Apple Liquid Glass, Bespoke 5-surface glass stack, Claymorphism, Skeuomorphic rivets/medallions/beveled gauges, and Muji warm neutrals (`docs/DESIGN_SYSTEM.md`, `docs/UX_AND_ARCHITECTURE.md`).

## Build APK Locally
Requires Java 11+, Node.js 20+, and Android SDK build-tools `35.0.0` + platform `android-35` (no Gradle/Maven network required).
```bash
bash build_apk.sh
```
Output: `LastHumanFinalStand.apk` (`~6.0 MB`, v1/v2/v3 signed).

## Credits & Licenses
- **Three.js** — MIT License
- **Soldier.glb & Xbot.glb** — Mixamo / `mrdoob/three.js` example assets
- **zombie_hazmat.glb** — LxNazarov on Sketchfab (**CC-BY-4.0**, via `RohanVashisht1234/threejs-zombieshooter-game`)
- **RobotExpressive.glb** — Tomás Laulhé / Quaternius, modified by Don McCurdy (**CC0-1.0**)

## Direct Android Download
- **v2.0.0 Signed Offline APK (6.0 MB):** [Download LastHumanFinalStand.apk](https://github.com/Aldtor/last-human-final-stand-3d/raw/main/releases/LastHumanFinalStand.apk)
