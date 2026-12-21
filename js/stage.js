'use strict';
// ============================================================
//  STAGE ART  (cached layers at screen resolution + live fire/fog)
// ============================================================
const LAYERS = {};
const MOUNT_W = W + (STAGE_W - W) * 0.3, WALL_W = W + (STAGE_W - W) * 0.65;
const TORCHES = [];
function makeLayer(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * RES); c.height = Math.ceil(h * RES);
  const b = c.getContext('2d'); b.scale(RES, RES);
  paint(b, w, h); c.lw = w; c.lh = h;
  return c;
}
function buildLayers() {
  LAYERS.sky = makeLayer(W, H, paintSky);
  LAYERS.mount = makeLayer(MOUNT_W, H, paintMountains);
  LAYERS.wall = makeLayer(WALL_W, H, paintWall);
  LAYERS.stone = makeLayer(W, H, paintStone);
  LAYERS.title = makeLayer(W, H, paintTitle);
  LAYERS.flame = makeLayer(64, 64, (b) => {
    const g = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.25, 'rgba(255,170,50,0.9)'); g.addColorStop(0.6, 'rgba(220,50,10,0.45)'); g.addColorStop(1, 'rgba(120,0,0,0)');
    b.fillStyle = g; b.fillRect(0, 0, 64, 64);
  });
}
function paintSky(b, w, h) {
  SEED = 11;
  let g = b.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#07030a'); g.addColorStop(0.3, '#1d0a17'); g.addColorStop(0.55, '#4a1410'); g.addColorStop(0.72, '#7a2a10'); g.addColorStop(1, '#1a0a06');
  b.fillStyle = g; b.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { b.fillStyle = `rgba(255,235,215,${sr(0.15, 0.8)})`; const s = sr(0.8, 2); b.fillRect(sr(0, w), sr(0, h * 0.38), s, s); }
  const mx = w * 0.72, my = 140;
  g = b.createRadialGradient(mx, my, 40, mx, my, 300); g.addColorStop(0, 'rgba(255,140,70,0.35)'); g.addColorStop(1, 'rgba(255,80,30,0)');
  b.fillStyle = g; b.fillRect(0, 0, w, h);
  g = b.createRadialGradient(mx - 18, my - 18, 5, mx, my, 66); g.addColorStop(0, '#fff6e0'); g.addColorStop(0.7, '#f2c08a'); g.addColorStop(1, '#d9824a');
  b.fillStyle = g; b.beginPath(); b.arc(mx, my, 64, 0, 7); b.fill();
  for (let i = 0; i < 9; i++) { b.fillStyle = 'rgba(150,70,30,0.18)'; b.beginPath(); b.arc(mx + sr(-40, 40), my + sr(-40, 40), sr(4, 12), 0, 7); b.fill(); }
  for (let i = 0; i < 10; i++) {
    const cx = sr(-100, w + 100), cy = sr(110, 300), rx = sr(160, 340), ry = sr(9, 20);
    b.fillStyle = 'rgba(255,90,40,0.12)'; b.beginPath(); b.ellipse(cx, cy + 5, rx, ry, 0, 0, 7); b.fill();
    b.fillStyle = 'rgba(18,6,10,0.75)'; b.beginPath(); b.ellipse(cx, cy, rx, ry, 0, 0, 7); b.fill();
  }
}
function paintMountains(b, w, h) {
  SEED = 23;
  const range = (base, amp, color, step) => {
    b.beginPath(); b.moveTo(0, h);
    for (let x = 0, up = true; x <= w + step; x += step * sr(0.6, 1.4), up = !up) b.lineTo(x, base - (up ? sr(amp * 0.5, amp) : sr(0, amp * 0.3)));
    b.lineTo(w, h); b.closePath(); b.fillStyle = color; b.fill();
  };
  range(380, 170, '#2a1222', 70);
  range(420, 120, '#1a0c16', 55);
  // pagoda on a hill
  const px = w * 0.42; let y = 336;
  b.fillStyle = '#12080f';
  b.fillRect(px - 40, y, 80, 80);
  for (let i = 0; i < 5; i++) {
    const rw = 130 - i * 22;
    b.beginPath(); b.moveTo(px - rw / 2 - 14, y + 4); b.quadraticCurveTo(px - rw / 2, y - 2, px - rw / 2 + 6, y - 14);
    b.lineTo(px + rw / 2 - 6, y - 14); b.quadraticCurveTo(px + rw / 2, y - 2, px + rw / 2 + 14, y + 4); b.closePath(); b.fill();
    b.fillRect(px - rw / 2 + 16, y - 40, rw - 32, 28);
    b.fillStyle = 'rgba(255,150,60,0.5)'; for (let k = 0; k < 3; k++) b.fillRect(px - 18 + k * 14, y - 32, 5, 9); b.fillStyle = '#12080f';
    y -= 38;
  }
  b.fillRect(px - 2, y - 30, 4, 34);
  range(470, 70, '#100710', 45);
  const g = b.createLinearGradient(0, 340, 0, 480); g.addColorStop(0, 'rgba(140,40,25,0)'); g.addColorStop(1, 'rgba(140,40,25,0.4)');
  b.fillStyle = g; b.fillRect(0, 340, w, 140);
}
function paintWall(b, w, h) {
  SEED = 37;
  const top = 262, bot = FLOOR_Y;
  TORCHES.length = 0;
  // roof eave
  b.fillStyle = '#140807'; b.fillRect(0, top - 40, w, 40);
  b.fillStyle = '#0c0405'; for (let x = 0; x < w; x += 24) { b.beginPath(); b.arc(x + 12, top - 40, 12, Math.PI, 0); b.fill(); }
  b.fillStyle = 'rgba(255,120,60,0.25)'; b.fillRect(0, top - 2, w, 2);
  // stone blocks
  for (let y = top, row = 0; y < bot; y += 34, row++) {
    for (let x = -(row % 2) * 44; x < w; ) {
      const bw = 88 + sr(-14, 14), s = sr(30, 50) | 0;
      b.fillStyle = `rgb(${s + 16},${s + 5},${s})`; b.fillRect(x + 1, y + 1, bw - 2, 32);
      b.fillStyle = 'rgba(255,255,255,0.05)'; b.fillRect(x + 1, y + 1, bw - 2, 3);
      b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(x + 1, y + 29, bw - 2, 4);
      if (srnd() < 0.15) { b.strokeStyle = 'rgba(0,0,0,0.4)'; b.lineWidth = 1; b.beginPath(); b.moveTo(x + sr(10, 60), y + 4); b.lineTo(x + sr(10, 70), y + 28); b.stroke(); }
      x += bw;
    }
  }
  let g = b.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.1)'); g.addColorStop(1, 'rgba(90,25,10,0.25)');
  b.fillStyle = g; b.fillRect(0, top, w, bot - top);
  // gate in the middle
  const gx = w / 2, gw = 230, gt = 330;
  b.fillStyle = '#26140e'; b.beginPath(); b.moveTo(gx - gw / 2 - 26, bot); b.lineTo(gx - gw / 2 - 26, gt); b.arc(gx, gt, gw / 2 + 26, Math.PI, 0); b.lineTo(gx + gw / 2 + 26, bot); b.fill();
  g = b.createLinearGradient(0, gt - gw / 2, 0, bot); g.addColorStop(0, '#050203'); g.addColorStop(1, '#2a0c06');
  b.fillStyle = g; b.beginPath(); b.moveTo(gx - gw / 2, bot); b.lineTo(gx - gw / 2, gt); b.arc(gx, gt, gw / 2, Math.PI, 0); b.lineTo(gx + gw / 2, bot); b.fill();
  g = b.createRadialGradient(gx, bot, 10, gx, bot, 200); g.addColorStop(0, 'rgba(255,110,30,0.45)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  b.fillStyle = g; b.fillRect(gx - gw / 2, gt - gw / 2, gw, bot - gt + gw / 2);
  // emblem over the gate
  b.strokeStyle = '#b8860b'; b.lineWidth = 6; b.beginPath(); b.arc(gx, gt - gw / 2 - 2, 34, 0, 7); b.stroke();
  b.fillStyle = '#3a0a06'; b.beginPath(); b.arc(gx, gt - gw / 2 - 2, 31, 0, 7); b.fill();
  b.fillStyle = '#e0b040'; b.font = '30px Impact, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('NTP', gx, gt - gw / 2);
  // pillars, banners, torches
  const pillars = [];
  for (let x = 110; x < w; x += 290) if (Math.abs(x - gx) > gw / 2 + 90) pillars.push(x);
  for (let i = 0; i < pillars.length - 1; i++) {
    const mx = (pillars[i] + pillars[i + 1]) / 2;
    if (Math.abs(mx - gx) < gw / 2 + 80) continue;
    const bx = mx - 46, bt = top + 14, bb = 470;
    g = b.createLinearGradient(bx, 0, bx + 92, 0); g.addColorStop(0, '#4a0606'); g.addColorStop(0.5, '#a3140f'); g.addColorStop(1, '#4a0606');
    b.fillStyle = g; b.beginPath(); b.moveTo(bx, bt); b.lineTo(bx + 92, bt); b.lineTo(bx + 92, bb); b.lineTo(bx + 46, bb - 26); b.lineTo(bx, bb); b.closePath(); b.fill();
    b.strokeStyle = '#c9a227'; b.lineWidth = 3; b.stroke();
    b.fillStyle = '#1a0303'; b.fillRect(bx - 6, bt - 6, 104, 10);
    b.strokeStyle = '#e0b040'; b.lineWidth = 3; b.beginPath(); b.arc(mx, 360, 26, 0, 7); b.stroke();
    b.fillStyle = '#e0b040'; b.font = '22px Impact, sans-serif'; b.fillText('NTP', mx, 361);
    b.fillRect(mx - 30, 410, 60, 3);
  }
  for (const px of pillars) {
    g = b.createLinearGradient(px - 38, 0, px + 38, 0); g.addColorStop(0, '#1c0f0b'); g.addColorStop(0.35, '#5a3d30'); g.addColorStop(0.6, '#3e2a21'); g.addColorStop(1, '#140a07');
    b.fillStyle = g; b.fillRect(px - 34, top - 50, 68, bot - top + 50);
    b.fillStyle = '#2a1812'; b.fillRect(px - 44, top - 56, 88, 22); b.fillRect(px - 44, bot - 26, 88, 26);
    b.fillStyle = 'rgba(255,170,110,0.18)'; b.fillRect(px - 44, top - 56, 88, 3); b.fillRect(px - 44, bot - 26, 88, 3);
    b.strokeStyle = 'rgba(0,0,0,0.35)'; b.lineWidth = 2; for (const yy of [330, 470]) { b.beginPath(); b.moveTo(px - 34, yy); b.lineTo(px + 34, yy); b.stroke(); }
    // torch bracket
    const ty = 372;
    b.fillStyle = '#111'; b.fillRect(px - 4, ty, 8, 26);
    b.beginPath(); b.moveTo(px - 16, ty - 4); b.lineTo(px + 16, ty - 4); b.lineTo(px + 8, ty + 8); b.lineTo(px - 8, ty + 8); b.closePath(); b.fill();
    TORCHES.push([px, ty - 4]);
  }
  b.fillStyle = '#3a2620'; b.fillRect(0, bot - 10, w, 12);
  b.fillStyle = 'rgba(255,160,100,0.15)'; b.fillRect(0, bot - 10, w, 2);
}
function paintStone(b, w, h) {
  SEED = 51;
  b.fillStyle = '#120807'; b.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += 40, row++) {
    for (let x = -(row % 2) * 50; x < w; ) {
      const bw = 100 + sr(-16, 16), s = sr(20, 38) | 0;
      b.fillStyle = `rgb(${s + 14},${s + 4},${s})`; b.fillRect(x + 2, y + 2, bw - 4, 36);
      b.fillStyle = 'rgba(255,255,255,0.04)'; b.fillRect(x + 2, y + 2, bw - 4, 3);
      x += bw;
    }
  }
  let g = b.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, 800); g.addColorStop(0, 'rgba(120,20,10,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.85)');
  b.fillStyle = g; b.fillRect(0, 0, w, h);
  g = b.createLinearGradient(0, h - 200, 0, h); g.addColorStop(0, 'rgba(255,60,10,0)'); g.addColorStop(1, 'rgba(255,60,10,0.3)');
  b.fillStyle = g; b.fillRect(0, h - 200, w, 200);
}
function paintTitle(b, w, h) {
  let g = b.createRadialGradient(w / 2, 300, 0, w / 2, 300, 820);
  g.addColorStop(0, '#6a1010'); g.addColorStop(0.4, '#260507'); g.addColorStop(1, '#040102');
  b.fillStyle = g; b.fillRect(0, 0, w, h);
  b.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 28; i++) {
    const a0 = i / 28 * Math.PI * 2, a1 = a0 + 0.07;
    b.fillStyle = 'rgba(255,90,30,0.045)';
    b.beginPath(); b.moveTo(w / 2, 300); b.lineTo(w / 2 + Math.cos(a0) * 1200, 300 + Math.sin(a0) * 1200); b.lineTo(w / 2 + Math.cos(a1) * 1200, 300 + Math.sin(a1) * 1200); b.closePath(); b.fill();
  }
  b.globalCompositeOperation = 'source-over';
  // emblem ring
  const cx = w / 2, cy = 300;
  g = b.createLinearGradient(cx - 240, cy - 240, cx + 240, cy + 240); g.addColorStop(0, '#ffe58a'); g.addColorStop(0.5, '#8a5a08'); g.addColorStop(1, '#ffd24a');
  b.strokeStyle = g; b.lineWidth = 16; b.beginPath(); b.arc(cx, cy, 236, 0, 7); b.stroke();
  b.lineWidth = 3; b.beginPath(); b.arc(cx, cy, 214, 0, 7); b.stroke();
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; b.beginPath(); b.moveTo(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218); b.lineTo(cx + Math.cos(a) * 228, cy + Math.sin(a) * 228); b.stroke(); }
  g = b.createRadialGradient(cx, cy, 20, cx, cy, 212); g.addColorStop(0, 'rgba(90,10,5,0.6)'); g.addColorStop(1, 'rgba(20,0,0,0.85)');
  b.fillStyle = g; b.beginPath(); b.arc(cx, cy, 212, 0, 7); b.fill();
  g = b.createLinearGradient(0, h - 260, 0, h); g.addColorStop(0, 'rgba(255,70,10,0)'); g.addColorStop(1, 'rgba(255,90,20,0.55)');
  b.fillStyle = g; b.fillRect(0, h - 260, w, 260);
}

