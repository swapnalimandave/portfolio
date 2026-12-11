import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { PORTFOLIO_DATA } from '../data/portfolioData';
import {
  CAMERA_PRESETS,
  CameraMode,
  clampCameraPosition,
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
  createEditorialFrameTexture,
  createMagicKeyboardLegendTexture,
  createRugTexture,
  createRulerTexture,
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
import { buildBlushWorkspace } from './workspaceProps';
import { MONITOR_SPEC } from './monitorSpec';
import { DesktopBounds, DesktopWindow } from '../utils/windowManager';

const MONITOR_SCREEN_BOUNDS: DesktopBounds = {
  width: 1040,
  height: 625,
  topBarHeight: 30,
  dockReservedHeight: 68
};

export interface WorkspaceHoverInfo {
  id: 'monitor' | 'lamp' | 'notes' | 'headphones';
  label: string;
  x: number;
  y: number;
}

interface WorkspaceCanvasProps {
  cameraMode: CameraMode;
  windows: DesktopWindow[];
  onCameraModeChange: (mode: CameraMode) => void;
  onScreenHostReady: (hostEl: HTMLDivElement | null) => void;
  onFrontFacingChange: (frontFacing: boolean) => void;
  onHoverObjectChange?: (info: WorkspaceHoverInfo | null) => void;
  onOpenNotesApp?: () => void;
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

export const WorkspaceCanvas: React.FC<WorkspaceCanvasProps> = ({
  cameraMode,
  windows,
  onCameraModeChange,
  onScreenHostReady,
  onFrontFacingChange,
  onHoverObjectChange,
  onOpenNotesApp,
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
  const disableCss3DRef = useRef(disableCss3D);

  const triggerPresetTransitionRef = useRef<((mode: CameraMode) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const redrawMonitorScreenRef = useRef<(() => void) | null>(null);

  cameraModeRef.current = cameraMode;
  windowsRef.current = windows;
  onCameraModeChangeRef.current = onCameraModeChange;
  onScreenHostReadyRef.current = onScreenHostReady;
  onFrontFacingChangeRef.current = onFrontFacingChange;
  onHoverObjectChangeRef.current = onHoverObjectChange;
  onOpenNotesAppRef.current = onOpenNotesApp;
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

    const camera = new THREE.PerspectiveCamera(computeFov(aspect), aspect, 0.08, 30);
    const initialPreset = CAMERA_PRESETS[cameraModeRef.current];
    camera.position.set(initialPreset.position.x, initialPreset.position.y, initialPreset.position.z);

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
    renderer.domElement.setAttribute('data-testid', 'workspace-webgl-canvas');
    webglMount.appendChild(renderer.domElement);

    // Subtle interior IBL reflections via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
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

    // 4. Calibrated Architectural Lighting Rig (Warm Window Key + Soft Fill + Desk Lamp)
    const hemiLight = new THREE.HemisphereLight('#FFF3E6', '#AD8D86', 0.38);
    hemiLight.position.set(0, 3.2, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFE9CE', 1.26);
    keyLight.position.set(-2.5, 2.85, 1.35);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.4;
    keyLight.shadow.camera.far = 8.5;
    keyLight.shadow.camera.left = -2.4;
    keyLight.shadow.camera.right = 2.4;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -2.0;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    keyLight.shadow.radius = 2.6;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#F8EFE4', 0.25);
    rimLight.position.set(2.3, 2.2, 2.1);
    scene.add(rimLight);

    // 5. Textures & Overhauled 3D Workspace Props
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const loadProcessedArt = (
      url: string,
      opts: {
        crop: [number, number, number, number];
        width: number;
        height: number;
        blurPx?: number;
        bgColor: string;
        washColor?: string;
      }
    ) => {
      const canvas = document.createElement('canvas');
      canvas.width = opts.width;
      canvas.height = opts.height;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = opts.bgColor;
      ctx.fillRect(0, 0, opts.width, opts.height);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = maxAniso;
      if (isSoftwareGl) {
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
      }

      const img = new Image();
      img.onload = () => {
        if (disposed) return;
        const [sx, sy, sw, sh] = opts.crop;
        ctx.save();
        ctx.fillStyle = opts.bgColor;
        ctx.fillRect(0, 0, opts.width, opts.height);
        if (opts.blurPx && opts.blurPx > 0) {
          ctx.filter = `blur(${opts.blurPx}px)`;
          const pad = Math.ceil(opts.blurPx * 3);
          ctx.drawImage(
            img,
            sx * img.width,
            sy * img.height,
            sw * img.width,
            sh * img.height,
            -pad,
            -pad,
            opts.width + pad * 2,
            opts.height + pad * 2
          );
          ctx.filter = 'none';
        } else {
          ctx.drawImage(
            img,
            sx * img.width,
            sy * img.height,
            sw * img.width,
            sh * img.height,
            0,
            0,
            opts.width,
            opts.height
          );
        }
        if (opts.washColor) {
          ctx.fillStyle = opts.washColor;
          ctx.fillRect(0, 0, opts.width, opts.height);
        }
        ctx.restore();
        tex.needsUpdate = true;
        requestRender();
      };
      img.src = url;
      return tex;
    };

    // 5.5 Live 2x high-DPI BlushOS screen texture (keeps WebGL screen identical to HTML desktop at all angles)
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

    const workspace = buildBlushWorkspace({
      woodFloor: createWoodFloorTextures(maxAniso),
      deskTextures: createBlushDeskTextures(maxAniso),
      boucle: createBoucleTextures(maxAniso),
      curtains: createCurtainTextures(maxAniso),
      rugMap: createRugTexture(maxAniso),
      clockFaceMap: createClockFaceTexture(maxAniso),
      editorialArtMap: createEditorialFrameTexture(maxAniso),
      botanicalArtMap: loadProcessedArt(PORTFOLIO_DATA.assets.botanicalArtUrl, {
        crop: [0.11, 0.09, 0.78, 0.82],
        width: 768,
        height: 1024,
        bgColor: '#F6F0E6'
      }),
      abstractArchArtMap: loadProcessedArt(PORTFOLIO_DATA.assets.abstractArchArtUrl, {
        crop: [0.16, 0.13, 0.68, 0.74],
        width: 768,
        height: 1024,
        bgColor: '#F5EEE4'
      }),
      windowGardenMap: loadProcessedArt(PORTFOLIO_DATA.assets.windowGardenUrl, {
        crop: [0.04, 0.08, 0.85, 0.85],
        width: 960,
        height: 1140,
        blurPx: 7,
        bgColor: '#E9EFE1',
        washColor: 'rgba(255, 249, 236, 0.12)'
      }),
      leafTextures: createBotanicalLeafTexture(maxAniso),
      soilTextures: createSoilTexture(maxAniso),
      bookPagesMap: createBookPagesTexture(maxAniso),
      rulerMap: createRulerTexture(maxAniso),
      kbLegendsMap: createMagicKeyboardLegendTexture(maxAniso),
      cloudNotes: createCloudNotesTextures(maxAniso),
      contactShadowMap: createContactShadowTexture(),
      monitorFallbackMap: screenCanvasTexture,
      coffeeMap: createCoffeeSurfaceTexture(maxAniso),
      steamWispMap: createSteamWispTexture()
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
    controls.target.set(initialPreset.target.x, initialPreset.target.y, initialPreset.target.z);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;

    const applyControlLimits = (presetMode: CameraMode) => {
      const p = CAMERA_PRESETS[presetMode];
      controls.minDistance = p.minDistance;
      controls.maxDistance = p.maxDistance;
      controls.minPolarAngle = p.minPolarAngle;
      controls.maxPolarAngle = p.maxPolarAngle;
      controls.minAzimuthAngle = p.minAzimuthAngle;
      controls.maxAzimuthAngle = p.maxAzimuthAngle;
      controls.enableZoom = p.enableZoom;
      controls.enableRotate = p.enableRotate;
    };
    applyControlLimits(cameraModeRef.current);
    controls.update();

    // 7. Smooth Preset Transition & Lighting Interpolation State
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    let transitioning = false;
    const goalCamPos = new THREE.Vector3(
      initialPreset.position.x,
      initialPreset.position.y,
      initialPreset.position.z
    );
    const goalTarget = new THREE.Vector3(
      initialPreset.target.x,
      initialPreset.target.y,
      initialPreset.target.z
    );
    const _clamped = { x: 0, y: 0, z: 0 };
    const dayWindowColor = new THREE.Color('#FFFBF5');
    const sleepWindowColor = new THREE.Color('#2B263B');
    const dayHemiSky = new THREE.Color('#FFF3E6');
    const sleepHemiSky = new THREE.Color('#6C5165');
    const dayHemiGround = new THREE.Color('#AD8D86');
    const sleepHemiGround = new THREE.Color('#34222D');
    const _tempColor = new THREE.Color();

    const _lampIndicatorOnColor = new THREE.Color(LAMP_INDICATOR_ON_HEX);
    const _lampIndicatorOffColor = new THREE.Color(LAMP_INDICATOR_OFF_HEX);
    const _lampHoverEmissive = new THREE.Color('#2E131D');
    const _lampNoEmissive = new THREE.Color('#000000');

    let sleepMix = cameraModeRef.current === 'sleep' ? 1 : 0;
    let lampTargetOn = true;
    let lampMix = 1;
    let isLampHovered = false;
    let lastFrontFacing = true;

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

    const updateLightingMix = (mix: number) => {
      hemiLight.intensity = THREE.MathUtils.lerp(0.38, 0.12, mix);
      hemiLight.color.copy(dayHemiSky).lerp(sleepHemiSky, mix);
      hemiLight.groundColor.copy(dayHemiGround).lerp(sleepHemiGround, mix);
      keyLight.intensity = THREE.MathUtils.lerp(1.26, 0.05, mix);
      rimLight.intensity = THREE.MathUtils.lerp(0.25, 0.06, mix);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.56, 0.08, mix);

      applyLampState(lampMix, mix);

      _tempColor.copy(dayWindowColor).lerp(sleepWindowColor, mix);
      workspace.windowGlowMaterial.color.copy(_tempColor);

      if (scene.background instanceof THREE.Color) {
        scene.background.copy(dayBg).lerp(sleepBg, mix);
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(dayBg).lerp(sleepBg, mix);
      }
    };
    updateLightingMix(sleepMix);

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
            } else {
              keepAnimating = true;
            }
          }
        }

        // Smooth sleep lighting blend
        const targetSleepMix = cameraModeRef.current === 'sleep' ? 1 : 0;
        if (Math.abs(sleepMix - targetSleepMix) > 0.005) {
          sleepMix = isSoftwareGl
            ? targetSleepMix
            : THREE.MathUtils.damp(sleepMix, targetSleepMix, 5.5, dt);
          updateLightingMix(sleepMix);
          if (Math.abs(sleepMix - targetSleepMix) > 0.005) {
            keepAnimating = true;
          } else {
            sleepMix = targetSleepMix;
            updateLightingMix(sleepMix);
          }
        }

        // Smooth desk lamp ON/OFF transition (never snaps abruptly on GPU)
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

        // Subtle animated steam rising above hot coffee (continuous on GPU; responsive step on software GL)
        if (!isSoftwareGl) {
          workspace.updateMugSteam(now / 1000);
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
        // so depth-tested WebGL display cleanly handles all orbit & oblique angles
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

    triggerPresetTransitionRef.current = (nextMode: CameraMode) => {
      const p = CAMERA_PRESETS[nextMode];
      goalCamPos.set(p.position.x, p.position.y, p.position.z);
      goalTarget.set(p.target.x, p.target.y, p.target.z);
      applyControlLimits(nextMode);
      if (isSoftwareGl) {
        camera.position.copy(goalCamPos);
        controls.target.copy(goalTarget);
        sleepMix = nextMode === 'sleep' ? 1 : 0;
        updateLightingMix(sleepMix);
        controls.update();
        transitioning = false;
      } else {
        transitioning = true;
      }
      requestRender();
    };

    const handleControlStart = () => {
      transitioning = false;
    };
    const handleControlChange = () => {
      requestRender();
    };

    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    // Interactive raycasting on 3D workspace objects (monitor, lamp, notes, headphones)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const targetMeshes = workspace.interactiveTargets.map((t) => t.mesh);
    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDown = false;
    let lastHoveredId: string | null = null;

    const findInteractiveTarget = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(targetMeshes, true);
      if (hits.length === 0) return null;
      let hitObj: THREE.Object3D | null = hits[0].object;
      while (hitObj) {
        const match = workspace.interactiveTargets.find((t) => t.mesh === hitObj);
        if (match) return match;
        hitObj = hitObj.parent;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isPointerDown) return;
      const hit = findInteractiveTarget(e.clientX, e.clientY);
      // Suppress monitor hover tooltip when already focused on screen
      const effectiveHit =
        hit && hit.id === 'monitor' && cameraModeRef.current === 'focus' ? null : hit;

      setLampHoverHighlight(effectiveHit?.id === 'lamp');
      renderer.domElement.style.cursor = effectiveHit ? 'pointer' : 'grab';
      if (effectiveHit) {
        lastHoveredId = effectiveHit.id;
        const label =
          effectiveHit.id === 'lamp' ? formatLampTooltip(lampTargetOn) : effectiveHit.label;
        onHoverObjectChangeRef.current?.({
          id: effectiveHit.id,
          label,
          x: e.clientX,
          y: e.clientY
        });
      } else if (lastHoveredId !== null) {
        lastHoveredId = null;
        onHoverObjectChangeRef.current?.(null);
      }
    };

    const handlePointerLeave = () => {
      isPointerDown = false;
      setLampHoverHighlight(false);
      renderer.domElement.style.cursor = 'grab';
      if (lastHoveredId !== null) {
        lastHoveredId = null;
        onHoverObjectChangeRef.current?.(null);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      isPointerDown = false;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;
      const hit = findInteractiveTarget(e.clientX, e.clientY);
      if (!hit) return;

      if (hit.id === 'monitor' && cameraModeRef.current !== 'focus') {
        onCameraModeChangeRef.current('focus');
      } else if (hit.id === 'lamp') {
        lampTargetOn = !lampTargetOn;
        const updatedLabel = formatLampTooltip(lampTargetOn);
        const lampEntry = workspace.interactiveTargets.find((t) => t.id === 'lamp');
        if (lampEntry) lampEntry.label = updatedLabel;
        if (lastHoveredId === 'lamp') {
          onHoverObjectChangeRef.current?.({
            id: 'lamp',
            label: updatedLabel,
            x: e.clientX,
            y: e.clientY
          });
        }
        requestRender();
      } else if (hit.id === 'notes') {
        onOpenNotesAppRef.current?.();
      } else if (hit.id === 'headphones' && cameraModeRef.current === 'orbit') {
        onCameraModeChangeRef.current('desk');
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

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

    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (!disposed) {
          redrawMonitorScreen();
          requestRender();
        }
      });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      redrawMonitorScreenRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearInterval(clockInterval);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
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

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#F2E7DC]">
      <div ref={webglMountRef} className="absolute inset-0 z-[1]" />
      <div ref={css3dMountRef} className="absolute inset-0 z-[2] pointer-events-none" />
    </div>
  );
};
