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

  cCtx.fillStyle = '#E6D6C7';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  const planks = 6;
  const plankH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const toneShift = ((i * 19) % 16) - 8;
    cCtx.fillStyle = `rgb(${229 + toneShift}, ${212 + toneShift}, ${196 + toneShift})`;
    cCtx.fillRect(0, y + 1, 512, plankH - 2);

    for (let g = 0; g < 18; g++) {
      const gy = y + 4 + ((g * 17) % (plankH - 8));
      cCtx.strokeStyle = 'rgba(165, 133, 114, 0.19)';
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

    cCtx.fillStyle = 'rgba(148, 118, 102, 0.30)';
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

  // Richer dusty blush pink (#E8BFC8) painted satin wood finish
  cCtx.fillStyle = '#E8BFC8';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#7A7A7A';
  rCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.08) * 3;
    const tone = ((y * 13) % 9) - 4;
    cCtx.fillStyle = `rgb(${232 + tone}, ${191 + tone}, ${200 + tone})`;
    cCtx.fillRect(0, y, 512, 1);

    const bVal = 125 + ((y * 7) % 10);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, 512, 1);

    const rVal = 114 + Math.round(wave * 2) + ((y * 11) % 12);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, 512, 2);
  }

  // Subtle dusty rose painted wood pore variation
  for (let i = 0; i < 65; i++) {
    const sy = (i * 29) % 512;
    const sx = (i * 97) % 420;
    const len = 45 + ((i * 23) % 90);
    cCtx.strokeStyle = 'rgba(201, 143, 159, 0.18)';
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

  cCtx.fillStyle = '#F3C5D4';
  cCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#7E7E7E';
  bCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#D8D8D8';
  rCtx.fillRect(0, 0, 256, 256);

  // Tactile woven basketweave warp & weft threads
  for (let i = 0; i < 256; i += 2) {
    const warpTone = ((i * 17) % 14) - 7;
    cCtx.fillStyle = `rgba(${244 + warpTone}, ${196 + warpTone}, ${212 + warpTone}, 0.65)`;
    cCtx.fillRect(i, 0, 1, 256);

    const weftTone = ((i * 23) % 14) - 7;
    cCtx.fillStyle = `rgba(${236 + weftTone}, ${182 + weftTone}, ${201 + weftTone}, 0.56)`;
    cCtx.fillRect(0, i, 256, 1);

    const bWarp = 108 + ((i * 19) % 40);
    bCtx.fillStyle = `rgb(${bWarp},${bWarp},${bWarp})`;
    bCtx.fillRect(i, 0, 1, 256);

    const bWeft = 112 + ((i * 13) % 36);
    bCtx.fillStyle = `rgba(${bWeft},${bWeft},${bWeft}, 0.55)`;
    bCtx.fillRect(0, i, 256, 1);
  }

  // Fine woven slub highlights & cross-over tufts for soft upholstery depth
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const hash = (x * 37 + y * 73) % 29;
      if (hash < 10) {
        const lum = hash - 4;
        cCtx.fillStyle = `rgba(${251 + lum}, ${216 + lum}, ${227 + lum}, 0.64)`;
        cCtx.fillRect(x, y, 2, 1);
        const bv = 154 + hash * 6;
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x, y, 2, 1);
        const rv = 200 + hash * 4;
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x, y, 2, 2);
      } else if (hash > 24) {
        cCtx.fillStyle = 'rgba(222, 165, 186, 0.34)';
        cCtx.fillRect(x, y, 1, 2);
        bCtx.fillStyle = 'rgb(96,96,96)';
        bCtx.fillRect(x, y, 1, 2);
      }
    }
  }

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 7,
      repeatY: 7,
      anisotropy
    }),
    bumpMap: finalizeTexture(bumpCanvas, {
      repeatX: 7,
      repeatY: 7,
      anisotropy
    }),
    roughnessMap: finalizeTexture(roughCanvas, {
      repeatX: 7,
      repeatY: 7,
      anisotropy
    })
  };
}

