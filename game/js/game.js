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
  applyHogLineRule, distanceToButton, nextHammer, scoreEnd, stonesRemaining, throwingTeam,
} from './rules.js';
import { AI_CALL_LABELS, chooseAiShot } from './ai.js';
import {
  buildActors, drawAimGuide, drawArena, drawBrushTrail, drawCountingRings,
  drawHintBar, drawMessage, drawPowerMeter, drawScoreboard, drawSheet,
  drawStatsPanel, drawStone, drawTitleScreen, shotStoneOf,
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
  mode: 'classic', difficulty: 'pro', endsTotal: ENDS_PER_MATCH,
  comet: { red: true, gold: true }, cometArmed: false,
  sparks: [],
  stats: { endsWon: { red: 0, gold: 0 }, takeouts: 0, bestDraw: null, cometUsed: false },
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

const MODE_ENDS = { quick: 2, classic: 4, championship: 6 };
function startMatch() {
  state.score = { red: 0, gold: 0 };
  state.end = 1;
  state.endsTotal = MODE_ENDS[state.mode] ?? ENDS_PER_MATCH;
  state.comet = { red: true, gold: true };
  state.cometArmed = false;
  state.stats = { endsWon: { red: 0, gold: 0 }, takeouts: 0, bestDraw: null, cometUsed: false };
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

function deliver(team, angle, speed, spin, aiCall = null, comet = false) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.comet = comet;
  if (comet) { state.comet[team] = false; if (team === 'red') state.stats.cometUsed = true; }
  stone.delivered = true;
  stone.moving = true;
  state.stones.push(stone);
  state.deliveredStone = stone;
  state.thrownBy[team] += 1;
  state.aiSweeping = team === 'gold' && aiCall !== 'takeout';
  state.phase = 'sliding';
  playDeliveryRelease();
  if (comet) say('☄ COMET STONE!', 'Aurora surge bends it hard — sweep to tame the curl!', 2000);
  else if (team === 'red') say('Sweep! Sweep!', 'Hold the mouse and scrub — sweeping stretches the slide.', 1800);
}

function finishDelivery() {
  const thrown = state.deliveredStone;
  if (thrown && thrown.team === 'red' && !thrown.out) {
    const d = distanceToButton(thrown);
    if (state.stats.bestDraw == null || d < state.stats.bestDraw) state.stats.bestDraw = d;
  }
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
    state.stats.endsWon[result.scoringTeam] += 1;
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
  if (state.end >= state.endsTotal) {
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
  say(`End ${state.end} of ${state.endsTotal}`,
    state.hammer === 'red' ? 'You hold the hammer — last stone is yours.' : 'Gold holds the hammer this end.');
}

function takeAiTurn() {
  const stonesLeft = STONES_PER_TEAM - state.thrownBy.gold;
  const shot = chooseAiShot(state.stones, 'gold', stonesLeft, state.hammer === 'gold', state.difficulty);
  say(AI_CALL_LABELS[shot.call] ?? 'Aurora delivers…', '', 1600);
  const aiComet = state.comet.gold && state.end >= state.endsTotal && stonesLeft === 1;
  deliver('gold', shot.angle, shot.speed, shot.spin, shot.call, aiComet);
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
      if (hit.impact > 18) {
        playStoneClick(hit.impact);
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 130;
          state.sparks.push({ x: (hit.a.x + hit.b.x) / 2, y: (hit.a.y + hit.b.y) / 2,
            vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, maxLife: 0.45 });
        }
        if (state.deliveredStone?.team === 'red' && hit.impact > 60 &&
            (hit.a.team === 'gold' || hit.b.team === 'gold')) state.stats.takeouts += 1;
      }
    }
    if (state.deliveredStone?.comet && stoneSpeed(state.deliveredStone) > 30) {
      for (let i = 0; i < 3; i++) {
        state.sparks.push({ x: state.deliveredStone.x - 14 + (Math.random() - 0.5) * 16,
          y: state.deliveredStone.y + (Math.random() - 0.5) * 16,
          vx: -30 - Math.random() * 40, vy: (Math.random() - 0.5) * 30,
          life: 0.7, maxLife: 0.7, comet: true });
      }
    }
    if (state.deliveredStone) {
      spawnBrushParticles(state.deliveredStone, sweeping);
      setSlideSound(stoneSpeed(state.deliveredStone), sweeping);
    }
    if (!anyStoneMoving(state.stones)) finishDelivery();
  }

  for (const p of state.brushParticles) p.life -= dt * 0.9;
  state.brushParticles = state.brushParticles.filter((p) => p.life > 0);
  for (const sp of state.sparks) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt; }
  state.sparks = state.sparks.filter((sp) => sp.life > 0);
}

function aimGuidePath() {
  const power = state.phase === 'charging' ? state.power : 0.52;
  const speed = PHYSICS.minDeliverySpeed +
    power * (PHYSICS.maxDeliverySpeed - PHYSICS.minDeliverySpeed);
  const key = [state.aimAngle.toFixed(3), power.toFixed(2), state.spin,
    state.stones.length, totalThrown(), state.cometArmed].join('|');
  if (state.guideCache.key !== key) {
    const sim = simulateDelivery(state.stones, 'red', state.aimAngle, speed, state.spin, false, state.cometArmed);
    state.guideCache = { key, path: sim.path };
  }
  return state.guideCache.path;
}

