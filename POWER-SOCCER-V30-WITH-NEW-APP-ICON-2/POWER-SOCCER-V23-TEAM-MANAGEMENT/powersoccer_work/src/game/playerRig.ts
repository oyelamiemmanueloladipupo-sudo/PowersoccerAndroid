import * as THREE from 'three';
import { CelebrationStyle, Club, Player } from './types';
import { createFaceTexture, createJerseyRoughnessTexture, createJerseyTexture } from './threeUtils';

export type RigPose =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'skill_stepover'
  | 'skill_roulette'
  | 'skill_ballroll'
  | 'skill_elastico'
  | 'skill_snakebite'
  | 'skill_heelflick'
  | 'skill_dragback'
  | 'skill_reverseelastico'
  | 'bicycle_kick'
  | 'header'
  | 'kick'
  | 'tackle'
  | 'gk_dive'
  | 'limp'
  | 'celebrate'
  | 'trophy'
  | 'defeat'
  | 'ref_card';

export type HairStyle =
  | 'buzz'
  | 'fade'
  | 'curly_high'
  | 'dreads'
  | 'bun_blonde'
  | 'slick_part'
  | 'afro_taper'
  | 'bald'
  | 'quiff';

export type FacialHair = 'none' | 'stubble' | 'full_beard' | 'goatee';

export interface PlayerPhysique {
  heightScale: number; // ~0.88 (short Messi/Vitinha) to ~1.13 (tall Courtois/Haaland)
  shoulderScale: number; // ~0.88 (slim) to ~1.18 (broad/muscular)
  torsoBulk: number; // ~0.86 (lean/slim) to ~1.22 (stocky/solid)
  legBulk: number; // ~0.88 (slender) to ~1.18 (powerful quads/calves)
  hairStyle: HairStyle;
  facialHair: FacialHair;
  faceMask?: boolean; // Victor Osimhen iconic mask
  wristTape?: boolean;
  captain?: boolean;
}

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  torsoGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  selectionRing: THREE.Mesh;
  yellowCardMesh?: THREE.Mesh;
  redCardMesh?: THREE.Mesh;
  shadow: THREE.Mesh;
  animTime: number;
  baseBodyY: number;
  isReferee?: boolean;
  dispose: () => void;
}

/* ---------- REAL-PLAYER PHYSIQUE, HEIGHT, BUILD & HAIRSTYLE PROFILES ---------- */
function getPlayerPhysique(player: Player | null, isRef: boolean): PlayerPhysique {
  if (isRef || !player) {
    return {
      heightScale: 1.0,
      shoulderScale: 0.98,
      torsoBulk: 0.96,
      legBulk: 0.96,
      hairStyle: 'fade',
      facialHair: 'stubble',
    };
  }

  const key = (player.name || '').toLowerCase();
  // Exact real-world star player likeness profiles (height, build, hairstyle, facial hair)
  if (key.includes('mbapp')) {
    return { heightScale: 0.99, shoulderScale: 1.02, torsoBulk: 0.95, legBulk: 1.06, hairStyle: 'buzz', facialHair: 'stubble' };
  }
  if (key.includes('neymar')) {
    return { heightScale: 0.96, shoulderScale: 0.91, torsoBulk: 0.89, legBulk: 0.94, hairStyle: 'quiff', facialHair: 'goatee', wristTape: true };
  }
  if (key.includes('messi')) {
    return { heightScale: 0.90, shoulderScale: 0.96, torsoBulk: 1.03, legBulk: 1.07, hairStyle: 'slick_part', facialHair: 'full_beard', captain: true };
  }
  if (key.includes('ronaldo')) {
    return { heightScale: 1.05, shoulderScale: 1.12, torsoBulk: 1.0, legBulk: 1.1, hairStyle: 'quiff', facialHair: 'none', captain: true };
  }
  if (key.includes('haaland')) {
    return { heightScale: 1.11, shoulderScale: 1.16, torsoBulk: 1.09, legBulk: 1.15, hairStyle: 'bun_blonde', facialHair: 'none' };
  }
  if (key.includes('bellingham')) {
    return { heightScale: 1.04, shoulderScale: 1.04, torsoBulk: 0.97, legBulk: 1.04, hairStyle: 'fade', facialHair: 'stubble' };
  }
  if (key.includes('vin') || key.includes('leão') || key.includes('leao') || key.includes('kound')) {
    return { heightScale: key.includes('le') ? 1.05 : 0.97, shoulderScale: 0.96, torsoBulk: 0.91, legBulk: 0.99, hairStyle: 'dreads', facialHair: 'none' };
  }
  if (key.includes('yamal')) {
    return { heightScale: 0.98, shoulderScale: 0.88, torsoBulk: 0.86, legBulk: 0.90, hairStyle: 'curly_high', facialHair: 'none' };
  }
  if (key.includes('salah')) {
    return { heightScale: 0.96, shoulderScale: 1.05, torsoBulk: 1.01, legBulk: 1.06, hairStyle: 'curly_high', facialHair: 'full_beard' };
  }
  if (key.includes('osimhen')) {
    return { heightScale: 1.04, shoulderScale: 1.08, torsoBulk: 0.99, legBulk: 1.08, hairStyle: 'buzz', facialHair: 'none', faceMask: true };
  }
  if (key.includes('courtois') || key.includes('donnarumma') || key.includes('neuer') || key.includes('alisson')) {
    return { heightScale: 1.12, shoulderScale: 1.1, torsoBulk: 1.02, legBulk: 1.05, hairStyle: 'slick_part', facialHair: key.includes('alisson') ? 'full_beard' : 'stubble' };
  }
  if (key.includes('van dijk') || key.includes('rüdiger') || key.includes('rudiger') || key.includes('koulibaly') || key.includes('tah') || key.includes('souttar')) {
    return {
      heightScale: 1.1,
      shoulderScale: 1.18,
      torsoBulk: 1.11,
      legBulk: 1.16,
      hairStyle: key.includes('van dijk') ? 'bun_blonde' : 'bald',
      facialHair: key.includes('van dijk') ? 'goatee' : 'stubble',
      captain: key.includes('van dijk'),
    };
  }
  if (key.includes('kane') || key.includes('lukaku') || key.includes('boniface') || key.includes('guirassy') || key.includes('wood') || key.includes('antonio')) {
    return {
      heightScale: 1.06,
      shoulderScale: 1.15,
      torsoBulk: 1.16,
      legBulk: 1.14,
      hairStyle: key.includes('kane') || key.includes('wood') ? 'slick_part' : 'buzz',
      facialHair: 'stubble',
    };
  }
  if (key.includes('pedri') || key.includes('vitinha') || key.includes('foden') || key.includes('kubo') || key.includes('griezmann') || key.includes('modric')) {
    return {
      heightScale: 0.93,
      shoulderScale: 0.91,
      torsoBulk: 0.89,
      legBulk: 0.92,
      hairStyle: key.includes('griezmann') ? 'quiff' : 'fade',
      facialHair: 'none',
    };
  }
  if (key.includes('dembélé') || key.includes('dembele') || key.includes('saka') || key.includes('raphinha') || key.includes('son') || key.includes('hakimi') || key.includes('lookman')) {
    return {
      heightScale: 0.99,
      shoulderScale: 0.97,
      torsoBulk: 0.92,
      legBulk: 0.98,
      hairStyle: 'fade',
      facialHair: 'stubble',
    };
  }
  if (key.includes('rodri') || key.includes('lewandowski') || key.includes('lautaro') || key.includes('valverde') || key.includes('kimmich') || key.includes('rice')) {
    return {
      heightScale: key.includes('rodri') ? 1.08 : key.includes('lautaro') ? 0.95 : 1.03,
      shoulderScale: 1.08,
      torsoBulk: 1.04,
      legBulk: 1.08,
      hairStyle: 'quiff',
      facialHair: 'stubble',
    };
  }

  // Natural procedural variety by player name hash & position (tall/short/slim/stocky!)
  let hash = 0;
  for (let i = 0; i < player.name.length; i++) hash = (hash * 31 + player.name.charCodeAt(i)) | 0;
  const r1 = ((hash & 0xff) / 255) * 2 - 1; // -1..1
  const r2 = (((hash >> 8) & 0xff) / 255) * 2 - 1;
  const posHeight = player.position === 'GK' ? 1.08 : player.position === 'DEF' ? 1.04 : player.position === 'MID' ? 0.96 : 0.99;
  const posBulk = player.position === 'DEF' ? 1.06 : player.position === 'MID' ? 0.94 : 1.0;

  const styles: HairStyle[] = ['fade', 'buzz', 'quiff', 'slick_part', 'curly_high', 'afro_taper', 'dreads'];
  const facial: FacialHair[] = ['none', 'none', 'stubble', 'full_beard', 'goatee'];

  return {
    heightScale: THREE.MathUtils.clamp(posHeight + r1 * 0.06, 0.89, 1.12),
    shoulderScale: THREE.MathUtils.clamp(posBulk + r2 * 0.08, 0.88, 1.16),
    torsoBulk: THREE.MathUtils.clamp(posBulk + r2 * 0.12, 0.86, 1.18),
    legBulk: THREE.MathUtils.clamp(posBulk + r1 * 0.07, 0.88, 1.16),
    hairStyle: styles[Math.abs(hash) % styles.length],
    facialHair: facial[Math.abs(hash >> 4) % facial.length],
  };
}

