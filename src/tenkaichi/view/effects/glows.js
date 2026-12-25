// Every glowing dot of the fight, drawn in one call: orbs and their trails, sparks and auras. A fixed
// pool that is filled anew for each drawing, so nothing is made while the fight runs.

import * as THREE from 'three';

export const GLOW_CAPACITY = 1280;

const VERTEX = `
  attribute vec3 tint;
  attribute float size;
  attribute float opacity;
  uniform float pixelsPerMetre;
  varying vec3 vTint;
  varying float vOpacity;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * seen;
    gl_PointSize = size * pixelsPerMetre / -seen.z;
    vTint = tint;
    vOpacity = opacity;
  }`;

// a white heart in a soft coloured halo; partly covering what is behind, so it shows against the sky too
const FRAGMENT = `
  varying vec3 vTint;
  varying float vOpacity;
  void main() {
    float fromMiddle = length(gl_PointCoord - 0.5) * 2.0;
    float halo = (1.0 - smoothstep(0.15, 1.0, fromMiddle)) * vOpacity;
    float heart = 1.0 - smoothstep(0.1, 0.45, fromMiddle);
    gl_FragColor = vec4(mix(vTint, vec3(1.0), heart * 0.8) * halo, halo * 0.75);
  }`;

const attribute = size => new THREE.BufferAttribute(new Float32Array(GLOW_CAPACITY * size), size).setUsage(THREE.DynamicDrawUsage);

function createPoints() {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', attribute(3));
  shape.setAttribute('tint', attribute(3));
  shape.setAttribute('size', attribute(1));
  shape.setAttribute('opacity', attribute(1));
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { pixelsPerMetre: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const points = new THREE.Points(shape, material);
  points.frustumCulled = false;       // they move all the time
  return points;
}

export function createGlows() {
  const object = createPoints();
  const { position, tint, size, opacity } = object.geometry.attributes;
  const drawingSize = new THREE.Vector2();
  let used = 0;

  object.onBeforeRender = (renderer, scene, camera) => {
    const height = renderer.getDrawingBufferSize(drawingSize).y;
    object.material.uniforms.pixelsPerMetre.value = height * camera.projectionMatrix.elements[5] / 2;
  };

  function begin() { used = 0; }

  // colour: [red, green, blue] from 0 to 1; metres across. Left out when the pool is full.
  function add(x, y, z, colour, metres, alpha) {
    if (used >= GLOW_CAPACITY) return;
    position.setXYZ(used, x, y, z);
    tint.setXYZ(used, colour[0], colour[1], colour[2]);
    size.setX(used, metres);
    opacity.setX(used, alpha);
    used++;
  }

  function end() {
    object.geometry.setDrawRange(0, used);
    for (const changed of [position, tint, size, opacity]) changed.needsUpdate = true;
  }

  function dispose() {
    object.geometry.dispose();
    object.material.dispose();
  }
  return { object, begin, add, end, dispose };
}
