'use strict';
/* Emberwing Courier — a sunset mail-plane flight game.
   You are already airborne when the page opens: thread the numbered rings
   over canyon, coast, highland and dusk peaks, grab the route stamps, ride
   thermals, then land on the lit strip. 12 routes, 6 aircraft, 36 stamps,
   24 achievements and a daily challenge, all offline in plain canvas. */

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
let W = 1280, H = 800;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

function loadSave() {
  try {
    const raw = localStorage.getItem('emberwing-courier');
    if (raw) return JSON.parse(raw);
  } catch (e) { /* private mode */ }
  return { cleared: {}, clearedCount: 0, stars: 0, stamps: [],
    achievements: [], totalScore: 0, counters: {} };
}

const game = {
  save: loadSave(),
  routeIdx: 0, aircraftIdx: 0, cargoIdx: 0, daily: false,
  world: null, plane: null, nextRing: 0, score: 0, combo: 1,
  elapsed: 0, fuel: 100, boost: 100, popups: [], particles: [],
  mode: 'chase', overlay: null, results: null, paused: false,
  centres: 0, stampsGot: 0, missed: 0, hintAge: 0,
};
function persist() {
  try { localStorage.setItem('emberwing-courier', JSON.stringify(game.save)); }
  catch (e) { /* ignore */ }
}
function count(key, by) {
  game.save.counters[key] = (game.save.counters[key] || 0) + (by || 1);
  return game.save.counters[key];
}
function award(name) {
  if (!game.save.achievements.includes(name)) {
    game.save.achievements.push(name);
    popup('🏆 ' + name, GOLD, 30);
    persist();
  }
}
function popup(text, color, size, dx, dy) {
  game.popups.push({ text, color: color || '#fff3d6', size: size || 34,
    age: 0, dx: dx || 0, dy: dy || 0 });
}

function startRoute(routeIdx, opts) {
  opts = opts || {};
  game.routeIdx = routeIdx;
  game.daily = !!opts.daily;
  game.cargoIdx = opts.cargo != null ? opts.cargo : ROUTES[routeIdx].cargo;
  game.world = buildRoute(routeIdx, opts.weather);
  const first = game.world.rings[0];
  game.plane = {
    x: first.x - Math.sin(first.heading) * 780,
    y: first.y + 26,
    z: first.z - Math.cos(first.heading) * 780,
    heading: first.heading, pitch: 0, roll: 0,
    speed: 62, throttle: 0.62, boosting: false, vy: 0,
  };
  game.nextRing = 0; game.score = 0; game.combo = 1;
  game.elapsed = 0; game.fuel = 100; game.boost = 100;
  game.popups = []; game.particles = []; game.results = null;
  game.overlay = null; game.paused = false;
  game.centres = 0; game.stampsGot = 0; game.missed = 0; game.hintAge = 0;
}

const keys = {};
let mouseSteer = null;
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase()))
    e.preventDefault();
  ensureAudio();
  const k = e.key.toLowerCase();
  if (k === 'm') game.overlay = game.overlay === 'atlas' ? null : 'atlas';
  if (k === 'escape') game.overlay = null;
  if (k === 'p') game.paused = !game.paused;
  if (k === 'c') game.mode = game.mode === 'chase' ? 'cockpit' : 'chase';
  if (k === 'r') startRoute(game.routeIdx);
  if (k === 'd' && game.overlay === 'atlas') {
    const d = dailyRoute();
    startRoute(d.route, { daily: true, weather: d.weather, cargo: d.cargo });
    count('daily'); award('Daily Devotion');
  }
  if (k === 'enter' && game.results)
    startRoute((game.routeIdx + 1) % ROUTES.length);
  if (game.overlay === 'atlas') {
    const map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6,
      '8': 7, '9': 8, '0': 9, '-': 10, '=': 11 };
    if (k in map) startRoute(map[k]);
    if (k === 'q' || k === 'e') {
      const dir = k === 'e' ? 1 : -1;
      for (let i = 0; i < AIRCRAFT.length; i++) {
        game.aircraftIdx = (game.aircraftIdx + dir + AIRCRAFT.length) % AIRCRAFT.length;
        if (game.save.clearedCount >= AIRCRAFT[game.aircraftIdx].unlock) break;
      }
    }
  }
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointermove', (e) => {
  mouseSteer = { x: (e.clientX / W - 0.5) * 2, y: (e.clientY / H - 0.5) * 2 };
});
canvas.addEventListener('pointerleave', () => { mouseSteer = null; });

