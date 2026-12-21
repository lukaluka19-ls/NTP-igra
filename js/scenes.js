'use strict';
// ============================================================
//  TITLE  (static: only "NTP FIGHTING CHAMPIONSHIP" + the PLAY button)
// ============================================================
const TB = { play: { x: W / 2 - 130, y: 590, w: 260, h: 70 } };
// drawn once into a cached image (redrawn only on resize), so it costs nothing per frame
const TITLE = { img: null, res: 0 };
function paintTitleImage() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * RES); c.height = Math.round(H * RES);
  const prev = ctx; ctx = c.getContext('2d'); ctx.scale(RES, RES);
  ctx.drawImage(LAYERS.title, 0, 0, W, H);
  ctx.save(); ctx.shadowColor = '#ff3a00'; ctx.shadowBlur = 45;
  mkText('NTP', W / 2, 262, 200, 'gold');
  ctx.restore();
  mkText('FIGHTING CHAMPIONSHIP', W / 2, 395, 70, 'red');
  ctx = prev;
  return c;
}
function toTitle() { G.scene = 'title'; G.fighters = []; if (G.audioOn) Music.start('title'); }
function titleStep() {
  G.frame++;
  if (helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  if (pressed.Enter || pressed.Space || clicked(TB.play)) { sfx('gong'); toSelect(); return; }
  // no buttons besides PLAY: P = help, M = music on/off, V = voice on/off
  if (pressed.KeyP) openHelp();
  if (pressed.KeyM) toggleMusic();
  if (pressed.KeyV) { settings.voice = !settings.voice; saveSettings(); }
}
function renderTitle() {
  if (!TITLE.img || TITLE.res !== RES) { TITLE.img = paintTitleImage(); TITLE.res = RES; }
  ctx.drawImage(TITLE.img, 0, 0, W, H);
  drawButton(TB.play, 'PLAY', 52, true);
}

// ============================================================
//  SELECT YOUR FIGHTER  (Mortal Kombat 3 style grid)
// ============================================================
const SEL = { cur: 0, p1: -1, cpu: -1, cpuCur: 0, phase: 'p1', t: 0, left: null, right: null, cache: {} };
const TW = 112, TH = 132, TG = 14, PER_ROW = 4;
const SB = { back: { x: 24, y: 20, w: 130, h: 46 } };
function tileRect(i) {
  const n = CHARS.length, row = Math.floor(i / PER_ROW), inRow = Math.min(PER_ROW, n - row * PER_ROW), col = i % PER_ROW;
  const rw = inRow * TW + (inRow - 1) * TG;
  return { x: W / 2 - rw / 2 + col * (TW + TG), y: 140 + row * (TH + TG), w: TW, h: TH };
}
function previewOf(c, side) {
  const k = c.key + side;
  if (!SEL.cache[k]) {
    const f = new Fighter(c, side === 'L' ? 0 : 1, false);
    f.scale = 1.45; f.y = f.floorY = 640; f.x = side === 'L' ? 205 : W - 205; f.facing = side === 'L' ? 1 : -1;
    SEL.cache[k] = f;
  }
  return SEL.cache[k];
}
function toSelect() {
  G.scene = 'select'; G.fighters = []; G.projectiles = [];
  SEL.phase = 'p1'; SEL.p1 = -1; SEL.cpu = -1; SEL.t = 0;
  if (!playable(CHARS[SEL.cur])) SEL.cur = Math.max(0, CHARS.findIndex(playable));
  if (G.audioOn) Music.start('title');
  if (window.speechSynthesis) speechSynthesis.cancel();
  voice('choose', 'Choose your fighter');
}
function lockP1() {
  const c = CHARS[SEL.cur];
  if (!playable(c)) { sfx('nope'); return; }
  SEL.p1 = SEL.cur; SEL.phase = 'cpu'; SEL.t = 0; sfx('lock');
  voice(c.key, c.name, 0.85, 0.3);
}
function selectStep() {
  G.frame++; SEL.t++;
  if (helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  if (pressed.KeyP) openHelp();
  if (pressed.Escape || clicked(SB.back)) {
    if (SEL.phase !== 'p1') { SEL.phase = 'p1'; SEL.p1 = -1; SEL.cpu = -1; sfx('tick'); } else toTitle();
    return;
  }
  const n = CHARS.length, pr = a => a.some(k => pressed[k]);
  if (SEL.phase === 'p1') {
    const move = d => { SEL.cur = clamp(SEL.cur + d, 0, n - 1); sfx('tick'); };
    if (pr(KEYMAP.left)) move(-1);
    if (pr(KEYMAP.right)) move(1);
    if (pr(KEYMAP.up) && SEL.cur - PER_ROW >= 0) move(-PER_ROW);
    if (pr(KEYMAP.down) && SEL.cur + PER_ROW < n) move(PER_ROW);
    if (mouse.moved) for (let i = 0; i < n; i++) if (hitBox(tileRect(i)) && SEL.cur !== i) { SEL.cur = i; sfx('tick'); }
    mouse.moved = false;
    for (let i = 0; i < n; i++) if (clicked(tileRect(i))) { SEL.cur = i; lockP1(); }
    if (pressed.Enter || pressed.Space || pressed.KeyJ) lockP1();
  } else if (SEL.phase === 'cpu') {
    const opts = CHARS.map((c, i) => i).filter(i => playable(CHARS[i]));
    if (SEL.t % 5 === 0) { SEL.cpuCur = opts[(Math.random() * opts.length) | 0]; sfx('tick'); }
    if (SEL.t >= 55) {
      const others = opts.filter(i => i !== SEL.p1);
      const pool = others.length ? others : opts;
      SEL.cpu = SEL.cpuCur = pool[(Math.random() * pool.length) | 0];
      SEL.phase = 'done'; SEL.t = 0; sfx('lock');
      setTimeout(() => voice(CHARS[SEL.cpu].key, CHARS[SEL.cpu].name, 0.85, 0.3), 500);
    }
  } else if (SEL.phase === 'done' && SEL.t >= 70) { toVS(); return; }
  const lc = CHARS[SEL.phase === 'p1' ? SEL.cur : SEL.p1];
  SEL.left = previewOf(lc, 'L');
  SEL.right = SEL.phase === 'p1' ? null : previewOf(CHARS[SEL.cpuCur], 'R');
  for (const [f, locked] of [[SEL.left, SEL.phase !== 'p1'], [SEL.right, SEL.phase === 'done']]) {
    if (!f) continue;
    const want = locked ? 'win' : 'idle';
    if (f.state !== want) f.setState(want);
    f.updatePose(); f.computeSkeleton();
  }
  updateEmbers(0.4);
}
function pedestal(x, glow) {
  const g = ctx.createRadialGradient(x, 642, 10, x, 642, 170);
  g.addColorStop(0, glow); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.translate(x, 642); ctx.scale(1, 0.25); ctx.translate(-x, -642);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, 642, 170, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a1812'; ctx.beginPath(); ctx.arc(x, 650, 120, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 8; ctx.stroke();
  ctx.restore();
}
function drawPreview(f, side) {
  const c = f.char, x = f.x;
  pedestal(x, side === 'L' ? 'rgba(255,200,40,0.45)' : 'rgba(255,40,20,0.45)');
  if (!playable(c)) ctx.filter = 'grayscale(1) brightness(0.3)';
  drawFighter(f);
  ctx.filter = 'none';
  if (!c.enabled) mkText('COMING SOON', x, 420, 40, 'gray');
  else if (isLocked(c)) mkText('LOCKED', x, 420, 44, 'gray');
  mkText(c.name.toUpperCase(), x, 688, 46, side === 'L' ? 'gold' : 'red');
}
function renderSelect() {
  ctx.drawImage(LAYERS.stone, 0, 0, W, H);
  mkText('CHOOSE YOUR FIGHTER', W / 2, 70, 66, 'gold');
  mkText(SEL.phase === 'p1' ? 'PLAYER 1' : SEL.phase === 'cpu' ? 'CPU IS CHOOSING...' : 'GET READY!', W / 2, 116, 24, SEL.phase === 'p1' ? 'green' : 'red');
  if (SEL.left) drawPreview(SEL.left, 'L');
  if (SEL.right) drawPreview(SEL.right, 'R');
  else {
    pedestal(W - 205, 'rgba(255,40,20,0.3)');
    mkText('?', W - 205, 440, 260, 'gray');
    mkText('CPU', W - 205, 688, 46, 'gray');
  }
  plainText('PLAYER 1', 205, 160, 18, '#7dff9a'); plainText('CPU', W - 205, 160, 18, '#ff6b5a');
  // grid
  CHARS.forEach((c, i) => {
    const r = tileRect(i), ok = playable(c);
    ctx.fillStyle = '#0a0505'; ctx.fillRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12);
    drawFaceRect(c, r.x, r.y, r.w, r.h, !ok);
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    plainText(ok ? c.name.toUpperCase() : (c.enabled ? '🔒 LOCKED' : 'SOON'), r.x + r.w / 2, r.y + r.h - 12, 13, ok ? '#fff' : '#999');
    goldFrame(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 2, 3);
  });
  const cursor = (i, color, label) => {
    const r = tileRect(i), on = (G.frame >> 3) % 2;
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 18;
    ctx.strokeStyle = on ? color : '#fff'; ctx.lineWidth = 5; ctx.strokeRect(r.x - 7, r.y - 7, r.w + 14, r.h + 14);
    ctx.restore();
    ctx.fillStyle = color; ctx.fillRect(r.x - 7, r.y - 26, 44, 20);
    plainText(label, r.x + 15, r.y - 16, 13, '#000');
  };
  cursor(SEL.phase === 'p1' ? SEL.cur : SEL.p1, '#3dff5a', 'P1');
  if (SEL.phase !== 'p1') cursor(SEL.cpuCur, '#ff2a2a', 'CPU');
  // info panel
  const c = CHARS[SEL.phase === 'p1' ? SEL.cur : SEL.p1], S = sigOf(c);
  const px = W / 2 - 250, py = 444, pw = 500, ph = 178;
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 6); ctx.fill(); goldFrame(px, py, pw, ph, 6, 2.5);
  mkText(c.name.toUpperCase(), W / 2, py + 26, 34, 'gold');
  if (!c.enabled) { mkText('COMING SOON', W / 2, py + 80, 36, 'gray'); plainText('Back after the 2-fighter test.', W / 2, py + 120, 15, '#aaa', 'center', 'normal'); }
  else if (isLocked(c)) plainText('Win ' + (c.locked - totalWins) + ' more fights to unlock', W / 2, py + 80, 18, '#ff8a80');
  else {
    plainText('★ ' + S.name + '   ( L R R L )', W / 2, py + 60, 17, '#ffcc00');
    wrapText(S.desc, W / 2, py + 86, pw - 40, 19, 14, '#ddd');
    plainText('FATALITY: during FINISH HIM type the opponent\'s name', W / 2, py + 132, 13, '#ff6b5a', 'center', 'normal');
    plainText(S.fatal, W / 2, py + 152, 13, '#ffab91', 'center', 'normal');
  }
  drawButton(SB.back, 'BACK', 24);
  plainText('Mouse: click a fighter   ·   Keys: A D W S / arrows + ENTER   ·   ESC: back', W / 2, 640, 13, 'rgba(255,220,180,0.75)', 'center', 'normal');
  drawEmbers();
}

