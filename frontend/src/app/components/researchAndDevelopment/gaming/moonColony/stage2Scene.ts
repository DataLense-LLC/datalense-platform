import * as THREE from 'three';

export type HazardKind = 'satellite' | 'debris' | 'rock' | 'pickup';

export interface SpaceEntity {
  kind: HazardKind;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  rotVel: THREE.Vector3;
  radius: number;
  active: boolean;
  counted: boolean;
  speedMult: number;
}

export interface TransitSceneHandle {
  root: THREE.Group;
  ship: THREE.Group;
  entities: SpaceEntity[];
  spawnEntity: (kind: HazardKind, x: number, y: number, z: number, speedMult: number) => void;
  spawnBurst: (pos: THREE.Vector3, color: number, count?: number) => void;
  update: (
    dt: number,
    time: number,
    progress: number,
    scrollSpeed: number,
    boosting: boolean,
    shipX: number,
    shipY: number,
    shipRoll: number,
    shipPitch: number,
    invulnTimer: number
  ) => void;
  clearEntities: () => void;
  dispose: () => void;
}

function createMoonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 512, 512);

  // Maria (darker lunar basalt plains)
  const maria: [number, number, number][] = [
    [140, 180, 90],
    [290, 210, 110],
    [200, 320, 75],
    [380, 140, 65],
    [90, 340, 55],
  ];
  maria.forEach(([x, y, r]) => {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(71, 85, 105, 0.72)');
    g.addColorStop(1, 'rgba(71, 85, 105, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Craters
  let seed = 4421;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 85; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 4 + rng() * 20;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  active: boolean;
  mat: THREE.MeshBasicMaterial;
}

export function createTransitScene(): TransitSceneHandle {
  const root = new THREE.Group();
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

  // --- Parallax Deep Space Starfield ---
  const starCount = 1600;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 180;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 130;
    starPositions[i * 3 + 2] = -Math.random() * 260 + 25;
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xf1f5f9,
      size: 0.42,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);

  // --- Destination Moon growing ahead straight down -Z ---
  const moonTex = createMoonTexture();
  textures.push(moonTex);
  const moonMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(26, 40, 32)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: moonTex,
        roughness: 0.95,
        metalness: 0.04,
      })
    )
  );
  moonMesh.position.set(0, 12, -210);
  root.add(moonMesh);

  // Subtle receding Earth glow behind/below
  const earthMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(32, 32, 24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.35,
        roughness: 0.65,
      })
    )
  );
  earthMesh.position.set(-28, -42, 48);
  root.add(earthMesh);

  // Subtle transit lane guide edges (faint holographic boundary brackets so player reads safe bounds)
  const guideMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
    })
  );
  for (const [gx, gy] of [
    [-12.2, -7.8],
    [12.2, -7.8],
    [-12.2, 7.8],
    [12.2, 7.8],
  ]) {
    const pts = [new THREE.Vector3(gx, gy, 10), new THREE.Vector3(gx, gy, -150)];
    const gGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
    root.add(new THREE.Line(gGeo, guideMat));
  }

  // --- PLAYER LUNAR SPACECRAFT (matching Stage 1's assembled rocket!) ---
  const ship = new THREE.Group();
  root.add(ship);

  const whiteHullMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.3 })
  );
  const cryoMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.6, metalness: 0.2 })
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.58 })
  );
  const nozzleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.35, metalness: 0.82 })
  );
  const windowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.9,
    })
  );

  // Align horizontal along -Z (nose pointing forward toward Moon)
  const shipBody = new THREE.Group();
  shipBody.rotation.x = -Math.PI / 2;
  shipBody.scale.setScalar(0.36);
  ship.add(shipBody);

  // Engines cluster
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const bell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.78, 1.5, 12)),
      nozzleMat
    );
    bell.position.set(Math.cos(a) * 0.72, -5.0, Math.sin(a) * 0.72);
    shipBody.add(bell);
  }

  // Booster hull
  const booster = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.65, 1.72, 4.6, 18)),
    whiteHullMat
  );
  booster.position.y = -2.2;
  shipBody.add(booster);

  // Cryo stage
  const cryo = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.62, 1.62, 3.6, 18)),
    cryoMat
  );
  cryo.position.y = 1.9;
  shipBody.add(cryo);

  // Avionics ring
  const avRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.42, 1.64, 1.5, 18)),
    carbonMat
  );
  avRing.position.y = 4.45;
  shipBody.add(avRing);

  // Crew capsule + nose
  const cap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.86, 1.44, 2.4, 18)),
    whiteHullMat
  );
  cap.position.y = 6.3;
  shipBody.add(cap);

  const nose = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.86, 1.65, 18)),
    whiteHullMat
  );
  nose.position.y = 8.3;
  shipBody.add(nose);

  const win = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 10, 10)), windowMat);
  win.position.set(0, 6.2, 1.24);
  shipBody.add(win);

  // 4 sleek flight stabilizers / folded leg fairings
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.6, 1.35)), carbonMat);
    fin.position.set(Math.cos(a) * 1.95, -3.5, Math.sin(a) * 1.95);
    fin.rotation.y = -a + Math.PI / 2;
    shipBody.add(fin);
  }

  // Main thruster plume
  const plumeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const plumeGeo = trackGeo(new THREE.ConeGeometry(0.75, 4.6, 12));
  plumeGeo.rotateX(Math.PI / 2);
  plumeGeo.translate(0, 0, 2.3);
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.position.set(0, 0, 2.15);
  ship.add(plume);

  const engineLight = new THREE.PointLight(0x38bdf8, 3.8, 18, 1.6);
  engineLight.position.set(0, 0, 3.2);
  ship.add(engineLight);

  // --- Shared hazard materials & geometries ---
  const goldFoilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.88 })
  );
  const satMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.78 })
  );
  const solarBrokenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.26, metalness: 0.82 })
  );
  const debrisPlateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.65, flatShading: true })
  );
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94, metalness: 0.08, flatShading: true })
  );
  const pickupMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );
  const hazardWarnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.6,
    })
  );

  const satBusGeo = trackGeo(new THREE.BoxGeometry(1.6, 1.4, 2.0));
  const satPanelGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.1, 1.35));
  const satDishGeo = trackGeo(new THREE.ConeGeometry(0.7, 0.55, 10));
  const debrisGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.24, 1.8));
  const strutGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.28, 3.4));
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.35, 0));
  const pickupRingGeo = trackGeo(new THREE.TorusGeometry(1.05, 0.18, 10, 20));
  const pickupCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));

  const entities: SpaceEntity[] = [];

  const buildEntityMesh = (kind: HazardKind): { mesh: THREE.Group; radius: number } => {
    const g = new THREE.Group();
    if (kind === 'satellite') {
      const bus = new THREE.Mesh(satBusGeo, goldFoilMat);
      g.add(bus);

      // Broken crooked solar panel wings
      const leftWing = new THREE.Mesh(satPanelGeo, solarBrokenMat);
      leftWing.position.set(-2.6, 0.1, 0);
      leftWing.rotation.z = 0.24;
      g.add(leftWing);

      const rightWing = new THREE.Mesh(satPanelGeo, solarBrokenMat);
      rightWing.position.set(2.1, -0.35, 0.2);
      rightWing.rotation.set(0.3, -0.25, -0.45);
      rightWing.scale.set(0.68, 1, 0.85);
      g.add(rightWing);

      const dish = new THREE.Mesh(satDishGeo, satMetalMat);
      dish.position.set(0, 0.95, 0.3);
      dish.rotation.x = 0.45;
      g.add(dish);

      const blink = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), hazardWarnMat);
      blink.position.set(0.75, 0.65, 0.85);
      g.add(blink);

      return { mesh: g, radius: 2.1 };
    }
    if (kind === 'debris') {
      const plate = new THREE.Mesh(debrisGeo, debrisPlateMat);
      g.add(plate);
      const strut = new THREE.Mesh(strutGeo, satMetalMat);
      strut.position.set(0.6, 0.25, 0);
      strut.rotation.y = 0.7;
      g.add(strut);
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.28, 1.85)), goldFoilMat);
      stripe.position.set(-0.75, 0, 0);
      g.add(stripe);
      return { mesh: g, radius: 1.55 };
    }
    if (kind === 'rock') {
      const s = 0.85 + Math.random() * 0.65;
      const rMesh = new THREE.Mesh(rockGeo, rockMat);
      rMesh.scale.set(s * 1.15, s * 0.92, s);
      g.add(rMesh);
      return { mesh: g, radius: 1.25 * s };
    }
    // Pickup: cyan energy / hull repair cell
    const ring = new THREE.Mesh(pickupRingGeo, pickupMat);
    g.add(ring);
    const core = new THREE.Mesh(pickupCoreGeo, whiteHullMat);
    g.add(core);
    return { mesh: g, radius: 1.35 };
  };

  const spawnEntity = (
    kind: HazardKind,
    x: number,
    y: number,
    z: number,
    speedMult: number
  ) => {
    const { mesh, radius } = buildEntityMesh(kind);
    mesh.position.set(x, y, z);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    root.add(mesh);
    entities.push({
      kind,
      mesh,
      pos: mesh.position,
      rotVel: new THREE.Vector3(
        (Math.random() - 0.5) * (kind === 'pickup' ? 1.8 : 1.4),
        (Math.random() - 0.5) * (kind === 'pickup' ? 2.4 : 1.6),
        (Math.random() - 0.5) * 1.2
      ),
      radius,
      active: true,
      counted: false,
      speedMult,
    });
  };

  // --- Impact & Pickup Burst Particles ---
  const burstGeo = trackGeo(new THREE.SphereGeometry(0.28, 6, 6));
  const bursts: BurstParticle[] = [];
  for (let i = 0; i < 64; i++) {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const m = new THREE.Mesh(burstGeo, mat);
    m.visible = false;
    root.add(m);
    bursts.push({
      mesh: m,
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 0.45,
      active: false,
      mat,
    });
  }
  let burstCursor = 0;

  const spawnBurst = (pos: THREE.Vector3, color: number, count = 14) => {
    for (let i = 0; i < count; i++) {
      const p = bursts[burstCursor];
      burstCursor = (burstCursor + 1) % bursts.length;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.28 + Math.random() * 0.28;
      p.mat.color.setHex(color);
      p.mat.opacity = 1;
      p.mesh.position.copy(pos);
      p.mesh.scale.setScalar(0.8 + Math.random() * 1.1);
      p.mesh.visible = true;
      p.vel.set(
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 16
      );
    }
  };

  const clearEntities = () => {
    while (entities.length > 0) {
      const e = entities.pop()!;
      root.remove(e.mesh);
    }
  };

  const update = (
    dt: number,
    time: number,
    progress: number,
    scrollSpeed: number,
    boosting: boolean,
    shipX: number,
    shipY: number,
    shipRoll: number,
    shipPitch: number,
    invulnTimer: number
  ) => {
    // Scroll starfield smoothly past the spacecraft
    const posAttr = starGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < starCount; i++) {
      let z = posAttr.getZ(i) + scrollSpeed * dt * 1.9;
      if (z > 28) {
        z = -240 - Math.random() * 20;
        posAttr.setX(i, (Math.random() - 0.5) * 180);
        posAttr.setY(i, (Math.random() - 0.5) * 130);
      }
      posAttr.setZ(i, z);
    }
    posAttr.needsUpdate = true;

    // Moon smoothly grows larger as you approach lunar orbit (0 -> 1)
    moonMesh.position.z = THREE.MathUtils.lerp(-220, -68, Math.pow(progress, 1.2));
    moonMesh.position.y = THREE.MathUtils.lerp(18, 2, progress);
    moonMesh.rotation.y = time * 0.04;

    // Earth recedes behind
    earthMesh.position.z = 48 + progress * 85;
    earthMesh.rotation.y = time * 0.03;

    // Ship position, attitude, invulnerability blink, thruster plume
    ship.position.set(shipX, shipY, 0);
    ship.rotation.set(shipPitch, 0, shipRoll);
    ship.visible = invulnTimer <= 0 || Math.floor(time * 18) % 2 === 0;

    const flicker = 0.88 + Math.sin(time * 52) * 0.1;
    const boostScale = boosting ? 1.85 : 1.0;
    plume.scale.set(
      boosting ? 1.25 : 0.95,
      boosting ? 1.25 : 0.95,
      boostScale * flicker
    );
    plumeMat.color.setHex(boosting ? 0xf97316 : 0x38bdf8);
    engineLight.color.setHex(boosting ? 0xf97316 : 0x38bdf8);
    engineLight.intensity = (boosting ? 6.5 : 3.2) * flicker;

    // Animate & move debris / broken satellites / pickups
    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      e.pos.z += scrollSpeed * e.speedMult * dt;
      e.mesh.rotation.x += e.rotVel.x * dt;
      e.mesh.rotation.y += e.rotVel.y * dt;
      e.mesh.rotation.z += e.rotVel.z * dt;

      if (e.pos.z > 22 || !e.active) {
        root.remove(e.mesh);
        entities.splice(i, 1);
      }
    }

    // Advance burst particles
    for (let i = 0; i < bursts.length; i++) {
      const p = bursts[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const k = 1 - p.age / p.maxAge;
      p.mat.opacity = k;
      p.mesh.scale.setScalar(k * 1.4);
    }
  };

  const dispose = () => {
    clearEntities();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    ship,
    entities,
    spawnEntity,
    spawnBurst,
    update,
    clearEntities,
    dispose,
  };
}
