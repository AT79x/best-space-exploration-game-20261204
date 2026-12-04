// ARUNIKA — every tuning number and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Ship flight numbers. */
export const SHIP = {
  radius: 14,
  accel: 340,
  maxSpeed: 330,
  drag: 0.35,
  turnRate: 0, // the dart points along its velocity; no separate turning
  laserCooldown: 0.35,
  laserSpeed: 560,
  laserLife: 1.1,
  mineRange: 70,
  mineCooldown: 0.5,
  invulnerable: 1.0,
};

/** Fuel: the clock of every leg. */
export const FUEL = {
  tank: 100,
  tankUpgrade: 50,
  thrustBurn: 0.4, // per second while thrusting
  thrusterBurn: 0.75, // multiplier with the thruster upgrade
  gateJump: 15, // fuel to jump through an open gate to the next leg
  leakBelowHull: 30, // hull under this leaks fuel
  leakRate: 1.0, // fuel per second leaked
  buyPrice: 2, // credits per unit of fuel in the shop
};

/** Hull and shield. Damage always spends the shield first. */
export const ARMOUR = {
  hull: 100,
  shield: 50,
  shieldUpgrade: 50,
  shieldRecharge: 2, // per second, after 3 s without damage
  rechargeDelay: 3,
  rockHit: 12,
  pirateShot: 8,
  flareDrain: 5, // per second inside a flare zone
  platingFactor: 0.7, // damage multiplier with hull plating
  repairAlloyPerHull: 5, // 1 alloy repairs 5 hull
};

/** Scanning: hold inside range and the planet logs itself. */
export const SCAN = {
  range: 220,
  rangeUpgrade: 80,
  seconds: 5, // in range to log a planet
  fogFactor: 0.5, // scanner range inside ion fog
  perLeg: 3, // planets logged to open the gate
  totalPlanets: 21,
  surveyPay: 40, // credits when a leg's gate opens
};

/** Mining and cargo. rocksPerLeg and exoticPerLeg are the belt's shape:
 * buildLeg reads them, so tuning the mix here retunes every leg. */
export const MINING = {
  cargoCap: 30,
  cargoUpgrade: 15,
  icePerRock: 3,
  metalPerRock: 2,
  exoticPerRock: 1,
  refineIce: 3, // ice per batch
  refineFuel: 10, // fuel per batch
  refineMetal: 2, // metal per alloy
  sellIce: 2,
  sellMetal: 5,
  sellExotic: 60,
  rocksPerLeg: 12,
  exoticPerLeg: 1,
};

/** The shop: 8 upgrades, each bought once. */
export const UPGRADES = [
  { id: 'tank', name: 'TANGKI BESAR', desc: '+50 fuel tank', cost: 60 },
  { id: 'scanner', name: 'PEMINDAI JAUH', desc: '+80 scan range', cost: 50 },
  { id: 'shield', name: 'PERISAI +', desc: '+50 max shield', cost: 40 },
  { id: 'cargo', name: 'RAK KARGO', desc: '+15 cargo cap', cost: 40 },
  { id: 'refiner', name: 'RAFINE CEPAT', desc: 'refine 2 batches per press', cost: 45 },
  { id: 'plating', name: 'PELAT LAPIS', desc: '-30% damage taken', cost: 55 },
  { id: 'thruster', name: 'PENDORONG HEMAT', desc: '-25% thrust fuel', cost: 50 },
  { id: 'autorepair', name: 'PERBAIK OTOMATIS', desc: '+1 hull/s while shield is full', cost: 70 },
];

/** The 12 feats. */
export const FEATS = [
  { id: 'first-scan', name: 'PEMINDAI PERTAMA', desc: 'Log your first planet' },
  { id: 'first-mine', name: 'PENAMBANG PERTAMA', desc: 'Mine your first rock' },
  { id: 'first-upgrade', name: 'BELANJA PERTAMA', desc: 'Buy your first upgrade' },
  { id: 'one-tank', name: 'SATU TANGKI', desc: 'Log 3 planets in one leg without gaining fuel' },
  { id: 'surveyor-21', name: 'SURVEYOR 21', desc: 'Log all 21 planets' },
  { id: 'pirate-hunter', name: 'PEMBURU LANUN', desc: 'Drive off 3 pirates' },
  { id: 'refiner', name: 'AHLI RAFINE', desc: 'Refine 100 fuel in total' },
  { id: 'pristine', name: 'MULUS', desc: 'Finish a leg with hull at maximum' },
  { id: 'exotic-hunter', name: 'PEMBURU EKSOTIK', desc: 'Collect an exotic shard on every leg' },
  { id: 'deep-belt', name: 'SABUK DALAM', desc: 'Reach leg 7' },
  { id: 'homecoming', name: 'PULANG', desc: 'Log the Nusa-7 beacon' },
  { id: 'on-fumes', name: 'UAP TERAKHIR', desc: 'Finish a leg with fuel below 15' },
];

