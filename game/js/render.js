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

const STARS = (() => {
  const rand = seededRandom(777001);
  return Array.from({ length: 220 }, () => ({
    x: rand() * VIEW.width, y: rand() * 300, r: 0.5 + rand() * 1.6, tw: rand() * 6.28,
  }));
})();
const PINES = (() => {
  const rand = seededRandom(4242);
  return Array.from({ length: 90 }, () => ({ x: rand() * VIEW.width, h: 26 + rand() * 54, w: 10 + rand() * 14 }));
})();

/** Aurora Night arena: animated aurora ribbons, stars, moon, pine ridge.
 *  The sheet floats as a lit ice slab over the frozen lake — a pseudo-3D
 *  diorama built with canvas gradients, extrusion and long shadows. */
export function drawArena(ctx, timeMs = 0) {
  const t = timeMs / 1000;
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#04101f');
  bg.addColorStop(0.42, '#082238');
  bg.addColorStop(0.75, '#0a2c44');
  bg.addColorStop(1, '#06182a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars.
  for (const star of STARS) {
    const a = 0.35 + 0.6 * Math.abs(Math.sin(t * 0.9 + star.tw));
    ctx.fillStyle = `rgba(220,240,255,${a})`;
    ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
  }
  // Moon with halo, top right.
  const moon = ctx.createRadialGradient(1168, 58, 6, 1168, 58, 90);
  moon.addColorStop(0, 'rgba(240,248,255,0.95)');
  moon.addColorStop(0.25, 'rgba(200,225,255,0.35)');
  moon.addColorStop(1, 'rgba(200,225,255,0)');
  ctx.fillStyle = moon; ctx.fillRect(1060, -40, 220, 200);
  ctx.fillStyle = '#eef6ff';
  ctx.beginPath(); ctx.arc(1168, 58, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,190,220,0.5)';
  ctx.beginPath(); ctx.arc(1160, 50, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1176, 66, 3.2, 0, Math.PI * 2); ctx.fill();
  // Aurora ribbons: layered sine curtains, green -> teal -> violet.
  const ribbons = [
    { y: 58, amp: 30, col: 'rgba(64,255,170,', a: 0.55, w: 70, ph: 0 },
    { y: 88, amp: 38, col: 'rgba(40,220,255,', a: 0.42, w: 90, ph: 1.7 },
    { y: 36, amp: 22, col: 'rgba(170,110,255,', a: 0.38, w: 56, ph: 3.4 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const rb of ribbons) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      for (let x = -40; x <= VIEW.width + 40; x += 16) {
        const y = rb.y + Math.sin(x / 260 + t * 0.35 + rb.ph) * rb.amp
          + Math.sin(x / 97 - t * 0.22 + rb.ph) * 9 + layer * 13;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = VIEW.width + 40; x >= -40; x -= 16) {
        const y = rb.y + rb.w + Math.sin(x / 260 + t * 0.35 + rb.ph) * rb.amp
          + Math.sin(x / 97 - t * 0.22 + rb.ph) * 9 + layer * 13;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, rb.y - 20, 0, rb.y + rb.w + 50);
      grad.addColorStop(0, rb.col + (rb.a * (1 - layer * 0.3)) + ')');
      grad.addColorStop(1, rb.col + '0)');
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
  ctx.restore();
  // Distant mountain ridge + pine silhouettes (depth layers).
  ctx.fillStyle = 'rgba(10,34,54,0.9)';
  ctx.beginPath(); ctx.moveTo(0, 150);
  const peaks = [[0,150],[150,96],[300,138],[470,84],[640,132],[820,92],[990,140],[1140,100],[1280,146]];
  for (const [x, y] of peaks) ctx.lineTo(x, y);
  ctx.lineTo(VIEW.width, 190); ctx.lineTo(0, 190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(4,18,30,0.95)';
  for (const pine of PINES) {
    const baseY = 168 + (pine.x % 37);
    ctx.beginPath();
    ctx.moveTo(pine.x, baseY - pine.h);
    ctx.lineTo(pine.x - pine.w / 2, baseY);
    ctx.lineTo(pine.x + pine.w / 2, baseY);
    ctx.closePath(); ctx.fill();
  }
  // Frozen-lake floor glow under the slab.
  const floor = ctx.createRadialGradient(640, 640, 60, 640, 640, 720);
  floor.addColorStop(0, 'rgba(90,200,255,0.20)');
  floor.addColorStop(1, 'rgba(90,200,255,0)');
  ctx.fillStyle = floor; ctx.fillRect(0, 430, VIEW.width, 290);
}

export function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  // Ice slab: extruded sides + long cast shadow give the pseudo-3D lift.
  ctx.fillStyle = 'rgba(2,10,20,0.55)';
  roundRect(ctx, left - 6, top + 22, right - left + 32, bottom - top + 32, 20);
  ctx.fill();
  const slabSide = ctx.createLinearGradient(0, bottom, 0, bottom + 30);
  slabSide.addColorStop(0, '#1d5f8f');
  slabSide.addColorStop(1, '#0a2c48');
  ctx.fillStyle = slabSide;
  roundRect(ctx, left - 16, top - 2, right - left + 32, bottom - top + 34, 18);
  ctx.fill();
  ctx.fillStyle = 'rgba(140,230,255,0.35)';
  ctx.fillRect(left - 16, bottom + 14, right - left + 32, 3);
  // Boards around the ice.
  const boardGrad = ctx.createLinearGradient(0, top - 16, 0, bottom + 16);
  boardGrad.addColorStop(0, '#17507e');
  boardGrad.addColorStop(1, '#0d3358');
  ctx.fillStyle = boardGrad;
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,230,255,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ice surface with a lengthwise sheen.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#c9e4f8');
  ice.addColorStop(0.45, '#eaf6ff');
  ice.addColorStop(1, '#bcdcf4');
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
  // Aurora reflection sheen sweeping across the ice.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [col, yy, hh] of [['rgba(64,255,170,0.22)', 150, 90], ['rgba(60,200,255,0.18)', 300, 120], ['rgba(170,110,255,0.16)', 470, 80]]) {
    const sheen = ctx.createLinearGradient(left, yy, right, yy + hh);
    sheen.addColorStop(0, 'rgba(0,0,0,0)');
    sheen.addColorStop(0.5, col);
    sheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(left, yy + hh); ctx.lineTo(left + 380, yy); ctx.lineTo(right, yy + 40); ctx.lineTo(right - 320, yy + hh + 30);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Hairline cracks in the lake ice.
  ctx.strokeStyle = 'rgba(110,170,220,0.35)';
  ctx.lineWidth = 1.2;
  const cracks = [[210,180,300,215,380,205],[520,540,610,505,700,525],[760,170,845,200,905,185],[300,470,375,445,450,462]];
  for (const [x1,y1,x2,y2,x3,y3] of cracks) {
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.lineTo(x3,y3); ctx.stroke();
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
  const halo = ctx.createRadialGradient(cx, cy, 20, cx, cy, 190);
  halo.addColorStop(0, 'rgba(90,220,255,0.30)');
  halo.addColorStop(1, 'rgba(90,220,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, 190, 0, Math.PI * 2); ctx.fill();
  const ringColours = ['#1668b4', '#f7fbff', '#d7263d', '#f7fbff'];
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
  // Contact shadow (long, low sun) + comet aura.
  ctx.beginPath();
  ctx.ellipse(stone.x + 7, stone.y + 9, r * 1.12, r * 0.78, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,34,64,0.38)';
  ctx.fill();
  if (stone.comet) {
    const aura = ctx.createRadialGradient(stone.x, stone.y, r * 0.4, stone.x, stone.y, r * 2.6);
    aura.addColorStop(0, 'rgba(120,255,210,0.75)');
    aura.addColorStop(0.45, 'rgba(70,200,255,0.35)');
    aura.addColorStop(1, 'rgba(70,200,255,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,255,225,0.95)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 3.5, 0, Math.PI * 2); ctx.stroke();
  }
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
  const { end, endsTotal, score, hammer, stonesLeft, turnTeam, comet = {}, difficulty = '' } = state;
  ctx.save();
  // Board.
  const board = ctx.createLinearGradient(0, 10, 0, 84);
  board.addColorStop(0, 'rgba(10,32,56,0.96)');
  board.addColorStop(1, 'rgba(6,20,38,0.96)');
  ctx.fillStyle = board;
  roundRect(ctx, 240, 8, 800, 104, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`END ${end} / ${endsTotal}${difficulty ? ' · ' + difficulty.toUpperCase() : ''}`, VIEW.width / 2, 34);

  drawTeamScore(ctx, 'red', 430, score.red, hammer === 'red', stonesLeft.red, turnTeam === 'red');
  drawTeamScore(ctx, 'gold', 850, score.gold, hammer === 'gold', stonesLeft.gold, turnTeam === 'gold');
  ctx.font = '800 13px system-ui, sans-serif';
  for (const [ready, label, bx] of [[comet.red, comet.red ? '☄ COMET READY (C)' : '☄ comet spent', 128],
      [comet.gold, comet.gold ? '☄ COMET READY' : '☄ comet spent', 1152]]) {
    ctx.fillStyle = 'rgba(6,24,42,0.85)';
    roundRect(ctx, bx - 82, 42, 164, 30, 15); ctx.fill();
    ctx.strokeStyle = ready ? 'rgba(92,255,192,0.8)' : 'rgba(140,180,215,0.35)';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = ready ? '#7dffd4' : 'rgba(160,190,215,0.55)';
    ctx.fillText(label, bx, 62);
  }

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

export function drawTitleScreen(ctx, timeMs, settings = {}) {
  const { mode = 'classic', difficulty = 'pro' } = settings;
  ctx.save();
  ctx.fillStyle = 'rgba(3,12,24,0.48)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const bob = Math.sin(timeMs / 600) * 3;
  // Mascot: Nuki the arctic fox skip, drawn from shapes.
  drawFox(ctx, 640, 128 + bob);
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(64,255,170,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillText('HAMMER & HOUSE', VIEW.width / 2, 252 + bob);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#a8ffd9';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('✦ AURORA SURGE ✦  curling under the northern lights', VIEW.width / 2, 290);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Out-curl the Aurora AI skip · sweep the slide · unleash your ☄ Comet Stone', VIEW.width / 2, 322);
  // Mode cards.
  const modes = [
    ['quick', 'QUICK DUEL', '2 ends · fast'], ['classic', 'CLASSIC', '4 ends · standard'],
    ['championship', 'CHAMPIONSHIP', '6 ends · marathon'],
  ];
  modes.forEach(([id, label, sub], i) => {
    const x = 640 + (i - 1) * 262, y = 356;
    const active = mode === id;
    ctx.fillStyle = active ? 'rgba(20,90,70,0.92)' : 'rgba(8,30,52,0.88)';
    roundRect(ctx, x - 118, y, 236, 74, 14); ctx.fill();
    ctx.strokeStyle = active ? '#5cffc0' : 'rgba(140,200,255,0.45)';
    ctx.lineWidth = active ? 3 : 1.5; ctx.stroke();
    ctx.fillStyle = active ? '#d8fff0' : '#cfe9ff';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(label, x, y + 32);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(200,235,255,0.85)';
    ctx.fillText(sub, x, y + 56);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(160,220,255,0.7)';
    ctx.fillText(`press ${i + 1}`, x, y + 92);
  });
  // Difficulty row.
  const diffs = [['rookie', 'ROOKIE'], ['pro', 'PRO'], ['master', 'MASTER']];
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fd0ff';
  ctx.fillText('AI SKIP:', 470, 492);
  diffs.forEach(([id, label], i) => {
    const x = 580 + i * 132;
    const active = difficulty === id;
    ctx.fillStyle = active ? 'rgba(120,70,10,0.92)' : 'rgba(8,30,52,0.85)';
    roundRect(ctx, x - 58, 466, 116, 38, 19); ctx.fill();
    ctx.strokeStyle = active ? '#ffd23c' : 'rgba(140,200,255,0.4)';
    ctx.lineWidth = active ? 2.5 : 1.2; ctx.stroke();
    ctx.fillStyle = active ? '#fff3cf' : '#cfe9ff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(label, x, 491);
  });
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,235,255,0.9)';
  ctx.fillText('1/2/3 mode · D difficulty · mouse aims, hold to charge, release, then sweep!', VIEW.width / 2, 538);
  const pulse = 0.7 + Math.sin(timeMs / 320) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('▶  Click or press Enter to play', VIEW.width / 2, 588);
  ctx.restore();
}

/** Nuki, the arctic-fox mascot skip. */
function drawFox(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#f4f9ff';
  for (const dir of [-1, 1]) { // ears
    ctx.beginPath();
    ctx.moveTo(dir * 14, -16); ctx.lineTo(dir * 40, -54); ctx.lineTo(dir * 44, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb3c2';
    ctx.beginPath();
    ctx.moveTo(dir * 21, -19); ctx.lineTo(dir * 37, -44); ctx.lineTo(dir * 39, -13);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f9ff';
  }
  // Fluffy tail curling up beside the head.
  ctx.beginPath(); ctx.ellipse(52, 16, 15, 30, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9e9f7';
  ctx.beginPath(); ctx.ellipse(58, -8, 9, 14, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4f9ff';
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 30, 0, 0, Math.PI * 2); ctx.fill();
  for (const dir of [-1, 1]) { // cheek tufts
    ctx.beginPath();
    ctx.moveTo(dir * 30, 2); ctx.lineTo(dir * 50, 12); ctx.lineTo(dir * 30, 20);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,150,170,0.55)';
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 24, 8, 6, 3.6, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#e6f0fa';
  ctx.beginPath(); ctx.ellipse(0, 14, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#16283c';
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.arc(dir * 14, -4, 3.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(0, 8, 5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#16283c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 10, 9, 0.25, Math.PI - 0.25); ctx.stroke();
  // Teal scarf.
  ctx.fillStyle = '#14b8a6';
  roundRect(ctx, -30, 24, 60, 13, 6); ctx.fill();
  ctx.fillStyle = '#0d9488';
  roundRect(ctx, 14, 34, 14, 26, 5); ctx.fill();
  ctx.restore();
}

/** ---- Athletes -------------------------------------------------------
 * Stylised 2.5D curlers drawn from shaded shapes: a thrower who crouches
 * in the hack then glides out in a lunge, two sweepers who run with the
 * stone scrubbing their brooms, and the opposing skip watching the house.
 * Local space: origin at the feet, facing +x, ~108px tall at scale 1. */

const SKINS = ['#f2c49b', '#c68863', '#8a5a3b', '#f7d7b5'];
const HAIRS = ['#2b1c12', '#5a3a1a', '#14100c', '#7a4a21'];

function limb(ctx, pts, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function drawBroomShape(ctx, gripX, gripY, headX, headY, team) {
  // Shaft from the hands down to a pad flat on the ice.
  limb(ctx, [[gripX, gripY], [headX, headY - 4]], 5, '#7c4a21');
  limb(ctx, [[gripX, gripY], [headX, headY - 4]], 2, '#a9713a');
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(Math.atan2(headY - gripY, headX - gripX) * 0.25);
  const pad = ctx.createLinearGradient(-17, 0, 17, 0);
  pad.addColorStop(0, team.handleDark);
  pad.addColorStop(0.5, team.handle);
  pad.addColorStop(1, team.handleDark);
  ctx.fillStyle = pad;
  roundRect(ctx, -17, -6, 34, 11, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = -14; i <= 14; i += 4) ctx.fillRect(i, 4, 2, 5);
  ctx.restore();
}

function drawCurler(ctx, o) {
  const team = TEAMS[o.team];
  const pants = o.team === 'red' ? '#1d2c3d' : '#33291a';
  const skin = SKINS[o.variant % SKINS.length];
  const hair = HAIRS[o.variant % HAIRS.length];
  const t = (o.timeMs || 0) / 1000;
  ctx.save();
  ctx.translate(o.x, o.y);
  // Long contact shadow on the ice.
  ctx.beginPath();
  ctx.ellipse(10, 4, 38, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,34,64,0.35)';
  ctx.fill();
  ctx.scale((o.dir || 1) * (o.scale || 1), o.scale || 1);

  // Pose joints: hip, shoulder, head, legs, arms, broom grip/head.
  let hip, shoulder, head, legA, legB, armA, armB, broom = null;
  const stride = Math.sin(t * 11 + (o.variant || 0));
  if (o.pose === 'crouch') {           // set in the hack, stone in hand
    const rock = Math.sin(t * 2.2) * 2;
    hip = [-8 + rock, -36]; shoulder = [13 + rock, -60]; head = [25 + rock, -71];
    legA = [hip, [-26, -20], [-44, -3]];            // back foot in the hack
    legB = [hip, [15, -27], [9, 0]];                // front knee bent
    armA = [[17 + rock, -58], [34, -40], [47, -21]]; // throwing arm to the stone
    armB = [[8 + rock, -60], [-9, -46], [-21, -36]];
    broom = { grip: [-21, -36], head: [-46, -4] };
  } else if (o.pose === 'slide') {     // gliding lunge just after release
    hip = [-2, -42]; shoulder = [20, -64]; head = [32, -74];
    legA = [hip, [-26, -27], [-50, -11]];           // trailing leg, toe pointed
    legB = [hip, [23, -25], [17, 0]];               // sliding foot under the knee
    armA = [[24, -62], [40, -48], [54, -35]];       // follow-through reach
    armB = [[14, -64], [-5, -54], [-24, -62]];      // balance arm
    broom = { grip: [-24, -62], head: [-42, -18] };
  } else if (o.pose === 'sweep') {     // running bent over the broom
    const bob = Math.abs(Math.cos(t * 11 + (o.variant || 0))) * 3;
    hip = [0, -50 - bob]; shoulder = [19, -77 - bob]; head = [31, -87 - bob];
    legA = [hip, [9 + stride * 9, -27], [13 + stride * 17, -Math.max(0, Math.cos(t * 11)) * 7]];
    legB = [hip, [3 - stride * 9, -27], [1 - stride * 17, -Math.max(0, -Math.cos(t * 11)) * 7]];
    const scrub = Math.sin((o.timeMs || 0) / 55 + (o.variant || 0) * 2) * 13 * (o.intensity ?? 1);
    const lift = (o.intensity ?? 1) < 0.5 ? 13 : 0; // broom up when not called
    const headPt = [54, (o.side || 1) * scrub - lift];
    const gripPt = [17, -62 - bob];
    const hand1 = [gripPt[0] + (headPt[0] - gripPt[0]) * 0.32, gripPt[1] + (headPt[1] - gripPt[1]) * 0.32];
    const hand2 = [gripPt[0] + (headPt[0] - gripPt[0]) * 0.62, gripPt[1] + (headPt[1] - gripPt[1]) * 0.62];
    armA = [[22, -75 - bob], [33, -58 - bob], hand1];
    armB = [[15, -77 - bob], [27, -62 - bob], hand2];
    broom = { grip: gripPt, head: headPt, hands: [hand1, hand2] };
  } else if (o.pose === 'cheer') {     // arms up at the final whistle
    const hop = Math.abs(Math.sin(t * 5 + (o.variant || 0))) * 5;
    hip = [0, -52 - hop]; shoulder = [2, -83 - hop]; head = [4, -97 - hop];
    legA = [hip, [-8, -27 - hop], [-11, -hop]];
    legB = [hip, [10, -27 - hop], [14, -hop]];
    armA = [[7, -81 - hop], [21, -98 - hop], [27, -118 - hop]];
    armB = [[-4, -81 - hop], [-18, -97 - hop], [-24, -116 - hop]];
    broom = { grip: [27, -118 - hop], head: [44, -88 - hop] };
  } else {                             // stand: skip watching, broom planted
    const sway = Math.sin(t * 1.6 + (o.variant || 0) * 2) * 1.2;
    hip = [0, -52]; shoulder = [2 + sway, -83]; head = [4 + sway, -97];
    legA = [hip, [-7, -27], [-10, 0]];
    legB = [hip, [9, -27], [13, 0]];
    armA = [[7 + sway, -81], [20, -63], [24, -47]];
    armB = [[-4 + sway, -81], [-16, -65], [-10, -51]]; // hand on hip
    broom = { grip: [24, -60], head: [31, -2] };
  }

  // Far-side limbs first (darker), then torso, then near limbs.
  limb(ctx, legA, 12, pants);
  limb(ctx, armB, 10, team.handleDark);
  // Torso: shaded jacket with a light stripe down the chest.
  limb(ctx, [[hip[0] + 2, hip[1] + 2], [shoulder[0] + 2, shoulder[1] + 2]], 27, team.handleDark);
  limb(ctx, [hip, shoulder], 26, team.handle);
  limb(ctx, [[hip[0] - 4, hip[1] - 2], [shoulder[0] - 4, shoulder[1] - 2]], 9, 'rgba(255,255,255,0.20)');
  limb(ctx, [[hip[0] + 7, hip[1] - 4], [shoulder[0] + 7, shoulder[1] + 4]], 3.5, 'rgba(255,255,255,0.85)');
  // Near leg + shoe, near arm + glove.
  limb(ctx, legB, 13, pants);
  for (const leg of [legA, legB]) {
    const foot = leg[2];
    ctx.fillStyle = '#f4f8fc';
    roundRect(ctx, foot[0] - 4, foot[1] - 5, 17, 6, 3);
    ctx.fill();
    ctx.fillStyle = team.handleDark;
    roundRect(ctx, foot[0] - 4, foot[1] - 8, 13, 5, 2.5);
    ctx.fill();
  }
  if (broom) drawBroomShape(ctx, broom.grip[0], broom.grip[1], broom.head[0], broom.head[1], team);
  limb(ctx, armA, 11, team.handle);
  const hand = armA[2];
  ctx.fillStyle = '#22303f';
  ctx.beginPath(); ctx.arc(hand[0], hand[1], 5.5, 0, Math.PI * 2); ctx.fill();
  if (broom && broom.hands) {
    for (const h of broom.hands) {
      ctx.beginPath(); ctx.arc(h[0], h[1], 5.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Head: skin, hair or team cap, ponytail for one sweeper, simple face.
  if (o.variant % 4 === 1) { // ponytail swinging behind
    ctx.strokeStyle = hair; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(head[0] - 8, head[1] - 4);
    ctx.quadraticCurveTo(head[0] - 20, head[1] + 8, head[0] - 16 + stride * 3, head[1] + 24);
    ctx.stroke();
  }
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(head[0], head[1], 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,120,80,0.35)';
  ctx.beginPath(); ctx.arc(head[0] + 3, head[1] + 4, 8, 0.3, Math.PI * 0.9); ctx.fill();
  if (o.variant % 4 === 0) { // team cap
    ctx.fillStyle = team.handleDark;
    ctx.beginPath(); ctx.arc(head[0] - 1, head[1] - 2, 12, Math.PI * 0.95, Math.PI * 2.02); ctx.fill();
    roundRect(ctx, head[0] + 4, head[1] - 6, 15, 4.5, 2);
    ctx.fill();
  } else { // hair cap swept back
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(head[0] - 2, head[1] - 3, 11.5, Math.PI * 0.85, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.ellipse(head[0] - 9, head[1] + 2, 5, 8, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.arc(head[0] + 6.5, head[1] + 0.5, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,40,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(head[0] + 5, head[1] + 4.5, 3.4, 0.15, Math.PI * 0.62); ctx.stroke();
  ctx.restore();
}

/** Build the cast for the current phase as y-sorted drawable actors. */
export function buildActors({ phase, turnTeam, stone, sweeping, timeMs }) {
  const actors = [];
  const add = (o) => actors.push({ y: o.y, draw: (c) => drawCurler(c, { ...o, timeMs }) });
  const opp = turnTeam === 'red' ? 'gold' : 'red';

  if (phase === 'title') {
    add({ x: 148, y: 614, team: 'red', pose: 'stand', dir: 1, variant: 0, scale: 1.06 });
    add({ x: 1132, y: 614, team: 'gold', pose: 'stand', dir: -1, variant: 3, scale: 1.06 });
    return actors;
  }
  if (phase === 'matchOver') {
    add({ x: 158, y: 604, team: 'red', pose: 'cheer', dir: 1, variant: 0, scale: 1.05 });
    add({ x: 252, y: 620, team: 'red', pose: 'cheer', dir: 1, variant: 1, scale: 0.98 });
    add({ x: 1122, y: 604, team: 'gold', pose: 'stand', dir: -1, variant: 3, scale: 1.05 });
    add({ x: 1030, y: 620, team: 'gold', pose: 'stand', dir: -1, variant: 2, scale: 0.98 });
    return actors;
  }

  // Opposing skip + second guard the house from the far boards.
  add({ x: 1160, y: 238, team: opp, pose: 'stand', dir: -1, variant: 3 });
  add({ x: 1160, y: 494, team: opp, pose: 'stand', dir: -1, variant: 2 });

  if (phase === 'aim' || phase === 'charging' || phase === 'aiThinking') {
    add({ x: 124, y: 384, team: turnTeam, pose: 'crouch', dir: 1, variant: 0, scale: 1.04 });
    add({ x: 298, y: 294, team: turnTeam, pose: 'stand', dir: 1, variant: 1 });
    add({ x: 298, y: 502, team: turnTeam, pose: 'stand', dir: 1, variant: 2 });
  } else if (phase === 'sliding' && stone) {
    const team = stone.team;
    add({ x: 286, y: 384, team, pose: 'slide', dir: 1, variant: 0, scale: 1.04 });
    // Sweepers run with the stone, then peel to the boards at the house.
    const peel = Math.max(0, Math.min(1, (stone.x - 800) / 130));
    const sx = Math.min(stone.x + 64, 896);
    for (const [i, side] of [[1, -1], [2, 1]]) {
      const runY = Math.max(190, Math.min(538, stone.y + side * 54));
      const peelY = side < 0 ? 206 : 526;
      add({
        x: sx, y: runY + (peelY - runY) * peel, team, pose: 'sweep', dir: 1,
        variant: i, side: -side, intensity: sweeping ? 1 : 0.25,
      });
    }
  } else if (phase === 'endScored') {
    add({ x: 796, y: 208, team: 'red', pose: 'stand', dir: 1, variant: 1 });
    add({ x: 796, y: 528, team: 'red', pose: 'stand', dir: 1, variant: 2 });
    add({ x: 124, y: 384, team: turnTeam, pose: 'stand', dir: 1, variant: 0 });
  }
  return actors;
}

/** Match-over stats + achievements panel. */
export function drawStatsPanel(ctx, stats, score) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,30,0.88)';
  roundRect(ctx, 300, 196, 680, 330, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(92,255,192,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8ffd9';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('MATCH STATISTICS', 640, 238);
  const rows = [
    ['Ends won', `${stats.endsWon.red} — ${stats.endsWon.gold}`],
    ['Takeouts landed', String(stats.takeouts)],
    ['Closest draw to button', stats.bestDraw == null ? '—' : `${Math.round(stats.bestDraw)} px`],
    ['☄ Comet stone', stats.cometUsed ? 'unleashed!' : 'never used'],
    ['Final score', `${score.red} — ${score.gold}`],
  ];
  ctx.font = '600 19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = 282 + i * 38;
    ctx.textAlign = 'left'; ctx.fillStyle = '#cfe9ff'; ctx.fillText(label, 410, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.fillText(value, 870, y);
  });
  const badges = [];
  if (stats.takeouts >= 3) badges.push('🎯 Sharpshooter');
  if (stats.bestDraw != null && stats.bestDraw < 24) badges.push('🧲 Button Magnet');
  if (stats.cometUsed) badges.push('☄ Comet Rider');
  if (score.red > score.gold) badges.push('🏆 Aurora Champion');
  if (badges.length) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23c';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(badges.join('  '), 640, 496);
  }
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