/* tiny synth: engine hum, ring chime, stamp sparkle, landing thump */
let audio = null, engineOsc = null, engineGain = null;
function ensureAudio() {
  if (audio || SHOT) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audio.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = audio.createGain();
    engineGain.gain.value = 0.015;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
  } catch (e) { audio = null; }
}
function chime(freq, dur, type) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type || 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.12, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + dur);
}

function targetPoint() {
  if (game.nextRing < game.world.rings.length) return game.world.rings[game.nextRing];
  return game.world.runway;
}
function bearingTo(p) {
  const dx = p.x - game.plane.x, dz = p.z - game.plane.z;
  return ((Math.atan2(dx, dz) * 180 / Math.PI) % 360 + 360) % 360;
}

function step(dt, t) {
  const plane = game.plane, world = game.world;
  const aircraft = AIRCRAFT[game.aircraftIdx];
  if (game.paused || game.overlay === 'atlas' || game.results) return;
  game.elapsed += dt;
  game.hintAge += dt;

  let rollIn = 0, pitchIn = 0;
  if (keys['arrowleft'] || keys['a']) rollIn -= 1;
  if (keys['arrowright'] || keys['d'] && !game.overlay) rollIn += 1;
  if (keys['arrowup']) pitchIn -= 1;
  if (keys['arrowdown']) pitchIn += 1;
  if (keys['w']) pitchIn -= 0.8;
  if (keys['s']) pitchIn += 0.8;
  if (mouseSteer && !rollIn && !pitchIn) {
    rollIn = Math.max(-1, Math.min(1, mouseSteer.x * 1.4));
    pitchIn = Math.max(-1, Math.min(1, mouseSteer.y * 1.2));
  }
  if (SHOT) { rollIn = game.shotRoll || 0; pitchIn = game.shotPitch || 0; }

  const targetRoll = rollIn * 0.85;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  plane.heading += Math.sin(plane.roll) * 0.62 * aircraft.turn * dt
    * (62 / Math.max(30, plane.speed)) ** 0.4;
  const targetPitch = pitchIn * 0.42;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 2.6);

  if (keys['shift']) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (keys['control']) plane.throttle = Math.max(0.08, plane.throttle - dt * 0.55);
  plane.boosting = !!keys[' '] && game.boost > 1;
  if (plane.boosting) {
    game.boost = Math.max(0, game.boost - dt * 26);
    count('boostSeconds', dt);
    if (game.save.counters.boostSeconds > 30) award('Boost Junkie');
  } else game.boost = Math.min(100, game.boost + dt * 7);

  const brake = keys['f'] ? 0.55 : 1;
  const targetSpeed = (30 + plane.throttle * 62) * aircraft.speed * brake
    + (plane.boosting ? 34 : 0) - Math.sin(plane.pitch) * 26;
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.9);
  plane.speed = Math.max(24, Math.min(150, plane.speed));

  const wind = world.weather;
  const gust = Math.sin(t * 0.7 + plane.z * 0.001) * wind.gust;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  plane.x += (fx * plane.speed + wind.wind + gust) * dt;
  plane.z += fz * plane.speed * dt;
  let lift = Math.sin(plane.pitch) * plane.speed * 0.92;
  if (plane.speed < 38) lift -= (38 - plane.speed) * 0.55;
  for (const th of world.thermals) {
    const d = Math.hypot(plane.x - th.x, plane.z - th.z);
    if (d < th.r && plane.y < th.y0 + 360) {
      lift += 17 * (1 - d / th.r);
      if (!th.counted) {
        th.counted = true;
        popup('THERMAL LIFT ↑', '#ffe9a3', 28, 0, 60);
        if (count('thermals') >= 5) award('Thermal Rider');
      }
    }
  }
  plane.vy += (lift - plane.vy) * Math.min(1, dt * 2.2);
  plane.y += plane.vy * dt;
  plane.y = Math.min(plane.y, 980);
  game.fuel = Math.max(0, game.fuel - dt * (0.32 + plane.throttle * 0.5));
  if (game.fuel <= 0) plane.throttle = Math.min(plane.throttle, 0.25);

  const ground = Math.max(terrainHeight(world.route.region, plane.x, plane.z),
    waterLevel(world.route.region));
  const agl = plane.y - ground;
  if (agl < 26 && plane.speed > 78) {
    if (count('skim', dt) > 2.5) award('Low & Fast');
  }
  if (agl <= 3) {
    const rw = world.runway;
    const along = (plane.x - rw.x) * Math.sin(rw.heading)
      + (plane.z - rw.z) * Math.cos(rw.heading);
    const lat = (plane.x - rw.x) * Math.cos(rw.heading)
      - (plane.z - rw.z) * Math.sin(rw.heading);
    const onStrip = Math.abs(along) < rw.len / 2 && Math.abs(lat) < rw.wid / 2 + 8
      && Math.abs(plane.y - rw.y) < 14;
    if (onStrip && game.nextRing >= world.rings.length) return finishRoute(plane);
    if (onStrip && plane.speed < 60) {
      plane.y = rw.y + 4; plane.vy = Math.max(plane.vy, 0);
      popup('Touchdown — rings still to thread!', '#ffe9a3', 26, 0, 70);
    } else {
      popup('Bounced off the terrain! −150', '#ff8c5a', 30);
      chime(90, 0.4, 'triangle');
      game.score = Math.max(0, game.score - 150);
      game.combo = 1;
      plane.y = ground + 90;
      plane.pitch = 0.18;
      plane.speed = Math.max(plane.speed, 55);
    }
  }

  const ring = world.rings[game.nextRing];
  if (ring) {
    const prevAlong = (game.prevX != null)
      ? (game.prevX - ring.x) * Math.sin(ring.heading)
        + (game.prevZ - ring.z) * Math.cos(ring.heading) : -1;
    const along = (plane.x - ring.x) * Math.sin(ring.heading)
      + (plane.z - ring.z) * Math.cos(ring.heading);
    const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if ((prevAlong < 0 && along >= 0) || dist < ring.r * 0.9) {
      const off = Math.hypot(
        (plane.x - ring.x) * Math.cos(ring.heading)
          - (plane.z - ring.z) * Math.sin(ring.heading),
        plane.y - ring.y);
      if (off <= ring.r) {
        ring.hit = 1;
        const centre = off < ring.r * 0.34;
        const gained = Math.round((centre ? 250 : 150) * game.combo);
        game.score += gained;
        if (centre) {
          game.centres++;
          popup('◎ DEAD CENTRE  +' + gained, GOLD, 40);
          chime(880, 0.35); setTimeout(() => chime(1318, 0.4), 90);
          if (count('centres') >= 10) award('Dead Centre');
          if (game.save.counters.centres >= 25) award('Sharpshooter');
        } else {
          popup('Ring threaded  +' + gained, '#7fe0a8', 34);
          chime(659, 0.3);
        }
        game.combo = Math.min(12, game.combo + 1);
        if (game.combo >= 5) award('Combo ×5');
        if (game.combo >= 10) award('Combo ×10');
        const total = count('rings');
        if (total >= 10) award('Ring Threader');
        if (total >= 50) award('Golden Thread');
        burst(ring.x, ring.y, ring.z, centre ? GOLD : '#7fe0a8');
        game.nextRing++;
        if (game.nextRing >= world.rings.length)
          popup('✉ All rings! Land on the lit strip', GOLD, 36, 0, 64);
      } else if (along > 30) {
        ring.hit = -1;
        game.missed++;
        game.combo = 1;
        popup('Missed ring ' + (game.nextRing + 1), '#ff8c5a', 30);
        chime(196, 0.35, 'triangle');
        game.nextRing++;
      }
    }
  }
  game.prevX = plane.x; game.prevZ = plane.z;

  for (const stamp of world.stamps) {
    if (stamp.got) continue;
    const d = Math.hypot(plane.x - stamp.x, plane.y - stamp.y, plane.z - stamp.z);
    if (d < 42) {
      stamp.got = true;
      game.stampsGot++;
      game.score += 200;
      popup('✉ Route stamp!  +200', '#ffd166', 32, 0, 58);
      chime(1046, 0.3); setTimeout(() => chime(1568, 0.35), 80);
      if (!game.save.stamps.includes(stamp.id)) game.save.stamps.push(stamp.id);
      if (game.save.stamps.length >= 12) award('Stamp Collector');
      if (game.save.stamps.length >= 36) award('Philatelist');
      burst(stamp.x, stamp.y, stamp.z, GOLD);
      persist();
    }
  }

  if (engineOsc) {
    engineOsc.frequency.value = 52 + plane.throttle * 68 + (plane.boosting ? 26 : 0);
    engineGain.gain.value = 0.012 + plane.throttle * 0.014;
  }
}

