// Hammer & House — game flow: title, aiming, charging weight, delivery,
// sweeping, the AI skip's reply, end scoring with hammer rotation, and
// the match result. Physics, rules, AI, rendering and audio live in
// their own modules; this file wires them to input and time.

import {
  ENDS_PER_MATCH, PHYSICS, SHEET, STONES_PER_TEAM, TEAMS, VIEW, otherTeam,
} from './config.js';
import {
  anyStoneMoving, makeStone, simulateDelivery, stepStones, stoneSpeed,
} from './physics.js';
import {
  applyHogLineRule, nextHammer, scoreEnd, stonesRemaining, throwingTeam,
} from './rules.js';
import { AI_CALL_LABELS, chooseAiShot } from './ai.js';
import {
  drawAimGuide, drawArena, drawBroom, drawBrushTrail, drawCountingRings,
  drawHintBar, drawMessage, drawPowerMeter, drawScoreboard, drawSheet,
  drawStone, drawTitleScreen, shotStoneOf,
} from './render.js';
import {
  playDeliveryRelease, playScoreChime, playStoneClick, setSlideSound, unlockAudio,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const state = {
  phase: 'title', // title | aim | charging | sliding | aiThinking | endScored | matchOver
  stones: [],
  end: 1,
  score: { red: 0, gold: 0 },
  hammer: 'red',
  thrownBy: { red: 0, gold: 0 },
  turnTeam: 'red',
  aimAngle: 0,
  spin: 1,
  power: 0,
  powerDirection: 1,
  deliveredStone: null,
  aiSweeping: false,
  message: '',
  subMessage: '',
  messageUntil: 0,
  phaseTimer: 0,
  counting: [],
  brushParticles: [],
  mouse: { x: SHEET.houseX, y: SHEET.centerY, down: false, lastMoveAt: 0 },
  keys: new Set(),
  frozen: false, // screenshot scenes hold still
  guideCache: { key: '', path: [] },
};

function say(message, subMessage = '', holdMs = 2600) {
  state.message = message;
  state.subMessage = subMessage;
  state.messageUntil = performance.now() + holdMs;
  statusLine.textContent = subMessage ? `${message} ${subMessage}` : message;
}

function totalThrown() {
  return state.thrownBy.red + state.thrownBy.gold;
}

function startMatch() {
  state.score = { red: 0, gold: 0 };
  state.end = 1;
  state.hammer = 'red';
  startEnd();
  say('End 1 — you hold the hammer', 'Gold throws first. Closest to the button scores.');
}

function startEnd() {
  state.stones = [];
  state.thrownBy = { red: 0, gold: 0 };
  state.counting = [];
  state.brushParticles = [];
  state.deliveredStone = null;
  beginTurn();
}

function beginTurn() {
  state.turnTeam = throwingTeam(state.hammer, totalThrown(), STONES_PER_TEAM);
  state.power = 0;
  state.powerDirection = 1;
  state.aimAngle = -state.spin * 0.035;
  if (state.turnTeam === 'gold') {
    state.phase = 'aiThinking';
    state.phaseTimer = performance.now() + 1050;
  } else {
    state.phase = 'aim';
  }
}

function deliver(team, angle, speed, spin, aiCall = null) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.delivered = true;
  stone.moving = true;
  state.stones.push(stone);
  state.deliveredStone = stone;
  state.thrownBy[team] += 1;
  state.aiSweeping = team === 'gold' && aiCall !== 'takeout';
  state.phase = 'sliding';
  playDeliveryRelease();
  if (team === 'red') say('Sweep! Sweep!', 'Hold the mouse and scrub — sweeping stretches the slide.', 1800);
}

function finishDelivery() {
  const hogged = applyHogLineRule(state.deliveredStone);
  if (state.deliveredStone) state.deliveredStone.delivered = false;
  state.deliveredStone = null;
  state.aiSweeping = false;
  setSlideSound(0, false);
  if (hogged) say('Hogged!', 'Short of the hog line — stone removed.', 2000);

  if (totalThrown() >= STONES_PER_TEAM * 2) {
    scoreCurrentEnd();
  } else {
    beginTurn();
  }
}

function scoreCurrentEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  state.phase = 'endScored';
  state.phaseTimer = performance.now() + 4200;
  if (result.scoringTeam) {
    state.score[result.scoringTeam] += result.points;
    playScoreChime(result.points);
    const name = TEAMS[result.scoringTeam].name;
    say(`${name} scores ${result.points}!`,
      result.scoringTeam === 'red' ? 'Gold takes the hammer next end.' : 'You take the hammer next end.',
      4200);
  } else {
    say('Blank end', 'No score — the hammer stays where it is.', 4200);
  }
  state.pendingHammer = nextHammer(state.hammer, result.scoringTeam);
}

