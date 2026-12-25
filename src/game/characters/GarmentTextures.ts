import * as THREE from 'three';

export interface GarmentTextureSet {
  crimsonTatteredMap: THREE.CanvasTexture;
  crimsonTatteredAlpha: THREE.CanvasTexture;
  sapphireFiligreeMap: THREE.CanvasTexture;
  sapphireFiligreeAlpha: THREE.CanvasTexture;
  darkTatteredAlpha: THREE.CanvasTexture;
  furCollarMap: THREE.CanvasTexture;
  sunburstEmblemMap: THREE.CanvasTexture;
  flagstoneRoadMap: THREE.CanvasTexture;
  dispose(): void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement, isColor: boolean, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) t.repeat.set(repeatX, repeatY);
  t.needsUpdate = true;
  return t;
}

export function createGarmentTextures(): GarmentTextureSet {
  // 1. Tattered crimson cloak / tabard (Sir Aldric Photo 3)
  const [crC, crCtx] = makeCanvas(256, 384);
  const g = crCtx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#8d2224');
  g.addColorStop(0.55, '#6e191c');
  g.addColorStop(1, '#3f0e11');
  crCtx.fillStyle = g;
  crCtx.fillRect(0, 0, 256, 384);

  // Subtle fabric weave vertical folds
  for (let i = 0; i < 42; i++) {
    crCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,190,150,0.05)';
    crCtx.fillRect(i * 6.2, 0, 3, 384);
  }
  // Ornate faded gold border & flame/leaf motif near lower hem
  crCtx.strokeStyle = '#cf9c4d';
  crCtx.lineWidth = 4;
  crCtx.beginPath();
  crCtx.moveTo(22, 0);
  crCtx.lineTo(22, 310);
  crCtx.moveTo(234, 0);
  crCtx.lineTo(234, 310);
  crCtx.stroke();

  crCtx.strokeStyle = '#e5b864';
  crCtx.lineWidth = 3;
  crCtx.beginPath();
  crCtx.moveTo(128, 175);
  crCtx.quadraticCurveTo(100, 235, 74, 290);
  crCtx.moveTo(128, 175);
  crCtx.quadraticCurveTo(156, 235, 182, 290);
  crCtx.moveTo(128, 150);
  crCtx.lineTo(128, 305);
  crCtx.stroke();

  // Jagged torn bottom alpha cutout
  const [crAC, crACtx] = makeCanvas(256, 384);
  crACtx.fillStyle = '#ffffff';
  crACtx.fillRect(0, 0, 256, 384);
  crACtx.fillStyle = '#000000';
  const teeth = [
    [0, 305], [22, 372], [46, 316], [70, 360], [92, 298], [116, 378],
    [128, 342], [148, 380], [170, 308], [194, 368], [218, 322], [238, 374], [256, 300],
  ];
  crACtx.beginPath();
  crACtx.moveTo(0, 384);
  for (const [tx, ty] of teeth) crACtx.lineTo(tx, ty);
  crACtx.lineTo(256, 384);
  crACtx.closePath();
  crACtx.fill();

  // 2. Sapphire filigree robe & swallowtail cape (Lady Lyra Photo 2)
  const [spC, spCtx] = makeCanvas(256, 384);
  const sg = spCtx.createLinearGradient(0, 0, 0, 384);
  sg.addColorStop(0, '#1f325c');
  sg.addColorStop(0.6, '#18284b');
  sg.addColorStop(1, '#101c36');
  spCtx.fillStyle = sg;
  spCtx.fillRect(0, 0, 256, 384);

  // Silver filigree border trim & scrollwork
  spCtx.strokeStyle = '#c8d8f0';
  spCtx.lineWidth = 5;
  spCtx.strokeRect(12, 8, 232, 360);
  spCtx.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    spCtx.beginPath();
    spCtx.moveTo(128, 220);
    spCtx.bezierCurveTo(128 + side * 46, 250, 128 + side * 78, 290, 128 + side * 95, 345);
    spCtx.stroke();
    spCtx.beginPath();
    spCtx.moveTo(128, 265);
    spCtx.bezierCurveTo(128 + side * 32, 285, 128 + side * 52, 320, 128 + side * 40, 352);
    spCtx.stroke();
  }
  // Center diamond star crest
  spCtx.fillStyle = '#a5d7ff';
  spCtx.beginPath();
  spCtx.moveTo(128, 210);
  spCtx.lineTo(140, 236);
  spCtx.lineTo(128, 262);
  spCtx.lineTo(116, 236);
  spCtx.closePath();
  spCtx.fill();

  // Elegant swallowtail split-hem alpha cutout
  const [spAC, spACtx] = makeCanvas(256, 384);
  spACtx.fillStyle = '#ffffff';
  spACtx.fillRect(0, 0, 256, 384);
  spACtx.fillStyle = '#000000';
  spACtx.beginPath();
  spACtx.moveTo(0, 330);
  spACtx.quadraticCurveTo(56, 384, 88, 378);
  spACtx.lineTo(128, 286);
  spACtx.lineTo(168, 378);
  spACtx.quadraticCurveTo(200, 384, 256, 330);
  spACtx.lineTo(256, 384);
  spACtx.lineTo(0, 384);
  spACtx.closePath();
  spACtx.fill();

  // 3. Dark feathered/tattered cloak alpha (Vesper / Vaelor)
  const [dkAC, dkACtx] = makeCanvas(256, 384);
  dkACtx.fillStyle = '#ffffff';
  dkACtx.fillRect(0, 0, 256, 384);
  dkACtx.fillStyle = '#000000';
  dkACtx.beginPath();
  dkACtx.moveTo(0, 255);
  dkACtx.lineTo(24, 370);
  dkACtx.lineTo(52, 290);
  dkACtx.lineTo(80, 382);
  dkACtx.lineTo(106, 282);
  dkACtx.lineTo(128, 372);
  dkACtx.lineTo(154, 276);
  dkACtx.lineTo(182, 380);
  dkACtx.lineTo(212, 288);
  dkACtx.lineTo(234, 368);
  dkACtx.lineTo(256, 258);
  dkACtx.lineTo(256, 384);
  dkACtx.lineTo(0, 384);
  dkACtx.closePath();
  dkACtx.fill();

  // 4. Fur collar texture (warm weathered wolf-pelt strands, Photo 3)
  const [furC, furCtx] = makeCanvas(128, 128);
  furCtx.fillStyle = '#7e7362';
  furCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const x = (i * 37) % 128;
    const y = (i * 53) % 128;
    const bright = i % 3 === 0 ? '#b7aa92' : i % 3 === 1 ? '#5b5042' : '#968872';
    furCtx.strokeStyle = bright;
    furCtx.lineWidth = 2;
    furCtx.beginPath();
    furCtx.moveTo(x, y);
    furCtx.lineTo(x + ((i % 7) - 3), y + 14 + (i % 9));
    furCtx.stroke();
  }

  // 5. Glowing sunburst chest sigil emblem (Photo 3 Sir Aldric!)
  const [sunC, sunCtx] = makeCanvas(128, 128);
  sunCtx.clearRect(0, 0, 128, 128);
  const rad = sunCtx.createRadialGradient(64, 64, 4, 64, 64, 54);
  rad.addColorStop(0, 'rgba(255, 224, 150, 1)');
  rad.addColorStop(0.35, 'rgba(255, 130, 42, 0.85)');
  rad.addColorStop(1, 'rgba(255, 90, 20, 0)');
  sunCtx.fillStyle = rad;
  sunCtx.fillRect(0, 0, 128, 128);
  sunCtx.strokeStyle = '#ffcf76';
  sunCtx.lineWidth = 4;
  sunCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 48 : 30;
    sunCtx.moveTo(64, 64);
    sunCtx.lineTo(64 + Math.cos(ang) * len, 64 + Math.sin(ang) * len);
  }
  sunCtx.stroke();

  // 6. Village flagstone road texture (replaces flat beige strip!)
  const [rdC, rdCtx] = makeCanvas(256, 256);
  rdCtx.fillStyle = '#47433e';
  rdCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    const y = r * (256 / 6);
    const offset = r % 2 === 0 ? 0 : 28;
    for (let c = 0; c < 4; c++) {
      const x = (c * 68 + offset) % 256;
      const shade = 82 + ((r * 13 + c * 29) % 24);
      rdCtx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade - 4})`;
      rdCtx.fillRect(x + 3, y + 3, 60, 36);
      rdCtx.strokeStyle = 'rgba(255,245,220,0.08)';
      rdCtx.strokeRect(x + 4, y + 4, 58, 34);
    }
  }

  const crimsonTatteredMap = toTex(crC, true);
  const crimsonTatteredAlpha = toTex(crAC, false);
  const sapphireFiligreeMap = toTex(spC, true);
  const sapphireFiligreeAlpha = toTex(spAC, false);
  const darkTatteredAlpha = toTex(dkAC, false);
  const furCollarMap = toTex(furC, true, 2, 1);
  const sunburstEmblemMap = toTex(sunC, true);
  const flagstoneRoadMap = toTex(rdC, true, 1, 5);

  return {
    crimsonTatteredMap,
    crimsonTatteredAlpha,
    sapphireFiligreeMap,
    sapphireFiligreeAlpha,
    darkTatteredAlpha,
    furCollarMap,
    sunburstEmblemMap,
    flagstoneRoadMap,
    dispose() {
      crimsonTatteredMap.dispose();
      crimsonTatteredAlpha.dispose();
      sapphireFiligreeMap.dispose();
      sapphireFiligreeAlpha.dispose();
      darkTatteredAlpha.dispose();
      furCollarMap.dispose();
      sunburstEmblemMap.dispose();
      flagstoneRoadMap.dispose();
    },
  };
}
