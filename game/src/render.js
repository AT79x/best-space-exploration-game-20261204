// ARUNIKA — the canvas renderer: one fixed 1280x720 logical field scaled to
// the window, drawn from the world state alone. Every screen is painted here:
// the title, the flight, the pause and shop overlays, the leg-over and win
// screens. draw() returns the clickable buttons of the frame, in logical
// coordinates, for the loop to hit-test.
import { FIELD, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_SHOP = 3;
export const SCREEN_OVER = 4;
export const SCREEN_WIN = 5;

// A fixed starfield, the same every visit: 150 stars placed by a hash of
// their index, so the sky never flickers between runs.
const STARS = [];
for (let i = 0; i < 150; i += 1) {
  const h = (i * 2654435761) >>> 0;
  STARS.push({
    x: (h % 1280),
    y: ((h >>> 7) % 720),
    r: 0.6 + ((h >>> 14) % 10) / 10 * 1.1,
    tw: ((h >>> 21) % 100) / 100,
  });
}

function rockPoints(seed, radius) {
  const pts = [];
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const h = (seed * 31 + i * 2654435761) >>> 0;
    const rr = radius * (0.72 + ((h % 100) / 100) * 0.45);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return pts;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let ox = 0;
  let oy = 0;
  let buttons = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    ox = (canvas.width - FIELD.width * scale) / 2;
    oy = (canvas.height - FIELD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;
    return { x: (px - ox) / scale, y: (py - oy) / scale };
  }

  function text(str, x, y, size, color, weight, align) {
    ctx.font = `${weight || 600} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h, 4);
    ctx.fill();
  }

  function button(id, x, y, w, h, label, enabled) {
    buttons.push({ id, x, y, w, h });
    ctx.fillStyle = enabled === false ? 'rgba(120,130,160,0.35)' : 'rgba(45,212,191,0.28)';
    ctx.strokeStyle = enabled === false ? '#5a6a8a' : PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + 1, 15, enabled === false ? '#8b93a3' : PALETTE.text, 700, 'center');
  }

  function drawBackground(elapsed) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdropTop);
    g.addColorStop(1, PALETTE.backdrop);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The amber sun, fixed top-left, the belt's one warm light.
    const sun = ctx.createRadialGradient(90, 70, 8, 90, 70, 260);
    sun.addColorStop(0, 'rgba(242,181,68,0.85)');
    sun.addColorStop(0.25, 'rgba(242,181,68,0.28)');
    sun.addColorStop(1, 'rgba(242,181,68,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 420, 360);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(90, 70, 26, 0, Math.PI * 2);
    ctx.fill();
    for (const s of STARS) {
      const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 1.3 + s.tw * 6.28);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = PALETTE.star;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function planetColors(type) {
    if (type === 'ice') return [PALETTE.planetIce, PALETTE.planetIceDeep];
    if (type === 'desert') return [PALETTE.planetDesert, PALETTE.planetDesertDeep];
    if (type === 'ringed') return [PALETTE.planetRinged, PALETTE.planetRingedDeep];
    if (type === 'dead') return [PALETTE.planetDead, PALETTE.planetDeadDeep];
    return [PALETTE.planetRocky, PALETTE.planetRockyDeep];
  }

  function drawPlanet(planet, elapsed) {
    const [light, deep] = planetColors(planet.type);
    const g = ctx.createRadialGradient(
      planet.x - planet.r * 0.35, planet.y - planet.r * 0.35, planet.r * 0.1,
      planet.x, planet.y, planet.r,
    );
    g.addColorStop(0, light);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands, so each world reads as a place, not a flat disc.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(planet.x, planet.y + i * planet.r * 0.42, planet.r * 0.82, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    if (planet.type === 'ringed') {
      ctx.strokeStyle = PALETTE.ring;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.r * 1.55, planet.r * 0.34, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242,201,110,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.r * 1.75, planet.r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (planet.type === 'dead') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.arc(planet.x - planet.r * 0.3, planet.y + planet.r * 0.2, planet.r * 0.16, 0, Math.PI * 2);
      ctx.arc(planet.x + planet.r * 0.25, planet.y - planet.r * 0.3, planet.r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Name and scan state, always above the planet so the log is readable.
    text(planet.name, planet.x, planet.y - planet.r - 22, 15, PALETTE.text, 700, 'center');
    if (planet.logged) {
      text('DIPETAKAN ✓', planet.x, planet.y - planet.r - 6, 12, PALETTE.hull, 700, 'center');
    } else if (planet.scan > 0) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.r + 10, -Math.PI / 2, -Math.PI / 2 + planet.scan * Math.PI * 2);
      ctx.stroke();
      text(`MEMINDAI ${Math.floor(planet.scan * 100)}%`, planet.x, planet.y - planet.r - 6, 12, PALETTE.gold, 700, 'center');
    } else {
      text('BELUM DIPETAKAN', planet.x, planet.y - planet.r - 6, 11, PALETTE.muted, 600, 'center');
    }
  }

  function drawRock(rock) {
    const pts = rockPoints(Math.floor(rock.x + rock.y), rock.r);
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.spin);
    ctx.fillStyle = rock.kind === 'ice' ? PALETTE.rockIce : rock.kind === 'metal' ? PALETTE.rockMetal : PALETTE.rockExotic;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (rock.kind === 'exotic') {
      ctx.strokeStyle = 'rgba(226,110,229,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, rock.r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShip(state, elapsed) {
    const ship = state.ship;
    if (ship.invuln > 0 && Math.floor(elapsed * 12) % 2 === 0) return; // blink while invulnerable
    const angle = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy) > 12
      ? Math.atan2(ship.vy, ship.vx)
      : -Math.PI / 2;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(angle);
    if (ship.thrusting) {
      ctx.fillStyle = PALETTE.shipFlame;
      ctx.beginPath();
      ctx.moveTo(-12, 5);
      ctx.lineTo(-26 - Math.random() * 6, 0);
      ctx.lineTo(-12, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b1030';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.shield > 0) {
      ctx.strokeStyle = PALETTE.shieldRing;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawZones(state, elapsed) {
    for (const f of state.flares) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
      ctx.fillStyle = PALETTE.flare;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.flareEdge;
      ctx.globalAlpha = 0.4 + 0.4 * pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      text('LIDAH SURYA', f.x, f.y, 12, '#ffb27a', 700, 'center');
    }
    for (const f of state.fogs) {
      ctx.fillStyle = PALETTE.fog;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.fogEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.stroke();
      text('KABUT ION — PEMINDAI -50%', f.x, f.y, 12, '#c9a6ff', 700, 'center');
    }
    if (state.well) {
      ctx.strokeStyle = PALETTE.well;
      ctx.lineWidth = 10;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(state.well.x, state.well.y, 34 + i * 22, elapsed * 0.6 + i, elapsed * 0.6 + i + 4.2);
        ctx.stroke();
      }
      text('SUMUR GRAVITASI', state.well.x, state.well.y - 100, 12, '#a8d8ff', 700, 'center');
    }
    if (state.gate.open) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
      ctx.strokeStyle = PALETTE.gate;
      ctx.globalAlpha = 0.6 + 0.4 * pulse;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(state.gate.x, state.gate.y, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gateGlow;
      ctx.beginPath();
      ctx.arc(state.gate.x, state.gate.y, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      text('GERBANG — TEKAN G (15 BAHAN BAKAR)', state.gate.x - 130, state.gate.y - 58, 13, PALETTE.gate, 700, 'center');
    }
    const pirate = state.pirate;
    if (pirate) {
      const angle = Math.atan2(state.ship.y - pirate.y, state.ship.x - pirate.x);
      ctx.save();
      ctx.translate(pirate.x, pirate.y);
      ctx.rotate(angle);
      ctx.fillStyle = PALETTE.pirate;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, 9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, -9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      text(`LANUN ${'♥'.repeat(pirate.hp)}`, pirate.x, pirate.y - 26, 12, PALETTE.pirate, 700, 'center');
    }
    for (const b of state.bolts) {
      ctx.strokeStyle = PALETTE.laser;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const b of state.pirateBolts) {
      ctx.fillStyle = PALETTE.pirateBolt;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state, derived) {
    // Top bar: leg, fuel, hull, shield, credits, cargo.
    panel(8, 8, 1264, 56);
    text(`LEG ${state.leg}/7`, 24, 36, 18, PALETTE.text, 800);
    text('BAHAN BAKAR', 130, 24, 11, PALETTE.muted, 700);
    bar(130, 32, 150, 14, state.fuel / derived.fuelMax, PALETTE.fuel);
    text(`${Math.floor(state.fuel)}/${derived.fuelMax}`, 286, 39, 13, PALETTE.text, 700);
    text('LAMBUNG', 330, 24, 11, PALETTE.muted, 700);
    bar(330, 32, 130, 14, state.hull / 100, PALETTE.hull);
    text(`${Math.floor(state.hull)}`, 466, 39, 13, PALETTE.text, 700);
    text('PERISAI', 500, 24, 11, PALETTE.muted, 700);
    bar(500, 32, 110, 14, state.shield / derived.shieldMax, PALETTE.shield);
    text(`${Math.floor(state.shield)}`, 616, 39, 13, PALETTE.text, 700);
    text(`KREDIT ${state.credits}`, 660, 36, 16, PALETTE.credit, 800);
    const cargo = state.cargo;
    const total = cargo.ice + cargo.metal + cargo.alloy + cargo.exotic;
    text(`KARGO ${total}/${derived.cargoCap}`, 800, 36, 16, PALETTE.text, 800);
    text(`es ${cargo.ice}  logam ${cargo.metal}  alloy ${cargo.alloy}  eksotik ${cargo.exotic}`, 950, 36, 13, PALETTE.muted, 600);

    // Left panel: the survey log — what was found, leg by leg.
    panel(8, 76, 236, 168);
    text('SURVEY LOG', 22, 96, 13, PALETTE.panelEdge, 800);
    text(`TERPETAKAN ${state.stats.planetsLogged}/21`, 22, 118, 14, PALETTE.text, 700);
    state.planets.forEach((p, i) => {
      text(`${p.logged ? '✓' : '○'} ${p.name}`, 22, 142 + i * 20, 13, p.logged ? PALETTE.hull : PALETTE.muted, 600);
    });
    text(`Gerakan: ${state.gate.open ? 'GERBANG TERBUKA' : state.legLogged + '/3 planet'}`, 22, 224, 12, state.gate.open ? PALETTE.gate : PALETTE.muted, 700);

    // Bottom-left: the event log, newest last.
    const lines = state.log.slice(-4);
    panel(8, 560, 420, 112);
    text('LOG KALA', 22, 578, 12, PALETTE.panelEdge, 800);
    lines.forEach((line, i) => {
      text(line.text.slice(0, 52), 22, 600 + i * 20, 13, PALETTE.text, 500);
    });

    // Bottom-centre: the 12 feats, earned in gold, the rest dim. Twelve
    // squares at 24 px spacing from x=540 end at 822, inside the panel
    // (440–840); the old 26 px spacing ran the 12th square to 864.
    panel(440, 648, 400, 56);
    text(`FEATS ${state.feats.length}/12`, 456, 676, 13, PALETTE.gold, 800);
    state.feats.forEach((id, i) => {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(540 + i * 24, 664, 18, 18);
      ctx.fillStyle = '#0b1030';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 549 + i * 24, 674);
    });

    // Bottom-right: the keys, always visible.
    text('WASD terbang • SPASI laser • E tambang • R refine • H perbaiki', 1272, 668, 12, PALETTE.muted, 600, 'right');
    text('G lompat gerbang • U toko • P jeda', 1272, 688, 12, PALETTE.muted, 600, 'right');

    // A feat just earned, and the open gate, shout from the top of the frame.
    if (state.featToast && state.elapsed - state.featToastAt < 4) {
      text(state.featToast, 640, 92, 20, PALETTE.gold, 800, 'center');
    }
    if (state.gate.open && state.phase === 'play') {
      text('GERBANG TERBUKA — terbang ke gerbang hijau, tekan G (15 bahan bakar)', 640, 116, 14, PALETTE.gate, 700, 'center');
    }
  }

  function dim() {
    ctx.fillStyle = 'rgba(5,8,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best, hasSave) {
    dim();
    text('ARUNIKA', 640, 180, 92, PALETTE.sun, 800, 'center');
    text('SURVEYOR SABUK BINTANG', 640, 248, 26, PALETTE.panelEdge, 700, 'center');
    text('Pilot kapal survei KALA. Petakan 21 planet dalam 7 leg sebelum armada koloni tiba.', 640, 300, 17, PALETTE.text, 500, 'center');
    text('Tambang es jadi bahan bakar, logam jadi alloy. Jaga lambung, jaga tangki.', 640, 328, 17, PALETTE.text, 500, 'center');
    text('7 leg • 21 planet • 8 upgrade • 12 feats', 640, 372, 16, PALETTE.gold, 700, 'center');
    if (hasSave) button('continue', 490, 420, 300, 52, 'LANJUTKAN LEG ' + state.leg, true);
    button('new', 490, hasSave ? 486 : 420, 300, 52, hasSave ? 'MULAI BARU' : 'MULAI MISI', true);
    text('WASD / panah terbang • SPASI laser • E tambang • R refine • H perbaiki • G gerbang • U toko • P jeda', 640, 580, 14, PALETTE.muted, 500, 'center');
    if (best.legs > 0 || best.wins > 0) {
      text(`Terbaik: ${best.wins > 0 ? 'Sabuk dipetakan!' : `leg ${best.legs}/7`} • ${best.feats} feats`, 640, 612, 14, PALETTE.muted, 500, 'center');
    }
  }

  function drawPaused() {
    dim();
    text('JEDA', 640, 300, 64, PALETTE.text, 800, 'center');
    text('P atau klik untuk lanjut. U membuka toko.', 640, 360, 17, PALETTE.muted, 500, 'center');
    button('resume', 490, 410, 300, 52, 'LANJUTKAN', true);
    button('restart-leg', 490, 476, 300, 52, 'ULANG LEG', true);
    button('menu', 490, 542, 300, 52, 'MENU UTAMA', true);
  }

  function drawShop(state, derived) {
    dim();
    panel(240, 60, 800, 600);
    text('TOKO STASIUN — ARUNIKA', 640, 96, 26, PALETTE.panelEdge, 800, 'center');
    text(`Kredit: ${state.credits} cr`, 640, 126, 17, PALETTE.credit, 700, 'center');
    const ups = [
      { id: 'tank', label: 'TANGKI BESAR (+50 tangki)' },
      { id: 'scanner', label: 'PEMINDAI JAUH (+80 jangkauan)' },
      { id: 'shield', label: 'PERISAI + (+50 perisai maks)' },
      { id: 'cargo', label: 'RAK KARGO (+15 kargo)' },
      { id: 'refiner', label: 'RAFINE CEPAT (2 batch per R)' },
      { id: 'plating', label: 'PELAT LAPIS (-30% damage)' },
      { id: 'thruster', label: 'PENDORONG HEMAT (-25% bahan bakar)' },
      { id: 'autorepair', label: 'PERBAIK OTOMATIS (+1 lambung/dtk)' },
    ];
    ups.forEach((u, i) => {
      const def = { tank: 60, scanner: 50, shield: 40, cargo: 40, refiner: 45, plating: 55, thruster: 50, autorepair: 70 }[u.id];
      const owned = !!state.upgrades[u.id];
      const y = 150 + i * 38;
      text(u.label, 270, y + 14, 14, owned ? PALETTE.muted : PALETTE.text, 600);
      button('buy:' + u.id, 830, y, 170, 30, owned ? 'DIMILIKI' : `${def} cr`, !owned && state.credits >= def);
    });
    text('JUAL — es 2 cr • logam 5 cr • eksotik 60 cr', 270, 470, 14, PALETTE.text, 700);
    button('sell:ice', 270, 486, 150, 34, `Jual es (${state.cargo.ice})`, state.cargo.ice > 0);
    button('sell:metal', 440, 486, 150, 34, `Jual logam (${state.cargo.metal})`, state.cargo.metal > 0);
    button('sell:exotic', 610, 486, 170, 34, `Jual eksotik (${state.cargo.exotic})`, state.cargo.exotic > 0);
    text('BELI BAHAN BAKAR — 2 cr per unit', 270, 550, 14, PALETTE.text, 700);
    button('fuel:10', 270, 566, 150, 34, 'Beli 10 (20 cr)', state.credits >= 20 && state.fuel < derived.fuelMax);
    button('fuel:25', 440, 566, 150, 34, 'Beli 25 (50 cr)', state.credits >= 50 && state.fuel < derived.fuelMax);
    button('close-shop', 830, 606, 170, 34, 'TUTUP (U)', true);
  }

  function drawOver(state) {
    dim();
    const stranded = state.overReason === 'stranded';
    text(stranded ? 'KALA TERDAMPAR' : 'LAMBUNG HANCUR', 640, 280, 56, PALETTE.danger, 800, 'center');
    text(
      stranded
        ? 'Bahan bakar habis. Es yang ditambang bisa di-refine jadi bahan bakar — jangan terbang jauh tanpa bekal.'
        : 'Lambung KALA hancur. Perisai menyerap damage dulu; alloy memperbaiki lambung.',
      640, 340, 16, PALETTE.text, 500, 'center',
    );
    text(`Leg ${state.leg} • ${state.stats.planetsLogged}/21 planet dipetakan • ${state.feats.length}/12 feats`, 640, 380, 15, PALETTE.muted, 600, 'center');
    button('restart-leg', 490, 430, 300, 52, 'ULANG LEG', true);
    button('menu', 490, 496, 300, 52, 'MENU UTAMA', true);
  }

  function drawWin(state) {
    dim();
    // A solid panel behind the text block: the leg-7 belt shows through the
    // dim, and its fog and well labels crossed the feat list (one fog label
    // ran straight through the SABUK DALAM line). The panel runs 120–600:
    // the 52 px title's glyphs start near y=144, clear of its top edge, and
    // it ends above the two buttons at 620.
    panel(280, 120, 720, 480);
    text('SABUK ARUNIKA DIPETAKAN', 640, 170, 52, PALETTE.gold, 800, 'center');
    text('Beacon Nusa-7 ditemukan. Armada koloni bisa datang — KALA pulang.', 640, 226, 18, PALETTE.text, 500, 'center');
    text(`21 planet • 7 leg • ${state.credits} kredit tersisa • ${state.feats.length}/12 feats`, 640, 272, 17, PALETTE.text, 600, 'center');
    text('FEATS', 640, 330, 15, PALETTE.panelEdge, 800, 'center');
    state.feats.forEach((id, i) => {
      const feat = { 'first-scan': 'PEMINDAI PERTAMA', 'first-mine': 'PENAMBANG PERTAMA', 'first-upgrade': 'BELANJA PERTAMA', 'one-tank': 'SATU TANGKI', 'surveyor-21': 'SURVEYOR 21', 'pirate-hunter': 'PEMBURU LANUN', 'refiner': 'AHLI RAFINE', 'pristine': 'MULUS', 'exotic-hunter': 'PEMBURU EKSOTIK', 'deep-belt': 'SABUK DALAM', 'homecoming': 'PULANG', 'on-fumes': 'UAP TERAKHIR' }[id] || id;
      text(`✓ ${feat}`, 640, 356 + i * 20, 14, PALETTE.gold, 600, 'center');
    });
    // The two buttons sit side by side (330–630 and 650–950), centred on
    // the frame; the old code drew both at x=490, one on top of the other.
    button('play-again', 330, 620, 300, 52, 'MAIN LAGI', true);
    button('menu', 650, 620, 300, 52, 'MENU UTAMA', true);
  }

  /** Paint one frame. Returns the clickable buttons of this frame. */
  function draw(state, derived, screen, ui) {
    buttons = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    drawBackground(state.elapsed);
    drawZones(state, state.elapsed);
    for (const planet of state.planets) drawPlanet(planet, state.elapsed);
    for (const rock of state.rocks) if (rock.active) drawRock(rock);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_SHOP) drawShip(state, state.elapsed);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_SHOP) drawHud(state, derived);
    if (screen === SCREEN_TITLE) drawTitle(state, ui.best, ui.hasSave);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_SHOP) drawShop(state, derived);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_WIN) drawWin(state);
    return buttons;
  }

  return { draw, toLogical, resize };
}
