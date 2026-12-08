// Sunset Strikers — the world: teams, formations, match state.
// Owns the state object every other module reads: players, ball, score,
// clock and phase. Nothing here draws or listens to input.

import { PITCH, GOAL, FORMATION, MATCH_SECONDS, TEAM } from './config.js';

export function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

// The x of the goal line the given team defends.
export function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

// The x of the goal the given team attacks.
export function attackGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

export function buildTeams(state) {
  state.players = [];
  for (const team of ['home', 'away']) {
    FORMATION.forEach((spot, i) => {
      const fx = team === 'home' ? spot.fx : 1 - spot.fx;
      const x = PITCH.x + fx * PITCH.w;
      const y = PITCH.y + spot.fy * PITCH.h;
      state.players.push({
        id: state.players.length,
        team,
        role: spot.role,
        num: spot.num,
        x,
        y,
        hx: x, // home (formation) position, for drifting back
        hy: y,
        vx: 0,
        vy: 0,
        dirX: team === 'home' ? 1 : -1,
        dirY: 0,
        stamina: 100,
        canSprint: true,
        kickCd: 0,
        tackleCd: 0,
        lungeT: 0,
        lungeX: 0,
        lungeY: 0,
      });
    });
  }
}

export function createGame(difficulty) {
  const state = {
    difficulty: difficulty || 'club',
    phase: 'title', // title | kickoff | play | goal | fulltime | paused
    prevPhase: 'play',
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    goalScorer: null,
    kickoffTeam: 'home',
    players: [],
    ball: { x: 0, y: 0, vx: 0, vy: 0, trail: [], lastTouch: null },
    particles: [],
    controlledId: 5,
    muted: false,
    shot: null,
  };
  buildTeams(state);
  resetForKickoff(state, 'home');
  // resetForKickoff leaves the match at kickoff; a fresh game opens on the
  // title screen until the player presses Play.
  state.phase = 'title';
  state.phaseT = 0;
  return state;
}

// Put everyone back in formation and the ball on the centre spot.
export function resetForKickoff(state, kickoffTeam) {
  state.kickoffTeam = kickoffTeam;
  for (const p of state.players) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0;
    p.vy = 0;
    p.dirX = p.team === 'home' ? 1 : -1;
    p.dirY = 0;
    p.kickCd = 0;
    p.tackleCd = 0;
    p.lungeT = 0;
    p.stamina = 100;
    p.canSprint = true;
  }
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = goalCenterY();
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trail = [];
  state.ball.lastTouch = null;
  state.particles = [];
  state.phase = 'kickoff';
  state.phaseT = 0;
  state.goalScorer = null;
  // The home forward starts closest to the ball, so they are controlled.
  state.controlledId = state.players.find((p) => p.team === 'home' && p.role === 'fw').id;
}

export function startMatch(state) {
  state.score.home = 0;
  state.score.away = 0;
  state.clock = MATCH_SECONDS;
  resetForKickoff(state, 'home');
}

export function nearestPlayer(state, x, y, team, excludeGk) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (team && p.team !== team) continue;
    if (excludeGk && p.role === 'gk') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// The player currently dribbling the ball, if the ball is slow and close
// enough to a player to be under control. Fast balls are loose.
export function ballCarrier(state, dribbleRadius, dribbleSpeed) {
  const b = state.ball;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > dribbleSpeed) return null;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < dribbleRadius && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function teamOf(state, team) {
  return state.players.filter((p) => p.team === team);
}

export function teamName(team) {
  return TEAM[team].name;
}
