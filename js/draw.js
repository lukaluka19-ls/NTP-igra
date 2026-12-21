'use strict';
// ============================================================
//  DRAWING - FIGHTER (shaded muscles + body armour)
// ============================================================
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => clamp(Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt), 0, 255);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function seg(a, b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
function capsulePath(a, b, ra, rb, rm) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, co = 2 * rm - (ra + rb) / 2;
  const an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(a[0] + nx * ra, a[1] + ny * ra);
  ctx.quadraticCurveTo(mx + nx * co, my + ny * co, b[0] + nx * rb, b[1] + ny * rb);
  ctx.arc(b[0], b[1], rb, an, an + Math.PI, true);
  ctx.quadraticCurveTo(mx - nx * co, my - ny * co, a[0] - nx * ra, a[1] - ny * ra);
  ctx.arc(a[0], a[1], ra, an + Math.PI, an, true);
  ctx.closePath();
  return [nx, ny, mx, my];
}
function capsule(a, b, ra, rb, rm, hex, k) {
  const [nx, ny, mx, my] = capsulePath(a, b, ra, rb, rm);
  const g = ctx.createLinearGradient(mx + nx * rm, my + ny * rm, mx - nx * rm, my - ny * rm);
  g.addColorStop(0, shade(hex, k + 0.28)); g.addColorStop(0.45, shade(hex, k)); g.addColorStop(1, shade(hex, k - 0.35));
  ctx.fillStyle = g; ctx.fill();
}
function capsuleOutline(a, b, ra, rb, rm) { capsulePath(a, b, ra + 2.5, rb + 2.5, rm + 2.5); ctx.fillStyle = OUT; ctx.fill(); }
function limb(a, b, c, s1, s2, hex, k) {
  capsuleOutline(a, b, ...s1); capsuleOutline(b, c, ...s2);
  capsule(a, b, ...s1, hex, k); capsule(b, c, ...s2, hex, k);
}
function metalFill(x0, y0, x1, y1, dark) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  if (dark) { g.addColorStop(0, '#8d969e'); g.addColorStop(0.5, '#4f575f'); g.addColorStop(1, '#2c3238'); }
  else { g.addColorStop(0, '#f2f5f8'); g.addColorStop(0.35, '#b3bcc4'); g.addColorStop(0.7, '#66707a'); g.addColorStop(1, '#9aa4ad'); }
  return g;
}
function armorPiece(a, b, ra, rb, dark, trim) {
  const [nx, ny, mx, my] = capsulePath(a, b, ra + 2, rb + 2, (ra + rb) / 2 + 2);
  ctx.fillStyle = OUT; ctx.fill();
  capsulePath(a, b, ra, rb, (ra + rb) / 2);
  ctx.fillStyle = metalFill(mx + nx * ra, my + ny * ra, mx - nx * ra, my - ny * ra, dark); ctx.fill();
  if (trim) { ctx.strokeStyle = trim; ctx.lineWidth = 2.5; const c = lerpP(a, b, 0.15); seg([c[0] + nx * (ra - 2), c[1] + ny * (ra - 2)], [c[0] - nx * (ra - 2), c[1] - ny * (ra - 2)]); }
}
function glove(p, ang, col, skin) {
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((90 - ang) * D2R);
  ctx.fillStyle = OUT; ctx.fillRect(-10, -11, 9, 22);
  ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-9, -9.5, 7, 19);
  ctx.beginPath(); ctx.ellipse(8, 0, 15, 13, 0, 0, 7);
  const g = ctx.createRadialGradient(4, -5, 2, 8, 0, 16);
  g.addColorStop(0, shade(col, 0.4)); g.addColorStop(1, col);
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.strokeStyle = skin; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const yy of [-7, -2.5, 2, 6.5]) { ctx.beginPath(); ctx.moveTo(19, yy); ctx.lineTo(23, yy); ctx.stroke(); }
  ctx.restore();
}
function foot(p, shinAng, hex, k) {
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-shinAng * D2R);
  ctx.beginPath(); ctx.ellipse(9, 3, 16, 7.5, 0, 0, 7);
  ctx.fillStyle = shade(hex, k); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(23 - i * 0.5, -1 + i * 2.2, 2.2, 0, 7); ctx.fill(); }
  ctx.restore();
}
function drawHead(c, cx, cy, tilt) {
  const rx = L.HRX, ry = L.HRY;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  if (c.ok) {
    ctx.save(); ctx.clip();
    const iw = c.img.naturalWidth, ih = c.img.naturalHeight;
    let s, fx, fy;
    if (c.face) { s = (2 * ry * 1.02) / c.face.h; fx = c.face.x; fy = c.face.y; }
    else { s = Math.max(2 * rx / iw, 2 * ry / ih); fx = iw / 2; fy = ih / 2; }
    ctx.drawImage(c.img, -fx * s, -fy * s, iw * s, ih * s);
    // soft shading so the photo sits in the scene lighting
    const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, 'rgba(255,190,120,0.08)'); g.addColorStop(1, 'rgba(30,5,0,0.28)');
    ctx.fillStyle = g; ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = c.skin; ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(6, -10, 14, 4); ctx.fillRect(-14, -10, 12, 4);
    ctx.beginPath(); ctx.arc(14, -2, 3, 0, 7); ctx.arc(-8, -2, 3, 0, 7); ctx.fill();
  }
  ctx.lineWidth = 3; ctx.strokeStyle = OUT;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
