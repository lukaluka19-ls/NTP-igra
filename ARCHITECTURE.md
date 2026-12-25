# Architecture

A browser fighting game in plain JavaScript. The game PLAY and TRAINING open is in 3D (see "3D mode") and draws with three.js, the only runtime dependency. The 2D classic game beside it draws on a Canvas 2D and is what phones and disk get. Both can be played online. ES modules bundled by Vite. Online play runs on Cloudflare Workers.

```powershell
npm install       # once
npm run dev       # play while editing; the page reloads on save
npm run build     # dist/index.html, whose 2D game opens straight from disk
npm test
npm run lint
npx wrangler dev  # the built game with the room server, for online play
npm run deploy    # see README.md before the first one
```

To share the game, send the whole `dist/` folder. Opening the root `index.html` from disk does **not** work: browsers block modules on `file://`.

`src/` holds the two games, `classic/` (2D) and `tenkaichi/` (3D), and `shared/`, what both use. The folder layout inside `classic/` and `shared/` and the file naming follow [iuritorres/street-fighter-2-javascript](https://github.com/iuritorres/street-fighter-2-javascript) (`config / constants / engine / entities / scenes / state / utils`). Only the layout was borrowed, no code.

## Layout

Paths in this file start at `src/`, those in `tools/`, `tests/`, `public/` and `server/` at the root. In "3D models", "3D mode" and "3D abilities", `sim/`, `view/`, `input/`, `scenes/` and `abilities/` are the folders of `src/tenkaichi/`.

```
index.html                 page markup, one stylesheet, one script
vite.config.js             builds a classic script so dist/ opens from disk
wrangler.jsonc             Cloudflare: serves dist/ and runs the room server
server/                    worker.js (rooms) and the placeholder page for the first deploy
public/                    copied into dist/ unchanged
  images/fighters/         one picture per fighter, for the menus
  images/heads/            each fighter's head cut out of a photo, worn in the fight
  sounds/                  optional voice and music files
  tenkaichi/               files of the 3D mode: fighter models, anims.glb, arena textures, LICENSES.md
src/
  index.js                 entry: starts the game, debug hooks
  Game.js                  fixed 60 Hz loop, canvas sizing
  TitleScene.js            the title screen, above both games
  assets/fonts/            Bangers, the one face of the game, inlined by base.css
  styles/                  main.css imports base.css, help.css, title.css, online.css, touch.css and tenkaichi.css
  classic/                 the 2D game
    config/                what a person edits for the 2D game: controls, jokes, wardrobe
    constants/             tuning numbers and data: stage, fighter, moves, poses, stances
    utils/                 collisions
    state/                 gameState (G: the fight), selectionState (the 2D select's picks), fighterState (state
                           table), roundState (how a round ends), matchState (round phases), trainingState,
                           outfitState, fingerprint
    engine/                touch controls, control history, combat, camera
      controllers/         who drives a fighter: a person or the CPU
      online/              session: the 2D match's room and messages
    scenes/                Select, Versus, Battle
    entities/
      fighters/            Fighter and its fighter*.js behaviour files, skeleton, rendering, clothes
        signatures/        one file per signature move
      fatalities/          one file per fatality
      projectiles/         motion, impacts, rendering
      effects/             particles and their rendering
      props/               static (cached) and live props, Mare's glue, the winner's flag, Kumara's tiger
      stage/               background painting and ambience
        arenas/            one file per place to fight in
      overlays/            HUD, banners, help, wardrobe, arena picker
  shared/                  what both games use; it imports nothing outside this folder
    config/                what a person edits: characters, move texts, voices, rivalries
    constants/             screen size, time step, angles, the colours of the menus and the 3D HUD
    engine/                keyboard and mouse, sound, voice, music, the ?touch check
      online/              what both games' online play uses: party codes, the connection to a room, lockstep (ticks)
    overlays/              the Play online dialog, copying a field
    scenes/                the registry of screens
    state/                 appState (app: the screen, sound on, help open, mouse hover), savedState (wins and
                           settings), roster, banter
    utils/                 no game knowledge: math, canvas, cache, context, storage; lettering, the slanted slab
                           and the dusk sky behind the menus
  tenkaichi/               the 3D mode (see "3D mode")
    state3d.js             what was chosen for the 3D fight: who, where, training or not, benchmark or not; and how low it has got
    sim/                   the rules as plain data: match, movement, blows, shots, the computer opponent, training
    view/                  drawing only, in folders by what is drawn
      arenas/              arenaTable.js, then river*.js and rooftop*.js with the city, the covers, the sun and painting;
                           rockViews.js draws the cover where the sim has its rocks
      camera/              the chase camera, and the staged one for outside the fight
      effects/             shots, sparks, impacts, trails, auras, what the moves draw, and the stop on impact
      fighter/             a fighter on screen: body, clips, lean, mask, blob shadow and their part outside the fight
      hud/                 the canvas over the picture: readings, the announcer, speech bubbles and the super's card
      rendering/           the renderer, loading of files, quality levels, the frame clock and the benchmark
    abilities/             one file of rules and one of looks per signature and super, their two tables,
                           what moves of a kind share, and descriptions.js (what each does, for the menus)
    input/                 key and gamepad bindings, and the reader that turns them into the sim's input
    online/                the 3D party: its room and lobby, the match's link to the other machines, inputs on the wire
    scenes/                select3d and fight3d, registered like the 2D scenes, with their screens, cues, sounds,
                           loading, move lines and the check for whether the device can play 3D
tools/preview/             fighterLook.js for /fighter-look.html (dev only): the body standing, fighting and dressed
                           (?big=<fighter>&pose=<pose> shows one fighter close up, ?all&head=<item> every fighter in it)
tools/heads/               cuts the heads out of photos (dev only, see server.mjs)
tools/models/              builds the 3D models and clips in Blender (dev only, see README.md there), and roster.json
tests/                     harness.js and the other helpers, and the tests of both games or of neither (see "Testing")
  classic/                 tests of the 2D game alone
  tenkaichi/               tests of the 3D game alone
```

## How the code is wired

Every file is an ES module that imports what it uses.

- **The two games keep apart.** A file in `shared/` imports only from `shared/`, one in `classic/` only from `classic/` and `shared/`, one in `tenkaichi/` only from `tenkaichi/`, `shared/` and `tools/models/roster.json`; all three may import the `dependencies` of `package.json`. Only `index.js`, `Game.js` and `TitleScene.js` may know both games, and no other file stands at the top of `src/`. New code goes into the folder of the game it is for, and into `shared/` only when both use it. `tests/architecture.test.js` checks all this, re-exports, `import()` and `import.meta.glob` patterns included; who may import what is its `BORDERS` table.
- **Signatures, fatalities, arenas and scenes register themselves.** `index.js` loads those folders with `import.meta.glob`, so a new file there is loaded without being listed anywhere. The title screen stands above both games, in no such folder, and `index.js` imports it by name.
- **Imported variables are read-only.** To reassign one, call a setter in the file that owns it (`setContext`, `setResolution`, `seedRandom`, `countWin`, `typeLetters`).
- **No import loops.** `tests/architecture.test.js` fails on one. If two files need each other, move the shared part into a third, as `classic/state/roundState.js` does for `combat.js` and `matchState.js`.

## A fighter

In the 2D game, `classic/entities/fighters/Fighter.js` holds the data and the frame loop. Behaviour lives in files beside it, each exporting a plain object of methods that `Object.assign` puts on `Fighter.prototype`:

| File | Methods for |
|---|---|
| `fighterInput.js` | reading the controller and the command history |
| `fighterMovement.js` | walking, jumping, dashing, wall jumps |
| `fighterAttacks.js` | choosing and running attacks |
| `fighterReactions.js` | being hit, blocking, falling |
| `fighterAbilities.js` | heal, signature, throw |
| `fighterGeometry.js` | positions and hit boxes |
| `fighterAnimation.js` | poses |

`bodyMotion.js` is the exception: it is not mixed in, and only changes the drawing (see "Body motion").

## Bodies

In the 2D game all fighters share one body, sculpted in code; faces and colours make them different. `classic/entities/fighters/bodyShape.js` is the data: each part (torso, upper arm, forearm, thigh, shin, foot) has a width profile along its bone, muscles, grooves and the ends that fade into the next part. `bodyPainter.js` turns a part into a height map and lights it pixel by pixel. That is slow, so it is split: `formOf` (shape and light) is shared by every fighter in the same cut of clothes, and `paintPart` only puts the colours on. `paintedBody.js` caches the pictures (`cachedSprite`) and hangs them between two skeleton joints, with a second picture laid over for the light from above, so a limb is lit from the right side whichever way it points. `bodyParts.js` draws the boxing gloves (also cached) and the head: the photo cut out along the hair, ears and jaw (`head` in `shared/config/characters.js`, no background and no circle), raised a little so the neck shows, with a faint dark edge. The whole fighter is mirrored when he faces left, so a photo whose face is turned left is marked `looks: "left"` and mirrored once more: the face always turns where the fighter faces. It is drawn smaller than its hit box so the fighter reads as a man, not a bobblehead; hats and face pieces move up with it (`headLift`). A fighter without a cut-out wears the photo in an oval. Each fighter's `skin` is matched to the face photo. To see the body on its own, open `/fighter-look.html` while `npm run dev` runs.

### Clothes

Fighters are shown with nothing on while the player chooses; after picking one, the player dresses him from nothing in the wardrobe (`classic/entities/overlays/WardrobePanel.js`, phase `dress` on the select screen). The items are in `classic/config/wardrobe.js`, six slots (head, face, top, hands, bottom, feet) with a colour each, plus the stance; cloth can carry a `pattern` (stripes, hoops, tartan, dots). `classic/state/outfitState.js` cleans and cycles outfits; `SEL.outfits` holds one per side and `startMatch` copies it to `fighter.outfit`. The CPU gets a random one. Online, the outfit travels with the `pick` message and the `start` message carries both.

Clothes that hug the body (shirts, trousers, socks, shoes) are painted over the part as cloth, slightly wider than the skin, on the stretch of the bone listed in `covers` (`paintedBody.js`). A top that reaches the shoulders ends at the torso's `neckline`, high at the back and lower in front, so the back runs smoothly up to the neck. Shapes on top (hats, face pieces, hood, skirt, belt, suit, collar, zip, cape) are drawn by `classic/entities/fighters/clothes.js`. Hats and face pieces are drawn for a standard head and fitted onto each fighter's own: face pieces onto his eyes and mouth, hats onto the top of his hair and the width of his forehead (`eyes`, `mouth` and `crown` in `shared/config/characters.js`, measured on the head photo; `faceFrame` and `crownFrame` in `bodyParts.js`). The hoodie's hood is down, behind the neck, so it fits any head. The hands slot swaps the gloves for MMA gloves, taped or brass knuckles, a bat or a sword (`classic/entities/fighters/hands.js`, a weapon in the front hand); reach and hit boxes stay those of the fist. Clothes only change drawing: never read `outfit` in the fight.

The pictures do not affect hit boxes; those come from the skeleton.

## 3D models

The 3D mode draws Microsoft Rocketbox bodies moved by Quaternius clips and clips of its own. `tools/models/build.py` runs in Blender and writes `public/tenkaichi/`; the sources stay outside the repository.

- `fighters/<model>.glb` is a skinned body with WebP textures of at most 1024 px and no animations. Hair is alpha-tested (`MASK`), everything else opaque, and nothing is double sided: three.js turns the normal of a back face round, which lights the inside of a hair card as a grey strip. Each fighter has a body of his own; a fight loads the two that are in it.
- `anims.glb` holds the clips once for all bodies: `idle`, `hover`, `fly`, `run`, the blows (`jab`, `cross`, `hook`, `lowKick`, `midKick`, `highKick`, `kick`, `risingKick`, `spinKick`, `axeKick`, `smashCharge`, `smash`), the reactions (`hitHead`, `hitGut`, `hitBack`, `hitLeft`, `hitRight`, `hitDown`, `hitUp`, `launched`, `down`, `getUp`, `ko`, `block`, `dazed`), `charge`, `shoot`, `drink`, `chase`, the ones for signatures and supers (`throwOver`, `throwForward`, `cast`, `flex`, `strum`, `grab`, `held`, `slide`, `ride`), the steps on the ground (`strafeLeft`, `strafeRight`, `backpedal`) and, before and after a match, `intro`, `victory`, `defeat`. A clip turns bones and moves `Bip01 Pelvis`, nothing else, so it binds by bone name and each body keeps its proportions. Every model therefore needs the same bone names and rest pose.
- `idle`, `run`, `jab`, `cross`, `down`, `getUp` and `ko` are copied from the two Quaternius libraries (`retarget.py`, which knows how each names its bones; a `Cut` takes a stretch of a clip). `hover` and `fly` are posed by `float_clips.py`: the idle stance with the legs hanging and the arms off the body, as angles per limb (`FLOATS`), in seamless loops. `hover` is 2.6 s; `fly`, 2 s, trails the legs and draws the arms back.
- The other fighting clips are key poses in `fight_poses.py`, each saying what differs from the guard of the jab: where limbs point, what the trunk does, where a foot steps. `fight_clips.py` eases between them and bends the knees so that standing feet stay on their spot.
- The stepping loops are worked out frame by frame in `step_clips.py` (`GAITS`): the arms stay in the guard, and a planted foot travels against the body's way at the gait's `pace`, so it holds its spot when `view/fighter/clips.js` plays the clip at the speed of the body. Change a pace in both places; `tests/tenkaichi/animation.test.js` fails on a sliding foot.
- `tools/models/roster.json` says which model each fighter wears, by key.

`tests/tenkaichi/assets.test.js` checks the built files, that every model rests as the armature of the clips does, and keeps `public/tenkaichi/` under 40 MB.

## 3D mode

**Which game the title opens** (`TitleScene.js`). On a web address, with WebGL2 and a fine pointer, PLAY and TRAINING open the 3D select; from disk, without WebGL2 and where there is only a finger (a phone or tablet, or `?touch`) they open the 2D select, since the 3D fight has no touch controls. A laptop with a touch screen has a fine pointer too and gets 3D. `canPlay3d` (`scenes/canPlay3d.js`) says so for the title and for a `?3d` address alike; `isTouchDevice` only decides the 2D touch controls. PLAY, TRAINING and the switch are real buttons in `#titleButtons`, clear ones over the painted ones, placed from the same boxes (`TB`); A and Start on a gamepad press PLAY. Enter and Space on a focused button are left to it, and every other key still reaches the game (`ACTIVATION_KEYS` in `InputHandler.js`). The switch's state is in `#titleEditionState`, which describes it and is announced when it changes. Where both can run, 2D CLASSIC (key 2) turns the two buttons to the 2D game, and reads 3D GAME to turn them back; the choice lasts as long as the page. Play online leads to either game: its party's code says which (see "Online play"). `tests/tenkaichi-routing.test.js` covers each case.

A `?3d` address opens the fighter select directly. `?3d=<fighter key>` picks who you are and goes straight into the fight against rajs, and so does `&bench` (djox unless named). A device that cannot play 3D (see above) gets the 2D game, and a `?3d` address joins no online room. `&size=2` or `3` makes it a fight of two or three a side, the other places drawn from the roster; training is always one against one. An `&arena=` or `&size=` that is not known is ignored. You fight the computer in the arena chosen on the select, among its cover; the river unless another was chosen, and `&arena=river`, `rooftop` or `random` in a `?3d` address chooses too; `&training` in the address, or the box on the pause screen, turns it into training. Choose fighters on either screen goes back to the select, training or not. Quit on the pause screen, Title on the end screen and Escape on the select return to the title; so does Escape or the gamepad's Back while there is no fight to pause (loading, an error, the benchmark's report).

