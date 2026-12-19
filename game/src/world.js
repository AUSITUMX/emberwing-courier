'use strict';
/* Emberwing Courier — deterministic terrain, route layout and the 3D renderer.
   Software perspective projection on a 2D canvas: heightfield mesh, river and
   coast water, target rings, the landing strip, trees, houses, a lighthouse,
   thermals, clouds and birds. No libraries, no network. */

function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function smooth(t) { return t * t * (3 - 2 * t); }
function noise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  const u = smooth(xf), v = smooth(zf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  return noise2(x, z) * 0.55 + noise2(x * 2.13 + 7, z * 2.13 + 3) * 0.28
       + noise2(x * 4.7 + 13, z * 4.7 + 9) * 0.17;
}

/* Terrain height in metres. Each biome bends the same hills differently:
   canyon carves a winding gorge, coast sinks to the sea on one side,
   highland rolls, peaks spike. */
function terrainHeight(region, x, z) {
  const s = region * 91.7;
  let h = fbm(x * 0.0016 + s, z * 0.0016 - s);
  if (region === 0) {
    const gorge = Math.abs(Math.sin(z * 0.0011 + Math.sin(x * 0.0006) * 2.2));
    h = Math.pow(h, 1.35) * 340 + 40 - Math.pow(1 - gorge, 6) * 150;
  } else if (region === 1) {
    const shore = smooth(Math.max(0, Math.min(1, (x + 500) / 1400)));
    h = -26 + shore * (Math.pow(h, 1.5) * 300 + 30);
  } else if (region === 2) {
    h = Math.pow(h, 1.25) * 330 + 70 + Math.sin(x * 0.0009) * 40;
  } else {
    h = Math.pow(h, 2.1) * 620 + 90;
  }
  return h;
}
function waterLevel(region) { return region === 1 ? 2 : 26; }

/* Lay a route out ahead of the spawn: rings on a gentle S-curve, three stamps
   offset from the line, thermals between rings, runway after the last ring. */
function buildRoute(routeIdx, weatherOverride) {
  const route = ROUTES[routeIdx];
  let seed = route.seed;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rings = [];
  let x = 0, z = 0, heading = 0;
  for (let i = 0; i < route.rings; i++) {
    const leg = 620 + rnd() * 260;
    heading += (rnd() - 0.5) * 0.62;
    heading = Math.max(-0.85, Math.min(0.85, heading));
    x += Math.sin(heading) * leg;
    z += Math.cos(heading) * leg;
    const ground = terrainHeight(route.region, x, z);
    const y = Math.max(ground + 120 + rnd() * 130, 210 + rnd() * 160);
    rings.push({ x, y, z, heading, r: 34 - Math.min(10, i * 0.6), hit: 0 });
  }
  const stamps = [];
  for (let i = 0; i < 3; i++) {
    const ring = rings[Math.floor((i + 0.5) * rings.length / 3)];
    const side = i % 2 ? 1 : -1;
    stamps.push({ x: ring.x + Math.cos(ring.heading) * 95 * side,
      y: ring.y + (i - 1) * 46, z: ring.z - Math.sin(ring.heading) * 95 * side,
      id: routeIdx * 3 + i, got: false });
  }
  const thermals = [];
  for (let i = 1; i < rings.length; i += 2) {
    const a = rings[i - 1], b = rings[i];
    thermals.push({ x: (a.x + b.x) / 2 + 60, z: (a.z + b.z) / 2,
      y0: terrainHeight(route.region, (a.x + b.x) / 2, (a.z + b.z) / 2), r: 55 });
  }
  const last = rings[rings.length - 1];
  const rx = last.x + Math.sin(last.heading) * 950;
  const rz = last.z + Math.cos(last.heading) * 950;
  const runway = { x: rx, z: rz, heading: last.heading,
    y: Math.max(terrainHeight(route.region, rx, rz), waterLevel(route.region) + 6),
    len: 520, wid: 46 };
  return { route, routeIdx, rings, stamps, thermals, runway,
    weather: WEATHER[weatherOverride != null ? weatherOverride : route.weather] };
}

