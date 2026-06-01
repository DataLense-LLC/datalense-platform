import * as THREE from 'three';
import { ARENA_RADIUS, getTerrainHeight, TargetDummy } from './battlefieldScene';

export type HitFeedbackKind = 'PENETRATION' | 'RICOCHET' | 'DESTROYED';

export interface HitEvent {
  kind: HitFeedbackKind;
  distance: number;
}

interface Shell {
  active: boolean;
  isMainGun: boolean;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  origin: THREE.Vector3;
  mesh: THREE.Group;
}

interface Puff {
  active: boolean;
  age: number;
  maxAge: number;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  grow: number;
  startScale: number;
  mat: THREE.MeshBasicMaterial;
}

export interface TankBallisticsHandle {
  group: THREE.Group;
  fireMainGun: (muzzlePos: THREE.Vector3, dir: THREE.Vector3) => void;
  fireCoax: (muzzlePos: THREE.Vector3, dir: THREE.Vector3) => void;
  playReloadClunk: () => void;
  updateEngineAudio: (speedAbs: number, throttling: boolean) => void;
  unlockAudio: () => void;
  update: (
    dt: number,
    targets: TargetDummy[],
    onHit: (event: HitEvent) => void
  ) => void;
  dispose: () => void;
}

const GRAVITY = 9.81;
const MAIN_SHELL_SPEED = 118;
const COAX_SPEED = 92;
const MAX_SHELLS = 64;
const MAX_PUFFS = 72;