// ghost = an after-image snapshot { x, y, lift, rot, facing, scale, squash, sk, a }
function drawFighter(f, ghost) {
  if (f.gone) return;
  const S = ghost || f, sk = S.sk, col = f.colors, skin = col.skin, armored = f.armor > 0;
  if (!ghost) {
    const gy = f.floorY || GROUND, hgt = gy - f.y;
    const sg = ctx.createRadialGradient(f.x, gy + 4, 0, f.x, gy + 4, 70 * f.scale);
    sg.addColorStop(0, `rgba(0,0,0,${0.55 * Math.max(0.3, 1 - hgt / 300)})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.save(); ctx.translate(f.x, gy + 4); ctx.scale(1, 0.18); ctx.translate(-f.x, -(gy + 4));
    ctx.beginPath(); ctx.arc(f.x, gy + 4, (70 * Math.max(0.5, 1 - hgt / 400) + f.lift * 2) * f.scale, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.save();
  if (ghost) ctx.globalAlpha = ghost.a;
  const sq = S.squash || 1;
  ctx.translate(S.x, S.y - S.lift); ctx.rotate(S.rot); ctx.scale(S.facing * S.scale * (1 + (1 - sq) * 0.9), S.scale * sq);
  if (f.buff > 0) { ctx.shadowColor = '#ff3d00'; ctx.shadowBlur = 25; }

  const ta = sk.tA * D2R, u = [Math.sin(ta), -Math.cos(ta)], n = [Math.cos(ta), Math.sin(ta)];
  const P = (b, au, an) => [b[0] + u[0] * au + n[0] * an, b[1] + u[1] * au + n[1] * an];
  const hip = sk.hip;
  const THIGH = [15, 10, 15.5], SHIN = [10, 6.5, 10.5], UARM = [10.5, 8, 11.5], FARM = [8.5, 6.5, 9.5];

  // back leg
  limb(hip, sk.rKnee, sk.rAnk, THIGH, SHIN, skin, -0.25);
  foot(sk.rAnk, sk.rShin, skin, -0.25);
  if (armored) {
    armorPiece(lerpP(sk.rKnee, sk.rAnk, 0.15), lerpP(sk.rKnee, sk.rAnk, 0.82), 11, 8.5, true);
    ctx.beginPath(); ctx.arc(sk.rKnee[0], sk.rKnee[1], 11, 0, 7); ctx.fillStyle = metalFill(sk.rKnee[0] - 10, sk.rKnee[1] - 10, sk.rKnee[0] + 10, sk.rKnee[1] + 10, true); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
  }
  const midR = lerpP(hip, sk.rKnee, 0.5);
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT; ctx.lineWidth = 39; seg(hip, midR);
  ctx.strokeStyle = shade(col.shorts, -0.3); ctx.lineWidth = 34; seg(hip, midR);

  // back arm
  limb(sk.rSh, sk.rElb, sk.rHand, UARM, FARM, skin, -0.25);
  if (armored) armorPiece(lerpP(sk.rElb, sk.rHand, 0.25), lerpP(sk.rElb, sk.rHand, 0.78), 10, 8.5, true);
  glove(sk.rHand, sk.rFA, col.gloves, shade(skin, -0.25));

  // torso
  ctx.beginPath();
  let p = P(hip, 0, -20); ctx.moveTo(p[0], p[1]);
  p = P(hip, 60, -25); ctx.lineTo(p[0], p[1]);
  let q = P(hip, 94, -20); p = P(hip, 92, 2); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]);
  q = P(hip, 90, 28); p = P(hip, 60, 27); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]);
  q = P(hip, 36, 16); p = P(hip, 0, 20); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]);
  ctx.closePath();
  const tb = P(hip, 50, -25), tf = P(hip, 50, 28);
  let tg = ctx.createLinearGradient(tb[0], tb[1], tf[0], tf[1]);
  tg.addColorStop(0, shade(skin, -0.35)); tg.addColorStop(0.6, skin); tg.addColorStop(1, shade(skin, 0.22));
  ctx.fillStyle = tg; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.strokeStyle = 'rgba(80,40,20,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); p = P(hip, 72, -4); ctx.moveTo(p[0], p[1]); q = P(hip, 56, 6); p = P(hip, 58, 24); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]); ctx.stroke();
  for (const au of [44, 32, 20]) { ctx.beginPath(); p = P(hip, au, 6); ctx.moveTo(p[0], p[1]); p = P(hip, au, 16); ctx.lineTo(p[0], p[1]); ctx.stroke(); }
  ctx.beginPath(); p = P(hip, 50, 11); ctx.moveTo(p[0], p[1]); p = P(hip, 14, 11); ctx.lineTo(p[0], p[1]); ctx.stroke();

  // chest armour
  if (armored) {
    ctx.beginPath();
    p = P(hip, 32, -23); ctx.moveTo(p[0], p[1]);
    p = P(hip, 62, -27); ctx.lineTo(p[0], p[1]);
    q = P(hip, 94, -22); p = P(hip, 91, 4); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]);
    q = P(hip, 92, 31); p = P(hip, 60, 30); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]);
    q = P(hip, 40, 25); p = P(hip, 30, 21); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]);
    ctx.closePath();
    const a0 = P(hip, 60, -27), a1 = P(hip, 60, 30);
    ctx.fillStyle = metalFill(a0[0], a0[1], a1[0], a1[1], false); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,45,50,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); p = P(hip, 70, -12); ctx.moveTo(p[0], p[1]); q = P(hip, 58, 10); p = P(hip, 66, 28); ctx.quadraticCurveTo(q[0], q[1], p[0], p[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; seg(P(hip, 88, 12), P(hip, 36, 14));
    ctx.strokeStyle = col.trim; ctx.lineWidth = 4; seg(P(hip, 34, -22), P(hip, 32, 20));
    ctx.fillStyle = '#e6e9ec';
    for (const [au, an] of [[82, -16], [82, 22], [42, -18], [42, 18]]) { p = P(hip, au, an); ctx.beginPath(); ctx.arc(p[0], p[1], 2, 0, 7); ctx.fill(); }
    if (f.armor < MAX_ARMOR * 0.5) {
      ctx.strokeStyle = 'rgba(20,20,20,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); p = P(hip, 80, -10); ctx.moveTo(p[0], p[1]); p = P(hip, 70, -2); ctx.lineTo(p[0], p[1]); p = P(hip, 66, 8); ctx.lineTo(p[0], p[1]); p = P(hip, 56, 4); ctx.lineTo(p[0], p[1]); ctx.stroke();
    }
  }

  // shorts
  ctx.beginPath(); ctx.arc(hip[0], hip[1] + 2, 24, 0, 7); ctx.fillStyle = col.shorts; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = OUT; ctx.lineWidth = 13; seg(P(hip, 16, -24), P(hip, 16, 23));
  ctx.strokeStyle = col.trim; ctx.lineWidth = 9; seg(P(hip, 16, -23), P(hip, 16, 22));

  // front leg
  limb(hip, sk.fKnee, sk.fAnk, THIGH, SHIN, skin, 0);
  foot(sk.fAnk, sk.fShin, skin, 0);
  if (armored) {
    armorPiece(lerpP(sk.fKnee, sk.fAnk, 0.15), lerpP(sk.fKnee, sk.fAnk, 0.82), 11, 8.5, false, col.trim);
    ctx.beginPath(); ctx.arc(sk.fKnee[0], sk.fKnee[1], 12, 0, 7); ctx.fillStyle = metalFill(sk.fKnee[0] - 10, sk.fKnee[1] - 10, sk.fKnee[0] + 10, sk.fKnee[1] + 10, false); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
  }
  const midF = lerpP(hip, sk.fKnee, 0.5);
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT; ctx.lineWidth = 39; seg(hip, midF);
  ctx.strokeStyle = col.shorts; ctx.lineWidth = 34; seg(hip, midF);
  ctx.strokeStyle = col.trim; ctx.lineWidth = 4; seg([midF[0] - 2, midF[1] - 4], [midF[0] + 2, midF[1] + 4]);

  // neck + head
  const neckTop = P(sk.sh, 22, 3);
  capsuleOutline(sk.sh, neckTop, 11, 9, 10); capsule(sk.sh, neckTop, 11, 9, 10, skin, -0.05);
  drawHead(f.char, sk.head[0], sk.head[1], ta * 0.4 + (ghost ? 0 : f.headSnap));
  if (!ghost && f.state === 'sig' && f.sig === 'tokens' && f.t < 46) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const ex of [-11, 11]) {
      const g = ctx.createRadialGradient(sk.head[0] + ex, sk.head[1] - 5, 0, sk.head[0] + ex, sk.head[1] - 5, 9);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#ff3b1f'); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sk.head[0] + ex, sk.head[1] - 5, 9, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // front arm
  limb(sk.sh, sk.fElb, sk.fHand, UARM, FARM, skin, 0);
  if (armored) {
    armorPiece(lerpP(sk.fElb, sk.fHand, 0.25), lerpP(sk.fElb, sk.fHand, 0.78), 10, 8.5, false, col.trim);
    ctx.save(); const pc = add(sk.sh, dir(sk.fUA), 7); ctx.translate(pc[0], pc[1]); ctx.rotate((90 - sk.fUA) * D2R);
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 18, 0, 0, 7); ctx.fillStyle = OUT; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 16, 0, 0, 7); ctx.fillStyle = metalFill(-12, -14, 12, 14, false); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, 0, 8, 14, 0, 0, 7); ctx.fillStyle = metalFill(4, -12, 18, 12, false); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = col.trim; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 12, 13, 0, -1.2, 1.2); ctx.stroke();
    ctx.restore();
  }
  glove(sk.fHand, sk.fFA, col.gloves, skin);
  ctx.restore();

  if (!ghost && f.state === 'dizzy') {
    const h = f.toWorld(sk.head);
    for (let i = 0; i < 3; i++) { const a = G.frame * 0.12 + i * 2.1; star(h[0] + Math.cos(a) * 40, h[1] - 52 + Math.sin(a) * 9, 8, '#ffeb3b'); }
  }
}
function drawFighterTrail(f) {
  const n = f.trail.length;
  f.trail.forEach((s, i) => { s.a = 0.07 + 0.2 * (i / Math.max(1, n)); drawFighter(f, s); });
}
function star(x, y, r, c) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#7a5d00'; ctx.lineWidth = 1.5; ctx.stroke();
}
// face photo cropped into a rectangle / circle (menus)
function faceGeom(c, w, h) {
  const iw = c.img.naturalWidth, ih = c.img.naturalHeight;
  const fc = c.face || { x: iw / 2, y: ih / 2, h: ih * 0.8 };
  const s = h / (fc.h * 1.2);
  return { iw, ih, s, fx: fc.x, fy: fc.y };
}
function drawFaceRect(c, x, y, w, h, gray) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#1a0e0a'; ctx.fillRect(x, y, w, h);
  if (c.ok) {
    if (gray) ctx.filter = 'grayscale(1) brightness(0.4)';
    const g = faceGeom(c, w, h);
    ctx.drawImage(c.img, x + w / 2 - g.fx * g.s, y + h / 2 - g.fy * g.s + h * 0.05, g.iw * g.s, g.ih * g.s);
    ctx.filter = 'none';
  }
  ctx.restore();
}
function drawFaceCircle(c, x, y, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.fillStyle = '#1a0e0a'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  if (c.ok) { const g = faceGeom(c, r * 2, r * 2); ctx.drawImage(c.img, x - g.fx * g.s, y - g.fy * g.s, g.iw * g.s, g.ih * g.s); }
  ctx.restore();
}

// ============================================================
//  DRAWING - PROPS
// ============================================================
function drawChair(x, y, rot, s, flip) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * flip, s);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 6;
  for (const [ex, ey] of [[-34, 44], [34, 44], [-16, 48], [16, 48], [0, 46]]) seg([0, 36], [ex, ey]);
  ctx.fillStyle = '#111'; for (const [ex, ey] of [[-34, 44], [34, 44], [-16, 48], [16, 48], [0, 46]]) { ctx.beginPath(); ctx.arc(ex, ey + 4, 5, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#9e9e9e'; ctx.fillRect(-4, 8, 8, 30); ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.strokeRect(-4, 8, 8, 30);
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.roundRect(-30, 0, 60, 12, 6); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(-26, -16); ctx.lineTo(-8, -16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(26, 4); ctx.lineTo(26, -16); ctx.lineTo(8, -16); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(-24, -66, 48, 60, 14); ctx.fillStyle = '#1e1e1e'; ctx.fill(); ctx.clip();
  ctx.strokeStyle = 'rgba(120,120,120,0.55)'; ctx.lineWidth = 1;
  for (let i = -80; i < 80; i += 6) { seg([i, -70], [i + 60, 0]); seg([i + 60, -70], [i, 0]); }
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(-24, -66, 48, 60, 14); ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#555'; ctx.fillRect(-20, -26, 40, 5);
  ctx.restore();
}
function drawFoosTable(x, y, rot, s, flip) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * flip, s); ctx.lineJoin = 'round';
  ctx.fillStyle = '#24160b';
  for (const lx of [-96, -70, 70, 96]) { ctx.fillRect(lx - 6, 18, 12, 74); ctx.fillRect(lx - 10, 88, 20, 8); }
  ctx.fillRect(-96, 66, 192, 7);
  let g = ctx.createLinearGradient(0, -22, 0, 26); g.addColorStop(0, '#94613a'); g.addColorStop(0.5, '#5e3a1c'); g.addColorStop(1, '#2e1a0b');
  ctx.beginPath(); ctx.roundRect(-118, -22, 236, 48, 6); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#120802'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; for (const yy of [-8, 4, 14]) seg([-112, yy], [112, yy]);
  ctx.beginPath(); ctx.moveTo(-112, -22); ctx.lineTo(112, -22); ctx.lineTo(96, -50); ctx.lineTo(-96, -50); ctx.closePath();
  g = ctx.createLinearGradient(0, -50, 0, -22); g.addColorStop(0, '#1d7a35'); g.addColorStop(1, '#33b556');
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#0b3d18'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; seg([0, -22], [0, -50]);
  ctx.beginPath(); ctx.ellipse(0, -36, 14, 6, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#111'; ctx.fillRect(-112, -42, 8, 14); ctx.fillRect(104, -42, 8, 14);
  for (let i = 0; i < 8; i++) {
    const rx = -84 + i * 24;
    ctx.strokeStyle = '#d5dade'; ctx.lineWidth = 3; seg([rx + 9, -56], [rx - 6, 22]);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 7; seg([rx - 5, 14], [rx - 7, 28]);
    for (const k of [0.3, 0.55]) {
      const px = rx + 9 - 15 * k, py = -56 + 78 * k * 0.5;
      ctx.fillStyle = i % 2 ? '#d32f2f' : '#1565c0'; ctx.fillRect(px - 3.5, py - 2, 7, 11);
      ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(px, py - 5, 3.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.fillRect(px - 3, py + 9, 6, 4);
    }
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(10, -36, 3.5, 0, 7); ctx.fill();
  ctx.restore();
}
function drawBook(x, y, rot, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = '#f4ecd8'; ctx.fillRect(-24, -18, 54, 36);
  ctx.fillStyle = '#7b1e1e'; ctx.beginPath(); ctx.roundRect(-28, -20, 54, 40, 3); ctx.fill();
  ctx.strokeStyle = '#3b0a0a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#4d1010'; ctx.fillRect(-28, -20, 7, 40);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 1.5; ctx.strokeRect(-18, -15, 40, 30);
  ctx.fillStyle = '#ffd54f'; ctx.font = '900 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('HISTORY', 2, 0);
  ctx.restore();
}
function drawBarbell(x, y, rot, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 8; ctx.lineCap = 'round'; seg([-100, 0], [100, 0]);
  ctx.strokeStyle = '#d0d0d0'; ctx.lineWidth = 5; seg([-100, 0], [100, 0]);
  for (const sd of [-1, 1]) {
    for (const [off, h, w] of [[58, 76, 12], [72, 66, 11], [85, 52, 10]]) {
      ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.roundRect(sd * off - w / 2, -h / 2, w, h, 3); ctx.fill();
      ctx.strokeStyle = '#444'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  ctx.font = '900 15px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText('200 KG', 0, -14); ctx.fillStyle = '#ffcc00'; ctx.fillText('200 KG', 0, -14);
  ctx.restore();
}
function drawBall(x, y, r = 9, rot = 0) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e6e6e6'); g.addColorStop(1, '#9e9e9e');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#555'; ctx.lineWidth = Math.max(1.5, r * 0.05); ctx.stroke();
  if (r > 20) {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 6; i++) { const a = rot + i; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.12, 0, 7); ctx.fill(); }
  }
}
function drawBarrel(x, y, rot, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const g = ctx.createLinearGradient(-26, 0, 26, 0);
  g.addColorStop(0, '#5d3a1a'); g.addColorStop(0.5, '#a0662e'); g.addColorStop(1, '#5d3a1a');
  ctx.beginPath(); ctx.moveTo(-20, -32); ctx.quadraticCurveTo(-30, 0, -20, 32); ctx.lineTo(20, 32); ctx.quadraticCurveTo(30, 0, 20, -32); ctx.closePath();
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#3b3b3b'; ctx.lineWidth = 4; seg([-24, -18], [24, -18]); seg([-24, 18], [24, 18]);
  ctx.restore();
}
function drawSwarm(x, y, n, spread) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, spread * 1.4);
  g.addColorStop(0, 'rgba(217,119,87,0.55)'); g.addColorStop(1, 'rgba(120,30,10,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, spread * 1.4, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = '900 13px Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + G.frame * 0.15 * (i % 2 ? 1 : -1), rr = 8 + (i % 6) * spread / 6;
    const tx = x + Math.cos(a) * rr, ty = y + Math.sin(a * 1.3) * rr * 0.8;
    ctx.lineWidth = 3; ctx.strokeStyle = '#1a0a05'; ctx.strokeText(TOKENS[i % TOKENS.length], tx, ty);
    ctx.fillStyle = i % 4 ? '#e8875b' : '#ffffff'; ctx.fillText(TOKENS[i % TOKENS.length], tx, ty);
  }
  ctx.restore();
}
function drawBowl(x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(i * 9, -8);
    for (let k = 1; k <= 4; k++) ctx.lineTo(i * 9 + Math.sin(t * 0.2 + k + i) * 4, -8 - k * 7);
    ctx.stroke();
  }
  ctx.fillStyle = '#c0501f'; ctx.beginPath(); ctx.ellipse(0, -4, 22, 6, 0, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(0, -4, 0, 16); g.addColorStop(0, '#fafafa'); g.addColorStop(1, '#b0bec5');
  ctx.beginPath(); ctx.moveTo(-24, -4); ctx.quadraticCurveTo(-22, 16, 0, 16); ctx.quadraticCurveTo(22, 16, 24, -4); ctx.closePath();
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#1565c0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-20, 3); ctx.quadraticCurveTo(0, 8, 20, 3); ctx.stroke();
  ctx.restore();
}
function drawProps(f) {
  if (f.state !== 'sig') return;
  const t = f.t, F = f.facing;
  const fh = f.limbWorld('fHand'), rh = f.limbWorld('rHand');
  const mid = [(fh[0] + rh[0]) / 2, Math.min(fh[1], rh[1])];
  switch (f.sig) {
    case 'chair': if (t < 22) drawChair(mid[0], mid[1] - 72, -F * 0.15, 1.5 * f.scale, F); break;
    case 'foosball': if (t < 30) drawFoosTable(mid[0] + rnd(-1, 1), mid[1] - 40, F * 0.05, 0.95 * f.scale, F); break;
    case 'barbell': if (t < 30) drawBarbell(mid[0], mid[1] - 4, 0, 0.9 * f.scale); break;
    case 'book': if (t < 14) drawBook(fh[0], fh[1], -F * 0.5, 0.9); break;
    case 'beer': if (t < 75) drawBarrel(mid[0] - F * 8, mid[1] - 22, F * 0.9, 0.9 * f.scale); break;
    case 'tokens': if (t < 30) drawSwarm(fh[0], fh[1], 6 + t, 10 + t * 0.8); break;
  }
}
function drawProjectiles() {
  for (const p of G.projectiles) {
    const F = Math.sign(p.vx) || 1;
    switch (p.kind) {
      case 'chair': drawChair(p.x, p.y, p.rot, 1.6, F); break;
      case 'table': drawFoosTable(p.x, p.y, p.rot, 0.95, F); break;
      case 'book': drawBook(p.x, p.y, p.rot, 1); break;
      case 'barbell': drawBarbell(p.x, p.y, p.rot, 0.95); break;
      case 'swarm': drawSwarm(p.x, p.y, 34, 46); break;
    }
  }
}
function drawFighterFX(f) {
  if (f.state !== 'heal') return;
  const fh = f.limbWorld('fHand'), rh = f.limbWorld('rHand');
  const hb = f.hurtbox(), cx = (hb.x0 + hb.x1) / 2, cy = (hb.y0 + hb.y1) / 2;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 170);
  g.addColorStop(0, 'rgba(90,255,140,' + (0.25 + 0.1 * Math.sin(f.t * 0.3)) + ')'); g.addColorStop(1, 'rgba(0,200,80,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 170, 0, 7); ctx.fill();
  ctx.restore();
  drawBowl((fh[0] + rh[0]) / 2 + f.facing * 6, Math.min(fh[1], rh[1]) - 4, 0.9 * f.scale, f.t);
}
function drawFatalityProps() {
  const F = G.fat; if (!F || !F.obj) return;
  const o = F.obj;
  if (F.kind === 'chair') drawChair(o.x, o.y, o.rot, o.s, 1);
  if (F.kind === 'foosball') {
    ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 30; drawBall(o.x, o.y, o.r, o.rot); ctx.restore();
  }
}
function drawEffects() {
  const vx0 = G.cam - W / 2 + 160, vx1 = G.cam + W / 2 - 160;
  for (const e of G.effects) {
    const a = e.life / e.max;
    switch (e.type) {
      case 'spark':
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = e.color; ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; break;
      case 'flame':
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.8;
        ctx.fillStyle = a > 0.5 ? '#ffb300' : '#ff3d00'; ctx.beginPath(); ctx.arc(e.x, e.y, e.size * a, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; break;
      case 'blood': ctx.fillStyle = '#9a0000'; ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, 7); ctx.fill(); break;
      case 'sweat': ctx.fillStyle = `rgba(220,240,255,${a * 0.8})`; ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, 7); ctx.fill(); break;
      case 'ball': drawBall(e.x, e.y, 9, e.rot || 0); break;
      case 'confetti':
        ctx.save(); ctx.globalAlpha = Math.min(1, a * 3); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.fillStyle = e.color; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); break;
      case 'dust': ctx.fillStyle = `rgba(190,170,150,${0.3 * a})`; ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, 7); ctx.fill(); break;
      case 'ring': ctx.strokeStyle = e.color; ctx.globalAlpha = a; ctx.lineWidth = 4 * a + 1; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; break;
      case 'plate':
        ctx.save(); ctx.globalAlpha = Math.min(1, a * 2); ctx.translate(e.x, e.y); ctx.rotate(e.rot);
        ctx.fillStyle = e.color; ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h); ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
        ctx.restore(); break;
      case 'tok':
        ctx.globalAlpha = a; ctx.font = '900 12px Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = '#1a0a05'; ctx.strokeText(e.text, e.x, e.y); ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, e.y);
        ctx.globalAlpha = 1; break;
      case 'plus': {
        ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillStyle = '#7dff9a';
        const s = e.size, w = s * 0.38;
        ctx.beginPath(); ctx.rect(e.x - w, e.y - s, w * 2, s * 2); ctx.rect(e.x - s, e.y - w, s * 2, w * 2);
        ctx.fill(); ctx.globalAlpha = 1; break;
      }
      case 'text': {
        const s = 1 + Math.max(0, (e.life - e.max + 8) / 8) * 0.6;
        ctx.save(); ctx.globalAlpha = Math.min(1, a * 2);
        ctx.translate(clamp(e.x, vx0, vx1), e.y); ctx.scale(s, s);
        mkText(e.text, 0, 0, e.size, e.style);
        ctx.restore(); break;
      }
    }
  }
}
