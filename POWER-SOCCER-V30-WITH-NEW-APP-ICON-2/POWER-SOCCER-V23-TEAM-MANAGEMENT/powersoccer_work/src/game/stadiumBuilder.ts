import * as THREE from 'three';
import { Stadium } from './types';
import {
  createLedBoardTexture,
  createLightFlareTexture,
  createNetTexture,
  createPitchBumpTexture,
  createPitchRoughnessTexture,
  createPitchTexture,
  createSoftParticleTexture,
  createStadiumSeatsTexture,
  detectSoftwareGl,
} from './threeUtils';

export const PITCH_HALF_X = 42; // Wider, more realistic 84-unit playing length
export const PITCH_HALF_Z = 28; // Wider, more realistic 56-unit playing width
export const GOAL_HALF_W = 4.6;
export const GOAL_HEIGHT = 3.1;
export const GOAL_DEPTH = 2.4;

export interface BuiltStadium {
  group: THREE.Group;
  leftNet: THREE.Mesh;
  rightNet: THREE.Mesh;
  ledTex: THREE.CanvasTexture;
  crowdMesh: THREE.InstancedMesh;
  crowdBaseY: Float32Array;
  crowdPhases: Float32Array;
  animatedRings: THREE.Mesh[];
  glowDomeRibs: THREE.Mesh[];
  cornerFlags: THREE.Mesh[];
  trophyGroup: THREE.Group;
  update: (time: number, excitement: number) => void;
  dispose: () => void;
}

