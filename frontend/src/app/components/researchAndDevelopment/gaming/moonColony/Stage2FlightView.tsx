import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CheckCircle2,
  Flame,
  Rocket,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { createTransitScene, HazardKind } from './stage2Scene';

interface Stage2FlightViewProps {
  paused: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onBackToStage1: () => void;
  onStartStage3: () => void;
  onStage2Complete?: () => void;
}

const TOTAL_DISTANCE_KM = 384400;
const FLIGHT_DURATION_UNITS = 100; // 100 progress units -> Moon arrival (~42-60s depending on boost)
const BOUND_X = 11.2;
const BOUND_Y = 6.8;
const SHIP_RADIUS = 0.95;

interface FlightHud {
  progressPct: number;
  distanceKm: number;
  hull: number;
  boost: number;
  speedKms: number;
  dodged: number;
  elapsedSec: number;
  status: 'flying' | 'won' | 'failed';
  hitFlash: number;
}

function playFlightSfx(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  muted: boolean,
  kind: 'hit' | 'pickup' | 'win'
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

    if (kind === 'hit') {
      const bufSize = Math.floor(ctx.sampleRate * 0.28);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.26);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      noise.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.29);
    } else if (kind === 'pickup') {
      [520, 780].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.11, now + idx * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.18);
      });
    } else if (kind === 'win') {
      [392, 523, 659, 784].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.09);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, now + idx * 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.35);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.38);
      });
    }
  } catch {
    // Ignore audio errors
  }
}

