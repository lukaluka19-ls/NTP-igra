'use strict';
// ============================================================
//  HELP OVERLAY
// ============================================================
const helpEl = document.getElementById('help'), helpBody = document.getElementById('helpBody');
let helpOpen = false;
function iconStyle(el, c, W0, H0) {
  if (!c.ok) return;
  const iw = c.img.naturalWidth, ih = c.img.naturalHeight, f = c.face || { x: iw / 2, y: ih / 2, h: ih * 0.8 };
  const s = H0 / (f.h * 1.05);
  el.style.backgroundImage = `url("${c.img.src}")`;
  el.style.backgroundSize = `${iw * s}px ${ih * s}px`;
  el.style.backgroundPosition = `${W0 / 2 - f.x * s}px ${H0 / 2 - f.y * s}px`;
}
function buildHelp() {
  const kb = s => s.split(' ').map(x => `<kbd>${x}</kbd>`).join(' ');
  const table = rows => '<table>' + rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('') + '</table>';
  const move = table([
    ['Walk left / right', kb('A D') + ' or ' + kb('← →')], ['Jump (hold a direction to jump that way)', kb('W') + ' or ' + kb('↑')],
    ['Crouch', kb('S') + ' or ' + kb('↓')], ['Block: hold BACK (away from him)', '+ ' + kb('S') + ' = low block'],
    ['Dash / back-dash', 'double-tap forward / back'],
    ['🖱 Left punch', kb('LEFT CLICK') + ' (or ' + kb('J') + ')'], ['🖱 Right punch', kb('RIGHT CLICK') + ' (or ' + kb('K') + ')'],
    ['🍲 CORBA: heal 25% HP', kb('E') + ' — once per match'],
  ]);
  const combos = table([
    ['<b style="color:#ffcc00">★ Signature ability</b>', kb('L R R L')],
    ['Roundhouse kick (knocks down)', kb('L L R')],
    ['Hook', kb('L R L')], ['Body kick', kb('R R')], ['One-two', kb('L R')],
    ['Uppercut (launches)', kb('S') + ' + ' + kb('L')], ['Sweep (low, knocks down)', kb('S') + ' + ' + kb('R')],
    ['Jump punch / jump kick', 'in the air ' + kb('L') + ' / ' + kb('R')],
    ['Throw (up close)', 'forward + ' + kb('R')],
  ]);
  const rules = `
    <p><b>L / R</b> = left / right mouse button. Click quickly (within ~0.4 s) for strings.</p>
    <p>Combos chain when a hit lands or is blocked. A missed move has to recover first.</p>
    <p><b>Blocking:</b> hold back. Standing block stops all but sweeps, low block stops all but jump attacks. Throws can't be blocked.</p>
    <p><b>CORBA</b> heals 25 HP over 1 second, <b>once per match</b>. Get hit while drinking and it's spilled (and gone).</p>
    <p><b>Signature</b> recharges in ${SIG_CD / 60} s (yellow bar). <b>Armour</b> (silver bar) soaks damage until it shatters.</p>
    <p><b>Best of 3.</b> On match point the loser is dizzy: <b style="color:#ff5252">FINISH HIM!</b><br>
       Type his <b>name</b> on the keyboard (e.g. <kbd>slavko</kbd>) for a <b style="color:#ff5252">FATALITY</b>, or hit him for a normal finish. You have 10 s.</p>`;
  const sys = table([['Pause + help', kb('P')], ['Fighter select', kb('Esc')], ['Music on / off', kb('M')], ['Voice on / off (title screen)', kb('V')], ['Rematch', kb('Enter') + ' / click']]);
  const fighters = CHARS.map((c, i) => {
    const S = sigOf(c), off = !playable(c);
    return `<div class="fcard${off ? ' off' : ''}"><div class="fi" data-i="${i}"></div><div><b>${c.name}${!c.enabled ? ' — coming soon' : isLocked(c) ? ' 🔒' : ''}</b><br>
      <span class="sg">★ ${S.name}</span><br><span class="ds">${S.desc}<br><i>Fatality:</i> ${S.fatal}</span></div></div>`;
  }).join('');
  helpBody.innerHTML = `
    <div class="hcols">
      <div class="hcard"><h3>CONTROLS</h3>${move}<h3 style="margin-top:10px">GAME KEYS</h3>${sys}</div>
      <div class="hcard"><h3>MOUSE COMBOS</h3>${combos}</div>
      <div class="hcard"><h3>HOW IT WORKS</h3>${rules}</div>
    </div>
    <div class="hcard" style="margin-top:12px"><h3>FIGHTERS</h3><div class="fighters">${fighters}</div></div>`;
  helpBody.querySelectorAll('.fi').forEach(el => iconStyle(el, CHARS[+el.dataset.i], 48, 56));
}
function openHelp() { buildHelp(); helpOpen = true; helpEl.classList.add('open'); if (window.speechSynthesis) speechSynthesis.cancel(); }
function closeHelp() { helpOpen = false; helpEl.classList.remove('open'); }
document.getElementById('helpClose').addEventListener('click', closeHelp);
helpEl.addEventListener('click', e => { if (e.target === helpEl) closeHelp(); });