function burst(x, y, z, color) {
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2, v = 14 + Math.random() * 30;
    game.particles.push({ x, y, z, vx: Math.cos(a) * v,
      vy: Math.random() * 26 - 6, vz: Math.sin(a) * v, age: 0, color });
  }
}

function finishRoute(plane) {
  const route = game.world.route;
  const knots = plane.speed * 1.94;
  const gentle = knots < 118;
  const timeBonus = Math.max(0, Math.round((route.par - game.elapsed) * 4));
  game.score += route.reward + timeBonus + (gentle ? 150 : 0);
  const ringFrac = game.world.rings.filter(r => r.hit === 1).length / route.rings;
  let stars = 1;
  if (ringFrac >= 0.75 && gentle) stars = 2;
  if (ringFrac === 1 && game.elapsed <= route.par * 1.15 && gentle) stars = 3;
  game.results = {
    stars,
    rings: game.world.rings.filter(r => r.hit === 1).length,
    centres: game.centres, stamps: game.stampsGot,
    landing: (gentle ? 'Feather-soft' : 'Firm arrival') + ' at ' + Math.round(knots) + ' kt',
  };
  const prev = game.save.cleared[game.routeIdx];
  game.save.cleared[game.routeIdx] = {
    stars: Math.max(stars, prev ? prev.stars : 0),
    best: Math.max(game.score, prev ? prev.best : 0),
  };
  game.save.clearedCount = Object.keys(game.save.cleared).length;
  game.save.stars = Object.values(game.save.cleared).reduce((s, c) => s + c.stars, 0);
  game.save.totalScore += game.score;
  award('First Delivery');
  if (route.region === 0 && [0, 1, 2].every(i => game.save.cleared[i])) award('Canyon Runner');
  if (route.region === 1 && [3, 4, 5].every(i => game.save.cleared[i])) award('Coast Guard');
  if (route.region === 2 && [6, 7, 8].every(i => game.save.cleared[i])) award('Highland Shepherd');
  if (route.region === 3) {
    award('Night Post');
    if ([9, 10, 11].every(i => game.save.cleared[i])) award('Dusk Courier');
  }
  if (game.missed === 0) award('Perfect Route');
  if (stars === 3) award('Three-Star Pilot');
  if (game.save.stars >= 24) award('Star Farmer');
  if (game.save.clearedCount >= 12) award('Full Atlas');
  if (knots < 107) award('Feather Landing');
  if (game.save.totalScore >= 25000) award('Emberwing Legend');
  persist();
  chime(784, 0.4); setTimeout(() => chime(988, 0.4), 130);
  setTimeout(() => chime(1175, 0.55), 260);
}

