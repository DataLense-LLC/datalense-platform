import * as THREE from 'three';

export interface AirMechJetRig {
  root: THREE.Group;
  body: THREE.Group;
  leftFlame: THREE.Mesh;
  rightFlame: THREE.Mesh;
  leftInnerFlame: THREE.Mesh;
  rightInnerFlame: THREE.Mesh;
  thrusterLight: THREE.PointLight;
  leftWingTip: THREE.Object3D;
  rightWingTip: THREE.Object3D;
  getMuzzlePositions: (
    leftOut: THREE.Vector3,
    rightOut: THREE.Vector3,
    transform: number
  ) => void;
  update: (
    time: number,
    speedRatio: number,
    transform: number,
    walkPhase: number,
    transformPulse: number,
    muzzleFlash: number
  ) => void;
  dispose: () => void;
}

function createArmorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 64; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 4 + Math.random() * 14;
    ctx.fillStyle =
      Math.random() > 0.5
        ? 'rgba(255, 255, 255, 0.045)'
        : 'rgba(15, 23, 42, 0.06)';
    ctx.fillRect(x, y, w, 1);
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
  for (let y = 36; y < 256; y += 64) {
    for (let x = 8; x < 256; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

const lerp = THREE.MathUtils.lerp;

/**
 * Builds a medium-fidelity AirMech Striker-style transforming unit.
 * transform = 0 -> sleek flying Jet (forward = -Z)
 * transform = 1 -> grounded bipedal Mech (feet rest at local y = 0)
 */
export function createAirMechJet(): AirMechJetRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const SCALE = 0.72;
  body.scale.setScalar(SCALE);
  root.add(body);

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

  const armorTex = createArmorTexture();
  textures.push(armorTex);

  const primaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: armorTex,
      roughness: 0.42,
      metalness: 0.55,
    })
  );

  const darkArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.52,
      metalness: 0.68,
    })
  );

  const midSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.48,
      metalness: 0.62,
    })
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.36,
      metalness: 0.35,
    })
  );

  const cyanGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.45,
      roughness: 0.08,
      metalness: 0.92,
    })
  );

  const outerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const innerFlameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const transformRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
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

  const muzzleFlashGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.72, 6));
  muzzleFlashGeo.rotateX(-Math.PI / 2);
  muzzleFlashGeo.translate(0, 0, -0.34);

  const enableShadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // --- Expanding energy pulse ring shown briefly when transforming ---
  const transformRingGeo = trackGeo(new THREE.RingGeometry(0.9, 1.32, 32));
  transformRingGeo.rotateX(-Math.PI / 2);
  const transformRing = new THREE.Mesh(transformRingGeo, transformRingMat);
  transformRing.position.y = 0.25;
  body.add(transformRing);

  // --- PELVIS / WAIST (drops from rear belly to mech hip level) ---
  const pelvisGroup = new THREE.Group();
  body.add(pelvisGroup);

  const pelvisBlock = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.42, 0.78)), darkArmorMat)
  );
  pelvisGroup.add(pelvisBlock);

  const codpiece = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.56, 0.58)), accentMat)
  );
  codpiece.position.set(0, -0.04, -0.22);
  pelvisGroup.add(codpiece);

  // Skirt armor plates (visible on mech hips)
  const skirtPlates: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const skirt = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.48, 0.74)), midSlateMat)
    );
    skirt.position.set(side * 0.52, -0.1, 0);
    skirt.rotation.z = side * 0.14;
    pelvisGroup.add(skirt);
    skirtPlates.push(skirt);
  }

  // --- LEGS (tucked straight back under fuselage in Jet, straight down in Mech) ---
  // Exact mech standing math: pelvis.y = 2.1, hipOffset.y = -0.1 -> hip = 2.00
  // upperLeg = 0.92 -> knee = 1.08; lowerLeg = 0.88 -> ankle = 0.20; foot = 0.20 tall (-0.10 offset) -> bottom = 0.00!
  interface LegRig {
    hipPivot: THREE.Group;
    kneePivot: THREE.Group;
    anklePivot: THREE.Group;
    side: -1 | 1;
  }

  const createLeg = (side: -1 | 1): LegRig => {
    const hipPivot = new THREE.Group();
    pelvisGroup.add(hipPivot);

    const thigh = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.92, 0.52)), primaryMat)
    );
    thigh.position.set(0, -0.46, 0);
    hipPivot.add(thigh);

    const thighStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.5, 0.16, 0.34)),
      accentMat
    );
    thighStripe.position.set(0, -0.35, -0.08);
    hipPivot.add(thighStripe);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.92, 0);
    hipPivot.add(kneePivot);

    const kneeJoint = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.44)), darkArmorMat)
    );
    kneeJoint.position.set(0, 0, -0.08);
    kneePivot.add(kneeJoint);

    const shin = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.88, 0.62)), midSlateMat)
    );
    shin.position.set(0, -0.44, 0.04);
    kneePivot.add(shin);

    const shinGuard = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.62, 0.22)), primaryMat)
    );
    shinGuard.position.set(0, -0.36, -0.26);
    kneePivot.add(shinGuard);

    // Calf mini-thruster accent
    const calfGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.26, 0.08)),
      cyanGlowMat
    );
    calfGlow.position.set(0, -0.25, 0.36);
    kneePivot.add(calfGlow);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.88, 0);
    kneePivot.add(anklePivot);

    const foot = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.2, 0.96)), darkArmorMat)
    );
    foot.position.set(0, -0.1, -0.18);
    anklePivot.add(foot);

    const toeCap = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.34)), accentMat)
    );
    toeCap.position.set(0, -0.09, -0.6);
    anklePivot.add(toeCap);

    return { hipPivot, kneePivot, anklePivot, side };
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  // --- TORSO CORE (shared jet fuselage / mech chest) ---
  const torsoGroup = new THREE.Group();
  body.add(torsoGroup);

  const fuselage = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.56, 2.35)), primaryMat)
  );
  fuselage.position.set(0, 0.0, 0.0);
  torsoGroup.add(fuselage);

  const chestPlate = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.3, 1.05)), midSlateMat)
  );
  chestPlate.position.set(0, 0.24, -0.15);
  torsoGroup.add(chestPlate);

  // Reactor core glow (under belly in Jet, glows on chest in Mech)
  const coreMesh = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.14, 0.25, 16)),
    cyanGlowMat
  );
  coreMesh.rotation.x = Math.PI / 2;
  coreMesh.position.set(0, -0.3, -0.18);
  torsoGroup.add(coreMesh);

  // Side intake blocks attached to torso flanks
  const intakeCoreMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 })
  );
  for (const side of [-1, 1]) {
    const intake = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.42, 1.4)), midSlateMat)
    );
    intake.position.set(side * 0.68, -0.02, -0.18);
    torsoGroup.add(intake);

    const lip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.3, 0.1)),
      intakeCoreMat
    );
    lip.position.set(side * 0.68, -0.02, -0.88);
    torsoGroup.add(lip);

    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.09, 0.92)),
      cyanGlowMat
    );
    strip.position.set(side * 0.87, 0.06, -0.18);
    torsoGroup.add(strip);
  }

  // --- NOSECONE (points forward in Jet, folds down into armored breastplate in Mech) ---
  const nosePivot = new THREE.Group();
  torsoGroup.add(nosePivot);

  const noseGeo = trackGeo(new THREE.ConeGeometry(0.56, 1.72, 4));
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.scale(1.06, 0.56, 1);
  const nose = enableShadows(new THREE.Mesh(noseGeo, primaryMat));
  nose.position.set(0, -0.02, -0.86);
  nosePivot.add(nose);

  const probeGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.04, 0.46, 8));
  probeGeo.rotateX(Math.PI / 2);
  const probe = new THREE.Mesh(probeGeo, darkArmorMat);
  probe.position.set(0, -0.02, -1.82);
  nosePivot.add(probe);

  const noseBand = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.36, 0.24)), accentMat)
  );
  noseBand.position.set(0, 0.0, -0.16);
  nosePivot.add(noseBand);

  // --- CANOPY ---
  const canopyGroup = new THREE.Group();
  torsoGroup.add(canopyGroup);

  const canopy = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.3, 1.15)), canopyMat)
  );
  canopy.position.set(0, 0.34, -0.45);
  canopy.rotation.x = 0.16;
  canopyGroup.add(canopy);

  const canopyFrontGeo = trackGeo(new THREE.ConeGeometry(0.38, 0.62, 4));
  canopyFrontGeo.rotateY(Math.PI / 4);
  canopyFrontGeo.rotateX(-Math.PI / 2);
  canopyFrontGeo.scale(0.95, 0.6, 1);
  const canopyFront = enableShadows(new THREE.Mesh(canopyFrontGeo, canopyMat));
  canopyFront.position.set(0, 0.29, -1.24);
  canopyGroup.add(canopyFront);

  // --- MECH HEAD (tucked inside fuselage in Jet, rises upright in Mech) ---
  const headGroup = new THREE.Group();
  body.add(headGroup);

  const helmet = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.52, 0.66)), primaryMat)
  );
  headGroup.add(helmet);

  const visor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.52, 0.16, 0.14)),
    cyanGlowMat
  );
  visor.position.set(0, 0.04, -0.32);
  headGroup.add(visor);

  const crest = enableShadows(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.26, 0.72)), accentMat)
  );
  crest.position.set(0, 0.3, 0.04);
  headGroup.add(crest);

  for (const side of [-1, 1]) {
    const fin = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.36, 0.14)), accentMat)
    );
    fin.position.set(side * 0.26, 0.32, -0.18);
    fin.rotation.z = side * -0.45;
    fin.rotation.x = 0.28;
    headGroup.add(fin);
  }

  // --- ARMS (tucked back along fuselage flanks in Jet, unfold into shoulder + forearm + blaster in Mech) ---
  interface ArmRig {
    shoulderPivot: THREE.Group;
    elbowPivot: THREE.Group;
    side: -1 | 1;
  }

  const createArm = (side: -1 | 1): ArmRig & { muzzle: THREE.Object3D; flash: THREE.Mesh } => {
    const shoulderPivot = new THREE.Group();
    body.add(shoulderPivot);

    // Armored pauldron
    const pauldron = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.54, 0.68)), primaryMat)
    );
    pauldron.position.set(side * 0.16, 0.02, 0);
    shoulderPivot.add(pauldron);

    const pauldronTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.66, 0.14, 0.5)),
      accentMat
    );
    pauldronTrim.position.set(side * 0.18, 0.18, 0);
    shoulderPivot.add(pauldronTrim);

    const upperArm = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.68, 0.36)), darkArmorMat)
    );
    upperArm.position.set(side * 0.2, -0.46, 0);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(side * 0.2, -0.82, 0);
    shoulderPivot.add(elbowPivot);

    const forearm = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.72, 0.44)), midSlateMat)
    );
    forearm.position.set(0, -0.34, -0.02);
    elbowPivot.add(forearm);

    const fist = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.26, 0.34)), darkArmorMat)
    );
    fist.position.set(0, -0.76, -0.02);
    elbowPivot.add(fist);

    // Mounted AirMech twin-barrel blaster on outer forearm
    const blaster = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.26, 0.92)), darkArmorMat)
    );
    blaster.position.set(side * 0.26, -0.48, -0.36);
    elbowPivot.add(blaster);

    const muzzle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8)),
      cyanGlowMat
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(side * 0.26, -0.48, -0.84);
    elbowPivot.add(muzzle);

    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(side * 0.26, -0.48, -0.96);
    elbowPivot.add(muzzleAnchor);

    const flash = new THREE.Mesh(muzzleFlashGeo, muzzleFlashMat);
    flash.position.copy(muzzleAnchor.position);
    flash.visible = false;
    elbowPivot.add(flash);

    return { shoulderPivot, elbowPivot, side, muzzle: muzzleAnchor, flash };
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // --- WING & THRUSTER PACK (flat jet tail/wings in Jet, upright Gundam/AirMech winged jetpack in Mech) ---
  const packPivot = new THREE.Group();
  body.add(packPivot);

  const wingPivots: {
    pivot: THREE.Group;
    side: -1 | 1;
    tip: THREE.Object3D;
    gunMuzzle: THREE.Object3D;
    gunFlash: THREE.Mesh;
  }[] = [];

  for (const side of [-1, 1] as const) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.42, 0.08, 0.0);
    packPivot.add(wingPivot);

    const shape = new THREE.Shape();
    shape.moveTo(0, 0.72);
    shape.lineTo(side * 2.5, -0.95);
    shape.lineTo(side * 2.5, -1.45);
    shape.lineTo(0, -1.25);
    shape.closePath();

    const wingGeo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.09,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 2,
      })
    );
    wingGeo.rotateX(Math.PI / 2);

    const wing = enableShadows(new THREE.Mesh(wingGeo, primaryMat));
    wing.position.set(0, 0, 0.0);
    wingPivot.add(wing);

    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.12, 0.03, 0.28)),
      accentMat
    );
    stripe.position.set(side * 1.38, 0.04, 0.34);
    stripe.rotation.y = side * -0.58;
    wingPivot.add(stripe);

    const pylon = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.65)), darkArmorMat)
    );
    pylon.position.set(side * 1.45, -0.14, 0.38);
    wingPivot.add(pylon);

    const missileGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 8));
    missileGeo.rotateX(Math.PI / 2);
    const missile = enableShadows(new THREE.Mesh(missileGeo, midSlateMat));
    missile.position.set(side * 1.45, -0.24, 0.26);
    wingPivot.add(missile);

    const warheadGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.22, 8));
    warheadGeo.rotateX(-Math.PI / 2);
    const warhead = new THREE.Mesh(warheadGeo, accentMat);
    warhead.position.set(side * 1.45, -0.24, -0.42);
    wingPivot.add(warhead);

    const tipFin = enableShadows(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.36, 0.56)), darkArmorMat)
    );
    tipFin.position.set(side * 2.52, 0.08, 1.2);
    tipFin.rotation.z = side * -0.22;
    wingPivot.add(tipFin);

    const navColor = side === -1 ? 0xef4444 : 0x22c55e;
    const navMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: navColor,
        emissive: navColor,
        emissiveIntensity: 2.0,
      })
    );
    const nav = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), navMat);
    nav.position.set(side * 2.55, -0.02, 1.12);
    wingPivot.add(nav);

    const tip = new THREE.Object3D();
    tip.position.set(side * 2.54, -0.02, 1.42);
    wingPivot.add(tip);

    const gunMuzzle = new THREE.Object3D();
    gunMuzzle.position.set(side * 1.45, -0.24, -0.58);
    wingPivot.add(gunMuzzle);

    const gunFlash = new THREE.Mesh(muzzleFlashGeo, muzzleFlashMat);
    gunFlash.position.copy(gunMuzzle.position);
    gunFlash.visible = false;
    wingPivot.add(gunFlash);

    wingPivots.push({ pivot: wingPivot, side, tip, gunMuzzle, gunFlash });
  }

  // Twin canted vertical tail stabilizers on the pack
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.88, 0);
  tailShape.lineTo(0.32, 0.88);
  tailShape.lineTo(-0.18, 0.88);
  tailShape.closePath();

  const tailGeo = trackGeo(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    })
  );
  tailGeo.rotateY(-Math.PI / 2);

  for (const side of [-1, 1]) {
    const tail = enableShadows(new THREE.Mesh(tailGeo, darkArmorMat));
    tail.position.set(side * 0.56, 0.24, 1.15);
    tail.rotation.z = side * -0.3;
    packPivot.add(tail);

    const tailStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.42)),
      accentMat
    );
    tailStripe.position.set(side * 0.72, 0.78, 1.07);
    tailStripe.rotation.z = side * -0.3;
    packPivot.add(tailStripe);
  }

  // Twin rear thruster nozzles + afterburner cones attached to pack
  const nozzleGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.58, 12));
  nozzleGeo.rotateX(Math.PI / 2);
  const ringGeo = trackGeo(new THREE.TorusGeometry(0.21, 0.032, 8, 16));
  const flameOuterGeo = trackGeo(new THREE.ConeGeometry(0.2, 1.4, 12));
  flameOuterGeo.rotateX(Math.PI / 2);
  flameOuterGeo.translate(0, 0, 0.7);
  const flameInnerGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.88, 10));
  flameInnerGeo.rotateX(Math.PI / 2);
  flameInnerGeo.translate(0, 0, 0.44);

  const flames: THREE.Mesh[] = [];
  const innerFlames: THREE.Mesh[] = [];

  for (const side of [-1, 1]) {
    const nozzle = enableShadows(new THREE.Mesh(nozzleGeo, darkArmorMat));
    nozzle.position.set(side * 0.36, 0.02, 1.16);
    packPivot.add(nozzle);

    const ring = new THREE.Mesh(ringGeo, cyanGlowMat);
    ring.position.set(side * 0.36, 0.02, 1.44);
    packPivot.add(ring);

    const outer = new THREE.Mesh(flameOuterGeo, outerFlameMat);
    outer.position.set(side * 0.36, 0.02, 1.42);
    packPivot.add(outer);
    flames.push(outer);

    const inner = new THREE.Mesh(flameInnerGeo, innerFlameMat);
    inner.position.set(side * 0.36, 0.02, 1.42);
    packPivot.add(inner);
    innerFlames.push(inner);
  }

  const thrusterLight = new THREE.PointLight(0x38bdf8, 2.2, 9, 1.6);
  thrusterLight.position.set(0, 0.05, 1.9);
  packPivot.add(thrusterLight);

  const tmpJetPos = new THREE.Vector3();
  const tmpMechPos = new THREE.Vector3();

  const getMuzzlePositions = (
    leftOut: THREE.Vector3,
    rightOut: THREE.Vector3,
    transform: number
  ) => {
    const t = easeInOutCubic(THREE.MathUtils.clamp(transform, 0, 1));
    wingPivots[0].gunMuzzle.getWorldPosition(tmpJetPos);
    leftArm.muzzle.getWorldPosition(tmpMechPos);
    leftOut.lerpVectors(tmpJetPos, tmpMechPos, t);

    wingPivots[1].gunMuzzle.getWorldPosition(tmpJetPos);
    rightArm.muzzle.getWorldPosition(tmpMechPos);
    rightOut.lerpVectors(tmpJetPos, tmpMechPos, t);
  };

  const update = (
    time: number,
    speedRatio: number,
    transform: number,
    walkPhase: number,
    transformPulse: number,
    muzzleFlash: number
  ) => {
    const t = easeInOutCubic(THREE.MathUtils.clamp(transform, 0, 1));
    const jetWeight = 1 - t;
    const mechWeight = t;

    // 1. Torso tilts upright from horizontal jet fuselage into heroic mech chest
    torsoGroup.position.set(0, lerp(0.05, 3.05, t), lerp(0.0, 0.08, t));
    torsoGroup.rotation.x = lerp(0, -1.18, t);

    // 2. Nose folds down cleanly against front chest armor
    nosePivot.position.set(0, lerp(0.0, -0.35, t), lerp(-1.12, -0.82, t));
    nosePivot.rotation.x = lerp(0, -0.92, t);
    nosePivot.scale.setScalar(lerp(1.0, 0.56, t));

    // 3. Canopy hugs torso nicely
    canopyGroup.position.set(0, lerp(0.0, 0.04, t), lerp(0.0, 0.14, t));
    canopyGroup.scale.setScalar(lerp(1.0, 0.78, t));

    // 4. Head pops up between shoulders as unit transforms to Mech
    headGroup.position.set(0, lerp(0.0, 4.18, t), lerp(-0.15, -0.1, t));
    headGroup.scale.setScalar(THREE.MathUtils.clamp(lerp(0.01, 1.0, (t - 0.18) / 0.65), 0.01, 1.0));
    headGroup.visible = t > 0.12;

    // 5. Pelvis drops down to exact hip height (2.10) in Mech mode
    pelvisGroup.position.set(0, lerp(-0.12, 2.1, t), lerp(0.55, 0.0, t));
    pelvisGroup.scale.setScalar(lerp(0.62, 1.0, t));
    skirtPlates.forEach((p, idx) => {
      const side = idx === 0 ? -1 : 1;
      p.rotation.z = side * lerp(0.75, 0.14, t);
    });

    // 6. Legs unfold from horizontal rear pods -> vertical bipedal stride
    const stride = Math.sin(walkPhase) * speedRatio * mechWeight;
    const oppStride = Math.sin(walkPhase + Math.PI) * speedRatio * mechWeight;

    const updateLeg = (leg: LegRig, swing: number) => {
      const s = leg.side;
      leg.hipPivot.position.set(
        s * lerp(0.42, 0.44, t),
        lerp(-0.16, -0.1, t),
        lerp(0.18, 0.0, t)
      );
      const kneeBend = Math.max(0, -swing) * 0.68 + Math.max(0, Math.sin(walkPhase + (s === -1 ? 0.8 : Math.PI + 0.8))) * speedRatio * 0.28 * mechWeight;
      leg.hipPivot.rotation.x = lerp(Math.PI / 2, swing * 0.62, t);
      leg.kneePivot.rotation.x = lerp(0.0, -kneeBend, t);
      leg.anklePivot.rotation.x = lerp(-Math.PI / 2, kneeBend * 0.45 - swing * 0.22, t);
      leg.hipPivot.scale.set(
        lerp(0.62, 1.0, t),
        lerp(0.75, 1.0, t),
        lerp(0.68, 1.0, t)
      );
    };

    updateLeg(leftLeg, stride);
    updateLeg(rightLeg, oppStride);

    // 7. Arms unfold out from torso flanks, aiming twin blasters forward
    const armSwing = (legSwing: number) => legSwing * 0.34;
    const updateArm = (arm: ArmRig, legSwing: number) => {
      const s = arm.side;
      arm.shoulderPivot.position.set(
        s * lerp(0.6, 1.08, t),
        lerp(0.04, 3.45, t),
        lerp(0.12, 0.02, t)
      );
      arm.shoulderPivot.rotation.x = lerp(Math.PI / 2 - 0.1, 0.36 + armSwing(legSwing), t);
      arm.shoulderPivot.rotation.z = lerp(s * -0.16, s * 0.12, t);
      arm.elbowPivot.rotation.x = lerp(0.0, 0.92, t);
      arm.shoulderPivot.scale.setScalar(THREE.MathUtils.clamp(lerp(0.32, 1.0, (t - 0.05) / 0.65), 0.32, 1.0));
      arm.shoulderPivot.visible = t > 0.08;
    };
    updateArm(leftArm, oppStride);
    updateArm(rightArm, stride);

    // 8. Winged thruster pack rotates up behind the mech back & folds wings swept back
    packPivot.position.set(0, lerp(0.02, 3.12, t), lerp(0.18, 0.62, t));
    packPivot.rotation.x = lerp(0, -1.08, t);

    wingPivots.forEach(({ pivot, side }) => {
      pivot.rotation.y = side * lerp(0, 0.56, t);
      pivot.rotation.x = lerp(0, -0.35, t);
      pivot.rotation.z = side * lerp(0, -0.38, t);
    });

    // 9. Thruster flames roar in Jet mode, idle down to stabilizing jump-jets in Mech mode
    const flicker = 0.88 + Math.sin(time * 48) * 0.08 + Math.cos(time * 31) * 0.05;
    const baseLen = lerp(0.55 + speedRatio * 1.45, 0.28 + speedRatio * 0.25, mechWeight);
    const burstBoost = 1 + transformPulse * 0.85;
    const lengthScale = baseLen * burstBoost * flicker;
    const radiusScale = lerp(0.88 + speedRatio * 0.28, 0.58, mechWeight);

    flames[0].scale.set(radiusScale, radiusScale, lengthScale);
    flames[1].scale.set(radiusScale, radiusScale, lengthScale);
    innerFlames[0].scale.set(radiusScale, radiusScale, lengthScale * 0.92);
    innerFlames[1].scale.set(radiusScale, radiusScale, lengthScale * 0.92);

    outerFlameMat.color.setHex(transformPulse > 0.15 ? 0xfb923c : 0x38bdf8);
    outerFlameMat.opacity = lerp(0.62 + speedRatio * 0.28, 0.42, mechWeight) * (0.85 + transformPulse * 0.35);
    thrusterLight.color.setHex(transformPulse > 0.15 ? 0xf97316 : 0x38bdf8);
    thrusterLight.intensity =
      lerp(1.4 + speedRatio * 2.4, 0.7, mechWeight) * (1 + transformPulse * 1.2) * flicker;

    // 10. Core energy surge + expanding ring during transform transition
    cyanGlowMat.emissiveIntensity = 1.45 + transformPulse * 2.8;
    if (transformPulse > 0.02) {
      transformRing.visible = true;
      const expand = 1.0 + (1.0 - transformPulse) * 3.8;
      transformRing.scale.setScalar(expand);
      transformRing.position.y = lerp(0.15, 1.5, jetWeight);
      transformRingMat.opacity = transformPulse * 0.85;
    } else {
      transformRing.visible = false;
      transformRingMat.opacity = 0;
    }

    // 11. Twin muzzle flash cones on active mode's barrels
    const showFlash = muzzleFlash > 0.08;
    muzzleFlashMat.opacity = muzzleFlash * 0.92;
    const flashScale = 0.75 + muzzleFlash * 0.95;
    const jetFlashOn = showFlash && t < 0.55;
    const mechFlashOn = showFlash && t >= 0.45;
    wingPivots[0].gunFlash.visible = jetFlashOn;
    wingPivots[1].gunFlash.visible = jetFlashOn;
    wingPivots[0].gunFlash.scale.setScalar(flashScale);
    wingPivots[1].gunFlash.scale.setScalar(flashScale);
    leftArm.flash.visible = mechFlashOn;
    rightArm.flash.visible = mechFlashOn;
    leftArm.flash.scale.setScalar(flashScale);
    rightArm.flash.scale.setScalar(flashScale);
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    body,
    leftFlame: flames[0],
    rightFlame: flames[1],
    leftInnerFlame: innerFlames[0],
    rightInnerFlame: innerFlames[1],
    thrusterLight,
    leftWingTip: wingPivots[0].tip,
    rightWingTip: wingPivots[1].tip,
    getMuzzlePositions,
    update,
    dispose,
  };
}
