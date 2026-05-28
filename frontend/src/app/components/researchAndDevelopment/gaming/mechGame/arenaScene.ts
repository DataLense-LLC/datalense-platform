import * as THREE from 'three';

export const ARENA_RADIUS = 20;

export interface ArenaSceneHandle {
  group: THREE.Group;
  update: (time: number, dt: number, jetPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createArenaFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.485;

  // Base industrial deck tone
  const grad = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR);
  grad.addColorStop(0, '#4a5568');
  grad.addColorStop(0.55, '#3b4656');
  grad.addColorStop(1, '#2d3748');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle tile grid (each grid cell = 2 meters)
  const pxPerMeter = maxR / ARENA_RADIUS;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = 1.5;
  const step = pxPerMeter * 2;
  for (let offset = cx % step; offset < size; offset += step) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, offset);
    ctx.lineTo(size, offset);
    ctx.stroke();
  }

  // Surface wear speckles
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const a = Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Concentric range rings at 5m, 10m, 15m
  [5, 10, 15].forEach((meters, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, meters * pxPerMeter, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 1 ? 'rgba(226, 232, 240, 0.28)' : 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = idx === 1 ? 3 : 2;
    ctx.setLineDash(idx === 0 ? [12, 10] : []);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Cardinal crosshair runway axes
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - maxR * 0.94, cy);
  ctx.lineTo(cx + maxR * 0.94, cy);
  ctx.moveTo(cx, cy - maxR * 0.94);
  ctx.lineTo(cx, cy + maxR * 0.94);
  ctx.stroke();

  // Center AirMech drop-pad insignia
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2 * pxPerMeter, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Inner hexagon pad marking
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const x = cx + Math.cos(angle) * 2.2 * pxPerMeter;
    const y = cy + Math.sin(angle) * 2.2 * pxPerMeter;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Outer 20m hazard stripe ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.arc(cx, cy, maxR - 22, 0, Math.PI * 2, true);
  ctx.clip();

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 18;
  for (let i = -size; i < size * 2; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp inner glowing trim along the 20m perimeter
  ctx.beginPath();
  ctx.arc(cx, cy, maxR - 23, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createSkyDome(): { mesh: THREE.Mesh; dispose: () => void } {
  const geo = new THREE.SphereGeometry(180, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1d4e89) },
      midColor: { value: new THREE.Color(0x7ca7cc) },
      horizonColor: { value: new THREE.Color(0xf1d6b8) },
      groundColor: { value: new THREE.Color(0x4b5563) },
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
          vec3 low = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(low, topColor, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(horizonColor, groundColor, smoothstep(0.0, -0.25, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

function createBarrierMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uJetPos: { value: new THREE.Vector3(0, 4, 0) },
      uColor: { value: new THREE.Color(0x38bdf8) },
      uAlertColor: { value: new THREE.Color(0xf97316) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uJetPos;
      uniform vec3 uColor;
      uniform vec3 uAlertColor;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float dist = distance(vWorldPos.xz, uJetPos.xz);
        float proximity = 1.0 - smoothstep(2.0, 12.0, dist);
        float heightFade = pow(1.0 - vUv.y, 1.65);

        // Clean hex/grid scanlines on boundary cylinder
        float horizLine = smoothstep(0.92, 0.99, sin(vUv.y * 54.0 - uTime * 2.0) * 0.5 + 0.5);
        float vertLine = smoothstep(0.94, 0.995, sin(vUv.x * 160.0) * 0.5 + 0.5);
        float grid = max(horizLine * 0.7, vertLine * 0.5);

        float baseAlpha = 0.045 * heightFade + grid * 0.06 * heightFade;
        float hotAlpha = proximity * heightFade * (0.28 + grid * 0.45);
        vec3 col = mix(uColor, uAlertColor, smoothstep(0.35, 0.95, proximity));
        float alpha = clamp(baseAlpha + hotAlpha, 0.0, 0.65);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createArenaScene(): ArenaSceneHandle {
  const group = new THREE.Group();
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

  // Sky dome
  const sky = createSkyDome();
  group.add(sky.mesh);

  // Outer ground expanse
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(340, 340));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x647067,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -0.35;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Concrete collar foundation supporting the 20m flight platform
  const baseGeo = trackGeo(
    new THREE.CylinderGeometry(ARENA_RADIUS + 1.2, ARENA_RADIUS + 2.4, 0.55, 64)
  );
  const baseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.2,
    })
  );
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.28;
  base.receiveShadow = true;
  group.add(base);

  // Primary 20m radius flight arena floor
  const floorTex = createArenaFloorTexture();
  textures.push(floorTex);
  const floorGeo = trackGeo(new THREE.CircleGeometry(ARENA_RADIUS + 0.6, 64));
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.18,
    })
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = 0.0;
  floor.receiveShadow = true;
  group.add(floor);

  // Ground-level glowing 20m boundary ring
  const rimGeo = trackGeo(new THREE.TorusGeometry(ARENA_RADIUS, 0.12, 10, 96));
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    })
  );
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.y = 0.08;
  group.add(rim);

  // Proximity-reactive translucent energy wall at exactly r = 20m
  const barrierHeight = 11;
  const barrierGeo = trackGeo(
    new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS, barrierHeight, 96, 1, true)
  );
  const barrierMat = createBarrierMaterial();
  materials.push(barrierMat);
  const barrier = new THREE.Mesh(barrierGeo, barrierMat);
  barrier.position.y = barrierHeight / 2;
  group.add(barrier);

  // 16 industrial boundary pylons evenly spaced around r = 20m
  const pylonGeo = trackGeo(new THREE.BoxGeometry(0.55, 2.35, 0.55));
  const pylonCapGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.24, 0.7));
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.16, 10, 10));
  const pylonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.65,
    })
  );
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
    })
  );

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const x = Math.cos(angle) * (ARENA_RADIUS + 0.42);
    const z = Math.sin(angle) * (ARENA_RADIUS + 0.42);

    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(x, 1.15, z);
    pylon.rotation.y = -angle;
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    group.add(pylon);

    const cap = new THREE.Mesh(pylonCapGeo, pylonMat);
    cap.position.set(x, 2.4, z);
    cap.rotation.y = -angle;
    group.add(cap);

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(x, 2.66, z);
    group.add(beacon);
  }

  // Surrounding medium-fidelity AirMech industrial airfield props (outside 20m ring for parallax)
  const rng = mulberry32(4207);
  const buildingMatA = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82, metalness: 0.2 })
  );
  const buildingMatB = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.28 })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.3 })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55, metalness: 0.2 })
  );

  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.16;
    const dist = 31 + rng() * 24;
    const w = 4 + rng() * 6;
    const d = 4 + rng() * 6;
    const h = 2.6 + rng() * 8.5;

    const bGeo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const bMesh = new THREE.Mesh(bGeo, i % 2 === 0 ? buildingMatA : buildingMatB);
    bMesh.position.set(Math.cos(angle) * dist, h / 2 - 0.35, Math.sin(angle) * dist);
    bMesh.rotation.y = -angle + Math.PI / 2;
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);

    const rGeo = trackGeo(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3));
    const rMesh = new THREE.Mesh(rGeo, roofMat);
    rMesh.position.set(Math.cos(angle) * dist, h - 0.2, Math.sin(angle) * dist);
    rMesh.rotation.y = -angle + Math.PI / 2;
    group.add(rMesh);

    if (i % 4 === 0) {
      const tankGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 3.2, 12));
      const tank = new THREE.Mesh(tankGeo, hazardMat);
      tank.position.set(
        Math.cos(angle + 0.08) * (dist - 4.2),
        1.25,
        Math.sin(angle + 0.08) * (dist - 4.2)
      );
      tank.castShadow = true;
      group.add(tank);
    }
  }

  // Rotating radar tower outside the north-west edge
  const radarPivot = new THREE.Group();
  const towerGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.9, 9.5, 8));
  const tower = new THREE.Mesh(towerGeo, pylonMat);
  tower.position.set(-29, 4.4, -22);
  tower.castShadow = true;
  group.add(tower);

  radarPivot.position.set(-29, 9.5, -22);
  const dishGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.85, 0.28));
  const dish = new THREE.Mesh(dishGeo, buildingMatA);
  dish.castShadow = true;
  radarPivot.add(dish);
  const dishTipGeo = trackGeo(new THREE.BoxGeometry(0.28, 1.1, 0.34));
  const dishTip = new THREE.Mesh(dishTipGeo, hazardMat);
  dishTip.position.set(0, 0.2, 0);
  radarPivot.add(dishTip);
  group.add(radarPivot);

  // Subtle distant low-poly ridge/cliff ring for horizon framing
  const ridgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x566473,
      roughness: 0.95,
      flatShading: true,
    })
  );
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const radius = 92 + rng() * 18;
    const h = 10 + rng() * 18;
    const w = 14 + rng() * 14;
    const mGeo = trackGeo(new THREE.ConeGeometry(w, h, 5));
    const ridge = new THREE.Mesh(mGeo, ridgeMat);
    ridge.position.set(Math.cos(angle) * radius, h / 2 - 2.0, Math.sin(angle) * radius);
    ridge.rotation.y = rng() * Math.PI;
    ridge.scale.set(1.3, 1, 0.9);
    group.add(ridge);
  }

  // Soft ambient dust/air motes floating over the arena
  const moteCount = 120;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const r = Math.sqrt(rng()) * (ARENA_RADIUS + 4);
    const a = rng() * Math.PI * 2;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = 0.8 + rng() * 11;
    motePositions[i * 3 + 2] = Math.sin(a) * r;
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.12,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // Subtle projected shadow/altitude reticle ring directly beneath the jet
  const reticleGeo = trackGeo(new THREE.RingGeometry(0.9, 1.08, 32));
  reticleGeo.rotateX(-Math.PI / 2);
  const reticleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    })
  );
  const reticle = new THREE.Mesh(reticleGeo, reticleMat);
  reticle.position.y = 0.04;
  group.add(reticle);

  const update = (time: number, dt: number, jetPos: THREE.Vector3) => {
    barrierMat.uniforms.uTime.value = time;
    barrierMat.uniforms.uJetPos.value.copy(jetPos);

    beaconMat.emissiveIntensity = 1.0 + Math.pow(Math.sin(time * 2.8) * 0.5 + 0.5, 2) * 1.4;
    radarPivot.rotation.y += dt * 0.65;
    motes.rotation.y += dt * 0.03;

    // Ground altitude marker follows jet XZ and gently expands as jet climbs
    reticle.position.x = jetPos.x;
    reticle.position.z = jetPos.z;
    const altScale = 0.85 + jetPos.y * 0.07;
    reticle.scale.setScalar(altScale);
    reticleMat.opacity = THREE.MathUtils.clamp(0.45 - jetPos.y * 0.025, 0.12, 0.42);
  };

  const dispose = () => {
    sky.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return { group, update, dispose };
}
