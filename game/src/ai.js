// Team AI: every computer-run player picks one job each frame (keep goal, press the ball, carry it,
// support, hold shape) from where the ball and the other players are. The human's player is skipped.
import { PITCH, KICK, PLAYER } from './config.js';
import { FIELD, homeSpot, kick, tackle, steer } from './world.js';

/** Difficulty scales reaction and shooting accuracy: 0 easy, 1 normal, 2 hard. */
export function makeBrain(difficulty = 1) {
  const err = [0.22, 0.12, 0.05][difficulty];
  const press = [1, 2, 2][difficulty];
  return function brain(p, w, dt) {
    if (p.human) return;
    const b = w.ball;
    const dir = p.team === 0 ? 1 : -1;
    const goalX = p.team === 0 ? FIELD.X1 : FIELD.X0;
    const ownGoalX = p.team === 0 ? FIELD.X0 : FIELD.X1;

    if (b.owner === p) return carry(p, w, dt, dir, goalX, err);

    if (p.role === 'GK') return keep(p, w, dt, ownGoalX, dir);

    // The closest one or two players press the ball; the rest keep their shape.
    const mates = w.players.filter((q) => q.team === p.team && q.role !== 'GK');
    mates.sort((a, c) => dist(a, b) - dist(c, b));
    const rank = mates.indexOf(p);
    const ours = b.owner && b.owner.team === p.team;
    if (!ours && rank < press) {
      const lead = Math.min(0.35, dist(p, b) / 600);
      steer(p, b.x + b.vx * lead - p.x, b.y + b.vy * lead - p.y, dist(p, b) < 220, dt);
      if (b.owner && dist(p, b.owner) < KICK.tackleRange + PLAYER.r) tackle(w, p);
      return;
    }
    const h = homeSpot(p.team, p.slot, b);
    // In possession, runners push up to give a passing option.
    const tx = ours ? h.x + dir * 110 : h.x, ty = h.y;
    const dx = tx - p.x, dy = ty - p.y;
    if (Math.hypot(dx, dy) > 12) steer(p, dx, dy, false, dt); else steer(p, 0, 0, false, dt);
  };
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function keep(p, w, dt, ownGoalX, dir) {
  const b = w.ball;
  const tx = ownGoalX + dir * 26;
  // Read the shot: where a ball moving toward goal will cross the keeper's line.
  let aimY = b.y;
  if (!b.owner && b.vx * dir < -80) {
    const tHit = (tx - b.x) / b.vx;
    if (tHit > 0 && tHit < 1.2) aimY = b.y + b.vy * tHit;
  }
  const ty = Math.max(FIELD.CY - PITCH.goalW / 2 + 6, Math.min(FIELD.CY + PITCH.goalW / 2 - 6, aimY));
  // Come out for a loose, slow ball in the box; otherwise hold the line and dive across it.
  const inBox = Math.abs(b.x - ownGoalX) < PITCH.boxW * 0.7 && Math.abs(b.y - FIELD.CY) < PITCH.boxH / 2;
  if (inBox && !b.owner && Math.hypot(b.vx, b.vy) < 250) steer(p, b.x - p.x, b.y - p.y, true, dt);
  else steer(p, (tx - p.x) * 3, (ty - p.y) * 3, true, dt);
}

function carry(p, w, dt, dir, goalX, err) {
  const toGoal = Math.hypot(goalX - p.x, FIELD.CY - p.y);
  const rng = w.rng;
  // Shoot from range at the far corner, a little off by the difficulty's error.
  if (toGoal < 260 && p.cooldown <= 0) {
    const corner = FIELD.CY + (p.y < FIELD.CY ? 1 : -1) * (PITCH.goalW / 2 - 22);
    // Longer shots and tighter angles are harder to place.
    const spread = err * 2 + toGoal / 1400 + Math.abs(p.y - FIELD.CY) / 1600;
    const a = Math.atan2(corner - p.y, goalX - p.x) + (rng() - 0.5) * spread * 2;
    kick(w, p, a, KICK.shotMin + (KICK.shotMax - KICK.shotMin) * (0.55 + rng() * 0.45), 'shot');
    return;
  }
  // Under pressure: pass to the most open teammate ahead.
  const near = w.players.filter((q) => q.team !== p.team && dist(q, p) < 70).length;
  if ((near > 0 || rng() < 0.004) && p.cooldown <= 0) {
    let best = null, bestScore = -1e9;
    for (const q of w.players) {
      if (q.team !== p.team || q === p || q.role === 'GK') continue;
      const ahead = (q.x - p.x) * dir;
      const open = Math.min(...w.players.filter((o) => o.team !== p.team).map((o) => dist(o, q)));
      const s = ahead * 0.6 + open - dist(p, q) * 0.25;
      if (s > bestScore) { bestScore = s; best = q; }
    }
    if (best) {
      const lead = 0.25;
      const a = Math.atan2(best.y + best.vy * lead - p.y, best.x + best.vx * lead - p.x) + (rng() - 0.5) * err;
      kick(w, p, a, Math.min(KICK.pass + dist(p, best) * 0.4, 760), 'pass');
      return;
    }
  }
  // Dribble toward goal, drifting away from the nearest defender.
  let ay = FIELD.CY - p.y;
  const threat = w.players.filter((q) => q.team !== p.team).sort((a, c) => dist(a, p) - dist(c, p))[0];
  if (threat && dist(threat, p) < 120) ay += (p.y > threat.y ? 1 : -1) * 160;
  steer(p, (goalX - p.x), ay * 0.6, toGoal < 500, dt);
}
