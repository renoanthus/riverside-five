// Riverside Five: every tunable number in one place.
export const PITCH = { w: 1200, h: 720, margin: 60, goalW: 150, goalDepth: 36, boxW: 170, boxH: 340, circleR: 90 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 150;           // real seconds per match, shown on the clock as 90 minutes
export const PLAYER = { r: 15, speed: 175, sprint: 245, accel: 1100, staminaUse: 0.35, staminaRegen: 0.18 };
export const BALL = { r: 8, friction: 0.986, maxSpeed: 900, dribbleGap: 21 };
export const KICK = { pass: 520, shotMin: 560, shotMax: 880, chargeTime: 0.8, tackleRange: 30, cooldown: 0.35 };

export const TEAMS = [
  { id: 0, name: 'Riverside Kingfishers', short: 'KFS', shirt: '#25c2b0', trim: '#0b4b52', keeper: '#f2d14b', text: '#04201f' },
  { id: 1, name: 'Ashgate Ember Foxes', short: 'EMB', shirt: '#f0743a', trim: '#5a1f0d', keeper: '#a78bfa', text: '#2a0c02' },
];

// Formation as fractions of the team's own half-to-full pitch (x: 0 own goal -> 1 opponent goal).
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.3 },
  { role: 'DF', x: 0.24, y: 0.7 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.66, y: 0.42 },
];

export const NAMES = [
  ['Ondo', 'Mareth', 'Silvan', 'Tobi', 'Kade'],
  ['Brann', 'Ruel', 'Ivo', 'Petra', 'Lasko'],
];
