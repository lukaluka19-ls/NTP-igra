// How the roof's cover looks: skylight domes, lit from the floor below, that burst into glass. Each is
// the upper half of the sim's ball, which is all of it that stands above the roof.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hashSpot, mixColours, paintTexture } from './painting.js';

const AROUND = 20, UP = 6;                  // flat faces round the dome and from foot to crown
const PANES = 10, ROWS = 3, RIBS = 5;       // panes round and up; arches of steel over the dome
const WIDTH = 320, HEIGHT = 160, CURB = 22, FRAME = 4;    // texels
const STEEL = [58, 60, 76], CONCRETE = [150, 138, 156], GLASS = [52, 70, 108], LAMP = [255, 166, 84];
const DARK = [0, 0, 0];

const isFrame = (x, y) => x % (WIDTH / PANES) < FRAME || (y - CURB) % ((HEIGHT - CURB) / ROWS) < FRAME || y >= HEIGHT - FRAME;
const findPane = (x, y) => [Math.floor(x / (WIDTH / PANES)), Math.floor((y - CURB) / ((HEIGHT - CURB) / ROWS))];

// y = 0 is the foot of the dome
function paintGlazing(x, y) {
  if (y < CURB) return CONCRETE.map(part => part * (0.85 + hashSpot(x >> 3, y >> 3, 51) * 0.25));
  if (isFrame(x, y)) return STEEL;
  return mixColours(GLASS, [120, 150, 200], (y - CURB) / HEIGHT * 0.6 + hashSpot(...findPane(x, y), 52) * 0.25);
}

// the light from below is strongest at the foot, and some panes have their blinds down
function paintGlow(x, y) {
  if (y < CURB || isFrame(x, y)) return DARK;
  const rise = (y - CURB) / (HEIGHT - CURB);
  const blind = hashSpot(...findPane(x, y), 53) > 0.72 ? 0.3 : 1;
  return LAMP.map(part => part * blind * (0.82 - rise * 0.62));
}

const GLAZING = Object.freeze({ width: WIDTH, height: HEIGHT, paint: paintGlazing });
const GLOW = Object.freeze({ width: WIDTH, height: HEIGHT, paint: paintGlow });

const shapeDome = () => new THREE.SphereGeometry(1, AROUND, UP, 0, Math.PI * 2, 0, Math.PI / 2);

// every corner of the rib takes its colour from the same spot of steel
function paintSteel(geometry) {
  const uvs = geometry.attributes.uv;
  for (let i = 0; i < uvs.count; i++) uvs.setXY(i, 1 / WIDTH, 0.5);
  return geometry;
}

function shapeFrame() {
  const arches = Array.from({ length: RIBS }, (_, i) =>
    paintSteel(new THREE.TorusGeometry(1.005, 0.022, 3, 10, Math.PI).rotateY(i * Math.PI / RIBS)));
  const crown = paintSteel(new THREE.CylinderGeometry(0.09, 0.14, 0.07, 8).translate(0, 1.02, 0));
  const curb = paintSteel(new THREE.TorusGeometry(1.01, 0.035, 3, AROUND).rotateX(Math.PI / 2).translate(0, 0.13, 0));
  return [...arches, crown, curb];
}

function shapeCover() {
  const parts = [shapeDome(), ...shapeFrame()];
  const geometry = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return geometry;
}

export function createDomeCover() {
  const map = paintTexture(GLAZING);
  const glow = paintTexture(GLOW);
  const stone = new THREE.MeshStandardMaterial({
    map, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 1.15, roughness: 0.2, metalness: 0.35,
  });
  const pieceStone = new THREE.MeshStandardMaterial({
    color: '#5f95d8', emissive: '#ff8a3c', emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.8, flatShading: true,
    transparent: true, opacity: 0.72,
  });
  return {
    shape: shapeCover(),
    pieceShape: new THREE.TetrahedronGeometry(1).scale(1.2, 0.16, 0.7),    // slivers of pane
    stone,
    pieceStone,
    textures: [map, glow],
    burst: { colour: [1, 0.74, 0.42], count: 48, speed: 0.22, life: 40, size: 0.3, flash: 2, rise: -0.006 },
  };
}
