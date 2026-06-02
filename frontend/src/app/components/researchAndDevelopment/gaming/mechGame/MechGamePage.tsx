import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PauseMenu } from '../PauseMenu';
import { createAirMechJet } from './airMechModel';
import { ARENA_RADIUS, createArenaScene } from './arenaScene';
import { createWeaponsSystem } from './weaponsSystem';

const MAX_FLIGHT_RADIUS = ARENA_RADIUS - 1.8;
const MIN_ALTITUDE = 1.8;
const MAX_ALTITUDE = 10.5;
const BASE_ALTITUDE = 4.2;

const JET_CRUISE_SPEED = 58;
const JET_ACCELERATION = 112;
const JET_DRAG = 4.2;
const VERTICAL_SPEED = 30;

const MECH_SPEED = 14;
const MECH_ACCELERATION = 64;
const MECH_DRAG = 5.2;

const TRANSFORM_SPEED = 2.4;
const TRAIL_POINTS = 28;

interface WingTrail {
  mesh: THREE.Line;
  positions: Float32Array;
  material: THREE.LineBasicMaterial;
  geometry: THREE.BufferGeometry;
  initialized: boolean;
  update: (worldPos: THREE.Vector3, visible: boolean, opacityScale: number) => void;
  dispose: () => void;
}

