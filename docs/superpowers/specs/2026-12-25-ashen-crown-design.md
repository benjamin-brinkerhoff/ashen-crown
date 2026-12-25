# Ashen Crown — Design Document

**Date:** 2026-12-25  
**Status:** Ready for Approval (builder-reviewed)  
**Target Repo:** `https://github.com/benjamin-brinkerhoff/ashen-crown` (public)  
**Remote Project:** New Antigravity project created via `create_project` with this conversation moved into it and the GitHub repo attached *(created once this doc is approved)*.  
**Title Note:** *Ashen Crown* is a working title chosen by the assistant; easy to rename before/after scaffolding.

---

## 1. Intent & Why

A **personal 3D action RPG for iOS** built for the user alone ("the game is for me"). It pairs the kinetic combat flow, responsiveness, character swapping, and stylized visual polish of *Wuthering Waves* with a **medieval European** setting—armored knights, ruined Gothic cathedrals, wet cobblestones, steel sparks, and dark-fantasy/chivalric spectacle.

Top two priorities: **top-tier stylized graphics** and **smooth, responsive gameplay**. To concentrate visual density and combat feel immediately, the first playable slice is a dramatic ruined-cathedral boss arena, **architected from day one for expansion into a larger medieval open world** with multi-level geometry (bridges, balconies, crypts, ramparts) and an expanding medieval arsenal.

User-confirmed requirements:
- **Weapon switching + Weapon Affinity system:** Knights can freely swap between weapon types. Each knight has an affinity level per weapon family (highest in their signature weapon); low-affinity weapons deal less damage and glance/miss more often at first, while using them slowly builds affinity mastery.
- **Sword & Lance first:** Full playable implementations of both at launch (and freely swappable across both knights), with clean extensible architecture for future swords, greatswords, rapiers, halberds, maces, hammers, axes, greataxes, and flails.
- **Per-knight HP + limited healing:** Individual knight HP bars (auto-swap on KO; defeat only when both fall), limited healing potions/vials, and equippable **healing artifacts**.
- **Free jump & aerial combat:** Dedicated Jump button with vertical physics, jumping over boss floor shockwaves, aerial attacks, and plunge slams.
- **Public GitHub repo + clean iOS `.ipa` build:** Compiled automatically via GitHub Actions macOS runners.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **High-impact stylized medieval visuals:** Storm-lit ruined Gothic cathedral courtyard with volumetric god-rays, rain, puddle/wet-stone reflections, floating embers/ash, rim-lit cel-shaded + metallic PBR steel armor, flowing Verlet capes, glowing weapon ribbons, HDR bloom, hitstop, and cinematic camera work.
2. **Smooth *Wuthering Waves*–meets-Chivalry combat:** Grounded 4-hit combos, input buffering, cancel windows, charged heavy attack, **free Jump + aerial attacks + plunge slam**, **perfect dodge** (slow-mo + afterimage + counter window), **gold-ring parry** (hitstop + sparks + boss posture damage), **Resonance Skill**, **Burst Ultimate** (cinematic swoop), **Quick-Swap Intro/Outro strike**, and a **grapple hook** tether.
3. **Interchangeable Weapons + Affinity Mastery:** Launch knights (**Ser Alden** and **Lady Isolde**) can each equip either the **Gilded Longsword** (`sword`) or **Stormpiercer Lance** (`lance`) from the Armory/Loadout panel. Weapon affinities affect damage multiplier and glance/miss rate, and rise persistently with combat usage.
4. **Survival Loop with Potions & Healing Artifacts:** Individual knight HP, auto-swap on KO, limited **Crimson Vial** healing potions, plus 3 functional equippable **healing artifacts** (rewarding parry/dodge mastery, off-field regen, or vial capacity/potency).
5. **Open-world-ready multi-level architecture:** Interconnected zone streaming architecture (`ZoneManager` + `ZoneCollisionWorld` supporting stacked surfaces like bridges, stairs, balconies, and crypts), traversal hooks (sprint, jump, vault, grapple), and pluggable `glTF/GLB` asset loading.
6. **Clean iOS `.ipa` pipeline:** Capacitor iOS project (`iOS 16.4+`, iPhone landscape primary, iPad full-screen supported) + GitHub Actions `macos-latest` workflow producing an uploadable **unsigned `AshenCrown-unsigned.ipa`** artifact (plus documented optional signing secrets path).
7. **Verified runtime quality:** Automated unit tests for combat, weapon affinity/miss math, healing/artifact rules, jump/shockwave evasion, and zone collision contracts, plus live browser rendering/screenshot inspection with zero console errors.

