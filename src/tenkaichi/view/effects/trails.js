// The streaks a fighter leaves in the air when it dashes, chases, is flung or flies flat out: two
// ribbons each, thin ones from a shoulder and a hip, or for a flung body two broad soft ones down its
// middle. All of them are one mesh that is rewritten for each drawing.

import * as THREE from 'three';
import { STATES } from '../../sim/states.js';
import { FLY_SPEED } from '../../sim/tuning.js';

export const TRAIL_SAMPLES = 16;       // ticks of flight a ribbon remembers
const RIBBONS = Object.freeze([        // metres to the side of the body's middle and above its feet
  Object.freeze({ side: 0.3, height: 1.4 }),
  Object.freeze({ side: -0.28, height: 0.75 }),
]);
const VERTICES = RIBBONS.length * TRAIL_SAMPLES * 2;    // of each fighter
// width: metres at its widest; spread: share of the way out to the side each ribbon keeps
const UNDER_POWER = Object.freeze({ width: 0.13, opacity: 0.85, spread: 1 });
const FLUNG = Object.freeze({ width: 0.6, opacity: 0.4, spread: 0 });
const HEAD_SAMPLES = 4;                // it comes in over these, behind the body
const FAST = FLY_SPEED * 0.8;
const COME_IN = 0.35, FADE_OUT = 0.14; // share of the way to the new strength covered each tick
const FAINTEST = 0.01;
const WHITE = Object.freeze([0.95, 0.97, 1]);

