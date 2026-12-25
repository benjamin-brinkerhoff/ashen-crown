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
        color: '#bcc6d6',
        textures: textures.damascusSteel,
        metalness: 0.92,
        roughness: 0.22,
        rimColor: '#ffe3bc',
        rimStrength: 0.68,
      }),
    );
    const guardMat = track(
      createStylizedArmorMaterial({
        color: '#8f7d64',
        textures: textures.gildedGold,
        metalness: 0.9,
        roughness: 0.28,
        rimColor: '#ffda98',
        rimStrength: 0.52,
      }),
    );
    const glowMaterial = track(createEmissiveGlowMaterial('#ff7e2e', 2.9, 0.96));

    // Leather-wrapped tapered grip (Sir Aldric Photo 3)
    const grip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.028, 0.036, 0.44, 10)),
      track(new THREE.MeshStandardMaterial({ color: '#45261a', roughness: 0.86 })),
    );
    grip.position.y = -0.14;
    group.add(grip);

    // Sculpted faceted steel pommel
    const pommel = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.068, 0)), guardMat);
    pommel.scale.set(1.0, 0.85, 0.72);
    pommel.position.y = -0.38;
    group.add(pommel);

    // Swept medieval crossguard with central glowing diamond ember stone
    const guardShape = new THREE.Shape();
    guardShape.moveTo(-0.34, 0.02);
    guardShape.quadraticCurveTo(-0.18, -0.02, 0, -0.06);
    guardShape.quadraticCurveTo(0.18, -0.02, 0.34, 0.02);
    guardShape.lineTo(0.28, 0.06);
    guardShape.quadraticCurveTo(0.12, 0.03, 0, 0.09);
    guardShape.quadraticCurveTo(-0.12, 0.03, -0.28, 0.06);
    guardShape.closePath();
    const guardGeo = track(
      new THREE.ExtrudeGeometry(guardShape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }),
    );
    guardGeo.translate(0, 0.09, -0.027);
    const guard = new THREE.Mesh(guardGeo, guardMat);
    group.add(guard);

    const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.038, 0)), glowMaterial);
    gem.position.set(0, 0.11, 0);
    group.add(gem);

    // Broad beveled medieval longsword blade (ExtrudeGeometry diamond taper!)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.088, 0.13);
    bladeShape.lineTo(0.088, 0.13);
    bladeShape.lineTo(0.054, 1.56);
    bladeShape.lineTo(0, 1.98);
    bladeShape.lineTo(-0.054, 1.56);
    bladeShape.closePath();
    const bladeGeo = track(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }),
    );
    bladeGeo.translate(0, 0, -0.009);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    blade.castShadow = true;
    group.add(blade);

    // Glowing ember rune fuller running cleanly down both faces of the blade
    const fuller = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 1.18, 0.048)), glowMaterial);
    fuller.position.y = 0.80;
    group.add(fuller);

    for (let i = 0; i < 4; i++) {
      const tick = new THREE.Mesh(track(new THREE.BoxGeometry(0.052 - i * 0.007, 0.016, 0.048)), glowMaterial);
      tick.position.y = 0.34 + i * 0.24;
      tick.rotation.z = i % 2 === 0 ? 0.52 : -0.52;
      group.add(tick);
    }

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

  // Stormpiercer Lance (crystalline silver-sapphire jousting spear matching Lady Lyra Photo 2!)
  const cobaltMat = track(
    createStylizedArmorMaterial({
      color: '#344f7d',
      textures: textures.damascusSteel,
      metalness: 0.9,
      roughness: 0.2,
      rimColor: '#9ce0ff',
      rimStrength: 0.8,
    }),
  );
  const silverMat = track(
    createStylizedArmorMaterial({
      color: '#dce8fc',
      textures: textures.damascusSteel,
      metalness: 0.95,
      roughness: 0.14,
      rimColor: '#c0ecff',
      rimStrength: 0.82,
    }),
  );
  const glowMaterial = track(createEmissiveGlowMaterial('#6ad6ff', 2.8, 0.96));

  const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.036, 1.48, 10)), cobaltMat);
  shaft.position.y = 0.14;
  group.add(shaft);

  // Sculpted crystalline vamplate shield handguard
  const vamplate = new THREE.Mesh(track(new THREE.ConeGeometry(0.22, 0.38, 8)), silverMat);
  vamplate.position.y = 0.24;
  vamplate.castShadow = true;
  group.add(vamplate);

  const guardRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.21, 0.022, 8, 16)), glowMaterial);
  guardRing.position.y = 0.08;
  guardRing.rotation.x = Math.PI / 2;
  group.add(guardRing);

  // Fluted tapering spearhead + glowing inner ice-crystal ribs
  const head = new THREE.Mesh(track(new THREE.ConeGeometry(0.095, 2.15, 6)), silverMat);
  head.position.y = 1.66;
  head.castShadow = true;
  group.add(head);

  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.08 - i * 0.014, 0)),
      glowMaterial,
    );
    fin.scale.set(0.7, 2.2, 0.7);
    fin.position.y = 0.88 + i * 0.42;
    group.add(fin);
  }

  const spike = new THREE.Mesh(track(new THREE.ConeGeometry(0.044, 0.28, 6)), silverMat);
  spike.position.y = -0.68;
  spike.rotation.x = Math.PI;
  group.add(spike);

  hiltSocket.position.set(0, 0.55, 0);
  tipSocket.position.set(0, 2.74, 0);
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
