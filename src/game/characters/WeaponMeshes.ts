import * as THREE from 'three';
import {
  createEmissiveGlowMaterial,
  createStylizedArmorMaterial,
} from '../../engine/render/materials';
import type { TextureLibrary } from '../../engine/render/textures';

export interface WeaponMeshHandle {
  group: THREE.Group;
  hiltSocket: THREE.Object3D;
  tipSocket: THREE.Object3D;
  glowMaterial: THREE.MeshStandardMaterial;
  dispose(): void;
}

export function createWeaponMesh(
  meshFactoryKey: 'gilded_longsword' | 'stormpiercer_lance',
  textures: TextureLibrary,
): WeaponMeshHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const hiltSocket = new THREE.Object3D();
  const tipSocket = new THREE.Object3D();

  if (meshFactoryKey === 'gilded_longsword') {
    const steelMat = track(
      createStylizedArmorMaterial({
        color: '#e6eefb',
        textures: textures.damascusSteel,
        metalness: 0.94,
        roughness: 0.16,
        rimColor: '#fff2c2',
        rimStrength: 0.72,
      }),
    );
    const goldMat = track(
      createStylizedArmorMaterial({
        color: '#f0c462',
        textures: textures.gildedGold,
        metalness: 0.95,
        roughness: 0.22,
        rimColor: '#ffe8a8',
        rimStrength: 0.65,
      }),
    );
    const glowMaterial = track(createEmissiveGlowMaterial('#ffc864', 2.4, 0.95));

    // Leather-wrapped grip
    const grip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.038, 0.42, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#3b201b', roughness: 0.85 })),
    );
    grip.position.y = -0.14;
    group.add(grip);

    // Sunburst pommel
    const pommel = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.075, 0)), goldMat);
    pommel.position.y = -0.37;
    group.add(pommel);

    // Swept winged crossguard
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.075, 0.11)), goldMat);
    guard.position.y = 0.09;
    group.add(guard);

    const wingL = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.24, 5)), goldMat);
    wingL.position.set(-0.31, 0.14, 0);
    wingL.rotation.z = 1.1;
    group.add(wingL);

    const wingR = wingL.clone();
    wingR.position.x = 0.31;
    wingR.rotation.z = -1.1;
    group.add(wingR);

    // Broad royal blade body + tip
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.115, 1.52, 0.03)), steelMat);
    blade.position.y = 0.88;
    blade.castShadow = true;
    group.add(blade);

    const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.076, 0.34, 4)), steelMat);
    tip.position.y = 1.81;
    tip.rotation.y = Math.PI / 4;
    group.add(tip);

    // Radiant golden fuller core running down center of blade
    const fuller = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 1.48, 0.04)), glowMaterial);
    fuller.position.y = 0.90;
    group.add(fuller);

    hiltSocket.position.set(0, 0.22, 0);
    tipSocket.position.set(0, 1.98, 0);
    group.add(hiltSocket, tipSocket);

    return {
      group,
      hiltSocket,
      tipSocket,
      glowMaterial,
      dispose() {
        for (const d of disposables) d.dispose();
      },
    };
  }

  // Stormpiercer Lance
  const cobaltMat = track(
    createStylizedArmorMaterial({
      color: '#5a79a8',
      textures: textures.damascusSteel,
      metalness: 0.92,
      roughness: 0.18,
      rimColor: '#9ce0ff',
      rimStrength: 0.8,
    }),
  );
  const silverMat = track(
    createStylizedArmorMaterial({
      color: '#e5eeff',
      textures: textures.damascusSteel,
      metalness: 0.95,
      roughness: 0.14,
      rimColor: '#b7ecff',
      rimStrength: 0.82,
    }),
  );
  const glowMaterial = track(createEmissiveGlowMaterial('#6ad6ff', 2.8, 0.96));

  const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.038, 1.45, 8)), cobaltMat);
  shaft.position.y = 0.15;
  group.add(shaft);

  // Conical vamplate handguard shield
  const vamplate = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.36, 10)), silverMat);
  vamplate.position.y = 0.24;
  vamplate.castShadow = true;
  group.add(vamplate);

  const guardRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.23, 0.025, 8, 16)), glowMaterial);
  guardRing.position.y = 0.09;
  guardRing.rotation.x = Math.PI / 2;
  group.add(guardRing);

  // Fluted long jousting spearhead
  const head = new THREE.Mesh(track(new THREE.ConeGeometry(0.115, 2.08, 6)), silverMat);
  head.position.y = 1.62;
  head.castShadow = true;
  group.add(head);

  // Crackling sapphire energy vane rings near lance tip
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.095 - i * 0.022, 0.015, 6, 14)),
      glowMaterial,
    );
    fin.position.y = 1.05 + i * 0.42;
    fin.rotation.x = Math.PI / 2 + 0.15;
    group.add(fin);
  }

  // Counterweight butt spike
  const spike = new THREE.Mesh(track(new THREE.ConeGeometry(0.048, 0.28, 6)), silverMat);
  spike.position.y = -0.68;
  spike.rotation.x = Math.PI;
  group.add(spike);

  hiltSocket.position.set(0, 0.55, 0);
  tipSocket.position.set(0, 2.68, 0);
  group.add(hiltSocket, tipSocket);

  return {
    group,
    hiltSocket,
    tipSocket,
    glowMaterial,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
