import * as THREE from 'three';
import { PartId } from './repairSteps';

export interface MacbookPartEntry {
  id: PartId;
  group: THREE.Group;
  homePos: THREE.Vector3;
  removedOffset: THREE.Vector3;
  explodedOffset: THREE.Vector3;
  currentLerp: number;
  highlightMeshes: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
}

export interface MacbookModelHandle {
  root: THREE.Group;
  parts: Record<PartId, MacbookPartEntry>;
  partOrder: PartId[];
  clickableMeshes: THREE.Mesh[];
  update: (
    dt: number,
    time: number,
    removedSet: Set<PartId>,
    targetSet: Set<PartId>,
    explodedOverride: number | null,
    xrayShell: boolean
  ) => void;
  dispose: () => void;
}

function createLogicBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Matte obsidian-black M1 PCB
  ctx.fillStyle = '#141918';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle gold/copper micro-traces
  ctx.strokeStyle = 'rgba(202, 165, 92, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 65; i++) {
    const y = 18 + (i * 480) / 65;
    ctx.beginPath();
    ctx.moveTo(40 + (i % 5) * 40, y);
    ctx.lineTo(960 - (i % 4) * 35, y);
    ctx.stroke();
  }

  // Gold ground pads & screw rings
  const pads: [number, number][] = [
    [60, 50],
    [290, 50],
    [540, 60],
    [820, 65],
    [955, 110],
    [120, 440],
    [410, 420],
    [710, 410],
    [940, 390],
  ];
  pads.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#c9a45c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#090b0b';
    ctx.fill();
  });

  // Apple M1 SoC silkscreen label
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(420, 145, 195, 195);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(420, 145, 195, 195);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M1', 517, 238);
  ctx.font = '14px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('APL1102 · UNIFIED', 517, 268);

  // Unified DRAM + NAND flash packages
  ctx.fillStyle = '#202427';
  ctx.fillRect(650, 130, 140, 100);
  ctx.fillRect(650, 250, 140, 100);
  ctx.fillRect(240, 175, 130, 130);
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.strokeRect(650, 130, 140, 100);
  ctx.strokeRect(650, 250, 140, 100);
  ctx.strokeRect(240, 175, 130, 130);

  // Tiny SMD capacitor clusters
  ctx.fillStyle = '#b48a4e';
  for (let i = 0; i < 220; i++) {
    const x = 60 + Math.random() * 900;
    const y = 30 + Math.random() * 440;
    if (x > 410 && x < 625 && y > 135 && y < 350) continue;
    ctx.fillRect(x, y, 6, 3);
  }

  // Printed board revision text
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('820-02016-A  A2337', 58, 482);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBatteryTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#17191d';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle cell seam dividers (A2389 multi-cell layout)
  ctx.strokeStyle = '#090a0c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(290, 0);
  ctx.lineTo(290, 512);
  ctx.moveTo(734, 0);
  ctx.lineTo(734, 512);
  ctx.stroke();

  // Gentle polymer foil sheen
  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, 'rgba(255,255,255,0.04)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.09)');
  grad.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Authentic clean technical silkscreen
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Model A2389 · Li-ion Polymer', 512, 185);
  ctx.font = '20px monospace';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
  ctx.fillText('11.4 V  ···  49.9 Wh  ···  4382 mAh', 512, 232);

  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.fillText('WARNING: Authorized Service Provider Only — Do Not Puncture or Crush', 512, 310);

  // White stretch-release adhesive pull tab indicators
  ctx.fillStyle = '#e2e8f0';
  [120, 410, 610, 900].forEach((x) => {
    ctx.fillRect(x - 14, 468, 28, 36);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createAluminumTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * 0.04;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(x, y, 2, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEsdMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b2838';
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 976, 976);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('ESD SAFE REPAIR BENCH · A2337 (M1)', 54, 972);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Builds an interactive medium-high fidelity 3D M1 MacBook Air (A2337, Late 2020)
 * oriented upside-down (+Y pointing up out of the bottom cover) for repair disassembly.
 */
export function createMacbookModel(): MacbookModelHandle {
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

  // --- Repair bench ESD mat underneath ---
  const esdTex = createEsdMatTexture();
  textures.push(esdTex);
  const matGeo = trackGeo(new THREE.PlaneGeometry(58, 42));
  matGeo.rotateX(-Math.PI / 2);
  const matMesh = new THREE.Mesh(
    matGeo,
    trackMat(new THREE.MeshStandardMaterial({ map: esdTex, roughness: 0.92, metalness: 0.05 }))
  );
  matMesh.position.y = -1.25;
  matMesh.receiveShadow = true;
  root.add(matMesh);

  // Shared anodized textures
  const spaceGrayTex = createAluminumTexture('#52565c');
  const innerAlumTex = createAluminumTexture('#9ca3af');
  const boardTex = createLogicBoardTexture();
  const battTex = createBatteryTexture();
  textures.push(spaceGrayTex, innerAlumTex, boardTex, battTex);

  // --- Stationary Upper Case Chassis (Lid + Keyboard deck inverted facing -Y) ---
  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      map: spaceGrayTex,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  const innerCavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: innerAlumTex,
      roughness: 0.55,
      metalness: 0.62,
    })
  );

  // Main upper-case tub (30.4 cm x 21.2 cm mapped to 28 x 19.6 units)
  const tub = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.9, 19.6)), chassisMat);
  tub.position.y = -0.6;
  tub.castShadow = true;
  tub.receiveShadow = true;
  root.add(tub);

  // Recessed interior milled floor
  const floor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(26.8, 18.4)),
    innerCavityMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.13;
  floor.receiveShadow = true;
  root.add(floor);

  // Perimeter chassis rim walls
  const wallMat = chassisMat;
  const frontWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 0.95, 0.45)), wallMat);
  frontWall.position.set(0, 0.3, 9.58);
  root.add(frontWall);
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 1.05, 0.6)), wallMat);
  backWall.position.set(0, 0.35, -9.5);
  root.add(backWall);
  const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.95, 19.6)), wallMat);
  leftWall.position.set(-13.78, 0.3, 0);
  root.add(leftWall);
  const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.95, 19.6)), wallMat);
  rightWall.position.set(13.78, 0.3, 0);
  root.add(rightWall);

  // Dark hinge bar along rear edge (-Z)
  const hingeBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(22.4, 0.72, 1.35)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.3 }))
  );
  hingeBar.position.set(0, 0.16, -8.9);
  root.add(hingeBar);

  // Helper to register interactive parts
  const parts = {} as Record<PartId, MacbookPartEntry>;
  const partOrder: PartId[] = [];

  const registerPart = (
    id: PartId,
    homePos: [number, number, number],
    removedOffset: [number, number, number],
    explodedOffset: [number, number, number]
  ): { group: THREE.Group; trackHighlight: (m: THREE.MeshStandardMaterial) => void; tagMesh: (mesh: THREE.Mesh) => THREE.Mesh } => {
    const group = new THREE.Group();
    group.position.set(...homePos);
    root.add(group);

    const highlightMeshes: THREE.MeshStandardMaterial[] = [];
    const baseEmissive: number[] = [];

    const entry: MacbookPartEntry = {
      id,
      group,
      homePos: new THREE.Vector3(...homePos),
      removedOffset: new THREE.Vector3(...removedOffset),
      explodedOffset: new THREE.Vector3(...explodedOffset),
      currentLerp: 0,
      highlightMeshes,
      baseEmissive,
    };
    parts[id] = entry;
    partOrder.push(id);

    const trackHighlight = (m: THREE.MeshStandardMaterial) => {
      trackMat(m);
      highlightMeshes.push(m);
      baseEmissive.push(m.emissiveIntensity);
    };

    const tagMesh = (mesh: THREE.Mesh) => {
      mesh.userData.partId = id;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      clickableMeshes.push(mesh);
      return mesh;
    };

    return { group, trackHighlight, tagMesh };
  };

  // --- 1. FORCE TOUCH TRACKPAD (sits under battery bay at front center +Z) ---
  {
    const p = registerPart('trackpad', [0, 0.0, 5.4], [0, 3.6, 4.5], [0, 2.1, 4.5]);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.65,
    });
    p.trackHighlight(mat);
    const pad = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.24, 6.8)), mat));
    p.group.add(pad);

    // Copper haptic coil ring
    const coilMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c,
      roughness: 0.45,
      metalness: 0.72,
    });
    trackMat(coilMat);
    const coil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 0.28, 20)), coilMat);
    coil.position.set(0, 0.05, 0);
    p.group.add(coil);

    // Trackpad ribbon tail
    const flex = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.06, 2.6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4 }))
    );
    flex.position.set(0, 0.14, -4.4);
    p.group.add(flex);
  }

  // --- 2. A2389 4-CELL BATTERY ---
  {
    const p = registerPart('battery', [0, 0.36, 3.3], [0, 5.8, 3.8], [0, 4.4, 2.2]);
    const battMat = new THREE.MeshStandardMaterial({
      map: battTex,
      roughness: 0.52,
      metalness: 0.18,
    });
    p.trackHighlight(battMat);
    const mainCell = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.8, 0.62, 8.8)), battMat));
    p.group.add(mainCell);

    // Stepped side notch cells
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.58 });
    p.trackHighlight(sideMat);
    for (const side of [-1, 1]) {
      const wing = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.56, 7.6)), sideMat));
      wing.position.set(side * 8.1, -0.02, 0.2);
      p.group.add(wing);
    }
  }

  // --- 3. LEFT & RIGHT SPEAKERS ---
  {
    const p = registerPart('speakers', [0, 0.34, 3.2], [0, 4.2, 6.2], [0, 3.6, 5.2]);
    const spkMat = new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      roughness: 0.65,
      metalness: 0.12,
    });
    p.trackHighlight(spkMat);
    const grillMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.5, metalness: 0.5 })
    );
    for (const side of [-1, 1]) {
      const box = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.62, 9.6)), spkMat));
      box.position.set(side * 11.4, 0, -0.2);
      p.group.add(box);

      const driver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.12, 3.4)), grillMat);
      driver.position.set(side * 11.4, 0.34, 1.4);
      p.group.add(driver);
    }
  }

  // --- 4. M1 LOGIC BOARD + INTEGRATED FANLESS HEAT SPREADER ---
  {
    const p = registerPart('logicBoard', [-1.2, 0.32, -4.6], [-4.5, 6.4, -3.6], [0, 6.2, -3.6]);
    const pcbMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      roughness: 0.48,
      metalness: 0.28,
    });
    p.trackHighlight(pcbMat);
    const mainPcb = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.8, 0.24, 6.6)), pcbMat));
    p.group.add(mainPcb);

    // Signature M1 fanless passive aluminum heat spreader on left flank
    const spreaderMat = new THREE.MeshStandardMaterial({
      color: 0xb8bec7,
      roughness: 0.3,
      metalness: 0.85,
    });
    p.trackHighlight(spreaderMat);
    const heatSpreader = p.tagMesh(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.36, 4.6)), spreaderMat)
    );
    heatSpreader.position.set(-4.2, 0.28, 0.2);
    p.group.add(heatSpreader);

    // Copper thermal bar accent underneath spreader
    const copperMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.35, metalness: 0.8 })
    );
    const socCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.18, 2.6)), copperMat);
    socCap.position.set(0.4, 0.2, 0.0);
    p.group.add(socCap);
  }

  // --- 5. TOUCH ID SENSOR BOARD (paired with logic board at top-right corner) ---
  {
    const p = registerPart('touchId', [11.2, 0.36, -7.8], [13.5, 5.2, -9.5], [11.8, 6.8, -7.8]);
    const tidMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.38,
      metalness: 0.5,
    });
    p.trackHighlight(tidMat);
    const body = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.3, 2.0)), tidMat));
    p.group.add(body);
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.45, 0.6, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.9 }))
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.17;
    p.group.add(ring);
  }

  // --- 6. USB-C / THUNDERBOLT 4 I/O BOARD (left flank) ---
  {
    const p = registerPart('usbcBoard', [-11.8, 0.34, -4.4], [-15.2, 4.6, -4.4], [-13.8, 5.0, -4.4]);
    const ioMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.52,
      metalness: 0.3,
    });
    p.trackHighlight(ioMat);
    const pcb = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.26, 4.8)), ioMat));
    p.group.add(pcb);

    const portMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.28, metalness: 0.88 })
    );
    [-1.1, 1.1].forEach((zOff) => {
      const port = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.34, 1.2)), portMat);
      port.position.set(-1.15, 0.08, zOff);
      p.group.add(port);
    });
  }

  // --- 7. AUDIO DAUGHTERBOARD (3.5 mm jack, right flank) ---
  {
    const p = registerPart('audioBoard', [11.2, 0.34, -5.0], [14.8, 4.6, -5.0], [13.5, 5.0, -5.0]);
    const audMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.52,
      metalness: 0.3,
    });
    p.trackHighlight(audMat);
    const pcb = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.26, 3.8)), audMat));
    p.group.add(pcb);

    const jackMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 })
    );
    const jack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.42, 1.0)), jackMat);
    jack.position.set(1.05, 0.14, 0.5);
    p.group.add(jack);
  }

  // --- 8. BATTERY POWER CONNECTOR & LATCH ---
  {
    const p = registerPart('batteryConnector', [2.2, 0.68, -0.4], [2.2, 2.8, -0.4], [2.2, 7.6, -0.4]);
    const connMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      metalness: 0.45,
    });
    p.trackHighlight(connMat);
    const head = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.22, 1.35)), connMat));
    p.group.add(head);

    const ribbon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.3, 0.08, 1.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 }))
    );
    ribbon.position.set(0, -0.05, 1.25);
    p.group.add(ribbon);
  }

  // --- 9. CONNECTOR COWLINGS & FLEX CABLES ---
  {
    const p = registerPart('cowlingsAndCables', [0, 0.58, -5.8], [0, 4.4, -7.2], [0, 8.2, -5.8]);
    const cowlMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.85,
    });
    p.trackHighlight(cowlMat);
    [-6.6, -1.6, 5.2].forEach((xPos) => {
      const cowl = p.tagMesh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.18, 1.2)), cowlMat));
      cowl.position.set(xPos, 0, -1.4);
      p.group.add(cowl);
    });
    const flexMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42 }));
    [-4.1, 2.2, 7.8].forEach((xPos) => {
      const flex = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.06, 2.4)), flexMat);
      flex.position.set(xPos, -0.08, -0.5);
      p.group.add(flex);
    });
  }

  // --- 10. LOWER CASE (Space Gray anodized aluminum plate) ---
  const lowerCaseMat = new THREE.MeshStandardMaterial({
    color: 0x62676f,
    map: spaceGrayTex,
    roughness: 0.36,
    metalness: 0.8,
  });
  {
    const p = registerPart('lowerCase', [0, 0.88, 0], [0, 8.5, 9.5], [0, 10.2, 0]);
    p.trackHighlight(lowerCaseMat);
    const cover = p.tagMesh(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(27.9, 0.24, 19.5)), lowerCaseMat)
    );
    p.group.add(cover);

    // 4 rubber anti-slip feet on outer surface
    const footMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
    const footGeo = trackGeo(new THREE.CylinderGeometry(0.85, 0.9, 0.16, 18));
    [
      [-11.2, -7.2],
      [11.2, -7.2],
      [-11.2, 7.2],
      [11.2, 7.2],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, 0.18, fz);
      p.group.add(foot);
    });
  }

  // --- 11. TEN P5 PENTALOBE SCREWS (color-coded by length) ---
  {
    const p = registerPart('pentalobeScrews', [0, 1.08, 0], [0, 11.2, 0], [0, 12.6, 0]);
    const screwGeoLong = trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 1.15, 8));
    const screwGeoMid = trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.95, 8));
    const screwGeoShort = trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.55, 8));

    const longMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.9 });
    const midMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.9 });
    const shortMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.9 });
    p.trackHighlight(longMat);
    p.trackHighlight(midMat);
    p.trackHighlight(shortMat);

    // Exact 10-screw A2337 layout: 2x 7.9mm outer hinge, 2x 7.3mm inner hinge, 6x 2.6mm perimeter
    const screwDefs: { x: number; z: number; geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [
      { x: -12.6, z: -8.6, geo: screwGeoLong, mat: longMat },
      { x: 12.6, z: -8.6, geo: screwGeoLong, mat: longMat },
      { x: -4.8, z: -8.8, geo: screwGeoMid, mat: midMat },
      { x: 4.8, z: -8.8, geo: screwGeoMid, mat: midMat },
      { x: -13.0, z: -1.4, geo: screwGeoShort, mat: shortMat },
      { x: 13.0, z: -1.4, geo: screwGeoShort, mat: shortMat },
      { x: -12.6, z: 8.6, geo: screwGeoShort, mat: shortMat },
      { x: -4.4, z: 8.8, geo: screwGeoShort, mat: shortMat },
      { x: 4.4, z: 8.8, geo: screwGeoShort, mat: shortMat },
      { x: 12.6, z: 8.6, geo: screwGeoShort, mat: shortMat },
    ];

    screwDefs.forEach(({ x, z, geo, mat }) => {
      const s = p.tagMesh(new THREE.Mesh(geo, mat));
      s.position.set(x, 0, z);
      p.group.add(s);
    });
  }

  const targetVec = new THREE.Vector3();

  const update = (
    dt: number,
    time: number,
    removedSet: Set<PartId>,
    targetSet: Set<PartId>,
    explodedOverride: number | null,
    xrayShell: boolean
  ) => {
    const smooth = 1 - Math.exp(-5.2 * dt);
    const pulse = Math.sin(time * 4.2) * 0.5 + 0.5;

    lowerCaseMat.transparent = xrayShell;
    lowerCaseMat.opacity = xrayShell ? 0.22 : 1.0;
    lowerCaseMat.depthWrite = !xrayShell;

    for (const id of partOrder) {
      const entry = parts[id];

      if (explodedOverride !== null) {
        targetVec.copy(entry.homePos).addScaledVector(entry.explodedOffset, explodedOverride);
      } else {
        const isRemoved = removedSet.has(id);
        targetVec.copy(entry.homePos);
        if (isRemoved) targetVec.add(entry.removedOffset);
      }

      entry.group.position.lerp(targetVec, smooth);

      const highlighted = targetSet.has(id);
      entry.highlightMeshes.forEach((m, idx) => {
        if (highlighted) {
          m.emissive.setHex(0x38bdf8);
          m.emissiveIntensity = 0.28 + pulse * 0.55;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = entry.baseEmissive[idx];
        }
      });
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    parts,
    partOrder,
    clickableMeshes,
    update,
    dispose,
  };
}