function createWingTrail(): WingTrail {
  const positions = new Float32Array(TRAIL_POINTS * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const mesh = new THREE.Line(geometry, material);
  mesh.frustumCulled = false;

  const trail: WingTrail = {
    mesh,
    positions,
    material,
    geometry,
    initialized: false,
    update(worldPos: THREE.Vector3, visible: boolean, opacityScale: number) {
      if (!trail.initialized) {
        for (let i = 0; i < TRAIL_POINTS; i++) {
          positions[i * 3] = worldPos.x;
          positions[i * 3 + 1] = worldPos.y;
          positions[i * 3 + 2] = worldPos.z;
        }
        trail.initialized = true;
      } else {
        for (let i = TRAIL_POINTS - 1; i > 0; i--) {
          positions[i * 3] = positions[(i - 1) * 3];
          positions[i * 3 + 1] = positions[(i - 1) * 3 + 1];
          positions[i * 3 + 2] = positions[(i - 1) * 3 + 2];
        }
        positions[0] = worldPos.x;
        positions[1] = worldPos.y;
        positions[2] = worldPos.z;
      }
      geometry.attributes.position.needsUpdate = true;
      material.opacity = (visible ? 0.5 : 0.14) * opacityScale;
      mesh.visible = opacityScale > 0.04;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };

  return trail;
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function MechGamePage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  const setPausedState = (next: boolean) => {
    pausedRef.current = next;
    setPaused(next);
  };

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
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9ab8d4);
    scene.fog = new THREE.FogExp2(0x9ab8d4, 0.0082);

    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.5,
      320
    );

    const hemiLight = new THREE.HemisphereLight(0xcfe4ff, 0x4b5563, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.15);
    sunLight.position.set(26, 38, 20);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 110;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.65);
    rimLight.position.set(-24, 16, -22);
    scene.add(rimLight);

    const arena = createArenaScene();
    scene.add(arena.group);

    const jet = createAirMechJet();
    jet.root.position.set(0, BASE_ALTITUDE, 0);
    scene.add(jet.root);

    const leftTrail = createWingTrail();
    const rightTrail = createWingTrail();
    scene.add(leftTrail.mesh);
    scene.add(rightTrail.mesh);

    const weapons = createWeaponsSystem();
    scene.add(weapons.group);

    // Input state
    const pressed = new Set<string>();
    const preventKeys = new Set([
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
    ]);

    let isMech = false;
    let transformProgress = 0; // 0 = Jet, 1 = Mech
    let transformPulse = 0;
    let savedJetAltitude = BASE_ALTITUDE;
    let isFiring = false;
    const mouseNdc = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BASE_ALTITUDE);
    const aimPoint = new THREE.Vector3(0, BASE_ALTITUDE, -10);
    const leftMuzzlePos = new THREE.Vector3();
    const rightMuzzlePos = new THREE.Vector3();
    const fallbackAimDir = new THREE.Vector3(0, 0, -1);

    const updateMouseNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      mouseNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    const handlePointerMove = (event: PointerEvent) => {
      updateMouseNdc(event.clientX, event.clientY);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (pausedRef.current) return;
      updateMouseNdc(event.clientX, event.clientY);
      if (event.button === 0) {
        isFiring = true;
      }
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (event.button === 0) {
        isFiring = false;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape' && !event.repeat) {
        event.preventDefault();
        const next = !pausedRef.current;
        setPausedState(next);
        if (next) {
          pressed.clear();
          isFiring = false;
        }
        return;
      }
      if (pausedRef.current) return;
      if (preventKeys.has(event.code)) {
        event.preventDefault();
      }
      if (
        (event.code === 'ShiftLeft' || event.code === 'ShiftRight') &&
        !event.repeat
      ) {
        if (!isMech) {
          savedJetAltitude = THREE.MathUtils.clamp(
            jet.root.position.y,
            BASE_ALTITUDE * 0.8,
            MAX_ALTITUDE
          );
        }
        isMech = !isMech;
        transformPulse = 1.0;
      }
      pressed.add(event.code);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      pressed.delete(event.code);
    };

    const handleBlur = () => {
      pressed.clear();
      isFiring = false;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handleBlur);

    // Flight & locomotion state
    const velocity = new THREE.Vector3();
    const targetInput = new THREE.Vector3();
    const camPos = new THREE.Vector3(0, 18.5, 21.5);
    const camTarget = new THREE.Vector3(0, BASE_ALTITUDE - 0.8, 0);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();
    const leftTipWorld = new THREE.Vector3();
    const rightTipWorld = new THREE.Vector3();

    let yaw = 0;
    let bankRoll = 0;
    let pitchTilt = 0;
    let verticalVel = 0;
    let walkPhase = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;

    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (pausedRef.current) {
        renderer.render(scene, camera);
        return;
      }
      elapsed += dt;

      // Advance Jet <-> Mech transformation
      const targetTransform = isMech ? 1 : 0;
      if (transformProgress < targetTransform) {
        transformProgress = Math.min(targetTransform, transformProgress + TRANSFORM_SPEED * dt);
      } else if (transformProgress > targetTransform) {
        transformProgress = Math.max(targetTransform, transformProgress - TRANSFORM_SPEED * dt);
      }
      transformPulse = Math.max(0, transformPulse - dt * 2.2);

      // Horizontal input
      let moveX = 0;
      let moveZ = 0;
      if (pressed.has('KeyA') || pressed.has('ArrowLeft')) moveX -= 1;
      if (pressed.has('KeyD') || pressed.has('ArrowRight')) moveX += 1;
      if (pressed.has('KeyW') || pressed.has('ArrowUp')) moveZ -= 1;
      if (pressed.has('KeyS') || pressed.has('ArrowDown')) moveZ += 1;

      const accel = THREE.MathUtils.lerp(JET_ACCELERATION, MECH_ACCELERATION, transformProgress);
      const drag = THREE.MathUtils.lerp(JET_DRAG, MECH_DRAG, transformProgress);
      const maxSpeed = THREE.MathUtils.lerp(JET_CRUISE_SPEED, MECH_SPEED, transformProgress);

      if (moveX !== 0 || moveZ !== 0) {
        targetInput.set(moveX, 0, moveZ).normalize();
        velocity.x += targetInput.x * accel * dt;
        velocity.z += targetInput.z * accel * dt;
      }

      const damp = Math.exp(-drag * dt);
      velocity.x *= damp;
      velocity.z *= damp;

      const horizSpeed = Math.hypot(velocity.x, velocity.z);
      if (horizSpeed > maxSpeed) {
        const s = maxSpeed / horizSpeed;
        velocity.x *= s;
        velocity.z *= s;
      }

      // Altitude handling: drop cleanly to deck in Mech mode, lift & fly freely in Jet mode
      if (isMech) {
        const targetY = 0;
        const nextY = THREE.MathUtils.lerp(jet.root.position.y, targetY, Math.min(1, dt * 7.5));
        verticalVel = (nextY - jet.root.position.y) / Math.max(dt, 0.001);
        jet.root.position.y = Math.max(0, nextY);
      } else if (transformProgress > 0.15) {
        // Ascending during Mech -> Jet takeoff
        const nextY = THREE.MathUtils.lerp(
          jet.root.position.y,
          savedJetAltitude,
          Math.min(1, dt * 6.5)
        );
        verticalVel = (nextY - jet.root.position.y) / Math.max(dt, 0.001);
        jet.root.position.y = nextY;
      } else {
        let moveY = 0;
        if (pressed.has('Space') || pressed.has('KeyE')) moveY += 1;
        if (pressed.has('KeyQ') || pressed.has('KeyC')) moveY -= 1;
        const targetVy = moveY * VERTICAL_SPEED;
        verticalVel = THREE.MathUtils.lerp(verticalVel, targetVy, Math.min(1, dt * 8));
        jet.root.position.y = THREE.MathUtils.clamp(
          jet.root.position.y + verticalVel * dt,
          MIN_ALTITUDE,
          MAX_ALTITUDE
        );
        savedJetAltitude = jet.root.position.y;
      }

      // Integrate XZ and clamp inside 20-meter radius circular perimeter
      jet.root.position.x += velocity.x * dt;
      jet.root.position.z += velocity.z * dt;

      const distFromCenter = Math.hypot(jet.root.position.x, jet.root.position.z);
      if (distFromCenter > MAX_FLIGHT_RADIUS) {
        const nx = jet.root.position.x / distFromCenter;
        const nz = jet.root.position.z / distFromCenter;
        jet.root.position.x = nx * MAX_FLIGHT_RADIUS;
        jet.root.position.z = nz * MAX_FLIGHT_RADIUS;

        const outwardDot = velocity.x * nx + velocity.z * nz;
        if (outwardDot > 0) {
          velocity.x -= outwardDot * nx;
          velocity.z -= outwardDot * nz;
        }
      }

      const currentSpeed = Math.hypot(velocity.x, velocity.z);
      const jetSpeedRatio = THREE.MathUtils.clamp(currentSpeed / 30, 0, 1);
      const mechSpeedRatio = THREE.MathUtils.clamp(currentSpeed / 12, 0, 1);
      const speedRatio = THREE.MathUtils.lerp(jetSpeedRatio, mechSpeedRatio, transformProgress);

      // Raycast mouse onto horizontal plane at current muzzle altitude
      const aimHeight = THREE.MathUtils.lerp(
        jet.root.position.y,
        jet.root.position.y + 1.85,
        transformProgress
      );
      aimPlane.constant = -aimHeight;
      raycaster.setFromCamera(mouseNdc, camera);
      const hasAimHit = raycaster.ray.intersectPlane(aimPlane, aimPoint) !== null;
      if (!hasAimHit) {
        aimPoint.set(
          jet.root.position.x - Math.sin(yaw) * 14,
          aimHeight,
          jet.root.position.z - Math.cos(yaw) * 14
        );
      }

      let targetRoll = 0;
      if (isFiring) {
        const dx = aimPoint.x - jet.root.position.x;
        const dz = aimPoint.z - jet.root.position.z;
        if (dx * dx + dz * dz > 0.09) {
          const targetYaw = Math.atan2(-dx, -dz);
          const yawDiff = shortestAngleDiff(yaw, targetYaw);
          yaw += yawDiff * Math.min(1, dt * 14);
          targetRoll =
            THREE.MathUtils.clamp(yawDiff * 1.15, -0.58, 0.58) * (1 - transformProgress);
        }
      } else if (currentSpeed > 0.35) {
        const targetYaw = Math.atan2(-velocity.x, -velocity.z);
        const yawDiff = shortestAngleDiff(yaw, targetYaw);
        const turnRate = THREE.MathUtils.lerp(6.8, 9.5, transformProgress);
        yaw += yawDiff * Math.min(1, dt * turnRate);
        targetRoll =
          THREE.MathUtils.clamp(yawDiff * 1.45, -0.72, 0.72) * (1 - transformProgress);
      }

      bankRoll = THREE.MathUtils.lerp(bankRoll, targetRoll, Math.min(1, dt * 7.5));
      const jetPitch =
        THREE.MathUtils.clamp(verticalVel * 0.025, -0.32, 0.32) - jetSpeedRatio * 0.08;
      const mechLean = -mechSpeedRatio * 0.09;
      const targetPitch = THREE.MathUtils.lerp(jetPitch, mechLean, transformProgress);
      pitchTilt = THREE.MathUtils.lerp(pitchTilt, targetPitch, Math.min(1, dt * 7));

      // Advance walk stride when moving in Mech mode
      if (transformProgress > 0.25 && currentSpeed > 0.25) {
        walkPhase += dt * currentSpeed * 0.92;
      }

      // Hover bob in Jet mode; non-negative stride bounce in Mech mode so feet never sink underground
      const jetHover = Math.sin(elapsed * 2.6) * THREE.MathUtils.lerp(0.14, 0.03, jetSpeedRatio);
      const mechBounce = Math.abs(Math.sin(walkPhase)) * 0.12 * mechSpeedRatio;
      jet.body.position.y = THREE.MathUtils.lerp(jetHover, mechBounce, transformProgress);

      jet.root.rotation.set(0, yaw, 0);
      jet.body.rotation.order = 'YXZ';
      jet.body.rotation.x = pitchTilt;
      jet.body.rotation.z = bankRoll;

      jet.update(
        elapsed,
        speedRatio,
        transformProgress,
        walkPhase,
        transformPulse,
        weapons.getMuzzleFlashIntensity()
      );
      jet.root.updateMatrixWorld(true);

      // Fire dual tracer bullet streams from wing cannons (Jet) or arm blasters (Mech)
      jet.getMuzzlePositions(leftMuzzlePos, rightMuzzlePos, transformProgress);
      fallbackAimDir.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      weapons.update(
        dt,
        isFiring,
        leftMuzzlePos,
        rightMuzzlePos,
        aimPoint,
        fallbackAimDir
      );

      // Update wingtip contrails (fade out when transformed into Mech)
      jet.leftWingTip.getWorldPosition(leftTipWorld);
      jet.rightWingTip.getWorldPosition(rightTipWorld);
      leftTrail.update(leftTipWorld, currentSpeed > 5.0, 1 - transformProgress);
      rightTrail.update(rightTipWorld, currentSpeed > 5.0, 1 - transformProgress);

      arena.update(elapsed, dt, jet.root.position);

      // Camera subtly lowers & moves closer in Mech mode, lifts back out in Jet mode
      const leadScale = THREE.MathUtils.lerp(0.14, 0.22, transformProgress);
      const leadX = velocity.x * leadScale;
      const leadZ = velocity.z * leadScale;
      const camLift = THREE.MathUtils.lerp(
        13.8 + (jet.root.position.y - BASE_ALTITUDE) * 0.45,
        7.8,
        transformProgress
      );
      const camBack = THREE.MathUtils.lerp(18.2, 11.4, transformProgress);

      desiredCamPos.set(
        jet.root.position.x * 0.62 + leadX,
        jet.root.position.y + camLift,
        jet.root.position.z * 0.62 + camBack + leadZ
      );
      desiredCamTarget.set(
        jet.root.position.x * 0.8 + leadX * 0.4,
        jet.root.position.y * 0.65 + transformProgress * 1.45,
        jet.root.position.z * 0.8 + leadZ * 0.4
      );

      const camSmooth = 1 - Math.exp(-5.4 * dt);
      camPos.lerp(desiredCamPos, camSmooth);
      camTarget.lerp(desiredCamTarget, camSmooth);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      renderer.render(scene, camera);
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
      window.removeEventListener('pointercancel', handleBlur);
      weapons.dispose();
      leftTrail.dispose();
      rightTrail.dispose();
      jet.dispose();
      arena.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        className={`fixed inset-0 w-screen h-screen overflow-hidden bg-slate-900 select-none ${
          paused ? 'cursor-default' : 'cursor-crosshair'
        }`}
      />
      <PauseMenu open={paused} onContinue={() => setPausedState(false)} />
    </>
  );
}
