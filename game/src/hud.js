'use strict';
/* Emberwing Courier — instruments and panels.
   Warm cream-and-coral flight instruments: compass tape, altitude and speed
   tapes with big numerals, route card, minimap, gauges, the route atlas and
   the delivery results card. */

const INK = '#2b1608', CREAM = 'rgba(255,243,214,0.92)', CORAL = '#e2603f',
  GOLD = '#ffd166', TEAL = '#1f7a8c';

function panel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r || 14);
  ctx.fillStyle = CREAM; ctx.fill();
  ctx.strokeStyle = 'rgba(122,46,94,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function label(ctx, text, x, y, size, color, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left';
  ctx.fillStyle = color || INK;
  ctx.fillText(text, x, y);
}
function headingDeg(plane) {
  return ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
}
function compassPoint(deg) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
}

function drawCompass(ctx, W, plane, targetBearing) {
  const w = Math.min(560, W * 0.46), x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 52, 16);
  const deg = headingDeg(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 5, w - 12, 42, 12); ctx.clip();
  for (let d = -70; d <= 70; d += 5) {
    const hd = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (d - (deg - Math.round(deg / 5) * 5)) * (w / 150);
    if (hd % 45 === 0) {
      label(ctx, compassPoint(hd), px, y + 30, 21, hd === 0 ? CORAL : INK, 'center');
    } else if (hd % 15 === 0) {
      label(ctx, String(Math.round(hd / 10) % 36).padStart(2, '0'), px, y + 28, 14, '#7a5a3a', 'center');
    } else {
      ctx.fillStyle = '#b89a72'; ctx.fillRect(px - 1, y + 34, 2, 8);
    }
  }
  if (targetBearing != null) {
    let rel = ((targetBearing - deg + 540) % 360) - 180;
    rel = Math.max(-72, Math.min(72, rel));
    const px = W / 2 + rel * (w / 150);
    ctx.fillStyle = TEAL;
    ctx.beginPath();
    ctx.moveTo(px, y + 46); ctx.lineTo(px - 8, y + 34); ctx.lineTo(px + 8, y + 34);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.moveTo(W / 2, y + 50); ctx.lineTo(W / 2 - 9, y + 38); ctx.lineTo(W / 2 + 9, y + 38);
  ctx.closePath(); ctx.fill();
  label(ctx, String(Math.round(deg)).padStart(3, '0') + '° ' + compassPoint(deg),
    W / 2, y + 82, 19, '#fff3d6', 'center');
  ctx.save();
  ctx.shadowColor = 'rgba(43,22,8,0.85)'; ctx.shadowBlur = 7;
  label(ctx, String(Math.round(deg)).padStart(3, '0') + '° ' + compassPoint(deg),
    W / 2, y + 82, 19, '#fff3d6', 'center');
  ctx.restore();
}

function drawTape(ctx, x, y, h, value, step, unit, title, accent) {
  panel(ctx, x, y, 104, h, 16);
  label(ctx, title, x + 52, y + 26, 14, '#7a5a3a', 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 34, 92, h - 96, 10); ctx.clip();
  const base = Math.round(value / step) * step;
  for (let d = -4; d <= 4; d++) {
    const v = base + d * step;
    const py = y + h / 2 - (v - value) / step * 42;
    ctx.fillStyle = '#d8bd92'; ctx.fillRect(x + 14, py - 1, 22, 2);
    label(ctx, String(Math.round(v)), x + 92, py + 6, 16, '#5a3a22', 'right');
  }
  ctx.restore();
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.roundRect(x + 8, y + h / 2 - 24, 88, 48, 12); ctx.fill();
  label(ctx, String(Math.round(value)), x + 52, y + h / 2 + 9, 30, '#fff3d6', 'center');
  label(ctx, unit, x + 52, y + h - 16, 15, '#7a5a3a', 'center');
}