export function createCurtainTextures(anisotropy: number) {
  const [colorCanvas, cCtx] = createCanvas(256, 256);
  const [bumpCanvas, bCtx] = createCanvas(256, 256);

  // Soft warm cream sheer linen (#F7EFE5) with realistic slub & fine warp/weft weave
  cCtx.fillStyle = '#F7EFE5';
  cCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 2) {
    const shade = ((i * 11) % 10) - 5;
    cCtx.fillStyle = `rgba(${241 + shade}, ${231 + shade}, ${220 + shade}, 0.58)`;
    cCtx.fillRect(i, 0, 1, 256);
    cCtx.fillStyle = `rgba(${249 + shade}, ${241 + shade}, ${231 + shade}, 0.46)`;
    cCtx.fillRect(0, i, 256, 1);

    const bv = 114 + ((i * 7) % 28);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(i, 0, 1, 256);
    bCtx.fillStyle = `rgba(${116 + ((i * 5) % 22)}, ${116 + ((i * 5) % 22)}, ${116 + ((i * 5) % 22)}, 0.52)`;
    bCtx.fillRect(0, i, 256, 1);
  }

  // Subtle organic slub fibers across linen weave
  for (let s = 0; s < 140; s++) {
    const sx = (s * 43) % 240;
    const sy = (s * 89) % 256;
    const len = 10 + (s % 18);
    cCtx.fillStyle = s % 2 === 0 ? 'rgba(255, 251, 245, 0.42)' : 'rgba(222, 206, 190, 0.28)';
    cCtx.fillRect(sx, sy, len, 1);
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
  ctx.fillStyle = '#F5EDE4';
  ctx.fillRect(0, 0, 512, 384);

  for (let y = 0; y < 384; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(185, 149, 128, 0.20)' : 'rgba(255, 250, 244, 0.28)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  ctx.strokeStyle = '#C98F9F';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 464, 336);
  ctx.strokeStyle = '#B99580';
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

  ctx.fillStyle = '#F5EDE4';
  ctx.fillRect(0, 0, 512, 512);

  // Warm ivory radial dial bevel shading
  const dialGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 248);
  dialGrad.addColorStop(0, '#FAF4EC');
  dialGrad.addColorStop(0.86, '#F2E7DC');
  dialGrad.addColorStop(1, '#DFCFC4');
  ctx.fillStyle = dialGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#C98F9F';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 226, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const rOuter = 212;
    const rInner = isHour ? 190 : 203;
    ctx.strokeStyle = isHour ? '#654B50' : '#B99580';
    ctx.lineWidth = isHour ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
    ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
    ctx.stroke();
  }

  ctx.fillStyle = '#654B50';
  ctx.font = '600 34px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('12', cx, 92);
  ctx.fillText('3', 420, cy);
  ctx.fillText('6', cx, 420);
  ctx.fillText('9', 92, cy);

  ctx.fillStyle = '#C98F9F';
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BLUSH', cx, 168);

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