function render(now) {
  drawArena(ctx, now);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.brushParticles);
  for (const sp of state.sparks) {
    const a = Math.max(0, sp.life / sp.maxLife);
    ctx.fillStyle = sp.comet ? `rgba(110,255,205,${a})` : `rgba(255,220,130,${a})`;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.comet ? 3.4 : 2.6, 0, Math.PI * 2); ctx.fill();
  }

  if ((state.phase === 'aim' || state.phase === 'charging') && state.turnTeam === 'red') {
    drawAimGuide(ctx, aimGuidePath());
    const preview = makeStone('red', SHEET.hackX, SHEET.centerY);
    preview.comet = state.cometArmed;
    drawStone(ctx, preview, false);
  }

  const shot = shotStoneOf(state.stones);
  // Athletes share the ice with the stones, depth-sorted by their feet.
  const actors = buildActors({
    phase: state.phase, turnTeam: state.turnTeam, stone: state.deliveredStone,
    sweeping: playerIsSweeping(), timeMs: now,
  });
  const overlayPhase = state.phase === 'title' || state.phase === 'matchOver';
  const entities = state.stones.map((stone) => ({
    y: stone.y + 12, draw: () => drawStone(ctx, stone, stone === shot),
  }));
  if (!overlayPhase) entities.push(...actors.map((a) => ({ y: a.y, draw: () => a.draw(ctx) })));
  entities.sort((a, b) => a.y - b.y);
  for (const entity of entities) entity.draw();
  if (state.phase === 'endScored') drawCountingRings(ctx, state.counting, now);

  drawScoreboard(ctx, {
    end: state.end,
    endsTotal: state.endsTotal, comet: state.comet, difficulty: state.difficulty,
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

  if (state.phase === 'matchOver') drawStatsPanel(ctx, state.stats, state.score);
  if (state.phase === 'title') drawTitleScreen(ctx, now, state);
  if (overlayPhase) for (const actor of actors) actor.draw(ctx);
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
  if (state.phase === 'title') {
    const pt = canvasPoint(event);
    const modes = ['quick', 'classic', 'championship'];
    modes.forEach((m, i) => {
      const x = 640 + (i - 1) * 262;
      if (Math.abs(pt.x - x) < 118 && pt.y > 356 && pt.y < 430) state.mode = m;
    });
    ['rookie', 'pro', 'master'].forEach((d, i) => {
      const x = 580 + i * 132;
      if (Math.abs(pt.x - x) < 58 && pt.y > 466 && pt.y < 504) state.difficulty = d;
    });
    if (pt.y > 545) startMatch();
    return;
  }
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
  deliver('red', state.aimAngle, speed, state.spin, null, state.cometArmed && state.comet.red);
  state.cometArmed = false;
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  state.keys.add(key);
  unlockAudio();
  if (key === 'enter' && (state.phase === 'title' || state.phase === 'matchOver')) startMatch();
  if (key === 'r' && state.phase !== 'title') startMatch();
  if (state.phase === 'title') {
    if (key === '1') state.mode = 'quick';
    if (key === '2') state.mode = 'classic';
    if (key === '3') state.mode = 'championship';
    if (key === 'd') state.difficulty = { rookie: 'pro', pro: 'master', master: 'rookie' }[state.difficulty];
  }
  if (key === 'c' && (state.phase === 'aim') && state.comet.red) {
    state.cometArmed = !state.cometArmed;
    say(state.cometArmed ? '☄ Comet stone armed!' : 'Comet stone held back',
      state.cometArmed ? 'It bends almost twice as hard. One per match.' : '', 1600);
  }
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
    sliding.comet = true;
    state.comet.red = false; state.stats.cometUsed = true;
    for (let i = 0; i < 90; i++) { // comet star-dust trail
      const t = i / 90;
      state.sparks.push({ x: 618 - t * 330 + (Math.random() - 0.5) * 22,
        y: SHEET.centerY - 34 + t * 46 + (Math.random() - 0.5) * 26,
        vx: 0, vy: 0, life: 0.25 + (1 - t) * 0.7, maxLife: 0.95, comet: true });
    }
    for (let i = 0; i < 26; i++) { // impact sparks at the guard
      const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 90;
      state.sparks.push({ x: 770, y: SHEET.centerY - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.2 + Math.random() * 0.3, maxLife: 0.5 });
    }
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
    say('☄ COMET STONE!', 'Aurora surge bends it to the button — sweep!', 60000);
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
    state.stats = { endsWon: { red: 2, gold: 1 }, takeouts: 3, bestDraw: 18, cometUsed: true };
    say('RED scores 1!', 'Shot stone on the button — Gold takes the hammer', 60000);
  } else if (name === 'title' || name === 'menu') {
    state.phase = 'title';
    state.end = 1;
    state.score = { red: 0, gold: 0 };
    state.thrownBy = { red: 0, gold: 0 };
  } else if (name === 'stats') {
    state.phase = 'matchOver';
    state.end = 4; state.score = { red: 6, gold: 4 };
    state.thrownBy = { red: 8, gold: 8 };
    state.stats = { endsWon: { red: 3, gold: 1 }, takeouts: 4, bestDraw: 14, cometUsed: true };
    state.comet = { red: false, gold: false };
    say('🏆 You win the match!', 'Final score 6 — 4. Click or press R to play again.', 60000);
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
