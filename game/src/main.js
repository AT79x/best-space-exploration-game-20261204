// ARUNIKA — boot and the one loop: input is read once every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between six
// screens: title, play, paused, shop, game over and win.
//
// ?seed=N fixes the belt's layout. ?shot=cover|fog|pirate|win (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, SAVE_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, PHASE_OVER, PHASE_PLAY, PHASE_WIN } from './world.js';
import {
  ACTION_CONFIRM, ACTION_FIRE, ACTION_JUMP, ACTION_MINE, ACTION_PAUSE, ACTION_REFINE, ACTION_REPAIR, ACTION_SHOP, createInput,
} from './input.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** Tiny WebAudio beeps, made in code — no sound files to ship. */
let audio = null;
function beep(freq, seconds, type) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch {
    // Sound is garnish: a browser without audio still plays.
  }
}

function readJson(key) {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the run then lasts this visit only.
  }
}

function readBest() {
  const best = readJson(BEST_KEY);
  return best && typeof best === 'object' ? { legs: best.legs || 0, wins: best.wins || 0, feats: best.feats || 0 } : { legs: 0, wins: 0, feats: 0 };
}

function saveBest(best) {
  writeJson(BEST_KEY, best);
}

function saveRun() {
  const s = world.state;
  writeJson(SAVE_KEY, {
    leg: s.leg, fuel: s.fuel, hull: s.hull, credits: s.credits,
    cargo: s.cargo, upgrades: s.upgrades, feats: s.feats,
    stats: { ...s.stats, exoticLegs: s.stats.exoticLegs },
  });
}

function loadRun() {
  const save = readJson(SAVE_KEY);
  if (!save || typeof save !== 'object') return false;
  const s = world.state;
  s.leg = save.leg || 1;
  s.fuel = save.fuel ?? 100;
  s.hull = save.hull ?? 100;
  s.credits = save.credits || 0;
  s.cargo = save.cargo || { ice: 0, metal: 0, alloy: 0, exotic: 0 };
  s.upgrades = save.upgrades || {};
  s.feats = save.feats || [];
  s.stats = save.stats || s.stats;
  s.phase = PHASE_PLAY;
  world.buildLeg(s.leg);
  return true;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world.derived(), scene.screen, { best: readBest(), hasSave: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  // One synchronous paint first, so even a single frame is the real scene.
  renderer.draw(world.state, world.derived(), scene.screen, { best: readBest(), hasSave: false });
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let hasSave = readJson(SAVE_KEY) !== null;
  let buttons = [];
  let accumulator = 0;
  let last = performance.now();
  let savedLegs = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startNew() {
    world.resetRun();
    savedLegs = 0;
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce('Leg 1. Petakan 3 planet untuk membuka gerbang.');
  }

  function continueRun() {
    if (loadRun()) {
      savedLegs = world.state.stats.legsDone;
      screen = SCREEN_PLAY;
      accumulator = 0;
      announce(`Lanjut leg ${world.state.leg}.`);
    } else {
      startNew();
    }
  }

  function endRun(reason) {
    if (screen !== SCREEN_PLAY) return; // one ending only, however many signals arrive
    screen = reason === 'win' ? SCREEN_WIN : SCREEN_OVER;
    best.legs = Math.max(best.legs, world.state.leg);
    best.feats = Math.max(best.feats, world.state.feats.length);
    if (reason === 'win') best.wins += 1;
    saveBest(best);
    writeJson(SAVE_KEY, null);
    announce(reason === 'win' ? 'Sabuk Arunika dipetakan. KALA pulang.' : 'KALA jatuh. Ulang leg ini.');
  }

  function handleButton(id) {
    if (!id) return false;
    if (id === 'new') startNew();
    else if (id === 'continue') continueRun();
    else if (id === 'resume') screen = SCREEN_PLAY;
    else if (id === 'restart-leg') {
      world.restartLeg();
      screen = SCREEN_PLAY;
      accumulator = 0;
    } else if (id === 'menu') {
      world.resetRun();
      hasSave = readJson(SAVE_KEY) !== null;
      screen = SCREEN_TITLE;
    } else if (id === 'close-shop') screen = SCREEN_PLAY;
    else if (id === 'play-again') startNew();
    else if (id.startsWith('buy:')) {
      world.buyUpgrade(id.slice(4));
      beep(660, 0.12, 'triangle');
    } else if (id.startsWith('sell:')) {
      world.sell(id.slice(5));
      beep(520, 0.1, 'triangle');
    } else if (id.startsWith('fuel:')) {
      world.buyFuel(Number.parseInt(id.slice(5), 10));
      beep(520, 0.1, 'triangle');
    } else return false;
    return true;
  }

  function handleClick(logical) {
    if (!logical) return;
    for (const b of buttons) {
      if (logical.x >= b.x && logical.x <= b.x + b.w && logical.y >= b.y && logical.y <= b.y + b.h) {
        handleButton(b.id);
        return;
      }
    }
  }

  /** One fixed step, fed the frame's actions (one-shot presses land here once). */
  function step(actions, thrust) {
    const worldInput = {
      ax: thrust.ax,
      ay: thrust.ay,
      fire: !!(actions & ACTION_FIRE),
      mine: !!(actions & ACTION_MINE),
      refine: !!(actions & ACTION_REFINE),
      repair: !!(actions & ACTION_REPAIR),
      jump: !!(actions & ACTION_JUMP),
    };
    const events = world.step(STEP, worldInput);
    if (events & EVENT_HIT) beep(140, 0.18, 'sawtooth');
    if (world.state.phase === PHASE_WIN) endRun('win');
    else if (world.state.phase === PHASE_OVER) endRun('over');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) handleClick(renderer.toLogical(click.x, click.y));
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) {
        if (hasSave) continueRun();
        else startNew();
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (actions & ACTION_SHOP) {
        screen = SCREEN_SHOP;
        announce('Toko stasiun.');
      } else {
        const thrust = input.thrust();
        let first = true;
        while (accumulator >= STEP && screen === SCREEN_PLAY) {
          step(first ? actions : 0, thrust);
          first = false;
          accumulator -= STEP;
        }
      }
      if (screen !== SCREEN_PLAY) accumulator = 0;
    } else if (screen === SCREEN_PAUSED) {
      accumulator = 0;
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Lanjut.');
      }
    } else if (screen === SCREEN_SHOP) {
      accumulator = 0;
      if (actions & (ACTION_SHOP | ACTION_PAUSE)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      accumulator = 0;
      if (actions & ACTION_CONFIRM) {
        if (screen === SCREEN_WIN) startNew();
        else {
          world.restartLeg();
          screen = SCREEN_PLAY;
        }
      }
    }
    buttons = renderer.draw(world.state, world.derived(), screen, { best, hasSave });
    // A leg finished (gate jumped) saves the run between legs, once per leg.
    if (screen === SCREEN_PLAY && world.state.stats.legsDone > savedLegs) {
      savedLegs = world.state.stats.legsDone;
      saveRun();
    }
  }

  // Leaving the tab pauses a running game rather than letting it drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('ARUNIKA. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
