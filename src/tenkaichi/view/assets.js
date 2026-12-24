// Files of the 3D mode, fetched from the tenkaichi/ folder beside the page, and the head
// pictures the 2D game keeps in images/.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const FOLDER = 'tenkaichi/';
export const STALL_MS = 20000;
const LOADERS = { glb: GLTFLoader, hdr: HDRLoader, jpg: THREE.TextureLoader, png: THREE.TextureLoader };
const locate = file => (file.startsWith('images/') ? file : FOLDER + file);

function createFetcher() {
  const manager = new THREE.LoadingManager();
  async function load(file, onBytes) {
    const Loader = LOADERS[file.split('.').pop()];
    try {
      return await new Loader(manager).loadAsync(locate(file), onBytes);
    } catch (cause) {
      // the image loader rejects with a bare event, which says nothing on screen
      throw new Error(`${file} did not load`, { cause });
    }
  }
  return { load, abort: () => manager.abort() };
}

// `expired` rejects once `restart` has not been called for `limit` milliseconds
function createStallTimer(limit) {
  let timer, expire, stopped = false;
  const expired = new Promise((_, reject) => { expire = reject; });
  function restart() {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => expire(new Error(`nothing arrived for ${limit / 1000} seconds`)), limit);
  }
  function stop() {
    stopped = true;
    clearTimeout(timer);
  }
  restart();
  return { expired, restart, stop };
}

function freeTexture(texture) {
  texture.source.data?.close?.();   // models decode their pictures into bitmaps, which dispose() leaves open
  texture.dispose();
}

function freeMaterial(material) {
  Object.values(material).filter(value => value?.isTexture).forEach(freeTexture);
  material.dispose();
}

function freeMesh(node) {
  if (!node.isMesh) return;
  node.geometry.dispose();
  node.skeleton?.dispose();
  [node.material].flat().forEach(freeMaterial);
}

function freeAsset(asset) {
  if (asset.isTexture) freeTexture(asset);
  else asset.scene.traverse(freeMesh);
}

// Loads every file at once. `ready` settles with the assets under the names given in `files`;
// `dispose` frees them, also those still on the way.
export function loadAssets(files, report, fetcher = createFetcher()) {
  const entries = Object.entries(files);
  const assets = {};
  const stall = createStallTimer(STALL_MS);
  let disposed = false, arrived = 0;

  async function loadFile([name, file]) {
    const asset = await fetcher.load(file, stall.restart);
    if (disposed) {
      freeAsset(asset);
      return;
    }
    assets[name] = asset;
    stall.restart();
    report(++arrived, entries.length);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stall.stop();
    fetcher.abort();
    Object.values(assets).forEach(freeAsset);
  }

  const ready = Promise.race([Promise.all(entries.map(loadFile)), stall.expired])
    .then(() => assets)
    .finally(stall.stop);
  return { ready, dispose };
}
