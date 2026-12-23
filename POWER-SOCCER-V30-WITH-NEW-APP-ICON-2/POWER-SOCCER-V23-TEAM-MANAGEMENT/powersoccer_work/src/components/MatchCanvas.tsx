import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  Club,
  Difficulty,
  FormationId,
  LeagueId,
  MatchSummary,
  NationalCupId,
  Player,
  Stadium,
} from '../game/types';
import { ensureFullEleven, getClubFormation } from '../game/data';
import { soundEngine } from '../game/audio';
import { animatePlayerRig, createPlayerRig, PlayerRig, RigPose } from '../game/playerRig';
import {
  buildStadium,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  PITCH_HALF_X,
  PITCH_HALF_Z,
} from '../game/stadiumBuilder';
import {
  createBallBumpTexture,
  createBallRoughnessTexture,
  createContactShadowTexture,
  createRenderer,
  createSoccerBallTexture,
  createSoftParticleTexture,
  detectSoftwareGl,
} from '../game/threeUtils';
import { ClubCrest } from './ClubCrest';
import { AlertTriangle, Film, Pause, Play, RotateCcw, SkipForward, Trophy, Video, Volume2, VolumeX } from 'lucide-react';

interface MatchCanvasProps {
  mode: 'career' | 'quick_match' | 'league' | 'nations' | 'training_drill';
  leagueId?: LeagueId;
  cupId?: NationalCupId;
  homeClub: Club;
  awayClub: Club;
  stadium: Stadium;
  stadiumUpgrades?: { capacityLevel: number; pitchLevel: number; lightsLevel: number };
  difficulty: Difficulty;
  halfMinutes: number;
  cameraMode: CameraMode;
  showTouchControls: 'auto' | 'on' | 'off';
  isCupFinal?: boolean;
  trophyName?: string;
  trainingFocus?: 'penalty' | 'free-kick' | 'corner';
  muted: boolean;
  onToggleMute: () => void;
  onFinish: (summary: MatchSummary) => void;
  onDrillReward?: (coins: number, goals: number) => void;
  onExit: () => void;
}

interface SimPlayer {
  id: string;
  data: Player;
  team: 'home' | 'away';
  isGk: boolean;
  rig: PlayerRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  homeX: number;
  homeZ: number;
  kickTimer: number;
  bicycleTimer: number;
  headerTimer: number;
  tackleTimer: number;
  diveTimer: number;
  diveDir: number;
  yellowCards: number;
  sentOff: boolean;
  injured: boolean;
  stamina: number;
}

interface RadarPlayerDot {
  x: number;
  z: number;
  team: 'home' | 'away';
  active: boolean;
  isGk: boolean;
  sentOff: boolean;
}

interface MatchStats {
  homeShots: number;
  awayShots: number;
  homePossSec: number;
  awayPossSec: number;
  fouls: number;
  offsides: number;
  corners: number;
  penalties: number;
  throwIns: number;
  yellows: number;
  reds: number;
}

type MatchPhase =
  | 'walkout'
  | 'play'
  | 'goal_celebrate'
  | 'ref_card'
  | 'replay'
  | 'set_piece_pause'
  | 'penalty'
  | 'halftime'
  | 'fulltime';

export type HighlightKind = 'goal' | 'shot' | 'foul';

interface HighlightMeta {
  id: number;
  kind: HighlightKind;
  title: string;
  subtitle: string;
  half: 1 | 2;
  clockMMSS: string;
}

interface ReplayFrame {
  ballX: number;
  ballY: number;
  ballZ: number;
  refX: number;
  refZ: number;
  refFacing: number;
  refArmUp: boolean;
  players: {
    x: number;
    z: number;
    facing: number;
    pose: RigPose;
    speedFactor: number;
    diveDir: number;
    visible: boolean;
  }[];
}

interface ReplayClip extends HighlightMeta {
  focusX: number;
  focusZ: number;
  frames: ReplayFrame[];
}

interface ActiveReplayMeta {
  title: string;
  subtitle: string;
  kind: HighlightKind;
  mode: 'instant' | 'ht_highlights' | 'ft_highlights';
  clipIndex: number;
  clipTotal: number;
  speedLabel: string;
}

interface HudSnapshot {
  phase: MatchPhase;
  homeScore: number;
  awayScore: number;
  clockMMSS: string;
  half: 1 | 2;
  shotPower: number;
  activePlayerName: string;
  activePlayerStamina: number;
  activeScreen: { x: number; y: number; visible: boolean };
  refScreen: { x: number; y: number; visible: boolean };
  radarPlayers: RadarPlayerDot[];
  radarBall: { x: number; z: number };
  homeFormation: FormationId;
  penaltyTeam: 'home' | 'away' | null;
  banner: { title: string; subtitle: string; tone: 'gold' | 'red' | 'yellow' | 'emerald' } | null;
  paused: boolean;
  stats: MatchStats;
  highlights: HighlightMeta[];
  replayMeta: ActiveReplayMeta | null;
  summary: MatchSummary | null;
  drillShotsLeft: number;
  drillHits: number;
}

const CELEBRATION_LABELS: Record<string, string> = {
  crossed_arms: 'Signature Crossed Arms',
  siuuu: 'SIUUU Leap!',
  open_arms: 'Belligol Open Arms',
  samba: 'Samba Dance!',
  zen: 'Zen Meditation',
  bow_slide: 'Skyward Bow Slide',
  crown_304: 'Crown 304!',
  point_sky: 'Skyward Dedication',
  cold_palmer: 'Cold Celebration',
  mask_roar: 'Mask Celebration',
  dybala_mask: 'Dybala Mask',
  ear_cup: 'Hear the Crowd',
  finger_lips: 'Shush Celebration',
  heart_hands: 'Heart Hands',
  phone_call: 'Phone Call',
  shrug: 'The Shrug',
  arms_wide: 'Arms Wide',
  camera_snap: 'Camera Snap',
  hotline_dance: 'Hotline Dance!',
  salute: 'Captain Salute',
  knee_slide: 'Knee Slide',
};

