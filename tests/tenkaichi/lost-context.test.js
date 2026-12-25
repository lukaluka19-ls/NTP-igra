import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { dropGpuCopies } from '../../src/tenkaichi/view/rendering/renderer.js';

function watch(thing, name, disposed) {
  thing.addEventListener('dispose', () => disposed.add(name));
  return thing;
}

test('a lost context drops every copy on the graphics card, and keeps the bitmaps open', () => {
  const disposed = new Set();
  let closed = 0;
  const scene = new THREE.Scene();
  const map = watch(new THREE.Texture({ width: 1, height: 1, close: () => closed++ }), 'map', disposed);
  const geometry = watch(new THREE.BoxGeometry(), 'geometry', disposed);
  const material = watch(new THREE.MeshStandardMaterial({ map }), 'material', disposed);
  const rocks = watch(new THREE.InstancedMesh(geometry, material, 2), 'instances', disposed);
  scene.background = scene.environment = watch(new THREE.Texture(), 'sky', disposed);

  const bone = new THREE.Bone();
  const body = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const skeleton = new THREE.Skeleton([bone]);
  body.add(bone);
  body.bind(skeleton);
  skeleton.computeBoneTexture();
  watch(skeleton.boneTexture, 'bones', disposed);

  const sun = new THREE.DirectionalLight();
  sun.shadow.map = watch(new THREE.WebGLRenderTarget(4, 4), 'shadow', disposed);
  scene.add(rocks, body, sun);

  dropGpuCopies(scene);
  assert.deepStrictEqual([...disposed].sort(), ['bones', 'geometry', 'instances', 'map', 'material', 'shadow', 'sky']);
  assert.strictEqual(sun.shadow.map, null);
  assert.strictEqual(closed, 0);
});
