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
  update: (time: number, speedRatio: number, boosting: boolean) => void;
  dispose: () => void;
}

function createStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Brushed tactical gunmetal base
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle panel lines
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

  // Slight metallic grain
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 4 + Math.random() * 14;
    ctx.fillStyle =
      Math.random() > 0.5
        ? 'rgba(255, 255, 255, 0.04)'
        : 'rgba(15, 23, 42, 0.06)';
    ctx.fillRect(x, y, w, 1);
  }

  // Rivet dots near seams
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

/**
 * Builds a medium-fidelity AirMech Striker-style transformable jet.
 * Forward axis in local space is -Z (standard Three.js forward).
 */
export function createAirMechJet(): AirMechJetRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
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

  const armorTex = createStripeTexture();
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

  const enableShadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // --- Central fuselage spine (tactical AirMech jet body) ---
  const fuselageGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.48, 2.8));
  const fuselage = enableShadows(new THREE.Mesh(fuselageGeo, primaryMat));
  fuselage.position.set(0, 0.04, 0.1);
  body.add(fuselage);

  // Tapered upper dorsal ridge
  const dorsalGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.26, 2.05));
  const dorsal = enableShadows(new THREE.Mesh(dorsalGeo, midSlateMat));
  dorsal.position.set(0, 0.32, 0.25);
  body.add(dorsal);

  // Sharp forward nosecone (4-sided chiseled fighter nose)
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.56, 1.75, 4));
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.scale(1.05, 0.56, 1);
  const nose = enableShadows(new THREE.Mesh(noseGeo, primaryMat));
  nose.position.set(0, -0.02, -2.14);
  body.add(nose);

  // Nose tip sensor probe
  const probeGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.04, 0.48, 8));
  probeGeo.rotateX(Math.PI / 2);
  const probe = new THREE.Mesh(probeGeo, darkArmorMat);
  probe.position.set(0, -0.02, -3.1);
  body.add(probe);

  // Orange noseband stripe
  const bandGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.36, 0.24));
  const band = enableShadows(new THREE.Mesh(bandGeo, accentMat));
  band.position.set(0, 0.01, -1.32);
  body.add(band);

  // Angular stealth canopy
  const canopyGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.32, 1.18));
  const canopy = enableShadows(new THREE.Mesh(canopyGeo, canopyMat));
  canopy.position.set(0, 0.36, -0.82);
  canopy.rotation.x = 0.18;
  body.add(canopy);

  const canopyFrontGeo = trackGeo(new THREE.ConeGeometry(0.38, 0.62, 4));
  canopyFrontGeo.rotateY(Math.PI / 4);
  canopyFrontGeo.rotateX(-Math.PI / 2);
  canopyFrontGeo.scale(0.95, 0.6, 1);
  const canopyFront = enableShadows(
    new THREE.Mesh(canopyFrontGeo, canopyMat)
  );
  canopyFront.position.set(0, 0.31, -1.62);
  body.add(canopyFront);

  // --- Side air intakes / folded AirMech shoulder nacelles ---
  const intakeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.38, 1.95));
  const intakeLipGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.28, 0.12));
  const intakeCoreMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 })
  );

  for (const side of [-1, 1]) {
    const intake = enableShadows(new THREE.Mesh(intakeGeo, midSlateMat));
    intake.position.set(side * 0.64, -0.02, -0.05);
    body.add(intake);

    const lip = new THREE.Mesh(intakeLipGeo, intakeCoreMat);
    lip.position.set(side * 0.64, -0.02, -1.0);
    body.add(lip);

    // Glowing AirMech transform accent strip on side nacelle
    const stripGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.09, 1.05));
    const strip = new THREE.Mesh(stripGeo, cyanGlowMat);
    strip.position.set(side * 0.86, 0.04, -0.18);
    body.add(strip);

    // Folded mech leg/thruster pod tucked underneath fuselage
    const legPodGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.26, 1.55));
    const legPod = enableShadows(new THREE.Mesh(legPodGeo, darkArmorMat));
    legPod.position.set(side * 0.42, -0.28, 0.48);
    body.add(legPod);
  }

  // --- Swept delta main wings (extruded shape for crisp silhouette) ---
  const createWing = (side: -1 | 1) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.72);
    shape.lineTo(side * 2.55, -0.95);
    shape.lineTo(side * 2.55, -1.45);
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
    wing.position.set(side * 0.34, 0.06, 0.12);
    body.add(wing);

    // Orange squadron stripe on top surface of wing
    const stripeGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.03, 0.28));
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.set(side * 1.45, 0.1, 0.42);
    stripe.rotation.y = side * -0.58;
    body.add(stripe);

    // Under-wing twin missile/ordnance rail
    const pylonGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.18, 0.65));
    const pylon = enableShadows(new THREE.Mesh(pylonGeo, darkArmorMat));
    pylon.position.set(side * 1.5, -0.1, 0.48);
    body.add(pylon);

    const missileGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 8));
    missileGeo.rotateX(Math.PI / 2);
    const missile = enableShadows(new THREE.Mesh(missileGeo, midSlateMat));
    missile.position.set(side * 1.5, -0.2, 0.36);
    body.add(missile);

    const warheadGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.22, 8));
    warheadGeo.rotateX(-Math.PI / 2);
    const warhead = new THREE.Mesh(warheadGeo, accentMat);
    warhead.position.set(side * 1.5, -0.2, -0.32);
    body.add(warhead);

    // Wingtip stabilizer fin + nav beacon
    const tipFinGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.36, 0.56));
    const tipFin = enableShadows(new THREE.Mesh(tipFinGeo, darkArmorMat));
    tipFin.position.set(side * 2.88, 0.14, 1.32);
    tipFin.rotation.z = side * -0.22;
    body.add(tipFin);

    const navColor = side === -1 ? 0xef4444 : 0x22c55e;
    const navMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: navColor,
        emissive: navColor,
        emissiveIntensity: 2.0,
      })
    );
    const navGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8));
    const nav = new THREE.Mesh(navGeo, navMat);
    nav.position.set(side * 2.91, 0.02, 1.24);
    body.add(nav);

    const wingTipAnchor = new THREE.Object3D();
    wingTipAnchor.position.set(side * 2.9, 0.02, 1.52);
    body.add(wingTipAnchor);
    return wingTipAnchor;
  };

  const leftWingTip = createWing(-1);
  const rightWingTip = createWing(1);

  // --- Forward canards (gives agile AirMech interceptor profile) ---
  for (const side of [-1, 1]) {
    const canardGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.055, 0.34));
    const canard = enableShadows(new THREE.Mesh(canardGeo, midSlateMat));
    canard.position.set(side * 0.72, 0.03, -1.24);
    canard.rotation.y = side * -0.42;
    body.add(canard);
  }

  // --- Twin canted vertical tail stabilizers ---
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
    tail.position.set(side * 0.56, 0.22, 1.56);
    tail.rotation.z = side * -0.3;
    body.add(tail);

    const tailStripeGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.42));
    const tailStripe = new THREE.Mesh(tailStripeGeo, accentMat);
    tailStripe.position.set(side * 0.72, 0.76, 1.48);
    tailStripe.rotation.z = side * -0.3;
    body.add(tailStripe);
  }

  // --- Twin rear engine nozzles + afterburner cones ---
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
    nozzle.position.set(side * 0.36, 0.02, 1.58);
    body.add(nozzle);

    const ring = new THREE.Mesh(ringGeo, cyanGlowMat);
    ring.position.set(side * 0.36, 0.02, 1.86);
    body.add(ring);

    const outer = new THREE.Mesh(flameOuterGeo, outerFlameMat);
    outer.position.set(side * 0.36, 0.02, 1.84);
    body.add(outer);
    flames.push(outer);

    const inner = new THREE.Mesh(flameInnerGeo, innerFlameMat);
    inner.position.set(side * 0.36, 0.02, 1.84);
    body.add(inner);
    innerFlames.push(inner);
  }

  const thrusterLight = new THREE.PointLight(0x38bdf8, 2.2, 9, 1.6);
  thrusterLight.position.set(0, 0.05, 2.3);
  body.add(thrusterLight);

  // Subtle underside hover core glow ring (nod to AirMech hover/transform)
  const coreGeo = trackGeo(new THREE.RingGeometry(0.16, 0.25, 16));
  coreGeo.rotateX(Math.PI / 2);
  const coreMesh = new THREE.Mesh(coreGeo, cyanGlowMat);
  coreMesh.position.set(0, -0.22, -0.2);
  body.add(coreMesh);

  // Scale slightly so the jet spans ~3.9m nose-to-tail and ~5.8m wingspan — crisp presence inside the 20m radius arena
  body.scale.setScalar(0.68);

  const update = (time: number, speedRatio: number, boosting: boolean) => {
    const flicker = 0.88 + Math.sin(time * 48) * 0.08 + Math.cos(time * 31) * 0.05;
    const boostMult = boosting ? 1.85 : 1.0;
    const lengthScale = (0.45 + speedRatio * 0.95) * boostMult * flicker;
    const radiusScale = boosting ? 1.18 : 0.85 + speedRatio * 0.2;

    flames[0].scale.set(radiusScale, radiusScale, lengthScale);
    flames[1].scale.set(radiusScale, radiusScale, lengthScale);
    innerFlames[0].scale.set(radiusScale, radiusScale, lengthScale * 0.92);
    innerFlames[1].scale.set(radiusScale, radiusScale, lengthScale * 0.92);

    outerFlameMat.color.setHex(boosting ? 0xfb923c : 0x38bdf8);
    outerFlameMat.opacity = boosting ? 0.88 : 0.55 + speedRatio * 0.25;
    thrusterLight.color.setHex(boosting ? 0xf97316 : 0x38bdf8);
    thrusterLight.intensity = (1.1 + speedRatio * 2.2) * (boosting ? 1.9 : 1.0) * flicker;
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
    leftWingTip,
    rightWingTip,
    update,
    dispose,
  };
}
