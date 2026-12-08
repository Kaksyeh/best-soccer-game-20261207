// Sunset Strikers — rendering.
// Everything the player sees is drawn on one canvas: the pitch, the teams,
// the ball, the scoreboard, the menus and the celebrations. The game logic
// never draws; this module never moves anything.

import { VIEW_W, VIEW_H, HUD_H, STRIP_H, PITCH, GOAL, PLAYER_R, BALL_R, TEAM, DIFFICULTY } from './config.js';
import { goalCenterY } from './world.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 'bold'} ${size}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

// Button rectangles, shared with the game loop for hit testing.
export function layoutButtons(state) {
  const diffs = ['friendly', 'club', 'pro'];
  const buttons = {};
  const bw = 170;
  const bh = 48;
  const gap = 20;
  const total = bw * 3 + gap * 2;
  const x0 = (VIEW_W - total) / 2;
  diffs.forEach((d, i) => {
    buttons[d] = { x: x0 + i * (bw + gap), y: 462, w: bw, h: bh };
  });
  buttons.play = { x: VIEW_W / 2 - 150, y: 556, w: 300, h: 64 };
  buttons.again = { x: VIEW_W / 2 - 150, y: 556, w: 300, h: 64 };
  return buttons;
}

function drawButton(ctx, rect, label, active, hover) {
  ctx.save();
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = active ? '#ffd23e' : hover ? '#3a4763' : '#232c42';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = active ? '#ff7a1a' : '#4a5878';
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 20, active ? '#1a1206' : '#f2f5fa', 'bold');
  ctx.restore();
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Striped grass.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Boundary and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty and goal boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), y + h / 2 - 150, 150, 300);
    ctx.strokeRect(Math.min(bx, bx + dir * 64), y + h / 2 - 92, 64, 184);
    ctx.beginPath();
    ctx.arc(bx + dir * 104, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [x, y, 0],
    [x + w, y, Math.PI / 2],
    [x + w, y + h, Math.PI],
    [x, y + h, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // Goals: frame plus netting outside the pitch edge.
  const cy = goalCenterY();
  const half = GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - half, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(gx, gx + dir * GOAL.depth), cy - half, GOAL.depth, GOAL.mouth);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    for (let i = 1; i < 4; i++) {
      const ny = cy - half + (GOAL.mouth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, gx + dir * GOAL.depth), ny);
      ctx.lineTo(Math.max(gx, gx + dir * GOAL.depth), ny);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const nx = gx + dir * (GOAL.depth / 3) * i;
      ctx.beginPath();
      ctx.moveTo(nx, cy - half);
      ctx.lineTo(nx, cy + half);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAM[p.team];
    const isGk = p.role === 'gk';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player ring and marker.
    if (state.phase === 'play' && p.id === state.controlledId) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER_R - 26);
      ctx.lineTo(p.x + 6, p.y - PLAYER_R - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = isGk ? team.gkColor : team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = team.dark;
    ctx.stroke();
    // Direction tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.dirX * (PLAYER_R - 2), p.y + p.dirY * (PLAYER_R - 2));
    ctx.stroke();
    // Number.
    text(ctx, String(p.num), p.x, p.y + 0.5, 12, isGk ? '#20242e' : '#ffffff', 'bold');
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail for hard shots.
  for (const t of b.trail) {
    ctx.fillStyle = `rgba(255,255,255,${(t.life / 0.22) * 0.35})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 5, BALL_R, BALL_R * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#9aa3b2';
  ctx.stroke();
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x + 3, b.y + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx, state, now) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#232c42';
  ctx.fillRect(0, HUD_H - 2, VIEW_W, 2);
  text(ctx, 'SUNSET STRIKERS', 24, HUD_H / 2, 20, '#ffd23e', 'bold', 'left');
  const cx = VIEW_W / 2;
  text(ctx, TEAM.home.short, cx - 118, HUD_H / 2, 20, TEAM.home.color, 'bold');
  text(ctx, `${state.score.home}`, cx - 62, HUD_H / 2, 30, '#ffffff', 'bold');
  text(ctx, ':', cx, HUD_H / 2, 28, '#8a94a8', 'bold');
  text(ctx, `${state.score.away}`, cx + 62, HUD_H / 2, 30, '#ffffff', 'bold');
  text(ctx, TEAM.away.short, cx + 118, HUD_H / 2, 20, TEAM.away.color, 'bold');
  text(ctx, clockText(state.clock), cx + 210, HUD_H / 2, 24, '#ffffff', 'bold');
  if (state.phase === 'play') {
    const pulse = 0.55 + 0.45 * Math.sin(now / 180);
    ctx.fillStyle = `rgba(74,222,128,${pulse})`;
    ctx.beginPath();
    ctx.arc(cx + 262, HUD_H / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'LIVE', cx + 292, HUD_H / 2, 14, '#4ade80', 'bold', 'left');
  }
  const diffLabel = DIFFICULTY[state.difficulty].label;
  text(ctx, `${diffLabel}  ·  ${state.muted ? 'Muted (M)' : 'Sound on (M)'}`, VIEW_W - 24, HUD_H / 2, 15, '#8a94a8', 'bold', 'right');
}

function drawStrip(ctx) {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, VIEW_H - STRIP_H, VIEW_W, STRIP_H);
  text(
    ctx,
    'WASD / arrows — move    Space — shoot / tackle    Shift — sprint    P — pause    R — restart    M — mute',
    VIEW_W / 2,
    VIEW_H - STRIP_H / 2,
    15,
    '#8a94a8',
    'bold'
  );
}

function drawBanner(ctx, title, sub, color, pop) {
  const s = pop < 1 ? 0.7 + 0.3 * pop : 1;
  ctx.save();
  ctx.translate(VIEW_W / 2, 330);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(11,14,20,0.55)';
  rr(ctx, -260, -70, 520, 140, 18);
  ctx.fill();
  text(ctx, title, 0, -18, 64, color, 'bold');
  if (sub) text(ctx, sub, 0, 38, 24, '#ffffff', 'bold');
  ctx.restore();
}

function drawTitle(ctx, state, now) {
  // Sunset sky.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#2b1055');
  grad.addColorStop(0.55, '#c94b7c');
  grad.addColorStop(0.85, '#ff7a1a');
  grad.addColorStop(1, '#ffd23e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun.
  const glow = ctx.createRadialGradient(960, 250, 10, 960, 250, 190);
  glow.addColorStop(0, 'rgba(255,210,62,0.9)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(760, 50, 400, 400);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(960, 250, 82, 0, Math.PI * 2);
  ctx.fill();
  // Skyline silhouettes.
  ctx.fillStyle = '#1d0b33';
  const skyline = [0, 90, 60, 130, 40, 110, 70, 150, 55, 100, 80, 140, 60, 95, 50];
  let sx = 0;
  for (const hgt of skyline) {
    ctx.fillRect(sx, 640 - hgt, 86, hgt + 160);
    sx += 86;
  }
  // Title.
  text(ctx, 'SUNSET', VIEW_W / 2, 170, 92, '#ffffff', 'bold');
  text(ctx, 'STRIKERS', VIEW_W / 2, 262, 92, '#ffd23e', 'bold');
  text(ctx, 'Three minutes. Two teams. One sunset. Outscore the Teal Tide.', VIEW_W / 2, 340, 22, '#ffffff', 'bold');
  const btns = layoutButtons(state);
  text(ctx, 'Difficulty', VIEW_W / 2, 440, 18, '#ffe9c4', 'bold');
  for (const d of ['friendly', 'club', 'pro']) {
    drawButton(ctx, btns[d], DIFFICULTY[d].label, state.difficulty === d, false);
  }
  drawButton(ctx, btns.play, '▶  PLAY', false, false);
  text(
    ctx,
    'Move: WASD or arrows   ·   Shoot / tackle: Space   ·   Sprint: Shift   ·   Pause: P   ·   Restart: R',
    VIEW_W / 2,
    660,
    17,
    '#ffe9c4',
    'bold'
  );
  text(ctx, 'A make.fun entry — built from scratch, no network, no copied game.', VIEW_W / 2, 700, 14, 'rgba(255,233,196,0.75)', 'bold');
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(11,14,20,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'FULL TIME', VIEW_W / 2, 190, 72, '#ffffff', 'bold');
  text(
    ctx,
    `${TEAM.home.short}  ${state.score.home}  :  ${state.score.away}  ${TEAM.away.short}`,
    VIEW_W / 2,
    300,
    44,
    '#ffd23e',
    'bold'
  );
  const result =
    state.score.home > state.score.away
      ? 'Sunset Strikers win the sunset!'
      : state.score.away > state.score.home
        ? 'Teal Tide take this one. Rematch?'
        : "Dead level — a draw under the sunset.";
  text(ctx, result, VIEW_W / 2, 380, 26, '#ffffff', 'bold');
  const btns = layoutButtons(state);
  drawButton(ctx, btns.again, '↻  PLAY AGAIN', false, false);
  text(ctx, 'Press Enter or click Play Again for a rematch.', VIEW_W / 2, 660, 17, '#8a94a8', 'bold');
}

export function drawGame(ctx, state, now) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.phase === 'title') {
    drawTitle(ctx, state, now);
    return;
  }
  drawPitch(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawParticles(ctx, state);
  drawHUD(ctx, state, now);
  drawStrip(ctx);

  if (state.phase === 'kickoff') {
    const pop = Math.min(1, state.phaseT * 4);
    drawBanner(ctx, 'KICK OFF', `${TEAM[state.kickoffTeam].name} to start`, '#ffffff', pop);
  } else if (state.phase === 'goal') {
    const pop = Math.min(1, state.phaseT * 5);
    const scorer = state.goalScorer || 'home';
    drawBanner(ctx, 'GOAL!', TEAM[scorer].name, TEAM[scorer].color, pop);
  } else if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(11,14,20,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawBanner(ctx, 'PAUSED', 'Press P to resume', '#ffffff', 1);
  } else if (state.phase === 'fulltime') {
    drawFullTime(ctx, state);
  }
}
