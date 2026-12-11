import * as THREE from 'three';
import { MAGIC_KB_SPEC, MAGIC_KEYBOARD_KEYS } from './keyboardLayout';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  {
    colorSpace = THREE.NoColorSpace,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 4,
    wrap = THREE.RepeatWrapping
  }: {
    colorSpace?: THREE.ColorSpace;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    wrap?: THREE.Wrapping;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodFloorTextures(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(512, 512);
  const [bumpCanvas, bCtx] = createCanvas(512, 512);

  cCtx.fillStyle = '#EFE3D8';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  const planks = 6;
  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const toneShift = ((i * 19) % 14) - 7;
    cCtx.fillStyle = `rgb(${236 + toneShift}, ${222 + toneShift}, ${210 + toneShift})`;
    cCtx.fillRect(0, y + 1, 512, plankH - 2);

    for (let g = 0; g < 18; g++) {
      const gy = y + 4 + ((g * 17) % (plankH - 8));
      cCtx.strokeStyle = 'rgba(176, 146, 128, 0.14)';
      cCtx.lineWidth = 1;
      cCtx.beginPath();
      cCtx.moveTo(0, gy);
      cCtx.bezierCurveTo(170, gy + ((g % 3) - 1) * 2, 340, gy - ((g % 2) * 2), 512, gy);
      cCtx.stroke();

      bCtx.strokeStyle = 'rgba(110, 110, 110, 0.25)';
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.lineTo(512, gy);
      bCtx.stroke();
    }

    cCtx.fillStyle = 'rgba(160, 134, 118, 0.26)';
    cCtx.fillRect(0, y, 512, 2);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, y, 512, 2);

    const jointX = ((i * 173 + 90) % 440) + 36;
    cCtx.fillRect(jointX, y, 2, plankH);
    bCtx.fillRect(jointX, y, 2, plankH);
  }

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 4,
      repeatY: 4,
      anisotropy
    }),
    bumpMap: finalizeTexture(bumpCanvas, {
      repeatX: 4,
      repeatY: 4,
      anisotropy
    })
  };
}

export function createBlushDeskTextures(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(512, 512);
  const [bumpCanvas, bCtx] = createCanvas(512, 512);
  const [roughCanvas, rCtx] = createCanvas(512, 512);

  // Warm painted blush wood base (subtle satin lacquer over fine wood pores)
  cCtx.fillStyle = '#ECC1CF';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#7A7A7A';
  rCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.08) * 3;
    const tone = ((y * 13) % 7) - 3;
    cCtx.fillStyle = `rgb(${236 + tone}, ${193 + tone}, ${207 + tone})`;
    cCtx.fillRect(0, y, 512, 1);

    const bVal = 126 + ((y * 7) % 8);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, 512, 1);

    const rVal = 114 + Math.round(wave * 2) + ((y * 11) % 12);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, 512, 2);
  }

  // Faint painted wood pore streaks
  for (let i = 0; i < 65; i++) {
    const sy = (i * 29) % 512;
    const sx = (i * 97) % 420;
    const len = 45 + ((i * 23) % 90);
    cCtx.strokeStyle = 'rgba(214, 162, 180, 0.16)';
    cCtx.lineWidth = 1;
    cCtx.beginPath();
    cCtx.moveTo(sx, sy);
    cCtx.lineTo(sx + len, sy + ((i % 3) - 1));
    cCtx.stroke();
  }

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 2,
      repeatY: 1,
      anisotropy
    }),
    bumpMap: finalizeTexture(bumpCanvas, { repeatX: 2, repeatY: 1, anisotropy }),
    roughnessMap: finalizeTexture(roughCanvas, { repeatX: 2, repeatY: 1, anisotropy })
  };
}

/**
 * Refined short-pile woven upholstery texture (fine cross-weave yarns
 * and organic micro-slub variation, avoiding artificial polka-dot circles).
 */
