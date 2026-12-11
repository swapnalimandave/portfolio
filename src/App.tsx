import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Monitor,
  Moon,
  Rotate3d,
  Smartphone
} from 'lucide-react';
import { BlushDesktop } from './os/BlushDesktop';
import { CameraMode } from './scene/cameraBounds';
import { WorkspaceCanvas, WorkspaceHoverInfo } from './scene/WorkspaceCanvas';
import {
  AppId,
  DesktopBounds,
  DesktopWindow,
  closeWindow,
  focusWindow,
  minimizeWindow,
  moveWindow,
  openWindow,
  reconcileWindowsToBounds,
  resizeWindow,
  toggleDockApp,
  toggleMaximizeWindow
} from './utils/windowManager';

const DESKTOP_BOUNDS: DesktopBounds = {
  width: 1040,
  height: 625,
  topBarHeight: 30,
  dockReservedHeight: 68
};

const NAV_CONTROLS: {
  mode: CameraMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { mode: 'sleep', label: 'Sleep', icon: Moon },
  { mode: 'desk', label: 'Desk View', icon: Monitor },
  { mode: 'focus', label: 'Focus Screen', icon: Compass },
  { mode: 'orbit', label: 'Orbit Room', icon: Rotate3d }
];

export default function App() {
  const [cameraMode, setCameraMode] = useState<CameraMode>('desk');
  const [screenHostEl, setScreenHostEl] = useState<HTMLDivElement | null>(null);
  const [isFrontFacing, setIsFrontFacing] = useState(true);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<WorkspaceHoverInfo | null>(null);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900
  }));

  const isMobile = viewport.width < 768;
  const [mobileScreenActive, setMobileScreenActive] = useState(false);

  // Computer starts permanently powered ON with About window open cleanly
  const [windows, setWindows] = useState<DesktopWindow[]>(() =>
    openWindow([], 'about', DESKTOP_BOUNDS)
  );

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const activeBounds: DesktopBounds =
    isMobile && mobileScreenActive
      ? {
          width: viewport.width,
          height: Math.max(460, viewport.height - 64),
          topBarHeight: 32,
          dockReservedHeight: 68
        }
      : DESKTOP_BOUNDS;

  useEffect(() => {
    setWindows((prev) => reconcileWindowsToBounds(prev, activeBounds));
  }, [activeBounds.width, activeBounds.height]);

  const handleOpenApp = useCallback(
    (id: AppId) => {
      setWindows((prev) => openWindow(prev, id, activeBounds));
    },
    [activeBounds]
  );

  const handleCloseApp = useCallback((id: AppId) => {
    setWindows((prev) => closeWindow(prev, id));
  }, []);

  const handleFocusApp = useCallback((id: AppId) => {
    setWindows((prev) => focusWindow(prev, id));
  }, []);

  const handleMinimizeApp = useCallback((id: AppId) => {
    setWindows((prev) => minimizeWindow(prev, id));
  }, []);

  const handleToggleMaximizeApp = useCallback((id: AppId) => {
    setWindows((prev) => toggleMaximizeWindow(prev, id));
  }, []);

  const handleToggleDockApp = useCallback(
    (id: AppId) => {
      setWindows((prev) => toggleDockApp(prev, id, activeBounds));
    },
    [activeBounds]
  );

  const handleMoveApp = useCallback(
    (id: AppId, x: number, y: number) => {
      setWindows((prev) => moveWindow(prev, id, x, y, activeBounds));
    },
    [activeBounds]
  );

  const handleResizeApp = useCallback(
    (id: AppId, width: number, height: number) => {
      setWindows((prev) => resizeWindow(prev, id, width, height, activeBounds));
    },
    [activeBounds]
  );

  const handleCameraModeSelect = useCallback(
    (mode: CameraMode) => {
      if (isMobile && mobileScreenActive) {
        setMobileScreenActive(false);
      }
      setHoverInfo(null);
      setCameraMode(mode);
    },
    [isMobile, mobileScreenActive]
  );

  const handleOpenNotesApp = useCallback(() => {
    setWindows((prev) => openWindow(prev, 'skills', activeBounds));
    setCameraMode('focus');
  }, [activeBounds]);

  const desktopElement = (
    <BlushDesktop
      windows={windows}
      bounds={activeBounds}
      interactive={mobileScreenActive ? true : isFrontFacing}
      cameraMode={cameraMode}
      onRequestCameraMode={handleCameraModeSelect}
      onOpenApp={handleOpenApp}
      onCloseApp={handleCloseApp}
      onFocusApp={handleFocusApp}
      onMinimizeApp={handleMinimizeApp}
      onToggleMaximizeApp={handleToggleMaximizeApp}
      onToggleDockApp={handleToggleDockApp}
      onMoveApp={handleMoveApp}
      onResizeApp={handleResizeApp}
    />
  );

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#EFE1E6]"
      data-camera-mode={cameraMode}
    >
      {/* 3D Blush Studio Workspace */}
      <WorkspaceCanvas
        cameraMode={cameraMode}
        windows={windows}
        onCameraModeChange={handleCameraModeSelect}
        onScreenHostReady={setScreenHostEl}
        onFrontFacingChange={setIsFrontFacing}
        onHoverObjectChange={setHoverInfo}
        onOpenNotesApp={handleOpenNotesApp}
        disableCss3D={isMobile && mobileScreenActive}
      />

      {/* Portal BlushOS directly onto the 3D Monitor Screen when not in mobile full-screen mode */}
      {screenHostEl && !(isMobile && mobileScreenActive) && createPortal(desktopElement, screenHostEl)}

      {/* Mobile Dedicated Computer Mode Overlay */}
      {isMobile && mobileScreenActive && (
        <div className="fixed inset-x-0 top-0 bottom-16 z-30 bg-[#FBF4F1]">
          {desktopElement}
        </div>
      )}

      {/* Subtle Contextual Tooltip only when actively hovering an interactive 3D prop */}
      {hoverInfo && !(isMobile && mobileScreenActive) && !isMobile && (
        <div
          className="fixed z-30 pointer-events-none px-2.5 py-1 rounded-lg bg-[#3A222A]/90 text-[#FFF8FA] text-[11px] font-medium shadow-sm whitespace-nowrap"
          style={{
            left: Math.min(viewport.width - 240, hoverInfo.x + 14),
            top: Math.max(12, hoverInfo.y - 30)
          }}
        >
          {hoverInfo.label}
        </div>
      )}

      {/* Unified Collapsible Bottom Navigation Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5 max-w-[95vw]">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setControlsCollapsed((v) => !v)}
            aria-label={controlsCollapsed ? 'Show camera controls' : 'Hide camera controls'}
            className="px-3 py-1 rounded-full bg-[#FFF9FB]/92 border border-[#E7CAD4] text-[11px] font-medium text-[#6B4854] hover:bg-[#FAF0F3] transition-colors inline-flex items-center gap-1 shadow-sm"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        )}

        {!controlsCollapsed && (
          <nav
            aria-label="Workspace camera navigation"
            className="px-2 py-1.5 rounded-2xl bg-[#FFF9FB]/94 border border-[#E7CAD4] shadow-[0_10px_28px_rgba(68,32,45,0.14)] flex items-center gap-1 overflow-x-auto max-w-[94vw]"
          >
            {NAV_CONTROLS.map((item) => {
              const Icon = item.icon;
              const isSelected = !(isMobile && mobileScreenActive) && cameraMode === item.mode;
              return (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() => handleCameraModeSelect(item.mode)}
                  aria-pressed={isSelected}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#3D262E] text-white'
                      : 'text-[#543741] hover:bg-[#F6E6EC]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {isMobile && (
              <>
                <div className="w-px h-6 bg-[#E6CCD5] mx-0.5 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setMobileScreenActive((v) => !v)}
                  aria-pressed={mobileScreenActive}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    mobileScreenActive
                      ? 'bg-[#A64F6C] text-white'
                      : 'bg-[#F6E4EA] text-[#4E2E38]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{mobileScreenActive ? '3D Room' : 'Use Computer'}</span>
                </button>
              </>
            )}
          </nav>
        )}
      </div>
    </main>
  );
}
