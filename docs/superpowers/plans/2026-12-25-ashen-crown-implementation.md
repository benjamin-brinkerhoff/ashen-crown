# Ashen Crown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build *Ashen Crown*, a stylized medieval European 3D action RPG for iOS (inspired by *Wuthering Waves*) featuring a rain-lit ruined Gothic cathedral boss duel, freely swappable Sword & Lance weapons with persistent affinity mastery, per-knight HP with Crimson Vials and healing artifacts, free jumping with jumpable shockwaves and plunge slams, an open-world-ready multi-level zone architecture, and a Capacitor iOS project with a GitHub Actions workflow compiling `AshenCrown-unsigned.ipa`.

**Architecture:** A headless fixed-timestep (`1/60s`) combat, boss AI, affinity, healing, and multi-level collision simulation sits cleanly beneath a Three.js stylized PBR/cel-rim rendering engine, articulated procedural knight/boss rigs with Verlet cloth capes, procedural Web Audio synthesis, and a safe-area-aware responsive HUD. Vite bundles the web app into Capacitor iOS, and GitHub Actions (`macos-latest`) runs `xcodebuild archive` (`CODE_SIGNING_ALLOWED=NO`) to publish an unsigned `.ipa` artifact on `main`.

**Tech Stack:** TypeScript 5.x, Three.js, Vite, Vitest, Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`), Web Audio API, GitHub Actions (`ubuntu-latest` + `macos-latest`).

**Spec:** `docs/superpowers/specs/2026-12-25-ashen-crown-design.md`

## Global Constraints

- Target repo: `https://github.com/benjamin-brinkerhoff/ashen-crown` (public).
- Target iOS floor: `IPHONEOS_DEPLOYMENT_TARGET = 16.4`; `TARGETED_DEVICE_FAMILY = 1,2`; `UIRequiresFullScreen = true`; landscape locked (`UIInterfaceOrientationLandscapeLeft`, `UIInterfaceOrientationLandscapeRight`); hidden status bar.
- Capacitor config: `appId: 'com.benjamin.ashencrown'`, `appName: 'Ashen Crown'`, `webDir: 'dist'`.
- Rendering uses standard DOM `<canvas>` (never require worker `OffscreenCanvas`).
- Self-contained assets: no hotlinked external fonts, textures, audio, or copyrighted models; pluggable `public/assets/models/manifest.json` loader falls back cleanly to articulated procedural rigs.
- Persistence via `localStorage` only (no backend, no auth, no gacha/shop).
- Controls: `Space` = Jump (conflict-free from `Shift`/`C` = Dodge), `H` = Crimson Vial heal, `R` = Grapple, `1`/`2` = Swap knight, `LMB`/`J` = Attack, `RMB`/`K` = Heavy, `E` = Skill, `Q` = Burst, `Tab`/`F` = Lock-on, `Esc` = Pause/Armory.

## Review Focus

1. **Parry timing vs. low-affinity `GLANCE`:** A swing landing inside the boss's active golden parry window must always trigger a clean parry and never be ruined by a low-affinity glance/miss.
2. **Active knight KO mid-action / mid-air:** Dropping to 0 HP must immediately auto-swap to the surviving knight, clear stale attack/hitstop state, reset unsafe fall velocity, lock the KO portrait, and trigger `FALLEN` only when both knights are KO'd.
3. **Jumpable shockwave clearance:** Jumping above `shockwave.maxClearHeight` (`0.9 m`) clears an expanding crimson floor ring cleanly with zero damage; standing grounded or landing inside the ring radius takes damage.
4. **Corrupt or outdated `localStorage` save data:** Unknown weapon IDs, unknown artifact IDs, NaN/negative affinity XP, or malformed JSON must safely fall back to valid defaults without crashing startup.
5. **Stacked multi-level `sampleGround` surface query:** When surfaces are stacked vertically (dais/balcony/bridge over courtyard floor), `sampleGround(x, y, z, radius)` returns the highest walkable surface `<= y + stepUpAllowance`, never snapping an entity upward onto an overhead structure.

---

