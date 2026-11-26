// Skylark Run — boot and frame loop.
// Fits the 1280x800 canvas to the window, wires input and sound, steps the
// simulation on a fixed clock, and paints every frame. With ?shot=start|play|end
// in the URL it paints one staged scene instead, for screenshots.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { SkylarkSounds } from './audio.js';
import { attachInput } from './input.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { createGameState, updateGame } from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sounds = new SkylarkSounds();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const errors = [];
window.addEventListener('error', (event) => {
  errors.push(String(event.message || event.error));
  if (status) status.textContent = `GAME ERROR: ${errors.join(' | ')}`;
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
}

function toLogical(clientX, clientY, rect) {
  return {
    x: (clientX / rect.width) * VIEW_WIDTH,
    y: (clientY / rect.height) * VIEW_HEIGHT,
  };
}

let state;
if (shotName) {
  state = stageShot(shotName);
} else {
  state = createGameState();
}

fitCanvas();
window.addEventListener('resize', fitCanvas);
attachInput(canvas, state, sounds, toLogical);
// Exposed for automated play-testing only; the game never reads it.
window.__skylarkState = state;

let lastTime = performance.now();
let lastRingsHit = state.ringsHit;
let lastScreen = state.screen;

function announce() {
  if (!status) return;
  if (state.screen === 'play') {
    status.textContent = `Skylark Run. ${Math.ceil(state.timeLeft)} seconds left. Score ${state.score}. ${state.ringsHit} of ${state.rings.length} rings.`;
  } else if (state.screen === 'crash') {
    status.textContent = `Crashed. ${state.crashReason}. Score ${state.score}.`;
  } else if (state.screen === 'landed') {
    status.textContent = `Landed on Runway 27. ${state.landingQuality}. Score ${state.score}.`;
  } else if (state.screen === 'done') {
    status.textContent = `Time up. You scored ${state.score}.`;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotName) {
    updateGame(state, dt, Math.random);
    if (state.screen === 'play') {
      sounds.update(state.throttle, state.speed);
      if (state.ringsHit > lastRingsHit) {
        const ring = state.rings.find((r) => r.done && !r.missed);
        sounds.ring(ring ? ring.centre : false);
      }
    } else if (state.screen === 'crash' && lastScreen === 'play') {
      sounds.thud();
      sounds.idle();
    } else if (state.screen === 'landed' && lastScreen === 'play') {
      sounds.fanfare();
      sounds.idle();
    } else if (state.screen === 'done' && lastScreen === 'play') {
      sounds.idle();
    }
    lastRingsHit = state.ringsHit;
    lastScreen = state.screen;
    announce();
  } else if (status && !status.textContent) {
    const resources = performance.getEntriesByType('resource').length;
    status.textContent = `shot ready; resources=${resources}; errors=${errors.length}`;
  }
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