// ============================================================
//  VS SCREEN
// ============================================================
const VS = { t: 0 };
function toVS() { G.scene = 'vs'; VS.t = 0; sfx('gong'); voice('vs', ''); }
function vsStep() {
  G.frame++; VS.t++;
  updateFire(7); updateEmbers(0.6);
  if (VS.t === 24) { sfx('blast'); }
  if (VS.t > 170 || (VS.t > 40 && (pressed.Enter || pressed.Space || pressed.Mouse0))) startMatch();
}
function renderVS() {
  const t = VS.t, a = CHARS[SEL.p1], b = CHARS[SEL.cpu];
  const k = Math.min(1, t / 22), e = 1 - Math.pow(1 - k, 3);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  let g = ctx.createLinearGradient(0, 0, W / 2, 0); g.addColorStop(0, '#2a0303'); g.addColorStop(1, '#7a1208');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W / 2 + 90, 0); ctx.lineTo(W / 2 - 90, H); ctx.lineTo(0, H); ctx.fill();
  g = ctx.createLinearGradient(W / 2, 0, W, 0); g.addColorStop(0, '#08143a'); g.addColorStop(1, '#020410');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(W / 2 + 90, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W / 2 - 90, H); ctx.fill();
  drawFire();
  // lightning seam
  ctx.save(); ctx.strokeStyle = '#fff'; ctx.shadowColor = '#9ad8ff'; ctx.shadowBlur = 25; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2 + 90, 0);
  for (let y = 0; y <= H; y += 40) ctx.lineTo(W / 2 + 90 - 180 * (y / H) + rnd(-12, 12), y);
  ctx.stroke(); ctx.restore();
  const r = 185, ax = 330 - (1 - e) * 600, bx = W - 330 + (1 - e) * 600, py = 320;
  for (const [c, x] of [[a, ax], [b, bx]]) {
    ctx.save(); ctx.shadowColor = '#000'; ctx.shadowBlur = 30; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, py, r + 10, 0, 7); ctx.fill(); ctx.restore();
    drawFaceCircle(c, x, py, r);
    const gg = ctx.createLinearGradient(x - r, py - r, x + r, py + r); gg.addColorStop(0, '#ffe58a'); gg.addColorStop(0.5, '#8a5a08'); gg.addColorStop(1, '#ffd24a');
    ctx.strokeStyle = gg; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(x, py, r + 4, 0, 7); ctx.stroke();
  }
  mkText(a.name.toUpperCase(), ax, 580, 64, 'gold');
  mkText(b.name.toUpperCase(), bx, 580, 64, 'red');
  plainText('★ ' + sigOf(a).name, ax, 630, 16, '#ffcc00'); plainText('★ ' + sigOf(b).name, bx, 630, 16, '#ff8a65');
  if (t > 20) {
    const s = t < 30 ? 2.5 - 1.5 * ((t - 20) / 10) : 1 + Math.sin(t * 0.2) * 0.03;
    ctx.save(); ctx.translate(W / 2 + rnd(-2, 2), 330 + rnd(-2, 2)); ctx.scale(s, s);
    ctx.shadowColor = '#ff3a00'; ctx.shadowBlur = 50; mkText('VS', 0, 0, 190, 'red');
    ctx.restore();
  }
  drawEmbers();
  if (t > 40) plainText('click to skip', W / 2, 700, 12, 'rgba(255,255,255,0.4)', 'center', 'normal');
}
