// Rendering: a top-down arena sheet with pebbled ice, painted house rings,
// granite stones with coloured handles, brush trails, aim guide, power
// meter and the scoreboard that always shows end, hammer and score.

import { SHEET, STONE_RADIUS, TEAMS, VIEW } from './config.js';
import { distanceToButton } from './rules.js';

// Deterministic speckle so the ice looks the same every frame.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const ICE_SPECKLES = (() => {
  const rand = seededRandom(20261229);
  return Array.from({ length: 900 }, () => ({
    x: SHEET.left + rand() * (SHEET.right - SHEET.left),
    y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
    r: 0.6 + rand() * 1.7,
    a: 0.04 + rand() * 0.1,
  }));
})();

export function drawArena(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#0d2138');
  bg.addColorStop(0.55, '#0a1828');
  bg.addColorStop(1, '#06101e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Arena glow pools above the sheet.
  for (const gx of [300, 640, 980]) {
    const glow = ctx.createRadialGradient(gx, 70, 10, gx, 70, 340);
    glow.addColorStop(0, 'rgba(140,200,255,0.20)');
    glow.addColorStop(1, 'rgba(140,200,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - 340, 0, 680, 420);
  }
}

export function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  // Boards around the ice.
  ctx.fillStyle = '#123a5e';
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,210,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ice surface with a lengthwise sheen.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.45, '#f4faff');
  ice.addColorStop(1, '#d3e7f7');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fill();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();
  // Flooded-ice streaks running the length of the sheet.
  for (let i = 0; i < 26; i++) {
    const y = top + (i / 26) * (bottom - top);
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(120,170,220,0.045)';
    ctx.fillRect(left, y, right - left, (bottom - top) / 26);
  }
  // Pebbled texture.
  for (const dot of ICE_SPECKLES) {
    ctx.fillStyle = `rgba(90,140,190,${dot.a})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawHouse(ctx);
  drawSheetLines(ctx);
  ctx.restore();

  // Club name along the far board.
  ctx.fillStyle = 'rgba(200,230,255,0.75)';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(30,80,140,0.35)';
  ctx.fillText('A U R O R A   C U R L I N G   C L U B', 430, bottom - 14);
}

function drawHouse(ctx) {
  const { houseX: cx, houseY: cy, ringRadii } = SHEET;
  const ringColours = ['#1d6fb8', '#f7fbff', '#d7263d', '#f7fbff'];
  ringRadii.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,90,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  // Button.
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5e';
  ctx.fill();
}

function drawSheetLines(ctx) {
  const { left, right, top, bottom, centerY, hackX, nearHogX, farHogX, houseX } = SHEET;
  ctx.lineWidth = 2;
  // Centre line.
  ctx.strokeStyle = 'rgba(30,80,140,0.45)';
  line(ctx, left, centerY, right, centerY);
  // Hog lines (red) and tee / back lines.
  ctx.strokeStyle = 'rgba(215,38,61,0.75)';
  ctx.lineWidth = 4;
  line(ctx, nearHogX, top, nearHogX, bottom);
  line(ctx, farHogX, top, farHogX, bottom);
  ctx.strokeStyle = 'rgba(30,80,140,0.55)';
  ctx.lineWidth = 2;
  line(ctx, houseX, top, houseX, bottom);                    // tee line
  line(ctx, houseX + SHEET.houseRadius, top, houseX + SHEET.houseRadius, bottom); // back line
  line(ctx, left, top, left, bottom);
  // Hacks: the footholds the thrower pushes from.
  ctx.fillStyle = '#22384f';
  for (const dy of [-16, 16]) {
    roundRect(ctx, hackX - 26, centerY + dy - 6, 34, 12, 4);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(30,80,140,0.8)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', farHogX, top + 18);
  ctx.fillText('HOUSE', houseX, top + 18);
}

export function drawStone(ctx, stone, isShotStone) {
  if (stone.out) return;
  const team = TEAMS[stone.team];
  const r = STONE_RADIUS;
  // Contact shadow.
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 5, r * 0.98, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,40,70,0.30)';
  ctx.fill();
  if (isShotStone) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,205,60,0.95)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Granite body.
  const granite = ctx.createRadialGradient(
    stone.x - r * 0.4, stone.y - r * 0.45, r * 0.15,
    stone.x, stone.y, r);
  granite.addColorStop(0, '#f2f5f8');
  granite.addColorStop(0.55, '#c3ccd6');
  granite.addColorStop(1, '#7e8b99');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,85,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Running band.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(70,90,115,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Handle: coloured grip rotating with the stone's turn.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = team.handleDark;
  ctx.fill();
  const grip = ctx.createLinearGradient(-r * 0.5, 0, r * 0.5, 0);
  grip.addColorStop(0, team.handleDark);
  grip.addColorStop(0.5, team.handle);
  grip.addColorStop(1, team.handleDark);
  ctx.fillStyle = grip;
  roundRect(ctx, -r * 0.52, -r * 0.20, r * 1.04, r * 0.40, r * 0.20);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(r * 0.34, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Specular highlight.
  ctx.beginPath();
  ctx.ellipse(stone.x - r * 0.38, stone.y - r * 0.48, r * 0.30, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
}

/** Fading white streaks + ice spray where the broom has been working. */
export function drawBrushTrail(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.size * 2.1, p.size * 0.55, p.angle, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha * 0.85})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(190,225,255,${alpha * 0.8})`;
    ctx.fill();
  }
}

