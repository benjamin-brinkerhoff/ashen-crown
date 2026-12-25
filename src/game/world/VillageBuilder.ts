import * as THREE from 'three';
import {
  createEmissiveGlowMaterial,
  createStoneMaterial,
  createStylizedArmorMaterial,
} from '../../engine/render/materials';
import type { TextureLibrary } from '../../engine/render/textures';
import { createGarmentTextures } from '../characters/GarmentTextures';
import {
  VILLAGE_BRIDGE_CENTER,
  VILLAGE_COTTAGES,
  VILLAGE_DUMMY_POS,
  VILLAGE_FORGE_POS,
  VILLAGE_RADIUS,
  VILLAGE_SHRINE_POS,
  VILLAGE_WELL_POS,
} from './zones/oakhavenVillage';

export interface VillageSceneHandle {
  group: THREE.Group;
  portalVeil: THREE.Mesh;
  shrineSigil: THREE.Mesh;
  dummyGroup: THREE.Group;
  lanternLights: THREE.PointLight[];
  forgeLight: THREE.PointLight;
  update(dt: number, elapsed: number): void;
  triggerDummyHit(): void;
  dispose(): void;
}

export function buildOakhavenVillage(textures: TextureLibrary): VillageSceneHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Materials
  const cobbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa99e8f,
      map: textures.cobblestone.map,
      normalMap: textures.cobblestone.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.cobblestone.roughnessMap,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#2e402c',
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const plasterMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d4c8b4',
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3f2b1f',
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const plankMat = track(
    new THREE.MeshStandardMaterial({
      color: '#5a3d29',
      roughness: 0.85,
      metalness: 0.04,
    }),
  );
  const stoneMat = track(createStoneMaterial(textures.limestone, '#8d919b', 0.88, 1.15));
  const darkStoneMat = track(createStoneMaterial(textures.limestone, '#505561', 0.9, 1.25));
  const ironMat = track(
    createStylizedArmorMaterial({
      color: '#434854',
      textures: textures.darkIron,
      metalness: 0.86,
      roughness: 0.36,
      rimStrength: 0.35,
    }),
  );
  const goldMat = track(
    createStylizedArmorMaterial({
      color: '#e5b85c',
      textures: textures.gildedGold,
      metalness: 0.92,
      roughness: 0.26,
      rimColor: '#ffe4a8',
      rimStrength: 0.5,
    }),
  );
  const windowGlowMat = track(createEmissiveGlowMaterial('#ffbb66', 1.85, 1));
  const lanternGlowMat = track(createEmissiveGlowMaterial('#ffca70', 2.4, 1));
  const forgeCoalMat = track(createEmissiveGlowMaterial('#ff5e1f', 3.0, 1));
  const shrineWaterMat = track(createEmissiveGlowMaterial('#69e8b8', 1.65, 0.85));
  const portalMat = track(
    new THREE.MeshBasicMaterial({
      color: '#7cd4ff',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const awningMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.bannerCloth.map,
      roughness: 0.84,
      side: THREE.DoubleSide,
    }),
  );

  // Outer rolling grassy hills & ground plane
  const outerGround = new THREE.Mesh(track(new THREE.CircleGeometry(95, 36)), grassMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.02;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Cobblestone village square + north Cathedral road
  const square = new THREE.Mesh(track(new THREE.CircleGeometry(14.5, 32)), cobbleMat);
  square.rotation.x = -Math.PI / 2;
  square.position.set(2.0, 0.01, 2.0);
  square.receiveShadow = true;
  group.add(square);

  const roadTex = track(createGarmentTextures());
  const roadMat = track(new THREE.MeshStandardMaterial({ map: roadTex.flagstoneRoadMap, roughness: 0.86, metalness: 0.06 }));
  const northRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(6.8, 34)), roadMat);
  northRoad.rotation.x = -Math.PI / 2;
  northRoad.position.set(0, 0.02, -6.5);
  northRoad.receiveShadow = true;
  group.add(northRoad);

  const westPath = new THREE.Mesh(track(new THREE.PlaneGeometry(18, 4.6)), roadMat);
  westPath.rotation.x = -Math.PI / 2;
  westPath.position.set(-14, 0.015, 0);
  westPath.receiveShadow = true;
  group.add(westPath);

  // Shallow shimmering brook running N-S at x = -11
  const brookMat = track(
    new THREE.MeshStandardMaterial({
      color: '#2d5c78',
      roughness: 0.14,
      metalness: 0.52,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const brook = new THREE.Mesh(track(new THREE.PlaneGeometry(5.6, 56)), brookMat);
  brook.rotation.x = -Math.PI / 2;
  brook.position.set(VILLAGE_BRIDGE_CENTER.x, -0.18, 0);
  group.add(brook);

  // Raised arched wooden footbridge over the brook (matches VILLAGE_SURFACES)
  const bridgeGroup = new THREE.Group();
  const plankCount = 13;
  const plankGeo = track(new THREE.BoxGeometry(0.68, 0.16, 5.2));
  for (let i = 0; i < plankCount; i++) {
    const u = (i / (plankCount - 1)) * 2 - 1; // -1..1
    const t = 1 - Math.abs(u);
    const h = 0.12 + Math.sin(t * Math.PI * 0.5) * 0.92;
    const plank = new THREE.Mesh(plankGeo, plankMat);
    plank.position.set(VILLAGE_BRIDGE_CENTER.x + u * 3.4, h - 0.08, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }
  const postGeo = track(new THREE.BoxGeometry(0.18, 1.15, 0.18));
  for (const sideZ of [-2.45, 2.45]) {
    for (const u of [-0.95, -0.35, 0.35, 0.95]) {
      const t = 1 - Math.abs(u);
      const h = 0.12 + Math.sin(t * Math.PI * 0.5) * 0.92;
      const post = new THREE.Mesh(postGeo, timberMat);
      post.position.set(VILLAGE_BRIDGE_CENTER.x + u * 3.4, h + 0.48, sideZ);
      post.castShadow = true;
      bridgeGroup.add(post);
    }
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(6.9, 0.11, 0.12)), timberMat);
    rail.position.set(VILLAGE_BRIDGE_CENTER.x, 1.52, sideZ);
    bridgeGroup.add(rail);
  }
  group.add(bridgeGroup);

  // North Cathedral Gate Terrace (raised 0.8m) + Monumental Stone Archway Portal
  const gateStep = new THREE.Mesh(track(new THREE.BoxGeometry(15.6, 0.4, 2.3)), stoneMat);
  gateStep.position.set(0, 0.2, -17.35);
  gateStep.receiveShadow = true;
  group.add(gateStep);

  const gateTerrace = new THREE.Mesh(track(new THREE.BoxGeometry(17.0, 0.8, 9.5)), stoneMat);
  gateTerrace.position.set(0, 0.4, -23.25);
  gateTerrace.receiveShadow = true;
  group.add(gateTerrace);

  // Archway pillars & stone lintel
  for (const sx of [-4.2, 4.2]) {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(1.05, 1.25, 8.8, 8)), stoneMat);
    col.position.set(sx, 5.2, -24.5);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.8, 2.6)), darkStoneMat);
    cap.position.set(sx, 9.6, -24.5);
    group.add(cap);
  }
  const archTop = new THREE.Mesh(track(new THREE.TorusGeometry(4.2, 0.88, 10, 24, Math.PI)), stoneMat);
  archTop.position.set(0, 9.2, -24.5);
  archTop.castShadow = true;
  group.add(archTop);

  // Glowing portal veil inside archway (leads to Ruined Cathedral Courtyard!)
  const portalVeil = new THREE.Mesh(track(new THREE.PlaneGeometry(6.4, 8.2)), portalMat);
  portalVeil.position.set(0, 4.9, -24.5);
  group.add(portalVeil);

  const portalRing = new THREE.Mesh(track(new THREE.RingGeometry(2.4, 2.85, 32)), track(createEmissiveGlowMaterial('#7fd6ff', 2.1, 0.88)));
  portalRing.rotation.x = -Math.PI / 2;
  portalRing.position.set(0, 0.83, -24.5);
  group.add(portalRing);

  // 5 Timber-framed medieval cottages + glowing mullioned windows + pitched roofs + chimneys
  const lanternLights: THREE.PointLight[] = [];
  for (let i = 0; i < VILLAGE_COTTAGES.length; i++) {
    const c = VILLAGE_COTTAGES[i];
    const cg = new THREE.Group();
    cg.position.set(c.x, 0, c.z);

    // Stone base foundation
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(c.width + 0.25, 1.15, c.depth + 0.25)), darkStoneMat);
    base.position.y = 0.58;
    base.castShadow = true;
    base.receiveShadow = true;
    cg.add(base);

    // Plaster main upper story
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(c.width, c.height - 1.0, c.depth)), plasterMat);
    body.position.y = 1.1 + (c.height - 1.0) * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    cg.add(body);

    // Corner dark-oak timber beams
    for (const bx of [-c.width * 0.5, c.width * 0.5]) {
      for (const bz of [-c.depth * 0.5, c.depth * 0.5]) {
        const beam = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, c.height, 0.28)), timberMat);
        beam.position.set(bx, c.height * 0.5, bz);
        cg.add(beam);
      }
    }
    const crossBeam = new THREE.Mesh(track(new THREE.BoxGeometry(c.width + 0.16, 0.24, c.depth + 0.16)), timberMat);
    crossBeam.position.y = c.height - 0.1;
    cg.add(crossBeam);

    // Steep pitched slate/thatch roof
    const roofMat = track(new THREE.MeshStandardMaterial({ color: c.roofColor, roughness: 0.92 }));
    const roof = new THREE.Mesh(
      track(new THREE.ConeGeometry(Math.max(c.width, c.depth) * 0.78, 3.8, 4)),
      roofMat,
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(c.width / Math.max(c.width, c.depth) * 1.15, 1, c.depth / Math.max(c.width, c.depth) * 1.15);
    roof.position.y = c.height + 1.85;
    roof.castShadow = true;
    cg.add(roof);

    // Stone chimney
    const chimney = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 2.8, 0.95)), darkStoneMat);
    chimney.position.set(c.width * 0.26, c.height + 1.9, -c.depth * 0.18);
    chimney.castShadow = true;
    cg.add(chimney);

    // Warm glowing cottage windows facing village center
    const faceSignX = c.x > 0 ? -1 : 1;
    for (const wz of [-1.2, 1.2]) {
      const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 1.05, 0.86)), windowGlowMat);
      win.position.set(faceSignX * (c.width * 0.5 + 0.02), 2.75, wz);
      cg.add(win);
    }
    const frontWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 1.0, 0.12)), windowGlowMat);
    frontWin.position.set(0, 2.75, (c.z > 0 ? -1 : 1) * (c.depth * 0.5 + 0.02));
    cg.add(frontWin);

    group.add(cg);
  }

  // Central Village Well
  const wellG = new THREE.Group();
  wellG.position.set(VILLAGE_WELL_POS.x, 0, VILLAGE_WELL_POS.z);
  const curb = new THREE.Mesh(track(new THREE.CylinderGeometry(1.45, 1.58, 1.0, 8)), stoneMat);
  curb.position.y = 0.5;
  curb.castShadow = true;
  wellG.add(curb);
  const waterDisc = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.1, 16)),
    track(new THREE.MeshStandardMaterial({ color: '#2b6a8a', roughness: 0.12, metalness: 0.55 })),
  );
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.86;
  wellG.add(waterDisc);
  for (const sx of [-1.18, 1.18]) {
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.35, 0.18)), timberMat);
    p.position.set(sx, 2.0, 0);
    wellG.add(p);
  }
  const wellRoof = new THREE.Mesh(track(new THREE.ConeGeometry(2.05, 1.35, 4)), track(new THREE.MeshStandardMaterial({ color: '#4c382c', roughness: 0.9 })));
  wellRoof.position.y = 3.55;
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.castShadow = true;
  wellG.add(wellRoof);
  group.add(wellG);

  // Raised Blacksmith Forge & Armory station
  const forgeDeck = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, VILLAGE_FORGE_POS.y, 6.2)), stoneMat);
  forgeDeck.position.set(VILLAGE_FORGE_POS.x, VILLAGE_FORGE_POS.y * 0.5, VILLAGE_FORGE_POS.z);
  forgeDeck.receiveShadow = true;
  group.add(forgeDeck);

  const forgeG = new THREE.Group();
  forgeG.position.set(VILLAGE_FORGE_POS.x, VILLAGE_FORGE_POS.y, VILLAGE_FORGE_POS.z);
  // Shelter canopy posts & roof
  for (const px of [-2.8, 2.8]) {
    for (const pz of [-2.3, 2.3]) {
      const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 3.4, 0.24)), timberMat);
      post.position.set(px, 1.7, pz);
      forgeG.add(post);
    }
  }
  const forgeRoof = new THREE.Mesh(track(new THREE.BoxGeometry(6.4, 0.28, 5.4)), plankMat);
  forgeRoof.position.set(0, 3.45, 0);
  forgeRoof.rotation.z = -0.06;
  forgeRoof.castShadow = true;
  forgeG.add(forgeRoof);

  // Glowing forge hearth & anvil
  const hearth = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 1.1, 1.6)), darkStoneMat);
  hearth.position.set(1.6, 0.55, -1.0);
  forgeG.add(hearth);
  const coals = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.25, 1.0)), forgeCoalMat);
  coals.position.set(1.6, 1.12, -1.0);
  forgeG.add(coals);
  const forgeLight = new THREE.PointLight('#ff7e2e', 18, 16, 1.6);
  forgeLight.position.set(1.4, 2.1, -0.8);
  forgeG.add(forgeLight);

  const anvil = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.55, 0.52)), ironMat);
  anvil.position.set(-0.9, 0.58, 0.2);
  anvil.castShadow = true;
  forgeG.add(anvil);
  const anvilBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.52, 0.35, 8)), timberMat);
  anvilBase.position.set(-0.9, 0.17, 0.2);
  forgeG.add(anvilBase);

  // Subtle gold marker ring around Blacksmith Forge
  const forgeRing = new THREE.Mesh(track(new THREE.RingGeometry(1.7, 1.95, 28)), track(createEmissiveGlowMaterial('#f5c05d', 1.6, 0.72)));
  forgeRing.rotation.x = -Math.PI / 2;
  forgeRing.position.set(-1.1, 0.03, 0.2);
  forgeG.add(forgeRing);
  group.add(forgeG);

  // Healing Shrine Basin (emerald-gold sanctuary)
  const shrineG = new THREE.Group();
  shrineG.position.set(VILLAGE_SHRINE_POS.x, 0, VILLAGE_SHRINE_POS.z);
  const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(1.25, 1.45, 0.85, 8)), stoneMat);
  basin.position.y = 0.42;
  basin.castShadow = true;
  shrineG.add(basin);
  const shrinePool = new THREE.Mesh(track(new THREE.CircleGeometry(1.0, 16)), shrineWaterMat);
  shrinePool.rotation.x = -Math.PI / 2;
  shrinePool.position.y = 0.86;
  shrineG.add(shrinePool);
  const shrineSigil = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.32, 0)), goldMat);
  shrineSigil.position.y = 1.85;
  shrineG.add(shrineSigil);
  const shrineRing = new THREE.Mesh(track(new THREE.RingGeometry(1.9, 2.15, 28)), track(createEmissiveGlowMaterial('#6ef2ba', 1.6, 0.7)));
  shrineRing.rotation.x = -Math.PI / 2;
  shrineRing.position.y = 0.03;
  shrineG.add(shrineRing);
  group.add(shrineG);

  // Training Dummy (straw knight) for live combat/affinity practice
  const dummyGroup = new THREE.Group();
  dummyGroup.position.set(VILLAGE_DUMMY_POS.x, 0, VILLAGE_DUMMY_POS.z);
  const dPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 2.15, 8)), timberMat);
  dPost.position.y = 1.08;
  dPost.castShadow = true;
  dummyGroup.add(dPost);
  const dTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.28, 0.92, 8)), track(new THREE.MeshStandardMaterial({ color: '#b5945b', roughness: 0.95 })));
  dTorso.position.y = 1.38;
  dTorso.castShadow = true;
  dummyGroup.add(dTorso);
  const dArms = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.16, 0.16)), timberMat);
  dArms.position.y = 1.56;
  dummyGroup.add(dArms);
  const dHelm = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), ironMat);
  dHelm.position.y = 2.08;
  dummyGroup.add(dHelm);
  group.add(dummyGroup);

  // 2 Market Stalls with striped cloth awnings
  const stallPositions: Array<[number, number, number]> = [
    [-4.8, 12.6, 0.35],
    [8.2, 2.5, -Math.PI / 2 + 0.15],
  ];
  for (const [sx, sz, sRot] of stallPositions) {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);
    sg.rotation.y = sRot;
    const counter = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 1.0, 1.3)), plankMat);
    counter.position.y = 0.5;
    counter.castShadow = true;
    sg.add(counter);
    for (const px of [-1.45, 1.45]) {
      const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 2.4, 0.14)), timberMat);
      p.position.set(px, 1.2, -0.5);
      sg.add(p);
    }
    const awning = new THREE.Mesh(track(new THREE.PlaneGeometry(3.5, 2.0)), awningMat);
    awning.position.set(0, 2.25, 0.15);
    awning.rotation.x = -Math.PI / 2 + 0.34;
    sg.add(awning);
    group.add(sg);
  }

  // Warm iron road lanterns flanking north Cathedral path & square
  const lanternCoords: Array<[number, number, number]> = [
    [-4.2, 0, -14.2],
    [4.2, 0, -14.2],
    [-4.4, 0, -2.5],
    [4.4, 0, -2.5],
    [-5.5, 0, 7.2],
    [5.5, 0, 7.2],
  ];
  for (let i = 0; i < lanternCoords.length; i++) {
    const [lx, ly, lz] = lanternCoords[i];
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.12, 3.1, 6)), ironMat);
    pole.position.set(lx, ly + 1.55, lz);
    group.add(pole);
    const bulb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), lanternGlowMat);
    bulb.position.set(lx, ly + 3.15, lz);
    group.add(bulb);
    if (i < 4) {
      const light = new THREE.PointLight('#ffbb66', 11, 15, 1.6);
      light.position.set(lx, ly + 3.15, lz);
      group.add(light);
      lanternLights.push(light);
    }
  }

  // Perimeter low stone village wall & stylized medieval trees
  const treeMat = track(new THREE.MeshStandardMaterial({ color: '#263d28', roughness: 0.92 }));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.95 }));
  const treeCoords: Array<[number, number, number]> = [
    [-25, -2, 1.2], [-27, 6, 1.05], [-26, 20, 1.3], [-14, 24, 1.15],
    [6, 24, 1.2], [24, 20, 1.35], [27, 10, 1.1], [27, -4, 1.25],
    [26, -20, 1.3], [14, -27, 1.15], [-14, -27, 1.2], [-25, -22, 1.35],
    [-8, 26, 1.0], [18, -24, 1.1],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25 * sc, 0.36 * sc, 2.2 * sc, 6)), trunkMat);
    trunk.position.y = 1.1 * sc;
    tg.add(trunk);
    const f1 = new THREE.Mesh(track(new THREE.ConeGeometry(1.75 * sc, 3.6 * sc, 7)), treeMat);
    f1.position.y = 3.2 * sc;
    tg.add(f1);
    const f2 = new THREE.Mesh(track(new THREE.ConeGeometry(1.3 * sc, 3.0 * sc, 7)), treeMat);
    f2.position.y = 5.0 * sc;
    tg.add(f2);
    group.add(tg);
  }

  // Distant Ruined Cathedral silhouette towering beyond the North Gate!
  const distantMat = track(new THREE.MeshBasicMaterial({ color: '#1b1d2b' }));
  const cathBody = new THREE.Mesh(track(new THREE.BoxGeometry(24, 18, 12)), distantMat);
  cathBody.position.set(0, 9, -62);
  group.add(cathBody);
  for (const sx of [-11, 11]) {
    const spire = new THREE.Mesh(track(new THREE.ConeGeometry(4.2, 22, 6)), distantMat);
    spire.position.set(sx, 26, -62);
    group.add(spire);
  }
  const distantRose = new THREE.Mesh(
    track(new THREE.CircleGeometry(3.8, 20)),
    track(new THREE.MeshBasicMaterial({ color: '#6ea8f0', transparent: true, opacity: 0.48 })),
  );
  distantRose.position.set(0, 12, -55.8);
  group.add(distantRose);

  // Subtle perimeter stone curb ring
  const curbRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(VILLAGE_RADIUS, 0.45, 6, 48)),
    darkStoneMat,
  );
  curbRing.rotation.x = Math.PI / 2;
  curbRing.position.y = 0.2;
  group.add(curbRing);

  let dummyWobble = 0;

  return {
    group,
    portalVeil,
    shrineSigil,
    dummyGroup,
    lanternLights,
    forgeLight,
    triggerDummyHit() {
      dummyWobble = 0.55;
    },
    update(dt: number, elapsed: number) {
      portalMat.opacity = 0.34 + Math.sin(elapsed * 2.8) * 0.1;
      shrineSigil.rotation.y = elapsed * 1.4;
      shrineSigil.position.y = 1.85 + Math.sin(elapsed * 2.2) * 0.14;
      forgeLight.intensity = 17 + Math.sin(elapsed * 10.5) * 2.8;
      for (let i = 0; i < lanternLights.length; i++) {
        lanternLights[i].intensity = 10.5 + Math.sin(elapsed * 5.2 + i * 1.9) * 1.2;
      }
      if (dummyWobble > 0.001) {
        dummyWobble = Math.max(0, dummyWobble - dt * 2.6);
        dummyGroup.rotation.x = -Math.sin(elapsed * 32) * dummyWobble;
      } else {
        dummyGroup.rotation.x = 0;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
      group.removeFromParent();
    },
  };
}
