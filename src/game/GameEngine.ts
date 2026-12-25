import * as THREE from 'three';
import { InputManager } from '../engine/input/InputManager';
import { ZoneCollisionWorld } from '../engine/physics/ZoneCollisionWorld';
import { SceneRenderer } from '../engine/render/SceneRenderer';
import { createTextureLibrary, type TextureLibrary } from '../engine/render/textures';
import { ModelLoader } from './assets/ModelLoader';
import { SoundEngine } from './audio/SoundEngine';
import { CombatCamera } from './camera/CombatCamera';
import { KnightRig } from './characters/KnightRig';
import { CombatSimulation } from './combat/CombatSimulation';
import { TrailRibbon } from './combat/TrailRibbon';
import type { SimEvent, SimulationSnapshot } from './combat/types';
import { VfxSystem } from './combat/VfxSystem';
import type { ArtifactId } from './data/healing';
import { KNIGHT_ROSTER, getKnightById, type KnightId } from './data/knights';
import { getWeaponById } from './data/weapons';
import { VaelorRig } from './enemies/VaelorRig';
import {
  loadSaveState,
  persistSaveState,
  type QualityPreset,
  type SaveState,
} from './storage/saveStore';
import { AtmosphereSystem } from './world/AtmosphereSystem';
import { buildCathedralCourtyard, type CathedralSceneHandle } from './world/CathedralBuilder';
import { buildOakhavenVillage, type VillageSceneHandle } from './world/VillageBuilder';
import type { ZoneDefinition } from './world/ZoneDefinition';
import { ZoneManager } from './world/ZoneManager';
import { CATHEDRAL_COURTYARD_ZONE } from './world/zones/cathedralCourtyard';
import { OAKHAVEN_VILLAGE_ZONE } from './world/zones/oakhavenVillage';

export type GameMode = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface HudCallbacks {
  onSnapshot(snap: SimulationSnapshot, mode: GameMode, lockOn: boolean, fps: number): void;
  onCallout(text: string, color: string): void;
  onSaveChanged(save: SaveState): void;
  onOpenArmory(): void;
}

