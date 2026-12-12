import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BlushDesktop } from './os/BlushDesktop';
import { CameraMode } from './scene/cameraBounds';
import { SelectedPropInfo, WorkspaceCanvas, WorkspaceHoverInfo } from './scene/WorkspaceCanvas';
import {
  AppId,
  DesktopBounds,
  DesktopWindow,
  closeWindow,
  focusWindow,
  minimizeWindow,
  moveWindow,
  openWindow,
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

export default function App() {
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [screenHostEl, setScreenHostEl] = useState<HTMLDivElement | null>(null);
  const [isFrontFacing, setIsFrontFacing] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<WorkspaceHoverInfo | null>(null);
  const [selectedProp, setSelectedProp] = useState<SelectedPropInfo | null>(null);
  const [rotateCommand, setRotateCommand] = useState<{ nonce: number; deltaRad: number } | null>(null);
  const [clearSelectionNonce, setClearSelectionNonce] = useState(0);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900
  }));

  const isMobile = viewport.width < 768;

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

  const handleOpenApp = useCallback((id: AppId) => {
    setWindows((prev) => openWindow(prev, id, DESKTOP_BOUNDS));
  }, []);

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

  const handleToggleDockApp = useCallback((id: AppId) => {
    setWindows((prev) => toggleDockApp(prev, id, DESKTOP_BOUNDS));
  }, []);

  const handleMoveApp = useCallback((id: AppId, x: number, y: number) => {
    setWindows((prev) => moveWindow(prev, id, x, y, DESKTOP_BOUNDS));
  }, []);

  const handleResizeApp = useCallback((id: AppId, width: number, height: number) => {
    setWindows((prev) => resizeWindow(prev, id, width, height, DESKTOP_BOUNDS));
  }, []);

  const handleCameraModeSelect = useCallback((mode: CameraMode) => {
    setHoverInfo(null);
    if (mode === 'focus') {
      setSelectedProp(null);
      setClearSelectionNonce((n) => n + 1);
    }
    setCameraMode(mode);
  }, []);

  const handleOpenNotesApp = useCallback(() => {
    setWindows((prev) => openWindow(prev, 'skills', DESKTOP_BOUNDS));
    setSelectedProp(null);
    setClearSelectionNonce((n) => n + 1);
    setCameraMode('focus');
  }, []);

  const handleRotateSelected = useCallback((deltaRad: number) => {
    setRotateCommand((prev) => ({ nonce: (prev?.nonce ?? 0) + 1, deltaRad }));
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedProp(null);
    setClearSelectionNonce((n) => n + 1);
  }, []);

  const desktopElement = (
    <BlushDesktop
      windows={windows}
      bounds={DESKTOP_BOUNDS}
      interactive={cameraMode === 'focus' && isFrontFacing}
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
        onSelectedPropChange={setSelectedProp}
        rotateCommand={rotateCommand}
        clearSelectionNonce={clearSelectionNonce}
      />

      {/* Portal BlushOS directly onto the 3D Monitor Screen */}
      {screenHostEl && createPortal(desktopElement, screenHostEl)}

      {/* Minimal Contextual Prop Rotation Control (only visible while a desk accessory is selected outside Focus mode) */}
      {selectedProp && selectedProp.rotatable && cameraMode !== 'focus' && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3A222A]/88 backdrop-blur-md text-[#FFF8FA] text-[12px] shadow-md border border-[#E8BFC8]/25">
          <span className="font-medium pr-1.5 border-r border-[#FFF8FA]/20 whitespace-nowrap">
            {selectedProp.label}
          </span>
          <button
            type="button"
            onClick={() => handleRotateSelected(-Math.PI / 8)}
            aria-label="Rotate left"
            title="Rotate left (Q)"
            className="px-2 py-0.5 rounded-md hover:bg-[#FFF8FA]/15 active:scale-95 transition cursor-pointer"
          >
            ↺
          </button>
          <button
            type="button"
            onClick={() => handleRotateSelected(Math.PI / 8)}
            aria-label="Rotate right"
            title="Rotate right (E)"
            className="px-2 py-0.5 rounded-md hover:bg-[#FFF8FA]/15 active:scale-95 transition cursor-pointer"
          >
            ↻
          </button>
          <button
            type="button"
            onClick={handleClearSelection}
            aria-label="Deselect"
            className="ml-0.5 px-1.5 py-0.5 rounded-md text-[#F4CBD6] hover:bg-[#FFF8FA]/15 transition cursor-pointer text-[11px]"
          >
            Done
          </button>
        </div>
      )}

      {/* Subtle Contextual Tooltip only when actively hovering an interactive 3D prop */}
      {hoverInfo && !isMobile && (
        <div
          className="fixed z-30 pointer-events-none px-2.5 py-1 rounded-lg bg-[#3A222A]/90 text-[#FFF8FA] text-[11px] font-medium shadow-sm whitespace-nowrap"
          style={{
            left: Math.min(viewport.width - 260, hoverInfo.x + 14),
            top: Math.max(12, hoverInfo.y - 30)
          }}
        >
          {hoverInfo.label}
        </div>
      )}
    </main>
  );
}