/* ---- camera + projection ---- */
function makeCamera(plane, mode) {
  const back = mode === 'cockpit' ? 7 : 30;
  const up = mode === 'cockpit' ? 3.2 : 10.5;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const cam = { x: plane.x - fx * back, y: plane.y + up, z: plane.z - fz * back };
  const lookY = plane.y + Math.sin(plane.pitch) * 90 - 6;
  let lx = plane.x + fx * 120 - cam.x, ly = lookY - cam.y, lz = plane.z + fz * 120 - cam.z;
  const ll = Math.hypot(lx, ly, lz); lx /= ll; ly /= ll; lz /= ll;
  let rx = -lz, rz = lx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  const ux = -rz * ly, uy = rz * lx - rx * lz, uz = rx * ly;
  const roll = plane.roll * 0.55;
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return { cam, f: [lx, ly, lz],
    r: [rx * cr + ux * sr, uy * sr, rz * cr + uz * sr],
    u: [ux * cr - rx * sr, uy * cr, uz * cr - rz * sr] };
}
function project(view, W, H, x, y, z) {
  const dx = x - view.cam.x, dy = y - view.cam.y, dz = z - view.cam.z;
  const cz = dx * view.f[0] + dy * view.f[1] + dz * view.f[2];
  if (cz < 4) return null;
  const cx = dx * view.r[0] + dy * view.r[1] + dz * view.r[2];
  const cy = dx * view.u[0] + dy * view.u[1] + dz * view.u[2];
  const focal = H * 1.05;
  return { x: W / 2 + cx / cz * focal, y: H * 0.52 - cy / cz * focal, z: cz, s: focal / cz };
}

function mixColor(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
  return 'rgb(' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',') + ')';
}
function shade(hex, f) {
  const p = [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.substr(i, 2), 16) * f)));
  return 'rgb(' + p.join(',') + ')';
}
function groundColor(pal, h, slope, region) {
  let c;
  if (h < waterLevel(region) + 4) c = pal.low;
  else if (h < 150) c = pal.low;
  else if (h < 280) c = pal.mid;
  else if (h < 430) c = pal.high;
  else c = pal.peak;
  return shade(c, 1.06 - Math.min(0.5, slope * 0.011));
}

function drawSky(ctx, W, H, pal, plane, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal.skyTop); g.addColorStop(0.42, pal.skyMid);
  g.addColorStop(0.62, pal.skyLow); g.addColorStop(1, pal.fog);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sunX = W * (0.72 - Math.sin(plane.heading) * 0.18);
  const sunY = H * (0.34 + plane.pitch * 0.35);
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, H * 0.55);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)');
  glow.addColorStop(0.12, 'rgba(255,205,130,0.55)');
  glow.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.045, 0, 7); ctx.fill();
  if (pal.biome === 'peaks') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 7) * W, sy = hash2(i, 13) * H * 0.4;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.globalAlpha = 0.25 + tw * 0.6;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawTerrain(ctx, W, H, view, plane, pal, region) {
  const rows = [];
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const rx = fz, rz = -fx;
  const dists = [];
  for (let d = -60; d <= 2600; d += d < 500 ? 55 : d < 1200 ? 110 : 220) dists.push(d);
  for (const d of dists) {
    const row = [];
    const spread = 240 + d * 1.15;
    const cols = 30;
    for (let i = 0; i <= cols; i++) {
      const lat = (i / cols - 0.5) * 2 * spread;
      const wx = plane.x + fx * d + rx * lat;
      const wz = plane.z + fz * d + rz * lat;
      const wy = terrainHeight(region, wx, wz);
      row.push({ wx, wy, wz, p: project(view, W, H, wx, wy, wz) });
    }
    rows.push(row);
  }
  const wl = waterLevel(region);
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let i = 0; i < rows[r].length - 1; i++) {
      const a = rows[r][i], b = rows[r][i + 1], c = rows[r + 1][i + 1], d = rows[r + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const hAvg = (a.wy + b.wy + c.wy + d.wy) / 4;
      const slope = Math.abs(a.wy - c.wy) + Math.abs(b.wy - d.wy);
      const fogT = Math.max(0, Math.min(0.82, (a.p.z - 500) / 2400));
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y); ctx.closePath();
      if (hAvg < wl) {
        ctx.fillStyle = mixColor(pal.water, pal.fog, fogT);
      } else {
        const base = groundColor(pal, hAvg, slope, region);
        ctx.fillStyle = fogT > 0.02 ? mixColor(rgbToHex(base), pal.fog, fogT) : base;
      }
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.2; ctx.stroke();
      if (hAvg < wl && hash2(Math.round(a.wx / 90), Math.round(a.wz / 90)) > 0.72) {
        ctx.strokeStyle = 'rgba(255,244,214,0.5)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.stroke();
      }
    }
  }
}
function rgbToHex(rgb) {
  const m = rgb.match(/\d+/g).map(Number);
  return '#' + m.map(v => v.toString(16).padStart(2, '0')).join('');
}

