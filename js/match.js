'use strict';
// ============================================================
//  MATCH FLOW
// ============================================================
function startMatch() {
  const c1 = CHARS[SEL.p1], c2 = CHARS[SEL.cpu];
  if (!playable(c1) || !playable(c2)) { toSelect(); return; }
  G.fighters = [new Fighter(c1, 0, false), new Fighter(c2, 1, true)];
  if (c1 === c2) Object.assign(G.fighters[1].colors, { shorts: '#455a64', trim: '#ffeb3b', gloves: '#f5f5f5' });
  G.wins = [0, 0]; G.round = 1; G.newUnlock = null;
  G.scene = 'fight';
  Music.start('fight');
  startRound();
}
function rematch() {
  G.fighters.forEach(f => { f.healUsed = false; });
  G.wins = [0, 0]; G.round = 1; G.newUnlock = null;
  Music.start('fight');
  startRound();
}
function startRound() {
  G.fighters.forEach(f => f.reset());
  G.effects = []; G.projectiles = []; G.decals = []; G.combos = [null, null];
  G.phase = 'intro'; G.phaseT = 0; G.time = 60 * 60; G.winner = -1; G.finisher = -1;
  G.cam = STAGE_W / 2; G.dark = 0; G.darkT = 0; G.fat = null; G.typed = '';
  const final = G.wins[0] === 1 && G.wins[1] === 1;
  G.banner = { text: final ? 'FINAL ROUND' : 'ROUND ' + G.round, t: 0 };
  sfx('bell');
  voice(final ? 'final_round' : 'round' + G.round, final ? 'Final round' : 'Round ' + G.round, 0.8, 0.2);
}
function roundOver(winIdx, loseIdx, how) {
  G.phase = 'ko'; G.phaseT = 0; G.winner = winIdx; G.lastHow = how;
  if (winIdx >= 0) G.wins[winIdx]++;
  if (how === 'ko') {
    G.fighters[loseIdx].ko = true;
    G.slowmo = 70;
    const perfect = winIdx >= 0 && G.fighters[winIdx].hp >= MAX_HP;
    G.banner = { text: 'K.O.', sub: perfect ? 'PERFECT' : null, t: 0, big: true };
    sfx('ko');
    if (perfect) voice('perfect', 'Perfect'); else voice('ko', 'K O');
  } else if (how === 'finish') {
    G.banner = { text: 'FINISHED!', t: 0, big: true, style: 'red' };
    sfx('stinger');
  } else if (how === 'fatality') {
    G.fighters[loseIdx].ko = true;
  } else {
    G.banner = { text: winIdx < 0 ? 'DRAW' : 'TIME!', t: 0, big: true };
    voice('time', 'Time', 0.8, 0.2);
  }
}
function endMatch() {
  const wi = G.wins[0] >= 2 ? 0 : 1, wf = G.fighters[wi];
  G.phase = 'over'; G.phaseT = 0;
  const sub = G.lastHow === 'fatality' ? 'FATALITY' : G.lastHow === 'finish' ? 'FINISHED' : null;
  G.banner = { text: wf.char.name.toUpperCase() + ' WINS', sub, t: 0, big: true, stay: true, style: G.lastHow === 'fatality' ? 'blood' : 'gold' };
  voiceWins(wf.char);
  if (!wf.cpu) {
    const before = CHARS.filter(isLocked);
    totalWins++; store.set('ntp_wins', totalWins);
    const now = before.filter(c => !isLocked(c));
    if (now.length) G.newUnlock = now.map(c => c.name).join(', ');
  }
}

