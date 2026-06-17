import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Fuel,
  Hammer,
  Mountain,
  RotateCcw,
  Snowflake,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BASE_O2_DRAIN_PER_SEC,
  COLONY_MODULES,
  ColonyModuleId,
  INITIAL_COLONY_BUILT,
  INITIAL_COLONY_RESOURCES,
} from './stage3Config';
import { createLunarScene, LunarSceneHandle } from './stage3Scene';

interface Stage3ColonyViewProps {
  paused: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onBackToStage1: () => void;
  onBackToStage2: () => void;
}

type Stage3Phase = 'descent' | 'colony' | 'won' | 'crashed' | 'noOxygen';

const LUNAR_GRAVITY = 2.6;
const THRUST_ACCEL = 6.2;
const SAFE_TOUCHDOWN_SPEED = 7.8;

function playStage3Sfx(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  muted: boolean,
  kind: 'touchdown' | 'crash' | 'build' | 'harvest' | 'win'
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

    if (kind === 'harvest') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === 'build') {
      [392, 523, 659].forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.1, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.24);
      });
    } else if (kind === 'touchdown' || kind === 'win') {
      const notes = kind === 'win' ? [392, 523, 659, 784, 1046] : [262, 330, 392];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.09);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, now + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.34);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.36);
      });
    } else if (kind === 'crash') {
      const bufSize = Math.floor(ctx.sampleRate * 0.55);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
      const n = ctx.createBufferSource();
      n.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(850, now);
      lp.frequency.exponentialRampToValueAtTime(90, now + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      n.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.55);
    }
  } catch {
    // Ignore audio errors
  }
}

