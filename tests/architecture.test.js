import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const SOURCE = path.join(import.meta.dirname, '..', 'src');
const SIM = 'tenkaichi/sim/';

const readSource = file => fs.readFileSync(path.join(SOURCE, file), 'utf8');

function listSources() {
  return fs.readdirSync(SOURCE, { recursive: true }).map(file => file.replaceAll('\\', '/')).filter(file => file.endsWith('.js'));
}

function readImports(file) {
  const source = readSource(file);
  return [...source.matchAll(/(?:^|\n)import\s[^;]*?'(\.[^']+\.js)';/g)]
    .map(([, target]) => path.posix.join(path.posix.dirname(file), target));
}

// depth-first walk that returns the first chain of imports leading back to itself
function findLoop(graph) {
  const finished = new Set(), chain = [];
  function visit(file) {
    if (finished.has(file)) return null;
    if (chain.includes(file)) return [...chain.slice(chain.indexOf(file)), file];
    chain.push(file);
    for (const target of graph.get(file)) {
      const loop = visit(target);
      if (loop) return loop;
    }
    chain.pop();
    finished.add(file);
    return null;
  }
  for (const file of graph.keys()) {
    const loop = visit(file);
    if (loop) return loop;
  }
  return null;
}

// every specifier, also from re-exports, bare imports and import()
function readSpecifiers(file) {
  const matches = readSource(file).matchAll(/(?:\bfrom|\bimport\s*\(?)\s*['"`]([^'"`]+)['"`]/g);
  return [...matches].map(([, specifier]) => specifier);
}

function isAllowedInSim(file, specifier) {
  if (!specifier.startsWith('.')) return false;
  const target = path.posix.join(path.posix.dirname(file), specifier);
  return target.startsWith(SIM) || target === 'config/characters.js';
}

function listOutsideImports(file) {
  return readSpecifiers(file).filter(specifier => !isAllowedInSim(file, specifier)).map(specifier => `${file} imports ${specifier}`);
}

test('no source files import each other in a loop', () => {
  const files = listSources();
  const graph = new Map(files.map(file => [file, readImports(file)]));
  assert.deepStrictEqual(findLoop(graph), null);
});

test('the 3D rules import nothing from outside and use only seeded random', () => {
  const files = listSources().filter(file => file.startsWith(SIM));
  assert.notStrictEqual(files.length, 0);
  assert.deepStrictEqual(files.flatMap(listOutsideImports), []);
  assert.deepStrictEqual(files.filter(file => readSource(file).includes('Math.random')), []);
});