function fmtTime(s) {
  s = Math.max(0, Math.floor(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawRouteCard(ctx, game) {
  const route = game.world.route, region = REGIONS[route.region];
  panel(ctx, 16, 14, 318, 118, 18);
  ctx.fillStyle = CORAL;
  ctx.beginPath(); ctx.roundRect(16, 14, 318, 40, [18, 18, 0, 0]); ctx.fill();
  label(ctx, '✉ EMBERWING COURIER', 32, 41, 19, '#fff3d6');
  label(ctx, route.name, 32, 80, 23, INK);
  label(ctx, region.name + ' · ' + game.world.weather.name, 32, 104, 15, '#7a5a3a', 'left', 'normal');
  label(ctx, 'Cargo: ' + CARGO[game.cargoIdx], 32, 124, 15, TEAL, 'left', 'normal');
  const done = game.world.rings.filter(r => r.hit).length;
  panel(ctx, 16, 142, 318, 86, 16);
  label(ctx, 'RINGS  ' + done + ' / ' + route.rings, 32, 172, 21, INK);
  for (let i = 0; i < route.rings; i++) {
    const px = 36 + i * (286 / Math.max(1, route.rings - 1 || 1));
    ctx.beginPath(); ctx.arc(px, 196, 8, 0, 7);
    ctx.fillStyle = game.world.rings[i].hit ? '#5ee08a'
      : i === game.nextRing ? GOLD : '#e8d9b8';
    ctx.fill();
    ctx.strokeStyle = 'rgba(43,22,8,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  label(ctx, 'SCORE ' + game.score.toLocaleString('en-US'), 32, 222, 18, CORAL);
  label(ctx, 'COMBO ×' + game.combo, 318, 172, 18, game.combo >= 5 ? CORAL : '#7a5a3a', 'right');
  label(ctx, fmtTime(game.elapsed) + ' / par ' + fmtTime(route.par), 318, 222, 15, '#7a5a3a', 'right');
}

function drawMinimap(ctx, W, H, game) {
  const w = 196, h = 196, x = W - w - 16, y = 14;
  panel(ctx, x, y, w, h, 18);
  label(ctx, 'ROUTE MAP', x + w / 2, y + 24, 14, '#7a5a3a', 'center');
  const pts = game.world.rings.concat([game.world.runway]);
  let minX = 0, maxX = 0, minZ = 0, maxZ = 0;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  const sx = v => x + 18 + (v - minX) / Math.max(1, maxX - minX) * (w - 36);
  const sz = v => y + h - 18 - (v - minZ) / Math.max(1, maxZ - minZ) * (h - 56);
  ctx.strokeStyle = 'rgba(226,96,63,0.65)'; ctx.lineWidth = 2.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(sx(0), sz(0));
  for (const p of pts) ctx.lineTo(sx(p.x), sz(p.z));
  ctx.stroke(); ctx.setLineDash([]);
  game.world.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(sx(r.x), sz(r.z), i === game.nextRing ? 7 : 5, 0, 7);
    ctx.fillStyle = r.hit ? '#5ee08a' : i === game.nextRing ? GOLD : '#fff3d6';
    ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  });
  for (const s of game.world.stamps) {
    if (s.got) continue;
    label(ctx, '✉', sx(s.x), sz(s.z) + 5, 13, CORAL, 'center');
  }
  const rw = game.world.runway;
  ctx.save();
  ctx.translate(sx(rw.x), sz(rw.z)); ctx.rotate(-rw.heading);
  ctx.fillStyle = '#4a3428'; ctx.fillRect(-4, -15, 8, 30);
  ctx.fillStyle = '#fff3d6'; ctx.fillRect(-1, -15, 2, 30);
  ctx.restore();
  const px = sx(game.plane.x), pz = sz(game.plane.z);
  ctx.save();
  ctx.translate(px, pz); ctx.rotate(game.plane.heading);
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  label(ctx, 'N ↑', x + 26, y + 24, 13, TEAL, 'center');
}

function drawGauges(ctx, W, H, game) {
  const x = W - 232, y = H - 128;
  panel(ctx, x, y, 216, 112, 16);
  const bar = (yy, frac, color, text) => {
    label(ctx, text, x + 16, yy + 5, 14, '#7a5a3a');
    ctx.fillStyle = '#e8d9b8';
    ctx.beginPath(); ctx.roundRect(x + 86, yy - 9, 112, 15, 7); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 86, yy - 9, Math.max(8, 112 * Math.max(0, Math.min(1, frac))), 15, 7);
    ctx.fill();
  };
  bar(y + 30, game.plane.throttle, CORAL, 'THR');
  bar(y + 60, game.fuel / 100, game.fuel < 25 ? '#ff5a4e' : TEAL, 'FUEL');
  bar(y + 90, game.boost / 100, GOLD, 'BOOST');
  label(ctx, AIRCRAFT[game.aircraftIdx].name, x + 108, y - 12, 15, '#fff3d6', 'center');
}

function drawObjective(ctx, W, H, game, dist, bearing) {
  const y = H - 64;
  const text = game.nextRing < game.world.rings.length
    ? 'Ring ' + (game.nextRing + 1) + ' of ' + game.world.rings.length +
      ' · ' + Math.round(dist) + ' m · steer with ← → ↑ ↓ or mouse'
    : 'All rings threaded — line up on the lit runway and land gently';
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(text).width + 56;
  panel(ctx, W / 2 - w / 2, y, w, 44, 22);
  label(ctx, '◎ ' + text, W / 2, y + 29, 19, INK, 'center');
  if (bearing != null) {
    let rel = ((bearing - headingDeg(game.plane) + 540) % 360) - 180;
    if (Math.abs(rel) > 24) {
      const ax = W / 2 + Math.sign(rel) * Math.min(W * 0.34, Math.abs(rel) * 4.2);
      ctx.save();
      ctx.translate(ax, H * 0.42); ctx.rotate(Math.sign(rel) * Math.PI / 2);
      ctx.fillStyle = GOLD;
      ctx.shadowColor = GOLD; ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -26); ctx.lineTo(17, 12); ctx.lineTo(0, 3); ctx.lineTo(-17, 12);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}

function drawPopups(ctx, W, H, game) {
  for (const p of game.popups) {
    const a = Math.max(0, 1 - p.age / 1.6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = 'bold ' + p.size + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(43,22,8,0.85)'; ctx.shadowBlur = 8;
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, W / 2 + p.dx, H * 0.34 - p.age * 56 + p.dy);
    ctx.restore();
  }
}

function drawAtlas(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(43,18,8,0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(1120, W - 56), h = Math.min(700, H - 48);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 24);
  ctx.fillStyle = CORAL;
  ctx.beginPath(); ctx.roundRect(x, y, w, 64, [24, 24, 0, 0]); ctx.fill();
  label(ctx, '✉  EMBERWING ROUTE ATLAS', x + 30, y + 42, 30, '#fff3d6');
  const save = game.save;
  label(ctx, '★ ' + save.stars + '/36   ✉ stamps ' + save.stamps.length + '/36   🏆 ' +
    save.achievements.length + '/24   score ' + save.totalScore.toLocaleString('en-US'),
    x + w - 30, y + 42, 19, '#ffe9c9', 'right');
  const cols = 3, cw = (w - 60) / cols, ch = 104;
  ROUTES.forEach((route, i) => {
    const cx = x + 24 + (i % cols) * cw, cy = y + 82 + Math.floor(i / cols) * (ch + 8);
    const region = REGIONS[route.region];
    const cleared = save.cleared[i];
    ctx.beginPath(); ctx.roundRect(cx, cy, cw - 12, ch, 14);
    ctx.fillStyle = i === game.routeIdx ? '#ffe3ae' : '#fff8e8'; ctx.fill();
    ctx.strokeStyle = i === game.routeIdx ? CORAL : 'rgba(122,90,58,0.45)';
    ctx.lineWidth = i === game.routeIdx ? 3 : 1.6; ctx.stroke();
    ctx.fillStyle = region.skyMid;
    ctx.beginPath(); ctx.roundRect(cx, cy, cw - 12, 30, [14, 14, 0, 0]); ctx.fill();
    label(ctx, (i + 1) + '. ' + route.name, cx + 14, cy + 21, 17, '#fff3d6');
    label(ctx, '★'.repeat(cleared ? cleared.stars : 0) + '☆'.repeat(3 - (cleared ? cleared.stars : 0)),
      cx + cw - 26, cy + 21, 17, GOLD, 'right');
    label(ctx, region.name + ' · ' + route.rings + ' rings · par ' + fmtTime(route.par),
      cx + 14, cy + 54, 15, INK, 'left', 'normal');
    label(ctx, WEATHER[route.weather].name + ' · ' + CARGO[route.cargo],
      cx + 14, cy + 76, 14, '#7a5a3a', 'left', 'normal');
    const stamps = [0, 1, 2].filter(k => save.stamps.includes(i * 3 + k)).length;
    label(ctx, '✉ ' + stamps + '/3   reward ' + route.reward +
      (cleared ? '   best ' + cleared.best.toLocaleString('en-US') : ''),
      cx + 14, cy + 96, 14, TEAL);
  });
  const daily = dailyRoute();
  label(ctx, '☀ Daily challenge: ' + ROUTES[daily.route].name + ' · ' +
    WEATHER[daily.weather].name + ' · carrying ' + CARGO[daily.cargo] +
    ' — D: fly it · 1–9,0,-,= routes · Q/E aircraft · M close',
    x + 30, y + h - 52, 18, CORAL);
  label(ctx, 'Aircraft: ' + AIRCRAFT.map((a, i) =>
    (i === game.aircraftIdx ? '▸' : '') + a.name +
    (save.clearedCount >= a.unlock ? '' : ' (' + a.unlock + ')')).join(' · '),
    x + 30, y + h - 24, 14, '#5a3a22', 'left', 'normal');
}

function drawResults(ctx, W, H, game) {
  ctx.fillStyle = 'rgba(43,18,8,0.45)';
  ctx.fillRect(0, 0, W, H);
  const w = 560, h = 430, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 24);
  const r = game.results;
  ctx.fillStyle = CORAL;
  ctx.beginPath(); ctx.roundRect(x, y, w, 66, [24, 24, 0, 0]); ctx.fill();
  label(ctx, '✉ DELIVERY COMPLETE', W / 2, y + 44, 29, '#fff3d6', 'center');
  label(ctx, '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), W / 2, y + 122, 54, GOLD, 'center');
  const rows = [
    ['Route', game.world.route.name],
    ['Rings threaded', r.rings + ' / ' + game.world.route.rings +
      '  (' + r.centres + ' dead centre)'],
    ['Stamps collected', r.stamps + ' / 3'],
    ['Time', fmtTime(game.elapsed) + '  (par ' + fmtTime(game.world.route.par) + ')'],
    ['Landing', r.landing],
    ['Route reward', '+' + game.world.route.reward],
    ['Final score', game.score.toLocaleString('en-US')],
  ];
  rows.forEach((row, i) => {
    label(ctx, row[0], x + 44, y + 168 + i * 32, 18, '#7a5a3a', 'left', 'normal');
    label(ctx, row[1], x + w - 44, y + 168 + i * 32, 18, INK, 'right');
  });
  label(ctx, 'Enter: next route    M: atlas    R: fly it again',
    W / 2, y + h - 26, 17, TEAL, 'center');
}