/** Best-effort real-world footedness for well-known players; unknown players default to their data field or right. */
function preferredFootFor(player: Player): 'left' | 'right' | 'both' {
  if (player.preferredFoot) return player.preferredFoot;
  const n = `${player.name} ${player.shortName}`.toLowerCase();
  const leftFooted = ['lionel messi', 'messi', 'mohamed salah', 'salah', 'antoine griezmann', 'griezmann', 'erling haaland', 'haaland', 'ángel di maría', 'angel di maria', 'rafael leão', 'rafael leao', 'bukayo saka', 'saka', 'james rodríguez', 'james rodriguez'];
  const bothFooted = ['ousmane dembélé', 'ousmane dembele', 'dembélé', 'dembélé'];
  if (bothFooted.some((name) => n.includes(name))) return 'both';
  if (leftFooted.some((name) => n.includes(name))) return 'left';
  return 'right';
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function isTwoStrikerFormation(formation: FormationId): boolean {
  return formation === '4-4-2' || formation === '3-5-2' || formation === '4-1-2-1-2';
}

function formationCoords(team: 'home' | 'away', formation: FormationId): [number, number][] {
  const s = team === 'home' ? -1 : 1;
  switch (formation) {
    case '4-4-2':
      return [
        [s * 29.5, 0],
        [s * 18.5, 0],
        [s * 10.5, -9.5],
        [s * 10.5, 9.5],
        [s * 3.2, -4.5],
        [s * 3.2, 4.5],
      ];
    case '3-5-2':
      return [
        [s * 29.5, 0],
        [s * 19.0, 0],
        [s * 9.0, -11.0],
        [s * 9.0, 11.0],
        [s * 3.0, -4.2],
        [s * 3.0, 4.2],
      ];
    case '4-1-2-1-2':
      return [
        [s * 29.5, 0],
        [s * 18.5, 0],
        [s * 12.0, -5.5],
        [s * 7.2, 0],
        [s * 3.0, -4.5],
        [s * 3.0, 4.5],
      ];
    case '4-2-3-1':
      return [
        [s * 29.5, 0],
        [s * 18.5, -6.5],
        [s * 18.5, 6.5],
        [s * 11.5, 0],
        [s * 6.5, -7.5],
        [s * 2.4, 0],
      ];
    case '3-4-2-1':
      return [
        [s * 29.5, 0],
        [s * 19.5, -6.8],
        [s * 19.5, 6.8],
        [s * 9.5, -9.5],
        [s * 6.2, 7.5],
        [s * 2.4, 0],
      ];
    case '4-3-3 Holding':
      return [
        [s * 29.5, 0],
        [s * 19.0, -7.8],
        [s * 19.0, 7.8],
        [s * 12.0, 0],
        [s * 7.0, -7.2],
        [s * 2.2, 0],
      ];
    default:
      return [
        [s * 29.5, 0],
        [s * 18.0, -7.5],
        [s * 18.0, 7.5],
        [s * 8.5, -8.0],
        [s * 8.5, 8.0],
        [s * 2.2, 0],
      ];
  }
}

function getFormationRoles(formation: FormationId): ('GK' | 'DEF' | 'MID' | 'FWD')[] {
  return isTwoStrikerFormation(formation)
    ? ['GK', 'DEF', 'MID', 'MID', 'FWD', 'FWD']
    : ['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD'];
}

function formatClock(clockSec: number, totalHalfSec: number, half: 1 | 2): string {
  const halfElapsed = half === 1 ? clockSec : Math.max(0, clockSec - totalHalfSec);
  const footballSeconds = Math.min(45 * 60, Math.floor((halfElapsed / totalHalfSec) * 45 * 60));
  const baseMin = (half === 1 ? 0 : 45) + Math.floor(footballSeconds / 60);
  const sec = footballSeconds % 60;
  return `${String(baseMin).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const MatchCanvas: React.FC<MatchCanvasProps> = ({
  mode,
  leagueId,
  cupId,
  homeClub,
  awayClub,
  stadium,
  stadiumUpgrades,
  difficulty,
  halfMinutes,
  cameraMode,
  showTouchControls,
  isCupFinal = false,
  trophyName,
  trainingFocus,
  muted,
  onToggleMute,
  onFinish,
  onDrillReward,
  onExit,
}) => {
  const isDrill = mode === 'training_drill';
  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const [liveCamMode, setLiveCamMode] = useState<CameraMode>(cameraMode);
  const cameraModeRef = useRef(liveCamMode);
  cameraModeRef.current = liveCamMode;

  useEffect(() => {
    setLiveCamMode(cameraMode);
  }, [cameraMode]);

  const cycleCamera = () => {
    soundEngine.playClick();
    setLiveCamMode((prev) =>
      prev === 'broadcast' ? 'dynamic' : prev === 'dynamic' ? 'end_to_end' : 'broadcast'
    );
  };

  // Imperative actions callable from React buttons (Skip Walkout, Start 2nd Half, Replays & Highlights)
  const actionsBridgeRef = useRef<{
    skipWalkout: () => void;
    startSecondHalf: () => void;
    skipReplay: () => void;
    nextHighlightClip: () => void;
    startHighlights: (scope: 'ht' | 'ft', startClipId?: number) => void;
  }>({
    skipWalkout: () => {},
    startSecondHalf: () => {},
    skipReplay: () => {},
    nextHighlightClip: () => {},
    startHighlights: () => {},
  });

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLostUi, setContextLostUi] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const joystickPointerRef = useRef<number | null>(null);
  const lastSkillTapRef = useRef(0);
  const skillMovePendingRef = useRef(false);
  type SkillMove = 'stepover' | 'roulette' | 'ballroll' | 'elastico' | 'snakebite' | 'heelflick' | 'dragback' | 'reverseelastico';
  const skillMoveRef = useRef<{ kind: SkillMove; remaining: number; elapsed: number }>({ kind: 'stepover', remaining: 0, elapsed: 0 });
  const skillSequenceRef = useRef<SkillMove[]>(['stepover', 'roulette', 'ballroll', 'elastico', 'snakebite', 'heelflick', 'dragback', 'reverseelastico']);
  const nextSkillIndexRef = useRef(0);
  type ShotTechnique = 'power' | 'finesse' | 'trivela' | 'knuckle';
  const shotTechniqueRef = useRef<ShotTechnique>('power');
  const [shotTechniqueLabel, setShotTechniqueLabel] = useState('POWER');
  const shotTechniqueLabels: Record<ShotTechnique, string> = { power: 'POWER', finesse: 'FINESSE', trivela: 'TRIVELA', knuckle: 'KNUCKLE' };
  const shotCurveRef = useRef({ strength: 0, elapsed: 0, duration: 0 });
  const touchActionsRef = useRef({
    sprint: false,
    shootHeld: false,
    shootJustReleased: false,
    passJustPressed: false,
    lobJustPressed: false,
    tackleJustPressed: false,
  });

  const homeFormation = getClubFormation(homeClub);
  const awayFormation = getClubFormation(awayClub);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: isDrill ? 'play' : 'walkout',
    homeScore: 0,
    awayScore: 0,
    clockMMSS: '00:00',
    half: 1,
    shotPower: 0,
    activePlayerName:
      homeClub.players.find((p) => p.position === 'FWD')?.shortName ||
      homeClub.players[homeClub.players.length - 1]?.shortName ||
      'ST',
    activePlayerStamina: 100,
    activeScreen: { x: 50, y: 50, visible: false },
    refScreen: { x: 50, y: 50, visible: false },
    radarPlayers: [],
    radarBall: { x: 0, z: 0 },
    homeFormation,
    penaltyTeam: null,
    banner: null,
    paused: false,
    stats: {
      homeShots: 0,
      awayShots: 0,
      homePossSec: 0,
      awayPossSec: 0,
      fouls: 0,
      offsides: 0,
      corners: 0,
      penalties: 0,
      throwIns: 0,
      yellows: 0,
      reds: 0,
    },
    highlights: [],
    replayMeta: null,
    summary: null,
    drillShotsLeft: 10,
    drillHits: 0,
  });

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    soundEngine.playClick();
    setHud((prev) => ({ ...prev, paused: pausedRef.current }));
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = createRenderer(container);
    } catch {
      setWebglError('3D graphics could not start on this device. Try refreshing or closing other tabs.');
      return;
    }
    const maxAniso = Math.min(8, Math.max(1, renderer.capabilities.getMaxAnisotropy() || 1));
    const scene = new THREE.Scene();

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setContextLostUi(true);
    };
    const onContextRestored = () => {
      contextLost = false;
      setContextLostUi(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    let envTex: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();
    } catch {
      // Continue with direct stadium floodlights if PMREM is unavailable
    }

    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      320
    );

    let builtStadium: ReturnType<typeof buildStadium>;
    let shadowTex: THREE.CanvasTexture;
    try {
      builtStadium = buildStadium(scene, stadium, maxAniso, stadiumUpgrades);
      shadowTex = createContactShadowTexture();
    } catch (err) {
      console.error('Match stadium init failed:', err);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      envTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      setWebglError('3D stadium could not initialize on this device. Please refresh or return to the menu.');
      return;
    }

    const simPlayers: SimPlayer[] = [];
    let refRig: PlayerRig;
    const matchDisposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];
    let ballMesh: THREE.Mesh;
    let ballShadow: THREE.Mesh;
    let pGeo: THREE.BufferGeometry;
    let pPos: Float32Array;
    let pCol: Float32Array;
    const pVel: THREE.Vector3[] = [];
    let pLife: Float32Array;
    const MAX_P = 180;
    let pCursor = 0;
    let spawnBurst: (x: number, y: number, z: number, count: number, colorHex: number, spread?: number) => void;
    const targetMeshes: THREE.Mesh[] = [];

    try {
      // Authentic match football mesh (realistic scale relative to broadcast players)
      const ballTex = createSoccerBallTexture(maxAniso);
      const ballRoughTex = createBallRoughnessTexture(maxAniso);
      const ballBumpTex = createBallBumpTexture(maxAniso);
      const ballGeo = new THREE.SphereGeometry(0.335, 72, 56);
      const ballMat = new THREE.MeshPhysicalMaterial({
        map: ballTex,
        roughnessMap: ballRoughTex,
        bumpMap: ballBumpTex,
        bumpScale: 0.012,
        roughness: 0.48,
        metalness: 0.0,
        clearcoat: 0.62,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.1,
      });
      ballMesh = new THREE.Mesh(ballGeo, ballMat);
      ballMesh.castShadow = true;
      scene.add(ballMesh);

      const bShadGeo = new THREE.PlaneGeometry(1.02, 1.02);
      const bShadMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 });
      ballShadow = new THREE.Mesh(bShadGeo, bShadMat);
      ballShadow.rotation.x = -Math.PI / 2;
      ballShadow.position.y = 0.03;
      scene.add(ballShadow);

      matchDisposables.push(
        ballTex,
        ballRoughTex,
        ballBumpTex,
        ballGeo,
        ballMat,
        bShadGeo,
        bShadMat
      );

      // Pooled soft bokeh confetti / turf-dew particles
      pPos = new Float32Array(MAX_P * 3);
      pCol = new Float32Array(MAX_P * 3);
      pLife = new Float32Array(MAX_P);
      for (let i = 0; i < MAX_P; i++) {
        pPos[i * 3 + 1] = -99;
        pCol[i * 3] = 1;
        pCol[i * 3 + 1] = 0.55;
        pCol[i * 3 + 2] = 0.1;
        pVel.push(new THREE.Vector3());
      }
      pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
      const particleSpriteTex = createSoftParticleTexture();
      const pMat = new THREE.PointsMaterial({
        map: particleSpriteTex,
        size: 0.92,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const particleSys = new THREE.Points(pGeo, pMat);
      particleSys.frustumCulled = false;
      scene.add(particleSys);
      matchDisposables.push(particleSpriteTex, pGeo, pMat);

      spawnBurst = (x: number, y: number, z: number, count: number, colorHex: number, spread = 4.5) => {
        const c = new THREE.Color(colorHex);
        for (let i = 0; i < count; i++) {
          const idx = pCursor % MAX_P;
          pCursor++;
          pPos[idx * 3] = x + (Math.random() - 0.5) * 0.4;
          pPos[idx * 3 + 1] = y + (Math.random() - 0.5) * 0.4;
          pPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
          pCol[idx * 3] = c.r;
          pCol[idx * 3 + 1] = c.g;
          pCol[idx * 3 + 2] = c.b;
          pVel[idx].set(
            (Math.random() - 0.5) * spread * 2,
            1.5 + Math.random() * spread,
            (Math.random() - 0.5) * spread * 2
          );
          pLife[idx] = 0.55 + Math.random() * 0.7;
        }
      };

      // Build squads using ensureFullEleven so positions always have true GK/DEF/MID/FWD stars
      const pickSix = (club: Club, formation: FormationId): Player[] => {
        const fullPool = ensureFullEleven(club);
        const available = fullPool.filter((p) => p.suspendedMatches === 0);
        const source = available.length >= 6 ? available : fullPool;
        const roles = getFormationRoles(formation);
        const used = new Set<string>();
        const chosen: Player[] = [];

        const byPos = (pos: 'GK' | 'DEF' | 'MID' | 'FWD') =>
          source
            .filter((p) => p.position === pos && !used.has(p.id))
            .sort((a, b) => b.ovr - a.ovr);

        roles.forEach((role) => {
          let pick = byPos(role)[0];
          if (!pick) {
            pick = source
              .filter((p) => !used.has(p.id) && (role === 'GK' || p.position !== 'GK'))
              .sort((a, b) => b.ovr - a.ovr)[0];
          }
          if (!pick) pick = source.find((p) => !used.has(p.id)) || source[0];
          used.add(pick.id);
          chosen.push(pick);
        });
        return chosen;
      };

      const homeCoords = formationCoords('home', homeFormation);
      const awayCoords = formationCoords('away', awayFormation);

      const makeSimPlayer = (
        id: string,
        pl: Player,
        club: Club,
        team: 'home' | 'away',
        isGk: boolean,
        hx: number,
        hz: number
      ): SimPlayer => {
        const rig = createPlayerRig(pl, club, shadowTex, maxAniso, { isHome: team === 'home', isGk });
        scene.add(rig.root);
        return {
          id,
          data: pl,
          team,
          isGk,
          rig,
          x: hx,
          z: hz,
          vx: 0,
          vz: 0,
          facing: team === 'home' ? Math.PI / 2 : -Math.PI / 2,
          homeX: hx,
          homeZ: hz,
          kickTimer: 0,
          bicycleTimer: 0,
          headerTimer: 0,
          tackleTimer: 0,
          diveTimer: 0,
          diveDir: 1,
          yellowCards: 0,
          sentOff: false,
          injured: false,
          stamina: 100,
        };
      };

      if (isDrill) {
        const homePool = ensureFullEleven(homeClub);
        const awayPool = ensureFullEleven(awayClub);
        const strikerData =
          homePool.filter((p) => p.position === 'FWD').sort((a, b) => b.ovr - a.ovr)[0] ||
          homePool[homePool.length - 1];
        simPlayers.push(makeSimPlayer('home_0', strikerData, homeClub, 'home', false, 11, 0));
        simPlayers[0].rig.selectionRing.visible = true;

        const gkData = awayPool.find((p) => p.position === 'GK') || awayPool[0];
        simPlayers.push(makeSimPlayer('away_0', gkData, awayClub, 'away', true, 30, 0));
      } else {
        pickSix(homeClub, homeFormation).forEach((pl, i) => {
          simPlayers.push(makeSimPlayer(`home_${i}`, pl, homeClub, 'home', i === 0, homeCoords[i][0], homeCoords[i][1]));
        });
        pickSix(awayClub, awayFormation).forEach((pl, i) => {
          simPlayers.push(makeSimPlayer(`away_${i}`, pl, awayClub, 'away', i === 0, awayCoords[i][0], awayCoords[i][1]));
        });
      }

      // Dedicated high-visibility Referee on the pitch!
      refRig = createPlayerRig(null, null, shadowTex, maxAniso, { isReferee: true });
      scene.add(refRig.root);
      refRig.root.position.set(0, 0, 4.2);

      // Training bullseye targets
      if (isDrill) {
        const targetGeo = new THREE.TorusGeometry(0.75, 0.12, 10, 24);
        const targetMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        matchDisposables.push(targetGeo, targetMat);
        [
          [PITCH_HALF_X - 0.15, 2.25, -3.2],
          [PITCH_HALF_X - 0.15, 2.25, 3.2],
          [PITCH_HALF_X - 0.15, 0.9, 0],
        ].forEach(([tx, ty, tz]) => {
          const ring = new THREE.Mesh(targetGeo, targetMat);
          ring.rotation.y = Math.PI / 2;
          ring.position.set(tx, ty, tz);
          scene.add(ring);
          targetMeshes.push(ring);
        });
      }
    } catch (err) {
      console.error('Match assets init failed:', err);
      simPlayers.forEach((sp) => sp.rig.dispose());
      builtStadium.dispose();
      shadowTex.dispose();
      envTex?.dispose();
      matchDisposables.forEach((d) => d.dispose());
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      setWebglError('Match graphics could not finish loading on this device. Please try again or return to the menu.');
      return;
    }

    let refX = 0;
    let refZ = 4.2;
    let refSignalTimer = 0;

    // Simulation state
    let ballX = isDrill ? 13 : 0;
    let ballY = 0.32;
    let ballZ = 0;
    let ballVX = 0;
    let ballVY = 0;
    let ballVZ = 0;
    let ballOwner: SimPlayer | null = null;
    let lastTouchTeam: 'home' | 'away' = 'home';
    let lastPassInfo: {
      team: 'home' | 'away';
      passerId: string;
      offsideCheckPlayers: Set<string>;
      lineX: number;
      time: number;
    } | null = null;
    let kickCooldown = 0;
    let netRippleL = 0;
    let netRippleR = 0;
    let cameraShake = 0;
    let hitstopTimer = 0;
    let excitement = isDrill ? 0.15 : 0.95;

    let homeScore = 0;
    let awayScore = 0;
    let matchClockSec = 0;
    const totalHalfSec = Math.max(45, halfMinutes * 60);
    const totalMatchSec = totalHalfSec * 2;
    let half: 1 | 2 = 1;
    let controlledPlayer: SimPlayer = isDrill ? simPlayers[0] : (simPlayers[5] || simPlayers[0]);
    let shotCharge = 0;
    let isChargingShot = false;

    const stats: MatchStats = {
      homeShots: 0,
      awayShots: 0,
      homePossSec: 0,
      awayPossSec: 0,
      fouls: 0,
      offsides: 0,
      corners: 0,
      penalties: 0,
      throwIns: 0,
      yellows: 0,
      reds: 0,
    };

    let matchPhase: MatchPhase = isDrill ? 'play' : 'walkout';
    let phaseTimer = isDrill ? 0 : 4.8;
    let walkoutTime = 0;
    let celebratingScorer: SimPlayer | null = null;
    let cardTarget: SimPlayer | null = null;
    let activeCardType: 'yellow' | 'red' | null = null;
    let penaltyTeam: 'home' | 'away' | null = null;
    let penaltyTimer = 0;
    let banner: HudSnapshot['banner'] = null;
    let bannerTimer = 0;
    let drillShotsLeft = 10;
    let drillHits = 0;
    let drillResetTimer = 0;
    let matchFinishedReported = false;
    let lastFinalSummary: MatchSummary | null = null;

    // Lightweight ring-buffer Instant Replay & Match Highlights recorder (zero leak, capped at 12 clips)
    const MAX_RING_FRAMES = 140; // ~4.5s at 30fps
    const MAX_HIGHLIGHT_CLIPS = 12;
    const ringBuffer: ReplayFrame[] = [];
    const replayClips: ReplayClip[] = [];
    let nextClipId = 1;
    let recordTimer = 0;
    let shotReplayCooldown = 0;
    let lastShotOnTargetMeta: { shooterName: string; team: 'home' | 'away'; time: number } | null = null;
    let pendingInstantClip: ReplayClip | null = null;
    let activeReplayQueue: ReplayClip[] = [];
    let activeReplayIdx = 0;
    let activeReplayMode: ActiveReplayMeta['mode'] = 'instant';
    let replayCursor = 0;
    let replayCameraAngle = 0;
    let replayAfterAction: 'resume_play' | 'kickoff' | 'halftime' | 'fulltime' = 'resume_play';
    let savedLiveState: {
      ballX: number;
      ballY: number;
      ballZ: number;
      ballVX: number;
      ballVY: number;
      ballVZ: number;
      ballOwner: SimPlayer | null;
      refX: number;
      refZ: number;
      players: { x: number; z: number; vx: number; vz: number; facing: number; visible: boolean }[];
    } | null = null;

    const scorers: MatchSummary['scorers'] = [];
    const yellowCardsLog: MatchSummary['yellowCards'] = [];
    const redCardsLog: MatchSummary['redCards'] = [];
    const injuriesLog: MatchSummary['injuries'] = [];

    const diffScale =
      difficulty === 'easy'
        ? 0.72
        : difficulty === 'normal'
          ? 0.9
          : difficulty === 'hard'
            ? 1.08
            : 1.24;

    // Play stadium welcome crowd roar during walkout (non-blocking)
    try {
      if (!isDrill) {
        soundEngine.playCrowdRoar(3.6, 0.24);
      } else {
        soundEngine.playWhistle('short');
      }
    } catch {
      // Ignore audio failures so match controls and loop always start
    }

    const heldKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Escape' || code === 'KeyP') {
        togglePause();
        return;
      }
      if (code === 'Space' || code === 'KeyJ') {
        isChargingShot = true;
      }
      if (code === 'KeyE' || code === 'KeyX') {
        touchActionsRef.current.passJustPressed = true;
      }
      if (code === 'KeyQ' || code === 'KeyL') {
        touchActionsRef.current.lobJustPressed = true;
      }
      if (code === 'KeyF' || code === 'KeyK') {
        touchActionsRef.current.tackleJustPressed = true;
      }
      heldKeys.add(code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyJ') {
        if (isChargingShot) {
          touchActionsRef.current.shootJustReleased = true;
          isChargingShot = false;
        }
      }
      heldKeys.delete(e.code);
    };
    const onBlur = () => heldKeys.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const getCurrentMinute = () => Math.min(90, Math.floor((matchClockSec / totalMatchSec) * 90));

    const resetPositionsForKickoff = () => {
      ballX = isDrill ? 13 : 0;
      ballY = 0.32;
      ballZ = 0;
      ballVX = 0;
      ballVY = 0;
      ballVZ = 0;
      ballOwner = null;
      lastPassInfo = null;
      kickCooldown = 0.35;
      simPlayers.forEach((sp) => {
        sp.x = sp.homeX;
        sp.z = sp.homeZ;
        sp.vx = 0;
        sp.vz = 0;
        sp.facing = sp.team === 'home' ? Math.PI / 2 : -Math.PI / 2;
      });
      refX = 0;
      refZ = 6.2;
      if (!isDrill) {
        const activeOut =
          simPlayers.find((p) => p.team === 'home' && !p.isGk && !p.sentOff && p.data.position === 'FWD') ||
          simPlayers.find((p) => p.team === 'home' && !p.isGk && !p.sentOff);
        if (activeOut) controlledPlayer = activeOut;
      }
    };

    const showBanner = (b: HudSnapshot['banner'], duration = 2.0) => {
      banner = b;
      bannerTimer = duration;
    };

    const pushHud = (extra?: Partial<HudSnapshot>) => {
      let activeScreen = { x: 50, y: 50, visible: false };
      if (controlledPlayer && !controlledPlayer.sentOff && (matchPhase === 'play' || matchPhase === 'penalty')) {
        _projVec.set(controlledPlayer.x, (controlledPlayer.rig.baseBodyY + 1.48) * 1.26, controlledPlayer.z);
        _projVec.project(camera);
        activeScreen = {
          x: (_projVec.x * 0.5 + 0.5) * 100,
          y: (-_projVec.y * 0.5 + 0.5) * 100,
          visible: _projVec.z >= -1 && _projVec.z <= 1 && Math.abs(_projVec.x) <= 1.05 && Math.abs(_projVec.y) <= 1.05,
        };
      }

      let refScreen = { x: 50, y: 50, visible: false };
      if (!isDrill && matchPhase !== 'walkout' && matchPhase !== 'halftime' && matchPhase !== 'fulltime') {
        _projVec.set(refX, (refRig.baseBodyY + 1.48) * 1.26, refZ);
        _projVec.project(camera);
        refScreen = {
          x: (_projVec.x * 0.5 + 0.5) * 100,
          y: (-_projVec.y * 0.5 + 0.5) * 100,
          visible: _projVec.z >= -1 && _projVec.z <= 1 && Math.abs(_projVec.x) <= 1.02 && Math.abs(_projVec.y) <= 1.02,
        };
      }

      const radarPlayers: RadarPlayerDot[] = simPlayers.map((sp) => ({
        x: (sp.x + PITCH_HALF_X) / (PITCH_HALF_X * 2),
        z: (sp.z + PITCH_HALF_Z) / (PITCH_HALF_Z * 2),
        team: sp.team,
        active: sp === controlledPlayer,
        isGk: sp.isGk,
        sentOff: sp.sentOff,
      }));

      const activeClip =
        matchPhase === 'replay' ? activeReplayQueue[activeReplayIdx] || null : null;

      setHud({
        phase: matchPhase,
        homeScore,
        awayScore,
        clockMMSS: formatClock(matchClockSec, totalHalfSec, half),
        half,
        shotPower: shotCharge,
        activePlayerName: controlledPlayer?.data.shortName || '',
        activePlayerStamina: Math.round(controlledPlayer?.stamina ?? 100),
        activeScreen,
        refScreen,
        radarPlayers,
        radarBall: {
          x: (ballX + PITCH_HALF_X) / (PITCH_HALF_X * 2),
          z: (ballZ + PITCH_HALF_Z) / (PITCH_HALF_Z * 2),
        },
        homeFormation,
        penaltyTeam,
        banner,
        paused: pausedRef.current,
        stats: { ...stats },
        highlights: replayClips.map((c) => ({
          id: c.id,
          kind: c.kind,
          title: c.title,
          subtitle: c.subtitle,
          half: c.half,
          clockMMSS: c.clockMMSS,
        })),
        replayMeta: activeClip
          ? {
              title: activeClip.title,
              subtitle: activeClip.subtitle,
              kind: activeClip.kind,
              mode: activeReplayMode,
              clipIndex: activeReplayIdx,
              clipTotal: activeReplayQueue.length,
              speedLabel: '0.55×',
            }
          : null,
        summary: extra?.summary ?? (matchPhase === 'fulltime' ? lastFinalSummary : null),
        drillShotsLeft,
        drillHits,
      });
    };

    const captureCurrentFrame = (): ReplayFrame => ({
      ballX,
      ballY,
      ballZ,
      refX,
      refZ,
      refFacing: refRig.root.rotation.y,
      refArmUp: refSignalTimer > 0 || Boolean(activeCardType),
      players: simPlayers.map((sp) => {
        const spd = Math.hypot(sp.vx, sp.vz);
        const pose: RigPose =
          sp.diveTimer > 0
            ? 'gk_dive'
            : sp.tackleTimer > 0
              ? 'tackle'
              : sp.kickTimer > 0
                ? 'kick'
                : sp.injured && spd > 0.5
                  ? 'limp'
                  : spd > 8.6
                    ? 'sprint'
                    : spd > 0.6
                      ? 'run'
                      : 'idle';
        return {
          x: sp.x,
          z: sp.z,
          facing: sp.facing,
          pose,
          speedFactor: spd / 7.5,
          diveDir: sp.diveDir,
          visible: sp.rig.root.visible,
        };
      }),
    });

    const saveHighlightClip = (
      kind: HighlightKind,
      title: string,
      subtitle: string,
      focusX: number,
      focusZ: number
    ): ReplayClip | null => {
      if (isDrill) return null;
      // Ensure we always have enough frames (take latest ~3.6s = up to 108 frames)
      const tail = ringBuffer.slice(-108);
      if (tail.length < 8) return null;
      const clip: ReplayClip = {
        id: nextClipId++,
        kind,
        title,
        subtitle,
        half,
        clockMMSS: formatClock(matchClockSec, totalHalfSec, half),
        focusX,
        focusZ,
        frames: tail,
      };
      if (replayClips.length >= MAX_HIGHLIGHT_CLIPS) {
        // Keep goals first when trimming old shots/fouls
        const nonGoalIdx = replayClips.findIndex((c) => c.kind !== 'goal');
        if (nonGoalIdx >= 0) replayClips.splice(nonGoalIdx, 1);
        else replayClips.shift();
      }
      replayClips.push(clip);
      return clip;
    };

    const snapshotLivePositions = () => {
      savedLiveState = {
        ballX,
        ballY,
        ballZ,
        ballVX,
        ballVY,
        ballVZ,
        ballOwner,
        refX,
        refZ,
        players: simPlayers.map((sp) => ({
          x: sp.x,
          z: sp.z,
          vx: sp.vx,
          vz: sp.vz,
          facing: sp.facing,
          visible: sp.rig.root.visible,
        })),
      };
    };

    const restoreLivePositions = () => {
      if (!savedLiveState) return;
      ballX = savedLiveState.ballX;
      ballY = savedLiveState.ballY;
      ballZ = savedLiveState.ballZ;
      ballVX = savedLiveState.ballVX;
      ballVY = savedLiveState.ballVY;
      ballVZ = savedLiveState.ballVZ;
      ballOwner = savedLiveState.ballOwner;
      refX = savedLiveState.refX;
      refZ = savedLiveState.refZ;
      simPlayers.forEach((sp, i) => {
        const s = savedLiveState?.players[i];
        if (!s) return;
        sp.x = s.x;
        sp.z = s.z;
        sp.vx = s.vx;
        sp.vz = s.vz;
        sp.facing = s.facing;
        sp.rig.root.visible = s.visible;
        sp.rig.root.position.set(s.x, 0, s.z);
        sp.rig.root.rotation.y = s.facing;
      });
      savedLiveState = null;
    };

    const startReplayQueue = (
      clips: ReplayClip[],
      mode: ActiveReplayMeta['mode'],
      afterAction: typeof replayAfterAction
    ) => {
      const valid = clips.filter((c) => c && c.frames.length >= 6);
      if (valid.length === 0) {
        if (afterAction === 'kickoff') {
          matchPhase = 'play';
          resetPositionsForKickoff();
          soundEngine.playWhistle('short');
        } else if (afterAction === 'halftime') {
          matchPhase = 'halftime';
        } else if (afterAction === 'fulltime') {
          matchPhase = 'fulltime';
        } else {
          matchPhase = 'play';
        }
        pushHud();
        return;
      }
      if (afterAction === 'resume_play') snapshotLivePositions();
      activeReplayQueue = valid;
      activeReplayIdx = 0;
      activeReplayMode = mode;
      replayAfterAction = afterAction;
      replayCursor = 0;
      replayCameraAngle = Math.floor(Math.random() * 3);
      banner = null;
      bannerTimer = 0;
      matchPhase = 'replay';
      pushHud();
    };

    const finishReplay = () => {
      activeReplayQueue = [];
      activeReplayIdx = 0;
      replayCursor = 0;
      if (replayAfterAction === 'kickoff') {
        celebratingScorer = null;
        matchPhase = 'play';
        resetPositionsForKickoff();
        soundEngine.playWhistle('short');
      } else if (replayAfterAction === 'halftime') {
        matchPhase = 'halftime';
      } else if (replayAfterAction === 'fulltime') {
        matchPhase = 'fulltime';
      } else {
        restoreLivePositions();
        matchPhase = 'play';
      }
      pushHud();
    };

    const startKickoffPlay = () => {
      matchPhase = 'play';
      excitement = 0.25;
      ringBuffer.length = 0;
      resetPositionsForKickoff();
      soundEngine.playWhistle('short');
      showBanner({ title: half === 1 ? 'KICK OFF · 1ST HALF' : 'KICK OFF · 2ND HALF', subtitle: `${homeClub.name} vs ${awayClub.name}`, tone: 'emerald' }, 1.9);
      pushHud();
    };

    actionsBridgeRef.current.skipWalkout = () => {
      if (matchPhase === 'walkout') {
        soundEngine.playClick();
        startKickoffPlay();
      }
    };

    actionsBridgeRef.current.startSecondHalf = () => {
      if (matchPhase === 'halftime') {
        soundEngine.playClick();
        half = 2;
        matchClockSec = totalHalfSec;
        startKickoffPlay();
      }
    };

    actionsBridgeRef.current.skipReplay = () => {
      if (matchPhase === 'replay') {
        soundEngine.playClick();
        finishReplay();
      }
    };

    actionsBridgeRef.current.nextHighlightClip = () => {
      if (matchPhase !== 'replay') return;
      soundEngine.playClick();
      if (activeReplayIdx + 1 < activeReplayQueue.length) {
        activeReplayIdx++;
        replayCursor = 0;
        replayCameraAngle = (replayCameraAngle + 1) % 3;
        pushHud();
      } else {
        finishReplay();
      }
    };

    actionsBridgeRef.current.startHighlights = (scope: 'ht' | 'ft', startClipId?: number) => {
      const pool = scope === 'ht' ? replayClips.filter((c) => c.half === 1) : [...replayClips];
      if (pool.length === 0) return;
      soundEngine.playClick();
      const ordered = startClipId
        ? pool.filter((c) => c.id === startClipId).concat(pool.filter((c) => c.id !== startClipId))
        : pool;
      startReplayQueue(
        ordered,
        scope === 'ht' ? 'ht_highlights' : 'ft_highlights',
        scope === 'ht' ? 'halftime' : 'fulltime'
      );
    };

    const performKick = (p: SimPlayer, dirX: number, dirZ: number, power01: number, lob = false, isPass = false) => {
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;
      const technique = !isPass && !lob ? shotTechniqueRef.current : 'power';
      const speed = (13 + power01 * 21) * (technique === 'finesse' ? 0.91 : technique === 'knuckle' ? 1.04 : 1);
      ballVX = nx * speed;
      ballVZ = nz * speed;
      ballVY = lob ? 7.5 + power01 * 5.0 : isPass ? 0.5 : technique === 'finesse' ? 1.8 + power01 * 4.1 : 1.2 + power01 * 4.8;
      // Side-spin is applied during flight: finesse bends gently, trivela bends harder,
      // while knuckle shots wobble unpredictably without changing the shot's target.
      const foot = preferredFootFor(p.data);
      const footBias = foot === 'left' ? -1 : 1;
      const curveSign = (p.team === 'home' ? 1 : -1) * (p.z >= 0 ? -1 : 1) * footBias;
      shotCurveRef.current = {
        strength: technique === 'finesse' ? curveSign * 5.2 : technique === 'trivela' ? curveSign * 8.0 : technique === 'knuckle' ? curveSign * 1.2 : 0,
        elapsed: 0,
        duration: technique === 'knuckle' ? 0.72 : 1.05,
      };
      ballOwner = null;
      lastTouchTeam = p.team;
      kickCooldown = 0.24;
      p.kickTimer = 0.28;

      // Record shot stat & track potential Shot-On-Target highlight
      if (!isPass && !isDrill) {
        if (p.team === 'home') stats.homeShots++;
        else stats.awayShots++;
        lastShotOnTargetMeta = {
          shooterName: p.data.shortName,
          team: p.team,
          time: performance.now(),
        };
      }

      // Snapshot offside positions at exact instant of forward pass!
      if (isPass && !isDrill) {
        const oppDefenders = simPlayers
          .filter((d) => d.team !== p.team && !d.sentOff)
          .map((d) => (p.team === 'home' ? d.x : -d.x))
          .sort((a, b) => b - a);
        const secondLastLine = oppDefenders[1] ?? oppDefenders[0] ?? 22;
        const attackerRefLine = Math.max(0, p.team === 'home' ? ballX : -ballX, secondLastLine);
        const offsideSet = new Set<string>();
        simPlayers.forEach((m) => {
          if (m.team === p.team && m !== p && !m.sentOff) {
            const mForward = p.team === 'home' ? m.x : -m.x;
            if (mForward > 0.5 && mForward > attackerRefLine + 0.6) {
              offsideSet.add(m.id);
            }
          }
        });
        lastPassInfo = {
          team: p.team,
          passerId: p.id,
          offsideCheckPlayers: offsideSet,
          lineX: p.team === 'home' ? attackerRefLine : -attackerRefLine,
          time: performance.now(),
        };
      } else {
        lastPassInfo = null;
      }

      soundEngine.playKick(power01);
      // Realistic subtle grass/dew puff on contact (zero fire/red ball effects)
      if (isPowerShot) {
        cameraShake = Math.max(cameraShake, 0.14);
        spawnBurst(ballX, 0.14, ballZ, 12, 0xdcfce7, 2.6);
      } else if (power01 > 0.48) {
        spawnBurst(ballX, 0.12, ballZ, 7, 0x86efac, 1.9);
      }
      if (isDrill && p.team === 'home') {
        drillShotsLeft = Math.max(0, drillShotsLeft - 1);
        drillResetTimer = 2.2;
      }
    };

    const triggerGoal = (team: 'home' | 'away') => {
      const scorersPool = simPlayers.filter((p) => p.team === team && !p.sentOff && !p.isGk);
      const scorer =
        ballOwner && ballOwner.team === team
          ? ballOwner
          : scorersPool.sort((a, b) => Math.hypot(a.x - ballX, a.z - ballZ) - Math.hypot(b.x - ballX, b.z - ballZ))[0] ||
            simPlayers.find((p) => p.team === team)!;

      if (team === 'home') homeScore++;
      else awayScore++;

      // Save Goal highlight clip & queue instant slow-motion replay right after celebration!
      const clipLabel = `${half === 1 ? '1ST' : '2ND'} · ${formatClock(matchClockSec, totalHalfSec, half)}`;
      pendingInstantClip = saveHighlightClip(
        'goal',
        `GOAL · ${scorer.data.shortName}`,
        `${team === 'home' ? homeClub.shortName : awayClub.shortName} · ${clipLabel}`,
        ballX,
        ballZ
      );

      scorers.push({ name: scorer.data.shortName, team, minute: Math.max(1, getCurrentMinute()) });
      celebratingScorer = scorer;
      matchPhase = 'goal_celebrate';
      phaseTimer = 2.4;
      penaltyTeam = null;
      excitement = 1.0;
      cameraShake = 0.5;
      hitstopTimer = 0.05;
      if (team === 'home') netRippleR = 1.0;
      else netRippleL = 1.0;

      soundEngine.playWhistle('short');
      soundEngine.playCrowdRoar(2.8, 0.28);
      spawnBurst(ballX, 1.8, ballZ, 48, 0xfbbf24, 6.5);
      spawnBurst(ballX, 2.2, ballZ, 30, 0x38bdf8, 5.5);

      showBanner({
        title: `GOAL! ${scorer.data.shortName}`,
        subtitle: `${CELEBRATION_LABELS[scorer.data.celebration] || 'Celebration'} · ${team === 'home' ? homeClub.shortName : awayClub.shortName}`,
        tone: team === 'home' ? 'gold' : 'emerald',
      }, 2.4);
      pushHud();
    };

    const triggerRestartSetPiece = (
      title: string,
      subtitle: string,
      tone: 'gold' | 'red' | 'yellow' | 'emerald',
      spotX: number,
      spotZ: number,
      restartTeam: 'home' | 'away'
    ) => {
      soundEngine.playWhistle('short');
      refSignalTimer = 1.6;
      ballOwner = null;
      ballVX = 0;
      ballVY = 0;
      ballVZ = 0;
      lastPassInfo = null;
      ballX = THREE.MathUtils.clamp(spotX, -PITCH_HALF_X + 0.8, PITCH_HALF_X - 0.8);
      ballZ = THREE.MathUtils.clamp(spotZ, -PITCH_HALF_Z + 0.8, PITCH_HALF_Z - 0.8);
      ballY = 0.32;
      kickCooldown = 0.65;

      // Place nearest player from restartTeam on the ball
      const takers = simPlayers.filter((p) => p.team === restartTeam && !p.sentOff && !p.isGk);
      const taker = takers.sort(
        (a, b) => Math.hypot(a.x - ballX, a.z - ballZ) - Math.hypot(b.x - ballX, b.z - ballZ)
      )[0];
      if (taker) {
        taker.x = ballX + (restartTeam === 'home' ? -0.9 : 0.9);
        taker.z = ballZ;
        taker.vx = 0;
        taker.vz = 0;
        ballOwner = taker;
        if (restartTeam === 'home') controlledPlayer = taker;
      }

      matchPhase = 'set_piece_pause';
      phaseTimer = 1.15;
      showBanner({ title, subtitle, tone }, 1.6);
      pushHud();
    };

    const awardPenalty = (attackingTeam: 'home' | 'away', offender: SimPlayer) => {
      stats.penalties++;
      stats.fouls++;
      penaltyTeam = attackingTeam;
      penaltyTimer = 0;
      matchPhase = 'penalty';
      ballOwner = null;
      ballVX = 0;
      ballVY = 0;
      ballVZ = 0;
      ballX = attackingTeam === 'home' ? PITCH_HALF_X - 7.5 : -PITCH_HALF_X + 7.5;
      ballZ = 0;
      ballY = 0.32;
      shotCharge = 0;
      isChargingShot = false;

      // Clear players outside box except taker & GK
      const taker =
        simPlayers.find((p) => p.team === attackingTeam && !p.isGk && !p.sentOff && p.data.position === 'FWD') ||
        simPlayers.find((p) => p.team === attackingTeam && !p.isGk && !p.sentOff)!;
      const gk = simPlayers.find((p) => p.team !== attackingTeam && p.isGk)!;
      simPlayers.forEach((sp) => {
        sp.vx = 0;
        sp.vz = 0;
        if (sp === taker) {
          sp.x = ballX + (attackingTeam === 'home' ? -1.4 : 1.4);
          sp.z = 0;
          sp.facing = attackingTeam === 'home' ? Math.PI / 2 : -Math.PI / 2;
        } else if (sp === gk) {
          sp.x = attackingTeam === 'home' ? PITCH_HALF_X - 0.8 : -PITCH_HALF_X + 0.8;
          sp.z = 0;
          sp.facing = attackingTeam === 'home' ? -Math.PI / 2 : Math.PI / 2;
        } else {
          sp.x = attackingTeam === 'home' ? 12 : -12;
          sp.z = (sp.homeZ || 0) * 0.65;
        }
      });
      if (attackingTeam === 'home') controlledPlayer = taker;
      else controlledPlayer = gk;
      refX = ballX + (attackingTeam === 'home' ? -3.5 : 3.5);
      refZ = 6.5;

      soundEngine.playWhistle('double');
      soundEngine.playCrowdRoar(2.2, 0.25);
      showBanner({
        title: `PENALTY KICK!`,
        subtitle: `Foul in the box by ${offender.data.shortName} · ${attackingTeam === 'home' ? 'Aim & Shoot!' : 'Dive to Save!'}`,
        tone: 'gold',
      }, 2.4);
      pushHud();
    };

    const triggerFoulAndCard = (offender: SimPlayer, victim: SimPlayer) => {
      stats.fouls++;
      const attackingTeam = victim.team;
      const inPenaltyBox =
        (attackingTeam === 'home' && victim.x >= PITCH_HALF_X - 11.5 && Math.abs(victim.z) <= 11.5) ||
        (attackingTeam === 'away' && victim.x <= -PITCH_HALF_X + 11.5 && Math.abs(victim.z) <= 11.5);

      offender.yellowCards += 1;
      const isSecondYellow = offender.yellowCards >= 2;
      const straightRed = !isSecondYellow && Math.random() < 0.14;
      const isRed = isSecondYellow || straightRed;

      if (isRed) {
        stats.reds++;
        offender.sentOff = true;
        redCardsLog.push({
          playerId: offender.data.id,
          playerName: offender.data.shortName,
          team: offender.team,
          minute: Math.max(1, getCurrentMinute()),
        });
      } else {
        stats.yellows++;
        yellowCardsLog.push({
          playerId: offender.data.id,
          playerName: offender.data.shortName,
          team: offender.team,
          minute: Math.max(1, getCurrentMinute()),
        });
      }

      if (Math.random() < 0.22) {
        const matches = 1 + Math.floor(Math.random() * 2);
        victim.injured = true;
        injuriesLog.push({
          playerId: victim.data.id,
          playerName: victim.data.shortName,
          team: victim.team,
          matches,
        });
      }

      // Save Foul / Penalty highlight clip!
      const foulTimeLabel = `${half === 1 ? '1ST' : '2ND'} · ${formatClock(matchClockSec, totalHalfSec, half)}`;
      const savedFoulClip = saveHighlightClip(
        'foul',
        inPenaltyBox
          ? `PENALTY FOUL · ${offender.data.shortName}`
          : `${isRed ? 'RED CARD' : 'FOUL'} · ${offender.data.shortName}`,
        `${foulTimeLabel}`,
        victim.x,
        victim.z
      );

      // If foul inside the penalty box -> award PENALTY KICK!
      if (inPenaltyBox) {
        awardPenalty(attackingTeam, offender);
        return;
      }

      pendingInstantClip = savedFoulClip;
      activeCardType = isRed ? 'red' : 'yellow';
      cardTarget = offender;
      matchPhase = 'ref_card';
      phaseTimer = 1.8;
      soundEngine.playWhistle('double');
      soundEngine.playCardSting(isRed);
      showBanner({
        title: isRed ? `RED CARD · ${offender.data.shortName}` : `YELLOW CARD · ${offender.data.shortName}`,
        subtitle: isRed ? 'Sent Off · Free Kick Awarded' : 'Referee Booking · Free Kick',
        tone: isRed ? 'red' : 'yellow',
      }, 1.8);
      ballOwner = null;
      ballVX = 0;
      ballVZ = 0;
      ballVY = 0;
      pushHud();
    };

    const finalizeMatch = () => {
      if (matchFinishedReported) return;
      matchFinishedReported = true;
      matchPhase = 'fulltime';
      soundEngine.playWhistle('fulltime');

      const won = homeScore > awayScore;
      const drawn = homeScore === awayScore;
      const baseCoins = won ? 950 : drawn ? 480 : 280;
      const bonusGoals = homeScore * 140;
      const stadiumBonus = Math.round((baseCoins + bonusGoals) * (stadium.coinBonusPct / 100));
      const trophyBonus = isCupFinal && won ? 1800 : 0;
      const coinsEarned = baseCoins + bonusGoals + stadiumBonus + trophyBonus;

      if (won) {
        soundEngine.playTrophyFanfare();
        if (isCupFinal) builtStadium.trophyGroup.visible = true;
        spawnBurst(0, 4.5, 0, 80, 0xfacc15, 7);
      }

      // POWER SOCCER MVP: deterministic match-performance score. Goals carry the
      // largest weight; team result, goalkeeper clean sheets and discipline also count.
      // Assists/saves are not yet tracked by the match simulation, so they are not invented.
      const mvpCandidates = simPlayers.filter((sp) => !sp.sentOff && !sp.injured);
      const mvpScored = mvpCandidates.map((sp) => {
        const goalCount = scorers.filter((g) => g.name === sp.data.shortName && g.team === sp.team).length;
        const teamWon = sp.team === 'home' ? homeScore > awayScore : awayScore > homeScore;
        const teamDrew = homeScore === awayScore;
        const cleanSheet = sp.isGk && (sp.team === 'home' ? awayScore === 0 : homeScore === 0);
        const yellowCount = yellowCardsLog.filter((c) => c.playerId === sp.id).length;
        const redCount = redCardsLog.filter((c) => c.playerId === sp.id).length;
        const rating = Math.max(4.0, Math.min(10.0,
          6.0 + goalCount * 1.15 + (teamWon ? 0.35 : teamDrew ? 0.1 : 0) +
          (cleanSheet ? 0.65 : 0) + (sp.isGk && cleanSheet ? 0.15 : 0) - yellowCount * 0.25 - redCount * 1.5
        ));
        const reason = goalCount > 0 ? `${goalCount} goal${goalCount > 1 ? 's' : ''}${teamWon ? ' · winning performance' : ''}` :
          cleanSheet ? 'Clean sheet · defensive performance' :
          teamWon ? 'Key contribution to the winning team' : 'Highest overall match-performance score';
        return { sp, rating, reason, goalCount, cleanSheet };
      }).sort((a, b) => b.rating - a.rating || b.goalCount - a.goalCount || b.sp.data.ovr - a.sp.data.ovr);
      const mvpPick = mvpScored[0];

      const summary: MatchSummary = {
        mode: isDrill ? 'quick_match' : mode,
        leagueId,
        cupId,
        homeClub,
        awayClub,
        homeScore,
        awayScore,
        scorers,
        yellowCards: yellowCardsLog,
        redCards: redCardsLog,
        injuries: injuriesLog,
        mvp: mvpPick ? {
          playerId: mvpPick.sp.id,
          playerName: mvpPick.sp.data.name,
          team: mvpPick.sp.team,
          rating: Number(mvpPick.rating.toFixed(1)),
          reason: mvpPick.reason,
        } : undefined,
        coinsEarned,
        isCupFinal,
        wonTrophy: isCupFinal && won ? trophyName || 'Championship Cup' : undefined,
      };

      lastFinalSummary = summary;
      pushHud({ summary });
      onFinish(summary);
    };

    // Main loop with crash-proof try/catch + NaN guards
    const clock = new THREE.Clock();
    let elapsed = 0;
    let hudTimer = 0;
    let frameId = 0;
    let disposed = false;

    let errCount = 0;
    const softGl = detectSoftwareGl();
    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext | null;
        if (!gl || contextLost || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 32);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        let polls = 0;
        const poll = () => {
          if (disposed) return;
          polls++;
          const status = sync && polls < 20 ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 32);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 32);
      }
    };

    const tick = () => {
      if (disposed) return;
      try {
        const rawDt = clock.getDelta();
        const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

        if (!pausedRef.current) {
          elapsed += dt;
          if (bannerTimer > 0) {
            bannerTimer -= dt;
            if (bannerTimer <= 0) banner = null;
          }
          if (refSignalTimer > 0) refSignalTimer -= dt;
          excitement = Math.max(0.15, excitement - dt * 0.12);
          cameraShake = Math.max(0, cameraShake - dt * 1.4);
          netRippleL = Math.max(0, netRippleL - dt * 1.8);
          netRippleR = Math.max(0, netRippleR - dt * 1.8);

          if (hitstopTimer > 0) {
            hitstopTimer -= dt;
          } else {
            if (isChargingShot || touchActionsRef.current.shootHeld) {
              shotCharge = Math.min(1, shotCharge + dt * 1.55);
            }

            if (matchPhase === 'walkout') {
              // Pre-match stadium welcome: teams march out side-by-side led by the referee!
              walkoutTime += dt;
              phaseTimer -= dt;
              excitement = 0.96;
              const progress = Math.min(1, walkoutTime / 3.4);
              const marchZ = THREE.MathUtils.lerp(-14.5, -1.8, progress);
              refX = 0;
              refZ = marchZ + 1.3;
              refRig.root.position.set(refX, 0, refZ);
              refRig.root.rotation.y = 0;
              animatePlayerRig(refRig, progress < 0.98 ? 'run' : 'idle', dt, { speedFactor: 0.45 });

              simPlayers.forEach((sp, i) => {
                const isHome = sp.team === 'home';
                const rowIdx = i % 6;
                const wx = isHome ? -2.4 - rowIdx * 1.15 : 2.4 + rowIdx * 1.15;
                sp.rig.root.position.set(wx, 0, marchZ);
                sp.rig.root.rotation.y = 0; // face fans & broadcast camera!
                sp.rig.selectionRing.visible = false;
                animatePlayerRig(sp.rig, progress < 0.98 ? 'run' : 'idle', dt, { speedFactor: 0.45 });
              });

              if (phaseTimer <= 0) {
                startKickoffPlay();
              }
            } else if (matchPhase === 'halftime') {
              // Frozen cleanly until player clicks Start 2nd Half
              simPlayers.forEach((sp) => {
                if (!sp.sentOff) animatePlayerRig(sp.rig, 'idle', dt);
              });
            } else if (matchPhase === 'set_piece_pause') {
              phaseTimer -= dt;
              simPlayers.forEach((sp) => {
                if (!sp.sentOff) {
                  sp.rig.root.position.set(sp.x, 0, sp.z);
                  animatePlayerRig(sp.rig, 'idle', dt);
                }
              });
              refRig.root.position.set(refX, 0, refZ);
              refRig.root.lookAt(ballX, 0, ballZ);
              animatePlayerRig(refRig, 'ref_card', dt, { cardType: null });
              if (phaseTimer <= 0) {
                matchPhase = 'play';
                pushHud();
              }
            } else if (matchPhase === 'penalty') {
              // Interactive Penalty Kick Duel!
              const inputZ =
                (heldKeys.has('KeyS') || heldKeys.has('ArrowDown') ? 1 : 0) -
                (heldKeys.has('KeyW') || heldKeys.has('ArrowUp') ? 1 : 0) +
                touchMoveRef.current.y;
              const shootNow = touchActionsRef.current.shootJustReleased;
              touchActionsRef.current.shootJustReleased = false;

              if (penaltyTeam === 'home') {
                const taker = controlledPlayer;
                const gk = simPlayers.find((p) => p.team === 'away' && p.isGk)!;
                taker.rig.root.position.set(taker.x, 0, taker.z);
                taker.rig.root.rotation.y = Math.PI / 2;
                gk.rig.root.position.set(gk.x, 0, gk.z);
                gk.rig.root.rotation.y = -Math.PI / 2;
                if (shootNow) {
                  const aimZ = THREE.MathUtils.clamp(inputZ * 3.6, -GOAL_HALF_W + 0.7, GOAL_HALF_W - 0.7);
                  performKick(taker, PITCH_HALF_X - taker.x, aimZ, Math.max(0.58, shotCharge), false);
                  shotCharge = 0;
                  // GK guesses dive side
                  gk.diveTimer = 0.7;
                  gk.diveDir = Math.random() < 0.35 ? Math.sign(aimZ || 1) : -Math.sign(aimZ || 1);
                  matchPhase = 'play';
                  penaltyTeam = null;
                  pushHud();
                }
              } else {
                // Away takes penalty after short anticipation!
                penaltyTimer += dt;
                const taker = simPlayers.find((p) => p.team === 'away' && !p.isGk && !p.sentOff)!;
                const gk = controlledPlayer;
                gk.z = THREE.MathUtils.clamp(gk.z + inputZ * 7 * dt, -GOAL_HALF_W + 0.8, GOAL_HALF_W - 0.8);
                gk.rig.root.position.set(gk.x, 0, gk.z);
                gk.rig.root.rotation.y = Math.PI / 2;
                if (penaltyTimer > 1.8) {
                  const aimZ = (Math.random() - 0.5) * (GOAL_HALF_W * 1.5);
                  performKick(taker, -PITCH_HALF_X - taker.x, aimZ, 0.74, false);
                  gk.diveTimer = 0.65;
                  gk.diveDir = inputZ >= 0 ? 1 : -1;
                  matchPhase = 'play';
                  penaltyTeam = null;
                  pushHud();
                }
              }
            } else if (matchPhase === 'goal_celebrate') {
              phaseTimer -= dt;
              if (celebratingScorer) {
                animatePlayerRig(celebratingScorer.rig, 'celebrate', dt, {
                  celebration: celebratingScorer.data.celebration,
                  celebPhase: 2.4 - phaseTimer,
                });
              }
              simPlayers.forEach((sp) => {
                if (sp !== celebratingScorer && !sp.sentOff) {
                  animatePlayerRig(sp.rig, sp.team === celebratingScorer?.team ? 'trophy' : 'defeat', dt);
                }
              });
              if (phaseTimer <= 0) {
                const clip = pendingInstantClip;
                pendingInstantClip = null;
                if (clip && clip.frames.length >= 6) {
                  startReplayQueue([clip], 'instant', 'kickoff');
                } else {
                  celebratingScorer = null;
                  matchPhase = 'play';
                  resetPositionsForKickoff();
                  soundEngine.playWhistle('short');
                  pushHud();
                }
              }
            } else if (matchPhase === 'ref_card') {
              phaseTimer -= dt;
              if (cardTarget) {
                refX = THREE.MathUtils.lerp(refX, cardTarget.x - 1.4, dt * 4);
                refZ = THREE.MathUtils.lerp(refZ, cardTarget.z + 1.2, dt * 4);
                refRig.root.position.set(refX, 0, refZ);
                refRig.root.lookAt(cardTarget.x, 0, cardTarget.z);
                animatePlayerRig(refRig, 'ref_card', dt, { cardType: activeCardType });
                animatePlayerRig(cardTarget.rig, 'defeat', dt);
              }
              if (phaseTimer <= 0) {
                if (cardTarget?.sentOff) cardTarget.rig.root.visible = false;
                activeCardType = null;
                cardTarget = null;
                const clip = pendingInstantClip;
                pendingInstantClip = null;
                if (clip && clip.frames.length >= 6) {
                  startReplayQueue([clip], 'instant', 'resume_play');
                } else {
                  matchPhase = 'play';
                  pushHud();
                }
              }
            } else if (matchPhase === 'replay') {
              const clip = activeReplayQueue[activeReplayIdx];
              if (!clip || clip.frames.length === 0) {
                finishReplay();
              } else {
                // Smooth broadcast slow-motion playback (~17fps frame advance over 30fps captures = ~0.55x!)
                replayCursor += dt * 16.8;
                const idx = Math.min(clip.frames.length - 1, Math.max(0, Math.floor(replayCursor)));
                const f = clip.frames[idx];
                ballX = f.ballX;
                ballY = f.ballY;
                ballZ = f.ballZ;
                refX = f.refX;
                refZ = f.refZ;
                refRig.root.position.set(f.refX, 0, f.refZ);
                refRig.root.rotation.y = f.refFacing;
                animatePlayerRig(refRig, f.refArmUp ? 'ref_card' : 'idle', dt, { cardType: null });
                simPlayers.forEach((sp, i) => {
                  const pf = f.players[i];
                  if (!pf) return;
                  sp.rig.root.visible = pf.visible;
                  sp.rig.selectionRing.visible = false;
                  sp.rig.root.position.set(pf.x, 0, pf.z);
                  sp.rig.root.rotation.y = pf.facing;
                  animatePlayerRig(sp.rig, pf.pose, dt * 0.55, {
                    speedFactor: pf.speedFactor,
                    diveDir: pf.diveDir,
                  });
                });
                if (replayCursor >= clip.frames.length + 12) {
                  if (activeReplayIdx + 1 < activeReplayQueue.length) {
                    activeReplayIdx++;
                    replayCursor = 0;
                    replayCameraAngle = (replayCameraAngle + 1) % 3;
                    pushHud();
                  } else {
                    finishReplay();
                  }
                }
              }
            } else if (matchPhase === 'fulltime') {
              const won = homeScore > awayScore;
              simPlayers.forEach((sp, i) => {
                if (sp.sentOff) return;
                if (won && sp.team === 'home') {
                  if (isCupFinal) {
                    const ang = (i / 6) * Math.PI * 2 + elapsed * 0.4;
                    sp.rig.root.position.set(Math.cos(ang) * 4.2, 0, Math.sin(ang) * 4.2);
                    sp.rig.root.lookAt(0, 1.5, 0);
                  }
                  animatePlayerRig(sp.rig, 'trophy', dt);
                } else if (!won && sp.team === 'home') {
                  animatePlayerRig(sp.rig, 'defeat', dt);
                } else if (won && sp.team === 'away') {
                  animatePlayerRig(sp.rig, 'defeat', dt);
                } else {
                  animatePlayerRig(sp.rig, 'trophy', dt);
                }
              });
              if (won && Math.random() < 0.14) {
                spawnBurst((Math.random() - 0.5) * 14, 5.5, (Math.random() - 0.5) * 8, 8, Math.random() > 0.5 ? 0xfacc15 : 0x38bdf8, 3.8);
              }
            } else {
              // ACTIVE PLAY SIMULATION
              if (!isDrill) {
                matchClockSec += dt;
                if (ballOwner) {
                  if (ballOwner.team === 'home') stats.homePossSec += dt;
                  else stats.awayPossSec += dt;
                }
                if (half === 1 && matchClockSec >= totalHalfSec) {
                  matchClockSec = totalHalfSec;
                  matchPhase = 'halftime';
                  soundEngine.playWhistle('double');
                  pushHud();
                } else if (half === 2 && matchClockSec >= totalMatchSec) {
                  matchClockSec = totalMatchSec;
                  finalizeMatch();
                }
              }

              if (kickCooldown > 0) kickCooldown -= dt;
              if (shotReplayCooldown > 0) shotReplayCooldown -= dt;

              // Record compact ring buffer snapshot ~30fps for Instant Replays & Highlights
              if (!isDrill) {
                recordTimer += dt;
                if (recordTimer >= 0.033) {
                  recordTimer = 0;
                  ringBuffer.push(captureCurrentFrame());
                  if (ringBuffer.length > MAX_RING_FRAMES) ringBuffer.shift();
                }
              }

              // Player movement vector (keyboard + unified pointer joystick)
              let moveX = touchMoveRef.current.x;
              let moveZ = touchMoveRef.current.y;
              if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) moveX -= 1;
              if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) moveX += 1;
              if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) moveZ -= 1;
              if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) moveZ += 1;
              const moveMag = Math.hypot(moveX, moveZ);
              if (moveMag > 1) {
                moveX /= moveMag;
                moveZ /= moveMag;
              }
              // Double-tap skill moves: alternate a quick step-over and a 360° roulette.
              if (skillMovePendingRef.current && ballOwner === controlledPlayer && controlledPlayer && !controlledPlayer.sentOff) {
                skillMovePendingRef.current = false;
                const selectedSkill = skillSequenceRef.current[nextSkillIndexRef.current];
                skillMoveRef.current = { kind: selectedSkill, remaining: selectedSkill === 'roulette' ? 0.82 : 0.64, elapsed: 0 };
                nextSkillIndexRef.current = (nextSkillIndexRef.current + 1) % skillSequenceRef.current.length;
                const skillDir = moveMag > 0.15 ? Math.atan2(moveX, moveZ) : controlledPlayer.facing;
                controlledPlayer.facing = skillDir;
                const skillBoost = selectedSkill === 'stepover' || selectedSkill === 'snakebite' ? 2.0 : selectedSkill === 'roulette' ? 1.15 : 1.55;
                controlledPlayer.vx += Math.sin(skillDir) * skillBoost;
                controlledPlayer.vz += Math.cos(skillDir) * skillBoost;
              }
              if (skillMoveRef.current.remaining > 0) {
                skillMoveRef.current.remaining = Math.max(0, skillMoveRef.current.remaining - dt);
                skillMoveRef.current.elapsed += dt;
                if (skillMoveRef.current.kind === 'roulette' && controlledPlayer && ballOwner === controlledPlayer) {
                  controlledPlayer.facing += (Math.PI * 2 / 0.82) * dt;
                }
                if (controlledPlayer && ballOwner === controlledPlayer && ['ballroll', 'elastico', 'snakebite', 'heelflick', 'dragback', 'reverseelastico'].includes(skillMoveRef.current.kind)) {
                  const side = Math.sin(skillMoveRef.current.elapsed * 11) * (skillMoveRef.current.kind === 'snakebite' ? 1.35 : skillMoveRef.current.kind === 'dragback' ? -1.15 : 0.85);
                  controlledPlayer.vx += Math.cos(controlledPlayer.facing) * side * dt * 5;
                  controlledPlayer.vz -= Math.sin(controlledPlayer.facing) * side * dt * 5;
                }
              }
              const sprinting = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight') || touchActionsRef.current.sprint;

              const passPressed = touchActionsRef.current.passJustPressed;
              const lobPressed = touchActionsRef.current.lobJustPressed;
              const tacklePressed = touchActionsRef.current.tackleJustPressed;
              const shootReleased = touchActionsRef.current.shootJustReleased;
              touchActionsRef.current.passJustPressed = false;
              touchActionsRef.current.lobJustPressed = false;
              touchActionsRef.current.tackleJustPressed = false;
              touchActionsRef.current.shootJustReleased = false;

              if (!isDrill && passPressed && ballOwner !== controlledPlayer) {
                const candidates = simPlayers.filter((p) => p.team === 'home' && !p.isGk && !p.sentOff);
                candidates.sort(
                  (a, b) => Math.hypot(a.x - ballX, a.z - ballZ) - Math.hypot(b.x - ballX, b.z - ballZ)
                );
                const next = candidates.find((c) => c !== controlledPlayer) || candidates[0];
                if (next) controlledPlayer = next;
              }

              if (!ballOwner && shootReleased && controlledPlayer && !controlledPlayer.sentOff && ballY >= 1.05 && ballY <= 3.8 && Math.hypot(controlledPlayer.x - ballX, controlledPlayer.z - ballZ) < 2.65 && kickCooldown <= 0) {
                // Low aerial balls are met with a header; higher balls trigger the overhead kick.
                const useHeader = ballY < 2.25;
                const aimX = moveMag > 0.15 ? moveX : Math.sin(controlledPlayer.facing);
                const aimZ = moveMag > 0.15 ? moveZ : Math.cos(controlledPlayer.facing);
                const aimLen = Math.hypot(aimX, aimZ) || 1;
                controlledPlayer.bicycleTimer = useHeader ? 0 : 0.92;
                controlledPlayer.headerTimer = useHeader ? 0.62 : 0;
                controlledPlayer.kickTimer = useHeader ? 0.58 : 0.82;
                controlledPlayer.facing = Math.atan2(aimX, aimZ);
                ballVX = (aimX / aimLen) * (17 + shotCharge * 9);
                ballVZ = (aimZ / aimLen) * (5 + shotCharge * 4);
                ballVY = useHeader ? 3.2 + shotCharge * 1.8 : 5.5 + shotCharge * 3.2;
                if (useHeader) {
                  // A header redirects the ball forward with a lower, more controllable arc.
                  ballVX *= 0.92;
                  ballVZ *= 0.92;
                }
                ballOwner = null;
                kickCooldown = 0.62;
                lastTouchTeam = controlledPlayer.team;
                soundEngine.playKick(0.95);
                shotCharge = 0;
              } else if (ballOwner === controlledPlayer && !controlledPlayer.sentOff) {
                if (shootReleased) {
                  let aimX = moveMag > 0.15 ? moveX : 1;
                  let aimZ = moveMag > 0.15 ? moveZ : -controlledPlayer.z * 0.08;
                  if (!isDrill && aimX > 0.25) {
                    const toGoalX = PITCH_HALF_X - controlledPlayer.x;
                    const targetZ = THREE.MathUtils.clamp(aimZ * 6.2, -GOAL_HALF_W + 0.65, GOAL_HALF_W - 0.65);
                    aimX = toGoalX;
                    aimZ = targetZ - controlledPlayer.z;
                  }
                  performKick(controlledPlayer, aimX, aimZ, Math.max(0.38, shotCharge), false, false);
                  shotCharge = 0;
                } else if (passPressed && !isDrill) {
                  const aimX = moveMag > 0.15 ? moveX : 1;
                  const aimZ = moveMag > 0.15 ? moveZ : 0;
                  const aimLen = Math.hypot(aimX, aimZ) || 1;
                  const ax = aimX / aimLen;
                  const az = aimZ / aimLen;
                  const teammates = simPlayers.filter((p) => p.team === 'home' && p !== controlledPlayer && !p.sentOff);
                  const best = teammates
                    .map((t) => {
                      const dx = t.x - controlledPlayer.x;
                      const dz = t.z - controlledPlayer.z;
                      const dist = Math.hypot(dx, dz) || 1;
                      const dot = (dx / dist) * ax + (dz / dist) * az;
                      const score = dot * 18 - dist * 0.38 + (t.x > controlledPlayer.x ? 2.2 : 0);
                      return { t, dist, score };
                    })
                    .sort((a, b) => b.score - a.score)[0];
                  if (best) {
                    const leadX = best.t.x + best.t.vx * 0.2 - controlledPlayer.x;
                    const leadZ = best.t.z + best.t.vz * 0.2 - controlledPlayer.z;
                    const passPower = THREE.MathUtils.clamp(0.28 + best.dist / 42, 0.32, 0.72);
                    performKick(controlledPlayer, leadX, leadZ, passPower, false, true);
                    controlledPlayer = best.t;
                  }
                } else if (lobPressed) {
                  const aimX = moveMag > 0.15 ? moveX : 1;
                  const aimZ = moveMag > 0.15 ? moveZ : 0;
                  performKick(controlledPlayer, aimX, aimZ, 0.68, true, true);
                }
              } else {
                if (shootReleased) shotCharge = 0;
                if (tacklePressed && controlledPlayer.tackleTimer <= 0 && !isDrill) {
                  controlledPlayer.tackleTimer = 0.42;
                  const tx = moveMag > 0.1 ? moveX : Math.sin(controlledPlayer.facing);
                  const tz = moveMag > 0.1 ? moveZ : Math.cos(controlledPlayer.facing);
                  controlledPlayer.vx = tx * 15;
                  controlledPlayer.vz = tz * 15;
                  spawnBurst(controlledPlayer.x, 0.16, controlledPlayer.z, 10, 0x4ade80, 2.4);
                  soundEngine.playKick(0.3);
                  if (ballOwner && ballOwner.team === 'away') {
                    const dist = Math.hypot(ballOwner.x - controlledPlayer.x, ballOwner.z - controlledPlayer.z);
                    if (dist < 2.65) {
                      if (Math.random() < 0.35) {
                        triggerFoulAndCard(controlledPlayer, ballOwner);
                      } else {
                        ballOwner = controlledPlayer;
                        lastTouchTeam = 'home';
                        soundEngine.playKick(0.45);
                      }
                    }
                  }
                }
              }

              // Update all players
              simPlayers.forEach((sp) => {
                if (sp.sentOff || matchPhase !== 'play') return;
                sp.rig.selectionRing.visible = sp === controlledPlayer;
                if (sp.kickTimer > 0) sp.kickTimer -= dt;
                if (sp.bicycleTimer > 0) sp.bicycleTimer = Math.max(0, sp.bicycleTimer - dt);
                if (sp.headerTimer > 0) sp.headerTimer = Math.max(0, sp.headerTimer - dt);
                if (sp.tackleTimer > 0) sp.tackleTimer -= dt;
                if (sp.diveTimer > 0) sp.diveTimer -= dt;

                const baseSpeed = 7.8 + (sp.data.pace - 75) * 0.09;
                const injFactor = sp.injured ? 0.68 : 1.0;

                if (sp === controlledPlayer) {
                  if (sprinting && moveMag > 0.15) sp.stamina = Math.max(8, sp.stamina - dt * 15);
                  else sp.stamina = Math.min(100, sp.stamina + dt * 10);
                  const staminaMult = sp.stamina > 25 ? 1 : 0.85;
                  if (sp.tackleTimer <= 0) {
                    // Better ball-carrying feel: technical players retain more pace
                    // while dribbling, while non-carriers remain slightly quicker.
                    const dribbleRating = THREE.MathUtils.clamp(sp.data.dribbling, 40, 99);
                    const carryingMult = ballOwner === sp ? 0.90 + dribbleRating * 0.001 : 1;
                    const sprintWithBallMult = ballOwner === sp && sprinting ? 0.96 : 1;
                    const speed =
                      baseSpeed *
                      (sprinting && sp.stamina > 12 ? 1.32 : 1.0) *
                      staminaMult *
                      injFactor *
                      carryingMult *
                      sprintWithBallMult;
                    // Ease acceleration and turns slightly while carrying the ball,
                    // giving the player more control instead of instant velocity snaps.
                    const response = ballOwner === sp ? 10.5 : 14;
                    sp.vx = THREE.MathUtils.lerp(sp.vx, moveX * speed, Math.min(1, dt * response));
                    sp.vz = THREE.MathUtils.lerp(sp.vz, moveZ * speed, Math.min(1, dt * response));
                  }
                } else if (sp.isGk) {
                  // Goalkeeper V19: read the ball's likely crossing point instead of
                  // following its current position alone. The keeper stays goal-side,
                  // but steps out when an opponent carries the ball into the box.
                  const goalX = sp.team === 'home' ? -PITCH_HALF_X : PITCH_HALF_X;
                  const goalSign = sp.team === 'home' ? -1 : 1;
                  const isBallComingToGoal = sp.team === 'home' ? ballVX < -1.5 : ballVX > 1.5;
                  const timeToLine = isBallComingToGoal
                    ? THREE.MathUtils.clamp(Math.abs((goalX - ballX) / (ballVX || goalSign)), 0, 1.15)
                    : 0;
                  const predictedZ = THREE.MathUtils.clamp(
                    ballZ + ballVZ * timeToLine * 0.72,
                    -GOAL_HALF_W + 0.48,
                    GOAL_HALF_W - 0.48
                  );
                  const opponentCarrier = ballOwner && ballOwner.team !== sp.team ? ballOwner : null;
                  const carrierNearBox = opponentCarrier && Math.abs(opponentCarrier.x - goalX) < 13;
                  const rushX = carrierNearBox
                    ? goalX - goalSign * 3.8
                    : goalX - goalSign * 2.0;
                  const targetX = THREE.MathUtils.clamp(rushX, -PITCH_HALF_X + 1.2, PITCH_HALF_X - 1.2);
                  const targetZ = isBallComingToGoal ? predictedZ : THREE.MathUtils.clamp(ballZ * 0.78, -GOAL_HALF_W + 0.55, GOAL_HALF_W - 0.55);
                  const gkSpeed = (isDrill ? 4.4 : 6.0 * (sp.team === 'away' ? diffScale : 1)) * (carrierNearBox ? 1.12 : 1);
                  sp.vx = THREE.MathUtils.clamp((targetX - sp.x) * 4.8, -gkSpeed, gkSpeed);
                  sp.vz = THREE.MathUtils.clamp((targetZ - sp.z) * 5.0, -gkSpeed, gkSpeed);
                  const shotSpeed = Math.hypot(ballVX, ballVZ);
                  const incoming = isBallComingToGoal && Math.abs(ballX - goalX) < 12 && shotSpeed > 8;
                  const reactionWindow = THREE.MathUtils.clamp(0.68 - (sp.data.ovr - 70) * 0.004, 0.38, 0.68);
                  if (incoming && sp.diveTimer <= 0 && (Math.abs(predictedZ - sp.z) > 0.72 || ballY > 1.35)) {
                    // Higher-rated keepers react sooner and can cover a tighter angle.
                    const reactionChance = THREE.MathUtils.clamp(0.58 + (sp.data.ovr - 70) * 0.008, 0.42, 0.82);
                    if (Math.random() < reactionChance && timeToLine < reactionWindow + 0.45) {
                      sp.diveTimer = THREE.MathUtils.clamp(0.48 + shotSpeed * 0.008, 0.48, 0.78);
                      sp.diveDir = predictedZ > sp.z ? 1 : -1;
                      sp.vz += sp.diveDir * (2.2 + sp.data.ovr * 0.012);
                    }
                  }
                  if (!ballOwner && kickCooldown <= 0 && Math.hypot(sp.x - ballX, sp.z - ballZ) < 1.7 && ballY < 2.7) {
                    const wasIncomingShot =
                      !isDrill &&
                      lastShotOnTargetMeta &&
                      lastShotOnTargetMeta.team !== sp.team &&
                      performance.now() - lastShotOnTargetMeta.time < 2600 &&
                      Math.hypot(ballVX, ballVZ) > 11;
                    lastTouchTeam = sp.team;
                    const keeperSaveSkill = THREE.MathUtils.clamp(0.56 + (sp.data.ovr - 70) * 0.009, 0.38, 0.86);
                    const closeRangePenalty = wasIncomingShot ? 0.08 : 0;
                    if (Math.random() < keeperSaveSkill - closeRangePenalty) {
                      soundEngine.playKick(0.65);
                      if (isDrill) {
                        ballVX = -12;
                        ballVZ = (Math.random() - 0.5) * 8;
                        ballVY = 2.5;
                        kickCooldown = 0.4;
                      } else {
                        performKick(sp, sp.team === 'home' ? 1 : -1, (Math.random() - 0.5) * 0.5, 0.7, true, false);
                        // Trigger Shot On Target Replay on dramatic GK save!
                        if (wasIncomingShot && shotReplayCooldown <= 0 && lastShotOnTargetMeta) {
                          shotReplayCooldown = 12;
                          const clip = saveHighlightClip(
                            'shot',
                            `SAVED · ${lastShotOnTargetMeta.shooterName}`,
                            `Shot On Target · ${sp.data.shortName} Save`,
                            ballX,
                            ballZ
                          );
                          lastShotOnTargetMeta = null;
                          if (clip) {
                            startReplayQueue([clip], 'instant', 'resume_play');
                          }
                        }
                      }
                    }
                  }
                } else {
                  const distToBall = Math.hypot(sp.x - ballX, sp.z - ballZ);
                  const aiSpeed = (sp.team === 'away' ? baseSpeed * diffScale : baseSpeed * 0.92) * injFactor;
                  const sameTeam = simPlayers.filter((o) => o.team === sp.team && !o.isGk && !o.sentOff && o !== controlledPlayer);
                  const closest = sameTeam.sort(
                    (a, b) => Math.hypot(a.x - ballX, a.z - ballZ) - Math.hypot(b.x - ballX, b.z - ballZ)
                  )[0];

                  let tx = sp.homeX;
                  let tz = sp.homeZ;
                  if (sp === ballOwner) {
                    tx = sp.team === 'away' ? -PITCH_HALF_X + 6 : PITCH_HALF_X - 6;
                    tz = ballZ * 0.3;
                    const distGoal = Math.hypot(tx - sp.x, tz - sp.z);
                    if (sp.team === 'away' && distGoal < 16 && Math.random() < dt * 2.1 * diffScale) {
                      performKick(sp, -PITCH_HALF_X - sp.x, (Math.random() - 0.5) * 4.2 - sp.z, 0.58 + Math.random() * 0.36);
                    } else if (sp.team === 'home' && distGoal < 15 && Math.random() < dt * 1.5) {
                      performKick(sp, PITCH_HALF_X - sp.x, (Math.random() - 0.5) * 3 - sp.z, 0.65);
                    }
                  } else if (sp === closest && distToBall < 18) {
                    tx = ballX;
                    tz = ballZ;
                  } else {
                    tx = sp.homeX + ballX * 0.42;
                    tz = sp.homeZ + ballZ * 0.28;
                  }

                  const dx = tx - sp.x;
                  const dz = tz - sp.z;
                  const d = Math.hypot(dx, dz) || 1;
                  if (d > 0.6) {
                    sp.vx = THREE.MathUtils.lerp(sp.vx, (dx / d) * aiSpeed, dt * 6);
                    sp.vz = THREE.MathUtils.lerp(sp.vz, (dz / d) * aiSpeed, dt * 6);
                  } else {
                    sp.vx *= 0.85;
                    sp.vz *= 0.85;
                  }

                  if (sp.team === 'away' && ballOwner?.team === 'home' && distToBall < 1.85 && kickCooldown <= 0) {
                    if (Math.random() < dt * 1.35 * diffScale) {
                      if (Math.random() < 0.22) {
                        triggerFoulAndCard(sp, ballOwner);
                      } else {
                        ballOwner = sp;
                        lastTouchTeam = 'away';
                        kickCooldown = 0.5;
                        soundEngine.playKick(0.35);
                      }
                    }
                  }
                }

                // NaN-safe integration & clamp
                if (!Number.isFinite(sp.vx)) sp.vx = 0;
                if (!Number.isFinite(sp.vz)) sp.vz = 0;
                sp.x = THREE.MathUtils.clamp(sp.x + sp.vx * dt, -PITCH_HALF_X - 1.5, PITCH_HALF_X + 1.5);
                sp.z = THREE.MathUtils.clamp(sp.z + sp.vz * dt, -PITCH_HALF_Z - 1.2, PITCH_HALF_Z + 1.2);
                const spd = Math.hypot(sp.vx, sp.vz);
                if (spd > 0.4) {
                  const targetAng = Math.atan2(sp.vx, sp.vz);
                  let diff = targetAng - sp.facing;
                  while (diff > Math.PI) diff -= Math.PI * 2;
                  while (diff < -Math.PI) diff += Math.PI * 2;
                  sp.facing += diff * Math.min(1, dt * 15);
                }

                // Ball pickup + Offside rule enforcement!
                if (!ballOwner && kickCooldown <= 0 && !sp.isGk) {
                  if (Math.hypot(sp.x - ballX, sp.z - ballZ) < 1.25 && ballY < 1.7) {
                    if (
                      !isDrill &&
                      lastPassInfo &&
                      lastPassInfo.team === sp.team &&
                      lastPassInfo.passerId !== sp.id &&
                      performance.now() - lastPassInfo.time < 3200 &&
                      lastPassInfo.offsideCheckPlayers.has(sp.id)
                    ) {
                      stats.offsides++;
                      // Show the defensive line briefly, like a broadcast offside review.
                      const offsideX = lastPassInfo.lineX;
                      const offsideGeometry = new THREE.BufferGeometry().setFromPoints([
                        new THREE.Vector3(offsideX, 0.045, -PITCH_HALF_Z),
                        new THREE.Vector3(offsideX, 0.045, PITCH_HALF_Z),
                      ]);
                      const offsideLine = new THREE.Line(
                        offsideGeometry,
                        new THREE.LineBasicMaterial({ color: 0xffd84d, transparent: true, opacity: 0.95 })
                      );
                      offsideLine.name = 'POWER_SOCCER_OFFSIDE_LINE';
                      scene.add(offsideLine);
                      window.setTimeout(() => {
                        scene.remove(offsideLine);
                        offsideGeometry.dispose();
                        (offsideLine.material as THREE.Material).dispose();
                      }, 2600);
                      triggerRestartSetPiece(
                        `OFFSIDE · ${sp.data.shortName}`,
                        'Indirect Free Kick Awarded',
                        'yellow',
                        sp.x,
                        sp.z,
                        sp.team === 'home' ? 'away' : 'home'
                      );
                      return;
                    }
                    ballOwner = sp;
                    lastTouchTeam = sp.team;
                    lastPassInfo = null;
                    if (sp.team === 'home') controlledPlayer = sp;
                  }
                }

                sp.rig.root.position.set(sp.x, 0, sp.z);
                sp.rig.root.rotation.y = sp.facing;
                const pose =
                  sp.diveTimer > 0
                    ? 'gk_dive'
                    : sp.tackleTimer > 0
                      ? 'tackle'
                      : sp.headerTimer > 0
                        ? 'header'
                        : sp.bicycleTimer > 0
                          ? 'bicycle_kick'
                        : sp.kickTimer > 0
                          ? 'kick'
                        : sp.injured && spd > 0.5
                          ? 'limp'
                          : spd > 8.6
                            ? 'sprint'
                            : spd > 0.6
                              ? 'run'
                              : 'idle';
                const skillPoseMap: Record<SkillMove, RigPose> = { stepover: 'skill_stepover', roulette: 'skill_roulette', ballroll: 'skill_ballroll', elastico: 'skill_elastico', snakebite: 'skill_snakebite', heelflick: 'skill_heelflick', dragback: 'skill_dragback', reverseelastico: 'skill_reverseelastico' };
                const skillPose: RigPose | null = sp === controlledPlayer && ballOwner === sp && skillMoveRef.current.remaining > 0
                  ? skillPoseMap[skillMoveRef.current.kind]
                  : null;
                animatePlayerRig(sp.rig, skillPose || pose, dt, { speedFactor: spd / 7.5, diveDir: sp.diveDir });
              });

              // V20: soft player-body collision resolution. Players should not overlap
              // completely; resolve a small separation and exchange a little momentum.
              // Keep the response gentle so crowded formations remain stable.
              for (let i = 0; i < simPlayers.length; i++) {
                const a = simPlayers[i];
                if (a.sentOff || matchPhase !== 'play') continue;
                for (let j = i + 1; j < simPlayers.length; j++) {
                  const b = simPlayers[j];
                  if (b.sentOff) continue;
                  const dx = b.x - a.x;
                  const dz = b.z - a.z;
                  const distSq = dx * dx + dz * dz;
                  const minGap = a.isGk || b.isGk ? 1.02 : 0.92;
                  if (distSq >= minGap * minGap) continue;
                  const dist = Math.sqrt(distSq) || 0.001;
                  const nx = dist > 0.001 ? dx / dist : (i % 2 ? 1 : -1);
                  const nz = dist > 0.001 ? dz / dist : 0;
                  const overlap = minGap - dist;
                  const aShare = a === controlledPlayer ? 0.28 : 0.5;
                  const bShare = b === controlledPlayer ? 0.28 : 0.5;
                  const shareTotal = aShare + bShare;
                  a.x -= nx * overlap * (aShare / shareTotal) * 0.72;
                  a.z -= nz * overlap * (aShare / shareTotal) * 0.72;
                  b.x += nx * overlap * (bShare / shareTotal) * 0.72;
                  b.z += nz * overlap * (bShare / shareTotal) * 0.72;
                  const relativeSpeed = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
                  if (relativeSpeed < 0) {
                    const impulse = Math.min(2.4, -relativeSpeed * 0.18);
                    a.vx -= nx * impulse * (a === controlledPlayer ? 0.35 : 0.5);
                    a.vz -= nz * impulse * (a === controlledPlayer ? 0.35 : 0.5);
                    b.vx += nx * impulse * (b === controlledPlayer ? 0.35 : 0.5);
                    b.vz += nz * impulse * (b === controlledPlayer ? 0.35 : 0.5);
                  }
                }
              }

              // Ball physics & real boundary rules (Goal / Corner / Goal Kick / Throw-In)
              if (ballOwner) {
                // Keep the ball just ahead of the carrier; the lead grows gently
                // with speed so sprint dribbles feel less glued to the player's feet.
                const carrierSpeed = Math.hypot(ballOwner.vx, ballOwner.vz);
                const dribbleLead = THREE.MathUtils.clamp(0.82 + carrierSpeed * 0.018, 0.82, 1.08);
                ballX = ballOwner.x + Math.sin(ballOwner.facing) * dribbleLead;
                ballZ = ballOwner.z + Math.cos(ballOwner.facing) * dribbleLead;
                ballY = 0.32;
                ballVX = ballOwner.vx;
                ballVZ = ballOwner.vz;
                ballVY = 0;
                shotCurveRef.current.strength = 0;
                shotCurveRef.current.elapsed = 0;
                ballMesh.rotation.x += ballVZ * dt * 2.1;
                ballMesh.rotation.z -= ballVX * dt * 2.1;
              } else {
                ballX += ballVX * dt;
                ballY += ballVY * dt;
                ballZ += ballVZ * dt;
                if (shotCurveRef.current.strength !== 0 && ballY > 0.42 && shotCurveRef.current.elapsed < shotCurveRef.current.duration) {
                  const curve = shotCurveRef.current;
                  curve.elapsed += dt;
                  const envelope = Math.max(0, 1 - curve.elapsed / curve.duration);
                  if (Math.abs(curve.strength) < 2) {
                    // Knuckleball: subtle alternating lateral wobble.
                    ballVZ += Math.sin(curve.elapsed * 31) * curve.strength * envelope * dt * 0.7;
                  } else {
                    ballVZ += curve.strength * envelope * dt;
                  }
                }
                ballVY -= 18.5 * dt;
                if (ballY < 0.32) {
                  ballY = 0.32;
                  // Retain a readable bounce on firm impacts, but absorb small
                  // impacts so the ball settles instead of endlessly hopping.
                  const impactSpeed = Math.abs(ballVY);
                  ballVY = impactSpeed > 1.8 ? impactSpeed * 0.42 : 0;
                  // Turf absorbs a little horizontal energy on each landing.
                  ballVX *= impactSpeed > 3.5 ? 0.965 : 0.985;
                  ballVZ *= impactSpeed > 3.5 ? 0.965 : 0.985;
                }

                // Frame-rate-independent turf resistance while the ball is
                // rolling. Exponential damping behaves consistently at 30/60/120 Hz.
                if (ballY <= 0.3201 && Math.abs(ballVY) < 0.25) {
                  const rollingDamping = Math.exp(-0.42 * dt);
                  ballVX *= rollingDamping;
                  ballVZ *= rollingDamping;
                  if (Math.hypot(ballVX, ballVZ) < 0.12) {
                    ballVX = 0;
                    ballVZ = 0;
                  }
                }
                if (!Number.isFinite(ballX) || !Number.isFinite(ballZ)) {
                  ballX = 0;
                  ballZ = 0;
                  ballVX = 0;
                  ballVZ = 0;
                }
                ballMesh.rotation.x += ballVZ * dt * 2.4;
                ballMesh.rotation.z -= ballVX * dt * 2.4;

                if (isDrill) {
                  targetMeshes.forEach((tm) => {
                    const d = Math.hypot(ballX - tm.position.x, ballY - tm.position.y, ballZ - tm.position.z);
                    if (d < 1.15 && drillResetTimer > 0.4) {
                      drillHits++;
                      soundEngine.playCoin();
                      soundEngine.playCrowdRoar(1.4, 0.2);
                      spawnBurst(tm.position.x, tm.position.y, tm.position.z, 26, 0xfacc15, 5);
                      tm.position.set(PITCH_HALF_X - 0.15, 1.1 + Math.random() * 1.4, (Math.random() - 0.5) * 6.5);
                      ballVX *= -0.35;
                      ballVZ *= 0.3;
                      drillResetTimer = 0.35;
                      pushHud();
                    }
                  });
                  if (drillResetTimer > 0) {
                    drillResetTimer -= dt;
                    if (drillResetTimer <= 0) {
                      if (drillShotsLeft <= 0) {
                        const coins = drillHits * 150 + 200;
                        onDrillReward?.(coins, drillHits);
                        drillShotsLeft = 10;
                        drillHits = 0;
                      }
                      resetPositionsForKickoff();
                      pushHud();
                    }
                  }
                }

                const inGoalWidth = Math.abs(ballZ) < GOAL_HALF_W - 0.18;
                const underCrossbar = ballY < GOAL_HEIGHT - 0.15;
                const nearPost = Math.abs(Math.abs(ballZ) - GOAL_HALF_W) < 0.35;

                if (Math.abs(ballX) >= PITCH_HALF_X) {
                  if (nearPost && underCrossbar) {
                    ballVX = -ballVX * 0.72;
                    soundEngine.playPostClang();
                    cameraShake = 0.25;
                    ballX = Math.sign(ballX) * (PITCH_HALF_X - 0.4);
                    if (!isDrill && shotReplayCooldown <= 0) {
                      shotReplayCooldown = 12;
                      const clip = saveHighlightClip(
                        'shot',
                        lastShotOnTargetMeta ? `OFF THE POST · ${lastShotOnTargetMeta.shooterName}` : 'OFF THE POST!',
                        `${half === 1 ? '1ST' : '2ND'} · ${formatClock(matchClockSec, totalHalfSec, half)}`,
                        ballX,
                        ballZ
                      );
                      if (clip) startReplayQueue([clip], 'instant', 'resume_play');
                    }
                  } else if (inGoalWidth && Math.abs(ballY - GOAL_HEIGHT) < 0.32) {
                    ballVX = -ballVX * 0.65;
                    ballVY = Math.abs(ballVY) * 0.5;
                    soundEngine.playPostClang();
                    cameraShake = 0.25;
                    ballX = Math.sign(ballX) * (PITCH_HALF_X - 0.4);
                    if (!isDrill && shotReplayCooldown <= 0) {
                      shotReplayCooldown = 12;
                      const clip = saveHighlightClip(
                        'shot',
                        lastShotOnTargetMeta ? `CROSSBAR · ${lastShotOnTargetMeta.shooterName}` : 'HITS CROSSBAR!',
                        `${half === 1 ? '1ST' : '2ND'} · ${formatClock(matchClockSec, totalHalfSec, half)}`,
                        ballX,
                        ballZ
                      );
                      if (clip) startReplayQueue([clip], 'instant', 'resume_play');
                    }
                  } else if (inGoalWidth && underCrossbar) {
                    if (isDrill) {
                      if (ballX > 0 && drillResetTimer > 0.35) {
                        drillHits++;
                        soundEngine.playCrowdRoar(1.2, 0.18);
                        spawnBurst(ballX, ballY, ballZ, 24, 0x22c55e, 5);
                        drillResetTimer = 0.35;
                        pushHud();
                      }
                    } else {
                      triggerGoal(ballX > 0 ? 'home' : 'away');
                    }
                  } else if (!isDrill) {
                    // Real Goal-Line Restart: CORNER KICK vs GOAL KICK!
                    const defendingTeam: 'home' | 'away' = ballX < 0 ? 'home' : 'away';
                    if (lastTouchTeam === defendingTeam) {
                      stats.corners++;
                      triggerRestartSetPiece(
                        'CORNER KICK',
                        `Awarded to ${defendingTeam === 'home' ? awayClub.shortName : homeClub.shortName}`,
                        'gold',
                        Math.sign(ballX) * (PITCH_HALF_X - 1.2),
                        Math.sign(ballZ || 1) * (PITCH_HALF_Z - 1.2),
                        defendingTeam === 'home' ? 'away' : 'home'
                      );
                    } else {
                      triggerRestartSetPiece(
                        'GOAL KICK',
                        `${defendingTeam === 'home' ? homeClub.shortName : awayClub.shortName} Restart`,
                        'emerald',
                        Math.sign(ballX) * (PITCH_HALF_X - 6.0),
                        0,
                        defendingTeam
                      );
                    }
                  } else {
                    ballX = Math.sign(ballX) * (PITCH_HALF_X - 0.8);
                    ballVX = -ballVX * 0.55;
                  }
                } else if (Math.abs(ballZ) >= PITCH_HALF_Z) {
                  if (!isDrill) {
                    stats.throwIns++;
                    const restartTeam: 'home' | 'away' = lastTouchTeam === 'home' ? 'away' : 'home';
                    triggerRestartSetPiece(
                      'THROW-IN',
                      `${restartTeam === 'home' ? homeClub.shortName : awayClub.shortName} Ball`,
                      'emerald',
                      ballX,
                      Math.sign(ballZ) * (PITCH_HALF_Z - 1.0),
                      restartTeam
                    );
                  } else {
                    ballZ = Math.sign(ballZ) * (PITCH_HALF_Z - 0.3);
                    ballVZ = -ballVZ * 0.65;
                  }
                }
              }

              // Referee tracks active play closely in clear camera view!
              const targetRefX = THREE.MathUtils.clamp(ballX * 0.85 - 2.6, -24, 24);
              const targetRefZ = THREE.MathUtils.clamp(ballZ * 0.72 + (ballZ > 0 ? -5.0 : 5.0), -14, 14);
              const rdx = targetRefX - refX;
              const rdz = targetRefZ - refZ;
              const rdist = Math.hypot(rdx, rdz);
              const refSpeed = Math.min(7.2, rdist * 1.65);
              if (rdist > 0.4) {
                refX += (rdx / rdist) * refSpeed * dt;
                refZ += (rdz / rdist) * refSpeed * dt;
              }
              refRig.root.position.set(refX, 0, refZ);
              refRig.root.lookAt(ballX, 0, ballZ);
              animatePlayerRig(refRig, refSignalTimer > 0 ? 'ref_card' : rdist > 1.0 ? 'run' : 'idle', dt, {
                speedFactor: refSpeed / 6,
                cardType: null,
              });
            }

            ballMesh.position.set(ballX, ballY, ballZ);
            ballShadow.position.set(ballX, 0.03, ballZ);
            // A broadcast-style contact shadow gets softer and wider as the ball rises.
            const ballHeight = Math.max(0, ballY - 0.32);
            const shadowScale = 1 + Math.min(1.15, ballHeight * 0.22);
            ballShadow.scale.set(shadowScale, shadowScale, 1);
            (ballShadow.material as THREE.MeshBasicMaterial).opacity =
              Math.max(0.16, 0.6 / (1 + ballHeight * 0.42));

            builtStadium.leftNet.position.x = -PITCH_HALF_X - 2.4 - Math.sin(elapsed * 24) * netRippleL * 0.45;
            builtStadium.rightNet.position.x = PITCH_HALF_X + 2.4 + Math.sin(elapsed * 24) * netRippleR * 0.45;

            const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
            const colAttr = pGeo.getAttribute('color') as THREE.BufferAttribute;
            for (let i = 0; i < MAX_P; i++) {
              if (pLife[i] > 0) {
                pLife[i] -= dt;
                pPos[i * 3] += pVel[i].x * dt;
                pPos[i * 3 + 1] += pVel[i].y * dt;
                pPos[i * 3 + 2] += pVel[i].z * dt;
                pVel[i].y -= 7.5 * dt;
                if (pLife[i] <= 0) pPos[i * 3 + 1] = -99;
              }
            }
            posAttr.needsUpdate = true;
            colAttr.needsUpdate = true;

            // Smooth eFootball / Broadcast League Camera Choreography + subtle FOV kick
            let targetFov = 42;
            if (matchPhase === 'walkout') {
              const ang = Math.sin(walkoutTime * 0.45) * 0.38;
              _vecA.set(Math.sin(ang) * 13.5, 3.8 + (walkoutTime / 4.8) * 2.1, 14.5 - (walkoutTime / 4.8) * 2.4);
              _vecB.set(0, 1.32, -3.5);
              targetFov = 40;
            } else if (matchPhase === 'penalty') {
              const side = penaltyTeam === 'home' ? 1 : -1;
              _vecA.set(ballX - side * 8.0, 2.95, 0.75);
              _vecB.set(side * PITCH_HALF_X, 1.38, 0);
              targetFov = 38;
            } else if (matchPhase === 'goal_celebrate' && celebratingScorer) {
              // Close, smooth broadcast orbit around the scorer; keep the full pose in frame.
              const celebrationOrbit = elapsed * 0.72;
              _vecA.set(
                celebratingScorer.x + Math.sin(celebrationOrbit) * 3.8,
                1.9 + Math.sin(celebrationOrbit * 0.55) * 0.12,
                celebratingScorer.z + Math.cos(celebrationOrbit) * 3.8,
              );
              _vecB.set(celebratingScorer.x, 1.42, celebratingScorer.z);
              targetFov = 36;
            } else if (matchPhase === 'replay') {
              const clip = activeReplayQueue[activeReplayIdx];
              const totalLen = Math.max(1, clip?.frames.length || 1);
              const tNorm = THREE.MathUtils.clamp(replayCursor / totalLen, 0, 1);
              const sweep = (tNorm - 0.5) * 1.15;
              const focusSide = ballX >= 0 ? -1 : 1;
              if (replayCameraAngle === 0) {
                // Low-angle cinematic side arc tracking the ball closely
                _vecA.set(ballX + Math.sin(sweep) * 9.5 + focusSide * 3.5, 2.35 + tNorm * 1.1, ballZ + 8.6 - tNorm * 2.2);
                _vecB.set(ballX, Math.max(0.85, ballY + 0.3), ballZ);
              } else if (replayCameraAngle === 1) {
                // Behind-the-goal reverse TV replay angle!
                _vecA.set(ballX + Math.sign(ballX || 1) * 9.2, 3.8, Math.sin(sweep) * 6.5);
                _vecB.set(ballX * 0.85, 1.0, ballZ * 0.7);
              } else {
                // Dramatic sweeping overhead crane replay!
                _vecA.set(ballX + focusSide * 6.8, 6.2 - tNorm * 1.8, ballZ + Math.cos(sweep) * 9.5);
                _vecB.set(ballX, 0.9, ballZ);
              }
              targetFov = 36;
            } else if (matchPhase === 'ref_card' && cardTarget) {
              _vecA.set(refX + 2.5, 1.78, refZ + 3.2);
              _vecB.set((refX + cardTarget.x) / 2, 1.22, (refZ + cardTarget.z) / 2);
              targetFov = 38;
            } else if (matchPhase === 'fulltime') {
              _vecA.set(Math.sin(elapsed * 0.28) * 12, 4.2, Math.cos(elapsed * 0.28) * 12);
              _vecB.set(0, 1.35, 0);
              targetFov = 40;
            } else if (isDrill) {
              _vecA.set(controlledPlayer.x - 8.5, 3.4, controlledPlayer.z * 0.45);
              _vecB.set(PITCH_HALF_X, 1.5, 0);
              targetFov = 42;
            } else {
              const cm = cameraModeRef.current;
              if (cm === 'end_to_end') {
                _vecA.set(ballX * 0.85 - 12.2, 5.9, ballZ * 0.48);
                _vecB.set(ballX + 4.5, 1.05, ballZ * 0.54);
                targetFov = 43;
              } else if (cm === 'dynamic') {
                _vecA.set(ballX * 0.84 - 3.6, 6.2, 12.4 + ballZ * 0.30);
                _vecB.set(ballX * 0.98, 1.05, ballZ * 0.44);
                targetFov = 42;
              } else {
                // Low broadcast sideline framing: larger players while retaining a clear view of play.
                _vecA.set(ballX * 0.68, 13.8, 25.5 + ballZ * 0.30);
                _vecB.set(ballX * 0.88, 0.9, ballZ * 0.48);
                targetFov = 48;
              }
            }

            const safeCamLerp = 1 - Math.exp(-4.2 * dt);
            camera.position.lerp(_vecA, safeCamLerp);
            if (!Number.isFinite(camera.position.x) || !Number.isFinite(camera.position.y) || !Number.isFinite(camera.position.z)) {
              camera.position.set(0, 7.8, 14.8);
            }
            if (cameraShake > 0) {
              camera.position.x += (Math.random() - 0.5) * cameraShake;
              camera.position.y += (Math.random() - 0.5) * cameraShake * 0.7;
            }
            if (Math.abs(camera.fov - targetFov) > 0.08) {
              camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, safeCamLerp);
              camera.updateProjectionMatrix();
            }
            camera.lookAt(_vecB);
          }

          builtStadium.update(elapsed, excitement);

          hudTimer += dt;
          if (hudTimer >= 0.08) {
            hudTimer = 0;
            pushHud();
          }
        }

        if (!contextLost) {
          renderer.render(scene, camera);
        }
      } catch (err) {
        errCount++;
        if (errCount <= 3) console.error('Match loop recovered from error:', err);
      }
      if (softGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!softGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Safe fallback: shaders compile lazily on first frame
      }
    }

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);
      simPlayers.forEach((sp) => sp.rig.dispose());
      refRig.dispose();
      builtStadium.dispose();
      shadowTex.dispose();
      envTex?.dispose();
      ringBuffer.length = 0;
      replayClips.length = 0;
      activeReplayQueue = [];
      savedLiveState = null;
      matchDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const showTouch = showTouchControls === 'on' || (showTouchControls === 'auto' && isTouchDevice);

  // Unified Pointer-Event Joystick (works seamlessly on BOTH mouse & touch!)
  const updateJoystick = (clientX: number, clientY: number, el: HTMLDivElement) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxR = rect.width * 0.4;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const nx = (dx * scale) / maxR;
    const ny = (dy * scale) / maxR;
    touchMoveRef.current = { x: nx, y: ny };
    setJoyKnob({ x: nx * 28, y: ny * 28 });
  };

  const totalPoss = Math.max(1, hud.stats.homePossSec + hud.stats.awayPossSec);
  const homePossPct = Math.round((hud.stats.homePossSec / totalPoss) * 100);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#060b14] select-none"
      onPointerDown={(e) => {
        // Keep window keyboard focus active inside iframe/APK.
        if (document.activeElement instanceof HTMLElement && document.activeElement.tagName === 'BUTTON') {
          document.activeElement.blur();
        }
        const target = e.target as HTMLElement;
        // Ignore action buttons and joystick; double-tap anywhere on the open match view.
        if (target.closest('button, [aria-label="Movement joystick"], .touch-none-zone')) return;
        if (hud.phase !== 'play' || hud.paused) return;
        const now = performance.now();
        if (now - lastSkillTapRef.current <= 320) {
          skillMovePendingRef.current = true;
          lastSkillTapRef.current = 0;
        } else {
          lastSkillTapRef.current = now;
        }
      }}
    >
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {(webglError || contextLostUi) && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060b14] p-6 text-center">
          <div className="max-w-sm bg-[#0b1426] border border-amber-400/35 rounded-lg p-6">
            <h2 className="font-display text-3xl font-extrabold text-amber-300">
              {webglError ? 'Graphics Paused' : 'Restoring 3D View'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {webglError || 'Graphics context was temporarily paused by the device. It should resume automatically.'}
            </p>
            <button
              onClick={onExit}
              className="mt-5 px-6 py-2.5 font-display text-lg font-bold uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        </div>
      )}

      {/* Pre-Match Walkout & Fans Cheering Broadcast Intro Overlay */}
      {hud.phase === 'walkout' && !isDrill && (
        <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
          <div className="flex justify-end pointer-events-auto">
            <button
              onClick={() => actionsBridgeRef.current.skipWalkout()}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#060e1c]/90 hover:bg-amber-400 hover:text-slate-950 border border-white/25 rounded-md font-display text-sm font-bold uppercase tracking-wider text-white cursor-pointer"
            >
              Skip Intro <SkipForward size={14} />
            </button>
          </div>
          <div className="mx-auto max-w-xl w-full bg-[#060e1c]/92 border-2 border-amber-400/60 rounded-xl p-5 text-center shadow-2xl">
            <div className="text-[11px] uppercase tracking-[0.22em] text-amber-300 font-bold">
              Live From {stadium.name} · Crowd Cheering
            </div>
            <div className="mt-3 flex items-center justify-center gap-6">
              <div className="flex flex-col items-center gap-1">
                <ClubCrest club={homeClub} size={52} />
                <span className="font-display text-xl font-extrabold text-white">{homeClub.shortName}</span>
                <span className="text-[10px] font-mono-num text-emerald-300">{homeFormation}</span>
              </div>
              <div className="font-display text-3xl font-black text-amber-400">VS</div>
              <div className="flex flex-col items-center gap-1">
                <ClubCrest club={awayClub} size={52} />
                <span className="font-display text-xl font-extrabold text-white">{awayClub.shortName}</span>
                <span className="text-[10px] font-mono-num text-sky-300">{awayFormation}</span>
              </div>
            </div>
            <div className="mt-2 text-xs text-slate-300">
              Referee &amp; Players Entering Pitch · 1st &amp; 2nd Half (00:00 – 90:00)
            </div>
          </div>
        </div>
      )}

      {/* Top eFootball-Inspired Broadcast Scoreboard (1ST / 2ND Half & 45:00 Clock) */}
      {hud.phase !== 'walkout' && hud.phase !== 'replay' && (
        <div className="pointer-events-none absolute top-3 inset-x-4 z-20 flex items-start justify-between">
          {isDrill ? (
            <div className="flex items-center gap-4 px-4 py-2 bg-[#050a14]/95 border border-white/15 rounded-md shadow-xl">
              <div>
                <div className="text-[10px] tracking-wider uppercase text-amber-300 font-semibold">
                  Training Drill
                </div>
                <div className="font-display text-2xl font-bold text-white leading-none">
                  {trainingFocus === 'penalty' ? 'Penalty Practice' : trainingFocus === 'free-kick' ? 'Free-kick Practice' : trainingFocus === 'corner' ? 'Corner Delivery Practice' : 'Shooting Targets'}
                </div>
              </div>
              <div className="h-7 w-px bg-white/15" />
              <div className="font-mono-num text-sm text-slate-200">
                Hits <span className="text-amber-400 font-bold">{hud.drillHits}</span> · Left{' '}
                <span className="text-white font-bold">{hud.drillShotsLeft}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-stretch bg-[#050a14]/96 border border-white/18 rounded-md overflow-hidden shadow-2xl">
              {/* Broadcast League Badge + Half */}
              <div className="flex flex-col items-center justify-center px-2.5 py-1 bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 leading-none">
                <span className="text-[8px] font-black tracking-[0.14em] uppercase opacity-80">PS TV</span>
                <span className="font-mono-num text-[11px] font-black mt-0.5">
                  {hud.half === 1 ? '1ST' : '2ND'}
                </span>
              </div>
              {/* Home Team Strip */}
              <div
                className="w-1.5"
                style={{ backgroundColor: homeClub.primaryColor }}
              />
              <div
                className="flex items-center gap-2 px-3 py-1.5"
                style={{ background: `linear-gradient(90deg, ${homeClub.primaryColor}45, #050a14)` }}
              >
                <ClubCrest club={homeClub} size={24} />
                <span className="font-display text-lg font-extrabold tracking-wide text-white">
                  {homeClub.shortName}
                </span>
              </div>
              {/* High-Contrast Score Box */}
              <div className="flex items-center px-3.5 py-1 bg-[#f8fafc] font-mono-num text-xl font-black text-slate-950 tracking-tight">
                {hud.homeScore}
                <span className="mx-1.5 text-slate-400 text-sm">–</span>
                {hud.awayScore}
              </div>
              {/* Away Team Strip */}
              <div
                className="flex items-center gap-2 px-3 py-1.5"
                style={{ background: `linear-gradient(270deg, ${awayClub.primaryColor}45, #050a14)` }}
              >
                <span className="font-display text-lg font-extrabold tracking-wide text-white">
                  {awayClub.shortName}
                </span>
                <ClubCrest club={awayClub} size={24} />
              </div>
              <div
                className="w-1.5"
                style={{ backgroundColor: awayClub.primaryColor }}
              />
              {/* Match Clock */}
              <div className="flex items-center px-3 py-1.5 bg-[#041d16] border-l border-emerald-400/25 font-mono-num text-sm font-extrabold text-emerald-300">
                {hud.clockMMSS}
                <span className="text-[10px] text-emerald-400/70 ml-1">
                  /{hud.half === 1 ? '45' : '90'}
                </span>
              </div>
            </div>
          )}

          {/* Right HUD Controls (Live Camera Switch + Mute + Pause) */}
          <div className="pointer-events-auto flex items-center gap-2">
            {!isDrill && (
              <button
                onClick={cycleCamera}
                aria-label="Switch camera angle"
                title="Switch Camera"
                className="flex items-center gap-1.5 px-2.5 py-2 bg-[#050a14]/92 hover:bg-slate-800 border border-white/18 rounded-md text-slate-100 text-[11px] font-mono-num font-bold uppercase cursor-pointer"
              >
                <Video size={14} className="text-amber-300" />
                {liveCamMode === 'broadcast' ? 'TV' : liveCamMode === 'dynamic' ? 'DYN' : 'END'}
              </button>
            )}
            <button
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2.5 bg-[#050a14]/92 hover:bg-slate-800 border border-white/18 rounded-md text-slate-200 cursor-pointer"
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              onClick={togglePause}
              aria-label="Pause match"
              className="p-2.5 bg-[#050a14]/92 hover:bg-amber-500 hover:text-slate-950 border border-white/18 rounded-md text-slate-200 cursor-pointer"
            >
              <Pause size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Rule / Event Banner (Goal, Offside, Penalty, Corner, Throw-In, Cards) */}
      {hud.banner && hud.phase !== 'fulltime' && hud.phase !== 'halftime' && hud.phase !== 'walkout' && hud.phase !== 'replay' && (
        <div className="pointer-events-none absolute top-20 inset-x-0 z-20 flex justify-center px-4 animate-ps-fade">
          <div
            className={`px-7 py-2.5 rounded-md border text-center shadow-2xl ${
              hud.banner.tone === 'red'
                ? 'bg-red-950/95 border-red-400/80'
                : hud.banner.tone === 'yellow'
                  ? 'bg-amber-950/95 border-yellow-400/80'
                  : hud.banner.tone === 'emerald'
                    ? 'bg-emerald-950/95 border-emerald-400/80'
                    : 'bg-[#091224]/95 border-amber-400/85'
            }`}
          >
            <div className="font-display text-2xl sm:text-4xl font-extrabold tracking-wider text-white">
              {hud.banner.title}
            </div>
            <div className="text-xs sm:text-sm text-slate-200 mt-0.5">{hud.banner.subtitle}</div>
          </div>
        </div>
      )}

      {/* Referee Overhead Marker so you can always spot the Referee! */}
      {hud.refScreen.visible && hud.phase !== 'walkout' && hud.phase !== 'halftime' && hud.phase !== 'fulltime' && hud.phase !== 'replay' && (
        <div
          className="pointer-events-none absolute z-10 px-1.5 py-0.5 rounded bg-[#e2ff00] text-slate-950 border border-black/80 font-mono-num text-[9px] font-black shadow"
          style={{
            left: `${hud.refScreen.x}%`,
            top: `${hud.refScreen.y}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          REF
        </div>
      )}

      {/* Crisp Floating Overhead Active Player Cursor (eFootball / DLS arrow + stamina) */}
      {(hud.phase === 'play' || hud.phase === 'penalty') && hud.activeScreen.visible && (
        <div
          className="pointer-events-none absolute z-15 flex flex-col items-center"
          style={{
            left: `${hud.activeScreen.x}%`,
            top: `${hud.activeScreen.y}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="px-2 py-0.5 rounded bg-[#060e1c]/90 border border-amber-400/75 shadow-md flex flex-col items-center gap-0.5">
            <span className="font-display text-[11px] font-extrabold tracking-wide text-amber-300 leading-none whitespace-nowrap">
              {hud.activePlayerName}
            </span>
            <div className="w-12 h-1 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${hud.activePlayerStamina}%`,
                  backgroundColor:
                    hud.activePlayerStamina > 50 ? '#22c55e' : hud.activePlayerStamina > 25 ? '#facc15' : '#ef4444',
                }}
              />
            </div>
          </div>
          <svg width="14" height="8" viewBox="0 0 14 8" className="mt-0.5">
            <polygon points="7,8 0,0 14,0" fill="#fbbf24" stroke="#060e1c" strokeWidth="1.2" />
          </svg>
        </div>
      )}

      {/* Bottom-left eFootball-Style Active Player Strip + Shot Power Meter */}
      {hud.phase !== 'fulltime' && hud.phase !== 'walkout' && hud.phase !== 'halftime' && hud.phase !== 'replay' && (
        <div className="pointer-events-none absolute bottom-3 left-4 z-20 hidden sm:flex flex-col gap-1.5">
          {hud.shotPower > 0.02 && (
            <div className="w-44 h-2.5 bg-[#050a14] border border-white/30 rounded-sm overflow-hidden shadow">
              <div
                className="h-full"
                style={{
                  width: `${Math.round(hud.shotPower * 100)}%`,
                  background:
                    hud.shotPower >= 0.78
                      ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
                      : 'linear-gradient(90deg, #22c55e, #facc15)',
                }}
              />
            </div>
          )}
          <div className="flex items-center overflow-hidden bg-[#050a14]/94 border border-white/18 rounded-md shadow-xl">
            <div className="w-1.5 self-stretch" style={{ backgroundColor: homeClub.primaryColor }} />
            <div className="px-3 py-1.5 flex flex-col gap-0.5 min-w-[140px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-extrabold tracking-wide text-white leading-none">
                  {hud.activePlayerName}
                </span>
                <span className="text-[10px] font-mono-num font-bold text-emerald-300">{hud.homeFormation}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full"
                  style={{
                    width: `${hud.activePlayerStamina}%`,
                    backgroundColor:
                      hud.activePlayerStamina > 50 ? '#22c55e' : hud.activePlayerStamina > 25 ? '#facc15' : '#ef4444',
                  }}
                />
              </div>
            </div>
            {hud.shotPower >= 0.72 && (
              <div className="px-2 py-1 self-stretch flex items-center bg-amber-400 text-slate-950 font-display text-[11px] font-black tracking-wider">
                POWER
              </div>
            )}
          </div>
        </div>
      )}

      {/* Live Tactical Minimap / Radar */}
      {!isDrill && hud.phase !== 'fulltime' && hud.phase !== 'walkout' && hud.phase !== 'halftime' && hud.phase !== 'replay' && (
        <div className="pointer-events-none hidden sm:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex-col items-center">
          <div className="w-52 h-30 bg-[#072616]/90 border border-white/25 rounded-md p-1 shadow-xl">
            <svg viewBox="0 0 120 74" className="w-full h-full">
              <rect x="2" y="2" width="116" height="70" fill="#135e30" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
              <line x1="60" y1="2" x2="60" y2="72" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
              <circle cx="60" cy="37" r="10.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
              <rect x="2" y="18" width="18" height="38" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
              <rect x="100" y="18" width="18" height="38" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
              {hud.radarPlayers.map((rp, idx) => {
                if (rp.sentOff) return null;
                const cx = 2 + Math.max(0, Math.min(1, rp.x)) * 116;
                const cy = 2 + Math.max(0, Math.min(1, rp.z)) * 70;
                return (
                  <g key={idx}>
                    {rp.active && <circle cx={cx} cy={cy} r="5.2" fill="none" stroke="#facc15" strokeWidth="1.4" />}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={rp.active ? 3.1 : 2.6}
                      fill={rp.team === 'home' ? homeClub.primaryColor : awayClub.primaryColor}
                      stroke={rp.team === 'home' ? '#fde047' : '#0f172a'}
                      strokeWidth="0.9"
                    />
                  </g>
                );
              })}
              <circle
                cx={2 + Math.max(0, Math.min(1, hud.radarBall.x)) * 116}
                cy={2 + Math.max(0, Math.min(1, hud.radarBall.z)) * 70}
                r="2.4"
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="0.8"
              />
            </svg>
          </div>
        </div>
      )}

      {/* Always-available Unified Pointer-Event Joystick & Action Pad (Mouse + Touch!) */}
      {(showTouch || hud.phase === 'play' || hud.phase === 'penalty') &&
        hud.phase !== 'fulltime' &&
        hud.phase !== 'walkout' &&
        hud.phase !== 'halftime' &&
        hud.phase !== 'replay' &&
        !hud.paused && (
          <>
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                joystickPointerRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateJoystick(e.clientX, e.clientY, e.currentTarget);
              }}
              onPointerMove={(e) => {
                if (joystickPointerRef.current !== e.pointerId) return;
                updateJoystick(e.clientX, e.clientY, e.currentTarget);
              }}
              onPointerUp={(e) => {
                if (joystickPointerRef.current === e.pointerId) {
                  joystickPointerRef.current = null;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }
                touchMoveRef.current = { x: 0, y: 0 };
                setJoyKnob({ x: 0, y: 0 });
              }}
              onPointerCancel={() => {
                joystickPointerRef.current = null;
                touchMoveRef.current = { x: 0, y: 0 };
                setJoyKnob({ x: 0, y: 0 });
              }}
              onLostPointerCapture={() => {
                joystickPointerRef.current = null;
                touchMoveRef.current = { x: 0, y: 0 };
                setJoyKnob({ x: 0, y: 0 });
              }}
              aria-label="Movement joystick"
              className="touch-none-zone absolute bottom-14 left-4 sm:bottom-16 sm:left-5 z-30 w-28 h-28 rounded-full bg-white/12 border-2 border-white/35 flex items-center justify-center cursor-pointer"
            >
              <div
                className="w-11 h-11 rounded-full bg-amber-400/90 border border-white/75 pointer-events-none shadow-lg"
                style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              />
            </div>

            <div className="touch-none-zone absolute bottom-[13.8rem] right-4 sm:bottom-[14.5rem] sm:right-5 z-30 rounded-full border border-amber-300/50 bg-slate-950/75 px-3 py-1.5 text-[10px] font-extrabold tracking-wider text-amber-200 pointer-events-none">
              DOUBLE TAP: SPECIAL DRIBBLE (8 MOVES) • SHOOT NEAR AIRBORNE BALL: BICYCLE KICK
            </div>
            <div className="touch-none-zone absolute bottom-12 right-4 sm:bottom-14 sm:right-5 z-30 flex flex-col items-end gap-2">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const order: ShotTechnique[] = ['power', 'finesse', 'trivela', 'knuckle'];
                  const current = order.indexOf(shotTechniqueRef.current);
                  shotTechniqueRef.current = order[(current + 1) % order.length];
                  setShotTechniqueLabel(shotTechniqueLabels[shotTechniqueRef.current]);
                }}
                aria-label={`Change shot technique, currently ${shotTechniqueLabel}`}
                className="rounded-full border border-amber-300/60 bg-slate-950/85 px-3 py-1.5 text-[10px] font-extrabold tracking-wider text-amber-200 cursor-pointer"
              >
                SHOT: {shotTechniqueLabel} · TAP TO CHANGE
              </button>
              <div className="flex gap-2">
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchActionsRef.current.lobJustPressed = true;
                  }}
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-violet-600/90 border border-white/45 font-display text-xs font-extrabold tracking-wide text-white cursor-pointer"
                >
                  LOB
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchActionsRef.current.passJustPressed = true;
                  }}
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-emerald-600/90 border border-white/45 font-display text-xs font-extrabold tracking-wide text-white cursor-pointer"
                >
                  PASS
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchActionsRef.current.tackleJustPressed = true;
                  }}
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-rose-600/90 border border-white/45 font-display text-[11px] font-extrabold tracking-wide text-white cursor-pointer"
                >
                  TACKLE
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchActionsRef.current.sprint = true;
                  }}
                  onPointerUp={() => {
                    touchActionsRef.current.sprint = false;
                  }}
                  onPointerLeave={() => {
                    touchActionsRef.current.sprint = false;
                  }}
                  onPointerCancel={() => {
                    touchActionsRef.current.sprint = false;
                  }}
                  onLostPointerCapture={() => {
                    touchActionsRef.current.sprint = false;
                  }}
                  aria-label="Hold to sprint"
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-sky-600/90 border border-white/45 font-display text-[11px] font-extrabold tracking-wide text-white cursor-pointer"
                >
                  SPRINT
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchActionsRef.current.shootHeld = true;
                  }}
                  onPointerUp={() => {
                    touchActionsRef.current.shootHeld = false;
                    touchActionsRef.current.shootJustReleased = true;
                  }}
                  onPointerCancel={() => {
                    touchActionsRef.current.shootHeld = false;
                    touchActionsRef.current.shootJustReleased = true;
                  }}
                  onLostPointerCapture={() => {
                    if (touchActionsRef.current.shootHeld) {
                      touchActionsRef.current.shootHeld = false;
                      touchActionsRef.current.shootJustReleased = true;
                    }
                  }}
                  aria-label="Hold and release to shoot"
                  className="w-15 h-15 sm:w-16 sm:h-16 -mt-2 rounded-full bg-amber-400/95 border-2 border-white/75 font-display text-sm font-black tracking-wide text-slate-950 shadow-lg cursor-pointer"
                >
                  SHOOT
                </button>
              </div>
            </div>
          </>
        )}

      {/* Cinematic Instant Replay & Highlights Broadcast Overlay */}
      {hud.phase === 'replay' && hud.replayMeta && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
          {/* Subtle top/bottom TV letterbox accents (zero backdrop-filter!) */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-stretch bg-[#050a14]/96 border border-amber-400/70 rounded-md overflow-hidden shadow-2xl">
              <div
                className={`flex items-center gap-1.5 px-3 py-2 font-display text-sm font-black uppercase tracking-wider text-slate-950 ${
                  hud.replayMeta.kind === 'goal'
                    ? 'bg-amber-400'
                    : hud.replayMeta.kind === 'foul'
                      ? 'bg-rose-400'
                      : 'bg-sky-400'
                }`}
              >
                <Film size={15} />
                {hud.replayMeta.mode === 'instant'
                  ? 'REPLAY'
                  : hud.replayMeta.mode === 'ht_highlights'
                    ? 'HT HIGHLIGHTS'
                    : 'MATCH HIGHLIGHTS'}
              </div>
              <div className="px-3.5 py-1.5 flex flex-col justify-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-white leading-none">
                  {hud.replayMeta.title}
                </div>
                <div className="text-[11px] text-slate-300 font-mono-num mt-0.5">
                  {hud.replayMeta.subtitle} · {hud.replayMeta.speedLabel}
                  {hud.replayMeta.clipTotal > 1
                    ? ` · Clip ${hud.replayMeta.clipIndex + 1}/${hud.replayMeta.clipTotal}`
                    : ''}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              {hud.replayMeta.mode !== 'instant' && hud.replayMeta.clipIndex + 1 < hud.replayMeta.clipTotal && (
                <button
                  onClick={() => actionsBridgeRef.current.nextHighlightClip()}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#050a14]/94 hover:bg-sky-500 hover:text-slate-950 border border-white/25 rounded-md font-display text-sm font-bold uppercase tracking-wider text-white cursor-pointer"
                >
                  Next Clip <SkipForward size={14} />
                </button>
              )}
              <button
                onClick={() => actionsBridgeRef.current.skipReplay()}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md font-display text-sm font-black uppercase tracking-wider cursor-pointer shadow-lg"
              >
                {hud.replayMeta.mode === 'instant'
                  ? 'Skip Replay'
                  : hud.replayMeta.mode === 'ht_highlights'
                    ? 'Back to Half Time'
                    : 'Back to Summary'}
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="px-4 py-1 bg-[#050a14]/90 border border-white/20 rounded-sm font-mono-num text-[11px] tracking-[0.2em] uppercase text-amber-300 font-bold">
              POWER SOCCER · BROADCAST REPLAY
            </div>
          </div>
        </div>
      )}

      {/* Halftime Break Overlay (Real 45:00 Stats + 1st Half Highlights + Start 2nd Half Button) */}
      {hud.phase === 'halftime' && (
        <div className="absolute inset-0 z-40 bg-black/78 flex items-center justify-center p-4 animate-ps-fade">
          <div className="w-full max-w-md bg-[#081224] border-2 border-amber-400/60 rounded-xl p-6 text-center shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
              End of First Half · 45:00
            </div>
            <h2 className="font-display text-5xl font-extrabold text-white mt-1">HALF TIME</h2>
            <div className="mt-4 flex items-center justify-center gap-5">
              <div className="flex flex-col items-center gap-1">
                <ClubCrest club={homeClub} size={42} />
                <span className="text-xs font-bold text-slate-200">{homeClub.shortName}</span>
              </div>
              <div className="font-mono-num text-4xl font-black text-amber-300">
                {hud.homeScore} – {hud.awayScore}
              </div>
              <div className="flex flex-col items-center gap-1">
                <ClubCrest club={awayClub} size={42} />
                <span className="text-xs font-bold text-slate-200">{awayClub.shortName}</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 text-xs border-y border-white/10 py-3">
              <div>
                <div className="text-slate-400">Possession</div>
                <div className="font-mono-num text-sm font-bold text-white">{homePossPct}% / {100 - homePossPct}%</div>
              </div>
              <div>
                <div className="text-slate-400">Shots</div>
                <div className="font-mono-num text-sm font-bold text-white">{hud.stats.homeShots} – {hud.stats.awayShots}</div>
              </div>
              <div>
                <div className="text-slate-400">Offsides</div>
                <div className="font-mono-num text-sm font-bold text-amber-300">{hud.stats.offsides}</div>
              </div>
              <div>
                <div className="text-slate-400">Fouls</div>
                <div className="font-mono-num text-sm font-bold text-white">{hud.stats.fouls}</div>
              </div>
              <div>
                <div className="text-slate-400">Penalties</div>
                <div className="font-mono-num text-sm font-bold text-amber-300">{hud.stats.penalties}</div>
              </div>
              <div>
                <div className="text-slate-400">Corners</div>
                <div className="font-mono-num text-sm font-bold text-white">{hud.stats.corners}</div>
              </div>
            </div>

            {/* 1st Half Highlights Reel */}
            {(() => {
              const htClips = hud.highlights.filter((h) => h.half === 1);
              if (htClips.length === 0) return null;
              return (
                <div className="mt-4 text-left">
                  <button
                    onClick={() => actionsBridgeRef.current.startHighlights('ht')}
                    className="w-full py-2.5 flex items-center justify-center gap-2 font-display text-lg font-extrabold uppercase tracking-wider bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md cursor-pointer"
                  >
                    <Film size={16} /> Watch 1st Half Highlights ({htClips.length})
                  </button>
                  <div className="mt-2 flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {htClips.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => actionsBridgeRef.current.startHighlights('ht', c.id)}
                        className={`px-2 py-1 rounded text-[10px] font-bold uppercase cursor-pointer border ${
                          c.kind === 'goal'
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 hover:bg-amber-400/35'
                            : c.kind === 'foul'
                              ? 'bg-rose-500/20 border-rose-400/60 text-rose-200 hover:bg-rose-400/35'
                              : 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-400/35'
                        }`}
                      >
                        {c.clockMMSS} · {c.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            <button
              onClick={() => actionsBridgeRef.current.startSecondHalf()}
              className="mt-4 w-full py-3.5 font-display text-2xl font-extrabold uppercase tracking-wider bg-gradient-to-b from-emerald-300 to-emerald-500 hover:from-emerald-200 hover:to-emerald-400 text-slate-950 rounded-md cursor-pointer"
            >
              Start 2nd Half (45:00 → 90:00)
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.paused && hud.phase !== 'fulltime' && (
        <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#0b1426] border border-white/15 rounded-lg p-6 text-center shadow-2xl">
            <h2 className="font-display text-4xl font-extrabold tracking-wide text-white">Match Paused</h2>
            <p className="text-sm text-slate-300 mt-1">
              {homeClub.name} vs {awayClub.name} · {hud.clockMMSS}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={togglePause}
                className="w-full py-3 flex items-center justify-center gap-2 font-display text-xl font-bold uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
              >
                <Play size={18} /> Resume
              </button>
              <button
                onClick={() => {
                  pausedRef.current = false;
                  soundEngine.playClick();
                  onExit();
                }}
                className="w-full py-2.5 flex items-center justify-center gap-2 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer"
              >
                <RotateCcw size={16} /> Leave Match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Time Post-Match Summary + Full Match Highlights Reel */}
      {hud.phase === 'fulltime' && hud.summary && (
        <div className="absolute inset-0 z-40 bg-black/72 flex items-center justify-center p-4 animate-ps-fade">
          <div className="w-full max-w-lg bg-[#081121]/96 border border-amber-400/45 rounded-lg p-6 shadow-2xl">
            <div className="text-center">
              {hud.summary.wonTrophy && (
                <div className="flex items-center justify-center gap-2 text-amber-300 text-sm font-semibold mb-1">
                  <Trophy size={18} /> {hud.summary.wonTrophy}
                </div>
              )}
              <div className="text-xs uppercase tracking-[0.2em] text-emerald-300 font-bold">
                Full Time · 90:00
              </div>
              <h2 className="font-display text-5xl font-extrabold tracking-wider text-white">
                {hud.summary.homeScore > hud.summary.awayScore
                  ? hud.summary.isCupFinal
                    ? 'Champions!'
                    : 'Victory!'
                  : hud.summary.homeScore === hud.summary.awayScore
                    ? 'Draw'
                    : 'Full Time'}
              </h2>
              <div className="mt-4 flex items-center justify-center gap-5">
                <div className="flex flex-col items-center gap-1">
                  <ClubCrest club={homeClub} size={46} />
                  <span className="text-xs font-semibold text-slate-200">{homeClub.shortName}</span>
                </div>
                <div className="font-mono-num text-4xl font-bold text-amber-300">
                  {hud.summary.homeScore} – {hud.summary.awayScore}
                </div>
                <div className="flex flex-col items-center gap-1">
                  <ClubCrest club={awayClub} size={46} />
                  <span className="text-xs font-semibold text-slate-200">{awayClub.shortName}</span>
                </div>
              </div>
            </div>

            {hud.summary.mvp && (
              <div className="mt-4 rounded-lg border border-amber-300/60 bg-gradient-to-r from-amber-500/20 via-yellow-300/10 to-amber-500/20 px-4 py-3 text-center shadow-lg">
                <div className="flex items-center justify-center gap-2 text-amber-200 text-xs font-black uppercase tracking-[0.22em]">
                  <Trophy size={17} /> POWER SOCCER MVP AWARD
                </div>
                <div className="mt-1 text-xl font-extrabold text-white">{hud.summary.mvp.playerName}</div>
                <div className="mt-1 text-xs text-amber-100/90">
                  {hud.summary.mvp.team === 'home' ? homeClub.shortName : awayClub.shortName} · {hud.summary.mvp.reason}
                </div>
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-300 px-3 py-1 text-sm font-black text-slate-950">
                  MATCH RATING {hud.summary.mvp.rating.toFixed(1)} / 10
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-b border-white/10 py-3 text-center">
              <div>
                <div className="text-[11px] text-slate-400">Power Coins</div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  +{hud.summary.coinsEarned.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Yellow / Red</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {hud.summary.yellowCards.length} / {hud.summary.redCards.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Offsides / Pens</div>
                <div className="font-mono-num text-lg font-bold text-emerald-300">
                  {hud.stats.offsides} / {hud.stats.penalties}
                </div>
              </div>
            </div>

            {hud.summary.injuries.length > 0 && (
              <div className="mt-3 flex items-center gap-2 text-xs text-rose-300 bg-rose-950/60 border border-rose-500/30 rounded px-3 py-2">
                <AlertTriangle size={14} />
                <span>
                  Injured: {hud.summary.injuries.map((i) => `${i.playerName} (${i.matches}m)`).join(', ')}
                </span>
              </div>
            )}

            {/* Full Match Highlights Reel */}
            {hud.highlights.length > 0 && (
              <div className="mt-4">
                <button
                  onClick={() => actionsBridgeRef.current.startHighlights('ft')}
                  className="w-full py-2.5 flex items-center justify-center gap-2 font-display text-lg font-extrabold uppercase tracking-wider bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md cursor-pointer"
                >
                  <Film size={16} /> Watch Match Highlights ({hud.highlights.length})
                </button>
                <div className="mt-2 flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {hud.highlights.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => actionsBridgeRef.current.startHighlights('ft', c.id)}
                      className={`px-2 py-1 rounded text-[10px] font-bold uppercase cursor-pointer border ${
                        c.kind === 'goal'
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 hover:bg-amber-400/35'
                          : c.kind === 'foul'
                            ? 'bg-rose-500/20 border-rose-400/60 text-rose-200 hover:bg-rose-400/35'
                            : 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-400/35'
                      }`}
                    >
                      {c.half === 1 ? '1H' : '2H'} {c.clockMMSS} · {c.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => {
                soundEngine.playClick();
                onExit();
              }}
              className="mt-4 w-full py-3 font-display text-2xl font-extrabold uppercase tracking-wider bg-gradient-to-b from-amber-300 to-orange-500 hover:from-amber-200 hover:to-orange-400 text-slate-950 rounded-md cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
