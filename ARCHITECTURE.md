# Architecture

A browser fighting game in plain JavaScript and Canvas 2D. No build step, no dependencies: `index.html` opens straight from disk.

The folder layout and file naming follow [iuritorres/street-fighter-2-javascript](https://github.com/iuritorres/street-fighter-2-javascript) (`config / constants / engine / entities / scenes / state / utils`). Only the layout was borrowed, no code. That project uses ES modules; this one cannot, because browsers block modules on `file://`.

## Layout

```
index.html                 page, help styles, and the script load order
assets/
  images/fighters/         one picture per fighter
  sounds/                  optional voice and music files
src/
  index.js                 starts the game, debug hooks (loaded last)
  Game.js                  scene registry, fixed 60 Hz loop, canvas sizing
  config/                  what a person edits: characters, controls, voices
  constants/               tuning numbers and data: game, fighter, moves, poses
  utils/                   no game knowledge: math, canvas, cache, context, storage, collisions
  state/                   gameState (G), fighterState (state table), matchState (rounds)
  engine/                  input, control history, combat, camera, sound, voice, music
    controllers/           who drives a fighter: local player or CPU
  scenes/                  Title, Select, Versus, Battle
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

Every file is a classic `<script>`, so all top-level names share one global scope.

- **Load order is the dependency graph.** It lives in `index.html`. A file may use another file's names *while loading* only if that file comes earlier. Inside function bodies, order does not matter.
- **A new file must be added to `index.html`.** The tests read the same list.
- **Top-level names must be unique** across all files, or the page fails with a `SyntaxError`.

Order: config → constants → utils → gameState → engine → entities → fighterState, matchState → Game → scenes → index.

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

*Add a signature:* new file in `entities/fighters/signatures/`, a script tag after its `registry.js`, then `signature: 'key'` in `config/characters.js`. An unknown key silently falls back to `barbell`.

### Scene: `Game.js`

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
| Add a fighter | picture in `assets/images/fighters/`, entry in `config/characters.js`, check the select screen layout |
| Rebind keys | `config/controls.js` |
| Change damage or speed | `constants/moves.js` |
| Change movement or input feel | `constants/fighter.js` |
| Add an attack | `constants/moves.js`, a pose in `constants/poses.js`, the choice in `Fighter.chooseGroundMove` |
| Add a projectile | `PROJ`, `PROJECTILE_DRAWERS`, `IMPACTS` |
| Add voice or music | files in `assets/sounds/`, list them in `config/voices.js` |

## Naming

- `PascalCase.js`: a class, a scene, an overlay, or a named subsystem (`Fighter.js`, `TitleScene.js`, `Camera.js`).
- `camelCase.js`: a module of functions or data (`gameState.js`, `soundHandler.js`).
- Files in `signatures/` and `fatalities/`: named after their registry key.
- Functions start with a verb. `UPPER_CASE` for constants and lookup tables.

## Testing

```powershell
node --test
```

`tests/controls.test.js` loads every script into a sandbox with a fake canvas and drives real key events. It covers controls only: drawing, sound and layout need a browser check.

Browser console hooks: `__step(count, pressedCodes, typedText)`, `__go('title' | 'select' | 'vs' | 'fight')`, `__game`, `__chars`, `__sel`.

## Known rough edges

- `G` is one mutable global that most modules read and write.
- Dependencies between files are implicit; there are no imports to check them.
- `Fighter.js` (about 450 lines) still mixes movement, attacks, damage reactions and geometry.
- No linter or type checking.
