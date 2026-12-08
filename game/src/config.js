// Tunables for Striker's Hour: a 5-a-side match on a 1280x720 logical field.
export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };
export const PITCH = { x: 70, y: 112, w: 1140, h: 496 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;
export const GOAL = { mouth: 190, depth: 30 };
export const GOAL_TOP = PITCH_CY - GOAL.mouth / 2;
export const GOAL_BOTTOM = PITCH_CY + GOAL.mouth / 2;
export const MATCH_SECONDS = 120;
export const BALL_R = 9;
export const PLAYER_R = 16;
export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;
export const TEAMS = [
  { name: 'EMBER', color: '#e5484d', dark: '#8f2327', trim: '#ffffff', gk: '#ffd60a' },
  { name: 'AZURE', color: '#3a86ff', dark: '#1d4fb0', trim: '#ffffff', gk: '#f2f2f2' },
];
