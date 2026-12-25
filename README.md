# NTP Fighting Championship

A fighting game starring the NTP crew, played in the browser: a 3D fight in the style of Budokai Tenkaichi, where the fighters fly, and the 2D classic game it grew from. Plain JavaScript, Canvas and three.js, bundled with Vite.

## Run it

You need [Node.js](https://nodejs.org) 22.19+.

```powershell
npm install       # once
npm run dev       # open the address it prints; reloads on save
```

| Command | What it does |
|---|---|
| `npm run build` | makes `dist\`; double-clicking `dist\index.html` plays the 2D classic game |
| `npm test` | runs the tests |
| `npm run lint` | checks the code |
| `npm run deploy` | builds and puts the game online (see below) |

To give the game to someone without Node, send them the whole `dist\` folder. Opened from disk it has the 2D classic game only: the 3D game needs a web address.

## Play the 3D game

Run `npm run dev` and open the address it prints (or open the online game), then press **PLAY** (`Enter`, or A or Start on a gamepad) to fight the computer, or **TRAINING** (`T`) to practise. It needs a browser with WebGL2 and a keyboard and mouse or a gamepad.

1. Under the fighters, choose how many fight on a side: **1 v 1**, **2 v 2** or **3 v 3** (`Tab` reaches it, or `X` on a gamepad). Then choose your fighter, the computer fighters on your side and the opponents, or leave any but yours to chance with **Random**. Click, or move with the arrows or `W` `A` `S` `D` and press `Enter` or `Space`. On a gamepad: D-pad or stick to move, A to pick, B to step back, Back to leave.
2. Beside that, choose the arena: the **River**, the **Rooftop city** at dusk, or **Random** (`Tab` reaches it, or `Y` on a gamepad).
3. Fight. You always face your opponent: forward flies at them, left and right circle them.

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move towards, away from and round the opponent | `W` `A` `S` `D` or arrows | left stick |
| Fly up / down | `Space` / `C` | A / B |
| Next / last opponent to lock on to, in a team fight | `Tab` / `Q` | D-pad right / left |
| Dash, chase a launched opponent | `Shift`, or tap a direction twice | RB |
| Punch; hold to smash | left click or `J` | X |
| Kick | right click or `K` | Y |
| Energy shot; hold for a big one | `E` | right stick pressed in (R3) |
| Charge energy | hold `I` | LT |
| Block; tap just in time to parry | `L` | LB |
| Aim a smash: up, down or a side as you let go | `Space`, `C`, `A` or `D` as you release `J` or left click | A, B or left stick sideways as you release X |
| Point-blank blast: shot once a blow of a combo has landed (20 energy) | `E` | R3 |
| Vanish: tap block with left or right just before a blow (20 energy) | `A` or `D`, and tap `L` | left stick sideways, and tap LB |
| Throw, or break out of one: punch and kick together, close up | `J` + `K`, or both mouse buttons | X + Y |
| Personal space: shove while blocking (35 energy) | `L` + `J` or left click | LB + X |
| Reply all: answer a chase blow (25 energy) | tap `L` as it lands | tap LB as it lands |
| Overtime: with full energy, keep charging 1 s | hold `I` | hold LT |
| Clash, when two big shots meet: press more than they do | `J` or left click | X |
| Signature move (half the energy) | `U` | RT |
| Super (full energy) | `O` | LT and RT |
| Corba: heal once a match | `H` | D-pad up |
| Pause, with the controls | `P` or `Esc` | Start or Back |
| Music on or off | `M` | |

Combos are four punches and kicks in any order, each pressed as the one before lands. The last one says where they go:

| Press | The last one sends them |
|---|---|
| Punch, punch, punch, punch | pushes gently away |
| Punch, punch, punch, kick | up, can be chased |
| Punch, kick, punch, kick | aside |
| Kick, kick, kick, kick | slams down |
| Any other, ending in a punch | hard, the way it came |
| Any other, ending in a kick | hard, the way it came |

Ways to attack, and to get out of one:

- **Aimed smash.** Let a smash go holding up to launch them upwards, down to slam them into the ground (they bounce), or left or right to send them sideways. Every one of them can be chased.
- **Point-blank blast.** As a punch or kick of a combo lands, press shot to end it with a blast, once a combo. It counts towards the combo's damage limit; without the energy the press does nothing.
- **Vanish.** Timed like a parry, but with left or right held: you reappear at their side and they are open for a moment. Without a direction it is still a parry.
- **Throw.** It goes through a guard. It misses anyone flying, lying down or out of reach, and a miss leaves you open. Caught, press punch and kick at once to break out.

Four more things any fighter can do:

- **Personal space.** A ring that knocks a close opponent away, with no damage. It costs its energy even when it meets nobody, and leaves you open for a moment. A guard holds against it.
- **Reply all.** Chased while flying, tap block just before the blow: you come out behind the chaser, unhurt, and they are stunned. Mashing block does not work.
- **Overtime.** The whole bar for 8 s of faster flight and one more chase in a combo. No extra damage, no signature or super while it lasts, and not while another power-up runs.
- **Clash.** When your big shot meets theirs, you both lock for 2 s. Whoever presses punch more sends the other one the shot; a tie cancels both. About six presses a second is the most that counts.

A match lasts three minutes, or until someone runs out of health.

In a **team fight** you are locked on to one opponent at a time, the one under the yellow arrow; `Tab` and `Q` (D-pad right and left) go round the ones still standing. Names in blue are on your side, and nothing you do hurts them. A side has lost when all of it is out, or when it has less health in all as the time ends. If you are out before that, you watch a teammate, and the same keys change whom.

The pause and end screens offer **Choose fighters** again.

The two trade a line as they step up, and the winner has one too. The end screen's **Watch the ending** shows the last few seconds again at half speed. Any button skips the entrance and the replay.

In training there is no clock and nobody drops; health and energy refill. The pause screen picks what the dummy does (stands, blocks, attacks or fights back), and its box turns training on or off.

### Fighters in 3D

"Them" is the opponent. The select and pause screens show the same lines.

| Fighter | Signature (half the energy) | Super (full energy) |
|---|---|---|
| Zebi | **Herman Miller chair.** Hurls a giant chair that steers after them and sends them flying. | **Centaur charge.** Charges as a centaur and sends them flying. Block or dash aside. |
| Slavko | **Foosball trap.** Leaves a trap where they are that launches them. Up to 3 wait. | **Human foosball.** A rod drops where they stand, spins and flings them. Move or block. |
| Djox | **200 kg whirlwind.** Spins with a barbell for 2.5 s: steer it. Unstoppable, half damage. | **Bench press.** Grabs from very close, no blocking it: three presses and a throw. |
| Gari | **PROOOBAJJ kick.** Runs in and kicks them flying. Punches do not stop it. Dash aside. | **Penalty.** A hard penalty that sends them flying. Hold left or right to curve. |
| Luka | **AI Amaterasu.** A wide, slow swarm: most of its damage burns on afterwards. | **Context window.** A window shuts round them and tokens rain in. Get out or block. |
| Saki | **History book.** Throws the history book, hard and very fast. | **Stack overflow.** Six heaps of books drop on them one by one. Keep moving or block. |
| Dragan | **Barrel of beer.** Drinks a barrel: hits 50% harder and is 15% faster for 6 s. | **Beer flood.** Floods 14 m of the arena for 6 s: drains and slows them. Fly above. |
| Ludaja | **Pumpkin throw.** A pumpkin on their head: no flying up or down for 3 s. | **Pumpkin head.** A pumpkin drops on them and swaps their controls for 6 s. |
| Zoki | **Korner headbutt.** Charges head first: they see stars for 2.5 s. Dash aside. | **Corner kick.** A leaping header that sends them flying. Block or dash aside. |
| Kosmajac | **Psychic blast.** A mind wave that dazes them for 3 s, or until the third hit. | **Levitation slam.** Lifts them from up to 25 m and slams them. Block as it takes hold. |
| Kare | **Football shot.** A ball that bounces for 5 s. Any punch or kick sends it back. | **Sliding tackle.** A sliding tackle into a juggle of kicks. Block or dash aside. |
| Mare | **Glue rush.** Hits 15% harder and is 15% faster for 2 s. | **Superglue.** A big blob of glue: stuck for 2 s, or until the third hit. |
| Kumara | **Tiger.** Whistles up a tiger that pounces once. Dash out of its way. | **Elephant ride.** Rides an elephant over them: stunned for 3 s. Block or dash aside. |
| Neven | **Ticket storm.** Three tickets in a fan: full damage only if all three hit. | **Sprint rage.** Hits 25% harder, takes 40% less and moves a bit faster for 6 s. |
| Mirta | **4 red pills.** 50% more damage for 30 s, but death unless the fight is won in 15 s. | the same move, for the full bar |
| Kofi | **Dizzy riff.** A riff that reverses their movement controls for 4 s. | **PRAVA VISINA.** Looks half as big and hits 50% harder for 8 s. Same reach. |
| Rajs | **Face egg.** Throws a heavy egg that wears their guard down. | **Arena lift.** Tips the arena: they slide, slam and see stars. Cannot be blocked. |
| Vladimir | **Trovanje.** Spits poison: most of its damage drains them over 2.5 s. | **Timesheet penalties.** A fast 5000 dinar bill that sends them flying. Rise, dash or block. |

The address can skip the choosing: `?3d` opens the fighter select, `?3d=neven` puts you in as Neven against Rajs, and `&training`, `&arena=rooftop` or `&size=3` (three a side) can be added to either. Training is always one against one.

A laptop with a touchscreen gets the 3D game. On a phone or tablet, in a browser without WebGL2 and from disk, **PLAY** and **TRAINING** open the 2D classic game.

## 2D classic

The original side-on fight. Where the 3D game runs, press **2D CLASSIC** on the title screen (or `2`): **PLAY** and **TRAINING** then open the 2D game, until you press **3D GAME** or reload. Everywhere else they open it straight away.

### Training

Press **TRAINING** (or `T`), pick your fighter, then the dummy. There is no timer, nobody gets knocked out, the meter stays full and health comes back after a moment. `T` changes what the dummy does (stands, blocks, blocks low, jumps, punches, fights back), `Backspace` resets positions and `F2` shows hit boxes. The top of the screen shows your clicks and the damage of the last combo.

### Arenas

After the wardrobe you pick where to fight: the temple, the office, a rooftop, the server room, a splav on the river, the lounge, in front of the NTP building or in front of Vega IT. RANDOM takes a different one each match. Online, both players pick; if they disagree, one of the two is drawn.

### Controls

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

### Fighters

| Fighter | Signature, and super where it says | Fatality |
|---|---|---|
| Zebi | Herman Miller chair | giant chair from the sky |
| Slavko | footballer popping up from the floor | giant foosball shot |
| Djox | spinning 200 kg barbell, walk while it spins | a very long German word lands on the loser |
| Gari | PROOOBAJJ kick | kicks the loser into the moon |
| Luka | AI Amaterasu | turns into Claude and takes over the screen |
| Saki | History book | a joke that pops the loser's head |
| Dragan | Barrel of beer | falls down drunk |
| Kumara | a tiger pounces once and runs away; super: rides an elephant that stuns you for 3 s | 30 friends from Thailand jump on you; a Thai flag drops when he wins |
| Ludaja | throws a pumpkin that sticks on your head: no jumping or ducking for 3 s; super: a pumpkin drops on you and swaps your left and right for 6 s | a giant pumpkin makes a pie of you |
| Zoki | yells, charges and headbutts: stuns you for 2.5 s; super: meets a corner with a diving header | climbs into a tank and fires |
| Kosmajac | a psychic wave from the head: stuns you for 3 s or three hits; super: lifts you and smashes you into both sides | grows ten metres tall and steps on you |
| Kare | a football that bounces about for 5 s, and any punch or kick sends it back; super: a sliding tackle into a juggle of kicks | a bicycle kick: the ball goes through your head |
| Mare | snorts glue: 15% stronger and faster for 2 s; super: a blob that glues you to the floor for 2 s | glues you head to toe until you run out of breath |
| Neven | throws three Azure DevOps tickets; super: goes big and red for 6 s, hits harder and takes less (his hit box stays normal size) | a padel serve that cuts you in half |
| Mirta | 4 red pills (his only move, also his super): +50% damage, but he must win the round within 15 s or he drops dead and loses it | throws a giant walking stick that splits you in half |
| Kofi | a guitar riff that swaps your left and right for 4 s; super: PRAVA VISINA, half his size and +50% damage for 8 s | drops a piano on you |
| Rajs | throws an egg with his face on it; super: lifts the arena for 4 s, you slide down and slam into the edge | flips the foosball table on you |
| Vladimir | Trovanje: spits toxic fluid that poisons you; super: Timesheet Penalties, a 5000 dinar bill shot at you | a giant 5000 dinar bill flattens the loser |

## Play online

Press **Play online** on the title screen and create a party, then send the party code or the link to the others. They press **Play online**, type the code and press **Join party**. The code tells which game it is for.

**3D party** (the code starts with `3d`): everyone picks a fighter on the party screen and presses **Ready**; whoever has been in the party longest is the host, picks the arena and how many fight on a side, and presses **Start**. Up to six can play, three a side. **Change side** moves you to the other side, and the computer plays every place nobody has taken. `P` opens the menu without stopping the match. A rematch starts once everyone has asked for it, and **Choose fighters** takes everyone back to the party screen. If someone leaves in the middle of a team fight, the computer plays on for them; in a fight of two, you are back in the party. It needs what the 3D game needs.

**2D classic party**: each of you picks a fighter. `Esc` leaves the match, `P` shows help without pausing, and a rematch starts once both ask.

To try it on your own machine, open two browser windows:

```powershell
npm run build
npx wrangler dev      # open the address it prints
```

The button is missing when `dist\index.html` is opened from disk, and `npm run dev` has no room server.

## Release

The title screen shows the `version` from `package.json`. Raise it for each release with `npm version patch --no-git-tag-version` (or `minor`, `major`).

## Put it online

The game has real coworkers' photos, so lock the address before the game goes up.

1. `npx wrangler login`
2. `npx wrangler deploy --assets server\placeholder` puts up an empty page and prints its `workers.dev` address.
3. In Cloudflare: Zero Trust > Access controls > Applications > add a **self-hosted** application for that address, with an **Allow** policy whose **Emails** rule lists your team. Do not use the Worker's own "Protect behind Access" switch: it blocks the connections multiplayer needs.
4. Open the address in a private window. It must ask you to sign in.
5. `npm run deploy` puts up the game. Repeat this step for every update.

## Add a fighter

1. Put a picture in `public\images\fighters\`. The file name becomes the fighter's name.
2. Add a line in `src\shared\config\characters.js`. The comments there explain each field.
3. Check that the select screen still fits.

Voice lines and music go in `public\sounds\`, listed in `src\shared\config\voices.js`.

## Working on the code

[ARCHITECTURE.md](ARCHITECTURE.md) covers the folder layout, patterns and recipes. [CLAUDE.md](CLAUDE.md) holds the rules for AI agents.