### Non-Goals (First Slice)
- Gacha systems, monetization, stamina/energy timers, shops, or accounts/auth.
- Multiplayer, co-op, leaderboards, or backend servers.
- Full multi-kilometer open world terrain, towns, NPC quests, or crafting on day one.
- Voice acting or proprietary/copyrighted third-party assets.
- Playable weapon meshes/animations for maces, hammers, axes, or alternate sword variants on day one (only the extensible schema/registry and weapon-driven combat architecture are built now).
- App Store submission or required paid Apple Developer certificates.

### Anti-Goals (Failure Modes to Avoid)
- **Boxy/flat primitive visuals:** Every knight, boss, weapon, and cathedral structure must use layered medieval silhouettes, procedural PBR textures (normal/roughness/albedo), custom rim-lit cel/metallic shaders, and dramatic lighting/post-processing.
- **Unresponsive or silently broken mechanics:** Low-affinity misses must always read clearly as a sparks-and-text `GLANCE` / `MISS` event (never feel like broken hit detection). Jumps must cleanly clear low shockwaves.
- **Single-heightfield lock-in:** Avoid a flat 2D `getHeightAt(x, z)`-only contract that breaks when adding castle bridges, balconies, or crypts later.
- **Hard-coded knight-to-weapon coupling:** Never lock attack combo data or reach/hitboxes onto knight identity instead of the equipped weapon definition.
- **Broken iOS WebView experience:** Respect safe areas, lock landscape, unlock audio safely on first gesture, keep draw calls/memory lean on WKWebView.

---

## 3. Constraints

1. **Linux remote VM (no local macOS/Xcode):** Native `.ipa` compilation runs on **GitHub Actions `macos-latest`**, not inside this VM.
2. **Public GitHub repo:** `benjamin-brinkerhoff/ashen-crown` (free macOS CI minutes).
3. **Target iOS floor & device family *(Assistant call)*:** `IPHONEOS_DEPLOYMENT_TARGET = 16.4`. iPhone landscape is primary; iPad full-screen is enabled (`TARGETED_DEVICE_FAMILY = 1,2`, `UIRequiresFullScreen = true`, responsive aspect-ratio camera framing). Use standard DOM `<canvas>` (not worker `OffscreenCanvas`) for maximum WKWebView stability.
4. **Assets *(Assistant call)*:** Permissive **CC0 / open-source locally bundled** 3D models, animations, textures, or foley audio are allowed where available and properly licensed. Because the VM cannot assume external downloads will always succeed, the guaranteed baseline ships rich **locally generated procedural PBR maps, custom shaders, articulated medieval rigs, and synthesized Web Audio**, paired with a pluggable `public/assets/models/manifest.json` `glTF/GLB` drop-in loader so higher-detail assets can replace procedural rigs with zero code changes.
5. **Offline-first & persistence:** Zero backend dependencies. All progression (weapon loadouts, affinity XP/ranks, equipped healing artifact, quality preset, audio mute) persists in `localStorage`.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Outcome |
| --- | --- | --- | --- |
| **1. Three.js + TypeScript + Vite + Capacitor iOS + GitHub Actions `.ipa`** | Custom stylized WebGL2 3D engine (cel+PBR metallic shaders, bloom, god-rays, procedural PBR maps, Verlet capes, pluggable glTF/GLB pipeline) wrapped in Capacitor iOS, compiled to `.ipa` on GitHub Actions macOS runners. | Lower peak ceiling than native UE5 Lumen/Nanite for a massive multi-km open world, *but* runs live here so every shader, lighting pass, jump arc, and combat frame can be visually inspected and polished. Fastest, cleanest `.ipa` CI build (minutes). | **Selected (Recommended)** |
| **2. Godot 4 + iOS Export** | Native open-source 3D game engine with text-based scenes, LOD/terrain tooling, and MoltenVK/Metal iOS export. | Stronger native ceiling for a huge seamless open world, *but* cannot be visually previewed, shader-tuned, or playtested in this headless Linux VM; heavier multi-GB CI export templates. | Not selected |
| **3. Unreal Engine 5 / Unity (URP)** | AAA-class native engine (same tier as *Wuthering Waves*). | Highest theoretical graphics ceiling, *but* unusable for live visual assembly/testing from a headless Linux VM and impractical on standard free GitHub Actions runners. | Not selected |

