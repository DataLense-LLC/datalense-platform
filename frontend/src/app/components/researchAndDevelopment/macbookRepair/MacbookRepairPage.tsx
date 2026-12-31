import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { createMacbookModel } from './macbookModel';
import {
  IFIXIT_DEVICE_URL,
  IFIXIT_GUIDE_URL,
  PartId,
  REPAIR_STEPS,
} from './repairSteps';

export function MacbookRepairPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [stepIdx, setStepIdx] = useState(0);
  const [xray, setXray] = useState(false);
  const [explodedSlider, setExplodedSlider] = useState<number | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);

  const stepIdxRef = useRef(stepIdx);
  const xrayRef = useRef(xray);
  const explodedRef = useRef<number | null>(explodedSlider);
  const camTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...REPAIR_STEPS[0].camPos),
    target: new THREE.Vector3(...REPAIR_STEPS[0].camTarget),
  });

  useEffect(() => {
    stepIdxRef.current = stepIdx;
    const step = REPAIR_STEPS[stepIdx];
    camTransitionRef.current = {
      active: true,
      pos: new THREE.Vector3(...step.camPos),
      target: new THREE.Vector3(...step.camTarget),
    };
  }, [stepIdx]);

  useEffect(() => {
    xrayRef.current = xray;
  }, [xray]);

  useEffect(() => {
    explodedRef.current = explodedSlider;
  }, [explodedSlider]);

  useEffect(() => {
    if (!autoPlay) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= REPAIR_STEPS.length - 1) {
          setAutoPlay(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.009);

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.2,
      200
    );
    camera.position.set(...REPAIR_STEPS[0].camPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...REPAIR_STEPS[0].camTarget);
    controls.update();

    // Stop automatic framing as soon as user interacts with orbit camera
    const stopCamAnim = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener('start', stopCamAnim);

    // Clean studio repair-bench lighting
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9));

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(18, 32, 22);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 90;
    keyLight.shadow.camera.left = -28;
    keyLight.shadow.camera.right = 28;
    keyLight.shadow.camera.top = 28;
    keyLight.shadow.camera.bottom = -28;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-22, 16, -20);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
    fillLight.position.set(0, 12, -26);
    scene.add(fillLight);

    const model = createMacbookModel();
    scene.add(model.root);

    // Raycast click & hover on 3D components
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const pickPart = (clientX: number, clientY: number): PartId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(model.clickableMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.partId as PartId | undefined) ?? null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const part = pickPart(e.clientX, e.clientY);
      setHoveredPart(part);
      renderer.domElement.style.cursor = part ? 'pointer' : 'grab';
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (moved > 5) return; // Ignore orbit drags
      const partId = pickPart(e.clientX, e.clientY);
      if (!partId) return;
      const matchIdx = REPAIR_STEPS.findIndex((s) => s.targetParts.includes(partId));
      if (matchIdx >= 0) {
        setAutoPlay(false);
        setExplodedSlider(null);
        setStepIdx(matchIdx);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const activeStep = REPAIR_STEPS[stepIdxRef.current];
      const removedSet = new Set<PartId>(activeStep.removedParts);
      const targetSet = new Set<PartId>(activeStep.targetParts);

      const override =
        explodedRef.current !== null
          ? explodedRef.current
          : activeStep.explodedFactor > 0
          ? activeStep.explodedFactor
          : null;

      model.update(dt, elapsed, removedSet, targetSet, override, xrayRef.current);

      if (camTransitionRef.current.active) {
        const k = 1 - Math.exp(-4.8 * dt);
        camera.position.lerp(camTransitionRef.current.pos, k);
        controls.target.lerp(camTransitionRef.current.target, k);
        if (
          camera.position.distanceTo(camTransitionRef.current.pos) < 0.08 &&
          controls.target.distanceTo(camTransitionRef.current.target) < 0.08
        ) {
          camTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', stopCamAnim);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      model.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const currentStep = REPAIR_STEPS[stepIdx];
  const progressPct = Math.round((stepIdx / (REPAIR_STEPS.length - 1)) * 100);

  const partLabelMap: Record<PartId, string> = {
    pentalobeScrews: 'P5 Pentalobe Screws (10)',
    lowerCase: 'Aluminum Lower Case',
    batteryConnector: 'Battery Power Connector',
    cowlingsAndCables: 'Cowlings & Flex Cables',
    audioBoard: 'Audio Daughterboard (3.5 mm)',
    usbcBoard: 'USB-C / Thunderbolt I/O Board',
    speakers: 'Stereo Speaker Enclosures',
    battery: 'A2389 Battery (49.9 Wh)',
    trackpad: 'Force Touch Trackpad',
    logicBoard: 'M1 Logic Board & Heat Spreader',
    touchId: 'Touch ID Sensor Board',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden"
    >
      {/* Header Toolbar */}
      <header className="h-14 shrink-0 px-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:opacity-85 cursor-pointer shrink-0"
          >
            <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense" className="w-7 h-7 rounded" />
            <span className="text-sm font-semibold text-white truncate">
              M1 MacBook Air Repair Guide
            </span>
          </button>
          <span className="hidden md:inline-block text-[10.5px] font-mono px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-sky-300">
            Model A2337 · Late 2020
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setXray((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-medium cursor-pointer transition-colors ${
              xray
                ? 'bg-sky-600 border-sky-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">X-Ray</span>
          </button>

          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded bg-slate-800 border border-slate-700 text-xs">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-slate-300">Explode</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={explodedSlider ?? currentStep.explodedFactor}
              onChange={(e) => setExplodedSlider(Number(e.target.value))}
              className="w-24 accent-sky-500"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setExplodedSlider(null);
              setAutoPlay((p) => {
                if (!p && stepIdx >= REPAIR_STEPS.length - 1) setStepIdx(0);
                return !p;
              });
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 cursor-pointer"
          >
            {autoPlay ? (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-400" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Auto-Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            title="Reassemble & Reset"
            onClick={() => {
              setAutoPlay(false);
              setExplodedSlider(null);
              setXray(false);
              setStepIdx(0);
              camTransitionRef.current = {
                active: true,
                pos: new THREE.Vector3(...REPAIR_STEPS[0].camPos),
                target: new THREE.Vector3(...REPAIR_STEPS[0].camTarget),
              };
            }}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 3-Column Interactive Studio */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Step List */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-800 bg-slate-900/95 min-h-0">
          <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Disassembly Steps</span>
            <span className="text-sky-400 tabular-nums">{progressPct}%</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {REPAIR_STEPS.map((s) => {
              const active = s.index === stepIdx;
              const done = s.index < stepIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setExplodedSlider(null);
                    setStepIdx(s.index);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-start gap-2 cursor-pointer ${
                    active
                      ? 'bg-sky-600/20 border border-sky-500/70 text-white'
                      : done
                      ? 'bg-slate-800/40 border border-transparent text-slate-300 hover:bg-slate-800'
                      : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      active
                        ? 'bg-sky-500 text-white'
                        : done
                        ? 'bg-emerald-600/80 text-white'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {s.index}
                  </span>
                  <span className="leading-snug font-medium">{s.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Interactive 3D Viewport */}
        <main className="relative flex-1 min-w-0 bg-[#0b1220]">
          <div ref={containerRef} className="w-full h-full" />

          {/* Hover component badge */}
          {hoveredPart && (
            <div className="pointer-events-none absolute top-4 left-4 px-2.5 py-1 rounded bg-slate-900/90 border border-sky-500/60 text-xs font-medium text-sky-200 shadow-lg">
              Click to inspect: {partLabelMap[hoveredPart as PartId] ?? hoveredPart}
            </div>
          )}

          {/* Subtle bottom orbit hint */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/75 border border-white/10 text-[10.5px] text-slate-300 tracking-wide whitespace-nowrap">
            Drag to orbit · Scroll to zoom · Click any part to jump to step
          </div>
        </main>

        {/* Right Repair Instructions Inspector */}
        <aside className="w-80 shrink-0 border-l border-slate-800 bg-slate-900/95 flex flex-col min-h-0">
          <div className="p-4 border-b border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider">
                Step {currentStep.index} of {REPAIR_STEPS.length - 1}
              </span>
              <span
                className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                  currentStep.difficulty === 'Easy'
                    ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/50'
                    : currentStep.difficulty === 'Moderate'
                    ? 'bg-amber-950/70 text-amber-300 border border-amber-700/50'
                    : 'bg-red-950/70 text-red-300 border border-red-700/50'
                }`}
              >
                {currentStep.difficulty}
              </span>
            </div>
            <h2 className="text-base font-semibold text-white leading-snug">
              {currentStep.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1">{currentStep.subtitle}</p>

            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {/* Tools Required */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                <Wrench className="w-3.5 h-3.5" />
                <span>Tools</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentStep.tools.map((tool) => (
                  <span
                    key={tool}
                    className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 text-[11px]"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            {/* Color-coded Screw Map */}
            {currentStep.screws && currentStep.screws.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Screws
                </div>
                <div className="space-y-1.5">
                  {currentStep.screws.map((sc) => (
                    <div
                      key={`${sc.driver}-${sc.length}`}
                      className="flex items-center gap-2.5 p-2 rounded bg-slate-800/60 border border-slate-700/70"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: sc.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-white">
                          {sc.count}× {sc.length}{' '}
                          <span className="text-slate-400 font-normal">({sc.driver})</span>
                        </div>
                        {sc.note && (
                          <div className="text-[10.5px] text-slate-400">{sc.note}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step Instructions */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Procedure
              </div>
              <ol className="space-y-2 text-slate-200 leading-relaxed list-decimal list-inside">
                {currentStep.instructions.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
            </div>

            {/* Warning */}
            {currentStep.warning && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 p-3 flex items-start gap-2.5 text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <p className="text-[11.5px] leading-snug">{currentStep.warning}</p>
              </div>
            )}

            {/* Reference Links to User-Provided iFixit Pages */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                iFixit References
              </div>
              <a
                href={IFIXIT_GUIDE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-slate-800/70 hover:bg-slate-800 border border-slate-700 text-sky-300 text-[11.5px]"
              >
                <span>Logic Board Replacement (#142562)</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <a
                href={IFIXIT_DEVICE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-slate-800/70 hover:bg-slate-800 border border-slate-700 text-sky-300 text-[11.5px]"
              >
                <span>MacBook Air 13&quot; Late 2020 Hub</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <p className="text-[10.5px] text-slate-500 leading-snug pt-0.5">
                3D parts use procedural PBR textures modeled after the A2337 layout; open
                the iFixit links above for original teardown photography.
              </p>
            </div>
          </div>

          {/* Prev / Next Navigation */}
          <div className="p-3 border-t border-slate-800 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => {
                setAutoPlay(false);
                setExplodedSlider(null);
                setStepIdx((i) => Math.max(0, i - 1));
              }}
              className="flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <button
              type="button"
              disabled={stepIdx === REPAIR_STEPS.length - 1}
              onClick={() => {
                setAutoPlay(false);
                setExplodedSlider(null);
                setStepIdx((i) => Math.min(REPAIR_STEPS.length - 1, i + 1));
              }}
              className="flex items-center justify-center gap-1 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-35 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