// ============================================================
//  RENDER + LOOP
// ============================================================
function renderFight() {
  const sx = G.shake ? rnd(-G.shake, G.shake) : 0, sy = G.shake ? rnd(-G.shake, G.shake) * 0.6 : 0;
  ctx.save(); ctx.translate(sx, sy);
  drawStage();
  if (G.dark > 0.01) { ctx.fillStyle = `rgba(0,0,0,${G.dark})`; ctx.fillRect(-40, -40, W + 80, H + 80); }
  ctx.save(); ctx.translate(W / 2 - G.cam, 0);
  drawFloorWorld();
  const busy = f => ['attack', 'heal', 'sig', 'throw', 'fat'].includes(f.state) ? 1 : 0;
  const fs = G.fighters.slice().sort((p, q) => busy(p) - busy(q));
  for (const f of fs) drawFighterTrail(f);
  for (const f of fs) { drawFighter(f); drawProps(f); }
  for (const f of fs) drawFighterFX(f);
  drawProjectiles();
  drawFatalityProps();
  drawEffects();
  ctx.restore();
  drawEmbers();
  drawFog();
  ctx.restore();
  if (G.flash > 0.02) { ctx.globalAlpha = G.flash; ctx.fillStyle = G.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  drawHUD();
  drawBanner();
  drawFinishUI();
}
function render() {
  ctx = mainCtx;
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  G.hover = false;
  if (G.scene === 'fight') renderFight();
  else if (G.scene === 'title') renderTitle();
  else if (G.scene === 'select') renderSelect();
  else if (G.scene === 'vs') renderVS();
  cv.style.cursor = G.hover ? 'pointer' : G.scene === 'fight' ? 'crosshair' : 'default';
}
function step() {
  if (!G.audioOn && Object.keys(pressed).length) { G.audioOn = true; audio(); Music.start(musicMode()); }
  if (G.scene === 'fight') { updateFight(); updateEmbers(0.3); }
  else if (G.scene === 'title') titleStep();
  else if (G.scene === 'select') selectStep();
  else if (G.scene === 'vs') vsStep();
  for (const k in pressed) delete pressed[k];
  typedQ = [];
}
let last = performance.now(), acc = 0;
const STEP = 1000 / 60;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  render();
  requestAnimationFrame(loop);
}

// ============================================================
//  START
// ============================================================
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  document.getElementById('wrap').style.transform = `translate(-50%,-50%) scale(${s})`;
  const r = clamp(s * (window.devicePixelRatio || 1), 1, 2.5);
  if (cv.width !== Math.round(W * r)) { RES = r; cv.width = Math.round(W * r); cv.height = Math.round(H * r); buildLayers(); }
}
addEventListener('resize', fit);
fit();
// debug hooks (used for testing)
window.__game = G; window.__chars = CHARS; window.__sel = SEL;
window.__step = (n = 1, press = [], typed = '') => {
  for (let i = 0; i < n; i++) {
    if (i === 0) { press.forEach(k => { pressed[k] = true; keys[k] = true; }); typedQ = typed.split(''); }
    if (i === 1) press.forEach(k => { keys[k] = false; });
    step();
  }
  press.forEach(k => { keys[k] = false; });
  render();
};
window.__go = (scene) => { ({ title: toTitle, select: toSelect, vs: toVS, fight: startMatch })[scene](); };
requestAnimationFrame(loop);
