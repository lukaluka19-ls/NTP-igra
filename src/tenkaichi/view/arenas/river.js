// The river arena: the sky, the sun, the water and everything that stands on the land.

import * as THREE from 'three';
import { createGround, createRocks, heightAt, LAND_REACH, RIVER } from './riverLand.js';
import { createTrees } from './riverTrees.js';
import { createSplav } from './splav.js';
import { createSun } from './sunlight.js';
import { paintDuskSky } from './duskSky.js';

export const RIVER_FILES = Object.freeze({
  sky: 'arena/sky.hdr',
  color: 'arena/ground_Diffuse.jpg',
  normal: 'arena/ground_nor_gl.jpg',
  arm: 'arena/ground_arm.jpg',
});

// the sky is turned half round, so its sun stands behind the camera and lights what it looks at
const SKY_TURN = Math.PI;
const SUN_IN_SKY_FILE = new THREE.Vector3(0.553, 0.743, 0.377).normalize();
const HORIZON = '#d97b78';    // the haze of the dusk sky where it meets the land

const RIPPLE_SIZE = 128, RIPPLE_METRES = 9;
// whole waves across the picture, so it repeats without a seam: [along u, along v, height]
const WAVES = [[3, 1, 1], [-2, 5, 0.6], [7, -4, 0.3], [1, 9, 0.2]];

function slopeAt(u, v) {
  let du = 0, dv = 0;
  for (const [alongU, alongV, height] of WAVES) {
    const crest = Math.cos(2 * Math.PI * (alongU * u + alongV * v)) * height;
    du += crest * alongU;
    dv += crest * alongV;
  }
  return [du * 0.05, dv * 0.05];
}

// a normal map of small ripples, painted in code
function paintRipples() {
  const pixels = new Uint8Array(RIPPLE_SIZE * RIPPLE_SIZE * 4);
  const normal = new THREE.Vector3();
  for (let i = 0; i < RIPPLE_SIZE * RIPPLE_SIZE; i++) {
    const [du, dv] = slopeAt((i % RIPPLE_SIZE) / RIPPLE_SIZE, Math.floor(i / RIPPLE_SIZE) / RIPPLE_SIZE);
    normal.set(-du, -dv, 1).normalize();
    pixels.set([normal.x, normal.y, normal.z].map(part => Math.round((part * 0.5 + 0.5) * 255)), i * 4);
    pixels[i * 4 + 3] = 255;
  }
  const ripples = new THREE.DataTexture(pixels, RIPPLE_SIZE, RIPPLE_SIZE);
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.magFilter = THREE.LinearFilter;
  ripples.minFilter = THREE.LinearMipmapLinearFilter;
  ripples.generateMipmaps = true;
  ripples.needsUpdate = true;
  return ripples;
}

function createWater() {
  const length = LAND_REACH * 2, width = (RIVER.halfWidth + RIVER.bank) * 2;
  const ripples = paintRipples();
  ripples.repeat.set(length / RIPPLE_METRES, width / RIPPLE_METRES);
  const material = new THREE.MeshStandardMaterial({ color: '#1f4a44', roughness: 0.12, normalMap: ripples });
  material.normalScale.set(0.5, 0.5);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(length, width).rotateX(-Math.PI / 2), material);
  water.position.set(0, RIVER.water, RIVER.z);
  return water;
}

function hangSky(scene, sky) {
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = paintDuskSky();
  scene.environment = sky;
  scene.environmentRotation.y = SKY_TURN;
  scene.environmentIntensity = 0.85;
  scene.fog = new THREE.Fog(HORIZON, 110, 460);
}

function prepareGroundTextures({ color, normal, arm }) {
  color.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [color, normal, arm]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
  }
}

// a changed filter only reaches the graphics card when the picture is uploaded again
function filterTextures(textures, anisotropy) {
  for (const texture of textures) {
    if (texture.anisotropy === anisotropy) continue;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
  }
}

// frees what the arena made itself; the loaded files are freed by whoever loaded them
function freeArena(scene, sun, ripples) {
  scene.traverse(node => {
    if (!node.isMesh) return;
    node.geometry.dispose();
    node.material.dispose();
    if (node.isInstancedMesh) node.dispose();
  });
  ripples.dispose();
  scene.background.dispose();
  sun.light.dispose();
}

export function buildRiver(files) {
  const scene = new THREE.Scene();
  prepareGroundTextures(files);
  hangSky(scene, files.sky);
  const sun = createSun(SUN_IN_SKY_FILE.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), SKY_TURN));
  const water = createWater();
  const ripples = water.material.normalMap;
  scene.add(sun.light, sun.light.target, createGround(files), water, createRocks(files), createTrees(), createSplav());

  function setDetail({ shadowMap, anisotropy }) {
    sun.resizeShadow(shadowMap);
    filterTextures([files.color, files.normal, files.arm], anisotropy);
  }

  return {
    scene,
    setDetail,
    follow: sun.follow,                                             // shadows are cast around this point
    floorAt: (x, z) => Math.max(0, heightAt(x, z)),                 // what the camera stays above
    animate: seconds => ripples.offset.set(seconds * 0.035, seconds * 0.012),    // the water's ripples
    dispose: () => freeArena(scene, sun, ripples),
  };
}
