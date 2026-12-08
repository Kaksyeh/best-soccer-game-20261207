// Sunset Strikers — configuration and constants.
// One place for every number that shapes the game: the pitch, the teams,
// the match length, the physics feel and the three difficulty levels.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HUD_H = 64;
export const STRIP_H = 36;

export const PITCH = { x: 40, y: 104, w: 1200, h: 656 };
export const GOAL = { mouth: 150, depth: 26 };
export const PLAYER_R = 13;
export const BALL_R = 8;
export const MATCH_SECONDS = 180;

export const TEAM = {
  home: {
    name: 'Sunset Strikers',
    short: 'SUN',
    color: '#ff7a1a',
    dark: '#b65400',
    trim: '#ffd23e',
    gkColor: '#ffd23e',
  },
  away: {
    name: 'Teal Tide',
    short: 'TEA',
    color: '#14b8a6',
    dark: '#0a6e63',
    trim: '#a7f3ea',
    gkColor: '#e8ecf1',
  },
};

export const DIFFICULTY = {
  friendly: { label: 'Friendly', aiSpeed: 0.8, shootError: 0.5, passiness: 0.3, gkSkill: 0.7 },
  club: { label: 'Club', aiSpeed: 1.0, shootError: 0.26, passiness: 0.55, gkSkill: 0.9 },
  pro: { label: 'Pro', aiSpeed: 1.15, shootError: 0.13, passiness: 0.75, gkSkill: 1.1 },
};

// Formation spots: fx is the fraction across the pitch from the team's own
// goal line (0) to the opponent's (1); fy is the fraction down the pitch.
export const FORMATION = [
  { role: 'gk', num: 1, fx: 0.04, fy: 0.5 },
  { role: 'df', num: 2, fx: 0.24, fy: 0.27 },
  { role: 'df', num: 3, fx: 0.24, fy: 0.73 },
  { role: 'mf', num: 4, fx: 0.48, fy: 0.28 },
  { role: 'mf', num: 5, fx: 0.48, fy: 0.72 },
  { role: 'fw', num: 6, fx: 0.7, fy: 0.5 },
];

export const TUNING = {
  playerSpeed: 235, // px per second, base run speed
  sprintMult: 1.38,
  staminaDrain: 32, // per second while sprinting
  staminaRegen: 20, // per second while not sprinting
  staminaFloor: 25, // must recover past this before sprinting again
  ballFriction: 0.55, // exponential damping per second
  ballMaxSpeed: 900,
  dribbleRadius: 26, // ball is controlled while this close and slow
  dribbleSpeed: 330, // ball faster than this cannot be caught
  kickPower: 660,
  kickCooldown: 0.4,
  tackleRange: 34,
  tackleCooldown: 0.8,
  passSpeed: 430,
  shootRange: 340,
  goalCelebrate: 2.6, // seconds of celebration before the next kickoff
  kickoffPause: 1.4, // seconds the kickoff banner shows
};
