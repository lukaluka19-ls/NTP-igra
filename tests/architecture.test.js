import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import manifest from '../package.json' with { type: 'json' };

const SOURCE = path.join(import.meta.dirname, '..', 'src');
const SIM = 'tenkaichi/sim/';
const ABILITIES = 'tenkaichi/abilities/';
// what each folder of src/ may import besides the dependencies of package.json: a place ending in / is a folder,
// any other a single file. Only the files at the top of src/ may know both games
const BORDERS = {
  'shared/': ['shared/'],
  'classic/': ['classic/', 'shared/'],
  'tenkaichi/': ['tenkaichi/', 'shared/', '../tools/models/roster.json'],
};
const ENTRIES = ['index.js', 'Game.js', 'TitleScene.js'];
const TOP_OF_SOURCE = [...ENTRIES, ...Object.keys(BORDERS).map(folder => folder.slice(0, -1)), 'styles', 'assets'];
const PACKAGES = Object.keys(manifest.dependencies);

// the sim's side of the signatures and supers: the table and the <key>.rules.js files
const isAbilityRules = file => file.startsWith(ABILITIES) && /(^|[/.])rules\.js$/.test(file);
const isLooks = file => /(^|[/.])looks?\.js$/.test(file);
// strings are matched too, to be kept: the /* in a glob pattern does not open a comment
const stripComments = source => source
  .replace(/('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/.*$/gm, '$1');
// what would let two machines, or two runs, come out differently
const FORBIDDEN = /Math\.random|\b(Date|performance|document|window)\b/;

const readSource = file => fs.readFileSync(path.join(SOURCE, file), 'utf8');
const resolveFrom = (file, specifier) => path.posix.join(path.posix.dirname(file), specifier);

function listSources() {
  return fs.readdirSync(SOURCE, { recursive: true }).map(file => file.replaceAll('\\', '/')).filter(file => file.endsWith('.js'));
}

function readImports(file) {
  const source = readSource(file);
  return [...source.matchAll(/(?:^|\n)import\s[^;]*?'(\.[^']+\.js)';/g)]
    .map(([, target]) => resolveFrom(file, target));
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
// what follows the closing quote tells them from a string that ends in the word "from"
function readSpecifiers(source) {
  const matches = source.matchAll(/(?:\bfrom|\bimport\s*\(?)\s*['"`]([^'"`]+)['"`](?=\s*(?:with\b|[;),/]|$))/gm);
  return [...matches].map(([, specifier]) => specifier);
}

function isAllowedInSim(file, specifier) {
  if (!specifier.startsWith('.')) return false;
  const target = resolveFrom(file, specifier);
  return target.startsWith(SIM) || isAbilityRules(target) || target === 'shared/config/characters.js';
}

function listOutsideImports(file) {
  return readSpecifiers(readSource(file)).filter(specifier => !isAllowedInSim(file, specifier))
    .map(specifier => `${file} imports ${specifier}`);
}

// the patterns of import.meta.glob, without those that only leave files out
function readGlobPatterns(source) {
  const calls = source.matchAll(/import\.meta\.glob\s*\(\s*\[?((?:\s*['"`][^'"`]*['"`]\s*,?)+)/g);
  return [...calls].flatMap(([, list]) => [...list.matchAll(/['"`]([^'"`]*)['"`]/g)].map(([, pattern]) => pattern))
    .filter(pattern => !pattern.startsWith('!'));
}

const readPackageName = specifier => specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
const isWithin = (target, place) => place.endsWith('/') ? target.startsWith(place) : target === place;

function isAllowedAcross(file, specifier) {
  if (!specifier.startsWith('.')) return PACKAGES.includes(readPackageName(specifier));
  const target = resolveFrom(file, specifier);
  const places = BORDERS[file.slice(0, file.indexOf('/') + 1)] ?? [];
  return places.some(place => isWithin(target, place));
}

function listCrossings(file) {
  const source = stripComments(readSource(file));
  return [...readSpecifiers(source), ...readGlobPatterns(source)]
    .filter(specifier => !isAllowedAcross(file, specifier))
    .map(specifier => `${file} imports ${specifier}`);
}

test('no source files import each other in a loop', () => {
  const files = listSources();
  const graph = new Map(files.map(file => [file, readImports(file)]));
  assert.deepStrictEqual(findLoop(graph), null);
});

test('the 3D rules import nothing from outside and use only seeded random, no clock and no page', () => {
  const files = listSources().filter(file => file.startsWith(SIM) || isAbilityRules(file));
  assert.ok(files.some(isAbilityRules) && files.some(file => file.startsWith(SIM)));
  assert.deepStrictEqual(files.flatMap(listOutsideImports), []);
  assert.deepStrictEqual(files.filter(file => FORBIDDEN.test(stripComments(readSource(file)))), []);
});

test('ability rules never import looks', () => {
  const imported = listSources().filter(isAbilityRules)
    .flatMap(file => readImports(file).map(target => `${file} imports ${target}`));
  assert.deepStrictEqual(imported.filter(line => isLooks(line.split(' ').at(-1))), []);
});

test('each game imports only its own folder, what both use and packages, and what both use only itself', () => {
  const files = listSources().filter(file => !ENTRIES.includes(file));
  assert.ok(Object.keys(BORDERS).every(folder => files.some(file => file.startsWith(folder))));
  assert.deepStrictEqual(files.flatMap(listCrossings), []);
});

test('nothing but the entry, the loop, the title screen and the folders stands at the top of src/', () => {
  assert.deepStrictEqual(fs.readdirSync(SOURCE).filter(name => !TOP_OF_SOURCE.includes(name)), []);
});