function advanceAfterEnd() {
  if (state.end >= ENDS_PER_MATCH) {
    state.phase = 'matchOver';
    const { red, gold } = state.score;
    if (red > gold) say('🏆 You win the match!', `Final score ${red} — ${gold}. Click or press R to play again.`, 60000);
    else if (gold > red) say('Aurora AI wins', `Final score ${red} — ${gold}. Click or press R for a rematch.`, 60000);
    else say('A tied match!', `Final score ${red} — ${gold}. Click or press R to play again.`, 60000);
    return;
  }
  state.end += 1;
  state.hammer = state.pendingHammer ?? state.hammer;
  startEnd();
  say(`End ${state.end} of ${ENDS_PER_MATCH}`,
    state.hammer === 'red' ? 'You hold the hammer — last stone is yours.' : 'Gold holds the hammer this end.');
}

function takeAiTurn() {
  const stonesLeft = STONES_PER_TEAM - state.thrownBy.gold;
  const shot = chooseAiShot(state.stones, 'gold', stonesLeft, state.hammer === 'gold');
  say(AI_CALL_LABELS[shot.call] ?? 'Aurora delivers…', '', 1600);
  deliver('gold', shot.angle, shot.speed, shot.spin, shot.call);
}

function playerIsSweeping() {
  if (state.phase !== 'sliding' || !state.deliveredStone) return false;
  if (state.deliveredStone.team === 'gold') return state.aiSweeping;
  return state.mouse.down || state.keys.has('b');
}

function spawnBrushParticles(stone, sweeping) {
  if (!sweeping || stoneSpeed(stone) < 25) return;
  for (let i = 0; i < 2; i++) {
    state.brushParticles.push({
      x: stone.x + 26 + Math.random() * 22,
      y: stone.y + (Math.random() - 0.5) * 44,
      size: 4 + Math.random() * 6,
      angle: (Math.random() - 0.5) * 0.7,
      life: 1, maxLife: 1,
    });
  }
}

function update(dt, now) {
  if (state.frozen) return;

  if (state.phase === 'charging') {
    state.power += state.powerDirection * dt / 1.35;
    if (state.power >= 1) { state.power = 1; state.powerDirection = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDirection = 1; }
  }

  if (state.phase === 'aiThinking' && now >= state.phaseTimer) takeAiTurn();
  if (state.phase === 'endScored' && now >= state.phaseTimer) advanceAfterEnd();

  if (state.phase === 'sliding') {
    const sweeping = playerIsSweeping();
    const collisions = stepStones(state.stones, dt, sweeping);
    for (const hit of collisions) {
      if (hit.impact > 18) playStoneClick(hit.impact);
    }
    if (state.deliveredStone) {
      spawnBrushParticles(state.deliveredStone, sweeping);
      setSlideSound(stoneSpeed(state.deliveredStone), sweeping);
    }
    if (!anyStoneMoving(state.stones)) finishDelivery();
  }

  for (const p of state.brushParticles) p.life -= dt * 0.9;
  state.brushParticles = state.brushParticles.filter((p) => p.life > 0);
}

function aimGuidePath() {
  const power = state.phase === 'charging' ? state.power : 0.52;
  const speed = PHYSICS.minDeliverySpeed +
    power * (PHYSICS.maxDeliverySpeed - PHYSICS.minDeliverySpeed);
  const key = [state.aimAngle.toFixed(3), power.toFixed(2), state.spin,
    state.stones.length, totalThrown()].join('|');
  if (state.guideCache.key !== key) {
    const sim = simulateDelivery(state.stones, 'red', state.aimAngle, speed, state.spin, false);
    state.guideCache = { key, path: sim.path };
  }
  return state.guideCache.path;
}

function render(now) {
  drawArena(ctx);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.brushParticles);

  if ((state.phase === 'aim' || state.phase === 'charging') && state.turnTeam === 'red') {
    drawAimGuide(ctx, aimGuidePath());
    const preview = makeStone('red', SHEET.hackX, SHEET.centerY);
    drawStone(ctx, preview, false);
  }

  const shot = shotStoneOf(state.stones);
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, stone === shot);
  if (state.phase === 'endScored') drawCountingRings(ctx, state.counting, now);

  const sweeping = playerIsSweeping();
  if (state.phase === 'sliding' && state.deliveredStone && sweeping &&
      !state.deliveredStone.out && stoneSpeed(state.deliveredStone) > 20) {
    drawBroom(ctx, state.deliveredStone, now);
  }

  drawScoreboard(ctx, {
    end: state.end,
    endsTotal: ENDS_PER_MATCH,
    score: state.score,
    hammer: state.hammer,
    stonesLeft: stonesRemaining(state.thrownBy, STONES_PER_TEAM),
    turnTeam: state.phase === 'title' || state.phase === 'matchOver' ? null : state.turnTeam,
  });

  if (state.message && now < state.messageUntil && state.phase !== 'title') {
    drawMessage(ctx, state.message, state.subMessage);
  }

  if (state.phase === 'aim' || state.phase === 'charging') {
    drawPowerMeter(ctx, state.phase === 'charging' ? state.power : 0, state.spin);
    drawHintBar(ctx, 'Mouse aims · hold mouse / Space to charge · release to deliver · Q/E turn');
  } else if (state.phase === 'sliding') {
    drawHintBar(ctx, state.deliveredStone?.team === 'red'
      ? 'Hold the mouse and scrub to sweep — straighter and farther!'
      : 'Aurora is sweeping…');
  } else if (state.phase === 'aiThinking') {
    drawHintBar(ctx, 'Aurora AI is reading the ice…');
  }

  if (state.phase === 'title') drawTitleScreen(ctx, now);
}

