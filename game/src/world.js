// ARUNIKA — the game's rules and state, with no drawing and no browser in it:
// the survey ship Kala, the planets, the rocks, the pirate, the hazards, the
// six interlocking systems (fuel, hull/shield, scanning/log, mining/cargo,
// credits/upgrades, hazards) and the 7-leg campaign. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except the small log lines.
import {
  ARMOUR, FIELD, FUEL, HAZARD, LEGS, MINING, SCAN, SHIP, UPGRADES, FEATS,
} from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_MINE = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_GATE = 16;
export const EVENT_WIN = 32;
export const EVENT_FEAT = 64;
export const EVENT_LOG = 128;
export const EVENT_BUY = 256;
export const EVENT_REFINE = 512;

export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';
export const PHASE_WIN = 'win';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  // The run-wide state survives leg changes; the leg state is rebuilt by
  // buildLeg() each time a leg starts.
  const state = {
    leg: 1,
    elapsed: 0,
    phase: PHASE_PLAY,
    overReason: '',
    ship: { x: 120, y: 360, vx: 0, vy: 0, radius: SHIP.radius, thrusting: false, invuln: 0 },
    fuel: FUEL.tank,
    hull: ARMOUR.hull,
    shield: ARMOUR.shield,
    lastDamageAt: -99,
    credits: 0,
    cargo: { ice: 0, metal: 0, alloy: 0, exotic: 0 },
    upgrades: {},
    planets: [],
    rocks: [],
    bolts: [],
    pirateBolts: [],
    pirate: null,
    flares: [],
    fogs: [],
    well: null,
    gate: { open: false, x: 1196, y: 360 },
    log: [],
    feats: [],
    featToast: '',
    featToastAt: -99,
    stats: {
      planetsLogged: 0,
      fuelRefined: 0,
      piratesDriven: 0,
      exoticLegs: [],
      legsDone: 0,
    },
    legFuelGained: 0,
    legLogged: 0,
    legStartFuel: FUEL.tank,
    legStartHull: ARMOUR.hull,
    laserTimer: 0,
    mineTimer: 0,
    scanTarget: null,
  };

  /** The derived numbers the upgrades change, recomputed from what is owned. */
  function derived() {
    const u = state.upgrades;
    return {
      fuelMax: FUEL.tank + (u.tank ? FUEL.tankUpgrade : 0),
      shieldMax: ARMOUR.shield + (u.shield ? ARMOUR.shieldUpgrade : 0),
      cargoCap: MINING.cargoCap + (u.cargo ? MINING.cargoUpgrade : 0),
      scanRange: SCAN.range + (u.scanner ? SCAN.rangeUpgrade : 0),
      thrustBurn: FUEL.thrustBurn * (u.thruster ? FUEL.thrusterBurn : 1),
      damageFactor: u.plating ? ARMOUR.platingFactor : 1,
      refineBatches: u.refiner ? 2 : 1,
    };
  }

  function cargoTotal() {
    const c = state.cargo;
    return c.ice + c.metal + c.alloy + c.exotic;
  }

  function addLog(text) {
    state.log.push({ text, t: state.elapsed });
    if (state.log.length > 8) state.log.shift();
    return EVENT_LOG;
  }

  function awardFeat(id) {
    if (state.feats.includes(id)) return 0;
    const feat = FEATS.find((f) => f.id === id);
    if (!feat) return 0;
    state.feats.push(id);
    state.featToast = `FEAT — ${feat.name}`;
    state.featToastAt = state.elapsed;
    addLog(`Feat earned: ${feat.name}`);
    return EVENT_FEAT;
  }

  /** Build one leg's system: 3 planets, 12 rocks, and that leg's hazards. */
  function buildLeg(leg) {
    const def = LEGS[leg - 1];
    const hazards = new Set(def.hazards);
    const placed = [];
    state.planets = def.planets.map((p) => {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 40; tries += 1) {
        x = range(random, 680, 1170);
        y = range(random, 110, 620);
        if (placed.every((q) => dist(x, y, q.x, q.y) > 210)) break;
      }
      const radius = p.type === 'ringed' ? 62 : p.type === 'desert' ? 48 : p.type === 'ice' ? 44 : p.type === 'dead' ? 46 : 42;
      const planet = { name: p.name, type: p.type, x, y, r: radius, logged: false, scan: 0 };
      placed.push(planet);
      return planet;
    });
    // The rocks of a leg: the counts live in config (MINING.rocksPerLeg,
    // with MINING.exoticPerLeg exotic shards), so tuning them changes the
    // belt, not this code. The kinds keep the original shape — 7 ice, 4
    // metal, 1 exotic, the exotic 11th — so a seed lays out the same belt.
    const kinds = Array.from({ length: MINING.rocksPerLeg }, (_, i) => {
      if (i >= MINING.rocksPerLeg - MINING.exoticPerLeg - 1 && i < MINING.rocksPerLeg - 1) return 'exotic';
      return i % 3 === 2 ? 'metal' : 'ice';
    });
    state.rocks = kinds.map((kind) => {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 40; tries += 1) {
        x = range(random, 240, 1200);
        y = range(random, 80, 660);
        if (placed.every((q) => dist(x, y, q.x, q.y) > q.r + 50)) break;
      }
      const drifting = hazards.has('storm');
      return {
        kind, x, y, r: kind === 'exotic' ? 10 : range(random, 11, 17),
        active: true,
        vx: drifting ? range(random, -HAZARD.stormRockSpeed, HAZARD.stormRockSpeed) : 0,
        vy: drifting ? range(random, -HAZARD.stormRockSpeed, HAZARD.stormRockSpeed) : 0,
        spin: range(random, 0, Math.PI * 2),
      };
    });
    state.flares = hazards.has('flare')
      ? Array.from({ length: HAZARD.flareZones }, () => ({ x: range(random, 500, 1100), y: range(random, 120, 600), r: HAZARD.flareRadius }))
      : [];
    state.fogs = hazards.has('fog')
      ? Array.from({ length: HAZARD.fogBlobs }, () => ({ x: range(random, 500, 1100), y: range(random, 120, 600), r: HAZARD.fogRadius }))
      : [];
    state.well = hazards.has('well')
      ? { x: range(random, 700, 1000), y: range(random, 200, 520), r: HAZARD.wellRadius }
      : null;
    state.pirate = hazards.has('pirate')
      ? { x: 1220, y: range(random, 140, 580), vx: 0, vy: 0, hp: HAZARD.pirateHp, shootTimer: 2.5 }
      : null;
    state.bolts = [];
    state.pirateBolts = [];
    state.gate.open = false;
    state.legLogged = 0;
    state.legFuelGained = 0;
    state.ship.x = 120;
    state.ship.y = 360;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.invuln = 0;
    state.scanTarget = null;
    state.legStartFuel = state.fuel;
    state.legStartHull = state.hull;
  }

  function resetRun() {
    state.leg = 1;
    state.elapsed = 0;
    state.phase = PHASE_PLAY;
    state.overReason = '';
    state.fuel = FUEL.tank;
    state.hull = ARMOUR.hull;
    state.shield = ARMOUR.shield;
    state.lastDamageAt = -99;
    state.credits = 0;
    state.cargo = { ice: 0, metal: 0, alloy: 0, exotic: 0 };
    state.upgrades = {};
    state.log = [];
    state.feats = [];
    state.featToast = '';
    state.stats = { planetsLogged: 0, fuelRefined: 0, piratesDriven: 0, exoticLegs: [], legsDone: 0 };
    state.laserTimer = 0;
    state.mineTimer = 0;
    buildLeg(1);
    addLog('KALA berangkat — petakan Sabuk Arunika.');
  }

  function restartLeg() {
    // A lost leg restarts with the run's earlier legs kept: fuel and hull go
    // back to what they were when this leg began.
    state.phase = PHASE_PLAY;
    state.overReason = '';
    state.fuel = state.legStartFuel;
    state.hull = state.legStartHull;
    state.shield = derived().shieldMax;
    state.elapsed = 0;
    buildLeg(state.leg);
    addLog(`Leg ${state.leg} diulang — KALA kembali ke garis start.`);
  }

  /** Damage spends the shield first, then the hull. Returns EVENT_HIT when the hull took damage. */
  function damage(amount, bypassInvuln) {
    const d = derived();
    if (state.ship.invuln > 0 && !bypassInvuln) return 0;
    const hit = amount * d.damageFactor;
    let rest = hit;
    if (state.shield > 0) {
      const taken = Math.min(state.shield, rest);
      state.shield -= taken;
      rest -= taken;
    }
    let events = 0;
    if (rest > 0) {
      state.hull = Math.max(0, state.hull - rest);
      events |= EVENT_HIT;
    }
    state.lastDamageAt = state.elapsed;
    if (!bypassInvuln) state.ship.invuln = SHIP.invulnerable;
    if (state.hull <= 0) {
      state.phase = PHASE_OVER;
      state.overReason = 'hull';
      addLog('Lambung KALA hancur — leg diulang.');
      events |= EVENT_OVER;
    }
    return events;
  }

  function inFog(x, y) {
    return state.fogs.some((f) => dist(x, y, f.x, f.y) < f.r);
  }

  function inFlare(x, y) {
    return state.flares.some((f) => dist(x, y, f.x, f.y) < f.r);
  }

  function effectiveScanRange() {
    const d = derived();
    const fogged = inFog(state.ship.x, state.ship.y);
    return d.scanRange * (fogged ? SCAN.fogFactor : 1);
  }

  function mineRock() {
    const d = derived();
    let best = null;
    let bestDist = SHIP.mineRange;
    for (const rock of state.rocks) {
      if (!rock.active) continue;
      const dd = dist(state.ship.x, state.ship.y, rock.x, rock.y);
      if (dd < bestDist) {
        bestDist = dd;
        best = rock;
      }
    }
    if (best === null) return 0;
    const amount = best.kind === 'ice' ? MINING.icePerRock : best.kind === 'metal' ? MINING.metalPerRock : MINING.exoticPerRock;
    if (cargoTotal() + amount > d.cargoCap) {
      addLog('Kargo penuh — jual atau refine dulu.');
      return EVENT_LOG;
    }
    best.active = false;
    state.cargo[best.kind] += amount;
    let events = EVENT_MINE | addLog(`Menambang +${amount} ${best.kind === 'ice' ? 'es' : best.kind === 'metal' ? 'logam' : 'eksotik'}.`);
    events |= awardFeat('first-mine');
    if (best.kind === 'exotic' && !state.stats.exoticLegs.includes(state.leg)) {
      state.stats.exoticLegs.push(state.leg);
      if (state.stats.exoticLegs.length >= 7) events |= awardFeat('exotic-hunter');
    }
    return events;
  }

  function refine() {
    const d = derived();
    let events = 0;
    let done = 0;
    for (let batch = 0; batch < d.refineBatches; batch += 1) {
      if (state.cargo.ice < MINING.refineIce || state.fuel >= d.fuelMax) break;
      state.cargo.ice -= MINING.refineIce;
      const gain = Math.min(MINING.refineFuel, d.fuelMax - state.fuel);
      state.fuel += gain;
      state.legFuelGained += gain;
      state.stats.fuelRefined += gain;
      done += 1;
    }
    while (state.cargo.metal >= MINING.refineMetal) {
      state.cargo.metal -= MINING.refineMetal;
      state.cargo.alloy += 1;
      done += 1;
    }
    if (done > 0) {
      events |= EVENT_REFINE | addLog(`Refine: es jadi bahan bakar, logam jadi alloy.`);
      if (state.stats.fuelRefined >= 100) events |= awardFeat('refiner');
    }
    return events;
  }

  function repair() {
    if (state.cargo.alloy <= 0 || state.hull >= ARMOUR.hull) return 0;
    state.cargo.alloy -= 1;
    state.hull = Math.min(ARMOUR.hull, state.hull + ARMOUR.repairAlloyPerHull);
    return addLog(`Perbaiki lambung +${ARMOUR.repairAlloyPerHull} (1 alloy).`);
  }

  function fireLaser() {
    if (state.laserTimer > 0) return 0;
    state.laserTimer = SHIP.laserCooldown;
    const angle = Math.atan2(state.ship.vy, state.ship.vx);
    const aim = state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy > 1 ? angle : -Math.PI / 2;
    state.bolts.push({
      x: state.ship.x + Math.cos(aim) * 20,
      y: state.ship.y + Math.sin(aim) * 20,
      vx: Math.cos(aim) * SHIP.laserSpeed,
      vy: Math.sin(aim) * SHIP.laserSpeed,
      life: SHIP.laserLife,
    });
    return 0;
  }

  function jumpGate() {
    if (!state.gate.open) return 0;
    if (dist(state.ship.x, state.ship.y, state.gate.x, state.gate.y) > 110) return 0;
    if (state.fuel < FUEL.gateJump) {
      addLog('Bahan bakar kurang untuk lompat gerbang (15).');
      return EVENT_LOG;
    }
    state.fuel -= FUEL.gateJump;
    state.stats.legsDone += 1;
    state.leg += 1;
    if (state.leg > 7) {
      state.leg = 7;
      return 0;
    }
    addLog(`Lompat ke ${LEGS[state.leg - 1].name}.`);
    if (state.leg === 7) awardFeat('deep-belt');
    buildLeg(state.leg);
    return EVENT_GATE;
  }

  /** Shop: buy one of the 8 upgrades, once each. */
  function buyUpgrade(id) {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def || state.upgrades[id]) return 0;
    if (state.credits < def.cost) return 0;
    state.credits -= def.cost;
    state.upgrades[id] = true;
    if (id === 'tank') state.fuel = Math.min(derived().fuelMax, state.fuel + FUEL.tankUpgrade);
    if (id === 'shield') state.shield = derived().shieldMax;
    let events = EVENT_BUY | addLog(`Upgrade dibeli: ${def.name} (-${def.cost} cr).`);
    events |= awardFeat('first-upgrade');
    return events;
  }

  function sell(kind) {
    const price = kind === 'ice' ? MINING.sellIce : kind === 'metal' ? MINING.sellMetal : MINING.sellExotic;
    if (state.cargo[kind] <= 0) return 0;
    state.cargo[kind] -= 1;
    state.credits += price;
    return EVENT_BUY | addLog(`Jual 1 ${kind} +${price} cr.`);
  }

  function buyFuel(units) {
    const d = derived();
    const cost = units * FUEL.buyPrice;
    if (state.credits < cost) return 0;
    const room = d.fuelMax - state.fuel;
    const bought = Math.min(units, Math.floor(room));
    if (bought <= 0) return 0;
    state.credits -= bought * FUEL.buyPrice;
    state.fuel += bought;
    state.legFuelGained += bought;
    return EVENT_BUY | addLog(`Beli ${bought} bahan bakar (-${bought * FUEL.buyPrice} cr).`);
  }

  function logPlanet(planet) {
    planet.logged = true;
    planet.scan = 0;
    state.legLogged += 1;
    state.stats.planetsLogged += 1;
    let events = EVENT_SCAN | addLog(`Dipetakan: ${planet.name} (${state.stats.planetsLogged}/21).`);
    events |= awardFeat('first-scan');
    if (planet.name === 'NUSA-7') {
      events |= awardFeat('homecoming');
      state.phase = PHASE_WIN;
      addLog('Beacon Nusa-7 ditemukan — Sabuk Arunika dipetakan!');
      return events | EVENT_WIN;
    }
    if (state.stats.planetsLogged >= SCAN.totalPlanets) events |= awardFeat('surveyor-21');
    if (state.legLogged >= SCAN.perLeg && !state.gate.open) {
      state.gate.open = true;
      state.credits += SCAN.surveyPay;
      events |= EVENT_GATE | addLog(`Gerbang terbuka! Bayaran survei +${SCAN.surveyPay} cr.`);
      if (state.hull >= ARMOUR.hull) events |= awardFeat('pristine');
      if (state.fuel < 15) events |= awardFeat('on-fumes');
      if (state.legFuelGained === 0) events |= awardFeat('one-tank');
    }
    return events;
  }

  /**
   * One fixed step. `input` is {ax, ay, fire, mine, refine, repair, jump}:
   * ax/ay is the thrust vector (-1..1 each way); the rest are one-shot
   * presses true only on the frame they were made.
   */
  function step(dt, input) {
    if (state.phase !== PHASE_PLAY) return 0;
    let events = 0;
    state.elapsed += dt;
    const d = derived();
    const ship = state.ship;
    if (state.laserTimer > 0) state.laserTimer -= dt;
    if (state.mineTimer > 0) state.mineTimer -= dt;
    if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);

    // Thrust: inertia, drag, and the fuel it burns.
    const thrusting = (input.ax !== 0 || input.ay !== 0) && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const len = Math.sqrt(input.ax * input.ax + input.ay * input.ay) || 1;
      ship.vx += (input.ax / len) * SHIP.accel * dt;
      ship.vy += (input.ay / len) * SHIP.accel * dt;
      state.fuel = Math.max(0, state.fuel - d.thrustBurn * dt);
      if (state.fuel <= 0) {
        state.phase = PHASE_OVER;
        state.overReason = 'stranded';
        addLog('Bahan bakar habis — KALA terdampar.');
        return events | EVENT_OVER;
      }
    }
    const damp = Math.pow(0.5, SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }

    // Gravity well pulls the ship toward its centre.
    if (state.well) {
      const dd = dist(ship.x, ship.y, state.well.x, state.well.y);
      if (dd < state.well.r && dd > 1) {
        const pull = HAZARD.wellPull * (1 - dd / state.well.r) * dt;
        ship.vx += ((state.well.x - ship.x) / dd) * pull;
        ship.vy += ((state.well.y - ship.y) / dd) * pull;
      }
    }

    ship.x = clamp(ship.x + ship.vx * dt, 16, FIELD.width - 16);
    ship.y = clamp(ship.y + ship.vy * dt, 16, FIELD.height - 16);

    // Shield recharge, auto-repair, and the hull-breach fuel leak.
    if (state.elapsed - state.lastDamageAt > ARMOUR.rechargeDelay && state.shield < d.shieldMax) {
      state.shield = Math.min(d.shieldMax, state.shield + ARMOUR.shieldRecharge * dt);
    }
    if (state.upgrades.autorepair && state.shield >= d.shieldMax && state.hull < ARMOUR.hull) {
      state.hull = Math.min(ARMOUR.hull, state.hull + 1 * dt);
    }
    if (state.hull < FUEL.leakBelowHull && state.fuel > 0) {
      state.fuel = Math.max(0, state.fuel - FUEL.leakRate * dt);
      if (state.fuel <= 0) {
        state.phase = PHASE_OVER;
        state.overReason = 'stranded';
        addLog('Tangki bocor — bahan bakar habis.');
        return events | EVENT_OVER;
      }
    }

    // Scanning: hold inside range and the planet logs itself.
    const scanRange = effectiveScanRange();
    let target = null;
    for (const planet of state.planets) {
      if (planet.logged) continue;
      if (dist(ship.x, ship.y, planet.x, planet.y) < scanRange + planet.r) {
        if (target === null || planet.scan > target.scan) target = planet;
      }
    }
    state.scanTarget = target;
    for (const planet of state.planets) {
      if (planet.logged) continue;
      if (planet === target) {
        planet.scan += dt / SCAN.seconds;
        if (planet.scan >= 1) events |= logPlanet(planet);
      } else if (planet.scan > 0) {
        planet.scan = Math.max(0, planet.scan - dt / 10);
      }
    }
    if (state.phase !== PHASE_PLAY) return events;

    // Solar flares drain the shield (then the hull) while the ship is inside.
    if (inFlare(ship.x, ship.y)) {
      const drain = ARMOUR.flareDrain * dt * d.damageFactor;
      if (state.shield > 0) {
        state.shield = Math.max(0, state.shield - drain);
      } else {
        state.hull = Math.max(0, state.hull - drain);
        if (state.hull <= 0) {
          state.phase = PHASE_OVER;
          state.overReason = 'hull';
          addLog('Lidah surya membakar lambung KALA.');
          return events | EVENT_OVER;
        }
      }
      state.lastDamageAt = state.elapsed;
    }

    // Storm rocks drift and hurt on contact.
    for (const rock of state.rocks) {
      if (!rock.active) continue;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.spin += dt * 0.4;
      if (rock.x < 12 || rock.x > FIELD.width - 12) rock.vx *= -1;
      if (rock.y < 12 || rock.y > FIELD.height - 12) rock.vy *= -1;
      rock.x = clamp(rock.x, 12, FIELD.width - 12);
      rock.y = clamp(rock.y, 12, FIELD.height - 12);
      if (ship.invuln === 0 && dist(ship.x, ship.y, rock.x, rock.y) < ship.radius + rock.r) {
        events |= damage(ARMOUR.rockHit, false);
        rock.vx = -rock.vx;
        rock.vy = -rock.vy;
        if (state.phase !== PHASE_PLAY) return events;
      }
    }

    // The pirate chases and shoots; laser bolts answer it.
    const pirate = state.pirate;
    if (pirate) {
      const pd = dist(ship.x, ship.y, pirate.x, pirate.y);
      const pa = Math.atan2(ship.y - pirate.y, ship.x - pirate.x);
      pirate.vx += Math.cos(pa) * 200 * dt;
      pirate.vy += Math.sin(pa) * 200 * dt;
      const ps = Math.sqrt(pirate.vx * pirate.vx + pirate.vy * pirate.vy);
      if (ps > HAZARD.pirateSpeed) {
        pirate.vx = (pirate.vx / ps) * HAZARD.pirateSpeed;
        pirate.vy = (pirate.vy / ps) * HAZARD.pirateSpeed;
      }
      pirate.x = clamp(pirate.x + pirate.vx * dt, 20, FIELD.width - 20);
      pirate.y = clamp(pirate.y + pirate.vy * dt, 20, FIELD.height - 20);
      pirate.shootTimer -= dt;
      if (pirate.shootTimer <= 0 && pd < HAZARD.pirateShotRange) {
        pirate.shootTimer = HAZARD.pirateShotInterval;
        const ba = Math.atan2(ship.y - pirate.y, ship.x - pirate.x);
        state.pirateBolts.push({
          x: pirate.x, y: pirate.y,
          vx: Math.cos(ba) * HAZARD.pirateShotSpeed,
          vy: Math.sin(ba) * HAZARD.pirateShotSpeed,
          life: 2.2,
        });
      }
    }
    for (const bolt of state.pirateBolts) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
    }
    state.pirateBolts = state.pirateBolts.filter((b) => b.life > 0 && b.x > 0 && b.x < FIELD.width && b.y > 0 && b.y < FIELD.height);
    for (const bolt of state.pirateBolts) {
      if (ship.invuln === 0 && dist(ship.x, ship.y, bolt.x, bolt.y) < ship.radius + 4) {
        bolt.life = 0;
        events |= damage(ARMOUR.pirateShot, false);
        if (state.phase !== PHASE_PLAY) return events;
      }
    }
    state.pirateBolts = state.pirateBolts.filter((b) => b.life > 0);

    // The player's laser: it can mine a rock at range or drive off the pirate.
    if (input.fire) events |= fireLaser();
    for (const bolt of state.bolts) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (bolt.life <= 0) continue;
      if (pirate && dist(bolt.x, bolt.y, pirate.x, pirate.y) < 22) {
        bolt.life = 0;
        pirate.hp -= 1;
        if (pirate.hp <= 0) {
          state.pirate = null;
          state.credits += HAZARD.pirateBounty;
          state.stats.piratesDriven += 1;
          events |= addLog(`Lanun dipukul mundur! +${HAZARD.pirateBounty} cr.`);
          if (state.stats.piratesDriven >= 3) events |= awardFeat('pirate-hunter');
        }
        continue;
      }
      for (const rock of state.rocks) {
        if (!rock.active) continue;
        if (dist(bolt.x, bolt.y, rock.x, rock.y) < rock.r + 4) {
          bolt.life = 0;
          const amount = rock.kind === 'ice' ? MINING.icePerRock : rock.kind === 'metal' ? MINING.metalPerRock : MINING.exoticPerRock;
          if (cargoTotal() + amount <= derived().cargoCap) {
            rock.active = false;
            state.cargo[rock.kind] += amount;
            events |= EVENT_MINE | addLog(`Laser menambang +${amount} ${rock.kind}.`);
            events |= awardFeat('first-mine');
          }
          break;
        }
      }
    }
    state.bolts = state.bolts.filter((b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20);

    // One-shot actions.
    if (input.mine && state.mineTimer <= 0) {
      state.mineTimer = SHIP.mineCooldown;
      events |= mineRock();
    }
    if (input.refine) events |= refine();
    if (input.repair) events |= repair();
    if (input.jump) events |= jumpGate();
    return events;
  }

  resetRun();
  return {
    state, resetRun, restartLeg, buildLeg, step, derived, cargoTotal,
    buyUpgrade, sell, buyFuel, awardFeat, addLog,
  };
}
