export type AppId = 'about' | 'projects' | 'skills' | 'calculator' | 'resume' | 'contact';

export interface DesktopWindow {
  id: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
}

export interface DesktopBounds {
  width: number;
  height: number;
  topBarHeight: number;
  dockReservedHeight: number;
}

export const DEFAULT_WINDOW_SPECS: Record<
  AppId,
  { title: string; width: number; height: number; minWidth: number; minHeight: number; offsetX: number; offsetY: number }
> = {
  about: { title: 'About — Swapnali Mandave', width: 640, height: 460, minWidth: 280, minHeight: 280, offsetX: 214, offsetY: 50 },
  projects: { title: 'Projects — Featured Work', width: 740, height: 485, minWidth: 300, minHeight: 320, offsetX: 204, offsetY: 44 },
  skills: { title: 'Skills & Technical Stack', width: 610, height: 445, minWidth: 280, minHeight: 280, offsetX: 230, offsetY: 64 },
  calculator: { title: 'Calculator', width: 300, height: 420, minWidth: 260, minHeight: 370, offsetX: 690, offsetY: 82 },
  resume: { title: 'Resume — Swapnali Mandave', width: 640, height: 470, minWidth: 280, minHeight: 300, offsetX: 224, offsetY: 56 },
  contact: { title: 'Contact & Links', width: 560, height: 430, minWidth: 280, minHeight: 280, offsetX: 256, offsetY: 78 }
};

function getNextZIndex(windows: DesktopWindow[]): number {
  if (windows.length === 0) return 10;
  return Math.max(...windows.map((w) => w.zIndex)) + 1;
}

export function clampWindowPosition(
  win: Pick<DesktopWindow, 'x' | 'y' | 'width' | 'height'>,
  bounds: DesktopBounds
): { x: number; y: number } {
  const effectiveW = Math.min(win.width, bounds.width);
  const maxX = bounds.width < 520 ? Math.max(8, bounds.width - effectiveW - 8) : Math.max(0, bounds.width - effectiveW + Math.min(effectiveW * 0.4, 140));
  const minX = bounds.width < 520 ? 8 : -Math.min(effectiveW * 0.4, 140);
  const minY = bounds.topBarHeight + 4;
  const maxY = Math.max(minY, bounds.height - bounds.dockReservedHeight - 42);

  return {
    x: Math.round(Math.min(maxX, Math.max(minX, win.x))),
    y: Math.round(Math.min(maxY, Math.max(minY, win.y)))
  };
}

export function openWindow(
  windows: DesktopWindow[],
  id: AppId,
  bounds: DesktopBounds
): DesktopWindow[] {
  const existing = windows.find((w) => w.id === id);
  const nextZ = getNextZIndex(windows);

  if (existing) {
    return windows.map((w) =>
      w.id === id ? { ...w, isMinimized: false, zIndex: nextZ } : w
    );
  }

  const spec = DEFAULT_WINDOW_SPECS[id];
  const cascade = (windows.length % 5) * 20;
  const maxAvailW = Math.max(260, bounds.width - 16);
  const maxAvailH = Math.max(260, bounds.height - bounds.topBarHeight - bounds.dockReservedHeight - 14);
  const width = Math.min(spec.width, maxAvailW);
  const height = Math.min(spec.height, maxAvailH);
  const desiredX = bounds.width < 520 ? 8 : Math.min(spec.offsetX + cascade, Math.max(12, bounds.width - width - 16));
  const pos = clampWindowPosition(
    {
      x: desiredX,
      y: Math.min(spec.offsetY + cascade, Math.max(bounds.topBarHeight + 8, bounds.height - bounds.dockReservedHeight - height - 8)),
      width,
      height
    },
    bounds
  );

  const nextWindow: DesktopWindow = {
    id,
    title: spec.title,
    x: pos.x,
    y: pos.y,
    width,
    height,
    minWidth: Math.min(spec.minWidth, maxAvailW),
    minHeight: Math.min(spec.minHeight, maxAvailH),
    zIndex: nextZ,
    isMinimized: false,
    isMaximized: false
  };

  return [...windows, nextWindow];
}