### Task 1: Project Scaffolding, Data Schemas, Weapon Affinity, Healing Artifacts & Save Store

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/game/data/weapons.ts`
- Create: `src/game/data/affinity.ts`
- Create: `src/game/data/knights.ts`
- Create: `src/game/data/healing.ts`
- Create: `src/game/storage/saveStore.ts`
- Test: `tests/weapons-affinity.test.ts`
- Test: `tests/healing-storage.test.ts`

**Interfaces:**
- Produces:
  - `WeaponFamily`: `'sword' | 'greatsword' | 'rapier' | 'lance' | 'halberd' | 'mace' | 'hammer' | 'axe' | 'greataxe' | 'flail'`
  - `AttackSpec`, `WeaponDefinition`, `WEAPON_REGISTRY: Record<string, WeaponDefinition>`, `PLAYABLE_WEAPONS: WeaponDefinition[]`, `getWeaponById(id: string): WeaponDefinition`
  - `AffinityRank`: `'Untrained' | 'Familiar' | 'Skilled' | 'Master'`
  - `getAffinityRank(level: number): AffinityRank`, `getAffinityDamageMultiplier(level: number): number`, `getAffinityMissChance(level: number): number`, `addAffinityXp(state: AffinityEntry, xpGain: number): { entry: AffinityEntry; rankedUp: boolean; prevRank: AffinityRank; newRank: AffinityRank }`, `createDefaultAffinities(primary: WeaponFamily, secondary: WeaponFamily): Record<WeaponFamily, AffinityEntry>`
  - `KnightId`: `'alden' | 'isolde'`, `KnightDefinition`, `KNIGHT_ROSTER: KnightDefinition[]`, `getKnightById(id: KnightId): KnightDefinition`
  - `ArtifactId`: `'chalice_aurelia' | 'sunbound_signet' | 'vespera_censer'`, `HealingArtifactDefinition`, `HEALING_ARTIFACTS: HealingArtifactDefinition[]`, `getArtifactById(id: ArtifactId): HealingArtifactDefinition`, `getMaxVials(artifactId: ArtifactId): number`, `getVialHealAmount(maxHp: number, artifactId: ArtifactId): number`, `getParryHealAmount(maxHp: number, artifactId: ArtifactId): number`, `getDodgeHealAmount(maxHp: number, artifactId: ArtifactId): number`, `getOffFieldRegenPerSec(maxHp: number, artifactId: ArtifactId): number`
  - `SaveState`, `SAVE_KEY`, `createDefaultSaveState(): SaveState`, `loadSaveState(storage?: Pick<Storage, 'getItem'>): SaveState`, `persistSaveState(state: SaveState, storage?: Pick<Storage, 'setItem'>): void`

- [ ] **Step 1: Scaffold `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`**
  Include dependencies `three`, `@capacitor/core`, and devDependencies `@types/three`, `@capacitor/cli`, `@capacitor/ios`, `typescript`, `vite`, `vitest`. Scripts: `dev`, `build`, `preview`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`). Enable strict TypeScript (`strict: true`, `target: ES2022`, `moduleResolution: bundler`).