**Why Approach 1 fits best:** Graphics quality and combat feel are the top priorities, and the user wants a clean `.ipa` artifact in GitHub. Approach 1 delivers live visual iteration, instant browser playtesting, and a fast automated macOS `.ipa` workflow.

---

## 5. System & Game Design

### 5.1 Art Direction & Rendering Pipeline (`src/engine/render/`)
- **Mood:** Storm-lit ruined Gothic cathedral courtyard at midnight/twilight breaking into cold silver-blue moonlight overhead and warm amber brazier/ember glow near the altar. High contrast so silhouettes, parry rings, and crimson floor telegraphs read unmistakably on mobile.
- **Hybrid Stylized PBR + Cel/Rim Shader:** Stepped cel terminator blended with crisp metallic steel specular highlights, temperature-split Fresnel rim lighting (cool moonlight edge + warm ember bounce), and selective emissive bloom (blade edges, parry rings, stained glass, boss fissures, visors).
- **Post-Processing:** `EffectComposer` + `UnrealBloomPass` (high threshold so stone stays crisp while steel glints/sparks/flames bloom), dynamic vignette on burst ultimates and perfect-dodge slow-mo, subtle chromatic hit-pulse on parry, ACES Filmic tone mapping.
- **Atmosphere & Environment:**
  - Gothic nave arches, ribbed buttresses, broken rose window with glowing stained glass, stone grapple pillars, flickering iron braziers with ember sparks, altar steps, swaying heraldic banners, distant silhouette spires beyond the arena walls.
  - Diagonal additive volumetric **god-ray shafts** slicing through the rose window.
  - Rain streaks, wet-cobblestone specular/roughness variation reflecting moon & firelight, drifting ash/ember motes, procedural storm sky dome with moonlight disc and lightning flashes synced to distant thunder.
- **Procedural PBR Texture Generator (`src/engine/render/textures.ts`):** Standard offscreen HTML `<canvas>` generators producing albedo, normal, and roughness maps for brushed Damascus steel, hammered dark iron, tarnished gold filigree, carved limestone, wet cracked cobblestone with puddle/moss masks, Gothic stained glass, and woven banner fabric.
- **Quality Presets (`src/engine/render/quality.ts`):**
  - `Ultra`: DPR up to `2.0`, `2048px` shadows, full bloom + god-rays + rain/embers.
  - `High` (default on iOS): DPR up to `1.75`, `1024px` PCF soft shadows, bloom + balanced particles.
  - `Balanced`: DPR `1.25`, `1024px` shadows, lighter FX for cool battery & rock-solid 60 fps.
- **Pluggable `glTF/GLB` Loader (`src/game/assets/ModelLoader.ts`):** Reads optional `public/assets/models/manifest.json`. Uses bundled external rigged meshes/animations when present; otherwise uses our detailed multi-part articulated procedural rigs with attached Verlet capes and weapon sockets.

### 5.2 Knights, Weapons & Affinity Mastery (`src/game/data/`, `src/game/characters/`)
- **Launch Knights (2 playable, 3-slot party architecture ready for a 3rd+):**
  1. **Ser Alden — *Gilded Bastion*** (Silver-ivory plate, winged sallet helm, crimson-gold pauldrons, flowing crimson cloak, amber/solar VFX palette).
     - Highest signature affinity: **`sword` (85 — Master)**; secondary: **`lance` (35 — Familiar)**; future families default low (`10–15 — Untrained`).
     - Knight-owned Resonance Skill: *Bastion Dash* (armored forward surge + upward wave, 6s CD).
     - Knight-owned Burst Ultimate: *Crown of Dawn* (cinematic leap + radiant golden pillar & shockwave).
     - Intro Strike: Falling diagonal guard-breaker slash.
  2. **Lady Isolde — *Storm Lancer*** (Cobalt-steel & pearl-silver cavalier plate, plumed horned crest helm, asymmetrical pauldron, sapphire twin-tail sash cape, sapphire/lightning VFX palette).
     - Highest signature affinity: **`lance` (85 — Master)**; secondary: **`sword` (35 — Familiar)**; future families default low (`10–15 — Untrained`).
     - Knight-owned Resonance Skill: *Tempest Vault* (high-speed lightning pierce leaving afterimages, 5s CD).
     - Knight-owned Burst Ultimate: *Skybreaker Lance* (cinematic pullback + converging silver-blue thunder spears).
     - Intro Strike: Piercing aerial meteor dive.
