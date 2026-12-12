import React, { useEffect, useRef, useState } from 'react';
import {
  BatteryMedium,
  Calculator,
  Code2,
  FileText,
  FolderGit2,
  Github,
  Linkedin,
  Mail,
  Maximize2,
  Minimize2,
  Sparkles,
  User,
  Wifi
} from 'lucide-react';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import { CameraMode } from '../scene/cameraBounds';
import {
  AppId,
  DesktopBounds,
  DesktopWindow,
  getTopVisibleWindowId
} from '../utils/windowManager';
import { AppWindow } from './AppWindow';
import { AboutApp } from './apps/AboutApp';
import { CalculatorApp } from './apps/CalculatorApp';
import { ContactApp } from './apps/ContactApp';
import { ProjectsApp } from './apps/ProjectsApp';
import { ResumeApp } from './apps/ResumeApp';
import { SkillsApp } from './apps/SkillsApp';

interface BlushDesktopProps {
  windows: DesktopWindow[];
  bounds: DesktopBounds;
  interactive: boolean;
  cameraMode: CameraMode;
  onRequestCameraMode: (mode: CameraMode) => void;
  onOpenApp: (id: AppId) => void;
  onCloseApp: (id: AppId) => void;
  onFocusApp: (id: AppId) => void;
  onMinimizeApp: (id: AppId) => void;
  onToggleMaximizeApp: (id: AppId) => void;
  onToggleDockApp: (id: AppId) => void;
  onMoveApp: (id: AppId, x: number, y: number) => void;
  onResizeApp: (id: AppId, width: number, height: number) => void;
}