Movement is locked on to the opponent. With no up or down, forward (and a dash) follows the line to them, height included, and ends level with them, a body short. Holding up or down as well takes you over or under: once near and clear of their body, you carry on past (`heading` holds while forward is held, also with up or down let go). Running into them stops you without pushing them, and a fighter never turns faster than `MAX_TURN`.

`src/tenkaichi/` is split by what a file may know:

| Folder | Holds |
|---|---|
| `sim/` | the rules. Pure: no three.js, no DOM, no `Math.random` (use `createRandom`), fixed 60 Hz step. It imports nothing outside `sim/` but `shared/config/characters.js` and the rules of the abilities, and `tests/architecture.test.js` enforces that |
| `view/` | drawing with three.js, and the HUD on a canvas over it. It reads the sim and never changes it. A file goes in the folder below for what it draws |
| `view/arenas/` | the places to fight in, their table and their cover (`rockViews.js`) |
| `view/camera/` | where the picture is seen from |
| `view/effects/` | what is drawn besides the bodies, the arena and the HUD: shots, blows, auras, trails and what the moves draw |
| `view/fighter/` | a fighter's body and how it is posed |
| `view/hud/` | what is drawn on the canvas over the picture, and the announcer |
| `view/rendering/` | what draws any picture: the renderer, loading of files, quality and the benchmark |
| `input/` | `bindings.js`, and `readInput.js`, which turns keyboard and gamepad into the sim's input object |
| `scenes/` | the screens, registered through `shared/scenes/registry.js` and loaded by `index.js`; what the screens need without a page: the flight, its cues, the replay and the lines |
| `online/` | playing with others: `party.js` is the room and the way into a match and back, `lobby.js` who is in it as plain data, `matchLink.js` the inputs of everyone tick by tick, `wire.js` an input as numbers |
| `abilities/` | the signatures and supers, rules and looks apart (see "3D abilities"), and `overtime.look.js`, the words and colour of a power-up that is no fighter's move |

