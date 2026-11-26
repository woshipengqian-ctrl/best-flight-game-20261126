// Skylark Run — deterministic screenshot scenes for ?shot=start|play|end.
// Each scene sets a fixed, hand-built state (never a live simulation), so the
// same URL always renders the same frame: the title over the valley at dawn,
// a ring run mid-flight with the HUD lit, and a touchdown on Runway 27.
// The game itself is untouched — shots only stage the state.
import { createGameState, selectMission } from './state.js';

function stagedPlayState() {
  let state = createGameState();
  state = selectMission(state, 0);
  state.screen = 'play';
  state.elapsed = 41;
  state.timeLeft = 109;
  state.score = 460;
  state.ringsHit = 4;
  state.combo = 3;
  state.bestCombo = 3;
  state.fuel = 78;
  state.x = 12;
  state.y = 52;
  state.z = 1010;
  state.heading = -0.06;
  state.pitch = 0.05;
  state.roll = -0.18;
  state.speed = 132;
  state.throttle = 0.78;
  state.verticalSpeed = 6.2;
  state.rings[0].done = true;
  state.rings[1].done = true;
  state.rings[2].done = true;
  state.rings[3].done = true;
  state.rings[3].centre = true;
  state.message = 'DEAD CENTRE! +160';
  state.messageUntil = 9999;
  return state;
}

function stagedTitleState() {
  let state = createGameState();
  state = selectMission(state, 0);
  state.screen = 'title';
  state.y = 60;
  state.z = 0;
  state.speed = 0;
  state.throttle = 0;
  return state;
}

function stagedEndState() {
  let state = createGameState();
  state = selectMission(state, 2);
  state.screen = 'landed';
  state.elapsed = 148;
  state.timeLeft = 62;
  state.score = 1240;
  state.ringsHit = 4;
  state.combo = 0;
  state.bestCombo = 4;
  state.fuel = 41;
  state.x = 2;
  state.y = 1.4;
  state.z = 2680;
  state.heading = 0.01;
  state.pitch = 0;
  state.roll = 0;
  state.speed = 62;
  state.throttle = 0.2;
  state.verticalSpeed = -2.1;
  state.landed = true;
  state.landingQuality = 'Butter-smooth touchdown';
  for (const ring of state.rings) ring.done = true;
  return state;
}

/** Return the staged state for the named shot ('start' is the default). */
export function stageShot(name) {
  if (name === 'play') return stagedPlayState();
  if (name === 'end') return stagedEndState();
  return stagedTitleState();
}
