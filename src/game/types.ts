export type LevelId = 1 | 2 | 3 | 4;

export type ScreenMode = 'TITLE' | 'PLAYING' | 'ENDING';

export type PlayPhase = 'ACTIVE' | 'LEVEL_COMPLETE' | 'GAME_OVER';

export interface SaveData {
  unlocked_level: LevelId;
  total_coins: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  style: 'table' | 'platform' | 'crate' | 'van' | 'awning' | 'rack';
  blocksSpotlight?: boolean;
}

export interface Coin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  bobOffset: number;
}

export interface Guard {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  vx: number;
  facing: 1 | -1;
  variant: 'bank' | 'police';
}

export interface Laser {
  id: number;
  x: number;
  y1: number;
  y2: number;
  onDuration: number;
  offDuration: number;
  phaseOffset: number;
}

export interface Roadblock {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Vehicle {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  minX: number;
  maxX: number;
  kind: 'car' | 'taxi' | 'bike';
}

export interface HelicopterState {
  active: boolean;
  x: number;
  y: number;
  sweepTime: number;
  beamOriginX: number;
  beamOriginY: number;
  beamTargetX: number;
  beamTargetY: number;
  beamHalfWidth: number;
  exposure: number; // 0..1 before caught
}

export interface TrailingPolice {
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  baseSpeed: number;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  runCycle: number;
  invulnTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface LevelGoal {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'exit_door' | 'safe_building' | 'station_entrance' | 'cctv_terminal';
  label: string;
}

export interface LevelDefinition {
  id: LevelId;
  title: string;
  subtitle: string;
  objectiveText: string;
  completeBanner: string;
  theme: 'bank' | 'road' | 'night_plaza' | 'cctv_wing';
  width: number;
  groundY: number;
  playerSpeed: number;
  startX: number;
  requireAllCoins: boolean;
  coinsTarget: number;
  hasDistanceTracker: boolean;
  totalMeters: number;
  pixelsPerMeter: number;
  hasTrailingPolice: boolean;
  hasHelicopter: boolean;
  platforms: Platform[];
  coins: Omit<Coin, 'collected'>[];
  guards: Guard[];
  lasers: Laser[];
  roadblocks: Roadblock[];
  vehicles: Vehicle[];
  goal: LevelGoal;
}

export interface LevelRuntime {
  def: LevelDefinition;
  player: Player;
  coins: Coin[];
  coinsCollected: number;
  guards: Guard[];
  vehicles: Vehicle[];
  trailingPolice: TrailingPolice;
  helicopter: HelicopterState;
  particles: Particle[];
  cameraX: number;
  elapsed: number;
  shakeTimer: number;
  hintMessage: string | null;
  hintTimer: number;
  distanceMeters: number;
  stepTimer: number;
}