export function Stage2FlightView({
  paused,
  muted,
  onToggleMute,
  onBackToStage1,
  onStartStage3,
  onStage2Complete,
}: Stage2FlightViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  const restartRef = useRef<() => void>(() => {});

  const [hud, setHud] = useState<FlightHud>({
    progressPct: 0,
    distanceKm: TOTAL_DISTANCE_KM,
    hull: 100,
    boost: 100,
    speedKms: 7.8,
    dodged: 0,
    elapsedSec: 0,
    status: 'flying',
    hitFlash: 0,
  });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030712);

    const camera = new THREE.PerspectiveCamera(
      54,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.5,
      360
    );
    camera.position.set(0, 3.8, 12.2);
    camera.lookAt(0, 0.5, -24);

    // Crisp orbital lighting (bright sun + soft blue Earthshine bounce)
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e3a8a, 0.65));
    const sun = new THREE.DirectionalLight(0xfff7ed, 2.3);
    sun.position.set(35, 28, 22);
    scene.add(sun);

    const transit = createTransitScene();
    scene.add(transit.root);

    // Input state
    const pressed = new Set<string>();
    const prevent = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    const onKeyDown = (e: KeyboardEvent) => {
      if (prevent.has(e.code)) e.preventDefault();
      pressed.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressed.delete(e.code);
    };
    const onBlur = () => pressed.clear();

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // Gameplay variables
    let shipX = 0;
    let shipY = 0;
    let velX = 0;
    let velY = 0;
    let roll = 0;
    let pitch = 0;
    let progress = 0;
    let hull = 100;
    let boost = 100;
    let dodged = 0;
    let flightTime = 0;
    let invulnTimer = 0;
    let shake = 0;
    let hitFlash = 0;
    let spawnTimer = 0.5;
    let pickupTimer = 5.5;
    let status: 'flying' | 'won' | 'failed' = 'flying';

    const resetFlight = () => {
      transit.clearEntities();
      shipX = 0;
      shipY = 0;
      velX = 0;
      velY = 0;
      roll = 0;
      pitch = 0;
      progress = 0;
      hull = 100;
      boost = 100;
      dodged = 0;
      flightTime = 0;
      invulnTimer = 0;
      shake = 0;
      hitFlash = 0;
      spawnTimer = 0.45;
      pickupTimer = 5.5;
      status = 'flying';
      setHud({
        progressPct: 0,
        distanceKm: TOTAL_DISTANCE_KM,
        hull: 100,
        boost: 100,
        speedKms: 7.8,
        dodged: 0,
        elapsedSec: 0,
        status: 'flying',
        hitFlash: 0,
      });
    };
    restartRef.current = resetFlight;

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

      if (!pausedRef.current) {
        elapsed += dt;
        invulnTimer = Math.max(0, invulnTimer - dt);
        shake = Math.max(0, shake - dt * 2.8);
        hitFlash = Math.max(0, hitFlash - dt * 2.4);

        let mx = 0;
        let my = 0;
        if (status === 'flying') {
          if (pressed.has('KeyA') || pressed.has('ArrowLeft')) mx -= 1;
          if (pressed.has('KeyD') || pressed.has('ArrowRight')) mx += 1;
          if (pressed.has('KeyW') || pressed.has('ArrowUp')) my += 1;
          if (pressed.has('KeyS') || pressed.has('ArrowDown')) my -= 1;
        }

        const wantBoost =
          status === 'flying' &&
          (pressed.has('ShiftLeft') || pressed.has('ShiftRight') || pressed.has('Space'));
        const boosting = wantBoost && boost > 2;

        if (boosting) {
          boost = Math.max(0, boost - dt * 28);
        } else if (status === 'flying') {
          boost = Math.min(100, boost + dt * 11);
        }

        const steerAccel = 56;
        velX += mx * steerAccel * dt;
        velY += my * steerAccel * dt;
        const damp = Math.exp(-5.4 * dt);
        velX *= damp;
        velY *= damp;

        shipX = THREE.MathUtils.clamp(shipX + velX * dt, -BOUND_X, BOUND_X);
        shipY = THREE.MathUtils.clamp(shipY + velY * dt, -BOUND_Y, BOUND_Y);

        roll = THREE.MathUtils.lerp(roll, -velX * 0.042, Math.min(1, dt * 8));
        pitch = THREE.MathUtils.lerp(pitch, velY * 0.028, Math.min(1, dt * 8));

        const baseScroll = status === 'flying' ? 40 + progress * 0.16 : status === 'won' ? 6 : 2;
        const scrollSpeed = boosting ? baseScroll * 1.55 : baseScroll;

        if (status === 'flying') {
          flightTime += dt;
          const progressRate = boosting ? 3.55 : 2.15;
          progress = Math.min(FLIGHT_DURATION_UNITS, progress + progressRate * dt);

          // Spawn orbital debris & broken satellites (gets denser along the route!)
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            const difficulty = progress / 100;
            spawnTimer = Math.max(0.18, 0.56 - difficulty * 0.32);

            const rollKind = Math.random();
            const kind: HazardKind =
              rollKind < 0.34 ? 'satellite' : rollKind < 0.68 ? 'debris' : 'rock';
            const sx = (Math.random() - 0.5) * (BOUND_X * 2.1);
            const sy = (Math.random() - 0.5) * (BOUND_Y * 2.0);
            transit.spawnEntity(kind, sx, sy, -148, 0.9 + Math.random() * 0.45);

            // Extra flanking hazard as debris belt thickens
            if (Math.random() < 0.28 + difficulty * 0.42) {
              const offsetSign = sx > 0 ? -1 : 1;
              transit.spawnEntity(
                Math.random() < 0.5 ? 'rock' : 'debris',
                offsetSign * (3 + Math.random() * 8),
                (Math.random() - 0.5) * (BOUND_Y * 1.9),
                -156 - Math.random() * 14,
                0.85 + Math.random() * 0.5
              );
            }
          }

          // Occasional hull repair / boost energy cell
          pickupTimer -= dt;
          if (pickupTimer <= 0) {
            pickupTimer = 6.2 + Math.random() * 2.8;
            transit.spawnEntity(
              'pickup',
              (Math.random() - 0.5) * (BOUND_X * 1.6),
              (Math.random() - 0.5) * (BOUND_Y * 1.5),
              -150,
              0.82
            );
          }

          // Collision & dodge tracking
          for (let i = 0; i < transit.entities.length; i++) {
            const e = transit.entities[i];
            if (!e.active) continue;

            const dz = Math.abs(e.pos.z);
            if (dz < e.radius + 1.8) {
              const dxy = Math.hypot(e.pos.x - shipX, e.pos.y - shipY);
              if (dxy < e.radius + SHIP_RADIUS) {
                e.active = false;
                if (e.kind === 'pickup') {
                  hull = Math.min(100, hull + 18);
                  boost = Math.min(100, boost + 30);
                  transit.spawnBurst(e.pos, 0x22d3ee, 16);
                  playFlightSfx(audioCtxRef, mutedRef.current, 'pickup');
                } else if (invulnTimer <= 0) {
                  const dmg = e.kind === 'satellite' ? 24 : e.kind === 'debris' ? 18 : 15;
                  hull = Math.max(0, hull - dmg);
                  invulnTimer = 0.85;
                  shake = 0.65;
                  hitFlash = 1.0;
                  transit.spawnBurst(e.pos, 0xf97316, 20);
                  playFlightSfx(audioCtxRef, mutedRef.current, 'hit');
                  if (hull <= 0) {
                    status = 'failed';
                    transit.spawnBurst(transit.ship.position, 0xef4444, 34);
                  }
                }
              }
            }

            if (e.active && !e.counted && e.kind !== 'pickup' && e.pos.z > 4.2) {
              e.counted = true;
              dodged += 1;
            }
          }

          if (progress >= FLIGHT_DURATION_UNITS && status === 'flying') {
            status = 'won';
            playFlightSfx(audioCtxRef, mutedRef.current, 'win');
            onStage2Complete?.();
          }
        }

        transit.update(
          dt,
          elapsed,
          progress / 100,
          scrollSpeed,
          boosting,
          shipX,
          shipY,
          roll,
          pitch,
          invulnTimer
        );

        // Dynamic follow camera with boost FOV kick & hit shake
        const shakeAmt = shake * shake;
        camera.position.x = THREE.MathUtils.lerp(
          camera.position.x,
          shipX * 0.56,
          Math.min(1, dt * 6)
        ) + (Math.random() - 0.5) * shakeAmt * 1.4;
        camera.position.y = THREE.MathUtils.lerp(
          camera.position.y,
          shipY * 0.52 + 3.2,
          Math.min(1, dt * 6)
        ) + (Math.random() - 0.5) * shakeAmt * 1.4;
        camera.lookAt(shipX * 0.35, shipY * 0.32 + 0.4, -30);

        const targetFov = boosting ? 62 : 54;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 7));
          camera.updateProjectionMatrix();
        }
      }

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.06) {
        hudTimer = 0;
        const pct = Math.min(100, progress);
        setHud({
          progressPct: pct,
          distanceKm: Math.max(0, Math.round(TOTAL_DISTANCE_KM * (1 - pct / 100))),
          hull: Math.round(hull),
          boost: Math.round(boost),
          speedKms: Number(((boosting ? 12.6 : 7.8) + (pct / 100) * 1.4).toFixed(1)),
          dodged,
          elapsedSec: Math.round(flightTime),
          status,
          hitFlash,
        });
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      transit.dispose();
      renderer.dispose();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onStage2Complete]);

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-slate-950 text-white select-none">
      <div ref={containerRef} className="w-full h-full" />

      {/* Impact red flash vignette */}
      {hud.hitFlash > 0.04 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background: `radial-gradient(circle, transparent 45%, rgba(239,68,68,${
              hud.hitFlash * 0.55
            }) 100%)`,
          }}
        />
      )}

      {/* Top Flight Telemetry Header */}
      <header className="fixed top-0 inset-x-0 h-14 px-4 bg-slate-950/75 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Rocket className="w-5 h-5 text-sky-400" />
            <span className="font-bold text-sm tracking-wide hidden sm:inline">
              MOON COLONY
            </span>
          </div>
          <div className="hidden lg:flex items-center gap-1 text-[11px] bg-white/5 rounded-full p-0.5 border border-white/10">
            <button
              type="button"
              onClick={onBackToStage1}
              className="px-2.5 py-1 rounded-full text-emerald-300 hover:bg-white/10 flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3 h-3" /> 1 · Build Ship
            </button>
            <span className="px-2.5 py-1 rounded-full bg-sky-500/90 text-white font-semibold">
              2 · Flight
            </span>
            <button
              type="button"
              onClick={onStartStage3}
              className="px-2.5 py-1 rounded-full text-emerald-300 hover:bg-white/10 flex items-center gap-1 cursor-pointer"
              title="Jump straight to Stage 3: Landing & Colony"
            >
              3 · Colony
            </button>
          </div>
        </div>

        {/* Distance to Moon Progress Bar */}
        <div className="flex-1 max-w-sm mx-2">
          <div className="flex justify-between text-[10.5px] font-mono text-slate-300 mb-1">
            <span>EARTH</span>
            <span className="text-sky-300 font-bold tabular-nums">
              {hud.distanceKm.toLocaleString()} km left
            </span>
            <span>MOON</span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-[width] duration-100"
              style={{ width: `${hud.progressPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Unmute audio' : 'Mute audio'}
          className="p-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </header>

      {/* Bottom-left Hull & Boost Bars */}
      <div className="pointer-events-none fixed bottom-4 left-4 w-56 sm:w-64 p-3 rounded-xl bg-slate-950/70 backdrop-blur-md border border-white/10 space-y-2.5 text-xs font-mono z-10">
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-slate-300">
              <Shield className="w-3.5 h-3.5 text-emerald-400" /> HULL
            </span>
            <span className={hud.hull <= 30 ? 'text-red-400 font-bold' : 'text-white'}>
              {hud.hull}%
            </span>
          </div>
          <div className="h-2 rounded-sm bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-100 ${
                hud.hull > 55 ? 'bg-emerald-400' : hud.hull > 28 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${hud.hull}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-slate-300">
              <Zap className="w-3.5 h-3.5 text-sky-400" /> BOOST
            </span>
            <span className="text-sky-200">{hud.boost}%</span>
          </div>
          <div className="h-2 rounded-sm bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-[width] duration-75"
              style={{ width: `${hud.boost}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom-right Speed, Dodge Counter & Controls */}
      <div className="pointer-events-none fixed bottom-4 right-4 px-3.5 py-2.5 rounded-xl bg-slate-950/70 backdrop-blur-md border border-white/10 text-xs font-mono flex flex-col items-end gap-1 z-10">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1 text-amber-300 font-bold">
            <Flame className="w-3.5 h-3.5" /> {hud.speedKms} km/s
          </span>
          <span className="text-slate-300">
            Dodged <strong className="text-white tabular-nums">{hud.dodged}</strong>
          </span>
        </div>
        <div className="text-[10px] text-slate-400 tracking-wide">
          WASD / ARROWS · SHIFT BOOST · ESC PAUSE
        </div>
      </div>

      {/* Stage 2 Won Modal */}
      {hud.status === 'won' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-sm p-6">
          <div className="w-full max-w-md rounded-2xl border border-sky-400/50 bg-slate-900/95 p-6 text-center shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-full bg-sky-500/20 border border-sky-400/50 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-6 h-6 text-sky-300" />
            </div>
            <h2 className="text-xl font-bold text-white">Lunar Orbit Reached!</h2>
            <p className="text-sm text-slate-300 mt-1.5">
              You navigated the debris field in <strong>{hud.elapsedSec}s</strong> with{' '}
              <strong>{hud.hull}%</strong> hull remaining and dodged{' '}
              <strong>{hud.dodged}</strong> hazards.
            </p>
            <p className="text-xs text-slate-400 mt-2">
              Begin lunar descent and establish all 5 colony modules before your oxygen
              runs out.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onStartStage3}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-sm font-semibold text-white cursor-pointer"
              >
                Begin Stage 3: Land →
              </button>
              <button
                type="button"
                onClick={() => restartRef.current()}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Fly Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 2 Failed Modal */}
      {hud.status === 'failed' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6">
          <div className="w-full max-w-md rounded-2xl border border-red-500/50 bg-slate-900/95 p-6 text-center shadow-2xl">
            <h2 className="text-xl font-bold text-red-400">Hull Breached!</h2>
            <p className="text-sm text-slate-300 mt-1.5">
              Orbital debris destroyed the spacecraft at{' '}
              <strong>{Math.round(hud.progressPct)}%</strong> of the trip to the Moon.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => restartRef.current()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Retry Flight
              </button>
              <button
                type="button"
                onClick={onBackToStage1}
                className="px-4 py-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white cursor-pointer"
              >
                Stage 1
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
