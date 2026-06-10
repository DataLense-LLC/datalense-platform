import * as THREE from 'three';
import { FacilityId, RocketModuleId } from './types';

export interface LaunchpadSceneHandle {
  group: THREE.Group;
  clickableMeshes: THREE.Mesh[];
  update: (
    dt: number,
    time: number,
    builtModules: Record<RocketModuleId, boolean>,
    facilities: Record<FacilityId, number>,
    launchActive: boolean,
    launchElapsed: number
  ) => void;
  pulseNode: (kind: 'ore' | 'fuel' | 'circuits' | 'alloy') => void;
  dispose: () => void;
}

function createPadTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#4b5563';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete wear
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Yellow blast ring & crosshair
  ctx.beginPath();
  ctx.arc(c, c, 215, 0, Math.PI * 2);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.setLineDash([18, 12]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(c, c, 120, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c - 180, c);
  ctx.lineTo(c + 180, c);
  ctx.moveTo(c, c - 180);
  ctx.lineTo(c, c + 180);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSkyDome(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.SphereGeometry(220, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0b1f3a) },
      midColor: { value: new THREE.Color(0x3a6e9e) },
      horizonColor: { value: new THREE.Color(0xf2c99b) },
      groundColor: { value: new THREE.Color(0x8c5c3e) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col;
        if (h >= 0.0) {
          vec3 low = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(low, topColor, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(horizonColor, groundColor, smoothstep(0.0, -0.25, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return {
    mesh: new THREE.Mesh(geo, mat),
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

interface ExhaustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  active: boolean;
  mat: THREE.MeshBasicMaterial;
}

export function createLaunchpadScene(): LaunchpadSceneHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const clickableMeshes: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const sky = createSkyDome();
  group.add(sky.mesh);

  // Subtle Moon visible high in the sky as our destination landmark!
  const moonMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(5.8, 28, 20)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0x94a3b8,
        emissiveIntensity: 0.32,
        roughness: 0.95,
      })
    )
  );
  moonMesh.position.set(42, 48, -95);
  group.add(moonMesh);

  // Sunlit desert launch complex terrain
  const groundGeo = trackGeo(new THREE.CircleGeometry(145, 64));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa47c5b, roughness: 0.96, metalness: 0.02 })
  );
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  group.add(ground);

  // Distant mesa/mountain ring
  const ridgeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c5840, roughness: 0.96, flatShading: true })
  );
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 95 + (i % 4) * 10;
    const h = 12 + ((i * 7) % 16);
    const w = 16 + ((i * 5) % 12);
    const mesh = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(w, h, 5)), ridgeMat);
    mesh.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r);
    mesh.rotation.y = i * 0.7;
    mesh.scale.set(1.4, 1, 0.9);
    group.add(mesh);
  }

  // Concrete elevated launchpad
  const padTex = createPadTexture();
  textures.push(padTex);
  const padBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(11.5, 13.5, 1.2, 48)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.88 }))
  );
  padBase.position.y = 0.55;
  padBase.receiveShadow = true;
  padBase.castShadow = true;
  group.add(padBase);

  const padTop = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(11.2, 48)),
    trackMat(new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.82 }))
  );
  padTop.rotation.x = -Math.PI / 2;
  padTop.position.y = 1.16;
  padTop.receiveShadow = true;
  group.add(padTop);

  // Launch gantry tower beside pad
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.65 })
  );
  const orangeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.52, metalness: 0.3 })
  );
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
    })
  );

  const tower = new THREE.Group();
  tower.position.set(-7.6, 1.1, -3.2);
  group.add(tower);

  for (const [cx, cz] of [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ]) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 22, 0.35)), steelMat);
    col.position.set(cx, 11, cz);
    col.castShadow = true;
    tower.add(col);
  }
  for (let y = 3; y <= 21; y += 3) {
    const brace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.28, 2.5)), steelMat);
    brace.position.y = y;
    tower.add(brace);
  }
  const crewArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.65, 0.9)), orangeMat);
  crewArm.position.set(3.4, 15.8, 1.8);
  crewArm.rotation.y = -0.35;
  tower.add(crewArm);

  const fuelArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.42, 0.5)), steelMat);
  fuelArm.position.set(3.2, 9.6, 1.8);
  fuelArm.rotation.y = -0.35;
  tower.add(fuelArm);

  const topBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 10)), beaconMat);
  topBeacon.position.set(0, 22.4, 0);
  tower.add(topBeacon);

  // --- CLICKABLE 3D RESOURCE GATHERING NODES ---
  const nodePulse: Record<'ore' | 'fuel' | 'circuits' | 'alloy', number> = {
    ore: 0,
    fuel: 0,
    circuits: 0,
    alloy: 0,
  };

  const makeClickable = (mesh: THREE.Mesh, resource: 'ore' | 'fuel' | 'circuits' | 'alloy') => {
    mesh.userData.resource = resource;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    clickableMeshes.push(mesh);
    return mesh;
  };

  // Titanium Ore quarry outcrop (East-South)
  const oreGroup = new THREE.Group();
  oreGroup.position.set(17.5, 0, 8.5);
  group.add(oreGroup);
  const oreMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.55, flatShading: true })
  );
  const oreOffsets: [number, number, number, number][] = [
    [0, 1.3, 0, 2.2],
    [-2.4, 0.9, 1.5, 1.4],
    [2.1, 1.0, -1.2, 1.6],
    [0.8, 0.7, 2.5, 1.2],
  ];
  oreOffsets.forEach(([ox, oy, oz, s]) => {
    const rock = makeClickable(
      new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(s, 0)), oreMat),
      'ore'
    );
    rock.position.set(ox, oy, oz);
    rock.rotation.set(ox, oz, oy);
    oreGroup.add(rock);
  });

  // Smelter / Alloy Foundry (East-North)
  const smelterGroup = new THREE.Group();
  smelterGroup.position.set(17.5, 0, -9.0);
  group.add(smelterGroup);
  const alloyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.42, metalness: 0.72 })
  );
  const smelterBody = makeClickable(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 3.4, 4.4)), alloyMat),
    'alloy'
  );
  smelterBody.position.y = 1.7;
  smelterGroup.add(smelterBody);
  const furnaceGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.2, 1.2, 0.2)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 1.5,
      })
    )
  );
  furnaceGlow.position.set(0, 1.2, 2.25);
  smelterGroup.add(furnaceGlow);

  // Cryo Fuel Storage Spheres (West-North)
  const fuelGroup = new THREE.Group();
  fuelGroup.position.set(-18.5, 0, -8.5);
  group.add(fuelGroup);
  const fuelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.36, metalness: 0.5 })
  );
  const tankWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.3 })
  );
  [-2.5, 2.5].forEach((tx, idx) => {
    const sphere = makeClickable(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.3, 18, 14)), idx === 0 ? fuelMat : tankWhiteMat),
      'fuel'
    );
    sphere.position.set(tx, 2.5, 0);
    fuelGroup.add(sphere);
  });

  // Chip / Avionics Fab Lab (West-South)
  const fabGroup = new THREE.Group();
  fabGroup.position.set(-17.5, 0, 9.5);
  group.add(fabGroup);
  const fabMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48, metalness: 0.4 })
  );
  const fabBuilding = makeClickable(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 2.8, 4.6)), tankWhiteMat),
    'circuits'
  );
  fabBuilding.position.y = 1.4;
  fabGroup.add(fabBuilding);
  const fabRoof = makeClickable(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 0.5, 4.9)), fabMat),
    'circuits'
  );
  fabRoof.position.y = 2.95;
  fabGroup.add(fabRoof);

  // Solar panel array bank (South) — lights up panels as solar count grows
  const solarGroup = new THREE.Group();
  solarGroup.position.set(0, 0, 20.5);
  group.add(solarGroup);
  const panelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.2, metalness: 0.8 })
  );
  const solarMeshes: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Group();
    p.position.set(-10 + i * 4, 0, 0);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 8)), steelMat);
    pole.position.y = 0.7;
    p.add(pole);
    const cell = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.1, 1.9)), panelMat);
    cell.position.y = 1.5;
    cell.rotation.x = 0.45;
    cell.castShadow = true;
    p.add(cell);
    p.visible = i === 0;
    solarGroup.add(p);
    solarMeshes.push(p);
  }

  // --- LIVE 3D ROCKET ASSEMBLY (grows module by module on the launchpad!) ---
  const rocketRoot = new THREE.Group();
  rocketRoot.position.set(0, 1.18, 0);
  group.add(rocketRoot);

  const whiteHullMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.28 })
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.46, metalness: 0.55 })
  );
  const cryoMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65, metalness: 0.18 })
  );
  const nozzleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.38, metalness: 0.82 })
  );
  const windowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.1,
      metalness: 0.9,
    })
  );

  // Module 1: Engines
  const modEngines = new THREE.Group();
  rocketRoot.add(modEngines);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const bell = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.78, 1.65, 14)),
      nozzleMat
    );
    bell.position.set(Math.cos(a) * 0.72, 1.0, Math.sin(a) * 0.72);
    bell.castShadow = true;
    modEngines.add(bell);
  }
  const thrustPlate = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.78, 1.85, 0.45, 24)),
    carbonMat
  );
  thrustPlate.position.y = 1.85;
  modEngines.add(thrustPlate);

  // Module 2: Booster Hull & 4 Landing Legs
  const modHull = new THREE.Group();
  rocketRoot.add(modHull);
  const stage1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 6.2, 24)),
    whiteHullMat
  );
  stage1.position.y = 5.15;
  stage1.castShadow = true;
  modHull.add(stage1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 3.8, 0.85)), carbonMat);
    leg.position.set(Math.cos(a) * 2.15, 1.9, Math.sin(a) * 2.15);
    leg.rotation.y = -a + Math.PI / 2;
    leg.rotation.x = 0.28;
    leg.castShadow = true;
    modHull.add(leg);
  }

  // Module 3: Cryo Fuel Tank
  const modFuel = new THREE.Group();
  rocketRoot.add(modFuel);
  const fuelCyl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.72, 1.72, 4.6, 24)),
    cryoMat
  );
  fuelCyl.position.y = 10.55;
  fuelCyl.castShadow = true;
  modFuel.add(fuelCyl);

  // Module 4: Avionics & Interstage Ring
  const modAvionics = new THREE.Group();
  rocketRoot.add(modAvionics);
  const ring = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.52, 1.74, 1.95, 24)),
    carbonMat
  );
  ring.position.y = 13.8;
  ring.castShadow = true;
  modAvionics.add(ring);
  const avLight = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.18, 8, 8)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2 }))
  );
  avLight.position.set(0, 13.8, 1.66);
  modAvionics.add(avLight);

  // Module 5: Crew Capsule & Life Support Nosecone
  const modCapsule = new THREE.Group();
  rocketRoot.add(modCapsule);
  const capsuleBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.92, 1.54, 2.8, 24)),
    whiteHullMat
  );
  capsuleBody.position.y = 16.15;
  capsuleBody.castShadow = true;
  modCapsule.add(capsuleBody);

  const nose = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.92, 1.85, 24)),
    whiteHullMat
  );
  nose.position.y = 18.45;
  nose.castShadow = true;
  modCapsule.add(nose);

  const spire = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 1.8, 8)),
    orangeMat
  );
  spire.position.y = 19.9;
  modCapsule.add(spire);

  const porthole = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 12, 12)), windowMat);
  porthole.position.set(0, 16.3, 1.24);
  modCapsule.add(porthole);

  // Rocket launch exhaust plume + light
  const plumeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const plumeGeo = trackGeo(new THREE.ConeGeometry(1.75, 11.5, 16));
  plumeGeo.rotateX(Math.PI);
  plumeGeo.translate(0, -5.75, 0);
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.position.y = 0.6;
  plume.visible = false;
  rocketRoot.add(plume);

  const launchLight = new THREE.PointLight(0xfb923c, 0, 55, 1.4);
  launchLight.position.set(0, 1.5, 0);
  rocketRoot.add(launchLight);

  // Smoke/dust particles for liftoff
  const puffGeo = trackGeo(new THREE.SphereGeometry(1.4, 8, 8));
  const particles: ExhaustParticle[] = [];
  for (let i = 0; i < 36; i++) {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0 })
    );
    const m = new THREE.Mesh(puffGeo, mat);
    m.visible = false;
    group.add(m);
    particles.push({
      mesh: m,
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 1.5,
      active: false,
      mat,
    });
  }
  let puffCursor = 0;
  let puffTimer = 0;

  const moduleMap: Record<RocketModuleId, { group: THREE.Group; targetScale: number }> = {
    engines: { group: modEngines, targetScale: 0 },
    hull: { group: modHull, targetScale: 0 },
    fuelTank: { group: modFuel, targetScale: 0 },
    avionics: { group: modAvionics, targetScale: 0 },
    capsule: { group: modCapsule, targetScale: 0 },
  };

  const pulseNode = (kind: 'ore' | 'fuel' | 'circuits' | 'alloy') => {
    nodePulse[kind] = 1.0;
  };

  const update = (
    dt: number,
    time: number,
    builtModules: Record<RocketModuleId, boolean>,
    facilities: Record<FacilityId, number>,
    launchActive: boolean,
    launchElapsed: number
  ) => {
    // Animate rocket modules popping in smoothly as constructed
    (Object.keys(moduleMap) as RocketModuleId[]).forEach((id) => {
      const m = moduleMap[id];
      const built = builtModules[id];
      m.group.visible = built || m.targetScale > 0.02;
      const desired = built ? 1 : 0;
      m.targetScale = THREE.MathUtils.lerp(m.targetScale, desired, Math.min(1, dt * 7));
      m.group.scale.set(1, Math.max(0.01, m.targetScale), 1);
    });

    // Show solar panel count up to 6 visually
    const solarVisible = Math.min(6, Math.max(1, facilities.solar));
    solarMeshes.forEach((p, idx) => {
      p.visible = idx < solarVisible;
    });

    // Beacon pulse
    beaconMat.emissiveIntensity = 0.8 + Math.pow(Math.sin(time * 3.5) * 0.5 + 0.5, 2) * 1.6;

    // Gentle node click bounce pulses
    (['ore', 'fuel', 'circuits', 'alloy'] as const).forEach((k) => {
      nodePulse[k] = Math.max(0, nodePulse[k] - dt * 4.2);
    });
    oreGroup.scale.setScalar(1 + nodePulse.ore * 0.14);
    fuelGroup.scale.setScalar(1 + nodePulse.fuel * 0.14);
    fabGroup.scale.setScalar(1 + nodePulse.circuits * 0.14);
    smelterGroup.scale.setScalar(1 + nodePulse.alloy * 0.14);

    // Launch sequence liftoff physics & exhaust cloud
    if (launchActive) {
      const liftY = Math.pow(Math.max(0, launchElapsed - 0.5), 2.35) * 5.2;
      const shake = launchElapsed < 2.2 ? Math.sin(time * 70) * 0.14 : 0;
      rocketRoot.position.set(shake, 1.18 + liftY, shake * 0.7);
      plume.visible = true;
      const f = 0.88 + Math.sin(time * 55) * 0.16;
      plume.scale.set(f, 0.85 + Math.min(launchElapsed * 0.6, 1.4) * f, f);
      launchLight.intensity = 22 * f;

      puffTimer -= dt;
      if (puffTimer <= 0 && launchElapsed < 4.5) {
        puffTimer = 0.06;
        const p = particles[puffCursor];
        puffCursor = (puffCursor + 1) % particles.length;
        p.active = true;
        p.age = 0;
        p.maxAge = 1.4 + Math.random() * 0.7;
        const angle = Math.random() * Math.PI * 2;
        p.mesh.position.set(Math.cos(angle) * 1.4, Math.max(1.2, 1.2 + liftY * 0.4), Math.sin(angle) * 1.4);
        p.mesh.scale.setScalar(0.8);
        p.mesh.visible = true;
        p.vel.set(Math.cos(angle) * (6 + Math.random() * 8), 1.5 + Math.random() * 2.5, Math.sin(angle) * (6 + Math.random() * 8));
      }
    } else {
      rocketRoot.position.set(0, 1.18, 0);
      plume.visible = false;
      launchLight.intensity = 0;
    }

    particles.forEach((p) => {
      if (!p.active) return;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        return;
      }
      const k = p.age / p.maxAge;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.exp(-1.8 * dt));
      p.mesh.scale.setScalar(0.9 + k * 3.8);
      p.mat.opacity = (1 - k) * 0.55;
    });
  };

  const dispose = () => {
    sky.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    clickableMeshes,
    update,
    pulseNode,
    dispose,
  };
}
