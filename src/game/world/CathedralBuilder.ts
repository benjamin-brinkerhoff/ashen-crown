import * as THREE from 'three';
import {
  createEmissiveGlowMaterial,
  createStoneMaterial,
  createStylizedArmorMaterial,
} from '../../engine/render/materials';
import type { TextureLibrary } from '../../engine/render/textures';
import {
  ALTAR_DAIS_HEIGHT,
  ALTAR_DAIS_WIDTH,
  ALTAR_DAIS_Z_MAX,
  ALTAR_DAIS_Z_MIN,
  CATHEDRAL_ARENA_RADIUS,
  CATHEDRAL_PILLARS,
} from './zones/cathedralCourtyard';

export interface CathedralSceneHandle {
  group: THREE.Group;
  brazierLights: THREE.PointLight[];
  brazierFlames: THREE.Mesh[];
  bannerMeshes: THREE.Mesh[];
  grappleRingMeshes: THREE.Mesh[];
  roseWindowLight: THREE.PointLight;
  dispose(): void;
}

export function buildCathedralCourtyard(textures: TextureLibrary): CathedralSceneHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const cobbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb6c4d8,
      map: textures.cobblestone.map,
      normalMap: textures.cobblestone.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: textures.cobblestone.roughnessMap,
      roughness: 0.72,
      metalness: 0.24,
    }),
  );
  const stoneMat = track(createStoneMaterial(textures.limestone, '#96a4ba', 0.86, 1.2));
  const darkStoneMat = track(createStoneMaterial(textures.limestone, '#4b5669', 0.9, 1.35));
  const ironMat = track(
    createStylizedArmorMaterial({
      color: '#4e5563',
      textures: textures.darkIron,
      metalness: 0.88,
      roughness: 0.36,
      rimStrength: 0.35,
    }),
  );
  const goldMat = track(
    createStylizedArmorMaterial({
      color: '#e5b85c',
      textures: textures.gildedGold,
      metalness: 0.92,
      roughness: 0.28,
      rimColor: '#ffe3a8',
      rimStrength: 0.45,
    }),
  );
  const grappleGlowMat = track(createEmissiveGlowMaterial('#9ddbff', 2.2, 0.95));
  const flameMat = track(new THREE.MeshBasicMaterial({ color: '#ff6f22', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
  const flameCoreMat = track(new THREE.MeshBasicMaterial({ color: '#ffe59c', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }));
  const bannerMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.bannerCloth.map,
      normalMap: textures.bannerCloth.normalMap,
      roughnessMap: textures.bannerCloth.roughnessMap,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );

  // Main courtyard wet cobblestone floor + wider surrounding ground plane
  const floorGeo = track(new THREE.CircleGeometry(CATHEDRAL_ARENA_RADIUS + 4, 32));
  const floor = new THREE.Mesh(floorGeo, cobbleMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const outerGroundGeo = track(new THREE.RingGeometry(CATHEDRAL_ARENA_RADIUS + 3.5, 110, 32));
  const outerGround = new THREE.Mesh(outerGroundGeo, darkStoneMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  group.add(outerGround);

  // Ornate inlaid brass/gold compass ring in center of courtyard for instant spatial readability
  const ringGeo = track(new THREE.RingGeometry(7.2, 7.55, 64));
  const centerRing = new THREE.Mesh(ringGeo, goldMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.025;
  centerRing.receiveShadow = true;
  group.add(centerRing);

  const outerInlayGeo = track(new THREE.RingGeometry(18.6, 18.95, 64));
  const outerInlay = new THREE.Mesh(outerInlayGeo, goldMat);
  outerInlay.rotation.x = -Math.PI / 2;
  outerInlay.position.y = 0.022;
  group.add(outerInlay);

  // Raised multi-step Gothic altar dais (matches CATHEDRAL_SURFACES collision!)
  const daisDepth = ALTAR_DAIS_Z_MAX - ALTAR_DAIS_Z_MIN;
  const daisZ = (ALTAR_DAIS_Z_MIN + ALTAR_DAIS_Z_MAX) * 0.5;
  const daisGeo = track(new THREE.BoxGeometry(ALTAR_DAIS_WIDTH, ALTAR_DAIS_HEIGHT, daisDepth));
  const dais = new THREE.Mesh(daisGeo, stoneMat);
  dais.position.set(0, ALTAR_DAIS_HEIGHT * 0.5, daisZ);
  dais.castShadow = true;
  dais.receiveShadow = true;
  group.add(dais);

  const step1Geo = track(new THREE.BoxGeometry(ALTAR_DAIS_WIDTH * 1.12, 0.4, 1.6));
  const step1 = new THREE.Mesh(step1Geo, stoneMat);
  step1.position.set(0, 0.2, -9.7);
  step1.receiveShadow = true;
  group.add(step1);

  const step2Geo = track(new THREE.BoxGeometry(ALTAR_DAIS_WIDTH * 1.06, 0.8, 1.5));
  const step2 = new THREE.Mesh(step2Geo, stoneMat);
  step2.position.set(0, 0.4, -10.45);
  step2.receiveShadow = true;
  group.add(step2);

  // Fallen altar sarcophagus & gilded crown relic behind dais
  const altarGeo = track(new THREE.BoxGeometry(4.4, 1.15, 1.8));
  const altar = new THREE.Mesh(altarGeo, darkStoneMat);
  altar.position.set(0, ALTAR_DAIS_HEIGHT + 0.58, -14.8);
  altar.castShadow = true;
  altar.receiveShadow = true;
  group.add(altar);

  const altarTrimGeo = track(new THREE.BoxGeometry(4.65, 0.16, 2.0));
  const altarTrim = new THREE.Mesh(altarTrimGeo, goldMat);
  altarTrim.position.set(0, ALTAR_DAIS_HEIGHT + 1.18, -14.8);
  group.add(altarTrim);

  // Giant Gothic apse wall & monumental broken rose window behind the altar
  const apseZ = -21.6;
  const apseMat = stoneMat;
  const apseLeft = new THREE.Mesh(track(new THREE.BoxGeometry(9.5, 22, 1.8)), apseMat);
  apseLeft.position.set(-10.5, 11, apseZ);
  apseLeft.castShadow = true;
  group.add(apseLeft);

  const apseRight = new THREE.Mesh(track(new THREE.BoxGeometry(9.5, 22, 1.8)), apseMat);
  apseRight.position.set(10.5, 11, apseZ);
  apseRight.castShadow = true;
  group.add(apseRight);

  const apseBase = new THREE.Mesh(track(new THREE.BoxGeometry(12.2, 6.2, 1.8)), darkStoneMat);
  apseBase.position.set(0, 3.1, apseZ);
  group.add(apseBase);

  const apseArchTop = new THREE.Mesh(
    track(new THREE.TorusGeometry(6.2, 0.95, 10, 28, Math.PI)),
    stoneMat,
  );
  apseArchTop.position.set(0, 12.2, apseZ);
  group.add(apseArchTop);

  // Luminous stained-glass rose window
  const roseMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.stainedGlass,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }),
  );
  const roseMesh = new THREE.Mesh(track(new THREE.CircleGeometry(5.6, 32)), roseMat);
  roseMesh.position.set(0, 12.2, apseZ + 0.08);
  group.add(roseMesh);

  const roseFrame = new THREE.Mesh(track(new THREE.TorusGeometry(5.65, 0.34, 8, 32)), ironMat);
  roseFrame.position.set(0, 12.2, apseZ + 0.14);
  group.add(roseFrame);

  const roseWindowLight = new THREE.PointLight('#8db9ff', 16, 46, 1.5);
  roseWindowLight.position.set(0, 12.2, apseZ + 4.5);
  group.add(roseWindowLight);

  // 6 Carved Stone Pillars matching CATHEDRAL_PILLARS collision cylinders
  const grappleRingMeshes: THREE.Mesh[] = [];
  const bannerMeshes: THREE.Mesh[] = [];
  const pillarBaseGeo = track(new THREE.CylinderGeometry(1.18, 1.38, 1.3, 8));
  const pillarShaftGeo = track(new THREE.CylinderGeometry(0.92, 1.0, 12.5, 10));
  const pillarCapGeo = track(new THREE.CylinderGeometry(1.45, 0.98, 1.2, 8));
  const ringTorusGeo = track(new THREE.TorusGeometry(1.12, 0.09, 8, 24));
  const bannerGeo = track(new THREE.PlaneGeometry(1.35, 4.4, 3, 8));

  for (let i = 0; i < CATHEDRAL_PILLARS.length; i++) {
    const p = CATHEDRAL_PILLARS[i];
    const pGroup = new THREE.Group();
    pGroup.position.set(p.x, 0, p.z);

    const base = new THREE.Mesh(pillarBaseGeo, darkStoneMat);
    base.position.y = 0.65;
    base.castShadow = true;
    base.receiveShadow = true;
    pGroup.add(base);

    const shaft = new THREE.Mesh(pillarShaftGeo, stoneMat);
    shaft.position.y = 7.4;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pGroup.add(shaft);

    const cap = new THREE.Mesh(pillarCapGeo, darkStoneMat);
    cap.position.y = 14.0;
    pGroup.add(cap);

    // Iron grapple hook anchor ring at y=4.1 (matches grappleAnchors!)
    const grappleRing = new THREE.Mesh(ringTorusGeo, grappleGlowMat);
    grappleRing.position.y = 4.1;
    grappleRing.rotation.x = Math.PI / 2;
    pGroup.add(grappleRing);
    grappleRingMeshes.push(grappleRing);

    // Hanging tattered heraldic banner facing toward courtyard center
    const toCenterAngle = Math.atan2(-p.x, -p.z);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(Math.sin(toCenterAngle) * 1.08, 8.2, Math.cos(toCenterAngle) * 1.08);
    banner.rotation.y = toCenterAngle;
    pGroup.add(banner);
    bannerMeshes.push(banner);

    // Broken Gothic vault rib leaning overhead toward center
    const rib = new THREE.Mesh(
      track(new THREE.TorusGeometry(6.8, 0.42, 6, 16, Math.PI * 0.42)),
      stoneMat,
    );
    rib.position.y = 14.2;
    rib.rotation.y = toCenterAngle + Math.PI / 2;
    pGroup.add(rib);

    group.add(pGroup);
  }

  // Perimeter ruined cloister walls & crenellations
  const segCount = 16;
  const wallGeo = track(new THREE.BoxGeometry(8.8, 4.4, 1.4));
  const brokenMerlonGeo = track(new THREE.BoxGeometry(1.8, 2.2, 1.45));
  for (let i = 0; i < segCount; i++) {
    const angle = (i / segCount) * Math.PI * 2;
    const x = Math.sin(angle) * (CATHEDRAL_ARENA_RADIUS + 0.6);
    const z = Math.cos(angle) * (CATHEDRAL_ARENA_RADIUS + 0.6);
    if (z < -18.5 && Math.abs(x) < 12) continue; // Keep apse opening clear

    const seg = new THREE.Mesh(wallGeo, darkStoneMat);
    seg.position.set(x, 2.0 + (i % 3 === 0 ? 1.1 : 0), z);
    seg.rotation.y = angle;
    seg.receiveShadow = true;
    seg.castShadow = true;
    group.add(seg);

    if (i % 2 === 0) {
      const buttress = new THREE.Mesh(brokenMerlonGeo, stoneMat);
      buttress.position.set(x, 5.2 + (i % 4 === 0 ? 1.8 : 0), z);
      buttress.rotation.y = angle;
      group.add(buttress);
    }
  }

  // Flickering Iron Braziers around arena perimeter + flanking altar steps
  const brazierCoords: Array<[number, number, number]> = [
    [-6.2, ALTAR_DAIS_HEIGHT, -12.6],
    [6.2, ALTAR_DAIS_HEIGHT, -12.6],
    [-9.6, 0, -4.5],
    [9.6, 0, -4.5],
    [-9.2, 0, 8.2],
    [9.2, 0, 8.2],
  ];
  const brazierLights: THREE.PointLight[] = [];
  const brazierFlames: THREE.Mesh[] = [];
  const standGeo = track(new THREE.CylinderGeometry(0.18, 0.34, 1.45, 6));
  const bowlGeo = track(new THREE.CylinderGeometry(0.66, 0.3, 0.45, 8));
  const flameGeo = track(new THREE.ConeGeometry(0.42, 1.15, 7));

  for (let i = 0; i < brazierCoords.length; i++) {
    const [bx, by, bz] = brazierCoords[i];
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);

    const stand = new THREE.Mesh(standGeo, ironMat);
    stand.position.y = 0.72;
    stand.castShadow = true;
    bGroup.add(stand);

    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.y = 1.55;
    bGroup.add(bowl);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 2.15;
    bGroup.add(flame);
    const flameCore = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.72, 6)), flameCoreMat);
    flameCore.position.y = 2.02;
    bGroup.add(flameCore);
    brazierFlames.push(flame);

    // Put real point lights on 4 primary braziers to keep iOS fragment shader cost crisp
    if (i < 4) {
      const light = new THREE.PointLight('#ff8f3a', 14, 18, 1.65);
      light.position.y = 2.55;
      bGroup.add(light);
      brazierLights.push(light);
    }

    group.add(bGroup);
  }

  // Distant Gothic castle spires & cliffs outside courtyard for deep open-world horizon
  const spireMat = track(
    new THREE.MeshBasicMaterial({
      color: '#0e1624',
    }),
  );
  const spireSpecs: Array<[number, number, number, number]> = [
    [-38, -42, 7.5, 42],
    [36, -45, 6.2, 36],
    [-46, -12, 8.0, 28],
    [48, -10, 7.2, 32],
    [-22, -56, 5.5, 50],
    [22, -58, 5.8, 48],
    [0, -68, 10.0, 56],
    [-42, 26, 7.0, 26],
    [44, 24, 6.5, 30],
  ];
  for (const [sx, sz, sr, sh] of spireSpecs) {
    const tower = new THREE.Mesh(track(new THREE.CylinderGeometry(sr * 0.45, sr, sh * 0.65, 6)), spireMat);
    tower.position.set(sx, sh * 0.32, sz);
    group.add(tower);

    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(sr * 0.56, sh * 0.45, 6)), spireMat);
    roof.position.set(sx, sh * 0.85, sz);
    group.add(roof);
  }

  // South return portal arch leading back to Oakhaven Village (z = 20.0)
  const returnVeil = new THREE.Mesh(
    track(new THREE.PlaneGeometry(4.4, 5.2)),
    track(
      new THREE.MeshBasicMaterial({
        color: '#ffca78',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  returnVeil.position.set(0, 2.7, 20.0);
  group.add(returnVeil);

  const returnRing = new THREE.Mesh(
    track(new THREE.RingGeometry(2.1, 2.55, 28)),
    track(createEmissiveGlowMaterial('#ffca78', 1.85, 0.85)),
  );
  returnRing.rotation.x = -Math.PI / 2;
  returnRing.position.set(0, 0.04, 20.0);
  group.add(returnRing);

  return {
    group,
    brazierLights,
    brazierFlames,
    bannerMeshes,
    grappleRingMeshes,
    roseWindowLight,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
