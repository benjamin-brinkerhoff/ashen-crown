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
import {
  createArmSegmentGeo,
  createBootGeo,
  createFemaleBodiceGeo,
  createGreaveGeo,
  createHumanHeadGroup,
  createMaleCuirassGeo,
  createMultiLamePauldron,
  createSalletHelmGroup,
  createTabardPanel,
  createThighGeo,
} from './BodyGeometry';
import { createGarmentTextures, type GarmentTextureSet } from './GarmentTextures';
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
  private readonly garments: GarmentTextureSet;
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
    this.garments = createGarmentTextures();
    const isAlden = def.id === 'alden';

    const plateMat = this.track(
      createStylizedArmorMaterial({
        color: isAlden ? '#bfc8d6' : '#3d6198',
        textures: textures.damascusSteel,
        metalness: isAlden ? 0.9 : 0.72,
        roughness: isAlden ? 0.28 : 0.34,
        rimColor: isAlden ? '#d4e2ff' : '#9ee0ff',
        rimWarmColor: def.accentColor,
        rimStrength: 0.72,
      }),
    );
    const trimMat = this.track(
      createStylizedArmorMaterial({
        color: isAlden ? '#b99352' : '#d5e4fa',
        textures: textures.gildedGold,
        metalness: 0.92,
        roughness: 0.24,
        rimColor: isAlden ? '#ffe6b3' : '#d4f2ff',
        rimStrength: 0.56,
      }),
    );
    const leatherMat = this.track(
      new THREE.MeshStandardMaterial({
        color: isAlden ? '#4b2d1f' : '#1f2330',
        roughness: 0.82,
        metalness: 0.12,
      }),
    );
    const underMat = this.track(
      new THREE.MeshStandardMaterial({
        color: isAlden ? '#282423' : '#1a1e2a',
        roughness: 0.76,
        metalness: 0.26,
      }),
    );
    const visorMat = this.track(createEmissiveGlowMaterial(def.visorGlow, 2.9, 1));

    // Garment cloth materials (alpha-cutout tattered crimson for Alden, sapphire filigree for Isolde)
    const tabardMat = this.track(
      new THREE.MeshStandardMaterial({
        map: isAlden ? this.garments.crimsonTatteredMap : this.garments.sapphireFiligreeMap,
        alphaMap: isAlden ? this.garments.crimsonTatteredAlpha : this.garments.sapphireFiligreeAlpha,
        alphaTest: 0.35,
        roughness: 0.82,
        metalness: isAlden ? 0.08 : 0.16,
        side: THREE.DoubleSide,
      }),
    );

    const thighGirth = isAlden ? 1.06 : 0.92;
    const legSpread = isAlden ? 0.175 : 0.145;
    const bootScale = isAlden ? 1.06 : 0.90;

    // Anatomical sculpted legs (thigh -> knee cop -> curved calf greave -> shaped sabaton/boot)
    const buildLeg = (side: number, group: THREE.Group) => {
      group.position.set(side * legSpread, 0.94, 0);

      const thigh = new THREE.Mesh(this.track(createThighGeo(0.47, thighGirth)), isAlden ? underMat : leatherMat);
      thigh.castShadow = true;
      group.add(thigh);

      if (isAlden) {
        // Segmented overlapping steel hip tassets (Sir Aldric Photo 3)
        for (let i = 0; i < 3; i++) {
          const tasset = new THREE.Mesh(
            this.track(new THREE.BoxGeometry(0.19 - i * 0.012, 0.095, 0.06)),
            plateMat,
          );
          tasset.position.set(side * 0.095, -0.06 - i * 0.09, 0.09);
          tasset.rotation.z = side * 0.18;
          tasset.rotation.y = side * -0.45;
          tasset.castShadow = true;
          group.add(tasset);
        }
      }

      // Sculpted steel knee cop (poleyn)
      const knee = new THREE.Mesh(this.track(new THREE.SphereGeometry(isAlden ? 0.09 : 0.072, 10, 8)), isAlden ? plateMat : trimMat);
      knee.scale.set(0.95, 1.08, 0.95);
      knee.position.set(0, -0.45, 0.065);
      group.add(knee);

      const greave = new THREE.Mesh(
        this.track(createGreaveGeo(0.45, thighGirth * 0.95)),
        isAlden ? plateMat : new THREE.MeshStandardMaterial({ color: '#1b2c4c', roughness: 0.42, metalness: 0.42 }),
      );
      greave.position.y = -0.46;
      greave.castShadow = true;
      group.add(greave);

      const bootTrim = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.08 * thighGirth, 0.014, 6, 12)), trimMat);
      bootTrim.rotation.x = Math.PI / 2;
      bootTrim.position.y = -0.49;
      group.add(bootTrim);

      const boot = new THREE.Mesh(this.track(createBootGeo(bootScale)), isAlden ? plateMat : leatherMat);
      boot.position.set(0, -0.92, 0);
      boot.castShadow = true;
      group.add(boot);
    };
    buildLeg(-1, this.leftLeg);
    buildLeg(1, this.rightLeg);
    this.root.add(this.leftLeg, this.rightLeg);

    // Sculpted Torso (broad V-tapered cuirass for Alden, cinched hourglass bodice for Isolde)
    this.torso.position.set(0, 0.96, 0);
    const pelvis = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(isAlden ? 0.21 : 0.185, isAlden ? 0.19 : 0.215, 0.18, 14)),
      isAlden ? leatherMat : plateMat,
    );
    pelvis.position.y = 0.04;
    pelvis.scale.set(1.12, 1, 0.78);
    this.torso.add(pelvis);

    const cuirassGeo = this.track(isAlden ? createMaleCuirassGeo() : createFemaleBodiceGeo());
    const cuirass = new THREE.Mesh(cuirassGeo, plateMat);
    cuirass.position.y = 0.09;
    cuirass.castShadow = true;
    this.torso.add(cuirass);

    // Waist leather belt + brass buckle (both knights!)
    const belt1 = new THREE.Mesh(this.track(new THREE.TorusGeometry(isAlden ? 0.215 : 0.165, 0.028, 6, 18)), leatherMat);
    belt1.rotation.x = Math.PI / 2;
    belt1.scale.set(1.12, 0.8, 1);
    belt1.position.y = isAlden ? 0.14 : 0.24;
    this.torso.add(belt1);

    const buckle = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.085, 0.07, 0.04)), trimMat);
    buckle.position.set(0, isAlden ? 0.14 : 0.24, isAlden ? 0.195 : 0.152);
    this.torso.add(buckle);

    if (isAlden) {
      // Twin diagonal belt & hip pouch + scabbard (Sir Aldric Photo 3!)
      const belt2 = belt1.clone();
      belt2.position.y = 0.08;
      belt2.rotation.y = 0.08;
      this.torso.add(belt2);

      const chestStrap = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.055, 0.56, 0.36)), leatherMat);
      chestStrap.position.set(-0.02, 0.44, 0.01);
      chestStrap.rotation.z = 0.62;
      this.torso.add(chestStrap);

      // Glowing amber sunburst sigil on left breastplate (Photo 3!)
      const sigilMat = this.track(
        new THREE.MeshBasicMaterial({
          map: this.garments.sunburstEmblemMap,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const sigil = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.24, 0.24)), sigilMat);
      sigil.position.set(0.095, 0.49, 0.215);
      sigil.rotation.x = -0.1;
      this.torso.add(sigil);

      // Weathered wolf-fur collar mantle hugging neck/shoulders (Photo 3!)
      const furMat = this.track(
        new THREE.MeshStandardMaterial({
          map: this.garments.furCollarMap,
          roughness: 0.94,
          metalness: 0.02,
        }),
      );
      const furRing = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.245, 0.082, 8, 18)), furMat);
      furRing.rotation.x = Math.PI / 2;
      furRing.scale.set(1.22, 0.9, 0.85);
      furRing.position.set(0, 0.72, -0.02);
      furRing.castShadow = true;
      this.torso.add(furRing);

      // Hip leather pouch + diagonal scabbard at back waist
      const pouch = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.11, 0.14, 0.09)), leatherMat);
      pouch.position.set(0.24, 0.06, -0.05);
      this.torso.add(pouch);

      const scabbard = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.08, 0.78, 0.04)), leatherMat);
      scabbard.position.set(-0.22, -0.06, -0.14);
      scabbard.rotation.z = -0.52;
      scabbard.rotation.y = 0.25;
      this.torso.add(scabbard);

      // Tattered crimson front & rear waist tabards
      const frontTabard = createTabardPanel(0.26, 0.34, 0.56, tabardMat, (d) => this.track(d));
      frontTabard.position.set(0, -0.18, 0.165);
      this.torso.add(frontTabard);

      const backTabard = createTabardPanel(0.30, 0.42, 0.62, tabardMat, (d) => this.track(d));
      backTabard.position.set(0, -0.20, -0.175);
      backTabard.rotation.y = Math.PI;
      this.torso.add(backTabard);
    } else {
      // Lady Isolde: glowing cyan alchemy vials at waist + split sapphire filigree skirt panels (Photo 2!)
      const vialMat = this.track(createEmissiveGlowMaterial('#7be4ff', 2.4, 0.9));
      for (let v = 0; v < 2; v++) {
        const vial = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.022, 0.032, 0.11, 8)), vialMat);
        vial.position.set(0.20 - v * 0.055, 0.14, 0.11 + v * 0.035);
        vial.rotation.z = -0.25;
        this.torso.add(vial);
      }

      const pouch = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.1, 0.12, 0.075)), leatherMat);
      pouch.position.set(-0.21, 0.16, 0.06);
      this.torso.add(pouch);

      // Silver filigree flared shoulder capelet
      const capelet = new THREE.Mesh(
        this.track(new THREE.ConeGeometry(0.36, 0.30, 14, 1, true)),
        tabardMat,
      );
      capelet.position.set(0, 0.60, -0.02);
      capelet.scale.set(1.15, 1.0, 0.86);
      this.torso.add(capelet);

      // Split side & back filigree skirt panels leaving front boots cleanly visible
      for (const s of [-1, 1]) {
        const panel = createTabardPanel(0.20, 0.36, 0.66, tabardMat, (d) => this.track(d));
        panel.position.set(s * 0.18, -0.18, 0.04);
        panel.rotation.y = s * -0.58;
        panel.rotation.z = s * 0.16;
        this.torso.add(panel);
      }
      const backSkirt = createTabardPanel(0.34, 0.56, 0.72, tabardMat, (d) => this.track(d));
      backSkirt.position.set(0, -0.20, -0.16);
      backSkirt.rotation.y = Math.PI;
      this.torso.add(backSkirt);
    }

    // Heads: Alden wears sculpted medieval sallet/barbute helmet (Photo 3 equipment sheet);
    // Isolde has realistic sculpted face + silver-white braided hair + crystalline circlet + sheer veil (Photo 2!)
    this.head.position.set(0, isAlden ? 0.78 : 0.74, 0);
    if (isAlden) {
      this.head.add(createSalletHelmGroup(plateMat, trimMat, visorMat, (d) => this.track(d)));
    } else {
      const headGroup = createHumanHeadGroup('#e9cbb8', '#dce4f2', '#5280b8', true, (d) => this.track(d));
      // Crystalline tiara circlet
      const crownRing = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.125, 0.012, 6, 16)), trimMat);
      crownRing.rotation.x = Math.PI / 2 - 0.16;
      crownRing.position.set(0, 0.215, 0.01);
      headGroup.add(crownRing);

      const iceMat = this.track(createEmissiveGlowMaterial('#9be4ff', 1.65, 0.92));
      const tiaraGem = new THREE.Mesh(this.track(new THREE.OctahedronGeometry(0.032, 0)), iceMat);
      tiaraGem.position.set(0, 0.245, 0.125);
      headGroup.add(tiaraGem);

      // Sheer translucent veil trailing slightly off back of circlet
      const veilMat = this.track(
        new THREE.MeshStandardMaterial({
          color: '#dce8f8',
          transparent: true,
          opacity: 0.36,
          roughness: 0.5,
          side: THREE.DoubleSide,
        }),
      );
      const veil = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.26, 0.32)), veilMat);
      veil.position.set(0, 0.08, -0.155);
      veil.rotation.x = 0.24;
      headGroup.add(veil);

      this.head.add(headGroup);
    }
    this.torso.add(this.head);

    // Arms & Pauldrons (3-lame steel + rondel for Alden; glowing crystal clusters for Isolde!)
    const buildArm = (side: number, arm: THREE.Group) => {
      const sx = isAlden ? 0.335 : 0.265;
      arm.position.set(side * sx, isAlden ? 0.63 : 0.58, 0);

      if (isAlden) {
        arm.add(createMultiLamePauldron(0.175, plateMat, trimMat, side, (d) => this.track(d)));
      } else {
        // Faceted glowing ice-blue crystal shoulder pauldrons (Lady Lyra Photo 2!)
        const crystalMat = this.track(createEmissiveGlowMaterial('#80dcff', 1.4, 0.94));
        for (let ci = 0; ci < 3; ci++) {
          const shard = new THREE.Mesh(
            this.track(new THREE.OctahedronGeometry(0.088 - ci * 0.012, 0)),
            crystalMat,
          );
          shard.scale.set(0.85, 1.35, 0.85);
          shard.position.set(side * (0.04 + ci * 0.045), 0.06 - ci * 0.02, (ci - 1) * 0.055);
          shard.rotation.z = side * (-0.3 - ci * 0.22);
          arm.add(shard);
        }
      }

      const upper = new THREE.Mesh(
        this.track(createArmSegmentGeo(isAlden ? 0.08 : 0.058, isAlden ? 0.064 : 0.048, 0.32)),
        underMat,
      );
      upper.position.y = -0.06;
      upper.castShadow = true;
      arm.add(upper);

      // Elbow couter guard
      const elbow = new THREE.Mesh(this.track(new THREE.SphereGeometry(isAlden ? 0.068 : 0.052, 8, 6)), plateMat);
      elbow.position.set(0, -0.35, 0.01);
      arm.add(elbow);

      // Sculpted forearm vambrace & gauntlet
      const forearm = new THREE.Mesh(
        this.track(createArmSegmentGeo(isAlden ? 0.066 : 0.05, isAlden ? 0.054 : 0.04, 0.30)),
        isAlden ? plateMat : trimMat,
      );
      forearm.position.set(0, -0.35, 0.02);
      forearm.rotation.x = 0.28;
      forearm.castShadow = true;
      arm.add(forearm);

      const hand = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(isAlden ? 0.08 : 0.062, isAlden ? 0.095 : 0.075, isAlden ? 0.07 : 0.056)),
        leatherMat,
      );
      hand.position.set(0, -0.63, 0.11);
      arm.add(hand);
    };
    buildArm(-1, this.leftArm);
    buildArm(1, this.rightArm);
    this.torso.add(this.leftArm, this.rightArm);

    // Right hand weapon socket
    this.weaponSocket.position.set(0, -0.64, 0.14);
    this.weaponSocket.rotation.x = Math.PI * 0.45;
    this.rightArm.add(this.weaponSocket);

    // Cape anchor tucked cleanly behind sculpted back cuirass (zero back-plate clipping!)
    this.capeAnchor.position.set(0, 0.66, isAlden ? -0.27 : -0.22);
    this.torso.add(this.capeAnchor);

    // Outro aura ring
    this.auraRing = new THREE.Mesh(
      this.track(new THREE.RingGeometry(0.68, 0.86, 32)),
      this.track(createEmissiveGlowMaterial(def.accentColor, 2.0, 0.0)),
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.05;
    this.root.add(this.auraRing);
    this.root.add(this.torso);

    this.weaponHandle = createWeaponMesh(
      initialWeapon.family === 'staff' || initialWeapon.family === 'lance' ? 'stormpiercer_lance' : 'gilded_longsword',
      textures,
    );
    this.weaponSocket.add(this.weaponHandle.group);

    // Upgraded high-segment alpha-cutout VerletCloth capes!
    this.cape = isAlden
      ? new VerletCloth(0.84, 1.48, 6, 9, '#ffffff', {
          map: this.garments.crimsonTatteredMap,
          alphaMap: this.garments.crimsonTatteredAlpha,
          alphaTest: 0.35,
          flareBottom: 0.56,
        })
      : new VerletCloth(0.78, 1.44, 6, 9, '#ffffff', {
          map: this.garments.sapphireFiligreeMap,
          alphaMap: this.garments.sapphireFiligreeAlpha,
          alphaTest: 0.35,
          flareBottom: 0.62,
        });

    // Upgrade garments with user-supplied hand-painted RGBA UV cutouts
    const texLoader = new THREE.TextureLoader();
    const applyCutout = (url: string, cb: (tex: THREE.Texture) => void) => {
      texLoader.load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.needsUpdate = true;
        this.track(t);
        cb(t);
      });
    };
    if (isAlden) {
      applyCutout('./assets/textures/alden_cape.png', (t) => this.cape.setRgbaTexture(t));
      applyCutout('./assets/textures/alden_tabard.png', (t) => {
        tabardMat.map = t;
        tabardMat.alphaMap = null;
        tabardMat.alphaTest = 0.42;
        tabardMat.needsUpdate = true;
      });
      applyCutout('./assets/textures/alden_fur.png', (t) => {
        // Attach curved painted fur shoulder mantle behind Alden's collar
        const furMatCut = this.track(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, roughness: 0.92, side: THREE.DoubleSide }));
        const furPlane = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.68, 0.34, 4, 2)), furMatCut);
        furPlane.position.set(0, 0.72, -0.26);
        furPlane.rotation.x = 0.14;
        this.torso.add(furPlane);
      });
    } else {
      applyCutout('./assets/textures/isolde_cape.png', (t) => {
        this.cape.setRgbaTexture(t);
        tabardMat.map = t;
        tabardMat.alphaMap = null;
        tabardMat.alphaTest = 0.42;
        tabardMat.needsUpdate = true;
      });
    }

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
    this.weaponHandle = createWeaponMesh(
      weapon.family === 'staff' || weapon.family === 'lance' ? 'stormpiercer_lance' : 'gilded_longsword',
      this.textures,
    );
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

    let torsoPitch = 0.05;
    let torsoYaw = -0.14;
    let rArmX = -0.52;
    let rArmY = 0.08;
    let rArmZ = -0.14;
    let lArmX = -0.22;
    let lArmZ = 0.16;
    let lLegX = 0;
    let rLegX = 0;
    let bodyBob = Math.sin(elapsed * 2.4) * 0.025;

    if (action === 'run') {
      const freq = moveSpeed > 9 ? 14 : 10;
      const swing = Math.sin(elapsed * freq);
      const runIntensity = Math.min(1, moveSpeed / 8);
      torsoPitch = 0.24 * runIntensity;
      bodyBob = Math.abs(Math.cos(elapsed * freq)) * 0.08 * runIntensity;
      lLegX = swing * 0.72 * runIntensity;
      rLegX = -swing * 0.72 * runIntensity;
      rArmX = -0.82 + swing * 0.24;
      lArmX = -swing * 0.62;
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

    const auraMat = this.auraRing.material as THREE.MeshStandardMaterial;
    auraMat.opacity = outroBuffActive ? 0.55 + Math.sin(elapsed * 8) * 0.15 : 0;
    this.auraRing.visible = outroBuffActive;

    this.root.updateMatrixWorld(true);
    const anchorWorld = new THREE.Vector3();
    this.capeAnchor.getWorldPosition(anchorWorld);
    const backDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.root.quaternion).normalize();
    const wind = new THREE.Vector3(
      Math.sin(elapsed * 2.1) * 4.4 - backDir.x * moveSpeed * 1.4,
      Math.cos(elapsed * 3.1) * 1.1,
      Math.cos(elapsed * 1.7) * 3.4 - backDir.z * moveSpeed * 1.4,
    );
    this.cape.update(dt, anchorWorld, backDir, wind);
  }

  dispose(): void {
    this.weaponHandle.dispose();
    this.cape.dispose();
    this.garments.dispose();
    for (const d of this.disposables) d.dispose();
    this.root.removeFromParent();
  }
}
