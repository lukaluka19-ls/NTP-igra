'use strict';
// Fatality: rocket uppercut (the default).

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

registerFatality('launch', {
  update: uppercutFatality,
  pose: fatality => fatality.t < 26 ? POSES.crouch : fatality.t < 60 ? POSES.uppercut : POSES.win,
});
