import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import {
  CAMERA_PRESETS,
  CameraMode,
  MONITOR_CENTER,
  clampCameraPosition,
  getNextComputerCameraMode,
  isFrontMonitorFacing
} from './cameraBounds';
import {
  createBlushDeskTextures,
  createBookPagesTexture,
  createBotanicalLeafTexture,
  createBoucleTextures,
  createClockFaceTexture,
  createCloudNotesTextures,
  createCoffeeSurfaceTexture,
  createContactShadowTexture,
  createCurtainTextures,
  createDeskBookCoverTextures,
  createEditorialFrameTexture,
  createFrontWallStudyTextures,
  createLibraryBookshelfTextures,
  createLightNaturalWoodTextures,
  createMagicKeyboardLegendTexture,
  createPbrStudioSurfaceTextures,
  createPlushBlushRugTextures,
  createRulerTexture,
  createShelfSpineLabelTextures,
  createSoilTexture,
  createSteamWispTexture,
  createWoodFloorTextures
} from './textures';
import {
  MONITOR_TEX_HEIGHT,
  MONITOR_TEX_WIDTH,
  renderBlushScreenToCanvas
} from './monitorScreenRenderer';
import {
  LAMP_INDICATOR_OFF_HEX,
  LAMP_INDICATOR_ON_HEX,
  computeLampLighting,
  formatLampTooltip,
  stepLampTransition
} from './lampController';
import {
  MovablePropHandle,
  buildBlushWorkspace
} from './workspaceProps';
import {
  CURTAIN_SPEC,
  DESK_SURFACE_SPEC,
  DRAWER_SPEC,
  MovablePropMeta,
  MovablePropPose,
  canSnapStationeryToCup,
  computeCurtainLightingScales,
  resolveDeskPlacement
} from './workspaceInteractions';
import { MONITOR_SPEC } from './monitorSpec';
import { DesktopBounds, DesktopWindow } from '../utils/windowManager';

const MONITOR_SCREEN_BOUNDS: DesktopBounds = {
  width: 1040,
  height: 625,
  topBarHeight: 30,
  dockReservedHeight: 68
};

export interface WorkspaceHoverInfo {
  id: 'monitor' | 'lamp' | 'notes' | 'headphones' | 'curtain' | 'drawer' | 'prop';
  label: string;
  x: number;
  y: number;
}

export interface SelectedPropInfo {
  id: string;
  label: string;
  rotatable: boolean;
}

interface WorkspaceCanvasProps {
  cameraMode: CameraMode;
  windows: DesktopWindow[];
  onCameraModeChange: (mode: CameraMode) => void;
  onScreenHostReady: (hostEl: HTMLDivElement | null) => void;
  onFrontFacingChange: (frontFacing: boolean) => void;
  onHoverObjectChange?: (info: WorkspaceHoverInfo | null) => void;
  onOpenNotesApp?: () => void;
  onSelectedPropChange?: (info: SelectedPropInfo | null) => void;
  rotateCommand?: { nonce: number; deltaRad: number } | null;
  clearSelectionNonce?: number;
  disableCss3D?: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createBlushStudioEnvScene(): {
  scene: THREE.Scene;
  dispose: () => void;
} {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#EFE2D7');

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const addPanel = (
    w: number,
    h: number,
    colorHex: string,
    pos: [number, number, number],
    rot: [number, number, number],
    intensity = 1.0
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
    geos.push(geo);
    mats.push(mat);
  };

  // Warm cream studio walls & oak-blush bounce floor
  addPanel(9, 7, '#FBF3EC', [0, 3.6, 0], [Math.PI / 2, 0, 0], 1.15); // Ceiling
  addPanel(9, 7, '#D4B7A8', [0, -1.6, 0], [-Math.PI / 2, 0, 0], 0.92); // Floor bounce
  addPanel(9, 5.2, '#EEDFD5', [0, 1.0, -3.5], [0, 0, 0], 0.96); // Front wall
  addPanel(9, 5.2, '#EAD6CE', [0, 1.0, 3.5], [0, Math.PI, 0], 0.92); // Back wall
  addPanel(7, 5.2, '#EBDBD2', [4.2, 1.0, 0], [0, -Math.PI / 2, 0], 0.95); // Right wall
  addPanel(7, 5.2, '#E8D2C8', [-4.2, 1.0, 0], [0, Math.PI / 2, 0], 0.90); // Left wall base

  // Daylight architectural window softbox on -X wall (natural highlights on metals, glass & ceramics)
  addPanel(2.6, 2.5, '#FFF8F0', [-4.05, 1.55, -0.35], [0, Math.PI / 2, 0], 2.35);
  // Subtle blush-cream overhead studio fill strip for crisp bevel highlights
  addPanel(2.8, 1.1, '#FFF5EC', [0.3, 3.48, 0.25], [Math.PI / 2, 0, 0], 1.55);
  // Subtle warm rose-blush desk bounce card
  addPanel(2.4, 1.4, '#E8C5CD', [0.0, -0.65, -0.25], [-Math.PI / 2, 0, 0], 1.02);

  return {
    scene: envScene,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    }
  };
}

