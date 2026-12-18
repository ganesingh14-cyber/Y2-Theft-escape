import { soundEngine } from './audio';
import { CANVAS_WIDTH } from './levels';
import {
  Laser,
  LevelDefinition,
  LevelRuntime,
  Particle,
  Rect,
} from './types';

const GRAVITY = 1950;
const JUMP_VELOCITY = -715;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER_TIME = 0.11;

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
}

export interface StepResult {
  coinPickedUp: number;
  levelCleared: boolean;
  gameOverReason: string | null;
}

export function createLevelRuntime(def: LevelDefinition): LevelRuntime {
  return {
    def,
    player: {
      x: def.startX,
      y: def.groundY - 50,
      w: 34,
      h: 50,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      runCycle: 0,
      invulnTimer: 0,
    },
    coins: def.coins.map((c) => ({ ...c, collected: false })),
    coinsCollected: 0,
    guards: def.guards.map((g) => ({ ...g })),
    vehicles: def.vehicles.map((v) => ({ ...v })),
    trailingPolice: {
      active: def.hasTrailingPolice,
      x: def.startX - 180,
      y: def.groundY - 52,
      w: 34,
      h: 52,
      baseSpeed: 312,
    },
    helicopter: {
      active: def.hasHelicopter,
      x: def.startX + 180,
      y: 66,
      sweepTime: 0,
      beamOriginX: def.startX + 180,
      beamOriginY: 84,
      beamTargetX: def.startX + 180,
      beamTargetY: def.groundY,
      beamHalfWidth: 52,
      exposure: 0,
    },
    particles: [],
    cameraX: 0,
    elapsed: 0,
    shakeTimer: 0,
    hintMessage: null,
    hintTimer: 0,
    distanceMeters: 0,
    stepTimer: 0,
  };
}

export function getLaserPhase(laser: Laser, elapsed: number): 'off' | 'warning' | 'on' {
  const cycle = laser.onDuration + laser.offDuration;
  const t = ((elapsed + laser.phaseOffset) % cycle + cycle) % cycle;
  if (t < laser.onDuration) return 'on';
  if (t > cycle - 0.45) return 'warning';
  return 'off';
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function spawnParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 110
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (0.35 + Math.random() * 0.85) * speed;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 35,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      size: 3 + Math.random() * 3,
      color,
    });
  }
}

