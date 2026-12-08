// Sunset Strikers — game loop and match flow.
// Wires input, AI, physics and rendering together, runs the match phases,
// and stages scenes for screenshots (?shot=kickoff|play|goal|fulltime).

import { VIEW_W, VIEW_H, MATCH_SECONDS, TUNING, DIFFICULTY, GOAL } from './config.js';
import { createGame, startMatch, resetForKickoff, nearestPlayer, ballCarrier, goalCenterY, attackGoalX } from './world.js';
import { createInput } from './input.js';
import { stepPhysics, movePlayer, kickBall, tackle } from './physics.js';
import { stepAI } from './ai.js';
import { drawGame, layoutButtons } from './render.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const sounds = new SoundBank();
const state = createGame('club');

function inRect(p, r) {
  return p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function spawnConfetti(x, y) {
  const colors = ['#ffd23e', '#ff7a1a', '#ffffff', '#14b8a6', '#ff4d6d'];
  for (let i = 0; i < 130; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 320,
      vy: -Math.random() * 260 - 40,
      rot: Math.random() * Math.PI,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length],
      life: 1.6 + Math.random() * 0.8,
      maxLife: 2.4,
    });
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 480 * dt;
    p.rot += dt * 4;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function onGoal(scorer) {
  state.score[scorer] += 1;
  state.goalScorer = scorer;
  state.phase = 'goal';
  state.phaseT = 0;
  const gx = scorer === 'home' ? VIEW_W - 40 : 40;
  spawnConfetti(gx, goalCenterY());
  sounds.cheer();
  sounds.horn();
}

// The controlled player runs with the keys; Space shoots or tackles.
function stepControlled(dt) {
  const p = state.players[state.controlledId];
  if (!p) return;
  p.kickCd = Math.max(0, p.kickCd - dt);
  p.tackleCd = Math.max(0, p.tackleCd - dt);

  if (p.lungeT > 0) {
    p.lungeT -= dt;
    p.vx = p.lungeX;
    p.vy = p.lungeY;
    movePlayer(p, dt);
    return;
  }

  const mv = input.moveVector();
  const sprinting =
    input.anyDown(['ShiftLeft', 'ShiftRight']) && p.canSprint && (mv.x !== 0 || mv.y !== 0);
  if (sprinting) {
    p.stamina -= TUNING.staminaDrain * dt;
    if (p.stamina <= 0) {
      p.stamina = 0;
      p.canSprint = false;
    }
  } else {
    p.stamina = Math.min(100, p.stamina + TUNING.staminaRegen * dt);
    if (!p.canSprint && p.stamina > TUNING.staminaFloor) p.canSprint = true;
  }
  const speed = TUNING.playerSpeed * (sprinting ? TUNING.sprintMult : 1);
  p.vx = mv.x * speed;
  p.vy = mv.y * speed;
  movePlayer(p, dt);

  if (input.isDown('Space') || input.isDown('KeyK')) {
    const carrier = ballCarrier(state, TUNING.dribbleRadius, TUNING.dribbleSpeed);
    if (carrier === p) {
      const aimY =
        goalCenterY() +
        (input.isDown('KeyW') || input.isDown('ArrowUp') ? -42 : 0) +
        (input.isDown('KeyS') || input.isDown('ArrowDown') ? 42 : 0);
      if (kickBall(state, p, attackGoalX('home'), aimY)) sounds.kick();
    } else {
      if (tackle(state, p)) sounds.kick();
    }
  }
}

// The controlled shirt switches to the home outfield player nearest the
// ball, and snaps to the carrier whenever a home player has it.
function autoSwitch() {
  const carrier = ballCarrier(state, TUNING.dribbleRadius, TUNING.dribbleSpeed);
  if (carrier && carrier.team === 'home' && carrier.role !== 'gk') {
    state.controlledId = carrier.id;
    return;
  }
  const cur = state.players[state.controlledId];
  const nearest = nearestPlayer(state, state.ball.x, state.ball.y, 'home', true);
  if (!nearest) return;
  const dNear = Math.hypot(nearest.x - state.ball.x, nearest.y - state.ball.y);
  const dCur = cur ? Math.hypot(cur.x - state.ball.x, cur.y - state.ball.y) : Infinity;
  if (nearest.id !== state.controlledId && dNear < dCur - 24) {
    state.controlledId = nearest.id;
  }
}