export function createTankBallistics(): TankBallisticsHandle {
  const group = new THREE.Group();

  // --- Shared geometries & materials ---
  const mainCoreGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.35, 8);
  mainCoreGeo.rotateX(Math.PI / 2);
  const mainTracerGeo = new THREE.ConeGeometry(0.16, 4.4, 8);
  mainTracerGeo.rotateX(Math.PI / 2);
  mainTracerGeo.translate(0, 0, -2.3);

  const mgCoreGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.65, 6);
  mgCoreGeo.rotateX(Math.PI / 2);
  const mgTracerGeo = new THREE.ConeGeometry(0.055, 2.0, 6);
  mgTracerGeo.rotateX(Math.PI / 2);
  mgTracerGeo.translate(0, 0, -1.05);

  const whiteCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mainTracerMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mgTracerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const shells: Shell[] = [];
  for (let i = 0; i < MAX_SHELLS; i++) {
    const mesh = new THREE.Group();
    mesh.visible = false;
    group.add(mesh);
    shells.push({
      active: false,
      isMainGun: false,
      pos: new THREE.Vector3(),
      prevPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 2.2,
      origin: new THREE.Vector3(),
      mesh,
    });
  }

  // Pre-build reusable visual child pairs per shell slot (toggled by isMainGun)
  shells.forEach((s) => {
    const mainGroup = new THREE.Group();
    mainGroup.name = 'main';
    mainGroup.add(new THREE.Mesh(mainTracerGeo, mainTracerMat));
    mainGroup.add(new THREE.Mesh(mainCoreGeo, whiteCoreMat));

    const mgGroup = new THREE.Group();
    mgGroup.name = 'mg';
    mgGroup.add(new THREE.Mesh(mgTracerGeo, mgTracerMat));
    mgGroup.add(new THREE.Mesh(mgCoreGeo, whiteCoreMat));

    s.mesh.add(mainGroup);
    s.mesh.add(mgGroup);
  });

  const puffGeo = new THREE.SphereGeometry(0.55, 8, 7);
  const puffs: Puff[] = [];
  for (let i = 0; i < MAX_PUFFS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    puffs.push({
      active: false,
      age: 0,
      maxAge: 0.6,
      mesh,
      vel: new THREE.Vector3(),
      grow: 1.5,
      startScale: 0.5,
      mat,
    });
  }

  let shellCursor = 0;
  let puffCursor = 0;

  // --- Procedural Web Audio (cannon boom, MG rattle, reload clunk, ricochet ping, diesel hum) ---
  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let engineOsc: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let engineFilter: BiquadFilterNode | null = null;

  const ensureAudio = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!audioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      audioCtx = new AudioCtor();

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.34;
      masterGain.connect(comp);
      comp.connect(audioCtx.destination);

      const sr = audioCtx.sampleRate;
      const len = Math.floor(sr * 0.7);
      noiseBuf = audioCtx.createBuffer(1, len, sr);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }

      // Subtle low diesel tank engine rumble
      engineOsc = audioCtx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 34;

      engineFilter = audioCtx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 115;

      engineGain = audioCtx.createGain();
      engineGain.gain.value = 0.04;

      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  };

  const playCannonBoom = () => {
    const ctx = ensureAudio();
    if (!ctx || !masterGain || !noiseBuf || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // 1. Deep sub-bass barrel punch
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.32);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(1.1, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subGain);
    subGain.connect(masterGain);
    sub.start(now);
    sub.stop(now + 0.4);

    // 2. Wide rolling explosive crack & muzzle blast tail
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.62);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(1.0, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.66);

    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(masterGain);
    noise.onended = () => {
      sub.disconnect();
      subGain.disconnect();
      noise.disconnect();
      lp.disconnect();
      nGain.disconnect();
    };
    noise.start(now);
    noise.stop(now + 0.68);
  };

  const playMgShot = () => {
    const ctx = ensureAudio();
    if (!ctx || !masterGain || !noiseBuf || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1700 + Math.random() * 450, now);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    noise.onended = () => {
      noise.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    noise.start(now);
    noise.stop(now + 0.045);
  };

  const playReloadClunk = () => {
    const ctx = ensureAudio();
    if (!ctx || !masterGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.setValueAtTime(160, now + 0.06);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(lp);
    lp.connect(g);
    g.connect(masterGain);
    osc.onended = () => {
      osc.disconnect();
      lp.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.16);
  };

  const playImpactSound = (kind: HitFeedbackKind | 'GROUND') => {
    const ctx = ensureAudio();
    if (!ctx || !masterGain || !noiseBuf || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (kind === 'RICOCHET') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(kind === 'DESTROYED' ? 1400 : 850, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(kind === 'DESTROYED' ? 0.85 : kind === 'PENETRATION' ? 0.55 : 0.4, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    noise.connect(lp);
    lp.connect(g);
    g.connect(masterGain);
    noise.onended = () => {
      noise.disconnect();
      lp.disconnect();
      g.disconnect();
    };
    noise.start(now);
    noise.stop(now + 0.5);
  };

  const spawnPuff = (
    pos: THREE.Vector3,
    color: number,
    startScale: number,
    grow: number,
    maxAge: number,
    vel: THREE.Vector3,
    additive = false
  ) => {
    const p = puffs[puffCursor];
    puffCursor = (puffCursor + 1) % MAX_PUFFS;
    p.active = true;
    p.age = 0;
    p.maxAge = maxAge;
    p.startScale = startScale;
    p.grow = grow;
    p.vel.copy(vel);
    p.mat.color.setHex(color);
    p.mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.mat.opacity = additive ? 0.92 : 0.62;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(startScale);
    p.mesh.visible = true;
  };

  const spawnExplosion = (pos: THREE.Vector3, big: boolean) => {
    const scale = big ? 1.35 : 0.9;
    spawnPuff(pos, 0xfef08a, 0.7 * scale, 3.8 * scale, 0.18, new THREE.Vector3(0, 1.5, 0), true);
    spawnPuff(pos, 0xf97316, 0.6 * scale, 2.8 * scale, 0.34, new THREE.Vector3(0, 2.6, 0), true);
    const count = big ? 8 : 4;
    for (let i = 0; i < count; i++) {
      spawnPuff(
        pos,
        i % 2 === 0 ? 0x374151 : 0x57534e,
        (0.55 + Math.random() * 0.45) * scale,
        (1.8 + Math.random() * 1.4) * scale,
        0.55 + Math.random() * 0.45,
        new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          2.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 6
        ),
        false
      );
    }
  };

  const spawnShell = (muzzlePos: THREE.Vector3, dir: THREE.Vector3, isMainGun: boolean) => {
    const s = shells[shellCursor];
    shellCursor = (shellCursor + 1) % MAX_SHELLS;

    s.active = true;
    s.isMainGun = isMainGun;
    s.age = 0;
    s.maxAge = isMainGun ? 2.6 : 1.3;
    s.origin.copy(muzzlePos);
    s.pos.copy(muzzlePos);
    s.prevPos.copy(muzzlePos);
    s.vel.copy(dir).normalize().multiplyScalar(isMainGun ? MAIN_SHELL_SPEED : COAX_SPEED);

    if (!isMainGun) {
      s.vel.x += (Math.random() - 0.5) * 1.8;
      s.vel.y += (Math.random() - 0.5) * 1.4;
      s.vel.z += (Math.random() - 0.5) * 1.8;
    }

    const mainChild = s.mesh.getObjectByName('main');
    const mgChild = s.mesh.getObjectByName('mg');
    if (mainChild) mainChild.visible = isMainGun;
    if (mgChild) mgChild.visible = !isMainGun;

    s.mesh.position.copy(s.pos);
    s.mesh.lookAt(tmpLook.copy(s.pos).add(s.vel));
    s.mesh.visible = true;
  };

  const tmpLook = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();

  const fireMainGun = (muzzlePos: THREE.Vector3, dir: THREE.Vector3) => {
    spawnShell(muzzlePos, dir, true);
    playCannonBoom();
    // Muzzle blast dust/smoke puff
    spawnPuff(
      muzzlePos,
      0xfde68a,
      0.85,
      2.6,
      0.16,
      tmpDir.copy(dir).multiplyScalar(14),
      true
    );
    for (let i = 0; i < 4; i++) {
      spawnPuff(
        muzzlePos,
        0xd6d3d1,
        0.55,
        2.2,
        0.52,
        new THREE.Vector3(
          dir.x * (6 + i * 3) + (Math.random() - 0.5) * 4,
          1.2 + Math.random() * 2.2,
          dir.z * (6 + i * 3) + (Math.random() - 0.5) * 4
        ),
        false
      );
    }
  };

  const fireCoax = (muzzlePos: THREE.Vector3, dir: THREE.Vector3) => {
    spawnShell(muzzlePos, dir, false);
    playMgShot();
  };

  const updateEngineAudio = (speedAbs: number, throttling: boolean) => {
    if (!audioCtx || !engineOsc || !engineGain || !engineFilter) return;
    if (audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    const targetFreq = 32 + speedAbs * 2.4 + (throttling ? 12 : 0);
    const targetFilter = 95 + speedAbs * 11 + (throttling ? 55 : 0);
    const targetGain = 0.032 + (throttling ? 0.03 : 0) + Math.min(speedAbs * 0.0025, 0.03);
    engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    engineFilter.frequency.setTargetAtTime(targetFilter, now, 0.08);
    engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
  };

  const update = (
    dt: number,
    targets: TargetDummy[],
    onHit: (event: HitEvent) => void
  ) => {
    // Advance ballistic shells
    for (let i = 0; i < shells.length; i++) {
      const s = shells[i];
      if (!s.active) continue;

      s.age += dt;
      s.prevPos.copy(s.pos);
      s.vel.y -= GRAVITY * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      s.mesh.lookAt(tmpLook.copy(s.pos).add(s.vel));

      let hitHandled = false;

      // Check target collisions (generous armored silhouette radius for crisp arcade-sim hits)
      for (let tIdx = 0; tIdx < targets.length; tIdx++) {
        const t = targets[tIdx];
        if (t.destroyed) continue;
        const distSq = s.pos.distanceToSquared(t.worldPos);
        if (distSq <= 3.1 * 3.1) {
          t.flashTimer = 0.25;
          const distMeters = Math.round(s.pos.distanceTo(s.origin));

          if (!s.isMainGun) {
            spawnPuff(s.pos, 0xfde047, 0.28, 0.9, 0.14, new THREE.Vector3(0, 1.5, 0), true);
            s.active = false;
            s.mesh.visible = false;
            hitHandled = true;
            break;
          }

          // Compute impact obliquity for authentic War Thunder ricochet vs penetration feel
          tmpDir.copy(s.vel).normalize();
          tmpNorm.copy(t.normalLocal);
          if (t.group.parent) {
            tmpNorm.applyQuaternion(t.group.parent.quaternion);
          }
          const cosIncidence = Math.abs(tmpDir.dot(tmpNorm));

          if (cosIncidence < 0.28) {
            // Shallow grazing angle -> RICOCHET!
            spawnPuff(s.pos, 0xfef08a, 0.65, 2.2, 0.22, new THREE.Vector3(0, 3, 0), true);
            playImpactSound('RICOCHET');
            onHit({ kind: 'RICOCHET', distance: distMeters });
            // Bounce upward & deflect
            s.vel.y = Math.abs(s.vel.y) + 18;
            s.vel.multiplyScalar(0.55);
            s.isMainGun = false;
          } else {
            t.hp -= 100;
            if (t.hp <= 0) {
              t.destroyed = true;
              t.respawnTimer = 6.5;
              spawnExplosion(s.pos, true);
              playImpactSound('DESTROYED');
              onHit({ kind: 'DESTROYED', distance: distMeters });
            } else {
              spawnExplosion(s.pos, false);
              playImpactSound('PENETRATION');
              onHit({ kind: 'PENETRATION', distance: distMeters });
            }
            s.active = false;
            s.mesh.visible = false;
          }
          hitHandled = true;
          break;
        }
      }

      if (hitHandled) continue;

      const groundY = getTerrainHeight(s.pos.x, s.pos.z);
      const outOfBounds = Math.hypot(s.pos.x, s.pos.z) > ARENA_RADIUS + 26;

      if (s.pos.y <= groundY || outOfBounds || s.age >= s.maxAge) {
        if (s.isMainGun && s.pos.y <= groundY + 0.2) {
          spawnExplosion(new THREE.Vector3(s.pos.x, groundY + 0.35, s.pos.z), true);
          playImpactSound('GROUND');
        } else if (!s.isMainGun && s.pos.y <= groundY + 0.2) {
          spawnPuff(
            new THREE.Vector3(s.pos.x, groundY + 0.2, s.pos.z),
            0xd6d3d1,
            0.26,
            0.9,
            0.22,
            new THREE.Vector3(0, 2.2, 0),
            false
          );
        }
        s.active = false;
        s.mesh.visible = false;
      }
    }

    // Advance explosion / smoke puffs
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const k = p.age / p.maxAge;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.exp(-2.8 * dt));
      p.mesh.scale.setScalar(p.startScale + p.grow * k);
      p.mat.opacity = (1 - k) * (p.mat.blending === THREE.AdditiveBlending ? 0.92 : 0.58);
    }
  };

  const dispose = () => {
    mainCoreGeo.dispose();
    mainTracerGeo.dispose();
    mgCoreGeo.dispose();
    mgTracerGeo.dispose();
    whiteCoreMat.dispose();
    mainTracerMat.dispose();
    mgTracerMat.dispose();
    puffGeo.dispose();
    puffs.forEach((p) => p.mat.dispose());
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
      masterGain = null;
      noiseBuf = null;
      engineOsc = null;
      engineGain = null;
      engineFilter = null;
    }
  };

  return {
    group,
    fireMainGun,
    fireCoax,
    playReloadClunk,
    updateEngineAudio,
    unlockAudio: () => {
      ensureAudio();
    },
    update,
    dispose,
  };
}
