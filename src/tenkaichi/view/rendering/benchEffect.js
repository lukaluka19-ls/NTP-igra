// The stand-in for the heaviest ability: a wide additive beam from one fighter to the other with
// a cloud of transparent particles round it. Only the benchmark shows it.

import * as THREE from 'three';
import { createRandom } from '../../sim/random.js';
import { paintSoftDot } from '../effects/softDot.js';

const PARTICLES = 2000, CHEST = 1.2;                 // metres above the feet
const CLOUD_RADIUS = 4.5, PARTICLE_SIZE = 0.9;
const BEAM_LAYERS = [
  { radius: 3.2, opacity: 0.2, color: '#1f5fd0' },
  { radius: 1.8, opacity: 0.35, color: '#3a8dff' },
  { radius: 0.8, opacity: 0.8, color: '#cfeaff' },
];

// a tube one metre long, running along +z from the middle of the effect
function createBeamLayer({ radius, opacity, color }) {
  const shape = new THREE.CylinderGeometry(radius, radius, 1, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const material = new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  return new THREE.Mesh(shape, material);
}

// where each particle starts round the beam and along it, and how fast it streams
function scatter(random = createRandom(3)) {
  return Array.from({ length: PARTICLES }, () => ({
    angle: random() * Math.PI * 2,
    reach: random() * CLOUD_RADIUS,
    along: random(),
    speed: 0.004 + random() * 0.012,
  }));
}

function createParticles(texture) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLES * 3), 3));
  const material = new THREE.PointsMaterial({ color: '#9fd0ff', size: PARTICLE_SIZE, map: texture, opacity: 0.6, transparent: true, depthWrite: false });
  const particles = new THREE.Points(shape, material);
  particles.frustumCulled = false;       // they move every frame
  return particles;
}

function streamParticles(particles, seeds, tick, length) {
  const positions = particles.geometry.attributes.position;
  seeds.forEach(({ angle, reach, along, speed }, i) => {
    const turned = angle + tick * speed * 3;
    positions.setXYZ(i, Math.cos(turned) * reach, Math.sin(turned) * reach, (along + tick * speed) % 1 * length);
  });
  positions.needsUpdate = true;
}

export function createBenchEffect() {
  const texture = paintSoftDot(255);
  const beams = BEAM_LAYERS.map(createBeamLayer);
  const particles = createParticles(texture);
  const seeds = scatter();
  const object = new THREE.Group();
  object.add(...beams, particles);
  const target = new THREE.Vector3();

  // from, to: the feet of the two fighters
  function show(from, to, tick, isOn) {
    object.visible = isOn;
    if (!isOn) return;
    object.position.set(from.x, from.y + CHEST, from.z);
    target.set(to.x, to.y + CHEST, to.z);
    object.lookAt(target);
    const length = object.position.distanceTo(target);
    beams.forEach(beam => beam.scale.set(1, 1, length));
    streamParticles(particles, seeds, tick, length);
  }

  function dispose() {
    object.removeFromParent();
    [...beams, particles].forEach(node => {
      node.geometry.dispose();
      node.material.dispose();
    });
    texture.dispose();
  }
  return { object, show, dispose };
}