export class GameEngine {
  public readonly renderer: SceneRenderer;
  public readonly textures: TextureLibrary;
  public readonly input: InputManager;
  public readonly sound: SoundEngine;
  public readonly zoneManager: ZoneManager;
  public readonly modelLoader: ModelLoader;
  private cathedral: CathedralSceneHandle | null = null;
  private village: VillageSceneHandle | null = null;
  private activeZone: ZoneDefinition;
  private readonly atmosphere: AtmosphereSystem;
  private readonly vfx: VfxSystem;
  private readonly trails: TrailRibbon;
  private readonly bossTrail: TrailRibbon;
  private readonly combatCam: CombatCamera;
  private readonly knights: Record<KnightId, KnightRig>;
  private readonly vaelorRig: VaelorRig;
  private collisionWorld: ZoneCollisionWorld;
  private readonly sim: CombatSimulation;
  private save: SaveState;
  private mode: GameMode = 'title';
  private lockOn = true;
  private rafId = 0;
  private lastTs = 0;
  private accumulator = 0;
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private chromaticPulse = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    private readonly callbacks: HudCallbacks,
  ) {
    this.save = loadSaveState();
    this.renderer = new SceneRenderer(container, this.save.quality);
    this.textures = createTextureLibrary();
    this.input = new InputManager();
    this.sound = new SoundEngine();
    this.sound.setMuted(this.save.muted);
    this.modelLoader = new ModelLoader();

    // Register interconnected zones — Oakhaven Village is the default starting area
    this.zoneManager = new ZoneManager();
    this.zoneManager.register(OAKHAVEN_VILLAGE_ZONE);
    this.zoneManager.register(CATHEDRAL_COURTYARD_ZONE);
    this.activeZone = this.zoneManager.load(OAKHAVEN_VILLAGE_ZONE.id);

    this.atmosphere = new AtmosphereSystem(this.renderer.scene, this.renderer.getQuality());
    this.vfx = new VfxSystem(this.renderer.scene);
    this.trails = new TrailRibbon(this.renderer.scene);
    this.bossTrail = new TrailRibbon(this.renderer.scene);
    this.bossTrail.setPalette('#ff8438', '#ff2d1f');
    this.combatCam = new CombatCamera();

    this.collisionWorld = new ZoneCollisionWorld(
      this.activeZone.surfaces,
      this.activeZone.walls,
      this.activeZone.arenaRadius,
      this.activeZone.wallBoxes,
    );
    this.sim = new CombatSimulation(this.collisionWorld, this.activeZone, this.save);

    const aldenDef = getKnightById('alden');
    const isoldeDef = getKnightById('isolde');
    this.knights = {
      alden: new KnightRig(aldenDef, getWeaponById(this.save.loadout.alden), this.textures, this.renderer.scene),
      isolde: new KnightRig(isoldeDef, getWeaponById(this.save.loadout.isolde), this.textures, this.renderer.scene),
    };
    this.vaelorRig = new VaelorRig(this.textures, this.renderer.scene);

    this.mountActiveZoneScene();
    this.positionTitleShowcase();
    this.combatCam.snapTitleCamera(this.renderer.camera, this.activeZone.zoneMode === 'hub');
    this.syncTrailPalette();

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.lastTs = performance.now();
    this.callbacks.onSaveChanged(this.save);
    this.callbacks.onSnapshot(this.sim.getSnapshot(), this.mode, this.lockOn, this.currentFps);
    this.rafId = requestAnimationFrame(this.loop);
  }

  private mountActiveZoneScene(): void {
    if (this.cathedral) {
      this.cathedral.group.removeFromParent();
      this.cathedral.dispose();
      this.cathedral = null;
    }
    if (this.village) {
      this.village.dispose();
      this.village = null;
    }

    const isHub = this.activeZone.zoneMode === 'hub';
    this.atmosphere.applyBiome(this.activeZone.biome, isHub);
    this.vaelorRig.root.visible = !isHub;
    this.vaelorRig.cape.mesh.visible = !isHub;

    if (this.activeZone.id === 'oakhaven_village') {
      this.village = buildOakhavenVillage(this.textures);
      this.renderer.scene.add(this.village.group);
    } else {
      this.cathedral = buildCathedralCourtyard(this.textures);
      this.renderer.scene.add(this.cathedral.group);
    }
  }

  loadZone(zoneId: string, spawnPos?: { x: number; y: number; z: number }): void {
    this.persistAffinities();
    this.activeZone = this.zoneManager.load(zoneId);
    this.collisionWorld = new ZoneCollisionWorld(
      this.activeZone.surfaces,
      this.activeZone.walls,
      this.activeZone.arenaRadius,
      this.activeZone.wallBoxes,
    );
    this.vfx.clear();
    this.trails.clear();
    this.bossTrail.clear();
    this.mountActiveZoneScene();
    this.sim.transitionToZone(this.collisionWorld, this.activeZone, spawnPos);
    const snap = this.sim.getSnapshot();
    if (this.activeZone.zoneMode === 'hub') {
      this.combatCam.yaw = 0; // Face north toward Cathedral Gate
      this.combatCam.pitch = 0.25;
      this.callbacks.onCallout('OAKHAVEN VILLAGE', '#ffd985');
    } else {
      this.combatCam.reset(snap.player.x, snap.player.z, snap.boss.x, snap.boss.z);
      this.vaelorRig.cape.reset(
        new THREE.Vector3(snap.boss.x, snap.boss.y + 2.75, snap.boss.z - 0.55),
        new THREE.Vector3(0, 0, -1),
      );
      this.callbacks.onCallout('RUINED CATHEDRAL', '#9dc9ff');
    }
    this.knights[snap.activeKnightId].cape.reset(
      new THREE.Vector3(snap.player.x, snap.player.y + 1.5, snap.player.z),
      new THREE.Vector3(0, 0, 1),
    );
    this.mode = 'playing';
    this.callbacks.onSnapshot(snap, this.mode, this.lockOn, this.currentFps);
  }

  triggerInteractOrPortal(): void {
    const snap = this.sim.getSnapshot();
    if (snap.nearbyInteractable?.kind === 'armory') {
      this.mode = 'paused';
      this.callbacks.onSnapshot(snap, this.mode, this.lockOn, this.currentFps);
      this.callbacks.onOpenArmory();
      return;
    }
    if (snap.nearbyInteractable?.kind === 'shrine') {
      const events = this.sim.interactAtCurrentPoint();
      this.processEvents(events);
      this.callbacks.onCallout('SHRINE RESTORED · VIALS FULL', '#78f5b2');
      this.callbacks.onSnapshot(this.sim.getSnapshot(), this.mode, this.lockOn, this.currentFps);
      return;
    }
    if (snap.nearbyPortal) {
      const portalDef = this.activeZone.portals.find((p) => p.id === snap.nearbyPortal?.id);
      if (portalDef) {
        this.loadZone(portalDef.targetZoneId, portalDef.spawnPosition);
      }
    }
  }

  private handleResize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
    this.callbacks.onSaveChanged(this.save);
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.persistAffinities();
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.callbacks.onSnapshot(this.sim.getSnapshot(), this.mode, this.lockOn, this.currentFps);
      }
    }
  };

  private positionTitleShowcase(): void {
    this.knights.alden.setVisible(true);
    this.knights.isolde.setVisible(true);
    if (this.activeZone.zoneMode === 'hub') {
      this.knights.alden.root.position.set(-2.3, 0, 11.4);
      this.knights.alden.root.rotation.y = 0.28;
      this.knights.isolde.root.position.set(2.3, 0, 11.6);
      this.knights.isolde.root.rotation.y = -0.28;
      this.knights.alden.cape.reset(new THREE.Vector3(-2.3, 1.6, 11.0), new THREE.Vector3(0, 0, -1));
      this.knights.isolde.cape.reset(new THREE.Vector3(2.3, 1.6, 11.2), new THREE.Vector3(0, 0, -1));
    } else {
      this.knights.alden.root.position.set(-2.1, 0, 5.2);
      this.knights.alden.root.rotation.y = Math.PI - 0.16;
      this.knights.isolde.root.position.set(2.2, 0, 5.8);
      this.knights.isolde.root.rotation.y = Math.PI + 0.18;
      this.knights.alden.cape.reset(new THREE.Vector3(-2.1, 1.6, 5.0), new THREE.Vector3(0, 0, 1));
      this.knights.isolde.cape.reset(new THREE.Vector3(2.2, 1.6, 5.6), new THREE.Vector3(0, 0, 1));
      this.vaelorRig.root.position.set(0, 0, -5.8);
      this.vaelorRig.root.rotation.y = 0;
    }
  }

  private syncTrailPalette(): void {
    const snap = this.sim.getSnapshot();
    const w = getWeaponById(snap.player.activeWeaponId);
    this.trails.setPalette(w.trailPrimary, w.trailSecondary);
  }

  getSaveState(): SaveState {
    return this.save;
  }

  startDuel(): void {
    this.sound.unlock();
    this.sim.resetDuel();
    this.vfx.clear();
    this.trails.clear();
    this.bossTrail.clear();
    const snap = this.sim.getSnapshot();
    if (this.activeZone.zoneMode === 'hub') {
      this.combatCam.yaw = 0;
      this.combatCam.pitch = 0.25;
    } else {
      this.combatCam.reset(snap.player.x, snap.player.z, snap.boss.x, snap.boss.z);
    }
    for (const k of KNIGHT_ROSTER) {
      this.knights[k.id].setVisible(k.id === snap.activeKnightId);
    }
    this.knights[snap.activeKnightId].cape.reset(
      new THREE.Vector3(snap.player.x, snap.player.y + 1.5, snap.player.z),
      new THREE.Vector3(0, 0, 1),
    );
    this.syncTrailPalette();
    this.mode = 'playing';
    this.callbacks.onSnapshot(snap, this.mode, this.lockOn, this.currentFps);
  }

  togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.persistAffinities();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
    }
    this.callbacks.onSnapshot(this.sim.getSnapshot(), this.mode, this.lockOn, this.currentFps);
  }

  returnToTitle(): void {
    this.persistAffinities();
    this.mode = 'title';
    this.vfx.clear();
    this.trails.clear();
    this.bossTrail.clear();
    this.positionTitleShowcase();
    this.combatCam.snapTitleCamera(this.renderer.camera, this.activeZone.zoneMode === 'hub');
    this.callbacks.onSnapshot(this.sim.getSnapshot(), this.mode, this.lockOn, this.currentFps);
  }

  equipWeapon(knightId: KnightId, weaponId: string): void {
    const w = getWeaponById(weaponId);
    this.save.loadout[knightId] = w.id;
    this.sim.setLoadout(knightId, w.id);
    this.knights[knightId].setWeapon(w);
    this.syncTrailPalette();
    persistSaveState(this.save);
    this.callbacks.onSaveChanged(this.save);
  }

  equipArtifact(artifactId: ArtifactId): void {
    this.save.equippedArtifact = artifactId;
    this.sim.setArtifact(artifactId);
    persistSaveState(this.save);
    this.callbacks.onSaveChanged(this.save);
    this.callbacks.onSnapshot(this.sim.getSnapshot(), this.mode, this.lockOn, this.currentFps);
  }

  setQuality(preset: QualityPreset): void {
    this.save.quality = preset;
    this.renderer.applyQuality(preset);
    this.atmosphere.applyQuality(this.renderer.getQuality());
    persistSaveState(this.save);
    this.callbacks.onSaveChanged(this.save);
  }

  setMuted(muted: boolean): void {
    this.save.muted = muted;
    this.sound.setMuted(muted);
    persistSaveState(this.save);
    this.callbacks.onSaveChanged(this.save);
  }

  setShowTouchControls(mode: boolean | 'auto'): void {
    this.save.showTouchControls = mode;
    persistSaveState(this.save);
    this.callbacks.onSaveChanged(this.save);
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.elapsed += rawDt;

    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.input.consumePause()) {
      if (this.mode === 'playing' || this.mode === 'paused') {
        this.togglePause();
      }
    }

    if (this.mode === 'playing' && this.input.consumeInteract()) {
      this.triggerInteractOrPortal();
    }

    if (this.input.consumeLockToggle()) {
      this.lockOn = !this.lockOn;
    }

    const orbit = this.input.consumeOrbitDelta();
    if (this.mode === 'playing') {
      this.combatCam.addOrbitDelta(orbit.dx, orbit.dy);
    }

    // Update active environment animations
    if (this.village) {
      this.village.update(rawDt, this.elapsed);
    }
    if (this.cathedral) {
      for (let i = 0; i < this.cathedral.brazierLights.length; i++) {
        const flick = Math.sin(this.elapsed * 9.3 + i * 2.1) * 2.2 + Math.cos(this.elapsed * 14.7 + i) * 1.1;
        this.cathedral.brazierLights[i].intensity = 13.5 + flick;
      }
      for (let i = 0; i < this.cathedral.brazierFlames.length; i++) {
        const f = this.cathedral.brazierFlames[i];
        const sc = 0.92 + Math.sin(this.elapsed * 12 + i * 1.7) * 0.14;
        f.scale.set(sc, 0.95 + Math.cos(this.elapsed * 16 + i) * 0.22, sc);
      }
      for (let i = 0; i < this.cathedral.bannerMeshes.length; i++) {
        const b = this.cathedral.bannerMeshes[i];
        b.rotation.z = Math.sin(this.elapsed * 1.8 + i * 1.2) * 0.08;
      }
    }

    const snap = this.sim.getSnapshot();
    const isHub = this.activeZone.zoneMode === 'hub';
    const phase2Intensity = !isHub && snap.boss.phase === 2 ? 1.0 : 0.0;
    const thunder = this.atmosphere.update(rawDt, this.elapsed, phase2Intensity);
    if (thunder && this.mode !== 'paused') {
      this.sound.playThunder();
    }

    if (this.mode === 'title') {
      this.knights.alden.update(rawDt, this.elapsed, 'idle', getWeaponById(this.save.loadout.alden).family, 0, 1, 0, 0, false);
      this.knights.isolde.update(rawDt, this.elapsed, 'idle', getWeaponById(this.save.loadout.isolde).family, 0, 1, 0, 0, false);
      if (!isHub) {
        this.vaelorRig.update(rawDt, this.elapsed, { ...snap.boss, x: 0, y: 0, z: -5.8, facing: 0, parryActive: false }, this.renderer.camera.position);
      }
      this.combatCam.updateTitleCamera(this.renderer.camera, this.elapsed, isHub);
      this.renderer.setAtmosphereEffects(isHub ? 0.24 : 0.38, 0, 0);
      this.renderer.render();
      return;
    }

    if (this.mode === 'playing') {
      this.accumulator += rawDt;
      const fixedDt = 1 / 60;
      const allEvents: SimEvent[] = [];
      while (this.accumulator >= fixedDt) {
        const combatInput = this.input.consumeCombatInput(this.combatCam.yaw);
        const events = this.sim.step(fixedDt, combatInput);
        allEvents.push(...events);
        this.accumulator -= fixedDt;
      }
      this.processEvents(allEvents);
    }

    const liveSnap = this.sim.getSnapshot();
    const liveIsHub = liveSnap.zoneMode === 'hub';

    for (const k of KNIGHT_ROSTER) {
      this.knights[k.id].setVisible(k.id === liveSnap.activeKnightId);
    }
    const activeRig = this.knights[liveSnap.activeKnightId];
    activeRig.root.position.set(liveSnap.player.x, liveSnap.player.y, liveSnap.player.z);
    activeRig.root.rotation.y = liveSnap.player.facing;
    activeRig.update(
      this.mode === 'paused' ? 0 : rawDt,
      this.elapsed,
      liveSnap.player.action,
      liveSnap.player.activeWeaponFamily,
      liveSnap.player.actionTime,
      liveSnap.player.actionDuration,
      liveSnap.player.comboStep,
      liveSnap.player.moveSpeed,
      liveSnap.player.outroBuffTimer > 0,
    );

    const emitTrail =
      liveSnap.player.action === 'attack' ||
      liveSnap.player.action === 'heavy' ||
      liveSnap.player.action === 'air_attack' ||
      liveSnap.player.action === 'plunge' ||
      liveSnap.player.action === 'skill' ||
      liveSnap.player.action === 'intro' ||
      liveSnap.player.action === 'burst';
    const wHandle = activeRig.getWeaponHandle();
    this.trails.update(rawDt, wHandle.hiltSocket, wHandle.tipSocket, emitTrail && this.mode === 'playing');

    if (!liveIsHub) {
      this.vaelorRig.update(
        this.mode === 'paused' ? 0 : rawDt * liveSnap.worldTimeScale,
        this.elapsed,
        liveSnap.boss,
        this.renderer.camera.position,
      );
      this.bossTrail.update(
        rawDt,
        this.vaelorRig.swordHiltSocket,
        this.vaelorRig.swordTipSocket,
        liveSnap.boss.attackState === 'active' && this.mode === 'playing',
      );
    } else {
      this.bossTrail.clear();
    }

    this.vfx.syncShockwaves(liveSnap.shockwaves);
    this.vfx.syncFlameWaves(liveSnap.flameWaves);
    this.vfx.update(this.mode === 'paused' ? 0 : rawDt);

    this.combatCam.updateCombat(
      rawDt,
      this.renderer.camera,
      liveSnap.player.x,
      liveSnap.player.y,
      liveSnap.player.z,
      liveSnap.boss.x,
      liveSnap.boss.y,
      liveSnap.boss.z,
      !liveIsHub && this.lockOn,
      liveSnap.player.action === 'burst',
      this.activeZone.arenaRadius,
      liveSnap.slowMoTimer > 0,
    );

    this.chromaticPulse = Math.max(0, this.chromaticPulse - rawDt * 2.8);
    const slowMoFx = liveSnap.slowMoTimer > 0 ? Math.min(1, liveSnap.slowMoTimer * 3) : 0;
    const vig = liveSnap.player.action === 'burst' ? 0.56 : (liveIsHub ? 0.22 : 0.34) + slowMoFx * 0.22;
    this.renderer.setAtmosphereEffects(vig, slowMoFx, this.chromaticPulse);

    if (liveSnap.outcome === 'victory' && this.mode === 'playing') {
      this.mode = 'victory';
      this.persistAffinities();
    } else if (liveSnap.outcome === 'defeat' && this.mode === 'playing') {
      this.mode = 'defeat';
      this.persistAffinities();
    }

    this.callbacks.onSnapshot(liveSnap, this.mode, this.lockOn, this.currentFps);
    this.renderer.render();
  };

  private persistAffinities(): void {
    const live = this.sim.getAffinities();
    this.save.affinities = {
      alden: structuredClone(live.alden),
      isolde: structuredClone(live.isolde),
    };
    persistSaveState(this.save);
    this.callbacks.onSaveChanged(this.save);
  }

  private processEvents(events: SimEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'portal') {
        this.loadZone(ev.portal.targetZoneId, ev.portal.spawnPosition);
        return;
      } else if (ev.type === 'hit') {
        this.sound.playHit(!!ev.heavy);
        this.vfx.spawnSparks(ev.x, ev.y, ev.z, ev.heavy ? '#ffd97a' : '#fff0c4', ev.heavy ? 18 : 10, ev.heavy ? 13 : 9);
        this.combatCam.addShake(ev.heavy ? 0.42 : 0.16);
        if (this.village) this.village.triggerDummyHit();
      } else if (ev.type === 'glance') {
        this.sound.playGlance();
        this.vfx.spawnSparks(ev.x, ev.y, ev.z, '#a8b8d0', 8, 7);
        this.callbacks.onCallout(`GLANCE ${ev.damage}`, '#b8c8df');
        if (this.village) this.village.triggerDummyHit();
      } else if (ev.type === 'parry') {
        this.sound.playParry();
        this.vfx.spawnSparks(ev.x, ev.y, ev.z, '#ffe46e', 28, 16);
        this.vfx.spawnRingBurst(ev.x, ev.y, ev.z, '#ffe87c', 20, true);
        this.combatCam.addShake(0.75);
        this.combatCam.addFovKick(7);
        this.chromaticPulse = 1.0;
        this.callbacks.onCallout('PARRY!', '#ffe066');
        if (ev.healAmount > 0) this.vfx.spawnHealMotes(ev.x, ev.y - 0.6, ev.z);
      } else if (ev.type === 'perfect_dodge') {
        this.sound.playPerfectDodge();
        this.vfx.spawnRingBurst(ev.x, ev.y, ev.z, '#89dcff', 14, true);
        this.combatCam.addFovKick(6);
        this.callbacks.onCallout('PERFECT DODGE', '#80dbff');
        if (ev.healAmount > 0) this.vfx.spawnHealMotes(ev.x, ev.y - 0.6, ev.z);
      } else if (ev.type === 'stagger') {
        this.sound.playParry();
        this.vfx.spawnRingBurst(ev.x, ev.y + 1.2, ev.z, '#ffb347', 22, false);
        this.combatCam.addShake(0.65);
        this.callbacks.onCallout('STAGGERED!', '#ffb347');
      } else if (ev.type === 'phase2') {
        this.sound.playBurst();
        this.vfx.spawnLightPillar(ev.x, ev.y, ev.z, '#ff5924', 1.15);
        this.atmosphere.update(0.016, this.elapsed, 1.0, true);
        this.combatCam.addShake(0.95);
        this.callbacks.onCallout('EMBER AWAKENED', '#ff7b3b');
      } else if (ev.type === 'swap') {
        this.syncTrailPalette();
        this.trails.clear();
        const kDef = getKnightById(ev.to);
        const snap = this.sim.getSnapshot();
        this.knights[ev.to].cape.reset(
          new THREE.Vector3(snap.player.x, snap.player.y + 1.5, snap.player.z),
          new THREE.Vector3(0, 0, 1),
        );
        if (ev.intro) {
          this.sound.playSwing(true);
          this.vfx.spawnRingBurst(snap.player.x, snap.player.y + 0.5, snap.player.z, kDef.accentColor, 14, false);
          this.callbacks.onCallout(`INTRO: ${kDef.introName.toUpperCase()}`, kDef.accentColor);
        }
      } else if (ev.type === 'heal') {
        this.sound.playHeal();
        this.vfx.spawnHealMotes(ev.x, ev.y, ev.z);
        this.callbacks.onCallout(`+${Math.round(ev.amount)} HP`, '#78f5b2');
      } else if (ev.type === 'affinity_up') {
        this.persistAffinities();
        const k = getKnightById(ev.knightId);
        this.callbacks.onCallout(`${k.name.split(' ')[1]} ${ev.family.toUpperCase()} → ${ev.rank}!`, '#ffd470');
      } else if (ev.type === 'jump') {
        this.sound.playJump();
      } else if (ev.type === 'plunge_impact') {
        this.sound.playBurst();
        this.vfx.spawnRingBurst(ev.x, ev.y + 0.15, ev.z, '#ffda88', 18, false);
        this.vfx.spawnSparks(ev.x, ev.y + 0.3, ev.z, '#ffc563', 20, 12);
        this.combatCam.addShake(0.68);
        if (ev.damage > 0) this.callbacks.onCallout(`PLUNGE ${ev.damage}`, '#ffd978');
      } else if (ev.type === 'grapple') {
        this.sound.playSwing(false);
        this.vfx.spawnGrappleLine(
          new THREE.Vector3(ev.fromX, ev.fromY, ev.fromZ),
          new THREE.Vector3(ev.toX, ev.toY, ev.toZ),
        );
      } else if (ev.type === 'skill') {
        const k = getKnightById(ev.knightId);
        this.sound.playSwing(true);
        this.vfx.spawnRingBurst(ev.x, ev.y + 0.8, ev.z, k.accentColor, 15, true);
      } else if (ev.type === 'burst') {
        const k = getKnightById(ev.knightId);
        this.sound.playBurst();
        this.vfx.spawnLightPillar(ev.x, ev.y, ev.z, k.accentColor, 0.95);
        this.vfx.spawnRingBurst(ev.x, ev.y + 0.3, ev.z, k.accentColor, 26, false);
        this.combatCam.addShake(0.88);
        this.chromaticPulse = 0.8;
        this.callbacks.onCallout(k.burstName.toUpperCase(), k.accentColor);
      } else if (ev.type === 'boss_hit_player') {
        this.sound.playHit(true);
        this.combatCam.addShake(0.5);
        this.chromaticPulse = 0.55;
      } else if (ev.type === 'player_ko') {
        const k = getKnightById(ev.knightId);
        this.callbacks.onCallout(`${k.name.toUpperCase()} FALLEN`, '#ff6b6b');
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.input.dispose();
    this.sound.dispose();
    this.trails.dispose();
    this.bossTrail.dispose();
    this.vfx.dispose();
    this.knights.alden.dispose();
    this.knights.isolde.dispose();
    this.vaelorRig.dispose();
    this.atmosphere.dispose();
    this.cathedral?.dispose();
    this.village?.dispose();
    this.textures.dispose();
    this.zoneManager.disposeActive();
    this.renderer.dispose();
  }
}