const VERTEX = `
  attribute vec4 tint;
  attribute float across;
  varying vec4 vTint;
  varying float vAcross;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vTint = tint;
    vTint.a *= smoothstep(1.5, 4.5, -seen.z);
    vAcross = across;
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = `
  varying vec4 vTint;
  varying float vAcross;
  void main() {
    float core = 1.0 - abs(vAcross);
    float alpha = vTint.a * core;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(vTint.rgb, vec3(1.0), core * core * 0.35) * alpha, alpha * 0.45);
  }`;

const createAttribute = (vertices, size) => new THREE.BufferAttribute(new Float32Array(vertices * size), size).setUsage(THREE.DynamicDrawUsage);

// two triangles for every step along every ribbon
function listFaces(fighters) {
  const faces = [];
  for (let ribbon = 0; ribbon < fighters * RIBBONS.length; ribbon++) {
    for (let k = 0; k < TRAIL_SAMPLES - 1; k++) {
      const a = (ribbon * TRAIL_SAMPLES + k) * 2;
      faces.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  return faces;
}

function createMesh(fighters) {
  const vertices = fighters * VERTICES;
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', createAttribute(vertices, 3));
  shape.setAttribute('tint', createAttribute(vertices, 4));
  const sides = Float32Array.from({ length: vertices }, (_, i) => (i % 2 ? 1 : -1));
  shape.setAttribute('across', new THREE.BufferAttribute(sides, 1));
  shape.setIndex(listFaces(fighters));
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;      // it moves all the time
  mesh.renderOrder = -1;
  mesh.visible = false;
  return mesh;
}

// how strong the ribbons of a fighter are to be, from 0 to 1
export function measureTrail({ state, pos, vel, ability }) {
  if (state === 'dash' || state === 'chase') return 1;
  if (STATES[state].motion === 'cast' && ability?.rush > 0) return 0.9;
  const speed = Math.hypot(vel.x, vel.y, vel.z);
  if (STATES[state].motion === 'thrown') return speed > FLY_SPEED ? 0.8 : 0;
  return pos.y > 0 && speed > FAST ? 0.3 : 0;
}

// fighters: how many there are
export function createTrails(fighters = 2) {
  const object = createMesh(fighters);
  const { position, tint } = object.geometry.attributes;
  // where each ribbon has been, the newest first
  const past = new Float32Array(fighters * RIBBONS.length * TRAIL_SAMPLES * 3);
  const strengths = new Float32Array(fighters);
  const isStarted = new Uint8Array(fighters);
  const colours = new Array(fighters).fill(WHITE);
  const styles = new Array(fighters).fill(UNDER_POWER);
  const along = new THREE.Vector3(), toEye = new THREE.Vector3(), aside = new THREE.Vector3();

  const locate = (fighter, ribbon) => (fighter * RIBBONS.length + ribbon) * TRAIL_SAMPLES * 3;

  function put(at, x, y, z) {
    past[at] = x;
    past[at + 1] = y;
    past[at + 2] = z;
  }

  // the newest samples are filled in along the way from the last one, one for each tick
  function remember(at, x, y, z, ticks) {
    const kept = Math.min(ticks, TRAIL_SAMPLES);
    const fromX = past[at], fromY = past[at + 1], fromZ = past[at + 2];
    past.copyWithin(at + kept * 3, at, at + (TRAIL_SAMPLES - kept) * 3);
    for (let k = 0; k < kept; k++) {
      const share = k / kept;
      put(at + k * 3, x + (fromX - x) * share, y + (fromY - y) * share, z + (fromZ - z) * share);
    }
  }

  function begin(at, x, y, z) {
    for (let k = 0; k < TRAIL_SAMPLES; k++) put(at + k * 3, x, y, z);
  }

  // where each ribbon leaves the body now: to the sides of the way it goes
  function sample(i, { pos, vel, yaw }, ticks) {
    const flat = Math.hypot(vel.x, vel.z);
    const rightX = flat > 0.001 ? -vel.z / flat : -Math.cos(yaw), rightZ = flat > 0.001 ? vel.x / flat : Math.sin(yaw);
    const { spread } = styles[i];
    RIBBONS.forEach(({ side, height }, ribbon) => {
      const out = side * spread;
      const at = locate(i, ribbon), x = pos.x + rightX * out, y = pos.y + height, z = pos.z + rightZ * out;
      if (isStarted[i]) remember(at, x, y, z, ticks);
      else begin(at, x, y, z);
    });
    isStarted[i] = 1;
  }

  function ease(i, wanted, ticks) {
    const perTick = wanted > strengths[i] ? COME_IN : FADE_OUT;
    strengths[i] += (wanted - strengths[i]) * (1 - (1 - perTick) ** ticks);
    if (strengths[i] < FAINTEST) strengths[i] = 0;
  }

  // the two edges of one ribbon, turned to face the eye and narrowing to nothing at both ends
  function writeRibbon(i, ribbon, eye) {
    const at = locate(i, ribbon), first = (i * RIBBONS.length + ribbon) * TRAIL_SAMPLES * 2;
    const [red, green, blue] = colours[i];
    const { width, opacity } = styles[i];
    for (let k = 0; k < TRAIL_SAMPLES; k++) {
      const here = at + k * 3, newer = at + Math.max(0, k - 1) * 3, older = at + Math.min(TRAIL_SAMPLES - 1, k + 1) * 3;
      const x = past[here], y = past[here + 1], z = past[here + 2];
      along.set(past[newer] - past[older], past[newer + 1] - past[older + 1], past[newer + 2] - past[older + 2]);
      const moved = along.length();
      const left = 1 - k / (TRAIL_SAMPLES - 1), head = Math.min(1, k / HEAD_SAMPLES);
      aside.crossVectors(along, toEye.set(eye.x - x, eye.y - y, eye.z - z)).normalize()
        .multiplyScalar(width / 2 * left * (0.3 + 0.7 * head));
      const alpha = moved > 0.02 ? strengths[i] * opacity * left * head : 0;
      position.setXYZ(first + k * 2, x - aside.x, y - aside.y, z - aside.z);
      position.setXYZ(first + k * 2 + 1, x + aside.x, y + aside.y, z + aside.z);
      tint.setXYZW(first + k * 2, red, green, blue, alpha);
      tint.setXYZW(first + k * 2 + 1, red, green, blue, alpha);
    }
  }

  // i: which fighter; colour: of its side; ticks: since the last call; eye: where the camera is
  function follow(i, fighter, colour, ticks, eye) {
    const isFlung = STATES[fighter.state].motion === 'thrown';
    colours[i] = isFlung ? WHITE : colour;
    // a body lying still keeps the look of the trail that is fading behind it
    if (measureTrail(fighter) > 0) styles[i] = isFlung ? FLUNG : UNDER_POWER;
    if (ticks > 0) {
      sample(i, fighter, ticks);
      ease(i, measureTrail(fighter), ticks);
    }
    RIBBONS.forEach((_, ribbon) => writeRibbon(i, ribbon, eye));
    object.visible = strengths.some(strength => strength > 0);
    position.needsUpdate = true;
    tint.needsUpdate = true;
  }

  // a new match: the fighters are somewhere else
  function clear() {
    strengths.fill(0);
    isStarted.fill(0);
    object.visible = false;
  }

  function dispose() {
    object.geometry.dispose();
    object.material.dispose();
  }
  return { object, follow, clear, dispose };
}
