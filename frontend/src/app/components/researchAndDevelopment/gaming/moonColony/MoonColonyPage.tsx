import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CheckCircle2,
  Cpu,
  Flame,
  Fuel,
  Hammer,
  Lock,
  Pickaxe,
  Rocket,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { PauseMenu } from '../PauseMenu';
import {
  canAfford,
  deductCost,
  FACILITIES,
  getFacilityCost,
  INITIAL_FACILITIES,
  INITIAL_MODULES,
  INITIAL_RESOURCES,
  RESOURCE_META,
  ROCKET_MODULES,
} from './stage1Config';
import { createLaunchpadScene, LaunchpadSceneHandle } from './stage1Scene';
import { Stage2FlightView } from './Stage2FlightView';
import { Stage3ColonyView } from './Stage3ColonyView';
import { FacilityId, ResourceKey, ResourceMap, RocketModuleId, StageId } from './types';

function playSynthTone(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  muted: boolean,
  kind: 'mine' | 'build' | 'launch'
) {
  if (muted || typeof window === 'undefined') return;
  try {
    if (!ctxRef.current) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctxRef.current = new Ctor();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    if (kind === 'mine') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === 'build') {
      [330, 495, 660].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.1, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.24);
      });
    } else if (kind === 'launch') {
      const bufSize = Math.floor(ctx.sampleRate * 2.6);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(180, now);
      lp.frequency.linearRampToValueAtTime(620, now + 1.2);
      lp.frequency.exponentialRampToValueAtTime(140, now + 2.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.5);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.55);
      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + 2.6);
    }
  } catch {
    // Ignore audio errors
  }
}

