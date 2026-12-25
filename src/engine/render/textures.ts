import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface TextureLibrary {
  cobblestone: PbrTextureSet;
  limestone: PbrTextureSet;
  damascusSteel: PbrTextureSet;
  darkIron: PbrTextureSet;
  gildedGold: PbrTextureSet;
  stainedGlass: THREE.CanvasTexture;
  bannerCloth: PbrTextureSet;
  dispose(): void;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 19);
    freq *= 2;
    amp *= 0.5;
  }
  return sum;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormalCanvas(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function buildCobblestone(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  const rows = 8;
  const cols = 6;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * rows;
    const row = Math.floor(v);
    const rv = v - row;
    const offset = row % 2 === 0 ? 0 : 0.5;
    for (let x = 0; x < size; x++) {
      const u = ((x / size) * cols + offset) % cols;
      const col = Math.floor(u);
      const ru = u - col;

      const edgeX = Math.min(ru, 1 - ru);
      const edgeY = Math.min(rv, 1 - rv);
      const mortar = Math.min(edgeX * 1.15, edgeY);
      const bevel = Math.min(1, Math.max(0, (mortar - 0.055) / 0.12));

      const stoneSeed = hash2d(col, row, 11);
      const grain = fbm(x * 0.07, y * 0.07, 4, 4);
      const puddleNoise = fbm(x * 0.018, y * 0.018, 29, 3);
      const isPuddle = puddleNoise > 0.62 ? (puddleNoise - 0.62) / 0.2 : 0;
      const clampedPuddle = Math.min(1, isPuddle);

      const h = bevel * (0.65 + 0.35 * grain) * (1 - clampedPuddle * 0.65);
      const idx = y * size + x;
      height[idx] = h;

      const p = idx * 4;
      const moss = mortar < 0.09 && grain > 0.52 ? 1 : 0;
      let r = 34 + stoneSeed * 22 + grain * 18;
      let g = 40 + stoneSeed * 22 + grain * 20;
      let b = 52 + stoneSeed * 24 + grain * 24;
      if (bevel < 0.2) {
        r *= 0.42;
        g *= 0.44;
        b *= 0.48;
      }
      if (moss) {
        r = r * 0.55 + 18;
        g = g * 0.6 + 34;
        b = b * 0.5 + 16;
      }
      // Darken slightly in wet puddles for rich moon/fire reflection contrast
      const wetDark = 1 - clampedPuddle * 0.38;
      aImg.data[p] = Math.min(255, Math.round(r * wetDark));
      aImg.data[p + 1] = Math.min(255, Math.round(g * wetDark));
      aImg.data[p + 2] = Math.min(255, Math.round(b * wetDark));
      aImg.data[p + 3] = 255;

      // Very low roughness in puddles, rougher on dry stone & mortar
      const rough = Math.max(0.06, Math.min(1, 0.52 + (1 - bevel) * 0.38 - clampedPuddle * 0.48));
      const rvByte = Math.round(rough * 255);
      rImg.data[p] = rvByte;
      rImg.data[p + 1] = rvByte;
      rImg.data[p + 2] = rvByte;
      rImg.data[p + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightToNormalCanvas(height, size, 5.2);

  return {
    map: configureTexture(albedoC, 9, 9, true),
    normalMap: configureTexture(normalC, 9, 9, false),
    roughnessMap: configureTexture(roughC, 9, 9, false),
  };
}

function buildLimestone(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const row = Math.floor((y / size) * 6);
    const rv = (y / size) * 6 - row;
    const xOff = row % 2 === 0 ? 0 : 0.5;
    for (let x = 0; x < size; x++) {
      const col = Math.floor(((x / size) * 3 + xOff) % 3);
      const ru = ((x / size) * 3 + xOff) % 1;
      const seam = Math.min(Math.min(ru, 1 - ru) * 1.4, Math.min(rv, 1 - rv));
      const block = Math.min(1, Math.max(0, (seam - 0.03) / 0.06));
      const n = fbm(x * 0.06, y * 0.06, 7, 4);
      const streak = fbm(x * 0.14, y * 0.025, 22, 3);
      const shade = 0.72 + hash2d(col, row, 5) * 0.18 + n * 0.2 - streak * 0.15;

      const idx = y * size + x;
      height[idx] = block * (0.7 + 0.3 * n);
      const p = idx * 4;
      const seamDark = 0.52 + 0.48 * block;
      aImg.data[p] = Math.min(255, Math.round(74 * shade * seamDark));
      aImg.data[p + 1] = Math.min(255, Math.round(80 * shade * seamDark));
      aImg.data[p + 2] = Math.min(255, Math.round(92 * shade * seamDark));
      aImg.data[p + 3] = 255;

      const roughByte = Math.round(Math.min(1, 0.72 + (1 - n) * 0.22 - streak * 0.1) * 255);
      rImg.data[p] = roughByte;
      rImg.data[p + 1] = roughByte;
      rImg.data[p + 2] = roughByte;
      rImg.data[p + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightToNormalCanvas(height, size, 3.8);

  return {
    map: configureTexture(albedoC, 2, 3, true),
    normalMap: configureTexture(normalC, 2, 3, false),
    roughnessMap: configureTexture(roughC, 2, 3, false),
  };
}

function buildBrushedMetal(
  size: number,
  baseRgb: [number, number, number],
  seed: number,
  roughBase: number,
  swirl: boolean,
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wave = swirl
        ? Math.sin(x * 0.11 + fbm(x * 0.04, y * 0.04, seed, 3) * 10) * 0.5 + 0.5
        : fbm(x * 0.35, y * 0.03, seed, 3);
      const pit = fbm(x * 0.09, y * 0.09, seed + 41, 3);
      const h = wave * 0.65 + pit * 0.35;
      const idx = y * size + x;
      height[idx] = h;
      const mod = 0.8 + h * 0.35;
      const p = idx * 4;
      aImg.data[p] = Math.min(255, Math.round(baseRgb[0] * mod));
      aImg.data[p + 1] = Math.min(255, Math.round(baseRgb[1] * mod));
      aImg.data[p + 2] = Math.min(255, Math.round(baseRgb[2] * mod));
      aImg.data[p + 3] = 255;

      const rByte = Math.round(Math.max(0.1, Math.min(0.85, roughBase + (1 - h) * 0.2)) * 255);
      rImg.data[p] = rByte;
      rImg.data[p + 1] = rByte;
      rImg.data[p + 2] = rByte;
      rImg.data[p + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightToNormalCanvas(height, size, 2.2);

  return {
    map: configureTexture(albedoC, 1, 1, true),
    normalMap: configureTexture(normalC, 1, 1, false),
    roughnessMap: configureTexture(roughC, 1, 1, false),
  };
}

function buildStainedGlass(size = 512): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.48;

  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, radius);
  grad.addColorStop(0, '#ffe39a');
  grad.addColorStop(0.28, '#ff8e3c');
  grad.addColorStop(0.58, '#4e84df');
  grad.addColorStop(0.85, '#1d3669');
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Gothic radial tracery petals
  const petals = 12;
  ctx.strokeStyle = '#0c1018';
  ctx.lineWidth = 10;
  for (let i = 0; i < petals; i++) {
    const ang = (i / petals) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.stroke();

    const px = cx + Math.cos(ang + Math.PI / petals) * radius * 0.68;
    const py = cy + Math.sin(ang + Math.PI / petals) * radius * 0.68;
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#79b8ff' : '#ffbf5e';
    ctx.fill();
    ctx.stroke();
  }

  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.94, 0, Math.PI * 2);
  ctx.stroke();

  // Broken shard cutout on upper-right for ruined silhouette feel
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.18, cy - radius * 0.25);
  ctx.lineTo(cx + radius * 0.95, cy - radius * 0.85);
  ctx.lineTo(cx + radius * 0.98, cy - radius * 0.08);
  ctx.lineTo(cx + radius * 0.42, cy - radius * 0.04);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildBannerCloth(size = 128): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x % 2) ^ (y % 2)) * 0.25 + fbm(x * 0.18, y * 0.18, 99, 2) * 0.75;
      const idx = y * size + x;
      height[idx] = weave;
      const p = idx * 4;
      const shade = 0.75 + weave * 0.3;
      aImg.data[p] = Math.round(132 * shade);
      aImg.data[p + 1] = Math.round(30 * shade);
      aImg.data[p + 2] = Math.round(38 * shade);
      aImg.data[p + 3] = 255;

      const rByte = Math.round((0.8 + (1 - weave) * 0.18) * 255);
      rImg.data[p] = rByte;
      rImg.data[p + 1] = rByte;
      rImg.data[p + 2] = rByte;
      rImg.data[p + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  // Gold crown crest emblem down center
  aCtx.strokeStyle = '#d9a74c';
  aCtx.lineWidth = 4;
  aCtx.strokeRect(12, 8, size - 24, size - 16);
  aCtx.fillStyle = '#e6b85c';
  aCtx.beginPath();
  aCtx.moveTo(size * 0.3, size * 0.52);
  aCtx.lineTo(size * 0.34, size * 0.32);
  aCtx.lineTo(size * 0.43, size * 0.44);
  aCtx.lineTo(size * 0.5, size * 0.28);
  aCtx.lineTo(size * 0.57, size * 0.44);
  aCtx.lineTo(size * 0.66, size * 0.32);
  aCtx.lineTo(size * 0.7, size * 0.52);
  aCtx.closePath();
  aCtx.fill();

  const normalC = heightToNormalCanvas(height, size, 1.8);
  return {
    map: configureTexture(albedoC, 1, 1, true),
    normalMap: configureTexture(normalC, 1, 1, false),
    roughnessMap: configureTexture(roughC, 1, 1, false),
  };
}

export function createTextureLibrary(): TextureLibrary {
  const cobblestone = buildCobblestone(256);
  const limestone = buildLimestone(256);
  const damascusSteel = buildBrushedMetal(128, [205, 214, 228], 13, 0.24, true);
  const darkIron = buildBrushedMetal(128, [68, 72, 82], 31, 0.38, false);
  const gildedGold = buildBrushedMetal(128, [218, 174, 82], 47, 0.22, false);
  const stainedGlass = buildStainedGlass(512);
  const bannerCloth = buildBannerCloth(128);

  const disposeSet = (set: PbrTextureSet) => {
    set.map.dispose();
    set.normalMap.dispose();
    set.roughnessMap.dispose();
  };

  return {
    cobblestone,
    limestone,
    damascusSteel,
    darkIron,
    gildedGold,
    stainedGlass,
    bannerCloth,
    dispose() {
      disposeSet(cobblestone);
      disposeSet(limestone);
      disposeSet(damascusSteel);
      disposeSet(darkIron);
      disposeSet(gildedGold);
      stainedGlass.dispose();
      disposeSet(bannerCloth);
    },
  };
}