export function stepLevel(
  rt: LevelRuntime,
  input: InputState,
  dt: number
): StepResult {
  const clampedDt = Math.min(dt, 0.033);
  rt.elapsed += clampedDt;
  if (rt.shakeTimer > 0) rt.shakeTimer = Math.max(0, rt.shakeTimer - clampedDt);
  if (rt.hintTimer > 0) {
    rt.hintTimer = Math.max(0, rt.hintTimer - clampedDt);
    if (rt.hintTimer === 0) rt.hintMessage = null;
  }

  const { def, player } = rt;
  let coinPickedUp = 0;

  // Horizontal movement
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = dir * def.playerSpeed;
  // Snappy acceleration / deceleration
  const accel = player.onGround ? 18 : 12;
  player.vx += (targetVx - player.vx) * Math.min(1, accel * clampedDt);
  if (Math.abs(player.vx) < 4 && dir === 0) player.vx = 0;
  if (dir !== 0) player.facing = dir as 1 | -1;

  // Coyote time & jump buffering
  if (player.onGround) {
    player.coyoteTimer = COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - clampedDt);
  }

  if (input.jumpPressed) {
    player.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - clampedDt);
  }

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    soundEngine.playJump();
    spawnParticles(rt.particles, player.x + player.w / 2, player.y + player.h, '#cbd5e1', 6, 80);
  }

  // Variable jump height when button released early
  if (!input.jumpHeld && player.vy < -220) {
    player.vy *= 0.86;
  }

  // Apply gravity
  player.vy = Math.min(1150, player.vy + GRAVITY * clampedDt);

  // Move X & resolve solid blocks (van / crate)
  player.x += player.vx * clampedDt;
  player.x = Math.max(8, Math.min(def.width - player.w - 8, player.x));

  for (const plat of def.platforms) {
    if (plat.style === 'van' || plat.style === 'crate') {
      if (rectsOverlap(player, plat)) {
        if (player.vx > 0) {
          player.x = plat.x - player.w;
        } else if (player.vx < 0) {
          player.x = plat.x + plat.w;
        }
        player.vx = 0;
      }
    }
  }

  // Move Y & resolve platforms + ground
  const prevBottom = player.y + player.h;
  const wasOnGround = player.onGround;
  player.y += player.vy * clampedDt;
  player.onGround = false;

  for (const plat of def.platforms) {
    const horizOverlap =
      player.x + player.w - 6 > plat.x && player.x + 6 < plat.x + plat.w;
    if (!horizOverlap) continue;

    if (plat.style === 'van' || plat.style === 'crate') {
      if (rectsOverlap(player, plat)) {
        if (player.vy >= 0 && prevBottom <= plat.y + 14) {
          player.y = plat.y - player.h;
          player.vy = 0;
          player.onGround = true;
        } else if (player.vy < 0) {
          player.y = plat.y + plat.h;
          player.vy = 0;
        }
      }
    } else {
      // One-way platform from top
      if (
        player.vy >= 0 &&
        prevBottom <= plat.y + 12 &&
        player.y + player.h >= plat.y
      ) {
        player.y = plat.y - player.h;
        player.vy = 0;
        player.onGround = true;
      }
    }
  }

  if (player.y + player.h >= def.groundY) {
    player.y = def.groundY - player.h;
    player.vy = 0;
    player.onGround = true;
  }

  if (!wasOnGround && player.onGround) {
    soundEngine.playLand();
    spawnParticles(rt.particles, player.x + player.w / 2, player.y + player.h, '#94a3b8', 5, 65);
  }

  // Run cycle animation
  if (player.onGround && Math.abs(player.vx) > 25) {
    player.runCycle += (Math.abs(player.vx) / 36) * clampedDt;
  } else if (player.onGround) {
    player.runCycle = 0;
  }

  // Distance tracker (Level 2)
  if (def.hasDistanceTracker) {
    rt.distanceMeters = Math.min(
      def.totalMeters,
      Math.max(0, Math.floor((player.x - def.startX) / def.pixelsPerMeter))
    );
  }

  // Forgiving player hitbox
  const playerHitbox: Rect = {
    x: player.x + 7,
    y: player.y + 5,
    w: player.w - 14,
    h: player.h - 6,
  };

  // Coins pickup
  for (const coin of rt.coins) {
    if (coin.collected) continue;
    const dx = player.x + player.w / 2 - coin.x;
    const dy = player.y + player.h / 2 - coin.y;
    if (dx * dx + dy * dy <= 28 * 28) {
      coin.collected = true;
      rt.coinsCollected += 1;
      coinPickedUp += 1;
      soundEngine.playCoin();
      spawnParticles(rt.particles, coin.x, coin.y, '#fbbf24', 10, 120);
    }
  }

  // Patrolling guards / street police
  for (const guard of rt.guards) {
    guard.x += guard.vx * clampedDt;
    if (guard.x <= guard.minX) {
      guard.x = guard.minX;
      guard.vx = Math.abs(guard.vx);
      guard.facing = 1;
    } else if (guard.x + guard.w >= guard.maxX) {
      guard.x = guard.maxX - guard.w;
      guard.vx = -Math.abs(guard.vx);
      guard.facing = -1;
    }

    const guardHitbox: Rect = {
      x: guard.x + 6,
      y: guard.y + 6,
      w: guard.w - 12,
      h: guard.h - 6,
    };
    if (rectsOverlap(playerHitbox, guardHitbox)) {
      soundEngine.playAlarm();
      rt.shakeTimer = 0.35;
      return {
        coinPickedUp,
        levelCleared: false,
        gameOverReason:
          guard.variant === 'bank'
            ? 'Caught by a bank security guard!'
            : 'Caught by a street police officer!',
      };
    }
  }

  // Blinking Lasers
  for (const laser of def.lasers) {
    if (getLaserPhase(laser, rt.elapsed) === 'on') {
      const laserHitbox: Rect = {
        x: laser.x - 4,
        y: laser.y1,
        w: 8,
        h: laser.y2 - laser.y1,
      };
      if (rectsOverlap(playerHitbox, laserHitbox)) {
        soundEngine.playAlarm();
        rt.shakeTimer = 0.35;
        return {
          coinPickedUp,
          levelCleared: false,
          gameOverReason: 'Tripped a security laser alarm!',
        };
      }
    }
  }

  // Roadblocks
  for (const rb of def.roadblocks) {
    const rbHitbox: Rect = {
      x: rb.x + 5,
      y: rb.y + 5,
      w: rb.w - 10,
      h: rb.h - 5,
    };
    if (rectsOverlap(playerHitbox, rbHitbox)) {
      soundEngine.playAlarm();
      rt.shakeTimer = 0.35;
      return {
        coinPickedUp,
        levelCleared: false,
        gameOverReason: 'Crashed into a police roadblock!',
      };
    }
  }

  // Moving Cars & Bikes
  for (const v of rt.vehicles) {
    v.x += v.vx * clampedDt;
    if (v.x < v.minX) {
      v.x = v.maxX;
    } else if (v.x > v.maxX) {
      v.x = v.minX;
    }

    const vHitbox: Rect = {
      x: v.x + 6,
      y: v.y + 5,
      w: v.w - 12,
      h: v.h - 5,
    };
    if (rectsOverlap(playerHitbox, vHitbox)) {
      soundEngine.playAlarm();
      rt.shakeTimer = 0.35;
      return {
        coinPickedUp,
        levelCleared: false,
        gameOverReason:
          v.kind === 'bike'
            ? 'Hit by a speeding motorbike!'
            : 'Hit by oncoming city traffic!',
      };
    }
  }

  // Trailing Police Officer (Level 2)
  if (rt.trailingPolice.active) {
    const cop = rt.trailingPolice;
    const gap = player.x - (cop.x + cop.w);
    const speed = gap > 380 ? 352 : cop.baseSpeed;
    cop.x += speed * clampedDt;

    const copHitbox: Rect = {
      x: cop.x + 5,
      y: cop.y + 4,
      w: cop.w - 10,
      h: cop.h - 4,
    };
    if (rectsOverlap(playerHitbox, copHitbox)) {
      soundEngine.playAlarm();
      rt.shakeTimer = 0.4;
      return {
        coinPickedUp,
        levelCleared: false,
        gameOverReason: 'The pursuing officer caught up to Velu!',
      };
    }
  }

  // Overhead Helicopter Spotlight (Level 3)
  if (rt.helicopter.active) {
    const heli = rt.helicopter;
    heli.sweepTime += clampedDt;
    const desiredHeliX = Math.max(
      260,
      Math.min(def.width - 260, player.x + 120)
    );
    heli.x += (desiredHeliX - heli.x) * Math.min(1, 2.2 * clampedDt);
    heli.beamOriginX = heli.x - 10;
    heli.beamOriginY = heli.y + 18;
    heli.beamTargetX = heli.x + Math.sin(heli.sweepTime * 1.4) * 235;
    heli.beamTargetY = def.groundY;

    // Check if Velu is inside the spotlight cone and NOT shielded by an awning/van/crate
    const pcx = player.x + player.w / 2;
    const pcy = player.y + player.h / 2;
    const tY = Math.max(
      0,
      Math.min(1, (pcy - heli.beamOriginY) / (heli.beamTargetY - heli.beamOriginY))
    );
    const beamCenterAtPlayer =
      heli.beamOriginX + (heli.beamTargetX - heli.beamOriginX) * tY;
    const halfWidthAtPlayer = 12 + (heli.beamHalfWidth - 12) * tY;

    const inBeam = Math.abs(pcx - beamCenterAtPlayer) <= halfWidthAtPlayer;
    const shielded = def.platforms.some(
      (plat) =>
        plat.blocksSpotlight &&
        pcx >= plat.x - 4 &&
        pcx <= plat.x + plat.w + 4 &&
        pcy >= plat.y + 6
    );

    if (inBeam && !shielded) {
      const prevStep = Math.floor(heli.exposure * 4);
      heli.exposure = Math.min(1, heli.exposure + clampedDt * 2.25);
      const nextStep = Math.floor(heli.exposure * 4);
      if (nextStep > prevStep && heli.exposure < 1) {
        soundEngine.playSpotWarning();
      }
      if (heli.exposure >= 1) {
        soundEngine.playAlarm();
        rt.shakeTimer = 0.4;
        return {
          coinPickedUp,
          levelCleared: false,
          gameOverReason: 'Spotted by the police helicopter spotlight!',
        };
      }
    } else {
      heli.exposure = Math.max(0, heli.exposure - clampedDt * 1.7);
    }
  }

  // Update particles
  for (let i = rt.particles.length - 1; i >= 0; i--) {
    const pt = rt.particles[i];
    pt.x += pt.vx * clampedDt;
    pt.y += pt.vy * clampedDt;
    pt.vy += 320 * clampedDt;
    pt.life -= clampedDt;
    if (pt.life <= 0) {
      rt.particles.splice(i, 1);
    }
  }

  // Smooth camera follow with forward look-ahead
  const targetCam = Math.max(
    0,
    Math.min(def.width - CANVAS_WIDTH, player.x - CANVAS_WIDTH * 0.34)
  );
  rt.cameraX += (targetCam - rt.cameraX) * Math.min(1, 7.5 * clampedDt);

  // Check Goal reached
  if (rectsOverlap(playerHitbox, def.goal)) {
    if (def.requireAllCoins && rt.coinsCollected < def.coinsTarget) {
      rt.hintMessage = `Collect all ${def.coinsTarget} coins first (${rt.coinsCollected}/${def.coinsTarget})`;
      rt.hintTimer = 1.6;
    } else {
      soundEngine.playWin();
      spawnParticles(
        rt.particles,
        def.goal.x + def.goal.w / 2,
        def.goal.y + def.goal.h / 2,
        '#34d399',
        18,
        160
      );
      return {
        coinPickedUp,
        levelCleared: true,
        gameOverReason: null,
      };
    }
  }

  return {
    coinPickedUp,
    levelCleared: false,
    gameOverReason: null,
  };
}