function drawRing(ctx, W, H, view, ring, state, t, index) {
  const pts = [];
  const cx = Math.cos(ring.heading), cz = -Math.sin(ring.heading);
  for (let i = 0; i <= 36; i++) {
    const a = i / 36 * Math.PI * 2;
    const p = project(view, W, H,
      ring.x + cx * Math.cos(a) * ring.r,
      ring.y + Math.sin(a) * ring.r,
      ring.z + cz * Math.cos(a) * ring.r);
    if (!p) return;
    pts.push(p);
  }
  const centre = project(view, W, H, ring.x, ring.y, ring.z);
  const pulse = state === 'next' ? 1 + Math.sin(t * 5) * 0.05 : 1;
  ctx.save();
  ctx.translate(centre.x, centre.y); ctx.scale(pulse, pulse); ctx.translate(-centre.x, -centre.y);
  const col = state === 'next' ? '#ffd166' : state === 'hit' ? '#7fe0a8' : 'rgba(255,244,214,0.75)';
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2.5, centre.s * (state === 'next' ? 3.4 : 2.2));
  ctx.shadowColor = col; ctx.shadowBlur = state === 'next' ? 18 : 6;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(43,22,8,0.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();
  if (centre.z < 1500) {
    const fs = Math.max(11, Math.min(30, centre.s * 9));
    ctx.font = 'bold ' + fs + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(43,22,8,0.75)';
    ctx.beginPath(); ctx.arc(centre.x, centre.y - ring.r * centre.s, fs * 0.72, 0, 7); ctx.fill();
    ctx.fillStyle = col;
    ctx.fillText(String(index + 1), centre.x, centre.y - ring.r * centre.s + fs * 0.36);
  }
  ctx.restore();
}

