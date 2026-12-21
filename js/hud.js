'use strict';
// ============================================================
//  HUD + TEXT  (Mortal Kombat style: green bars, gold frames, 3D letters)
// ============================================================
const FONT = 'Impact, Haettenschweiler, "Arial Black", sans-serif';
function mkText(text, x, y, size, style = 'gold', align = 'center') {
  ctx.save();
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const depth = Math.max(2, size / 16) | 0;
  ctx.fillStyle = style === 'blood' ? '#2a0000' : style === 'green' ? '#002a0a' : '#2a0c00';
  for (let i = depth; i > 0; i--) ctx.fillText(text, x + i * 0.5, y + i);
  ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y);
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  const stops = {
    gold:  ['#fff7c2', '#ffd21f', '#e07a00', '#7a2400'],
    red:   ['#ffe08a', '#ff7a1a', '#e01b00', '#5a0000'],
    blood: ['#ff8080', '#e00000', '#9a0000', '#3a0000'],
    green: ['#e0ffe0', '#7dff9a', '#1fbf4a', '#0a5a1a'],
    white: ['#ffffff', '#f0f0f0', '#c8c8c8', '#808080'],
    gray:  ['#bbbbbb', '#888888', '#666666', '#333333'],
  }[style] || ['#fff', '#fff', '#ccc', '#888'];
  stops.forEach((c, i) => g.addColorStop([0, 0.35, 0.65, 1][i], c));
  ctx.fillStyle = g; ctx.fillText(text, x, y);
  ctx.restore();
}
function plainText(text, x, y, size, color = '#ddd', align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function wrapText(text, x, y, maxW, lh, size, color) {
  ctx.font = `${size}px "Segoe UI", Arial, sans-serif`;
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { plainText(line, x, yy, size, color, 'center', 'normal'); line = w; yy += lh; }
    else line = t;
  }
  if (line) plainText(line, x, yy, size, color, 'center', 'normal');
}
function goldFrame(x, y, w, h, r = 4, lw = 3) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#ffe58a'); g.addColorStop(0.5, '#b8860b'); g.addColorStop(1, '#5a3a05');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.lineWidth = lw; ctx.strokeStyle = g; ctx.stroke();
}
function drawButton(b, label, size = 26, primary = false) {
  const hov = hitBox(b);
  if (hov) G.hover = true;
  ctx.save();
  if (primary) { ctx.shadowColor = '#ff4a00'; ctx.shadowBlur = hov ? 40 : 26; }
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, hov ? '#6a2a10' : '#3e1a0c'); g.addColorStop(1, hov ? '#2a0a02' : '#120502');
  ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 6); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  goldFrame(b.x, b.y, b.w, b.h, 6, primary ? 4 : 2.5);
  mkText(label, b.x + b.w / 2, b.y + b.h / 2 + 2, size, hov ? 'red' : 'gold');
  return hov;
}
function mkBar(x, y, w, h, f, right) {
  ctx.fillStyle = '#080404'; ctx.beginPath(); ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 4); ctx.fill();
  goldFrame(x - 5, y - 5, w + 10, h + 10, 4, 3);
  ctx.fillStyle = '#7a0000'; ctx.fillRect(x, y, w, h);
  const fill = (fr, style) => { const fw = w * clamp(fr, 0, 1); ctx.fillStyle = style; ctx.fillRect(right ? x + w - fw : x, y, fw, h); };
  fill(f.dispHp / MAX_HP, '#ff5a3c');
  const low = f.hp / MAX_HP < 0.25, pulse = low ? (Math.sin(G.frame * 0.3) + 1) / 2 : 0;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, low ? `rgb(255,${200 - pulse * 120},120)` : '#b6ff9e'); g.addColorStop(0.45, low ? '#e8a000' : '#2fd12f'); g.addColorStop(1, low ? '#8a3a00' : '#0a6e0a');
  fill(f.hp / MAX_HP, g);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, y + 2, w, h * 0.28);
  mkText(f.char.name.toUpperCase(), right ? x + w - 12 : x + 12, y + h / 2 + 1, 24, 'white', right ? 'right' : 'left');
}
function drawCoin(x, y, r, on) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, 7); ctx.fillStyle = '#000'; ctx.fill();
  if (on) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    g.addColorStop(0, '#fff6c0'); g.addColorStop(0.5, '#f0b800'); g.addColorStop(1, '#7a4a00');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a3300'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.stroke();
    ctx.fillStyle = '#5a3300'; ctx.font = `${r * 1.1}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', x, y + 1);
  } else {
    ctx.fillStyle = '#1b1414'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#6a5530'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}
function infoRow(f, right) {
  const x = right ? W - 60 : 60, al = right ? 'right' : 'left', sx = right ? -1 : 1;
  // armour
  const aw = 200, ax = right ? x - aw : x;
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(ax, 76, aw, 6);
  const g = ctx.createLinearGradient(0, 76, 0, 82); g.addColorStop(0, '#f2f5f8'); g.addColorStop(1, '#6b757f');
  ctx.fillStyle = g; const fw = aw * f.armor / MAX_ARMOR; ctx.fillRect(right ? ax + aw - fw : ax, 76, fw, 6);
  // wins
  for (let i = 0; i < 2; i++) drawCoin(x + sx * (aw + 22 + i * 30), 79, 11, G.wins[f.idx] > i);
  // CORBA (once per match)
  const hx = x + sx * 14;
  if (!f.healUsed) drawBowl(hx, 104, 0.5, G.frame);
  plainText(f.healUsed ? 'CORBA USED' : (f.cpu ? 'CORBA' : 'E · CORBA +25%'), x + sx * 34, 104, 13, f.healUsed ? '#777' : '#7dff9a', al);
  // signature
  const S = sigOf(f.char), ready = f.sigCd === 0;
  const bw = 130, bx = right ? x - bw : x;
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx, 122, bw, 5);
  ctx.fillStyle = ready ? '#ffcc00' : '#8a6a20'; const sw = bw * (1 - f.sigCd / SIG_CD); ctx.fillRect(right ? bx + bw - sw : bx, 122, sw, 5);
  plainText((ready ? '★ ' : '') + S.name + (ready && !f.cpu ? '  ·  L R R L' : ''), x, 139, 12, ready ? '#ffcc00' : '#888', al);
  if (f.buff > 0) plainText('BEER POWER ' + Math.ceil(f.buff / 60) + 's', x, 156, 12, '#ff7043', al);
}
function drawHUD() {
  const [a, b] = G.fighters;
  mkBar(60, 26, 500, 34, a, false);
  mkBar(W - 560, 26, 500, 34, b, true);
  // timer
  ctx.fillStyle = '#0a0505'; ctx.beginPath(); ctx.roundRect(592, 14, 96, 70, 6); ctx.fill(); goldFrame(592, 14, 96, 70, 6, 3);
  mkText(G.phase === 'finish' ? Math.ceil(G.finishT / 60) + '' : Math.ceil(G.time / 60) + '', 640, 46, 50, G.time < 600 || G.phase === 'finish' ? 'red' : 'gold');
  plainText('ROUND ' + G.round, 640, 74, 11, '#d4af37');
  infoRow(a, false); infoRow(b, true);
  plainText('P: pause / help   ·   Esc: fighter select', 640, 100, 11, 'rgba(255,255,255,0.45)');
  for (let i = 0; i < 2; i++) {
    const c = G.combos[i];
    if (!c || c.t <= 0) continue;
    ctx.save(); ctx.globalAlpha = Math.min(1, c.t / 20);
    const x = i === 0 ? 70 : W - 70, al = i === 0 ? 'left' : 'right';
    mkText(c.n + ' HIT COMBO', x, 210, 40, 'gold', al);
    ctx.restore();
  }
}
function drawBanner() {
  const bn = G.banner; if (!bn) return;
  if (!bn.stay && bn.t > 110) return;
  const s = bn.t < 10 ? 2.2 - 1.2 * (bn.t / 10) : 1;
  ctx.save(); ctx.translate(W / 2, H / 2 - 70); ctx.scale(s, s);
  if (bn.style === 'red' || bn.style === 'blood') ctx.translate(rnd(-1.5, 1.5), rnd(-1.5, 1.5));
  const size = bn.big ? 124 : 92;
  if (bn.style === 'blood') {
    ctx.font = `${size}px ${FONT}`;
    const tw = ctx.measureText(bn.text).width;
    SEED = 99;
    for (let i = 0; i < 14; i++) {
      const dx = -tw / 2 + sr(0.05, 0.95) * tw, len = Math.min(bn.t * sr(0.4, 1.4), sr(30, 110)), wd = sr(4, 9);
      ctx.fillStyle = '#8a0000'; ctx.fillRect(dx - wd / 2, size * 0.25, wd, len);
      ctx.beginPath(); ctx.arc(dx, size * 0.25 + len, wd * 0.75, 0, 7); ctx.fill();
    }
  }
  mkText(bn.text, 0, 0, size, bn.style || 'gold');
  if (bn.sub) mkText(bn.sub, 0, 96, 46, bn.sub === 'FATALITY' ? 'blood' : 'red');
  if (G.phase === 'over') {
    if (G.newUnlock) mkText('NEW FIGHTER UNLOCKED: ' + G.newUnlock.toUpperCase(), 0, 150, 34, 'red');
    if (G.phaseT > 30) plainText('CLICK or ENTER: rematch     ESC: choose fighter', 0, 200, 20, '#fff');
  }
  ctx.restore();
}
function drawFinishUI() {
  if (G.phase !== 'finish' || G.phaseT < 30) return;
  const fin = G.fighters[G.finisher], los = G.fighters[1 - G.finisher], name = los.char.key.toUpperCase();
  const prog = matchProgress(G.typed, los.char.key), n = name.length, bw = 58, x0 = W / 2 - (n * bw) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.beginPath(); ctx.roundRect(W / 2 - 330, 520, 660, 150, 8); ctx.fill();
  goldFrame(W / 2 - 330, 520, 660, 150, 8, 3);
  mkText(fin.cpu ? 'CPU IS TYPING YOUR NAME...' : 'TYPE HIS NAME FOR A FATALITY', W / 2, 548, 28, 'red');
  for (let i = 0; i < n; i++) {
    const on = i < prog, x = x0 + i * bw;
    ctx.fillStyle = on ? 'rgba(160,0,0,0.85)' : 'rgba(40,20,20,0.9)'; ctx.fillRect(x + 4, 572, bw - 8, 58);
    ctx.strokeStyle = on ? '#ffcc00' : '#5a4630'; ctx.lineWidth = 2; ctx.strokeRect(x + 4, 572, bw - 8, 58);
    mkText(name[i], x + bw / 2, 602, 40, on ? 'gold' : 'gray');
  }
  plainText(fin.cpu ? 'Too late...' : 'or just hit him for a normal finish  ·  ' + Math.ceil(G.finishT / 60) + 's', W / 2, 650, 14, '#ccc');
}
