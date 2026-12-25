import * as THREE from 'three';

/**
 * Reusable anatomical LatheGeometry & sculpted armor part factories
 * replacing blocky box/cylinder primitives with realistic medieval silhouettes.
 */

export function createLatheProfile(
  points: Array<[number, number]>,
  segments = 16,
  scaleX = 1.0,
  scaleZ = 1.0,
): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
    geo.computeVertexNormals();
  }
  return geo;
}

/** Heroic male cuirass (broad chest & shoulders, V-tapered waist, slight flare at hip) */
export function createMaleCuirassGeo(): THREE.LatheGeometry {
  return createLatheProfile(
    [
      [0.18, 0.0],
      [0.17, 0.08],
      [0.195, 0.19],
      [0.245, 0.34],
      [0.275, 0.46],
      [0.255, 0.56],
      [0.19, 0.62],
      [0.115, 0.66],
    ],
    16,
    1.14,
    0.78,
  );
}

/** Graceful female fitted bodice (cinched waist, sculpted bust, flared lower hips) */
export function createFemaleBodiceGeo(): THREE.LatheGeometry {
  return createLatheProfile(
    [
      [0.205, 0.0],
      [0.155, 0.12],
      [0.135, 0.22],
      [0.175, 0.36],
      [0.215, 0.45],
      [0.20, 0.54],
      [0.155, 0.60],
      [0.095, 0.64],
    ],
    16,
    1.08,
    0.76,
  );
}

/** Anatomical armored thigh (fuller at hip, tapered cleanly toward knee) */
export function createThighGeo(height = 0.48, girth = 1.0): THREE.LatheGeometry {
  return createLatheProfile(
    [
      [0.072 * girth, -height],
      [0.088 * girth, -height * 0.72],
      [0.112 * girth, -height * 0.34],
      [0.122 * girth, -height * 0.1],
      [0.098 * girth, 0.0],
    ],
    12,
    0.96,
    1.08,
  );
}

/** Sculpted armored greave/calf (curves organically out over the calf muscle then tapers to ankle) */
export function createGreaveGeo(height = 0.48, girth = 1.0): THREE.LatheGeometry {
  return createLatheProfile(
    [
      [0.056 * girth, -height],
      [0.068 * girth, -height * 0.76],
      [0.092 * girth, -height * 0.38],
      [0.084 * girth, -height * 0.12],
      [0.072 * girth, 0.0],
    ],
    12,
    0.94,
    1.12,
  );
}

/** Shaped medieval sabaton/boot with slightly tapered toe and heel cup */
export function createBootGeo(scale = 1.0): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.07 * scale, -0.11 * scale);
  shape.lineTo(0.07 * scale, -0.11 * scale);
  shape.quadraticCurveTo(0.082 * scale, 0.06 * scale, 0.055 * scale, 0.18 * scale);
  shape.quadraticCurveTo(0, 0.25 * scale, -0.055 * scale, 0.18 * scale);
  shape.quadraticCurveTo(-0.082 * scale, 0.06 * scale, -0.07 * scale, -0.11 * scale);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085 * scale,
    bevelEnabled: true,
    bevelThickness: 0.022 * scale,
    bevelSize: 0.014 * scale,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.02 * scale, 0.04 * scale);
  geo.computeVertexNormals();
  return geo;
}

/** Stacked 3-lame curved knight pauldron group */
export function createMultiLamePauldron(
  radius: number,
  plateMat: THREE.Material,
  trimMat: THREE.Material,
  side: number,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  // Main domed top plate
  const mainGeo = track(new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const main = new THREE.Mesh(mainGeo, plateMat);
  main.scale.set(1.18, 0.92, 1.05);
  main.rotation.z = side * -0.45;
  main.castShadow = true;
  g.add(main);

  // Raised gold/steel rim ridge
  const rim = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 0.92, radius * 0.09, 6, 16, Math.PI * 1.1)), trimMat);
  rim.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  rim.rotation.x = 0.25;
  rim.position.set(side * radius * 0.14, -radius * 0.08, 0);
  g.add(rim);

  // 2 overlapping descending lames hugging the upper arm
  for (let i = 1; i <= 2; i++) {
    const lame = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius * (0.76 - i * 0.07), radius * (0.68 - i * 0.08), radius * 0.42, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9)),
      plateMat,
    );
    lame.position.set(side * radius * (0.18 + i * 0.05), -radius * (0.28 + i * 0.28), 0);
    lame.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    lame.rotation.z = side * -0.14;
    lame.castShadow = true;
    g.add(lame);
  }

  // Iconic front steel rondel disc (besagew) protecting shoulder joint (seen in Sir Aldric photo!)
  const rondel = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.04, 12)), trimMat);
  rondel.rotation.x = Math.PI / 2;
  rondel.position.set(side * radius * 0.18, -radius * 0.06, radius * 0.88);
  g.add(rondel);

  return g;
}

/** Articulated arm sleeve/gauntlet geometry (bicep -> flared elbow couter -> tapered forearm) */
export function createArmSegmentGeo(topR: number, botR: number, len: number): THREE.LatheGeometry {
  return createLatheProfile(
    [
      [botR, -len],
      [botR * 1.08, -len * 0.55],
      [topR * 1.04, -len * 0.18],
      [topR, 0],
    ],
    10,
  );
}

