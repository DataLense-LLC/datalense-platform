import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PauseMenu } from '../PauseMenu';
import { ARENA_RADIUS, createBattlefieldScene } from './battlefieldScene';
import { createTankBallistics, HitFeedbackKind } from './tankBallistics';
import { createTankRig } from './tankModel';

const MAX_DRIVE_RADIUS = ARENA_RADIUS - 3.4;
const MAX_FWD_SPEED = 15.2; // ~55 km/h
const MAX_REV_SPEED = 6.2; // ~22 km/h
const ACCEL_FWD = 7.4;
const ACCEL_REV = 5.5;
const BRAKE_DECEL = 11.5;
const ROLL_DRAG = 1.6;
const HULL_TURN_RATE = 0.88; // rad/s
const RELOAD_TIME = 3.0; // seconds
const COAX_INTERVAL = 0.085;

interface HudSnapshot {
  speedKmh: number;
  gear: string;
  reloadPct: number; // 0 = empty, 1 = ready
  rangeMeters: number;
  radiusMeters: number;
  sniperMode: boolean;
  turretScreenX: number;
  turretScreenY: number;
  turretVisible: boolean;
  zoomLevel: number;
  hitText: HitFeedbackKind | null;
  hitDistance: number;
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function TankGamePage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  const setPausedState = (next: boolean) => {
    pausedRef.current = next;
    setPaused(next);
  };

