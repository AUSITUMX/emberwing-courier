'use strict';
/* Emberwing Courier — the mail plane itself, drawn large in chase view so the
   aircraft reads at thumbnail size: striped wings, lit cockpit, spinning prop,
   mail sacks, a fluttering scarf and a cream contrail. */

function drawPlaneShadow(ctx, W, H, view, plane, region) {
  const ground = Math.max(terrainHeight(region, plane.x, plane.z), waterLevel(region));
  const p = project(view, W, H, plane.x, ground + 1, plane.z);
  if (!p) return;
  const alt = Math.max(0, plane.y - ground);
  const w = Math.max(14, p.s * 26 * Math.max(0.35, 1 - alt / 700));
  ctx.fillStyle = 'rgba(43,22,8,' + Math.max(0.08, 0.34 - alt / 1600) + ')';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.24, plane.roll * 0.4, 0, 7);
  ctx.fill();
}

function drawPlane(ctx, W, H, plane, aircraft, t, mode) {
  const scale = mode === 'cockpit' ? 1.9 : 1.02;
  const cx = W / 2 + plane.roll * W * 0.035;
  const cy = H * (mode === 'cockpit' ? 0.88 : 0.70) + plane.pitch * H * 0.10
    + Math.sin(t * 7) * 1.6;
  const u = Math.min(W, H) / 800 * scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.92);
  ctx.scale(u, u);

  for (let i = 0; i < 16; i++) {
    const f = i / 16;
    ctx.fillStyle = 'rgba(255,243,214,' + (0.34 * (1 - f)) + ')';
    ctx.beginPath();
    ctx.ellipse(-150 - f * 190 + Math.sin(t * 3 + i) * 4, 26 + f * 46,
      26 + f * 66, 7 + f * 15, 0.22, 0, 7);
    ctx.ellipse(150 + f * 190 - Math.sin(t * 3 + i) * 4, 26 + f * 46,
      26 + f * 66, 7 + f * 15, -0.22, 0, 7);
    ctx.fill();
  }

  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 18, -6);
    ctx.quadraticCurveTo(side * 150, -34, side * 238, -20);
    ctx.quadraticCurveTo(side * 252, -8, side * 238, 6);
    ctx.quadraticCurveTo(side * 140, 20, side * 22, 22);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -36, 0, 24);
    g.addColorStop(0, shade(aircraft.paint, 1.22));
    g.addColorStop(1, shade(aircraft.paint, 0.78));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(43,22,8,0.65)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = aircraft.trim;
    for (let i = 0; i < 4; i++)
      ctx.fillRect(side > 0 ? 60 + i * 48 : -108 - i * 48, -40, 24, 66);
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(side > 0 ? 18 : -252, -38, 234, 12);
    ctx.restore();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(side * 196, -4, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(43,22,8,0.6)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = aircraft.trim === '#ffd166' ? '#7a2e5e' : aircraft.trim;
    ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('✉', side * 196, 3);
    ctx.fillStyle = side < 0 ? '#ff5a4e' : '#5ee08a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(side * 244, -8, 6, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  };
  wing(-1); wing(1);

  ctx.beginPath();
  ctx.moveTo(-58, 58); ctx.quadraticCurveTo(0, 40, 58, 58);
  ctx.quadraticCurveTo(50, 76, 0, 70); ctx.quadraticCurveTo(-50, 76, -58, 58);
  ctx.closePath();
  ctx.fillStyle = shade(aircraft.paint, 0.92); ctx.fill();
  ctx.strokeStyle = 'rgba(43,22,8,0.6)'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = aircraft.trim;
  ctx.fillRect(-58, 56, 116, 7);

  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, shade(aircraft.paint, 0.72));
  body.addColorStop(0.42, shade(aircraft.paint, 1.28));
  body.addColorStop(1, shade(aircraft.paint, 0.8));
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(30, -96, 34, -40);
  ctx.quadraticCurveTo(36, 26, 20, 66);
  ctx.quadraticCurveTo(8, 84, 0, 84);
  ctx.quadraticCurveTo(-8, 84, -20, 66);
  ctx.quadraticCurveTo(-36, 26, -34, -40);
  ctx.quadraticCurveTo(-30, -96, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(43,22,8,0.7)'; ctx.lineWidth = 3; ctx.stroke();

  ctx.fillStyle = aircraft.trim;
  ctx.beginPath();
  ctx.moveTo(-33, 30); ctx.quadraticCurveTo(0, 44, 33, 30);
  ctx.lineTo(29, 48); ctx.quadraticCurveTo(0, 60, -29, 48);
  ctx.closePath(); ctx.fill();

  const canopy = ctx.createLinearGradient(-20, -86, 20, -20);
  canopy.addColorStop(0, '#ffe9a3'); canopy.addColorStop(0.45, '#ffb35c');
  canopy.addColorStop(1, '#7a3a5e');
  ctx.beginPath();
  ctx.moveTo(0, -92);
  ctx.quadraticCurveTo(21, -78, 22, -44);
  ctx.quadraticCurveTo(20, -16, 0, -12);
  ctx.quadraticCurveTo(-20, -16, -22, -44);
  ctx.quadraticCurveTo(-21, -78, 0, -92);
  ctx.closePath();
  ctx.fillStyle = canopy; ctx.fill();
  ctx.strokeStyle = 'rgba(43,22,8,0.75)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-11, -80); ctx.quadraticCurveTo(-15, -48, -9, -24); ctx.stroke();
  ctx.fillStyle = '#5a3428';
  ctx.beginPath(); ctx.arc(0, -52, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#e2603f';
  ctx.beginPath(); ctx.arc(0, -58, 11, Math.PI, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(-26 - Math.sin(t * 9) * 7, -44, -44 - Math.sin(t * 7) * 9, -24 + Math.cos(t * 8) * 6);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 44); ctx.lineTo(0, 96); ctx.lineTo(-30, 96);
  ctx.quadraticCurveTo(-16, 66, 0, 44);
  ctx.closePath();
  ctx.fillStyle = shade(aircraft.paint, 1.05); ctx.fill();
  ctx.strokeStyle = 'rgba(43,22,8,0.6)'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = aircraft.trim;
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('E', -11, 88);

  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 24, 34); ctx.lineTo(side * 52, 66); ctx.stroke();
    ctx.fillStyle = '#2b1a10';
    ctx.beginPath(); ctx.ellipse(side * 56, 72, 13, 17, side * 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9c9';
    ctx.beginPath(); ctx.arc(side * 56, 72, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a35';
    ctx.beginPath();
    ctx.moveTo(side * 30, 8); ctx.quadraticCurveTo(side * 58, 2, side * 60, 26);
    ctx.quadraticCurveTo(side * 44, 40, side * 30, 32);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(43,22,8,0.6)'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('✉', side * 45, 25);
  }

  const spin = t * (26 + plane.throttle * 30);
  ctx.save();
  ctx.translate(0, -116);
  ctx.fillStyle = 'rgba(255,243,214,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 86, 15, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(90,52,40,0.85)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const a = spin + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -80, Math.sin(a) * 11);
    ctx.lineTo(Math.cos(a) * 80, Math.sin(a) * -11);
    ctx.stroke();
  }
  ctx.fillStyle = aircraft.trim;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 10, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(43,22,8,0.7)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();

  if (plane.boosting) {
    const flame = ctx.createLinearGradient(0, 70, 0, 190);
    flame.addColorStop(0, 'rgba(255,233,163,0.95)');
    flame.addColorStop(0.5, 'rgba(255,140,90,0.75)');
    flame.addColorStop(1, 'rgba(255,90,78,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, 72); ctx.quadraticCurveTo(0, 196 + Math.sin(t * 31) * 18, 13, 72);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