// ---- Input ---------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  state.mouse.x = point.x;
  state.mouse.y = point.y;
  state.mouse.lastMoveAt = performance.now();
  if ((state.phase === 'aim' || state.phase === 'charging') && state.turnTeam === 'red') {
    const angle = Math.atan2(point.y - SHEET.centerY, Math.max(point.x - SHEET.hackX, 60));
    state.aimAngle = Math.max(-0.30, Math.min(0.30, angle));
  }
});

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  state.mouse.down = true;
  if (state.phase === 'title') { startMatch(); return; }
  if (state.phase === 'matchOver') { startMatch(); return; }
  if (state.phase === 'endScored') { advanceAfterEnd(); return; }
  if (state.phase === 'aim' && state.turnTeam === 'red') {
    state.phase = 'charging';
    state.power = 0;
    state.powerDirection = 1;
  }
});

window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  if (state.phase === 'charging' && state.turnTeam === 'red') releaseDelivery();
});

function releaseDelivery() {
  const speed = PHYSICS.minDeliverySpeed +
    state.power * (PHYSICS.maxDeliverySpeed - PHYSICS.minDeliverySpeed);
  deliver('red', state.aimAngle, speed, state.spin);
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  state.keys.add(key);
  unlockAudio();
  if (key === 'enter' && (state.phase === 'title' || state.phase === 'matchOver')) startMatch();
  if (key === 'r' && state.phase !== 'title') startMatch();
  if (key === 'q') state.spin = -1;
  if (key === 'e') state.spin = 1;
  if (key === 'arrowup') state.aimAngle = Math.max(-0.30, state.aimAngle - 0.008);
  if (key === 'arrowdown') state.aimAngle = Math.min(0.30, state.aimAngle + 0.008);
  if (key === ' ' && state.phase === 'aim' && state.turnTeam === 'red' && !event.repeat) {
    state.phase = 'charging';
    state.power = 0;
    state.powerDirection = 1;
    event.preventDefault();
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  state.keys.delete(key);
  if (key === ' ' && state.phase === 'charging' && state.turnTeam === 'red') releaseDelivery();
});

// ---- Screenshot scenes ---------------------------------------------------
// ?shot=cover|aim|scoring|title stages a real, reachable game state and
// holds it still, so the entry screenshots show the actual game.

function placeStone(team, x, y, angle = 0) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}

function stageHousePosition() {
  placeStone('red', SHEET.houseX - 18, SHEET.houseY - 26, 0.7);   // shot stone
  placeStone('gold', SHEET.houseX + 44, SHEET.houseY + 38, 2.4);
  placeStone('red', SHEET.houseX + 78, SHEET.houseY - 64, 1.9);
  placeStone('gold', SHEET.houseX - 96, SHEET.houseY + 72, 4.1);
  placeStone('red', SHEET.houseX - 238, SHEET.centerY - 12, 0.3); // centre guard
  placeStone('gold', SHEET.houseX - 196, SHEET.centerY + 96, 5.2);
}

function setupScreenshotScene(name) {
  state.frozen = true;
  state.end = 2;
  state.score = { red: 3, gold: 2 };
  state.hammer = 'red';
  state.thrownBy = { red: 5, gold: 5 };
  state.turnTeam = 'red';
  stageHousePosition();

  if (name === 'cover') {
    state.phase = 'sliding';
    const sliding = placeStone('red', 618, SHEET.centerY - 34, 1.2);
    sliding.vx = 215; sliding.vy = 9; sliding.spin = 1; sliding.delivered = true;
    state.deliveredStone = sliding;
    state.mouse.down = true; // sweeping: broom + brush trail on show
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      state.brushParticles.push({
        x: 500 + t * 175 + Math.random() * 16,
        y: SHEET.centerY - 58 + t * 26 + (Math.random() - 0.5) * 40,
        size: 7 + Math.random() * 10,
        angle: (Math.random() - 0.5) * 0.7,
        life: 0.35 + t * 0.65, maxLife: 1,
      });
    }
    say('Sweep! Sweep!', 'Red drawing to the button — hammer in hand', 60000);
  } else if (name === 'aim') {
    state.phase = 'charging';
    state.power = 0.47;
    state.stones[4].y += 74; // guard stepped aside: the draw line is open
    state.spin = 1;
    state.aimAngle = -0.052;
    say('Your stone', 'Draw weight — hold, then release', 60000);
  } else if (name === 'scoring') {
    state.phase = 'endScored';
    state.thrownBy = { red: 8, gold: 8 };
    const result = scoreEnd(state.stones);
    state.counting = result.counting;
    say('RED scores 1!', 'Shot stone on the button — Gold takes the hammer', 60000);
  } else if (name === 'title') {
    state.phase = 'title';
    state.end = 1;
    state.score = { red: 0, gold: 0 };
    state.thrownBy = { red: 0, gold: 0 };
  }
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) setupScreenshotScene(shotName);

// ---- Main loop -----------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt, now);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
