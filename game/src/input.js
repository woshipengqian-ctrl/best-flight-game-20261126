// Skylark Run — keyboard and mouse input.
// Arrows / A,D bank, Up/Down pitch, W/S or Shift/Ctrl throttle, mouse drag
// steers, clicks pick a mission on the title screen and restart after a flight.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { selectMission, startFlight } from './state.js';

export function attachInput(canvas, state, sounds, toLogical) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    state.keys[event.code] = true;
    sounds.ensure();
    if (state.screen === 'title') {
      if (event.code === 'Digit1' || event.code === 'Numpad1') selectMission(state, 0);
      if (event.code === 'Digit2' || event.code === 'Numpad2') selectMission(state, 1);
      if (event.code === 'Digit3' || event.code === 'Numpad3') selectMission(state, 2);
      if (event.code === 'Enter' || event.code === 'Space') {
        sounds.click();
        startFlight(state);
      }
    } else if (state.screen === 'play') {
      if (event.code === 'KeyM') sounds.enabled = !sounds.enabled;
    } else if (event.code === 'KeyR' || event.code === 'Enter' || event.code === 'Space') {
      // After a flight ends, R / Enter / Space flies the same mission again.
      selectMission(state, state.missionIndex);
      startFlight(state);
    }
  });
  window.addEventListener('keyup', (event) => {
    state.keys[event.code] = false;
  });

  function track(event) {
    const rect = canvas.getBoundingClientRect();
    const point = toLogical(event.clientX, event.clientY, rect);
    state.mouse.x = Math.max(0, Math.min(VIEW_WIDTH, point.x));
    state.mouse.y = Math.max(0, Math.min(VIEW_HEIGHT, point.y));
  }

  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (event) => {
    sounds.ensure();
    track(event);
    state.mouse.down = true;
    handleClick(state, sounds);
  });
  window.addEventListener('mouseup', () => {
    state.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** A click on the title screen picks a mission card or starts flying. */
function handleClick(state, sounds) {
  if (state.screen === 'title') {
    const x = state.mouse.x;
    const y = state.mouse.y;
    for (let i = 0; i < 3; i++) {
      const cardX = 190 + i * 300;
      if (x >= cardX && x <= cardX + 280 && y >= 430 && y <= 600) {
        selectMission(state, i);
        sounds.click();
        return;
      }
    }
    if (y >= 630 && y <= 690 && x >= 490 && x <= 790) {
      sounds.click();
      startFlight(state);
    }
    return;
  }
  if (state.screen !== 'play') {
    const x = state.mouse.x;
    const y = state.mouse.y;
    if (y >= 620 && y <= 680 && x >= 490 && x <= 790) {
      selectMission(state, state.missionIndex);
      sounds.click();
      startFlight(state);
    }
  }
}
