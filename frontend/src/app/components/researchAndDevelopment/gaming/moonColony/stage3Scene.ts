import * as THREE from 'three';
import { COLONY_MODULES, ColonyModuleId } from './stage3Config';

export interface LunarSceneHandle {
  root: THREE.Group;
  lander: THREE.Group;
  clickableMeshes: THREE.Mesh[];
  spawnDustBurst: (pos: THREE.Vector3, count?: number, speed?: number) => void;
  update: (
    dt: number,
    time: number,
    phase: 'descent' | 'colony' | 'won' | 'crashed' | 'noOxygen',
    landerPos: THREE.Vector3,
    landerRoll: number,
    landerPitch: number,
    thrusting: boolean,
    builtModules: Record<ColonyModuleId, boolean>
  ) => void;
  dispose: () => void;
}

function createLunarSurfaceTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6c7075';
  ctx.fillRect(0, 0, size, size);

  let seed = 7731;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * 0.08;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 8 + rng() * 34;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(42, 46, 52, 0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

interface DustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  active: boolean;
  mat: THREE.MeshBasicMaterial;
}

export function createLunarScene(): LunarSceneHandle {
  const root = new THREE.Group();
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

  // Starfield dome
  const starCount = 1200;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.92 + 0.08);
    const r = 185;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  root.add(
    new THREE.Points(
      starGeo,
      trackMat(new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.6, depthWrite: false }))
    )
  );

  // Iconic blue Earth hanging above the lunar horizon
  const earth = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(14, 32, 24)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1e40af,
        emissiveIntensity: 0.52,
        roughness: 0.65,
      })
    )
  );
  earth.position.set(28, 36, -110);
  root.add(earth);

  // Lunar ground regolith plane
  const groundTex = createLunarSurfaceTexture();
  textures.push(groundTex);
  const groundGeo = trackGeo(new THREE.CircleGeometry(150, 64));
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    groundGeo,
    trackMat(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.98, metalness: 0.02 }))
  );
  ground.receiveShadow = true;
  root.add(ground);

  // Distant jagged lunar crater rim mountains
  const ridgeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.98, flatShading: true })
  );
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 82 + (i % 4) * 9;
    const h = 10 + ((i * 11) % 16);
    const w = 14 + ((i * 7) % 14);
    const m = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(w, h, 5)), ridgeMat);
    m.position.set(Math.cos(a) * r, h / 2 - 2.5, Math.sin(a) * r);
    m.rotation.y = i * 0.6;
    m.scale.set(1.4, 1, 0.9);
    root.add(m);
  }

  // Target landing pad ring at (0, 0)
  const padMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  const padRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.2, 5.1, 48)), padMat);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.06;
  root.add(padRing);

  const innerPad = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(4.1, 36)),
    trackMat(
      new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9, transparent: true, opacity: 0.45 })
    )
  );
  innerPad.rotation.x = -Math.PI / 2;
  innerPad.position.y = 0.03;
  root.add(innerPad);

  // --- LUNAR LANDER / SPACECRAFT (matches Stages 1 & 2) ---
  const lander = new THREE.Group();
  root.add(lander);

  const whiteHullMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.28 })
  );
  const cryoMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.6, metalness: 0.18 })
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.56 })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.0,
      roughness: 0.1,
      metalness: 0.85,
    })
  );

  // Descent base + 4 landing legs (foot pads sit at local y = 0!)
  const legMat = carbonMat;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 3.2, 0.42)), legMat);
    leg.position.set(Math.cos(a) * 1.95, 1.4, Math.sin(a) * 1.95);
    leg.rotation.y = -a + Math.PI / 2;
    leg.rotation.x = 0.36;
    leg.castShadow = true;
    lander.add(leg);

    const footPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.52, 0.14, 10)), goldMat);
    footPad.position.set(Math.cos(a) * 2.48, 0.07, Math.sin(a) * 2.48);
    lander.add(footPad);
  }

  const stageLower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.55, 2.5, 20)), goldMat);
  stageLower.position.y = 2.4;
  stageLower.castShadow = true;
  lander.add(stageLower);

  const stageMid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.42, 1.42, 2.2, 20)), cryoMat);
  stageMid.position.y = 4.75;
  stageMid.castShadow = true;
  lander.add(stageMid);

  const capsule = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.78, 1.38, 2.3, 20)), whiteHullMat);
  capsule.position.y = 7.0;
  capsule.castShadow = true;
  lander.add(capsule);

  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.78, 1.3, 20)), whiteHullMat);
  nose.position.y = 8.8;
  lander.add(nose);

  const win = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 10, 10)), glassMat);
  win.position.set(0, 7.1, 1.12);
  lander.add(win);

  // Retro-thruster flame cone
  const plumeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const plumeGeo = trackGeo(new THREE.ConeGeometry(1.1, 5.2, 14));
  plumeGeo.rotateX(Math.PI);
  plumeGeo.translate(0, -2.6, 0);
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.position.y = 1.15;
  plume.visible = false;
  lander.add(plume);

  const thrusterLight = new THREE.PointLight(0x38bdf8, 0, 26, 1.5);
  thrusterLight.position.y = 0.8;
  lander.add(thrusterLight);

  // --- CLICKABLE HARVEST OUTCROPS (Ice & Regolith boulders) ---
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.92, flatShading: true })
  );
  const iceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.38,
      roughness: 0.28,
      metalness: 0.2,
      flatShading: true,
    })
  );
  const makeHarvestable = (mesh: THREE.Mesh, kind: 'regolith' | 'ice') => {
    mesh.userData.harvest = kind;
    mesh.castShadow = true;
    clickableMeshes.push(mesh);
    return mesh;
  };
  [
    [-6.8, -1.8, 'regolith'],
    [7.2, -1.2, 'ice'],
    [-7.5, 11.2, 'ice'],
    [7.4, 11.8, 'regolith'],
  ].forEach(([rx, rz, kind], idx) => {
    const m = makeHarvestable(
      new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(1.3 + (idx % 2) * 0.35, 0)),
        kind === 'ice' ? iceMat : rockMat
      ),
      kind as 'regolith' | 'ice'
    );
    m.position.set(rx as number, 0.75, rz as number);
    m.rotation.set(idx, idx * 0.7, 0);
    root.add(m);
  });

  // --- 5 COLONY MODULE SLOTS (hologram pad + actual 3D building!) ---
  const moduleGroups: Record<
    ColonyModuleId,
    { builtGroup: THREE.Group; ghostRing: THREE.Mesh; scaleY: number }
  > = {} as Record<
    ColonyModuleId,
    { builtGroup: THREE.Group; ghostRing: THREE.Mesh; scaleY: number }
  >;

  const ghostMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  const solarPanelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.22, metalness: 0.8 })
  );
  const domeGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      roughness: 0.14,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
    })
  );
  const bioGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x16a34a,
      emissiveIntensity: 0.45,
      roughness: 0.45,
      transparent: true,
      opacity: 0.78,
    })
  );

  COLONY_MODULES.forEach((def) => {
    const slot = new THREE.Group();
    slot.position.set(def.pos[0], 0, def.pos[1]);
    root.add(slot);

    const ghostRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.6, 3.3, 28)), ghostMat);
    ghostRing.rotation.x = -Math.PI / 2;
    ghostRing.position.y = 0.05;
    ghostRing.userData.colonyModule = def.id;
    clickableMeshes.push(ghostRing);
    slot.add(ghostRing);

    const builtGroup = new THREE.Group();
    builtGroup.visible = false;
    slot.add(builtGroup);

    if (def.id === 'solarFarm') {
      [-2.0, 0, 2.0].forEach((ox) => {
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 8)), carbonMat);
        pole.position.set(ox, 0.7, 0);
        builtGroup.add(pole);
        const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.1, 2.8)), solarPanelMat);
        panel.position.set(ox, 1.5, 0);
        panel.rotation.x = 0.42;
        panel.castShadow = true;
        builtGroup.add(panel);
      });
    } else if (def.id === 'iceDrill') {
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 3.8, 2.8)), carbonMat);
      frame.position.y = 1.9;
      frame.castShadow = true;
      builtGroup.add(frame);
      const drill = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.12, 3.6, 10)), iceMat);
      drill.position.set(0, 1.6, 0);
      builtGroup.add(drill);
      const beacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.45, 1.2)), goldMat);
      beacon.position.y = 4.0;
      builtGroup.add(beacon);
    } else if (def.id === 'oxygenGen') {
      [-1.1, 1.1].forEach((ox) => {
        const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 3.6, 16)), whiteHullMat);
        tank.position.set(ox, 1.8, 0);
        tank.castShadow = true;
        builtGroup.add(tank);
      });
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.7, 1.6)), glassMat);
      band.position.y = 2.2;
      builtGroup.add(band);
    } else if (def.id === 'habDome') {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 3.7, 0.9, 24)), whiteHullMat);
      base.position.y = 0.45;
      base.castShadow = true;
      builtGroup.add(base);
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(3.15, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
        domeGlassMat
      );
      dome.position.y = 0.85;
      builtGroup.add(dome);
      const warmCore = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.2, 1.0, 2.2)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 1.2 }))
      );
      warmCore.position.y = 1.25;
      builtGroup.add(warmCore);
    } else if (def.id === 'greenhouse') {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.4, 0.65, 24)), whiteHullMat);
      base.position.y = 0.32;
      builtGroup.add(base);
      const arch = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(2.9, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2)),
        bioGreenMat
      );
      arch.position.y = 0.6;
      builtGroup.add(arch);
    }

    moduleGroups[def.id] = { builtGroup, ghostRing, scaleY: 0 };
  });

  // Dust particle pool
  const dustGeo = trackGeo(new THREE.SphereGeometry(0.45, 6, 6));
  const dust: DustParticle[] = [];
  for (let i = 0; i < 42; i++) {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0 })
    );
    const m = new THREE.Mesh(dustGeo, mat);
    m.visible = false;
    root.add(m);
    dust.push({ mesh: m, vel: new THREE.Vector3(), age: 0, maxAge: 1.1, active: false, mat });
  }
  let dustCursor = 0;

  const spawnDustBurst = (pos: THREE.Vector3, count = 12, speed = 8) => {
    for (let i = 0; i < count; i++) {
      const p = dust[dustCursor];
      dustCursor = (dustCursor + 1) % dust.length;
      const a = Math.random() * Math.PI * 2;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.65 + Math.random() * 0.6;
      p.mesh.position.set(pos.x + Math.cos(a) * 1.1, Math.max(0.25, pos.y), pos.z + Math.sin(a) * 1.1);
      p.mesh.scale.setScalar(0.6 + Math.random() * 0.7);
      p.mesh.visible = true;
      p.vel.set(Math.cos(a) * (speed * (0.4 + Math.random() * 0.8)), 1.2 + Math.random() * 2.4, Math.sin(a) * (speed * (0.4 + Math.random() * 0.8)));
    }
  };

  let dustEmitTimer = 0;

  const update = (
    dt: number,
    time: number,
    phase: 'descent' | 'colony' | 'won' | 'crashed' | 'noOxygen',
    landerPos: THREE.Vector3,
    landerRoll: number,
    landerPitch: number,
    thrusting: boolean,
    builtModules: Record<ColonyModuleId, boolean>
  ) => {
    lander.position.copy(landerPos);
    lander.rotation.set(landerPitch, 0, landerRoll);

    const showPlume = phase === 'descent' && thrusting;
    plume.visible = showPlume;
    if (showPlume) {
      const f = 0.85 + Math.sin(time * 55) * 0.16;
      plume.scale.set(f, f * 1.15, f);
      thrusterLight.intensity = 10 * f;

      if (landerPos.y < 14) {
        dustEmitTimer -= dt;
        if (dustEmitTimer <= 0) {
          dustEmitTimer = 0.06;
          spawnDustBurst(new THREE.Vector3(landerPos.x, 0.2, landerPos.z), 3, 10);
        }
      }
    } else {
      thrusterLight.intensity = 0;
    }

    // Pulse landing pad during descent
    padRing.visible = phase === 'descent';
    padMat.opacity = 0.45 + Math.sin(time * 4) * 0.28;

    // Show & animate colony modules
    COLONY_MODULES.forEach((def) => {
      const entry = moduleGroups[def.id];
      const isBuilt = builtModules[def.id];
      entry.ghostRing.visible = phase !== 'descent' && !isBuilt;
      if (isBuilt) {
        entry.builtGroup.visible = true;
        entry.scaleY = THREE.MathUtils.lerp(entry.scaleY, 1, Math.min(1, dt * 7));
        entry.builtGroup.scale.set(1, Math.max(0.05, entry.scaleY), 1);
      } else {
        entry.builtGroup.visible = false;
        entry.scaleY = 0;
      }
    });

    earth.rotation.y = time * 0.03;

    // Advance lunar dust puffs
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const k = p.age / p.maxAge;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 1.62 * dt;
      p.mesh.scale.setScalar(0.8 + k * 2.4);
      p.mat.opacity = (1 - k) * 0.55;
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    lander,
    clickableMeshes,
    spawnDustBurst,
    update,
    dispose,
  };
}