export function createBoucleTextures(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(256, 256);
  const [bumpCanvas, bCtx] = createCanvas(256, 256);
  const [roughCanvas, rCtx] = createCanvas(256, 256);

  cCtx.fillStyle = '#F5CED9';
  cCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#D8D8D8';
  rCtx.fillRect(0, 0, 256, 256);

  // Subtle woven warp & weft threads
  for (let i = 0; i < 256; i += 2) {
    const warpTone = ((i * 17) % 10) - 5;
    cCtx.fillStyle = `rgba(${246 + warpTone}, ${208 + warpTone}, ${219 + warpTone}, 0.55)`;
    cCtx.fillRect(i, 0, 1, 256);

    const weftTone = ((i * 23) % 10) - 5;
    cCtx.fillStyle = `rgba(${241 + weftTone}, ${198 + weftTone}, ${211 + weftTone}, 0.45)`;
    cCtx.fillRect(0, i, 256, 1);

    const bWarp = 120 + ((i * 19) % 24);
    bCtx.fillStyle = `rgb(${bWarp},${bWarp},${bWarp})`;
    bCtx.fillRect(i, 0, 1, 256);

    const bWeft = 122 + ((i * 13) % 22);
    bCtx.fillStyle = `rgba(${bWeft},${bWeft},${bWeft}, 0.5)`;
    bCtx.fillRect(0, i, 256, 1);
  }

  // Fine textile slub knots (tiny 1-2px organic variation)
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const hash = (x * 37 + y * 73) % 29;
      if (hash < 8) {
        const lum = hash - 4;
        cCtx.fillStyle = `rgba(${250 + lum}, ${216 + lum}, ${225 + lum}, 0.55)`;
        cCtx.fillRect(x, y, 2, 1);
        const bv = 148 + hash * 4;
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x, y, 2, 1);
        const rv = 205 + hash * 4;
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x, y, 2, 2);
      }
    }
  }

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 6,
      repeatY: 6,
      anisotropy
    }),
    bumpMap: finalizeTexture(bumpCanvas, {
      repeatX: 6,
      repeatY: 6,
      anisotropy
    }),
    roughnessMap: finalizeTexture(roughCanvas, {
      repeatX: 6,
      repeatY: 6,
      anisotropy
    })
  };
}

export function createCurtainTextures(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(256, 256);
  const [bumpCanvas, bCtx] = createCanvas(256, 256);

  cCtx.fillStyle = '#FCF6F2';
  cCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 2) {
    const shade = ((i * 11) % 6) - 3;
    cCtx.fillStyle = `rgba(${248 + shade}, ${241 + shade}, ${237 + shade}, 0.48)`;
    cCtx.fillRect(i, 0, 1, 256);
    cCtx.fillRect(0, i, 256, 1);

    const bv = 122 + ((i * 7) % 14);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(i, 0, 1, 256);
  }

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 4,
      repeatY: 8,
      anisotropy
    }),
    bumpMap: finalizeTexture(bumpCanvas, {
      repeatX: 4,
      repeatY: 8,
      anisotropy
    })
  };
}

export function createRugTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(512, 384);
  ctx.fillStyle = '#F6EFEA';
  ctx.fillRect(0, 0, 512, 384);

  for (let y = 0; y < 384; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(218, 195, 198, 0.22)' : 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  ctx.strokeStyle = '#DFBAC5';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 464, 336);
  ctx.strokeStyle = '#EAD2D9';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 312);

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

export function createClockFaceTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(512, 512);
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#FFF9F6';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle radial dial bevel shading
  const dialGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 248);
  dialGrad.addColorStop(0, '#FFFCFA');
  dialGrad.addColorStop(0.86, '#FBF1EE');
  dialGrad.addColorStop(1, '#EAD4DA');
  ctx.fillStyle = dialGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#E2BECA';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 226, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const rOuter = 212;
    const rInner = isHour ? 190 : 203;
    ctx.strokeStyle = isHour ? '#6E4654' : '#C59FA9';
    ctx.lineWidth = isHour ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
    ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
    ctx.stroke();
  }

  ctx.fillStyle = '#4E2F3A';
  ctx.font = '600 34px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('12', cx, 92);
  ctx.fillText('3', 420, cy);
  ctx.fillText('6', cx, 420);
  ctx.fillText('9', 92, cy);

  ctx.fillStyle = '#B07488';
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BLUSH', cx, 168);

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

