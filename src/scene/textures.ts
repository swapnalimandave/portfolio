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
  opts: {
    colorSpace?: THREE.ColorSpace;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    wrap?: THREE.Wrapping;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.colorSpace ?? THREE.NoColorSpace;
  const wrap = opts.wrap ?? THREE.RepeatWrapping;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, opts.anisotropy ?? 1);
  tex.needsUpdate = true;
  return tex;
}

function hash2D(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = x - xi;
  const ty = y - yi;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const n00 = hash2D(xi, yi);
  const n10 = hash2D(xi + 1, yi);
  const n01 = hash2D(xi, yi + 1);
  const n11 = hash2D(xi + 1, yi + 1);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function tileableValueNoise(u: number, v: number, freqX: number, freqY: number, seed = 0): number {
  const fx = u * freqX;
  const fy = v * freqY;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const ix0 = ((x0 % freqX) + freqX) % freqX;
  const iy0 = ((y0 % freqY) + freqY) % freqY;
  const ix1 = (ix0 + 1) % freqX;
  const iy1 = (iy0 + 1) % freqY;
  const n00 = hash2D(ix0 + seed * 131, iy0 + seed * 257);
  const n10 = hash2D(ix1 + seed * 131, iy0 + seed * 257);
  const n01 = hash2D(ix0 + seed * 131, iy1 + seed * 257);
  const n11 = hash2D(ix1 + seed * 131, iy1 + seed * 257);
  return (n00 + (n10 - n00) * sx) * (1 - sy) + (n01 + (n11 - n01) * sx) * sy;
}

function heightCanvasToNormalCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.6,
  tileable = true
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;
  const [normCanvas, nCtx] = createCanvas(w, h);
  const dst = nCtx.createImageData(w, h);

  const sample = (x: number, y: number): number => {
    const sx = tileable ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = tileable ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return src[(sy * w + sx) * 4] / 255;
  };

  for (let iy = 0; iy < h; iy++) {
    for (let ix = 0; ix < w; ix++) {
      const tl = sample(ix - 1, iy - 1);
      const t = sample(ix, iy - 1);
      const tr = sample(ix + 1, iy - 1);
      const l = sample(ix - 1, iy);
      const r = sample(ix + 1, iy);
      const bl = sample(ix - 1, iy + 1);
      const b = sample(ix, iy + 1);
      const br = sample(ix + 1, iy + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      // Canvas Y increases downward while UV +V increases upward
      const dY = tl + 2 * t + tr - (bl + 2 * b + br);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p4 = (iy * w + ix) * 4;
      dst.data[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      dst.data[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst.data[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst.data[p4 + 3] = 255;
    }
  }
  nCtx.putImageData(dst, 0, 0);
  return normCanvas;
}

export function createWoodFloorTextures(anisotropy: number) {
  const size = 1024;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [heightCanvas, hCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  cCtx.fillStyle = '#E6D6C7';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#B8B8B8';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const plankH = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const toneShift = ((i * 29) % 18) - 9;
    const baseR = 230 + toneShift;
    const baseG = 213 + toneShift;
    const baseB = 197 + toneShift;
    cCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    cCtx.fillRect(0, y + 2, size, plankH - 4);

    // Subtle satin plank sheen variation
    const rBase = 138 + ((i * 19) % 24);
    rCtx.fillStyle = `rgb(${rBase},${rBase},${rBase})`;
    rCtx.fillRect(0, y + 2, size, plankH - 4);

    // Multi-harmonic continuous oak grain fibers & delicate cathedral rings
    for (let g = 0; g < 38; g++) {
      const gy = y + 4 + ((g * 19 + i * 7) % (plankH - 8));
      const amp = 1.2 + (g % 4) * 0.9;
      const freq = 0.012 + (g % 3) * 0.005;
      cCtx.strokeStyle =
        g % 4 === 0 ? 'rgba(156, 124, 102, 0.20)' : g % 2 === 0 ? 'rgba(182, 152, 130, 0.14)' : 'rgba(248, 238, 226, 0.20)';
      cCtx.lineWidth = g % 5 === 0 ? 1.5 : 0.9;
      cCtx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const yy = gy + Math.sin(x * freq + g * 1.4 + i) * amp;
        if (x === 0) cCtx.moveTo(x, yy);
        else cCtx.lineTo(x, yy);
      }
      cCtx.stroke();

      const hVal = g % 3 === 0 ? 156 : 196;
      hCtx.strokeStyle = `rgba(${hVal},${hVal},${hVal}, 0.28)`;
      hCtx.lineWidth = 1.1;
      hCtx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const yy = gy + Math.sin(x * freq + g * 1.4 + i) * amp;
        if (x === 0) hCtx.moveTo(x, yy);
        else hCtx.lineTo(x, yy);
      }
      hCtx.stroke();

      const rVal = g % 3 === 0 ? 168 : 130;
      rCtx.strokeStyle = `rgba(${rVal},${rVal},${rVal}, 0.24)`;
      rCtx.lineWidth = 1.2;
      rCtx.beginPath();
      rCtx.moveTo(0, gy);
      rCtx.lineTo(size, gy);
      rCtx.stroke();
    }

    // Fine wood medullary pores
    for (let p = 0; p < 160; p++) {
      const px = ((p * 179 + i * 71) % (size - 24));
      const py = y + 6 + ((p * 43) % (plankH - 12));
      const len = 8 + (p % 18);
      cCtx.fillStyle = 'rgba(148, 118, 98, 0.16)';
      cCtx.fillRect(px, py, len, 1);
      hCtx.fillStyle = 'rgba(128, 128, 128, 0.32)';
      hCtx.fillRect(px, py, len, 1);
    }

    // Soft bevel chamfer along horizontal plank seam
    const seamGrad = cCtx.createLinearGradient(0, y, 0, y + 6);
    seamGrad.addColorStop(0, 'rgba(136, 108, 92, 0.38)');
    seamGrad.addColorStop(0.5, 'rgba(165, 136, 118, 0.14)');
    seamGrad.addColorStop(1, 'rgba(255, 250, 244, 0.08)');
    cCtx.fillStyle = seamGrad;
    cCtx.fillRect(0, y, size, 6);

    hCtx.fillStyle = '#363636';
    hCtx.fillRect(0, y, size, 3);
    hCtx.fillStyle = '#707070';
    hCtx.fillRect(0, y + 3, size, 2);

    rCtx.fillStyle = '#DCDCDC';
    rCtx.fillRect(0, y, size, 4);

    // Staggered vertical plank end joints
    const jointX = ((i * 317 + 140) % (size - 160)) + 80;
    cCtx.fillStyle = 'rgba(136, 108, 92, 0.34)';
    cCtx.fillRect(jointX, y, 3, plankH);
    hCtx.fillStyle = '#3A3A3A';
    hCtx.fillRect(jointX, y, 3, plankH);
    rCtx.fillStyle = '#D8D8D8';
    rCtx.fillRect(jointX, y, 3, plankH);
  }

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 2.8, true);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 4,
      repeatY: 4,
      anisotropy
    }),
    normalMap: finalizeTexture(normalCanvas, {
      repeatX: 4,
      repeatY: 4,
      anisotropy
    }),
    roughnessMap: finalizeTexture(roughCanvas, {
      repeatX: 4,
      repeatY: 4,
      anisotropy
    })
  };
}

export function createBlushDeskTextures(anisotropy: number) {
  const size = 1024;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [heightCanvas, hCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  // Richer dusty blush pink (#E8BFC8) satin-lacquered painted timber finish
  cCtx.fillStyle = '#E8BFC8';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const wave = Math.sin(v * Math.PI * 16) * 2.5 + Math.cos(v * Math.PI * 38) * 1.4;
    const tone = ((y * 13) % 7) - 3 + Math.round(wave * 0.45);
    cCtx.fillStyle = `rgb(${232 + tone}, ${191 + tone}, ${200 + tone})`;
    cCtx.fillRect(0, y, size, 1);

    const hVal = 132 + Math.round(wave * 2.2) + (((y * 7) % 9) - 4);
    hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
    hCtx.fillRect(0, y, size, 1);

    const rVal = 114 + Math.round(wave * 2.6) + ((y * 11) % 10);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, 1);
  }

  // Subtle painted wood pore variation & satin hand-rubbed sheen streaks
  for (let i = 0; i < 180; i++) {
    const sy = (i * 41) % size;
    const sx = (i * 137) % (size - 160);
    const len = 70 + ((i * 29) % 140);
    cCtx.strokeStyle = i % 3 === 0 ? 'rgba(201, 143, 159, 0.14)' : 'rgba(250, 224, 231, 0.18)';
    cCtx.lineWidth = 1;
    cCtx.beginPath();
    cCtx.moveTo(sx, sy);
    cCtx.bezierCurveTo(sx + len * 0.4, sy + ((i % 3) - 1) * 1.5, sx + len * 0.7, sy - ((i % 2) * 1.2), sx + len, sy);
    cCtx.stroke();

    hCtx.strokeStyle = 'rgba(116, 116, 116, 0.24)';
    hCtx.beginPath();
    hCtx.moveTo(sx, sy);
    hCtx.lineTo(sx + len, sy);
    hCtx.stroke();

    rCtx.strokeStyle = i % 2 === 0 ? 'rgba(138, 138, 138, 0.28)' : 'rgba(104, 104, 104, 0.24)';
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(sx + len, sy);
    rCtx.stroke();
  }

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 1.45, true);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 2,
      repeatY: 1,
      anisotropy
    }),
    normalMap: finalizeTexture(normalCanvas, { repeatX: 2, repeatY: 1, anisotropy }),
    roughnessMap: finalizeTexture(roughCanvas, { repeatX: 2, repeatY: 1, anisotropy })
  };
}

/**
 * Smooth light natural Nordic birch/ash wood texture set for the under-desk
 * storage cabinet, floating shelves, and mitered wall frames.
 */
export function createLightNaturalWoodTextures(anisotropy: number) {
  const size = 1024;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [heightCanvas, hCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  // Pale warm honey-birch base (#EADACA)
  cCtx.fillStyle = '#EADACA';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7A7A7A';
  rCtx.fillRect(0, 0, size, size);

  // Fine smooth horizontal wood grain fibers with organic tonal warmth
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const wave = Math.sin(v * Math.PI * 14) * 3.8 + Math.cos(v * Math.PI * 42) * 1.9;
    const tone = ((y * 17) % 11) - 5 + Math.round(wave * 0.72);
    cCtx.fillStyle = `rgb(${234 + tone}, ${217 + tone}, ${201 + tone})`;
    cCtx.fillRect(0, y, size, 1);

    const hVal = 128 + ((y * 11) % 10) + Math.round(wave * 1.8);
    hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
    hCtx.fillRect(0, y, size, 1);

    const rVal = 114 + Math.round(wave * 2.1) + ((y * 7) % 10);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, 1);
  }

  // Delicate natural birch grain streaks, cathedral arcs & fine pores
  for (let i = 0; i < 180; i++) {
    const sy = (i * 29) % size;
    const sx = (i * 113) % (size - 160);
    const len = 85 + ((i * 37) % 180);
    const dy = ((i % 5) - 2) * 3.0;
    cCtx.strokeStyle = i % 3 === 0 ? 'rgba(192, 162, 136, 0.23)' : 'rgba(249, 240, 230, 0.28)';
    cCtx.lineWidth = i % 4 === 0 ? 1.5 : 0.9;
    cCtx.beginPath();
    cCtx.moveTo(sx, sy);
    cCtx.bezierCurveTo(sx + len * 0.35, sy + dy, sx + len * 0.7, sy - dy * 0.6, sx + len, sy);
    cCtx.stroke();

    hCtx.strokeStyle = i % 2 === 0 ? 'rgba(106, 106, 106, 0.24)' : 'rgba(154, 154, 154, 0.18)';
    hCtx.lineWidth = 1;
    hCtx.beginPath();
    hCtx.moveTo(sx, sy);
    hCtx.bezierCurveTo(sx + len * 0.35, sy + dy, sx + len * 0.7, sy - dy * 0.6, sx + len, sy);
    hCtx.stroke();

    rCtx.strokeStyle = 'rgba(138, 138, 138, 0.22)';
    rCtx.lineWidth = 1;
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(sx + len, sy);
    rCtx.stroke();
  }

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 1.85, true);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 1,
      repeatY: 1,
      anisotropy
    }),
    normalMap: finalizeTexture(normalCanvas, { repeatX: 1, repeatY: 1, anisotropy }),
    roughnessMap: finalizeTexture(roughCanvas, { repeatX: 1, repeatY: 1, anisotropy })
  };
}

/**
 * Refined short-pile woven boucle/chenille upholstery texture (512x512 tileable
 * with multi-scale yarn slubs, normal map, and velvet roughness map).
 */