/** Sculpted close-fitting medieval barbute/sallet helmet with angled jaw & brow ridge (Photo 3 bottom-right!) */
export function createSalletHelmGroup(
  plateMat: THREE.Material,
  trimMat: THREE.Material,
  visorMat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  // Main ovoid skull dome
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.165, 14, 10)), plateMat);
  skull.scale.set(0.95, 1.12, 1.08);
  skull.position.set(0, 0.11, -0.01);
  skull.castShadow = true;
  g.add(skull);

  // Subtle dorsal comb ridge
  const comb = new THREE.Mesh(track(new THREE.TorusGeometry(0.155, 0.018, 6, 14, Math.PI * 0.88)), trimMat);
  comb.rotation.y = Math.PI / 2;
  comb.rotation.z = 0.12;
  comb.position.set(0, 0.15, -0.02);
  g.add(comb);

  // Angled pointed faceguard / bevor jaw
  const face = new THREE.Mesh(track(new THREE.ConeGeometry(0.158, 0.24, 6)), plateMat);
  face.rotation.x = Math.PI;
  face.rotation.y = Math.PI / 6;
  face.scale.set(0.95, 1.0, 0.85);
  face.position.set(0, 0.04, 0.085);
  face.castShadow = true;
  g.add(face);

  // Brow visor plate overhang
  const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.27, 0.045, 0.14)), trimMat);
  brow.position.set(0, 0.145, 0.12);
  brow.rotation.x = 0.18;
  g.add(brow);

  // Glowing ember ocular slit recessed under brow
  const eyeSlit = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.026, 0.04)), visorMat);
  eyeSlit.position.set(0, 0.108, 0.156);
  g.add(eyeSlit);

  // Vertical breath-grille bars along lower faceguard
  for (const bx of [-0.055, -0.028, 0, 0.028, 0.055]) {
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.10, 0.02)), trimMat);
    bar.position.set(bx, 0.032, 0.155 - Math.abs(bx) * 0.35);
    g.add(bar);
  }

  // Gorget neck guard ring
  const gorget = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.175, 0.10, 12)), plateMat);
  gorget.position.set(0, -0.04, 0);
  g.add(gorget);

  return g;
}

/** Realistic human head + styled hair for open-face knight (Lady Isolde / Sir Aldric option) */
export function createHumanHeadGroup(
  skinHex: string,
  hairHex: string,
  eyeHex: string,
  isFemale: boolean,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: skinHex,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: hairHex,
      roughness: 0.56,
      metalness: 0.14,
    }),
  );

  // Neck
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.068, 0.14, 10)), skinMat);
  neck.position.y = -0.04;
  g.add(neck);

  // Sculpted cranium + tapered jawline
  const headGeo = createLatheProfile(
    isFemale
      ? [
          [0.01, -0.02],
          [0.072, 0.02],
          [0.108, 0.09],
          [0.118, 0.16],
          [0.112, 0.22],
          [0.07, 0.26],
          [0.01, 0.275],
        ]
      : [
          [0.01, -0.02],
          [0.088, 0.015],
          [0.118, 0.085],
          [0.125, 0.16],
          [0.12, 0.23],
          [0.078, 0.27],
          [0.01, 0.285],
        ],
    14,
    0.96,
    1.08,
  );
  const skull = new THREE.Mesh(track(headGeo), skinMat);
  skull.castShadow = true;
  g.add(skull);

  // Subtle nose ridge
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.018, 0.062, 5)), skinMat);
  nose.position.set(0, 0.11, 0.126);
  nose.rotation.x = Math.PI * 0.42;
  g.add(nose);

  // Eyes
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: eyeHex }));
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.016, 8, 6)), eyeMat);
    eye.position.set(s * 0.044, 0.145, 0.108);
    g.add(eye);
  }

  // Hair cap
  const hairCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(isFemale ? 0.132 : 0.136, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat,
  );
  hairCap.position.set(0, 0.155, -0.012);
  hairCap.scale.set(1.02, 1.0, 1.08);
  g.add(hairCap);

  if (isFemale) {
    // Low braided silver-white bun at nape (matching Lady Lyra Photo 2!)
    const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.088, 10, 8)), hairMat);
    bun.position.set(0, 0.11, -0.14);
    bun.scale.set(1.15, 0.85, 0.9);
    g.add(bun);
    // Side framing locks
    for (const s of [-1, 1]) {
      const lock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.008, 0.24, 7)), hairMat);
      lock.position.set(s * 0.102, 0.09, 0.045);
      lock.rotation.z = s * -0.12;
      g.add(lock);
    }
  } else {
    // Textured short medieval dark brown hair sweeping back
    const fringe = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.075, 0.09)), hairMat);
    fringe.position.set(0, 0.23, 0.085);
    fringe.rotation.x = -0.25;
    g.add(fringe);
    const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.18, 0.11)), hairMat);
    backHair.position.set(0, 0.12, -0.095);
    g.add(backHair);
  }

  return g;
}

/** Tapered tattered/ornate hanging tabard cloth panel */
export function createTabardPanel(
  topW: number,
  botW: number,
  height: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(1, height, 3, 4);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = 1 - (y + height * 0.5) / height; // 0 top, 1 bottom
    const w = topW + (botW - topW) * t;
    pos.setX(i, x * w);
    pos.setZ(i, Math.sin(t * Math.PI * 0.65) * 0.05);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(track(geo), mat);
  mesh.castShadow = true;
  return mesh;
}