export function createEditorialFrameTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(768, 1024);

  // Warm handmade cotton paper base
  const paperGrad = ctx.createLinearGradient(0, 0, 768, 1024);
  paperGrad.addColorStop(0, '#F6EFE4');
  paperGrad.addColorStop(0.55, '#F2E7D8');
  paperGrad.addColorStop(1, '#ECDEC9');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, 768, 1024);

  // Subtle tactile archival paper grain
  for (let i = 0; i < 1600; i++) {
    const px = (i * 197) % 768;
    const py = (i * 313) % 1024;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(185, 155, 128, 0.08)' : 'rgba(255, 252, 246, 0.14)';
    ctx.fillRect(px, py, (i % 3) + 1, 1);
  }

  const paintWatercolorBlob = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rot: number,
    rgb: string,
    alpha: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    for (let layer = 0; layer < 4; layer++) {
      const s = 1 - layer * 0.06;
      ctx.fillStyle = `rgba(${rgb}, ${alpha * (0.52 + layer * 0.14)})`;
      ctx.beginPath();
      ctx.ellipse((layer - 1.5) * 3, (1 - layer) * 2, rx * s, ry * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.42})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  // Coordinated organic watercolor washes (terracotta, blush pink, dusty rose, muted sage, warm beige)
  paintWatercolorBlob(260, 275, 138, 168, -0.24, '196, 121, 90', 0.46); // Terracotta
  paintWatercolorBlob(495, 445, 162, 185, 0.18, '232, 191, 200', 0.56); // Blush pink
  paintWatercolorBlob(275, 675, 148, 140, -0.15, '201, 143, 159', 0.44); // Dusty rose
  paintWatercolorBlob(480, 725, 125, 152, 0.22, '167, 179, 154', 0.50); // Muted sage

  // Soft warm beige half-moon accent in upper right
  ctx.save();
  ctx.fillStyle = 'rgba(215, 189, 158, 0.52)';
  ctx.beginPath();
  ctx.arc(525, 250, 92, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Delicate botanical ink line-art stems & leaves overlapping washes
  const drawLeaf = (x: number, y: number, len: number, wid: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid, -len * 0.48, 0, -len);
    ctx.quadraticCurveTo(-wid, -len * 0.48, 0, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -len * 0.78);
    ctx.stroke();
    ctx.restore();
  };

  ctx.strokeStyle = '#4B393A';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Main curved lower-left to upper-right olive sprig
  ctx.beginPath();
  ctx.moveTo(195, 835);
  ctx.bezierCurveTo(275, 665, 405, 495, 565, 225);
  ctx.stroke();

  const sprigLeaves: [number, number, number, number, number][] = [
    [235, 760, 74, 24, -0.68],
    [262, 710, 68, 22, 0.92],
    [300, 640, 78, 25, -0.58],
    [336, 585, 72, 23, 0.88],
    [378, 512, 76, 24, -0.52],
    [418, 452, 70, 22, 0.86],
    [460, 385, 72, 22, -0.48],
    [504, 315, 64, 20, 0.82],
    [545, 255, 56, 17, 0.12]
  ];
  sprigLeaves.forEach(([lx, ly, ll, lw, la]) => drawLeaf(lx, ly, ll, lw, la));

  // Secondary slender eucalyptus branch curving toward upper left
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(318, 608);
  ctx.bezierCurveTo(275, 480, 240, 360, 225, 195);
  ctx.stroke();

  const drawRoundLeaf = (x: number, y: number, r: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.95, r * 0.78, r, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawRoundLeaf(282, 515, 26, -0.75);
  drawRoundLeaf(278, 465, 24, 0.72);
  drawRoundLeaf(254, 410, 25, -0.65);
  drawRoundLeaf(248, 355, 22, 0.68);
  drawRoundLeaf(234, 295, 22, -0.55);
  drawRoundLeaf(228, 242, 19, 0.45);
  drawRoundLeaf(225, 196, 17, -0.05);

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
  grad.addColorStop(0, 'rgba(54, 28, 38, 0.44)');
  grad.addColorStop(0.55, 'rgba(54, 28, 38, 0.18)');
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

/**
 * Generates a rich espresso & warm caramel crema liquid texture with subtle micro-foam swirl.
 */
export function createCoffeeSurfaceTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(512, 512);
  const cx = 256;
  const cy = 256;

  // Deep roasted espresso base with warm hazelnut crema rim gradient
  const baseGrad = ctx.createRadialGradient(cx - 14, cy - 12, 32, cx, cy, 256);
  baseGrad.addColorStop(0.0, '#2C150D');
  baseGrad.addColorStop(0.54, '#4B2719');
  baseGrad.addColorStop(0.78, '#875133');
  baseGrad.addColorStop(0.92, '#BA8156');
  baseGrad.addColorStop(1.0, '#D4A177');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric crema ring & warm organic micro-bubbles near rim
  let seed = 4109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = 148 + rand() * 98;
    const bx = cx + Math.cos(angle) * rad;
    const by = cy + Math.sin(angle) * rad;
    const br = 1.1 + rand() * 3.2;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(224, 180, 140, 0.24)' : 'rgba(65, 31, 18, 0.20)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate latte/crema swirl ribbon across center
  ctx.save();
  ctx.strokeStyle = 'rgba(222, 178, 138, 0.28)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(155, 225);
  ctx.bezierCurveTo(210, 185, 295, 295, 345, 240);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(240, 206, 172, 0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(185, 265);
  ctx.bezierCurveTo(235, 295, 285, 215, 330, 210);
  ctx.stroke();
  ctx.restore();

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
}

/**
 * Generates a delicate, thin S-curved warm-white steam filament texture
 * with smooth horizontal and vertical alpha falloff (zero cloud blobs or hard edges).
 */
export function createSteamWispTexture() {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);

  // Tapered soft vapor strokes along a gentle rising S-curve (delicate filament, 0% alpha edges)
  for (let i = 0; i <= 56; i++) {
    const t = i / 56; // 0 = top, 1 = bottom
    const y = 18 + t * 220;
    const x = 64 + Math.sin(t * Math.PI * 2.2 + 0.35) * 18;
    const envelope = Math.sin(t * Math.PI);
    const r = 10 + envelope * 14;
    const alpha = Math.pow(envelope, 0.85) * 0.38;

    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0.0, `rgba(255, 253, 250, ${alpha})`);
    grad.addColorStop(0.45, `rgba(255, 251, 247, ${alpha * 0.52})`);
    grad.addColorStop(1.0, 'rgba(255, 251, 247, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy: 1,
    wrap: THREE.ClampToEdgeWrapping
  });
}
