import * as THREE from 'three';

export interface TankRig {
  root: THREE.Group;
  hull: THREE.Group;
  turretPivot: THREE.Group;
  gunPivot: THREE.Group;
  barrelSlide: THREE.Group;
  muzzlePoint: THREE.Object3D;
  coaxMuzzle: THREE.Object3D;
  getTurretAngle: () => number;
  getGunElevation: () => number;
  update: (
    dt: number,
    time: number,
    forwardSpeed: number,
    turnRate: number,
    targetTurretYaw: number,
    targetGunPitch: number,
    recoil: number,
    hullPitchAccel: number,
    hullRollTurn: number,
    muzzleFlash: number
  ) => void;
  dispose: () => void;
}

function createTrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1f2428';
  ctx.fillRect(0, 0, 128, 512);

  for (let y = 0; y < 512; y += 32) {
    ctx.fillStyle = '#31373d';
    ctx.fillRect(8, y + 4, 112, 20);
    ctx.fillStyle = '#121518';
    ctx.fillRect(4, y + 24, 120, 8);
    // Rubber track pads
    ctx.fillStyle = '#262b30';
    ctx.fillRect(16, y + 7, 38, 14);
    ctx.fillRect(74, y + 7, 38, 14);
    // Center guide tooth highlight
    ctx.fillStyle = '#475569';
    ctx.fillRect(59, y + 2, 10, 26);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.5);
  return tex;
}

function createArmorNoiseTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6652';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle olive-drab panel variation & weathering streaks
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 2 + Math.random() * 8;
    const a = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(15,20,10,${a})`;
    ctx.fillRect(x, y, s, s * 0.5);
  }

  ctx.strokeStyle = 'rgba(20, 24, 18, 0.35)';
  ctx.lineWidth = 2;
  for (let p = 64; p < 256; p += 64) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Medium-fidelity modern Main Battle Tank (forward axis is -Z).
 * Tracks rest flush at local y = 0.0.
 */
export function createTankRig(): TankRig {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const armorTex = createArmorNoiseTexture();
  const leftTrackTex = createTrackTexture();
  const rightTrackTex = createTrackTexture();
  textures.push(armorTex, leftTrackTex, rightTrackTex);

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b745d,
      map: armorTex,
      roughness: 0.72,
      metalness: 0.28,
    })
  );

  const darkArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4237,
      roughness: 0.68,
      metalness: 0.36,
    })
  );

  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22272c,
      roughness: 0.52,
      metalness: 0.68,
    })
  );

  const gunMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5247,
      roughness: 0.48,
      metalness: 0.55,
    })
  );

  const opticMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.5,
      roughness: 0.1,
      metalness: 0.9,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 1.4,
    })
  );

  const tailLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.1,
    })
  );

  const muzzleFlashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const flashCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const shadow = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // --- Track assemblies (bottom rests at y = 0.0) ---
  const leftWheels: THREE.Mesh[] = [];
  const rightWheels: THREE.Mesh[] = [];
  const roadWheelGeo = trackGeo(new THREE.CylinderGeometry(0.41, 0.41, 0.56, 14));
  roadWheelGeo.rotateZ(Math.PI / 2);
  const sprocketGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.54, 10));
  sprocketGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const tex = side === -1 ? leftTrackTex : rightTrackTex;
    const trackMatInst = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.9,
        metalness: 0.15,
      })
    );

    const trackBand = shadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.88, 6.2)), trackMatInst)
    );
    trackBand.position.set(side * 1.38, 0.48, 0.0);
    hull.add(trackBand);

    // Lower contact tread rounding
    const frontCap = shadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.66, 12)), trackMatInst)
    );
    frontCap.rotation.z = Math.PI / 2;
    frontCap.position.set(side * 1.38, 0.52, -3.05);
    hull.add(frontCap);

    const rearCap = shadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.66, 12)), trackMatInst)
    );
    rearCap.rotation.z = Math.PI / 2;
    rearCap.position.set(side * 1.38, 0.52, 3.05);
    hull.add(rearCap);

    // 7 road wheels along the track skirt
    const bucket = side === -1 ? leftWheels : rightWheels;
    for (let i = 0; i < 7; i++) {
      const z = -2.35 + i * 0.78;
      const wheel = shadow(new THREE.Mesh(roadWheelGeo, darkArmorMat));
      wheel.position.set(side * 1.44, 0.41, z);
      hull.add(wheel);
      bucket.push(wheel);
    }

    const rearSprocket = shadow(new THREE.Mesh(sprocketGeo, metalMat));
    rearSprocket.position.set(side * 1.44, 0.62, 3.12);
    hull.add(rearSprocket);
    bucket.push(rearSprocket);

    const frontIdler = shadow(new THREE.Mesh(sprocketGeo, metalMat));
    frontIdler.position.set(side * 1.44, 0.62, -3.12);
    hull.add(frontIdler);
    bucket.push(frontIdler);

    // Heavy armored side skirts with ERA blocks
    const skirt = shadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.64, 6.45)), armorMat)
    );
    skirt.position.set(side * 1.78, 0.94, 0.02);
    hull.add(skirt);

    for (let i = 0; i < 6; i++) {
      const era = shadow(
        new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.42, 0.88)), darkArmorMat)
      );
      era.position.set(side * 1.88, 0.98, -2.1 + i * 0.96);
      hull.add(era);
    }
  }

  // --- Main Armored Hull ---
  const chassis = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.26, 0.82, 5.8)), armorMat)
  );
  chassis.position.set(0, 0.82, 0.05);
  hull.add(chassis);

  // Upper deck plate
  const upperDeck = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.48, 0.34, 6.1)), armorMat)
  );
  upperDeck.position.set(0, 1.24, 0.08);
  hull.add(upperDeck);

  // Sloped front glacis plate (iconic MBT wedge front)
  const glacis = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.44, 0.44, 1.45)), armorMat)
  );
  glacis.position.set(0, 1.04, -3.02);
  glacis.rotation.x = 0.48;
  hull.add(glacis);

  // Lower front hull bevel
  const lowerGlacis = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.26, 0.56, 0.72)), darkArmorMat)
  );
  lowerGlacis.position.set(0, 0.58, -3.08);
  lowerGlacis.rotation.x = -0.52;
  hull.add(lowerGlacis);

  // Driver optic viewport
  const driverOptic = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.24)),
    opticMat
  );
  driverOptic.position.set(0.0, 1.38, -2.12);
  hull.add(driverOptic);

  // Rear engine deck louvers & exhaust grates
  const engineDeck = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.14, 1.85)), darkArmorMat)
  );
  engineDeck.position.set(0, 1.44, 2.02);
  hull.add(engineDeck);

  for (let i = 0; i < 4; i++) {
    const grille = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.06, 0.24)),
      metalMat
    );
    grille.position.set(i < 2 ? -0.58 : 0.58, 1.52, 1.65 + (i % 2) * 0.58);
    hull.add(grille);
  }

  // Headlights & brake lights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.12)), headlightMat);
    hl.position.set(side * 1.25, 1.28, -3.02);
    hull.add(hl);

    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.1)), tailLightMat);
    tl.position.set(side * 1.3, 1.22, 3.16);
    hull.add(tl);
  }

  // --- INDEPENDENT ROTATING TURRET ---
  const turretPivot = new THREE.Group();
  turretPivot.position.set(0, 1.46, -0.25);
  hull.add(turretPivot);

  // Main turret core
  const turretBody = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 0.72, 2.65)), armorMat)
  );
  turretBody.position.set(0, 0.36, 0.05);
  turretPivot.add(turretBody);

  // Turret bustle (ammo rack overhang at rear)
  const bustle = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.62, 1.45)), darkArmorMat)
  );
  bustle.position.set(0, 0.4, 1.85);
  turretPivot.add(bustle);

  // Wedge cheek composite armor (Leopard 2A6 / MBT silhouette)
  for (const side of [-1, 1]) {
    const cheek = shadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.68, 1.42)), armorMat)
    );
    cheek.position.set(side * 0.88, 0.35, -1.22);
    cheek.rotation.y = side * -0.42;
    turretPivot.add(cheek);

    // Smoke grenade discharger pods (4-tube cluster)
    const pod = shadow(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.42)), metalMat)
    );
    pod.position.set(side * 1.28, 0.46, -0.65);
    pod.rotation.y = side * -0.35;
    pod.rotation.x = -0.22;
    turretPivot.add(pod);
  }

  // Gun mantlet recess
  const mantlet = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.56, 0.62)), darkArmorMat)
  );
  mantlet.position.set(0, 0.36, -1.48);
  turretPivot.add(mantlet);

  // Gunner primary thermal sight housing
  const sightBox = shadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.58)), darkArmorMat)
  );
  sightBox.position.set(0.66, 0.84, -0.82);
  turretPivot.add(sightBox);

  const sightLens = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.08)),
    opticMat
  );
  sightLens.position.set(0.66, 0.84, -1.12);
  turretPivot.add(sightLens);

  // Commander cupola + hatch + CITV periscope
  const cupola = shadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.4, 0.2, 12)), darkArmorMat)
  );
  cupola.position.set(0.56, 0.82, 0.25);
  turretPivot.add(cupola);

  const citv = shadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.32, 10)), metalMat)
  );
  citv.position.set(-0.62, 0.88, 0.08);
  turretPivot.add(citv);

  // Whip antenna swaying slightly with movement
  const antenna = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.02, 2.2, 6)),
    metalMat
  );
  antenna.position.set(-0.92, 1.72, 1.85);
  turretPivot.add(antenna);

  // --- INDEPENDENT ELEVATING 120MM MAIN GUN ---
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0, 0.36, -1.52);
  turretPivot.add(gunPivot);

  const barrelSlide = new THREE.Group();
  gunPivot.add(barrelSlide);

  const breech = shadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.2, 0.72, 12)), metalMat)
  );
  breech.rotation.x = Math.PI / 2;
  breech.position.set(0, 0, -0.34);
  barrelSlide.add(breech);

  const mainTube = shadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.125, 4.9, 14)), gunMetalMat)
  );
  mainTube.rotation.x = Math.PI / 2;
  mainTube.position.set(0, 0, -2.65);
  barrelSlide.add(mainTube);

  // Bore evacuator (fume extractor)
  const evacuator = shadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.155, 0.155, 0.92, 14)), darkArmorMat)
  );
  evacuator.rotation.x = Math.PI / 2;
  evacuator.position.set(0, 0, -2.18);
  barrelSlide.add(evacuator);

  // Muzzle tip & reference sensor
  const muzzleCollar = shadow(
    new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.32, 12)), metalMat)
  );
  muzzleCollar.rotation.x = Math.PI / 2;
  muzzleCollar.position.set(0, 0, -5.05);
  barrelSlide.add(muzzleCollar);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, -5.32);
  barrelSlide.add(muzzlePoint);

  // Coaxial 7.62mm machine gun barrel
  const coaxBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.025, 0.028, 1.1, 6)),
    metalMat
  );
  coaxBarrel.rotation.x = Math.PI / 2;
  coaxBarrel.position.set(-0.34, -0.02, -0.58);
  gunPivot.add(coaxBarrel);

  const coaxMuzzle = new THREE.Object3D();
  coaxMuzzle.position.set(-0.34, -0.02, -1.16);
  gunPivot.add(coaxMuzzle);

  // Main gun muzzle flash cone + burst light
  const flashConeGeo = trackGeo(new THREE.ConeGeometry(0.75, 3.1, 8));
  flashConeGeo.rotateX(-Math.PI / 2);
  flashConeGeo.translate(0, 0, -1.55);
  const flashCone = new THREE.Mesh(flashConeGeo, flashCoreMat);
  flashCone.position.copy(muzzlePoint.position);
  flashCone.visible = false;
  barrelSlide.add(flashCone);

  const flashSideGeo = trackGeo(new THREE.SphereGeometry(0.85, 10, 8));
  flashSideGeo.scale(1.65, 0.85, 0.85);
  const flashCore = new THREE.Mesh(flashSideGeo, muzzleFlashMat);
  flashCore.position.copy(muzzlePoint.position);
  flashCore.visible = false;
  barrelSlide.add(flashCore);

  const muzzleLight = new THREE.PointLight(0xfb923c, 0, 26, 1.6);
  muzzleLight.position.set(0, 0, -5.6);
  barrelSlide.add(muzzleLight);

  let currentTurretYaw = 0; // local to hull (0 = -Z)
  let currentGunPitch = 0; // positive = elevate up
  let wheelAngle = 0;
  let smoothHullPitch = 0;
  let smoothHullRoll = 0;

  const TURRET_TRAVERSE_RATE = 0.92; // rad/s (~53 deg/s responsive MBT turret)
  const GUN_ELEV_RATE = 0.65; // rad/s
  const MIN_ELEV = -0.14; // -8 deg depression
  const MAX_ELEV = 0.36; // +20 deg elevation

  const update = (
    dt: number,
    time: number,
    forwardSpeed: number,
    turnRate: number,
    targetTurretYaw: number,
    targetGunPitch: number,
    recoil: number,
    hullPitchAccel: number,
    hullRollTurn: number,
    muzzleFlash: number
  ) => {
    // Scroll track treads and spin road wheels based on movement + neutral steer
    const leftVel = forwardSpeed + turnRate * 1.45;
    const rightVel = forwardSpeed - turnRate * 1.45;
    leftTrackTex.offset.y -= leftVel * dt * 0.42;
    rightTrackTex.offset.y -= rightVel * dt * 0.42;

    wheelAngle -= forwardSpeed * dt * 2.2;
    leftWheels.forEach((w) => {
      w.rotation.x = wheelAngle - turnRate * time * 0.0;
    });
    rightWheels.forEach((w) => {
      w.rotation.x = wheelAngle;
    });

    // Heavy turret traverse & gun elevation
    const yawDiff = shortestAngleDiff(currentTurretYaw, targetTurretYaw);
    const maxYawStep = TURRET_TRAVERSE_RATE * dt;
    currentTurretYaw += THREE.MathUtils.clamp(yawDiff, -maxYawStep, maxYawStep);
    turretPivot.rotation.y = currentTurretYaw;

    const clampedPitch = THREE.MathUtils.clamp(targetGunPitch, MIN_ELEV, MAX_ELEV);
    const pitchDiff = clampedPitch - currentGunPitch;
    const maxPitchStep = GUN_ELEV_RATE * dt;
    currentGunPitch += THREE.MathUtils.clamp(pitchDiff, -maxPitchStep, maxPitchStep);
    gunPivot.rotation.x = currentGunPitch;

    // 120mm barrel recoil kickback
    barrelSlide.position.z = recoil * 0.85;

    // Hull suspension pitch/roll + antenna whip
    smoothHullPitch = THREE.MathUtils.lerp(smoothHullPitch, hullPitchAccel, Math.min(1, dt * 8));
    smoothHullRoll = THREE.MathUtils.lerp(smoothHullRoll, hullRollTurn, Math.min(1, dt * 8));
    hull.rotation.x = smoothHullPitch;
    hull.rotation.z = smoothHullRoll;
    antenna.rotation.x = THREE.MathUtils.clamp(forwardSpeed * 0.025 + recoil * 0.25, -0.35, 0.35) + Math.sin(time * 7) * 0.02;

    // Muzzle flash burst
    const showFlash = muzzleFlash > 0.06;
    flashCone.visible = showFlash;
    flashCore.visible = showFlash;
    if (showFlash) {
      muzzleFlashMat.opacity = muzzleFlash;
      flashCoreMat.opacity = muzzleFlash * 0.9;
      flashCone.scale.set(0.7 + muzzleFlash * 0.65, 0.7 + muzzleFlash * 0.65, 0.6 + muzzleFlash * 0.9);
      flashCore.scale.setScalar(0.55 + muzzleFlash * 0.95);
    }
    muzzleLight.intensity = muzzleFlash * 18;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    hull,
    turretPivot,
    gunPivot,
    barrelSlide,
    muzzlePoint,
    coaxMuzzle,
    getTurretAngle: () => currentTurretYaw,
    getGunElevation: () => currentGunPitch,
    update,
    dispose,
  };
}