interface DesktopAppConfig {
  id: AppId;
  label: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const INTERNAL_APPS: DesktopAppConfig[] = [
  { id: 'about', label: 'About', iconBg: '#F6D7E2', iconColor: '#7C3E53', icon: User },
  { id: 'projects', label: 'Projects', iconBg: '#EEDAE5', iconColor: '#693B54', icon: FolderGit2 },
  { id: 'skills', label: 'Skills', iconBg: '#F4DFD7', iconColor: '#7B4A3C', icon: Code2 },
  { id: 'calculator', label: 'Calculator', iconBg: '#ECE0E6', iconColor: '#5B3A4B', icon: Calculator },
  { id: 'resume', label: 'Resume', iconBg: '#F7E3E7', iconColor: '#874354', icon: FileText },
  { id: 'contact', label: 'Contact', iconBg: '#F1D9E2', iconColor: '#783D55', icon: Mail }
];

export const BlushDesktop: React.FC<BlushDesktopProps> = ({
  windows,
  bounds,
  interactive,
  cameraMode,
  onRequestCameraMode,
  onOpenApp,
  onCloseApp,
  onFocusApp,
  onMinimizeApp,
  onToggleMaximizeApp,
  onToggleDockApp,
  onMoveApp,
  onResizeApp
}) => {
  const desktopRef = useRef<HTMLDivElement>(null);
  const [wallpaperBroken, setWallpaperBroken] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const topWindowId = getTopVisibleWindowId(windows);
  const activeWindow = windows.find((w) => w.id === topWindowId);

  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  });

  const renderAppContent = (id: AppId) => {
    switch (id) {
      case 'about':
        return <AboutApp />;
      case 'projects':
        return <ProjectsApp />;
      case 'skills':
        return <SkillsApp />;
      case 'calculator':
        return <CalculatorApp isActive={topWindowId === 'calculator'} />;
      case 'resume':
        return <ResumeApp />;
      case 'contact':
        return <ContactApp />;
    }
  };

  const isCompact = bounds.width < 520;

  return (
    <div
      ref={desktopRef}
      data-testid="blush-os-desktop"
      style={{
        width: bounds.width,
        height: bounds.height,
        pointerEvents: interactive ? 'auto' : 'none'
      }}
      onWheel={(e) => e.stopPropagation()}
      className="blush-os-surface relative overflow-hidden select-none bg-gradient-to-br from-[#FBF4F1] via-[#F7DFE7] to-[#EFC4D3] text-[#3B262D]"
    >
      {/* Custom Pink Desktop Wallpaper */}
      {!wallpaperBroken && (
        <img
          src={PORTFOLIO_DATA.assets.wallpaperUrl}
          alt="BlushOS silk desktop wallpaper"
          referrerPolicy="no-referrer"
          onError={() => setWallpaperBroken(true)}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Subtle luminance scrim for top menu bar readability */}
      <div
        className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/40 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Menu Bar */}
      <header
        style={{ height: bounds.topBarHeight }}
        className={`relative z-30 bg-[#FFF9FB]/90 border-b border-[#EBD2DB] flex items-center justify-between text-xs text-[#432932] ${
          isCompact ? 'px-2.5' : 'px-3.5'
        }`}
      >
        <div className={`flex items-center min-w-0 ${isCompact ? 'gap-2' : 'gap-3.5'}`}>
          <div className="flex items-center gap-1.5 font-semibold tracking-tight shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[#B45E79]" aria-hidden="true" />
            <span>BlushOS</span>
          </div>
          <span className="text-[#C8A1AE]" aria-hidden="true">
            |
          </span>
          <span className="font-medium text-[#5D3D48] truncate">
            {activeWindow ? activeWindow.title : 'Swapnali Mandave · Finder'}
          </span>
        </div>

        <div className={`flex items-center shrink-0 ${isCompact ? 'gap-2' : 'gap-3'}`}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRequestCameraMode(cameraMode === 'focus' ? 'desk' : 'focus');
            }}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F7E6EC] hover:bg-[#EED3DD] text-[11px] font-medium text-[#6A3D4C] transition-colors"
            title={cameraMode === 'focus' ? 'Return to Desk View' : 'Zoom in to Focus Screen'}
          >
            {cameraMode === 'focus' ? (
              <>
                <Minimize2 className="w-3 h-3" />
                <span>Desk View</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                <span>Zoom Screen</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-1.5 text-[#5B3C46]">
            <Wifi className="w-3.5 h-3.5" aria-label="Wi-Fi connected" />
            <div className="flex items-center gap-1" aria-label="Battery 98 percent">
              <BatteryMedium className="w-4 h-4" />
              <span className="text-[11px] font-medium tabular-nums">98%</span>
            </div>
          </div>

          <time className="text-[11px] font-medium text-[#4B2E38] tabular-nums whitespace-nowrap">
            {isCompact ? formattedTime : `${formattedDate} · ${formattedTime}`}
          </time>
        </div>
      </header>

      {/* Desktop Icons Grid */}
      <div
        className="relative z-10 p-3.5 grid grid-flow-col grid-rows-4 gap-x-2 gap-y-2 w-fit"
        aria-label="Desktop applications"
      >
        {INTERNAL_APPS.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              type="button"
              data-testid={`desktop-icon-${app.id}`}
              onClick={() => onOpenApp(app.id)}
              onDoubleClick={() => onOpenApp(app.id)}
              aria-label={`Open ${app.label}`}
              className="group w-[76px] py-1.5 px-1 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/45 active:scale-[0.96] transition-all focus-visible:outline-2 focus-visible:outline-[#A64F6C]"
            >
              <div
                style={{ backgroundColor: app.iconBg, color: app.iconColor }}
                className="w-11 h-11 rounded-xl border border-white/80 shadow-[0_2px_6px_rgba(74,36,50,0.12)] flex items-center justify-center group-hover:scale-[1.06] transition-transform"
              >
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-[5px] leading-tight whitespace-nowrap bg-white/75 text-[#362027] shadow-[0_1px_2px_rgba(54,32,39,0.08)]">
                {app.label}
              </span>
            </button>
          );
        })}

        <a
          href={PORTFOLIO_DATA.contact.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="desktop-icon-linkedin"
          aria-label="Open LinkedIn profile in new tab"
          className="group w-[76px] py-1.5 px-1 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/45 active:scale-[0.96] transition-all focus-visible:outline-2 focus-visible:outline-[#A64F6C]"
        >
          <div className="w-11 h-11 rounded-xl bg-[#E8EFF8] text-[#265A8E] border border-white/80 shadow-[0_2px_6px_rgba(74,36,50,0.12)] flex items-center justify-center group-hover:scale-[1.06] transition-transform">
            <Linkedin className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-[5px] leading-tight whitespace-nowrap bg-white/75 text-[#362027] shadow-[0_1px_2px_rgba(54,32,39,0.08)]">
            LinkedIn
          </span>
        </a>

        <a
          href={PORTFOLIO_DATA.contact.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="desktop-icon-github"
          aria-label="Open GitHub profile in new tab"
          className="group w-[76px] py-1.5 px-1 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/45 active:scale-[0.96] transition-all focus-visible:outline-2 focus-visible:outline-[#A64F6C]"
        >
          <div className="w-11 h-11 rounded-xl bg-[#EFE8EC] text-[#35232A] border border-white/80 shadow-[0_2px_6px_rgba(74,36,50,0.12)] flex items-center justify-center group-hover:scale-[1.06] transition-transform">
            <Github className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-[5px] leading-tight whitespace-nowrap bg-white/75 text-[#362027] shadow-[0_1px_2px_rgba(54,32,39,0.08)]">
            GitHub
          </span>
        </a>
      </div>

      {/* Application Windows */}
      {windows.map((win) => (
        <AppWindow
          key={win.id}
          win={win}
          isActive={win.id === topWindowId}
          bounds={bounds}
          desktopRef={desktopRef}
          onFocus={onFocusApp}
          onClose={onCloseApp}
          onMinimize={onMinimizeApp}
          onToggleMaximize={onToggleMaximizeApp}
          onMove={onMoveApp}
          onResize={onResizeApp}
        >
          {renderAppContent(win.id)}
        </AppWindow>
      ))}

      {/* Bottom macOS-inspired Blush Dock */}
      <nav
        aria-label="Application dock"
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 z-40 rounded-2xl bg-[#FFF8FA]/90 border border-[#E7CBD5] shadow-[0_10px_30px_rgba(74,36,50,0.16)] flex items-center max-w-[96%] ${
          isCompact ? 'px-1.5 py-1 gap-0.5' : 'px-2.5 py-1.5 gap-1.5'
        }`}
      >
        {INTERNAL_APPS.map((app) => {
          const Icon = app.icon;
          const isOpen = windows.some((w) => w.id === app.id);
          const isFocused = topWindowId === app.id;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => onToggleDockApp(app.id)}
              aria-label={`${app.label} dock icon`}
              title={app.label}
              className={`relative rounded-xl transition-transform hover:-translate-y-1 shrink-0 ${
                isCompact ? 'p-1' : 'p-1.5'
              } ${isFocused ? 'bg-[#F5DCE5]' : 'hover:bg-[#FAF0F3]'}`}
            >
              <div
                style={{ backgroundColor: app.iconBg, color: app.iconColor }}
                className={`${isCompact ? 'w-8 h-8' : 'w-9 h-9'} rounded-xl border border-white/80 flex items-center justify-center`}
              >
                <Icon className="w-4 h-4" />
              </div>
              {isOpen && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#A84D6B]"
                />
              )}
            </button>
          );
        })}

        <div
          className={`h-7 bg-[#E5C9D3] shrink-0 ${isCompact ? 'w-px mx-0.5' : 'w-px mx-1'}`}
          aria-hidden="true"
        />

        <a
          href={PORTFOLIO_DATA.contact.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="LinkedIn"
          title="LinkedIn"
          className={`rounded-xl hover:bg-[#FAF0F3] transition-transform hover:-translate-y-1 shrink-0 ${
            isCompact ? 'p-1' : 'p-1.5'
          }`}
        >
          <div
            className={`${isCompact ? 'w-8 h-8' : 'w-9 h-9'} rounded-xl bg-[#E8EFF8] text-[#265A8E] border border-white/80 flex items-center justify-center`}
          >
            <Linkedin className="w-4 h-4" />
          </div>
        </a>

        <a
          href={PORTFOLIO_DATA.contact.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub"
          title="GitHub"
          className={`rounded-xl hover:bg-[#FAF0F3] transition-transform hover:-translate-y-1 shrink-0 ${
            isCompact ? 'p-1' : 'p-1.5'
          }`}
        >
          <div
            className={`${isCompact ? 'w-8 h-8' : 'w-9 h-9'} rounded-xl bg-[#EFE8EC] text-[#35232A] border border-white/80 flex items-center justify-center`}
          >
            <Github className="w-4 h-4" />
          </div>
        </a>
      </nav>
    </div>
  );
};