function draw(t) {
  const world = game.world, plane = game.plane;
  const pal = REGIONS[world.route.region];
  const view = makeCamera(plane, game.mode);
  drawSky(ctx, W, H, pal, plane, t);
  drawTerrain(ctx, W, H, view, plane, pal, world.route.region);
  drawRunway(ctx, W, H, view, world.runway, pal, t);
  for (const th of world.thermals) drawThermal(ctx, W, H, view, th, t);
  drawProps(ctx, W, H, view, plane, pal, world.route.region, t);
  for (const stamp of world.stamps) drawStamp(ctx, W, H, view, stamp, t);
  for (let i = world.rings.length - 1; i >= 0; i--) {
    const ring = world.rings[i];
    const state = ring.hit === 1 ? 'hit' : i === game.nextRing ? 'next' : 'todo';
    if (ring.hit !== -1) drawRing(ctx, W, H, view, ring, state, t, i);
  }
  for (const p of game.particles) {
    const pr = project(view, W, H, p.x, p.y, p.z);
    if (!pr) continue;
    ctx.globalAlpha = Math.max(0, 1 - p.age / 1.1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, Math.max(1.6, pr.s * 2.2), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawPlaneShadow(ctx, W, H, view, plane, world.route.region);
  drawPlane(ctx, W, H, plane, AIRCRAFT[game.aircraftIdx], t, game.mode);

  const speedKt = plane.speed * 1.94;
  const altFt = plane.y * 3.28;
  const target = targetPoint();
  const dist = Math.hypot(plane.x - target.x, plane.z - target.z);
  drawCompass(ctx, W, plane, bearingTo(target));
  drawRouteCard(ctx, game);
  drawMinimap(ctx, W, H, game);
  drawTape(ctx, 16, H * 0.40, 300, altFt, 200, 'FEET', 'ALT', TEAL);
  drawTape(ctx, W - 120, H * 0.40, 300, speedKt, 20, 'KNOTS', 'SPD', CORAL);
  drawGauges(ctx, W, H, game);
  drawObjective(ctx, W, H, game, dist, bearingTo(target));
  drawPopups(ctx, W, H, game);
  if (game.hintAge < 9 && !SHOT) {
    label(ctx, '← → bank · ↑ ↓ pitch · Shift/Ctrl throttle · Space boost · F brake · C camera · M atlas',
      W / 2, 118, 16, '#fff3d6', 'center', 'normal');
  }
  if (game.paused) {
    ctx.fillStyle = 'rgba(43,18,8,0.45)'; ctx.fillRect(0, 0, W, H);
    label(ctx, 'Paused — press P to fly on', W / 2, H / 2, 34, '#fff3d6', 'center');
  }
  if (game.overlay === 'atlas') drawAtlas(ctx, W, H, game);
  if (game.results) drawResults(ctx, W, H, game);
}

/* staged scenes for the entry screenshots: real gameplay states */
function stageShot(name) {
  if (name === 'canyon') {
    startRoute(2);
    game.aircraftIdx = 0;
    game.shotRoll = -0.34; game.shotPitch = 0.05;
    game.score = 4850; game.combo = 6; game.elapsed = 64;
    game.world.rings[0].hit = 1; game.world.rings[1].hit = 1;
    game.world.rings[2].hit = 1; game.nextRing = 3;
    const ring = game.world.rings[3];
    game.plane.x = ring.x - Math.sin(ring.heading) * 320;
    game.plane.z = ring.z - Math.cos(ring.heading) * 320;
    game.plane.y = ring.y - 22;
    game.plane.heading = ring.heading + 0.06;
    game.plane.roll = -0.34; game.plane.throttle = 0.78; game.plane.speed = 88;
    popup('◎ DEAD CENTRE  +1500', GOLD, 42);
  } else if (name === 'coast') {
    startRoute(4);
    game.aircraftIdx = 1;
    game.shotRoll = 0.10; game.shotPitch = -0.06;
    game.score = 6240; game.combo = 4; game.elapsed = 102;
    game.world.rings.forEach(r => { r.hit = 1; });
    game.nextRing = game.world.rings.length;
    const rw = game.world.runway;
    game.plane.x = rw.x - Math.sin(rw.heading) * 540;
    game.plane.z = rw.z - Math.cos(rw.heading) * 540;
    game.plane.y = rw.y + 82;
    game.plane.heading = rw.heading + 0.14;
    game.plane.x -= Math.cos(rw.heading) * 55;
    game.plane.z += Math.sin(rw.heading) * 55;
    game.plane.roll = 0.10; game.plane.throttle = 0.34; game.plane.speed = 52;
    popup('✉ All rings! Land on the lit strip', GOLD, 36, 0, 64);
  } else if (name === 'atlas') {
    startRoute(6);
    game.aircraftIdx = 2;
    game.shotRoll = 0.22;
    game.save = { cleared: { 0: { stars: 3, best: 5210 }, 1: { stars: 3, best: 6840 },
        2: { stars: 2, best: 8120 }, 3: { stars: 3, best: 5980 },
        4: { stars: 2, best: 7340 }, 5: { stars: 1, best: 6910 } },
      clearedCount: 6, stars: 14,
      stamps: [0, 1, 2, 3, 5, 6, 7, 9, 10, 12, 13, 15, 16, 19],
      achievements: ACHIEVEMENTS.slice(0, 11).map(a => a[0]),
      totalScore: 41230, counters: {} };
    game.overlay = 'atlas';
  } else if (name === 'dusk') {
    startRoute(10);
    game.aircraftIdx = 4;
    game.shotRoll = 0.30; game.shotPitch = 0.10;
    game.score = 9180; game.combo = 9; game.elapsed = 118;
    game.world.rings.forEach((r, i) => { if (i < 9) r.hit = 1; });
    game.nextRing = 9;
    const ring = game.world.rings[9];
    game.plane.x = ring.x - Math.sin(ring.heading) * 340;
    game.plane.z = ring.z - Math.cos(ring.heading) * 340;
    game.plane.y = ring.y - 20;
    game.plane.heading = ring.heading - 0.08;
    game.plane.roll = 0.30; game.plane.throttle = 0.92; game.plane.speed = 104;
    game.plane.boosting = true;
    popup('✉ Route stamp!  +200', GOLD, 34, 0, 58);
  }
}

startRoute(0);
if (SHOT) stageShot(SHOT);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  step(dt, t);
  for (const p of game.popups) p.age += dt;
  game.popups = game.popups.filter(p => p.age < 1.7);
  for (const p of game.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 9 * dt;
  }
  game.particles = game.particles.filter(p => p.age < 1.15);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
