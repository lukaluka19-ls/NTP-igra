# NTP Fighting Championship

A 2D fighting game starring the NTP crew, played in the browser, with a 3D mode. Plain JavaScript, Canvas and three.js, bundled with Vite.

## Run it

You need [Node.js](https://nodejs.org) 22.19+.

```powershell
npm install       # once
npm run dev       # open the address it prints; reloads on save
```

| Command | What it does |
|---|---|
| `npm run build` | makes `dist\`; open `dist\index.html` by double-click |
| `npm test` | runs the tests |
| `npm run lint` | checks the code |
| `npm run deploy` | builds and puts the game online (see below) |

To give the game to someone without Node, send them the whole `dist\` folder.

## Release

The title screen shows the `version` from `package.json`. Raise it for each release with `npm version patch --no-git-tag-version` (or `minor`, `major`).

## Put it online

The game has real coworkers' photos, so lock the address before the game goes up.

1. `npx wrangler login`
2. `npx wrangler deploy --assets server\placeholder` puts up an empty page and prints its `workers.dev` address.
3. In Cloudflare: Zero Trust > Access controls > Applications > add a **self-hosted** application for that address, with an **Allow** policy whose **Emails** rule lists your team. Do not use the Worker's own "Protect behind Access" switch: it blocks the connections multiplayer needs.
4. Open the address in a private window. It must ask you to sign in.
5. `npm run deploy` puts up the game. Repeat this step for every update.

## Play online

Press **Play online** on the title screen, then **Create party**, and send your opponent the party code (or the link). They press **Play online**, type the code and press **Join party**. Each of you then picks a fighter. `Esc` leaves the match, `P` shows help without pausing, and a rematch starts once both ask.

To try it on your own machine, open two browser windows:

```powershell
npm run build
npx wrangler dev      # open the address it prints
```

The button is missing when `dist\index.html` is opened from disk, and `npm run dev` has no room server.

## Training

Press **Training** on the title screen (or `T`), pick your fighter, then the dummy. There is no timer, nobody gets knocked out, the meter stays full and health comes back after a moment. `T` changes what the dummy does (stands, blocks, blocks low, jumps, punches, fights back), `Backspace` resets positions and `F2` shows hit boxes. The top of the screen shows your clicks and the damage of the last combo.

## 3D fight

A flying fight against the computer in 3D, in the style of Budokai Tenkaichi. Press **3D FIGHT** on the title screen (or `3`), or add `?3d` to the address. Choose your fighter and then your opponent, or leave the opponent to chance with **Random**: click, or move with the arrows or `W` `A` `S` `D` and press `Enter` or `Space`; on a gamepad use the D-pad or stick, A to pick, B to step back and Back to leave. The pause and end screens offer **Choose fighters** again. Under the fighters you choose the arena: the **River**, the **Rooftop city** at dusk, or **Random** (`Tab` reaches it, or `Y` on a gamepad). `?3d=neven` skips the choosing and puts you in as Neven against Rajs, and `?3d&training` opens training. It needs a web address (`npm run dev` or the online game, not `dist\index.html` from disk), a browser with WebGL2 and a keyboard or gamepad: there are no touch controls.

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move round the opponent | `W` `A` `S` `D` or arrows | left stick |
| Fly up / down | `Space` / `C` | A / B |
| Dash, chase a launched opponent | `Shift`, or tap a direction twice | RB |
| Punch and kick; hold to smash | left click or `J` | X |
| Energy shot; hold for a big one | right click or `K` | Y |
| Charge energy | `E` | LT |
| Block; tap just in time to parry | `F` | LB |
| Corba: heal once a match | `H` | D-pad up |
| Pause, with the controls | `P` or `Esc` | Start or Back |
| Music on or off | `M` | |

A match lasts three minutes, or until someone runs out of health. In training there is no clock and nobody drops; health and energy refill. Turn it on with the box on the pause screen and pick what the dummy does there: stands, blocks, attacks or fights back.

## Arenas

Each fight picks one at random: the temple, the office, a rooftop, the server room or a splav on the river.

## Controls

| Action | Keys |
|---|---|
| Walk | `A` `D` or `←` `→` |
| Jump / crouch | `W` / `S` or `↑` `↓` |
| Double jump | press jump again in the air |
| Wall jump | jump into the wall, then press jump again to spring off it over the opponent |
| Perfect block (no damage, fills meter) | press back just as the hit lands |
| Guard meter (blue bar) | blocking drains it; empty means stunned |
| Roll through the opponent | hold `S`, double-tap `A` or `D` |
| Block | hold away from the opponent (add `S` for low block) |
| Dash / back-dash | double-tap forward / back |
| Left punch (L) | left click or `J` |
| Right punch (R) | right click or `K` |
| Heal (CORBA), once per match | `E` |
| Break away (35% of the meter) | `Q` |
| Pause and help | `P` |
| Back to fighter select | `Esc` |
| Show hit boxes and move phases (for tuning) | `F2` |
| Music / voice on or off | `M` / `V` (voice: title screen) |
| Rematch | `Enter` or click |

The ability meter fills when you hit or get hit, faster when you get hit, and carries over between rounds. The super is a separate move per fighter. Every signature that hits does 10 damage and every super that hits does 20, whoever uses it and whatever combo or power-up it comes with. Power-ups do no damage themselves. Break away knocks the opponent off you while you are being hit or blocking.

The fourth hit in a row knocks the opponent down, so nobody can be stun locked.

| Move | Input |
|---|---|
| Signature (half meter) | L R R L |
| Super signature (full meter) | R L L R |
| Roundhouse | L L R |
| Hook | L R L |
| Body kick | R R |
| One-two | L R |
| Uppercut | `S` + L |
| Sweep | `S` + R |
| Jump punch / kick | L / R in the air |
| Throw | forward + R, up close |
| Break a throw | R as you are grabbed |
| Get up: roll away / stay down longer | hold back / hold down |

A match is best of 3. On match point, type the dizzy opponent's name during **FINISH HIM** for a fatality, or hit them for a normal finish.

## Fighters

| Fighter | Signature | Fatality |
|---|---|---|
| Zebi | Herman Miller chair | giant chair from the sky |
| Slavko | footballer popping up from the floor | giant foosball shot |
| Djox | spinning 200 kg barbell, walk while it spins | a very long German word lands on the loser |
| Gari | PROOOBAJJ kick | kicks the loser into the moon |
| Luka | AI Amaterasu | turns into Claude and takes over the screen |
| Saki | History book | a joke that pops the loser's head |
| Dragan | Barrel of beer | falls down drunk |
| Kumara | a tiger pounces once and runs away; super: rides an elephant that stuns you for 3 s | 30 friends from Thailand jump on you; a Thai flag drops when he wins |
| Mare | snorts glue: 15% stronger and faster for 2 s; super: a blob that glues you to the floor for 2 s | glues you head to toe until you run out of breath |
| Neven | throws three Azure DevOps tickets; super: goes big and red for 6 s, hits harder and takes less (his hit box stays normal size) | a padel serve that cuts you in half |
| Mirta | 4 red pills (his only move, also his super): +50% damage, but he must win the round within 15 s or he drops dead and loses it | throws a giant walking stick that splits you in half |
| Kofi | a guitar riff that swaps your left and right for 4 s; super: PRAVA VISINA, half his size and +50% damage for 8 s | drops a piano on you |
| Rajs | throws an egg with his face on it; super: lifts the arena for 4 s, you slide down and slam into the edge | flips the foosball table on you |
| Vladimir | Trovanje: spits toxic fluid that poisons you; super: Timesheet Penalties, a 5000 dinar bill shot at you | a giant 5000 dinar bill flattens the loser |

## Add a fighter

1. Put a picture in `public\images\fighters\`. The file name becomes the fighter's name.
2. Add a line in `src\config\characters.js`. The comments there explain each field.
3. Check that the select screen still fits.

Voice lines and music go in `public\sounds\`, listed in `src\config\voices.js`.

## Working on the code

[ARCHITECTURE.md](ARCHITECTURE.md) covers the folder layout, patterns and recipes. [CLAUDE.md](CLAUDE.md) holds the rules for AI agents.