function drawRunway(ctx, W, H, view, rw, pal, t) {
  const fx = Math.sin(rw.heading), fz = Math.cos(rw.heading);
  const rx = fz, rz = -fx;
  const corner = (along, lat, lift) => project(view, W, H,
    rw.x + fx * along + rx * lat, rw.y + (lift || 0), rw.z + fz * along + rz * lat);
  const a = corner(-rw.len / 2, -rw.wid / 2), b = corner(-rw.len / 2, rw.wid / 2);
  const c = corner(rw.len / 2, rw.wid / 2), d = corner(rw.len / 2, -rw.wid / 2);
  if (!a || !b || !c || !d) return;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fillStyle = '#4a3428'; ctx.fill();
  ctx.strokeStyle = '#ffe9c9'; ctx.lineWidth = Math.max(1.5, a.s * 1.2); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const along = -rw.len / 2 + 40 + i * (rw.len - 80) / 8;
    const p1 = corner(along, -3), p2 = corner(along + 26, -3);
    const p3 = corner(along + 26, 3), p4 = corner(along, 3);
    if (!p1 || !p2 || !p3 || !p4) continue;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath(); ctx.fillStyle = '#fff3d6'; ctx.fill();
  }
  for (let i = 0; i <= 10; i++) {
    const along = -rw.len / 2 + i * rw.len / 10;
    for (const lat of [-rw.wid / 2 - 4, rw.wid / 2 + 4]) {
      const p = corner(along, lat, 2);
      if (!p) continue;
      const on = Math.sin(t * 4 - i * 0.9) > 0;
      ctx.fillStyle = on ? '#ffd166' : '#ff8c5a';
      ctx.shadowColor = '#ffd166'; ctx.shadowBlur = on ? 12 : 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.s * 1.6), 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  const label = corner(-rw.len / 2 - 70, -95, 44);
  if (label && label.z < 2200) {
    ctx.font = 'bold ' + Math.max(12, Math.min(26, label.s * 10)) + 'px Georgia, serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d6';
    ctx.shadowColor = 'rgba(43,22,8,0.8)'; ctx.shadowBlur = 6;
    ctx.fillText('✉ LAND HERE', label.x, label.y);
    ctx.shadowBlur = 0;
  }
}