- **Weapon-Driven Combat Definitions (`src/game/data/weapons.ts`):**
  - Extensible `WeaponFamily` union: `sword | greatsword | rapier | lance | halberd | mace | hammer | axe | greataxe | flail`.
  - Each `WeaponDefinition` owns: `family`, display name, reach, arc angle, hitstop, posture/stagger multiplier, swing speed scalar, 4-hit light combo chain, charged heavy move, air attack, plunge slam, trail color accents, `animationProfileKey`, and `meshFactoryKey`.
  - **Launch playable weapons (freely equippable on *either* knight):**
    - **Gilded Longsword (`sword`):** Flowing horizontal cut → rising reverse slash → spinning cross-slash → lunging cleave; charged *Sunlit Cleave*; air *Arc Slash*; plunge *Blade Meteor*.
    - **Stormpiercer Lance (`lance`):** Crisp forward thrust → wide pole sweep → rapid triple flurry → vaulted piercing lunge; charged *Valkyrie Spiral*; air *Sky Jab*; plunge *Impale Dive*.
  - Switching a knight's weapon dynamically swaps their combo chain, hitboxes, animation profile, weapon mesh, and active affinity calculations immediately (accessible from Pause / Armory / Title Loadout drawer).
- **Weapon Affinity Progression (`src/game/data/affinity.ts`):**
  - Per-knight numeric XP & level (`0–100`) for every `WeaponFamily`, persisted in `localStorage`.
  - Rank tiers: `Untrained` (0–24), `Familiar` (25–54), `Skilled` (55–79), `Master` (80–100).
  - **Damage scalar:** smooth curve from `0.62×` (level 0) → `1.00×` (level 80) → `1.12×` (level 100).
  - **Glance / Miss chance:** smooth curve from `32%` (level 0) → `12%` (level 35) → `3%` (level 65) → `0%` (level 80+). Deterministically seeded in tests; in live combat, a missed/glanced swing plays a crisp dry-scrape spark + short knockback + unmistakable `GLANCE` floating callout (reduced 20% chip or 0 damage—never silent!).
  - **XP gains:** Granted on clean landed hits, boosted on parries, plunge slams, and boss clears (slower diminishing curve above 70 so mastery feels earned).
  - Displayed cleanly in the Armory/Loadout drawer with knight-weapon affinity bar, current rank badge, damage %, and miss %, plus subtle floating `AFFINITY UP!` toast when crossing a rank threshold.
- **Articulated Rig + Verlet Cloth:** Hierarchical skeletal joints animated via weapon-keyed procedural keyframe curves with cross-fade blending, movement lean/tilt, weapon follow-through, spring-constraint flowing cape ribbons, and blade-tip/hilt motion smear trails.

### 5.3 Combat, Jump & Aerial Mechanics (`src/game/combat/`)
- **Fixed-timestep simulation (`1/60s`, delta clamped)** decoupled from rendering.
- **Input Buffer (`180 ms`):** Queues attack/heavy/jump/dodge/skill cleanly during recovery frames.
- **Cancel Windows:** Dodge, Jump (during recovery), and Quick-Swap cancel attack recovery rapidly for crisp *WuWa*-grade responsiveness.
- **Hitstop (Freeze Frames):** Light `35 ms`, heavy/plunge `65 ms`, parry `120 ms`, ultimate finisher `140 ms`.
- **Free Jump & Aerial Kit:**
  - Dedicated **Jump** button (`Space` on keyboard, `A/Cross` on gamepad).
  - Gravity + vertical velocity + multi-surface ground detection, `100 ms` coyote time, `120 ms` jump buffer.
  - Boss ground shockwaves carry a `maxClearHeight` (`~0.9 m`) so players can **genuinely jump over expanding crimson floor rings** as well as dodge or grapple past them!
  - Mid-air **Light Attack**: brisk hang-time aerial strike (chainable once before landing).
  - Mid-air **Heavy Attack**: dramatic **Plunge Slam** downward to the ground with stone dust ring, shockwave, and high posture damage.