export function createBoucleTextures(anisotropy: number) {
  const size = 512;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [heightCanvas, hCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  const cImg = cCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let iy = 0; iy < size; iy++) {
    const v = iy / size;
    for (let ix = 0; ix < size; ix++) {
      const u = ix / size;
      const idx = (iy * size + ix) * 4;

      // Cross-woven warp/weft yarn wave + organic soft boucle loops
      const warpPhase = Math.sin(u * Math.PI * 128);
      const weftPhase = Math.sin(v * Math.PI * 128);
      const weave = 0.5 + 0.25 * warpPhase + 0.25 * weftPhase;
      const slubA = tileableValueNoise(u, v, 32, 32, 3);
      const slubB = tileableValueNoise(u, v, 64, 64, 11);
      const grain = hash2D(ix, iy);

      const height = Math.max(0, Math.min(1, weave * 0.42 + slubA * 0.34 + slubB * 0.18 + grain * 0.06));
      const lum = (height - 0.5) * 26 + (slubA - 0.5) * 14;

      // Soft dusty baby-pink upholstery (#F3C5D4)
      cImg.data[idx] = Math.max(0, Math.min(255, 243 + lum));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, 197 + lum * 0.90));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, 212 + lum * 0.92));
      cImg.data[idx + 3] = 255;

      const hByte = Math.round(height * 255);
      hImg.data[idx] = hByte;
      hImg.data[idx + 1] = hByte;
      hImg.data[idx + 2] = hByte;
      hImg.data[idx + 3] = 255;

      // Deep matte between yarns (244), soft fuzzy tips (204)
      const rByte = Math.round(244 - height * 38);
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 2.35, true);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 7,
      repeatY: 7,
      anisotropy
    }),
    normalMap: finalizeTexture(normalCanvas, {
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
  const size = 512;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [heightCanvas, hCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  const cImg = cCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  // Soft warm cream sheer linen (#F7EFE5) with realistic slub & fine warp/weft weave
  for (let iy = 0; iy < size; iy++) {
    const v = iy / size;
    for (let ix = 0; ix < size; ix++) {
      const u = ix / size;
      const idx = (iy * size + ix) * 4;

      const warp = Math.sin(u * Math.PI * 192);
      const weft = Math.sin(v * Math.PI * 192);
      const slubX = tileableValueNoise(u, v, 16, 96, 5);
      const slubY = tileableValueNoise(u, v, 96, 16, 9);
      const h = Math.max(0, Math.min(1, 0.5 + 0.18 * warp + 0.16 * weft + (slubX - 0.5) * 0.25 + (slubY - 0.5) * 0.22));
      const shade = (h - 0.5) * 18;

      cImg.data[idx] = Math.max(0, Math.min(255, 247 + shade));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, 239 + shade));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, 229 + shade));
      cImg.data[idx + 3] = 255;

      const hb = Math.round(h * 255);
      hImg.data[idx] = hb;
      hImg.data[idx + 1] = hb;
      hImg.data[idx + 2] = hb;
      hImg.data[idx + 3] = 255;

      const rb = Math.round(238 - h * 26);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 1.8, true);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      repeatX: 4,
      repeatY: 8,
      anisotropy
    }),
    normalMap: finalizeTexture(normalCanvas, {
      repeatX: 4,
      repeatY: 8,
      anisotropy
    }),
    roughnessMap: finalizeTexture(roughCanvas, {
      repeatX: 4,
      repeatY: 8,
      anisotropy
    })
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function sdRoundedBox2D(px: number, py: number, halfW: number, halfH: number, r: number): number {
  const qx = Math.abs(px) - (halfW - r);
  const qy = Math.abs(py) - (halfH - r);
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - r;
}

/**
 * Evaluates the normalized carved geometric pattern height [0..1] across the
 * dusty-blush plush area rug (u: 0..1 across width, v: 0..1 across depth).
 * Shared 1:1 between 3D mesh vertex relief and PBR texture maps.
 */
export function evalRugPatternHeight(u: number, v: number): number {
  const aspect = 2.65 / 2.05;
  const px = (u - 0.5) * aspect;
  const pz = 0.5 - v; // +pz toward front (+Z), -pz toward desk/wall (-Z)

  // Tailored rounded outer border frame
  const sdOuter = sdRoundedBox2D(px, pz, 0.5 * aspect, 0.5, 0.036);
  const distFromEdge = -sdOuter;
  const inBorderFrame = distFromEdge < 0.040;
  const borderGroove = Math.abs(distFromEdge - 0.040);

  // Sweeping S-curve ribbons flowing diagonally across the rug
  const waveCenter = 0.15 + 0.105 * Math.sin(px * 3.35 + 0.42) - 0.055 * px;
  const dWave = pz - waveCenter;

  // Concentric curved arches in front-left quadrant
  const dArchL = Math.hypot(px + 0.39, pz - 0.43);
  const archLBand =
    dArchL < 0.165 ? 0.94 : dArchL < 0.255 ? 0.50 : dArchL < 0.345 ? 0.92 : 0.50;
  const gArchL = Math.min(
    Math.abs(dArchL - 0.165),
    Math.abs(dArchL - 0.255),
    Math.abs(dArchL - 0.345)
  );

  // Abstract tilted organic pebble shape in right-mid zone
  const rx = px - 0.39;
  const rz = pz + 0.04;
  const cosR = 0.93;
  const sinR = -0.36;
  const tx = rx * cosR - rz * sinR;
  const tz = rx * sinR + rz * cosR;
  const dPebbleR = Math.hypot(tx / 0.21, tz / 0.145) - 1.0;

  // Abstract sweeping arch-pill in upper-left zone
  const lx = px + 0.40;
  const lz = pz + 0.20;
  const txL = lx * 0.95 + lz * 0.31;
  const tzL = -lx * 0.31 + lz * 0.95;
  const dPebbleL = Math.hypot(txL / 0.18, tzL / 0.21) - 1.0;

  // Inner curved ribbon band heights
  let fieldH = 0.52;
  if (dWave > -0.115 && dWave < -0.042) {
    fieldH = 0.93;
  } else if (dWave >= -0.042 && dWave <= 0.036) {
    fieldH = 0.50;
  } else if (dWave > 0.036 && dWave < 0.112) {
    fieldH = 0.95;
  } else if (dWave >= 0.112) {
    fieldH = Math.max(fieldH, archLBand);
  }

  // Layer sculpted organic shapes cleanly over base field
  if (dPebbleR < 0) {
    fieldH = 0.94;
  } else if (dPebbleL < 0 && dWave < -0.115) {
    fieldH = 0.92;
  }

  // Carved bevel grooves outlining every curved line & abstract shape
  const gWave = Math.min(
    Math.abs(dWave + 0.115),
    Math.abs(dWave + 0.042),
    Math.abs(dWave - 0.036),
    Math.abs(dWave - 0.112)
  );
  const gPebbleR = Math.abs(dPebbleR) * 0.16;
  const gPebbleL = dWave < -0.10 ? Math.abs(dPebbleL) * 0.17 : 1.0;

  const minInnerGroove = Math.min(
    gWave,
    dWave > 0.08 ? gArchL : 1.0,
    gPebbleR,
    gPebbleL
  );

  const grooveWidth = 0.0105;
  const innerChannelFactor = smoothstep(0.0018, grooveWidth, minInnerGroove);
  const borderChannelFactor = smoothstep(0.0018, grooveWidth, borderGroove);

  const baseOrBorder = inBorderFrame ? 0.90 : fieldH;
  const carved = baseOrBorder * Math.min(innerChannelFactor, borderChannelFactor);
  // Keep carved channels at 0.10 (low-cut pile) and raised plateaus up to 0.96
  return 0.10 + carved * 0.88;
}

export interface PlushRugTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  pileAlphaMap: THREE.CanvasTexture;
}

/**
 * Generates a realistic medium-to-high pile dusty-blush carved rug PBR texture set:
 * - Color map with soft organic micro-fibres, yarn variegation, and carved groove depth
 * - Tangent-space Sobel normal map capturing curved carved channels and yarn tuft domes
 * - Roughness & AO maps for velvety pile shading
 * - Pile alpha density mask for 3D multi-shell soft fibre tips
 */