// ---------- live parts ----------
function drawFlameAt(x, y, s, t, sd) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  let g = ctx.createRadialGradient(x, y, 0, x, y, 150 * s);
  g.addColorStop(0, `rgba(255,130,40,${0.28 + Math.sin(t * 0.37 + sd) * 0.05})`); g.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 150 * s, 0, 7); ctx.fill();
  const cols = ['rgba(255,70,15,0.85)', 'rgba(255,165,40,0.85)', 'rgba(255,245,190,0.95)'];
  for (let i = 0; i < 3; i++) {
    const fl = 1 + Math.sin(t * 0.33 + i * 2.1 + sd) * 0.15 + Math.sin(t * 0.71 + sd * 3) * 0.08;
    const hh = (38 - i * 10) * s * fl, ww = (13 - i * 3.5) * s, sway = Math.sin(t * 0.21 + sd + i) * 4 * s;
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.moveTo(x + sway, y - hh);
    ctx.quadraticCurveTo(x + ww * 1.2, y - hh * 0.35, x, y + 2 * s);
    ctx.quadraticCurveTo(x - ww * 1.2, y - hh * 0.35, x + sway, y - hh); ctx.fill();
  }
  ctx.restore();
}
function wallOffset() { return -(G.cam - W / 2) * 0.65; }
function drawStage() {
  ctx.fillStyle = '#000'; ctx.fillRect(-40, -40, W + 80, H + 80);
  ctx.drawImage(LAYERS.sky, 0, 0, W, H);
  ctx.drawImage(LAYERS.mount, -(G.cam - W / 2) * 0.3, 0, LAYERS.mount.lw, H);
  const wo = wallOffset();
  ctx.drawImage(LAYERS.wall, wo, 0, LAYERS.wall.lw, H);
  drawFloor();
  for (let i = 0; i < TORCHES.length; i++) {
    const [tx, ty] = TORCHES[i], x = tx + wo;
    if (x > -150 && x < W + 150) drawFlameAt(x, ty, 1, G.frame, i * 1.7);
  }
}
function drawFloor() {
  const top = FLOOR_Y, cam = G.cam;
  let g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#3e2b22'); g.addColorStop(0.4, '#2c1d16'); g.addColorStop(1, '#120b08');
  ctx.fillStyle = g; ctx.fillRect(-40, top, W + 80, H - top + 40);
  ctx.lineWidth = 2;
  let y = top, step = 7;
  while (y < H) { y += step; step *= 1.3; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.moveTo(-40, y); ctx.lineTo(W + 40, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,170,120,0.05)'; ctx.beginPath(); ctx.moveTo(-40, y + 2); ctx.lineTo(W + 40, y + 2); ctx.stroke(); }
  for (let xw = 0; xw <= STAGE_W; xw += 120) {
    const x0 = W / 2 + (xw - cam) * 0.62, x1 = W / 2 + (xw - cam) * 1.6;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x1, H); ctx.stroke();
  }
  const wo = wallOffset();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [tx] of TORCHES) {
    const x = tx + wo; if (x < -300 || x > W + 300) continue;
    const rg = ctx.createRadialGradient(x, top + 40, 0, x, top + 40, 190);
    rg.addColorStop(0, 'rgba(255,130,50,0.16)'); rg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = rg; ctx.fillRect(x - 200, top, 400, H - top);
  }
  ctx.restore();
  g = ctx.createLinearGradient(0, top, 0, top + 40); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(-40, top, W + 80, 40);
}
// floor emblem + blood stains (world space)
function drawFloorWorld() {
  ctx.save(); ctx.translate(STAGE_W / 2, 668); ctx.scale(1, 0.17);
  ctx.strokeStyle = 'rgba(150,25,15,0.45)'; ctx.lineWidth = 20; ctx.beginPath(); ctx.arc(0, 0, 340, 0, 7); ctx.stroke();
  ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 300, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(150,25,15,0.35)'; ctx.font = '170px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('NTP', 0, 0);
  ctx.restore();
  for (const d of G.decals) {
    ctx.fillStyle = `rgba(110,0,0,${d.a * 0.85})`;
    ctx.beginPath(); ctx.ellipse(d.x, GROUND + 4 + d.dy, d.r, d.r * 0.3, 0, 0, 7); ctx.fill();
  }
}
// embers + fog in front of everything (screen space)
const EMBERS = [];
function updateEmbers(rate = 0.35) {
  if (Math.random() < rate) EMBERS.push({ x: rnd(0, W), y: H + 5, vx: rnd(-0.5, 0.5), vy: rnd(-2.2, -0.7), life: rnd(140, 300) | 0, s: rnd(1, 2.8), ph: rnd(0, 6) });
  for (const e of EMBERS) { e.life--; e.x += e.vx + Math.sin((e.life + e.ph * 30) * 0.05) * 0.4; e.y += e.vy; }
  for (let i = EMBERS.length - 1; i >= 0; i--) if (EMBERS[i].life <= 0 || EMBERS[i].y < -10) EMBERS.splice(i, 1);
}
function drawEmbers() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const e of EMBERS) { ctx.globalAlpha = Math.min(1, e.life / 60) * 0.9; ctx.drawImage(LAYERS.flame, e.x - e.s * 3, e.y - e.s * 3, e.s * 6, e.s * 6); }
  ctx.restore();
}
function drawFog() {
  const a = 0.18 + Math.sin(G.frame * 0.01) * 0.05;
  const g = ctx.createLinearGradient(0, H - 130, 0, H);
  g.addColorStop(0, 'rgba(60,20,15,0)'); g.addColorStop(1, `rgba(60,20,15,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, H - 130, W, 130);
  const v = ctx.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 820);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
// rising fire (title / VS screens)
const FIRE = [];
function updateFire(n) {
  for (let i = 0; i < n; i++) FIRE.push({ x: rnd(-40, W + 40), y: H + 30, vx: rnd(-0.6, 0.6), vy: rnd(-5, -2), life: rnd(30, 70) | 0, max: 70, s: rnd(30, 80) });
  for (const f of FIRE) { f.life--; f.x += f.vx; f.y += f.vy; f.s *= 0.985; }
  for (let i = FIRE.length - 1; i >= 0; i--) if (FIRE[i].life <= 0) FIRE.splice(i, 1);
}
function drawFire() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const f of FIRE) { ctx.globalAlpha = Math.min(1, f.life / 40) * 0.5; ctx.drawImage(LAYERS.flame, f.x - f.s / 2, f.y - f.s / 2, f.s, f.s); }
  ctx.restore();
}
