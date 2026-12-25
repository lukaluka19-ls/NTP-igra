# NTP Fighting Championship

A browser fighting game whose main mode is 3D (three.js, in `src/tenkaichi/`), with the vanilla JavaScript + Canvas 2D classic game beside it. The Angular rules in the parent folder's `CLAUDE.md` do **not** apply here.

The 3D game: `npm run dev`, then PLAY or TRAINING on the title screen, or `?3d`, `?3d=<fighter key>`, `?3d&training`, `?3d&size=3` or `?3d&bench` in the address. Its controls are in README.md ("Play the 3D game"), bound in `src/tenkaichi/input/bindings.js` and listed again in the pause dialog in `index.html`: keep the three in step.

Read @ARCHITECTURE.md before changing code: layout, load order, patterns, recipes and naming.

## Rules

- `npm run build` must give a `dist/index.html` whose 2D game opens from disk: no `fetch` of local files, no dynamic `import()`, asset URLs stay relative. The 3D mode loads files, so it needs a web address.
- No dependencies without asking. three.js is the only runtime one.
- `src/classic/` (2D) and `src/tenkaichi/` (3D) import only their own folder and `src/shared/`, which imports only itself (packages aside, and the 3D game reads `tools/models/roster.json`). Only `index.js`, `Game.js` and `TitleScene.js`, the only files at the top of `src/`, know both games. `tests/architecture.test.js` checks it.
- `src/tenkaichi/` is split into `sim/`, `view/`, `input/`, `scenes/` and `abilities/`. `sim/` is pure: no three.js, no DOM, seeded random. See "3D mode" in ARCHITECTURE.md.
- ES modules with explicit imports, and no import loops.
- Put new code where ARCHITECTURE.md says it goes, and extend the existing registry or table.
- The fight must be deterministic, or online matches stop. See "Online play" in ARCHITECTURE.md.
- Count time in frames. Time buffered input with the fighter's `history.clock`, not `G.frame`.
- Do not add `shadowBlur` or new gradients to per-frame drawing; cache them with `shared/utils/cache.js`. Some menus and the body shading still use them.
- Small, verb-named functions. Comment only what the code cannot say.
- Run `npm run lint`, `npm test` and `npm run build` after changes. For anything visual, also check in a browser and keep that window in front, or the browser throttles the frame rate.
- Update ARCHITECTURE.md in the same change that alters what it describes.