function update(dt) {
  state.phaseT += dt;
  updateParticles(dt);

  if (state.phase === 'title') {
    const click = input.consumeClick();
    const btns = layoutButtons(state);
    if (click) {
      sounds.ensure();
      for (const d of ['friendly', 'club', 'pro']) {
        if (inRect(click, btns[d])) {
          state.difficulty = d;
          sounds.click();
        }
      }
      if (inRect(click, btns.play)) {
        sounds.click();
        startMatch(state);
      }
    }
    if (input.isDown('Enter') || input.isDown('Space')) {
      sounds.ensure();
      startMatch(state);
    }
    return;
  }

  if (state.phase === 'fulltime') {
    const click = input.consumeClick();
    const btns = layoutButtons(state);
    if ((click && inRect(click, btns.again)) || input.isDown('Enter')) {
      sounds.click();
      startMatch(state);
    }
    return;
  }

  if (state.phase === 'paused') {
    input.consumeClick();
    if (input.isDown('KeyP') && !update._pHeld) {
      state.phase = state.prevPhase;
    }
    update._pHeld = input.isDown('KeyP');
    return;
  }

  // One-shot keys, edge-triggered through a small held-state memory.
  const pDown = input.isDown('KeyP');
  if (pDown && !update._pHeld && (state.phase === 'play' || state.phase === 'kickoff' || state.phase === 'goal')) {
    state.prevPhase = state.phase;
    state.phase = 'paused';
    update._pHeld = true;
    return;
  }
  update._pHeld = pDown;

  const rDown = input.isDown('KeyR');
  if (rDown && !update._rHeld && state.phase !== 'title') {
    startMatch(state);
    update._rHeld = true;
    return;
  }
  update._rHeld = rDown;

  const mDown = input.isDown('KeyM');
  if (mDown && !update._mHeld) {
    state.muted = !state.muted;
    sounds.setMuted(state.muted);
  }
  update._mHeld = mDown;

  if (state.phase === 'kickoff') {
    if (state.phaseT >= TUNING.kickoffPause) {
      state.phase = 'play';
      state.phaseT = 0;
      sounds.whistle(1);
    }
    return;
  }

  if (state.phase === 'goal') {
    if (state.phaseT >= TUNING.goalCelebrate) {
      const conceding = state.goalScorer === 'home' ? 'away' : 'home';
      resetForKickoff(state, conceding);
    }
    return;
  }

  if (state.phase === 'play') {
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      state.phaseT = 0;
      sounds.whistle(3);
      return;
    }
    autoSwitch();
    stepControlled(dt);
    stepAI(state, dt);
    const scorer = stepPhysics(state, dt, () => sounds.bounce());
    if (scorer) onGoal(scorer);
  }
}

// Deterministic scene setups for the maker's screenshots: real renders of
// the real game code, staged through a URL parameter.
function applyShot(shot) {
  state.shot = shot;
  if (shot === 'kickoff') {
    startMatch(state);
  } else if (shot === 'play') {
    startMatch(state);
    state.phase = 'play';
    state.phaseT = 0;
    state.clock = 134;
    state.score.home = 1;
    state.score.away = 0;
    // A live moment: the home forward has just received the ball on the
    // edge of the area and is driving at the Teal Tide goal.
    const fw = state.players.find((p) => p.team === 'home' && p.role === 'fw');
    fw.x = 830;
    fw.y = 390;
    state.controlledId = fw.id;
    state.ball.x = 862;
    state.ball.y = 396;
    state.ball.vx = 150;
    state.ball.vy = -30;
    state.ball.lastTouch = fw;
    for (const p of state.players) {
      if (p === fw) continue;
      p.x += (Math.random() - 0.5) * 80;
      p.y += (Math.random() - 0.5) * 60;
    }
  } else if (shot === 'goal') {
    startMatch(state);
    state.phase = 'goal';
    state.phaseT = 0.8;
    state.clock = 87;
    state.score.home = 2;
    state.score.away = 1;
    state.goalScorer = 'home';
    state.ball.x = VIEW_W - 52;
    state.ball.y = goalCenterY() + 12;
    state.ball.vx = 0;
    state.ball.vy = 0;
    spawnConfetti(VIEW_W - 40, goalCenterY());
  } else if (shot === 'fulltime') {
    startMatch(state);
    state.phase = 'fulltime';
    state.phaseT = 0;
    state.clock = 0;
    state.score.home = 3;
    state.score.away = 2;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) applyShot(shot);

// Test hooks for the maker's own verification (used by the play-test, not
// by players). They call the same code paths the game itself uses.
window.__sunset = {
  state,
  version: 'sunset-1',
  startMatch: () => startMatch(state),
  scoreGoal: (team) => onGoal(team),
  setClock: (s) => {
    state.clock = s;
  },
};

let last = performance.now();
let firstFrame = true;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  update(dt);
  drawGame(ctx, state, now);
  if (firstFrame) {
    firstFrame = false;
    canvas.setAttribute('data-ready', '1');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
