// Riverside Five: the game loop, screens (title, match, goal, full time), the human's controls and
// the screenshot scenes (?shot=start|play|end&seed=N), which play the real match forward with AI on
// both sides so a screenshot shows what a match really looks like.
import { STEP, KICK, TEAMS } from './config.js';
import { createWorld, step, kick, tackle, steer, FIELD } from './world.js';
import { makeBrain } from './ai.js';
import { makeInput } from './input.js';
import { initAudio, playEvent, setMuted } from './audio.js';
import { VIEW, drawPitch, drawPlayers, drawBall, drawHud, drawBanner, drawTitle, drawFullTime } from './render.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

let scale = 1, offX = 0, offY = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  offX = (canvas.width - VIEW.w * scale) / 2; offY = (canvas.height - VIEW.h * scale) / 2;
}
addEventListener('resize', resize); resize();
const toWorld = (cx, cy) => { const dpr = window.devicePixelRatio || 1; return { x: (cx * dpr - offX) / scale, y: (cy * dpr - offY) / scale - 10 }; };
const input = makeInput(canvas, toWorld);

let difficulty = 1, screen = 'title', paused = false, muted = false, charge = 0, banner = 0;
let world = createWorld(seed), brain = makeBrain(difficulty);
let human = pickHuman(world);

function pickHuman(w) {
  for (const p of w.players) p.human = false;
  const b = w.ball;
  const mine = w.players.filter((p) => p.team === 0 && p.role !== 'GK').sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  mine[0].human = true;
  return mine[0];
}

function newMatch() { world = createWorld(seed + Math.floor(performance.now())); brain = makeBrain(difficulty); human = pickHuman(world); screen = 'match'; charge = 0; }

