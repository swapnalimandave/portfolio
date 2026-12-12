import { PORTFOLIO_DATA } from '../data/portfolioData';
import { CameraMode } from './cameraBounds';
import { AppId, DesktopBounds, DesktopWindow, getTopVisibleWindowId } from '../utils/windowManager';

export interface MonitorScreenRenderInput {
  windows: DesktopWindow[];
  bounds: DesktopBounds;
  cameraMode: CameraMode;
  now: Date;
  wallpaperImage?: HTMLImageElement | null;
}

export const MONITOR_TEX_WIDTH = 3120;
export const MONITOR_TEX_HEIGHT = 1875;

const DOCK_APPS: {
  id: AppId | 'linkedin' | 'github';
  label: string;
  bg: string;
  fg: string;
  glyph: string;
}[] = [
  { id: 'about', label: 'About', bg: '#F6D7E2', fg: '#7C3E53', glyph: 'user' },
  { id: 'projects', label: 'Projects', bg: '#EEDAE5', fg: '#693B54', glyph: 'folder' },
  { id: 'skills', label: 'Skills', bg: '#F4DFD7', fg: '#7B4A3C', glyph: 'code' },
  { id: 'calculator', label: 'Calculator', bg: '#ECE0E6', fg: '#5B3A4B', glyph: 'calc' },
  { id: 'resume', label: 'Resume', bg: '#F7E3E7', fg: '#874354', glyph: 'doc' },
  { id: 'contact', label: 'Contact', bg: '#F1D9E2', fg: '#783D55', glyph: 'mail' },
  { id: 'linkedin', label: 'LinkedIn', bg: '#E8EFF8', fg: '#265A8E', glyph: 'in' },
  { id: 'github', label: 'GitHub', bg: '#EFE8EC', fg: '#35232A', glyph: 'gh' }
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number]
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 8
): number {
  const words = text.split(' ');
  let line = '';
  let curY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      linesDrawn += 1;
      line = words[i];
      if (linesDrawn >= maxLines) {
        return curY;
      }
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawAppGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: string,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = size * 0.36;

  switch (glyph) {
    case 'user': {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.35, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.92, r * 0.78, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
    case 'folder': {
      ctx.beginPath();
      ctx.roundRect(cx - r, cy - r * 0.65, r * 2, r * 1.45, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r * 0.2);
      ctx.lineTo(cx + r, cy - r * 0.2);
      ctx.stroke();
      break;
    }
    case 'code': {
      ctx.font = `700 ${Math.round(size * 0.46)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('</>', cx, cy + 0.5);
      break;
    }
    case 'calc': {
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.78, cy - r * 0.92, r * 1.56, r * 1.84, 2.5);
      ctx.stroke();
      ctx.fillRect(cx - r * 0.48, cy - r * 0.62, r * 0.96, r * 0.42);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          ctx.beginPath();
          ctx.arc(
            cx - r * 0.38 + col * r * 0.38,
            cy + r * 0.14 + row * r * 0.38,
            1.1,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      break;
    }
    case 'doc': {
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.75, cy - r * 0.9, r * 1.5, r * 1.8, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.4, cy - r * 0.3);
      ctx.lineTo(cx + r * 0.4, cy - r * 0.3);
      ctx.moveTo(cx - r * 0.4, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.4, cy + r * 0.1);
      ctx.moveTo(cx - r * 0.4, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.15, cy + r * 0.5);
      ctx.stroke();
      break;
    }
    case 'mail': {
      ctx.beginPath();
      ctx.roundRect(cx - r, cy - r * 0.68, r * 2, r * 1.36, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy - r * 0.52);
      ctx.lineTo(cx, cy + r * 0.12);
      ctx.lineTo(cx + r * 0.9, cy - r * 0.52);
      ctx.stroke();
      break;
    }
    case 'in': {
      ctx.font = `700 ${Math.round(size * 0.48)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('in', cx, cy + 0.5);
      break;
    }
    case 'gh': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = `700 ${Math.round(size * 0.34)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('git', cx, cy + 0.5);
      break;
    }
  }
  ctx.restore();
}

function drawWindowBody(
  ctx: CanvasRenderingContext2D,
  win: DesktopWindow,
  bodyX: number,
  bodyY: number,
  bodyW: number,
  bodyH: number
) {
  ctx.save();
  drawRoundedRect(ctx, bodyX, bodyY, bodyW, bodyH, [0, 0, 16, 16]);
  ctx.clip();

  ctx.fillStyle = '#FFFCFD';
  ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

  const { profile, education, entranceScores, hackathons, projects, skills, contact, resume } =
    PORTFOLIO_DATA;

  if (win.id === 'about') {
    const pad = 24;
    const x = bodyX + pad;
    let y = bodyY + pad;

    // Avatar badge
    drawRoundedRect(ctx, x, y, 64, 64, 16);
    ctx.fillStyle = '#F4D5DF';
    ctx.fill();
    ctx.strokeStyle = '#E6B8C7';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#6F3B4D';
    ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(profile.initials, x + 32, y + 33);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#2E1B21';
    ctx.font = '600 30px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(profile.name, x + 80, y + 26);

    ctx.fillStyle = '#8B4D61';
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(profile.role, x + 80, y + 46);

    ctx.fillStyle = '#5D3D48';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${profile.institution} · ${profile.location}`, x + 80, y + 63);

    y += 84;
    ctx.strokeStyle = '#EED9E0';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(bodyX + bodyW - pad, y);
    ctx.stroke();

    y += 26;
    ctx.fillStyle = '#4B2E38';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Introduction', x, y);

    y += 22;
    ctx.fillStyle = '#573B44';
    ctx.font = '400 13.5px "Plus Jakarta Sans", sans-serif';
    const contentW = bodyW - pad * 2;
    for (const para of profile.bio) {
      y = drawWrappedText(ctx, para, x, y, contentW, 20, 4) + 8;
    }

    ctx.fillStyle = '#7C5A65';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Languages: ${profile.languages.join(' · ')}   ·   ${profile.availability}`,
      x,
      y + 4
    );

    y += 26;
    ctx.strokeStyle = '#F2E2E7';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(bodyX + bodyW - pad, y);
    ctx.stroke();

    y += 24;
    ctx.fillStyle = '#4B2E38';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Education', x, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#84626D';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      entranceScores.map((s) => `${s.label}: ${s.value}`).join(' · '),
      bodyX + bodyW - pad,
      y
    );
    ctx.textAlign = 'left';

    y += 22;
    education.slice(0, 2).forEach((edu) => {
      ctx.fillStyle = '#3A2229';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(edu.degree, x, y);
      ctx.fillStyle = '#8B4D61';
      ctx.textAlign = 'right';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${edu.period} · ${edu.score}`, bodyX + bodyW - pad, y);
      ctx.textAlign = 'left';
      y += 16;
      ctx.fillStyle = '#70505A';
      ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(edu.institution, x, y);
      y += 20;
    });

    if (y + 30 < bodyY + bodyH) {
      ctx.fillStyle = '#4B2E38';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `Hackathons: ${hackathons
          .slice(0, 2)
          .map((h) => `${h.event} (${h.outcome})`)
          .join(' · ')}`,
        x,
        y + 12
      );
    }
  } else if (win.id === 'projects') {
    const sideW = Math.min(208, bodyW * 0.3);
    ctx.fillStyle = '#FCF7F8';
    ctx.fillRect(bodyX, bodyY, sideW, bodyH);
    ctx.strokeStyle = '#EFE1E6';
    ctx.beginPath();
    ctx.moveTo(bodyX + sideW, bodyY);
    ctx.lineTo(bodyX + sideW, bodyY + bodyH);
    ctx.stroke();

    ctx.fillStyle = '#8A6672';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`GitHub Repositories (${projects.length})`, bodyX + 18, bodyY + 28);

    projects.forEach((p, idx) => {
      const py = bodyY + 42 + idx * 50;
      if (idx === 0) {
        drawRoundedRect(ctx, bodyX + 12, py, sideW - 24, 42, 8);
        ctx.fillStyle = '#F3D4DF';
        ctx.fill();
      }
      ctx.fillStyle = idx === 0 ? '#351D25' : '#573B44';
      ctx.font = `${idx === 0 ? '600' : '500'} 12px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(p.name, bodyX + 22, py + 17);
      ctx.fillStyle = '#6B4B56';
      ctx.font = '400 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(p.technologies.slice(0, 2).join(' · '), bodyX + 22, py + 33);
    });

    const active = projects[0];
    const mainX = bodyX + sideW + 22;
    const mainW = bodyW - sideW - 44;
    let y = bodyY + 34;
    ctx.fillStyle = '#2E1B21';
    ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(active.name, mainX, y);
    y += 18;
    ctx.fillStyle = '#884F62';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(active.tagline, mainX, y);
    y += 18;

    drawRoundedRect(ctx, mainX, y, mainW, 136, 12);
    ctx.fillStyle = '#F8EDF1';
    ctx.fill();
    ctx.strokeStyle = '#EAD6DD';
    ctx.stroke();
    ctx.fillStyle = '#6E4855';
    ctx.font = '600 15px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(active.name, mainX + 18, y + 66);
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(active.technologies.join(' · '), mainX + 18, y + 90);

    y += 160;
    ctx.fillStyle = '#573B44';
    ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
    drawWrappedText(ctx, active.description, mainX, y, mainW, 19, 5);
  } else if (win.id === 'skills') {
    const pad = 24;
    const x = bodyX + pad;
    let y = bodyY + pad + 18;
    ctx.fillStyle = '#2E1B21';
    ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Skills & Technical Foundation', x, y);
    y += 20;
    ctx.fillStyle = '#785963';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      'Verified languages, frameworks, core computer science topics, and engineering tools.',
      x,
      y
    );
    y += 20;

    const colW = (bodyW - pad * 2 - 16) / 2;
    skills.slice(0, 4).forEach((group, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const gx = x + col * (colW + 16);
      const gy = y + row * 124;
      drawRoundedRect(ctx, gx, gy, colW, 112, 12);
      ctx.fillStyle = '#FDF8F9';
      ctx.fill();
      ctx.strokeStyle = '#EFE0E5';
      ctx.stroke();

      ctx.fillStyle = '#8A4A5E';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(group.category, gx + 14, gy + 24);

      ctx.fillStyle = '#432B33';
      ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
      group.items.slice(0, 3).forEach((item, ii) => {
        ctx.fillText(`•  ${item}`, gx + 14, gy + 48 + ii * 20);
      });
    });
  } else if (win.id === 'calculator') {
    ctx.fillStyle = '#FDF8FA';
    ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

    const pad = 16;
    drawRoundedRect(ctx, bodyX + pad, bodyY + pad, bodyW - pad * 2, 74, 14);
    ctx.fillStyle = '#FFFDFD';
    ctx.fill();
    ctx.strokeStyle = '#EFE0E5';
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#96737F';
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillText('Ready', bodyX + bodyW - pad - 14, bodyY + pad + 24);
    ctx.fillStyle = '#2E1B21';
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText('0', bodyX + bodyW - pad - 14, bodyY + pad + 58);
    ctx.textAlign = 'left';

    const keys = [
      ['AC', '±', '%', '÷'],
      ['7', '8', '9', '×'],
      ['4', '5', '6', '−'],
      ['1', '2', '3', '+'],
      ['0', '.', '⌫', '=']
    ];
    const gridY = bodyY + pad + 88;
    const cellW = (bodyW - pad * 2 - 24) / 4;
    const cellH = Math.min(44, (bodyH - pad * 2 - 96) / 5);
    keys.forEach((row, rIdx) => {
      row.forEach((label, cIdx) => {
        const kx = bodyX + pad + cIdx * (cellW + 8);
        const ky = gridY + rIdx * (cellH + 8);
        drawRoundedRect(ctx, kx, ky, cellW, cellH, 11);
        if (label === '=') {
          ctx.fillStyle = '#B35D78';
        } else if (cIdx === 3) {
          ctx.fillStyle = '#E9B9C9';
        } else if (rIdx === 0 || label === '⌫') {
          ctx.fillStyle = '#F6E4EA';
        } else {
          ctx.fillStyle = '#FFFFFF';
        }
        ctx.fill();
        if (ctx.fillStyle === '#ffffff') {
          ctx.strokeStyle = '#EEDCE2';
          ctx.stroke();
        }

        ctx.fillStyle = label === '=' ? '#FFFFFF' : '#3B262D';
        ctx.font = '600 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, kx + cellW / 2, ky + cellH / 2 + 1);
      });
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else if (win.id === 'resume') {
    const pad = 24;
    const x = bodyX + pad;
    let y = bodyY + pad;
    drawRoundedRect(ctx, x, y, bodyW - pad * 2, 72, 12);
    ctx.fillStyle = '#FDF7F9';
    ctx.fill();
    ctx.strokeStyle = '#EAD4DC';
    ctx.stroke();

    ctx.fillStyle = '#3A2229';
    ctx.font = '600 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Resume PDF Integration Ready', x + 16, y + 26);
    ctx.fillStyle = '#6D4E58';
    ctx.font = '400 11.5px "Plus Jakarta Sans", sans-serif';
    drawWrappedText(ctx, resume.statusMessage, x + 16, y + 46, bodyW - pad * 2 - 32, 15, 2);

    y += 90;
    drawRoundedRect(ctx, x, y, bodyW - pad * 2, bodyH - 122, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#EFE0E5';
    ctx.stroke();

    ctx.fillStyle = '#2E1B21';
    ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(profile.name, x + 20, y + 34);
    ctx.fillStyle = '#7D5763';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${profile.role} · ${profile.institution}`, x + 20, y + 54);
  } else if (win.id === 'contact') {
    const pad = 24;
    const x = bodyX + pad;
    let y = bodyY + pad + 18;
    ctx.fillStyle = '#2E1B21';
    ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(`Connect with ${profile.name}`, x, y);
    y += 20;
    ctx.fillStyle = '#785963';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(profile.availability, x, y);
    y += 22;

    const rows = [
      { label: 'Personal Email', value: contact.personalEmail },
      { label: 'College Email', value: contact.collegeEmail },
      { label: 'Phone', value: contact.phone },
      { label: 'Location', value: contact.location }
    ];
    rows.forEach((row) => {
      drawRoundedRect(ctx, x, y, bodyW - pad * 2, 52, 12);
      ctx.fillStyle = '#FDF8F9';
      ctx.fill();
      ctx.strokeStyle = '#EFE0E5';
      ctx.stroke();

      ctx.fillStyle = '#83626D';
      ctx.font = '400 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row.label, x + 16, y + 20);
      ctx.fillStyle = '#3A2229';
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row.value, x + 16, y + 38);
      y += 62;
    });
  }

  ctx.restore();
}

