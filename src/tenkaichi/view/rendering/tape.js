// The picture as off a worn tape. The arena is drawn small, a few hundred lines, and shown full size
// through one pass: the colours pushed warm and dithered to a few steps, a fringe at the edges of
// things, a violet haze in the distance, scanlines and darkened corners. Tone mapping happens here too,
// since three.js leaves it out when it draws into a target.

import * as THREE from 'three';

export const TAPE_WIDTH = 480, TAPE_HEIGHT = 270;
const TAPE_LINES = 240;    // scanlines down the screen, about

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const fragmentShader = /* glsl */`
uniform sampler2D tColor, tDepth;
uniform float uNear, uFar, uScanline;
varying vec2 vUv;

const vec2 SIZE = vec2(${TAPE_WIDTH}.0, ${TAPE_HEIGHT}.0);
const vec3 HAZE = vec3(0.45, 0.22, 0.42);

vec3 colorAt(vec2 uv) {
  vec3 c = texture2D(tColor, uv).rgb;
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return pow(c, vec3(1.0 / 2.2));
}

float bayer(vec2 cell) {
  int x = int(mod(cell.x, 4.0)), y = int(mod(cell.y, 4.0));
  mat4 steps = mat4(0, 12, 3, 15, 8, 4, 11, 7, 2, 14, 1, 13, 10, 6, 9, 5);
  return (steps[x][y] + 0.5) / 16.0 - 0.5;
}

void main() {
  vec2 cell = floor(vUv * SIZE);
  vec2 at = (cell + 0.5) / SIZE;
  vec2 aside = vec2(1.0 / SIZE.x, 0.0);
  vec3 c = vec3(colorAt(at + aside).r, colorAt(at).g, colorAt(at - aside).b);
  c = clamp(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.3), 0.0, 1.0) * vec3(1.1, 0.96, 0.98);
  float depth = texture2D(tDepth, at).x;
  if (depth < 0.999999) {    // the sky is left as it was painted
    float away = 2.0 * uNear * uFar / (uFar + uNear - (depth * 2.0 - 1.0) * (uFar - uNear));
    c = mix(c, HAZE, smoothstep(15.0, 220.0, away) * 0.7);
  }
  c = floor(c * 14.0 + bayer(cell) + 0.5) / 14.0;
  c *= 0.87 + 0.13 * step(1.0, mod(gl_FragCoord.y, uScanline));
  vec2 middle = vUv - 0.5;
  gl_FragColor = vec4(c * (1.0 - dot(middle, middle) * 0.55), 1.0);
}
`;

export function createTape() {
  const target = new THREE.WebGLRenderTarget(TAPE_WIDTH, TAPE_HEIGHT, {
    type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(TAPE_WIDTH, TAPE_HEIGHT),
  });
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, depthTest: false, depthWrite: false,
    uniforms: {
      tColor: { value: target.texture }, tDepth: { value: target.depthTexture },
      uNear: { value: 0.1 }, uFar: { value: 1000 }, uScanline: { value: 3 },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  const screen = new THREE.Scene().add(quad);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // shows what was drawn into the target; camera: the one it was drawn with
  function show(renderer, camera) {
    material.uniforms.uNear.value = camera.near;
    material.uniforms.uFar.value = camera.far;
    material.uniforms.uScanline.value = Math.max(2, Math.round(renderer.domElement.height / TAPE_LINES));
    renderer.render(screen, flat);
  }

  // frees the graphics card's copies; all of it is made again when next drawn
  function dispose() {
    target.dispose();
    quad.geometry.dispose();
    material.dispose();
  }

  return { target, screen, flat, show, dispose };
}