export function createEditorialFrameTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(384, 512);
  ctx.fillStyle = '#FAF3EE';
  ctx.fillRect(0, 0, 384, 512);

  ctx.fillStyle = '#F2D2DC';
  ctx.beginPath();
  ctx.arc(192, 220, 108, Math.PI, 0);
  ctx.lineTo(300, 370);
  ctx.lineTo(84, 370);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#C98A9C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(192, 220, 88, Math.PI, 0);
  ctx.lineTo(280, 355);
  ctx.lineTo(104, 355);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#6A4450';
  ctx.font = '600 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Blush Studio', 192, 425);

  ctx.fillStyle = '#A87886';
  ctx.font = '500 14px sans-serif';
  ctx.fillText('CURATED WORKSPACE', 192, 456);

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

export function createBotanicalLeafTexture(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(256, 384);
  const [bumpCanvas, bCtx] = createCanvas(256, 384);

  // Leaf surface color gradient + organic chlorophyll mottling
  const grad = cCtx.createLinearGradient(0, 384, 0, 0);
  grad.addColorStop(0, '#4F7252');
  grad.addColorStop(0.55, '#648966');
  grad.addColorStop(1, '#779C74');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 256, 384);

  bCtx.fillStyle = '#7E7E7E';
  bCtx.fillRect(0, 0, 256, 384);

  // Central midrib vein (paler chartreuse-sage)
  const ribGrad = cCtx.createLinearGradient(128, 384, 128, 12);
  ribGrad.addColorStop(0, '#99B58C');
  ribGrad.addColorStop(1, '#7DA178');
  cCtx.strokeStyle = ribGrad;
  cCtx.lineWidth = 7;
  cCtx.lineCap = 'round';
  cCtx.beginPath();
  cCtx.moveTo(128, 380);
  cCtx.quadraticCurveTo(130, 195, 128, 16);
  cCtx.stroke();

  bCtx.strokeStyle = '#C8C8C8';
  bCtx.lineWidth = 8;
  bCtx.beginPath();
  bCtx.moveTo(128, 380);
  bCtx.lineTo(128, 16);
  bCtx.stroke();

  // Secondary curved lateral veins (paired left & right)
  for (let i = 0; i < 8; i++) {
    const startY = 340 - i * 38;
    const endY = startY - 46;
    const spread = 112 - Math.abs(i - 3) * 10;

    [-1, 1].forEach((dir) => {
      cCtx.strokeStyle = 'rgba(158, 186, 144, 0.65)';
      cCtx.lineWidth = 2.4;
      cCtx.beginPath();
      cCtx.moveTo(128, startY);
      cCtx.quadraticCurveTo(128 + dir * spread * 0.55, startY - 12, 128 + dir * spread, endY);
      cCtx.stroke();

      bCtx.strokeStyle = 'rgba(182, 182, 182, 0.7)';
      bCtx.lineWidth = 2.4;
      bCtx.beginPath();
      bCtx.moveTo(128, startY);
      bCtx.quadraticCurveTo(128 + dir * spread * 0.55, startY - 12, 128 + dir * spread, endY);
      bCtx.stroke();
    });
  }

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    bumpMap: finalizeTexture(bumpCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    })
  };
}

