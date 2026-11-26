// Skylark Run — canvas renderer.
// A chase view: the camera sits behind the Skylark and looks down the valley.
// Terrain, trees, clouds, rings and the runway are projected from world space
// each frame; the aircraft, the instruments and the HUD are drawn on top.
import { COLORS, GAME, MISSIONS, RUNWAY, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { seeded, terrainHeight } from './state.js';

const CENTER_X = VIEW_WIDTH / 2;
const HORIZON_Y = VIEW_HEIGHT * 0.42;
const FOCAL = 560;

const TREES = [];
for (let i = 0; i < 260; i++) {
  TREES.push({
    x: (seeded(i) * 2 - 1) * 380,
    z: 90 + seeded(i + 500) * 3900,
    size: 9 + seeded(i + 900) * 10,
  });
}
TREES.sort((a, b) => b.z - a.z);

const CLOUDS = [];
for (let i = 0; i < 22; i++) {
  CLOUDS.push({
    x: (seeded(i + 200) * 2 - 1) * 520,
    y: 78 + seeded(i + 300) * 55,
    z: 150 + seeded(i + 400) * 3600,
    size: 42 + seeded(i + 700) * 46,
  });
}

const RIDGE = [];
for (let i = 0; i <= 40; i++) {
  RIDGE.push(40 + seeded(i + 50) * 130);
}

function makeCamera(state) {
  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  return {
    x: state.x - fx * 9,
    y: state.y + 2.4,
    z: state.z - fz * 9,
    heading: state.heading,
    pitch: state.pitch * 0.55,
  };
}

/** Project a world point to screen space; null when behind the camera. */
function project(cam, x, y, z) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const cz0 = dx * sinH + dz * cosH;
  const cx = dx * cosH - dz * sinH;
  const sinP = Math.sin(cam.pitch);
  const cosP = Math.cos(cam.pitch);
  const cy = dy * cosP - cz0 * sinP;
  const cz = dy * sinP + cz0 * cosP;
  if (cz < 2) return null;
  return {
    x: CENTER_X + (cx / cz) * FOCAL,
    y: HORIZON_Y - (cy / cz) * FOCAL,
    depth: cz,
  };
}

function drawSky(ctx, cam) {
  const gradient = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 60);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(0.65, COLORS.skyMid);
  gradient.addColorStop(1, COLORS.horizon);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, HORIZON_Y + 60);
  // Sun, fixed in the sky ahead-left.
  const sunX = CENTER_X - 420 - cam.heading * 500;
  const sunY = 110;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
  glow.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 226, 140, 0.55)');
  glow.addColorStop(1, 'rgba(255, 226, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = '#fff7d0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountains(ctx, cam) {
  const baseY = HORIZON_Y + 46;
  const offset = -cam.heading * 900;
  const span = VIEW_WIDTH + 400;
  ctx.beginPath();
  ctx.moveTo(-200, baseY);
  for (let i = 0; i <= 40; i++) {
    const x = -200 + (i / 40) * span + offset * 0.2;
    const wrapped = ((x + 200) % span + span) % span - 200;
    ctx.lineTo(wrapped, baseY - RIDGE[i]);
  }
  ctx.lineTo(VIEW_WIDTH + 200, baseY);
  ctx.closePath();
  ctx.fillStyle = '#6d8fb8';
  ctx.fill();
  // Snow caps on the tallest peaks.
  ctx.fillStyle = 'rgba(240, 248, 255, 0.85)';
  for (let i = 0; i <= 40; i += 2) {
    if (RIDGE[i] < 120) continue;
    const x = -200 + (i / 40) * span + offset * 0.2;
    const wrapped = ((x + 200) % span + span) % span - 200;
    ctx.beginPath();
    ctx.moveTo(wrapped - 16, baseY - RIDGE[i] + 26);
    ctx.lineTo(wrapped, baseY - RIDGE[i]);
    ctx.lineTo(wrapped + 16, baseY - RIDGE[i] + 26);
    ctx.closePath();
    ctx.fill();
  }
}

function riverX(z) {
  return 120 * Math.sin(z * 0.004) + 40 * Math.sin(z * 0.0013);
}

