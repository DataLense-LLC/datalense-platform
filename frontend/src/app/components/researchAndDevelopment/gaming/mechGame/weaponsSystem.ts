import * as THREE from 'three';
import { ARENA_RADIUS } from './arenaScene';

interface Bullet {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  mesh: THREE.Group;
}

interface Spark {
  active: boolean;
  age: number;
  maxAge: number;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
}

export interface WeaponsSystemHandle {
  group: THREE.Group;
  update: (
    dt: number,
    firing: boolean,
    leftMuzzle: THREE.Vector3,
    rightMuzzle: THREE.Vector3,
    aimPoint: THREE.Vector3,
    fallbackDir: THREE.Vector3
  ) => void;
  getMuzzleFlashIntensity: () => number;
  dispose: () => void;
}

const MAX_BULLETS = 160;
const MAX_SPARKS = 64;
const BULLET_SPEED = 78;
const BULLET_MAX_AGE = 0.85;
const FIRE_INTERVAL = 0.055; // ~18 rounds/sec per stream (36/sec total)
const SPREAD_RAD = 0.015;
const TRACER_LENGTH = 2.6;

export function createWeaponsSystem(): WeaponsSystemHandle {
  const group = new THREE.Group();

  // Procedural Web Audio twin-autocannon synth (unlocked on first firing gesture)
  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let panToggle = 1;

  const ensureAudio = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!audioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      audioCtx = new AudioCtor();

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.08;

      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.24;

      masterGain.connect(compressor);
      compressor.connect(audioCtx.destination);

      // Pre-generate short white-noise buffer for ballistic crack transient
      const sampleRate = audioCtx.sampleRate;
      const length = Math.floor(sampleRate * 0.06);
      noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  };

  const playShotSound = () => {
    const ctx = ensureAudio();
    if (!ctx || !masterGain || !noiseBuffer || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.14;
    panToggle *= -1;

    let panner: StereoPannerNode | null = null;
    const outNode: AudioNode = ctx.createStereoPanner
      ? (() => {
          panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(panToggle * 0.22, now);
          panner.connect(masterGain!);
          return panner;
        })()
      : masterGain;

    // 1. Crisp ballistic crack (bandpass noise burst)
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950 * jitter, now);
    filter.Q.setValueAtTime(1.1, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.65, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(outNode);
    noise.start(now);
    noise.stop(now + 0.045);

    // 2. Low-mid autocannon thump (fast pitch drop)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(56, now + 0.045);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.55, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    osc.connect(oscGain);
    oscGain.connect(outNode);
    osc.onended = () => {
      noise.disconnect();
      filter.disconnect();
      noiseGain.disconnect();
      osc.disconnect();
      oscGain.disconnect();
      if (panner) panner.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.052);
  };

  // Shared geometries & materials for zero-churn pooling
  const coreGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.72, 6);
  coreGeo.rotateX(Math.PI / 2);

  const tracerGeo = new THREE.ConeGeometry(0.068, TRACER_LENGTH, 6);
  tracerGeo.rotateX(Math.PI / 2);
  tracerGeo.translate(0, 0, -TRACER_LENGTH * 0.52);

  const haloGeo = new THREE.BoxGeometry(0.055, 0.055, TRACER_LENGTH * 0.9);
  haloGeo.translate(0, 0, -TRACER_LENGTH * 0.42);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });

  const tracerMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const bullets: Bullet[] = [];
  for (let i = 0; i < MAX_BULLETS; i++) {
    const mesh = new THREE.Group();
    const core = new THREE.Mesh(coreGeo, coreMat);
    const tracer = new THREE.Mesh(tracerGeo, tracerMat);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    mesh.add(tracer);
    mesh.add(halo);
    mesh.add(core);
    mesh.visible = false;
    group.add(mesh);

    bullets.push({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: BULLET_MAX_AGE,
      mesh,
    });
  }

  const sparkGeo = new THREE.SphereGeometry(0.14, 6, 6);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const sparks: Spark[] = [];
  for (let i = 0; i < MAX_SPARKS; i++) {
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.visible = false;
    group.add(mesh);
    sparks.push({
      active: false,
      age: 0,
      maxAge: 0.22,
      mesh,
      vel: new THREE.Vector3(),
    });
  }

  let fireCooldown = 0;
  let bulletCursor = 0;
  let sparkCursor = 0;
  let muzzleFlash = 0;

  const tmpDir = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);

  const spawnSpark = (pos: THREE.Vector3, incomingDir: THREE.Vector3) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      s.active = true;
      s.age = 0;
      s.maxAge = 0.14 + Math.random() * 0.12;
      s.mesh.position.copy(pos);
      s.mesh.scale.setScalar(0.8 + Math.random() * 0.6);
      s.mesh.visible = true;
      s.vel
        .copy(incomingDir)
        .multiplyScalar(-0.18)
        .addScaledVector(
          new THREE.Vector3(
            (Math.random() - 0.5) * 2,
            Math.random() * 1.4,
            (Math.random() - 0.5) * 2
          ),
          5.5
        );
    }
  };

  const spawnBullet = (
    origin: THREE.Vector3,
    aimPoint: THREE.Vector3,
    fallbackDir: THREE.Vector3
  ) => {
    const b = bullets[bulletCursor];
    bulletCursor = (bulletCursor + 1) % MAX_BULLETS;

    tmpDir.subVectors(aimPoint, origin);
    // Keep streams sleek and horizontal/aim-aligned even if cursor is directly overhead
    if (tmpDir.lengthSq() < 1.2) {
      tmpDir.copy(fallbackDir);
    } else {
      tmpDir.normalize();
    }

    // Subtle organic angular jitter around Y axis
    const jitter = (Math.random() - 0.5) * 2 * SPREAD_RAD;
    tmpDir.applyAxisAngle(tmpUp, jitter);

    b.active = true;
    b.age = 0;
    b.maxAge = BULLET_MAX_AGE;
    b.pos.copy(origin);
    b.vel.copy(tmpDir).multiplyScalar(BULLET_SPEED);

    b.mesh.position.copy(b.pos);
    tmpTarget.copy(b.pos).add(tmpDir);
    b.mesh.lookAt(tmpTarget);
    b.mesh.visible = true;
  };

  const update = (
    dt: number,
    firing: boolean,
    leftMuzzle: THREE.Vector3,
    rightMuzzle: THREE.Vector3,
    aimPoint: THREE.Vector3,
    fallbackDir: THREE.Vector3
  ) => {
    fireCooldown = Math.max(0, fireCooldown - dt);
    muzzleFlash = Math.max(0, muzzleFlash - dt * 14);

    if (firing && fireCooldown <= 0) {
      fireCooldown = FIRE_INTERVAL;
      muzzleFlash = 1.0;

      // Parallel converging dual stream aimed directly at the mouse world point
      spawnBullet(leftMuzzle, aimPoint, fallbackDir);
      spawnBullet(rightMuzzle, aimPoint, fallbackDir);
      playShotSound();
    }

    // Advance active bullets
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (!b.active) continue;

      b.age += dt;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);

      const radialDist = Math.hypot(b.pos.x, b.pos.z);
      const hitFloor = b.pos.y <= 0.08;
      const hitBarrier = radialDist >= ARENA_RADIUS - 0.08 && b.pos.y <= 11.2;

      if (hitFloor || hitBarrier || b.age >= b.maxAge) {
        if (hitFloor || hitBarrier) {
          tmpDir.copy(b.vel).normalize();
          spawnSpark(b.pos, tmpDir);
        }
        b.active = false;
        b.mesh.visible = false;
      }
    }

    // Advance impact sparks
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.position.addScaledVector(s.vel, dt);
      s.vel.y -= 12 * dt;
      const lifeRatio = 1 - s.age / s.maxAge;
      s.mesh.scale.setScalar(lifeRatio * 1.45);
    }
  };

  const dispose = () => {
    coreGeo.dispose();
    tracerGeo.dispose();
    haloGeo.dispose();
    coreMat.dispose();
    tracerMat.dispose();
    haloMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
      masterGain = null;
      noiseBuffer = null;
    }
  };

  return {
    group,
    update,
    getMuzzleFlashIntensity: () => muzzleFlash,
    dispose,
  };
}