- **Perfect Dodge:** `220 ms` i-frame window overlapping an incoming boss hitbox → brief world slow-mo (`0.22×` for `0.65 s`), desaturated cool vignette, spectral afterimage, Concerto/energy boost, and **Dodge Counter** window.
- **Parry / Deflect:** Golden converging halo ring on telegraphed boss weapon attacks. Landing an active attack hitbox inside the ring triggers `120 ms` hitstop, gold-white spark burst, radial shockwave, resonant bell-clang audio, interrupts the boss, and deals heavy **Posture/Stagger** damage.
- **Stagger / Break State:** Breaking boss posture drops Vaelor to one knee for `4.5 s` (`1.5×` damage, glowing fissure core).
- **Concerto / Quick-Swap:** Hits, dodges, parries, and plunges charge the active knight's swap ring. Swapping at full charge grants a brief **Outro buff** and fires the incoming knight's **Intro Strike** onto the target.
- **Grapple Hook (`R` / Grapple button):** Silver chain tether to nearby cathedral pillar anchors (rapid escape/high ground reposition) or the locked boss (aerial gap-closer), doubling as an open-world traversal primitive.

### 5.4 Survival: Per-Knight HP, Potions & Healing Artifacts (`src/game/data/healing.ts`)
- **Per-Knight HP & KO Rules:** Each knight maintains their own HP pool. Reaching `0 HP` triggers an **auto-swap** to the surviving knight with brief recovery invulnerability and locks the fallen portrait (`KO`). `FALLEN` defeat occurs only when all party knights are KO'd.
- **Crimson Vial (Healing Potion):** Party starts each duel with **`3` charges** (or `4` with *Vespera's Silver Censer*). Pressing Heal (`H` / Vial button / Gamepad `D-Pad Up`) triggers a brief drink animation with warm emerald-gold aura and restores `45%` max HP (or `56%` with *Vespera's Silver Censer*). Refilled on rematch (and extendable to alchemy/refill shrines in future open-world zones).
- **Healing Artifacts (1 active equipped relic, persisted in `localStorage`, swappable in Armory):**
  1. **Chalice of Saint Aurelia** — *Parries restore 10% max HP; Perfect Dodges restore 5% max HP* to the active knight (with golden-green life mote burst).
  2. **Sunbound Amber Signet** — *Off-field knight regenerates 3% max HP per second* while tagged out (great for hit-and-swap play).
  3. **Vespera's Silver Censer** — *+1 max Crimson Vial charge and +25% vial healing potency.*
- **UI Impact:** Keep the mobile right-thumb cluster clean by tucking the compact **Crimson Vial** badge just beside the bottom-right HP/knight status cluster or bottom-left inner thumb edge so the 7 primary combat actions remain spacious and mis-tap free.

### 5.5 Boss Encounter: *Vaelor, the Ashen Templar* (`src/game/enemies/VaelorBoss.ts`)
- **Silhouette:** Towering (~3.4 m) corrupted Gothic templar, cracked horned greathelm, glowing molten visor, tattered banner cloak, ember-veined iron armor, colossal censer-greatsword trailing smoke & embers.
- **Phase 1 (100%–55% HP) — *Measured Steel*:**
  - *Sweeping Cleave Combo (2-hit):* Second swing flashes a **golden parry ring**.
  - *Overhead Verdict Slam:* Ground line telegraph + **low jumpable expanding shockwave ring** (`maxClearHeight ~0.9 m`).
  - *Charging Blade Lunge:* Fast rush with golden parry flash mid-charge.
  - *Censer Whirl:* Spinning circular AoE (crimson floor zone — dodge, jump-grapple to pillar, or outrange).
- **Phase 2 (<55% HP) — *Ember Awakened*:**
  - Dramatic knee-drop eruption into glowing ember armor fissures, intensified sky lightning, brighter brazier light.
  - Adds *Meteor Leap Slam* (double jumpable ember rings on landing), *Twin Echo Crescent* (ranged flame waves to perfect-dodge/jump), and faster 3-hit combos with crisp golden parry windows.
- **Victory / Defeat Flow:** Slow-mo finishing strike on kill, ornate overlay (`VICTORY — VAELOR FELLED` / `FALLEN`) showing time, parries, perfect dodges, max combo, affinity XP gained, and instant one-tap **Rematch**.

### 5.6 Open-World-Ready Multi-Level Architecture (`src/game/world/`)
- **Multi-Level Collision Contract (`ZoneCollisionWorld`):** *(Assistant call — replaces flat heightfield)*
  - Exposes `sampleGround(x, y, z, radius)` returning highest walkable surface beneath the entity's feet (supporting **stacked floors, bridges, balconies, stairs, ramparts, and crypts**), plus horizontal capsule/cylinder wall resolution and line-of-sight/grapple raycasts.