export function createSoilTexture(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(256, 256);
  const [bumpCanvas, bCtx] = createCanvas(256, 256);

  cCtx.fillStyle = '#4A362D';
  cCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 720; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = 1.2 + (i % 4) * 0.9;
    const isPerlite = i % 29 === 0;
    const tone = (i % 24) - 12;
    cCtx.fillStyle = isPerlite
      ? '#C6B7A9'
      : `rgb(${72 + tone}, ${53 + tone}, ${44 + tone})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = isPerlite ? 210 : 85 + (i % 90);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: finalizeTexture(colorCanvas, { colorSpace: THREE.SRGBColorSpace, anisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { anisotropy })
  };
}

export function createBookPagesTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#F7F1E8';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(182, 162, 148, 0.36)' : 'rgba(255, 253, 249, 0.5)';
    ctx.fillRect(0, y, 256, 1.4);
  }
  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace, anisotropy });
}

export function createRulerTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(64, 512);
  ctx.fillStyle = '#E5C6B7';
  ctx.fillRect(0, 0, 64, 512);
  ctx.fillStyle = '#6B483F';
  for (let y = 16; y < 496; y += 8) {
    const isMajor = (y - 16) % 32 === 0;
    ctx.fillRect(0, y, isMajor ? 22 : 12, isMajor ? 2 : 1);
  }
  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

function drawDiagramBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  title: string,
  sub?: string
) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2B2430';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, x + w / 2, y + (sub ? 30 : h / 2 + 7));
  if (sub) {
    ctx.fillStyle = '#5A4A56';
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sub, x + w / 2, y + 56);
  }
}

function drawArrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color = '#7C4B5E') {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 11;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
}

/**
 * Generates crisp, legible 1024x1448 computer engineering study sheets
 * covering Cloud Computing Architecture, IaaS/PaaS/SaaS, Deployment Models,
 * Client-Server Communication, and Infrastructure Components.
 */
export function createCloudNotesTextures(anisotropy: number) {
  // SHEET 1: Cloud Computing Architecture & Service Models
  const [c1, ctx1] = createCanvas(1024, 1448);
  ctx1.fillStyle = '#F2EAE0';
  ctx1.fillRect(0, 0, 1024, 1448);

  // Subtle engineering ruled lines & left pink margin rule
  ctx1.strokeStyle = 'rgba(138, 122, 140, 0.36)';
  ctx1.lineWidth = 2.0;
  for (let y = 132; y < 1400; y += 44) {
    ctx1.beginPath();
    ctx1.moveTo(42, y);
    ctx1.lineTo(982, y);
    ctx1.stroke();
  }
  ctx1.strokeStyle = 'rgba(196, 92, 124, 0.72)';
  ctx1.lineWidth = 3.2;
  ctx1.beginPath();
  ctx1.moveTo(106, 20);
  ctx1.lineTo(106, 1428);
  ctx1.stroke();

  // Header & date
  ctx1.fillStyle = '#24141B';
  ctx1.font = 'italic 700 44px "Cormorant Garamond", Georgia, serif';
  ctx1.textAlign = 'left';
  ctx1.fillText('Cloud Computing Architecture', 128, 86);
  ctx1.strokeStyle = '#AD4D6D';
  ctx1.lineWidth = 4.5;
  ctx1.beginPath();
  ctx1.moveTo(128, 100);
  ctx1.lineTo(668, 100);
  ctx1.stroke();

  ctx1.fillStyle = '#6B4250';
  ctx1.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx1.textAlign = 'right';
  ctx1.fillText('CSE Notes · Unit III', 964, 84);

  // Section 1: Client-Server Request Flow Diagram
  ctx1.textAlign = 'left';
  ctx1.fillStyle = '#2E1821';
  ctx1.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText('1. Client-Server & Cloud Infrastructure Flow', 128, 162);

  drawDiagramBox(ctx1, 134, 198, 190, 86, '#F2D6E0', '#964761', 'Client App', 'Browser / Mobile');
  drawArrow(ctx1, 326, 241, 396, 241);
  ctx1.fillStyle = '#6E3749';
  ctx1.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx1.textAlign = 'center';
  ctx1.fillText('HTTPS', 361, 226);

  drawDiagramBox(ctx1, 400, 198, 224, 86, '#E4DCF0', '#6E5194', 'Load Balancer', 'TLS + Routing');
  drawArrow(ctx1, 626, 241, 696, 241);

  drawDiagramBox(ctx1, 700, 198, 250, 86, '#DCEADB', '#456E52', 'Compute Cluster', 'VMs / Containers');
  drawArrow(ctx1, 825, 286, 825, 344);
  drawArrow(ctx1, 740, 286, 570, 344);

  drawDiagramBox(ctx1, 430, 348, 235, 80, '#F5E4CA', '#966A36', 'Managed DB', 'SQL / NoSQL');
  drawDiagramBox(ctx1, 710, 348, 240, 80, '#F5E4CA', '#966A36', 'Object Storage', 'Buckets + CDN');

  // Section 2: Service Models (IaaS / PaaS / SaaS)
  ctx1.textAlign = 'left';
  ctx1.fillStyle = '#2E1821';
  ctx1.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText('2. Cloud Service Models (IaaS · PaaS · SaaS)', 128, 496);

  const models = [
    {
      name: 'SaaS',
      full: 'Software as a Service',
      desc: 'End-user apps via browser (Gmail, Docs, Figma)',
      bg: '#F3D7E1',
      border: '#9C4C66'
    },
    {
      name: 'PaaS',
      full: 'Platform as a Service',
      desc: 'Managed runtime, OS & scaling — dev deploys code',
      bg: '#EFE0CE',
      border: '#926745'
    },
    {
      name: 'IaaS',
      full: 'Infrastructure as a Service',
      desc: 'Virtual Servers, VPC Networking & Block Storage',
      bg: '#DCE8DF',
      border: '#486F54'
    }
  ];

  models.forEach((m, idx) => {
    const my = 532 + idx * 116;
    ctx1.fillStyle = m.bg;
    ctx1.strokeStyle = m.border;
    ctx1.lineWidth = 3.5;
    ctx1.beginPath();
    ctx1.roundRect(134, my, 816, 94, 12);
    ctx1.fill();
    ctx1.stroke();

    ctx1.fillStyle = '#241219';
    ctx1.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx1.fillText(m.name, 162, my + 43);
    ctx1.font = '700 21px "Plus Jakarta Sans", sans-serif';
    ctx1.fillStyle = '#5D3141';
    ctx1.fillText(`— ${m.full}`, 254, my + 42);
    ctx1.fillStyle = '#2F2026';
    ctx1.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx1.fillText(m.desc, 162, my + 75);
  });

  // Section 3: Core Infrastructure Components & Annotations
  ctx1.fillStyle = '#2E1821';
  ctx1.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText('3. Core Infrastructure Components', 128, 940);

  const bullets = [
    '• Compute: Virtual Machines (Hypervisor) & lightweight Containers',
    '• Storage: Block (SSD volumes), File (NFS), Object (immutable blobs)',
    '• Networking: VPC subnets, DNS routing, API Gateway & Edge CDN',
    '• Elasticity: Auto-scaling groups react to CPU / request latency'
  ];
  ctx1.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx1.fillStyle = '#271A1F';
  bullets.forEach((line, i) => {
    ctx1.fillText(line, 138, 996 + i * 52);
  });

  // Handwritten margin callout box
  ctx1.fillStyle = '#F7E3E9';
  ctx1.strokeStyle = '#AD5672';
  ctx1.lineWidth = 3;
  ctx1.beginPath();
  ctx1.roundRect(138, 1236, 810, 128, 12);
  ctx1.fill();
  ctx1.stroke();
  ctx1.fillStyle = '#732942';
  ctx1.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText('Key Exam Takeaway:', 164, 1278);
  ctx1.fillStyle = '#2F1F25';
  ctx1.font = '600 21px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText('Shared Responsibility: Provider secures physical hardware & cloud;', 164, 1314);
  ctx1.fillText('tenant secures IAM roles, data encryption, and app endpoints.', 164, 1344);

  // SHEET 2: Public, Private & Hybrid Cloud Deployment Models
  const [c2, ctx2] = createCanvas(1024, 1448);
  ctx2.fillStyle = '#EDE4DA';
  ctx2.fillRect(0, 0, 1024, 1448);

  // Subtle dot-grid engineering sheet
  ctx2.fillStyle = 'rgba(128, 110, 116, 0.45)';
  for (let y = 56; y < 1410; y += 36) {
    for (let x = 56; x < 980; x += 36) {
      ctx2.fillRect(x, y, 3, 3);
    }
  }

  ctx2.fillStyle = '#24141B';
  ctx2.font = 'italic 700 44px "Cormorant Garamond", Georgia, serif';
  ctx2.textAlign = 'left';
  ctx2.fillText('Cloud Deployment Models', 86, 94);
  ctx2.strokeStyle = '#AD4D6D';
  ctx2.lineWidth = 4;
  ctx2.beginPath();
  ctx2.moveTo(86, 108);
  ctx2.lineTo(548, 108);
  ctx2.stroke();

  // Three-column deployment diagram
  drawDiagramBox(ctx2, 86, 168, 260, 128, '#F2D6E0', '#964761', 'Public Cloud', 'Multi-tenant · Pay-as-you-go');
  drawDiagramBox(ctx2, 382, 168, 260, 128, '#DCE8DF', '#486F54', 'Private Cloud', 'Dedicated · High Compliance');
  drawDiagramBox(ctx2, 678, 168, 260, 128, '#E4DCF0', '#6E5194', 'Hybrid Cloud', 'VPN / Direct Connect Bridge');

  drawArrow(ctx2, 348, 232, 380, 232);
  drawArrow(ctx2, 644, 232, 676, 232);

  ctx2.textAlign = 'left';
  ctx2.fillStyle = '#2E1821';
  ctx2.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx2.fillText('Comparison Summary:', 86, 376);

  const notes2 = [
    '• Public Cloud: Shared multi-tenant pool, rapid elasticity, zero CapEx',
    '• Private Cloud: Isolated single-tenant infra, strict governance control',
    '• Hybrid Cloud: Burst sensitive workloads across private + public tiers',
    '• Hypervisor (Type 1): Bare-metal VM isolation for CPU, RAM & NICs',
    '• Latency & Availability: Multi-AZ replication + Geo-redundant backups'
  ];
  ctx2.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx2.fillStyle = '#271A1F';
  notes2.forEach((line, idx) => {
    ctx2.fillText(line, 92, 434 + idx * 54);
  });

  return {
    sheet1: finalizeTexture(c1, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    sheet2: finalizeTexture(c2, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    })
  };
}

export function createContactShadowTexture() {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  grad.addColorStop(0, 'rgba(54, 28, 38, 0.36)');
  grad.addColorStop(0.55, 'rgba(54, 28, 38, 0.14)');
  grad.addColorStop(1, 'rgba(54, 28, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an always-ON crisp 2048x1280 BlushOS display texture for the
 * front-facing 3D monitor mesh during steep oblique Orbit Room angles.
 */
export function createMonitorFallbackTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(2048, 1280);

  const grad = ctx.createLinearGradient(0, 0, 2048, 1280);
  grad.addColorStop(0, '#FBF3F0');
  grad.addColorStop(0.5, '#F6DCE4');
  grad.addColorStop(1, '#EBBAC9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 1280);

  // Flowing decorative silk ribbons
  ctx.fillStyle = 'rgba(218, 149, 172, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 840);
  ctx.bezierCurveTo(560, 520, 1240, 1120, 2048, 480);
  ctx.lineTo(2048, 1280);
  ctx.lineTo(0, 1280);
  ctx.closePath();
  ctx.fill();

  // Top menu bar
  ctx.fillStyle = 'rgba(255, 249, 250, 0.90)';
  ctx.fillRect(0, 0, 2048, 60);
  ctx.fillStyle = '#4A2E38';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BlushOS  |  About — Swapnali Mandave', 40, 39);
  ctx.textAlign = 'right';
  ctx.fillText('98%  ·  Blush Studio', 2004, 39);
  ctx.textAlign = 'left';

  // Left desktop icons (2 columns x 4 rows)
  const labels = ['About', 'Projects', 'Skills', 'Calculator', 'Resume', 'Contact', 'LinkedIn', 'GitHub'];
  for (let i = 0; i < 8; i++) {
    const row = i % 4;
    const col = Math.floor(i / 4);
    const ix = 60 + col * 164;
    const iy = 108 + row * 184;
    ctx.fillStyle = 'rgba(255, 251, 252, 0.92)';
    ctx.beginPath();
    ctx.roundRect(ix, iy, 100, 100, 26);
    ctx.fill();
    ctx.fillStyle = '#432831';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], ix + 50, iy + 132);
  }
  ctx.textAlign = 'left';

  // Open About window silhouette
  ctx.fillStyle = 'rgba(255, 252, 253, 0.96)';
  ctx.beginPath();
  ctx.roundRect(436, 152, 1220, 840, 32);
  ctx.fill();
  ctx.fillStyle = '#F7E7EC';
  ctx.beginPath();
  ctx.roundRect(436, 152, 1220, 74, [32, 32, 0, 0]);
  ctx.fill();

  const dots = ['#FF5F56', '#FFBD2E', '#27C93F'];
  dots.forEach((c, idx) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(486 + idx * 36, 189, 11, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#432A33';
  ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Swapnali Mandave', 506, 310);
  ctx.fillStyle = '#8C5E6E';
  ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("B.Tech Computer Science & Engineering · Cummins College, Pune", 506, 356);

  ctx.fillStyle = '#5B4049';
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Building practical full-stack web apps, DBMS platforms, and interactive visualizers.', 506, 444);

  // Bottom dock
  ctx.fillStyle = 'rgba(255, 248, 250, 0.90)';
  ctx.beginPath();
  ctx.roundRect(544, 1126, 960, 112, 36);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#E8B8C8' : '#F3D6E0';
    ctx.beginPath();
    ctx.roundRect(584 + i * 112, 1146, 76, 76, 20);
    ctx.fill();
  }

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

/**
 * Generates an ultra-crisp 2048x596 transparent legend overlay aligned 1:1
 * with every 3D sculpted keycap of the full-size Magic Keyboard with Numeric Keypad.
 */
export function createMagicKeyboardLegendTexture(anisotropy: number) {
  const W = 2048;
  const H = Math.round((MAGIC_KB_SPEC.bodyDepth / MAGIC_KB_SPEC.bodyWidth) * W);
  const [canvas, ctx] = createCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  for (const k of MAGIC_KEYBOARD_KEYS) {
    if (!k.label && !k.secondaryLabel) continue;
    const cx = (k.x / MAGIC_KB_SPEC.bodyWidth + 0.5) * W;
    const cy = (k.z / MAGIC_KB_SPEC.bodyDepth + 0.5) * H;
    const kw = (k.width / MAGIC_KB_SPEC.bodyWidth) * W;
    const kh = (k.depth / MAGIC_KB_SPEC.bodyDepth) * H;

    ctx.fillStyle = k.accent ? '#6D4956' : '#5D3C48';

    if (k.secondaryLabel) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 14px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillText(k.secondaryLabel, cx, cy - kh * 0.19);
      ctx.font = '600 15px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillText(k.label, cx, cy + kh * 0.20);
      continue;
    }

    const isSingleChar = k.label.length === 1 && !['⌘', '⏏', '↖', '↘', '⇞', '⇟', '⌦', '▲', '▼', '◀', '▶'].includes(k.label);
    if (isSingleChar) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const isLetter = /^[A-Z0-9]$/.test(k.label);
      ctx.font = isLetter
        ? '600 20px "Plus Jakarta Sans", -apple-system, sans-serif'
        : '600 19px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillText(k.label, cx, cy + 1);
    } else if (k.row === 0) {
      ctx.textAlign = k.align === 'left' ? 'left' : 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 13px "Plus Jakarta Sans", -apple-system, sans-serif';
      const tx = k.align === 'left' ? cx - kw * 0.34 : cx;
      ctx.fillText(k.label, tx, cy + 1);
    } else if (k.id === 'lcmd' || k.id === 'rcmd') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 17px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillText('⌘', cx + (k.id === 'lcmd' ? kw * 0.18 : -kw * 0.18), cy - kh * 0.14);
      ctx.font = '600 11px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillText('command', cx, cy + kh * 0.22);
    } else if (['▲', '▼', '◀', '▶'].includes(k.label)) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 14px "Plus Jakarta Sans", -apple-system, sans-serif';
      ctx.fillText(k.label, cx, cy + 1);
    } else {
      ctx.textBaseline = 'middle';
      ctx.font = '600 12px "Plus Jakarta Sans", -apple-system, sans-serif';
      if (k.align === 'left') {
        ctx.textAlign = 'left';
        ctx.fillText(k.label, cx - kw * 0.36, cy + kh * 0.14);
      } else if (k.align === 'right') {
        ctx.textAlign = 'right';
        ctx.fillText(k.label, cx + kw * 0.36, cy + kh * 0.14);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(k.label, cx, cy + 1);
      }
      if (k.id === 'caps') {
        ctx.fillStyle = '#9D838D';
        ctx.beginPath();
        ctx.arc(cx - kw * 0.32, cy - kh * 0.22, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}
