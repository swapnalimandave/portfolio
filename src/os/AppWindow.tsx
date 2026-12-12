import React, { useRef } from 'react';
import { DesktopBounds, DesktopWindow } from '../utils/windowManager';

interface AppWindowProps {
  win: DesktopWindow;
  isActive: boolean;
  bounds: DesktopBounds;
  desktopRef: React.RefObject<HTMLDivElement | null>;
  onFocus: (id: DesktopWindow['id']) => void;
  onClose: (id: DesktopWindow['id']) => void;
  onMinimize: (id: DesktopWindow['id']) => void;
  onToggleMaximize: (id: DesktopWindow['id']) => void;
  onMove: (id: DesktopWindow['id'], x: number, y: number) => void;
  onResize: (id: DesktopWindow['id'], width: number, height: number) => void;
  children: React.ReactNode;
}

export const AppWindow: React.FC<AppWindowProps> = ({
  win,
  isActive,
  bounds,
  desktopRef,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  onResize,
  children
}) => {
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    scaleX: number;
    scaleY: number;
  } | null>(null);

  const resizeStateRef = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
    scaleX: number;
    scaleY: number;
  } | null>(null);

  if (win.isMinimized) return null;

  const getScale = () => {
    const rect = desktopRef.current?.getBoundingClientRect();
    const scaleX = rect && rect.width > 0 ? rect.width / bounds.width : 1;
    const scaleY = rect && rect.height > 0 ? rect.height / bounds.height : 1;
    return { scaleX, scaleY };
  };

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    onFocus(win.id);
    if (win.isMaximized) return;

    const { scaleX, scaleY } = getScale();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      scaleX,
      scaleY
    };

    const handleMove = (ev: PointerEvent) => {
      if (!dragStateRef.current) return;
      const dx = (ev.clientX - dragStateRef.current.startX) / dragStateRef.current.scaleX;
      const dy = (ev.clientY - dragStateRef.current.startY) / dragStateRef.current.scaleY;
      onMove(win.id, dragStateRef.current.origX + dx, dragStateRef.current.origY + dy);
    };

    const handleUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onFocus(win.id);
    if (win.isMaximized) return;

    const { scaleX, scaleY } = getScale();
    resizeStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
      scaleX,
      scaleY
    };

    const handleMove = (ev: PointerEvent) => {
      if (!resizeStateRef.current) return;
      const dx = (ev.clientX - resizeStateRef.current.startX) / resizeStateRef.current.scaleX;
      const dy = (ev.clientY - resizeStateRef.current.startY) / resizeStateRef.current.scaleY;
      onResize(
        win.id,
        resizeStateRef.current.origW + dx,
        resizeStateRef.current.origH + dy
      );
    };

    const handleUp = () => {
      resizeStateRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const style: React.CSSProperties = win.isMaximized
    ? {
        left: 8,
        top: bounds.topBarHeight + 4,
        width: bounds.width - 16,
        height: bounds.height - bounds.topBarHeight - bounds.dockReservedHeight - 8,
        zIndex: win.zIndex
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex
      };

  return (
    <section
      aria-label={win.title}
      data-testid={`window-${win.id}`}
      style={style}
      onPointerDown={(e) => {
        e.stopPropagation();
        onFocus(win.id);
      }}
      onWheel={(e) => e.stopPropagation()}
      className={`absolute flex flex-col rounded-2xl overflow-hidden transition-shadow ${
        isActive
          ? 'bg-[#FFFCFD] border border-[#D9AEB9] shadow-[0_18px_48px_rgba(68,32,45,0.22)]'
          : 'bg-[#FCF7F9] border border-[#E8CFD7] shadow-[0_10px_28px_rgba(68,32,45,0.12)]'
      }`}
    >
      {/* Window Title Bar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onToggleMaximize(win.id);
        }}
        data-testid={`window-titlebar-${win.id}`}
        className={`h-9 px-3.5 flex items-center justify-between border-b shrink-0 select-none ${
          win.isMaximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        } ${
          isActive
            ? 'bg-[#F8EAEF] border-[#EBD2DA]'
            : 'bg-[#FBF3F5] border-[#F0DFE4]'
        }`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose(win.id);
            }}
            aria-label={`Close ${win.title}`}
            className="group w-3.5 h-3.5 rounded-full bg-[#FF5F56] border border-[#E0443E] flex items-center justify-center text-[9px] font-bold text-[#6E120C] leading-none"
          >
            <span className="opacity-0 group-hover:opacity-100">×</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMinimize(win.id);
            }}
            aria-label={`Minimize ${win.title}`}
            className="group w-3.5 h-3.5 rounded-full bg-[#FFBD2E] border border-[#DEA123] flex items-center justify-center text-[9px] font-bold text-[#6E4903] leading-none"
          >
            <span className="opacity-0 group-hover:opacity-100">−</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMaximize(win.id);
            }}
            aria-label={win.isMaximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
            className="group w-3.5 h-3.5 rounded-full bg-[#27C93F] border border-[#1AAB29] flex items-center justify-center text-[9px] font-bold text-[#0C5715] leading-none"
          >
            <span className="opacity-0 group-hover:opacity-100">+</span>
          </button>
        </div>

        <h1 className="text-xs font-semibold text-[#4B2E38] truncate px-3">{win.title}</h1>
        <div className="w-14 shrink-0" aria-hidden="true" />
      </div>

      {/* Scrollable Window Body */}
      <div
        className="flex-1 min-h-0 overflow-y-auto touch-pan-y blush-scroll bg-[#FFFCFD]"
        onWheel={(e) => e.stopPropagation()}
      >
        {children}
      </div>

      {/* Bottom-Right Resize Grip */}
      {!win.isMaximized && (
        <div
          onPointerDown={handleResizePointerDown}
          aria-hidden="true"
          title="Drag to resize"
          className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" className="text-[#C79AA9]">
            <path
              d="M9 1L1 9M9 5L5 9"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </section>
  );
};
