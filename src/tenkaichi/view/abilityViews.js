// What the signatures and supers of the two fighters draw, built from their looks when the fight
// loads, for those two only.

import * as THREE from 'three';
import { findLook } from '../abilities/looks.js';
import { STATES } from '../sim/states.js';

const isCasting = (fighter, key) => Boolean(STATES[fighter.state].casts) && fighter.ability.key === key;

function buildView(key, portrait) {
  const view = findLook(key).create?.({ portrait });
  return view ? { key, view } : null;
}

// keys: of the signatures and supers in the fight; findPortrait: the head picture of whose a key is
export function createAbilityViews(keys = [], findPortrait = () => null) {
  const distinct = [...new Set(keys)];
  const built = distinct.map(key => buildView(key, findPortrait(key))).filter(Boolean);
  const object = new THREE.Group();
  if (built.length) object.add(...built.map(({ view }) => view.object));
  const shapes = new Set(distinct.flatMap(key => findLook(key).shapes ?? []));

  // fighters: as they are to be seen
  function show({ match, fighters, heads, glows, camera, time }) {
    built.forEach(({ key, view }) =>
      view.show({ match, casters: fighters.filter(fighter => isCasting(fighter, key)), heads, glows, camera, time }));
  }

  function dispose() {
    built.forEach(({ view }) => view.dispose());
  }
  return { object, shapes, show, dispose };
}
