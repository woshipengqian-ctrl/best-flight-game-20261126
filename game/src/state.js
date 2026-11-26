// Skylark Run — game state and the flight simulation.
// The Skylark flies forward down the valley (rising z), steered by bank and
// pitch; speed follows the throttle, fuel burns with it, and the ground,
// the rings and the runway decide how a sortie ends.
import { GAME, MISSIONS, RUNWAY } from './config.js';

/** Deterministic pseudo-random value in [0, 1) from an integer seed. */
export function seeded(index) {
  const s = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Rolling terrain height at world (x, z); flattened to zero near the runway. */
export function terrainHeight(x, z) {
  const hills =
    7 * Math.sin(x * 0.016 + 1.7) * Math.cos(z * 0.011) +
    4.5 * Math.sin(x * 0.043 + z * 0.019) +
    2.5 * Math.sin(z * 0.031 + 0.6);
  const dz = Math.min(Math.abs(z - RUNWAY.zStart), Math.abs(z - RUNWAY.zEnd));
  const nearRunway = Math.max(0, 1 - dz / 260) * Math.max(0, 1 - Math.abs(x) / 90);
  return hills * (1 - nearRunway);
}

/** Ring (or gate) course for a mission: spaced down the valley, weaving. */
export function buildCourse(mission) {
  const rings = [];
  for (let i = 0; i < mission.rings; i++) {
    const z = 260 + i * 230;
    const x = 58 * Math.sin(i * 1.35 + 0.4);
    const y = terrainHeight(x, z) + 26 + 9 * Math.sin(i * 0.8);
    rings.push({ x, y, z, done: false, centre: false });
  }
  return rings;
}

export function createGameState() {
  return {
    screen: 'title', // title | play | crash | landed | done
    missionIndex: 0,
    mission: MISSIONS[0],
    rings: buildCourse(MISSIONS[0]),
    // Flight state
    x: 0,
    y: GAME.startAltitude,
    z: 0,
    heading: 0, // radians, 0 = due north down the valley
    pitch: 0,
    roll: 0,
    speed: GAME.startSpeed,
    throttle: 0.62,
    verticalSpeed: 0,
    fuel: GAME.fuelCapacity,
    // Run state
    score: 0,
    ringsHit: 0,
    timeLeft: MISSIONS[0].timeLimit,
    elapsed: 0,
    message: '',
    messageUntil: 0,
    bestCombo: 0,
    combo: 0,
    crashReason: '',
    landingQuality: '',
    landed: false,
    // Input, filled by input.js
    keys: {},
    mouse: { x: 0, y: 0, down: false, clicked: false },
  };
}

/** Pick a mission and reset the flight in place, so every holder of the
 *  state object (the loop, the input handlers, the test hook) sees the change. */
export function selectMission(state, index) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.rings = buildCourse(MISSIONS[index]);
  state.timeLeft = MISSIONS[index].timeLimit;
  state.fuel = MISSIONS[index].fuel;
  state.screen = 'title';
  state.score = 0;
  state.ringsHit = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.elapsed = 0;
  state.message = '';
  state.messageUntil = 0;
  state.crashReason = '';
  state.landingQuality = '';
  state.landed = false;
  state.x = 0;
  state.y = GAME.startAltitude;
  state.z = 0;
  state.heading = 0;
  state.pitch = 0;
  state.roll = 0;
  state.speed = GAME.startSpeed;
  state.throttle = 0.62;
  state.verticalSpeed = 0;
  return state;
}

export function startFlight(state) {
  state.screen = 'play';
  state.score = 0;
  state.ringsHit = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.elapsed = 0;
  state.timeLeft = state.mission.timeLimit;
  state.fuel = state.mission.fuel;
  state.x = 0;
  state.y = GAME.startAltitude;
  state.z = 0;
  state.heading = 0;
  state.pitch = 0;
  state.roll = 0;
  state.speed = GAME.startSpeed;
  state.throttle = 0.62;
  state.message = `${state.mission.name} — fly!`;
  state.messageUntil = 3;
  state.landed = false;
  state.crashReason = '';
}

function flash(state, text, seconds = 2.2) {
  state.message = text;
  state.messageUntil = state.elapsed + seconds;
}

function endFlight(state, screen, reason) {
  state.screen = screen;
  if (screen === 'crash') state.crashReason = reason;
  if (screen === 'landed') state.landingQuality = reason;
}

