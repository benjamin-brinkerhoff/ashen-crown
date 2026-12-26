import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PlayerActionState } from '../combat/types';
import type { KnightDefinition } from '../data/knights';
import type { WeaponDefinition } from '../data/weapons';

const WEAPON_LOADER = new GLTFLoader();
const CHARACTER_LOADER = new GLTFLoader();
const weaponTemplateCache = new Map<string, Promise<THREE.Group>>();

export interface GearSlots {
  rightSlot: THREE.Object3D | null;
  leftSlot: THREE.Object3D | null;
  hiddenNames: string[];
}

function findHandSlot(root: THREE.Object3D, rawName: 'handslot.r' | 'handslot.l'): THREE.Object3D | null {
  const sanitized = THREE.PropertyBinding.sanitizeNodeName(rawName);
  return root.getObjectByName(sanitized) ?? root.getObjectByName(rawName) ?? null;
}

/**
 * KayKit Adventures characters bake multiple weapons/shields directly onto
 * `handslot.r` / `handslot.l` (which GLTFLoader sanitizes to `handslotr` / `handslotl`).
 * Hide every baked accessory except the active pair.
 */
export function hideExtraDefaultGear(
  root: THREE.Object3D,
  keepRight?: string,
  keepLeft?: string,
): GearSlots {
  const rightSlot = findHandSlot(root, 'handslot.r');
  const leftSlot = findHandSlot(root, 'handslot.l');
  const keepRightSan = keepRight ? THREE.PropertyBinding.sanitizeNodeName(keepRight) : undefined;
  const keepLeftSan = keepLeft ? THREE.PropertyBinding.sanitizeNodeName(keepLeft) : undefined;
  const hiddenNames: string[] = [];

  if (rightSlot) {
    for (const child of rightSlot.children) {
      if (child.userData.customWeapon || child.userData.trailSocket) continue;
      const keep = Boolean(keepRight && (child.name === keepRight || child.name === keepRightSan));
      child.visible = keep;
      if (!keep) hiddenNames.push(child.name);
    }
  }

  if (leftSlot) {
    for (const child of leftSlot.children) {
      if (child.userData.customWeapon || child.userData.trailSocket) continue;
      const keep = Boolean(keepLeft && (child.name === keepLeft || child.name === keepLeftSan));
      child.visible = keep;
      if (!keep) hiddenNames.push(child.name);
    }
  }

  return { rightSlot, leftSlot, hiddenNames };
}

function loadWeaponTemplate(gltfFilename: string): Promise<THREE.Group> {
  let cached = weaponTemplateCache.get(gltfFilename);
  if (!cached) {
    const url = `./models/weapons/${gltfFilename}`;
    cached = new Promise<THREE.Group>((resolve, reject) => {
      WEAPON_LOADER.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => {
          weaponTemplateCache.delete(gltfFilename);
          reject(err);
        },
      );
    });
    weaponTemplateCache.set(gltfFilename, cached);
  }
  return cached;
}

function configureModelMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (m.map) {
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.needsUpdate = true;
          }
          // Slightly soften specular sheen so stylized medieval armor reads cleanly under ACES + IBL
          m.roughness = Math.max(0.42, m.roughness);
          m.envMapIntensity = 0.72;
        }
      }
    }
  });
}

function applySlotTransform(obj: THREE.Object3D, side: 'right' | 'left', filename: string): void {
  if (side === 'right') {
    obj.position.set(0, 0.02, 0);
    // Matches baked KayKit right-hand weapons (1H_Sword, 2H_Sword, Knife, 2H_Staff)
    obj.rotation.set(0, Math.PI, 0);
    obj.scale.setScalar(1);
    return;
  }

  const lower = filename.toLowerCase();
  if (lower.includes('shield')) {
    obj.position.set(0, 0.017, 0.156);
    obj.rotation.set(0, 0, 0);
  } else if (lower.includes('spellbook')) {
    obj.position.set(0, 0.145, 0);
    obj.quaternion.set(0, -Math.SQRT1_2, -Math.SQRT1_2, 0);
  } else {
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
  }
  obj.scale.setScalar(1);
}

export class KayKitCharacterRig {
  public readonly root = new THREE.Group();
  public readonly hiltSocket = new THREE.Object3D();
  public readonly tipSocket = new THREE.Object3D();
  public readonly isLoaded: Promise<void>;

  private modelRoot: THREE.Object3D | null = null;
  private rightSlot: THREE.Object3D | null = null;
  private leftSlot: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentAction: THREE.AnimationAction | null = null;
  private currentClipName = '';
  private currentStateToken = '';
  private weapon: WeaponDefinition;
  private weaponSwapVersion = 0;
  private loaded = false;
  private disposed = false;

