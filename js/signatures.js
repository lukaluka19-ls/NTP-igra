'use strict';
// ============================================================
//  SIGNATURE MOVES  (L R R L)
//  Each entry keeps together its texts, its timeline, its pose and its prop.
//  update() returns true when the move is finished.
// ============================================================
function rumble(fighter, until, every, strength) {
  if (fighter.t < until && fighter.t % every === 0) G.shake = Math.max(G.shake, strength);
}
function throwAt(fighter, frame, kind, opponent) {
  if (fighter.t !== frame) return false;
  spawnProj(fighter, kind, opponent);
  return true;
}
function trembling(speed, lean, amount) {
  return fighter => Object.assign({}, POSES.liftUp, { tA: lean + Math.sin(fighter.t * speed) * amount });
}

// ---------- PROOOBAJJ: stance -> run-up -> kick -> celebrate ----------
function setKickStage(fighter, stage) { fighter.pj = stage; fighter.pjT = 0; }
function backOff(fighter, facing) {
  fighter.vx = fighter.pjT < 14 ? -facing * 1.6 : 0;
  if (fighter.pjT >= 26) setKickStage(fighter, 1);
}
function runUp(fighter, opponent) {
  fighter.faceOpp(opponent);
  fighter.vx = fighter.facing * 10;
  if (fighter.pjT % 3 === 0) G.effects.push(dust(fighter.x - fighter.facing * 20, GROUND));
  if (Math.abs(opponent.x - fighter.x) < 150 || fighter.pjT > 55) setKickStage(fighter, 2);
}
function powerKick(fighter, opponent) {
  fighter.vx *= 0.85;
  const active = fighter.pjT >= 2 && fighter.pjT <= 10;
  if (active && !fighter.sigHit && tryHit(fighter, opponent, PROBAJ, fighter.limbWorld('fToe'), 30)) {
    fighter.sigHit = true;
    sfx('kickball');
  }
  if (fighter.pjT >= 16) setKickStage(fighter, 3);
}
function celebrate(fighter) {
  if (!fighter.sigHit) return fighter.pjT >= 10;
  if (fighter.pjT === 4) {
    fighter.vy = -12;
    popText(fighter.x, GROUND - 360, 'SIUUUU!', 54, 'white');
    say('Siuuuuuu!', 0.6, 0.9);
  }
  return fighter.pjT >= 40;
}
function updateProbaj(fighter, opponent) {
  const facing = fighter.facing;
  if (fighter.t === 1) setKickStage(fighter, 0);
  fighter.pjT++;
  if (fighter.pj === 0) backOff(fighter, facing);
  else if (fighter.pj === 1) runUp(fighter, opponent);
  else if (fighter.pj === 2) powerKick(fighter, opponent);
  else return celebrate(fighter);
  return false;
}
function runUpPose(fighter) {
  const s = Math.sin(fighter.t * 0.9);
  return Object.assign({}, POSES.dashR, { fSh: 40 - s * 50, rSh: -20 + s * 50, fEl: 60, rEl: 60, tA: 20, fTh: 40 + s * 40, rTh: -30 - s * 40 });
}
function probajPose(fighter) {
  if (!fighter.pj) return POSES.cr7;
  if (fighter.pj === 1) return runUpPose(fighter);
  if (fighter.pj === 2) return POSES.bigKick;
  return fighter.sigHit ? POSES.siu : POSES.idle;
}

function drinkBeer(fighter) {
  if (fighter.t < 75 && fighter.t % 14 === 0) sfx('glug');
  if (fighter.t === 75) {
    fighter.buff = 600;
    sfx('burp');
    G.shake = 8;
    popText(fighter.x, GROUND - 380, 'BURP! POWER UP!', 44, 'gold');
    for (let i = 0; i < 30; i++) G.effects.push(aura(fighter));
  }
  return fighter.t >= 92;
}