/** One simulation step; random is injected so tests can seed it. */
export function updateGame(state, dt, random = Math.random) {
  if (state.screen !== 'play') return;
  void random;

  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    const bonus = state.ringsHit * 25;
    state.score += bonus;
    endFlight(state, 'done', `Time up — ${state.ringsHit} rings, +${bonus} time bonus`);
    return;
  }

  const keys = state.keys;
  const mouse = state.mouse;

  // --- Throttle: W/S or Shift/Ctrl, plus mouse wheel is not needed. ---
  if (keys['KeyW'] || keys['ShiftLeft'] || keys['ShiftRight']) {
    state.throttle = Math.min(1, state.throttle + dt * 0.7);
  }
  if (keys['KeyS'] || keys['ControlLeft'] || keys['ControlRight']) {
    state.throttle = Math.max(0, state.throttle - dt * 0.7);
  }

  // --- Steering: arrows / A,D bank, arrows / W,S pitch; mouse drag steers too. ---
  let bankInput = 0;
  let pitchInput = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) bankInput -= 1;
  if (keys['ArrowRight'] || keys['KeyD']) bankInput += 1;
  if (keys['ArrowUp']) pitchInput += 1;
  if (keys['ArrowDown']) pitchInput -= 1;
  if (mouse.down) {
    bankInput += Math.max(-1, Math.min(1, (mouse.x - 640) / 320));
    pitchInput += Math.max(-1, Math.min(1, (400 - mouse.y) / 240));
  }
  bankInput = Math.max(-1, Math.min(1, bankInput));
  pitchInput = Math.max(-1, Math.min(1, pitchInput));

  const targetRoll = bankInput * 0.85;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 5);
  const targetPitch = pitchInput * 0.42;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 3.5);

  // --- Speed, fuel and motion. ---
  const fuelled = state.fuel > 0;
  const effectiveThrottle = fuelled ? state.throttle : 0;
  const targetSpeed = effectiveThrottle * GAME.maxSpeed;
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.55);
  if (fuelled) state.fuel = Math.max(0, state.fuel - state.throttle * GAME.fuelBurn * dt);

  state.heading += -state.roll * GAME.turnRate * dt * (0.35 + state.speed / GAME.maxSpeed);
  const forward = state.speed * dt;
  state.z += Math.cos(state.heading) * forward;
  state.x += Math.sin(state.heading) * forward;
  const climb = Math.sin(state.pitch) * state.speed * GAME.climbRate;
  state.verticalSpeed = climb;
  state.y += climb * dt;
  if (state.y > GAME.maxAltitude) {
    state.y = GAME.maxAltitude;
    state.pitch = Math.min(state.pitch, 0);
  }

  // --- Stall: too slow and the nose drops. ---
  if (state.speed < GAME.minFlySpeed && state.y > terrainHeight(state.x, state.z) + 6) {
    state.pitch -= dt * 0.35;
    state.y += state.pitch * state.speed * dt;
    if (state.speed < 26) flash(state, 'STALL — throttle up!', 1.2);
  }

  // --- Rings and gates. ---
  for (const ring of state.rings) {
    if (ring.done) continue;
    const dz = state.z - ring.z;
    if (dz > 4) {
      // Flew past it: combo breaks.
      ring.done = true;
      ring.missed = true;
      state.combo = 0;
      flash(state, 'Ring missed', 1.4);
      continue;
    }
    if (Math.abs(dz) <= 4) {
      const dx = state.x - ring.x;
      const dy = state.y - ring.y;
      const dist = Math.hypot(dx, dy);
      if (dist < GAME.ringRadius) {
        ring.done = true;
        ring.centre = dist < GAME.ringRadius * 0.45;
        state.ringsHit += 1;
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const points = GAME.ringScore + (ring.centre ? GAME.ringCentreBonus : 0) + (state.combo - 1) * 10;
        state.score += points;
        flash(state, ring.centre ? `DEAD CENTRE! +${points}` : `Ring ${state.ringsHit}! +${points}`);
        if (state.ringsHit === state.rings.length) {
          state.score += 200;
          flash(state, 'All rings! +200 — now land on Runway 27', 3);
        }
      }
    }
  }

  // --- Ground and runway. ---
  const ground = terrainHeight(state.x, state.z);
  const overRunway =
    state.z > RUNWAY.zStart && state.z < RUNWAY.zEnd && Math.abs(state.x) < RUNWAY.halfWidth;
  if (state.y <= ground + GAME.groundClearance) {
    if (overRunway && Math.abs(state.verticalSpeed) < 9 && state.speed < 95 && state.speed > 30) {
      const quality =
        Math.abs(state.verticalSpeed) < 4 && Math.abs(state.roll) < 0.15
          ? 'Butter-smooth touchdown'
          : 'Down safe, a little firm';
      state.score += GAME.landingScore;
      state.landed = true;
      endFlight(state, 'landed', quality);
      return;
    }
    if (overRunway && state.speed >= 95) {
      endFlight(state, 'crash', 'Too fast for the runway — overshot into the grass');
      return;
    }
    endFlight(state, 'crash', state.speed < GAME.minFlySpeed ? 'Stalled into the hillside' : 'Flew into the terrain');
    return;
  }

  // --- Valley walls: flying too far sideways meets the ridge. ---
  if (Math.abs(state.x) > 420) {
    endFlight(state, 'crash', 'Clipped the valley ridge');
  }
}