- [ ] **Step 2: Write failing tests in `tests/weapons-affinity.test.ts` and `tests/healing-storage.test.ts`**
  Assert:
  - `WEAPON_REGISTRY` contains `gilded_longsword` (`family: 'sword'`) and `stormpiercer_lance` (`family: 'lance'`), each with 4 light combo steps, `heavy`, `airLight`, and `plunge` specs.
  - `getAffinityDamageMultiplier(0)` ≈ `0.62`, `(80)` ≈ `1.00`, `(100)` ≈ `1.12`.
  - `getAffinityMissChance(0)` ≈ `0.32`, `(35)` ≈ `0.12`, `(80)` === `0`, `(100)` === `0`.
  - `addAffinityXp` levels up across rank boundaries (`Untrained` 0–24, `Familiar` 25–54, `Skilled` 55–79, `Master` 80–100) and clamps at 100.
  - `createDefaultAffinities('sword', 'lance')` starts sword at 85 (`Master`), lance at 35 (`Familiar`), and other families in `10–15` (`Untrained`).
  - `getMaxVials('vespera_censer') === 4`, others `=== 3`; `vespera_censer` boosts heal amount by `+25%` (`0.45 * 1.25`).
  - `chalice_aurelia` returns `10%` maxHp on parry and `5%` on perfect dodge; others return `0`.
  - `sunbound_signet` returns `3%` maxHp/s off-field regen; others return `0`.
  - `loadSaveState` recovers cleanly from invalid JSON, unknown weapon IDs, unknown artifact IDs, NaN/negative affinity XP, and missing keys (Review Focus #4).

- [ ] **Step 3: Run tests to verify failure**
  Run: `npm install && npm test`
  Expected: FAIL with missing module errors.

- [ ] **Step 4: Implement `weapons.ts`, `affinity.ts`, `knights.ts`, `healing.ts`, and `saveStore.ts`**
  Ensure `gilded_longsword` and `stormpiercer_lance` define distinct reach, arc angles, hitstop, posture multipliers, trail colors, and `animationProfileKey` (`'sword'` / `'lance'`). Define `alden` (*Ser Alden — Gilded Bastion*) and `isolde` (*Lady Isolde — Storm Lancer*) with their exact palettes, Resonance Skills, Burst Ultimates, and default affinities.

- [ ] **Step 5: Run tests and typecheck**
  Run: `npm test && npm run typecheck`
  Expected: PASS (0 errors).

- [ ] **Step 6: Commit**
  ```bash
  git add docs package.json package-lock.json tsconfig.json vite.config.ts index.html src/game/data src/game/storage tests
  git commit -m "feat: scaffold project, weapon affinity, healing artifacts, and save store"
  ```

---

### Task 2: Multi-Level World Collision Contract & Zone Manager

**Files:**
- Create: `src/engine/physics/ZoneCollisionWorld.ts`
- Create: `src/game/world/ZoneDefinition.ts`
- Create: `src/game/world/ZoneManager.ts`
- Create: `src/game/world/zones/cathedralCourtyard.ts`
- Test: `tests/zone-collision.test.ts`

**Interfaces:**
- Produces:
  - `Vec3`: `{ x: number; y: number; z: number }`
  - `WalkableSurface` (disc/rect/ramp supporting `heightAt(x, z): number | null` and `surfaceId: string`)
  - `WallCylinder`: `{ id: string; x: number; z: number; radius: number; minY: number; maxY: number }`
  - `ZoneCollisionWorld`: `sampleGround(x: number, y: number, z: number, stepUpAllowance?: number): { y: number; surfaceId: string }`, `clampToArena(x: number, y: number, z: number, entityRadius: number): { x: number; z: number }`, `raycastLine(a: Vec3, b: Vec3): boolean`
  - `GrappleAnchor`: `{ id: string; x: number; y: number; z: number; label?: string }`
  - `ZoneDefinition`, `BiomeProfile`, `ZonePortal`
  - `ZoneManager`: `register(zone: ZoneDefinition): void`, `load(id: string): ZoneDefinition`, `getActive(): ZoneDefinition | null`, `disposeActive(): void`
  - `CATHEDRAL_COURTYARD_ZONE`: `ZoneDefinition` (~48 m octagonal arena, raised multi-step altar dais at `z ≈ -13` with height `1.2 m`, 6 pillar grapple anchors + wall cylinders, outer boundary radius `22.5 m`)

- [ ] **Step 1: Write failing tests in `tests/zone-collision.test.ts`**
  Assert:
  - Courtyard floor returns `y === 0`.
  - Standing on raised altar dais (`y = 1.2`) returns `1.2`.
  - **Review Focus #5:** Under an overhead bridge/balcony (`y = 4.0`) while player is at `y = 0.0`, `sampleGround(x, 0.0, z, 0.65)` returns `0.0` (ground below), NOT `4.0`! When standing at `y = 4.1`, it returns `4.0`.
  - `clampToArena` pushes entities cleanly out of pillar cylinders and keeps them inside arena radius `22.5 - entityRadius`.
  - `ZoneManager.load` invokes dispose callback of previous zone before activating the next and throws clearly on unknown zone ID.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run tests/zone-collision.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `ZoneCollisionWorld.ts`, `ZoneDefinition.ts`, `ZoneManager.ts`, and `cathedralCourtyard.ts`**

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test && npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/engine/physics/ZoneCollisionWorld.ts src/game/world tests/zone-collision.test.ts
  git commit -m "feat: add multi-level ZoneCollisionWorld, ZoneManager, and cathedral courtyard layout"
  ```

---

### Task 3: Pure Combat Simulation, Jump/Aerial/Plunge, Boss AI, Parry & Survival

**Files:**
- Create: `src/game/combat/types.ts`
- Create: `src/game/enemies/VaelorController.ts`
- Create: `src/game/combat/CombatSimulation.ts`
- Test: `tests/combat-simulation.test.ts`
- Test: `tests/vaelor-boss.test.ts`

**Interfaces:**
- Consumes: Task 1 (`weapons`, `affinity`, `knights`, `healing`, `saveStore`), Task 2 (`ZoneCollisionWorld`, `CATHEDRAL_COURTYARD_ZONE`)
- Produces:
  - `PlayerActionState`: `'idle' | 'run' | 'jump' | 'fall' | 'attack' | 'heavy' | 'air_attack' | 'plunge' | 'dodge' | 'skill' | 'burst' | 'intro' | 'grapple' | 'drink' | 'hit' | 'ko'`
  - `SimEvent` discriminated union (`'hit' | 'glance' | 'parry' | 'perfect_dodge' | 'stagger' | 'phase2' | 'swap' | 'heal' | 'affinity_up' | 'jump' | 'land' | 'plunge_impact' | 'grapple' | 'boss_attack' | 'shockwave' | 'player_ko' | 'victory' | 'defeat' | 'skill' | 'burst'`)
  - `ShockwaveRing`: `{ id: number; x: number; y: number; z: number; radius: number; maxRadius: number; speed: number; thickness: number; maxClearHeight: number; damage: number; hitPlayer: boolean }`
  - `BossAttackId`: `'sweep_combo' | 'verdict_slam' | 'charge_lunge' | 'censer_whirl' | 'meteor_leap' | 'echo_crescent'`
  - `VaelorController`: fixed-timestep AI managing Phase 1 (100%–55% HP), Phase 2 (<55% HP *Ember Awakened*), parry ring windows (`parryActive: boolean`, `parryProgress: number`), stagger (`4.5 s` at `1.5×` damage multiplier), and attack hitbox/shockwave emissions.
  - `CombatSimulation`: `step(dt: number, input: CombatInput): SimEvent[]`, `resetDuel(): void`, `setLoadout(knightId: KnightId, weaponId: string): void`, `setArtifact(artifactId: ArtifactId): void`, `getSnapshot(): SimulationSnapshot`.
  - Exact tunable timings from spec: input buffer `0.18s`, coyote time `0.10s`, jump buffer `0.12s`, dodge i-frames `0.22s`, slow-mo `0.22×` for `0.65s`, hitstop (`0.035s` light, `0.065s` heavy/plunge, `0.12s` parry, `0.14s` burst), stagger `4.5s` (`1.5×` dmg), shockwave `maxClearHeight: 0.9`.

- [ ] **Step 1: Write failing tests in `tests/combat-simulation.test.ts` and `tests/vaelor-boss.test.ts`**
  Cover:
  - 4-hit light combo advances via `180 ms` input buffer; dodge & jump cancel recovery.
  - **Review Focus #1:** Attacking during Vaelor's active golden parry window *always* triggers `'parry'` even with `0` weapon affinity (never `'glance'`), applies `0.12s` hitstop, interrupts boss move, chunks posture, and heals `10%` max HP when `chalice_aurelia` is equipped.
  - Outside parry window, low affinity can trigger `'glance'` (injected RNG returns `0.01` -> `'glance'`), while `80+` affinity never glances.
  - Perfect dodge during active boss hitbox grants `0.65s` world slow-mo (`0.22×`), fills Concerto, and heals `5%` with `chalice_aurelia`.
  - **Review Focus #3:** Player jumped above `0.9 m` clears expanding low shockwave with zero damage; grounded player inside ring radius takes damage.
  - Air light triggers `'air_attack'`; air heavy dives straight into `'plunge'` and emits `'plunge_impact'` on touchdown.
  - **Review Focus #2:** Active knight reaching `0 HP` mid-air / mid-attack auto-swaps to surviving knight, clears hitstop & fall velocity, marks fallen knight `ko`, and only emits `'defeat'` when *both* knights hit `0 HP`.
  - `sunbound_signet` regenerates off-field knight at `3%/s`; `vespera_censer` gives `4` vials with `+25%` heal potency; drinking consumes 1 vial.
  - Vaelor transitions cleanly to Phase 2 below `55% HP`, emits `'phase2'`, and unlocks `meteor_leap` and `echo_crescent`.
  - Defeating boss awards bonus affinity XP and emits `'victory'`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `npx vitest run tests/combat-simulation.test.ts tests/vaelor-boss.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `types.ts`, `VaelorController.ts`, and `CombatSimulation.ts`**
  Keep zero Three.js imports inside `CombatSimulation.ts` and `VaelorController.ts` so they remain blazingly fast and unit-testable.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test && npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/game/combat src/game/enemies/VaelorController.ts tests/combat-simulation.test.ts tests/vaelor-boss.test.ts
  git commit -m "feat: add pure combat simulation, jump/plunge, parry/dodge, affinity, artifacts, and Vaelor AI"
  ```

---

### Task 4: Procedural PBR Textures, Stylized Cel/Rim Materials, Quality Presets & Post-Processing

**Files:**
- Create: `src/engine/render/quality.ts`
- Create: `src/engine/render/textures.ts`
- Create: `src/engine/render/materials.ts`
- Create: `src/engine/render/SceneRenderer.ts`
- Test: `tests/quality.test.ts`

**Interfaces:**
- Produces:
  - `QualityPreset`: `'ultra' | 'high' | 'balanced'`, `QualityConfig`, `QUALITY_CONFIGS`, `getQualityConfig(preset: QualityPreset): QualityConfig`
  - `PbrTextureSet`: `{ map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }`, `TextureLibrary`: `createTextureLibrary(): TextureLibrary` (generates brushed Damascus steel, hammered dark iron, tarnished gold filigree, carved weathered limestone, wet cracked cobblestone w/ puddles, stained glass, heraldic banner fabric; `.dispose()` cleans all textures)
  - `createStylizedArmorMaterial(opts)`, `createStoneMaterial(opts)`, `createEmissiveGlowMaterial(color, intensity)` (blending crisp metallic specular lobes with stepped cel terminator and temperature-split moonlight/ember Fresnel rim)
  - `SceneRenderer`: wraps `THREE.WebGLRenderer`, ACES Filmic tone mapping, `EffectComposer` + `UnrealBloomPass` + custom `ShaderPass` (vignette, slow-mo desaturation, parry chromatic pulse), `applyQuality(preset)`, `setAtmosphereEffects(vignette, slowMo, chromatic)`, `resize(w, h)`, `render()`, `dispose()`

- [ ] **Step 1: Write failing test `tests/quality.test.ts`**
  Assert `ultra` DPR cap `2.0` / shadows `2048`, `high` DPR cap `1.75` / shadows `1024`, `balanced` DPR cap `1.25` / shadows `1024`, and fallback for unknown preset returns `high`.

- [ ] **Step 2: Run test to verify failure**
  Run: `npx vitest run tests/quality.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `quality.ts`, `textures.ts`, `materials.ts`, and `SceneRenderer.ts`**
  Ensure textures use standard `document.createElement('canvas')` (no `OffscreenCanvas` worker assumption) and enable anisotropic filtering up to renderer max.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test && npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/engine/render tests/quality.test.ts
  git commit -m "feat: add procedural PBR textures, stylized cel-rim materials, quality presets, and post-FX"
  ```

---

### Task 5: Ruined Gothic Cathedral Courtyard 3D Scene & Atmosphere

**Files:**
- Create: `src/game/world/CathedralBuilder.ts`
- Create: `src/game/world/AtmosphereSystem.ts`

**Interfaces:**
- Consumes: Task 2 (`CATHEDRAL_COURTYARD_ZONE`), Task 4 (`TextureLibrary`, `createStoneMaterial`, `createStylizedArmorMaterial`)
- Produces:
  - `CathedralSceneHandle`: `{ group: THREE.Group; brazierLights: THREE.PointLight[]; bannerMeshes: THREE.Mesh[]; grappleRingMeshes: THREE.Mesh[]; dispose(): void }`
  - `buildCathedralCourtyard(textures: TextureLibrary): CathedralSceneHandle` (octagonal wet cobblestone courtyard, raised multi-step altar dais synced to `CATHEDRAL_COURTYARD_ZONE`, soaring Gothic pointed arches, ribbed buttresses, broken monumental rose window with luminous stained glass, 6 carved stone pillars w/ glowing iron grapple rings at anchor positions, flickering iron braziers, tattered swaying heraldic banners, broken cloister walls & distant silhouette gothic spires)
  - `AtmosphereSystem`: `update(dt: number, elapsed: number, phase2Intensity: number, triggerLightning?: boolean): number` (procedural storm sky dome w/ moonlight disc & lightning pulse, diagonal volumetric additive god-ray shafts through the rose window, instanced rain streaks & puddle ripples, drifting ash/ember motes; returns lightning flash intensity `0..1` for thunder sync)

- [ ] **Step 1: Implement `CathedralBuilder.ts`**
  Match pillar positions, dais height (`1.2 m`), and outer walls to `CATHEDRAL_COURTYARD_ZONE` constants so rendered geometry and collision surfaces never drift apart.

- [ ] **Step 2: Implement `AtmosphereSystem.ts`**
  Respect `QualityPreset` particle scaling (`rainCount`, `emberCount`, `godRays`).

- [ ] **Step 3: Typecheck & build check**
  Run: `npm run typecheck && npm run build`
  Expected: PASS with zero errors.

- [ ] **Step 4: Commit**
  ```bash
  git add src/game/world/CathedralBuilder.ts src/game/world/AtmosphereSystem.ts
  git commit -m "feat: build ruined Gothic cathedral courtyard with god-rays, rain, embers, and storm sky"
  ```

---

### Task 6: Verlet Cloth Capes, Weapon Meshes, Articulated Knight Rigs, Vaelor Boss Rig & `glTF` Loader

**Files:**
- Create: `src/engine/physics/VerletCloth.ts`
- Create: `src/game/assets/ModelLoader.ts`
- Create: `public/assets/models/manifest.json`
- Create: `src/game/characters/WeaponMeshes.ts`
- Create: `src/game/characters/KnightRig.ts`
- Create: `src/game/enemies/VaelorRig.ts`

**Interfaces:**
- Consumes: Task 1 (`KnightDefinition`, `WeaponDefinition`), Task 3 (`PlayerActionState`, `BossAttackId`), Task 4 (`TextureLibrary`, `createStylizedArmorMaterial`)
- Produces:
  - `VerletCloth`: pinned ribbon cloth grid reacting to world velocity, wind, jumps, and dashes with `.update(dt, anchorWorldPos, forwardDir, velocity, wind)` and `.dispose()`
  - `ModelLoader`: `loadOptionalGlb(key: string): Promise<THREE.Group | null>` checking `public/assets/models/manifest.json` cleanly with graceful null fallback
  - `WeaponMeshHandle`: `{ group: THREE.Group; hiltSocket: THREE.Object3D; tipSocket: THREE.Object3D; glowMaterial: THREE.MeshStandardMaterial }`, `createWeaponMesh(meshFactoryKey: string, textures: TextureLibrary): WeaponMeshHandle`
  - `KnightRig`: articulated multi-part knight armor (faceted cuirass, waist tassets, layered pauldrons, articulated limbs/greaves, sculpted sallet/winged/plumed helm, luminous visor slit, Verlet cape, weapon socket with live `setWeapon(weapon: WeaponDefinition)` swap), `update(dt, state, weaponFamily, animTime, moveSpeed, phase, flash)`
  - `VaelorRig`: ~3.4 m imposing black-iron horned templar w/ molten visor slit, ember fissures intensifying in Phase 2, colossal censer-greatsword w/ socket markers, tattered banner cape, converging golden parry halo ring (`setParryRing(active, progress)`), and attack poses synced to `VaelorController`

- [ ] **Step 1: Implement `VerletCloth.ts` and `ModelLoader.ts` + empty manifest `public/assets/models/manifest.json`**
- [ ] **Step 2: Implement `WeaponMeshes.ts`** (*Gilded Longsword* with fuller, winged crossguard, pommel, glowing edge; *Stormpiercer Lance* with fluted spiral cone, handguard shield, sapphire crackling core)
- [ ] **Step 3: Implement `KnightRig.ts` and `VaelorRig.ts`** with crisp, heroic medieval silhouettes and smooth sword vs. lance animation pose curves (including jump, air-attack, plunge dive, drink vial, dodge, skill, burst, and parry poses).
- [ ] **Step 4: Typecheck & build check**
  Run: `npm run typecheck && npm run build`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add public/assets/models src/engine/physics/VerletCloth.ts src/game/assets src/game/characters src/game/enemies/VaelorRig.ts
  git commit -m "feat: add Verlet capes, weapon meshes, articulated knights, Vaelor rig, and glTF loader"
  ```

---

### Task 7: Ribbon Trails, Combat VFX, Camera, Input Manager & Procedural Web Audio

**Files:**
- Create: `src/game/combat/TrailRibbon.ts`
- Create: `src/game/combat/VfxSystem.ts`
- Create: `src/game/camera/CombatCamera.ts`
- Create: `src/engine/input/InputManager.ts`
- Create: `src/game/audio/SoundEngine.ts`

**Interfaces:**
- Consumes: Task 2 (`ZoneCollisionWorld`), Task 3 (`ShockwaveRing`, `SimEvent`), Task 4 (`QualityPreset`)
- Produces:
  - `TrailRibbon`: samples `hiltSocket` & `tipSocket` world positions each frame to draw tapering additive sword/lance energy smears
  - `VfxSystem`: spawns/updates spark bursts, golden parry shockwave, expanding jumpable crimson floor rings, meteor/burst light pillars, converging thunder spears, afterimage clones on perfect dodge, emerald-gold heal motes, `GLANCE` metallic scrapes, grapple chain tether line, and plunge dust rings
  - `CombatCamera`: spring-damped third-person orbit, soft lock-on blending player + boss framing, dynamic FOV punch on dash/sprint, impact shake, Burst Ultimate swoop, arena wall clamping, responsive aspect framing (iPhone `19.5:9` & iPad `4:3`)
  - `InputManager`: unified Touch + Keyboard/Mouse + Gamepad API reading conflict-free bindings (`Space`=Jump, `Shift`/`C`=Dodge, `H`=Heal, `R`=Grapple, `1`/`2`=Swap, drag-to-orbit camera) + edge-triggered `consumeAction()` flags
  - `SoundEngine`: pure Web Audio API synthesizer unlocked safely on first gesture (whoosh, steel hit, glance scrape, parry bell-clang, perfect-dodge slow-mo sweep, bass drop, heal chime, jump/land scuff, grapple zip, rain ambience loop, distant thunder) + `setMuted()`

- [ ] **Step 1: Implement `TrailRibbon.ts` and `VfxSystem.ts`**
- [ ] **Step 2: Implement `CombatCamera.ts`**
- [ ] **Step 3: Implement `InputManager.ts` and `SoundEngine.ts`**
- [ ] **Step 4: Typecheck & build check**
  Run: `npm run typecheck && npm run build`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/game/combat/TrailRibbon.ts src/game/combat/VfxSystem.ts src/game/camera src/engine/input src/game/audio
  git commit -m "feat: add weapon trails, VFX, combat camera, unified input, and Web Audio synth"
  ```

---

### Task 8: GameEngine Wiring, Medieval HUD, Armory Loadout Drawer, Touch Controls & Entrypoint

**Files:**
- Create: `src/game/GameEngine.ts`
- Create: `src/ui/templates.ts`
- Create: `src/ui/HudController.ts`
- Create: `src/styles/main.css`
- Create: `src/main.ts`

**Interfaces:**
- Consumes: Tasks 1–7
- Produces:
  - `GameEngine`: owns live 3D title showcase (heroic posed knights in rain/god-rays), transitions smoothly into duel (`startDuel()`), runs fixed-timestep `1/60s` loop synced with `CombatSimulation`, updates all rigs/VFX/trails/camera/audio/persistence, handles pause/resume/rematch, `equipWeapon(knightId, weaponId)`, `equipArtifact(artifactId)`, `setQuality(preset)`, `setMuted(muted)`, and clean `dispose()`.
  - `HudController`: manages Title screen, Armory/Loadout modal (swap `Gilded Longsword` / `Stormpiercer Lance` on either knight, view affinity XP bar, rank badge, damage %, miss %, pick healing artifact), slim in-game HUD (Boss HP + Posture, Knight swap portraits w/ HP arc, KO state, weapon emblem, Concerto swap ring, Crimson Vial badge & count, combo counter, floating callouts `PARRY!`, `PERFECT DODGE`, `GLANCE`, `INTRO STRIKE`, `STAGGERED`, `AFFINITY UP!`), responsive safe-area-aware touch joystick + right-thumb arc (**Attack, Heavy, Jump, Dodge, Skill, Burst, Grapple, Lock-On**), Pause/Settings/Controls legend, Victory/Defeat summary overlay with affinity XP gained & instant Rematch.

- [ ] **Step 1: Implement `GameEngine.ts`**
- [ ] **Step 2: Implement `src/ui/templates.ts`, `src/ui/HudController.ts`, `src/styles/main.css`, and `src/main.ts`**
  Ensure zero external Google Font links (use refined medieval-styled serif system stack + crisp inline SVG emblems). Honor `env(safe-area-inset-*)`. Keep touch controls ergonomic on `844×390` iPhone landscape and `1024×768` iPad landscape, and gracefully hide/toggle touch overlays on non-touch desktop (with a Settings toggle to preview touch controls).
- [ ] **Step 3: Typecheck, unit tests, and production build**
  Run: `npm test && npm run typecheck && npm run build`
  Expected: PASS with zero errors.
- [ ] **Step 4: Commit**
  ```bash
  git add src/game/GameEngine.ts src/ui src/styles src/main.ts index.html
  git commit -m "feat: wire GameEngine with medieval HUD, Armory loadout drawer, and iOS touch controls"
  ```

---

### Task 9: Capacitor iOS Project, App Icons, GitHub Actions `.ipa` & Web CI Workflows, README

**Files:**
- Create: `capacitor.config.ts`
- Create: `public/assets/icons/icon-1024.png` (generated dark Gothic crown emblem)
- Create: `public/assets/icons/splash.png`
- Create: `ios/` (Capacitor iOS Xcode project initialized via `npx cap add ios`, configured for `IPHONEOS_DEPLOYMENT_TARGET = 16.4`, `TARGETED_DEVICE_FAMILY = 1,2`, `UIRequiresFullScreen = true`, landscape locked, hidden status bar)
- Create: `.github/workflows/web-ci.yml`
- Create: `.github/workflows/ios-ipa.yml`
- Create: `README.md`

- [ ] **Step 1: Create `capacitor.config.ts` and generate local Gothic crown icon/splash PNGs**
  Use a clean Node/Python script (stored under scratch or `scripts/`) to generate high-resolution `1024×1024` icon and `2732×2732` dark splash PNGs with no external downloads.
- [ ] **Step 2: Initialize Capacitor iOS project (`npx cap add ios`) and configure `Info.plist`, `project.pbxproj`, and AppIcon assets**
  Lock orientations to `UIInterfaceOrientationLandscapeLeft` & `UIInterfaceOrientationLandscapeRight`, set `UIStatusBarHidden = true`, `UIViewControllerBasedStatusBarAppearance = false`, `UIRequiresFullScreen = true`, `IPHONEOS_DEPLOYMENT_TARGET = 16.4`, `TARGETED_DEVICE_FAMILY = 1,2`. Run `npx cap sync ios`.
- [ ] **Step 3: Author `.github/workflows/web-ci.yml` and `.github/workflows/ios-ipa.yml`**
  `ios-ipa.yml` on `macos-latest`: `npm ci` → `npm test` → `npm run build` → `npx cap sync ios` → `xcodebuild archive -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath build/App.xcarchive CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""` → copy `build/App.xcarchive/Products/Applications/App.app` into `Payload/` → zip to `AshenCrown-unsigned.ipa` → `actions/upload-artifact@v4`. Also document optional signed build secrets clearly in `README.md`.
- [ ] **Step 4: Write `README.md`**
  Include controls, downloading `AshenCrown-unsigned.ipa` from Actions, sideloading via AltStore / SideStore / Sideloadly, and how to extend weapons (`src/game/data/weapons.ts`), knights, artifacts, zones, and `public/assets/models/manifest.json`.
- [ ] **Step 5: Verify build & commit**
  Run: `npm test && npm run typecheck && npm run build && npx cap sync ios`
  Commit:
  ```bash
  git add capacitor.config.ts public/assets/icons ios .github README.md
  git commit -m "chore: add Capacitor iOS wrapper, generated icons, CI workflows, and README"
  ```

---

### Task 10: Live Visual Inspection, Polish Pass, Push to GitHub & Verify `.ipa` CI Run

- [ ] **Step 1: Start local dev/preview server (`IsDaemon: true`)**
  Serve built `dist/` (`npx vite preview --port 4173 --strictPort`).
- [ ] **Step 2: Inspect live rendered game via `browser` subagent**
  Capture & verify:
  - Title screen at desktop landscape (`1280×720`) — cathedral arches, god-rays, rain, hero knights, crisp title & CTA.
  - Armory/Loadout drawer — swap weapon between Alden & Isolde, verify affinity bar/stats update, select healing artifact.
  - Active combat — boss & knight visibility, parry ring/telegraph readability, HUD alignment, Jump/attack/dodge response, zero JS console/WebGL errors.
  - Mobile landscape viewport (`844×390`) — touch joystick + right-thumb arc (**including Jump & Vial**), no clipping/overlap!
- [ ] **Step 3: Fix any visual, layout, shader, or combat issues found & re-verify**
  Run `npm test && npm run typecheck && npm run build && npx cap sync ios` after any edits and commit fixes cleanly.
- [ ] **Step 4: Push `main` to `https://github.com/benjamin-brinkerhoff/ashen-crown`**
  Run: `git push -u origin main`
- [ ] **Step 5: Monitor GitHub Actions (`web-ci.yml` & `ios-ipa.yml`) and confirm `AshenCrown-unsigned.ipa` artifact uploads green**
  Run: `gh run list --repo benjamin-brinkerhoff/ashen-crown --limit 5` (and inspect logs / fix any Xcode/CI issues if a run fails!).