function updateFight() {
  if (helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  const typing = G.phase === 'finish';
  if (pressed.KeyP && !typing) { openHelp(); return; }
  G.frame++;
  if (pressed.Escape) { toSelect(); return; }
  if (pressed.KeyM && !typing) toggleMusic();

  updateEffects();
  G.shake *= 0.85; if (G.shake < 0.4) G.shake = 0;
  G.flash *= 0.88;
  G.dark += (G.darkT - G.dark) * 0.05;
  if (G.banner) G.banner.t++;
  for (const c of G.combos) if (c) c.t--;

  if (G.phase === 'over' && G.phaseT > 30 && (pressed.Enter || pressed.Space || pressed.Mouse0)) { rematch(); return; }

  if (G.hitstop > 0) { G.hitstop--; return; }
  if (G.slowmo > 0) { G.slowmo--; if (G.slowmo % 2) return; }

  const [a, b] = G.fighters;
  G.phaseT++;
  if (G.phase === 'intro') {
    if (G.phaseT === 75) { G.banner = { text: 'FIGHT!', t: 0, big: true }; sfx('stinger'); voice('fight', 'Fight!'); }
    if (G.phaseT >= 110) G.phase = 'fight';
  } else if (G.phase === 'fight') {
    if (G.phaseT > 40 && G.banner && G.banner.text === 'FIGHT!') G.banner = null;
    if (--G.time <= 0) { const w = a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1); roundOver(w, w < 0 ? -1 : 1 - w, 'time'); }
  } else if (G.phase === 'finish') {
    const fin = G.fighters[G.finisher], los = G.fighters[1 - G.finisher], target = los.char.key;
    if (!fin.cpu) {
      for (const ch of typedQ) { G.typed = (G.typed + ch).slice(-24); sfx('type'); }
    } else if (G.cpuType && G.phaseT > 45 && G.phaseT % 10 === 0 && !G.typed.endsWith(target)) {
      G.typed += target[matchProgress(G.typed, target)]; sfx('type');
    }
    if (G.typed.endsWith(target) && los.state === 'dizzy' && fin.grounded) startFatality(G.finisher);
    else if (--G.finishT <= 0) {
      los.dizzyNext = false; los.setState('fall'); los.vy = -3; los.vx = 0;
      roundOver(G.finisher, los.idx, 'ko');
    }
  } else if (G.phase === 'fatality') {
    updateFatality();
  } else if (G.phase === 'ko') {
    if (G.phaseT > 60 && G.winner >= 0) {
      const w = G.fighters[G.winner];
      if (w.grounded && ['idle', 'walk', 'crouch', 'block', 'crouchblock', 'land', 'fat'].includes(w.state)) w.setState('win');
    }
    const wait = G.lastHow === 'fatality' ? 70 : G.lastHow === 'finish' ? 200 : 190;
    if (G.phaseT === wait) {
      if (G.wins[0] >= 2 || G.wins[1] >= 2) endMatch();
      else if (G.round >= 9) { G.phase = 'over'; G.phaseT = 0; G.banner = { text: 'DRAW GAME', t: 0, big: true, stay: true }; }
      else { G.round++; startRound(); }
    }
  }

  const active = G.phase === 'fight' || G.phase === 'finish';
  for (const f of G.fighters) {
    const o = G.fighters[1 - f.idx];
    if (!active || (G.phase === 'finish' && f.idx !== G.finisher)) f.input = BLANK;
    else f.input = f.cpu ? aiThink(f, o) : readLocal(G.phase === 'finish');
  }
  a.update(b); b.update(a);
  separate(a, b);
  limitSep(a, b);
  updateProjectiles();

  // camera follows the middle of the two fighters
  const live = G.fighters.filter(f => !f.gone);
  const mid = live.length ? live.reduce((s, f) => s + f.x, 0) / live.length : G.cam;
  G.cam += (clamp(mid, W / 2, STAGE_W - W / 2) - G.cam) * 0.12;

  for (const f of G.fighters) {
    if (G.frame - f.lastHit > 40 && f.combo === 0) f.dispHp = Math.max(f.hp, f.dispHp - 0.7);
    if (f.dispHp < f.hp) f.dispHp = f.hp;
  }
}
