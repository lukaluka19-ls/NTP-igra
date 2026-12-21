# Architecture

A browser fighting game in plain JavaScript and Canvas 2D. ES modules bundled by Vite, no runtime dependencies.

```powershell
npm install       # once
npm run dev       # play while editing; the page reloads on save
npm run build     # dist/index.html, which opens straight from disk
npm test
npm run lint
```

To share the game, send the whole `dist/` folder. Opening the root `index.html` from disk does **not** work: browsers block modules on `file://`.

The folder layout and file naming follow [iuritorres/street-fighter-2-javascript](https://github.com/iuritorres/street-fighter-2-javascript) (`config / constants / engine / entities / scenes / state / utils`). Only the layout was borrowed, no code.

## Layout

```
index.html                 page markup, one stylesheet, one script
vite.config.js             builds a classic script so dist/ opens from disk
public/                    copied into dist/ unchanged
  images/fighters/         one picture per fighter
  sounds/                  optional voice and music files
src/
  index.js                 entry: starts the game, debug hooks
  Game.js                  fixed 60 Hz loop, canvas sizing
  styles/                  main.css imports base.css and help.css
  config/                  what a person edits: characters, controls, voices
  constants/               tuning numbers and data: game, fighter, moves, poses
  utils/                   no game knowledge: math, canvas, cache, context, storage, collisions
  state/                   gameState (G), selectionState (picked fighters), fighterState (state table),
                           roundState (how a round ends), matchState (round phases)
  engine/                  input, control history, combat, camera, sound, voice, music
    controllers/           who drives a fighter: local player or CPU
  scenes/                  registry, Title, Select, Versus, Battle
  entities/
    fighters/              Fighter and its fighter*.js behaviour files, roster, skeleton, rendering
      signatures/          one file per signature move
    fatalities/            one file per fatality
    projectiles/           motion, impacts, rendering
    effects/               particles and their rendering
    props/                 static (cached) and live props
    stage/                 background painting and ambience
    overlays/              HUD, text, banners, help
tests/                     harness.js plus tests that drive the built game
```

## How the code is wired

Every file is an ES module that imports what it uses.

- **Signatures, fatalities and scenes register themselves.** `index.js` loads those folders with `import.meta.glob`, so a new file there needs no other change.
- **Imported variables are read-only.** To reassign one, call a setter in the file that owns it (`setContext`, `setResolution`, `seedRandom`, `countWin`, `typeLetters`).
- **No import loops.** `tests/architecture.test.js` fails on one. If two files need each other, move the shared part into a third, as `state/roundState.js` does for `combat.js` and `matchState.js`.

## A fighter

`Fighter.js` holds the data and the frame loop. Behaviour lives in files beside it, each exporting a plain object of methods that `Object.assign` puts on `Fighter.prototype`:

| File | Methods for |
|---|---|
| `fighterInput.js` | reading the controller and the command history |
| `fighterMovement.js` | walking, jumping, dashing |
| `fighterAttacks.js` | choosing and running attacks |
| `fighterReactions.js` | being hit, blocking, falling |
| `fighterAbilities.js` | heal, signature, throw |
| `fighterGeometry.js` | positions and hit boxes |
| `fighterAnimation.js` | poses |

## One frame

1. `loop()` in `Game.js` collects elapsed time and runs `step()` once per 1/60 s.
2. `step()` calls the current scene's `update()`, then `clearPressed()`.
3. In a fight, `updateFight()` (`state/matchState.js`) runs the phase, the fighters, projectiles, effects and camera.
4. Each fighter gets an input object from its controller, records it, and runs its current state.
5. If at least one step ran, the scene's `render()` draws once.

Timing is counted in **frames**, never milliseconds.

## Patterns

### State: `state/fighterState.js`

`FIGHTER_STATES` has one entry per fighter state: `update`, `pose` and flags (`free`, `stunned`, `untouchable`, `passable`, `busy`, `winReady`, `stars`, `trails`).

`dazed` is the long stun (stars over the head): a move or projectile with `daze: frames` in `constants/moves.js` puts the opponent in it, and hits that do not knock down keep them in it. `dizzy` is only for FINISH HIM. Code asks `fighter.is('free')` and never keeps its own list of state names.

*Add a state:* add an entry, then call `setState('name')`.

### Strategy with a registry: signatures and fatalities

```js
registerSignature('book', {
  name, shout, voice, fatal, desc, ranged,   // texts and CPU hint
  reach: [200, 520],                         // optional: CPU uses it at this distance
  update(fighter, opponent) {},              // return true when finished
  pose(fighter) {},
  drawProp(fighter, hands) {},
  fatality: 'foosball',                      // optional, default is 'launch'
});

registerFatality('chair', {
  update(fatality, facing) {},
  pose(fatality) {},
  // all optional
  rotation(fatality) {},        // radians, to tip the winner over
  draw(object) {},              // stage space; runs once fatality.obj is set
  drawScreen(fatality) {},      // over the HUD
  holdsPose: true,              // no win pose afterwards
  announceAt: 150,              // frame of the FATALITY banner
  length: 330,                  // frames until the match ends
});
```

*Add a signature:* new file in `entities/fighters/signatures/` that imports `registerSignature`, then `signature: 'key'` in `config/characters.js`. An unknown key silently falls back to `barbell`.

### Scene: `scenes/registry.js`

```js
registerScene('title', { enter, update, render });
changeScene('title');
```

Switch scenes only with `changeScene`; never assign `G.scene`.

### Controller: `engine/controllers/`

A controller is `{ isHuman, read(fighter, opponent) }` and returns an object shaped like `BLANK` (`config/controls.js`). `Fighter` does not know who drives it. Network play would be one more controller.

### Command history: `engine/ControlHistory.js`

Stores recent taps and clicks with the fighter's own clock. The clock stops during hit-stop, so buffered input does not expire while the game is frozen.

### Lookup tables

`ATTACKS` / `PROJ` (data), `PROJECTILE_DRAWERS`, `IMPACTS`, `PHASE_UPDATES`, the particle motion and drawing tables. Prefer adding an entry to adding an `if` chain.

### Sprite cache: `utils/cache.js`

Anything expensive and unchanging is painted once and then copied: `cachedSprite`, `textSprite`, `makeLayer`, `drawGlow`.

## Recipes

| Task | Touch |
|---|---|
| Add a fighter | picture in `public/images/fighters/`, entry in `config/characters.js`, check the select screen layout |
| Rebind keys | `config/controls.js` |
| Change damage or speed | `constants/moves.js` |
| Change movement or input feel | `constants/fighter.js` |
| Add an attack | `constants/moves.js`, a pose in `constants/poses.js`, `chooseGroundMove` in `fighterAttacks.js` |
| Add a fatality | new file in `entities/fatalities/`, then `fatality` and `fatal` in the signature file |
| Add a projectile | `PROJ`, `PROJECTILE_DRAWERS`, `IMPACTS` |
| Add voice or music | files in `public/sounds/`, list them in `config/voices.js` |

## Naming

- `PascalCase.js`: a class, a scene, an overlay, or a named subsystem (`Fighter.js`, `TitleScene.js`, `Camera.js`).
- `camelCase.js`: a module of functions or data (`gameState.js`, `soundHandler.js`).
- Files in `signatures/` and `fatalities/`: named after their registry key.
- Functions start with a verb. `UPPER_CASE` for constants and lookup tables.

## Testing

```powershell
npm test
```

`tests/harness.js` builds the real bundle and runs it in a sandbox with a fake canvas, driven by real key events. The tests cover controls, music tempo, fatalities and import loops. How things look and sound still needs a browser check.

Browser console hooks: `__step(count, pressedCodes, typedText)`, `__go('title' | 'select' | 'vs' | 'fight')`, `__game`, `__chars`, `__sel`.

## Known rough edges

- `G` is one mutable global that most modules read and write.
- No type checking.