export function reconcileWindowsToBounds(
  windows: DesktopWindow[],
  bounds: DesktopBounds
): DesktopWindow[] {
  const maxAvailW = Math.max(260, bounds.width - 16);
  const maxAvailH = Math.max(260, bounds.height - bounds.topBarHeight - bounds.dockReservedHeight - 12);
  return windows.map((w) => {
    const width = Math.min(w.width, maxAvailW);
    const height = Math.min(w.height, maxAvailH);
    const pos = clampWindowPosition({ x: w.x, y: w.y, width, height }, bounds);
    return {
      ...w,
      width,
      height,
      minWidth: Math.min(w.minWidth, maxAvailW),
      minHeight: Math.min(w.minHeight, maxAvailH),
      x: bounds.width < 520 ? Math.max(8, Math.min(pos.x, bounds.width - width - 8)) : pos.x,
      y: pos.y
    };
  });
}

export function closeWindow(windows: DesktopWindow[], id: AppId): DesktopWindow[] {
  return windows.filter((w) => w.id !== id);
}

export function focusWindow(windows: DesktopWindow[], id: AppId): DesktopWindow[] {
  const target = windows.find((w) => w.id === id);
  if (!target) return windows;
  const maxZ = Math.max(...windows.map((w) => w.zIndex));
  if (target.zIndex === maxZ && !target.isMinimized) return windows;
  return windows.map((w) =>
    w.id === id ? { ...w, isMinimized: false, zIndex: maxZ + 1 } : w
  );
}

export function minimizeWindow(windows: DesktopWindow[], id: AppId): DesktopWindow[] {
  return windows.map((w) => (w.id === id ? { ...w, isMinimized: true } : w));
}

export function toggleDockApp(
  windows: DesktopWindow[],
  id: AppId,
  bounds: DesktopBounds
): DesktopWindow[] {
  const existing = windows.find((w) => w.id === id);
  if (!existing) {
    return openWindow(windows, id, bounds);
  }
  const activeTop = getTopVisibleWindowId(windows);
  if (existing.isMinimized || activeTop !== id) {
    return focusWindow(windows, id);
  }
  return minimizeWindow(windows, id);
}

export function toggleMaximizeWindow(windows: DesktopWindow[], id: AppId): DesktopWindow[] {
  const nextZ = getNextZIndex(windows);
  return windows.map((w) =>
    w.id === id ? { ...w, isMaximized: !w.isMaximized, isMinimized: false, zIndex: nextZ } : w
  );
}

export function moveWindow(
  windows: DesktopWindow[],
  id: AppId,
  x: number,
  y: number,
  bounds: DesktopBounds
): DesktopWindow[] {
  return windows.map((w) => {
    if (w.id !== id || w.isMaximized) return w;
    const clamped = clampWindowPosition({ x, y, width: w.width, height: w.height }, bounds);
    return { ...w, x: clamped.x, y: clamped.y };
  });
}

export function resizeWindow(
  windows: DesktopWindow[],
  id: AppId,
  width: number,
  height: number,
  bounds: DesktopBounds
): DesktopWindow[] {
  return windows.map((w) => {
    if (w.id !== id || w.isMaximized) return w;
    const maxWidth = Math.max(w.minWidth, bounds.width - w.x - 8);
    const maxHeight = Math.max(w.minHeight, bounds.height - bounds.dockReservedHeight - w.y - 6);
    const nextW = Math.round(Math.min(maxWidth, Math.max(w.minWidth, width)));
    const nextH = Math.round(Math.min(maxHeight, Math.max(w.minHeight, height)));
    return { ...w, width: nextW, height: nextH };
  });
}

export function getTopVisibleWindowId(windows: DesktopWindow[]): AppId | null {
  const visible = windows.filter((w) => !w.isMinimized);
  if (visible.length === 0) return null;
  visible.sort((a, b) => b.zIndex - a.zIndex);
  return visible[0].id;
}