export function buildStadium(
  scene: THREE.Scene,
  stadium: Stadium,
  maxAniso: number,
  upgrades?: { capacityLevel: number; pitchLevel: number; lightsLevel: number }
): BuiltStadium {
  const capLv = upgrades?.capacityLevel ?? 1;
  const pitchLv = upgrades?.pitchLevel ?? 1;
  const lightsLv = upgrades?.lightsLevel ?? 1;

  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  // Sky / Horizon fog + Atmospheric Gradient Sky Dome (rich stadium bowl atmosphere!)
  scene.background = new THREE.Color(stadium.skyTop);
  scene.fog = new THREE.FogExp2(stadium.skyBottom, 0.0046);

  const skyGeo = new THREE.SphereGeometry(172, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(stadium.skyTop) },
      bottomColor: { value: new THREE.Color(stadium.skyBottom) },
      glowColor: { value: new THREE.Color(stadium.ledColorA) },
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
      uniform vec3 bottomColor;
      uniform vec3 glowColor;
      varying vec3 vWorldPos;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 1.35 + 0.06, 0.0, 1.0);
        vec3 col = mix(bottomColor, topColor, smoothstep(0.0, 0.85, h));
        // Subtle atmospheric stadium bowl glow along horizon
        float horizonGlow = exp(-abs(dir.y - 0.04) * 6.5);
        col += glowColor * horizonGlow * 0.14;
        // Soft high-altitude night cloud wisps
        if (dir.y > 0.08) {
          vec2 cuv = dir.xz / (dir.y + 0.32) * 1.8;
          float n = noise(cuv) * 0.65 + noise(cuv * 2.4 + 3.1) * 0.35;
          float cloudMask = smoothstep(0.46, 0.82, n) * smoothstep(0.08, 0.34, dir.y) * (1.0 - smoothstep(0.68, 0.98, dir.y));
          col = mix(col, mix(bottomColor, vec3(0.75, 0.86, 1.0), 0.25), cloudMask * 0.22);
        }
        // Faint distant city skyline rim silhouette right on horizon
        float rim = smoothstep(0.01, 0.04, dir.y) * (1.0 - smoothstep(0.04, 0.11, dir.y));
        col *= (1.0 - rim * 0.18);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // Extended outdoor ground apron (no floating island!)
  const apronGeo = new THREE.PlaneGeometry(340, 280);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x0d1522,
    roughness: 0.95,
    metalness: 0.05,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.14;
  apron.receiveShadow = true;
  group.add(apron);
  disposables.push(apronGeo, apronMat);

  // Pitch turf plane with cross-cut mowed stripes, dew roughness sheen, and tactile grass bump
  const pitchTex = createPitchTexture(maxAniso, pitchLv);
  const pitchRoughTex = createPitchRoughnessTexture(maxAniso);
  const pitchBumpTex = createPitchBumpTexture(maxAniso);
  const pitchGeo = new THREE.PlaneGeometry(72, 46);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughnessMap: pitchRoughTex,
    bumpMap: pitchBumpTex,
    bumpScale: 0.045,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.72,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  group.add(pitch);
  disposables.push(pitchTex, pitchRoughTex, pitchBumpTex, pitchGeo, pitchMat);

  // Track surround around pitch
  const trackMat = new THREE.MeshStandardMaterial({
    color: stadium.tierPrimary,
    roughness: 0.78,
    metalness: 0.08,
  });
  const trackGeo = new THREE.BoxGeometry(82, 0.16, 54);
  const track = new THREE.Mesh(trackGeo, trackMat);
  track.position.y = -0.09;
  track.receiveShadow = true;
  group.add(track);
  disposables.push(trackGeo, trackMat);

  // LED perimeter advertising boards
  const ledTex = createLedBoardTexture(stadium.ledColorA, stadium.ledColorB, stadium.name.toUpperCase());
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissive: new THREE.Color(stadium.ledColorA),
    emissiveMap: ledTex,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });
  disposables.push(ledTex, ledMat);

  const longBoardGeo = new THREE.BoxGeometry(72, 1.15, 0.45);
  const shortBoardGeo = new THREE.BoxGeometry(0.45, 1.15, 46);
  disposables.push(longBoardGeo, shortBoardGeo);

  const boardN = new THREE.Mesh(longBoardGeo, ledMat);
  boardN.position.set(0, 0.58, -23.5);
  const boardS = new THREE.Mesh(longBoardGeo, ledMat);
  boardS.position.set(0, 0.58, 23.5);
  const boardW = new THREE.Mesh(shortBoardGeo, ledMat);
  boardW.position.set(-36.5, 0.58, 0);
  const boardE = new THREE.Mesh(shortBoardGeo, ledMat);
  boardE.position.set(36.5, 0.58, 0);
  group.add(boardN, boardS, boardW, boardE);

  // Team Technical Dugouts & Benches on far touchline (authentic broadcast detail!)
  const dugoutRoofGeo = new THREE.BoxGeometry(7.2, 0.25, 2.6);
  const dugoutBackGeo = new THREE.BoxGeometry(7.2, 2.1, 0.22);
  const dugoutMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
  const benchGlassMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: 0.55,
  });
  const dugoutSeatGeo = new THREE.BoxGeometry(0.62, 0.56, 0.58);
  const dugoutSeatMat = new THREE.MeshStandardMaterial({ color: stadium.tierPrimary, roughness: 0.42, metalness: 0.18 });
  const tripodLegGeo = new THREE.CylinderGeometry(0.04, 0.05, 1.45, 6);
  const camBodyGeo = new THREE.BoxGeometry(0.62, 0.42, 0.88);
  const camLensGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.36, 12);
  const camDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.72 });
  const camRecMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const recDotGeo = new THREE.SphereGeometry(0.045, 8, 8);
  disposables.push(
    dugoutRoofGeo,
    dugoutBackGeo,
    dugoutMat,
    benchGlassMat,
    dugoutSeatGeo,
    dugoutSeatMat,
    tripodLegGeo,
    camBodyGeo,
    camLensGeo,
    camDarkMat,
    camRecMat,
    recDotGeo
  );
  [-11, 11].forEach((bx) => {
    const dRoof = new THREE.Mesh(dugoutRoofGeo, dugoutMat);
    dRoof.position.set(bx, 2.15, -24.8);
    const dBack = new THREE.Mesh(dugoutBackGeo, benchGlassMat);
    dBack.position.set(bx, 1.05, -25.9);
    group.add(dRoof, dBack);
    for (let si = -3; si <= 3; si++) {
      const seat = new THREE.Mesh(dugoutSeatGeo, dugoutSeatMat);
      seat.position.set(bx + si * 0.9, 0.48, -25.15);
      group.add(seat);
    }
  });

  // Pitch-side broadcast TV cameras on tripods behind goals & midfield
  [
    [-38.2, -9.5, 0.25],
    [-38.2, 9.5, -0.25],
    [38.2, -9.5, Math.PI - 0.25],
    [38.2, 9.5, Math.PI + 0.25],
    [0, 24.6, Math.PI],
  ].forEach(([cx, cz, ry]) => {
    const camRig = new THREE.Group();
    camRig.position.set(cx, 0, cz);
    camRig.rotation.y = ry;
    const pole = new THREE.Mesh(tripodLegGeo, camDarkMat);
    pole.position.y = 0.72;
    const body = new THREE.Mesh(camBodyGeo, camDarkMat);
    body.position.y = 1.52;
    const lens = new THREE.Mesh(camLensGeo, dugoutMat);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.55, 1.52, 0);
    const rec = new THREE.Mesh(recDotGeo, camRecMat);
    rec.position.set(0.18, 1.78, 0.24);
    camRig.add(pole, body, lens, rec);
    group.add(camRig);
  });

  // Walkout Player Tunnel Arch centered on the far touchline (eFootball / broadcast tunnel!)
  const tunnelArchGeo = new THREE.BoxGeometry(6.2, 3.6, 2.8);
  const tunnelOpeningGeo = new THREE.PlaneGeometry(4.4, 2.8);
  const tunnelGlowGeo = new THREE.BoxGeometry(6.4, 0.22, 0.24);
  const tunnelDarkMat = new THREE.MeshStandardMaterial({ color: 0x050911, roughness: 0.9 });
  const tunnelTrimMat = new THREE.MeshStandardMaterial({
    color: stadium.ledColorA,
    emissive: stadium.ledColorA,
    emissiveIntensity: 1.05,
    roughness: 0.3,
  });
  const tunnelArch = new THREE.Mesh(tunnelArchGeo, dugoutMat);
  tunnelArch.position.set(0, 1.8, -25.4);
  const tunnelOpening = new THREE.Mesh(tunnelOpeningGeo, tunnelDarkMat);
  tunnelOpening.position.set(0, 1.4, -23.95);
  const tunnelGlow = new THREE.Mesh(tunnelGlowGeo, tunnelTrimMat);
  tunnelGlow.position.set(0, 3.55, -24.0);
  group.add(tunnelArch, tunnelOpening, tunnelGlow);
  disposables.push(tunnelArchGeo, tunnelOpeningGeo, tunnelGlowGeo, tunnelDarkMat, tunnelTrimMat);

  // Goals with posts, crossbar, stanchions & net mesh
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.72 });
  const netTex = createNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    roughness: 0.7,
    depthWrite: false,
  });
  disposables.push(postMat, netTex, netMat);

  const buildGoal = (side: -1 | 1): THREE.Mesh => {
    const g = new THREE.Group();
    const xLine = side * PITCH_HALF_X;
    const postGeo = new THREE.CylinderGeometry(0.11, 0.11, GOAL_HEIGHT, 12);
    const barGeo = new THREE.CylinderGeometry(0.11, 0.11, GOAL_HALF_W * 2 + 0.22, 12);
    disposables.push(postGeo, barGeo);

    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(xLine, GOAL_HEIGHT / 2, -GOAL_HALF_W);
    p1.castShadow = true;
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(xLine, GOAL_HEIGHT / 2, GOAL_HALF_W);
    p2.castShadow = true;
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(xLine, GOAL_HEIGHT, 0);
    bar.castShadow = true;

    // Back stanchions
    const backX = xLine + side * GOAL_DEPTH;
    const backBar = new THREE.Mesh(barGeo, postMat);
    backBar.rotation.x = Math.PI / 2;
    backBar.position.set(backX, GOAL_HEIGHT, 0);
    const bp1 = new THREE.Mesh(postGeo, postMat);
    bp1.position.set(backX, GOAL_HEIGHT / 2, -GOAL_HALF_W);
    const bp2 = new THREE.Mesh(postGeo, postMat);
    bp2.position.set(backX, GOAL_HEIGHT / 2, GOAL_HALF_W);

    // Net box (back + sides + roof)
    const backNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, GOAL_HEIGHT, 12, 6);
    // A restrained bowed net profile gives the goal depth instead of a perfectly flat sheet.
    const backNetPositions = backNetGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < backNetPositions.count; i++) {
      const x = backNetPositions.getX(i);
      const y = backNetPositions.getY(i);
      const normalizedX = x / GOAL_HALF_W;
      const normalizedY = y / (GOAL_HEIGHT / 2);
      backNetPositions.setZ(i, -0.13 * (1 - normalizedX * normalizedX) * (0.72 + 0.28 * normalizedY));
    }
    backNetPositions.needsUpdate = true;
    backNetGeo.computeVertexNormals();
    const backNet = new THREE.Mesh(backNetGeo, netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(backX, GOAL_HEIGHT / 2, 0);

    const sideNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT);
    const sNet1 = new THREE.Mesh(sideNetGeo, netMat);
    sNet1.position.set(xLine + side * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, -GOAL_HALF_W);
    const sNet2 = new THREE.Mesh(sideNetGeo, netMat);
    sNet2.position.set(xLine + side * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, GOAL_HALF_W);

    const topNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HALF_W * 2);
    const topNet = new THREE.Mesh(topNetGeo, netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(xLine + side * (GOAL_DEPTH / 2), GOAL_HEIGHT, 0);

    disposables.push(backNetGeo, sideNetGeo, topNetGeo);
    g.add(p1, p2, bar, backBar, bp1, bp2, backNet, sNet1, sNet2, topNet);
    group.add(g);
    return backNet;
  };

  const leftNet = buildGoal(-1);
  const rightNet = buildGoal(1);

  // Corner flags
  const cornerFlags: THREE.Mesh[] = [];
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const flagGeo = new THREE.PlaneGeometry(0.55, 0.36);
  const flagMat = new THREE.MeshStandardMaterial({ color: stadium.ledColorA, side: THREE.DoubleSide, roughness: 0.6 });
  disposables.push(poleGeo, poleMat, flagGeo, flagMat);
  [
    [-PITCH_HALF_X, -PITCH_HALF_Z],
    [PITCH_HALF_X, -PITCH_HALF_Z],
    [-PITCH_HALF_X, PITCH_HALF_Z],
    [PITCH_HALF_X, PITCH_HALF_Z],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(cx, 0.75, cz);
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(cx + (cx < 0 ? 0.28 : -0.28), 1.32, cz);
    group.add(pole, flag);
    cornerFlags.push(flag);
  });

  // Grandstands (Multi-tiered bowl with terraced seat rows, concrete stair aisles & parapet rails)
  const standHeightBoost = 1 + (capLv - 1) * 0.22;
  const seatsTex = createStadiumSeatsTexture(stadium.tierPrimary, stadium.tierSecondary, maxAniso);
  seatsTex.repeat.set(3, 1.2);
  const standMatA = new THREE.MeshStandardMaterial({
    map: seatsTex,
    roughness: 0.74,
    metalness: 0.14,
  });
  const standMatB = new THREE.MeshStandardMaterial({
    map: seatsTex,
    color: 0xcbd5e1,
    roughness: 0.8,
    metalness: 0.16,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.14 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.42 });
  disposables.push(seatsTex, standMatA, standMatB, concreteMat, fasciaMat);

  const buildStandTier = (length: number, width: number, height: number, x: number, y: number, z: number, rotY: number) => {
    const geo = new THREE.BoxGeometry(length, height, width);
    const mesh = new THREE.Mesh(geo, y > 6 ? standMatB : standMatA);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Concrete front fascia coping beam
    const capGeo = new THREE.BoxGeometry(length + 0.4, 0.42, width + 0.4);
    const cap = new THREE.Mesh(capGeo, fasciaMat);
    cap.position.set(x, y + height / 2 + 0.2, z);
    cap.rotation.y = rotY;
    group.add(cap);
    disposables.push(geo, capGeo);
  };

  // Lower & Upper tiers on all 4 sides
  buildStandTier(84, 14, 7 * standHeightBoost, 0, 3.2 * standHeightBoost, -32, 0);
  buildStandTier(92, 16, 12 * standHeightBoost, 0, 9.5 * standHeightBoost, -41, 0);

  buildStandTier(84, 14, 7 * standHeightBoost, 0, 3.2 * standHeightBoost, 32, 0);
  buildStandTier(92, 16, 12 * standHeightBoost, 0, 9.5 * standHeightBoost, 41, 0);

  buildStandTier(54, 14, 7 * standHeightBoost, -45, 3.2 * standHeightBoost, 0, Math.PI / 2);
  buildStandTier(62, 16, 12 * standHeightBoost, -54, 9.5 * standHeightBoost, 0, Math.PI / 2);

  buildStandTier(54, 14, 7 * standHeightBoost, 45, 3.2 * standHeightBoost, 0, Math.PI / 2);
  buildStandTier(62, 16, 12 * standHeightBoost, 54, 9.5 * standHeightBoost, 0, Math.PI / 2);

  // Mid-tier glowing broadcast LED ribbon wrapping the upper stands
  const ribbonGeoN = new THREE.BoxGeometry(84, 0.72, 0.5);
  const ribbonGeoE = new THREE.BoxGeometry(0.5, 0.72, 54);
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: stadium.ledColorB,
    emissive: stadium.ledColorB,
    emissiveIntensity: 1.15,
    roughness: 0.3,
  });
  const ribN = new THREE.Mesh(ribbonGeoN, ribbonMat);
  ribN.position.set(0, 6.4 * standHeightBoost, -26.8);
  const ribW = new THREE.Mesh(ribbonGeoE, ribbonMat);
  ribW.position.set(-39.2, 6.4 * standHeightBoost, 0);
  const ribE = new THREE.Mesh(ribbonGeoE, ribbonMat);
  ribE.position.set(39.2, 6.4 * standHeightBoost, 0);
  const animatedRings: THREE.Mesh[] = [];
  const glowDomeRibs: THREE.Mesh[] = [];
  group.add(ribN, ribW, ribE);
  glowDomeRibs.push(ribN, ribW, ribE);
  disposables.push(ribbonGeoN, ribbonGeoE, ribbonMat);

  // InstancedMesh lively animated crowd (thousands of fans!)
  const crowdPositions: { x: number; y: number; z: number; tint: number }[] = [];
  const palette = [
    new THREE.Color(stadium.tierPrimary).getHex(),
    new THREE.Color(stadium.tierSecondary).getHex(),
    0xf8fafc,
    0xfbbf24,
    0x38bdf8,
    0x1e293b,
    0xef4444,
  ];
  // North & South stands
  [-1, 1].forEach((s) => {
    for (let row = 0; row < 7; row++) {
      for (let col = -34; col <= 34; col += 2.2) {
        crowdPositions.push({
          x: col + (Math.random() - 0.5) * 0.7,
          y: 1.8 + row * 1.95 * standHeightBoost,
          z: s * (26.5 + row * 2.1),
          tint: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    }
  });
  // East & West stands
  [-1, 1].forEach((s) => {
    for (let row = 0; row < 6; row++) {
      for (let col = -22; col <= 22; col += 2.2) {
        crowdPositions.push({
          x: s * (39.5 + row * 2.2),
          y: 1.8 + row * 2.0 * standHeightBoost,
          z: col + (Math.random() - 0.5) * 0.7,
          tint: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    }
  });

  const fanGeo = new THREE.CapsuleGeometry(0.28, 0.56, 4, 8);
  const fanMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.06, envMapIntensity: 0.65 });
  const crowdMesh = new THREE.InstancedMesh(fanGeo, fanMat, crowdPositions.length);
  crowdMesh.frustumCulled = false;
  const crowdBaseY = new Float32Array(crowdPositions.length);
  const crowdPhases = new Float32Array(crowdPositions.length);
  const dummy = new THREE.Object3D();
  const tempCol = new THREE.Color();

  crowdPositions.forEach((p, idx) => {
    const scaleY = 0.85 + Math.random() * 0.3;
    crowdBaseY[idx] = p.y;
    crowdPhases[idx] = Math.random() * Math.PI * 2;
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(1, scaleY, 1);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(idx, dummy.matrix);
    tempCol.setHex(p.tint);
    crowdMesh.setColorAt(idx, tempCol);
  });
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  group.add(crowdMesh);

  // Separate small heads give the crowd a recognisable two-part human silhouette
  // instead of a field of capsule-shaped placeholders. Instancing keeps draw calls low.
  const fanHeadGeo = new THREE.SphereGeometry(0.205, 10, 8);
  const fanHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.0,
  });
  const crowdHeadMesh = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, crowdPositions.length);
  crowdHeadMesh.frustumCulled = false;
  crowdPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 0.48, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crowdHeadMesh.setMatrixAt(idx, dummy.matrix);
    tempCol.setHex(p.tint).multiplyScalar(0.82);
    crowdHeadMesh.setColorAt(idx, tempCol);
  });
  crowdHeadMesh.instanceMatrix.needsUpdate = true;
  if (crowdHeadMesh.instanceColor) crowdHeadMesh.instanceColor.needsUpdate = true;
  group.add(crowdHeadMesh);
  disposables.push(fanGeo, fanMat, fanHeadGeo, fanHeadMat);

  // Floodlight towers
  const lightIntensityScale = 1 + (lightsLv - 1) * 0.25;
  const towerGeo = new THREE.CylinderGeometry(0.55, 1.1, 32, 8);
  const lampHeadGeo = new THREE.BoxGeometry(9.5, 4.2, 1.4);
  const lampEmitMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  disposables.push(towerGeo, lampHeadGeo, lampEmitMat);

  // Soft atmospheric volumetric floodlight light-cones (zero shadow cost, iconic night broadcast glow!)
  const beamGeo = new THREE.ConeGeometry(16, 56, 18, 1, true);
  beamGeo.translate(0, -28, 0);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      beamColor: { value: new THREE.Color(0xfff4d6) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 beamColor;
      varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        gl_FragColor = vec4(beamColor, fade * 0.068);
      }
    `,
  });
  disposables.push(beamGeo, beamMat);

  const flareTex = createLightFlareTexture();
  const flareMat = new THREE.SpriteMaterial({
    map: flareTex,
    color: 0xfff7dc,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const frameBarGeo = new THREE.BoxGeometry(10.2, 4.8, 0.65);
  disposables.push(flareTex, flareMat, frameBarGeo);

  const _beamUp = new THREE.Vector3(0, -1, 0);
  const _beamDir = new THREE.Vector3();
  [
    [-44, -30],
    [44, -30],
    [-44, 30],
    [44, 30],
  ].forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(towerGeo, concreteMat);
    tower.position.set(tx, 16, tz);
    group.add(tower);

    const frame = new THREE.Mesh(frameBarGeo, fasciaMat);
    frame.position.set(tx, 32.2, tz);
    frame.lookAt(0, 0, 0);
    group.add(frame);

    const head = new THREE.Mesh(lampHeadGeo, lampEmitMat);
    head.position.set(tx, 32.2, tz);
    head.lookAt(0, 0, 0);
    group.add(head);

    const flare = new THREE.Sprite(flareMat);
    flare.position.set(tx * 0.96, 32.2, tz * 0.96);
    flare.scale.set(22, 16, 1);
    group.add(flare);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(tx, 31.6, tz);
    _beamDir.set(-tx * 0.45, -31.6, -tz * 0.45).normalize();
    beam.quaternion.setFromUnitVectors(_beamUp, _beamDir);
    group.add(beam);
  });

  // Signature Stadium Roof / Architectural Features

  if (stadium.roofStyle === 'retractable') {
    // Santiago Bernabeu sleek silver roof overhang & glowing crown
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: stadium.ledColorA, emissive: stadium.ledColorA, emissiveIntensity: 0.8 });
    disposables.push(roofMat, trimMat);
    [-1, 1].forEach((s) => {
      const ovGeo = new THREE.BoxGeometry(98, 1.8, 18);
      const glGeo = new THREE.BoxGeometry(96, 0.55, 0.6);
      disposables.push(ovGeo, glGeo);
      const overhang = new THREE.Mesh(ovGeo, roofMat);
      overhang.position.set(0, 17.5 * standHeightBoost, s * 36);
      group.add(overhang);
      const glow = new THREE.Mesh(glGeo, trimMat);
      glow.position.set(0, 16.5 * standHeightBoost, s * 27.2);
      group.add(glow);
      glowDomeRibs.push(glow);
    });
  } else if (stadium.roofStyle === 'glow_dome') {
    // Allianz Glow Dome luminous arched ribs
    for (let i = -3; i <= 3; i++) {
      const ribGeo = new THREE.TorusGeometry(46, 0.85, 8, 40, Math.PI);
      const ribMat = new THREE.MeshStandardMaterial({
        color: stadium.ledColorA,
        emissive: stadium.ledColorA,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      });
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(i * 12, 8, 0);
      rib.rotation.y = Math.PI / 2;
      group.add(rib);
      glowDomeRibs.push(rib);
      disposables.push(ribGeo, ribMat);
    }
  } else if (stadium.roofStyle === 'royal_arch') {
    // Iconic Wembley sweeping illuminated arch
    const archGeo = new THREE.TorusGeometry(54, 1.35, 10, 60, Math.PI);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: stadium.ledColorB,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.2,
    });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(0, 6, -34);
    arch.rotation.x = 0.16;
    group.add(arch);
    animatedRings.push(arch);
    disposables.push(archGeo, archMat);
  } else if (stadium.roofStyle === 'neo_rings') {
    // Futuristic animated floating halo rings!
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(42 + i * 8, 0.65, 8, 64);
      const ringMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? stadium.ledColorA : stadium.ledColorB,
        emissive: i % 2 === 0 ? stadium.ledColorA : stadium.ledColorB,
        emissiveIntensity: 1.4,
        metalness: 0.8,
        roughness: 0.15,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 26 + i * 6.5;
      group.add(ring);
      animatedRings.push(ring);
      disposables.push(ringGeo, ringMat);
    }
  }

  // eFootball / Broadcast League contrast lighting rig (warm key floodlights + cool sky rim separation)
  const hemi = new THREE.HemisphereLight(0xb2d2ff, 0x1e6b36, 1.12 * lightIntensityScale);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5d8, 2.48 * lightIntensityScale);
  keyLight.position.set(34, 54, 28);
  if (!detectSoftwareGl()) {
    keyLight.castShadow = true;
    const highEndGpu =
      typeof window !== 'undefined' &&
      window.innerWidth >= 1024 &&
      !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) &&
      (typeof navigator === 'undefined' || (navigator.hardwareConcurrency || 4) >= 6);
    const sSize = highEndGpu ? 2048 : 1024;
    keyLight.shadow.mapSize.width = sSize;
    keyLight.shadow.mapSize.height = sSize;
    keyLight.shadow.camera.left = -45;
    keyLight.shadow.camera.right = 45;
    keyLight.shadow.camera.top = 34;
    keyLight.shadow.camera.bottom = -34;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 140;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.018;
    keyLight.shadow.radius = highEndGpu ? 1.5 : 2.5;
  }
  group.add(keyLight);

  // Crisp sapphire shoulder/hair rim backlight so players pop cleanly against dark crowds
  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.28 * lightIntensityScale);
  rimLight.position.set(-38, 28, -32);
  group.add(rimLight);

  // Soft front broadcast fill so camera-facing jerseys, crests, and faces stay crystal clear
  const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.78 * lightIntensityScale);
  fillLight.position.set(0, 22, 48);
  group.add(fillLight);

  // Gleaming Cup Trophy Pedestal (hidden until Cup Final celebration!)
  const trophyGroup = new THREE.Group();
  trophyGroup.visible = false;
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const pedGeo = new THREE.CylinderGeometry(0.95, 1.2, 1.1, 20);
  const pedMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.4 });
  const basePedestal = new THREE.Mesh(pedGeo, pedMat);
  basePedestal.position.y = 0.55;
  const cupBaseGeo = new THREE.CylinderGeometry(0.32, 0.45, 0.45, 16);
  const cupStemGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.65, 16);
  const cupBowlGeo = new THREE.CylinderGeometry(0.55, 0.24, 0.85, 20);
  const cupBase = new THREE.Mesh(cupBaseGeo, goldMat);
  cupBase.position.y = 1.32;
  const cupStem = new THREE.Mesh(cupStemGeo, goldMat);
  cupStem.position.y = 1.82;
  const cupBowl = new THREE.Mesh(cupBowlGeo, goldMat);
  cupBowl.position.y = 2.48;
  const handleGeo = new THREE.TorusGeometry(0.28, 0.055, 8, 18);
  const h1 = new THREE.Mesh(handleGeo, goldMat);
  h1.position.set(-0.56, 2.52, 0);
  const h2 = new THREE.Mesh(handleGeo, goldMat);
  h2.position.set(0.56, 2.52, 0);
  disposables.push(goldMat, pedGeo, pedMat, cupBaseGeo, cupStemGeo, cupBowlGeo, handleGeo);
  trophyGroup.add(basePedestal, cupBase, cupStem, cupBowl, h1, h2);
  trophyGroup.position.set(0, 0, 0);
  group.add(trophyGroup);

  // Sparkling Crowd Camera Flashes (alive stadium excitement during walkout & goals!)
  const flashCount = 80;
  const flashPos = new Float32Array(flashCount * 3);
  for (let i = 0; i < flashCount; i++) {
    const pick = crowdPositions[Math.floor((i * crowdPositions.length) / flashCount) % crowdPositions.length];
    flashPos[i * 3] = pick.x;
    flashPos[i * 3 + 1] = pick.y + 0.6;
    flashPos[i * 3 + 2] = pick.z;
  }
  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashPos, 3));
  const flashSpriteTex = createSoftParticleTexture();
  const flashMat = new THREE.PointsMaterial({
    map: flashSpriteTex,
    color: 0xfffbeb,
    size: 1.9,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashes = new THREE.Points(flashGeo, flashMat);
  flashes.frustumCulled = false;
  group.add(flashes);
  disposables.push(flashSpriteTex, flashGeo, flashMat);

  scene.add(group);

  const _dummy = new THREE.Object3D();
  const update = (time: number, excitement: number) => {
    ledTex.offset.x = (time * 0.045) % 1;

    // Corner flag flutter
    cornerFlags.forEach((f, idx) => {
      f.rotation.y = Math.sin(time * 4.5 + idx) * 0.28;
    });

    // Animated stadium rings / LED glow
    if (stadium.animated) {
      animatedRings.forEach((ring, i) => {
        if (stadium.roofStyle === 'neo_rings') {
          ring.position.y = 26 + i * 6.5 + Math.sin(time * 1.1 + i * 1.3) * 1.4;
          ring.rotation.z = time * (0.2 + i * 0.08);
        }
      });
      glowDomeRibs.forEach((rib, i) => {
        const mat = rib.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 0.65 + Math.sin(time * 2.2 + i * 0.7) * 0.45 + excitement * 0.9;
      });
    }

    // Lively crowd wave
    const jumpAmp = 0.14 + excitement * 0.65;
    const freq = 2.8 + excitement * 5.0;
    for (let i = 0; i < crowdPositions.length; i++) {
      const base = crowdBaseY[i];
      const wave = Math.max(0, Math.sin(time * freq + crowdPhases[i] + crowdPositions[i].x * 0.08));
      _dummy.position.set(crowdPositions[i].x, base + wave * jumpAmp, crowdPositions[i].z);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, _dummy.matrix);
      _dummy.position.y += 0.48;
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      crowdHeadMesh.setMatrixAt(i, _dummy.matrix);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    crowdHeadMesh.instanceMatrix.needsUpdate = true;

    if (trophyGroup.visible) {
      trophyGroup.rotation.y = time * 0.9;
    }

    // Sparkling camera flashes across the crowd when excitement rises (walkout & goals!)
    flashMat.opacity = excitement > 0.35 ? (0.35 + Math.abs(Math.sin(time * 18)) * 0.65) * excitement : 0;
  };

  const dispose = () => {
    scene.remove(group);
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    leftNet,
    rightNet,
    ledTex,
    crowdMesh,
    crowdBaseY,
    crowdPhases,
    animatedRings,
    glowDomeRibs,
    cornerFlags,
    trophyGroup,
    update,
    dispose,
  };
}