/** The human's player: move, sprint, pass, charge-and-release shots, tackle, switch. */
function humanBrain(p, w, dt) {
  if (!p.human) return brain(p, w, dt);
  const ax = input.axis();
  steer(p, ax.x, ax.y, input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'), dt);
  const b = w.ball, has = b.owner === p;
  if (input.pressed.has('Space') && has) {
    const mate = bestMate(p, w);
    if (mate) { kick(w, p, Math.atan2(mate.y + mate.vy * 0.25 - p.y, mate.x + mate.vx * 0.25 - p.x), Math.min(KICK.pass + Math.hypot(mate.x - p.x, mate.y - p.y) * 0.4, 760), 'pass'); }
  }
  const shooting = input.keys.has('KeyJ') || input.keys.has('Mouse');
  if (shooting && has) charge = Math.min(KICK.chargeTime * 1.15, charge + dt);
  if ((input.released.has('KeyJ') || input.released.has('Mouse')) && charge > 0) {
    if (has) {
      const aim = input.mouse && input.released.has('Mouse') ? input.mouse : { x: FIELD.X1, y: FIELD.CY };
      const pct = Math.min(1, charge / KICK.chargeTime);
      const wobble = charge > KICK.chargeTime ? (w.rng() - 0.5) * 0.5 : 0; // over-charged shots fly wild
      kick(w, p, Math.atan2(aim.y - p.y, aim.x - p.x) + wobble, KICK.shotMin + (KICK.shotMax - KICK.shotMin) * pct, 'shot');
    }
    charge = 0;
  }
  if (input.pressed.has('KeyK')) tackle(w, p);
}

function bestMate(p, w) {
  let best = null, bs = -1e9;
  for (const q of w.players) {
    if (q.team !== p.team || q === p) continue;
    const a = Math.atan2(q.y - p.y, q.x - p.x), facing = Math.cos(a - p.face), d = Math.hypot(q.x - p.x, q.y - p.y);
    const s = facing * 300 - d * 0.4;
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}

/** Hand control to the nearest outfielder when our team wins the ball or the player asks with Q. */
function autoSwitch(w) {
  const b = w.ball;
  if (b.owner && b.owner.team === 0 && !b.owner.human && b.owner.role !== 'GK') { human.human = false; human = b.owner; human.human = true; return; }
  if (input.pressed.has('KeyQ') || (!b.owner && Math.hypot(human.x - b.x, human.y - b.y) > 380)) human = pickHuman(w);
}

function update(dt) {
  if (input.pressed.has('KeyM')) { muted = !muted; setMuted(muted); }
  if (screen === 'title') {
    for (const [k, d] of [['Digit1', 0], ['Digit2', 1], ['Digit3', 2]]) if (input.pressed.has(k)) difficulty = d;
    if (input.pressed.has('Enter') || input.pressed.has('Mouse')) { initAudio(); newMatch(); playEvent({ type: 'whistle' }); }
    return;
  }
  if (screen === 'fulltime') { if (input.pressed.has('Enter')) newMatch(); return; }
  if (input.pressed.has('KeyP')) paused = !paused;
  if (paused) return;
  autoSwitch(world);
  step(world, dt, humanBrain);
  for (const e of world.events) {
    playEvent(e);
    if (e.type === 'goal') { banner = 2.4; announce(`Goal for ${TEAMS[e.team].name}! ${world.score[0]} to ${world.score[1]}`); }
    if (e.type === 'fulltime') { screen = 'fulltime'; announce(`Full time: ${world.score[0]} to ${world.score[1]}`); }
  }
  banner = Math.max(0, banner - dt);
}

function announce(text) { status.textContent = text; }

function draw(t) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#06120c'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, offX, offY + 10 * scale);
  drawPitch(g, t);
  drawPlayers(g, world);
  drawBall(g, world.ball);
  g.setTransform(scale, 0, 0, scale, offX, offY);
  drawHud(g, world, charge, difficulty);
  if (screen === 'title') drawTitle(g, difficulty);
  else if (screen === 'fulltime') drawFullTime(g, world);
  else if (world.phase === 'goal' && banner > 0) {
    const last = world.goals[world.goals.length - 1];
    drawBanner(g, 'GOAL!', `${last.name} · ${TEAMS[last.team].name} · ${last.minute}'`, TEAMS[last.team].shirt);
  } else if (paused) drawBanner(g, 'PAUSED', 'Press P to resume', '#f2d14b');
  else if (world.phase === 'kickoff' && world.time === 0) drawBanner(g, 'KICK-OFF', 'Kingfishers (teal) are yours · first to the ball', '#25c2b0');
}

// Screenshot scenes: deterministic, no human input, AI on both sides.
function runScene(name) {
  const ai = makeBrain(1);
  world = createWorld(seed);
  human = pickHuman(world);
  const play = (secs) => { for (let i = 0; i < secs / STEP; i++) { step(world, STEP, ai); if (world.phase === 'fulltime') break; } };
  if (name === 'start') { screen = 'title'; play(0.5); }
  else if (name === 'play') {
    screen = 'match';
    play(40);
    while (world.phase !== 'play' || !world.ball.owner || Math.abs(world.ball.x - FIELD.CX) > 330) play(STEP * 4);
    human.human = false; human = world.ball.owner.team === 0 ? world.ball.owner : pickHuman(world); human.human = true;
  } else if (name === 'goal') { screen = 'match'; while (world.phase !== 'goal') play(STEP); play(0.4); banner = 2; }
  else { screen = 'fulltime'; play(1e6); }
  draw(0);
}

let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  while (acc >= STEP) { update(STEP); input.endFrame(); acc -= STEP; }
  draw(now / 1000);
  requestAnimationFrame(frame);
}

if (shot) {
  runScene(shot);
  // A resize clears the canvas, so a frozen scene keeps redrawing itself.
  const still = () => { draw(0); requestAnimationFrame(still); };
  requestAnimationFrame(still);
}
else { announce('Riverside Five. Press Enter to kick off.'); requestAnimationFrame(frame); }
