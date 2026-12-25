import * as THREE from 'three';
import { VerletCloth } from '../../engine/physics/VerletCloth';
import {
  createEmissiveGlowMaterial,
  createStylizedArmorMaterial,
} from '../../engine/render/materials';
import type { TextureLibrary } from '../../engine/render/textures';
import {
  createArmSegmentGeo,
  createBootGeo,
  createGreaveGeo,
  createMaleCuirassGeo,
  createMultiLamePauldron,
  createSalletHelmGroup,
  createThighGeo,
} from '../characters/BodyGeometry';
import { createGarmentTextures, type GarmentTextureSet } from '../characters/GarmentTextures';
import type { BossSnapshot } from '../combat/types';

export class VaelorRig {
  public readonly root = new THREE.Group();
  public readonly cape: VerletCloth;
  public readonly swordTipSocket = new THREE.Object3D();
  public readonly swordHiltSocket = new THREE.Object3D();
  private readonly torso = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly capeAnchor = new THREE.Object3D();
  private readonly fissureMat: THREE.MeshStandardMaterial;
  private readonly parryHalo: THREE.Mesh;
  private readonly telegraphCircle: THREE.Mesh;
  private readonly telegraphLine: THREE.Mesh;
  private readonly garments: GarmentTextureSet;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(textures: TextureLibrary, scene: THREE.Scene) {
    this.garments = createGarmentTextures();

    const ironMat = this.track(
      createStylizedArmorMaterial({
        color: '#2c303a',
        textures: textures.darkIron,
        metalness: 0.88,
        roughness: 0.34,
        rimColor: '#9ebfff',
        rimWarmColor: '#ff7024',
        rimStrength: 0.85,
      }),
    );
    const goldMat = this.track(
      createStylizedArmorMaterial({
        color: '#a87d3d',
        textures: textures.gildedGold,
        metalness: 0.9,
        roughness: 0.32,
        rimColor: '#ffc475',
        rimStrength: 0.55,
      }),
    );
    this.fissureMat = this.track(createEmissiveGlowMaterial('#ff6221', 2.4, 1));

    // Towering ~3.4m sculpted anatomical Templar legs
    for (const side of [-1, 1]) {
      const legGroup = new THREE.Group();
      legGroup.position.set(side * 0.36, 1.72, 0);

      const thigh = new THREE.Mesh(this.track(createThighGeo(0.84, 1.95)), ironMat);
      thigh.castShadow = true;
      legGroup.add(thigh);

      const knee = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.18, 0.36, 5)), goldMat);
      knee.position.set(0, -0.82, 0.24);
      knee.rotation.x = Math.PI * 0.5;
      legGroup.add(knee);

      const greave = new THREE.Mesh(this.track(createGreaveGeo(0.82, 1.85)), ironMat);
      greave.position.y = -0.84;
      greave.castShadow = true;
      legGroup.add(greave);

      const boot = new THREE.Mesh(this.track(createBootGeo(1.95)), ironMat);
      boot.position.y = -1.66;
      boot.castShadow = true;
      legGroup.add(boot);

      this.root.add(legGroup);
    }

    // Massive sculpted Gothic cuirass & molten fissures
    this.torso.position.set(0, 1.65, 0);
    const cuirassGeo = this.track(createMaleCuirassGeo());
    cuirassGeo.scale(2.15, 2.05, 2.05);
    const chest = new THREE.Mesh(cuirassGeo, ironMat);
    chest.position.y = -0.05;
    chest.castShadow = true;
    this.torso.add(chest);

    const core = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.24, 0)), this.fissureMat);
    core.position.set(0, 0.80, 0.44);
    this.torso.add(core);

    for (const s of [-1, 1]) {
      const vein = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.46, 0.055, 0.05)), this.fissureMat);
      vein.position.set(s * 0.28, 0.65, 0.42);
      vein.rotation.z = s * 0.52;
      this.torso.add(vein);
    }

    // Sculpted horned Gothic sallet/greathelm
    this.head.position.set(0, 1.32, 0.06);
    const helm = createSalletHelmGroup(ironMat, goldMat, this.fissureMat, (d) => this.track(d));
    helm.scale.setScalar(1.68);
    this.head.add(helm);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.085, 0.72, 6)), goldMat);
      horn.position.set(s * 0.34, 0.46, -0.02);
      horn.rotation.z = s * -0.45;
      this.head.add(horn);
    }
    this.torso.add(this.head);

    // 3-lame spiked Cathedral pauldrons & sculpted arms
    const buildArm = (side: number, arm: THREE.Group) => {
      arm.position.set(side * 0.74, 1.04, 0);
      const pauldron = createMultiLamePauldron(0.36, ironMat, goldMat, side, (d) => this.track(d));
      arm.add(pauldron);

      const spike = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.10, 0.52, 5)), goldMat);
      spike.position.set(side * 0.14, 0.44, 0);
      spike.rotation.z = side * -0.35;
      arm.add(spike);

      const upper = new THREE.Mesh(this.track(createArmSegmentGeo(0.16, 0.13, 0.62)), ironMat);
      upper.position.y = -0.10;
      upper.castShadow = true;
      arm.add(upper);

      const forearm = new THREE.Mesh(this.track(createArmSegmentGeo(0.135, 0.11, 0.56)), ironMat);
      forearm.position.set(0, -0.68, 0.04);
      forearm.rotation.x = 0.25;
      arm.add(forearm);
    };
    buildArm(-1, this.leftArm);
    buildArm(1, this.rightArm);
    this.torso.add(this.leftArm, this.rightArm);

    // Colossal Censer-Greatsword
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, -1.16, 0.2);
    swordGroup.rotation.x = Math.PI * 0.42;

    const hilt = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.06, 0.07, 0.92, 8)), goldMat);
    swordGroup.add(hilt);
    const guard = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.18, 0.18, 0.24)), goldMat);
    guard.position.y = 0.48;
    swordGroup.add(guard);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.22, 0.56);
    bladeShape.lineTo(0.22, 0.56);
    bladeShape.lineTo(0.14, 3.25);
    bladeShape.lineTo(0, 3.85);
    bladeShape.lineTo(-0.14, 3.25);
    bladeShape.closePath();
    const bladeGeo = this.track(new THREE.ExtrudeGeometry(bladeShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }));
    bladeGeo.translate(0, 0, -0.03);
    const blade = new THREE.Mesh(bladeGeo, ironMat);
    blade.castShadow = true;
    swordGroup.add(blade);

    const bladeEdge = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.085, 2.75, 0.11)), this.fissureMat);
    bladeEdge.position.y = 2.05;
    swordGroup.add(bladeEdge);

    this.swordHiltSocket.position.set(0, 0.7, 0);
    this.swordTipSocket.position.set(0, 3.85, 0);
    swordGroup.add(this.swordHiltSocket, this.swordTipSocket);
    this.rightArm.add(swordGroup);

    // Converging golden parry halo ring
    this.parryHalo = new THREE.Mesh(
      this.track(new THREE.RingGeometry(0.75, 0.98, 32)),
      this.track(createEmissiveGlowMaterial('#ffe066', 4.2, 0.96)),
    );
    this.parryHalo.visible = false;
    this.parryHalo.position.set(0, 2.35, 1.35);
    this.root.add(this.parryHalo);

    this.telegraphCircle = new THREE.Mesh(
      this.track(new THREE.RingGeometry(0.15, 1.0, 40)),
      this.track(
        new THREE.MeshBasicMaterial({
          color: '#ff3838',
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    this.telegraphCircle.rotation.x = -Math.PI / 2;
    this.telegraphCircle.position.y = 0.06;
    this.telegraphCircle.visible = false;
    this.root.add(this.telegraphCircle);

    this.telegraphLine = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(2.4, 8.5)),
      this.track(
        new THREE.MeshBasicMaterial({
          color: '#ff3838',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    this.telegraphLine.rotation.x = -Math.PI / 2;
    this.telegraphLine.position.set(0, 0.07, 4.4);
    this.telegraphLine.visible = false;
    this.root.add(this.telegraphLine);

    this.capeAnchor.position.set(0, 1.08, -0.52);
    this.torso.add(this.capeAnchor);
    this.root.add(this.torso);

    // Jagged feathered/tattered mantle inspired by Vesper (Photo 1)!
    this.cape = new VerletCloth(1.75, 2.6, 6, 9, '#3b151a', {
      alphaMap: this.garments.darkTatteredAlpha,
      alphaTest: 0.35,
      emissive: '#ff4f1a',
      emissiveIntensity: 0.14,
      flareBottom: 0.58,
    });
    const texLoader = new THREE.TextureLoader();
    texLoader.load('./assets/textures/vaelor_feathers.png', (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      this.track(t);
      this.cape.setRgbaTexture(t);
    });
    scene.add(this.cape.mesh);
    scene.add(this.root);
  }

  private track<T extends { dispose: () => void }>(d: T): T {
    this.disposables.push(d);
    return d;
  }

  update(dt: number, elapsed: number, boss: BossSnapshot, cameraWorldPos: THREE.Vector3): void {
    this.root.position.set(boss.x, boss.y, boss.z);
    this.root.rotation.y = boss.facing;

    this.fissureMat.emissiveIntensity = boss.phase === 2 ? 3.8 + Math.sin(elapsed * 9) * 0.65 : 2.1;

    let torsoPitch = 0.05;
    let torsoYaw = 0;
    let rArmX = -0.35;
    let rArmZ = -0.18;
    let lArmX = -0.25;
    let torsoY = 1.65 + Math.sin(elapsed * 1.8) * 0.06;

    if (boss.attackState === 'stagger') {
      torsoY = 1.15;
      torsoPitch = 0.58;
      rArmX = 0.4;
      lArmX = 0.4;
    } else if (boss.attackState === 'phase_shift') {
      torsoY = 1.35 + Math.sin(elapsed * 12) * 0.05;
      torsoPitch = -0.35;
      rArmX = -2.6;
      lArmX = -2.4;
    } else if (boss.attackState === 'dead') {
      torsoY = 0.9;
      torsoPitch = 1.15;
      rArmX = 0.6;
    } else if (boss.attackState === 'windup') {
      torsoPitch = -0.28;
      torsoYaw = -0.65;
      rArmX = -2.25;
    } else if (boss.attackState === 'active') {
      if (boss.currentAttack === 'censer_whirl') {
        torsoYaw = ((boss.attackTime * 10.5) % (Math.PI * 2)) - Math.PI;
        rArmX = -1.45;
        rArmZ = -0.9;
      } else {
        torsoPitch = 0.42;
        torsoYaw = 0.72;
        rArmX = -0.15;
      }
    }

    const lerp = Math.min(1, dt * 11);
    this.torso.position.y = THREE.MathUtils.lerp(this.torso.position.y, torsoY, lerp);
    this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, torsoPitch, lerp);
    if (boss.currentAttack === 'censer_whirl' && boss.attackState === 'active') {
      this.torso.rotation.y = torsoYaw;
    } else {
      const yawDiff = ((torsoYaw - this.torso.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.torso.rotation.y += yawDiff * lerp;
    }
    this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, rArmX, lerp);
    this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, rArmZ, lerp);
    this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, lArmX, lerp);

    this.parryHalo.visible = boss.parryActive;
    if (boss.parryActive) {
      const scale = 2.6 - boss.parryProgress * 1.85;
      this.parryHalo.scale.setScalar(Math.max(0.45, scale));
      this.parryHalo.lookAt(cameraWorldPos);
    }

    const showTelegraph = boss.attackState === 'windup';
    this.telegraphCircle.visible = showTelegraph && (boss.telegraphKind === 'circle' || boss.telegraphKind === 'ring');
    if (this.telegraphCircle.visible) {
      this.telegraphCircle.scale.setScalar(boss.telegraphRadius);
      this.telegraphCircle.position.y = 0.06 - boss.y;
    }
    this.telegraphLine.visible = showTelegraph && boss.telegraphKind === 'line';

    this.root.updateMatrixWorld(true);
    const anchorW = new THREE.Vector3();
    this.capeAnchor.getWorldPosition(anchorW);
    const backDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.root.quaternion).normalize();
    const wind = new THREE.Vector3(
      Math.sin(elapsed * 1.9) * 5.2,
      Math.cos(elapsed * 2.5) * 1.5,
      Math.cos(elapsed * 1.5) * 4.2,
    );
    this.cape.update(dt, anchorW, backDir, wind);
  }

  dispose(): void {
    this.cape.dispose();
    this.garments.dispose();
    for (const d of this.disposables) d.dispose();
    this.root.removeFromParent();
  }
}
