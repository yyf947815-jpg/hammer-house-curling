// Curling scoring rules: only the team with the stone closest to the
// button scores, one point for each of its stones nearer than the
// opponent's best. The team that did not score takes the hammer (last
// stone) next end; a blank end keeps the hammer where it is.

import { SHEET, STONE_RADIUS, otherTeam } from './config.js';

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

/** A stone counts if any part of it touches the house. */
export function stoneInHouse(stone) {
  return !stone.out && distanceToButton(stone) <= SHEET.houseRadius + STONE_RADIUS;
}

export function houseStonesByCloseness(stones) {
  return stones
    .filter(stoneInHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

/**
 * Score a finished end.
 * Returns { scoringTeam, points, counting } — scoringTeam is null and
 * points 0 for a blank end; counting lists the stones that scored.
 */
export function scoreEnd(stones) {
  const ranked = houseStonesByCloseness(stones);
  if (ranked.length === 0) return { scoringTeam: null, points: 0, counting: [] };
  const scoringTeam = ranked[0].team;
  const counting = [];
  for (const stone of ranked) {
    if (stone.team !== scoringTeam) break;
    counting.push(stone);
  }
  return { scoringTeam, points: counting.length, counting };
}

/** Who holds the hammer next end, given who just scored (null = blank). */
export function nextHammer(currentHammer, scoringTeam) {
  if (scoringTeam === null) return currentHammer; // blank end: hammer stays
  return otherTeam(scoringTeam);                  // scored against: you get it
}

/** Throwing order for an end: hammer team throws last, sides alternate. */
export function throwingTeam(hammer, stonesThrown, stonesPerTeam) {
  const firstTeam = otherTeam(hammer);
  const turnIndex = stonesThrown; // 0-based across both teams
  return turnIndex % 2 === 0 ? firstTeam : hammer;
}

export function stonesRemaining(thrownBy, stonesPerTeam) {
  return {
    red: Math.max(0, stonesPerTeam - thrownBy.red),
    gold: Math.max(0, stonesPerTeam - thrownBy.gold),
  };
}

/**
 * Hog-line rule: a delivered stone that stops short of the far hog line
 * without touching another stone is removed from play.
 */
export function applyHogLineRule(deliveredStone) {
  if (!deliveredStone || deliveredStone.out) return false;
  if (deliveredStone.x < SHEET.farHogX && !deliveredStone.touchedStone) {
    deliveredStone.out = true;
    return true;
  }
  return false;
}