  // Placeholder / subtle ground aura ring & tag-in flash disc
  private readonly auraRing: THREE.Mesh;
  private readonly swapFlashRing: THREE.Mesh;
  private swapFlashTimer = 0;
  private readonly flashLight: THREE.PointLight;
  private lastAction: PlayerActionState = 'idle';

  constructor(
    public readonly def: KnightDefinition,
    initialWeapon: WeaponDefinition,
    scene: THREE.Scene,
  ) {
    this.weapon = initialWeapon;
    this.root.name = `kaykit_${def.id}`;

    // Fallback trail sockets until GLB handslot.r loads
    this.hiltSocket.userData.trailSocket = true;
    this.tipSocket.userData.trailSocket = true;
    this.hiltSocket.position.set(0.35, 1.0, 0.25);
    this.tipSocket.position.set(0.35, 1.0 + initialWeapon.trailLength, 0.25);
    this.root.add(this.hiltSocket, this.tipSocket);

    const auraGeo = new THREE.RingGeometry(0.62, 0.84, 32);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: def.accentColor,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.auraRing = new THREE.Mesh(auraGeo, auraMat);
    this.auraRing.position.y = 0.05;
    this.auraRing.visible = false;
    this.root.add(this.auraRing);

    const flashGeo = new THREE.RingGeometry(0.25, 1.55, 36);
    flashGeo.rotateX(-Math.PI / 2);
    const flashMat = new THREE.MeshBasicMaterial({
      color: def.accentColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.swapFlashRing = new THREE.Mesh(flashGeo, flashMat);
    this.swapFlashRing.position.y = 0.08;
    this.swapFlashRing.visible = false;
    this.root.add(this.swapFlashRing);

    this.flashLight = new THREE.PointLight(def.accentColor, 0, 6.5, 2);
    this.flashLight.position.set(0, 1.15, 0.25);
    this.root.add(this.flashLight);

    scene.add(this.root);

    this.isLoaded = this.loadCharacterModel();
  }

  private async loadCharacterModel(): Promise<void> {
    try {
      const gltf = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
        (resolve, reject) => {
          CHARACTER_LOADER.load(
            this.def.modelUrl,
            (res) => resolve(res),
            undefined,
            (err) => reject(err),
          );
        },
      );

      if (this.disposed) return;

      const model = gltf.scene;
      configureModelMaterials(model);
      // Slight upscale (~1.02) so KayKit heroes feel heroic alongside Vaelor and village architecture
      model.scale.setScalar(1.0);
      this.root.add(model);
      this.modelRoot = model;

      const slots = hideExtraDefaultGear(
        model,
        this.def.defaultRightMesh,
        this.def.defaultLeftMesh,
      );
      this.rightSlot = slots.rightSlot;
      this.leftSlot = slots.leftSlot;

      // Mount weapon ribbon trail sockets directly onto handslot.r along weapon +Y axis
      if (this.rightSlot) {
        this.rightSlot.add(this.hiltSocket);
        this.rightSlot.add(this.tipSocket);
        this.updateTrailSocketPositions();
      }

      // Initialize AnimationMixer and map all embedded clip names
      const mixer = new THREE.AnimationMixer(model);
      this.mixer = mixer;
      for (const clip of gltf.animations) {
        const action = mixer.clipAction(clip);
        this.actions.set(clip.name, action);
      }

      this.loaded = true;
      this.playClip('Idle', 0.01, THREE.LoopRepeat, 1.0);

      // Apply active weapon (keeps baked mesh if it matches default, or swaps standalone .gltf)
      await this.applyWeaponVisuals(this.weapon);
    } catch (err) {
      console.error(`[KayKitCharacterRig] Failed to load ${this.def.modelUrl}:`, err);
    }
  }

  private updateTrailSocketPositions(): void {
    // Standalone & baked KayKit weapons extend along local +Y inside handslot.r
    const len = this.weapon.trailLength;
    this.hiltSocket.position.set(0, 0.14, 0);
    this.tipSocket.position.set(0, 0.14 + len, 0);
  }

  public getWeaponHandle(): { hiltSocket: THREE.Object3D; tipSocket: THREE.Object3D } {
    return { hiltSocket: this.hiltSocket, tipSocket: this.tipSocket };
  }

  public getClipNames(): string[] {
    return Array.from(this.actions.keys());
  }

  public getActiveClipName(): string {
    return this.currentClipName;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public triggerSwapFlash(): void {
    this.swapFlashTimer = 0.36;
    this.swapFlashRing.visible = true;
    this.swapFlashRing.scale.setScalar(0.55);
  }

  public setWeapon(weapon: WeaponDefinition): void {
    this.weapon = weapon;
    if (this.rightSlot) {
      this.updateTrailSocketPositions();
    }
    if (this.loaded) {
      void this.applyWeaponVisuals(weapon);
    }
  }

  private isDefaultWeaponEquipped(weapon: WeaponDefinition): boolean {
    return weapon.id === this.def.defaultWeaponId;
  }

  private clearCustomWeapon(slot: THREE.Object3D | null): void {
    if (!slot) return;
    const toRemove: THREE.Object3D[] = [];
    for (const child of slot.children) {
      if (child.userData.customWeapon) {
        toRemove.push(child);
      }
    }
    for (const child of toRemove) {
      slot.remove(child);
    }
  }

  /**
   * Hides baked gear on the specified hand bone and attaches a standalone medieval
   * weapon or shield `.gltf` from `public/models/weapons/`.
   */
  public async attachStandaloneWeapon(
    side: 'right' | 'left',
    gltfFilename?: string,
    version?: number,
  ): Promise<void> {
    const slot = side === 'right' ? this.rightSlot : this.leftSlot;
    if (!slot) return;

    this.clearCustomWeapon(slot);

    // Hide all baked default accessories in this slot before attaching standalone mesh
    for (const child of slot.children) {
      if (child.userData.trailSocket) continue;
      child.visible = false;
    }

    if (!gltfFilename) return;

    try {
      const template = await loadWeaponTemplate(gltfFilename);
      if (this.disposed) return;
      if (version !== undefined && version !== this.weaponSwapVersion) return;

      const clone = template.clone(true);
      clone.userData.customWeapon = true;
      configureModelMaterials(clone);
      applySlotTransform(clone, side, gltfFilename);
      slot.add(clone);
    } catch (err) {
      console.warn(`[KayKitCharacterRig] Could not load standalone weapon ${gltfFilename}:`, err);
    }
  }

  private async applyWeaponVisuals(weapon: WeaponDefinition): Promise<void> {
    const version = ++this.weaponSwapVersion;
    if (!this.modelRoot) return;

    if (this.isDefaultWeaponEquipped(weapon)) {
      this.clearCustomWeapon(this.rightSlot);
      this.clearCustomWeapon(this.leftSlot);
      hideExtraDefaultGear(this.modelRoot, this.def.defaultRightMesh, this.def.defaultLeftMesh);
      return;
    }

    // Swap standalone .gltf weapons/shields directly onto handslot.r and handslot.l
    hideExtraDefaultGear(this.modelRoot, undefined, undefined);
    await Promise.all([
      this.attachStandaloneWeapon('right', weapon.gltfRight, version),
      this.attachStandaloneWeapon('left', weapon.gltfLeft, version),
    ]);
  }

  private playClip(
    clipName: string,
    fadeDuration: number,
    loop: THREE.AnimationActionLoopStyles,
    timeScale: number,
    forceRestart = false,
  ): void {
    const next =
      this.actions.get(clipName) ??
      this.actions.get('1H_Melee_Attack_Slice_Horizontal') ??
      this.actions.get('Idle');
    if (!next) return;

    if (this.currentAction === next && !forceRestart) {
      next.timeScale = timeScale;
      return;
    }

    next.reset();
    next.setLoop(loop, loop === THREE.LoopOnce ? 1 : Infinity);
    next.clampWhenFinished = loop === THREE.LoopOnce;
    next.timeScale = timeScale;
    next.enabled = true;

    if (this.currentAction && this.currentAction !== next) {
      next.crossFadeFrom(this.currentAction, fadeDuration, false);
    }
    next.play();
    this.currentAction = next;
    this.currentClipName = next.getClip().name;
  }

  private resolveDodgeClip(facing: number, dodgeDirX: number, dodgeDirZ: number): string {
    const mag = Math.hypot(dodgeDirX, dodgeDirZ);
    if (mag < 0.05) return 'Dodge_Forward';
    const dx = dodgeDirX / mag;
    const dz = dodgeDirZ / mag;
    const fwdX = Math.sin(facing);
    const fwdZ = Math.cos(facing);
    const rightX = Math.cos(facing);
    const rightZ = -Math.sin(facing);
    const dotFwd = dx * fwdX + dz * fwdZ;
    const dotRight = dx * rightX + dz * rightZ;
    if (Math.abs(dotFwd) >= Math.abs(dotRight)) {
      return dotFwd >= 0 ? 'Dodge_Forward' : 'Dodge_Backward';
    }
    return dotRight >= 0 ? 'Dodge_Right' : 'Dodge_Left';
  }

  public update(
    dt: number,
    elapsed: number,
    action: PlayerActionState,
    moveSpeed: number,
    actionDuration: number,
    comboStep: number,
    activeAttackClip: string | null,
    dodgeDirX: number,
    dodgeDirZ: number,
    outroBuffActive: boolean,
    hitstopActive: boolean,
  ): void {
    // Update tag-in flash ring & point light even during hitstop so swaps feel punchy
    if (this.swapFlashTimer > 0) {
      this.swapFlashTimer = Math.max(0, this.swapFlashTimer - dt);
      const t = 1 - this.swapFlashTimer / 0.36;
      this.swapFlashRing.visible = true;
      this.swapFlashRing.scale.setScalar(0.55 + t * 1.45);
      (this.swapFlashRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      this.flashLight.intensity = (1 - t) * 9.5;
    } else {
      this.swapFlashRing.visible = false;
      this.flashLight.intensity = 0;
    }

    this.auraRing.visible = outroBuffActive;
    if (outroBuffActive) {
      this.auraRing.rotation.z = elapsed * 2.2;
      const pulse = 1 + Math.sin(elapsed * 8) * 0.08;
      this.auraRing.scale.set(pulse, 1, pulse);
    }

    if (!this.mixer || !this.loaded) return;

    // Select clip + crossfade duration based on combat state
    let clipName = 'Idle';
    let fade = 0.15;
    let loop: THREE.AnimationActionLoopStyles = THREE.LoopRepeat;
    let token: string = action;
    let forceRestart = false;
    let desiredDuration = 0;

    switch (action) {
      case 'idle':
        clipName = 'Idle';
        fade = 0.15;
        break;
      case 'run':
        clipName = moveSpeed > 9.4 ? 'Running_B' : 'Running_A';
        fade = 0.15;
        token = `run:${clipName}`;
        break;
      case 'jump':
        clipName = 'Jump_Start';
        fade = 0.09;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.25, actionDuration);
        break;
      case 'fall':
      case 'grapple':
        clipName = 'Jump_Idle';
        fade = 0.14;
        break;
      case 'dodge':
        // Instant 0.08s dodge-cancel crossfade
        clipName = this.resolveDodgeClip(this.root.rotation.y, dodgeDirX, dodgeDirZ);
        fade = 0.08;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.22, actionDuration);
        token = `dodge:${clipName}`;
        forceRestart = this.lastAction !== 'dodge';
        break;
      case 'attack':
      case 'heavy':
      case 'air_attack':
        clipName = activeAttackClip ?? '1H_Melee_Attack_Slice_Diagonal';
        fade = 0.09;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.18, actionDuration);
        token = `${action}:${comboStep}:${clipName}`;
        forceRestart = token !== this.currentStateToken;
        break;
      case 'plunge':
        clipName = activeAttackClip ?? '2H_Melee_Attack_Chop';
        fade = 0.08;
        loop = THREE.LoopOnce;
        desiredDuration = 0.45;
        break;
      case 'skill':
        clipName = this.def.skillClip;
        fade = 0.08;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.25, actionDuration);
        break;
      case 'intro':
        clipName = this.def.introClip;
        fade = 0.06;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.25, actionDuration);
        break;
      case 'burst':
        clipName = this.def.burstClip;
        fade = 0.08;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.4, actionDuration);
        break;
      case 'drink':
        clipName = 'Use_Item';
        fade = 0.12;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.28, actionDuration);
        break;
      case 'hit':
        clipName = 'Hit_A';
        fade = 0.06;
        loop = THREE.LoopOnce;
        desiredDuration = Math.max(0.2, actionDuration);
        break;
      case 'ko':
        clipName = 'Death_A';
        fade = 0.1;
        loop = THREE.LoopOnce;
        break;
    }

    if (token !== this.currentStateToken || forceRestart) {
      const targetAction = this.actions.get(clipName);
      let timeScale = 1.0;
      if (targetAction && desiredDuration > 0) {
        const clipLen = Math.max(0.12, targetAction.getClip().duration);
        timeScale = THREE.MathUtils.clamp(clipLen / desiredDuration, 0.75, 2.8);
      } else if (action === 'run') {
        timeScale = moveSpeed > 9.4 ? 1.15 : 1.05;
      }
      this.playClip(clipName, fade, loop, timeScale, forceRestart);
      this.currentStateToken = token;
    }

    this.lastAction = action;

    // Hit-stop freezes the AnimationMixer briefly for weighty impact crunch
    if (!hitstopActive && dt > 0) {
      this.mixer.update(dt);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    if (this.modelRoot) {
      this.mixer?.uncacheRoot(this.modelRoot);
    }
    this.auraRing.geometry.dispose();
    (this.auraRing.material as THREE.Material).dispose();
    this.swapFlashRing.geometry.dispose();
    (this.swapFlashRing.material as THREE.Material).dispose();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj !== this.auraRing && obj !== this.swapFlashRing) {
        // Skip shared geometries/materials cloned from weaponTemplateCache
        let cur: THREE.Object3D | null = obj;
        while (cur && cur !== this.root) {
          if (cur.userData.customWeapon) return;
          cur = cur.parent;
        }
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m?.dispose();
        }
      }
    });
    this.root.removeFromParent();
  }
}
