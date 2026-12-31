// Stone physics: sliding friction, the curl that bends a stone late in its
// run, sweeping (brushing) that stretches the slide and straightens the
// line, and elastic stone-on-stone collisions for takeouts and raises.

import { PHYSICS, SHEET, STONE_RADIUS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team, x, y,
    vx: 0, vy: 0,
    spin: 0,            // -1 / +1 turn chosen at delivery, 0 for placed stones
    angle: Math.random() * Math.PI * 2, // handle rotation, purely visual
    moving: false,
    delivered: false,   // true for the stone currently being thrown
    touchedStone: false,
    comet: false,       // Aurora Surge comet stone: bends far harder
    out: false,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyStoneMoving(stones) {
  return stones.some((s) => !s.out && stoneSpeed(s) > PHYSICS.stopSpeed);
}

/**
 * Advance every stone by dt seconds.
 * `sweeping` is true while the player brushes in front of the delivered
 * stone: friction drops, the curl straightens, and the stone runs farther.
 * Returns collision events [{a, b, impact}] for sound and sparks.
 */
export function stepStones(stones, dt, sweeping) {
  const collisions = [];
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let step = 0; step < subSteps; step++) {
    for (const stone of stones) {
      if (stone.out) continue;
      const speed = stoneSpeed(stone);
      if (speed <= 0) continue;

      const brushed = sweeping && stone.delivered;
      const friction = PHYSICS.iceFriction * (brushed ? PHYSICS.brushedFriction : 1);

      // Curl: lateral acceleration grows as the stone slows, which is why
      // a curling stone bends most in the last third of its run.
      if (stone.spin !== 0 && speed > 12) {
        const curlScale = brushed ? PHYSICS.brushedCurl : 1;
        const lateral = stone.spin * (PHYSICS.curlStrength / Math.max(speed, 55)) * curlScale * (stone.comet ? 1.9 : 1);
        const px = -stone.vy / speed;
        const py = stone.vx / speed;
        stone.vx += px * lateral * h;
        stone.vy += py * lateral * h;
      }

      const newSpeed = Math.max(0, speed - friction * h);
      if (newSpeed === 0) {
        stone.vx = 0; stone.vy = 0;
      } else {
        stone.vx *= newSpeed / speed;
        stone.vy *= newSpeed / speed;
      }
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      stone.angle += stone.spin * h * 0.55;
      stone.moving = newSpeed > PHYSICS.stopSpeed;
    }
    collideStones(stones, collisions);
  }
  removeOutOfPlayStones(stones);
  return collisions;
}

/** Elastic collisions between equal-mass stones (takeouts, raises, freezes). */
function collideStones(stones, collisions) {
  const minDist = STONE_RADIUS * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq === 0 || distSq >= minDist * minDist) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never interpenetrate.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      // Exchange the normal component of velocity (equal masses).
      const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relative < 0) {
        const impulse = -(1 + PHYSICS.restitution) / 2 * relative;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.touchedStone = true;
        b.touchedStone = true;
        collisions.push({ a, b, impact: -relative });
      }
    }
  }
}

/** Stones that cross a side line or the back line leave play. */
function removeOutOfPlayStones(stones) {
  for (const stone of stones) {
    if (stone.out) continue;
    if (stone.y < SHEET.top + 4 || stone.y > SHEET.bottom - 4 ||
        stone.x > SHEET.right - 2 || stone.x < SHEET.left - 30) {
      stone.out = true;
      stone.vx = 0; stone.vy = 0; stone.moving = false;
    }
  }
}

/**
 * Simulate one delivery on a cloned sheet and return where every stone
 * stops. Used for the aim guide and by the AI to read the ice before it
 * throws — the same physics the real slide uses, no shortcuts.
 */
export function simulateDelivery(stones, team, angle, speed, spin, sweeping = false, comet = false) {
  const clones = stones.filter((s) => !s.out).map((s) => ({ ...s, delivered: false }));
  const thrown = makeStone(team, SHEET.hackX, SHEET.centerY);
  thrown.vx = Math.cos(angle) * speed;
  thrown.vy = Math.sin(angle) * speed;
  thrown.spin = spin;
  thrown.comet = comet;
  thrown.delivered = true;
  clones.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  let guard = 0;
  while (anyStoneMoving(clones) && guard++ < 2400) {
    stepStones(clones, 1 / 120, sweeping);
    if (guard % 6 === 0 && !thrown.out) path.push({ x: thrown.x, y: thrown.y });
  }
  if (!thrown.out) path.push({ x: thrown.x, y: thrown.y });
  return { stones: clones, thrown, path };
}

/** Speed a draw needs to stop at distance `dist` from the hack, unswept. */
export function drawSpeedForDistance(dist) {
  return Math.sqrt(2 * PHYSICS.iceFriction * Math.max(dist, 1));
}
