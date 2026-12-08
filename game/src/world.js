// The match simulation: players, ball, possession, kicks, goals and the clock. Pure state + step(),
// no drawing, so the screenshot scenes can play the real rules forward deterministically.
import { PITCH, PLAYER, BALL, KICK, FORMATION, NAMES, MATCH_SECONDS, TEAMS } from './config.js';
import { makeRng } from './random.js';

const X0 = PITCH.margin, X1 = PITCH.margin + PITCH.w, Y0 = PITCH.margin, Y1 = PITCH.margin + PITCH.h;
export const FIELD = { X0, X1, Y0, Y1, CX: (X0 + X1) / 2, CY: (Y0 + Y1) / 2 };

/** Home position of a formation slot for `team`, shifted with the ball like a real back line. */
export function homeSpot(team, slot, ball) {
  const f = FORMATION[slot];
  const dir = team === 0 ? 1 : -1;
  const own = team === 0 ? X0 : X1;
  const push = slot === 0 ? 0 : ((ball.x - FIELD.CX) / PITCH.w) * 0.45 * PITCH.w;
  let x = own + dir * f.x * PITCH.w + push;
  let y = Y0 + f.y * PITCH.h + (slot === 0 ? (ball.y - FIELD.CY) * 0.25 : (ball.y - FIELD.CY) * 0.3);
  x = Math.max(X0 + 20, Math.min(X1 - 20, x));
  y = Math.max(Y0 + 20, Math.min(Y1 - 20, y));
  return { x, y };
}

export function createWorld(seed = 1) {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let s = 0; s < FORMATION.length; s++) {
      players.push({ team: t, slot: s, role: FORMATION[s].role, name: NAMES[t][s], num: [1, 4, 5, 8, 9][s],
        x: 0, y: 0, vx: 0, vy: 0, face: t === 0 ? 0 : Math.PI, stamina: 1, cooldown: 0, human: false });
    }
  }
  const w = {
    rng: makeRng(seed), players, ball: { x: FIELD.CX, y: FIELD.CY, vx: 0, vy: 0, z: 0, owner: null, lastTouch: null },
    score: [0, 0], time: 0, phase: 'kickoff', phaseTimer: 1.2, kickoffTeam: 0, events: [],
    stats: { shots: [0, 0], passes: [0, 0], possession: [0, 0], tackles: [0, 0] },
    lastScorer: null, goals: [],
  };
  resetPositions(w);
  return w;
}

export function resetPositions(w) {
  const ball = w.ball;
  ball.x = FIELD.CX; ball.y = FIELD.CY; ball.vx = ball.vy = 0; ball.owner = null;
  for (const p of w.players) {
    const h = homeSpot(p.team, p.slot, ball);
    const own = p.team === 0 ? -1 : 1;
    p.x = Math.min(Math.max(h.x, X0 + 20), X1 - 20);
    if (own < 0) p.x = Math.min(p.x, FIELD.CX - 40); else p.x = Math.max(p.x, FIELD.CX + 40);
    p.y = h.y; p.vx = p.vy = 0;
    p.face = p.team === 0 ? 0 : Math.PI;
  }
  // The kicking-off team's striker stands on the ball.
  const k = w.players.find((p) => p.team === w.kickoffTeam && p.slot === 4);
  k.x = FIELD.CX + (w.kickoffTeam === 0 ? -22 : 22); k.y = FIELD.CY;
}

function emit(w, type, data = {}) { w.events.push({ type, ...data }); }

/** Kick the ball from player `p` toward angle `a` at `speed`; `lift` adds a little loft for long balls. */
export function kick(w, p, a, speed, kind) {
  const b = w.ball;
  if (p.cooldown > 0) return false;
  if (b.owner !== p && Math.hypot(b.x - p.x, b.y - p.y) > PLAYER.r + BALL.r + 8) return false;
  b.owner = null;
  b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed;
  b.z = kind === 'shot' ? 0.4 : 0.15;
  b.lastTouch = p;
  p.cooldown = KICK.cooldown;
  if (kind === 'shot') w.stats.shots[p.team]++;
  if (kind === 'pass') w.stats.passes[p.team]++;
  emit(w, 'kick', { kind, power: speed / KICK.shotMax });
  return true;
}

/** A standing tackle: win the ball off a nearby carrier, with a seeded chance that grows when close. */
export function tackle(w, p) {
  const b = w.ball, o = b.owner;
  if (!o || o.team === p.team || p.cooldown > 0) return false;
  const d = Math.hypot(o.x - p.x, o.y - p.y);
  p.cooldown = 0.5;
  if (d > KICK.tackleRange + PLAYER.r) return false;
  if (w.rng() < 0.75 - d / 120) {
    b.owner = p; b.lastTouch = p; w.stats.tackles[p.team]++;
    o.cooldown = 0.6;
    emit(w, 'tackle', {});
    return true;
  }
  return false;
}

/** Move a player toward a desired velocity with acceleration, sprint and stamina. */
export function steer(p, dx, dy, sprint, dt) {
  const len = Math.hypot(dx, dy);
  const want = sprint && p.stamina > 0.05 ? PLAYER.sprint : PLAYER.speed;
  const tx = len > 0.01 ? (dx / len) * want : 0, ty = len > 0.01 ? (dy / len) * want : 0;
  const ax = tx - p.vx, ay = ty - p.vy, al = Math.hypot(ax, ay), maxA = PLAYER.accel * dt;
  if (al > maxA) { p.vx += (ax / al) * maxA; p.vy += (ay / al) * maxA; } else { p.vx = tx; p.vy = ty; }
  p.stamina = sprint && len > 0.01 ? Math.max(0, p.stamina - PLAYER.staminaUse * dt) : Math.min(1, p.stamina + PLAYER.staminaRegen * dt);
  if (len > 0.01) p.face = Math.atan2(dy, dx);
}

