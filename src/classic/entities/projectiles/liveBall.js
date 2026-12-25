// Kare's ball stays in play: it bounces about, hurts whom it was sent at, and any punch or kick sends it back.

import { GROUND, STAGE_W, WALL_MARGIN } from '../../constants/stage.js';
import { HIT_RADIUS, BALL } from '../../constants/moves.js';
import { capsulesTouch } from '../../utils/collisions.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { tryHit } from '../../engine/combat.js';
import { ring } from '../effects/particles.js';
import { projImpact } from './impacts.js';

// the stage walls, or the edge of the fight so it never leaves the screen; never the camera, which is drawing only
function sideLimits() {
  const [a, b] = G.fighters, middle = (a.x + b.x) / 2;
  return [Math.max(WALL_MARGIN, middle - BALL.field), Math.min(STAGE_W - WALL_MARGIN, middle + BALL.field)];
}

function bounceAround(p) {
  p.vy += p.g;
  p.x += p.vx;
  p.y += p.vy;
  p.rot += p.vx * 0.03;
  const [left, right] = sideLimits(), floor = GROUND - p.r;
  if (p.x < left || p.x > right) {
    p.vx = p.x < left ? Math.abs(p.vx) : -Math.abs(p.vx);
    p.x = Math.min(right, Math.max(left, p.x));
    sfx('step');
  }
  if (p.y >= floor && p.vy > 0) {
    p.y = floor;
    p.vy = -Math.max(BALL.bounce, p.vy * 0.8);
    sfx('step');
  }
}

const strikes = (fighter, p) => {
  if (fighter.state !== 'attack' || fighter.attackPhase() !== 'active' || p.struck === fighter.attack) return false;
  const { limb } = fighter.attack, centre = [p.x, p.y];
  const strike = { a: fighter.strikeBase(limb), b: fighter.hitWorld(limb), r: HIT_RADIUS };
  return capsulesTouch(strike, { a: centre, b: centre, r: p.r });
};

// whoever strikes it sends it at the other one
function punt(p, fighter) {
  Object.assign(p, { struck: fighter.attack, sender: fighter, armed: true });
  p.vx = fighter.facing * BALL.returnSpeed;
  p.vy = fighter.attack.name === 'uppercut' ? -BALL.lift * 2 : -BALL.lift;
  ring([p.x, p.y], 8, 5, 12, '#ffffff');
  sfx('kickball');
}

// a hit bounces it back off the body, harmless until struck again
function hitTarget(p) {
  const target = G.fighters[1 - p.sender.idx];
  const move = { ...p.a, dmg: p.hits ? BALL.laterDamage : p.a.dmg, dirX: Math.sign(p.vx) || 1 };
  if (!p.armed || !tryHit(p.sender, target, move, [p.x, p.y], p.r)) return;
  p.hits++;
  p.armed = false;
  p.vx = -p.vx * 0.6;
  p.vy = -BALL.bounce;
}

export function updateBall(p) {
  bounceAround(p);
  for (const fighter of G.fighters) if (strikes(fighter, p)) punt(p, fighter);
  hitTarget(p);
  p.life--;
  if (p.life <= 0 || p.hits >= BALL.hits || G.phase !== 'fight') {
    projImpact(p);
    p.life = 0;
  }
}