export const WorkspaceCanvas: React.FC<WorkspaceCanvasProps> = ({
  cameraMode,
  windows,
  onCameraModeChange,
  onScreenHostReady,
  onFrontFacingChange,
  onHoverObjectChange,
  onOpenNotesApp,
  onSelectedPropChange,
  rotateCommand,
  clearSelectionNonce,
  disableCss3D = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const webglMountRef = useRef<HTMLDivElement>(null);
  const css3dMountRef = useRef<HTMLDivElement>(null);

  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const windowsRef = useRef<DesktopWindow[]>(windows);
  const onCameraModeChangeRef = useRef(onCameraModeChange);
  const onScreenHostReadyRef = useRef(onScreenHostReady);
  const onFrontFacingChangeRef = useRef(onFrontFacingChange);
  const onHoverObjectChangeRef = useRef(onHoverObjectChange);
  const onOpenNotesAppRef = useRef(onOpenNotesApp);
  const onSelectedPropChangeRef = useRef(onSelectedPropChange);
  const disableCss3DRef = useRef(disableCss3D);

  const triggerPresetTransitionRef = useRef<((mode: CameraMode) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const redrawMonitorScreenRef = useRef<(() => void) | null>(null);
  const rotateSelectedPropRef = useRef<((deltaRad: number) => void) | null>(null);
  const clearSelectionRef = useRef<(() => void) | null>(null);

  cameraModeRef.current = cameraMode;
  windowsRef.current = windows;
  onCameraModeChangeRef.current = onCameraModeChange;
  onScreenHostReadyRef.current = onScreenHostReady;
  onFrontFacingChangeRef.current = onFrontFacingChange;
  onHoverObjectChangeRef.current = onHoverObjectChange;
  onOpenNotesAppRef.current = onOpenNotesApp;
  onSelectedPropChangeRef.current = onSelectedPropChange;
  disableCss3DRef.current = disableCss3D;

  useEffect(() => {
    const container = containerRef.current;
    const webglMount = webglMountRef.current;
    const css3dMount = css3dMountRef.current;
    if (!container || !webglMount || !css3dMount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    const computeFov = (a: number) => (a < 1.35 ? Math.min(60, 42 * (1.35 / Math.max(0.75, a))) : 42);

    // 1. Scene & Atmospheric Backdrop (Warm Ivory #F2E7DC)
    const scene = new THREE.Scene();
    const dayBg = new THREE.Color('#F2E7DC');
    const sleepBg = new THREE.Color('#211821');
    scene.background = dayBg.clone();
    scene.fog = new THREE.Fog('#F2E7DC', 6.2, 13.0);

    const resolvePresetFraming = (mode: CameraMode, currentAspect: number) => {
      const p = CAMERA_PRESETS[mode];
      if (mode !== 'focus' || currentAspect >= 1.25) {
        return {
          pos: p.position,
          target: p.target,
          minDistance: p.minDistance,
          maxDistance: p.maxDistance
        };
      }
      const fovRad = THREE.MathUtils.degToRad(computeFov(currentAspect));
      const halfMonitorSpan = 0.46;
      const neededDz =
        halfMonitorSpan / Math.max(0.15, Math.tan(fovRad * 0.5) * currentAspect);
      const focusZ = Math.max(p.position.z, MONITOR_CENTER.z + neededDz);
      return {
        pos: { x: p.position.x, y: p.position.y, z: focusZ },
        target: p.target,
        minDistance: 0.42,
        maxDistance: Math.max(p.maxDistance, neededDz + 0.55)
      };
    };

    const camera = new THREE.PerspectiveCamera(computeFov(aspect), aspect, 0.08, 30);
    const initialFraming = resolvePresetFraming(cameraModeRef.current, aspect);
    camera.position.set(initialFraming.pos.x, initialFraming.pos.y, initialFraming.pos.z);

    // 2. WebGLRenderer (Software-WebGL safe)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 0.72 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.87;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('data-testid', 'workspace-webgl-canvas');
    webglMount.appendChild(renderer.domElement);

    // Calibrated Blush Studio interior IBL reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const studioEnv = createBlushStudioEnvScene();
    const envTexture = pmremGenerator.fromScene(studioEnv.scene, 0.04).texture;
    studioEnv.dispose();
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // 3. CSS3DRenderer for live always-ON BlushOS desktop mounted on 3D monitor
    const css3dRenderer = new CSS3DRenderer();
    css3dRenderer.setSize(width, height);
    css3dRenderer.domElement.style.position = 'absolute';
    css3dRenderer.domElement.style.inset = '0';
    css3dRenderer.domElement.style.pointerEvents = 'none';
    css3dMount.appendChild(css3dRenderer.domElement);

    const desktopHostEl = document.createElement('div');
    desktopHostEl.style.width = '1040px';
    desktopHostEl.style.height = '625px';
    desktopHostEl.style.overflow = 'hidden';
    desktopHostEl.style.borderRadius = '4px';
    desktopHostEl.style.pointerEvents = 'none';
    desktopHostEl.style.backfaceVisibility = 'hidden';
    desktopHostEl.style.webkitBackfaceVisibility = 'hidden';
    desktopHostEl.className = 'blush-css3d-host';

    const css3dObject = new CSS3DObject(desktopHostEl);
    css3dObject.scale.setScalar(MONITOR_SPEC.css3dScale);
    scene.add(css3dObject);
    onScreenHostReadyRef.current(desktopHostEl);

    // 4. Calibrated Architectural Lighting Rig (Warm Window Key + Soft Fill + Area Bounce + Desk Lamp)
    const hemiLight = new THREE.HemisphereLight('#FFF3E6', '#AD8D86', isSoftwareGl ? 0.38 : 0.34);
    hemiLight.position.set(0, 3.2, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFE9CE', isSoftwareGl ? 1.26 : 1.18);
    keyLight.position.set(-2.5, 2.85, 1.35);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 0.4;
    keyLight.shadow.camera.far = 8.5;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.25;
    keyLight.shadow.camera.bottom = -1.85;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.015;
    keyLight.shadow.radius = 2.8;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#F8EFE4', 0.25);
    rimLight.position.set(2.3, 2.2, 2.1);
    scene.add(rimLight);

    let windowAreaLight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      windowAreaLight = new THREE.RectAreaLight('#FFF4E8', 1.1, 1.32, 1.54);
      windowAreaLight.position.set(-1.69, 1.69, -0.26);
      windowAreaLight.lookAt(0.18, 1.15, -0.26);
      scene.add(windowAreaLight);
    }

    // 5. Textures & Overhauled 3D Workspace Props
    const maxAniso = isSoftwareGl
      ? 1
      : Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1);

    // 5.5 Live 3x high-DPI BlushOS screen texture (keeps WebGL screen identical to HTML desktop at all angles)
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = MONITOR_TEX_WIDTH;
    screenCanvas.height = MONITOR_TEX_HEIGHT;
    const screenCanvasTexture = new THREE.CanvasTexture(screenCanvas);
    screenCanvasTexture.colorSpace = THREE.SRGBColorSpace;
    screenCanvasTexture.wrapS = THREE.ClampToEdgeWrapping;
    screenCanvasTexture.wrapT = THREE.ClampToEdgeWrapping;
    screenCanvasTexture.generateMipmaps = true;
    screenCanvasTexture.minFilter = THREE.LinearMipmapLinearFilter;
    screenCanvasTexture.magFilter = THREE.LinearFilter;
    screenCanvasTexture.anisotropy = isSoftwareGl
      ? Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1)
      : Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1);

    let loadedWallpaperImg: HTMLImageElement | null = null;
    let lastMinuteRendered = -1;

    const redrawMonitorScreen = () => {
      const now = new Date();
      lastMinuteRendered = now.getMinutes();
      renderBlushScreenToCanvas(screenCanvas, {
        windows: windowsRef.current,
        bounds: MONITOR_SCREEN_BOUNDS,
        cameraMode: cameraModeRef.current,
        now,
        wallpaperImage: loadedWallpaperImg
      });
      screenCanvasTexture.needsUpdate = true;
    };
    redrawMonitorScreen();
    redrawMonitorScreenRef.current = redrawMonitorScreen;

    const wallpaperImg = new Image();
    wallpaperImg.onload = () => {
      if (disposed) return;
      loadedWallpaperImg = wallpaperImg;
      redrawMonitorScreen();
      requestRender();
    };
    wallpaperImg.src = PORTFOLIO_DATA.assets.wallpaperUrl;

    const frontWallTextures = createFrontWallStudyTextures(maxAniso);
    const deskBookCovers = createDeskBookCoverTextures(maxAniso);
    const shelfSpineLabels = createShelfSpineLabelTextures(maxAniso);
    const cloudNotes = createCloudNotesTextures(maxAniso);
    const clockFaceMap = createClockFaceTexture(maxAniso);
    const libraryBookshelfTextures = createLibraryBookshelfTextures(maxAniso);

    const workspace = buildBlushWorkspace({
      woodFloor: createWoodFloorTextures(maxAniso),
      deskTextures: createBlushDeskTextures(maxAniso),
      lightWoodTextures: createLightNaturalWoodTextures(maxAniso),
      boucle: createBoucleTextures(maxAniso),
      curtains: createCurtainTextures(maxAniso),
      rugTextures: createPlushBlushRugTextures(maxAniso),
      clockFaceMap,
      editorialArtMap: createEditorialFrameTexture(maxAniso),
      frontWallTextures,
      leafTextures: createBotanicalLeafTexture(maxAniso),
      soilTextures: createSoilTexture(maxAniso),
      bookPagesMap: createBookPagesTexture(maxAniso),
      deskBookCovers,
      shelfSpineLabels,
      rulerMap: createRulerTexture(maxAniso),
      kbLegendsMap: createMagicKeyboardLegendTexture(maxAniso),
      cloudNotes,
      contactShadowMap: createContactShadowTexture(),
      monitorFallbackMap: screenCanvasTexture,
      coffeeMap: createCoffeeSurfaceTexture(maxAniso),
      steamWispMap: createSteamWispTexture(),
      surfaceTextures: createPbrStudioSurfaceTextures(maxAniso),
      libraryBookshelfTextures
    });
    scene.add(workspace.root);
    workspace.lampSpotLight.castShadow = !isSoftwareGl;
    workspace.root.updateMatrixWorld(true);

    // Align CSS3DObject to monitor screenAnchor
    const _screenPos = new THREE.Vector3();
    const _screenQuat = new THREE.Quaternion();
    workspace.screenAnchor.getWorldPosition(_screenPos);
    workspace.screenAnchor.getWorldQuaternion(_screenQuat);
    css3dObject.position.copy(_screenPos);
    css3dObject.quaternion.copy(_screenQuat);

    // 6. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(
      initialFraming.target.x,
      initialFraming.target.y,
      initialFraming.target.z
    );
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;

    const applyControlLimits = (presetMode: CameraMode) => {
      const p = CAMERA_PRESETS[presetMode];
      const currentAspect =
        (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight);
      const framing = resolvePresetFraming(presetMode, currentAspect);
      controls.minDistance = framing.minDistance;
      controls.maxDistance = framing.maxDistance;
      controls.minPolarAngle = p.minPolarAngle;
      controls.maxPolarAngle = p.maxPolarAngle;
      controls.minAzimuthAngle = p.minAzimuthAngle;
      controls.maxAzimuthAngle = p.maxAzimuthAngle;
      controls.enableZoom = p.enableZoom;
      controls.enableRotate = p.enableRotate;
    };
    const releaseLimitsForTransition = () => {
      controls.minDistance = 0.35;
      controls.maxDistance = 4.5;
      controls.minPolarAngle = 0.16;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minAzimuthAngle = -Math.PI;
      controls.maxAzimuthAngle = Math.PI;
    };
    applyControlLimits(cameraModeRef.current);
    controls.update();

    // 7. Interactive State: Curtains, Under-Desk Drawers & Movable Desk Props
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    let transitioning = false;
    const goalCamPos = new THREE.Vector3(
      initialFraming.pos.x,
      initialFraming.pos.y,
      initialFraming.pos.z
    );
    const goalTarget = new THREE.Vector3(
      initialFraming.target.x,
      initialFraming.target.y,
      initialFraming.target.z
    );
    const _clamped = { x: 0, y: 0, z: 0 };
    const dayHemiSky = new THREE.Color('#FFF3E6');
    const sleepHemiSky = new THREE.Color('#6C5165');
    const dayHemiGround = new THREE.Color('#AD8D86');
    const sleepHemiGround = new THREE.Color('#34222D');

    const _lampIndicatorOnColor = new THREE.Color(LAMP_INDICATOR_ON_HEX);
    const _lampIndicatorOffColor = new THREE.Color(LAMP_INDICATOR_OFF_HEX);
    const _lampHoverEmissive = new THREE.Color('#2E131D');
    const _lampNoEmissive = new THREE.Color('#000000');

    let sleepMix = cameraModeRef.current === 'sleep' ? 1 : 0;
    let lampTargetOn = true;
    let lampMix = 1;
    let isLampHovered = false;
    let lastFrontFacing = true;

    // Curtains state (0 = open at sides, 1 = drawn closed across window)
    let curtainClosedMix = 0;
    let curtainTargetClosed = 0;
    let curtainVelL = 0;
    let curtainVelR = 0;

    // 3 Drawers state (0 = closed, 1 = open)
    const drawerMixes = workspace.drawers.map(() => 0);
    const drawerTargets = workspace.drawers.map(() => 0);

    // Movable Desk Props state
    const propHandlesById: Record<string, MovablePropHandle> = {};
    const propMetas: Record<string, MovablePropMeta> = {};
    const propCurrent: Record<string, MovablePropPose> = {};
    const propTarget: Record<string, MovablePropPose> = {};
    const propLiftCurrent: Record<string, number> = {};
    let selectedPropId: string | null = null;

    workspace.movableProps.forEach((h) => {
      propHandlesById[h.meta.id] = h;
      propMetas[h.meta.id] = h.meta;
      const inCup = h.meta.kind === 'stationery';
      propCurrent[h.meta.id] = {
        x: h.meta.defaultX,
        y: h.meta.defaultY,
        z: h.meta.defaultZ,
        rotY: h.meta.defaultRotY,
        inCup
      };
      propTarget[h.meta.id] = { ...propCurrent[h.meta.id] };
      propLiftCurrent[h.meta.id] = 0;
    });

    const settleStacksAndPapers = (movingId?: string) => {
      // Re-resolve book stack vertical heights from bottom book (stackOrder 0) upward
      const bookOrder = ['desk-book-1', 'desk-book-2', 'desk-book-3'];
      for (const bid of bookOrder) {
        if (bid === movingId || !propTarget[bid]) continue;
        const settled = resolveDeskPlacement(
          bid,
          propTarget[bid].x,
          propTarget[bid].z,
          propMetas,
          propTarget
        );
        propTarget[bid].y = settled.y;
      }
      // Re-resolve top study sheet height above lower sheet
      for (const pid of ['notes-sheet-2', 'notes-sheet-1']) {
        if (pid === movingId || !propTarget[pid]) continue;
        const settled = resolveDeskPlacement(
          pid,
          propTarget[pid].x,
          propTarget[pid].z,
          propMetas,
          propTarget
        );
        propTarget[pid].y = settled.y;
      }
    };

    const setSelectedProp = (nextId: string | null) => {
      if (selectedPropId === nextId) return;
      selectedPropId = nextId;
      if (nextId && propMetas[nextId]) {
        onSelectedPropChangeRef.current?.({
          id: nextId,
          label: propMetas[nextId].label,
          rotatable: propMetas[nextId].rotatable
        });
      } else {
        onSelectedPropChangeRef.current?.(null);
      }
    };

    const rotatePropBy = (id: string, deltaRad: number) => {
      const meta = propMetas[id];
      const tgt = propTarget[id];
      if (!meta || !tgt || !meta.rotatable) return;
      if (meta.kind === 'stationery' && tgt.inCup) {
        // Pull item out cleanly next to pen cup if rotated while still inside cup
        const handle = propHandlesById[id];
        const cupPose = propTarget['pen-cup'];
        const outX = cupPose.x - 0.085;
        const outZ = cupPose.z + 0.04;
        const placed = resolveDeskPlacement(id, outX, outZ, propMetas, propTarget);
        tgt.inCup = false;
        tgt.x = placed.x;
        tgt.y = placed.y;
        tgt.z = placed.z;
        tgt.rotY = meta.defaultRotY + deltaRad;
        propCurrent[id].inCup = false;
        propCurrent[id].x = placed.x;
        propCurrent[id].y = placed.y;
        propCurrent[id].z = placed.z;
        handle?.setDeskFlatPose?.(placed.y - meta.radius);
      } else {
        tgt.rotY += deltaRad;
      }
      requestRender();
    };

    rotateSelectedPropRef.current = (deltaRad: number) => {
      if (selectedPropId) {
        rotatePropBy(selectedPropId, deltaRad);
      }
    };
    clearSelectionRef.current = () => {
      setSelectedProp(null);
    };

    const updateClockHands = () => {
      const now = new Date();
      const s = now.getSeconds();
      const m = now.getMinutes() + s / 60;
      const h = (now.getHours() % 12) + m / 60;
      workspace.secondHand.rotation.z = -(s / 60) * Math.PI * 2;
      workspace.minuteHand.rotation.z = -(m / 60) * Math.PI * 2;
      workspace.hourHand.rotation.z = -(h / 12) * Math.PI * 2;
    };
    updateClockHands();

    const applyLampState = (onMix: number, sMix: number) => {
      const sample = computeLampLighting(onMix, sMix);
      workspace.lampSpotLight.intensity = sample.spotIntensity;
      workspace.lampPointLight.intensity = sample.fillPointIntensity;
      workspace.lampBulbMaterial.emissiveIntensity = sample.bulbEmissiveIntensity;
      workspace.lampReflectorMaterial.emissiveIntensity = sample.reflectorEmissiveIntensity;
      workspace.lampIndicatorMaterial.emissiveIntensity = sample.indicatorEmissiveIntensity;
      workspace.lampIndicatorMaterial.color.copy(_lampIndicatorOffColor).lerp(_lampIndicatorOnColor, onMix);
      workspace.lampIndicatorMaterial.emissive.copy(_lampIndicatorOffColor).lerp(_lampIndicatorOnColor, onMix);
      workspace.lampSwitchPivot.rotation.x = sample.switchTiltRad;
    };

    const setLampHoverHighlight = (active: boolean) => {
      if (isLampHovered === active) return;
      isLampHovered = active;
      const targetEmissive = active ? _lampHoverEmissive : _lampNoEmissive;
      workspace.lampInteractiveMaterials.forEach((mat) => {
        mat.emissive.copy(targetEmissive);
      });
      requestRender();
    };

    const updateLightingMix = (sMix: number, cMix = curtainClosedMix) => {
      const cScale = computeCurtainLightingScales(cMix);
      hemiLight.intensity = THREE.MathUtils.lerp(
        (isSoftwareGl ? 0.38 : 0.34) * cScale.hemiScale,
        0.12,
        sMix
      );
      hemiLight.color.copy(dayHemiSky).lerp(sleepHemiSky, sMix);
      hemiLight.groundColor.copy(dayHemiGround).lerp(sleepHemiGround, sMix);
      keyLight.intensity = THREE.MathUtils.lerp(
        (isSoftwareGl ? 1.26 : 1.18) * cScale.keyScale,
        0.05,
        sMix
      );
      rimLight.intensity = THREE.MathUtils.lerp(0.25, 0.06, sMix);
      if (windowAreaLight) {
        windowAreaLight.intensity = THREE.MathUtils.lerp(1.1 * cScale.areaScale, 0.02, sMix);
      }
      scene.environmentIntensity = THREE.MathUtils.lerp(0.58 * cScale.envScale, 0.08, sMix);

      applyLampState(lampMix, sMix);

      if (scene.background instanceof THREE.Color) {
        scene.background.copy(dayBg).lerp(sleepBg, sMix);
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(dayBg).lerp(sleepBg, sMix);
      }
    };
    updateLightingMix(sleepMix, curtainClosedMix);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 32);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    type DragState =
      | {
          type: 'curtain';
          side: 'left' | 'right';
          startHitZ: number;
          startClosedMix: number;
          moved: number;
        }
      | {
          type: 'drawer';
          index: number;
          startHitZ: number;
          startOpenMix: number;
          moved: number;
        }
      | {
          type: 'prop';
          id: string;
          grabOffsetX: number;
          grabOffsetZ: number;
          moved: number;
        }
      | {
          type: 'click';
          targetId: 'monitor' | 'lamp' | 'notes' | 'headphones';
          moved: number;
        };

    let activeDrag: DragState | null = null;

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        const elapsedSec = now / 1000;

        let keepAnimating = false;

        // Smooth camera preset glide
        if (transitioning) {
          if (isSoftwareGl) {
            camera.position.copy(goalCamPos);
            controls.target.copy(goalTarget);
            transitioning = false;
          } else {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, goalCamPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, goalCamPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, goalCamPos.z, lambda, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, goalTarget.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, goalTarget.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, goalTarget.z, lambda, dt);

            const posDist = camera.position.distanceTo(goalCamPos);
            const tgtDist = controls.target.distanceTo(goalTarget);
            if (posDist < 0.005 && tgtDist < 0.005) {
              camera.position.copy(goalCamPos);
              controls.target.copy(goalTarget);
              transitioning = false;
              applyControlLimits(cameraModeRef.current);
            } else {
              keepAnimating = true;
            }
          }
        }

        // Smooth curtain slide + inertia sway + natural daylight attenuation
        let curtainMoved = false;
        if (Math.abs(curtainClosedMix - curtainTargetClosed) > 0.001) {
          const prevMix = curtainClosedMix;
          curtainClosedMix = isSoftwareGl
            ? curtainTargetClosed
            : THREE.MathUtils.damp(curtainClosedMix, curtainTargetClosed, 9.5, dt);
          const rawVel = (curtainClosedMix - prevMix) / dt;
          curtainVelL = THREE.MathUtils.damp(curtainVelL, -rawVel, 10, dt);
          curtainVelR = THREE.MathUtils.damp(curtainVelR, rawVel, 10, dt);
          curtainMoved = true;
          if (Math.abs(curtainClosedMix - curtainTargetClosed) <= 0.001) {
            curtainClosedMix = curtainTargetClosed;
          } else {
            keepAnimating = true;
          }
        } else if (Math.abs(curtainVelL) > 0.005 || Math.abs(curtainVelR) > 0.005) {
          curtainVelL = THREE.MathUtils.damp(curtainVelL, 0, 5.5, dt);
          curtainVelR = THREE.MathUtils.damp(curtainVelR, 0, 5.5, dt);
          curtainMoved = true;
          keepAnimating = true;
        } else {
          curtainVelL = 0;
          curtainVelR = 0;
        }

        // Smooth sleep lighting blend + curtain daylight sync
        const targetSleepMix = cameraModeRef.current === 'sleep' ? 1 : 0;
        const sleepChanged = Math.abs(sleepMix - targetSleepMix) > 0.005;
        if (sleepChanged) {
          sleepMix = isSoftwareGl
            ? targetSleepMix
            : THREE.MathUtils.damp(sleepMix, targetSleepMix, 5.5, dt);
          if (Math.abs(sleepMix - targetSleepMix) <= 0.005) {
            sleepMix = targetSleepMix;
          } else {
            keepAnimating = true;
          }
        }
        if (curtainMoved || sleepChanged) {
          workspace.curtains.setCurtainClosed(curtainClosedMix, elapsedSec, curtainVelL, curtainVelR);
          updateLightingMix(sleepMix, curtainClosedMix);
        } else if (!isSoftwareGl) {
          workspace.curtains.updateCurtainSway(elapsedSec, 0, 0);
        }

        // Smooth under-desk drawer slide
        for (let i = 0; i < workspace.drawers.length; i++) {
          if (Math.abs(drawerMixes[i] - drawerTargets[i]) > 0.001) {
            drawerMixes[i] = isSoftwareGl
              ? drawerTargets[i]
              : THREE.MathUtils.damp(drawerMixes[i], drawerTargets[i], 11.5, dt);
            if (Math.abs(drawerMixes[i] - drawerTargets[i]) <= 0.001) {
              drawerMixes[i] = drawerTargets[i];
            } else {
              keepAnimating = true;
            }
            workspace.drawers[i].setOpenMix(drawerMixes[i]);
          }
        }

        // Smooth movable desk accessory position, grounded height, lift & rotation
        for (const handle of workspace.movableProps) {
          const id = handle.meta.id;
          const cur = propCurrent[id];
          const tgt = propTarget[id];
          const isBeingDragged = activeDrag?.type === 'prop' && activeDrag.id === id;
          const targetLift = isBeingDragged && handle.meta.kind !== 'paper' ? 0.006 : 0;

          if (handle.meta.kind === 'stationery' && tgt.inCup) {
            if (!cur.inCup) {
              cur.inCup = true;
              handle.snapToCup?.();
            }
            continue;
          }

          if (handle.meta.kind === 'stationery' && !tgt.inCup && cur.inCup) {
            cur.inCup = false;
            handle.setDeskFlatPose?.(tgt.y - handle.meta.radius);
          }

          const diff =
            Math.abs(cur.x - tgt.x) +
            Math.abs(cur.y - tgt.y) +
            Math.abs(cur.z - tgt.z) +
            Math.abs(cur.rotY - tgt.rotY) +
            Math.abs(propLiftCurrent[id] - targetLift);

          if (diff > 0.00025) {
            if (isSoftwareGl) {
              cur.x = tgt.x;
              cur.y = tgt.y;
              cur.z = tgt.z;
              cur.rotY = tgt.rotY;
              propLiftCurrent[id] = targetLift;
            } else {
              const pLambda = isBeingDragged ? 24 : 14;
              cur.x = THREE.MathUtils.damp(cur.x, tgt.x, pLambda, dt);
              cur.y = THREE.MathUtils.damp(cur.y, tgt.y, pLambda, dt);
              cur.z = THREE.MathUtils.damp(cur.z, tgt.z, pLambda, dt);
              cur.rotY = THREE.MathUtils.damp(cur.rotY, tgt.rotY, 16, dt);
              propLiftCurrent[id] = THREE.MathUtils.damp(propLiftCurrent[id], targetLift, 18, dt);
              if (
                Math.abs(cur.x - tgt.x) > 0.0004 ||
                Math.abs(cur.y - tgt.y) > 0.0004 ||
                Math.abs(cur.z - tgt.z) > 0.0004 ||
                Math.abs(cur.rotY - tgt.rotY) > 0.001 ||
                Math.abs(propLiftCurrent[id] - targetLift) > 0.0003
              ) {
                keepAnimating = true;
              } else {
                cur.x = tgt.x;
                cur.y = tgt.y;
                cur.z = tgt.z;
                cur.rotY = tgt.rotY;
                propLiftCurrent[id] = targetLift;
              }
            }

            handle.group.position.set(cur.x, cur.y + propLiftCurrent[id], cur.z);
            if (handle.meta.kind === 'stationery') {
              handle.group.rotation.order = 'YXZ';
              handle.group.rotation.x = Math.PI / 2;
              handle.group.rotation.y = cur.rotY;
              handle.group.rotation.z = 0;
            } else {
              handle.group.rotation.y = cur.rotY;
            }
          }
        }

        // Smooth desk lamp ON/OFF transition
        const lampGoal = lampTargetOn ? 1 : 0;
        if (lampMix !== lampGoal) {
          if (isSoftwareGl) {
            lampMix = lampGoal;
            applyLampState(lampMix, sleepMix);
          } else {
            const res = stepLampTransition(lampMix, lampTargetOn, dt);
            lampMix = res.mix;
            applyLampState(lampMix, sleepMix);
            if (!res.settled) {
              keepAnimating = true;
            }
          }
        }

        // Subtle animated steam rising above hot coffee + delicate curtain breeze on GPU
        if (!isSoftwareGl) {
          workspace.updateMugSteam(elapsedSec);
          if (cameraModeRef.current !== 'sleep') {
            keepAnimating = true;
          }
        }

        controls.update();

        // Collision-aware room & desk clamping
        const clamped = clampCameraPosition({
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z
        });
        _clamped.x = clamped.x;
        _clamped.y = clamped.y;
        _clamped.z = clamped.z;
        camera.position.set(_clamped.x, _clamped.y, _clamped.z);

        // Toggle live CSS3D overlay strictly inside front-facing cone and outside Orbit Room
        const frontFacing =
          !disableCss3DRef.current &&
          cameraModeRef.current !== 'orbit' &&
          isFrontMonitorFacing({
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z
          });
        css3dObject.visible = frontFacing;
        if (frontFacing !== lastFrontFacing) {
          lastFrontFacing = frontFacing;
          onFrontFacingChangeRef.current(frontFacing);
        }

        renderer.render(scene, camera);
        css3dRenderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepAnimating) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    requestRenderRef.current = requestRender;

    document.fonts?.ready.then(() => {
      if (disposed) return;
      frontWallTextures.redrawTypography();
      deskBookCovers.redrawTypography();
      libraryBookshelfTextures.redrawTypography();
      cloudNotes.redrawTypography();
      (clockFaceMap.userData.redraw as (() => void) | undefined)?.();
      clockFaceMap.needsUpdate = true;
      redrawMonitorScreen();
      requestRender();
    });

    triggerPresetTransitionRef.current = (nextMode: CameraMode) => {
      const currentAspect =
        (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight);
      const framing = resolvePresetFraming(nextMode, currentAspect);
      goalCamPos.set(framing.pos.x, framing.pos.y, framing.pos.z);
      goalTarget.set(framing.target.x, framing.target.y, framing.target.z);
      if (isSoftwareGl) {
        releaseLimitsForTransition();
        camera.position.copy(goalCamPos);
        controls.target.copy(goalTarget);
        sleepMix = nextMode === 'sleep' ? 1 : 0;
        updateLightingMix(sleepMix, curtainClosedMix);
        applyControlLimits(nextMode);
        controls.update();
        transitioning = false;
      } else {
        releaseLimitsForTransition();
        transitioning = true;
      }
      requestRender();
    };

    const handleControlStart = () => {
      if (transitioning) {
        transitioning = false;
        applyControlLimits(cameraModeRef.current);
      }
    };
    const handleControlChange = () => {
      requestRender();
    };

    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Unified Interactive Raycasting: Movable Props -> Drawers -> Curtains -> Fixed Targets (Monitor, Lamp)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DESK_SURFACE_SPEC.topY);
    const curtainPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1.592);
    const drawerHorizPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.34);
    const drawerSidePlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.55);
    const _planeHit = new THREE.Vector3();

    const propPickables = workspace.movableProps.flatMap((h) => h.hitMeshes);
    const drawerPickables = workspace.drawers.flatMap((d) => d.hitMeshes);
    const curtainPickables = [workspace.curtains.leftHitMesh, workspace.curtains.rightHitMesh];
    const fixedPickables = workspace.interactiveTargets
      .filter((t) => t.id === 'monitor' || t.id === 'lamp')
      .map((t) => t.mesh);

    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDown = false;
    let lastHoveredKey: string | null = null;

    const getComputerTooltip = (mode: CameraMode) => {
      if (mode === 'orbit') return 'Click computer for Desk View';
      if (mode === 'desk') return 'Click computer to Focus Screen';
      return 'Click computer frame for Room View';
    };

    const setRayFromClient = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return true;
    };

    const isDescendantOfAny = (obj: THREE.Object3D, candidates: THREE.Object3D[]): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (candidates.includes(cur)) return true;
        cur = cur.parent;
      }
      return false;
    };

    type HitMatch =
      | { kind: 'prop'; handle: MovablePropHandle; point: THREE.Vector3 }
      | { kind: 'drawer'; drawerIndex: number; label: string; point: THREE.Vector3 }
      | { kind: 'curtain'; side: 'left' | 'right'; point: THREE.Vector3 }
      | { kind: 'fixed'; id: 'monitor' | 'lamp'; label: string; point: THREE.Vector3 };

    const raycastWorkspace = (clientX: number, clientY: number): HitMatch | null => {
      if (!setRayFromClient(clientX, clientY)) return null;

      // Combine all interactive meshes so nearest visible surface along the ray wins cleanly
      const allInteractive = [...propPickables, ...drawerPickables, ...curtainPickables, ...fixedPickables];
      const hits = raycaster.intersectObjects(allInteractive, true);
      if (hits.length === 0) return null;

      for (const hit of hits) {
        // 1. Movable desk accessories (stationery checked before pen-cup via array order when coplanar)
        for (const handle of workspace.movableProps) {
          if (isDescendantOfAny(hit.object, handle.hitMeshes)) {
            return { kind: 'prop', handle, point: hit.point.clone() };
          }
        }
        // 2. Under-desk drawers
        for (const drawer of workspace.drawers) {
          if (isDescendantOfAny(hit.object, drawer.hitMeshes)) {
            return { kind: 'drawer', drawerIndex: drawer.index, label: drawer.label, point: hit.point.clone() };
          }
        }
        // 3. Window curtains
        if (isDescendantOfAny(hit.object, [workspace.curtains.leftHitMesh])) {
          return { kind: 'curtain', side: 'left', point: hit.point.clone() };
        }
        if (isDescendantOfAny(hit.object, [workspace.curtains.rightHitMesh])) {
          return { kind: 'curtain', side: 'right', point: hit.point.clone() };
        }
        // 4. Fixed targets (monitor & desk lamp)
        for (const target of workspace.interactiveTargets) {
          if (target.id !== 'monitor' && target.id !== 'lamp') continue;
          if (isDescendantOfAny(hit.object, [target.mesh])) {
            return { kind: 'fixed', id: target.id, label: target.label, point: hit.point.clone() };
          }
        }
      }
      return null;
    };

    const projectDrawerHitZ = (clientX: number, clientY: number): number | null => {
      if (!setRayFromClient(clientX, clientY)) return null;
      if (Math.abs(raycaster.ray.direction.y) > 0.16) {
        if (raycaster.ray.intersectPlane(drawerHorizPlane, _planeHit)) {
          return _planeHit.z;
        }
      }
      if (raycaster.ray.intersectPlane(drawerSidePlane, _planeHit)) {
        return _planeHit.z;
      }
      return null;
    };

    const projectCurtainHitZ = (clientX: number, clientY: number): number | null => {
      if (!setRayFromClient(clientX, clientY)) return null;
      if (raycaster.ray.intersectPlane(curtainPlane, _planeHit)) {
        return _planeHit.z;
      }
      return null;
    };

    const projectDeskHit = (clientX: number, clientY: number): { x: number; z: number } | null => {
      if (!setRayFromClient(clientX, clientY)) return null;
      if (Math.abs(raycaster.ray.direction.y) < 0.06) return null;
      if (!raycaster.ray.intersectPlane(deskPlane, _planeHit)) return null;
      return { x: _planeHit.x, z: _planeHit.z };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isPointerDown && activeDrag) {
        const stepDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        activeDrag.moved = Math.max(activeDrag.moved, stepDist);

        if (activeDrag.type === 'curtain') {
          const hitZ = projectCurtainHitZ(e.clientX, e.clientY);
          if (hitZ !== null) {
            const dz = hitZ - activeDrag.startHitZ;
            const span = 0.36;
            const deltaMix = activeDrag.side === 'left' ? dz / span : -dz / span;
            curtainTargetClosed = THREE.MathUtils.clamp(activeDrag.startClosedMix + deltaMix, 0, 1);
            requestRender();
          }
        } else if (activeDrag.type === 'drawer') {
          const hitZ = projectDrawerHitZ(e.clientX, e.clientY);
          if (hitZ !== null) {
            const dz = hitZ - activeDrag.startHitZ;
            drawerTargets[activeDrag.index] = THREE.MathUtils.clamp(
              activeDrag.startOpenMix + dz / DRAWER_SPEC.maxSlide,
              0,
              1
            );
            requestRender();
          }
        } else if (activeDrag.type === 'prop' && activeDrag.moved > 4) {
          const deskHit = projectDeskHit(e.clientX, e.clientY);
          if (deskHit) {
            const id = activeDrag.id;
            const meta = propMetas[id];
            const tgt = propTarget[id];
            const cupPose = propTarget['pen-cup'];
            const desiredX = deskHit.x + activeDrag.grabOffsetX;
            const desiredZ = deskHit.z + activeDrag.grabOffsetZ;

            if (meta.kind === 'stationery' && canSnapStationeryToCup(desiredX, desiredZ, cupPose.x, cupPose.z)) {
              tgt.inCup = true;
              tgt.x = cupPose.x;
              tgt.y = cupPose.y;
              tgt.z = cupPose.z;
            } else {
              if (meta.kind === 'stationery' && tgt.inCup) {
                tgt.inCup = false;
              }
              const placed = resolveDeskPlacement(id, desiredX, desiredZ, propMetas, propTarget);
              tgt.x = placed.x;
              tgt.y = placed.y;
              tgt.z = placed.z;

              // Move stationery items still in pen cup along with pen cup
              if (id === 'pen-cup') {
                for (const h of workspace.movableProps) {
                  if (h.meta.kind === 'stationery' && propTarget[h.meta.id].inCup) {
                    propTarget[h.meta.id].x = placed.x;
                    propTarget[h.meta.id].y = placed.y;
                    propTarget[h.meta.id].z = placed.z;
                  }
                }
              }

              if (meta.kind === 'book' || meta.kind === 'paper') {
                settleStacksAndPapers(id);
              }
            }
            requestRender();
          }
        }
        return;
      }

      if (isPointerDown) return;

      const hit = raycastWorkspace(e.clientX, e.clientY);
      setLampHoverHighlight(hit?.kind === 'fixed' && hit.id === 'lamp');

      if (!hit) {
        renderer.domElement.style.cursor = 'grab';
        if (lastHoveredKey !== null) {
          lastHoveredKey = null;
          onHoverObjectChangeRef.current?.(null);
        }
        return;
      }

      if (hit.kind === 'fixed') {
        renderer.domElement.style.cursor = 'pointer';
        const key = `fixed:${hit.id}`;
        lastHoveredKey = key;
        const label =
          hit.id === 'lamp'
            ? formatLampTooltip(lampTargetOn)
            : getComputerTooltip(cameraModeRef.current);
        onHoverObjectChangeRef.current?.({
          id: hit.id,
          label,
          x: e.clientX,
          y: e.clientY
        });
      } else if (hit.kind === 'curtain') {
        renderer.domElement.style.cursor = 'ew-resize';
        lastHoveredKey = `curtain:${hit.side}`;
        onHoverObjectChangeRef.current?.({
          id: 'curtain',
          label: curtainTargetClosed > 0.5 ? 'Drag or click to open curtains' : 'Drag or click to close curtains',
          x: e.clientX,
          y: e.clientY
        });
      } else if (hit.kind === 'drawer') {
        renderer.domElement.style.cursor = 'ns-resize';
        lastHoveredKey = `drawer:${hit.drawerIndex}`;
        const isOpen = drawerTargets[hit.drawerIndex] > 0.45;
        onHoverObjectChangeRef.current?.({
          id: 'drawer',
          label: `${hit.label} · ${isOpen ? 'Click or drag to close' : 'Click or drag to open'}`,
          x: e.clientX,
          y: e.clientY
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        lastHoveredKey = `prop:${hit.handle.meta.id}`;
        const propId = hit.handle.meta.id;
        const hoverId: WorkspaceHoverInfo['id'] =
          propId === 'notes-sheet-1'
            ? 'notes'
            : propId === 'headphones'
              ? 'headphones'
              : 'prop';
        const suffix =
          propId === 'notes-sheet-1'
            ? 'Click to read · Drag to move'
            : hit.handle.meta.rotatable
              ? 'Drag to move · Scroll or Q/E to rotate'
              : 'Drag to move';
        onHoverObjectChangeRef.current?.({
          id: hoverId,
          label: `${hit.handle.meta.label} · ${suffix}`,
          x: e.clientX,
          y: e.clientY
        });
      }
    };

    const handlePointerLeave = () => {
      if (!activeDrag) {
        isPointerDown = false;
        setLampHoverHighlight(false);
        renderer.domElement.style.cursor = 'grab';
        if (lastHoveredKey !== null) {
          lastHoveredKey = null;
          onHoverObjectChangeRef.current?.(null);
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };

      const hit = raycastWorkspace(e.clientX, e.clientY);
      if (!hit) {
        activeDrag = null;
        return;
      }

      if (hit.kind === 'curtain') {
        const hitZ = projectCurtainHitZ(e.clientX, e.clientY);
        if (hitZ !== null) {
          controls.enabled = false;
          renderer.domElement.style.cursor = 'ew-resize';
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic pointer events without active capture id
          }
          activeDrag = {
            type: 'curtain',
            side: hit.side,
            startHitZ: hitZ,
            startClosedMix: curtainTargetClosed,
            moved: 0
          };
        }
      } else if (hit.kind === 'drawer') {
        const hitZ = projectDrawerHitZ(e.clientX, e.clientY);
        if (hitZ !== null) {
          controls.enabled = false;
          renderer.domElement.style.cursor = 'ns-resize';
          try {
            renderer.domElement.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic pointer events
          }
          activeDrag = {
            type: 'drawer',
            index: hit.drawerIndex,
            startHitZ: hitZ,
            startOpenMix: drawerTargets[hit.drawerIndex],
            moved: 0
          };
        }
      } else if (hit.kind === 'prop') {
        const id = hit.handle.meta.id;
        const deskHit = projectDeskHit(e.clientX, e.clientY);
        const tgt = propTarget[id];
        controls.enabled = false;
        renderer.domElement.style.cursor = 'grabbing';
        setSelectedProp(id);
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer events
        }
        const refX = tgt.inCup ? propTarget['pen-cup'].x : tgt.x;
        const refZ = tgt.inCup ? propTarget['pen-cup'].z : tgt.z;
        activeDrag = {
          type: 'prop',
          id,
          grabOffsetX: deskHit ? refX - deskHit.x : 0,
          grabOffsetZ: deskHit ? refZ - deskHit.z : 0,
          moved: 0
        };
        requestRender();
      } else if (hit.kind === 'fixed') {
        activeDrag = {
          type: 'click',
          targetId: hit.id,
          moved: 0
        };
      }
    };

    const endDrag = (e: PointerEvent) => {
      const drag = activeDrag;
      activeDrag = null;
      isPointerDown = false;
      controls.enabled = true;
      renderer.domElement.style.cursor = 'grab';
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if not captured
      }

      if (!drag) return;
      const moved = Math.max(drag.moved, Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y));

      if (drag.type === 'curtain' && moved <= 5) {
        curtainTargetClosed = curtainTargetClosed > 0.5 ? 0 : 1;
        requestRender();
      } else if (drag.type === 'drawer' && moved <= 5) {
        drawerTargets[drag.index] = drawerTargets[drag.index] > 0.45 ? 0 : 1;
        requestRender();
      } else if (drag.type === 'prop') {
        if (moved <= 5) {
          if (drag.id === 'notes-sheet-1') {
            onOpenNotesAppRef.current?.();
          } else if (drag.id === 'headphones' && cameraModeRef.current === 'orbit') {
            onCameraModeChangeRef.current('desk');
          }
        }
        requestRender();
      } else if (drag.type === 'click' && moved <= 6) {
        if (drag.targetId === 'monitor') {
          const nextMode = getNextComputerCameraMode(cameraModeRef.current);
          onCameraModeChangeRef.current(nextMode);
        } else if (drag.targetId === 'lamp') {
          lampTargetOn = !lampTargetOn;
          const updatedLabel = formatLampTooltip(lampTargetOn);
          const lampEntry = workspace.interactiveTargets.find((t) => t.id === 'lamp');
          if (lampEntry) lampEntry.label = updatedLabel;
          if (lastHoveredKey === 'fixed:lamp') {
            onHoverObjectChangeRef.current?.({
              id: 'lamp',
              label: updatedLabel,
              x: e.clientX,
              y: e.clientY
            });
          }
          requestRender();
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (activeDrag?.type === 'prop') {
        e.preventDefault();
        e.stopPropagation();
        rotatePropBy(activeDrag.id, (e.deltaY > 0 ? 1 : -1) * 0.16);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedPropId) return;
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'q' || e.key === 'Q' || e.key === '[') {
        e.preventDefault();
        rotatePropBy(selectedPropId, -0.22);
      } else if (e.key === 'e' || e.key === 'E' || e.key === ']') {
        e.preventDefault();
        rotatePropBy(selectedPropId, 0.22);
      } else if (e.key === 'Escape') {
        setSelectedProp(null);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', endDrag);
    renderer.domElement.addEventListener('pointercancel', endDrag);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const a = w / Math.max(1, h);
      camera.fov = computeFov(a);
      camera.aspect = a;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      css3dRenderer.setSize(w, h);
      if (cameraModeRef.current === 'focus') {
        const framing = resolvePresetFraming('focus', a);
        goalCamPos.set(framing.pos.x, framing.pos.y, framing.pos.z);
        applyControlLimits('focus');
        if (isSoftwareGl) {
          camera.position.copy(goalCamPos);
          controls.update();
        } else {
          transitioning = true;
        }
      }
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    // Clock tick (1s on GPU, 15s on software WebGL so CPU rendering stays responsive)
    const clockInterval = window.setInterval(
      () => {
        updateClockHands();
        const curMin = new Date().getMinutes();
        if (curMin !== lastMinuteRendered) {
          redrawMonitorScreen();
        }
        requestRender();
      },
      isSoftwareGl ? 15000 : 1000
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      redrawMonitorScreenRef.current = null;
      rotateSelectedPropRef.current = null;
      clearSelectionRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearInterval(clockInterval);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', endDrag);
      renderer.domElement.removeEventListener('pointercancel', endDrag);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      controls.dispose();

      onScreenHostReadyRef.current(null);
      if (renderer.domElement.parentElement === webglMount) {
        webglMount.removeChild(renderer.domElement);
      }
      if (css3dRenderer.domElement.parentElement === css3dMount) {
        css3dMount.removeChild(css3dRenderer.domElement);
      }

      workspace.disposables.geometries.forEach((g) => g.dispose());
      workspace.disposables.materials.forEach((m) => m.dispose());
      workspace.disposables.textures.forEach((t) => t.dispose());
      windowAreaLight?.dispose();
      envTexture.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    redrawMonitorScreenRef.current?.();
    triggerPresetTransitionRef.current?.(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    redrawMonitorScreenRef.current?.();
    requestRenderRef.current?.();
  }, [windows]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [disableCss3D]);

  useEffect(() => {
    if (rotateCommand) {
      rotateSelectedPropRef.current?.(rotateCommand.deltaRad);
    }
  }, [rotateCommand]);

  useEffect(() => {
    if (clearSelectionNonce) {
      clearSelectionRef.current?.();
    }
  }, [clearSelectionNonce]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#F2E7DC]">
      <div ref={webglMountRef} className="absolute inset-0 z-[1]" />
      <div ref={css3dMountRef} className="absolute inset-0 z-[2] pointer-events-none" />
    </div>
  );
};
