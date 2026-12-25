// The rooftop arena: a round tower in a city at the last of the dusk. Everything in it is made in
// code, so it loads no files.

import * as THREE from 'three';
import { createSun } from './sunlight.js';
import { HAZE, SKY, TO_SUN, paintSky } from './rooftopSky.js';
import { ROOF_PICTURES, paintRoof } from './rooftopTextures.js';
import { PARAPET, ROOF_RADIUS, addRoofLights, createFloor, createPaint, createRoofPlant } from './rooftopRoof.js';
import {
  addCrowns, createBeams, createBoards, createFronts, createLamps, createRooftops, createStreets, createTraffic,
} from './rooftopCity.js';
import { planCity } from './cityPlan.js';
import { createSheet, paintAhead } from './painting.js';

const SUNLIGHT = { color: '#ffa877', intensity: 2.3 };
const SKY_FILL = { sky: '#a8b2e0', ground: '#70504a', intensity: 1.5 };    // enough to read a fighter against the sun
const FOG = { near: 110, far: 620 };

function hangSky(scene, sky) {
  scene.background = sky;
  scene.environment = sky;
  scene.environmentIntensity = 1.1;
  scene.fog = new THREE.Fog(HAZE, FOG.near, FOG.far);
}

// the camera stays above the roof, also over the parapet
function measureFloor(x, z) {
  const out = Math.hypot(x, z);
  return out > PARAPET.inner - 0.5 && out < ROOF_RADIUS + 0.5 ? PARAPET.height : 0;
}

// the lights of the roof and the crowns of the buildings are of one stuff, so they are one mesh
function createNeon(buildings) {
  const sheet = createSheet();
  addRoofLights(sheet);
  addCrowns(sheet, buildings);
  return new THREE.Mesh(sheet.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}

const listTextures = material => Object.values(material).filter(value => value?.isTexture);

// everything here was made here, so all of it is freed here
function freeArena(scene, meshes, sun) {
  const geometries = new Set(meshes.map(mesh => mesh.geometry)), materials = new Set(meshes.map(mesh => mesh.material));
  const textures = new Set([scene.background, ...[...materials].flatMap(listTextures)]);
  for (const owned of [...geometries, ...materials, ...textures]) owned.dispose();
  meshes.filter(mesh => mesh.isInstancedMesh).forEach(mesh => mesh.dispose());
  sun.light.dispose();
}

// the big pictures, which would hold the page up for long if the build painted them all at once
export const prepareRooftop = () => paintAhead([SKY, ...Object.values(ROOF_PICTURES)]);

export function buildRooftop() {
  const scene = new THREE.Scene();
  const sky = paintSky();
  hangSky(scene, sky);
  const sun = createSun(TO_SUN, SUNLIGHT);
  const fill = new THREE.HemisphereLight(SKY_FILL.sky, SKY_FILL.ground, SKY_FILL.intensity);
  const roof = paintRoof();
  const buildings = planCity();
  const lamps = createLamps(buildings), traffic = createTraffic(), beams = createBeams();
  const meshes = [
    createFloor(roof, sky), createPaint(), createRoofPlant(), createNeon(buildings),
    ...createFronts(buildings), createRooftops(buildings), createBoards(),
    createStreets(), traffic.mesh, lamps.mesh, beams.mesh,
  ];
  scene.add(sun.light, sun.light.target, fill, ...meshes);

  function setDetail({ shadowMap, anisotropy }) {
    sun.resizeShadow(shadowMap);
    for (const texture of [roof.color, roof.normal, roof.roughness]) {
      if (texture.anisotropy === anisotropy) continue;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;    // a changed filter only reaches the graphics card with a new upload
    }
  }

  function animate(seconds) {
    traffic.drive(seconds);
    lamps.blink(seconds);
    beams.sweep(seconds);
  }

  return {
    scene,
    setDetail,
    follow: sun.follow,
    floorAt: measureFloor,
    animate,
    dispose: () => freeArena(scene, meshes, sun),
  };
}