- **The select** (`select3d`) is a modal `<dialog>` over the 2D canvas, with the fighters in a listbox: first yours, then the rest of your side, then the opponents, any but yours by Random too. How many on a side is a group of radio buttons (X on a gamepad goes round it), and changing it keeps the picks that still have a place. `scenes/picking.js` is the choosing as plain data (cursor, places, Random, size), `scenes/selectScreen.js` shows it and takes mouse, keyboard and gamepad, and `scenes/select3d.js` registers the scene and builds a button per fighter. They go to `state3d.keys`, your side first, `state3d.isTraining` says whether it is training and `state3d.arena` where (`state3d.js`); `fight3d` reads all three. The arena is a group of native radio buttons under the fighters (River, Rooftop city, Random): Tab reaches it and the arrows move within it, and Y on a gamepad goes round it. A fighter who is not `playable()` is shown but refused, and Random never draws them. The preview is the head picture, not the model, so that moving the cursor loads nothing and cannot stutter. Under it, and on the pause dialog for both fighters, a line says what each signature and super does (`scenes/moveList.js`, from `abilities/descriptions.js`); a fighter button is described by those under the picture. `showModal()` focuses the first button unless one is marked `autofocus`, so the one under the cursor is.
- **It loads files** from `tenkaichi/` and the head pictures from `images/heads/`, beside the page (`view/rendering/assets.js`), so it needs a web address: from disk it shows the error screen. It is part of the same single script as the 2D game, with no dynamic import.
- **Nothing 3D runs at load.** `view/rendering/renderer.js` makes the `WebGLRenderer` on first use, because the 2D game does not need one and the test harness has no WebGL. `fit()` in `Game.js` calls its `resize()`; it draws at the height of the quality level, and at less in a smaller window.
- **The scene** `fight3d` hides `#game` and shows `#view3d` (WebGL), `#hud3d` (2D, over it) and, while loading or in trouble, the DOM panel `#load3d`. Its phases are loading, ready and error. `update` moves the sim one tick; `render` draws where it got to, without interpolating, and advances animations and the camera by the ticks since the last picture.
- **Input.** The reader is asked on every tick, also while paused, loading or without a graphics context (`pilotFlight`), so that a button pressed meanwhile is not new afterwards and a double tap does not span the gap.
- **Pause and end screens** (`scenes/matchScreens.js`) are two modal `<dialog>`s, `#pause3d` (Resume, Restart, Choose fighters, Quit, both fighters' moves, the training box with its dummy modes, and the controls) and `#end3d` (who won, Rematch, Watch the ending, Choose fighters, Title). Which one is up follows from the flight: ended (`END_TICKS` after the result), paused, or neither; none while `#load3d` is up or the ending is being seen again, so only one screen ever shows. P, Escape, the gamepad's Start or Back and the window losing focus pause; a finished match cannot be paused. In a dialog Escape resumes (on the end screen it leaves), P and M work, and on a gamepad A presses the focused button, box or radio button, the D-pad or left stick moves the focus, the right stick scrolls (`readScroll`; only buttons, boxes and radio buttons take the focus, so what stands below them is reached that way) and Start or Back resume. From 900 px of width the pause dialog is two columns, the moves and training beside the controls, so that it fits a 720-line window. Keys pressed inside a dialog never reach the game, so the dialogs listen themselves. A held key's repeats of Space, Enter and Escape do nothing there, and for its first 0.3 s (`QUIET_TICKS`) the end screen ignores Space, Enter, the gamepad's A and mouse clicks, so that the fight's last presses choose nothing. `scenes/flight.js` holds the match, who plays the opponent, the paused flag and the cues; `restartFlight` is both Restart and Rematch, and `switchTraining` starts a match of the other kind that waits for Resume. Restart and Rematch keep the kind and the dummy mode.
- **The end** is called like in the 2D game: "K O", "Perfect" or "Time" when the result falls (the `over` cue), the winner's name with the end screen (`announceWinner`). The fight music goes on. It speeds up as in the 2D game while someone has a quarter of their health or less and there is no result yet: the scene notes `state3d.lowestShare` on every tick (`measureLowestShare`), and its `isTense` reads it (see "Scene: `shared/scenes/registry.js`").
- **The entrance.** The first match of a flight waits `INTRO_TICKS` (5 s) while each side steps up for the camera and one of it says a line, with only their names and a speech bubble on the HUD (`readEntrance`). The flight's clock runs on, so the bodies move; the match does not. Any key, mouse or gamepad button skips it (`hasSkipPress`, `createSkipPress`), except those that pause, M and the browser's and system's keys (`SYSTEM_KEYS`); the press reaches no fighter, since the match does not move on that tick. A rematch, a restart and `&bench` have none (`openFlight`).
- **More than two** (`scenes/fight3d.js`). The camera, the big plates and the marks are for a pair, `pickPair()`: whoever is shown and their target. Shown is your own fighter (`flight.own`), or, `scenes/watching.js`, a teammate once yours has been out for a moment; the target buttons then change whom you watch. As either changes the camera swings over in 40 ticks (`turnTo`), or cuts with reduced motion. The rest have small plates under the clock and names over their heads, blue for yours and red for theirs, with "(ally)" in words, and the target has an arrow; a fighter chosen twice is numbered. `Tab` is kept from moving the focus only while the fight itself has the keys, never in a dialog. A change of target goes to `#say3d` too. The announcer tells of low health only for the last one standing of a side, and says when one of several is down. `pickChampion` (`sim/teams.js`) is who stands for the winning side at the end, and `flight.finale` the two of the last blow, whom the replay shows.
- **Lines** (`scenes/talk.js`, texts in `shared/config/rivalries.js`). The entrance uses the VS screen's talk (`banterOf`), picked by the match's seed. Whoever opens it steps up first: the opponent in a pairing with no talk of its own, the first named in a rivalry. In a team fight the first of each side talks. The winner's line (`WINS`) is a bubble once the camera has closed in. Bubbles are on the canvas, so the same words go to `#say3d`, a hidden live region, and the winner's into the end dialog's description; both are spoken too.
- **The replay** (`scenes/replay.js`). The flight keeps a tape: the seed and both fighters' input of every tick up to the result. Watch the ending makes the match anew from it (`createSeededMatch`), runs it unseen to `REPLAY_BEFORE_TICKS` before the result and shows the rest at half speed (`REPLAY_SLOWNESS`), in `flight.replay`, while the flight itself stands. The scene draws `pickShown()`, which is the replay while there is one, with the staged camera side on to both (`showExchange`) and no announcer; the replay has its own cue queue. A clash in it is shown and told without the word to press (`readClash` and `describeClash` with `isReplay`), its meter above the replay's mark. Any key, mouse or gamepad button but M ends it (`hasReplaySkipPress`, those that pause included). Coming back, the flight's cues only say `newMatch` (`refresh`), so nothing is told twice. It relies on the sim being deterministic; `tests/tenkaichi/presentation.test.js` compares the two ends. Training has no result, so no replay, and nothing is taped there.
- **Seeds and rocks.** Every match gets a new seed from the scene, which also scatters its rocks (`scatterRocks`). Random draws its arena when a flight is prepared, and rematches and restarts stay in it. With `&bench` the seed stays the same.
- **Cues.** The sim clears `match.events` every tick and may run several ticks for one drawing, so after each step `scenes/cues.js` queues the events, plus `began` (a new state or blow), `healed`, `charging`, `over` and, for a body leaving or meeting the ground, `tookOff`, `landed` and `crashed` (a thrown one coming down, with the height it came down on; a slam's bounce counts, marked `isSlam`), which the sim keeps no event of. Each drawing takes the queue once and hands it to the sounds, the effects and the camera. A new match queues `newMatch`.
- **Sounds** (`scenes/soundCues.js`) are a table from cue to the shared `sfx` and `voice`.
- **The announcer** (`view/hud/announcer.js`) reads the match and the cues and says what is worth a line across the screen (`LINES`: the start, the first hit, a counter (no more than one in 3 s), a perfect block, a broken guard, low health, the last half minute, a long combo once it is over), most of them spoken too (`speakLine`), but never over the call of a signature or super. In training it remarks only on blocking, and once there is a result it is silent. Add a line to `LINES` and a rule that says it.
- **The panel.** Its status line is a live region, written a moment after the panel appears so that it is read out. Retry leaves the focus on that line: a held Enter must not press a button.
- **Loading** fails after 20 s in which nothing arrives. `startLoad` (`scenes/loadAttempt.js`) throws away a load that ends after the player left.
- **Leaving** frees what was loaded and what the arena made; the renderer stays for the next time.
- **A lost graphics context** stops the drawing and says so until it is restored. `dropGpuCopies` (`view/rendering/renderer.js`) disposes what the scene had on the graphics card, which three.js uploads again afterwards; without that, disposing it later logs a warning for every old object. It disposes what hangs on the scene's nodes, its background and its environment, so keep GPU resources there.
- **Controls.** `input/bindings.js` has the keys, mouse and gamepad buttons, and the pause dialog in `index.html` lists them for the player; keep the two in step. `readInput` fills the sim's held fields (`meleeHeld`, `shotHeld`, `charge`, `block`, `dash`) and the fresh ones (`melee`, `kick`, `shot`, `blockTap`, `dashTap`, `heal`), which are true on the tick a button goes down; a dash tap chases a launched opponent; `signature` and `super` are fresh ones too, and a binding that lists two pad buttons (LT and RT for the super) wants both down. A double tap of a direction dashes (`DOUBLE_TAP_TICKS`). Clicks on the panel and the dialogs are not the game's. M turns the music on or off, also while paused. A pad with the standard layout is used before any other, and pad buttons that open or work a menu count only when they go down (`createFreshPress`, `createMenuReader`). The keys come from `shared/engine/InputHandler.js`; the sim dashes on `input.dash` alone, at the opponent when no direction is held, so a double tap keeps `dash` true while the direction is down.
- **A fighter on screen** (`view/fighter/fighterView.js`) is its own `SkeletonUtils.clone` of the model `tools/models/roster.json` gives. `view/fighter/clips.js` says which clip each sim state and each blow plays, how fast it fades in (2 ticks for blows and hits) and how its time goes: looping, once and holding the last pose, or set from the sim. A blow's time comes from the sim's tick, so that the fist or the foot is out while the blow can land (`out` in `BLOWS`). A clip that plays once starts again whenever `fighter.action` rises, fading from the take before. A hit bends the body the way it is sent (`fighter.struckWay` against its yaw): `hitBack` when struck in the back, `hitLeft`, `hitRight`, `hitDown` or `hitUp`; from the front `hitHead` and `hitGut` take turns. On the ground a body runs when it moves forwards, backs off with `backpedal` and goes sideways with `strafeLeft` or `strafeRight`, always at the pace of the ground (`STEPS`). A part outside the fight (`intro`, `victory`, `defeat`) takes the place of the state's clip (`PART_CUES`). A new state, blow or part needs a row there. The spinning kick is the drawn body going once round over its startup (`findTurn`), not with reduced motion. An aimed smash is drawn as the blow that goes its way (`AIMED_BLOWS`: the kick upwards, the hook aside, the smash itself downwards), the blast as `shoot`, and a throw as `grab` while it reaches or misses and `throwOver` once it holds. A signature or super plays what its look's `pose` says (`ABILITY_CUES`), is turned as its `turn` says (`findTurn`), one held is turned as the holder's `carried` says (`findCarry`), and a power-up's size is eased in here. Shared geometry and materials are freed with the loaded files; the view frees only its skeleton, mask and shadow. three.js renames bones on load: `Bip01 Head` is `Bip01_Head`.
- **Parts outside the fight** (`view/fighter/restAfterResult.js`). `pickPart` names them: `intro` for the side whose turn it is in the entrance, `victory` and `defeat` by side once there is a winner. After the result whoever is not thrown or down is drawn standing or hovering, with no lean, glow or shield, since the sim leaves them as they were; a floored winner gets up, a floored or knocked out loser lies on, and a draw has no parts.
- **Leaning** (`view/fighter/lean.js`). A body in the air tips about its hips the way it moves against the way it faces, forwards, back or sideways: 20 degrees at flying speed, 50 in a dash, eased. It stays upright on the ground, hovering, rising and diving, and in every state but free flight and the chase (the clips pose thrown and fallen bodies themselves). Only the drawing leans: the sim and the blob shadow do not.
- **The mask** (`view/fighter/mask.js`) is the fighter's head cut-out on a card in front of the head bone, with a cream edge, a brown back and an elastic band. The photo is never mapped onto the 3D face. A fighter without a head picture gets none.
- **The camera** (`view/camera/chaseCamera.js`) sits behind and above your fighter, aimed along the line to the opponent rather than the way your body faces (it holds its direction while one is over the other). In a team fight it keeps both under the readings across the top (`ceiling`). It stands further to the right as the two close in (`CLOSE_SHOULDER`), so that your own back does not hide the exchange, and backs off until both are in frame at any height difference. It swings no faster than `SWING_SPEED`, eases back while someone is launched or chasing, stays above the ground, and on heavy blows shakes a little (`JOLTS`) and zooms in for a moment (`PUNCHES`, a row for each cue). A move can have it roll the view, as the arena lift does (`tilt`). With reduced motion it does not lag, swing, shake, zoom or roll.
- **Outside the fight** `view/camera/stagedCamera.js` has the camera instead, without any shake or zoom. In the replay it stands side on to the two, swings round and closes in gently, backs off at once, and with reduced motion holds still until one is about to leave the picture. In the entrance it looks at the fighter from the front, drifting round and in; the mask is flat, so the entrance stays within 22 degrees of the front. After a result with a winner the chase camera sees the last blow out (`HOLD_TICKS`), then this one moves round to the winner's front and frames them between the readings and the end screen, at any height; it takes a side from which neither a rock nor the other body is in the way, the nearest to the front first (`CLOSING_ANGLES`). With reduced motion both cut to a still shot. The arrow and the combos are left out, and the banner moves up.
- **Effects** (`view/effects/effects.js`) read the match and the cues. Everything has a fixed pool and nothing is made while the fight runs:
  - orbs, sparks and glows are points of one pool, filled anew for each drawing (`view/effects/glows.js`, one draw call); sparks come from a fixed pool (`view/effects/sparks.js`, a row of `BURSTS` for each cue);
  - every flat thing is a quad of one instanced mesh whose picture the shader works out (`view/effects/billboards.js`, `SHAPES`, one draw call). What stands up from the ground fades out on its way into it;
  - what a blow or a hard landing throws up (shock rings, lines, dust in the arena's colour, a scorch mark) is a row of `RECIPES` or a case of `react` in `view/effects/impacts.js`;
  - `view/effects/wake.js` stirs speed lines and dust from a fighter's own motion, and `view/effects/aura.js` draws the flames of one charging, drinking, winding up a smash or powered up;
  - the ribbons behind a dash, a chase, a flung body or one flying flat out are one mesh (`view/effects/trails.js`; `measureTrail` says who leaves one).

  With reduced motion there are no speed lines, and the flames stand still. `view/effects/maneuvers.js` draws the ring of a shove, the steam of overtime (in place of a power-up's flames) and the two shots of a clash; with reduced motion the ring is at full size at once, the steam stands, the meeting point stays in the middle, and the bursts of a reply, overtime and clash are left out. A blocking fighter holds a shield and a powered-up one glows in the colour of the move. What the moves themselves draw comes from `view/effects/abilityViews.js`. The one thing that tints the whole picture is the short flash of a look with `flash` (`createFlashBoard` in `view/hud/hudReadouts.js`): at most three a second, and none with reduced motion.
- **Hit-stop is only seen** (`view/effects/hitStop.js`). On a blow the sim runs on as before; for a few ticks (`STOPS`) the view holds the pose of the one hit, after moving them into their reaction, shudders them and lights them up, and holds the pose of a striker close by. With reduced motion the pose still holds, without shudder or light.
- **Cover** (`view/arenas/rockViews.js`) is drawn where the sim has its rocks, as one instanced mesh; one that hides a fighter from the camera is moved to a see-through mesh, and a broken one bursts into pieces. What it looks like is the arena's (`rockCover.js`: the river's boulders; `domeCover.js`: lit skylight domes that burst into glass), and must fit the sim's ball: a radius of 1 before it is scaled. A look may bring its own `burst` of sparks for the breaking, and `textures` it painted, which are freed with the views.
- **Shadows.** The sun's shadow box follows whoever the staged camera shows (`takeShot`), otherwise the player; `view/fighter/blobShadow.js` puts a soft patch under anyone in the air, so height can be read.
- **An arena** is a `scene`, `follow(point)` for the shadow box, `floorAt(x, z)` for the camera, `animate(seconds)` (left out with reduced motion), `setDetail({ shadowMap, anisotropy })` and `dispose()`. The ground, a mesh named `ground`, is flat at height 0 inside the sim's `ARENA_RADIUS`; inside it there is only flat paint and light, and everything else stands outside. Keep it under 100k triangles and 40 draw calls; `tests/tenkaichi/arena.test.js` checks every arena in the table. The whole frame is to stay under 200k triangles and, one against one, 60 draw calls with two moves at their busiest, which leaves an arena about 15 draw calls (six bodies on the river took up to 65, and 160k triangles, as measured in one 3v3), so merge what shares a material and instance what repeats.
- **The table** (`view/arenas/arenaTable.js`) gives each arena its `label`, the `files` it loads, `build(loaded)`, the look of its `cover` and the colour of its `dust`, and, where building is slow, a `prepare()` that does ahead of `build`, while the loading panel is up, what would hold the page up. To add one, add a row: the select screen, the address and the tests follow.
- **The river** (`river.js`) is built from Poly Haven textures and a sky file, which lights it while a dusk sky painted in code (`duskSky.js`) is what is seen, with rocks and groves of trees (`riverTrees.js`) round the fighting ground, each of them one instanced mesh.
- **The rooftop city** (`rooftop.js`) loads nothing: it is built in code at dusk, with every picture painted in code (`painting.js`; `rooftopSky.js`, `rooftopTextures.js`, `rooftopSigns.js`). A picture is `{ width, height, paint }` declared once: its texels are kept from the first painting, and each fight makes new textures of them. The big ones are painted before the build in slices of a few milliseconds (`paintAhead`). The fight is on the flat top of a tower (`rooftopRoof.js`) with a parapet outside the circle, which `floorAt` holds the camera above. `cityPlan.js` is where the buildings stand, as plain data with a fixed seed, and `rooftopCity.js` builds them 80 m down to the streets; near the tower none reaches roof height. Its boards name only made-up places. The warning lamps, traffic and searchlights move.

### Quality and speed

`view/rendering/quality.js` holds the levels, cheapest first: 576, 720, 900, 1080 and 1440 lines, the shadow map's size (up to 4096) and the ground's anisotropic filtering. It starts at 720 and is fed the time between drawn frames (`view/rendering/frameClock.js`). Those are the frames drawn, so on a screen faster than 60 Hz they are uneven (11 and 22 ms at 90 Hz); it therefore judges their average over each second. A second averaging over 18.5 ms drops a level, ten calm seconds in a row raise it, and a level that was raised to and failed stays off until the page reloads. One interval counts for at most 50 ms, so a stutter does not drop a level. Frames after a pause, loading or a lost context are not counted. `?quality=0` to `4` fixes the level. The level's lines are those of the canvas, which the scanlines are drawn at; the arena itself is always drawn at 270.

**The tape look** (`view/rendering/tape.js`). `drawView` draws the arena into a 480 by 270 target and shows it through one full-screen pass: colours pushed warm and dithered to a few steps, a red and blue fringe, a violet haze by depth, scanlines and darkened corners. The pass does the tone mapping, since three.js leaves it out when it draws into a target, and shaders are compiled with the target bound. The sky is left out of the haze: what glows against it writes no depth. The HUD is its own canvas above, so it stays sharp. `readDrawStats` counts the arena alone, not the pass.

**A super's card** (`view/hud/cutIn.js`) slides in as one begins, with the caster's head and the call, and the arena dims for under a second. It is all on the HUD canvas: the sim does not pause, the camera does not cut and the 3D scene gets no draw call. The card takes a slot clear of every fighter's box (`view/hud/screenBoxes.js`), the arrow, the other card and, in a replay, the hint; it moves when one of them comes its way and is left out when no slot is free. The slots are below the plates, combos and calls. With reduced motion it neither slides nor dims. `view/hud/comic.js` paints the card, the speech bubbles and the dimming, which leaves the fighters lit.

`view/hud/hud.js` draws on `#hud3d` in the manner of a comic strip, and over a clash its meter (each side's presses as numbers, a mark that moves, who is ahead in words and the time left; `readClash`), which `fight3d` also puts into words for a screen reader (`describeClash`) and keeps the supers' cards clear of: for each fighter three health segments of 50, energy with marks at 50 and 100, guard once some is gone, what is on a fighter for a while (a power-up, a flood they are in, a burn, a heavy head, swapped controls, a daze whose look has a word for it) with its seconds (`listBadges`), and the corba in words, each written out as well as coloured, in an ink outline or on a light slab; the clock, combos with their damage, "K.O." or "TIME!", an arrow with the distance to an opponent out of the picture, what a fighter calls out as a move begins, the announcer's line (which comes in large and shrinks into place, unless motion is reduced), and, only with `&bench` or `?quality=`, the quality and frame rate small in a corner. Its slabs, lettering and colours are the shared ones (see "Look"). In training, `TRAINING` and four lines (the dummy mode, the last combo, the best, how to end a string) take the clock's place; a combo that was over within its tick, as a sweep of the barbell, is read from `fighter.lastCombo`. What it works out first (segments, clock, how long a combo stays up, where the arrow goes) is in `view/hud/hudReadouts.js`, which tests import.

`?3d&bench` flies and fights a scripted minute (`scriptInputs` in `view/rendering/bench.js` drives both fighters), once: fights started after it are ordinary ones. It adds a wide beam and 2,000 particles for two seconds of every five (`view/rendering/benchEffect.js`) and waits for the graphics card after each frame by reading a pixel back. A frame's **work** is the sim steps since the last drawing, the JavaScript that draws the view and the HUD, and that blocking `readPixels` wait. The result is shown on screen and left in `window.__bench`: it passes with under 1% of frames over 25 ms late, and the work p95, overall and for each quality level, is there for information. Lateness is the time between drawn frames, so on a 75 Hz screen, where that is 27 ms one time in four with nothing wrong, the benchmark cannot pass. A run in a window that was not in front is not judged, and a background window is throttled.

### Fighting rules

All in `sim/`. A match is plain data, and `step(match, inputs)` moves it one tick: targets are switched, buttons are noted and timers run, each fighter's state acts on the input (`actions.js`), bodies move (`movement.js`), blows land (`hits.js`), shots leave and fly (`shots.js`, and `ball.js` for a ball in play), what moves left behind goes on (`casting.js`), then the end of the match is judged, or in training the refill is done.

| File | Holds |
|---|---|
| `states.js` | what each state allows, as flags: steering, how it moves, who can hit it, whether it counts as an attack of theirs. Add a state here and its handler in `actions.js` |
| `moves.js` | every blow (`MOVES`) and shot (`SHOTS`): timing, damage, reach or homing, stun or launch speed |
| `tuning.js` | the other numbers: health, guard, energy and its costs, healing, rocks, windows, launch and chase |
| `teams.js` | who fights whom (see "Teams") |
| `body.js` | a body is an upright capsule; `measureReach` is the 3D distance between two surfaces |
| `hits.js` | what a blow or a shot does to whoever it meets (`strike`): perfect block, block or wound; also reply all, the vanish, the ways of an aimed smash and what a shove does |
| `throw.js` | the throw (see "Aimed smash, blast, vanish and throw") |
| `shove.js`, `overtime.js`, `clash.js` | what any fighter can do besides (see "Personal space, reply all, overtime and the clash") |
| `shots.js` | the orbs in `match.shots`: leaving, homing, hitting, coming back |
| `ball.js` | a shot that `bounces`: lobbed, falling and bouncing, sent on by any melee blow, `hits` bodies in it |
| `casting.js` | how a signature or super begins and what it may do (see "3D abilities") |
| `ailments.js` | what a hit can leave behind for a while: draining (`burn`), `heavyHead`, `reversed` controls |
| `rocks.js` | scattering, colliding with and breaking the rocks |
| `cpu.js` | the computer's fighter (`createCpu`) |
| `dummy.js` | the training dummy's modes (`createDummy`) |
| `training.js` | what training does in place of judging the end |

#### Teams

A match is one, two or three a side: `match.fighters` is all of team 0 and then all of team 1, made from `keys` in that order. Below and in the code "the other one", `opponent` and `cast.foe` are the fighter's **target** (`foeOf` in `sim/teams.js`), or the one a move or a throw under way began with. `tests/tenkaichi/teams.test.js` checks all this.

- **Target.** `fighter.target` is an index. `input.nextTarget` and `prevTarget` (fresh presses) go through the ones still standing in the order of the fighters, and once the target is out the nearest is taken. It decides where forward, dashes, blows and shots go.
- **Who is met.** A blow, a throw and a chase are for the target first, but a blow or a throw takes another of theirs in its way (`listInWay`); a shot homes on its `target` and hits the first of theirs it meets; the ring of a shove meets everyone around. Nothing hurts one's own side, and everyone's bodies push apart. A move acts on `cast.foe` alone unless it asks `cast.eachFoe`, as the barbell, the traps, the flood and the falling books do.
- **One hold.** A fighter is held by one (`fighter.heldBy`), and a clash is between two (`match.clash.between`), one at a time; the others fight on.
- **Combos on one.** `fighter.juggle` counts what has landed on them since they last had control, whoever it was, and the limit of "Combo" goes by it. When two or more have done all that one combo may, the next blow throws them clear, out of reach of a chase, so that nobody is kept from ever moving again.
- **Out.** At no health a fighter lies there, touches nothing and is nobody's target. A side has lost when all of it is out; on time the side with more health in all wins. `result.winner` is the team, which with one a side is also the index of the fighter.
- **The computer** goes for whoever `rate` says (near, not taken by one of its own, weak, coming at it), looks again every `REVIEW_TICKS` or when another one threatens it, and mostly lets one of its own who is nearer go first (`crowded` in `CHOICES`).

#### Blows, shots and the rest

- **Melee.** `input.melee` is the press and `meleeHeld` the hold. `input.kick` is a press and has no hold. The two mix into strings of up to four blows: a press during a blow, up to `FOLLOW_WINDOW` after its active ticks, throws the next one, and the last press in that time counts. `fighter.attack.string` holds the buttons so far (`P` and `K`), and `pickBlow` in `moves.js` finds the blow: jab, cross and hook or `lowKick`, `midKick` and `highKick` by the step, and the fourth by the whole string: `PPPP` `straight` (gently away), `PPPK` `risingKick` (up, chaseable), `PKPK` `spinKick` (to the attacker's left), `KKKK` `axeKick` (a slam), any other `haymaker` or `roundhouse` (hard, the way it came). A kick is slower, reaches further and hurts more than a punch. A blow's stun outlasts the next blow at its latest press; `tests/tenkaichi/strings.test.js` checks all sixteen strings, so check it after changing a timing. Punch still held `SMASH_HOLD_TICKS` into a punch, it becomes the smash charge. A blow in range lunges in 3D, never into the target (the first of a string only once `THROW_PRESS_WINDOW` is past and it can no longer turn into a throw, and then at chase speed, so that it is there by its first active tick), and all are checked before any lands, so blows trade.
- **The way a hit sends them** (`pickWay` in `hits.js`). Along the straight line from where it came from to the one it meets, height included and however steep: from above down, from below up. A shot's line is its flight. Blocked blows, light pushes, launches, knock-outs, shots, moves and the shove all go by it. A blow, or its move, may have a `way` (`up`, `down`, `left`, `right`) that goes before it, as an aimed smash has and what falls on someone (`pumpkinhead`, `overflow`). One flung down more steeply than `SLAM_PITCH` is slammed: they come off the ground once (`fighter.bounce`). Any other body on the ground is lifted off it a little. A light push is such a way too: the body slides along it whichever way it faces and whoever it is locked on to (`fly` in `movement.js`), and only running into its target stops it. One who is `held` goes no steeper than `STEEPEST_LAUNCH`, so throws and holds let go as they are meant to. The way is left in `fighter.struckWay` for the view.
- **Flying bodies.** A smash (or the last blow of a string) launches: the body keeps its own velocity with drag and gravity, stops at wall, ceiling and ground, then tumbles and recovers, or lies down and gets up. Only a chase reaches it: a fresh `dashTap` after a smash or chase blow, `MAX_CHASES` in a row.
- **Energy.** `fighter.energy`, 0 to 100. It grows from damage dealt and, more, from damage taken, chip included, and while `charge` is held: the fighter stands still and can be hit out of it. Block, melee, a dash tap, or a shot, drink or move that can be had drops the charge and happens at once, and a held dash is never cut short to charge. Costs are in `ENERGY_COSTS`.
- **Shots.** `input.shot` is the press and `shotHeld` the hold; the shot is decided on release. Within `SHOT_TAP_TICKS` it is the small one. Held longer, with the energy for it, the big one charges, and is had only when full (`BIG_CHARGE_TICKS` more). Energy is paid on release, so a hit before the orb leaves wastes it. A shot homes by at most its `turn` a tick until it has gone by, and dies on the ground, a rock, the arena's bounds or after its `life`. A sideways dash escapes it from about 8 m. It passes through fighters who are down or flying. A perfect block sends it back as the blocker's own.
#### Aimed smash, blast, vanish and throw

Every fighter has these; they are made of the buttons there already are. Their numbers are in `sim/tuning.js`, and `tests/tenkaichi/attacks.test.js` checks them.

- **Aimed smash.** What is held as a smash charge is let go goes to `attack.way`: `up` or `down` (before a side), `left` or `right` of the attacker, or nothing, which sends them the way it came. Up and down are set angles (`SMASH_UP_PITCH`, `SMASH_DOWN_PITCH`), a side is the usual fling turned by `SMASH_SIDE_TURN`. One slammed down bounces once off the ground (`fighter.bounce`, `SLAM_BOUNCE`), so there is something to chase even off a body that stood on it. The chase follows the body wherever it goes, as before. A knock-out goes the same way.
- **Point-blank blast** (`tryBlast` in `actions.js`). `input.shot` in an `attack` or `smash` that has itself landed (`attack.hasHit`) in a combo, with the other one in front, hittable and within the blow's `lunge`, starts the blow `blast` for `ENERGY_COSTS.blast`, once a combo (`fighter.hasBlasted`, gone with the combo in `endCombo`). Whether they are hittable goes by their state before either fighter acted, so that fighter order does not matter. It is an ordinary melee blow (it can be blocked, parried or vanished from, is trimmed by the combo limit and cannot be chased) that reports `blasted` when it gets through (`event` in `moves.js`). Where it cannot be had the press does nothing.
- **Vanish** (`hits.js`). A perfect block's tap (`PERFECT_TICKS`, `PERFECT_REPEAT`) with a side held (`fighter.tapSide`, beyond `SIDE_PUSH`, as felt with swapped controls) and `ENERGY_COSTS.vanish`, against a melee blow: no damage, the one vanishing comes out `VANISH.gap` to that side of the attacker, facing them and free, and the attacker is stunned for `VANISH.stun`. Without a side, or short of energy, it is a perfect block. The chase blow is answered by reply all first, side held or not. Shots and the blows of moves cannot be vanished from.
- **The throw** (`throw.js`). `melee` and `kick` pressed within `THROW_PRESS_WINDOW` ticks of each other (`fighter.meleeTick`, `kickTick`), with no block held: state `throw`, an `attack`. The first blow of a string (`isOpener`), begun by the first of the two, gives way to it, so it does not leak out; this goes in a combo too. Pressed further apart they are two blows of a string. It does not lunge, and neither does the blow before it: it takes whoever is in front within `THROW.reach` while active, guard up or not, and not one who is flying, untouchable, spinning or held already. Both are looked at before either is taken (`findThrows`, then `landThrows` after the blows, so a blow beats a throw): two reaching at once knock apart. The victim is `held`; pressing both within `THROW.escapeTicks` breaks it, otherwise they are thrown after `THROW.holdTicks` for `THROW.damage`. A miss leaves the thrower open for `THROW.recovery`. If anything else takes the victim out of `held`, the hold is over.

#### Personal space, reply all, overtime and the clash

Every fighter has these four; none has a binding of its own. Their numbers are in `sim/tuning.js`.

- **Personal space** (`shove.js`). `input.melee` with `block` held, from a free state or a guard that is not taking a blow (blockstun cannot be left this way), for `ENERGY_COSTS.shove`; short of that the block is only a block, as before. State `shove`, `SHOVE.startup`, `active` and `recovery` ticks, paid whether it meets anyone or not. While active it meets a body within `SHOVE.reach` on any side: no damage, no combo hit, and they are flung, not chaseable. A guard that faces it is pushed back and loses nothing; a perfect block stuns the shover. It does not reach a flying or untouchable body, and does not move one who spins or is braced. Two on one tick both land, and one trades with a blow.
- **Reply all** (`hits.js`). A blow that is `answerable` (the chase blow) on a flying body whose block was tapped less than `PERFECT_TICKS` ago, and not by mashing (`PERFECT_REPEAT`), with `ENERGY_COSTS.reply`: no damage, the one replying comes out `REPLY_GAP` behind the chaser, facing their back, free at once, and the chaser is stunned for `REPLY_STUN`. Holding block is not enough.
- **Overtime** (`overtime.js`). `charge` held on for `OVERTIME_HOLD_TICKS` once the bar is full spends all of it: `fighter.boost` with key `overtime` for `OVERTIME.ticks`, flying and walking `speed` times as fast (not the dash), and `chases` more chases in a combo (`countMaxChases`; a chase costs no energy, so this is what makes it cheaper). No damage multiplier, so combos stop where they did. It takes the one place of a power-up: none begins while another runs, and no signature or super is cast while it lasts (`canCast`). `fighter.brimTicks` counts the run up.
- **The clash** (`clash.js`). Any two `bigShot`s in the air, one of each side, that come within their radiuses become `match.clash` (`{ ticks, pos, between, presses, countedAt }`) and both fighters take the state `clash`, which is `untouchable` and takes no steering: no blow, shot, grab or trap reaches them. It begins only when neither is helpless, untouchable, casting or drinking; else the shots pass each other as before. Fresh presses of melee count, at most one in `CLASH_PRESS_GAP` ticks. After `CLASH_TICKS` whoever has more sends the other one the big shot, which no guard stops; a tie cancels both. It also ends, with nobody hit, when the match does or when either fighter leaves the state by any other way (as a `doom` running out), so none can be left in it. Small shots and the shots of moves never clash.

- **Heal.** Once a match, `HEAL_TICKS` of drinking give `HEAL_HEALTH` back at the end. A hit before that wastes it. At full health it cannot be begun.
- **Rocks.** `createMatch` takes `arena.rocks` (`{ pos, radius, health }`, a ball at `pos`) and keeps its own copy; `scatterRocks(seed, radius)` lays them out clear of the start points. Bodies are pushed out of them wherever they are moved: round the side, or on top when they come from above, and a little to one side so that head on does not stick. A `launched` or `ko` body that comes in fast enough, and a big shot, take health off; a broken rock stays in the list at 0 so indexes hold.
- **Combo.** `fighter.combo` counts what has landed since those it hit last had control. It does 25 at most (`COMBO_DAMAGE`). A power-up multiplies that ceiling, for the blows of moves in the combo too, though they hit no harder: 37.5 with the beer, the pills or `prava`, 31.25 with `rage`, 28.75 with the glue. The limit: a blow on a helpless opponent is trimmed to what is left, the burns the combo has set draining counted in full (`limitToCombo` in `hits.js`, `fighter.juggle`), and a new burn is scaled to what is left (`fitBurn`). The blows of the body alone stay under it by their stuns, the follow-up window and the chase limit (the longest melee route, two kicks and a punch held into a smash with two chases, does 25; a blast on top is trimmed as any blow); with moves in the mix they would not. `tests/tenkaichi/melee.test.js` and `strings.test.js` check the melee routes; `tests/tenkaichi-abilities.test.js` and, in `tests/tenkaichi/`, `grabs.test.js`, `shot-supers.test.js`, `area-supers.test.js` and `world-supers.test.js` check the ones with moves. What the flood drains in a combo counts towards it, and stops at the ceiling as a blow does.
- **Block.** From the front: chip damage (never the last point) and guard drain; an empty guard leaves the fighter dazed. A `blockTap` less than `PERFECT_TICKS` before a blow is a perfect block, unless it came within `PERFECT_REPEAT` of the last tap.
- **End.** A side with no health left, or `timeLeft` 0 (more health wins). `match.result` is then set, the shots are gone, power-ups and what hits have left end, and only thrown bodies still move.
- **Training.** `createMatch` with `isTraining`: no clock, no result, no blow takes the last point, energy is always full, and health and the corba come back `REFILL_AFTER` ticks after the last hit.
- **The computer and the aimed smash, blast, vanish and throw.** It aims some smashes, ends a few landed combos with the blast, sometimes decides as a smash is charged to guard and vanish from it, throws up close, above all a guard that is up, presses out of some holds, and punishes a throw that met nobody. It spends nothing on the blast or the vanish while saving for a super, and does both seldom: a super it does not save for (`unsaved`) still needs a full bar. A shot asked for by any other plan in the middle of a blow is dropped, so that it blasts only on purpose.
- **The computer and the four.** It shoves in place of some guards against a blow from within the ring, unless it is saving for a super or its signature is a power-up; taps to reply to some chase blows, and holds some of its own back so that a tap comes too soon; goes into overtime now and then with a full bar it is not saving, from far off or with the other one down; goes after one who is building it; punishes a shove that met nobody; answers some big shots charged from range with one of its own, though not with a bar saved for a super; and in a clash presses at a pace picked anew each time, under what counts. The shares are at the top of `cpu.js`.
- **The computer's strings.** `playString` draws one of so many blows, seldom opening with a kick, and now and then one that ends in a way of its own (`KICK_SHARE`, `OPENING_KICK_SHARE`, `FAVOURITES`), and presses each button as the blow before it is under way. More kicks make it stronger; `ON_ARRIVAL` is what tells most against a player who only mashes.
- **Computer opponent** (`cpu.js`). It reads the match and returns the same input object a player does, from its own seeded random, so two of them replay alike. It follows one short plan at a time (`CHOICES`, by how far apart the two are) and dithers between them. Each time its energy fills it may decide (`SAVE_SHARE`) to save the bar for its super: it then spends none on shots or its signature and, after `SUPER_PATIENCE`, takes the super as soon as it suits, backing off to make room if that is what it lacks. After `SAVE_LIMIT` it gives up and spends the bar. It saves none for a super whose rules say `unsaved` (the pills, which wait on the other one's health, and the lift, which nothing escapes). In training, where the bar is always full, it saves nothing. A launched body, getting up and getting nowhere can each replace the plan, and a blow or a shot can once it has been coming for `REACTION` ticks. When an opponent who can fight comes within reach, or recovers there, it strikes first, covers up or carries on (`ON_ARRIVAL`, `ON_RECOVERY`); covering up is the guard, or a dash away from one at its back. The shares and times at the top of the file set how hard it is. `tests/tenkaichi/cpu.test.js` checks that it beats an opponent who stands, that two of them finish in one to two and a half minutes, and that a player who only mashes punch, waiting, strafing or walking in, wins between a quarter and two thirds of the time.
- **Training dummy** (`dummy.js`): stand, block (only while something threatens it, a trap or the rod's mark near it, a shove and a throw within reach included), attack (comes up and punches now and then; every third time it throws, to practise breaking out) or fight (the computer). A new mode goes there, with its words in `view/hud/hudReadouts.js` and its radio button in `index.html` and `scenes/fight3d.js`.
- **For the view and sound:** `match.events` (this tick's `hit` (with `isCounter`: it caught them in a state that `attacks`, and was no graze), `blocked`, `perfect`, `launched`, `guardBroken`, `ko`, each with that fighter's index and a position; `shot` and `fizzle`, with the owner's index and the orb's position; `shoved`, `replied` and `vanished` (each with `from`, where they got away from), `grabbed` (of the thrower), `throwBroke` (of the one who broke it), `blasted` (of the one hit), `overtime`, `clash`, `clashWon` and `clashTied`; `punted` and `bounced`, the same for a ball in play; `powerUp` with the fighter's index, position and the move's key, as have the moves' own `kicked`, `cheer`, `trapSet`, `trapSprung`, `butted`, `leapt`, `swung`, `sniffed`, `swallowed`, `seized`, `pressed`, `rodDown`, `rodSpun`, `slammed`, `juggled`, `windowShut`, `windowMissed`, `tokensRained`, `thumped`, `poured` and `heaved` (a new one needs a row in `scenes/soundCues.js`); `doomTick`, each second of the last five of a `doom`, and `overdose`, when it runs out; and `rockBroken` with the rock's index and position), `match.shots`, `match.things` and `match.arena.rocks`, `fighter.attack.name` and `.tick` (shots included), and `fighter.action`, which rises with every new state and blow.

### 3D abilities

Every fighter's `signature` and `superAbility` keys from `shared/config/characters.js` mean something here too. `createMatch` is given them (`abilities`, one `{ signature, super }` per fighter, from `listAbilities` in `scenes/flight.js`), because `sim/` cannot read the roster. A signature costs half the energy (U, or RT) and does 10 in all, a super costs all of it (O, or LT and RT) and does 20 (`ENERGY_COSTS`, `ABILITY_DAMAGE`). A key with no files of its own gets the stand-in of its slot (`standIn.rules.js`, `standIn.look.js`): one shot.

Each ability is two files in `abilities/`, listed by key in two static tables:

| File | Is | May import |
|---|---|---|
| `<key>.rules.js`, in `ABILITY_RULES` (`rules.js`) | what it does, run by the sim | `sim/tuning.js`, `sim/states.js`, other rules files; pure like the sim |
| `<key>.look.js`, in `ABILITY_LOOKS` (`looks.js`) | how it is shown, seen and heard | three.js, its own rules' timings, `shapes.look.js` |

**To add one:** write both files, add the key to both tables, its texts to `shared/config/moveTexts.js` and its line to `descriptions.js` (keep it true to the rules), and test the rules (`tests/tenkaichi-abilities.test.js`, or a file like `tests/tenkaichi/shot-supers.test.js`). Ones to copy: `chair` (a shot), `tickets` (several shots in a fan), `football` (a ball in play), `beer` (a power-up), `pills` (a power-up with a deadline), `probaj` and `headbutt` (a run and a blow, the run-up shared in `rushing.rules.js`), `barbell` (a spin that is steered), `centaur` and `elephant` (a ride on an animal over the other one, all but its numbers in `stampede.rules.js`, what the two look alike in `stampede.look.js`), `tiger` (a thing that runs at them by itself), `foosball` (traps left behind) and `bench`, `skewer`, `levitation` and `tackle` (supers that take hold, what they share in `grabbing.rules.js`). A move that only lets one shot go is `createThrow` (`throwing.rules.js`): `book` and `egg` (a quick one and a heavy one), `tokens` and `trovanje` (a hit, then `burn`), `pumpkin` (`heavyHead`), `guitar` (`reverse`) and `psychic` (`daze`). `timesheet` and `superglue` are shots with a longer windup; `penalty` is one the held direction bends, `corner` one headed after a leap that is only drawn, `pumpkinhead` a thing that falls on where the other one stands, `overflow` six of them one after another, `context` a cube that shuts round where they stand and locks them in, `flood` a thing that fills the arena to a height, `lift` a hold that slides them while the view tips, and `rage` and `prava` are power-ups that change how big one is drawn.

**Rules.** The move is a state, `signature` or `super`; `fighter.ability` holds its key, slot, flags and whatever else it needs to remember (plain data only), and goes when the state does, however it ends.

```js
export const chair = Object.freeze({
  shots: { chair: { damage: ABILITY_DAMAGE.signature, speed, turn, /* any field of a shot */ } },
  suits: ({ me, foe, reach }) => true,    // for the computer: is this the moment for it
  update(cast) { return cast.tick >= LAST_TICK; },    // every tick of the move; true when it is over
  // optional: boost: { ticks, damage, speed, size, armor, doom }, braces, spins, passes, control, linger(cast, thing),
  // unsaved (the computer keeps no bar for this super),
  // curves (the held direction bends what it lets go),
  // rushes (it runs at them), grips (it will take hold from afar), menaces(thing, fighter) (the computer should answer
  // this thing), charges (that thing comes at them), wade(thing, fighter, isFoe) ({ pace, left } while they, one of
  // theirs or not, are in it, else null), floods(thing, fighter) (the computer should climb out of it)
});
```

A `cast` (`sim/casting.js`) is all a move acts with, so that rules files import no sim logic: `match`, `me`, `foe`, `tick`, `data` (`fighter.ability`), `input` (the caster's, this tick) and

- `shoot(name, { rise, aside })`: one of its `shots` leaves, from `height` above the feet or the chest, `rise` radians above the line to the other one and `aside` radians to the right of it (neither by more than its `turn` can bring back). Shot names are shared by all moves and must differ. A shot with `bounces` is a ball in play instead (`sim/ball.js`): kicked from the ground at the caster's feet, falling by `gravity`, bouncing off ground, wall, ceiling and rocks (keeping `keep` of its speed, and past the edge of the fight back towards it), sent at the other one at `returnSpeed` by either fighter's melee blow, hurting `hits` bodies of which only the first takes `damage` (the rest `laterDamage`), gone after `life`, and replaced by the thrower's next one. Its `owner` is whoever sent it last, its `thrower` whose move it is, and `isLive` says whether it can hurt;
- `strike(blow)`: a blow (`damage`, and `stun`, `push`, `launch`, `burn`, `heavyHead`, `reverse`, `daze`, `dazeHits` as needed) that lands whatever the distance, which the move measures itself. It can be blocked. It comes from the caster's body unless it has a `from` (`{ pos, yaw }`), as a trap's does: that decides which way they are thrown, and a perfect block of such a blow only spoils it, without stunning the caster. The blows that `update` strikes land once both fighters have acted, after the combos that are over have been forgotten and the grabs have been settled: two on the same tick trade, one that meets a fighter just back in control begins a new combo, and what one did to the other one is to be seen from the next tick. A thing's blows, from `linger`, land at once. A `daze` with a `dazeKey` is marked by that ability's look, as the psychic's crown. One with `graze` hurts without stunning or moving them, as each turn of the barbell does;
- `soak(damage)`: health drained from the other one, who is standing in what the move left, as in the flood: never the last point, no guard, armour or spin keeps it off, and in a combo no more than it has room for;
- `eachFoe(act)`: `act(cast)` for each of theirs still standing, with a cast at them; true when it was for any;
- `inReach(metres)`: the other one is in front and no further than that between the bodies; `touches(point, radius)`: their body is that near a point;
- `report(type, pos)`: an event for the sounds, the HUD and the view, with the move's key;
- `boost()`: the power-up in `boost`, in `fighter.boost` until it runs out. Damage, and the speed of flying and walking but not of the dash, are multiplied; `size` is only drawn, so unlike in the 2D game it adds no reach and no hit box. `armor` is the share of a clean hit still taken (not of chip or burns). A boost with `doom` (ticks) is one to win by: it is counted in `fighter.doom` (`countDooms` in `match.js`, after the tick's blows, so a knock-out on the last tick still wins) and at zero they drop dead by nobody's blow (`dropDead`). In training no count begins. A second dose buys no more time;
- `seize({ guarded, catchesFlying, then })`, `isHolding()`, `carry(pos)`: take the other one (state `held`, who can do nothing), move them, and hurt them with `strike`; one with `launch` throws them, and one with `releases` lets go of them as it dazes or staggers them (the lift's slam: let go first and they would get a tick of their own, which also ends the combo). One who is down, flying (unless `catchesFlying`) or spinning cannot be taken. A grab asked for from `update` is settled once both fighters have acted (`settleGrabs`), and `then(outcome)` is told `held`, `missed` or `clashed`; `take` in `grabbing.rules.js` wraps this. One who is taken on the tick they take somebody else takes nobody (`settleChain`). Two grabs that would connect on one tick clash and neither holds (two lifts let their arenas down and end). A grab and a blow on one tick trade: the one taken still lands the blow that was under way. With a blow `guarded`, a guard that is up at that moment takes that blow instead; without one nothing guards against it. The hold ends by itself when the move does, with the result included, and then they are put out of any rock they are in. Neither body is pushed apart from the other, rocks do not stop one held, `carry` does nothing once the hold is over, and a blow on a held one hurts but neither dazes nor staggers them;
- `lockIn({ low, high })`: keeps the other one's feet between two corners, as closed walls would, without a hold: they do what they like inside, and the arena's wall, ground, ceiling and rocks still hold them. Call it from `linger`, which runs after the bodies have moved;
- `leave(thing)`: into `match.things`, with `key`, `slot`, `owner`, `foe` (whom it is for) and `age`. `linger(cast, thing)` then runs every tick, also after the move, until it returns false; without one it stays. The result and a new match clear them. A move that may leave only so many counts them itself; `takeBack()` removes all it has left before, as a second flood does. What a thing's `wade` returns is noted in `fighter.wading` before the bodies move: its `pace` multiplies flying and walking, not the dash.

Flags, also changeable as the move goes through `cast.data`: `braces` (blows that neither launch nor daze do not interrupt it), `spins` (nothing interrupts it, half the damage gets through, and it puts out a `burn` they already had), `passes` (the bodies are not pushed apart), `control` (how much the player may steer, 0 to 1; 0 unless said) and `rush` (above 0, the caster is carried at the other one at that speed). A rush homes in unless it has a `rushTurn` (radians a tick): then it keeps its own way, bends towards them no faster than that and, once they are behind it, goes straight on (`data.isPast`), so that a dash aside escapes it. A rush stops short of the other body, unless the move `passes`: then it runs on through. A move with `rushes` starts with `data.isComing`, which tells the computer to block it or get away until the move turns it off, and one with `grips` with `data.isGripping`, which tells it the same of a hold to come.

Rules every move shares, in `hits.js` and `match.js`:

- its damage, shots included (`isAbility`), gives whoever does it no energy, and no power-up makes it bigger;
- `burn: { ticks, damage, key }` drains after the hit and never takes the last point; `key` is the ability, whose look gives the colour and the word on the HUD;
- `heavyHead` (ticks): no flying up or down, by the stick or by leading at the opponent, and no chase. Being thrown, and the lunge of a blow, move them as before;
- `reverse` (ticks): the stick works the wrong way round, left and right and forward and back (`feelInput`); `reverseKey` is left in `fighter.reversedKey`, so that only that move's look marks it (notes for the guitar, a pumpkin for `pumpkinhead`);
- a blocked hit leaves none of the three, all go with the result, and one who spins shakes off all but `reverse`;
- `daze` keeps the victim dazed through `dazeHits` hits, after which they are thrown; they cannot be dazed again until they have had control for `DAZE_AGAIN_TICKS`;
- a combo that a move begins obeys the limit of "Combo"; a power-up multiplies it. A blow of a move that does not launch is a strong opening, so it uses up the attacker's chases.

The computer weighs `signature` and `super` among its plans (`CHOICES` in `cpu.js`, mostly at range; a signature that rushes counts double at middle range) and takes one only when there is energy and `suits` says so. It answers the other one's moves a moment late and not always, by the shares at the top of `cpu.js`: a shot is blocked or dodged, its own shot that `curves` is bent by a side picked at random and held, a ball in play is blocked, dodged or punched back as it arrives, a rush is met with a guard it does not time or left up and back, a hold to come with a guard or a dash, a flood that `floods` it is climbed out of, a spin is guarded or backed away from, a thing that `charges` is guarded or dashed away from, and another one that `menaces` is dashed away from. A signature that does not suit up close makes it dash back first to make room (`makeRoom`), it steers its own spin at them (`control`), and with a `doom` running it closes in, holds nothing back and does not dither. With its controls reversed it goes the wrong way for `ADAPT_TICKS`, then allows for it.

**Looks.** What a look may have is listed at the top of `looks.js`: `pose` (one of the shared clips, spread over ticks of the move, or held at a `share` of its length), `turn(fighter, still)` (`{ yaw, pitch }` added to how the body is drawn, as for a spin or a lowered head; no shaking when `still`, which is set for reduced motion), `tilt(fighter)` (radians the whole view is rolled, one way for your own move and the other for the opponent's: the chase camera eases to it, and stays level with reduced motion or once there is a result), `mount(fighter)` (`{ lift, isLegless }` of one on an animal: the body is drawn that many metres above its feet, and the camera keeps its head in the picture; legless, as the centaur, its thighs are shrunk to nothing), `carried(caster, victim)` (the same for the one it holds, undamped), `create` (models built in code, pooled; `shapes.look.js`, whose `createPropPool` draws all copies of a prop in one instanced call), `shapes` (shots it draws, which then get no orb), `sounds`, for a power-up `glow` and `label`, also `tint` (an emissive colour laid on the body's own copies of its materials) and `flash` (the screen's colour as it takes hold), for a daze `dazed` (`{ clip, share, label }`: how the victim is held and the word on the HUD), for a draining one `burnColour` and `label`, and for one that fills the arena `wading` (`{ slowed, sped }`, the words on the HUD). `create` runs while the fight loads, for the moves of the two fighters only, and is given the head picture of the one whose move it is (`portrait`, as on the egg's flat card), and the shaders are compiled and linked then (`compileView`), so that a first use does not stutter and leaving at once does not free a program still being built. `show` is given `casters` (who is in the move now), `heads` (where each fighter's head bone is, for what sits on one), `camera` and `match`, from which it draws its shots, its things and what its hits have left on a fighter; with `still` set it flashes nothing. A move's name, what a fighter calls out as it begins and the voice are in `shared/config/moveTexts.js`, which both games read; what one calls out when it comes off is the look's `cheer`.

## One frame

1. `loop()` in `Game.js` collects elapsed time and runs `step()` once per 1/60 s.
2. `step()` calls the current scene's `update()`, then `clearPressed()`.
3. In a fight, `updateFight()` (`classic/state/matchState.js`) runs the phase, the fighters, projectiles, effects and camera.
4. Each fighter gets an input object from its controller, records it, and runs its current state.
5. If at least one step ran, the scene's `render()` draws once.

Timing is counted in **frames**, never milliseconds.

Hit stun is capped: in `launchOrStun` (`classic/engine/combat.js`) the `COMBO_LIMIT`th hit in a row knocks down with no juggle follow-up. `endStun` sets the guard again, so a held block works on the first free frame.

### Wall jump

In a jump, a fresh jump press within `WALL_TOUCH` of a stage wall, or of the screen edge that `limitSeparation` (`classic/engine/combat.js`) stops a fighter at, kicks off it instead of the double jump (`wallKick` and `startWallJump` in `fighterMovement.js`). Once per jump; the double jump is still there afterwards. While `isVaulting()`, `separate` does not push bodies apart, so the jumper sails over the opponent and the sides switch on landing. Numbers are in `classic/constants/fighter.js`.

### Guard

`blockHit` in `classic/engine/combat.js` drains `fighter.guardMeter`; at zero the guard breaks into `dazed`. `isPerfect` (`fighterReactions.js`) reads the command history: a fresh tap of back just before the blow is a perfect block. Numbers are in `classic/constants/fighter.js`.

### Hit boxes

A fighter is hit on capsules along the bones (`BODY_PARTS` in `fighterGeometry.js`), and an attack is a capsule along the forearm or foot; `capsulesTouch` in `classic/utils/collisions.js` compares them. `hurtbox()` is only the surrounding rectangle, for effects and props.

### Camera

`classic/engine/Camera.js` follows the middle and zooms in when the fighters are close. It only changes drawing (`G.cam`, `G.zoom`), so nothing in the fight may read it.

### Training

The title screen sets `SEL.training` when it opens the 2D game (the 3D one has `state3d.isTraining`), and it becomes `G.training` when the match starts (never online). `classic/state/trainingState.js` holds the rules, `classic/engine/controllers/dummyController.js` the dummy's modes (add one to `DUMMY_MODES`) and `classic/entities/overlays/TrainingPanel.js` the read-out.

### Impact

Each move in `ATTACKS` sets `hitstop`, `blockstop` and `blockstun`; other hits use the defaults in `classic/engine/combat.js`. Those change the fight. The camera punch (`G.punch`), the victim's flash and shake and the limb swipe only change the drawing.

### Lasting effects

A move can leave something behind: `burn: frames` drains health (`burnKind` picks what rises from the victim, a row of `BURN_BITS` in `fighterAbilities.js`; drawing only), `heavyHead: frames` (the pumpkin) stops jumping and crouching by dropping those buttons in `recordInput` (`fighterInput.js`). `reverse: frames` (Ludaja's super) swaps left and right in `setInput`. All three are set in `dealDamage`, so a blocked hit leaves nothing. Mare's super glues the opponent: a `daze` that sets `fighter.stuck`, so he stands frozen in the `stuck` pose instead of swaying (`superglue.js`; the glue is painted by `classic/entities/props/glue.js`). A super can leave something too: `linger` runs for the signature and the super every frame, as for Dragan's flood. A signature can power up its user: `buff` frames of the kind `boost`, a row of `BOOSTS` in `classic/constants/fighter.js` (damage, walking speed, size, glow, HUD label; optionally `armor`, the share of damage he still takes, `skin` / `flush` to colour his body and face, and `looksOnly` when the size is only drawn: `hitScale()` in `fighterGeometry.js` then keeps hit boxes and reach normal, as for Neven's rage), as Dragan's beer, Mare's glue rush, Neven's rage, Mirta's pills and Kofi's PRAVA VISINA do. Mirta's pills also set `doom`: `tickDoom` (`fighterAbilities.js`) counts it down in the fight and, at zero, he drops dead and the round goes to the opponent. A `reverse` move sets `reverseMark` too, which says what is drawn over the head (the pumpkin, or Kofi's notes).

### Ability meter

`fighter.meter` is filled by `chargeMeters` in `classic/engine/combat.js` and reset only in `newMatch()`. Moves marked `special` in `classic/constants/moves.js` do not charge their user. The signature (`char.signature`) costs half a bar and the super (`char.superAbility`) a full one; both are entries in the signature registry, and `abilityOf(fighter)` is the one being performed. Numbers are in `classic/constants/fighter.js`.

Every signature that hits does `SIGNATURE_DAMAGE` in all and every super `SUPER_DAMAGE` (`classic/constants/moves.js`), burns and drains included; a move with several hits shares it out. `attackScale` in `combat.js` leaves `special` moves alone, so combos, counters and boosts never change it; only the defender's armour and Djox's spin do. `tests/classic/abilityDamage.test.js` checks every fighter.

### Attack animation

`attackTarget` in `fighterAnimation.js` picks a pose by phase: `<pose>Wind` during startup, `<pose>` while active, then `<pose>Follow` for the first part of the recovery. Wind and Follow are optional. The attack circle follows the drawn limb, so the strike pose decides what a move can reach.

### Body motion

Each fighter has two skeletons. `fighter.sk` comes straight from the pose and decides hit boxes and reach. `fighter.look` is what gets drawn: `moveBody` in `classic/entities/fighters/bodyMotion.js` starts from the same pose and adds weight. Planted feet keep their place on the stage and step after the body (two-bone leg solving), walking and running have their own stride, `DRIVE` says how far hips and shoulders go into each blow, and a hit or block knocks the body out of place on a damped spring. The stance picked in the wardrobe (`classic/constants/stances.js`), getting up, the ends of a jump and falling have poses that are only drawn, so `POSES.idle` still decides the hit boxes of a standing fighter.

The fight must never read `fighter.look` or `fighter.motion`; `tests/classic/bodyMotion.test.js` checks that. States in `EXACT` (signatures, fatalities, throws) are drawn as posed, because their props are placed on `fighter.sk`. A new attack pose gets a row in `DRIVE`.

## Patterns

### State: `classic/state/fighterState.js`

`FIGHTER_STATES` has one entry per fighter state: `update`, `pose` and flags (`free`, `stunned`, `untouchable`, `passable`, `busy`, `winReady`, `stars`, `trails`).

`dazed` is the long stun (stars over the head): a move or projectile with `daze: frames` in `classic/constants/moves.js` puts the opponent in it, and hits that do not knock down keep them in it. `dizzy` is only for FINISH HIM. Code asks `fighter.is('free')` and never keeps its own list of state names.

*Add a state:* add an entry, then call `setState('name')`.

### Strategy with a registry: signatures and fatalities

```js
registerSignature('book', {
  fatal, desc, ranged,                       // help texts and CPU hint
  reach: [200, 520],                         // optional: CPU uses it at this distance
  update(fighter, opponent) {},              // return true when finished
  pose(fighter) {},
  drawProp(fighter, hands) {},               // optional; hands = { front, rear, mid }
  fatality: 'foosball',                      // optional, default is 'launch'
  spins: true,                               // optional: steered by the fighter; nothing stops, pushes or stuns them
  braces(fighter) {},                        // optional: true while light hits must not interrupt
  passes(fighter) {},                        // optional: true while it runs over the opponent instead of pushing him
  linger(fighter, opponent) {},              // optional: runs every frame, for what the move leaves behind
  drawLingering(fighter) {},                 // optional: stage space, drawn on the floor (see foosball.js)
  drawOver(fighter) {},                      // optional: stage space, drawn over the fighters (see superglue.js)
  ride(fighter) {},                          // optional: in his body's space, draws what he sits on and returns how high (see elephant.js)
  tilt(fighter) {},                          // optional: radians the whole arena is drawn turned by (see lift.js); drawing only
  shoutSize: 38, shoutStyle: 'red',          // optional: how the shout is drawn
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

A move's `name`, `shout`, `voice`, `voiceRate` and `voicePitch` are not in its file: they are in `MOVE_TEXTS` in `shared/config/moveTexts.js`, under the same key, because the 3D game says them too. `registerSignature` adds them to what it registers, so the 2D game reads `signature.name`. The 3D game asks `signatureTextsOf` and `superTextsOf`.

The loser of a fatality is dead: once `ko` is set he stays in `victim` and holds his last pose (no swaying, no breathing), or lies in `down`. A fatality may cut him in half by setting `fighter.slice`: a cut through a point at any angle, and a turn and shift for each half (across in `padel.js`, head to toe in `cane.js`); `fighterRenderer.js` then draws the body twice, clipped on either side of the cut.

*Add a super:* register it the same way, give it its texts in `shared/config/moveTexts.js`, then set `superAbility: 'key'` on the fighter. An unknown key falls back to `placeholder`. One that takes hold of the opponent uses `seize`, `carry`, `strikeHeld` and `letGo` from `classic/entities/fighters/holding.js`; its numbers go under "supers" in `classic/constants/moves.js`. A `shape(fighter)` hook draws another body under the head and returns where the head goes, as the horse does.

*Add an arena:* a new file in `classic/entities/stage/arenas/` that calls `registerArena`. Leave the sky above y = 220 open, because the moon sits there for Gari's fatality, or set `roof: true` and the fatality breaks a hole in the ceiling first. `tile(column, row)` gives a floor of coloured squares that scrolls with the camera (`classic/entities/stage/floorTiles.js`). Arenas only change drawing. The picker (`classic/entities/overlays/ArenaPanel.js`, phase `arena` on the select screen) lists every registered arena by itself, with a picture from `arenaPicture` in `classic/entities/stage/layers.js`. `SEL.arena` holds the pick, null for a random one. Online, each `pick` message carries the player's arena and seat 0 draws one of the two into `start`.

*Add a signature:* new file in `classic/entities/fighters/signatures/` that imports `registerSignature`, its texts in `shared/config/moveTexts.js`, then `signature: 'key'` in `shared/config/characters.js`. An unknown key silently falls back to `barbell`.

### Scene: `shared/scenes/registry.js`

```js
registerScene('title', { enter, update, render });
changeScene('title');
```

Switch scenes only with `changeScene`; never assign `app.scene`. A scene that must put something away when it is left, however that happens, registers a `leave` too.

The music knows no fight: it asks the scene on screen. One with `music: 'fight'` gets the fight music, any other the title music; while its `isTense()` is true the music speeds up. The 2D rule is `isTense` in `classic/state/matchState.js`.

### Controller: `classic/engine/controllers/`

A CPU controller is `{ isHuman: false, read(fighter, opponent) }` and `read` returns an object shaped like `BLANK` (`classic/config/controls.js`). A person adds `isLocal`, `typed()` and `wantsRematch()`; `humanController.js` builds all of that from one input packet per frame (`sampleFrame()` in `classic/engine/controllers/sampleFrame.js`), whether it comes from this keyboard or the network. `Fighter` does not know which drives it.

### Phones: `classic/engine/TouchControls.js`

On a touch screen the fight shows a joystick and buttons (`#touch` in `index.html`, styled in `touch.css` in game pixels, so they scale with the canvas). They only press the codes a keyboard and mouse would (`holdCode` / `releaseCode` in `InputHandler.js`): L and R are `Mouse0` and `Mouse2`, SPECIAL taps L R R L, SUPER taps R L L R, BREAK presses Q, and during FINISH HIM a button opens the phone keyboard for the name. So combos and online play need nothing extra. `InputHandler.js` cancels `touchend` so quick taps cannot zoom an iPhone; that also drops the tap's `click`, so page buttons that listen for `click` must be inside `#playOnline`, `#titleButtons`, a `dialog`, `#load3d` or `#help` (the `#touch` controls use pointer events). In portrait, `#rotate` asks for landscape; Android also goes fullscreen and locks landscape on the first tap, and again whenever the phone is turned to landscape. Add `?touch` to the address to try the controls with a mouse (`shared/engine/forcedTouch.js`, which the 3D check reads too).

### Command history: `classic/engine/ControlHistory.js`

Stores recent taps and clicks with the fighter's own clock. The clock stops during hit-stop, so buffered input does not expire while the game is frozen.

### Lookup tables

`ATTACKS` / `PROJ` (data), `PROJECTILE_DRAWERS`, `IMPACTS`, `PHASE_UPDATES`, the particle motion and drawing tables. Prefer adding an entry to adding an `if` chain.

### Look

The menus of both games and the 3D HUD look like one thing: a dusk seen off a worn tape, with comic slabs over it.

- **One face**, Bangers, named in `styles/base.css` (`--font`) for the page and in `shared/utils/text.js` (`FONT`) for the canvas. It has no lower case, and covers č, ć, đ, š and ž. Signs painted on the arenas keep their own fonts, and party codes are set in Consolas, where 0 and O differ.
- **Colours** are in `shared/constants/palette.js`, and again as variables in `styles/base.css`. A menu is read as plum ink on cream paper, with magenta as the second print; yellow and cyan are for dark grounds, or in an ink outline.
- **Buttons** are slanted slabs with upright words: `shared/utils/slab.js` on the canvas (`drawButton` in `classic/entities/overlays/widgets.js`), and on the page a `::before` of every button in a menu except the fighter cards, coloured by `--slab` (`base.css`).
- **Words on the canvas** (`text.js`): `mkText` for a heading in a named style, `lettering` for outlined words, `plainText` for small ones on a dark ground, `inkText` on paper.
- **Behind the menus** is `shared/utils/duskBackdrop.js`, painted once. The title screen paints the same sky with the sun on it (`classic/entities/stage/paintTitle.js`).

The 2D fight's own readings keep their gold frames (`goldFrame`).

### Sprite cache: `shared/utils/cache.js`

Anything expensive and unchanging is painted once and then copied: `cachedSprite`, `textSprite`, `makeLayer`, `drawGlow`. The browser can empty every canvas at any time (a graphics driver reset, a sleeping laptop), so `repaintAfterLoss` in `Game.js` throws all of it away and paints again, the dusk behind the menus included (`shared/utils/duskBackdrop.js`, on its own so that the 3D select imports no arena painters). A picture kept anywhere other than `SPRITES` or `LAYERS` has to be painted again there too.

## Online play

Every browser runs the whole fight. Only inputs cross the network. A party code is the name of its room, and one that starts with `3d` is a party of the 3D game (`shared/engine/online/roomCodes.js`); `index.js` sends each to its game.

`server/worker.js` gives each player a seat (two in a room, six where the name starts with `3d`) and relays messages, each marked with the seat it came from; it knows nothing about the game. It passes everything on in one order and says `left` once, after all that the one who left has sent, however the connection ended. The page closes its connection as it is left (`pagehide`), because a reload may not reach the server otherwise. Whoever has waited 10 s for somebody's input sends `silent`, in a 3D party with the `seats` waited for, and the server then drops those of them it has not heard from for 10 s.

`shared/engine/online/lockstep.js` runs a tick only when the inputs of all seats for it have arrived. One who has been `drop`ped is played to the last input they sent and is null from then on, on the same tick everywhere.

### The 2D match

1. `session.js` joins `/room/<name>`. A typed code that gets seat 0 means nobody was there.
2. Each picks a fighter. Seat 0 sends `start` with the picks and the input delay it worked out from a ping.
3. `BattleScene` skips the step while the lockstep waits.
4. Every 60 ticks the two compare `fingerprint()`; a difference stops the match.

### The 3D match

1. `tenkaichi/online/party.js` joins the room and opens the party screen (`party3d`). Whoever has been there longest is the host: the first of `seats`. The host alone changes the lobby (`lobby.js`, plain data), on what the others `ask`, and sends it whole. A lobby or a start is taken from the host only. `playing` in it are the seats of the match under way, so that whoever becomes the host knows when the last of them has gone. When the host leaves, the next one carries on from the last lobby sent.
2. Start: the host sends `start` with the round, the seed, the fighters, who drives each, the arena and the input delay, from the times to the two farthest players. Each page loads and says `loaded`; the flight stands until all have. One still loading says so every 2 s (`awaitLoads`), so whoever has gone quiet, a failed load included, is asked about like one whose input is missing. The entrance cannot be skipped, and a rematch has none.
3. A match is one, two or three a side (`SIZES`), and it grows to fit whoever joins; the host may change it. Whoever has no place waits. `drivers` says which seat plays each fighter, null for the computer, which every machine works out alike. Once one has left a team match the computer plays on for them from the same tick everywhere; in a fight of two the match ends.
4. The flight has a `link` (`matchLink.js`) and an `own` index: your fighter may be any of them, so the view asks `pickPair` and `listSides` in `fight3d.js` and takes nobody for index 0. `link.exchange` gives everyone's input for the next tick or null; your own goes through `wire.js` too, so that all machines step on the same numbers.
5. Once there is a result each machine sees the end out by itself, so one may watch the replay while another looks at the end screen. A rematch is a new `start`.
6. The pause dialog does not stop the match. Every 60 ticks all compare `takeFingerprint` (`sim/fingerprint.js`); a difference takes everyone back to the party with a notice.

**The fight must come out the same on every machine.** For the 3D game that is what `sim/` guarantees. In the 2D game, in anything that affects positions, health or hit boxes:

- no `Math.random()`, clock time or screen size (particles, shake and sounds may use them);
- nothing that depends on what happened in menus or an earlier match: reset it in `newMatch()`. `G.frame` is reset there because it times the breathing pose, which moves hit boxes;
- nothing read from this computer only (keyboard, unlocks, settings).

`tests/classic/lockstep.test.js` runs two copies with different random numbers and compares their hit boxes; `tests/tenkaichi/online-match.test.js` does the same for the 3D match, and `tests/tenkaichi-online.test.js` takes two pages through a 3D party.

## Recipes

| Task | Touch |
|---|---|
| Add a fighter | picture in `public/images/fighters/`, entry in `shared/config/characters.js`, lines in `shared/config/rivalries.js`, cut the head with `tools/heads/` (an entry in its `heads.js`), a model in `tools/models/roster.json`, check the select screen layout |
| Add a 3D signature or super | `tenkaichi/abilities/<key>.rules.js` and `<key>.look.js`, both tables, texts in `shared/config/moveTexts.js`, a line in `descriptions.js` (see "3D abilities") |
| Change what a move is called or calls out | `shared/config/moveTexts.js` (`shoutSize` and `shoutStyle` are in the signature file) |
| Add or change a 3D model or clip | `tools/models/` (`roster.json` for models; `LIBRARIES` in `build.py` for library clips, `FLOATS` in `float_clips.py` for the floating ones, `fight_poses.py` for the key-posed ones, `GAITS` in `step_clips.py` for the steps), a row in `tenkaichi/view/fighter/clips.js` for a new one, rebuild, `public/tenkaichi/LICENSES.md` |
| Change the body look | `PARTS` (widths, muscles, grooves) in `classic/entities/fighters/bodyShape.js`; light and skin in `bodyPainter.js`; check it on `/fighter-look.html` |
| Add a piece of clothing | an entry in `classic/config/wardrobe.js` (`covers` for cloth on the body); a hat or other shape also needs a drawer in `classic/entities/fighters/clothes.js` |
| Add a stance | an entry in `classic/constants/stances.js` and its name in `classic/config/wardrobe.js` |
| Change the look of the menus | `shared/constants/palette.js` and the variables in `styles/base.css` (see "Look") |
| Change what fighters say before a match | `shared/config/rivalries.js` (picked by `shared/state/banter.js`, shown by `VersusScene.js`) |
| Rebind keys | `classic/config/controls.js` |
| Change damage or speed | `classic/constants/moves.js` |
| Change movement or input feel | `classic/constants/fighter.js` |
| Add an attack | `classic/constants/moves.js`, a pose in `classic/constants/poses.js` (plus optional `<pose>Wind` and `<pose>Follow`), a row in `DRIVE` (`bodyMotion.js`), `chooseGroundMove` in `fighterAttacks.js` |
| Tune hit boxes and timing | press `F2` in a fight (`classic/entities/overlays/BoxOverlay.js`) |
| Add a fatality | new file in `classic/entities/fatalities/`, then `fatality` and `fatal` in the signature file |
| Add a projectile | `PROJ`, `PROJECTILE_DRAWERS`, `IMPACTS`; one marked `live` is run by `classic/entities/projectiles/liveBall.js` |
| Add voice or music | files in `public/sounds/`, list them in `shared/config/voices.js` |

## Naming

- `PascalCase.js`: a class, a scene, an overlay, or a named subsystem (`Fighter.js`, `TitleScene.js`, `Camera.js`).
- `camelCase.js`: a module of functions or data (`gameState.js`, `soundHandler.js`).
- Files in `signatures/` and `fatalities/`: named after their registry key.
- Functions start with a verb. `UPPER_CASE` for constants and lookup tables.

## Testing

```powershell
npm test
```

A new test goes into `tests/classic/` if it checks the 2D game alone and into `tests/tenkaichi/` if it checks the 3D game alone. One that checks both games, what they share or the room server stays in `tests/` itself. `npm test` finds every `*.test.js` in all three.

`tests/harness.js` builds the real bundle and runs it in a sandbox with a fake canvas, driven by real key events. `tests/roomServer.js` runs the Worker in the local Cloudflare runtime, and `tests/drawnCopies.js` reads what a mesh puts on screen. The tests cover controls, music tempo, fatalities, online play, import loops and the borders between the two games. The 3D tests import the 3D modules straight into Node where they can. How things look and sound still needs a browser check.

Browser console hooks: `__step(count, pressedCodes, typedText)`, `__go('title' | 'select' | 'vs' | 'fight' | 'select3d' | 'fight3d')`, `__game`, `__app`, `__chars`, `__sel`, `__state3d`, `__online`. `__step` replaces the typed letters, so pass them as its third argument.

## Known rough edges

- `G` is one mutable global that much of the 2D game reads and writes.
- No type checking.
- Online play is untested between different browser engines; tiny math differences could stop a match.