/** The broom itself, sweeping side to side just ahead of the stone. */
export function drawBroom(ctx, stone, timeMs) {
  const sweep = Math.sin(timeMs / 55) * 16;
  const bx = stone.x + STONE_RADIUS + 15;
  const by = stone.y + sweep;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(0.5 + Math.sin(timeMs / 55) * 0.35);
  ctx.fillStyle = '#8a5a2b';
  roundRect(ctx, -3, -52, 6, 52, 3);
  ctx.fill();
  const head = ctx.createLinearGradient(-16, 0, 16, 0);
  head.addColorStop(0, '#d7263d');
  head.addColorStop(0.5, '#ff5a70');
  head.addColorStop(1, '#a3122a');
  ctx.fillStyle = head;
  roundRect(ctx, -17, -4, 34, 13, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = -14; i <= 14; i += 4) ctx.fillRect(i, 8, 2, 6);
  ctx.restore();
}

/** Dotted predicted path while aiming. */
export function drawAimGuide(ctx, path) {
  ctx.save();
  path.forEach((point, i) => {
    if (i % 2) return;
    const t = i / Math.max(1, path.length - 1);
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.4 - t * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(18,58,94,${0.55 - t * 0.3})`;
    ctx.fill();
  });
  const end = path[path.length - 1];
  if (end) {
    ctx.beginPath();
    ctx.arc(end.x, end.y, STONE_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(18,58,94,0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawScoreboard(ctx, state) {
  const { end, endsTotal, score, hammer, stonesLeft, turnTeam } = state;
  ctx.save();
  // Board.
  const board = ctx.createLinearGradient(0, 10, 0, 84);
  board.addColorStop(0, 'rgba(10,32,56,0.96)');
  board.addColorStop(1, 'rgba(6,20,38,0.96)');
  ctx.fillStyle = board;
  roundRect(ctx, 240, 8, 800, 88, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`END ${end} / ${endsTotal}`, VIEW.width / 2, 34);

  drawTeamScore(ctx, 'red', 430, score.red, hammer === 'red', stonesLeft.red, turnTeam === 'red');
  drawTeamScore(ctx, 'gold', 850, score.gold, hammer === 'gold', stonesLeft.gold, turnTeam === 'gold');

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(`${score.red} — ${score.gold}`, VIEW.width / 2, 76);
  ctx.restore();
}

function drawTeamScore(ctx, teamId, cx, points, hasHammer, stonesLeft, isTurn) {
  const team = TEAMS[teamId];
  ctx.textAlign = 'center';
  ctx.fillStyle = team.handle;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(team.name, cx, 40);
  ctx.fillStyle = 'rgba(220,240,255,0.85)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(team.label, cx, 58);
  if (hasHammer) {
    ctx.fillStyle = '#ffd23c';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('🔨 HAMMER', cx, 76);
  }
  // Stones still to throw, as handle-coloured dots.
  for (let i = 0; i < stonesLeft; i++) {
    ctx.beginPath();
    ctx.arc(cx - (stonesLeft - 1) * 9 + i * 18, 88, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = team.handle;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (isTurn) {
    ctx.strokeStyle = 'rgba(255,210,60,0.9)';
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 86, 14, 172, 76, 10);
    ctx.stroke();
  }
}

export function drawPowerMeter(ctx, power, spin) {
  const x = 340, y = 648, w = 600, h = 20;
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,38,0.85)';
  roundRect(ctx, x - 14, y - 30, w + 28, 66, 12);
  ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x, y - 10);
  ctx.textAlign = 'right';
  ctx.fillText(spin < 0 ? '↺ IN-TURN (Q/E)' : '↻ OUT-TURN (Q/E)', x + w, y - 10);
  // Track with guard / draw / takeout zones.
  const zones = [[0, 0.34, '#3d7ea6'], [0.34, 0.68, '#37b06b'], [0.68, 1, '#d7263d']];
  for (const [from, to, colour] of zones) {
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x + from * w, y, (to - from) * w, h);
  }
  ctx.globalAlpha = 1;
  const fill = ctx.createLinearGradient(x, 0, x + w, 0);
  fill.addColorStop(0, '#7fd4ff');
  fill.addColorStop(0.6, '#ffd23c');
  fill.addColorStop(1, '#ff4d5e');
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(10, power * w), h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,240,255,0.9)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GUARD', x + w * 0.17, y + h + 16);
  ctx.fillText('DRAW', x + w * 0.51, y + h + 16);
  ctx.fillText('TAKEOUT', x + w * 0.84, y + h + 16);
  ctx.restore();
}

export function drawMessage(ctx, message, subMessage) {
  if (!message) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 30px system-ui, sans-serif';
  const w = Math.max(ctx.measureText(message).width, subMessage ? ctx.measureText(subMessage).width * 1.6 : 0) + 56;
  ctx.fillStyle = 'rgba(6,20,38,0.82)';
  roundRect(ctx, VIEW.width / 2 - w / 2, 96, w, subMessage ? 78 : 52, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.4)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(message, VIEW.width / 2, 132);
  if (subMessage) {
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillStyle = '#bfe0ff';
    ctx.fillText(subMessage, VIEW.width / 2, 160);
  }
  ctx.restore();
}

export function drawHintBar(ctx, text) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,230,255,0.92)';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 14);
  ctx.restore();
}

export function drawTitleScreen(ctx, timeMs) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const bob = Math.sin(timeMs / 600) * 4;
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  ctx.fillText('HAMMER & HOUSE', VIEW.width / 2, 268 + bob);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('A curling duel against the Aurora AI skip', VIEW.width / 2, 318);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#bfe0ff';
  ctx.fillText('4 ends · 8 stones a side · closest to the button scores', VIEW.width / 2, 356);
  ctx.fillText('Aim with the mouse · hold to charge weight · release to deliver', VIEW.width / 2, 392);
  ctx.fillText('Then sweep! Hold the mouse and scrub to stretch the slide', VIEW.width / 2, 422);
  const pulse = 0.65 + Math.sin(timeMs / 320) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to play', VIEW.width / 2, 492);
  ctx.restore();
}

/** Rings around the counting stones while an end is scored. */
export function drawCountingRings(ctx, counting, timeMs) {
  ctx.save();
  counting.forEach((stone, i) => {
    const pulse = 1 + Math.sin(timeMs / 240 + i) * 0.08;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, (STONE_RADIUS + 9) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,210,60,0.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#123a5e';
    ctx.beginPath();
    ctx.arc(stone.x + STONE_RADIUS + 4, stone.y - STONE_RADIUS - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), stone.x + STONE_RADIUS + 4, stone.y - STONE_RADIUS + 1);
  });
  ctx.restore();
}

export function shotStoneOf(stones) {
  let best = null;
  for (const stone of stones) {
    if (stone.out) continue;
    const dist = distanceToButton(stone);
    if (dist <= SHEET.houseRadius + STONE_RADIUS && (!best || dist < best.dist)) {
      best = { stone, dist };
    }
  }
  return best ? best.stone : null;
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
