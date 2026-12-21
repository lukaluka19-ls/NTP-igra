# Architecture

A browser fighting game in plain JavaScript and Canvas 2D. ES modules bundled by Vite, no runtime dependencies.

```powershell
npm install       # once
npm run dev       # play while editing; the page reloads on save
npm run build     # dist/index.html, which opens straight from disk
npm test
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
  state/                   gameState (G), fighterState (state table), matchState (rounds)
  engine/                  input, control history, combat, camera, sound, voice, music
    controllers/           who drives a fighter: local player or CPU
  scenes/                  registry, Title, Select, Versus, Battle
  entities/
    fighters/              Fighter, roster, skeleton, animation, rendering
      signatures/          one file per signature move
    fatalities/            one file per fatality
    projectiles/           motion, impacts, rendering
    effects/               particles and their rendering
    props/                 static (cached) and live props
    stage/                 background painting and ambience
    overlays/              HUD, text, banners, help
tests/                     control behaviour tests
```

## How the code is wired

Every file is an ES module that imports what it uses.

- **Signatures, fatalities and scenes register themselves.** `index.js` loads those folders with `import.meta.glob`, so a new file there needs no other change.
- **Imported variables are read-only.** To reassign one, call a setter in the file that owns it (`setContext`, `setResolution`, `seedRandom`, `countWin`, `typeLetters`).
- **Import loops exist** (fighters, state and match refer to each other). Inside a loop, a top-level statement may use another module's *functions* but not its `const`, `let` or `class`: it may not exist yet. That is why `Fighter.js` calls `addAnimationMethods(Fighter.prototype)`. Using anything inside a function body is fine.

## One frame

1. `loop()` in `Game.js` collects elapsed time and runs `step()` once per 1/60 s.
2. `step()` calls the current scene's `update()`, then `clearPressed()`.
3. In a fight, `updateFight()` (`state/matchState.js`) runs the phase, the fighters, projectiles, effects and camera.
4. Each fighter gets an input object from its controller, records it, and runs its current state.
5. If at least one step ran, the scene's `render()` draws once.

Timing is counted in **frames**, never milliseconds.

## Patterns

### State: `state/fighterState.js`

`FIGHTER_STATES` has one entry per fighter state: `update`, `pose` and flags (`free`, `stunned`, `untouchable`, `passable`, `busy`, `winReady`, `trails`). Code asks `fighter.is('free')` and never keeps its own list of state names.

*Add a state:* add an entry, then call `setState('name')`.

### Strategy with a registry: signatures and fatalities

```js
registerSignature('book', {
  name, shout, voice, fatal, desc, ranged,   // texts and CPU hint
  update(fighter, opponent) {},              // return true when finished
  pose(fighter) {},
  drawProp(fighter, hands) {},
  fatality: 'foosball',                      // optional, default is 'launch'
});

registerFatality('chair', { update(fatality, facing) {}, pose(fatality) {}, draw(object) {} });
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
| Add an attack | `constants/moves.js`, a pose in `constants/poses.js`, the choice in `Fighter.chooseGroundMove` |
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

`tests/controls.test.js` builds the real bundle, runs it in a sandbox with a fake canvas and drives real key events. It covers controls and music tempo: drawing, sound and layout need a browser check.

Browser console hooks: `__step(count, pressedCodes, typedText)`, `__go('title' | 'select' | 'vs' | 'fight')`, `__game`, `__chars`, `__sel`.

## Known rough edges

- `G` is one mutable global that most modules read and write.
- Import loops between fighters, state and match (see above).
- `Fighter.js` (about 450 lines) still mixes movement, attacks, damage reactions and geometry.
- No linter or type checking.
