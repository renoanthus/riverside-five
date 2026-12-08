// Drawing: a floodlit pitch seen from above, kits, ball with shadow, a broadcast-style scoreboard and
// clock, and the title, goal and full-time screens. Everything is drawn with canvas paths: no images.
import { PITCH, PLAYER, BALL, TEAMS, KICK } from './config.js';
import { FIELD, clockText } from './world.js';

export const VIEW = { w: PITCH.w + PITCH.margin * 2, h: PITCH.h + PITCH.margin * 2 + 70 };
const TOP = 70; // scoreboard band above the pitch

export function drawPitch(g, t) {
  g.fillStyle = '#0d2a1a'; g.fillRect(0, 0, VIEW.w, VIEW.h);
  // Mown stripes.
  const stripes = 14, sw = PITCH.w / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? '#2f8f46' : '#2a8240';
    g.fillRect(FIELD.X0 + i * sw, FIELD.Y0, sw + 1, PITCH.h);
  }
  // Floodlight pools.
  for (const [x, y] of [[FIELD.X0, FIELD.Y0], [FIELD.X1, FIELD.Y0], [FIELD.X0, FIELD.Y1], [FIELD.X1, FIELD.Y1]]) {
    const r = g.createRadialGradient(x, y, 0, x, y, 520);
    r.addColorStop(0, 'rgba(255,255,230,0.10)'); r.addColorStop(1, 'rgba(255,255,230,0)');
    g.fillStyle = r; g.fillRect(FIELD.X0, FIELD.Y0, PITCH.w, PITCH.h);
  }
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3;
  g.strokeRect(FIELD.X0, FIELD.Y0, PITCH.w, PITCH.h);
  line(g, FIELD.CX, FIELD.Y0, FIELD.CX, FIELD.Y1);
  g.beginPath(); g.arc(FIELD.CX, FIELD.CY, PITCH.circleR, 0, Math.PI * 2); g.stroke();
  dot(g, FIELD.CX, FIELD.CY, 4);
  for (const side of [0, 1]) {
    const x = side ? FIELD.X1 - PITCH.boxW : FIELD.X0;
    g.strokeRect(x, FIELD.CY - PITCH.boxH / 2, PITCH.boxW, PITCH.boxH);
    const sx = side ? FIELD.X1 - 70 : FIELD.X0;
    g.strokeRect(sx, FIELD.CY - 85, 70, 170);
    dot(g, side ? FIELD.X1 - 120 : FIELD.X0 + 120, FIELD.CY, 4);
    g.beginPath();
    g.arc(side ? FIELD.X1 - 120 : FIELD.X0 + 120, FIELD.CY, 80, side ? Math.PI * 0.72 : -Math.PI * 0.28, side ? Math.PI * 1.28 : Math.PI * 0.28);
    g.stroke();
    // Corner arcs.
    for (const y of [FIELD.Y0, FIELD.Y1]) { g.beginPath(); g.arc(side ? FIELD.X1 : FIELD.X0, y, 14, 0, Math.PI * 2); g.stroke(); }
  }
  for (const side of [0, 1]) drawGoal(g, side, t);
  // Advertising boards with the two clubs' names.
  g.font = '600 13px system-ui, sans-serif'; g.textAlign = 'center';
  for (let i = 0; i < 6; i++) {
    const x = FIELD.X0 + 60 + i * (PITCH.w - 120) / 5;
    g.fillStyle = i % 2 ? '#123c2a' : '#0f3324'; g.fillRect(x - 90, FIELD.Y1 + 20, 180, 22);
    g.fillStyle = i % 2 ? TEAMS[1].shirt : TEAMS[0].shirt;
    g.fillText(i % 2 ? 'ASHGATE · EMBER FOXES' : 'RIVERSIDE · KINGFISHERS', x, FIELD.Y1 + 36);
  }
}

function drawGoal(g, side, t) {
  const x = side ? FIELD.X1 : FIELD.X0 - PITCH.goalDepth, y = FIELD.CY - PITCH.goalW / 2;
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, y, PITCH.goalDepth, PITCH.goalW);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1;
  for (let i = 0; i <= PITCH.goalW; i += 10) line(g, x, y + i, x + PITCH.goalDepth, y + i + Math.sin(t * 2 + i) * 0.5);
  for (let i = 0; i <= PITCH.goalDepth; i += 9) line(g, x + i, y, x + i, y + PITCH.goalW);
  g.strokeStyle = '#ffffff'; g.lineWidth = 5;
  const mouth = side ? FIELD.X1 : FIELD.X0;
  line(g, mouth, y, mouth, y + PITCH.goalW);
  g.lineWidth = 3; g.strokeRect(x, y, PITCH.goalDepth, PITCH.goalW);
}

