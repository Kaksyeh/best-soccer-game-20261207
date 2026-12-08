// Sunset Strikers — team AI.
// The away team chases, dribbles, passes and shoots; goalkeepers on both
// sides guard their line and dive at fast balls; home teammates drift back
// to formation and support. The controlled home player is moved by the
// player, never by this module.

import { PITCH, GOAL, TUNING, DIFFICULTY } from './config.js';
import { goalCenterY, attackGoalX, ownGoalX, nearestPlayer, ballCarrier } from './world.js';
import { movePlayer, kickBall } from './physics.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Steer a player toward a target point at a given speed.
function seek(state, player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  player.vx = (dx / d) * s;
  player.vy = (dy / d) * s;
  movePlayer(player, dt);
}

// A goalkeeper shuffles along the goal line tracking the ball, and dives
// when a fast ball comes at the goal.
function stepGoalkeeper(state, gk, dt, diff) {
  const b = state.ball;
  const cy = goalCenterY();
  const lineX = ownGoalX(gk.team) + (gk.team === 'home' ? 16 : -16);
  const targetY = clamp(b.y, cy - GOAL.mouth / 2 + 12, cy + GOAL.mouth / 2 - 12);
  const ballComing =
    Math.hypot(b.vx, b.vy) > 320 &&
    ((gk.team === 'home' && b.vx < 0) || (gk.team === 'away' && b.vx > 0));
  const distToBall = Math.hypot(b.x - gk.x, b.y - gk.y);
  if (ballComing && distToBall < 220 * diff.gkSkill) {
    seek(state, gk, b.x, b.y, TUNING.playerSpeed * 1.25 * diff.gkSkill, dt);
  } else {
    seek(state, gk, lineX, targetY, TUNING.playerSpeed * 0.75, dt);
  }
}

function stepAwayOutfield(state, p, dt, diff, carrier) {
  const b = state.ball;
  const cy = goalCenterY();
  const goalX = attackGoalX('away');
  const speed = TUNING.playerSpeed * diff.aiSpeed;

  if (carrier === p) {
    // Dribble at the home goal; shoot when close, pass when crowded.
    const distGoal = Math.hypot(goalX - p.x, cy - p.y);
    const nearestFoe = nearestPlayer(state, p.x, p.y, 'home', true);
    const pressure = nearestFoe ? Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y) : 999;
    if (distGoal < TUNING.shootRange && p.kickCd <= 0) {
      const err = (Math.random() * 2 - 1) * GOAL.mouth * 0.5 * diff.shootError;
      kickBall(state, p, goalX, cy + err);
      return;
    }
    if (pressure < 70 && Math.random() < diff.passiness * dt * 3) {
      // Pass to the teammate with the most space around them.
      let bestMate = null;
      let bestSpace = -1;
      for (const mate of state.players) {
        if (mate.team !== 'away' || mate === p || mate.role === 'gk') continue;
        const foe = nearestPlayer(state, mate.x, mate.y, 'home', true);
        const space = foe ? Math.hypot(foe.x - mate.x, foe.y - mate.y) : 999;
        if (space > bestSpace) {
          bestSpace = space;
          bestMate = mate;
        }
      }
      if (bestMate && p.kickCd <= 0) {
        const dx = bestMate.x - b.x;
        const dy = bestMate.y - b.y;
        const len = Math.hypot(dx, dy) || 1;
        b.vx = (dx / len) * TUNING.passSpeed;
        b.vy = (dy / len) * TUNING.passSpeed;
        b.lastTouch = p;
        p.kickCd = TUNING.kickCooldown;
        return;
      }
    }
    seek(state, p, goalX, cy + (p.y - cy) * 0.3, speed * 0.92, dt);
    return;
  }

  // No ball: chase it when closest, otherwise hold a shifted formation spot.
  const closestAway = nearestPlayer(state, b.x, b.y, 'away', true);
  if (closestAway === p && Math.hypot(b.vx, b.vy) < TUNING.dribbleSpeed) {
    seek(state, p, b.x, b.y, speed, dt);
  } else {
    const shiftX = (b.x - (PITCH.x + PITCH.w / 2)) * 0.28;
    const shiftY = (b.y - cy) * 0.18;
    seek(state, p, p.hx + shiftX, p.hy + shiftY, speed * 0.8, dt);
  }
}

function stepHomeMate(state, p, dt) {
  const b = state.ball;
  const cy = goalCenterY();
  // Teammates hold formation, drifting a little toward the play.
  const shiftX = (b.x - (PITCH.x + PITCH.w / 2)) * 0.12;
  const shiftY = (b.y - cy) * 0.1;
  seek(state, p, p.hx + shiftX, p.hy + shiftY, TUNING.playerSpeed * 0.8, dt);
}

export function stepAI(state, dt) {
  const diff = DIFFICULTY[state.difficulty];
  const carrier = ballCarrier(state, TUNING.dribbleRadius, TUNING.dribbleSpeed);
  for (const p of state.players) {
    if (p.id === state.controlledId) continue;
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.role === 'gk') {
      stepGoalkeeper(state, p, dt, diff);
    } else if (p.team === 'away') {
      stepAwayOutfield(state, p, dt, diff, carrier);
    } else {
      stepHomeMate(state, p, dt);
    }
  }
}
