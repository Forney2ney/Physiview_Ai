import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import type { PhysicsCalculationResult, PhysicsParameters } from '../../physics/types';
import type { CyclotronPoint, PointCharge, StreamlinePoint } from '../../physics/emFields';
import { playSound } from '../../services/sound';
import {
  afterDraw,
  createBrushedMetalTexture,
  createOpticalBenchTexture,
  detectSoftwareWebGL,
} from './glDetection';
import {
  buildEmField3DScene,
  buildMechanics3DScene,
  type BuiltPhysicsScene,
} from './physicsSceneBuilders';

interface Physics3DViewportProps {
  mode: 'mechanics' | 'em';
  parameters?: PhysicsParameters;
  calculation?: PhysicsCalculationResult;
  emProps?: {
    charges: PointCharge[];
    streamlines: StreamlinePoint[][];
    lorentzPoints: CyclotronPoint[];
    bzTesla: number;
  };
  heightClass?: string;
}

function useDocumentDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const check = () => setIsDark(document.documentElement.classList.contains('dark'));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return isDark;
}

export function Physics3DViewport({
  mode,
  parameters,
  calculation,
  emProps,
  heightClass = 'h-[430px]',
}: Physics3DViewportProps) {
  const isDark = useDocumentDarkTheme();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0.26);
  const [dockOpen, setDockOpen] = useState(true);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  // Store scene handles in refs so playback/camera reset never tears down WebGL context
  const sceneHandleRef = useRef<BuiltPhysicsScene | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const resetCamRef = useRef<() => void>(() => {});
  const rendererCtxRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    benchTex: THREE.CanvasTexture;
    metalTex: THREE.CanvasTexture;
  } | null>(null);

  // Initialize WebGLRenderer & RoomEnvironment ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL 3D context unavailable in this browser.');
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D WebGL context interrupted.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      45,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80
    );
    camera.position.set(4, 4, 8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.5;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    // Deliberate 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x334155, 0.72);
    const key = new THREE.DirectionalLight(0xfff4e6, 1.35);
    key.position.set(6, 9, 5);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 25;
      const d = 7;
      key.shadow.camera.left = -d;
      key.shadow.camera.right = d;
      key.shadow.camera.top = d;
      key.shadow.camera.bottom = -d;
      key.shadow.bias = -0.0005;
    }
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rim.position.set(-5, 4, -6);
    scene.add(hemi, key, rim);

    const benchTex = createOpticalBenchTexture(isDark);
    const metalTex = createBrushedMetalTexture();
    benchTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    let pendingRaf = 0;
    let cancelAfterDraw: (() => void) | null = null;
    let renderRequested = false;

    const renderNow = () => {
      renderRequested = false;
      if (controls.enableDamping) {
        controls.update();
      }
      renderer.render(scene, camera);

      if (isPlayingRef.current) {
        cancelAfterDraw?.();
        cancelAfterDraw = afterDraw(gl, () => {
          if (!isPlayingRef.current) return;
          const next = (progressRef.current + 0.012) % 1;
          progressRef.current = next;
          setProgress(next);
          sceneHandleRef.current?.updateProgress(next);
          requestRender();
        });
      }
    };

    const requestRender = () => {
      if (renderRequested) return;
      renderRequested = true;
      pendingRaf = window.requestAnimationFrame(renderNow);
    };

    requestRenderRef.current = requestRender;
    resetCamRef.current = () => {
      const built = sceneHandleRef.current;
      if (!built) return;
      camera.position.copy(built.defaultCamPos);
      controls.target.copy(built.defaultTarget);
      controls.update();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    rendererCtxRef.current = { scene, camera, controls, renderer, benchTex, metalTex };

    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(pendingRaf);
      cancelAfterDraw?.();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      sceneHandleRef.current?.dispose();
      benchTex.dispose();
      metalTex.dispose();
      envTex.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.dispose();
      rendererCtxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update background/fog & bench texture when dark mode toggles
  useEffect(() => {
    const ctx = rendererCtxRef.current;
    if (!ctx) return;
    const bgHex = isDark ? 0x09101c : 0xe9eff7;
    ctx.scene.background = new THREE.Color(bgHex);
    ctx.scene.fog = new THREE.FogExp2(bgHex, 0.028);

    const nextBench = createOpticalBenchTexture(isDark);
    ctx.benchTex.dispose();
    ctx.benchTex = nextBench;
  }, [isDark]);

  // Rebuild 3D apparatus group whenever physics parameters or calculation change
  useEffect(() => {
    const ctx = rendererCtxRef.current;
    if (!ctx) return;

    if (sceneHandleRef.current) {
      ctx.scene.remove(sceneHandleRef.current.root);
      sceneHandleRef.current.dispose();
      sceneHandleRef.current = null;
    }

    let built: BuiltPhysicsScene | null = null;
    if (mode === 'mechanics' && parameters && calculation) {
      built = buildMechanics3DScene(
        parameters,
        calculation,
        ctx.benchTex,
        ctx.metalTex,
        isDark
      );
    } else if (mode === 'em' && emProps) {
      built = buildEmField3DScene(
        emProps.charges,
        emProps.streamlines,
        emProps.lorentzPoints,
        emProps.bzTesla,
        ctx.benchTex,
        isDark
      );
    }

    if (built) {
      sceneHandleRef.current = built;
      ctx.scene.add(built.root);
      built.updateProgress(progressRef.current);
      ctx.camera.position.copy(built.defaultCamPos);
      ctx.controls.target.copy(built.defaultTarget);
      ctx.controls.update();
      requestRenderRef.current();
    }
  }, [mode, parameters, calculation, emProps, isDark]);

  // Sync manual scrubber / step updates
  useEffect(() => {
    sceneHandleRef.current?.updateProgress(progress);
    requestRenderRef.current();
  }, [progress]);

  // Trigger render loop when Play starts
  useEffect(() => {
    if (isPlaying) {
      requestRenderRef.current();
    }
  }, [isPlaying]);

  return (
    <div
      data-testid="physics-3d-viewport"
      className={`relative w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#E9EFF7] dark:bg-[#09101C] select-none`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center bg-slate-900/90 text-slate-200 text-xs font-mono">
          {webglError}
        </div>
      )}

      {/* Compact Top-Left Camera & Legend Strip (solid/rgba only, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
        <div className="pointer-events-auto flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[11px] font-mono bg-white/92 dark:bg-[#0D1420]/92 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-xs">
          <span>3D Optical Bench</span>
          <span className="text-slate-400">·</span>
          <span className="text-cyan-600 dark:text-cyan-400">Drag to Orbit · Scroll Zoom</span>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound('click');
            resetCamRef.current();
          }}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-mono font-medium bg-white/92 dark:bg-[#0D1420]/92 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 shadow-xs"
        >
          <Camera className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span>Reset Cam</span>
        </button>
      </div>

      {/* Collapsible Bottom Playback Dock */}
      <div className="absolute bottom-3 left-3 right-3 flex flex-col items-center z-10 pointer-events-none">
        {!dockOpen ? (
          <button
            type="button"
            onClick={() => setDockOpen(true)}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-mono bg-white/92 dark:bg-[#0D1420]/92 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-xs"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Controls</span>
          </button>
        ) : (
          <div className="pointer-events-auto w-full max-w-xl rounded-lg px-3 py-2 bg-white/94 dark:bg-[#0D1420]/94 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying((p) => {
                    playSound(p ? 'simPause' : 'simStart');
                    return !p;
                  });
                }}
                aria-label={isPlaying ? 'Pause 3D simulation' : 'Play 3D simulation'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-blue-700 hover:bg-blue-600 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setProgress((p) => (p + 0.08 > 1 ? 0 : Number((p + 0.08).toFixed(2))));
                }}
                aria-label="Step forward"
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <StepForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setProgress(0);
                  playSound('simReset');
                }}
                aria-label="Reset 3D simulation"
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 min-w-[140px] flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                aria-label="3D simulation progress"
                value={progress}
                onChange={(e) => {
                  setIsPlaying(false);
                  setProgress(Number(e.target.value));
                }}
                className="w-full physiview-slider"
                style={{
                  background: `linear-gradient(to right, var(--slider-accent) ${Math.round(progress * 100)}%, var(--slider-track) ${Math.round(progress * 100)}%)`,
                }}
              />
              <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 w-10 text-right">
                {Math.round(progress * 100)}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDockOpen(false)}
              aria-label="Collapse 3D controls"
              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
