// Every flat effect of the fight, drawn in one call: impact rings, dust, streaks, flames and scorch
// marks. Each is a quad whose picture is worked out on the graphics card. A fixed pool that is filled
// anew for each drawing, so nothing is made while the fight runs.

import * as THREE from 'three';

export const QUAD_CAPACITY = 640;

// puff, ring, streak and flame face the camera; scorch and groundRing lie flat
export const SHAPES = Object.freeze({ puff: 0, ring: 1, streak: 2, flame: 3, scorch: 4, groundRing: 5 });

const VERTEX = `
  attribute vec3 place;
  attribute vec3 tint;
  attribute vec3 way;
  attribute vec2 extent;
  attribute vec4 look;      // opacity, shape, turn, seed
  varying vec2 vUv;
  varying vec3 vTint;
  varying vec4 vLook;
  varying float vNear;
  varying float vHeight;    // metres above the ground, of what stands up from it
  void main() {
    vUv = position.xy * 2.0;
    vTint = tint;
    vLook = look;
    float turned = look.z;
    vec4 seen;
    if (look.y > 3.5) {
      vec2 at = position.xy * extent;
      vec3 flatOffset = vec3(cos(turned) * at.x - sin(turned) * at.y, 0.0, sin(turned) * at.x + cos(turned) * at.y);
      seen = modelViewMatrix * vec4(place + flatOffset, 1.0);
    } else {
      seen = modelViewMatrix * vec4(place, 1.0);
      vec2 up = vec2(-sin(turned), cos(turned));
      float height = extent.y;
      if (look.y > 1.5 && look.y < 2.5) {
        // a streak lies along its way as the camera sees it, shorter when seen end on
        vec3 heading = (modelViewMatrix * vec4(way, 0.0)).xyz;
        float across = length(heading.xy);
        if (across > 0.0001) up = heading.xy / across;
        height = max(extent.x, extent.y * across / max(length(heading), 0.0001));
      }
      seen.xy += vec2(up.y, -up.x) * position.x * extent.x + up * position.y * height;
    }
    vNear = smoothstep(0.8, 3.5, -seen.z);     // nothing blots out the picture from right in front of it
    vHeight = look.y > 3.5 ? 1.0 : (transpose(mat3(viewMatrix)) * (seen.xyz - viewMatrix[3].xyz)).y;
    gl_Position = projectionMatrix * seen;
  }`;

// colour is written already multiplied by its opacity; "cover" is how much of what is behind it hides:
// all of it for dust, little for light
const FRAGMENT = `
  uniform float seconds;
  varying vec2 vUv;
  varying vec3 vTint;
  varying vec4 vLook;
  varying float vNear;
  varying float vHeight;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 cell = floor(p), part = fract(p);
    part = part * part * (3.0 - 2.0 * part);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), part.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), part.x), part.y);
  }

  void main() {
    float shape = vLook.y, seed = vLook.w;
    float r = length(vUv);
    vec3 colour = vTint;
    float alpha, cover;
    if (shape < 0.5) {
      float lumps = noise(vUv * 2.3 + seed * 17.0);
      alpha = smoothstep(1.0, 0.2, r + (lumps - 0.5) * 0.7);
      colour *= 0.86 + 0.24 * noise(vUv * 3.5 + seed * 31.0) + 0.1 * vUv.y;
      cover = 1.0;
    } else if (shape < 1.5 || shape > 4.5) {
      float band = seed;      // of a ring: the share of its radius that the band is wide
      alpha = smoothstep(band, 0.0, abs(r - (1.0 - band)));
      colour = mix(colour, vec3(1.0), alpha * alpha * 0.45);
      cover = 0.6;
    } else if (shape < 2.5) {
      alpha = (1.0 - smoothstep(0.1, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.0, 1.0, abs(vUv.y)));
      colour = mix(colour, vec3(1.0), (1.0 - abs(vUv.x)) * 0.6);
      cover = 0.4;
    } else if (shape < 3.5) {
      // a flame: wide low down and pointed on top, its edge torn by noise that climbs
      float climb = seconds * 2.8 + seed * 9.0;
      float lick = noise(vec2(vUv.x * 3.2 + seed * 5.0, vUv.y * 2.2 - climb)) * 0.62
        + noise(vec2(vUv.x * 7.5, vUv.y * 4.5 - climb * 1.8)) * 0.38;
      float width = mix(0.82, 0.14, smoothstep(-0.3, 1.0, vUv.y));
      float edge = abs(vUv.x) / width + (lick - 0.5) * (1.0 + vUv.y * 0.9);
      float body = (1.0 - smoothstep(0.72, 1.08, edge)) * smoothstep(-1.0, -0.6, vUv.y)
        * (1.0 - smoothstep(0.5, 1.0, vUv.y + (lick - 0.5) * 0.9));
      float rim = smoothstep(0.3, 0.85, edge);
      alpha = body * (0.22 + 0.78 * rim);
      colour = mix(colour, vec3(1.0), rim * body * 0.4);
      cover = 0.55;
    } else {
      float lumps = noise(vUv * 4.0 + seed * 13.0);
      alpha = smoothstep(1.0, 0.25, r + (lumps - 0.5) * 0.8);
      cover = 1.0;
    }
    // fades out on its way into the ground, which would otherwise cut it off along a hard line
    alpha *= vLook.x * vNear * smoothstep(0.0, 0.4, vHeight);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(colour * alpha, alpha * cover);
  }`;

