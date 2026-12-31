// The Aurora AI skip: it reads the house, picks a call — draw, guard,
// freeze or takeout — then test-throws candidate deliveries through the
// real physics simulation and plays the one that leaves the best house.

import { PHYSICS, SHEET, otherTeam } from './config.js';
import { simulateDelivery, drawSpeedForDistance } from './physics.js';
import { distanceToButton, houseStonesByCloseness, scoreEnd } from './rules.js';

/** How good a stopped house is for `team`: shot stone and counters win. */
function evaluateHouse(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.scoringTeam === team) value += 3 + result.points * 2.2;
  else if (result.scoringTeam) value -= 3 + result.points * 2.2;
  for (const stone of stones) {
    if (stone.out) continue;
    const dist = distanceToButton(stone);
    const closeness = Math.max(0, 1 - dist / (SHEET.houseRadius * 1.6));
    value += (stone.team === team ? 1 : -1) * closeness * closeness * 1.4;
    // A guard in front of the house protects counters behind it.
    const guarding = stone.x > SHEET.farHogX && stone.x < SHEET.houseX - 90 &&
      Math.abs(stone.y - SHEET.centerY) < 90;
    if (guarding) value += stone.team === team ? 0.35 : -0.35;
  }
  return value;
}

function aimAngleAt(x, y) {
  return Math.atan2(y - SHEET.centerY, x - SHEET.hackX);
}

/**
 * Choose the AI's delivery: { angle, speed, spin, call }.
 * `stonesLeft` includes this stone; with hammer and last stone it plays
 * for the win, without it, it tries to steal or force a single.
 */
export function chooseAiShot(stones, team, stonesLeft, hasHammer, difficulty = 'pro') {
  const errScale = { rookie: 2.6, pro: 1, master: 0.35 }[difficulty] ?? 1;
  const ranked = houseStonesByCloseness(stones);
  const shotStone = ranked[0];
  const opponentShot = shotStone && shotStone.team !== team ? shotStone : null;
  const candidates = [];

  const addDraw = (targetX, targetY, weight) => {
    for (const spin of [-1, 1]) {
      for (const speedScale of [0.97, 1.0, 1.03]) {
        const dist = Math.hypot(targetX - SHEET.hackX, targetY - SHEET.centerY);
        candidates.push({
          call: weight,
          angle: aimAngleAt(targetX, targetY - spin * 26), // aim off for the curl
          // The AI sweeps its draws, so it throws them a touch softer.
          speed: drawSpeedForDistance(dist) * speedScale * 0.92,
          spin,
        });
      }
    }
  };

  if (opponentShot && stonesLeft > 1) {
    // Takeout weight at the opponent's shot stone, both turns.
    for (const spin of [-1, 1]) {
      for (const extra of [70, 105, 140]) {
        candidates.push({
          call: 'takeout',
          angle: aimAngleAt(opponentShot.x, opponentShot.y - spin * 10),
          speed: Math.min(PHYSICS.maxDeliverySpeed,
            drawSpeedForDistance(opponentShot.x - SHEET.hackX) + extra),
          spin,
        });
      }
    }
    // Or freeze onto it when it sits deep in the house.
    if (distanceToButton(opponentShot) < 70) {
      addDraw(opponentShot.x - 36, opponentShot.y, 'freeze');
    }
  }
  // Draw to the button, and to either side of it behind cover.
  addDraw(SHEET.houseX, SHEET.houseY, 'draw');
  addDraw(SHEET.houseX - 34, SHEET.houseY - 58, 'draw');
  addDraw(SHEET.houseX - 34, SHEET.houseY + 58, 'draw');
  // A centre guard when we already sit shot or it is early in the end.
  if (!opponentShot || stonesLeft >= 5) {
    addDraw(SHEET.houseX - 215, SHEET.centerY, 'guard');
  }

  let best = null;
  for (const candidate of candidates) {
    // The AI sweeps its own draws, so judge them swept; takeouts run clean.
    const swept = candidate.call !== 'takeout';
    const sim = simulateDelivery(stones, team, candidate.angle, candidate.speed, candidate.spin, swept);
    let value = evaluateHouse(sim.stones, team);
    if (sim.thrown.out) value -= 2.5;
    if (hasHammer && stonesLeft === 1 && value > 3) value += 1.5; // play to win
    // A whisper of human error so the skip is beatable.
    value += (Math.random() - 0.5) * 0.22 * errScale;
    if (!best || value > best.value) best = { ...candidate, value };
  }
  if (best && errScale !== 1) {
    best.angle += (Math.random() - 0.5) * 0.012 * errScale;
    best.speed *= 1 + (Math.random() - 0.5) * 0.03 * errScale;
  }
  return best;
}

export const AI_CALL_LABELS = {
  draw: 'Aurora calls a draw to the house…',
  guard: 'Aurora calls a centre guard…',
  freeze: 'Aurora calls a freeze…',
  takeout: 'Aurora calls the takeout!',
};
