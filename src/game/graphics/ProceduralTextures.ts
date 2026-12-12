import * as THREE from 'three';
import { SurfaceType } from '../types';

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.38)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticleSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#15181E';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? '#232833' : '#101318';
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

export function createCarLiveryTexture(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, size, size);

  // Diagonal geometric WRC racing slashes
  ctx.fillStyle = secondaryHex;
  ctx.beginPath();
  ctx.moveTo(size * 0.34, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, size * 0.74);
  ctx.lineTo(size * 0.1, size * 0.35);
  ctx.closePath();
  ctx.fill();

  // Secondary carbon-dark aero wedge
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(size * 0.65, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, size * 0.38);
  ctx.closePath();
  ctx.fill();

  // Sharp motorsport accent stripe & secondary highlight
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(size * 0.25, 0);
  ctx.lineTo(size * 0.36, 0);
  ctx.lineTo(size * 0.14, size * 0.41);
  ctx.lineTo(size * 0.04, size * 0.37);
  ctx.closePath();
  ctx.fill();

  // Twin racing stripes & crisp pin-stripes
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(0, size * 0.76, size, 12);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, size * 0.79, size, 6);

  // Subtle motorsport sponsor graphic blocks
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('APEX WRC', size * 0.08, size * 0.68);
  ctx.fillStyle = accentHex;
  ctx.fillRect(size * 0.08, size * 0.7, 130, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createHouseFacadeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E5E0D5';
  ctx.fillRect(0, 0, w, h);

  // Timber base plinth & trim
  ctx.fillStyle = '#5C4433';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h * 0.48, w, 10);

  // Warm illuminated windows (top & bottom floors)
  const drawWin = (wx: number, wy: number) => {
    ctx.fillStyle = '#3E2E22';
    ctx.fillRect(wx - 4, wy - 4, 48, 52);
    ctx.fillStyle = '#FCD34D';
    ctx.fillRect(wx, wy, 40, 44);
    ctx.fillStyle = '#475569';
    ctx.fillRect(wx + 18, wy, 4, 44);
    ctx.fillRect(wx, wy + 20, 40, 4);
  };
  drawWin(34, 34);
  drawWin(174, 34);
  drawWin(34, 146);

  // Front wooden door
  ctx.fillStyle = '#4A3425';
  ctx.fillRect(166, 136, 48, 78);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(202, 174, 6, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture(
  surface: SurfaceType,
  baseHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const isAsphalt = surface === 'dry_asphalt' || surface === 'wet_asphalt';
  const isSnow = surface === 'snow' || surface === 'ice';

  const speckCount = isAsphalt ? 4800 : 7800;
  for (let i = 0; i < speckCount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = isAsphalt ? 1 + Math.random() * 1.3 : 1.2 + Math.random() * 2.8;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright
      ? `rgba(255, 255, 255, ${isSnow ? 0.16 : 0.08})`
      : `rgba(0, 0, 0, ${isSnow ? 0.06 : 0.14})`;
    ctx.fillRect(x, y, r, r);
  }

  const rutAlpha = isAsphalt ? 0.18 : 0.26;
  const leftRutX = size * 0.34;
  const rightRutX = size * 0.66;
  [leftRutX, rightRutX].forEach((rx) => {
    const grad = ctx.createLinearGradient(rx - 44, 0, rx + 44, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, `rgba(15, 18, 22, ${rutAlpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(rx - 44, 0, 88, size);
  });

  if (isAsphalt) {
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.fillRect(14, 0, 10, size);
    ctx.fillRect(size - 24, 0, 10, size);

    ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
    for (let y = 20; y < size; y += 96) {
      ctx.fillRect(size * 0.5 - 4, y, 8, 52);
    }
  } else {
    // Subtle lighter gravel shoulder borders
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(0, 0, 18, size);
    ctx.fillRect(size - 18, 0, 18, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createTerrainTexture(
  groundHex: string,
  maxAnisotropy: number,
  isIcyOrSnow = false,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = groundHex;
  ctx.fillRect(0, 0, size, size);

  if (isIcyOrSnow) {
    // Glacial ice sheets, frost veins & wind-blown snow drifts
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const s = 3 + Math.random() * 11;
      ctx.fillStyle =
        Math.random() > 0.45 ? 'rgba(235, 246, 255, 0.22)' : 'rgba(130, 185, 232, 0.18)';
      ctx.fillRect(x, y, s, s);
    }

    // Crisp crystalline ice cracks & frost streaks
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 6 + Math.random() * 18;
      const ang = (Math.random() - 0.5) * 0.5;
      ctx.strokeStyle =
        Math.random() > 0.4 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(147, 197, 253, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  } else {
    // Mottled soil, moss, and grassy pasture patches
    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const s = 2 + Math.random() * 8;
      ctx.fillStyle = Math.random() > 0.45 ? 'rgba(46, 107, 42, 0.14)' : 'rgba(18, 32, 16, 0.12)';
      ctx.fillRect(x, y, s, s);
    }

    // Crisp grass-blade & clover micro-strokes across the terrain
    for (let i = 0; i < 3600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const h = 3 + Math.random() * 7;
      ctx.strokeStyle =
        Math.random() > 0.4 ? 'rgba(92, 148, 56, 0.24)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 3, y - h);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createBarkTexture(baseHex = '#4E3929'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const h = 10 + Math.random() * 34;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, y, 2 + Math.random() * 3, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

export function createFoliageTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 9;
    const ang = Math.random() * Math.PI * 2;
    ctx.strokeStyle =
      Math.random() > 0.48 ? 'rgba(215, 240, 200, 0.35)' : 'rgba(15, 38, 18, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createGarageFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12161F';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createNumberPlateTexture(num: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 26);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 128, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChevronSignTexture(direction: 'left' | 'right'): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, w, h);

  // Outer dark border
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Draw bold double chevrons
  ctx.fillStyle = '#0F172A';
  const drawChevron = (cx: number) => {
    ctx.beginPath();
    if (direction === 'right') {
      ctx.moveTo(cx - 32, 22);
      ctx.lineTo(cx + 12, 22);
      ctx.lineTo(cx + 42, 64);
      ctx.lineTo(cx + 12, 106);
      ctx.lineTo(cx - 32, 106);
      ctx.lineTo(cx - 2, 64);
    } else {
      ctx.moveTo(cx + 32, 22);
      ctx.lineTo(cx - 12, 22);
      ctx.lineTo(cx - 42, 64);
      ctx.lineTo(cx - 12, 106);
      ctx.lineTo(cx + 32, 106);
      ctx.lineTo(cx + 2, 64);
    }
    ctx.closePath();
    ctx.fill();
  };

  drawChevron(78);
  drawChevron(174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGantryBannerTexture(
  mainText: string,
  subText: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // Checkered flags on left and right edges
  const sq = 24;
  for (let row = 0; row < h / sq; row++) {
    for (let col = 0; col < 5; col++) {
      const isWhite = (row + col) % 2 === 0;
      ctx.fillStyle = isWhite ? '#F8FAFC' : '#0F172A';
      ctx.fillRect(col * sq, row * sq, sq, sq);
      ctx.fillRect(w - (col + 1) * sq, row * sq, sq, sq);
    }
  }

  // Top & bottom accent bars
  ctx.fillStyle = accentHex;
  ctx.fillRect(120, 0, w - 240, 14);
  ctx.fillRect(120, h - 14, w - 240, 14);

  // Bold main text (META / SALIDA)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 88px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, w / 2, 82);

  // Subtext
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(subText, w / 2, 146);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGuardrailTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, w / 2, h);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(w / 2, 0, w / 2, h);

  // Metallic rib line
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, h * 0.44, w, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createRockCliffTexture(
  isSnow: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Nordic granite / slate cliff base
  ctx.fillStyle = isSnow ? '#4B5563' : '#434A54';
  ctx.fillRect(0, 0, size, size);

  // Stratified angled granite rock bands
  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * size;
    const h = 4 + Math.random() * 14;
    const tone = 52 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${tone}, ${tone + 5}, ${tone + 12}, 0.42)`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (Math.random() - 0.5) * 28);
    ctx.lineTo(size, y + h);
    ctx.lineTo(0, y + h + (Math.random() - 0.5) * 18);
    ctx.closePath();
    ctx.fill();
  }

  // Deep rock fracture crevices & shadow fissures
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 14 + Math.random() * 42;
    const ang = (Math.random() - 0.5) * 0.85;
    ctx.strokeStyle =
      Math.random() > 0.35 ? 'rgba(15, 23, 42, 0.52)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Snow/frost veins in Sweden OR Nordic moss specks in Finland
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 2 + Math.random() * 8;
    const h = 1.5 + Math.random() * 4;
    if (isSnow) {
      ctx.fillStyle =
        Math.random() > 0.35 ? 'rgba(226, 240, 255, 0.48)' : 'rgba(147, 197, 253, 0.3)';
    } else {
      ctx.fillStyle =
        Math.random() > 0.45 ? 'rgba(71, 95, 62, 0.25)' : 'rgba(148, 163, 184, 0.16)';
    }
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createBlockBarrierTexture(
  isSnow: boolean,
  hasSponsor: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Precast concrete safety block base
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete grain & weathering
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const s = 1 + Math.random() * 3;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(30,41,59,0.14)';
    ctx.fillRect(x, y, s, s);
  }

  // Lower concrete base shadow & bevel edge seams
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(0, h - 28, w, 28);
  ctx.fillRect(0, 0, 12, h);
  ctx.fillRect(w - 12, 0, 12, h);

  // High-visibility rally hazard chevron band across top/edges
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, 64, h);
  ctx.fillRect(w - 64, 0, 64, h);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(64, 0, 26, h);
  ctx.fillRect(w - 90, 0, 26, h);

  // Top frost dusting in winter stages
  if (isSnow) {
    ctx.fillStyle = 'rgba(239, 246, 255, 0.72)';
    ctx.fillRect(0, 0, w, 26);
  }

  if (hasSponsor) {
    // Center LUISERSTECH sponsor plaque on safety block
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(104, 54, w - 208, h - 108);
    ctx.fillStyle = '#06B6D4';
    ctx.fillRect(104, 54, 12, h - 108);
    ctx.fillRect(w - 116, 54, 12, h - 108);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LUISERSTECH', w / 2, h / 2 - 6);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('RALLY SAFETY PARTNER', w / 2, h / 2 + 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createLuiserstechSponsorTexture(
  variant: 'dark' | 'light',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isDark = variant === 'dark';
  ctx.fillStyle = isDark ? '#0B1220' : '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric tech grid lines
  ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx < w; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }

  // Dynamic diagonal motorsport accent slashes
  ctx.fillStyle = '#06B6D4';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(74, 0);
  ctx.lineTo(34, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(w - 34, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(w - 74, h);
  ctx.closePath();
  ctx.fill();

  // Top & bottom trim bars
  ctx.fillStyle = isDark ? '#0284C7' : '#0F172A';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  // Geometric tech emblem chevron
  ctx.fillStyle = '#06B6D4';
  ctx.beginPath();
  ctx.moveTo(92, 82);
  ctx.lineTo(122, 82);
  ctx.lineTo(106, 122);
  ctx.lineTo(132, 122);
  ctx.lineTo(96, 168);
  ctx.lineTo(106, 132);
  ctx.lineTo(80, 132);
  ctx.closePath();
  ctx.fill();

  // Bold LUISERSTECH brand typography
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px sans-serif';
  ctx.fillStyle = isDark ? '#FFFFFF' : '#0F172A';
  ctx.fillText('LUISERS', 142, 114);

  const luisersWidth = ctx.measureText('LUISERS').width;
  ctx.fillStyle = '#06B6D4';
  ctx.fillText('TECH', 142 + luisersWidth + 2, 114);

  // Subtitle
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = isDark ? '#F59E0B' : '#0284C7';
  ctx.fillText('OFFICIAL RALLY SPONSOR  ·  PERFORMANCE & TECH', w / 2, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