export function drawPlayers(g, w, humanTeam) {
  const sorted = [...w.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    g.fillStyle = 'rgba(0,0,0,0.28)'; ellipse(g, p.x + 4, p.y + 6, PLAYER.r, PLAYER.r * 0.6);
    if (p.human) {
      g.strokeStyle = '#fff7a8'; g.lineWidth = 3;
      g.beginPath(); g.arc(p.x, p.y, PLAYER.r + 7, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#fff7a8';
      g.beginPath(); g.moveTo(p.x, p.y - PLAYER.r - 14); g.lineTo(p.x - 7, p.y - PLAYER.r - 24); g.lineTo(p.x + 7, p.y - PLAYER.r - 24); g.fill();
    }
    g.fillStyle = p.role === 'GK' ? team.keeper : team.shirt;
    g.beginPath(); g.arc(p.x, p.y, PLAYER.r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = team.trim; g.lineWidth = 3; g.stroke();
    // Facing notch.
    g.fillStyle = team.trim;
    g.beginPath(); g.arc(p.x + Math.cos(p.face) * (PLAYER.r - 4), p.y + Math.sin(p.face) * (PLAYER.r - 4), 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = team.text; g.font = 'bold 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(p.num), p.x, p.y + 1);
    if (p.human) {
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(p.x - 22, p.y + PLAYER.r + 6, 44, 5);
      g.fillStyle = p.stamina > 0.3 ? '#9ef01a' : '#ff6b6b'; g.fillRect(p.x - 22, p.y + PLAYER.r + 6, 44 * p.stamina, 5);
    }
  }
  g.textBaseline = 'alphabetic';
}

export function drawBall(g, b) {
  const lift = b.z * 18;
  g.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(g, b.x + 3 + lift * 0.4, b.y + 4 + lift * 0.4, BALL.r, BALL.r * 0.6);
  const y = b.y - lift;
  g.fillStyle = '#fbfbf5'; g.beginPath(); g.arc(b.x, y, BALL.r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1d1d1d'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#1d1d1d'; g.beginPath();
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + b.x * 0.05; const px = b.x + Math.cos(a) * 3.2, py = y + Math.sin(a) * 3.2; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.fill();
}

export function drawHud(g, w, charge, difficulty) {
  // Broadcast scoreboard.
  const cx = VIEW.w / 2;
  g.fillStyle = '#081510'; g.fillRect(0, 0, VIEW.w, PITCH.margin - 6);
  roundRect(g, cx - 270, 8, 540, 40, 8, '#0f1f2b');
  roundRect(g, cx - 270, 8, 180, 40, 8, TEAMS[0].shirt);
  roundRect(g, cx + 90, 8, 180, 40, 8, TEAMS[1].shirt);
  g.font = '800 17px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = TEAMS[0].text; g.fillText(TEAMS[0].short + '  KINGFISHERS', cx - 180, 28);
  g.fillStyle = TEAMS[1].text; g.fillText('EMBER FOXES  ' + TEAMS[1].short, cx + 180, 28);
  g.fillStyle = '#ffffff'; g.font = '800 26px system-ui, sans-serif';
  g.fillText(`${w.score[0]} – ${w.score[1]}`, cx, 28);
  roundRect(g, cx - 46, 50, 92, 22, 6, '#f2d14b');
  g.fillStyle = '#1a1300'; g.font = '700 14px ui-monospace, Menlo, monospace';
  g.fillText(clockText(w.time), cx, 61);
  g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = '600 12px system-ui, sans-serif';
  g.fillText(['EASY', 'NORMAL', 'HARD'][difficulty] + ' · M mute · P pause', 16, 28);
  // Shot power meter.
  if (charge > 0) {
    const pct = Math.min(1, charge / KICK.chargeTime);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(16, VIEW.h - 34, 200, 14);
    g.fillStyle = pct < 0.85 ? '#f2d14b' : '#ff5d5d'; g.fillRect(16, VIEW.h - 34, 200 * pct, 14);
    g.fillStyle = '#fff'; g.fillText('SHOT POWER', 224, VIEW.h - 23);
  }
  g.textBaseline = 'alphabetic';
}

export function drawBanner(g, title, sub, color) {
  g.fillStyle = 'rgba(5,15,12,0.72)'; g.fillRect(0, VIEW.h / 2 - 70, VIEW.w, 130);
  g.fillStyle = color; g.fillRect(0, VIEW.h / 2 - 70, VIEW.w, 4); g.fillRect(0, VIEW.h / 2 + 56, VIEW.w, 4);
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '900 54px system-ui, sans-serif';
  g.fillText(title, VIEW.w / 2, VIEW.h / 2 + 4);
  g.font = '600 20px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText(sub, VIEW.w / 2, VIEW.h / 2 + 38);
}

export function drawTitle(g, difficulty) {
  g.fillStyle = 'rgba(4,14,10,0.78)'; g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.textAlign = 'center';
  g.fillStyle = TEAMS[0].shirt; g.font = '900 76px system-ui, sans-serif'; g.fillText('RIVERSIDE FIVE', VIEW.w / 2, 230);
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '600 22px system-ui, sans-serif';
  g.fillText('Kingfishers vs Ember Foxes · five-a-side under the floodlights', VIEW.w / 2, 272);
  const rows = [
    ['WASD / Arrows', 'run'], ['Shift', 'sprint (uses stamina)'], ['Space', 'pass to the teammate you face'],
    ['Hold J or Mouse', 'charge and release a shot (aims at the mouse)'], ['K', 'slide tackle'], ['Q', 'switch to the player nearest the ball'],
  ];
  g.font = '600 18px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    const y = 340 + i * 34;
    roundRect(g, VIEW.w / 2 - 300, y - 22, 190, 30, 6, '#173a2b');
    g.fillStyle = '#f2d14b'; g.textAlign = 'center'; g.fillText(k, VIEW.w / 2 - 205, y);
    g.fillStyle = '#e8f5ee'; g.textAlign = 'left'; g.fillText(v, VIEW.w / 2 - 90, y);
  });
  g.textAlign = 'center';
  ['EASY', 'NORMAL', 'HARD'].forEach((d, i) => {
    const x = VIEW.w / 2 - 160 + i * 160;
    roundRect(g, x - 65, 560, 130, 40, 8, i === difficulty ? '#f2d14b' : '#173a2b');
    g.fillStyle = i === difficulty ? '#1a1300' : '#e8f5ee'; g.font = '800 18px system-ui, sans-serif'; g.fillText(d, x, 587);
  });
  g.fillStyle = '#ffffff'; g.font = '800 26px system-ui, sans-serif';
  g.fillText('Press ENTER or click to kick off  ·  1 / 2 / 3 choose difficulty', VIEW.w / 2, 660);
}

export function drawFullTime(g, w) {
  g.fillStyle = 'rgba(4,14,10,0.84)'; g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.textAlign = 'center'; g.fillStyle = '#f2d14b'; g.font = '900 30px system-ui, sans-serif';
  g.fillText('FULL TIME', VIEW.w / 2, 150);
  g.font = '900 96px system-ui, sans-serif';
  g.fillStyle = TEAMS[0].shirt; g.fillText(String(w.score[0]), VIEW.w / 2 - 110, 260);
  g.fillStyle = '#fff'; g.fillText('–', VIEW.w / 2, 260);
  g.fillStyle = TEAMS[1].shirt; g.fillText(String(w.score[1]), VIEW.w / 2 + 110, 260);
  const verdict = w.score[0] > w.score[1] ? 'Kingfishers win!' : w.score[0] < w.score[1] ? 'Ember Foxes win' : 'Honours even';
  g.fillStyle = '#fff'; g.font = '700 28px system-ui, sans-serif'; g.fillText(verdict, VIEW.w / 2, 310);
  // Match stats.
  const total = w.stats.possession[0] + w.stats.possession[1] || 1;
  const rows = [
    ['Possession', Math.round((w.stats.possession[0] / total) * 100) + '%', Math.round((w.stats.possession[1] / total) * 100) + '%'],
    ['Shots', w.stats.shots[0], w.stats.shots[1]], ['Passes', w.stats.passes[0], w.stats.passes[1]], ['Tackles won', w.stats.tackles[0], w.stats.tackles[1]],
  ];
  g.font = '600 20px system-ui, sans-serif';
  rows.forEach(([label, a, b], i) => {
    const y = 380 + i * 38;
    roundRect(g, VIEW.w / 2 - 260, y - 25, 520, 32, 6, '#12301f');
    g.fillStyle = TEAMS[0].shirt; g.textAlign = 'left'; g.fillText(String(a), VIEW.w / 2 - 240, y);
    g.fillStyle = '#e8f5ee'; g.textAlign = 'center'; g.fillText(label, VIEW.w / 2, y);
    g.fillStyle = TEAMS[1].shirt; g.textAlign = 'right'; g.fillText(String(b), VIEW.w / 2 + 240, y);
  });
  g.textAlign = 'center'; g.font = '600 17px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.8)';
  const scorers = w.goals.map((s) => `${s.name} ${s.minute}'`).join('   ·   ') || 'No goals';
  g.fillText('Goals: ' + scorers, VIEW.w / 2, 560);
  g.fillStyle = '#fff'; g.font = '800 24px system-ui, sans-serif'; g.fillText('Press ENTER for a rematch', VIEW.w / 2, 640);
}

function line(g, a, b, c, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
function dot(g, x, y, r) { g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function ellipse(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
function roundRect(g, x, y, w, h, r, fill) { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
export { TOP };