/**
 * Renders the exact BlushOS desktop state (wallpaper, menu bar, icons, open
 * windows in z-order, and dock) at 2x Retina fidelity so WebGL monitor views
 * match the interactive CSS3D view identically across every camera angle.
 */
export function renderBlushScreenToCanvas(
  canvas: HTMLCanvasElement,
  input: MonitorScreenRenderInput
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const logicalW = input.bounds.width;
  const logicalH = input.bounds.height;
  const scaleX = canvas.width / logicalW;
  const scaleY = canvas.height / logicalH;

  ctx.save();
  ctx.scale(scaleX, scaleY);

  // 1. Base blush gradient + silk wallpaper image (exact object-cover fit)
  const bgGrad = ctx.createLinearGradient(0, 0, logicalW, logicalH);
  bgGrad.addColorStop(0, '#FBF4F1');
  bgGrad.addColorStop(0.5, '#F7DFE7');
  bgGrad.addColorStop(1, '#EFC4D3');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, logicalW, logicalH);

  const img = input.wallpaperImage;
  if (img && img.complete && img.naturalWidth > 0) {
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const dstAspect = logicalW / logicalH;
    let drawW = logicalW;
    let drawH = logicalH;
    let drawX = 0;
    let drawY = 0;
    if (imgAspect > dstAspect) {
      drawH = logicalH;
      drawW = logicalH * imgAspect;
      drawX = (logicalW - drawW) * 0.5;
    } else {
      drawW = logicalW;
      drawH = logicalW / imgAspect;
      drawY = (logicalH - drawH) * 0.5;
    }
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  // Top luminance scrim
  const topScrim = ctx.createLinearGradient(0, 0, 0, 64);
  topScrim.addColorStop(0, 'rgba(255, 255, 255, 0.40)');
  topScrim.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, logicalW, 64);

  // 2. Top Menu Bar
  const topWindowId = getTopVisibleWindowId(input.windows);
  const activeWindow = input.windows.find((w) => w.id === topWindowId);
  const barH = input.bounds.topBarHeight;

  ctx.fillStyle = 'rgba(255, 249, 251, 0.90)';
  ctx.fillRect(0, 0, logicalW, barH);
  ctx.fillStyle = '#EBD2DB';
  ctx.fillRect(0, barH - 1, logicalW, 1);

  // Left brand + active title
  ctx.fillStyle = '#B45E79';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('✦', 14, 19);
  ctx.fillStyle = '#432932';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BlushOS', 29, 19);
  ctx.fillStyle = '#C8A1AE';
  ctx.fillText('|', 88, 19);
  ctx.fillStyle = '#5D3D48';
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(activeWindow ? activeWindow.title : 'Swapnali Mandave · Finder', 102, 19);

  // Right controls & live date/time
  const formattedDate = input.now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  const formattedTime = input.now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  });
  const clockLabel = `${formattedDate} · ${formattedTime}`;
  ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
  const clockW = ctx.measureText(clockLabel).width;

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4B2E38';
  ctx.fillText(clockLabel, logicalW - 14, 19);

  const batteryRight = logicalW - 14 - clockW - 14;
  ctx.fillStyle = '#5B3C46';
  ctx.fillText('98%', batteryRight, 19);
  ctx.textAlign = 'left';

  // Zoom Screen / Desk View pill button matching BlushDesktop
  const pillW = 92;
  const pillX = batteryRight - 58 - pillW;
  drawRoundedRect(ctx, pillX, 5, pillW, 20, 6);
  ctx.fillStyle = '#F7E6EC';
  ctx.fill();
  ctx.fillStyle = '#6A3D4C';
  ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(input.cameraMode === 'focus' ? 'Desk View' : 'Zoom Screen', pillX + pillW / 2, 19);
  ctx.textAlign = 'left';

  // 3. Desktop Icons Grid (2 columns x 4 rows)
  DOCK_APPS.forEach((app, idx) => {
    const col = Math.floor(idx / 4);
    const row = idx % 4;
    const cellX = 14 + col * 84;
    const cellY = barH + 14 + row * 80;

    const iconX = cellX + 16;
    const iconY = cellY + 6;
    ctx.save();
    ctx.shadowColor = 'rgba(74, 36, 50, 0.12)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    drawRoundedRect(ctx, iconX, iconY, 44, 44, 12);
    ctx.fillStyle = app.bg;
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, iconX, iconY, 44, 44, 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawAppGlyph(ctx, app.glyph, iconX + 22, iconY + 22, 22, app.fg);

    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(app.label).width;
    const badgeW = textW + 12;
    const badgeX = cellX + 38 - badgeW / 2;
    const badgeY = iconY + 50;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, 17, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();

    ctx.fillStyle = '#362027';
    ctx.textAlign = 'center';
    ctx.fillText(app.label, cellX + 38, badgeY + 12);
    ctx.textAlign = 'left';
  });

  // 4. Open / Visible Application Windows sorted by zIndex
  const visibleWindows = input.windows
    .filter((w) => !w.isMinimized)
    .slice()
    .sort((a, b) => a.zIndex - b.zIndex);

  visibleWindows.forEach((win) => {
    const isActive = win.id === topWindowId;
    const wx = win.isMaximized ? 8 : win.x;
    const wy = win.isMaximized ? barH + 4 : win.y;
    const ww = win.isMaximized ? logicalW - 16 : win.width;
    const wh = win.isMaximized
      ? logicalH - barH - input.bounds.dockReservedHeight - 8
      : win.height;

    ctx.save();
    ctx.shadowColor = isActive ? 'rgba(68, 32, 45, 0.22)' : 'rgba(68, 32, 45, 0.12)';
    ctx.shadowBlur = isActive ? 28 : 16;
    ctx.shadowOffsetY = isActive ? 12 : 6;
    drawRoundedRect(ctx, wx, wy, ww, wh, 16);
    ctx.fillStyle = isActive ? '#FFFCFD' : '#FCF7F9';
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, wx, wy, ww, wh, 16);
    ctx.strokeStyle = isActive ? '#D9AEB9' : '#E8CFD7';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Window Title Bar
    const titleH = 36;
    drawRoundedRect(ctx, wx, wy, ww, titleH, [16, 16, 0, 0]);
    ctx.fillStyle = isActive ? '#F8EAEF' : '#FBF3F5';
    ctx.fill();
    ctx.fillStyle = isActive ? '#EBD2DA' : '#F0DFE4';
    ctx.fillRect(wx, wy + titleH - 1, ww, 1);

    // Traffic lights
    const dots = [
      { fill: '#FF5F56', stroke: '#E0443E' },
      { fill: '#FFBD2E', stroke: '#DEA123' },
      { fill: '#27C93F', stroke: '#1AAB29' }
    ];
    dots.forEach((d, di) => {
      ctx.beginPath();
      ctx.arc(wx + 20 + di * 22, wy + titleH / 2, 6.8, 0, Math.PI * 2);
      ctx.fillStyle = d.fill;
      ctx.fill();
      ctx.strokeStyle = d.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    ctx.fillStyle = '#4B2E38';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(win.title, wx + ww / 2, wy + 22);
    ctx.textAlign = 'left';

    drawWindowBody(ctx, win, wx, wy + titleH, ww, wh - titleH);
  });

  // 5. Bottom Blush Dock
  const dockW = 20 + 6 * 48 + 5 * 6 + 13 + 2 * 48 + 6;
  const dockH = 60;
  const dockX = (logicalW - dockW) / 2;
  const dockY = logicalH - dockH - 10;

  ctx.save();
  ctx.shadowColor = 'rgba(74, 36, 50, 0.16)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, dockX, dockY, dockW, dockH, 16);
  ctx.fillStyle = 'rgba(255, 248, 250, 0.92)';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, dockX, dockY, dockW, dockH, 16);
  ctx.strokeStyle = '#E7CBD5';
  ctx.lineWidth = 1;
  ctx.stroke();

  let curX = dockX + 10;
  DOCK_APPS.forEach((app, idx) => {
    if (idx === 6) {
      ctx.fillStyle = '#E5C9D3';
      ctx.fillRect(curX + 2, dockY + 16, 1, 28);
      curX += 11;
    }

    const isFocused = topWindowId === app.id;
    const isOpen = input.windows.some((w) => w.id === app.id);

    if (isFocused) {
      drawRoundedRect(ctx, curX, dockY + 6, 48, 48, 12);
      ctx.fillStyle = '#F5DCE5';
      ctx.fill();
    }

    drawRoundedRect(ctx, curX + 6, dockY + 12, 36, 36, 12);
    ctx.fillStyle = app.bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    drawAppGlyph(ctx, app.glyph, curX + 24, dockY + 30, 19, app.fg);

    if (isOpen) {
      ctx.beginPath();
      ctx.arc(curX + 24, dockY + 54, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#A84D6B';
      ctx.fill();
    }

    curX += 54;
  });

  ctx.restore();
}
