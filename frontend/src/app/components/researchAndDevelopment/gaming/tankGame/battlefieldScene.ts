import * as THREE from 'three';

export const ARENA_RADIUS = 100;

export interface TargetDummy {
  id: number;
  group: THREE.Group;
  hitBox: THREE.Mesh;
  plateMat: THREE.MeshStandardMaterial;
  baseColor: number;
  distanceLabel: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  respawnTimer: number;
  flashTimer: number;
  tipAngle: number;
  normalLocal: THREE.Vector3;
  worldPos: THREE.Vector3;
}

export interface BattlefieldHandle {
  group: THREE.Group;
  targets: TargetDummy[];
  getTerrainHeight: (x: number, z: number) => number;
  getTerrainNormal: (x: number, z: number, out: THREE.Vector3) => THREE.Vector3;
  update: (dt: number, time: number) => void;
  dispose: () => void;
}

/**
 * Shared deterministic gentle rolling terrain inside the 100m proving ground.
 */
export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Keep central spawn pad flat for crisp startup
  const centerFlat = THREE.MathUtils.smoothstep(r, 12, 30);
  const hills =
    Math.sin(x * 0.045) * Math.cos(z * 0.04) * 1.45 +
    Math.sin(x * 0.095 + 1.2) * Math.sin(z * 0.078 - 0.7) * 0.65;
  // Gentle bowl rise beyond 100m to frame the battlefield naturally
  const rimRise = Math.max(0, r - (ARENA_RADIUS + 4)) * 0.16;
  return hills * centerFlat + rimRise;
}

export function getTerrainNormal(
  x: number,
  z: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const eps = 0.6;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
  return out;
}

function createGroundTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const mapRadiusMeters = 135;
  const pxPerMeter = (size / 2) / mapRadiusMeters;

  // Base European steppe / proving-ground olive earth
  ctx.fillStyle = '#6f7454';
  ctx.fillRect(0, 0, size, size);

  // Organic grass & dirt patches
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 34;
    const tone = rand();
    if (tone > 0.62) {
      ctx.fillStyle = 'rgba(138, 128, 88, 0.18)'; // dry dirt
    } else if (tone > 0.3) {
      ctx.fillStyle = 'rgba(84, 96, 62, 0.18)'; // lush grass
    } else {
      ctx.fillStyle = 'rgba(72, 68, 52, 0.14)'; // soil
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Packed dirt ring tracks at 25m, 50m, 75m and crisp proving-ground center
  [25, 50, 75].forEach((m) => {
    ctx.beginPath();
    ctx.arc(cx, cy, m * pxPerMeter, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(155, 140, 108, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 14]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Concrete center spawn pad
  ctx.beginPath();
  ctx.arc(cx, cy, 10 * pxPerMeter, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(128, 126, 118, 0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 212, 165, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Cardinal dirt roads radiating out to 100m
  ctx.strokeStyle = 'rgba(148, 132, 98, 0.45)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(cx - ARENA_RADIUS * pxPerMeter, cy);
  ctx.lineTo(cx + ARENA_RADIUS * pxPerMeter, cy);
  ctx.moveTo(cx, cy - ARENA_RADIUS * pxPerMeter);
  ctx.lineTo(cx, cy + ARENA_RADIUS * pxPerMeter);
  ctx.stroke();

  // Crisp 100m red-amber perimeter boundary stripe painted on ground
  ctx.beginPath();
  ctx.arc(cx, cy, ARENA_RADIUS * pxPerMeter, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(217, 70, 38, 0.72)';
  ctx.lineWidth = 7;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSkyDome(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.SphereGeometry(320, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3a6ea5) },
      midColor: { value: new THREE.Color(0x98bdd9) },
      horizonColor: { value: new THREE.Color(0xefe0c8) },
      groundColor: { value: new THREE.Color(0x63694e) },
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

export function createBattlefieldScene(): BattlefieldHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const targets: TargetDummy[] = [];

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

  // Rolling heightfield terrain spanning 270m × 270m (100m playable radius inside)
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(270, 270, 96, 96));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getTerrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const groundTex = createGroundTexture();
  textures.push(groundTex);
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 100m perimeter anti-tank Dragon's Teeth & range marker pylons
  const barrierMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88, metalness: 0.08 })
  );
  const pylonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.72, metalness: 0.35 })
  );
  const flagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.35 })
  );

  const toothGeo = trackGeo(new THREE.ConeGeometry(1.1, 1.85, 4));
  toothGeo.rotateY(Math.PI / 4);
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 4.6, 8));
  const bannerGeo = trackGeo(new THREE.BoxGeometry(1.2, 0.65, 0.1));

  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const x = Math.cos(angle) * (ARENA_RADIUS + 0.8);
    const z = Math.sin(angle) * (ARENA_RADIUS + 0.8);
    const y = getTerrainHeight(x, z);

    const tooth = new THREE.Mesh(toothGeo, barrierMat);
    tooth.position.set(x, y + 0.82, z);
    tooth.rotation.y = -angle;
    tooth.castShadow = true;
    tooth.receiveShadow = true;
    group.add(tooth);

    if (i % 3 === 0) {
      const post = new THREE.Mesh(postGeo, pylonMat);
      post.position.set(x, y + 2.3, z);
      post.castShadow = true;
      group.add(post);

      const banner = new THREE.Mesh(bannerGeo, flagMat);
      banner.position.set(x, y + 4.2, z);
      banner.rotation.y = -angle;
      group.add(banner);
    }
  }

  // Practice tank armor targets & range silhouettes placed around the 100m proving ground
  const targetConfigs: { x: number; z: number; yaw: number; hp: number; color: number }[] = [
    { x: 0, z: -28, yaw: 0, hp: 100, color: 0xb91c1c },
    { x: -24, z: -38, yaw: 0.35, hp: 120, color: 0xb45309 },
    { x: 28, z: -42, yaw: -0.45, hp: 120, color: 0xb91c1c },
    { x: -52, z: -22, yaw: 1.0, hp: 150, color: 0x9a3412 },
    { x: 56, z: -18, yaw: -1.1, hp: 150, color: 0xb91c1c },
    { x: 0, z: -68, yaw: 0.2, hp: 180, color: 0x991b1b },
    { x: -38, z: -72, yaw: 0.6, hp: 180, color: 0xb45309 },
    { x: 42, z: -66, yaw: -0.5, hp: 180, color: 0x991b1b },
    { x: -66, z: 32, yaw: 2.1, hp: 150, color: 0xb45309 },
    { x: 64, z: 38, yaw: -2.2, hp: 150, color: 0xb91c1c },
    { x: 18, z: 62, yaw: Math.PI - 0.25, hp: 160, color: 0x991b1b },
    { x: -24, z: 54, yaw: Math.PI + 0.35, hp: 140, color: 0xb45309 },
  ];

  const baseStandGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.45, 2.2));
  const targetHullGeo = trackGeo(new THREE.BoxGeometry(3.4, 1.45, 0.55));
  const targetTurretGeo = trackGeo(new THREE.BoxGeometry(1.9, 0.92, 0.58));
  const bullseyeGeo = trackGeo(new THREE.RingGeometry(0.32, 0.46, 16));
  const whiteMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, side: THREE.DoubleSide })
  );

  targetConfigs.forEach((cfg, idx) => {
    const tGroup = new THREE.Group();
    const y = getTerrainHeight(cfg.x, cfg.z);
    tGroup.position.set(cfg.x, y, cfg.z);
    tGroup.rotation.y = cfg.yaw;
    group.add(tGroup);

    const stand = new THREE.Mesh(baseStandGeo, pylonMat);
    stand.position.y = 0.22;
    stand.castShadow = true;
    stand.receiveShadow = true;
    tGroup.add(stand);

    const plateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: 0.62,
        metalness: 0.45,
      })
    );

    const pivot = new THREE.Group();
    pivot.position.y = 0.45;
    tGroup.add(pivot);

    const plate = new THREE.Mesh(targetHullGeo, plateMat);
    plate.position.y = 0.72;
    plate.castShadow = true;
    plate.receiveShadow = true;
    plate.userData = { targetId: idx };
    pivot.add(plate);

    const topPlate = new THREE.Mesh(targetTurretGeo, plateMat);
    topPlate.position.y = 1.88;
    topPlate.castShadow = true;
    topPlate.receiveShadow = true;
    topPlate.userData = { targetId: idx };
    pivot.add(topPlate);

    const ring = new THREE.Mesh(bullseyeGeo, whiteMat);
    ring.position.set(0, 1.0, 0.3);
    pivot.add(ring);

    const ringBack = new THREE.Mesh(bullseyeGeo, whiteMat);
    ringBack.position.set(0, 1.0, -0.3);
    pivot.add(ringBack);

    targets.push({
      id: idx,
      group: pivot,
      hitBox: plate,
      plateMat,
      baseColor: cfg.color,
      distanceLabel: Math.round(Math.hypot(cfg.x, cfg.z)),
      hp: cfg.hp,
      maxHp: cfg.hp,
      destroyed: false,
      respawnTimer: 0,
      flashTimer: 0,
      tipAngle: 0,
      normalLocal: new THREE.Vector3(0, 0, 1),
      worldPos: new THREE.Vector3(cfg.x, y + 1.4, cfg.z),
    });
  });

  // Scatter concrete cover walls, boulders, and stylized pine trees across the field
  let seed = 3307;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 2.4, 7));
  const foliageGeo = trackGeo(new THREE.ConeGeometry(2.4, 6.2, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 }));
  const leafMatA = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b5933, roughness: 0.9, flatShading: true }));
  const leafMatB = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b6a3a, roughness: 0.9, flatShading: true }));
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x737373, roughness: 0.95, flatShading: true }));

  const wallGeo = trackGeo(new THREE.BoxGeometry(8.5, 2.2, 1.1));
  const wallPositions = [
    { x: -16, z: -16, yRot: 0.6 },
    { x: 20, z: -19, yRot: -0.4 },
    { x: -42, z: 12, yRot: 1.2 },
    { x: 46, z: 8, yRot: -1.1 },
    { x: 8, z: 36, yRot: 0.1 },
  ];
  wallPositions.forEach((wp) => {
    const wall = new THREE.Mesh(wallGeo, barrierMat);
    const y = getTerrainHeight(wp.x, wp.z);
    wall.position.set(wp.x, y + 0.95, wp.z);
    wall.rotation.y = wp.yRot;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  });

  // Trees around mid/outer battlefield and beyond the 100m ring
  for (let i = 0; i < 68; i++) {
    const a = rng() * Math.PI * 2;
    const isOuter = i >= 24;
    const r = isOuter ? 104 + rng() * 28 : 34 + rng() * 60;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = getTerrainHeight(x, z);

    // Keep clear of spawn sightline directly north
    if (Math.abs(x) < 12 && z < 0 && z > -75) continue;

    const scale = 0.8 + rng() * 0.7;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(x, y + 1.0 * scale, z);
    trunk.scale.setScalar(scale);
    trunk.castShadow = true;
    group.add(trunk);

    const leaves = new THREE.Mesh(foliageGeo, i % 2 === 0 ? leafMatA : leafMatB);
    leaves.position.set(x, y + 4.4 * scale, z);
    leaves.scale.setScalar(scale);
    leaves.castShadow = true;
    group.add(leaves);
  }

  // Scattered low-poly boulders
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.5, 0));
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    const r = 24 + rng() * 72;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const s = 0.6 + rng() * 1.1;
    rock.position.set(x, getTerrainHeight(x, z) + 0.4 * s, z);
    rock.scale.set(s * 1.2, s * 0.7, s);
    rock.rotation.set(rng(), rng(), rng());
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Distant mountain horizon ridge framing the proving ground
  const ridgeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x67726b, roughness: 0.96, flatShading: true })
  );
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 175 + rng() * 35;
    const h = 24 + rng() * 38;
    const w = 28 + rng() * 26;
    const mGeo = trackGeo(new THREE.ConeGeometry(w, h, 5));
    const ridge = new THREE.Mesh(mGeo, ridgeMat);
    ridge.position.set(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r);
    ridge.rotation.y = rng() * Math.PI;
    ridge.scale.set(1.4, 1, 0.9);
    group.add(ridge);
  }

  const update = (dt: number, _time: number) => {
    targets.forEach((t) => {
      if (t.flashTimer > 0) {
        t.flashTimer = Math.max(0, t.flashTimer - dt);
        t.plateMat.emissive.setHex(t.flashTimer > 0 ? 0xf97316 : 0x000000);
        t.plateMat.emissiveIntensity = t.flashTimer * 4;
      }

      if (t.destroyed) {
        t.tipAngle = THREE.MathUtils.lerp(t.tipAngle, Math.PI / 2, Math.min(1, dt * 8));
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.destroyed = false;
          t.hp = t.maxHp;
        }
      } else {
        t.tipAngle = THREE.MathUtils.lerp(t.tipAngle, 0, Math.min(1, dt * 6));
      }
      t.group.rotation.x = t.tipAngle;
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
    targets,
    getTerrainHeight,
    getTerrainNormal,
    update,
    dispose,
  };
}
