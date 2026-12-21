'use strict';
// ============================================================
//  FATALITY  (type the opponent's name during FINISH HIM)
// ============================================================
function matchProgress(typed, target) {
  for (let length = target.length; length > 0; length--) if (typed.endsWith(target.slice(0, length))) return length;
  return 0;
}
function fatalityKind(winner) {
  if (winner.sig === 'chair') return 'chair';
  if (winner.sig === 'foosball') return 'foosball';
  return 'launch';
}
function startFatality(winnerIndex) {
  const winner = G.fighters[winnerIndex], loser = G.fighters[1 - winnerIndex];
  G.phase = 'fatality';
  G.phaseT = 0;
  G.fat = { t: 0, wi: winnerIndex, w: winner, l: loser, kind: fatalityKind(winner), obj: null, hit: false };
  winner.setState('fat');
  Object.assign(winner, { vx: 0, attack: null, queue: null });
  loser.setState('victim');
  Object.assign(loser, { vx: 0, dizzyNext: false, attack: null });
  Object.assign(G, { projectiles: [], banner: null, darkT: 0.72 });
  sfx('fatal');
}
function launchLoser(loser, vy, vx) {
  loser.setState('fall');
  Object.assign(loser, { vy, vx, spin: true, ko: true, juggles: 9 });
}

// ---------- chair ----------
function flattenUnderChair(chair, loser) {
  chair.y = GROUND + 8 - 52 * chair.s;
  chair.rot = 0;
  chair.bounce = 10;
  G.fat.hit = true;
  loser.squashT = 0.16;
  loser.ko = true;
  Object.assign(G, { shake: 34, flash: 0.6, flashColor: '#fff', hitstop: 8 });
  sfx('crash');
  sfx('squish');
  sfx('heavy');
  puffDust(30, loser.x, 150);
  bleed([loser.x, GROUND - 20], 30, 1);
  bleed([loser.x, GROUND - 20], 30, -1);
  if (loser.armor > 0) { loser.armor = 0; breakArmor(loser); }
}
function dropChair(chair, loser) {
  chair.vy += 1.5;
  chair.y += chair.vy;
  chair.rot *= 0.96;
  if (chair.y + 52 * chair.s >= GROUND + 8) flattenUnderChair(chair, loser);
}
function bounceChair(chair) {
  chair.bounce--;
  chair.y -= Math.sin(chair.bounce / 10 * Math.PI) * 3;
}
function chairFatality(fatality) {
  const { t, w: winner, l: loser } = fatality;
  if (t === 10) {
    voice(winner.char.key + '_special', 'Herman Miller!', 0.9, 0.5);
    popText(winner.x, GROUND - 380, 'TAKE A SEAT...', 46, 'gold', 80);
  }
  if (t === 40) {
    fatality.obj = { x: loser.x, y: -520, vy: 4, rot: 0.35, s: 4.2 };
    sfx('bigwhoosh');
  }
  const chair = fatality.obj;
  if (chair && !fatality.hit) dropChair(chair, loser);
  if (chair && fatality.hit && chair.bounce > 0) bounceChair(chair);
}

// ---------- foosball ----------
function growBall(fatality, facing) {
  const winner = fatality.w;
  const ball = fatality.obj = fatality.obj || { x: 0, y: 0, r: 10, vx: 0, rot: 0 };
  ball.r = 10 + (fatality.t - 10) * 2;
  ball.x = winner.x + facing * (60 + ball.r);
  ball.y = GROUND - ball.r;
  ball.rot += 0.1;
}
function showerConfetti(x) {
  const colors = ['#ff1744', '#ffea00', '#00e676', '#2979ff', '#ffffff', '#ff9100'];
  for (let i = 0; i < 120; i++) {
    G.effects.push({ type: 'confetti', x: x + rnd(-200, 200), y: GROUND - rnd(200, 500), vx: rnd(-6, 6), vy: rnd(-9, -2), rot: rnd(0, 6), vr: rnd(-0.3, 0.3), life: 220, max: 220, color: colors[i % colors.length] });
  }
}
function scoreGoal(fatality, ball, facing) {
  const loser = fatality.l;
  fatality.hit = true;
  ball.vx *= 0.5;
  launchLoser(loser, -44, facing * 6);
  Object.assign(G, { shake: 30, flash: 0.7, hitstop: 10 });
  sfx('blast');
  sfx('goal');
  bleed([loser.x, GROUND - 120], 25, facing);
  sparks([loser.x, GROUND - 120], '#ffffff', 40, 15);
  popText(loser.x, GROUND - 320, 'GOOOAL!!!', 80, 'gold', 110);
  showerConfetti(loser.x);
}
function rollBall(fatality, ball, facing) {
  ball.x += ball.vx;
  ball.rot += ball.vx * 0.02;
  if (!fatality.hit && Math.abs(ball.x - fatality.l.x) < ball.r + 25) scoreGoal(fatality, ball, facing);
}
function foosballFatality(fatality, facing) {
  const t = fatality.t;
  if (t >= 10 && t < 36) growBall(fatality, facing);
  if (t === 12) voice(fatality.w.char.key + '_special', 'Foosball!', 0.9, 0.5);
  if (t === 38) {
    fatality.obj.vx = facing * 30;
    sfx('kickball');
    sfx('bigwhoosh');
  }
  if (fatality.obj && t > 38) rollBall(fatality, fatality.obj, facing);
}

// ---------- rocket uppercut ----------
function uppercutFatality(fatality, facing) {
  if (fatality.t !== 30) return;
  const loser = fatality.l;
  launchLoser(loser, -44, facing * 4);
  const point = [loser.x, GROUND - 160];
  Object.assign(G, { shake: 30, flash: 0.8, hitstop: 10 });
  sfx('blast');
  sfx('heavy');
  sparks(point, '#ffcc00', 60, 18);
  bleed(point, 25, facing);
}

const FATALITIES = { chair: chairFatality, foosball: foosballFatality, launch: uppercutFatality };
function updateFatality() {
  const fatality = G.fat, t = ++fatality.t;
  const facing = fatality.l.x > fatality.w.x ? 1 : -1;
  fatality.w.facing = facing;
  FATALITIES[fatality.kind](fatality, facing);
  if (t === 150) {
    G.banner = { text: 'FATALITY', t: 0, big: true, style: 'blood', stay: true };
    voice('fatality', 'Fatality', 0.6, 0.1);
    sfx('stinger');
  }
  if (t === 330) roundOver(fatality.wi, 1 - fatality.wi, 'fatality');
}