function drawProps(ctx, W, H, view, plane, pal, region, t) {
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const rx = fz, rz = -fx;
  const items = [];
  const cell = 130;
  const gx = Math.round(plane.x / cell), gz = Math.round(plane.z / cell);
  for (let i = -9; i <= 9; i++) for (let j = -3; j <= 13; j++) {
    const cx = (gx + i) * cell + hash2(gx + i, gz + j) * cell;
    const cz = (gz + j) * cell + hash2(gz + j, gx + i) * cell;
    const relx = cx - plane.x, relz = cz - plane.z;
    const along = relx * fx + relz * fz, lat = relx * rx + relz * rz;
    if (along < -80 || along > 1900 || Math.abs(lat) > 1500) continue;
    const h = terrainHeight(region, cx, cz);
    if (h < waterLevel(region) + 3) continue;
    const kind = hash2(cx * 0.01, cz * 0.01);
    items.push({ cx, cz, h, kind, along });
  }
  items.sort((a, b) => b.along - a.along);
  for (const it of items) {
    const p = project(view, W, H, it.cx, it.h, it.cz);
    if (!p) continue;
    const fogT = Math.max(0, Math.min(0.8, (p.z - 500) / 2200));
    if (it.kind > 0.86 && region !== 3) {
      const w = Math.max(3, p.s * 16), hh = Math.max(3, p.s * 11);
      ctx.fillStyle = mixColor('#f2e3c2', pal.fog, fogT);
      ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
      ctx.fillStyle = mixColor('#b85c2e', pal.fog, fogT);
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - hh); ctx.lineTo(p.x, p.y - hh * 1.7);
      ctx.lineTo(p.x + w * 0.62, p.y - hh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.95)';
      ctx.fillRect(p.x - w * 0.14, p.y - hh * 0.62, Math.max(1.5, w * 0.28), Math.max(1.5, hh * 0.34));
    } else if (it.kind > 0.78 && region === 1) {
      const hh = Math.max(6, p.s * 42), w = Math.max(3, p.s * 9);
      ctx.fillStyle = mixColor('#fff6e0', pal.fog, fogT);
      ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
      ctx.fillStyle = mixColor('#e2603f', pal.fog, fogT);
      ctx.fillRect(p.x - w / 2, p.y - hh * 0.72, w, hh * 0.16);
      ctx.fillRect(p.x - w / 2, p.y - hh * 0.38, w, hh * 0.16);
      const beam = Math.sin(t * 0.9 + it.cx) > 0.55;
      ctx.fillStyle = beam ? '#ffe9a3' : '#ffd166';
      ctx.shadowColor = '#ffd166'; ctx.shadowBlur = beam ? 22 : 6;
      ctx.beginPath(); ctx.arc(p.x, p.y - hh - w * 0.3, Math.max(2, w * 0.42), 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      const th = Math.max(4, p.s * (region === 0 ? 15 : 24));
      ctx.strokeStyle = mixColor('#5a3a22', pal.fog, fogT);
      ctx.lineWidth = Math.max(1, p.s * 1.6);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - th * 0.35); ctx.stroke();
      ctx.fillStyle = mixColor(pal.tree, pal.fog, fogT);
      for (let k = 0; k < 3; k++) {
        const w = th * (0.52 - k * 0.13), y0 = p.y - th * (0.3 + k * 0.26);
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, y0); ctx.lineTo(p.x, y0 - th * 0.42); ctx.lineTo(p.x + w / 2, y0);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    const cx = plane.x + (hash2(i, Math.floor(plane.z / 900)) - 0.5) * 2600 + fx * (400 + hash2(i, 3) * 1500);
    const cz = plane.z + (hash2(i, 5) - 0.5) * 2600 + fz * (400 + hash2(i, 3) * 1500);
    const cy = 520 + hash2(i, 9) * 260;
    const p = project(view, W, H, cx, cy, cz);
    if (!p || p.y < -80 || p.y > H * 0.62) continue;
    const w = Math.max(30, p.s * 150);
    ctx.fillStyle = 'rgba(255,236,214,0.78)';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (k - 2) * w * 0.24, p.y + Math.sin(k * 2.1) * w * 0.05,
        w * (0.30 - Math.abs(k - 2) * 0.05), w * 0.13, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(226,120,90,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.09, w * 0.52, w * 0.07, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(43,22,8,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = W * (0.18 + hash2(i, 21) * 0.64) + Math.sin(t * 0.4 + i * 2) * 26;
    const by = H * (0.16 + hash2(i, 23) * 0.2) + Math.sin(t * 1.3 + i) * 7;
    const flap = Math.sin(t * 9 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function drawThermal(ctx, W, H, view, th, t) {
  const base = project(view, W, H, th.x, th.y0, th.z);
  if (!base || base.z > 2400) return;
  ctx.strokeStyle = 'rgba(255,240,200,0.55)';
  for (let k = 0; k < 4; k++) {
    ctx.lineWidth = Math.max(1.2, base.s * 1.1);
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) {
      const f = i / 22;
      const a = t * 2.2 + k * 1.57 + f * 7;
      const p = project(view, W, H,
        th.x + Math.cos(a) * th.r * (0.35 + f * 0.65),
        th.y0 + f * 330,
        th.z + Math.sin(a) * th.r * (0.35 + f * 0.65));
      if (!p) continue;
      i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

function drawStamp(ctx, W, H, view, stamp, t) {
  if (stamp.got) return;
  const p = project(view, W, H, stamp.x, stamp.y + Math.sin(t * 2.4 + stamp.id) * 6, stamp.z);
  if (!p || p.z > 2600) return;
  const s = Math.max(7, Math.min(46, p.s * 15));
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(Math.sin(t * 1.8 + stamp.id) * 0.16);
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(-s * 0.72, -s * 0.5, s * 1.44, s);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#e2603f'; ctx.lineWidth = Math.max(1.4, s * 0.09);
  ctx.setLineDash([s * 0.16, s * 0.12]);
  ctx.strokeRect(-s * 0.72, -s * 0.5, s * 1.44, s);
  ctx.setLineDash([]);
  ctx.fillStyle = '#e2603f';
  ctx.font = 'bold ' + s * 0.72 + 'px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, s * 0.26);
  ctx.restore();
}
