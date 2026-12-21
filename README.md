# NTP Fighting Championship

A 2D fighting game starring the NTP crew, played in the browser. Plain JavaScript and Canvas, bundled with Vite.

## Run it

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+.

```powershell
npm install       # once
npm run dev       # open the address it prints; reloads on save
```

| Command | What it does |
|---|---|
| `npm run build` | makes `dist\`; open `dist\index.html` by double-click |
| `npm test` | runs the tests |
| `npm run lint` | checks the code |

To give the game to someone without Node, send them the whole `dist\` folder.

## Controls

| Action | Keys |
|---|---|
| Walk | `A` `D` or `←` `→` |
| Jump / crouch | `W` / `S` or `↑` `↓` |
| Block | hold away from the opponent (add `S` for low block) |
| Dash / back-dash | double-tap forward / back |
| Left punch (L) | left click or `J` |
| Right punch (R) | right click or `K` |
| Heal (CORBA), once per match | `E` |
| Pause and help | `P` |
| Back to fighter select | `Esc` |
| Music / voice on or off | `M` / `V` (voice: title screen) |
| Rematch | `Enter` or click |

| Move | Input |
|---|---|
| Signature | L R R L |
| Roundhouse | L L R |
| Hook | L R L |
| Body kick | R R |
| One-two | L R |
| Uppercut | `S` + L |
| Sweep | `S` + R |
| Jump punch / kick | L / R in the air |
| Throw | forward + R, up close |

A match is best of 3. On match point, type the dizzy opponent's name during **FINISH HIM** for a fatality, or hit them for a normal finish.

## Fighters

| Fighter | Signature | Fatality |
|---|---|---|
| Zebi | Herman Miller chair | giant chair from the sky |
| Slavko | Foosball table | giant foosball shot |
| Djox | 200 kg barbell | a very long German word lands on the loser |
| Gari | PROOOBAJJ kick | kicks the loser into the moon |
| Luka | AI Amaterasu | turns into Claude and takes over the screen |
| Saki | History book | a joke that pops the loser's head |
| Dragan (locked at first) | Barrel of beer | falls down drunk |

## Add a fighter

1. Put a picture in `public\images\fighters\`. The file name becomes the fighter's name.
2. Add a line in `src\config\characters.js`. The comments there explain each field.
3. Check that the select screen still fits.

Voice lines and music go in `public\sounds\`, listed in `src\config\voices.js`.

## Working on the code

[ARCHITECTURE.md](ARCHITECTURE.md) covers the folder layout, patterns and recipes. [CLAUDE.md](CLAUDE.md) holds the rules for AI agents.
