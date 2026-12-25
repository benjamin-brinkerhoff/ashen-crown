import * as THREE from 'three';
import { VerletCloth } from '../../engine/physics/VerletCloth';
import {
  createEmissiveGlowMaterial,
  createStylizedArmorMaterial,
} from '../../engine/render/materials';
import type { TextureLibrary } from '../../engine/render/textures';
import type { PlayerActionState } from '../combat/types';
import type { KnightDefinition } from '../data/knights';
import type { WeaponDefinition, WeaponFamily } from '../data/weapons';
import { createWeaponMesh, type WeaponMeshHandle } from './WeaponMeshes';

export class KnightRig {
  public readonly root = new THREE.Group();
  public readonly cape: VerletCloth;
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly weaponSocket = new THREE.Object3D();
  private readonly capeAnchor = new THREE.Object3D();
  private readonly auraRing: THREE.Mesh;
  private weaponHandle: WeaponMeshHandle;
  private currentWeaponId: string;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(
    public readonly def: KnightDefinition,
    initialWeapon: WeaponDefinition,
    private readonly textures: TextureLibrary,
    scene: THREE.Scene,
  ) {
    this.currentWeaponId = initialWeapon.id;

    const plateMat = this.track(
      createStylizedArmorMaterial({
        color: def.armorPrimary,
        textures: textures.damascusSteel,
        metalness: 0.88,
        roughness: 0.25,
        rimColor: '#b5d6ff',
        rimWarmColor: def.accentColor,
        rimStrength: 0.72,
      }),
    );
    const trimMat = this.track(
      createStylizedArmorMaterial({
        color: def.armorTrim,
        textures: textures.gildedGold,
        metalness: 0.94,
        roughness: 0.22,
        rimColor: '#ffe7b3',
        rimStrength: 0.55,
      }),
    );
    const underMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#1b202b',
        roughness: 0.72,
        metalness: 0.35,
      }),
    );
    const visorMat = this.track(createEmissiveGlowMaterial(def.visorGlow, 2.8, 1));

    // Legs (with armored greaves & knee cops)
    const buildLeg = (side: number, group: THREE.Group) => {
      group.position.set(side * 0.19, 0.92, 0);
      const thigh = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.115, 0.095, 0.48, 8)), underMat);
      thigh.position.y = -0.24;
      group.add(thigh);
      const tasset = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.22, 0.28, 0.18)), plateMat);
      tasset.position.set(side * 0.03, -0.09, 0.02);
      tasset.rotation.z = side * 0.12;
      group.add(tasset);
      const knee = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.085, 0)), trimMat);
      knee.position.set(0, -0.46, 0.075);
      group.add(knee);
      const greave = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.092, 0.075, 0.46, 8)), plateMat);
      greave.position.y = -0.68;
      greave.castShadow = true;
      group.add(greave);
      const boot = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.14, 0.1, 0.27)), trimMat);
      boot.position.set(0, -0.89, 0.06);
      group.add(boot);
    };
    buildLeg(-1, this.leftLeg);
    buildLeg(1, this.rightLeg);
    this.root.add(this.leftLeg, this.rightLeg);

    // Waist & layered heroic torso cuirass
    this.torso.position.set(0, 0.96, 0);
    const pelvis = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.21, 0.18, 0.22, 8)), plateMat);
    pelvis.castShadow = true;
    this.torso.add(pelvis);

    const chest = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.52, 0.56, 0.34)), plateMat);
    chest.position.y = 0.38;
    chest.castShadow = true;
    this.torso.add(chest);

    const breastV = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.26, 0.36, 4)), trimMat);
    breastV.position.set(0, 0.42, 0.14);
    breastV.rotation.x = Math.PI;
    breastV.rotation.y = Math.PI / 4;
    this.torso.add(breastV);

    const belt = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.46, 0.08, 0.36)), trimMat);
    belt.position.y = 0.12;
    this.torso.add(belt);

    // Sculpted medieval helmet + glowing visor + crest/wings
    this.head.position.set(0, 0.80, 0);
    const helm = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.17, 0.18, 0.26, 8)), plateMat);
    helm.position.y = 0.08;
    helm.castShadow = true;
    this.head.add(helm);

    const dome = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.172, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2)), plateMat);
    dome.position.y = 0.19;
    this.head.add(dome);

    const visor = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.24, 0.042, 0.06)), visorMat);
    visor.position.set(0, 0.11, 0.16);
    this.head.add(visor);

    if (def.id === 'alden') {
      // Swept gilded wing fins
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.055, 0.36, 4)), trimMat);
        wing.position.set(s * 0.21, 0.28, -0.02);
        wing.rotation.z = s * -0.58;
        wing.rotation.x = -0.35;
        this.head.add(wing);
      }
    } else {
      // Tall flowing sapphire-trimmed knight plume & Valkyrie horns
      const plumeMat = this.track(
        new THREE.MeshStandardMaterial({
          color: '#3c7aff',
          emissive: '#1e4ea8',
          emissiveIntensity: 0.45,
          roughness: 0.65,
        }),
      );
      const plume = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.08, 0.56, 6)), plumeMat);
      plume.position.set(0, 0.36, -0.18);
      plume.rotation.x = -1.1;
      this.head.add(plume);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.04, 0.28, 5)), trimMat);
        horn.position.set(s * 0.17, 0.32, 0.06);
        horn.rotation.z = s * -0.32;
        horn.rotation.x = 0.25;
        this.head.add(horn);
      }
    }
    this.torso.add(this.head);

    // Layered Pauldrons & Arms
    const buildArm = (side: number, group: THREE.Group) => {
      group.position.set(side * 0.36, 0.58, 0);
      const pauldron = new THREE.Mesh(
        this.track(new THREE.SphereGeometry(side === 1 && def.id === 'isolde' ? 0.21 : 0.175, 10, 8)),
        plateMat,
      );
      pauldron.scale.set(1.15, 0.85, 1.05);
      pauldron.position.set(side * 0.02, 0.04, 0);
      pauldron.castShadow = true;
      group.add(pauldron);

      const trim = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.16, 0.024, 6, 14, Math.PI * 1.15)), trimMat);
      trim.position.set(side * 0.04, -0.02, 0);
      trim.rotation.y = Math.PI / 2;
      group.add(trim);

      const upper = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.072, 0.062, 0.34, 8)), underMat);
      upper.position.y = -0.22;
      group.add(upper);

      const vambrace = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.072, 0.056, 0.32, 8)), plateMat);
      vambrace.position.set(0, -0.49, 0.06);
      vambrace.rotation.x = 0.35;
      vambrace.castShadow = true;
      group.add(vambrace);
    };
    buildArm(-1, this.leftArm);
    buildArm(1, this.rightArm);
    this.torso.add(this.leftArm, this.rightArm);

    // Right hand weapon socket
    this.weaponSocket.position.set(0, -0.60, 0.16);
    this.weaponSocket.rotation.x = Math.PI * 0.45;
    this.rightArm.add(this.weaponSocket);

    // Cape anchor on upper back
    this.capeAnchor.position.set(0, 0.64, -0.29);
    this.torso.add(this.capeAnchor);

    // Subtle ground aura ring (lights up during Concerto/Outro buff)
    this.auraRing = new THREE.Mesh(
      this.track(new THREE.RingGeometry(0.68, 0.86, 32)),
      this.track(createEmissiveGlowMaterial(def.accentColor, 2.0, 0.0)),
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.05;
    this.root.add(this.auraRing);

    this.root.add(this.torso);

    // Initial weapon
    this.weaponHandle = createWeaponMesh(initialWeapon.meshFactoryKey, textures);
    this.weaponSocket.add(this.weaponHandle.group);

    // Real-time flowing Verlet cape attached in world scene
    this.cape = new VerletCloth(0.76, 1.38, 4, 6, def.cloakColor, def.accentColor);
    scene.add(this.cape.mesh);
    scene.add(this.root);
  }

  private track<T extends { dispose: () => void }>(d: T): T {
    this.disposables.push(d);
    return d;
  }

  setWeapon(weapon: WeaponDefinition): void {
    if (this.currentWeaponId === weapon.id) return;
    this.currentWeaponId = weapon.id;
    this.weaponSocket.remove(this.weaponHandle.group);
    this.weaponHandle.dispose();
    this.weaponHandle = createWeaponMesh(weapon.meshFactoryKey, this.textures);
    this.weaponSocket.add(this.weaponHandle.group);
  }

  getWeaponHandle(): WeaponMeshHandle {
    return this.weaponHandle;
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
    this.cape.mesh.visible = visible;
  }

  update(
    dt: number,
    elapsed: number,
    action: PlayerActionState,
    weaponFamily: WeaponFamily,
    actionTime: number,
    actionDuration: number,
    comboStep: number,
    moveSpeed: number,
    outroBuffActive: boolean,
  ): void {
    const p = actionDuration > 0 ? Math.min(1, actionTime / actionDuration) : 0;
    const isLance = weaponFamily === 'lance' || weaponFamily === 'halberd';

    // Default noble ready stance
    let torsoPitch = 0.06;
    let torsoYaw = -0.15;
    let rArmX = -0.55;
    let rArmY = 0.1;
    let rArmZ = -0.15;
    let lArmX = -0.25;
    let lArmZ = 0.18;
    let lLegX = 0;
    let rLegX = 0;
    let bodyBob = Math.sin(elapsed * 2.4) * 0.03;

    if (action === 'run') {
      const freq = moveSpeed > 9 ? 14 : 10;
      const swing = Math.sin(elapsed * freq);
      const runIntensity = Math.min(1, moveSpeed / 8);
      torsoPitch = 0.24 * runIntensity;
      bodyBob = Math.abs(Math.cos(elapsed * freq)) * 0.09 * runIntensity;
      lLegX = swing * 0.72 * runIntensity;
      rLegX = -swing * 0.72 * runIntensity;
      rArmX = -0.85 + swing * 0.25;
      lArmX = -swing * 0.65;
      torsoYaw = -swing * 0.16;
    } else if (action === 'jump' || action === 'fall') {
      torsoPitch = action === 'jump' ? -0.15 : 0.22;
      lLegX = -0.35;
      rLegX = 0.42;
      rArmX = -1.2;
      lArmX = -0.85;
    } else if (action === 'plunge') {
      torsoPitch = 0.65;
      rArmX = -2.45;
      lArmX = -1.1;
      lLegX = -0.25;
      rLegX = 0.45;
    } else if (action === 'dodge') {
      torsoPitch = 0.55;
      bodyBob = -0.22;
      rArmX = 0.4;
      lArmX = 0.5;
    } else if (action === 'drink') {
      torsoPitch = -0.12;
      lArmX = -1.65;
      lArmZ = -0.45;
      rArmX = -0.3;
    } else if (action === 'attack' || action === 'air_attack') {
      const swingCurve = Math.sin(p * Math.PI);
      if (isLance) {
        // High-speed jousting thrusts & wide pole sweep
        if (comboStep % 2 === 1) {
          torsoYaw = -0.55 + swingCurve * 0.9;
          rArmX = -1.45;
          rArmY = 0.05;
          torsoPitch = 0.35 * swingCurve;
          lLegX = -0.45;
          rLegX = 0.55;
        } else {
          torsoYaw = -1.15 + p * 2.2;
          rArmX = -1.15;
          rArmZ = -0.65;
        }
      } else {
        // Dynamic 4-hit royal longsword combo choreography
        if (comboStep === 1) {
          torsoYaw = -1.05 + p * 2.15;
          rArmX = -1.2;
          rArmZ = -0.8 + p * 1.5;
        } else if (comboStep === 2) {
          torsoYaw = 1.15 - p * 2.2;
          rArmX = -0.4 - p * 1.5;
          rArmZ = 0.7 - p * 1.4;
        } else if (comboStep === 3) {
          torsoYaw = p * Math.PI * 2;
          rArmX = -1.1;
          rArmZ = -0.9;
        } else {
          torsoPitch = 0.35 * swingCurve;
          rArmX = -2.4 + p * 2.6;
        }
      }
    } else if (action === 'heavy' || action === 'skill' || action === 'intro') {
      const swingCurve = Math.sin(p * Math.PI);
      torsoPitch = 0.42 * swingCurve;
      torsoYaw = -1.2 + p * 2.5;
      rArmX = -2.3 + p * 2.9;
      lArmX = -0.9;
    } else if (action === 'burst') {
      if (p < 0.42) {
        torsoPitch = -0.25;
        bodyBob = Math.sin(p * Math.PI * 2.4) * 0.85;
        rArmX = -2.7;
        lArmX = -1.5;
      } else {
        torsoPitch = 0.55;
        bodyBob = 0;
        rArmX = -0.4;
      }
    }

    const lerp = Math.min(1, dt * 16);
    this.torso.position.y = THREE.MathUtils.lerp(this.torso.position.y, 0.96 + bodyBob, lerp);
    this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, torsoPitch, lerp);
    this.torso.rotation.y = THREE.MathUtils.lerp(this.torso.rotation.y, torsoYaw, lerp);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, rArmX, lerp);
    this.rightArm.rotation.y = THREE.MathUtils.lerp(this.rightArm.rotation.y, rArmY, lerp);
    this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, rArmZ, lerp);
    this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, lArmX, lerp);
    this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, lArmZ, lerp);
    this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, lLegX, lerp);
    this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, rLegX, lerp);

    // Aura ring feedback for Outro swap buff
    const auraMat = this.auraRing.material as THREE.MeshStandardMaterial;
    auraMat.opacity = outroBuffActive ? 0.55 + Math.sin(elapsed * 8) * 0.15 : 0;
    this.auraRing.visible = outroBuffActive;

    // Update Verlet flowing cape in world space
    this.root.updateMatrixWorld(true);
    const anchorWorld = new THREE.Vector3();
    this.capeAnchor.getWorldPosition(anchorWorld);
    const backDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.root.quaternion).normalize();
    const wind = new THREE.Vector3(
      Math.sin(elapsed * 2.1) * 4.2 - backDir.x * moveSpeed * 1.4,
      Math.cos(elapsed * 3.1) * 1.2,
      Math.cos(elapsed * 1.7) * 3.2 - backDir.z * moveSpeed * 1.4,
    );
    this.cape.update(dt, anchorWorld, backDir, wind);
  }

  dispose(): void {
    this.weaponHandle.dispose();
    this.cape.dispose();
    for (const d of this.disposables) d.dispose();
    this.root.removeFromParent();
  }
}