/* ---------- SCULPTED ORGANIC SHARED GEOMETRIES (ZERO ROBLOX BOXES!) ---------- */
const _sharedShadowGeo = new THREE.PlaneGeometry(1.62, 1.62);
const _sharedRingGeo = new THREE.RingGeometry(0.68, 0.86, 48);
const _sharedChevronGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -1.16);
  s.lineTo(0.24, -0.88);
  s.lineTo(0.09, -0.88);
  s.lineTo(0, -0.98);
  s.lineTo(-0.09, -0.88);
  s.lineTo(-0.24, -0.88);
  s.closePath();
  return new THREE.ShapeGeometry(s);
})();

// Sculpted athletic V-taper torso (chest -> ribs -> slim waist -> draped jersey hem)
function buildTorsoGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.32),
    new THREE.Vector2(0.182, -0.31),
    new THREE.Vector2(0.186, -0.22),
    new THREE.Vector2(0.172, -0.05), // lean athletic waist taper
    new THREE.Vector2(0.214, 0.14), // lower ribs / lats
    new THREE.Vector2(0.252, 0.28), // broad powerful chest / delts
    new THREE.Vector2(0.224, 0.36), // muscular trapezius collarbone slope
    new THREE.Vector2(0.102, 0.388), // athletic neck base
    new THREE.Vector2(0.01, 0.392),
  ];
  const geo = new THREE.LatheGeometry(pts, 28, -Math.PI * 0.5, Math.PI * 2);
  geo.scale(1.19, 1.0, 0.74); // Heroic modern footballer V-taper silhouette
  geo.computeVertexNormals();
  return geo;
}

// Sculpted pelvis / athletic shorts waist
function buildPelvisGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.14),
    new THREE.Vector2(0.194, -0.13),
    new THREE.Vector2(0.204, -0.01),
    new THREE.Vector2(0.186, 0.10),
    new THREE.Vector2(0.01, 0.11),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.scale(1.13, 1.0, 0.77);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted short-leg fabric cuff
function buildShortLegGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.095, -0.22),
    new THREE.Vector2(0.112, -0.14),
    new THREE.Vector2(0.108, 0.0),
    new THREE.Vector2(0.01, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted muscular thigh (strong quad sweep into knee)
function buildThighGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.40),
    new THREE.Vector2(0.072, -0.37), // defined knee taper
    new THREE.Vector2(0.094, -0.22),
    new THREE.Vector2(0.112, -0.08), // powerful footballer quad muscle
    new THREE.Vector2(0.098, 0.02),
    new THREE.Vector2(0.01, 0.04),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted calf muscle (gastrocnemius bulge) + athletic shin-guard contour + slim ankle
function buildCalfGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.41),
    new THREE.Vector2(0.048, -0.38), // slim athletic ankle
    new THREE.Vector2(0.062, -0.24),
    new THREE.Vector2(0.084, -0.13), // pronounced calf muscle
    new THREE.Vector2(0.070, -0.02),
    new THREE.Vector2(0.01, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted upper arm & forearm
function buildUpperArmGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.30),
    new THREE.Vector2(0.056, -0.28), // elbow
    new THREE.Vector2(0.072, -0.15), // athletic bicep
    new THREE.Vector2(0.078, -0.03), // defined deltoid cap
    new THREE.Vector2(0.01, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

function buildForearmGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.27),
    new THREE.Vector2(0.039, -0.25), // wrist
    new THREE.Vector2(0.054, -0.10), // forearm muscle
    new THREE.Vector2(0.056, -0.01),
    new THREE.Vector2(0.01, 0.01),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

// Sleek modern football cleat silhouette (ExtrudeGeometry with rounded toe & heel counter!)
function buildCleatGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, -0.04); // back heel
  shape.lineTo(0.19, -0.04); // soleplate flat
  shape.quadraticCurveTo(0.24, -0.03, 0.23, 0.01); // pointed sleek toe box
  shape.quadraticCurveTo(0.18, 0.065, 0.06, 0.072); // instep arch
  shape.lineTo(-0.04, 0.075); // collar opening
  shape.quadraticCurveTo(-0.095, 0.07, -0.08, -0.04); // rounded heel counter
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.0475);
  geo.rotateY(-Math.PI / 2); // Toe points toward +Z forward!
  geo.computeVertexNormals();
  return geo;
}

// Sculpted athletic head (realistic adult pro footballer head-to-body ratio ~1:7.2)
function buildHeadGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(0.143, 40, 32);
  geo.scale(0.86, 1.13, 0.96);
  return geo;
}

const _torsoGeo = buildTorsoGeometry();
const _pelvisGeo = buildPelvisGeometry();
const _shortLegGeo = buildShortLegGeometry();
const _thighGeo = buildThighGeometry();
const _calfGeo = buildCalfGeometry();
const _upperArmGeo = buildUpperArmGeometry();
const _forearmGeo = buildForearmGeometry();
const _cleatGeo = buildCleatGeometry();
const _headGeo = buildHeadGeometry();
const _neckGeo = new THREE.CylinderGeometry(0.062, 0.076, 0.14, 24);
const _collarGeo = new THREE.TorusGeometry(0.092, 0.016, 12, 32);
const _shinGuardGeo = new THREE.CapsuleGeometry(0.034, 0.15, 6, 10);
const _jointKneeGeo = new THREE.SphereGeometry(0.068, 20, 16);
const _jointElbowGeo = new THREE.SphereGeometry(0.054, 18, 14);
const _sleeveGeo = new THREE.CylinderGeometry(0.084, 0.076, 0.18, 16);
const _handGeo = new THREE.SphereGeometry(0.048, 12, 10);
const _cardGeo = new THREE.BoxGeometry(0.16, 0.23, 0.018);
const _earGeo = new THREE.SphereGeometry(0.022, 10, 8);
const _soleGeo = new THREE.BoxGeometry(0.09, 0.018, 0.24);
const _studGeo = new THREE.CylinderGeometry(0.008, 0.011, 0.018, 8);
const _ankleTapeGeo = new THREE.CylinderGeometry(0.055, 0.053, 0.044, 14);
const _pocketGeo = new THREE.BoxGeometry(0.095, 0.11, 0.025);
const _maskGeo = new THREE.CylinderGeometry(0.136, 0.132, 0.064, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
const _sleeveCuffGeo = new THREE.CylinderGeometry(0.079, 0.077, 0.028, 16);
const _sockCuffGeo = new THREE.CylinderGeometry(0.076, 0.070, 0.068, 18);
const _shortHemGeo = new THREE.CylinderGeometry(0.113, 0.110, 0.026, 18);
const _bootAccentGeo = new THREE.BoxGeometry(0.102, 0.03, 0.055);
// Fine low-profile lace bars add a more convincing modern football-boot finish.
const _bootLaceGeo = new THREE.BoxGeometry(0.064, 0.008, 0.012);
const BROADCAST_PLAYER_SCALE = 1.26;

function buildHairMesh(
  style: HairStyle,
  hairMat: THREE.Material,
  disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[]
): THREE.Group {
  const g = new THREE.Group();
  if (style === 'bald') return g;
  const track = <T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  if (style === 'buzz') {
    const cap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.156, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat
    );
    cap.scale.set(0.87, 1.12, 0.97);
    cap.position.y = 0.015;
    g.add(cap);
  } else if (style === 'fade') {
    const base = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.156, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45)),
      hairMat
    );
    base.scale.set(0.88, 1.14, 0.98);
    base.position.y = 0.025;
    const top = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.115, 0.055, 14)), hairMat);
    top.position.set(0, 0.165, -0.01);
    top.scale.set(1.0, 1.0, 1.12);
    g.add(base, top);
  } else if (style === 'quiff') {
    const base = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      hairMat
    );
    base.scale.set(0.88, 1.13, 0.98);
    base.position.y = 0.02;
    const wave = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.055, 0.13, 6, 10)), hairMat);
    wave.rotation.x = Math.PI * 0.42;
    wave.position.set(0, 0.175, 0.045);
    g.add(base, wave);
  } else if (style === 'slick_part') {
    const base = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      hairMat
    );
    base.scale.set(0.89, 1.13, 1.0);
    base.position.set(0, 0.02, -0.008);
    const sweep = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.042, 0.12, 6, 8)), hairMat);
    sweep.rotation.z = Math.PI * 0.45;
    sweep.rotation.y = 0.25;
    sweep.position.set(-0.02, 0.17, 0.04);
    g.add(base, sweep);
  } else if (style === 'bun_blonde') {
    const crown = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat
    );
    crown.scale.set(0.89, 1.12, 1.02);
    crown.position.y = 0.02;
    const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 12, 10)), hairMat);
    bun.position.set(0, 0.11, -0.175);
    const band = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.046, 0.012, 6, 12)),
      track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }))
    );
    band.position.set(0, 0.11, -0.145);
    g.add(crown, bun, band);
  } else if (style === 'curly_high' || style === 'afro_taper') {
    const cap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      hairMat
    );
    cap.scale.set(0.88, 1.12, 0.98);
    cap.position.y = 0.02;
    g.add(cap);
    const puffs = style === 'curly_high' ? 11 : 13;
    const pGeo = track(new THREE.SphereGeometry(style === 'curly_high' ? 0.056 : 0.064, 8, 8));
    for (let i = 0; i < puffs; i++) {
      const ang = (i / puffs) * Math.PI * 2;
      const rad = i % 2 === 0 ? 0.075 : 0.04;
      const puff = new THREE.Mesh(pGeo, hairMat);
      puff.position.set(Math.cos(ang) * rad, 0.155 + (i % 3) * 0.018, Math.sin(ang) * rad - 0.008);
      g.add(puff);
    }
  } else if (style === 'dreads') {
    const cap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.156, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      hairMat
    );
    cap.scale.set(0.88, 1.12, 0.98);
    cap.position.y = 0.02;
    g.add(cap);
    const lockGeo = track(new THREE.CapsuleGeometry(0.024, 0.17, 4, 6));
    for (let i = 0; i < 10; i++) {
      const ang = Math.PI * 0.55 + (i / 9) * Math.PI * 0.9;
      const lock = new THREE.Mesh(lockGeo, hairMat);
      lock.position.set(Math.sin(ang) * 0.125, 0.04, Math.cos(ang) * 0.125 - 0.02);
      lock.rotation.x = 0.35;
      lock.rotation.z = -Math.sin(ang) * 0.25;
      g.add(lock);
    }
  }

  return g;
}