function addAttribute(shape, name, size) {
  const attribute = new THREE.InstancedBufferAttribute(new Float32Array(QUAD_CAPACITY * size), size).setUsage(THREE.DynamicDrawUsage);
  shape.setAttribute(name, attribute);
  return attribute;
}

function createShape() {
  const quad = new THREE.PlaneGeometry(1, 1);
  const shape = new THREE.InstancedBufferGeometry();
  shape.setIndex(quad.index);
  shape.setAttribute('position', quad.attributes.position);
  shape.instanceCount = 0;
  return shape;
}

export function createBillboards() {
  const shape = createShape();
  const place = addAttribute(shape, 'place', 3), tint = addAttribute(shape, 'tint', 3), way = addAttribute(shape, 'way', 3);
  const extent = addAttribute(shape, 'extent', 2), look = addAttribute(shape, 'look', 4);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { seconds: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const object = new THREE.Mesh(shape, material);
  object.frustumCulled = false;       // they are all over the place
  object.renderOrder = -1;            // under the glowing dots and whatever else is see-through
  object.visible = false;
  let used = 0;

  // seconds: the fight's own clock, by which the flames climb
  function begin(seconds = 0) {
    used = 0;
    material.uniforms.seconds.value = seconds;
  }

  // shape: one of SHAPES; width and height in metres; colour: [red, green, blue] from 0 to 1. turn:
  // radians. seed: tells two of a kind apart, and of a ring is how wide its band is. Returns its place
  // in the pool for aim(), or -1 when the pool is full
  function add(kind, x, y, z, width, height, colour, opacity, turn = 0, seed = 0) {
    if (used >= QUAD_CAPACITY) return -1;
    place.setXYZ(used, x, y, z);
    tint.setXYZ(used, colour[0], colour[1], colour[2]);
    way.setXYZ(used, 0, 1, 0);
    extent.setXY(used, width, height);
    look.setXYZW(used, opacity, kind, turn, seed);
    return used++;
  }

  // which way in the arena a streak lies
  function aim(index, x, y, z) {
    if (index >= 0) way.setXYZ(index, x, y, z);
  }

  function end() {
    shape.instanceCount = used;
    object.visible = used > 0;
    for (const changed of [place, tint, way, extent, look]) changed.needsUpdate = true;
  }

  function dispose() {
    shape.dispose();
    material.dispose();
  }
  return { object, begin, add, aim, end, dispose };
}
