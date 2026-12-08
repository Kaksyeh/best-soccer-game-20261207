// Sunset Strikers — ball physics and player contact.
// Moves the ball with friction, bounces it off the pitch walls and the goal
// posts, lets players dribble a slow ball, and calls a goal when the ball
// crosses a goal line inside the mouth. Returns the scoring team, or null.

import { PITCH, GOAL, PLAYER_R, BALL_R, TUNING } from './config.js';
import { goalCenterY } from './world.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Posts stand at the four corners of the two goal mouths.
function posts() {
  const cy = goalCenterY();
  const half = GOAL.mouth / 2;
  return [
    { x: PITCH.x, y: cy - half },
    { x: PITCH.x, y: cy + half },
    { x: PITCH.x + PITCH.w, y: cy - half },
    { x: PITCH.x + PITCH.w, y: cy + half },
  ];
}

export function stepPhysics(state, dt, onBounce) {
  const b = state.ball;
  const cy = goalCenterY();

  // Integrate and apply friction.
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const damp = Math.exp(-TUNING.ballFriction * dt);
  b.vx *= damp;
  b.vy *= damp;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > TUNING.ballMaxSpeed) {
    b.vx = (b.vx / speed) * TUNING.ballMaxSpeed;
    b.vy = (b.vy / speed) * TUNING.ballMaxSpeed;
  }

  // Fast-ball trail for the renderer.
  if (speed > 480) {
    b.trail.push({ x: b.x, y: b.y, life: 0.22 });
  }
  for (const t of b.trail) t.life -= dt;
  b.trail = b.trail.filter((t) => t.life > 0);

  // Top and bottom walls always bounce.
  if (b.y < PITCH.y + BALL_R) {
    b.y = PITCH.y + BALL_R;
    b.vy = Math.abs(b.vy) * 0.7;
    if (onBounce) onBounce();
  } else if (b.y > PITCH.y + PITCH.h - BALL_R) {
    b.y = PITCH.y + PITCH.h - BALL_R;
    b.vy = -Math.abs(b.vy) * 0.7;
    if (onBounce) onBounce();
  }

  const inMouth = Math.abs(b.y - cy) < GOAL.mouth / 2;

  // Left edge: a goal for the away team when the ball crosses the line
  // inside the mouth; otherwise it bounces, or rattles in the net.
  if (b.x < PITCH.x + BALL_R) {
    if (inMouth) {
      if (b.x < PITCH.x - 2) return 'away';
      if (b.x < PITCH.x - GOAL.depth + BALL_R) {
        b.x = PITCH.x - GOAL.depth + BALL_R;
        b.vx = Math.abs(b.vx) * 0.6;
      }
    } else {
      b.x = PITCH.x + BALL_R;
      b.vx = Math.abs(b.vx) * 0.7;
      if (onBounce) onBounce();
    }
  }
  // Right edge: a goal for the home team.
  if (b.x > PITCH.x + PITCH.w - BALL_R) {
    if (inMouth) {
      if (b.x > PITCH.x + PITCH.w + 2) return 'home';
      if (b.x > PITCH.x + PITCH.w + GOAL.depth - BALL_R) {
        b.x = PITCH.x + PITCH.w + GOAL.depth - BALL_R;
        b.vx = -Math.abs(b.vx) * 0.6;
      }
    } else {
      b.x = PITCH.x + PITCH.w - BALL_R;
      b.vx = -Math.abs(b.vx) * 0.7;
      if (onBounce) onBounce();
    }
  }

  // Goal posts: small hard circles the ball bounces off.
  for (const post of posts()) {
    const dx = b.x - post.x;
    const dy = b.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + 4;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      b.x = post.x + nx * min;
      b.y = post.y + ny * min;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.vx *= 0.8;
        b.vy *= 0.8;
        if (onBounce) onBounce();
      }
    }
  }

  // Players and the ball.
  const ballSpeed = Math.hypot(b.vx, b.vy);
  for (const p of state.players) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER_R + BALL_R;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      if (ballSpeed < TUNING.dribbleSpeed) {
        // Slow ball: it sticks just ahead of the player and travels with them.
        const ahead = PLAYER_R + BALL_R - 3;
        b.x = p.x + p.dirX * ahead;
        b.y = p.y + p.dirY * ahead;
        b.vx = p.vx * 0.92;
        b.vy = p.vy * 0.92;
        b.lastTouch = p;
      } else {
        // Fast ball: push it out and deflect it off the player.
        b.x = p.x + nx * min;
        b.y = p.y + ny * min;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 1.6 * dot * nx;
          b.vy -= 1.6 * dot * ny;
          b.vx += p.vx * 0.25;
          b.vy += p.vy * 0.25;
        }
        b.lastTouch = p;
      }
    }
  }

  // Players push each other apart so they never overlap.
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const c = ps[j];
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        c.x += nx * push;
        c.y += ny * push;
      }
    }
  }

  // Keep players inside the pitch.
  for (const p of ps) {
    p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  }

  return null;
}

// Move a player by a velocity for one step, keeping them on the pitch.
export function movePlayer(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const sp = Math.hypot(player.vx, player.vy);
  if (sp > 1) {
    player.dirX = player.vx / sp;
    player.dirY = player.vy / sp;
  }
  player.x = clamp(player.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  player.y = clamp(player.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

// A kick: the ball flies toward (aimX, aimY) at kick power. Returns true
// when the player was close enough to strike it.
export function kickBall(state, player, aimX, aimY) {
  if (player.kickCd > 0) return false;
  const b = state.ball;
  const d = Math.hypot(b.x - player.x, b.y - player.y);
  if (d > TUNING.dribbleRadius + 8) return false;
  const dx = aimX - b.x;
  const dy = aimY - b.y;
  const len = Math.hypot(dx, dy) || 1;
  b.vx = (dx / len) * TUNING.kickPower;
  b.vy = (dy / len) * TUNING.kickPower;
  b.lastTouch = player;
  player.kickCd = TUNING.kickCooldown;
  return true;
}

// A tackle: a short lunge toward the ball, and a poke that knocks a loose
// ball free in the direction the tackler is running.
export function tackle(state, player) {
  if (player.tackleCd > 0) return false;
  player.tackleCd = TUNING.tackleCooldown;
  const b = state.ball;
  const dx = b.x - player.x;
  const dy = b.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  player.lungeT = 0.18;
  player.lungeX = (dx / d) * 430;
  player.lungeY = (dy / d) * 430;
  if (d < TUNING.tackleRange + 6) {
    const mx = player.dirX;
    const my = player.dirY;
    b.vx = mx * 320 + player.vx * 0.4;
    b.vy = my * 320 + player.vy * 0.4;
    b.lastTouch = player;
    return true;
  }
  return false;
}