export function Stage3ColonyView({
  paused,
  muted,
  onToggleMute,
  onBackToStage1,
  onBackToStage2,
}: Stage3ColonyViewProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LunarSceneHandle | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<Stage3Phase>('descent');
  const [altitude, setAltitude] = useState(32);
  const [vertSpeed, setVertSpeed] = useState(0);
  const [landFuel, setLandFuel] = useState(100);
  const [padDist, setPadDist] = useState(4);

  const [oxygen, setOxygen] = useState(100);
  const [resources, setResources] = useState(INITIAL_COLONY_RESOURCES);
  const [built, setBuilt] = useState<Record<ColonyModuleId, boolean>>(INITIAL_COLONY_BUILT);
  const [hovered, setHovered] = useState<string | null>(null);

  const pausedRef = useRef(paused);
  const phaseRef = useRef<Stage3Phase>(phase);
  const builtRef = useRef(built);
  const mutedRef = useRef(muted);
  const resetLandingRef = useRef<() => void>(() => {});

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    builtRef.current = built;
  }, [built]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // Colony production & O2 balance
  const colonyStats = useMemo(() => {
    let powerNet = 10; // Base lander battery
    let grossO2 = 0;
    let iceRate = 0.2;
    let regolithRate = 0.35;

    COLONY_MODULES.forEach((m) => {
      if (!built[m.id]) return;
      powerNet += m.powerDelta;
      grossO2 += m.o2Rate;
      iceRate += m.iceGen ?? 0;
      regolithRate += m.regolithGen ?? 0;
    });

    const efficiency = powerNet >= 0 ? 1 : 0.45;
    const netO2 = grossO2 * efficiency - BASE_O2_DRAIN_PER_SEC;
    const builtCount = COLONY_MODULES.filter((m) => built[m.id]).length;
    return { powerNet, efficiency, netO2, iceRate: iceRate * efficiency, regolithRate: regolithRate * efficiency, builtCount };
  }, [built]);

  // Colony survival tick loop (10 Hz)
  useEffect(() => {
    if (phase !== 'colony') return;
    const id = window.setInterval(() => {
      if (pausedRef.current) return;
      setResources((prev) => ({
        regolith: prev.regolith + colonyStats.regolithRate * 0.1,
        ice: prev.ice + colonyStats.iceRate * 0.1,
      }));
      setOxygen((prev) => {
        const next = Math.max(0, Math.min(100, prev + colonyStats.netO2 * 0.1));
        if (next <= 0 && phaseRef.current === 'colony') {
          setPhase('noOxygen');
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, colonyStats]);

  // Win check when all 5 colony modules are online
  useEffect(() => {
    if (phase === 'colony' && colonyStats.builtCount === COLONY_MODULES.length) {
      setPhase('won');
      playStage3Sfx(audioCtxRef, muted, 'win');
    }
  }, [phase, colonyStats.builtCount, muted]);

  const harvestResource = (kind: 'regolith' | 'ice') => {
    if (phaseRef.current !== 'colony') return;
    playStage3Sfx(audioCtxRef, mutedRef.current, 'harvest');
    setResources((prev) => ({
      regolith: prev.regolith + (kind === 'regolith' ? 5 : 0),
      ice: prev.ice + (kind === 'ice' ? 4 : 0),
    }));
  };

  const buildModule = (id: ColonyModuleId) => {
    if (phase !== 'colony' || built[id]) return;
    const def = COLONY_MODULES.find((m) => m.id === id);
    if (!def) return;
    if (resources.regolith < def.regolithCost || resources.ice < def.iceCost) return;
    setResources((prev) => ({
      regolith: prev.regolith - def.regolithCost,
      ice: prev.ice - def.iceCost,
    }));
    setBuilt((prev) => ({ ...prev, [id]: true }));
    playStage3Sfx(audioCtxRef, muted, 'build');
  };

  const buildModuleRef = useRef(buildModule);
  buildModuleRef.current = buildModule;
  const harvestRef = useRef(harvestResource);
  harvestRef.current = harvestResource;

  const startColonyFresh = () => {
    setBuilt(INITIAL_COLONY_BUILT);
    setResources(INITIAL_COLONY_RESOURCES);
    setOxygen(100);
    setPhase('colony');
  };

  // Mount Three.js Lunar Landing & Colony scene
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
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020617);
    scene.fog = new THREE.FogExp2(0x111827, 0.004);

    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.5,
      320
    );
    camera.position.set(0, 22, 34);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 12;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(0, 12, 0);
    controls.enabled = false;

    scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x27272a, 0.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.35);
    sun.position.set(45, 52, 36);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    scene.add(sun);

    const lunar = createLunarScene();
    sceneRef.current = lunar;
    scene.add(lunar.root);

    // Input for descent
    const pressed = new Set<string>();
    const prevent = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    const onKeyDown = (e: KeyboardEvent) => {
      if (prevent.has(e.code)) e.preventDefault();
      pressed.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => pressed.delete(e.code);
    const onBlur = () => pressed.clear();
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // Clickable 3D outcrops & colony pads
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt = { x: 0, y: 0 };

    const pick = (cx: number, cy: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((cx - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.y = -((cy - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(lunar.clickableMeshes, false);
      if (hits.length === 0) return null;
      return hits[0].object.userData;
    };

    const onPtrMove = (e: PointerEvent) => {
      if (phaseRef.current !== 'colony') {
        setHovered(null);
        return;
      }
      const data = pick(e.clientX, e.clientY);
      if (data?.harvest) setHovered(`harvest:${data.harvest}`);
      else if (data?.colonyModule) setHovered(`build:${data.colonyModule}`);
      else setHovered(null);
      renderer.domElement.style.cursor = data ? 'pointer' : 'grab';
    };
    const onPtrDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onPtrUp = (e: PointerEvent) => {
      if (phaseRef.current !== 'colony') return;
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 5) return;
      const data = pick(e.clientX, e.clientY);
      if (!data) return;
      if (data.harvest) harvestRef.current(data.harvest);
      else if (data.colonyModule) buildModuleRef.current(data.colonyModule);
    };

    renderer.domElement.addEventListener('pointermove', onPtrMove);
    renderer.domElement.addEventListener('pointerdown', onPtrDown);
    renderer.domElement.addEventListener('pointerup', onPtrUp);

    // Descent physics state
    const landerPos = new THREE.Vector3(5.5, 32, -2.5);
    const landerVel = new THREE.Vector3(-0.6, -1.2, 0.25);
    let fuel = 100;
    let roll = 0;
    let pitch = 0;

    const resetLanding = () => {
      landerPos.set(5.5, 32, -2.5);
      landerVel.set(-0.6, -1.2, 0.25);
      fuel = 100;
      roll = 0;
      pitch = 0;
      controls.enabled = false;
      setPhase('descent');
      setBuilt(INITIAL_COLONY_BUILT);
      setResources(INITIAL_COLONY_RESOURCES);
      setOxygen(100);
      setAltitude(32);
      setVertSpeed(-1.2);
      setLandFuel(100);
      setPadDist(Math.round(Math.hypot(5.5, -2.5)));
    };
    resetLandingRef.current = resetLanding;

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
    let hudTimer = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let thrusting = false;
      if (!pausedRef.current) {
        elapsed += dt;

        if (phaseRef.current === 'descent') {
          let ax = 0;
          let az = 0;
          if (pressed.has('KeyA') || pressed.has('ArrowLeft')) ax -= 1;
          if (pressed.has('KeyD') || pressed.has('ArrowRight')) ax += 1;
          if (pressed.has('KeyW') || pressed.has('ArrowUp')) az -= 1;
          if (pressed.has('KeyS') || pressed.has('ArrowDown')) az += 1;

          const wantThrust =
            pressed.has('Space') || pressed.has('ShiftLeft') || pressed.has('ShiftRight');
          thrusting = wantThrust && fuel > 0.5;

          landerVel.y -= LUNAR_GRAVITY * dt;
          if (thrusting) {
            landerVel.y += THRUST_ACCEL * dt;
            fuel = Math.max(0, fuel - dt * 11.5);
          }

          landerVel.x += ax * 4.8 * dt;
          landerVel.z += az * 4.8 * dt;
          landerVel.x *= Math.exp(-1.1 * dt);
          landerVel.z *= Math.exp(-1.1 * dt);

          landerPos.addScaledVector(landerVel, dt);
          landerPos.x = THREE.MathUtils.clamp(landerPos.x, -26, 26);
          landerPos.z = THREE.MathUtils.clamp(landerPos.z, -26, 26);

          roll = THREE.MathUtils.lerp(roll, -ax * 0.16, Math.min(1, dt * 6));
          pitch = THREE.MathUtils.lerp(pitch, az * 0.16, Math.min(1, dt * 6));

          if (landerPos.y <= 0) {
            const impactSpeed = Math.abs(landerVel.y);
            landerPos.y = 0;
            landerVel.set(0, 0, 0);
            roll = 0;
            pitch = 0;
            lunar.spawnDustBurst(landerPos, 24, 13);

            if (impactSpeed <= SAFE_TOUCHDOWN_SPEED) {
              playStage3Sfx(audioCtxRef, mutedRef.current, 'touchdown');
              controls.enabled = true;
              setPhase('colony');
            } else {
              playStage3Sfx(audioCtxRef, mutedRef.current, 'crash');
              setPhase('crashed');
            }
          }

          // Smooth descent camera framing lander + landing ring below
          camera.position.lerp(
            new THREE.Vector3(landerPos.x * 0.45, Math.max(9, landerPos.y * 0.6 + 9), landerPos.z * 0.45 + 32),
            Math.min(1, dt * 4)
          );
          camera.lookAt(landerPos.x * 0.6, Math.max(3, landerPos.y * 0.45), landerPos.z * 0.6);
        } else {
          // Colony phase: OrbitControls let player inspect & click pads around their base
          controls.enabled = true;
          controls.target.lerp(new THREE.Vector3(0, 2.5, 0), Math.min(1, dt * 3));
          controls.update();
        }

        lunar.update(
          dt,
          elapsed,
          phaseRef.current,
          landerPos,
          roll,
          pitch,
          thrusting,
          builtRef.current
        );
      }

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.08 && phaseRef.current === 'descent') {
        hudTimer = 0;
        setAltitude(Math.max(0, Math.round(landerPos.y)));
        setVertSpeed(Number(landerVel.y.toFixed(1)));
        setLandFuel(Math.round(fuel));
        setPadDist(Math.round(Math.hypot(landerPos.x, landerPos.z)));
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('pointermove', onPtrMove);
      renderer.domElement.removeEventListener('pointerdown', onPtrDown);
      renderer.domElement.removeEventListener('pointerup', onPtrUp);
      lunar.dispose();
      renderer.dispose();
      sceneRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const o2Critical = oxygen <= 30 && phase === 'colony';

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-slate-950 text-white select-none">
      <div ref={containerRef} className="w-full h-full" />

      {/* Low oxygen subtle red pulse border */}
      {o2Critical && (
        <div
          className="pointer-events-none fixed inset-0 animate-pulse"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.55)',
          }}
        />
      )}

      {/* Top Header */}
      <header className="fixed top-0 inset-x-0 h-14 px-4 bg-slate-950/80 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-1 text-[11px] bg-white/5 rounded-full p-0.5 border border-white/10">
            <button
              type="button"
              onClick={onBackToStage1}
              className="px-2.5 py-1 rounded-full text-emerald-300 hover:bg-white/10 cursor-pointer"
            >
              ✓ 1 · Build Ship
            </button>
            <button
              type="button"
              onClick={onBackToStage2}
              className="px-2.5 py-1 rounded-full text-emerald-300 hover:bg-white/10 cursor-pointer"
            >
              ✓ 2 · Flight
            </button>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 text-white font-semibold">
              3 · Colony
            </span>
          </div>
          <span className="lg:hidden text-xs font-bold text-emerald-300">
            STAGE 3 · {phase === 'descent' ? 'LANDING' : 'COLONY'}
          </span>
        </div>

        {/* Live Telemetry */}
        {phase === 'descent' ? (
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="px-2.5 py-1 rounded bg-white/5 border border-white/10">
              ALT <strong className="text-sky-300 tabular-nums">{altitude}m</strong>
            </span>
            <span
              className={`px-2.5 py-1 rounded border ${
                Math.abs(vertSpeed) > SAFE_TOUCHDOWN_SPEED
                  ? 'bg-red-950/80 border-red-500/60 text-red-300'
                  : 'bg-white/5 border-white/10 text-emerald-300'
              }`}
            >
              VS <strong className="tabular-nums">{vertSpeed} m/s</strong>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 border border-white/10">
              <Fuel className="w-3.5 h-3.5 text-amber-300" />
              <strong className="tabular-nums">{landFuel}%</strong>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono">
            <span
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border font-bold ${
                o2Critical
                  ? 'bg-red-950/80 border-red-500 text-red-300'
                  : 'bg-sky-950/60 border-sky-500/40 text-sky-200'
              }`}
            >
              <Wind className="w-3.5 h-3.5" /> O₂ {Math.round(oxygen)}%
              <span className="text-[10px] font-normal opacity-80">
                ({colonyStats.netO2 >= 0 ? '+' : ''}
                {colonyStats.netO2.toFixed(1)}/s)
              </span>
            </span>
            <span className="px-2 py-1 rounded bg-white/5 border border-white/10">
              REG <strong>{Math.floor(resources.regolith)}</strong>
            </span>
            <span className="px-2 py-1 rounded bg-white/5 border border-white/10 text-sky-300">
              ICE <strong>{Math.floor(resources.ice)}</strong>
            </span>
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded border ${
                colonyStats.powerNet < 0
                  ? 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                  : 'bg-white/5 border-white/10 text-yellow-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" /> {colonyStats.powerNet >= 0 ? '+' : ''}
              {colonyStats.powerNet}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          className="p-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </header>

      {/* Descent Controls Hint */}
      {phase === 'descent' && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-xs text-center font-mono z-10">
          <div className="text-sky-200 font-semibold mb-0.5 flex items-center justify-center gap-2">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            HOLD SPACE / SHIFT FOR RETRO-THRUST · TOUCHDOWN ≤ {SAFE_TOUCHDOWN_SPEED} m/s
          </div>
          <div className="text-[10.5px] text-slate-400">
            WASD / Arrows: drift over pad ({padDist} m off-center) · Esc: Pause
          </div>
        </div>
      )}

      {/* Colony Quick Harvest & Blueprint Sidebar */}
      {phase === 'colony' && (
        <aside className="fixed right-3 top-17 bottom-3 w-72 bg-slate-950/80 backdrop-blur-md border border-white/10 rounded-xl flex flex-col overflow-hidden z-10">
          <div className="p-3 border-b border-white/10">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5 text-emerald-400" />
                Colony Modules
              </span>
              <span className="text-xs font-mono text-emerald-300">
                {colonyStats.builtCount} / {COLONY_MODULES.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => harvestResource('regolith')}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/60 text-[11px] font-semibold cursor-pointer"
              >
                <Mountain className="w-3.5 h-3.5 text-slate-300" /> +5 Regolith
              </button>
              <button
                type="button"
                onClick={() => harvestResource('ice')}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-sky-500/40 text-[11px] font-semibold text-sky-200 cursor-pointer"
              >
                <Snowflake className="w-3.5 h-3.5 text-sky-400" /> +4 Ice
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {COLONY_MODULES.map((m) => {
              const isBuilt = built[m.id];
              const affordable =
                !isBuilt &&
                resources.regolith >= m.regolithCost &&
                resources.ice >= m.iceCost;
              return (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-lg border ${
                    isBuilt
                      ? 'bg-emerald-950/35 border-emerald-500/40'
                      : affordable
                      ? 'bg-slate-800/80 border-sky-400/50'
                      : 'bg-slate-900/55 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{m.name}</span>
                    {isBuilt && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-[10.5px] text-slate-400 mt-0.5">{m.description}</p>
                  {!isBuilt && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex gap-2 text-[10.5px] font-mono">
                        <span
                          className={
                            resources.regolith >= m.regolithCost
                              ? 'text-emerald-300'
                              : 'text-red-300'
                          }
                        >
                          {m.regolithCost} REG
                        </span>
                        <span
                          className={
                            resources.ice >= m.iceCost ? 'text-sky-300' : 'text-red-300'
                          }
                        >
                          {m.iceCost} ICE
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => buildModule(m.id)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                          affordable
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-white cursor-pointer'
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
        </aside>
      )}

      {hovered && phase === 'colony' && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/90 border border-sky-400/50 text-xs text-sky-200 z-10">
          Click: {hovered.replace('harvest:', 'Mine ').replace('build:', 'Deploy ')}
        </div>
      )}

      {/* Crashed Modal */}
      {phase === 'crashed' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6">
          <div className="w-full max-w-md rounded-2xl border border-red-500/50 bg-slate-900/95 p-6 text-center shadow-2xl">
            <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-2" />
            <h2 className="text-xl font-bold text-red-400">Hard Landing!</h2>
            <p className="text-sm text-slate-300 mt-1.5">
              Touchdown velocity exceeded {SAFE_TOUCHDOWN_SPEED} m/s. Fire retro-thrusters
              earlier with <strong>Space</strong> or <strong>Shift</strong>.
            </p>
            <button
              type="button"
              onClick={() => resetLandingRef.current()}
              className="mt-5 px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Retry Landing
            </button>
          </div>
        </div>
      )}

      {/* Oxygen Depleted Modal */}
      {phase === 'noOxygen' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6">
          <div className="w-full max-w-md rounded-2xl border border-red-500/50 bg-slate-900/95 p-6 text-center shadow-2xl">
            <Wind className="w-10 h-10 text-red-400 mx-auto mb-2" />
            <h2 className="text-xl font-bold text-red-400">Oxygen Depleted</h2>
            <p className="text-sm text-slate-300 mt-1.5">
              The crew ran out of O₂ with {colonyStats.builtCount}/5 colony modules built.
              Prioritize the <strong>Solar Farm</strong> and <strong>O₂ Electrolyzer</strong>{' '}
              first!
            </p>
            <button
              type="button"
              onClick={startColonyFresh}
              className="mt-5 px-5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Retry Colony Setup
            </button>
          </div>
        </div>
      )}

      {/* Victory Modal */}
      {phase === 'won' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6">
          <div className="w-full max-w-md rounded-2xl border border-emerald-400/55 bg-slate-900/95 p-6 text-center shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center mb-3">
              <Trophy className="w-7 h-7 text-emerald-300" />
            </div>
            <h2 className="text-2xl font-bold text-white">Moon Colony Established!</h2>
            <p className="text-sm text-slate-300 mt-1.5">
              All 5 colony modules are online and self-sustaining with{' '}
              <strong>{Math.round(oxygen)}% O₂</strong> remaining. You completed all 3
              stages of the mission!
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={onBackToStage1}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-sm font-semibold text-white cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-4 py-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white cursor-pointer"
              >
                Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