export function createPlushBlushRugTextures(anisotropy: number): PlushRugTextures {
  const macroSize = 512;
  const macroGrid = new Float32Array(macroSize * macroSize);
  for (let iy = 0; iy < macroSize; iy++) {
    const v = 1.0 - (iy + 0.5) / macroSize;
    for (let ix = 0; ix < macroSize; ix++) {
      const u = (ix + 0.5) / macroSize;
      macroGrid[iy * macroSize + ix] = evalRugPatternHeight(u, v);
    }
  }

  const sampleMacro = (u: number, v: number): number => {
    const fx = Math.max(0, Math.min(macroSize - 1.001, u * macroSize - 0.5));
    const fy = Math.max(0, Math.min(macroSize - 1.001, (1.0 - v) * macroSize - 0.5));
    const x0 = fx | 0;
    const y0 = fy | 0;
    const tx = fx - x0;
    const ty = fy - y0;
    const i00 = y0 * macroSize + x0;
    const a = macroGrid[i00] * (1 - tx) + macroGrid[i00 + 1] * tx;
    const b = macroGrid[i00 + macroSize] * (1 - tx) + macroGrid[i00 + macroSize + 1] * tx;
    return a * (1 - ty) + b * ty;
  };

  const size = 1024;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [normalCanvas, nCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);
  const [aoCanvas, aCtx] = createCanvas(size, size);
  const [alphaCanvas, alCtx] = createCanvas(size, size);

  const colorImg = cCtx.createImageData(size, size);
  const normalImg = nCtx.createImageData(size, size);
  const roughImg = rCtx.createImageData(size, size);
  const aoImg = aCtx.createImageData(size, size);
  const alphaImg = alCtx.createImageData(size, size);

  const heightBuf = new Float32Array(size * size);
  const aspect = 2.65 / 2.05;

  // Deterministic integer hash in [0, 1]
  const hash2 = (x: number, y: number): number => {
    let n = (x * 374761393 + y * 668265263) | 0;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  };

  // Smooth value noise for organic wool tuft clusters
  const valueNoise = (x: number, y: number): number => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = x - xi;
    const ty = y - yi;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const n00 = hash2(xi, yi);
    const n10 = hash2(xi + 1, yi);
    const n01 = hash2(xi, yi + 1);
    const n11 = hash2(xi + 1, yi + 1);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };

  for (let iy = 0; iy < size; iy++) {
    const v = 1.0 - (iy + 0.5) / size;
    const pz = 0.5 - v;

    for (let ix = 0; ix < size; ix++) {
      const u = (ix + 0.5) / size;
      const px = (u - 0.5) * aspect;
      const idx = iy * size + ix;
      const p4 = idx * 4;

      const patH = sampleMacro(u, v);

      // Multi-scale plush yarn tufts + fine combed fibres + subtle nap sweep
      const tuftCoarse = valueNoise(ix * 0.14, iy * 0.14);
      const tuftMed = valueNoise(ix * 0.38 + tuftCoarse * 1.4, iy * 0.38 - tuftCoarse * 1.1);
      const fibreStrand = valueNoise(ix * 0.85 + iy * 0.22, iy * 0.92 - ix * 0.18);
      const microFleck = hash2(ix, iy);

      const tuftHeight = tuftCoarse * 0.42 + tuftMed * 0.36 + fibreStrand * 0.22;
      const combinedH = patH * 0.78 + tuftHeight * 0.22 * (0.35 + patH * 0.65);
      heightBuf[idx] = combinedH;

      // Sophisticated dusty blush-pink palette (root shadow -> mid pile -> luminous fibre tips)
      const tipTone = Math.min(1, Math.max(0, patH * 0.72 + tuftHeight * 0.34 + (microFleck - 0.5) * 0.08));
      // Deep carved shadow #B68C97 -> dusty blush #D9B4BE -> soft petal tip #EED6DC
      let r: number;
      let g: number;
      let b: number;
      if (tipTone < 0.48) {
        const t = tipTone / 0.48;
        r = 182 + (217 - 182) * t;
        g = 140 + (180 - 140) * t;
        b = 151 + (190 - 151) * t;
      } else {
        const t = (tipTone - 0.48) / 0.52;
        r = 217 + (238 - 217) * t;
        g = 180 + (214 - 180) * t;
        b = 190 + (220 - 190) * t;
      }

      // Subtle warm/cool individual yarn strand variegation
      const strandShift = (fibreStrand - 0.5) * 10 + (microFleck - 0.5) * 6;
      colorImg.data[p4] = Math.max(0, Math.min(255, r + strandShift));
      colorImg.data[p4 + 1] = Math.max(0, Math.min(255, g + strandShift * 0.88));
      colorImg.data[p4 + 2] = Math.max(0, Math.min(255, b + strandShift * 0.92));
      colorImg.data[p4 + 3] = 255;

      // Roughness: deep matte in grooves (246), velvety soft sheen on raised tips (208)
      const roughByte = Math.round(246 - patH * 30 - fibreStrand * 10);
      roughImg.data[p4] = roughByte;
      roughImg.data[p4 + 1] = roughByte;
      roughImg.data[p4 + 2] = roughByte;
      roughImg.data[p4 + 3] = 255;

      // AO: soft recessed shadow inside carved channels and tuft roots
      const aoVal = Math.round(148 + patH * 82 + tuftMed * 25);
      const aoByte = Math.max(120, Math.min(255, aoVal));
      aoImg.data[p4] = aoByte;
      aoImg.data[p4 + 1] = aoByte;
      aoImg.data[p4 + 2] = aoByte;
      aoImg.data[p4 + 3] = 255;

      // 3D Plush Fibre Shell Density Mask (drives alphaTest across 3 stacked fibre tip shells)
      const sdEdge = sdRoundedBox2D(px, pz, 0.5 * aspect, 0.5, 0.036);
      const edgeMask = smoothstep(-0.002, 0.012, -sdEdge);
      const strandPeak = fibreStrand * 0.52 + tuftMed * 0.32 + microFleck * 0.16;
      const pileDensity = Math.max(0, Math.min(1, (patH * 0.64 + strandPeak * 0.44) * edgeMask));
      const alphaByte = Math.round(pileDensity * 255);
      alphaImg.data[p4] = alphaByte;
      alphaImg.data[p4 + 1] = alphaByte;
      alphaImg.data[p4 + 2] = alphaByte;
      alphaImg.data[p4 + 3] = 255;
    }
  }

  // Tangent-space Sobel normal map from combined heightfield
  const strength = 5.4;
  for (let iy = 0; iy < size; iy++) {
    const ym = Math.max(0, iy - 1);
    const yp = Math.min(size - 1, iy + 1);
    for (let ix = 0; ix < size; ix++) {
      const xm = Math.max(0, ix - 1);
      const xp = Math.min(size - 1, ix + 1);

      const tl = heightBuf[ym * size + xm];
      const t = heightBuf[ym * size + ix];
      const tr = heightBuf[ym * size + xp];
      const l = heightBuf[iy * size + xm];
      const r = heightBuf[iy * size + xp];
      const bl = heightBuf[yp * size + xm];
      const b = heightBuf[yp * size + ix];
      const br = heightBuf[yp * size + xp];

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      // Canvas Y increases downward while UV +V increases upward
      const dY = tl + 2 * t + tr - (bl + 2 * b + br);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p4 = (iy * size + ix) * 4;
      normalImg.data[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      normalImg.data[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalImg.data[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalImg.data[p4 + 3] = 255;
    }
  }

  cCtx.putImageData(colorImg, 0, 0);
  nCtx.putImageData(normalImg, 0, 0);
  rCtx.putImageData(roughImg, 0, 0);
  aCtx.putImageData(aoImg, 0, 0);
  alCtx.putImageData(alphaImg, 0, 0);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    normalMap: finalizeTexture(normalCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    roughnessMap: finalizeTexture(roughCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    aoMap: finalizeTexture(aoCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    pileAlphaMap: finalizeTexture(alphaCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    })
  };
}

export function createClockFaceTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(1024, 745);
  const cx = 512;
  const cy = 372.5;

  const drawDial = () => {
    // Warm ivory curved dial gradient with subtle inner bezel shadow
    const bgGrad = ctx.createRadialGradient(cx, cy - 20, 60, cx, cy, 560);
    bgGrad.addColorStop(0, '#FBF5EA');
    bgGrad.addColorStop(0.72, '#F3E8D8');
    bgGrad.addColorStop(1, '#E3D3C0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 745);

    // Very fine aged-ivory paper/enamel dial micro-grain
    for (let i = 0; i < 2400; i++) {
      const px = (i * 211) % 1024;
      const py = (i * 349) % 745;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 128, 108, 0.045)' : 'rgba(255, 253, 248, 0.14)';
      ctx.fillRect(px, py, 2, 1);
    }

    // Outer & inner rose-gold rounded-rectangular vintage frame hairlines
    ctx.strokeStyle = '#BE848E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(42, 34, 940, 677, 134);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(190, 132, 142, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(56, 48, 912, 649, 120);
    ctx.stroke();

    // Subtle vintage rose-gold corner bracket accents
    const cornerDots: [number, number][] = [
      [114, 98],
      [910, 98],
      [114, 647],
      [910, 647]
    ];
    cornerDots.forEach(([dx, dy]) => {
      ctx.fillStyle = 'rgba(196, 136, 148, 0.72)';
      ctx.beginPath();
      ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle inner rose-gold chapter circle matching true circular hand sweep
    const trackOuterR = 304;
    const trackInnerR = 282;

    ctx.strokeStyle = 'rgba(190, 132, 142, 0.52)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, trackOuterR + 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(190, 132, 142, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, trackInnerR - 4, 0, Math.PI * 2);
    ctx.stroke();

    // 60 precise minute ticks + 12 bold hour markers with rose-gold diamond pips at 12, 3, 6, 9
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const isQuarter = i % 15 === 0;
      const rOut = trackOuterR;
      const rIn = isHour ? trackInnerR - 2 : trackOuterR - 12;

      ctx.strokeStyle = isHour ? '#4C2E36' : '#9B757E';
      ctx.lineWidth = isQuarter ? 5.2 : isHour ? 3.8 : 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rIn, cy + Math.sin(angle) * rIn);
      ctx.lineTo(cx + Math.cos(angle) * rOut, cy + Math.sin(angle) * rOut);
      ctx.stroke();

      if (isQuarter) {
        const rx = cx + Math.cos(angle) * (trackOuterR + 18);
        const ry = cy + Math.sin(angle) * (trackOuterR + 18);
        ctx.fillStyle = '#C48894';
        ctx.beginPath();
        ctx.moveTo(rx, ry - 5.5);
        ctx.lineTo(rx + 5.5, ry);
        ctx.lineTo(rx, ry + 5.5);
        ctx.lineTo(rx - 5.5, ry);
        ctx.closePath();
        ctx.fill();
      }
    }

    // All 12 clear, well-spaced vintage serif numerals positioned along exact hand rays
    const numRadius = 228;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let h = 1; h <= 12; h++) {
      const angle = (h / 12) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(angle) * numRadius;
      const ny = cy + Math.sin(angle) * numRadius;
      const isQuarter = h % 3 === 0;

      ctx.fillStyle = '#3E242B';
      ctx.font = `${isQuarter ? '700 54px' : '600 44px'} "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(String(h), nx, ny + 2);
    }

    // Vintage studio wordmark cleanly centered above center pin & subtle rose-gold emblem below
    ctx.fillStyle = '#9D6572';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BLUSH STUDIO', cx, cy - 112);

    ctx.fillStyle = '#B8848E';
    ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('QUARTZ', cx, cy + 122);
  };

  drawDial();

  const texture = finalizeTexture(canvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
  texture.userData.redraw = drawDial;
  return texture;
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
  const w = 512;
  const h = 768;
  const [colorCanvas, cCtx] = createCanvas(w, h);
  const [heightCanvas, hCtx] = createCanvas(w, h);
  const [roughCanvas, rCtx] = createCanvas(w, h);

  // Leaf surface color gradient + organic chlorophyll mottling
  const grad = cCtx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#4C6F4F');
  grad.addColorStop(0.52, '#628764');
  grad.addColorStop(1, '#799F76');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#7E7E7E';
  hCtx.fillRect(0, 0, w, h);

  // Subtle waxy leaf cuticle roughness (smoother center lamina, softer veins)
  const rGrad = rCtx.createLinearGradient(0, h, 0, 0);
  rGrad.addColorStop(0, '#626262');
  rGrad.addColorStop(0.6, '#585858');
  rGrad.addColorStop(1, '#6C6C6C');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, w, h);

  // Organic chlorophyll cellular mottling
  for (let i = 0; i < 160; i++) {
    const mx = (i * 197) % w;
    const my = (i * 313) % h;
    const mr = 14 + (i % 24);
    const mg = cCtx.createRadialGradient(mx, my, 2, mx, my, mr);
    mg.addColorStop(0, i % 2 === 0 ? 'rgba(136, 170, 126, 0.14)' : 'rgba(62, 92, 66, 0.14)');
    mg.addColorStop(1, 'rgba(98, 135, 100, 0)');
    cCtx.fillStyle = mg;
    cCtx.beginPath();
    cCtx.arc(mx, my, mr, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Central midrib vein (paler chartreuse-sage)
  const ribGrad = cCtx.createLinearGradient(256, h, 256, 24);
  ribGrad.addColorStop(0, '#9FB992');
  ribGrad.addColorStop(1, '#82A67C');
  cCtx.strokeStyle = ribGrad;
  cCtx.lineWidth = 12;
  cCtx.lineCap = 'round';
  cCtx.beginPath();
  cCtx.moveTo(256, h - 8);
  cCtx.quadraticCurveTo(260, h * 0.5, 256, 28);
  cCtx.stroke();

  hCtx.strokeStyle = '#DEDEDE';
  hCtx.lineWidth = 13;
  hCtx.lineCap = 'round';
  hCtx.beginPath();
  hCtx.moveTo(256, h - 8);
  hCtx.quadraticCurveTo(260, h * 0.5, 256, 28);
  hCtx.stroke();

  rCtx.strokeStyle = '#929292';
  rCtx.lineWidth = 11;
  rCtx.beginPath();
  rCtx.moveTo(256, h - 8);
  rCtx.lineTo(256, 28);
  rCtx.stroke();

  // Secondary curved lateral veins + fine tertiary sub-veins
  for (let i = 0; i < 9; i++) {
    const startY = h - 76 - i * 74;
    const endY = startY - 88;
    const spread = 224 - Math.abs(i - 3.5) * 20;

    [-1, 1].forEach((dir) => {
      cCtx.strokeStyle = 'rgba(164, 192, 148, 0.68)';
      cCtx.lineWidth = 4.2;
      cCtx.beginPath();
      cCtx.moveTo(256, startY);
      cCtx.quadraticCurveTo(256 + dir * spread * 0.55, startY - 22, 256 + dir * spread, endY);
      cCtx.stroke();

      hCtx.strokeStyle = 'rgba(202, 202, 202, 0.72)';
      hCtx.lineWidth = 4.4;
      hCtx.beginPath();
      hCtx.moveTo(256, startY);
      hCtx.quadraticCurveTo(256 + dir * spread * 0.55, startY - 22, 256 + dir * spread, endY);
      hCtx.stroke();

      // Tertiary veinlets
      cCtx.strokeStyle = 'rgba(154, 184, 140, 0.34)';
      cCtx.lineWidth = 1.6;
      cCtx.beginPath();
      cCtx.moveTo(256 + dir * spread * 0.45, startY - 18);
      cCtx.lineTo(256 + dir * spread * 0.72, startY - 58);
      cCtx.stroke();
    });
  }

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 2.2, false);

  return {
    map: finalizeTexture(colorCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    normalMap: finalizeTexture(normalCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    roughnessMap: finalizeTexture(roughCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    })
  };
}

export function createSoilTexture(anisotropy: number) {
  const size = 512;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [heightCanvas, hCtx] = createCanvas(size, size);
  const [roughCanvas, rCtx] = createCanvas(size, size);

  cCtx.fillStyle = '#48342B';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#6C6C6C';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#EBEBEB';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2200; i++) {
    const x = (i * 139) % size;
    const y = (i * 271) % size;
    const r = 1.6 + (i % 5) * 1.1;
    const isPerlite = i % 34 === 0;
    const isBark = !isPerlite && i % 7 === 0;
    const tone = (i % 28) - 14;
    cCtx.fillStyle = isPerlite
      ? '#C8B9AB'
      : isBark
        ? `rgb(${84 + tone}, ${60 + tone}, ${46 + tone})`
        : `rgb(${68 + tone}, ${49 + tone}, ${40 + tone})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const hv = isPerlite ? 230 : isBark ? 175 : 85 + (i % 90);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();

    const rv = isPerlite ? 195 : 238 - (i % 18);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 3.1, true);

  return {
    map: finalizeTexture(colorCanvas, { colorSpace: THREE.SRGBColorSpace, anisotropy }),
    normalMap: finalizeTexture(normalCanvas, { anisotropy }),
    roughnessMap: finalizeTexture(roughCanvas, { anisotropy })
  };
}

export function createBookPagesTexture(anisotropy: number) {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = '#F7F0E6';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle paper deckle tone gradient across depth
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, 'rgba(222, 206, 188, 0.28)');
  grad.addColorStop(0.5, 'rgba(255, 252, 246, 0.12)');
  grad.addColorStop(1, 'rgba(218, 201, 184, 0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let y = 0; y < 256; y += 3) {
    const shade = hash2D(y, 17);
    ctx.fillStyle =
      y % 6 === 0
        ? `rgba(174, 152, 136, ${(0.28 + shade * 0.18).toFixed(2)})`
        : `rgba(255, 253, 249, ${(0.40 + shade * 0.22).toFixed(2)})`;
    ctx.fillRect(0, y, 512, 1.4);
  }
  return finalizeTexture(canvas, { colorSpace: THREE.SRGBColorSpace, anisotropy });
}

export interface DeskBookCoverSet {
  coverMap: THREE.Texture;
  spineMap: THREE.Texture;
}

export interface DeskBookCoverTextures {
  book1: DeskBookCoverSet;
  book2: DeskBookCoverSet;
  book3: DeskBookCoverSet;
  redrawTypography: () => void;
}

/**
 * Generates crisp, editorial hardcover front covers and readable spines for the
 * 3 stacked study books on the desk, preserving the mauve/sage/ivory palette.
 */
export function createDeskBookCoverTextures(anisotropy: number): DeskBookCoverTextures {
  const specs = [
    {
      bg: '#65404E',
      bgShade: '#54323F',
      ink: '#F8ECE3',
      accent: '#DDAFA4',
      title1: 'ALGORITHMS &',
      title2: 'DATA STRUCTURES',
      subtitle: 'COMPUTER SCIENCE FOUNDATIONS · VOL. II',
      spineText: 'ALGORITHMS & DATA STRUCTURES'
    },
    {
      bg: '#8C9E85',
      bgShade: '#7A8C73',
      ink: '#FAF6EE',
      accent: '#EAE1D2',
      title1: 'DESIGNING',
      title2: 'INTERFACES',
      subtitle: 'SPATIAL CRAFT & SYSTEMS THINKING',
      spineText: 'DESIGNING INTERFACES'
    },
    {
      bg: '#EDE3D5',
      bgShade: '#E2D5C3',
      ink: '#4D2F3B',
      accent: '#C48A82',
      title1: 'CLOUD',
      title2: 'ARCHITECTURE',
      subtitle: 'DISTRIBUTED SYSTEMS & PATTERNS',
      spineText: 'CLOUD ARCHITECTURE'
    }
  ] as const;

  const coverCanvases = specs.map(() => createCanvas(1024, 768));
  const spineCanvases = specs.map(() => createCanvas(1024, 256));

  const drawBooks = () => {
    specs.forEach((sp, idx) => {
      const [, cCtx] = coverCanvases[idx];
      const coverGrad = cCtx.createLinearGradient(0, 0, 1024, 768);
      coverGrad.addColorStop(0, sp.bg);
      coverGrad.addColorStop(1, sp.bgShade);
      cCtx.fillStyle = coverGrad;
      cCtx.fillRect(0, 0, 1024, 768);

      // Subtle cloth bookbinding weave
      for (let y = 0; y < 768; y += 4) {
        cCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)';
        cCtx.fillRect(0, y, 1024, 2);
      }
      for (let x = 0; x < 1024; x += 6) {
        cCtx.fillStyle = 'rgba(255,255,255,0.018)';
        cCtx.fillRect(x, 0, 2, 768);
      }

      // Pressed spine hinge crease on left edge
      cCtx.fillStyle = 'rgba(30, 16, 22, 0.14)';
      cCtx.fillRect(58, 0, 8, 768);
      cCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      cCtx.fillRect(66, 0, 3, 768);

      // Double editorial foil frame
      cCtx.strokeStyle = sp.accent;
      cCtx.lineWidth = 4;
      cCtx.strokeRect(116, 66, 842, 636);
      cCtx.lineWidth = 1.6;
      cCtx.strokeRect(132, 82, 810, 604);

      // Minimalist geometric crest above title
      cCtx.save();
      cCtx.translate(537, 206);
      cCtx.strokeStyle = sp.accent;
      cCtx.lineWidth = 3;
      cCtx.beginPath();
      cCtx.arc(0, 0, 28, 0, Math.PI * 2);
      cCtx.stroke();
      cCtx.beginPath();
      cCtx.moveTo(-48, 0);
      cCtx.lineTo(-34, 0);
      cCtx.moveTo(34, 0);
      cCtx.lineTo(48, 0);
      cCtx.stroke();
      cCtx.fillStyle = sp.accent;
      cCtx.beginPath();
      cCtx.arc(0, 0, 6, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.restore();

      // Main Cover Title & Subtitle
      cCtx.fillStyle = sp.ink;
      cCtx.textAlign = 'center';
      cCtx.font = '600 56px "Cormorant Garamond", Georgia, serif';
      cCtx.fillText(sp.title1, 537, 336);
      cCtx.fillText(sp.title2, 537, 404);

      cCtx.fillStyle = sp.accent;
      cCtx.fillRect(437, 444, 200, 3);

      cCtx.fillStyle = sp.ink;
      cCtx.globalAlpha = 0.88;
      cCtx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      cCtx.fillText(sp.subtitle, 537, 502);
      cCtx.globalAlpha = 1.0;

      cCtx.fillStyle = sp.accent;
      cCtx.font = '600 18px "JetBrains Mono", monospace';
      cCtx.fillText('BLUSH STUDIO EDITION', 537, 622);

      // Spine texture (Cylinder side wraps vertically; rotated so text reads cleanly along spine)
      const [, sCtx] = spineCanvases[idx];
      sCtx.fillStyle = sp.bg;
      sCtx.fillRect(0, 0, 1024, 256);
      for (let y = 0; y < 256; y += 4) {
        sCtx.fillStyle = 'rgba(255,255,255,0.03)';
        sCtx.fillRect(0, y, 1024, 2);
      }
      sCtx.strokeStyle = sp.accent;
      sCtx.lineWidth = 4;
      sCtx.strokeRect(48, 24, 928, 208);

      sCtx.fillStyle = sp.ink;
      sCtx.textAlign = 'center';
      sCtx.textBaseline = 'middle';
      sCtx.font = '700 40px "Cormorant Garamond", Georgia, serif';
      sCtx.fillText(sp.spineText, 512, 130);
    });
  };

  drawBooks();

  const makeSet = (i: number): DeskBookCoverSet => ({
    coverMap: finalizeTexture(coverCanvases[i][0], {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    spineMap: finalizeTexture(spineCanvases[i][0], {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    })
  });

  const book1 = makeSet(0);
  const book2 = makeSet(1);
  const book3 = makeSet(2);

  return {
    book1,
    book2,
    book3,
    redrawTypography: () => {
      drawBooks();
      [book1, book2, book3].forEach((b) => {
        b.coverMap.needsUpdate = true;
        b.spineMap.needsUpdate = true;
      });
    }
  };
}

export function createShelfSpineLabelTextures(anisotropy: number): THREE.Texture[] {
  const labels = ['CS CORE', 'UI CRAFT', 'ALGO II', 'SYSTEMS', 'CLOUD DB', 'REACT'];
  return labels.map((label) => {
    const [canvas, ctx] = createCanvas(256, 72);
    ctx.fillStyle = '#D2A699';
    ctx.fillRect(0, 0, 256, 72);
    ctx.strokeStyle = 'rgba(255, 246, 236, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 60);
    ctx.fillStyle = '#3B232B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, 128, 37);
    return finalizeTexture(canvas, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    });
  });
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
 * Generates crisp, legible 1536x2172 computer engineering study sheets
 * covering Cloud Computing Architecture, IaaS/PaaS/SaaS, Deployment Models,
 * Client-Server Communication, and Infrastructure Components.
 */
export function createCloudNotesTextures(anisotropy: number) {
  // SHEET 1: Cloud Computing Architecture & Service Models (1536x2172 = 1.5x 1024x1448)
  const [c1, rawCtx1] = createCanvas(1536, 2172);
  const [c2, rawCtx2] = createCanvas(1536, 2172);

  const drawSheets = () => {
    const ctx1 = rawCtx1;
    ctx1.save();
    ctx1.scale(1.5, 1.5);

    ctx1.fillStyle = '#F3ECE2';
    ctx1.fillRect(0, 0, 1024, 1448);

    // Subtle organic paper grain fibers
    for (let i = 0; i < 1600; i++) {
      const px = (i * 197) % 1024;
      const py = (i * 311) % 1448;
      ctx1.fillStyle = i % 2 === 0 ? 'rgba(175, 154, 142, 0.055)' : 'rgba(255, 255, 255, 0.14)';
      ctx1.fillRect(px, py, 2, 1);
    }

    // Subtle sheet border shadow
    ctx1.strokeStyle = 'rgba(148, 124, 114, 0.24)';
    ctx1.lineWidth = 3;
    ctx1.strokeRect(1.5, 1.5, 1021, 1445);

    // Subtle engineering ruled lines & left pink margin rule
    ctx1.strokeStyle = 'rgba(138, 122, 140, 0.34)';
    ctx1.lineWidth = 1.6;
    for (let y = 132; y < 1400; y += 44) {
      ctx1.beginPath();
      ctx1.moveTo(42, y);
      ctx1.lineTo(982, y);
      ctx1.stroke();
    }
    ctx1.strokeStyle = 'rgba(196, 92, 124, 0.72)';
    ctx1.lineWidth = 2.8;
    ctx1.beginPath();
    ctx1.moveTo(106, 20);
    ctx1.lineTo(106, 1428);
    ctx1.stroke();

    // Binder punch holes along left margin
    [220, 724, 1228].forEach((hy) => {
      ctx1.fillStyle = '#DFD3C6';
      ctx1.beginPath();
      ctx1.arc(54, hy, 14, 0, Math.PI * 2);
      ctx1.fill();
      ctx1.strokeStyle = 'rgba(140, 116, 108, 0.45)';
      ctx1.lineWidth = 1.8;
      ctx1.stroke();
    });

    // Header & date
    ctx1.fillStyle = '#24141B';
    ctx1.font = 'italic 700 44px "Cormorant Garamond", Georgia, serif';
    ctx1.textAlign = 'left';
    ctx1.fillText('Cloud Computing Architecture', 128, 86);
    ctx1.strokeStyle = '#AD4D6D';
    ctx1.lineWidth = 4;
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
      ctx1.lineWidth = 3.2;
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
    ctx1.font = '600 22px "Plus Jakarta Sans", sans-serif';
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
    ctx1.restore();

    // SHEET 2: Public, Private & Hybrid Cloud Deployment Models
    const ctx2 = rawCtx2;
    ctx2.save();
    ctx2.scale(1.5, 1.5);
    ctx2.fillStyle = '#EFE6DC';
    ctx2.fillRect(0, 0, 1024, 1448);

    // Subtle dot-grid engineering sheet
    ctx2.fillStyle = 'rgba(128, 110, 116, 0.42)';
    for (let y = 56; y < 1410; y += 36) {
      for (let x = 56; x < 980; x += 36) {
        ctx2.fillRect(x, y, 2.6, 2.6);
      }
    }
    ctx2.strokeStyle = 'rgba(148, 124, 114, 0.24)';
    ctx2.lineWidth = 3;
    ctx2.strokeRect(1.5, 1.5, 1021, 1445);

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

    ctx2.fillStyle = '#6B4250';
    ctx2.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx2.textAlign = 'right';
    ctx2.fillText('CSE Notes · Unit III (p. 2)', 938, 92);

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
    ctx2.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx2.fillStyle = '#271A1F';
    notes2.forEach((line, idx) => {
      ctx2.fillText(line, 92, 434 + idx * 54);
    });

    // Bottom Architecture Summary Matrix
    ctx2.fillStyle = '#F7EFE7';
    ctx2.strokeStyle = '#C99AA9';
    ctx2.lineWidth = 2.8;
    ctx2.beginPath();
    ctx2.roundRect(86, 756, 852, 238, 14);
    ctx2.fill();
    ctx2.stroke();

    ctx2.fillStyle = '#6E3749';
    ctx2.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx2.fillText('Quick Reference · Workload Fit', 118, 804);

    ctx2.fillStyle = '#2F1F25';
    ctx2.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx2.fillText('1. Variable Web Traffic  →  Public Cloud (Auto-scaling + CDN)', 118, 856);
    ctx2.fillText('2. Regulated FinTech / Health  →  Private Cloud (Dedicated VPC)', 118, 902);
    ctx2.fillText('3. Seasonal Peak Bursting  →  Hybrid Cloud (Encrypted VPN Bridge)', 118, 948);
    ctx2.restore();
  };

  drawSheets();

  const sheet1 = finalizeTexture(c1, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
  const sheet2 = finalizeTexture(c2, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });

  return {
    sheet1,
    sheet2,
    redrawTypography: () => {
      drawSheets();
      sheet1.needsUpdate = true;
      sheet2.needsUpdate = true;
    }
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

export interface FrontWallStudyTextures {
  pegboardMap: THREE.Texture;
  pegboardBumpMap: THREE.Texture;
  motivationalPrintMap: THREE.Texture;
  creativeArtworkMap: THREE.Texture;
  studyDiagramMap: THREE.Texture;
  studyChecklistMap: THREE.Texture;
  bookClothBumpMap: THREE.Texture;
  bookClothNormalMap: THREE.Texture;
  bookPagesEdgeMap: THREE.Texture;
  paperBumpMap: THREE.Texture;
  paperNormalMap: THREE.Texture;
  stickyNotes: [THREE.Texture, THREE.Texture, THREE.Texture];
  photoCards: [THREE.Texture, THREE.Texture, THREE.Texture];
  redrawTypography: () => void;
}

/**
 * Generates high-resolution, studio-grade procedural textures for the creative
 * study front wall: circular-hole ivory pegboard, designer typography print
 * ("Be curious. Keep creating. Never stop learning."), minimal creativity/tech
 * growth artwork, crisp student study sheets, woven book cloth, layered page
 * edges, pastel sticky notes, and polaroid reference prints.
 */
export function createFrontWallStudyTextures(anisotropy: number): FrontWallStudyTextures {
  // 1. Perforated Cream/Ivory Pegboard (1024x880 -> matches 0.528 x 0.448 board for true circular holes)
  const [pegCanvas, pCtx] = createCanvas(1024, 880);
  const [pegBumpCanvas, pbCtx] = createCanvas(1024, 880);

  const pegGrad = pCtx.createLinearGradient(0, 0, 1024, 880);
  pegGrad.addColorStop(0, '#FCF8F1');
  pegGrad.addColorStop(0.55, '#F6EFE4');
  pegGrad.addColorStop(1, '#EEE3D5');
  pCtx.fillStyle = pegGrad;
  pCtx.fillRect(0, 0, 1024, 880);

  pbCtx.fillStyle = '#C4C4C4';
  pbCtx.fillRect(0, 0, 1024, 880);

  for (let i = 0; i < 2200; i++) {
    const gx = (i * 199) % 1024;
    const gy = (i * 331) % 880;
    pCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(182,162,148,0.05)';
    pCtx.fillRect(gx, gy, 2, 1);
  }

  const cols = 14;
  const rows = 12;
  const padX = 68;
  const padY = 62;
  const stepX = (1024 - padX * 2) / (cols - 1);
  const stepY = (880 - padY * 2) / (rows - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hx = padX + c * stepX;
      const hy = padY + r * stepY;

      // Subtle bevel rim catch-light below hole
      pCtx.fillStyle = 'rgba(255, 253, 249, 0.80)';
      pCtx.beginPath();
      pCtx.arc(hx, hy + 1.8, 10.0, 0, Math.PI * 2);
      pCtx.fill();

      // Chamfered recessed shadow inside hole
      const holeGrad = pCtx.createRadialGradient(hx - 1.4, hy - 1.8, 1.5, hx, hy, 9.2);
      holeGrad.addColorStop(0, '#443232');
      holeGrad.addColorStop(0.72, '#6A5552');
      holeGrad.addColorStop(1, '#C5B4A7');
      pCtx.fillStyle = holeGrad;
      pCtx.beginPath();
      pCtx.arc(hx, hy, 8.8, 0, Math.PI * 2);
      pCtx.fill();

      pbCtx.fillStyle = '#121212';
      pbCtx.beginPath();
      pbCtx.arc(hx, hy, 9.2, 0, Math.PI * 2);
      pbCtx.fill();
    }
  }

  // 2. Bookbinding Woven Cloth Bump & Layered Page Edges
  const [clothCanvas, clCtx] = createCanvas(256, 256);
  clCtx.fillStyle = '#808080';
  clCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    clCtx.fillStyle = y % 4 === 0 ? '#969696' : '#6C6C6C';
    clCtx.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 2) {
    clCtx.fillStyle = x % 4 === 0 ? 'rgba(170,170,170,0.45)' : 'rgba(90,90,90,0.45)';
    clCtx.fillRect(x, 0, 1, 256);
  }

  const [pagesCanvas, pgCtx] = createCanvas(512, 256);
  pgCtx.fillStyle = '#F7F1E7';
  pgCtx.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 3) {
    const shade = ((y * 19) % 14) - 7;
    pgCtx.fillStyle =
      y % 6 === 0
        ? `rgba(${176 + shade}, ${156 + shade}, ${142 + shade}, 0.48)`
        : `rgba(255, 253, 249, 0.56)`;
    pgCtx.fillRect(0, y, 512, 1.5);
  }
  for (let i = 0; i < 6; i++) {
    pgCtx.fillStyle = 'rgba(130, 108, 96, 0.14)';
    pgCtx.fillRect(0, i * 42, 512, 1.2);
  }

  // 2b. Cold-Press Cotton Paper Grain Bump Map (for realistic passe-partout & art paper texture)
  const [paperCanvas, papCtx] = createCanvas(512, 512);
  papCtx.fillStyle = '#808080';
  papCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) {
    const px = (i * 197) % 512;
    const py = (i * 313 + Math.floor(i / 512) * 7) % 512;
    const v = 112 + ((i * 53) % 33);
    papCtx.fillStyle = `rgb(${v},${v},${v})`;
    papCtx.fillRect(px, py, (i % 3) + 1, (i % 2) + 1);
  }
  for (let i = 0; i < 900; i++) {
    const fx = (i * 271) % 512;
    const fy = (i * 419) % 512;
    papCtx.strokeStyle = i % 2 === 0 ? 'rgba(165,165,165,0.22)' : 'rgba(92,92,92,0.20)';
    papCtx.lineWidth = 1;
    papCtx.beginPath();
    papCtx.moveTo(fx, fy);
    papCtx.lineTo(fx + ((i % 9) - 4), fy + (((i * 3) % 7) - 3));
    papCtx.stroke();
  }

  // 3. Top Larger Frame: Designer Motivational Print ("Be curious. Keep creating. Never stop learning.")
  const [motCanvas, mCtx] = createCanvas(1024, 1265);
  const drawMotivationalPrint = () => {
    const motBg = mCtx.createLinearGradient(0, 0, 1024, 1265);
    motBg.addColorStop(0, '#FAF2E7');
    motBg.addColorStop(0.55, '#F6EBDC');
    motBg.addColorStop(1, '#EFE1CE');
    mCtx.fillStyle = motBg;
    mCtx.fillRect(0, 0, 1024, 1265);

    // Tactile cotton rag paper fibers
    for (let i = 0; i < 3200; i++) {
      const px = (i * 223) % 1024;
      const py = (i * 389) % 1265;
      mCtx.fillStyle = i % 2 === 0 ? 'rgba(165, 134, 114, 0.065)' : 'rgba(255, 253, 248, 0.18)';
      mCtx.fillRect(px, py, (i % 3) + 1, 1);
    }

    // Subtle warm blush-pink radial wash behind the quote
    const halo = mCtx.createRadialGradient(512, 580, 40, 512, 580, 420);
    halo.addColorStop(0, 'rgba(229, 173, 190, 0.34)');
    halo.addColorStop(0.62, 'rgba(229, 173, 190, 0.14)');
    halo.addColorStop(1, 'rgba(229, 173, 190, 0)');
    mCtx.fillStyle = halo;
    mCtx.fillRect(80, 140, 864, 920);

    // Wide blush arch framing the entire typography block cleanly
    mCtx.strokeStyle = 'rgba(198, 128, 148, 0.62)';
    mCtx.lineWidth = 2.8;
    mCtx.beginPath();
    mCtx.arc(512, 485, 345, Math.PI, 0, false);
    mCtx.lineTo(857, 1058);
    mCtx.lineTo(167, 1058);
    mCtx.closePath();
    mCtx.stroke();

    // Double editorial hairline border with corner blush-rose diamonds
    mCtx.strokeStyle = 'rgba(192, 124, 144, 0.72)';
    mCtx.lineWidth = 2.6;
    mCtx.strokeRect(64, 64, 896, 1137);
    mCtx.strokeStyle = 'rgba(192, 124, 144, 0.38)';
    mCtx.lineWidth = 1.5;
    mCtx.strokeRect(82, 82, 860, 1101);

    [
      [64, 64],
      [960, 64],
      [64, 1201],
      [960, 1201]
    ].forEach(([cx, cy]) => {
      mCtx.fillStyle = '#C98296';
      mCtx.beginPath();
      mCtx.moveTo(cx, cy - 8);
      mCtx.lineTo(cx + 8, cy);
      mCtx.lineTo(cx, cy + 8);
      mCtx.lineTo(cx - 8, cy);
      mCtx.closePath();
      mCtx.fill();
    });

    // Top blush-pink editorial four-point spark ornament
    mCtx.fillStyle = '#C77A90';
    mCtx.beginPath();
    mCtx.moveTo(512, 224);
    mCtx.quadraticCurveTo(518, 256, 550, 262);
    mCtx.quadraticCurveTo(518, 268, 512, 300);
    mCtx.quadraticCurveTo(506, 268, 474, 262);
    mCtx.quadraticCurveTo(506, 256, 512, 224);
    mCtx.closePath();
    mCtx.fill();

    mCtx.fillStyle = 'rgba(199, 122, 144, 0.78)';
    mCtx.beginPath();
    mCtx.arc(432, 262, 4.5, 0, Math.PI * 2);
    mCtx.arc(592, 262, 4.5, 0, Math.PI * 2);
    mCtx.fill();

    // High-contrast Deep Mauve / Warm Brown Typography: "Be curious. Keep creating. Never stop learning."
    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';

    // Line 1: Be curious.
    mCtx.fillStyle = '#3B2129';
    mCtx.font = 'italic 700 104px "Cormorant Garamond", Georgia, serif';
    mCtx.fillText('Be curious.', 512, 444);

    // Refined blush separator flourish
    mCtx.strokeStyle = '#C98598';
    mCtx.lineWidth = 2.6;
    mCtx.beginPath();
    mCtx.moveTo(412, 534);
    mCtx.lineTo(612, 534);
    mCtx.stroke();

    // Line 2: Keep creating.
    mCtx.fillStyle = '#3B2129';
    mCtx.font = '700 72px "Plus Jakarta Sans", sans-serif';
    mCtx.fillText('Keep creating.', 512, 628);

    // Refined blush separator flourish
    mCtx.strokeStyle = '#C98598';
    mCtx.lineWidth = 2.6;
    mCtx.beginPath();
    mCtx.moveTo(412, 720);
    mCtx.lineTo(612, 720);
    mCtx.stroke();

    // Line 3: Never stop learning. (fitted comfortably inside arch width)
    mCtx.fillStyle = '#3B2129';
    let line3Size = 86;
    mCtx.font = `italic 700 ${line3Size}px "Cormorant Garamond", Georgia, serif`;
    while (mCtx.measureText('Never stop learning.').width > 620 && line3Size > 64) {
      line3Size -= 2;
      mCtx.font = `italic 700 ${line3Size}px "Cormorant Garamond", Georgia, serif`;
    }
    mCtx.fillText('Never stop learning.', 512, 818);

    // Bottom minimalist blush-rose crest
    mCtx.fillStyle = '#B86E84';
    mCtx.beginPath();
    mCtx.arc(512, 954, 6.2, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.strokeStyle = 'rgba(184, 110, 132, 0.68)';
    mCtx.lineWidth = 2.2;
    mCtx.beginPath();
    mCtx.moveTo(426, 954);
    mCtx.lineTo(492, 954);
    mCtx.moveTo(532, 954);
    mCtx.lineTo(598, 954);
    mCtx.stroke();
  };

  // 4. Bottom Smaller Frame: Rich Illustration (Creativity, Technology, Learning & Growth)
  const [artCanvas, aCtx] = createCanvas(1024, 1152);
  const drawCreativeArtwork = () => {
    const artBg = aCtx.createLinearGradient(0, 0, 1024, 1152);
    artBg.addColorStop(0, '#FAF2E6');
    artBg.addColorStop(1, '#EFE0CB');
    aCtx.fillStyle = artBg;
    aCtx.fillRect(0, 0, 1024, 1152);

    for (let i = 0; i < 2400; i++) {
      const px = (i * 197) % 1024;
      const py = (i * 313) % 1152;
      aCtx.fillStyle = i % 2 === 0 ? 'rgba(162, 132, 112, 0.065)' : 'rgba(255, 253, 248, 0.16)';
      aCtx.fillRect(px, py, 2, 1);
    }

    // Fine editorial frame border around illustration
    aCtx.strokeStyle = 'rgba(185, 110, 132, 0.62)';
    aCtx.lineWidth = 2.4;
    aCtx.strokeRect(64, 64, 896, 1024);

    // Rich layered dusty-rose arch + deeper sage celestial sun + muted rose crescent backdrop
    aCtx.fillStyle = '#E4A9B9';
    aCtx.beginPath();
    aCtx.arc(512, 468, 290, Math.PI, 0, false);
    aCtx.lineTo(802, 910);
    aCtx.lineTo(222, 910);
    aCtx.closePath();
    aCtx.fill();

    // Rich terracotta-rose inner arch accent
    aCtx.fillStyle = '#C97C93';
    aCtx.beginPath();
    aCtx.arc(432, 576, 174, 0, Math.PI * 2);
    aCtx.fill();

    // Crisp deep sage-eucalyptus celestial disc (growth & balance)
    aCtx.fillStyle = '#7E9972';
    aCtx.beginPath();
    aCtx.arc(642, 376, 130, 0, Math.PI * 2);
    aCtx.fill();

    // Warm ivory crescent highlight cutting gently across lower backdrop
    aCtx.fillStyle = 'rgba(250, 242, 230, 0.68)';
    aCtx.beginPath();
    aCtx.arc(378, 578, 128, 0, Math.PI * 2);
    aCtx.fill();

    // Subtle fine architectural grid arcs
    aCtx.strokeStyle = 'rgba(65, 37, 45, 0.18)';
    aCtx.lineWidth = 2;
    aCtx.beginPath();
    aCtx.arc(512, 535, 318, Math.PI * 1.08, Math.PI * 1.92, false);
    aCtx.stroke();

    // Crisp Open Sketchbook at Base (Learning & Ideas)
    aCtx.save();
    aCtx.fillStyle = '#FFFDF9';
    aCtx.strokeStyle = '#41252D';
    aCtx.lineWidth = 5;
    aCtx.lineJoin = 'round';
    aCtx.beginPath();
    aCtx.moveTo(512, 908);
    aCtx.quadraticCurveTo(395, 882, 272, 912);
    aCtx.lineTo(250, 796);
    aCtx.quadraticCurveTo(385, 768, 512, 808);
    aCtx.quadraticCurveTo(639, 768, 774, 796);
    aCtx.lineTo(752, 912);
    aCtx.quadraticCurveTo(629, 882, 512, 908);
    aCtx.closePath();
    aCtx.fill();
    aCtx.stroke();

    // Spine crease & bookmark ribbon
    aCtx.beginPath();
    aCtx.moveTo(512, 808);
    aCtx.lineTo(512, 908);
    aCtx.stroke();

    aCtx.fillStyle = '#B55873';
    aCtx.beginPath();
    aCtx.moveTo(500, 905);
    aCtx.lineTo(500, 962);
    aCtx.lineTo(512, 948);
    aCtx.lineTo(524, 962);
    aCtx.lineTo(524, 905);
    aCtx.closePath();
    aCtx.fill();
    aCtx.strokeStyle = '#41252D';
    aCtx.lineWidth = 2.6;
    aCtx.stroke();

    // Crisp sketch lines & mini geometric UI motif on the open pages
    aCtx.strokeStyle = '#B55873';
    aCtx.lineWidth = 3.6;
    aCtx.beginPath();
    aCtx.moveTo(310, 834);
    aCtx.quadraticCurveTo(394, 818, 466, 836);
    aCtx.moveTo(318, 864);
    aCtx.quadraticCurveTo(396, 850, 466, 866);
    aCtx.moveTo(558, 836);
    aCtx.quadraticCurveTo(630, 818, 714, 834);
    aCtx.moveTo(558, 866);
    aCtx.quadraticCurveTo(628, 850, 706, 864);
    aCtx.stroke();
    aCtx.restore();

    // Rising Botanical-Circuit Constellation Tree (Technology + Creativity + Growth)
    aCtx.strokeStyle = '#41252D';
    aCtx.lineWidth = 5;
    aCtx.lineCap = 'round';
    aCtx.lineJoin = 'round';

    const drawStemSeg = (pts: [number, number][]) => {
      aCtx.beginPath();
      pts.forEach(([x, y], idx) => {
        if (idx === 0) aCtx.moveTo(x, y);
        else aCtx.lineTo(x, y);
      });
      aCtx.stroke();
    };

    drawStemSeg([
      [512, 800],
      [512, 622],
      [428, 538],
      [428, 422]
    ]);
    drawStemSeg([
      [512, 622],
      [596, 534],
      [596, 396]
    ]);
    drawStemSeg([
      [512, 622],
      [512, 304]
    ]);
    drawStemSeg([
      [512, 474],
      [374, 372],
      [322, 372]
    ]);
    drawStemSeg([
      [512, 428],
      [654, 336],
      [704, 336]
    ]);

    // Rich Sage Botanical Leaves with crisp ink veins
    const paintSageLeaf = (x: number, y: number, len: number, wid: number, ang: number) => {
      aCtx.save();
      aCtx.translate(x, y);
      aCtx.rotate(ang);
      aCtx.fillStyle = '#6E8D63';
      aCtx.beginPath();
      aCtx.moveTo(0, 0);
      aCtx.quadraticCurveTo(wid, -len * 0.5, 0, -len);
      aCtx.quadraticCurveTo(-wid, -len * 0.5, 0, 0);
      aCtx.fill();
      aCtx.strokeStyle = '#41252D';
      aCtx.lineWidth = 3.2;
      aCtx.stroke();

      aCtx.strokeStyle = '#B8CCB0';
      aCtx.lineWidth = 2.2;
      aCtx.beginPath();
      aCtx.moveTo(0, -8);
      aCtx.lineTo(0, -len * 0.78);
      aCtx.stroke();
      aCtx.restore();
    };
    paintSageLeaf(428, 492, 88, 28, -0.80);
    paintSageLeaf(596, 484, 84, 26, 0.82);
    paintSageLeaf(512, 545, 78, 25, -0.62);
    paintSageLeaf(512, 378, 76, 24, 0.64);

    // Rich Rose-Berry, Plum & Ivory Technology Nodes
    const drawNode = (x: number, y: number, r: number, fill: string, ring?: string) => {
      if (ring) {
        aCtx.strokeStyle = ring;
        aCtx.lineWidth = 2.5;
        aCtx.beginPath();
        aCtx.arc(x, y, r + 9, 0, Math.PI * 2);
        aCtx.stroke();
      }
      aCtx.fillStyle = fill;
      aCtx.beginPath();
      aCtx.arc(x, y, r, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.strokeStyle = '#41252D';
      aCtx.lineWidth = 3.8;
      aCtx.stroke();
    };
    drawNode(512, 622, 14, '#FFFBF4', '#B55873');
    drawNode(428, 538, 12, '#E5A4B6');
    drawNode(596, 534, 12, '#E5A4B6');
    drawNode(322, 372, 16, '#B55873', '#41252D');
    drawNode(704, 336, 16, '#8C4359', '#41252D');
    drawNode(428, 422, 19, '#D8829A');
    drawNode(596, 396, 17, '#FFFBF4');

    // Crown Geometric Creativity Blossom / Star at Apex
    aCtx.save();
    aCtx.translate(512, 282);
    for (let p = 0; p < 6; p++) {
      aCtx.rotate(Math.PI / 3);
      aCtx.fillStyle = p % 2 === 0 ? '#D8829A' : '#B55873';
      aCtx.beginPath();
      aCtx.ellipse(0, -28, 13, 24, 0, 0, Math.PI * 2);
      aCtx.fill();
      aCtx.strokeStyle = '#41252D';
      aCtx.lineWidth = 3;
      aCtx.stroke();
    }
    aCtx.fillStyle = '#FFFBF4';
    aCtx.beginPath();
    aCtx.arc(0, 0, 14, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.stroke();
    aCtx.restore();

    // Rich Dotted Orbit Arc above Crown
    aCtx.save();
    aCtx.setLineDash([7, 13]);
    aCtx.strokeStyle = 'rgba(65, 37, 45, 0.58)';
    aCtx.lineWidth = 3.2;
    aCtx.beginPath();
    aCtx.arc(512, 466, 260, Math.PI * 1.15, Math.PI * 1.85, false);
    aCtx.stroke();
    aCtx.restore();
  };

  // 5. Study Diagram Reference Sheet (1024x1280)
  const [diagCanvas, dCtx] = createCanvas(1024, 1280);
  const drawStudyDiagram = () => {
    dCtx.save();
    dCtx.scale(1024 / 768, 1280 / 960);
    dCtx.fillStyle = '#FCF8F2';
    dCtx.fillRect(0, 0, 768, 960);

    dCtx.fillStyle = 'rgba(182, 156, 144, 0.28)';
    for (let gx = 42; gx < 735; gx += 36) {
      for (let gy = 42; gy < 930; gy += 36) {
        dCtx.fillRect(gx, gy, 2.5, 2.5);
      }
    }

    dCtx.fillStyle = 'rgba(241, 200, 212, 0.58)';
    dCtx.fillRect(54, 68, 390, 38);

    dCtx.fillStyle = '#4B3238';
    dCtx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    dCtx.fillText('SYSTEMS & UI FLOW', 62, 98);

    dCtx.fillStyle = '#7F5D66';
    dCtx.font = '600 20px "JetBrains Mono", monospace';
    dCtx.fillText('NOTES  //  MODULE 04', 62, 146);

    const drawDiagBox = (bx: number, by: number, bw: number, bh: number, label: string, fill: string) => {
      dCtx.fillStyle = fill;
      dCtx.beginPath();
      dCtx.roundRect(bx, by, bw, bh, 16);
      dCtx.fill();
      dCtx.strokeStyle = '#6E5358';
      dCtx.lineWidth = 3.5;
      dCtx.stroke();

      dCtx.fillStyle = '#432F34';
      dCtx.font = '600 24px "JetBrains Mono", monospace';
      dCtx.textAlign = 'center';
      dCtx.textBaseline = 'middle';
      dCtx.fillText(label, bx + bw / 2, by + bh / 2);
      dCtx.textAlign = 'left';
      dCtx.textBaseline = 'alphabetic';
    };

    drawDiagBox(84, 216, 228, 92, 'CLIENT UI', '#F7DCE3');
    drawDiagBox(450, 216, 228, 92, 'API GATE', '#EAECE2');
    drawDiagBox(267, 398, 234, 96, 'CORE LOGIC', '#F6ECDA');
    drawDiagBox(98, 588, 222, 84, 'STATE', '#F7DCE3');
    drawDiagBox(444, 588, 222, 84, 'CACHE', '#EAECE2');

    const drawArrow = (x1: number, y1: number, x2: number, y2: number) => {
      dCtx.strokeStyle = '#6D4E56';
      dCtx.lineWidth = 3.5;
      dCtx.beginPath();
      dCtx.moveTo(x1, y1);
      dCtx.lineTo(x2, y2);
      dCtx.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1);
      dCtx.fillStyle = '#6D4E56';
      dCtx.beginPath();
      dCtx.moveTo(x2, y2);
      dCtx.lineTo(x2 - 14 * Math.cos(ang - 0.45), y2 - 14 * Math.sin(ang - 0.45));
      dCtx.lineTo(x2 - 14 * Math.cos(ang + 0.45), y2 - 14 * Math.sin(ang + 0.45));
      dCtx.closePath();
      dCtx.fill();
    };

    drawArrow(314, 262, 444, 262);
    drawArrow(548, 310, 444, 392);
    drawArrow(330, 496, 234, 582);
    drawArrow(438, 496, 534, 582);

    dCtx.fillStyle = 'rgba(167, 179, 154, 0.30)';
    dCtx.fillRect(62, 726, 644, 148);
    dCtx.fillStyle = '#432F34';
    dCtx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    dCtx.fillText('Key Takeaways:', 86, 770);
    dCtx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    dCtx.fillText('• Keep state updates pure & predictable', 86, 812);
    dCtx.fillText('• Batch spatial passes before render', 86, 848);
    dCtx.restore();
  };

  // 6. Lined Study Checklist Sheet (1024x1280)
  const [chkCanvas, ckCtx] = createCanvas(1024, 1280);
  const drawStudyChecklist = () => {
    ckCtx.save();
    ckCtx.scale(1024 / 768, 1280 / 960);
    ckCtx.fillStyle = '#FDFBF6';
    ckCtx.fillRect(0, 0, 768, 960);

    for (let ly = 168; ly < 910; ly += 62) {
      ckCtx.strokeStyle = '#EADFD4';
      ckCtx.lineWidth = 2.6;
      ckCtx.beginPath();
      ckCtx.moveTo(48, ly);
      ckCtx.lineTo(720, ly);
      ckCtx.stroke();
    }
    ckCtx.strokeStyle = 'rgba(218, 150, 170, 0.56)';
    ckCtx.lineWidth = 3.5;
    ckCtx.beginPath();
    ckCtx.moveTo(128, 36);
    ckCtx.lineTo(128, 924);
    ckCtx.stroke();

    ckCtx.fillStyle = '#4B3238';
    ckCtx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ckCtx.fillText('WEEKLY STUDY PLAN', 152, 110);

    const tasks = [
      { done: true, label: 'Graph Traversal & BFS' },
      { done: true, label: 'Modular UI Components' },
      { done: true, label: 'Color & Lighting Study' },
      { done: false, label: 'Database Indexing Notes' },
      { done: false, label: 'Portfolio Case Writeup' },
      { done: false, label: 'Sketch Wireframe v3' }
    ];
    tasks.forEach((t, idx) => {
      const ty = 214 + idx * 62;
      ckCtx.strokeStyle = t.done ? '#93A286' : '#C98F9F';
      ckCtx.lineWidth = 3.6;
      ckCtx.strokeRect(72, ty - 24, 28, 28);
      if (t.done) {
        ckCtx.beginPath();
        ckCtx.moveTo(78, ty - 10);
        ckCtx.lineTo(85, ty);
        ckCtx.lineTo(96, ty - 18);
        ckCtx.stroke();
      }
      ckCtx.fillStyle = t.done ? '#775D63' : '#432F34';
      ckCtx.font = '500 28px "Plus Jakarta Sans", sans-serif';
      ckCtx.fillText(t.label, 152, ty);
    });

    const swatchColors = ['#E8BFC8', '#F4E5DA', '#A7B39A', '#C98F9F'];
    swatchColors.forEach((sc, idx) => {
      ckCtx.fillStyle = sc;
      ckCtx.beginPath();
      ckCtx.roundRect(156 + idx * 96, 708, 72, 72, 14);
      ckCtx.fill();
    });
    ckCtx.fillStyle = '#6E555B';
    ckCtx.font = '600 22px "JetBrains Mono", monospace';
    ckCtx.fillText('PALETTE REF · BLUSH STUDIO', 156, 836);
    ckCtx.restore();
  };

  // 7. Three Crisp Pastel Sticky Notes (384x384)
  const stickySpecs = [
    { bgTop: '#F7DAE2', bgBot: '#EFC6D2', l1: 'Algo Review', l2: '4:00 PM @ Desk', acc: '#C98F9F' },
    { bgTop: '#FAF0D6', bgBot: '#F4E4BE', l1: '8px Spacing', l2: 'Clean Hierarchy', acc: '#C5A47E' },
    { bgTop: '#E1E9D9', bgBot: '#CFDACA', l1: 'Keep Learning', l2: 'Ship Daily ✓', acc: '#8EA181' }
  ];
  const stickyCanvases = stickySpecs.map(() => createCanvas(384, 384));
  const drawStickyNotes = () => {
    stickySpecs.forEach((sp, i) => {
      const [, nCtx] = stickyCanvases[i];
      const ng = nCtx.createLinearGradient(0, 0, 0, 384);
      ng.addColorStop(0, sp.bgTop);
      ng.addColorStop(1, sp.bgBot);
      nCtx.fillStyle = ng;
      nCtx.fillRect(0, 0, 384, 384);

      nCtx.fillStyle = 'rgba(255,255,255,0.24)';
      nCtx.fillRect(0, 0, 384, 52);

      nCtx.fillStyle = sp.acc;
      nCtx.fillRect(42, 108, 102, 9);

      nCtx.fillStyle = '#4B373C';
      nCtx.font = '700 38px "Plus Jakarta Sans", sans-serif';
      nCtx.fillText(sp.l1, 42, 192);
      nCtx.font = '500 33px "Plus Jakarta Sans", sans-serif';
      nCtx.fillText(sp.l2, 42, 254);
    });
  };

  // 8. Three Crisp Polaroid / Reference Photo Cards (384x480)
  const photoCanvases = [createCanvas(384, 480), createCanvas(384, 480), createCanvas(384, 480)];
  const drawPhotoCards = () => {
    const paintCard = (idx: number, caption: string, paintScene: (ctx: CanvasRenderingContext2D) => void) => {
      const [, pCtx2] = photoCanvases[idx];
      pCtx2.fillStyle = '#FCF9F3';
      pCtx2.fillRect(0, 0, 384, 480);

      pCtx2.save();
      pCtx2.beginPath();
      pCtx2.rect(26, 28, 332, 336);
      pCtx2.clip();
      paintScene(pCtx2);
      pCtx2.restore();

      pCtx2.strokeStyle = 'rgba(130, 105, 98, 0.22)';
      pCtx2.lineWidth = 2.5;
      pCtx2.strokeRect(26, 28, 332, 336);

      pCtx2.fillStyle = '#6A5056';
      pCtx2.textAlign = 'center';
      pCtx2.font = 'italic 600 34px "Cormorant Garamond", Georgia, serif';
      pCtx2.fillText(caption, 192, 430);
    };

    paintCard(0, 'golden hour', (ctx2) => {
      const sky = ctx2.createLinearGradient(0, 28, 0, 364);
      sky.addColorStop(0, '#E9B9C4');
      sky.addColorStop(0.55, '#F6DFCA');
      sky.addColorStop(1, '#E8B899');
      ctx2.fillStyle = sky;
      ctx2.fillRect(26, 28, 332, 336);

      ctx2.fillStyle = '#FFF5E8';
      ctx2.beginPath();
      ctx2.arc(232, 168, 50, 0, Math.PI * 2);
      ctx2.fill();

      ctx2.fillStyle = '#C98F9F';
      ctx2.beginPath();
      ctx2.moveTo(26, 290);
      ctx2.quadraticCurveTo(146, 224, 358, 276);
      ctx2.lineTo(358, 364);
      ctx2.lineTo(26, 364);
      ctx2.closePath();
      ctx2.fill();
    });

    paintCard(1, 'botanical study', (ctx2) => {
      ctx2.fillStyle = '#EFE7DB';
      ctx2.fillRect(26, 28, 332, 336);

      ctx2.fillStyle = 'rgba(255, 250, 240, 0.62)';
      ctx2.beginPath();
      ctx2.moveTo(26, 28);
      ctx2.lineTo(220, 28);
      ctx2.lineTo(358, 298);
      ctx2.lineTo(26, 208);
      ctx2.closePath();
      ctx2.fill();

      ctx2.fillStyle = '#D9B6BE';
      ctx2.beginPath();
      ctx2.roundRect(144, 228, 96, 118, 26);
      ctx2.fill();

      ctx2.strokeStyle = '#5D7A5E';
      ctx2.lineWidth = 6;
      ctx2.beginPath();
      ctx2.moveTo(192, 232);
      ctx2.quadraticCurveTo(174, 150, 208, 82);
      ctx2.stroke();

      ctx2.fillStyle = '#8FA58C';
      [
        [170, 172, -0.5],
        [214, 152, 0.5],
        [180, 122, -0.4],
        [214, 100, 0.4]
      ].forEach(([lx, ly, rot]) => {
        ctx2.save();
        ctx2.translate(lx, ly);
        ctx2.rotate(rot);
        ctx2.beginPath();
        ctx2.ellipse(0, 0, 16, 24, 0, 0, Math.PI * 2);
        ctx2.fill();
        ctx2.restore();
      });
    });

    paintCard(2, 'spring notes', (ctx2) => {
      const grad = ctx2.createLinearGradient(26, 28, 358, 364);
      grad.addColorStop(0, '#DCE4E8');
      grad.addColorStop(1, '#F3DCE2');
      ctx2.fillStyle = grad;
      ctx2.fillRect(26, 28, 332, 336);

      ctx2.strokeStyle = '#73575A';
      ctx2.lineWidth = 5.5;
      ctx2.beginPath();
      ctx2.moveTo(26, 272);
      ctx2.quadraticCurveTo(158, 218, 312, 108);
      ctx2.stroke();

      [
        [124, 222],
        [186, 192],
        [246, 148],
        [288, 116],
        [212, 220]
      ].forEach(([bx, by]) => {
        ctx2.fillStyle = '#F7C9D6';
        ctx2.beginPath();
        ctx2.arc(bx, by, 19, 0, Math.PI * 2);
        ctx2.fill();
        ctx2.fillStyle = '#C98F9F';
        ctx2.beginPath();
        ctx2.arc(bx, by, 6, 0, Math.PI * 2);
        ctx2.fill();
      });
    });
  };

  drawMotivationalPrint();
  drawCreativeArtwork();
  drawStudyDiagram();
  drawStudyChecklist();
  drawStickyNotes();
  drawPhotoCards();

  const motivationalPrintMap = finalizeTexture(motCanvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
  const creativeArtworkMap = finalizeTexture(artCanvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
  const studyDiagramMap = finalizeTexture(diagCanvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
  const studyChecklistMap = finalizeTexture(chkCanvas, {
    colorSpace: THREE.SRGBColorSpace,
    anisotropy,
    wrap: THREE.ClampToEdgeWrapping
  });
  const stickyNotes: [THREE.Texture, THREE.Texture, THREE.Texture] = [
    finalizeTexture(stickyCanvases[0][0], { colorSpace: THREE.SRGBColorSpace, anisotropy, wrap: THREE.ClampToEdgeWrapping }),
    finalizeTexture(stickyCanvases[1][0], { colorSpace: THREE.SRGBColorSpace, anisotropy, wrap: THREE.ClampToEdgeWrapping }),
    finalizeTexture(stickyCanvases[2][0], { colorSpace: THREE.SRGBColorSpace, anisotropy, wrap: THREE.ClampToEdgeWrapping })
  ];
  const photoCards: [THREE.Texture, THREE.Texture, THREE.Texture] = [
    finalizeTexture(photoCanvases[0][0], { colorSpace: THREE.SRGBColorSpace, anisotropy, wrap: THREE.ClampToEdgeWrapping }),
    finalizeTexture(photoCanvases[1][0], { colorSpace: THREE.SRGBColorSpace, anisotropy, wrap: THREE.ClampToEdgeWrapping }),
    finalizeTexture(photoCanvases[2][0], { colorSpace: THREE.SRGBColorSpace, anisotropy, wrap: THREE.ClampToEdgeWrapping })
  ];

  const redrawTypography = () => {
    drawMotivationalPrint();
    drawCreativeArtwork();
    drawStudyDiagram();
    drawStudyChecklist();
    drawStickyNotes();
    drawPhotoCards();
    motivationalPrintMap.needsUpdate = true;
    creativeArtworkMap.needsUpdate = true;
    studyDiagramMap.needsUpdate = true;
    studyChecklistMap.needsUpdate = true;
    stickyNotes.forEach((t) => {
      t.needsUpdate = true;
    });
    photoCards.forEach((t) => {
      t.needsUpdate = true;
    });
  };

  const clothNormalCanvas = heightCanvasToNormalCanvas(clothCanvas, 2.0, true);
  const paperNormalCanvas = heightCanvasToNormalCanvas(paperCanvas, 1.35, true);

  return {
    pegboardMap: finalizeTexture(pegCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    pegboardBumpMap: finalizeTexture(pegBumpCanvas, {
      anisotropy,
      wrap: THREE.ClampToEdgeWrapping
    }),
    motivationalPrintMap,
    creativeArtworkMap,
    studyDiagramMap,
    studyChecklistMap,
    bookClothBumpMap: finalizeTexture(clothCanvas, {
      repeatX: 2,
      repeatY: 2,
      anisotropy
    }),
    bookClothNormalMap: finalizeTexture(clothNormalCanvas, {
      repeatX: 2,
      repeatY: 2,
      anisotropy
    }),
    bookPagesEdgeMap: finalizeTexture(pagesCanvas, {
      colorSpace: THREE.SRGBColorSpace,
      anisotropy
    }),
    paperBumpMap: finalizeTexture(paperCanvas, {
      repeatX: 2,
      repeatY: 2,
      anisotropy
    }),
    paperNormalMap: finalizeTexture(paperNormalCanvas, {
      repeatX: 2,
      repeatY: 2,
      anisotropy
    }),
    stickyNotes,
    photoCards,
    redrawTypography
  };
}

export interface PbrStudioSurfaceTextures {
  plasterNormalMap: THREE.Texture;
  plasterRoughnessMap: THREE.Texture;
  paintedTrimNormalMap: THREE.Texture;
  paintedTrimRoughnessMap: THREE.Texture;
  warmOakMap: THREE.Texture;
  warmOakNormalMap: THREE.Texture;
  warmOakRoughnessMap: THREE.Texture;
  woolFeltMap: THREE.Texture;
  woolFeltNormalMap: THREE.Texture;
  woolFeltRoughnessMap: THREE.Texture;
  brushedMetalNormalMap: THREE.Texture;
  brushedMetalRoughnessMap: THREE.Texture;
  ceramicGlazeNormalMap: THREE.Texture;
  ceramicGlazeRoughnessMap: THREE.Texture;
  leatheretteNormalMap: THREE.Texture;
  leatheretteRoughnessMap: THREE.Texture;
  acousticMeshMap: THREE.Texture;
  acousticMeshNormalMap: THREE.Texture;
  corkMap: THREE.Texture;
  corkNormalMap: THREE.Texture;
  corkRoughnessMap: THREE.Texture;
  woodyBarkMap: THREE.Texture;
  woodyBarkNormalMap: THREE.Texture;
}

/**
 * Generates shared, physically calibrated micro-surface textures (plaster walls,
 * satin woodwork trim, warm oak legs/coaster, wool felt desk pad, brushed metals,
 * porcelain glaze, supple leatherette, acoustic grille, natural cork, and bark).
 */
export function createPbrStudioSurfaceTextures(anisotropy: number): PbrStudioSurfaceTextures {
  // 1. Eggshell Architectural Plaster (512x512 tileable)
  const plasterSize = 512;
  const [plasterH, pHCtx] = createCanvas(plasterSize, plasterSize);
  const [plasterR, pRCtx] = createCanvas(plasterSize, plasterSize);
  const pHImg = pHCtx.createImageData(plasterSize, plasterSize);
  const pRImg = pRCtx.createImageData(plasterSize, plasterSize);
  for (let iy = 0; iy < plasterSize; iy++) {
    const v = iy / plasterSize;
    for (let ix = 0; ix < plasterSize; ix++) {
      const u = ix / plasterSize;
      const idx = (iy * plasterSize + ix) * 4;
      const broad = tileableValueNoise(u, v, 12, 12, 1);
      const roller = tileableValueNoise(u, v, 48, 48, 2);
      const grit = hash2D(ix, iy);
      const h = broad * 0.42 + roller * 0.42 + grit * 0.16;
      const hb = Math.round(h * 255);
      pHImg.data[idx] = hb;
      pHImg.data[idx + 1] = hb;
      pHImg.data[idx + 2] = hb;
      pHImg.data[idx + 3] = 255;

      const rb = Math.round(224 + broad * 20 + roller * 10);
      pRImg.data[idx] = rb;
      pRImg.data[idx + 1] = rb;
      pRImg.data[idx + 2] = rb;
      pRImg.data[idx + 3] = 255;
    }
  }
  pHCtx.putImageData(pHImg, 0, 0);
  pRCtx.putImageData(pRImg, 0, 0);
  const plasterNormCanvas = heightCanvasToNormalCanvas(plasterH, 0.72, true);

  // 2. Painted Satin Architectural Woodwork Trim (512x512)
  const [trimH, tHCtx] = createCanvas(512, 512);
  const [trimR, tRCtx] = createCanvas(512, 512);
  tHCtx.fillStyle = '#808080';
  tHCtx.fillRect(0, 0, 512, 512);
  tRCtx.fillStyle = '#A8A8A8';
  tRCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const brush = Math.sin(y * 0.25) * 4 + ((y * 13) % 7) - 3;
    const hv = 128 + Math.round(brush);
    tHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    tHCtx.fillRect(0, y, 512, 1);
    const rv = 166 + Math.round(brush * 1.6);
    tRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    tRCtx.fillRect(0, y, 512, 1);
  }
  const trimNormCanvas = heightCanvasToNormalCanvas(trimH, 0.9, true);

  // 3. Warm Honey-Taupe Oak (512x512 for desk legs, coaster, diffuser reeds)
  const [oakC, oCCtx] = createCanvas(512, 512);
  const [oakH, oHCtx] = createCanvas(512, 512);
  const [oakR, oRCtx] = createCanvas(512, 512);
  oCCtx.fillStyle = '#C49F89';
  oCCtx.fillRect(0, 0, 512, 512);
  oHCtx.fillStyle = '#848484';
  oHCtx.fillRect(0, 0, 512, 512);
  oRCtx.fillStyle = '#9E9E9E';
  oRCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const wave = Math.sin(y * 0.06) * 4 + Math.cos(y * 0.19) * 2;
    const tone = Math.round(wave * 1.4) + ((y * 11) % 9) - 4;
    oCCtx.fillStyle = `rgb(${196 + tone}, ${159 + tone}, ${137 + tone})`;
    oCCtx.fillRect(0, y, 512, 1);
    const hv = 128 + Math.round(wave * 2.4);
    oHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    oHCtx.fillRect(0, y, 512, 1);
    const rv = 150 + Math.round(wave * 2.2) + ((y * 7) % 10);
    oRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    oRCtx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 120; i++) {
    const sy = (i * 23) % 512;
    const sx = (i * 89) % 410;
    const len = 55 + ((i * 29) % 110);
    oCCtx.strokeStyle = i % 2 === 0 ? 'rgba(136, 102, 82, 0.24)' : 'rgba(222, 192, 172, 0.20)';
    oCCtx.lineWidth = 1.2;
    oCCtx.beginPath();
    oCCtx.moveTo(sx, sy);
    oCCtx.lineTo(sx + len, sy + ((i % 3) - 1) * 1.5);
    oCCtx.stroke();
    oHCtx.strokeStyle = 'rgba(100, 100, 100, 0.35)';
    oHCtx.beginPath();
    oHCtx.moveTo(sx, sy);
    oHCtx.lineTo(sx + len, sy);
    oHCtx.stroke();
  }
  const oakNormCanvas = heightCanvasToNormalCanvas(oakH, 2.1, true);

  // 4. Tactile Wool Felt Desk Mat (512x512 tileable)
  const feltSize = 512;
  const [feltC, fCCtx] = createCanvas(feltSize, feltSize);
  const [feltH, fHCtx] = createCanvas(feltSize, feltSize);
  const [feltR, fRCtx] = createCanvas(feltSize, feltSize);
  const fCImg = fCCtx.createImageData(feltSize, feltSize);
  const fHImg = fHCtx.createImageData(feltSize, feltSize);
  const fRImg = fRCtx.createImageData(feltSize, feltSize);
  for (let iy = 0; iy < feltSize; iy++) {
    const v = iy / feltSize;
    for (let ix = 0; ix < feltSize; ix++) {
      const u = ix / feltSize;
      const idx = (iy * feltSize + ix) * 4;
      const n1 = tileableValueNoise(u, v, 24, 24, 4);
      const n2 = tileableValueNoise(u, v, 96, 96, 7);
      const fleck = hash2D(ix, iy);
      const h = n1 * 0.35 + n2 * 0.35 + fleck * 0.30;
      const lum = (h - 0.5) * 20;
      fCImg.data[idx] = Math.max(0, Math.min(255, 245 + lum));
      fCImg.data[idx + 1] = Math.max(0, Math.min(255, 237 + lum));
      fCImg.data[idx + 2] = Math.max(0, Math.min(255, 228 + lum));
      fCImg.data[idx + 3] = 255;

      const hb = Math.round(h * 255);
      fHImg.data[idx] = hb;
      fHImg.data[idx + 1] = hb;
      fHImg.data[idx + 2] = hb;
      fHImg.data[idx + 3] = 255;

      const rb = Math.round(234 - h * 18);
      fRImg.data[idx] = rb;
      fRImg.data[idx + 1] = rb;
      fRImg.data[idx + 2] = rb;
      fRImg.data[idx + 3] = 255;
    }
  }
  fCCtx.putImageData(fCImg, 0, 0);
  fHCtx.putImageData(fHImg, 0, 0);
  fRCtx.putImageData(fRImg, 0, 0);
  // Crisp micro-felt hair strokes
  for (let s = 0; s < 1400; s++) {
    const sx = (s * 173) % feltSize;
    const sy = (s * 317) % feltSize;
    const ang = ((s * 59) % 360) * (Math.PI / 180);
    const len = 3 + (s % 5);
    fCCtx.strokeStyle = s % 3 === 0 ? 'rgba(205, 192, 180, 0.24)' : 'rgba(255, 252, 247, 0.28)';
    fCCtx.lineWidth = 0.8;
    fCCtx.beginPath();
    fCCtx.moveTo(sx, sy);
    fCCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    fCCtx.stroke();
  }
  const feltNormCanvas = heightCanvasToNormalCanvas(feltH, 1.8, true);

  // 5. Fine Directional Brushed Metal (512x512 tileable)
  const [metalH, mHCtx] = createCanvas(512, 512);
  const [metalR, mRCtx] = createCanvas(512, 512);
  for (let y = 0; y < 512; y++) {
    const fine = Math.sin(y * 1.7) * 8 + ((y * 37) % 19) - 9;
    const hv = Math.max(90, Math.min(165, 128 + Math.round(fine)));
    mHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    mHCtx.fillRect(0, y, 512, 1);

    const rv = Math.max(46, Math.min(92, 62 + Math.round(fine * 1.1)));
    mRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    mRCtx.fillRect(0, y, 512, 1);
  }
  const metalNormCanvas = heightCanvasToNormalCanvas(metalH, 0.65, true);

  // 6. Kiln-Fired Ceramic / Porcelain Glaze Micro-Undulation (512x512 tileable)
  const [cerH, cHCtx] = createCanvas(512, 512);
  const [cerR, cRCtx] = createCanvas(512, 512);
  const cHImg = cHCtx.createImageData(512, 512);
  const cRImg = cRCtx.createImageData(512, 512);
  for (let iy = 0; iy < 512; iy++) {
    const v = iy / 512;
    for (let ix = 0; ix < 512; ix++) {
      const u = ix / 512;
      const idx = (iy * 512 + ix) * 4;
      const wave = tileableValueNoise(u, v, 10, 10, 8);
      const speck = tileableValueNoise(u, v, 64, 64, 15);
      const hb = Math.round((wave * 0.72 + speck * 0.28) * 255);
      cHImg.data[idx] = hb;
      cHImg.data[idx + 1] = hb;
      cHImg.data[idx + 2] = hb;
      cHImg.data[idx + 3] = 255;

      const rb = Math.round(115 + wave * 34 + speck * 18);
      cRImg.data[idx] = rb;
      cRImg.data[idx + 1] = rb;
      cRImg.data[idx + 2] = rb;
      cRImg.data[idx + 3] = 255;
    }
  }
  cHCtx.putImageData(cHImg, 0, 0);
  cRCtx.putImageData(cRImg, 0, 0);
  const cerNormCanvas = heightCanvasToNormalCanvas(cerH, 0.42, true);

  // 7. Supple Fine Pebble Leatherette (512x512 tileable for headphones)
  const [leaH, lHCtx] = createCanvas(512, 512);
  const [leaR, lRCtx] = createCanvas(512, 512);
  const lHImg = lHCtx.createImageData(512, 512);
  const lRImg = lRCtx.createImageData(512, 512);
  for (let iy = 0; iy < 512; iy++) {
    const v = iy / 512;
    for (let ix = 0; ix < 512; ix++) {
      const u = ix / 512;
      const idx = (iy * 512 + ix) * 4;
      const cell = tileableValueNoise(u, v, 56, 56, 17);
      const micro = tileableValueNoise(u, v, 112, 112, 21);
      // Inverted rounded pebble dome feel
      const dome = Math.pow(cell, 0.75) * 0.72 + micro * 0.28;
      const hb = Math.round(dome * 255);
      lHImg.data[idx] = hb;
      lHImg.data[idx + 1] = hb;
      lHImg.data[idx + 2] = hb;
      lHImg.data[idx + 3] = 255;

      const rb = Math.round(188 - dome * 42);
      lRImg.data[idx] = rb;
      lRImg.data[idx + 1] = rb;
      lRImg.data[idx + 2] = rb;
      lRImg.data[idx + 3] = 255;
    }
  }
  lHCtx.putImageData(lHImg, 0, 0);
  lRCtx.putImageData(lRImg, 0, 0);
  const leaNormCanvas = heightCanvasToNormalCanvas(leaH, 1.5, true);

  // 8. Woven Acoustic Driver Mesh (256x256 tileable for headphone inner driver)
  const [acC, acCCtx] = createCanvas(256, 256);
  const [acH, acHCtx] = createCanvas(256, 256);
  acCCtx.fillStyle = '#654B50';
  acCCtx.fillRect(0, 0, 256, 256);
  acHCtx.fillStyle = '#4A4A4A';
  acHCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      const ox = (y / 8) % 2 === 0 ? 0 : 4;
      acCCtx.fillStyle = '#4B363B';
      acCCtx.beginPath();
      acCCtx.arc((x + ox) % 256, y, 2.2, 0, Math.PI * 2);
      acCCtx.fill();
      acHCtx.fillStyle = '#C8C8C8';
      acHCtx.beginPath();
      acHCtx.arc((x + ox) % 256, y, 2.5, 0, Math.PI * 2);
      acHCtx.fill();
    }
  }
  const acNormCanvas = heightCanvasToNormalCanvas(acH, 2.2, true);

  // 9. Natural Pressed Cork (256x256 for coaster inlay)
  const [corkC, ckCCtx] = createCanvas(256, 256);
  const [corkH, ckHCtx] = createCanvas(256, 256);
  const [corkR, ckRCtx] = createCanvas(256, 256);
  ckCCtx.fillStyle = '#C8A586';
  ckCCtx.fillRect(0, 0, 256, 256);
  ckHCtx.fillStyle = '#808080';
  ckHCtx.fillRect(0, 0, 256, 256);
  ckRCtx.fillStyle = '#DFDFDF';
  ckRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const cx = (i * 83) % 256;
    const cy = (i * 151) % 256;
    const rx = 2 + (i % 6);
    const ry = 1.5 + ((i * 3) % 4);
    const rot = ((i * 37) % 180) * (Math.PI / 180);
    const tone = ((i * 29) % 30) - 15;
    ckCCtx.fillStyle = `rgb(${198 + tone}, ${163 + tone}, ${132 + tone})`;
    ckCCtx.beginPath();
    ckCCtx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ckCCtx.fill();
    const hv = 100 + ((i * 19) % 85);
    ckHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    ckHCtx.beginPath();
    ckHCtx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ckHCtx.fill();
    const rv = 212 + ((i * 13) % 36);
    ckRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    ckRCtx.beginPath();
    ckRCtx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ckRCtx.fill();
  }
  const corkNormCanvas = heightCanvasToNormalCanvas(corkH, 2.4, true);

  // 10. Natural Woody Ficus Stem Bark (256x512 tileable)
  const [barkC, bkCCtx] = createCanvas(256, 512);
  const [barkH, bkHCtx] = createCanvas(256, 512);
  bkCCtx.fillStyle = '#6E5B4B';
  bkCCtx.fillRect(0, 0, 256, 512);
  bkHCtx.fillStyle = '#808080';
  bkHCtx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 2) {
    const shift = ((x * 19) % 18) - 9;
    bkCCtx.fillStyle = `rgb(${110 + shift}, ${91 + shift}, ${75 + shift})`;
    bkCCtx.fillRect(x, 0, 2, 512);
    const hv = 128 + shift * 2;
    bkHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    bkHCtx.fillRect(x, 0, 2, 512);
  }
  for (let i = 0; i < 160; i++) {
    const bx = (i * 47) % 256;
    const by = (i * 113) % 480;
    const len = 14 + (i % 24);
    bkCCtx.fillStyle = i % 3 === 0 ? 'rgba(155, 136, 118, 0.30)' : 'rgba(72, 58, 48, 0.34)';
    bkCCtx.fillRect(bx, by, 2, len);
    bkHCtx.fillStyle = i % 3 === 0 ? 'rgba(165, 165, 165, 0.4)' : 'rgba(84, 84, 84, 0.4)';
    bkHCtx.fillRect(bx, by, 2, len);
  }
  const barkNormCanvas = heightCanvasToNormalCanvas(barkH, 2.4, true);

  return {
    plasterNormalMap: finalizeTexture(plasterNormCanvas, { repeatX: 6, repeatY: 6, anisotropy }),
    plasterRoughnessMap: finalizeTexture(plasterR, { repeatX: 6, repeatY: 6, anisotropy }),
    paintedTrimNormalMap: finalizeTexture(trimNormCanvas, { repeatX: 4, repeatY: 4, anisotropy }),
    paintedTrimRoughnessMap: finalizeTexture(trimR, { repeatX: 4, repeatY: 4, anisotropy }),
    warmOakMap: finalizeTexture(oakC, { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 2, anisotropy }),
    warmOakNormalMap: finalizeTexture(oakNormCanvas, { repeatX: 1, repeatY: 2, anisotropy }),
    warmOakRoughnessMap: finalizeTexture(oakR, { repeatX: 1, repeatY: 2, anisotropy }),
    woolFeltMap: finalizeTexture(feltC, { colorSpace: THREE.SRGBColorSpace, repeatX: 4, repeatY: 2, anisotropy }),
    woolFeltNormalMap: finalizeTexture(feltNormCanvas, { repeatX: 4, repeatY: 2, anisotropy }),
    woolFeltRoughnessMap: finalizeTexture(feltR, { repeatX: 4, repeatY: 2, anisotropy }),
    brushedMetalNormalMap: finalizeTexture(metalNormCanvas, { repeatX: 2, repeatY: 2, anisotropy }),
    brushedMetalRoughnessMap: finalizeTexture(metalR, { repeatX: 2, repeatY: 2, anisotropy }),
    ceramicGlazeNormalMap: finalizeTexture(cerNormCanvas, { repeatX: 2, repeatY: 2, anisotropy }),
    ceramicGlazeRoughnessMap: finalizeTexture(cerR, { repeatX: 2, repeatY: 2, anisotropy }),
    leatheretteNormalMap: finalizeTexture(leaNormCanvas, { repeatX: 4, repeatY: 4, anisotropy }),
    leatheretteRoughnessMap: finalizeTexture(leaR, { repeatX: 4, repeatY: 4, anisotropy }),
    acousticMeshMap: finalizeTexture(acC, { colorSpace: THREE.SRGBColorSpace, repeatX: 3, repeatY: 3, anisotropy }),
    acousticMeshNormalMap: finalizeTexture(acNormCanvas, { repeatX: 3, repeatY: 3, anisotropy }),
    corkMap: finalizeTexture(corkC, { colorSpace: THREE.SRGBColorSpace, anisotropy }),
    corkNormalMap: finalizeTexture(corkNormCanvas, { anisotropy }),
    corkRoughnessMap: finalizeTexture(corkR, { anisotropy }),
    woodyBarkMap: finalizeTexture(barkC, { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 4, anisotropy }),
    woodyBarkNormalMap: finalizeTexture(barkNormCanvas, { repeatX: 1, repeatY: 4, anisotropy })
  };
}