export function step(w, dt, brains) {
  w.events.length = 0;
  if (w.phase === 'fulltime') return;
  if (w.phase === 'goal' || w.phase === 'kickoff') {
    w.phaseTimer -= dt;
    if (w.phaseTimer <= 0) {
      if (w.phase === 'goal') { resetPositions(w); w.phase = 'kickoff'; w.phaseTimer = 1.0; emit(w, 'whistle', {}); }
      else { w.phase = 'play'; emit(w, 'whistle', {}); }
    }
    if (w.phase !== 'play') { settle(w, dt); return; }
  }

  w.time += dt;
  if (w.time >= MATCH_SECONDS) { w.phase = 'fulltime'; emit(w, 'fulltime', {}); return; }

  for (const p of w.players) {
    p.cooldown = Math.max(0, p.cooldown - dt);
    brains(p, w, dt);
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = Math.max(X0 - 25, Math.min(X1 + 25, p.x));
    p.y = Math.max(Y0 - 25, Math.min(Y1 + 25, p.y));
  }
  separate(w);
  moveBall(w, dt);
  if (w.ball.owner) w.stats.possession[w.ball.owner.team] += dt;
}

/** Between whistles the players jog back to their spots. */
function settle(w, dt) {
  for (const p of w.players) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.85; p.vy *= 0.85;
  }
  if (!w.ball.owner) { w.ball.x += w.ball.vx * dt; w.ball.y += w.ball.vy * dt; w.ball.vx *= 0.95; w.ball.vy *= 0.95; }
}

function separate(w) {
  const ps = w.players, min = PLAYER.r * 2;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < min) { const push = (min - d) / 2, ux = dx / d, uy = dy / d; a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; }
  }
}

function moveBall(w, dt) {
  const b = w.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + Math.cos(o.face) * BALL.dribbleGap; b.y = o.y + Math.sin(o.face) * BALL.dribbleGap;
    b.vx = o.vx; b.vy = o.vy; b.z = 0;
  } else {
    b.x += b.vx * dt; b.y += b.vy * dt;
    const f = Math.pow(BALL.friction, dt * 60);
    b.vx *= f; b.vy *= f; b.z = Math.max(0, b.z - dt * 0.6);
    // Loose ball: the nearest player who can reach it controls it.
    let best = null, bd = PLAYER.r + BALL.r + 3;
    for (const p of w.players) {
      if (p.cooldown > 0.15 && p === b.lastTouch) continue;
      // Keepers reach further: arms and a dive.
      const d = Math.hypot(p.x - b.x, p.y - b.y) - (p.role === 'GK' ? 14 : 0);
      if (d < bd && b.z < 0.25) { bd = d; best = p; }
    }
    if (best) {
      const speed = Math.hypot(b.vx, b.vy);
      // Keepers catch; outfielders trap anything but a rocket.
      if (best.role === 'GK' || speed < 600 || w.rng() < 0.5) {
        if (b.lastTouch && b.lastTouch.team !== best.team && best.role === 'GK' && speed > 300) emit(w, 'save', { team: best.team });
        b.owner = best; b.lastTouch = best; emit(w, 'touch', {});
      } else { b.vx *= -0.4; b.vy *= -0.4; emit(w, 'deflect', {}); }
    }
  }
  // Goals and walls.
  const inMouth = Math.abs(b.y - FIELD.CY) < PITCH.goalW / 2 - BALL.r;
  if (b.x < X0 && inMouth) return goal(w, 1);
  if (b.x > X1 && inMouth) return goal(w, 0);
  if (b.x < X0 + BALL.r && !inMouth) { b.x = X0 + BALL.r; b.vx = Math.abs(b.vx) * 0.6; if (b.owner) b.owner = null; emit(w, 'wall', {}); }
  if (b.x > X1 - BALL.r && !inMouth) { b.x = X1 - BALL.r; b.vx = -Math.abs(b.vx) * 0.6; if (b.owner) b.owner = null; emit(w, 'wall', {}); }
  if (b.y < Y0 + BALL.r) { b.y = Y0 + BALL.r; b.vy = Math.abs(b.vy) * 0.6; if (b.owner) b.owner = null; emit(w, 'wall', {}); }
  if (b.y > Y1 - BALL.r) { b.y = Y1 - BALL.r; b.vy = -Math.abs(b.vy) * 0.6; if (b.owner) b.owner = null; emit(w, 'wall', {}); }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > BALL.maxSpeed) { b.vx *= BALL.maxSpeed / sp; b.vy *= BALL.maxSpeed / sp; }
}

function goal(w, team) {
  w.score[team]++;
  const scorer = w.ball.lastTouch && w.ball.lastTouch.team === team ? w.ball.lastTouch : null;
  w.lastScorer = scorer;
  w.goals.push({ team, name: scorer ? scorer.name : 'Own goal', minute: clockMinute(w.time) });
  w.ball.owner = null; w.ball.vx *= 0.2; w.ball.vy *= 0.2;
  w.phase = 'goal'; w.phaseTimer = 2.4; w.kickoffTeam = 1 - team;
  emit(w, 'goal', { team });
}

/** The match clock shown to the player: 150 real seconds read as 90 minutes. */
export function clockMinute(t) { return Math.min(90, Math.floor((t / MATCH_SECONDS) * 90)); }
export function clockText(t) {
  const s = Math.min(90 * 60, Math.floor((t / MATCH_SECONDS) * 90 * 60));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export const TEAM_INFO = TEAMS;