  const [hud, setHud] = useState<HudSnapshot>({
    speedKmh: 0,
    gear: 'N',
    reloadPct: 1,
    rangeMeters: 28,
    radiusMeters: 0,
    sniperMode: false,
    turretScreenX: 50,
    turretScreenY: 50,
    turretVisible: true,
    zoomLevel: 1,
    hitText: null,
    hitDistance: 0,
  });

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
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fc2dc);
    scene.fog = new THREE.FogExp2(0xc4d4df, 0.0044);

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.35,
      500
    );

    // Outdoor sunlight matching War Thunder golden-midday clarity
    const hemi = new THREE.HemisphereLight(0xd9ebff, 0x5c6348, 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 2.25);
    sun.position.set(55, 82, 48);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 260;
    sun.shadow.camera.left = -105;
    sun.shadow.camera.right = 105;
    sun.shadow.camera.top = 105;
    sun.shadow.camera.bottom = -105;
    sun.shadow.bias = -0.00045;
    scene.add(sun);

    const battlefield = createBattlefieldScene();
    scene.add(battlefield.group);

    const tank = createTankRig();
    tank.root.position.set(0, battlefield.getTerrainHeight(0, 0), 0);
    scene.add(tank.root);

    const ballistics = createTankBallistics();
    scene.add(ballistics.group);

    // Build raycast pickable list (ground plane + target plates)
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2(0, 0.06);
    const hitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const aimWorldPoint = new THREE.Vector3(0, 1.4, -35);

    // State
    const pressed = new Set<string>();
    const preventKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

    let hullYaw = 0; // 0 faces -Z
    let speed = 0;
    let camYaw = 0;
    let camPitch = 0.24;
    let sniperYaw = 0;
    let sniperPitch = 0.02;
    let camDistance = 14.5;
    let sniperMode = false;
    let sniperZoom = 1.0; // 1.0 -> 2.4x
    let rightDragging = false;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let firingCoax = false;
    let coaxCooldown = 0;

    let reloadRemaining = 0;
    let wasReloading = false;
    let barrelRecoil = 0;
    let muzzleFlash = 0;
    let camShake = 0;
    let hullKick = 0;

    let hitFeedback: HitFeedbackKind | null = null;
    let hitDistance = 0;
    let hitTimer = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        const next = !pausedRef.current;
        setPausedState(next);
        if (next) {
          pressed.clear();
          rightDragging = false;
          firingCoax = false;
        }
        return;
      }
      if (pausedRef.current) return;
      if (preventKeys.has(e.code)) e.preventDefault();
      ballistics.unlockAudio();

      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
        if (!sniperMode) {
          sniperYaw = hullYaw + tank.getTurretAngle();
          sniperPitch = tank.getGunElevation();
        }
        sniperMode = !sniperMode;
      }
      if (e.code === 'Space') {
        firingCoax = true;
      }
      pressed.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        firingCoax = false;
      }
      pressed.delete(e.code);
    };

    const updateMouseNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      mouseNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (pausedRef.current) return;
      updateMouseNdc(e.clientX, e.clientY);
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      if (sniperMode) {
        const sens = 0.0022 / sniperZoom;
        sniperYaw -= dx * sens;
        sniperPitch = THREE.MathUtils.clamp(sniperPitch - dy * sens, -0.14, 0.34);
      } else if (rightDragging) {
        camYaw -= dx * 0.0048;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0048, 0.08, 0.68);
      }
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };

    const tryFireMainGun = () => {
      if (reloadRemaining > 0) return;
      reloadRemaining = RELOAD_TIME;
      wasReloading = true;
      barrelRecoil = 1.0;
      muzzleFlash = 1.0;
      camShake = 0.45;
      hullKick = 0.065;

      tank.root.updateMatrixWorld(true);
      tank.muzzlePoint.getWorldPosition(tmpMuzzlePos);
      tank.muzzlePoint.getWorldQuaternion(tmpQuat);
      tmpBarrelDir.set(0, 0, -1).applyQuaternion(tmpQuat).normalize();
      ballistics.fireMainGun(tmpMuzzlePos, tmpBarrelDir);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      ballistics.unlockAudio();
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      updateMouseNdc(e.clientX, e.clientY);

      if (e.button === 2) {
        rightDragging = true;
      } else if (e.button === 0) {
        tryFireMainGun();
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button === 2) rightDragging = false;
    };

    const handleWheel = (e: WheelEvent) => {
      if (pausedRef.current) return;
      e.preventDefault();
      if (sniperMode) {
        sniperZoom = THREE.MathUtils.clamp(sniperZoom - e.deltaY * 0.002, 1.0, 2.8);
      } else {
        camDistance = THREE.MathUtils.clamp(camDistance + e.deltaY * 0.015, 8.5, 28);
      }
    };

    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    const handleBlur = () => {
      pressed.clear();
      rightDragging = false;
      firingCoax = false;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Scratch math objects
    const terrainNormal = new THREE.Vector3(0, 1, 0);
    const upVec = new THREE.Vector3(0, 1, 0);
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const alignQuat = new THREE.Quaternion();
    const yawQuat = new THREE.Quaternion();
    const tmpMuzzlePos = new THREE.Vector3();
    const tmpCoaxPos = new THREE.Vector3();
    const tmpBarrelDir = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpToAim = new THREE.Vector3();
    const turretWorldPos = new THREE.Vector3();
    const gunAimProj = new THREE.Vector3();
    const camPos = new THREE.Vector3(0, 7, 15);
    const camLook = new THREE.Vector3(0, 2, -20);

    let elapsed = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (pausedRef.current) {
        ballistics.updateEngineAudio(0, false);
        renderer.render(scene, camera);
        return;
      }
      elapsed += dt;

      // Read tank drive controls
      let throttle = 0;
      if (pressed.has('KeyW') || pressed.has('ArrowUp')) throttle += 1;
      if (pressed.has('KeyS') || pressed.has('ArrowDown')) throttle -= 1;

      let steer = 0;
      if (pressed.has('KeyA') || pressed.has('ArrowLeft')) steer += 1;
      if (pressed.has('KeyD') || pressed.has('ArrowRight')) steer -= 1;

      // Realistic heavy tank acceleration & braking
      if (throttle > 0) {
        speed += (speed < 0 ? BRAKE_DECEL : ACCEL_FWD) * dt;
      } else if (throttle < 0) {
        speed -= (speed > 0 ? BRAKE_DECEL : ACCEL_REV) * dt;
      } else {
        const drag = ROLL_DRAG * dt;
        if (Math.abs(speed) <= drag) speed = 0;
        else speed -= Math.sign(speed) * drag;
      }
      speed = THREE.MathUtils.clamp(speed, -MAX_REV_SPEED, MAX_FWD_SPEED);

      const turnDir = speed < -0.5 ? -steer : steer;
      const effectiveTurnRate = turnDir * HULL_TURN_RATE;
      hullYaw += effectiveTurnRate * dt;

      // Update tank XZ inside 100m proving ground radius
      const fwdX = -Math.sin(hullYaw);
      const fwdZ = -Math.cos(hullYaw);
      let nextX = tank.root.position.x + fwdX * speed * dt;
      let nextZ = tank.root.position.z + fwdZ * speed * dt;

      const distFromCenter = Math.hypot(nextX, nextZ);
      if (distFromCenter > MAX_DRIVE_RADIUS) {
        const nx = nextX / distFromCenter;
        const nz = nextZ / distFromCenter;
        nextX = nx * MAX_DRIVE_RADIUS;
        nextZ = nz * MAX_DRIVE_RADIUS;
        const outVel = (fwdX * nx + fwdZ * nz) * speed;
        if (outVel > 0) speed *= 0.2;
      }

      const groundY = battlefield.getTerrainHeight(nextX, nextZ);
      tank.root.position.set(nextX, groundY, nextZ);

      // Align tank hull smoothly to terrain slope while preserving hull yaw
      battlefield.getTerrainNormal(nextX, nextZ, terrainNormal);
      yawQuat.setFromAxisAngle(upVec, hullYaw);
      forwardVec.set(0, 0, -1).applyQuaternion(yawQuat);
      rightVec.crossVectors(forwardVec, terrainNormal).normalize();
      forwardVec.crossVectors(terrainNormal, rightVec).normalize();
      const basisMat = new THREE.Matrix4().makeBasis(
        rightVec,
        terrainNormal,
        forwardVec.clone().negate()
      );
      alignQuat.setFromRotationMatrix(basisMat);
      tank.root.quaternion.slerp(alignQuat, Math.min(1, dt * 8));

      // Timers
      if (reloadRemaining > 0) {
        reloadRemaining = Math.max(0, reloadRemaining - dt);
        if (reloadRemaining === 0 && wasReloading) {
          wasReloading = false;
          ballistics.playReloadClunk();
        }
      }
      barrelRecoil = Math.max(0, barrelRecoil - dt * 2.8);
      muzzleFlash = Math.max(0, muzzleFlash - dt * 11);
      camShake = Math.max(0, camShake - dt * 2.2);
      hullKick = THREE.MathUtils.lerp(hullKick, 0, Math.min(1, dt * 5.2));
      if (hitTimer > 0) {
        hitTimer -= dt;
        if (hitTimer <= 0) hitFeedback = null;
      }

      // Compute camera aim point & turret target yaw/pitch
      if (sniperMode) {
        const aimDir = new THREE.Vector3(0, 0, -1).applyEuler(
          new THREE.Euler(sniperPitch, sniperYaw, 0, 'YXZ')
        );
        tank.turretPivot.getWorldPosition(turretWorldPos);
        aimWorldPoint.copy(turretWorldPos).addScaledVector(aimDir, 60);
      } else {
        raycaster.setFromCamera(mouseNdc, camera);
        hitPlane.constant = -(tank.root.position.y + 1.4);
        const hit = raycaster.ray.intersectPlane(hitPlane, aimWorldPoint);
        if (!hit) {
          const fallbackDir = new THREE.Vector3(0, 0, -1).applyEuler(
            new THREE.Euler(0, camYaw, 0, 'YXZ')
          );
          aimWorldPoint.copy(tank.root.position).addScaledVector(fallbackDir, 65);
        }
      }

      tank.turretPivot.getWorldPosition(turretWorldPos);
      tmpToAim.subVectors(aimWorldPoint, turretWorldPos);
      const aimDist = Math.hypot(tmpToAim.x, tmpToAim.z);
      const worldAimYaw = Math.atan2(-tmpToAim.x, -tmpToAim.z);
      const desiredLocalTurretYaw = shortestAngleDiff(hullYaw, worldAimYaw);
      const desiredGunPitch = Math.atan2(tmpToAim.y, Math.max(aimDist, 4));

      const hullPitchAccel =
        -throttle * 0.032 + hullKick;
      const hullRollTurn = -turnDir * Math.min(Math.abs(speed) * 0.008, 0.045);

      tank.update(
        dt,
        elapsed,
        speed,
        effectiveTurnRate,
        desiredLocalTurretYaw,
        desiredGunPitch,
        barrelRecoil,
        hullPitchAccel,
        hullRollTurn,
        muzzleFlash
      );
      tank.root.updateMatrixWorld(true);

      // Coaxial 7.62mm machine gun fire
      coaxCooldown = Math.max(0, coaxCooldown - dt);
      if (firingCoax && coaxCooldown <= 0) {
        coaxCooldown = COAX_INTERVAL;
        tank.coaxMuzzle.getWorldPosition(tmpCoaxPos);
        tank.gunPivot.getWorldQuaternion(tmpQuat);
        tmpBarrelDir.set(0, 0, -1).applyQuaternion(tmpQuat).normalize();
        ballistics.fireCoax(tmpCoaxPos, tmpBarrelDir);
      }

      // Engine rumble + ballistics + battlefield targets
      ballistics.updateEngineAudio(Math.abs(speed), throttle !== 0);
      ballistics.update(dt, battlefield.targets, (event) => {
        hitFeedback = event.kind;
        hitDistance = event.distance;
        hitTimer = 1.6;
      });
      battlefield.update(dt, elapsed);

      // Update camera (3rd-person MBT chase OR Sniper Gunner Sight)
      const shakeAmt = camShake * camShake;
      const shakeX = (Math.random() - 0.5) * shakeAmt * 1.1;
      const shakeY = (Math.random() - 0.5) * shakeAmt * 1.1;

      if (sniperMode) {
        tank.turretPivot.getWorldPosition(turretWorldPos);
        tank.gunPivot.getWorldQuaternion(tmpQuat);
        tmpBarrelDir.set(0, 0, -1).applyQuaternion(tmpQuat).normalize();
        camPos
          .copy(turretWorldPos)
          .add(new THREE.Vector3(0, 0.45, 0))
          .addScaledVector(tmpBarrelDir, 1.55);
        camLook.copy(camPos).addScaledVector(tmpBarrelDir, 60);
        camera.position.set(camPos.x + shakeX * 0.25, camPos.y + shakeY * 0.25, camPos.z);
        camera.lookAt(camLook);

        const targetFov = 46 / sniperZoom;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 10));
          camera.updateProjectionMatrix();
        }
      } else {
        const horizDist = Math.cos(camPitch) * camDistance;
        const vertDist = Math.sin(camPitch) * camDistance;
        const desiredPos = new THREE.Vector3(
          tank.root.position.x + Math.sin(camYaw) * horizDist,
          tank.root.position.y + 3.0 + vertDist,
          tank.root.position.z + Math.cos(camYaw) * horizDist
        );
        const minCamY = battlefield.getTerrainHeight(desiredPos.x, desiredPos.z) + 1.8;
        desiredPos.y = Math.max(desiredPos.y, minCamY);

        camPos.lerp(desiredPos, 1 - Math.exp(-8 * dt));
        camLook.set(tank.root.position.x, tank.root.position.y + 2.1, tank.root.position.z);
        camera.position.set(camPos.x + shakeX, camPos.y + shakeY, camPos.z);
        camera.lookAt(camLook);

        if (Math.abs(camera.fov - 52) > 0.1) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, 52, Math.min(1, dt * 8));
          camera.updateProjectionMatrix();
        }
      }

      // Project actual barrel aim point onto screen so player sees live turret-lag circle
      tank.muzzlePoint.getWorldPosition(tmpMuzzlePos);
      tank.muzzlePoint.getWorldQuaternion(tmpQuat);
      tmpBarrelDir.set(0, 0, -1).applyQuaternion(tmpQuat).normalize();
      gunAimProj.copy(tmpMuzzlePos).addScaledVector(tmpBarrelDir, Math.max(aimDist, 25));
      gunAimProj.project(camera);
      const turretScreenX = (gunAimProj.x * 0.5 + 0.5) * 100;
      const turretScreenY = (-gunAimProj.y * 0.5 + 0.5) * 100;
      const turretVisible = gunAimProj.z > -1 && gunAimProj.z < 1;

      renderer.render(scene, camera);

      // Throttled HUD updates (~20 Hz)
      hudTimer += dt;
      if (hudTimer >= 0.05) {
        hudTimer = 0;
        const speedKmh = Math.round(Math.abs(speed) * 3.6);
        let gear = 'N';
        if (speed < -0.5) gear = 'R';
        else if (speed > 0.5) {
          gear = speedKmh < 14 ? '1' : speedKmh < 28 ? '2' : speedKmh < 42 ? '3' : '4';
        }
        setHud({
          speedKmh,
          gear,
          reloadPct: 1 - reloadRemaining / RELOAD_TIME,
          rangeMeters: Math.round(aimDist),
          radiusMeters: Math.round(Math.hypot(tank.root.position.x, tank.root.position.z)),
          sniperMode,
          turretScreenX,
          turretScreenY,
          turretVisible,
          zoomLevel: Number(sniperZoom.toFixed(1)),
          hitText: hitFeedback,
          hitDistance,
        });
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      ballistics.dispose();
      tank.dispose();
      battlefield.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const nearBoundary = hud.radiusMeters >= ARENA_RADIUS - 10;

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-slate-900 select-none font-mono">
      <div
        ref={containerRef}
        className={`w-full h-full ${
          paused ? 'cursor-default' : hud.sniperMode ? 'cursor-none' : 'cursor-crosshair'
        }`}
      />

      {/* Gunner Sniper Sight Overlay (War Thunder mil-dot ballistic reticle) */}
      {hud.sniperMode && (
        <div className="pointer-events-none fixed inset-0">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 42%, rgba(8,10,12,0.88) 70%, rgba(0,0,0,0.98) 100%)',
            }}
          />
          <svg
            viewBox="0 0 1000 600"
            className="absolute inset-0 w-full h-full opacity-90"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Main horizontal & vertical crosshair lines */}
            <line x1="120" y1="300" x2="880" y2="300" stroke="#111" strokeWidth="1.8" />
            <line x1="500" y1="60" x2="500" y2="540" stroke="#111" strokeWidth="1.4" />
            <line x1="120" y1="300" x2="880" y2="300" stroke="#d9f99d" strokeWidth="0.7" opacity="0.7" />
            <line x1="500" y1="60" x2="500" y2="540" stroke="#d9f99d" strokeWidth="0.5" opacity="0.6" />

            {/* Ballistic elevation drop ticks */}
            {[20, 40, 60, 80, 100, 120].map((dy, i) => (
              <g key={dy}>
                <line
                  x1={500 - (i % 2 === 0 ? 18 : 10)}
                  y1={300 + dy}
                  x2={500 + (i % 2 === 0 ? 18 : 10)}
                  y2={300 + dy}
                  stroke="#111"
                  strokeWidth="1.5"
                />
                {i % 2 === 0 && (
                  <text
                    x="526"
                    y={304 + dy}
                    fontSize="11"
                    fill="#111"
                    fontWeight="bold"
                  >
                    {(i + 2) * 20}
                  </text>
                )}
              </g>
            ))}

            {/* Windage ticks */}
            {[-120, -80, -40, 40, 80, 120].map((dx) => (
              <line
                key={dx}
                x1={500 + dx}
                y1="293"
                x2={500 + dx}
                y2="307"
                stroke="#111"
                strokeWidth="1.4"
              />
            ))}

            <circle cx="500" cy="300" r="3" fill="#bef264" stroke="#111" strokeWidth="1" />
          </svg>
          <div className="absolute left-1/2 top-[53%] translate-x-6 text-[11px] font-bold tracking-wider text-lime-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {hud.rangeMeters} m · {hud.zoomLevel.toFixed(1)}×
          </div>
        </div>
      )}

      {/* 3rd-person live barrel reticle showing turret traverse convergence */}
      {!hud.sniperMode && hud.turretVisible && (
        <div
          className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${hud.turretScreenX}%`,
            top: `${hud.turretScreenY}%`,
          }}
        >
          <div
            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors ${
              hud.reloadPct >= 1
                ? 'border-lime-300/90 shadow-[0_0_8px_rgba(163,230,53,0.65)]'
                : 'border-amber-400/80'
            }`}
          >
            <div className="w-1 h-1 rounded-full bg-lime-200" />
          </div>
        </div>
      )}

      {/* Boundary warning */}
      {nearBoundary && (
        <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-red-950/80 border border-red-500/70 text-red-200 text-xs font-semibold tracking-widest uppercase">
          Perimeter {hud.radiusMeters}m / {ARENA_RADIUS}m
        </div>
      )}

      {/* War Thunder-style hit feedback toast */}
      {hud.hitText && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 text-center">
          <div
            className={`text-sm font-black tracking-[0.2em] uppercase drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
              hud.hitText === 'DESTROYED'
                ? 'text-red-400'
                : hud.hitText === 'PENETRATION'
                ? 'text-amber-300'
                : 'text-sky-200'
            }`}
          >
            {hud.hitText === 'DESTROYED'
              ? 'Target Destroyed'
              : hud.hitText === 'PENETRATION'
              ? 'Penetration'
              : 'Ricochet'}
          </div>
          <div className="text-[11px] text-white/80 drop-shadow">
            {hud.hitDistance} m
          </div>
        </div>
      )}

      {/* Minimal bottom-center tank telemetry strip */}
      <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-4 px-4 py-2 rounded bg-black/55 backdrop-blur-sm border border-white/15 text-white text-xs">
        <div className="flex items-baseline gap-1.5 min-w-[74px]">
          <span className="text-lg font-bold tabular-nums leading-none text-lime-200">
            {hud.speedKmh}
          </span>
          <span className="text-[10px] text-white/60">KM/H</span>
        </div>

        <div className="h-5 w-px bg-white/15" />

        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-white/55">GEAR</span>
          <span className="font-bold text-amber-300 w-3 text-center">{hud.gear}</span>
        </div>

        <div className="h-5 w-px bg-white/15" />

        <div className="flex items-center gap-2 min-w-[116px]">
          <span className="text-[10px] text-white/60">120MM</span>
          <div className="flex-1 h-2 bg-white/15 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.reloadPct >= 1 ? 'bg-lime-400' : 'bg-amber-400'
              }`}
              style={{ width: `${Math.round(hud.reloadPct * 100)}%` }}
            />
          </div>
        </div>

        <div className="h-5 w-px bg-white/15" />

        <div className="text-[10px] text-white/65 tracking-wider tabular-nums">
          R {hud.radiusMeters}m
        </div>

        <div className="hidden sm:block h-5 w-px bg-white/15" />
        <div className="hidden sm:block text-[10px] text-white/55 tracking-wide">
          WASD · LMB · SPACE · SHIFT · RMB
        </div>
      </div>

      <PauseMenu open={paused} onContinue={() => setPausedState(false)} />
    </div>
  );
}