function drawTerrain(ctx, cam) {
  const zStart = Math.max(0, Math.floor((cam.z + 12) / 28) * 28);
  const xStart = Math.floor((cam.x - 330) / 25) * 25;
  let prevRow = null;
  for (let z = zStart; z < cam.z + 880; z += 28) {
    const row = [];
    for (let x = xStart; x <= cam.x + 330; x += 25) {
      const p = project(cam, x, terrainHeight(x, z), z);
      row.push(p);
    }
    if (prevRow) {
      const zIndex = Math.round(z / 28);
      for (let i = 0; i < row.length - 1; i++) {
        const a = prevRow[i];
        const b = prevRow[i + 1];
        const c = row[i + 1];
        const d = row[i];
        if (!a || !b || !c || !d) continue;
        const xIndex = Math.round((xStart + i * 25) / 25);
        const midX = xStart + i * 25 + 12;
        const inRiver = Math.abs(midX - riverX(z)) < 15;
        const far = Math.min(1, (z - cam.z) / 880);
        let base = (xIndex + zIndex) % 2 === 0 ? COLORS.groundLight : COLORS.groundDark;
        if (inRiver) base = COLORS.water;
        ctx.fillStyle = base;
        ctx.globalAlpha = 1 - far * 0.55;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    prevRow = row;
  }
}

function drawTrees(ctx, cam) {
  for (const tree of TREES) {
    if (tree.z < cam.z + 6 || tree.z > cam.z + 760) continue;
    const groundY = terrainHeight(tree.x, tree.z);
    const base = project(cam, tree.x, groundY, tree.z);
    if (!base) continue;
    const scale = FOCAL / base.depth;
    const height = tree.size * scale * 1.6;
    if (height < 2) continue;
    const width = height * 0.55;
    ctx.fillStyle = '#5d4326';
    ctx.fillRect(base.x - width * 0.08, base.y - height * 0.3, width * 0.16, height * 0.3);
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - height);
    ctx.lineTo(base.x - width / 2, base.y - height * 0.25);
    ctx.lineTo(base.x + width / 2, base.y - height * 0.25);
    ctx.closePath();
    ctx.fill();
  }
}

function drawClouds(ctx, cam) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  for (const cloud of CLOUDS) {
    if (cloud.z < cam.z - 40 || cloud.z > cam.z + 2000) continue;
    const p = project(cam, cloud.x, cloud.y, cloud.z);
    if (!p) continue;
    const r = (cloud.size * FOCAL) / p.depth;
    if (r < 3 || r > 260) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.7, p.y + r * 0.08, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.7, p.y + r * 0.08, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRunway(ctx, cam) {
  const corners = [
    project(cam, -RUNWAY.halfWidth, 0.4, RUNWAY.zStart),
    project(cam, RUNWAY.halfWidth, 0.4, RUNWAY.zStart),
    project(cam, RUNWAY.halfWidth, 0.4, RUNWAY.zEnd),
    project(cam, -RUNWAY.halfWidth, 0.4, RUNWAY.zEnd),
  ];
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = COLORS.runway;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  corners.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.closePath();
  ctx.fill();
  // Centreline dashes.
  ctx.fillStyle = COLORS.runwayMark;
  for (let z = RUNWAY.zStart + 20; z < RUNWAY.zEnd; z += 42) {
    const a = project(cam, -1.2, 0.6, z);
    const b = project(cam, 1.2, 0.6, z);
    const c = project(cam, 1.2, 0.6, z + 20);
    const d = project(cam, -1.2, 0.6, z + 20);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
  // Threshold bars at the near end.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = project(cam, side * (4 + i * 4) - 1.4, 0.6, RUNWAY.zStart + 8);
      const b = project(cam, side * (4 + i * 4) + 1.4, 0.6, RUNWAY.zStart + 8);
      const c = project(cam, side * (4 + i * 4) + 1.4, 0.6, RUNWAY.zStart + 26);
      const d = project(cam, side * (4 + i * 4) - 1.4, 0.6, RUNWAY.zStart + 26);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawRings(ctx, cam, state) {
  const sorted = [...state.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    if (ring.z < cam.z - 20) continue;
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p) continue;
    const radius = (GAME.ringRadius * FOCAL) / p.depth;
    if (radius < 2 || radius > 420) continue;
    const color = ring.done && !ring.missed ? COLORS.ringDone : COLORS.ring;
    ctx.globalAlpha = ring.done ? 0.35 : 1;
    ctx.lineWidth = Math.max(3, radius * 0.14);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, radius * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    // Depth cue: a faint tether down to the ground.
    const ground = project(cam, ring.x, terrainHeight(ring.x, ring.z), ring.z);
    if (ground) {
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + radius);
      ctx.lineTo(ground.x, ground.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;
  }
}

function drawPlaneShadow(ctx, cam, state) {
  const groundY = terrainHeight(state.x, state.z);
  const p = project(cam, state.x, groundY + 0.6, state.z + 2);
  if (!p) return;
  const size = Math.max(4, (26 * FOCAL) / p.depth);
  ctx.fillStyle = 'rgba(10, 20, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, size, size * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The Skylark herself, drawn in screen space from behind and slightly above. */
function drawPlane(ctx, state) {
  const px = CENTER_X;
  const py = VIEW_HEIGHT * 0.66;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.roll * 0.9);
  // Main wings.
  ctx.fillStyle = '#d8433a';
  ctx.beginPath();
  ctx.moveTo(-150, 6);
  ctx.lineTo(-30, -14);
  ctx.lineTo(30, -14);
  ctx.lineTo(150, 6);
  ctx.lineTo(138, 20);
  ctx.lineTo(28, 8);
  ctx.lineTo(-28, 8);
  ctx.lineTo(-138, 20);
  ctx.closePath();
  ctx.fill();
  // Wing tips and nav lights.
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(-150, 4, 16, 14);
  ctx.fillRect(134, 4, 16, 14);
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(-152, 11, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#37e07a';
  ctx.beginPath();
  ctx.arc(152, 11, 5, 0, Math.PI * 2);
  ctx.fill();
  // Fuselage: tail near the camera, nose away up-screen.
  ctx.fillStyle = '#efe8d8';
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(20, -70, 22, -10);
  ctx.quadraticCurveTo(23, 34, 16, 58);
  ctx.lineTo(-16, 58);
  ctx.quadraticCurveTo(-23, 34, -22, -10);
  ctx.quadraticCurveTo(-20, -70, 0, -118);
  ctx.closePath();
  ctx.fill();
  // Red cheatline along the fuselage.
  ctx.fillStyle = '#d8433a';
  ctx.fillRect(-22, -34, 44, 7);
  // Canopy.
  ctx.fillStyle = '#9fd4ef';
  ctx.beginPath();
  ctx.ellipse(0, -58, 13, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-4, -66, 5, 12, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Tailplane and fin.
  ctx.fillStyle = '#d8433a';
  ctx.beginPath();
  ctx.moveTo(-52, 44);
  ctx.lineTo(52, 44);
  ctx.lineTo(40, 58);
  ctx.lineTo(-40, 58);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(-12, 62);
  ctx.lineTo(12, 62);
  ctx.closePath();
  ctx.fill();
  // Engine exhaust glow when the throttle is up.
  if (state.throttle > 0.25 && state.screen === 'play') {
    const glow = Math.random() * 0.25 + 0.25 + state.throttle * 0.3;
    ctx.fillStyle = `rgba(255, 170, 60, ${glow})`;
    ctx.beginPath();
    ctx.ellipse(0, 62, 9, 12 + state.throttle * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCompass(ctx, state) {
  const headings = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const deg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(CENTER_X - 220, 14, 440, 34);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let d = -60; d <= 60; d += 15) {
    const h = (deg + d + 360) % 360;
    const x = CENTER_X + (d / 60) * 200;
    const label = h % 45 === 0 ? headings[Math.round(h / 45) % 8] : `${Math.round(h / 5) * 5}°`;
    ctx.globalAlpha = 1 - Math.abs(d) / 90;
    ctx.fillText(label, x, 31);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(CENTER_X - 7, 14);
  ctx.lineTo(CENTER_X + 7, 14);
  ctx.lineTo(CENTER_X, 24);
  ctx.closePath();
  ctx.fill();
}

function drawHudTop(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(14, 14, 300, 96);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ALT', 28, 32);
  ctx.fillText('SPD', 28, 58);
  ctx.fillText('HDG', 28, 84);
  ctx.font = 'bold 22px system-ui, sans-serif';
  const alt = Math.max(0, Math.round((state.y - terrainHeight(state.x, state.z)) * 3.28));
  ctx.fillText(`${alt} ft`, 92, 32);
  ctx.fillText(`${Math.round(state.speed)} kt`, 92, 58);
  const deg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;
  ctx.fillText(`${String(Math.round(deg)).padStart(3, '0')}°`, 92, 84);
  // Score, rings, time, fuel — top right.
  ctx.fillStyle = COLORS.hudPanel;
  ctx.fillRect(VIEW_WIDTH - 314, 14, 300, 96);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SCORE', VIEW_WIDTH - 300, 32);
  ctx.fillText('RINGS', VIEW_WIDTH - 300, 58);
  ctx.fillText('TIME', VIEW_WIDTH - 300, 84);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${state.score}`, VIEW_WIDTH - 218, 32);
  ctx.fillText(`${state.ringsHit}/${state.rings.length}`, VIEW_WIDTH - 218, 58);
  const timeColor = state.timeLeft < 20 ? COLORS.hudRed : COLORS.hudText;
  ctx.fillStyle = timeColor;
  ctx.fillText(`${Math.ceil(state.timeLeft)}s`, VIEW_WIDTH - 218, 84);
  // Fuel bar under the top-right panel.
  const fuelW = 300 * (state.fuel / 100);
  ctx.fillStyle = 'rgba(8, 18, 32, 0.72)';
  ctx.fillRect(VIEW_WIDTH - 314, 118, 300, 14);
  ctx.fillStyle = state.fuel < 20 ? COLORS.hudRed : COLORS.hudGreen;
  ctx.fillRect(VIEW_WIDTH - 314, 118, fuelW, 14);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('FUEL', VIEW_WIDTH - 318, 125);
  ctx.textAlign = 'left';
}

function drawInstruments(ctx, state) {
  // Lit instrument panel along the bottom.
  ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
  ctx.fillRect(0, VIEW_HEIGHT - 96, VIEW_WIDTH, 96);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(0, VIEW_HEIGHT - 96, VIEW_WIDTH, 2);

  // Artificial horizon.
  const hx = 120;
  const hy = VIEW_HEIGHT - 48;
  const hr = 38;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-state.roll);
  ctx.translate(0, state.pitch * 90);
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-hr, -hr * 2, hr * 2, hr * 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-hr, 0, hr * 2, hr * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-hr, -1, hr * 2, 2);
  ctx.restore();
  ctx.strokeStyle = '#cfe6f5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.hudAmber;
  ctx.beginPath();
  ctx.moveTo(hx - 14, hy);
  ctx.lineTo(hx + 14, hy);
  ctx.lineTo(hx, hy + 6);
  ctx.closePath();
  ctx.fill();

  // Airspeed tape.
  drawTape(ctx, 250, 'AIRSPEED', state.speed, 20, 200, 'kt');
  // Altimeter tape (feet above the valley floor).
  const altFt = Math.max(0, Math.round((state.y - terrainHeight(state.x, state.z)) * 3.28));
  drawTape(ctx, 420, 'ALTITUDE', altFt, 100, 1200, 'ft');
  // Throttle bar.
  const tx = 620;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', tx + 70, VIEW_HEIGHT - 82);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(tx, VIEW_HEIGHT - 66, 140, 12);
  ctx.fillStyle = COLORS.hudAmber;
  ctx.fillRect(tx, VIEW_HEIGHT - 66, 140 * state.throttle, 12);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`${Math.round(state.throttle * 100)}%`, tx + 70, VIEW_HEIGHT - 38);
  // Vertical speed.
  ctx.fillText('VERT SPEED', tx + 230, VIEW_HEIGHT - 82);
  const vs = Math.round(state.verticalSpeed * 3.28 * 60);
  ctx.fillStyle = Math.abs(vs) > 1800 ? COLORS.hudRed : COLORS.hudText;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`${vs > 0 ? '+' : ''}${vs} fpm`, tx + 230, VIEW_HEIGHT - 48);
  // Controls reminder, bottom right.
  ctx.fillStyle = 'rgba(234, 246, 255, 0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('← → bank · ↑ ↓ pitch · W/S throttle · drag mouse to steer · M mute', VIEW_WIDTH - 20, VIEW_HEIGHT - 30);
  ctx.textAlign = 'left';
}

function drawTape(ctx, x, label, value, step, max, unit) {
  void max;
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 55, VIEW_HEIGHT - 82);
  // Tape window: two tick values above, the live reading below them.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, VIEW_HEIGHT - 70, 110, 34);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  const top = Math.ceil(value / step) * step;
  ctx.globalAlpha = 0.55;
  ctx.fillText(`${top}`, x + 55, VIEW_HEIGHT - 58);
  ctx.globalAlpha = 1;
  ctx.fillText(`${top - step}`, x + 55, VIEW_HEIGHT - 42);
  ctx.fillStyle = COLORS.hudAmber;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`${Math.round(value)} ${unit}`, x + 55, VIEW_HEIGHT - 22);
}

function drawNextRingArrow(ctx, cam, state) {
  const next = state.rings.find((ring) => !ring.done);
  if (!next) return;
  const p = project(cam, next.x, next.y, next.z);
  const dist = Math.max(0, Math.round(next.z - state.z));
  ctx.fillStyle = COLORS.hudAmber;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (p && p.x > 40 && p.x < VIEW_WIDTH - 40 && p.y > 120 && p.y < VIEW_HEIGHT - 140) {
    ctx.fillText(`NEXT RING ${dist}m`, p.x, p.y - (GAME.ringRadius * FOCAL) / p.depth - 12);
  } else {
    const dir = next.x > state.x ? '►' : '◄';
    const edgeX = next.x > state.x ? VIEW_WIDTH - 60 : 60;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(dir, edgeX, 300);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${dist}m`, edgeX, 326);
  }
  ctx.textAlign = 'left';
}

function drawMessage(ctx, state) {
  if (!state.message || state.elapsed > state.messageUntil) return;
  ctx.font = 'bold 24px system-ui, sans-serif';
  const width = ctx.measureText(state.message).width + 40;
  ctx.fillStyle = 'rgba(8, 18, 32, 0.6)';
  ctx.fillRect(CENTER_X - width / 2, 130, width, 44);
  ctx.fillStyle = COLORS.hudAmber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, CENTER_X, 153);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 18, 32, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 200, 87, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6, 14, 28, 0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SKYLARK RUN', CENTER_X, 150);
  ctx.fillStyle = COLORS.hudAmber;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Ring Valley — a little red plane, a big blue sky', CENTER_X, 196);
  ctx.fillStyle = 'rgba(234, 246, 255, 0.9)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Fly the rings, mind your fuel, and put her down on Runway 27.', CENTER_X, 232);
  ctx.fillText('Arrows bank and pitch · W / S throttle · drag the mouse to steer · click a mission below', CENTER_X, 262);

  const missions = MISSIONS;
  for (let i = 0; i < 3; i++) {
    const mission = missions[i];
    if (!mission) continue;
    const cardX = 190 + i * 300;
    const selected = state.missionIndex === i;
    ctx.fillStyle = selected ? 'rgba(255, 176, 32, 0.92)' : 'rgba(8, 18, 32, 0.82)';
    ctx.fillRect(cardX, 430, 280, 170);
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(cardX, 430, 280, 170);
    ctx.fillStyle = selected ? '#1a1206' : COLORS.hudText;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(mission.name, cardX + 140, 478);
    ctx.font = '15px system-ui, sans-serif';
    wrapText(ctx, mission.blurb, cardX + 140, 512, 244, 20);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${mission.rings} rings · ${mission.timeLimit}s`, cardX + 140, 580);
  }
  // Start button.
  ctx.fillStyle = COLORS.hudAmber;
  ctx.fillRect(490, 630, 300, 60);
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('TAKE OFF  ▶', CENTER_X, 661);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lineY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, lineY);
      line = word;
      lineY += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, lineY);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(6, 14, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const title =
    state.screen === 'crash' ? 'CRASHED' : state.screen === 'landed' ? 'TOUCHDOWN!' : 'TIME UP';
  const sub =
    state.screen === 'crash'
      ? state.crashReason
      : state.screen === 'landed'
        ? state.landingQuality
        : `You flew ${state.ringsHit} of ${state.rings.length} rings`;
  panel(ctx, 340, 150, 600, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.screen === 'crash' ? COLORS.hudRed : COLORS.hudGreen;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(title, CENTER_X, 220);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, CENTER_X, 262);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const rows = [
    ['Mission', state.mission.name],
    ['Score', `${state.score}`],
    ['Rings', `${state.ringsHit} / ${state.rings.length}`],
    ['Best combo', `x${state.bestCombo}`],
    ['Fuel left', `${Math.round(state.fuel)}%`],
    ['Flight time', `${Math.round(state.elapsed)}s`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 310 + i * 30;
    ctx.fillStyle = 'rgba(234, 246, 255, 0.75)';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(label, 420, y);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(value, 640, y);
  });
  ctx.fillStyle = COLORS.hudAmber;
  ctx.fillRect(490, 620, 300, 60);
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLY AGAIN  (R)', CENTER_X, 651);
  ctx.textAlign = 'left';
}

/** Paint one frame of the game for the given state. */
export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const cam = makeCamera(state);
  drawSky(ctx, cam);
  drawMountains(ctx, cam);
  drawTerrain(ctx, cam);
  drawClouds(ctx, cam);
  drawRunway(ctx, cam);
  drawRings(ctx, cam, state);
  drawTrees(ctx, cam);
  drawPlaneShadow(ctx, cam, state);
  drawPlane(ctx, state);
  if (state.screen === 'play') {
    drawCompass(ctx, state);
    drawHudTop(ctx, state);
    drawInstruments(ctx, state);
    drawNextRingArrow(ctx, cam, state);
    drawMessage(ctx, state);
  } else if (state.screen === 'title') {
    drawCompass(ctx, state);
    drawHudTop(ctx, state);
    drawInstruments(ctx, state);
    drawTitle(ctx, state);
  } else {
    drawCompass(ctx, state);
    drawHudTop(ctx, state);
    drawInstruments(ctx, state);
    drawEnd(ctx, state);
  }
}
