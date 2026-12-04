// The screenshot scenes behind ?shot=cover|fog|pirate|win. Each one sets the
// real world to a fixed, seeded state — a leg in progress, a scan half done,
// a pirate closing in, a run already won — so the frame is what the game
// really looks like at that moment, and the same seed always gives the same
// frame. No pixels are faked: every number on screen is the world's own.
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const ALL_FEATS = [
  'first-scan', 'first-mine', 'first-upgrade', 'one-tank', 'surveyor-21',
  'pirate-hunter', 'refiner', 'pristine', 'exotic-hunter', 'deep-belt',
  'homecoming', 'on-fumes',
];

/** Put the world on leg `leg` with the run totals given, then build that leg. */
function stageLeg(world, leg, run) {
  world.resetRun();
  const s = world.state;
  s.leg = leg;
  s.fuel = run.fuel;
  s.hull = run.hull;
  s.shield = run.shield ?? 50;
  s.credits = run.credits;
  s.cargo = run.cargo || { ice: 0, metal: 0, alloy: 0, exotic: 0 };
  s.feats = run.feats || [];
  s.stats.planetsLogged = run.logged || 0;
  s.stats.piratesDriven = run.piratesDriven || 0;
  world.buildLeg(leg);
  return s;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best run to show. Any other name stages the cover.
 */
export function stageShot(name, world) {
  if (name === 'fog') {
    // Leg 5, ion fog: KALA mining an ice asteroid, cargo 18/30, the log
    // already holding 13 planets from the four legs behind.
    const s = stageLeg(world, 5, {
      fuel: 74, hull: 92, shield: 44, credits: 85,
      cargo: { ice: 12, metal: 4, alloy: 1, exotic: 1 },
      feats: ['first-scan', 'first-mine'],
      logged: 13,
    });
    s.planets[0].logged = true;
    s.legLogged = 1;
    const ice = s.rocks.find((r) => r.active && r.kind === 'ice');
    if (ice) {
      s.ship.x = ice.x - 42;
      s.ship.y = ice.y + 8;
    }
    // The pirate spawns at the right edge (x=1220) and reads as a clipped
    // red dart: bring it in-frame, clear of the planets and the flare.
    if (s.pirate) {
      s.pirate.x = 950;
      s.pirate.y = 120;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'pirate') {
    // Leg 6, gravity well: the pirate closing in, the shield nearly gone,
    // four feats already earned.
    const s = stageLeg(world, 6, {
      fuel: 55, hull: 70, shield: 12, credits: 140,
      cargo: { ice: 6, metal: 6, alloy: 2, exotic: 0 },
      feats: ['first-scan', 'first-mine', 'first-upgrade', 'pristine'],
      logged: 16,
    });
    s.planets[0].logged = true;
    s.legLogged = 1;
    s.ship.x = 420;
    s.ship.y = 360;
    if (s.pirate) {
      // Keep the pirate clear of the fog blobs, the well and the planets,
      // so its label never lands on another label: step it right until it
      // is clear. The old spot (570, 310) sat inside a fog blob, and its
      // LANUN label crossed the fog's own label.
      let px = 570;
      let py = 310;
      for (let tries = 0; tries < 8; tries += 1) {
        const inFog = s.fogs.some((f) => Math.hypot(px - f.x, py - f.y) < f.r + 60);
        const inWell = s.well && Math.hypot(px - s.well.x, py - s.well.y) < 120;
        const onPlanet = s.planets.some((p) => Math.hypot(px - p.x, py - p.y) < p.r + 40);
        if (!inFog && !inWell && !onPlanet) break;
        px += 80;
        if (px > 1150) { px = 570; py += 90; }
      }
      s.pirate.x = px;
      s.pirate.y = py;
      s.pirate.shootTimer = 1.2;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'win') {
    // Leg 7, the run already won at the Nusa-7 beacon: the full tally.
    const s = stageLeg(world, 7, {
      fuel: 38, hull: 81, shield: 50, credits: 320,
      cargo: { ice: 2, metal: 0, alloy: 1, exotic: 0 },
      feats: ALL_FEATS.slice(),
      logged: 21,
    });
    s.planets.forEach((p) => { p.logged = true; });
    s.legLogged = 3;
    s.phase = 'win';
    return { screen: SCREEN_WIN, best: 0 };
  }
  // Cover: leg 3, KALA mid-scan of the ringed gas giant SURYA, a flare zone
  // at the top edge, 2 of 3 planets logged, fuel 61, hull 88, credits 120.
  // The two logged planets are CAKRA and WULAN: SURYA itself is the one
  // being scanned (scan 0.6), so its gold scan ring and MEMINDAI 60% show.
  // Logging SURYA too would hide the scan — a logged planet draws its tick,
  // never its scan ring.
  const s = stageLeg(world, 3, {
    fuel: 61, hull: 88, shield: 46, credits: 120,
    cargo: { ice: 4, metal: 2, alloy: 0, exotic: 0 },
    feats: ['first-scan', 'first-mine'],
    logged: 8,
  });
  s.planets[1].logged = true;
  s.planets[2].logged = true;
  s.legLogged = 2;
  const giant = s.planets.find((p) => p.type === 'ringed') || s.planets[0];
  giant.scan = 0.6;
  s.ship.x = giant.x - 110;
  s.ship.y = giant.y + 70;
  s.scanTarget = giant;
  // The flare sits at the top edge, clear of every planet: the old spot
  // (1130, 130) put its centre behind CAKRA, so its label read as "URYA".
  if (s.flares.length > 0) {
    s.flares[0].x = 420;
    s.flares[0].y = 110;
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