- **Interconnected Zone Streaming (`ZoneManager` & `ZoneDefinition`):**
  - Each zone defines ID, name, sky/lighting/weather biome profile, walkable surface meshes/colliders, prop descriptors, grapple anchor points, enemy/boss spawns, and edge/gate transition portals for neighboring zones.
  - Clean load/activate/dispose lifecycle freeing GPU geometries, materials, and textures on transition.
- **Launch Zone:** `cathedral_courtyard` — ~48 m octagonal ruined Gothic nave with raised altar steps/dais (testing multi-level `sampleGround`!), pillar grapple anchors, broken walls, and distant surrounding castle/highlands vista.

### 5.7 Procedural Web Audio (`src/game/audio/SoundEngine.ts`)
- Pure Web Audio synthesizer unlocked safely on first gesture (iOS WKWebView safe): steel whooshes, layered blade hits, dull dry scrape on `GLANCE`, thunderous bass drop on ultimates/plunge, crystalline bell-clang on **Parry**, time-warp sweep on **Perfect Dodge**, vial chime heal SFX, jump/land stone scuffs, grapple chain zip, subtle rain loop, distant thunder. Mute toggle included.

### 5.8 UI, HUD & Controls (`src/ui/`)
- **Title Screen (Live 3D Backdrop):** Full-screen rendered cathedral with Alden & Isolde posed in rain & god-rays, flickering braziers/lightning. Ornate offline-safe serif title (`ASHEN CROWN`), `ENTER` CTA, compact **Armory** button (swap weapons, view affinity ranks, pick healing artifact), and graphics preset toggle.
- **In-Game HUD (Slim Gold/Ivory/Obsidian medieval aesthetic, safe-area inset aware):**
  - Top-center: Boss name, HP bar, Posture/Stagger bar.
  - Top-left: Combo counter, active callouts (`PARRY!`, `PERFECT DODGE`, `GLANCE`, `INTRO STRIKE`, `STAGGERED`, `AFFINITY UP!`), active healing artifact badge.
  - Top-right: Knight swap portraits (**Alden** / **Isolde**) with individual HP arcs, `KO` state, active weapon icon, glowing Concerto swap ring, plus Pause/Armory/Mute buttons.
  - Touch bottom-left: Floating virtual joystick + compact **Crimson Vial** heal button tucked ergonomically near the inner edge.
  - Touch bottom-right: Spacious thumb arc — **Attack** (primary large), **Heavy**, **Jump**, **Dodge**, **Skill** (with CD sweep), **Burst** (glows when ready), **Grapple**, **Lock-On**.
- **Desktop Keyboard/Mouse:** `WASD` move, Mouse drag/pointer-lock orbit, `LMB`/`J` attack, `RMB`/`K` heavy, `Space` **jump**, `Shift`/`C` dodge, `E` skill, `Q` burst, `R` grapple, `H` heal vial, `Tab`/`F` lock-on, `1`/`2` swap knight, `Esc` pause/Armory.
- **Gamepad API:** Left stick move, right stick camera, `X/Square` attack, `Y/Triangle` heavy, `A/Cross` jump, `B/Circle` dodge, `RB` skill, `LB/LT` burst, `RT` grapple, `D-Pad Up` heal vial, `D-Pad Left/Right` swap knight, `R3` lock-on.

### 5.9 Capacitor iOS & GitHub Actions `.ipa` Pipeline
- `capacitor.config.ts`: `appId: 'com.benjamin.ashencrown'`, `appName: 'Ashen Crown'`, `webDir: 'dist'`.
- Committed `ios/` Xcode project: landscape locked (`UIInterfaceOrientationLandscapeLeft`, `UIInterfaceOrientationLandscapeRight`), hidden status bar, `IPHONEOS_DEPLOYMENT_TARGET = 16.4`, `TARGETED_DEVICE_FAMILY = 1,2`, `UIRequiresFullScreen = true`, locally generated Gothic crown app icon & dark splash screen.
- `.github/workflows/ios-ipa.yml` (`macos-latest`): `npm ci` → `npm test` → `npm run build` → `npx cap sync ios` → `xcodebuild archive` (`generic/platform=iOS`, `CODE_SIGNING_ALLOWED=NO`) → zip `Payload/App.app` into **`AshenCrown-unsigned.ipa`** → upload workflow artifact. Optional secret-driven signing path documented for future paid cert/TestFlight use.
- `.github/workflows/web-ci.yml` (`ubuntu-latest`): fast `tsc --noEmit`, `vitest run`, `vite build` gate.
- `README.md`: exact instructions to download `AshenCrown-unsigned.ipa` from GitHub Actions and sideload via AltStore / SideStore / Sideloadly, plus how to add new weapons (`src/game/data/weapons.ts`), new knights, new zones, and drop-in `glTF/GLB` models.