export function createPlayerRig(
  player: Player | null,
  club: Club | null,
  shadowTex: THREE.Texture,
  maxAniso: number,
  options?: { isReferee?: boolean; isHome?: boolean; isGk?: boolean }
): PlayerRig {
  const localDisposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
  const isRef = Boolean(options?.isReferee);
  const isGk = Boolean(options?.isGk);
  const phys = getPlayerPhysique(player, isRef);

  const root = new THREE.Group();
  root.scale.setScalar(BROADCAST_PLAYER_SCALE);

  // Compute grounded hip height so feet sit perfectly flush on the grass (y = 0)
  const legScaleY = phys.heightScale;
  const baseBodyY = 0.875 * legScaleY;

  const body = new THREE.Group();
  body.position.y = baseBodyY;
  root.add(body);

  // Soft grounded contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadow = new THREE.Mesh(_sharedShadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.scale.setScalar(0.92 + (phys.shoulderScale - 1) * 0.4);
  root.add(shadow);

  // Active player selection ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: options?.isHome ? 0xfbbf24 : 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(_sharedRingGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.045;
  const selectionArrow = new THREE.Mesh(_sharedChevronGeo, ringMat);
  selectionArrow.position.z = 0.002;
  selectionRing.add(selectionArrow);
  selectionRing.visible = false;
  root.add(selectionRing);

  // Colors & physically-based sports fabric materials
  const skinColor = player?.skinTone || '#d89d72';
  const hairColor =
    phys.hairStyle === 'bun_blonde' && (player?.name || '').toLowerCase().includes('haaland')
      ? '#e6c86e'
      : player?.hairColor || '#171717';
  const jerseyPrimary = isRef
    ? '#e2ff00'
    : isGk
      ? options?.isHome
        ? '#10b981'
        : '#f97316'
      : club?.primaryColor || '#f8fafc';
  const jerseySecondary = isRef ? '#090d16' : isGk ? '#064e3b' : club?.secondaryColor || '#1e3a8a';
  const jerseyAccent = isRef ? '#090d16' : isGk ? '#fef08a' : club?.accentColor || '#d4a017';
  const shortsColor = isRef
    ? '#090d16'
    : isGk
      ? '#0f172a'
      : club?.secondaryColor === '#f8fafc'
        ? '#0f172a'
        : club?.primaryColor || '#0f172a';
  const socksColor = isRef ? '#f8fafc' : club?.accentColor || '#f8fafc';
  const bootUpperColor = isRef ? '#090d16' : options?.isHome ? '#f59e0b' : '#38bdf8';

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.5,
    metalness: 0.0,
    clearcoat: 0.16,
    clearcoatRoughness: 0.44,
    envMapIntensity: 0.88,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: hairColor,
    roughness: 0.52,
    metalness: 0.08,
    clearcoat: 0.26,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.78,
  });

  const jerseyTex = isRef
    ? null
    : createJerseyTexture(
        jerseyPrimary,
        jerseySecondary,
        jerseyAccent,
        isGk ? 'solid' : club?.kitStripe || 'solid',
        player?.number ?? 9,
        maxAniso,
        player?.shortName || player?.name
      );
  const jerseyRoughTex = isRef ? null : createJerseyRoughnessTexture(maxAniso);

  const jerseyMat = new THREE.MeshPhysicalMaterial({
    color: jerseyTex ? '#ffffff' : jerseyPrimary,
    ...(jerseyTex ? { map: jerseyTex } : {}),
    ...(jerseyRoughTex ? { roughnessMap: jerseyRoughTex } : {}),
    emissive: isRef ? new THREE.Color('#6b7a00') : new THREE.Color(0x000000),
    emissiveIntensity: isRef ? 0.38 : 0,
    roughness: jerseyRoughTex ? 0.82 : 0.54,
    metalness: 0.04,
    sheen: 0.86,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xeef6ff),
    envMapIntensity: 0.95,
  });

  const shortsMat = new THREE.MeshPhysicalMaterial({
    color: shortsColor,
    roughness: 0.58,
    metalness: 0.03,
    sheen: 0.52,
    sheenRoughness: 0.5,
    envMapIntensity: 0.88,
  });

  const sockMat = new THREE.MeshPhysicalMaterial({
    color: socksColor,
    roughness: 0.64,
    metalness: 0.02,
    sheen: 0.38,
    sheenRoughness: 0.56,
  });
  const ankleTapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, metalness: 0.02 });
  const accentTrimMat = new THREE.MeshStandardMaterial({
    color: isRef ? '#090d16' : jerseyAccent,
    roughness: 0.38,
    metalness: 0.14,
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: bootUpperColor,
    roughness: 0.18,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.2,
  });
  const bootSoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.22 });
  const studMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.22, metalness: 0.82 });
  const bootLaceMat = new THREE.MeshStandardMaterial({
    color: options?.isHome ? 0xf8fafc : 0xe2e8f0,
    roughness: 0.72,
    metalness: 0.0,
  });

  // ----- UPPER BODY GROUP (torso, neck, head, arms) -----
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.04;
  body.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(_torsoGeo, jerseyMat);
  torsoMesh.position.y = 0.30 * phys.heightScale;
  torsoMesh.scale.set(phys.shoulderScale * (0.94 + (phys.torsoBulk - 1) * 0.4), phys.heightScale, phys.torsoBulk);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Sculpted Pelvis / Shorts waist
  const pelvis = new THREE.Mesh(_pelvisGeo, shortsMat);
  pelvis.position.y = -0.02;
  pelvis.scale.set(0.95 + (phys.torsoBulk - 1) * 0.45, 1.0, phys.torsoBulk * 0.96);
  pelvis.castShadow = true;
  body.add(pelvis);

  // Neck + crisp jersey collar ring + Sculpted Head with Ears, Hair & Facial Hair
  const neck = new THREE.Mesh(_neckGeo, skinMat);
  neck.position.y = 0.72 * phys.heightScale;
  torsoGroup.add(neck);

  const collar = new THREE.Mesh(_collarGeo, accentTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.675 * phys.heightScale;
  collar.scale.set(1.06, 0.92, 1.0);
  torsoGroup.add(collar);

  const faceTex = createFaceTexture(
    skinColor,
    hairColor,
    isRef ? 'stubble' : phys.facialHair,
    maxAniso
  );
  const headSkinMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    roughness: 0.44,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.44,
    envMapIntensity: 0.88,
  });

  const head = new THREE.Group();
  head.position.y = 0.892 * phys.heightScale;
  const skull = new THREE.Mesh(_headGeo, headSkinMat);
  skull.castShadow = true;
  head.add(skull);

  // Subtle neatly tucked ears
  const earL = new THREE.Mesh(_earGeo, skinMat);
  earL.scale.set(0.42, 1.05, 0.68);
  earL.position.set(-0.118, -0.008, -0.01);
  const earR = earL.clone();
  earR.position.x = 0.118;
  head.add(earL, earR);

  // Iconic Victor Osimhen curved protective carbon mask
  if (phys.faceMask) {
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.34,
      metalness: 0.32,
      side: THREE.DoubleSide,
    });
    localDisposables.push(maskMat);
    const mask = new THREE.Mesh(_maskGeo, maskMat);
    mask.position.set(0, 0.014, 0.016);
    mask.scale.set(0.95, 1.0, 1.0);
    head.add(mask);
  }

  // 3D Hairstyle (clean fit on sculpted head)
  const hairGroup = buildHairMesh(phys.hairStyle, hairMat, localDisposables);
  hairGroup.scale.setScalar(0.94);
  head.add(hairGroup);
  torsoGroup.add(head);

  // ----- ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand) -----
  const shoulderX = 0.305 * phys.shoulderScale;
  const shoulderY = 0.60 * phys.heightScale;

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * shoulderX, shoulderY, 0);

    const sleeve = new THREE.Mesh(_sleeveGeo, jerseyMat);
    sleeve.position.y = -0.075;
    sleeve.rotation.z = side * 0.14;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const sleeveCuff = new THREE.Mesh(_sleeveCuffGeo, accentTrimMat);
    sleeveCuff.position.set(side * 0.011, -0.155, 0);
    sleeveCuff.rotation.z = side * 0.14;
    arm.add(sleeveCuff);

    // Optional Captain Armband on left arm
    if (side === -1 && phys.captain && !isRef) {
      const bandGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.055, 12);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
      localDisposables.push(bandGeo, bandMat);
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.position.y = -0.135;
      arm.add(band);
    }

    const upper = new THREE.Mesh(_upperArmGeo, skinMat);
    upper.scale.set(0.95 * (0.9 + phys.torsoBulk * 0.1), phys.heightScale, 0.95 * (0.9 + phys.torsoBulk * 0.1));
    upper.castShadow = true;
    arm.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28 * phys.heightScale;
    const elbowCap = new THREE.Mesh(_jointElbowGeo, skinMat);
    elbow.add(elbowCap);

    const fore = new THREE.Mesh(_forearmGeo, skinMat);
    fore.scale.set(0.95, phys.heightScale, 0.95);
    fore.castShadow = true;
    elbow.add(fore);

    if (phys.wristTape) {
      const tapeGeo = new THREE.CylinderGeometry(0.044, 0.042, 0.06, 10);
      const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
      localDisposables.push(tapeGeo, tapeMat);
      const tape = new THREE.Mesh(tapeGeo, tapeMat);
      tape.position.y = -0.22 * phys.heightScale;
      elbow.add(tape);
    }

    let handMat: THREE.Material = skinMat;
    if (isGk) {
      handMat = new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        roughness: 0.32,
        clearcoat: 0.38,
        clearcoatRoughness: 0.36,
      });
      localDisposables.push(handMat);
      const gkStrapGeo = new THREE.CylinderGeometry(0.056, 0.053, 0.048, 12);
      const gkStrapMat = new THREE.MeshStandardMaterial({
        color: options?.isHome ? 0x10b981 : 0xf97316,
        roughness: 0.42,
      });
      localDisposables.push(gkStrapGeo, gkStrapMat);
      const strap = new THREE.Mesh(gkStrapGeo, gkStrapMat);
      strap.position.y = -0.235 * phys.heightScale;
      elbow.add(strap);
    }
    const hand = new THREE.Mesh(_handGeo, handMat);
    hand.position.y = -0.28 * phys.heightScale;
    hand.scale.set(isGk ? 1.44 : 0.92, isGk ? 1.28 : 1.15, isGk ? 0.92 : 0.72);
    hand.castShadow = true;
    elbow.add(hand);

    // Goalkeeper glove detailing: raised finger channels and a reinforced thumb.
    // Kept deliberately low-poly so the detail remains inexpensive on mobile GPUs.
    if (isGk) {
      const gloveDetailMat = new THREE.MeshStandardMaterial({
        color: options?.isHome ? 0xd1fae5 : 0xffedd5,
        roughness: 0.48,
        metalness: 0.02,
      });
      const gloveSeamMat = new THREE.MeshStandardMaterial({
        color: options?.isHome ? 0x047857 : 0xc2410c,
        roughness: 0.56,
      });
      const fingerGeo = new THREE.CapsuleGeometry(0.012, 0.052, 3, 5);
      const thumbGeo = new THREE.CapsuleGeometry(0.014, 0.045, 3, 5);
      localDisposables.push(gloveDetailMat, gloveSeamMat, fingerGeo, thumbGeo);
      [-0.034, -0.011, 0.012, 0.035].forEach((x, index) => {
        const finger = new THREE.Mesh(fingerGeo, gloveDetailMat);
        finger.position.set(x, -0.323 * phys.heightScale, 0.025);
        finger.rotation.z = (index - 1.5) * -0.055;
        finger.castShadow = true;
        elbow.add(finger);
      });
      const thumb = new THREE.Mesh(thumbGeo, gloveDetailMat);
      thumb.position.set(-0.052, -0.292 * phys.heightScale, 0.018);
      thumb.rotation.z = -0.72;
      elbow.add(thumb);
      const gloveBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.009, 5, 16),
        gloveSeamMat
      );
      gloveBand.position.set(0, -0.245 * phys.heightScale, 0);
      gloveBand.rotation.x = Math.PI / 2;
      elbow.add(gloveBand);
      localDisposables.push(gloveBand.geometry, gloveBand.material as THREE.Material);
    }

    arm.add(elbow);
    torsoGroup.add(arm);
    return { arm, elbow };
  };

  const { arm: leftArm, elbow: leftElbow } = makeArm(-1);
  const { arm: rightArm, elbow: rightElbow } = makeArm(1);

  // ----- ARTICULATED LEGS (Hip -> Short Leg + Quad -> Knee -> Calf/Sock -> Cleat) -----
  const hipX = 0.125 * (0.94 + (phys.torsoBulk - 1) * 0.35);
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * hipX, -0.06, 0);

    const shortLeg = new THREE.Mesh(_shortLegGeo, shortsMat);
    shortLeg.scale.set(phys.legBulk * 1.04, phys.heightScale * 0.96, phys.legBulk * 1.04);
    shortLeg.castShadow = true;
    leg.add(shortLeg);

    // Crisp DLS shorts hem stripe
    const shortHem = new THREE.Mesh(_shortHemGeo, accentTrimMat);
    shortHem.position.y = -0.185 * phys.heightScale;
    shortHem.scale.set(phys.legBulk * 1.02, 1.0, phys.legBulk * 1.02);
    leg.add(shortHem);

    const thigh = new THREE.Mesh(_thighGeo, skinMat);
    thigh.scale.set(phys.legBulk, phys.heightScale, phys.legBulk);
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.39 * phys.heightScale;

    const kneeCap = new THREE.Mesh(_jointKneeGeo, skinMat);
    kneeCap.scale.setScalar(phys.legBulk * 0.95);
    knee.add(kneeCap);

    // Tall compression sock over sculpted calf muscle + subtle shin-guard profile
    const calf = new THREE.Mesh(_calfGeo, sockMat);
    calf.scale.set(phys.legBulk, phys.heightScale, phys.legBulk);
    calf.castShadow = true;
    knee.add(calf);

    const shinGuard = new THREE.Mesh(_shinGuardGeo, sockMat);
    shinGuard.position.set(0, -0.22 * phys.heightScale, 0.044 * phys.legBulk);
    shinGuard.scale.set(phys.legBulk * 0.92, phys.heightScale * 0.92, 0.56);
    knee.add(shinGuard);

    // Crisp knee-high fold-over sock top cuff band
    const sockCuff = new THREE.Mesh(_sockCuffGeo, accentTrimMat);
    sockCuff.position.y = -0.055 * phys.heightScale;
    sockCuff.scale.set(phys.legBulk * 1.01, 1.0, phys.legBulk * 1.01);
    knee.add(sockCuff);

    // Athletic ankle-tape wrap over sock base
    const ankleTape = new THREE.Mesh(_ankleTapeGeo, ankleTapeMat);
    ankleTape.position.y = -0.345 * phys.heightScale;
    ankleTape.scale.set(phys.legBulk, 1.0, phys.legBulk);
    knee.add(ankleTape);

    // Sculpted modern football cleat with contrasting soleplate, collar accent & metallic studs
    const boot = new THREE.Mesh(_cleatGeo, bootMat);
    boot.position.set(0, -0.385 * phys.heightScale, 0.045);
    boot.scale.set(0.95 * phys.legBulk, 0.95, 0.98 * phys.heightScale);
    boot.castShadow = true;
    knee.add(boot);

    const bootAccent = new THREE.Mesh(_bootAccentGeo, bootSoleMat);
    bootAccent.position.set(0, -0.335 * phys.heightScale, 0.068);
    bootAccent.scale.set(phys.legBulk * 0.96, 1.0, 1.0);
    knee.add(bootAccent);

    const sole = new THREE.Mesh(_soleGeo, bootSoleMat);
    sole.position.set(0, -0.43 * phys.heightScale, 0.045);
    knee.add(sole);

    // Three restrained lace bars on the instep; kept shallow to avoid clipping on mobile.
    [0.018, 0.052, 0.086].forEach((laceZ) => {
      const lace = new THREE.Mesh(_bootLaceGeo, bootLaceMat);
      lace.position.set(0, -0.385 * phys.heightScale + 0.052, laceZ);
      lace.scale.x = Math.max(0.82, phys.legBulk);
      knee.add(lace);
    });

    // Metallic FG studs along forefoot & heel
    [
      [-0.032, 0.125],
      [0.032, 0.125],
      [-0.03, -0.025],
      [0.03, -0.025],
    ].forEach(([sx, sz]) => {
      const stud = new THREE.Mesh(_studGeo, studMat);
      stud.position.set(sx, -0.445 * phys.heightScale, sz);
      knee.add(stud);
    });

    leg.add(knee);
    body.add(leg);
    return { leg, knee };
  };

  const { leg: leftLeg, knee: leftKnee } = makeLeg(-1);
  const { leg: rightLeg, knee: rightKnee } = makeLeg(1);

  // Referee chest pocket & raiseable Yellow / Red Cards
  let yellowCardMesh: THREE.Mesh | undefined;
  let redCardMesh: THREE.Mesh | undefined;
  if (isRef) {
    const pocketMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const yCardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.55, roughness: 0.3 });
    const rCardMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.65, roughness: 0.3 });
    localDisposables.push(pocketMat, yCardMat, rCardMat);

    const pocket = new THREE.Mesh(_pocketGeo, pocketMat);
    pocket.position.set(0.11, 0.40 * phys.heightScale, 0.145);
    torsoGroup.add(pocket);

    yellowCardMesh = new THREE.Mesh(_cardGeo, yCardMat);
    yellowCardMesh.position.set(0, -0.35 * phys.heightScale, 0.04);
    yellowCardMesh.visible = false;
    rightElbow.add(yellowCardMesh);

    redCardMesh = new THREE.Mesh(_cardGeo, rCardMat);
    redCardMesh.position.set(0, -0.35 * phys.heightScale, 0.04);
    redCardMesh.visible = false;
    rightElbow.add(redCardMesh);
  }

  return {
    root,
    body,
    torsoGroup,
    head,
    leftArm,
    leftElbow,
    rightArm,
    rightElbow,
    leftLeg,
    leftKnee,
    rightLeg,
    rightKnee,
    selectionRing,
    yellowCardMesh,
    redCardMesh,
    shadow,
    animTime: Math.random() * 10,
    baseBodyY,
    isReferee: isRef,
    dispose: () => {
      faceTex.dispose();
      jerseyTex?.dispose();
      jerseyRoughTex?.dispose();
      skinMat.dispose();
      headSkinMat.dispose();
      hairMat.dispose();
      jerseyMat.dispose();
      shortsMat.dispose();
      sockMat.dispose();
      ankleTapeMat.dispose();
      accentTrimMat.dispose();
      bootMat.dispose();
      bootSoleMat.dispose();
      studMat.dispose();
      bootLaceMat.dispose();
      shadowMat.dispose();
      ringMat.dispose();
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

export function animatePlayerRig(
  rig: PlayerRig,
  pose: RigPose,
  dt: number,
  options?: {
    speedFactor?: number;
    celebration?: CelebrationStyle;
    celebPhase?: number;
    cardType?: 'yellow' | 'red' | null;
    diveDir?: number;
  }
) {
  rig.animTime += dt;
  const t = rig.animTime;
  const speed = options?.speedFactor ?? 1;

  if (rig.yellowCardMesh) rig.yellowCardMesh.visible = false;
  if (rig.redCardMesh) rig.redCardMesh.visible = false;

  const damp = 1 - Math.exp(-13 * dt);
  const lerp = (cur: number, target: number) => cur + (target - cur) * damp;

  let bodyY = rig.baseBodyY;
  let bodyRotX = 0;
  let bodyRotY = 0;
  let bodyRotZ = 0;
  let torsoRotY = 0;
  let lArmX = 0;
  let lArmZ = 0.14;
  let lElbowX = -0.2;
  let rArmX = 0;
  let rArmZ = -0.14;
  let rElbowX = -0.2;
  let lLegX = 0;
  let lKneeX = 0.08;
  let rLegX = 0;
  let rKneeX = 0.08;
  let headX = 0;
  let headY = 0;

  if (pose === 'idle') {
    const breath = Math.sin(t * 2.2);
    const sway = Math.sin(t * 1.15);
    bodyY = rig.baseBodyY - 0.012 + breath * 0.018;
    bodyRotX = 0.03 + breath * 0.01;
    bodyRotZ = sway * 0.02;
    torsoRotY = sway * 0.04;
    lArmZ = 0.2 + breath * 0.025;
    rArmZ = -0.2 - breath * 0.025;
    lArmX = 0.06;
    rArmX = -0.04;
    lElbowX = -0.42;
    rElbowX = -0.42;
    lLegX = 0.05;
    rLegX = -0.05;
    lKneeX = 0.16;
    rKneeX = 0.14;
    headY = sway * 0.06;
  } else if (pose === 'run' || pose === 'sprint') {
    const isSprint = pose === 'sprint';
    const freq = isSprint ? 14.4 : 10.2;
    const normSpd = Math.min(1.26, Math.max(0.32, speed));
    const amp = (isSprint ? 0.98 : 0.68) * normSpd;
    const rawPhase = t * freq;
    const phase = Math.sin(rawPhase);
    const bounce = Math.abs(Math.cos(rawPhase));
    // Athletic hip drive, subtle lateral hip sway & realistic forward sprinting lean
    bodyY = rig.baseBodyY - 0.02 + bounce * (isSprint ? 0.115 : 0.068) * normSpd;
    bodyRotX = (isSprint ? 0.28 : 0.13) * Math.min(1.1, normSpd);
    bodyRotZ = Math.cos(rawPhase) * (isSprint ? 0.055 : 0.032);
    torsoRotY = -phase * (isSprint ? 0.30 : 0.20); // Authentic shoulder/hip counter-rotation!
    headX = -(isSprint ? 0.18 : 0.08); // Stabilizes gaze down the pitch!

    // Asymmetric realistic thigh drive & deep backward calf recovery tuck
    lLegX = phase * amp - (isSprint ? 0.08 : 0.04);
    rLegX = -phase * amp - (isSprint ? 0.08 : 0.04);
    const lRecover = Math.max(0, -Math.cos(rawPhase - 0.55));
    const rRecover = Math.max(0, Math.cos(rawPhase - 0.55));
    lKneeX = 0.12 + Math.max(0, -phase * 0.78 + lRecover * 0.72) * Math.min(1.15, normSpd);
    rKneeX = 0.12 + Math.max(0, phase * 0.78 + rRecover * 0.72) * Math.min(1.15, normSpd);

    // Opposite athletic arm pump driving from shoulders
    lArmX = -phase * amp * 0.88 - 0.08;
    rArmX = phase * amp * 0.88 - 0.08;
    lElbowX = isSprint ? -1.32 + phase * 0.16 : -1.08 + phase * 0.12;
    rElbowX = isSprint ? -1.32 - phase * 0.16 : -1.08 - phase * 0.12;
    lArmZ = 0.2 + Math.max(0, -phase) * 0.14;
    rArmZ = -0.2 - Math.max(0, phase) * 0.14;
  } else if (pose === 'skill_stepover') {
    // Low, quick step-over feint with alternating leg circles and a balanced upper body.
    const phase = t * 17.5;
    const swing = Math.sin(phase);
    bodyY = rig.baseBodyY - 0.015 + Math.abs(Math.cos(phase)) * 0.025;
    bodyRotX = 0.10;
    bodyRotZ = Math.sin(phase * 0.5) * 0.10;
    torsoRotY = Math.sin(phase * 0.5) * 0.16;
    lLegX = 0.18 + swing * 0.52;
    rLegX = -0.12 - swing * 0.48;
    lKneeX = 0.28 + Math.max(0, swing) * 0.48;
    rKneeX = 0.28 + Math.max(0, -swing) * 0.48;
    lArmX = -0.20 - swing * 0.16;
    rArmX = -0.20 + swing * 0.16;
    lArmZ = 0.36;
    rArmZ = -0.36;
  } else if (pose === 'skill_roulette') {
    // Compact 360-degree roulette: crouch, rotate the torso and sweep the legs around.
    const phase = (t * 8.2) % (Math.PI * 2);
    bodyY = rig.baseBodyY - 0.10;
    bodyRotX = 0.12;
    bodyRotZ = Math.sin(phase) * 0.18;
    torsoRotY = Math.sin(phase) * 0.28;
    lLegX = Math.sin(phase) * 0.72;
    rLegX = -Math.sin(phase + 0.85) * 0.72;
    lKneeX = 0.48 + Math.max(0, Math.cos(phase)) * 0.36;
    rKneeX = 0.48 + Math.max(0, -Math.cos(phase)) * 0.36;
    lArmX = -0.32;
    rArmX = -0.32;
    lArmZ = 0.82;
    rArmZ = -0.82;
    lElbowX = -0.55;
    rElbowX = -0.55;
  } else if (pose === 'skill_ballroll') {
    const phase = t * 10.5;
    bodyY = rig.baseBodyY - 0.025;
    bodyRotZ = Math.sin(phase) * 0.10;
    torsoRotY = Math.sin(phase) * 0.20;
    lLegX = 0.12 + Math.sin(phase) * 0.28;
    rLegX = 0.12 - Math.sin(phase) * 0.28;
    lKneeX = 0.34 + Math.max(0, Math.sin(phase)) * 0.25;
    rKneeX = 0.34 + Math.max(0, -Math.sin(phase)) * 0.25;
    lArmZ = 0.30; rArmZ = -0.30;
  } else if (pose === 'skill_elastico') {
    const phase = t * 14;
    bodyY = rig.baseBodyY - 0.04;
    bodyRotZ = Math.sin(phase) * 0.16;
    torsoRotY = Math.sin(phase) * 0.24;
    rLegX = 0.18 + Math.sin(phase) * 0.62;
    rKneeX = 0.25 + Math.max(0, Math.cos(phase)) * 0.52;
    lLegX = -0.12;
    lArmZ = 0.48; rArmZ = -0.48;
  } else if (pose === 'skill_snakebite') {
    const phase = t * 18;
    bodyY = rig.baseBodyY - 0.055;
    bodyRotZ = Math.sin(phase) * 0.19;
    torsoRotY = Math.sin(phase * 0.7) * 0.32;
    lLegX = 0.18 + Math.sin(phase) * 0.48;
    rLegX = -0.08 - Math.sin(phase + 1.2) * 0.52;
    lKneeX = 0.42 + Math.max(0, Math.sin(phase)) * 0.42;
    rKneeX = 0.38 + Math.max(0, -Math.sin(phase)) * 0.42;
    lArmZ = 0.55; rArmZ = -0.55;
  } else if (pose === 'skill_heelflick') {
    const phase = t * 12;
    bodyY = rig.baseBodyY + Math.abs(Math.sin(phase)) * 0.045;
    bodyRotX = -0.08;
    lLegX = -0.18 + Math.sin(phase) * 0.42;
    rLegX = 0.28 - Math.sin(phase) * 0.50;
    rKneeX = 0.55 + Math.max(0, Math.cos(phase)) * 0.48;
    lArmX = -0.35; rArmX = -0.35;
    lArmZ = 0.42; rArmZ = -0.42;
  } else if (pose === 'skill_dragback') {
    const phase = t * 11;
    bodyY = rig.baseBodyY - 0.07;
    bodyRotX = 0.12;
    torsoRotY = Math.sin(phase) * 0.18;
    lLegX = -0.32 - Math.max(0, Math.sin(phase)) * 0.44;
    rLegX = -0.32 - Math.max(0, -Math.sin(phase)) * 0.44;
    lKneeX = 0.72; rKneeX = 0.72;
    lArmZ = 0.42; rArmZ = -0.42;
  } else if (pose === 'skill_reverseelastico') {
    const phase = t * 15;
    bodyY = rig.baseBodyY - 0.045;
    bodyRotZ = -Math.sin(phase) * 0.17;
    torsoRotY = -Math.sin(phase) * 0.26;
    lLegX = 0.12;
    rLegX = 0.16 - Math.sin(phase) * 0.64;
    rKneeX = 0.28 + Math.max(0, Math.sin(phase)) * 0.56;
    lArmZ = 0.45; rArmZ = -0.45;
  } else if (pose === 'bicycle_kick') {
    const phase = t * 10.5;
    bodyY = rig.baseBodyY - 0.34;
    bodyRotX = -1.05 + Math.sin(phase) * 0.10;
    bodyRotZ = Math.sin(phase * 0.5) * 0.12;
    torsoRotY = Math.sin(phase) * 0.10;
    lLegX = -1.65 + Math.sin(phase) * 0.22;
    rLegX = 1.45 - Math.sin(phase) * 0.22;
    lKneeX = 0.22; rKneeX = 0.18;
    lArmX = -0.72; rArmX = -0.72;
    lArmZ = 0.82; rArmZ = -0.82;
    headX = 0.18;
  } else if (pose === 'header') {
    // Forward-driving aerial header: torso leans into the ball, arms counterbalance.
    const phase = t * 8;
    bodyY = rig.baseBodyY + 0.10 + Math.sin(phase) * 0.035;
    bodyRotX = -0.34;
    bodyRotZ = Math.sin(phase * 0.7) * 0.05;
    headX = -0.38;
    lArmX = -0.55; rArmX = -0.55;
    lArmZ = 0.62; rArmZ = -0.62;
    lLegX = 0.18; rLegX = 0.18;
  } else if (pose === 'kick') {
    // Athletic planted-leg strike with full hip whip & wide balance arm
    bodyY = rig.baseBodyY + 0.01;
    bodyRotX = -0.18;
    bodyRotZ = -0.12;
    torsoRotY = -0.34;
    rLegX = -1.32;
    rKneeX = 0.18;
    lLegX = 0.28;
    lKneeX = 0.34; // Bent plant leg absorbing force
    lArmX = -0.52;
    lArmZ = 0.72; // Wide stabilizer arm
    rArmX = 0.48;
    rArmZ = -0.38;
    lElbowX = -0.45;
    rElbowX = -0.78;
    headX = 0.14;
  } else if (pose === 'tackle') {
    bodyY = rig.baseBodyY * 0.44;
    bodyRotX = -0.88;
    bodyRotZ = -0.14;
    rLegX = 0.92;
    rKneeX = 0.06;
    lLegX = -0.38;
    lKneeX = 1.32; // Tucked trailing leg!
    lArmX = 0.58;
    lArmZ = 0.42;
    rArmX = -0.38;
    lElbowX = -0.4;
    rElbowX = -0.85;
  } else if (pose === 'gk_dive') {
    // Three-beat goalkeeper dive: launch, full extension, then a subtle airborne tuck.
    // The repeating low-amplitude cycle keeps a held dive pose from looking frozen.
    const dir = (options?.diveDir ?? 1) < 0 ? -1 : 1;
    const cycle = (t * 1.65) % (Math.PI * 2);
    const reach = 0.82 + Math.sin(cycle) * 0.12;
    const tuck = Math.max(0, Math.sin(cycle - 0.8));
    bodyY = rig.baseBodyY * (0.70 + tuck * 0.035);
    bodyRotZ = dir * (1.18 + Math.sin(cycle * 0.5) * 0.07);
    bodyRotX = -0.16 - tuck * 0.08;
    torsoRotY = -dir * 0.12;
    // Both hands reach toward the shot; the leading arm extends farther.
    lArmX = -2.48 - (dir > 0 ? 0.22 : 0.02) * reach;
    rArmX = -2.48 - (dir < 0 ? 0.22 : 0.02) * reach;
    lArmZ = 0.28 + dir * 0.16;
    rArmZ = -0.28 + dir * 0.16;
    lElbowX = -0.04 - (dir < 0 ? 0.12 : 0.02);
    rElbowX = -0.04 - (dir > 0 ? 0.12 : 0.02);
    lLegX = 0.18 + tuck * 0.12;
    rLegX = -0.22 - tuck * 0.10;
    lKneeX = 0.46 + tuck * 0.18;
    rKneeX = 0.58 + tuck * 0.16;
  } else if (pose === 'limp') {
    const phase = Math.sin(t * 5.0);
    bodyY = rig.baseBodyY * 0.94 + Math.abs(phase) * 0.03;
    bodyRotX = 0.26;
    bodyRotZ = phase * 0.12;
    lLegX = phase * 0.22;
    rLegX = -0.18;
    lKneeX = 0.25;
    rKneeX = 0.42;
    rArmX = 0.32;
    rElbowX = -1.2;
  } else if (pose === 'ref_card') {
    bodyY = rig.baseBodyY;
    rArmX = -2.9;
    rElbowX = -0.12;
    rArmZ = -0.1;
    lArmX = 0.15;
    lElbowX = -0.5;
    lArmZ = 0.32;
    if (options?.cardType === 'yellow' && rig.yellowCardMesh) {
      rig.yellowCardMesh.visible = true;
    } else if (options?.cardType === 'red' && rig.redCardMesh) {
      rig.redCardMesh.visible = true;
    }
  } else if (pose === 'trophy') {
    const jump = Math.abs(Math.sin(t * 5.4));
    bodyY = rig.baseBodyY + jump * 0.36;
    lArmX = -2.8 + Math.sin(t * 8) * 0.14;
    rArmX = -2.8 - Math.sin(t * 8) * 0.14;
    lElbowX = -0.25;
    rElbowX = -0.25;
    lArmZ = 0.28;
    rArmZ = -0.28;
    lKneeX = jump * 0.55;
    rKneeX = jump * 0.45;
  } else if (pose === 'defeat') {
    bodyY = rig.baseBodyY * 0.95;
    bodyRotX = 0.28;
    headX = 0.45;
    lArmZ = 0.62;
    rArmZ = -0.62;
    lElbowX = -1.1;
    rElbowX = -1.1;
    lKneeX = 0.16;
    rKneeX = 0.16;
  } else if (pose === 'celebrate') {
    const style = options?.celebration || 'knee_slide';
    const ct = options?.celebPhase ?? t;

    if (style === 'crossed_arms') {
      // Mbappé iconic crossed-arms jump & calm swagger pose
      const hop = ct < 0.72 ? Math.abs(Math.sin(ct * 8.5)) * 0.32 : 0.02 + Math.sin(ct * 3) * 0.02;
      bodyY = rig.baseBodyY + hop;
      bodyRotX = -0.07;
      torsoRotY = Math.sin(ct * 2.2) * 0.12;
      lArmX = -1.18;
      lArmZ = -0.56;
      lElbowX = -1.32;
      rArmX = -1.18;
      rArmZ = 0.56;
      rElbowX = -1.32;
      headX = -0.12;
    } else if (style === 'siuuu') {
      // Cristiano Ronaldo jump, 180° spin, wide power landing!
      if (ct < 0.68) {
        const p = ct / 0.68;
        bodyY = rig.baseBodyY + Math.sin(p * Math.PI) * 0.96;
        bodyRotY = p * Math.PI;
        lArmX = -2.35;
        rArmX = -2.35;
        lElbowX = -0.35;
        rElbowX = -0.35;
        lKneeX = 0.62;
        rKneeX = 0.62;
      } else {
        bodyY = rig.baseBodyY * 0.92;
        bodyRotY = Math.PI;
        bodyRotX = 0.09;
        lArmX = 0.24;
        rArmX = 0.24;
        lArmZ = 0.78;
        rArmZ = -0.78;
        lElbowX = -0.25;
        rElbowX = -0.25;
        lLegX = -0.22;
        rLegX = 0.22;
        lKneeX = 0.28;
        rKneeX = 0.28;
      }
    } else if (style === 'open_arms') {
      // Jude Bellingham "Belligol" wide open arms facing the crowd
      bodyY = rig.baseBodyY + 0.02 + Math.sin(ct * 3) * 0.02;
      bodyRotX = -0.13;
      lArmX = -1.48;
      rArmX = -1.48;
      lArmZ = 1.2;
      rArmZ = -1.2;
      lElbowX = -0.06;
      rElbowX = -0.06;
      headX = -0.2;
    } else if (style === 'point_sky') {
      // Lionel Messi signature double skyward pointing reverence
      bodyY = rig.baseBodyY + 0.015 + Math.sin(ct * 2.4) * 0.015;
      bodyRotX = -0.14;
      headX = -0.36;
      lArmX = -2.72;
      rArmX = -2.72;
      lArmZ = 0.24;
      rArmZ = -0.24;
      lElbowX = -0.08;
      rElbowX = -0.08;
      lKneeX = 0.1;
      rKneeX = 0.1;
    } else if (style === 'cold_palmer') {
      // Cole Palmer "Cold" shivering arms rubbing opposite upper arms
      const shiver = Math.sin(ct * 18) * 0.08;
      bodyY = rig.baseBodyY + 0.01;
      bodyRotZ = shiver * 0.6;
      torsoRotY = shiver * 0.8;
      lArmX = -1.08 + shiver;
      rArmX = -1.08 - shiver;
      lArmZ = -0.58;
      rArmZ = 0.58;
      lElbowX = -1.42;
      rElbowX = -1.42;
      headX = 0.08;
      headY = Math.sin(ct * 6) * 0.14;
    } else if (style === 'mask_roar') {
      // Viktor Gyökeres iconic interlocking face-mask celebration
      bodyY = rig.baseBodyY + Math.abs(Math.sin(ct * 5)) * 0.06;
      bodyRotX = -0.08;
      lArmX = -1.95;
      rArmX = -1.95;
      lArmZ = -0.28;
      rArmZ = 0.28;
      lElbowX = -1.48;
      rElbowX = -1.48;
      headX = -0.1;
      headY = Math.sin(ct * 2.8) * 0.22;
    } else if (style === 'dybala_mask') {
      // Dybala-inspired mask gesture: hands form a theatrical mask over the lower face.
      const pulse = Math.sin(ct * 5.5) * 0.035;
      bodyY = rig.baseBodyY + 0.015 + Math.abs(Math.sin(ct * 3.2)) * 0.025;
      bodyRotX = -0.08;
      torsoRotY = Math.sin(ct * 1.8) * 0.08;
      lArmX = -1.72 + pulse;
      rArmX = -1.72 - pulse;
      lArmZ = -0.2;
      rArmZ = 0.2;
      lElbowX = -1.42;
      rElbowX = -1.42;
      headX = -0.08;
    } else if (style === 'camera_snap') {
      // Heung-min Son iconic camera frame shutter celebration
      const snap = Math.sin(ct * 8) > 0.7 ? 0.12 : 0;
      bodyY = rig.baseBodyY + 0.015;
      torsoRotY = Math.sin(ct * 2.5) * 0.14;
      lArmX = -1.62;
      rArmX = -1.62 - snap;
      lArmZ = -0.26;
      rArmZ = 0.26;
      lElbowX = -1.25;
      rElbowX = -1.32;
      headX = 0.04;
      headY = Math.sin(ct * 2.5) * 0.18;
    } else if (style === 'hotline_dance') {
      // Antoine Griezmann lively Hotline Bling bounce dance
      const beat = Math.sin(ct * 9.5);
      bodyY = rig.baseBodyY - 0.03 + Math.abs(beat) * 0.12;
      bodyRotZ = beat * 0.14;
      torsoRotY = beat * 0.34;
      rArmX = -1.92;
      rArmZ = -0.22;
      rElbowX = -1.38;
      lArmX = -0.45 + beat * 0.45;
      lArmZ = 0.65;
      lElbowX = -1.05;
      lLegX = beat * 0.3;
      rLegX = -beat * 0.3;
      lKneeX = 0.35;
      rKneeX = 0.35;
    } else if (style === 'salute') {
      // Crisp soldier salute & proud chest-out pose (Kane / Lewandowski / Saka / Valverde)
      bodyY = rig.baseBodyY + 0.01;
      bodyRotX = -0.09;
      rArmX = -2.18;
      rArmZ = 0.22;
      rElbowX = -1.52;
      lArmX = 0.12;
      lArmZ = 0.32;
      lElbowX = -0.45;
      headX = -0.14;
    } else if (style === 'samba') {
      // Neymar / Vinícius Jr. lively hip & shoulder samba dance
      const beat = Math.sin(ct * 10);
      bodyY = rig.baseBodyY - 0.02 + Math.abs(beat) * 0.09;
      bodyRotZ = beat * 0.2;
      torsoRotY = Math.sin(ct * 5) * 0.42;
      lArmX = -1.08 + beat * 0.45;
      rArmX = -1.08 - beat * 0.45;
      lElbowX = -1.12;
      rElbowX = -1.12;
      lArmZ = 0.44;
      rArmZ = -0.44;
      lLegX = beat * 0.38;
      rLegX = -beat * 0.38;
      lKneeX = 0.34;
      rKneeX = 0.34;
    } else if (style === 'zen') {
      // Erling Haaland authentic cross-legged meditation sit
      bodyY = 0.32;
      lLegX = -1.45;
      rLegX = -1.45;
      lKneeX = 1.65;
      rKneeX = 1.65;
      lArmX = -0.78;
      rArmX = -0.78;
      lElbowX = -0.72;
      rElbowX = -0.72;
      lArmZ = 0.52;
      rArmZ = -0.52;
    } else if (style === 'bow_slide') {
      // Mohamed Salah knee slide + arms skyward
      bodyY = rig.baseBodyY * 0.58;
      bodyRotX = -0.2;
      lArmX = -2.55;
      rArmX = -2.55;
      lElbowX = -0.25;
      rElbowX = -0.25;
      lArmZ = 0.4;
      rArmZ = -0.4;
      lLegX = -0.15;
      rLegX = -0.15;
      lKneeX = 1.75;
      rKneeX = 1.75;
    } else if (style === 'crown_304') {
      // Lamine Yamal swagger crown celebration
      bodyY = rig.baseBodyY + Math.abs(Math.sin(ct * 6)) * 0.12;
      torsoRotY = Math.sin(ct * 3) * 0.3;
      lArmX = -2.28;
      rArmX = -2.28;
      lElbowX = -0.88;
      rElbowX = -0.88;
      lArmZ = 0.28;
      rArmZ = -0.28;
      headY = Math.sin(ct * 4) * 0.2;
    } else if (style === 'ear_cup') {
      // One hand cupped to the ear, inviting the crowd to get louder.
      bodyY = rig.baseBodyY + 0.02 + Math.abs(Math.sin(ct * 4)) * 0.025;
      bodyRotY = Math.sin(ct * 1.6) * 0.08;
      lArmX = -0.22; lArmZ = 0.18; lElbowX = -0.55;
      rArmX = -2.05; rArmZ = -0.52; rElbowX = -1.2;
      headX = -0.12; headY = Math.sin(ct * 2) * 0.08;
    } else if (style === 'finger_lips') {
      // Calm, one-finger-to-lips celebration pose.
      bodyY = rig.baseBodyY + 0.015;
      bodyRotX = -0.06;
      rArmX = -1.75; rArmZ = -0.12; rElbowX = -1.35;
      lArmX = 0.12; lArmZ = 0.34; lElbowX = -0.35;
      headX = -0.18;
    } else if (style === 'heart_hands') {
      // Both hands meet in front of the chest to form a heart silhouette.
      const pulse = Math.sin(ct * 4) * 0.035;
      bodyY = rig.baseBodyY + 0.02 + Math.abs(Math.sin(ct * 3)) * 0.025;
      lArmX = -1.25 + pulse; rArmX = -1.25 - pulse;
      lArmZ = -0.28; rArmZ = 0.28;
      lElbowX = -1.18; rElbowX = -1.18;
      torsoRotY = Math.sin(ct * 1.8) * 0.06;
    } else if (style === 'phone_call') {
      // Hand beside the head in a playful phone-call gesture.
      bodyY = rig.baseBodyY + 0.015;
      rArmX = -1.9; rArmZ = -0.45; rElbowX = -1.15;
      lArmX = 0.08; lArmZ = 0.3; lElbowX = -0.35;
      headY = Math.sin(ct * 2.4) * 0.1;
      torsoRotY = Math.sin(ct * 2) * 0.08;
    } else if (style === 'shrug') {
      // Both shoulders lift in a relaxed, playful shrug.
      const bounce = Math.sin(ct * 5) * 0.07;
      bodyY = rig.baseBodyY + 0.025 + Math.abs(bounce) * 0.2;
      bodyRotZ = Math.sin(ct * 2.5) * 0.035;
      lArmX = -0.9 + bounce; rArmX = -0.9 - bounce;
      lArmZ = 0.9; rArmZ = -0.9;
      lElbowX = -0.72; rElbowX = -0.72;
      headY = Math.sin(ct * 2.2) * 0.12;
    } else if (style === 'arms_wide') {
      // Broad arms-wide run-up pose for a dramatic crowd-facing finish.
      bodyY = rig.baseBodyY + 0.025 + Math.abs(Math.sin(ct * 3.5)) * 0.035;
      bodyRotX = -0.1;
      lArmX = -1.35; rArmX = -1.35;
      lArmZ = 1.35; rArmZ = -1.35;
      lElbowX = -0.12; rElbowX = -0.12;
      torsoRotY = Math.sin(ct * 1.7) * 0.1;
    } else {
      // Classic knee slide & fist pump
      bodyY = rig.baseBodyY * 0.62;
      bodyRotX = -0.16;
      rArmX = -2.35 + Math.sin(ct * 12) * 0.22;
      rElbowX = -0.75;
      lArmX = 0.35;
      lElbowX = -0.85;
      lArmZ = 0.4;
      lLegX = -0.15;
      rLegX = -0.15;
      lKneeX = 1.65;
      rKneeX = 1.65;
    }
  }

  rig.body.position.y = lerp(rig.body.position.y, bodyY);
  rig.body.rotation.x = lerp(rig.body.rotation.x, bodyRotX);
  rig.body.rotation.y = lerp(rig.body.rotation.y, bodyRotY);
  rig.body.rotation.z = lerp(rig.body.rotation.z, bodyRotZ);
  rig.torsoGroup.rotation.y = lerp(rig.torsoGroup.rotation.y, torsoRotY);
  rig.leftArm.rotation.x = lerp(rig.leftArm.rotation.x, lArmX);
  rig.leftArm.rotation.z = lerp(rig.leftArm.rotation.z, lArmZ);
  rig.leftElbow.rotation.x = lerp(rig.leftElbow.rotation.x, lElbowX);
  rig.rightArm.rotation.x = lerp(rig.rightArm.rotation.x, rArmX);
  rig.rightArm.rotation.z = lerp(rig.rightArm.rotation.z, rArmZ);
  rig.rightElbow.rotation.x = lerp(rig.rightElbow.rotation.x, rElbowX);
  rig.leftLeg.rotation.x = lerp(rig.leftLeg.rotation.x, lLegX);
  rig.leftKnee.rotation.x = lerp(rig.leftKnee.rotation.x, lKneeX);
  rig.rightLeg.rotation.x = lerp(rig.rightLeg.rotation.x, rLegX);
  rig.rightKnee.rotation.x = lerp(rig.rightKnee.rotation.x, rKneeX);
  rig.head.rotation.x = lerp(rig.head.rotation.x, headX);
  rig.head.rotation.y = lerp(rig.head.rotation.y, headY);
}
