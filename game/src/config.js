// Skylark Run — tuning constants and the three missions.
// One flight model, three sorties: rings, a timed dash, and a runway landing.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

export const GAME = {
  maxSpeed: 170, // knots at full throttle
  cruiseSpeed: 105,
  minFlySpeed: 42, // below this the Skylark stalls
  maxAltitude: 320,
  groundClearance: 1.2,
  climbRate: 1.0, // pitch authority
  rollRate: 1.9, // radians per second of bank input
  turnRate: 0.55, // heading change per radian of bank
  fuelCapacity: 100,
  fuelBurn: 0.55, // per second at full throttle
  ringRadius: 17,
  ringScore: 100,
  ringCentreBonus: 50,
  landingScore: 500,
  startAltitude: 46,
  startSpeed: 88,
};

export const MISSIONS = [
  {
    id: 'rings',
    name: 'Ring Run',
    blurb: 'Thread all 10 sky rings over Ring Valley before the clock runs out.',
    rings: 10,
    timeLimit: 150,
    fuel: 100,
    gates: false,
  },
  {
    id: 'dash',
    name: 'Canyon Dash',
    blurb: 'Six gates, ninety seconds. Full throttle, clean lines, no mistakes.',
    rings: 6,
    timeLimit: 90,
    fuel: 100,
    gates: true,
  },
  {
    id: 'landing',
    name: 'Island Landing',
    blurb: 'Fly the valley, then put her down gently on Runway 27. Slow and level wins.',
    rings: 4,
    timeLimit: 210,
    fuel: 100,
    gates: false,
  },
];

// The runway sits at the far end of the valley; every mission ends near it.
export const RUNWAY = {
  zStart: 2500,
  zEnd: 2950,
  halfWidth: 16,
  number: '27',
};

export const COLORS = {
  skyTop: '#2f6fd0',
  skyMid: '#7fb2e8',
  horizon: '#cfe6f5',
  groundLight: '#7fae5a',
  groundDark: '#6b9c4c',
  groundFar: '#8fae6e',
  water: '#4f8fc9',
  runway: '#3a3f46',
  runwayMark: '#f2f2e8',
  ring: '#ffb020',
  ringDone: '#37c978',
  hudPanel: 'rgba(8, 18, 32, 0.72)',
  hudText: '#eaf6ff',
  hudAmber: '#ffc857',
  hudGreen: '#7be495',
  hudRed: '#ff6b5e',
};