---

## 6. Repository Structure (Planned)

```text
ashen-crown/
├── .github/workflows/
│   ├── ios-ipa.yml
│   └── web-ci.yml
├── docs/superpowers/specs/
│   └── 2026-12-25-ashen-crown-design.md
├── ios/                       # Capacitor iOS Xcode project (committed)
├── public/assets/
│   ├── models/                # Optional drop-in glTF/GLB manifest & assets
│   └── icons/                 # Generated Gothic crown icon & splash
├── src/
│   ├── engine/
│   │   ├── render/            # Scene, cel+PBR shaders, lighting, textures, post-FX, quality
│   │   ├── physics/           # ZoneCollisionWorld (multi-level), Verlet cloth
│   │   └── input/             # Touch, keyboard/mouse, gamepad unified state
│   ├── game/
│   │   ├── audio/             # Procedural Web Audio synthesizer
│   │   ├── camera/            # Spring orbit, lock-on, ultimate swoops
│   │   ├── characters/        # Articulated rigs + weapon-driven anim profiles
│   │   ├── combat/            # State machine, jump/plunge, hitstop, parry, dodge, trails, VFX
│   │   ├── data/              # Knights, extensible weapons, affinity math, healing artifacts, boss
│   │   ├── enemies/           # Vaelor AI, parry rings, jumpable shockwaves, phases
│   │   ├── world/             # ZoneManager, ZoneDefinition, cathedral courtyard (w/ raised dais)
│   │   ├── assets/            # glTF/GLB loader w/ procedural fallback
│   │   ├── storage/           # localStorage persistence (loadout, affinity, artifacts, settings)
│   │   └── GameEngine.ts      # Fixed-timestep loop connecting all systems
│   ├── ui/                    # Title, Armory/Loadout, HUD, touch controls, pause, Victory/Defeat
│   ├── styles/                # Safe-area-aware responsive CSS
│   └── main.ts
├── tests/                     # Vitest unit tests
├── capacitor.config.ts
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 7. Verification Strategy

1. **Automated Unit Tests (`vitest`):** Combat state transitions, input buffering, cancel windows, jump/coyote/plunge & shockwave clearance math, perfect dodge & parry timing, **weapon affinity damage & glance/miss curves + XP progression**, per-knight KO/auto-swap, Crimson Vial & all 3 healing artifacts, weapon-registry extensibility, and multi-level `ZoneCollisionWorld` surface queries.
2. **Typecheck & Build:** Strict `tsc --noEmit` + `vite build` clean.
3. **Live Visual Inspection:** Render and inspect screenshots in desktop landscape and iPhone mobile landscape viewports (Title screen, Armory/Loadout drawer, active combat, god-rays/rain/lighting, jump/plunge, parry/dodge callouts, safe-area fit, zero console errors).
4. **GitHub Actions `.ipa` Build Check:** Push to `benjamin-brinkerhoff/ashen-crown`, trigger/inspect the `ios-ipa.yml` macOS run, and verify `AshenCrown-unsigned.ipa` builds cleanly and uploads as an artifact.

---

## 8. Left to the Builder

- Exact vertex counts, geometry proportions, shader math constants, bloom thresholds, particle counts, and color hexes within the stated medieval moonlight/ember aesthetic.
- Exact animation keyframe curves, damage numbers, cooldown durations, XP curve constants, and boss HP/posture tuning for best game feel.
- Exact offline-safe serif/emblem SVGs and CSS layout tuning for the Title screen, Armory drawer, and mobile HUD.
- Exact `capacitor.config.ts`, `Info.plist`, and `project.pbxproj` flags needed so `xcodebuild` on `macos-latest` cleanly emits an unsigned `.ipa` without interactive signing prompts.
- Minimal dependency choices (`three`, `@types/three`, `vite`, `typescript`, `vitest`, `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`).