const SIGNATURES = {
  chair: {
    name: 'HERMAN MILLER CHAIR', shout: 'HERMAN MILLER!', voice: 'Herman Miller!', fatal: 'A giant Herman Miller chair falls from the sky',
    desc: 'Lifts a GIANT Herman Miller chair over his head and hurls it. Huge hit, knocks down.',
    ranged: true,
    update(fighter, opponent) {
      rumble(fighter, 22, 7, 2);
      if (throwAt(fighter, 22, 'chair', opponent)) sfx('bigwhoosh');
      return fighter.t >= 40;
    },
    pose: fighter => fighter.t < 22 ? trembling(1.1, -6, 2)(fighter) : POSES.throwOver,
    drawProp(fighter, hands) { if (fighter.t < 22) drawChair(hands.mid[0], hands.mid[1] - 72, -fighter.facing * 0.15, 1.5 * fighter.scale, fighter.facing); },
  },
  foosball: {
    name: 'FOOSBALL TABLE', shout: 'FOOSBALL!', voice: 'Foosball!', fatal: 'A giant foosball shot - GOOOAL!',
    desc: 'Rips a whole foosball table off the floor and throws it. Balls fly everywhere.',
    ranged: true,
    update(fighter, opponent) {
      if (fighter.t < 30 && fighter.t % 6 === 0) { G.shake = Math.max(G.shake, 3); sfx('step'); }
      if (throwAt(fighter, 30, 'table', opponent)) sfx('bigwhoosh');
      return fighter.t >= 50;
    },
    pose: fighter => fighter.t < 30 ? Object.assign(trembling(1.3, -8, 3)(fighter), { fKn: -40, rKn: -30 }) : POSES.throwOver,
    drawProp(fighter, hands) { if (fighter.t < 30) drawFoosTable(hands.mid[0] + rnd(-1, 1), hands.mid[1] - 40, fighter.facing * 0.05, 0.95 * fighter.scale, fighter.facing); },
  },
  barbell: {
    name: '200 KG BARBELL', shout: '200 KG!', voice: 'Two hundred kilos!', fatal: 'Rocket uppercut', desc: 'Lifts a 200 kg barbell and throws it.',
    ranged: true,
    update(fighter, opponent) {
      rumble(fighter, 30, 6, 2);
      throwAt(fighter, 30, 'barbell', opponent);
      return fighter.t >= 50;
    },
    pose: fighter => fighter.t < 30 ? trembling(1.3, -6, 3)(fighter) : POSES.throwOver,
    drawProp(fighter, hands) { if (fighter.t < 30) drawBarbell(hands.mid[0], hands.mid[1] - 4, 0, 0.9 * fighter.scale); },
  },
  probaj: {
    name: 'PROOOBAJJ KICK', shout: 'PROOOBAJJ!', voice: 'Prooooobaj!', fatal: 'Rocket uppercut', desc: 'Ronaldo stance, run-up and a power kick. SIUUU!',
    ranged: false, voiceRate: 0.6, voicePitch: 0.2,
    update: updateProbaj,
    pose: probajPose,
    drawProp() {},
  },
  tokens: {
    name: 'AI AMATERASU', shout: 'AMATERASU.AI', voice: 'Amaterasu', fatal: 'Rocket uppercut', desc: 'A swarm of Claude tokens. Unblockable, burns.',
    ranged: true, shoutStyle: 'red',
    update(fighter, opponent) {
      if (throwAt(fighter, 28, 'swarm', opponent)) sfx('swarm');
      return fighter.t >= 46;
    },
    pose: () => POSES.cast,
    drawProp(fighter, hands) { if (fighter.t < 30) drawSwarm(hands.front[0], hands.front[1], 6 + fighter.t, 10 + fighter.t * 0.8); },
  },
  book: {
    name: 'HISTORY BOOK', shout: 'HISTORY LESSON!', voice: 'History lesson!', fatal: 'Rocket uppercut', desc: 'Throws the HISTORY book.',
    ranged: true,
    update(fighter, opponent) {
      throwAt(fighter, 14, 'book', opponent);
      return fighter.t >= 30;
    },
    pose: fighter => fighter.t < 14 ? POSES.windBack : POSES.throwFwd,
    drawProp(fighter, hands) { if (fighter.t < 14) drawBook(hands.front[0], hands.front[1], -fighter.facing * 0.5, 0.9); },
  },
  beer: {
    name: 'BARREL OF BEER', shout: 'GLUG GLUG GLUG', voice: 'Cheers!', fatal: 'Rocket uppercut', desc: 'Drinks a barrel of beer: bigger and stronger for 10 s.',
    ranged: false,
    update: drinkBeer,
    pose: fighter => fighter.t < 75 ? POSES.drink : POSES.flex,
    drawProp(fighter, hands) { if (fighter.t < 75) drawBarrel(hands.mid[0] - fighter.facing * 8, hands.mid[1] - 22, fighter.facing * 0.9, 0.9 * fighter.scale); },
  },
};
const signatureOf = character => SIGNATURES[character.signature] || SIGNATURES.barbell;
