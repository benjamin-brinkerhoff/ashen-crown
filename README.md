# Ashen Crown

A medieval European 3D action RPG for iOS inspired by *Wuthering Waves* — built with **Three.js**, **TypeScript**, **Vite**, and **Capacitor iOS**, with an automated GitHub Actions macOS workflow that compiles an installable **unsigned `.ipa`**.

## Features

- **Oakhaven Village (Starting Area):** Golden-dusk medieval village hub featuring timber-framed cottages with glowing windows and chimneys, a central stone well, market stalls, a shallow brook crossed by a raised arched wooden footbridge, stylized pines, distant **Ruined Cathedral** spires, a **Blacksmith Forge** (opens Armory & Relics), a **Healing Shrine** (full party heal + refills Crimson Vials), a **Training Dummy** (practice combos & earn weapon affinity XP safely), and a glowing **North Gate portal** leading directly to the boss courtyard (with a return portal back!).
- **Ruined Gothic Cathedral Boss Arena:** Storm-lit sky dome with lightning flashes synced to distant thunder, volumetric god-rays pouring through a broken stained-glass rose window, rain streaks, wet cobblestone reflections, flickering iron braziers, swaying heraldic banners, distant castle spires, raised multi-step altar dais, and 6 stone grapple pillars.
- **Stylized PBR + Cel-Rim Shaders & Post-FX:** Procedural Damascus steel, hammered dark iron, tarnished gold, carved limestone, wet cobblestone, and stained-glass PBR textures, dual-temperature Fresnel rim lighting, ACES Filmic tone mapping, selective HDR bloom, and dynamic slow-mo / parry chromatic vignette.
- **Two Swappable Knights & Free Weapon Switching + Affinity Mastery:**
  - **Ser Alden (*Gilded Bastion*)** — starts *Master (85)* in Swords, *Familiar (35)* in Lances.
  - **Lady Isolde (*Storm Lancer*)** — starts *Master (85)* in Lances, *Familiar (35)* in Swords.
  - Freely equip **Gilded Longsword** or **Stormpiercer Lance** on either knight in the **Armory**. Low-affinity weapons deal less damage (`0.62×` → `1.12×`) and trigger visible `GLANCE` misses (`32%` → `0%`, never blocking a golden-ring Parry!). Using any weapon builds persistent affinity XP saved in `localStorage`.
- **Smooth Combat + Free Jump & Plunge Slams:** 4-hit combos with 180 ms input buffering, cancel windows, hitstop freeze-frames, **Perfect Dodge** slow-mo (`0.22×`), **Golden-Ring Parry** (`120 ms` hitstop + bell-clang + heavy boss stagger), **Resonance Skill**, **Burst Ultimate**, **Quick-Swap Intro/Outro Strike**, **Grapple Hook**, and **Free Jump** (`Space` / Jump button) that genuinely clears low boss shockwaves plus mid-air attacks & **Plunge Slams**.
- **Per-Knight HP, Crimson Vials & Healing Artifacts:** Individual HP pools with auto-swap on KO (defeat only when both knights fall), limited **Crimson Vials**, and 3 equippable starter artifacts (*Chalice of Saint Aurelia*, *Sunbound Amber Signet*, *Vespera's Silver Censer*).
- **Open-World-Ready Multi-Level Architecture:** `ZoneManager` + `ZoneCollisionWorld` supporting stacked walkable surfaces (dais, stairs, bridges, balconies, crypts) and pluggable `glTF/GLB` drop-in models.

## Controls

| Action | iOS Touch | Desktop | Gamepad |
| --- | --- | --- | --- |
| Move | Left Joystick | `WASD` / Arrows | Left Stick |
| Camera Orbit | Drag open screen | Mouse Drag | Right Stick |
| Attack | `ATK` | `LMB` / `J` | `X` / Square |
| Heavy / Plunge (Air) | `HEAVY` | `RMB` / `K` | `Y` / Triangle |
| Jump | `JUMP` | `Space` | `A` / Cross |
| Dodge (Perfect Dodge) | `DODGE` | `Shift` / `C` | `B` / Circle |
| Resonance Skill | `SKILL` | `E` | `RB` |
| Burst Ultimate | `BURST` | `Q` | `LB` |
| Grapple Hook | `HOOK` | `R` | `RT` |
| Crimson Vial Heal | Vial Button | `H` | `D-Pad Up` |
| Swap Knight | Knight Portrait | `1` / `2` | `D-Pad Left/Right` |
| Lock-On | `◎` | `Tab` / `F` | `R3` |
| Pause / Armory | `II` | `Esc` | — |

## Downloading & Installing the iOS `.ipa`

1. Open the **Actions** tab of this repository on GitHub.
2. Click the latest green **Build iOS IPA (Unsigned)** workflow run.
3. Under **Artifacts**, download **`AshenCrown-unsigned-ipa`** and unzip it to get `AshenCrown-unsigned.ipa`.
4. Install it on your iPhone/iPad using a sideloader (no paid Apple Developer account required):
   - **AltStore / SideStore** (free Apple ID, 7-day auto-refresh)
   - **Sideloadly** (Mac or Windows, drag & drop the `.ipa`)
   - **TrollStore** (on supported iOS versions)

> **Optional Signed Builds:** To produce a signed `.ipa` for TestFlight or Ad Hoc distribution in CI, add your Apple Developer signing certificate (`.p12`), password, and provisioning profile as GitHub Actions secrets and remove `CODE_SIGNING_ALLOWED=NO` in `.github/workflows/ios-ipa.yml`.

## Local Development

```bash
npm install
npm run dev        # local Vite server
npm test           # Vitest unit tests (31+ tests)
npm run typecheck  # strict TypeScript check
npm run build      # production bundle -> dist/
npx cap sync ios   # sync web build into Capacitor iOS Xcode project
```

## Extending the Game

- **Add New Weapons (Mace, Hammer, Axe, Greatsword, Rapier, Halberd, Flail):** Extend `WEAPON_REGISTRY` in `src/game/data/weapons.ts` and add a matching mesh builder in `src/game/characters/WeaponMeshes.ts`. All `WeaponFamily` affinity slots are already wired!
- **Add New Knights:** Add an entry in `src/game/data/knights.ts`.
- **Add New Open-World Zones:** Implement a `ZoneDefinition` with stacked `WalkableSurface`s and `ZonePortal`s in `src/game/world/zones/` and register it with `ZoneManager`.
- **Drop in High-Detail Rigged 3D Models:** Place `.glb` files in `public/assets/models/` and map keys (`alden`, `isolde`, `vaelor`, weapon keys) inside `public/assets/models/manifest.json`.