/** The 7 legs: 3 planets each, one hazard added per leg. */
export const LEGS = [
  {
    name: 'LEG 1 — GERBANG ARUNIKA',
    planets: [
      { name: 'THALASSA', type: 'ice' },
      { name: 'MERU', type: 'desert' },
      { name: 'KENCANA', type: 'rocky' },
    ],
    hazards: [],
  },
  {
    name: 'LEG 2 — BADAI BATU',
    planets: [
      { name: 'BADAI', type: 'rocky' },
      { name: 'SEROJA', type: 'ice' },
      { name: 'NILAM', type: 'desert' },
    ],
    hazards: ['storm'],
  },
  {
    name: 'LEG 3 — LIDAH SURYA',
    planets: [
      { name: 'SURYA', type: 'ringed' },
      { name: 'CAKRA', type: 'desert' },
      { name: 'WULAN', type: 'ice' },
    ],
    hazards: ['storm', 'flare'],
  },
  {
    name: 'LEG 4 — PERAIRAN LANUN',
    planets: [
      { name: 'LANUN', type: 'rocky' },
      { name: 'SAMUDRA', type: 'ice' },
      { name: 'PELITA', type: 'desert' },
    ],
    hazards: ['storm', 'flare', 'pirate'],
  },
  {
    name: 'LEG 5 — KABUT ION',
    planets: [
      { name: 'KABUT', type: 'ice' },
      { name: 'SENJA', type: 'desert' },
      { name: 'ARUNA', type: 'ringed' },
    ],
    hazards: ['storm', 'flare', 'pirate', 'fog'],
  },
  {
    name: 'LEG 6 — SUMUR GRAVITASI',
    planets: [
      { name: 'GRAVITA', type: 'rocky' },
      { name: 'PUSPA', type: 'ice' },
      { name: 'TIRTA', type: 'desert' },
    ],
    hazards: ['storm', 'flare', 'pirate', 'fog', 'well'],
  },
  {
    name: 'LEG 7 — NUSA-7',
    planets: [
      { name: 'NUSA-7', type: 'dead' },
      { name: 'BAYU', type: 'rocky' },
      { name: 'KIRANA', type: 'ice' },
    ],
    hazards: ['storm', 'flare', 'pirate', 'fog', 'well'],
  },
];

/** Hazard tuning. flareZones and fogBlobs are the counts buildLeg lays
 * down per leg; the radii and speeds below are the hazards themselves. */
export const HAZARD = {
  stormRockSpeed: 34,
  flareZones: 2,
  flareRadius: 95,
  fogBlobs: 2,
  fogRadius: 130,
  wellRadius: 380,
  wellPull: 260,
  pirateSpeed: 150,
  pirateHp: 3,
  pirateShotInterval: 2.2,
  pirateShotSpeed: 280,
  pirateShotRange: 430,
  pirateBounty: 10,
};

export const PALETTE = {
  backdrop: '#0b1030',
  backdropTop: '#131a4a',
  star: '#e8eef7',
  sun: '#f2b544',
  sunGlow: 'rgba(242,181,68,0.16)',
  planetIce: '#a8d8ea',
  planetIceDeep: '#5b8fb0',
  planetDesert: '#e0a458',
  planetDesertDeep: '#9c6b2f',
  planetRocky: '#9a8f80',
  planetRockyDeep: '#5f564a',
  planetRinged: '#d9b36c',
  planetRingedDeep: '#8a6a35',
  planetDead: '#6f7480',
  planetDeadDeep: '#3c4048',
  ring: 'rgba(242,201,110,0.75)',
  rockIce: '#bfe3f2',
  rockMetal: '#d08a4e',
  rockExotic: '#e26ee5',
  ship: '#ffd166',
  shipFlame: '#ff9f43',
  shieldRing: 'rgba(56,189,248,0.55)',
  laser: '#7df9ff',
  pirate: '#ff5d5d',
  pirateBolt: '#ff8a7a',
  flare: 'rgba(255,122,26,0.20)',
  flareEdge: 'rgba(255,150,50,0.65)',
  fog: 'rgba(150,90,220,0.16)',
  fogEdge: 'rgba(170,120,240,0.45)',
  well: 'rgba(120,200,255,0.10)',
  gate: '#4ade80',
  gateGlow: 'rgba(74,222,128,0.25)',
  panel: 'rgba(16,24,54,0.82)',
  panelEdge: '#2dd4bf',
  text: '#e8eef7',
  muted: '#93a0c4',
  gold: '#f2c94c',
  danger: '#ff5d5d',
  fuel: '#f2b544',
  hull: '#4ade80',
  shield: '#38bdf8',
  credit: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run and the saved run are kept between visits (this browser only). */
export const BEST_KEY = 'arunika.best';
export const SAVE_KEY = 'arunika.save';