export function MoonColonyPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneHandleRef = useRef<LaunchpadSceneHandle | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [activeStage, setActiveStage] = useState<StageId>(1);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [resources, setResources] = useState<ResourceMap>(INITIAL_RESOURCES);
  const [facilities, setFacilities] = useState<Record<FacilityId, number>>(INITIAL_FACILITIES);
  const [modulesBuilt, setModulesBuilt] = useState<Record<RocketModuleId, boolean>>(INITIAL_MODULES);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [launchActive, setLaunchActive] = useState(false);
  const [stageComplete, setStageComplete] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const pausedRef = useRef(paused);
  const modulesRef = useRef(modulesBuilt);
  const facilitiesRef = useRef(facilities);
  const launchActiveRef = useRef(launchActive);
  const launchElapsedRef = useRef(0);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    modulesRef.current = modulesBuilt;
  }, [modulesBuilt]);
  useEffect(() => {
    facilitiesRef.current = facilities;
  }, [facilities]);
  useEffect(() => {
    launchActiveRef.current = launchActive;
  }, [launchActive]);

  // Compute live production rates & energy efficiency
  const production = useMemo(() => {
    const grossEnergy = facilities.solar * 4;
    const totalDraw = FACILITIES.reduce(
      (sum, f) => sum + (f.energyDraw ?? 0) * facilities[f.id],
      0
    );
    const efficiency = totalDraw <= 0 ? 1 : Math.min(1, grossEnergy / totalDraw);

    const rates: ResourceMap = { ore: 0, alloy: 0, fuel: 0, circuits: 0, energy: grossEnergy - totalDraw };
    FACILITIES.forEach((f) => {
      const count = facilities[f.id];
      if (count <= 0) return;
      (Object.keys(f.output) as ResourceKey[]).forEach((k) => {
        if (k === 'energy') return;
        rates[k] += (f.output[k] ?? 0) * count * efficiency;
      });
    });

    return { rates, grossEnergy, totalDraw, efficiency };
  }, [facilities]);

  // Resource tick loop (runs smoothly at 10 Hz)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausedRef.current || launchActiveRef.current) return;
      setResources((prev) => ({
        ore: prev.ore + production.rates.ore * 0.1,
        alloy: prev.alloy + production.rates.alloy * 0.1,
        fuel: prev.fuel + production.rates.fuel * 0.1,
        circuits: prev.circuits + production.rates.circuits * 0.1,
        energy: Math.max(0, production.grossEnergy - production.totalDraw),
      }));
    }, 100);
    return () => window.clearInterval(id);
  }, [production]);

  // Countdown sequence before rocket ignition
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setLaunchActive(true);
      launchElapsedRef.current = 0;
      playSynthTone(audioCtxRef, muted, 'launch');
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 900);
    return () => window.clearTimeout(t);
  }, [countdown, muted]);

  // Esc pause menu toggle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const manualGather = (kind: 'ore' | 'alloy' | 'fuel' | 'circuits') => {
    if (launchActive || countdown !== null) return;
    sceneHandleRef.current?.pulseNode(kind);
    playSynthTone(audioCtxRef, muted, 'mine');
    setResources((prev) => {
      const next = { ...prev };
      if (kind === 'ore') next.ore += 5;
      else if (kind === 'alloy') next.alloy += 3;
      else if (kind === 'fuel') next.fuel += 3;
      else if (kind === 'circuits') next.circuits += 2;
      return next;
    });
  };

  const manualGatherRef = useRef(manualGather);
  manualGatherRef.current = manualGather;

  // Mount Three.js Earth Launchpad scene (active during Stage 1)
  useEffect(() => {
    if (activeStage !== 1) return;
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
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2d547a);
    scene.fog = new THREE.FogExp2(0x9fb0ba, 0.0052);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.5,
      360
    );
    camera.position.set(28, 22, 34);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 16;
    controls.maxDistance = 72;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(0, 8.5, 0);
    controls.update();

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x7c5840, 0.92));

    const sun = new THREE.DirectionalLight(0xffe7c4, 2.2);
    sun.position.set(42, 46, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const launchpad = createLaunchpadScene();
    sceneHandleRef.current = launchpad;
    scene.add(launchpad.group);

    // Raycast clickable 3D resource nodes
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };

    const pickResource = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(launchpad.clickableMeshes, false);
      if (hits.length === 0) return null;
      return hits[0].object.userData.resource as
        | 'ore'
        | 'alloy'
        | 'fuel'
        | 'circuits'
        | undefined;
    };

    const onMove = (e: PointerEvent) => {
      const res = pickResource(e.clientX, e.clientY);
      setHoveredNode(res ?? null);
      renderer.domElement.style.cursor = res ? 'pointer' : 'grab';
    };
    const onDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 5) return;
      const res = pickResource(e.clientX, e.clientY);
      if (res) manualGatherRef.current(res);
    };

    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let elapsed = 0;
    let lastTime = performance.now();
    let completeTriggered = false;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pausedRef.current) {
        elapsed += dt;
        if (launchActiveRef.current) {
          launchElapsedRef.current += dt;
          controls.target.y = THREE.MathUtils.lerp(
            controls.target.y,
            8.5 + Math.min(launchElapsedRef.current * 8.5, 42),
            Math.min(1, dt * 3)
          );
          if (launchElapsedRef.current >= 4.2 && !completeTriggered) {
            completeTriggered = true;
            setStageComplete(true);
          }
        } else {
          completeTriggered = false;
        }
        launchpad.update(
          dt,
          elapsed,
          modulesRef.current,
          facilitiesRef.current,
          launchActiveRef.current,
          launchElapsedRef.current
        );
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      launchpad.dispose();
      renderer.dispose();
      sceneHandleRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeStage]);

  const buyFacility = (id: FacilityId) => {
    const def = FACILITIES.find((f) => f.id === id);
    if (!def) return;
    const cost = getFacilityCost(def, facilities[id]);
    if (!canAfford(resources, cost)) return;
    setResources((prev) => deductCost(prev, cost));
    setFacilities((prev) => ({ ...prev, [id]: prev[id] + 1 }));
    playSynthTone(audioCtxRef, muted, 'build');
  };

  const buildModule = (id: RocketModuleId) => {
    const def = ROCKET_MODULES.find((m) => m.id === id);
    if (!def || modulesBuilt[id]) return;
    if (!canAfford(resources, def.cost)) return;
    setResources((prev) => deductCost(prev, def.cost));
    setModulesBuilt((prev) => ({ ...prev, [id]: true }));
    playSynthTone(audioCtxRef, muted, 'build');
  };

  const builtCount = ROCKET_MODULES.filter((m) => modulesBuilt[m.id]).length;
  const allModulesBuilt = builtCount === ROCKET_MODULES.length;

  const resetStage1 = () => {
    setResources(INITIAL_RESOURCES);
    setFacilities(INITIAL_FACILITIES);
    setModulesBuilt(INITIAL_MODULES);
    setCountdown(null);
    setLaunchActive(false);
    setStageComplete(false);
    launchElapsedRef.current = 0;
  };

  const nodeLabels: Record<string, string> = {
    ore: 'Titanium Ore Outcrop (+5 ORE)',
    alloy: 'Arc Smelter (+3 ALY)',
    fuel: 'Cryo Tanks (+3 FUEL)',
    circuits: 'Chip Fab (+2 CHIP)',
  };

  if (activeStage === 2) {
    return (
      <>
        <Stage2FlightView
          paused={paused}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onBackToStage1={() => {
            setStageComplete(false);
            setLaunchActive(false);
            launchElapsedRef.current = 0;
            setActiveStage(1);
          }}
          onStartStage3={() => setActiveStage(3)}
        />
        <PauseMenu open={paused} onContinue={() => setPaused(false)} />
      </>
    );
  }

  if (activeStage === 3) {
    return (
      <>
        <Stage3ColonyView
          paused={paused}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onBackToStage1={() => {
            setStageComplete(false);
            setLaunchActive(false);
            launchElapsedRef.current = 0;
            setActiveStage(1);
          }}
          onBackToStage2={() => setActiveStage(2)}
        />
        <PauseMenu open={paused} onContinue={() => setPaused(false)} />
      </>
    );
  }

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* Full-viewport 3D Earth Launchpad */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Mission Telemetry Bar */}
      <header className="fixed top-0 inset-x-0 h-14 px-4 bg-slate-950/80 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <Rocket className="w-5 h-5 text-orange-400" />
            <span className="font-bold text-sm tracking-wide text-white hidden sm:inline">
              MOON COLONY
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-1 text-[11px] bg-white/5 rounded-full p-0.5 border border-white/10">
            <span className="px-2.5 py-1 rounded-full bg-orange-500/90 text-white font-semibold">
              1 · Build Ship
            </span>
            <button
              type="button"
              onClick={() => setActiveStage(2)}
              className="px-2.5 py-1 rounded-full text-sky-300 hover:bg-white/10 flex items-center gap-1 cursor-pointer"
              title="Jump straight to Stage 2: Lunar Flight"
            >
              <Rocket className="w-3 h-3" /> 2 · Flight
            </button>
            <button
              type="button"
              onClick={() => setActiveStage(3)}
              className="px-2.5 py-1 rounded-full text-emerald-300 hover:bg-white/10 flex items-center gap-1 cursor-pointer"
              title="Jump straight to Stage 3: Landing & Colony"
            >
              3 · Colony
            </button>
          </div>
        </div>

        {/* Live Resource Bar */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono">
          {(['ore', 'alloy', 'fuel', 'circuits'] as ResourceKey[]).map((key) => (
            <div
              key={key}
              className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/5 border border-white/10"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: RESOURCE_META[key].color }}
              />
              <span className="text-slate-400 hidden sm:inline text-[10px]">
                {RESOURCE_META[key].short}
              </span>
              <span className="font-bold text-white tabular-nums">
                {Math.floor(resources[key])}
              </span>
              {production.rates[key] > 0 && (
                <span className="text-[10px] text-emerald-400 hidden md:inline">
                  +{production.rates[key].toFixed(1)}/s
                </span>
              )}
            </div>
          ))}

          <div
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] ${
              production.efficiency < 1
                ? 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                : 'bg-white/5 border-white/10 text-yellow-300'
            }`}
            title={`Power output ${production.grossEnergy} / demand ${production.totalDraw}`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="font-bold tabular-nums">
              {Math.round(production.efficiency * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Left Panel: Manual Gather & Automation Facilities */}
      {!launchActive && (
        <aside className="fixed left-3 top-17 bottom-3 w-64 sm:w-72 bg-slate-950/78 backdrop-blur-md border border-white/10 rounded-xl flex flex-col overflow-hidden z-10">
          <div className="p-3 border-b border-white/10">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Quick Harvest (or click 3D nodes)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => manualGather('ore')}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold cursor-pointer active:scale-95 transition"
              >
                <Pickaxe className="w-3.5 h-3.5 text-slate-300" /> +5 Ore
              </button>
              <button
                type="button"
                onClick={() => manualGather('alloy')}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold cursor-pointer active:scale-95 transition"
              >
                <Flame className="w-3.5 h-3.5 text-orange-300" /> +3 Alloy
              </button>
              <button
                type="button"
                onClick={() => manualGather('fuel')}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold cursor-pointer active:scale-95 transition"
              >
                <Fuel className="w-3.5 h-3.5 text-sky-400" /> +3 Fuel
              </button>
              <button
                type="button"
                onClick={() => manualGather('circuits')}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold cursor-pointer active:scale-95 transition"
              >
                <Cpu className="w-3.5 h-3.5 text-amber-400" /> +2 Chip
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              Automation Facilities
            </div>
            {FACILITIES.map((def) => {
              const owned = facilities[def.id];
              const cost = getFacilityCost(def, owned);
              const affordable = canAfford(resources, cost);
              return (
                <button
                  key={def.id}
                  type="button"
                  disabled={!affordable}
                  onClick={() => buyFacility(def.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                    affordable
                      ? 'bg-slate-800/80 hover:bg-slate-700/90 border-white/15 cursor-pointer'
                      : 'bg-slate-900/50 border-white/5 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{def.name}</span>
                    <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-sky-300">
                      ×{owned}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-400 mt-0.5">{def.description}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10.5px] font-mono text-slate-300">
                    {(Object.keys(cost) as ResourceKey[]).map((k) => (
                      <span
                        key={k}
                        className={resources[k] >= (cost[k] ?? 0) ? 'text-emerald-300' : 'text-red-300'}
                      >
                        {cost[k]} {RESOURCE_META[k].short}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Right Panel: Rocket Assembly Modules */}
      {!launchActive && (
        <aside className="fixed right-3 top-17 bottom-3 w-64 sm:w-72 bg-slate-950/78 backdrop-blur-md border border-white/10 rounded-xl flex flex-col overflow-hidden z-10">
          <div className="p-3 border-b border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5 text-orange-400" />
                Lunar Ship Assembly
              </span>
              <span className="text-xs font-mono text-orange-300">
                {builtCount} / {ROCKET_MODULES.length}
              </span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-orange-500 transition-[width] duration-300"
                style={{ width: `${(builtCount / ROCKET_MODULES.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {ROCKET_MODULES.map((mod) => {
              const built = modulesBuilt[mod.id];
              const affordable = !built && canAfford(resources, mod.cost);
              return (
                <div
                  key={mod.id}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    built
                      ? 'bg-emerald-950/35 border-emerald-500/40'
                      : affordable
                      ? 'bg-slate-800/80 border-orange-400/50'
                      : 'bg-slate-900/55 border-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{mod.name}</span>
                    {built && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-[10.5px] text-slate-400 mt-0.5">{mod.description}</p>

                  {!built && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5 text-[10.5px] font-mono">
                        {(Object.keys(mod.cost) as ResourceKey[]).map((k) => (
                          <span
                            key={k}
                            className={
                              resources[k] >= (mod.cost[k] ?? 0)
                                ? 'text-emerald-300'
                                : 'text-red-300'
                            }
                          >
                            {mod.cost[k]} {RESOURCE_META[k].short}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => buildModule(mod.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 transition ${
                          affordable
                            ? 'bg-orange-500 hover:bg-orange-400 text-white cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Build
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-3 border-t border-white/10">
            <button
              type="button"
              disabled={!allModulesBuilt || countdown !== null}
              onClick={() => setCountdown(3)}
              className={`w-full py-2.5 rounded-lg text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition ${
                allModulesBuilt && countdown === null
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white shadow-[0_0_20px_rgba(249,115,22,0.45)] cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Rocket className="w-4 h-4" />
              {countdown !== null
                ? `Launching in ${countdown}...`
                : allModulesBuilt
                ? 'Launch to Moon'
                : 'Complete All 5 Modules'}
            </button>
          </div>
        </aside>
      )}

      {/* Hover node indicator */}
      {hoveredNode && !launchActive && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-slate-950/90 border border-sky-400/50 text-xs font-medium text-sky-200 z-10">
          Click: {nodeLabels[hoveredNode] ?? hoveredNode}
        </div>
      )}

      {/* Big Launch Countdown Overlay */}
      {countdown !== null && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center z-30">
          <div className="text-8xl font-black text-amber-300 drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] tabular-nums animate-pulse">
            {countdown}
          </div>
        </div>
      )}

      {/* Stage 1 Complete Modal */}
      {stageComplete && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-sm p-6">
          <div className="w-full max-w-md rounded-2xl border border-orange-400/40 bg-slate-900/95 p-6 text-center shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center mb-3">
              <Rocket className="w-6 h-6 text-emerald-300" />
            </div>
            <h2 className="text-xl font-bold text-white">Stage 1 Complete!</h2>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              Your lunar spacecraft has cleared the pad and is entering the debris corridor.
              Pilot past broken satellites and orbital junk to reach the Moon!
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setStageComplete(false);
                  setLaunchActive(false);
                  setActiveStage(2);
                }}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-sm font-semibold text-white cursor-pointer"
              >
                Begin Stage 2: Flight →
              </button>
              <button
                type="button"
                onClick={resetStage1}
                className="px-4 py-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white cursor-pointer"
              >
                Replay
              </button>
            </div>
          </div>
        </div>
      )}

      <PauseMenu open={paused} onContinue={() => setPaused(false)} />
    </div>
  );
}
