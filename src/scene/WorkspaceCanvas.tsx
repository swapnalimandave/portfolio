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
  createContactShadowTexture,
  createCurtainTextures,
  createEditorialFrameTexture,
  createMagicKeyboardLegendTexture,
  createMonitorFallbackTexture,
  createRugTexture,
  createRulerTexture,
  createSoilTexture,
  createWoodFloorTextures
} from './textures';
import {
  LAMP_INDICATOR_OFF_HEX,
  LAMP_INDICATOR_ON_HEX,
  computeLampLighting,
  formatLampTooltip,
  stepLampTransition
} from './lampController';
import { buildBlushWorkspace } from './workspaceProps';

export interface WorkspaceHoverInfo {
  id: 'monitor' | 'lamp' | 'notes' | 'headphones';
  label: string;
  x: number;
  y: number;
}

interface WorkspaceCanvasProps {
  cameraMode: CameraMode;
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
  const onCameraModeChangeRef = useRef(onCameraModeChange);
  const onScreenHostReadyRef = useRef(onScreenHostReady);
  const onFrontFacingChangeRef = useRef(onFrontFacingChange);
  const onHoverObjectChangeRef = useRef(onHoverObjectChange);
  const onOpenNotesAppRef = useRef(onOpenNotesApp);
  const disableCss3DRef = useRef(disableCss3D);

  const triggerPresetTransitionRef = useRef<((mode: CameraMode) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  cameraModeRef.current = cameraMode;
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

    // 1. Scene & Atmospheric Backdrop
    const scene = new THREE.Scene();
    const dayBg = new THREE.Color('#EFE1E6');
    const sleepBg = new THREE.Color('#211821');
    scene.background = dayBg.clone();
    scene.fog = new THREE.Fog('#EFE1E6', 5.8, 12.2);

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
    renderer.toneMappingExposure = 0.96;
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
    desktopHostEl.style.borderRadius = '6px';
    desktopHostEl.style.pointerEvents = 'none';
    desktopHostEl.style.backfaceVisibility = 'hidden';
    desktopHostEl.style.webkitBackfaceVisibility = 'hidden';
    desktopHostEl.className = 'blush-css3d-host';

    const css3dObject = new CSS3DObject(desktopHostEl);
    css3dObject.scale.setScalar(0.001);
    scene.add(css3dObject);
    onScreenHostReadyRef.current(desktopHostEl);

    // 4. Calibrated Architectural Lighting Rig (Directional Window Key + Soft Fill + Desk Lamp)
    const hemiLight = new THREE.HemisphereLight('#FFF6F0', '#C9A7B2', 0.42);
    hemiLight.position.set(0, 3.2, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFEEDB', 1.55);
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
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#EAE2F0', 0.24);
    rimLight.position.set(2.3, 2.2, 2.1);
    scene.add(rimLight);

    // 5. Textures & Overhauled 3D Workspace Props
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const texLoader = new THREE.TextureLoader();
    const loadArt = (url: string) => {
      const t = texLoader.load(url, () => requestRender());
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      if (isSoftwareGl) {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
      }
      return t;
    };

    const workspace = buildBlushWorkspace({
      woodFloor: createWoodFloorTextures(maxAniso),
      deskTextures: createBlushDeskTextures(maxAniso),
      boucle: createBoucleTextures(maxAniso),
      curtains: createCurtainTextures(maxAniso),
      rugMap: createRugTexture(maxAniso),
      clockFaceMap: createClockFaceTexture(maxAniso),
      editorialArtMap: createEditorialFrameTexture(maxAniso),
      botanicalArtMap: loadArt(PORTFOLIO_DATA.assets.botanicalArtUrl),
      abstractArchArtMap: loadArt(PORTFOLIO_DATA.assets.abstractArchArtUrl),
      leafTextures: createBotanicalLeafTexture(maxAniso),
      soilTextures: createSoilTexture(maxAniso),
      bookPagesMap: createBookPagesTexture(maxAniso),
      rulerMap: createRulerTexture(maxAniso),
      kbLegendsMap: createMagicKeyboardLegendTexture(maxAniso),
      cloudNotes: createCloudNotesTextures(maxAniso),
      contactShadowMap: createContactShadowTexture(),
      monitorFallbackMap: createMonitorFallbackTexture(maxAniso)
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
    const dayWindowColor = new THREE.Color('#FFF6EE');
    const sleepWindowColor = new THREE.Color('#2D253E');
    const dayHemiSky = new THREE.Color('#FFF6F0');
    const sleepHemiSky = new THREE.Color('#6C5165');
    const dayHemiGround = new THREE.Color('#C9A7B2');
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
      hemiLight.intensity = THREE.MathUtils.lerp(0.42, 0.12, mix);
      hemiLight.color.copy(dayHemiSky).lerp(sleepHemiSky, mix);
      hemiLight.groundColor.copy(dayHemiGround).lerp(sleepHemiGround, mix);
      keyLight.intensity = THREE.MathUtils.lerp(1.55, 0.05, mix);
      rimLight.intensity = THREE.MathUtils.lerp(0.24, 0.06, mix);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.40, 0.08, mix);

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

        // Toggle live CSS3D overlay strictly inside front-facing cone
        const frontFacing =
          !disableCss3DRef.current &&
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
    triggerPresetTransitionRef.current?.(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [disableCss3D]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#EFE1E6]">
      <div ref={webglMountRef} className="absolute inset-0 z-[1]" />
      <div ref={css3dMountRef} className="absolute inset-0 z-[2] pointer-events-none" />
    </div>
  );
};
