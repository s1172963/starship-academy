# Starship Academy

**Play the built site:** https://s1172963.github.io/starship-academy/  
**Built deployment branch:** `main` (static GitHub Pages files)  
**Full source code:** this `source` branch

A STEM teaching demo that combines a **Scratch-style block editor**, a **cinematic starship flight intro**, and a **Mortal-Kombat-style duel**. Students assemble real Scratch blocks (hat blocks, C-shaped loops, numeric inputs, drag-and-drop snapping) to program the hero **Thor** against **Doctor Doom**, an NPC driven by a small state-machine AI.

The UI is bilingual: English primary text with a smaller Chinese subtitle throughout.

> Unofficial, non-commercial, educational simulator. Not affiliated with SpaceX, Marvel, Mortal Kombat, or their rights holders. Characters and vehicles are stylised homages. See `NOTICE.md`.

---

## Quick start

```bash
npm install
npm run build          # outputs the runnable site into build/
```

Serve the `build/` folder with any static server, then open **starship.html**:

```bash
npx http-server build -p 8000          # http://localhost:8000/starship.html
# or: python -m http.server 8000 --directory build
```

Development server with live reload:

```bash
npm start              # webpack dev server on http://localhost:8601/starship.html
```

`build/starship.html` is this app's entry point; the other HTML files in `build/`
(`index.html`, `player.html`, …) are stock scratch-gui playgrounds and are not used here.

---

## What you can do

1. **Build a program** — drag blocks from the toolbox (Combat / Combo / Control) into the script area.
2. **Pick a hat block**
   - `▶ Game Start` — begin the duel immediately.
   - `★ Cinematic Flight` — play the launch and cabin videos (with sound), then enter the duel when they finish.
3. **Press Run** to execute the program top-to-bottom. Loops, waits, combos, and `if` conditions run in real time.
4. **Fight** — Thor attacks on command; Doom approaches, guards, retreats, and counters based on distance and health.
5. **Read the HUD** — diagonal health bars, stamina and energy meters, a 99-second round clock, a combo counter, and `FIGHT!` / `K.O.` / `FLAWLESS VICTORY` / `DOUBLE K.O.` banners.

### KO clip

When a round actually ends by knockout (either fighter, including a double K.O.), a short clip
(`assets/ko.mp4`) plays **2 seconds after** the K.O. banner so players see the finish first.
It is letterboxed in black (`object-fit: contain`) and keeps its own audio.
The clip **never** plays for Stop, Restart, Time-Up decisions, or any other non-KO ending;
Restart/Run cancel a pending clip.

### Pause behaviour

Stop freezes the fight: character animation, tweens, and the round clock all pause.
Press Stop again (or Run) to resume.

---

## Controls

| Action | Player 1 (Thor) | Player 2 (Doom, manual) |
|---|---|---|
| Move | `A` / `D` | `←` / `→` |
| Jump | `W` | `↑` |
| Block | `S` | `↓` |
| Light punch | `J` | `1` |
| Heavy punch | `K` | `2` |
| Kick | `L` | `3` |
| Hammer throw | `U` | `4` |
| Lightning | `I` | `5` |

Normally Doom is AI-controlled; the second column exists for debugging and two-player testing.

---

## Block set

| Category | Block | Purpose |
|---|---|---|
| Combat (hat) | Cinematic Flight | Plays the intro videos, then starts the duel |
| Combat (hat) | Game Start | Starts the duel immediately |
| Combat | Move forward / back N steps | Positioning |
| Combat | Jump / Dash / Dodge | Movement; Dodge grants brief invulnerability |
| Combat | Light / Heavy punch, Kick | Melee with increasing damage, wind-up, and recovery |
| Combat | Throw hammer / Lightning | Projectile / high-damage special |
| Combat | Block | Guard: damage is reduced (costs stamina) |
| Combo | Combo (C-shaped) | Runs several moves as one sequence |
| Control | Wait N seconds / Repeat N / Repeat forever | Control flow (Repeat is capped at 1000) |
| Control | If touching foe / If foe blocking | Conditional branches |

Program-triggered melee attacks are "armoured" (not interrupted mid-wind-up) and auto-close the
distance so scripted demos reliably connect.

---

## Balance (see `src/lib/starship/config.js`)

- Health / stamina / energy: 100 each for both fighters.
- Damage: light punch 8, heavy punch 16, kick 12, hammer 24, lightning 36.
- Blocking: 20% damage taken for melee (35% hammer, 50% lightning); blocked hits no longer stun.
- Round clock: 99 seconds. Stamina regenerates over time; energy fills as hits land.
- AI: decides roughly every 480 ms; approaches within ~420 px, attacks within ~200 px,
  guards more when ahead on health, presses harder when behind.

---

## Sample programs

Both samples are tuned to fight through to a KO:

- **Simple Sample** — approach, land a melee combo, then loop hammer throws and lightning.
- **Advanced KO Combo** — a longer scripted sequence with loops and conditionals for a full KO.

Load them from the "Samples" row under the game screen; the tutorial modal explains every block.

---

## Project structure

```
src/playground/starship-academy.jsx      # App shell: 3-column layout, block editor, toolbar, KO clip
src/playground/starship-academy.css      # App styles (block editor, stage, cinematics)
src/components/game/starship-game.jsx    # Phaser 3 scenes: intro/cockpit + the duel
src/lib/starship/block-defs.js           # Custom block JSON + toolbox XML
src/lib/starship/interpreter.js          # Block XML -> game command interpreter
src/lib/starship/bridge.js               # Event bus between blocks and the game
src/lib/starship/config.js               # All balance / colour / AI constants
src/lib/starship/demo-programs.js        # The two sample programs
src/lib/starship/sound.js                # Procedural Web Audio sound effects
assets/launch.mp4, cabin.mp4, ko.mp4     # Intro and KO videos
```

---

## Build, test, and checks

```bash
npm run build     # webpack production build -> build/
npm test          # lint + unit + build + integration
node smoke.mjs    # optional headless smoke test (needs local Chrome)
```

The starship bundle is content-hashed (`starship.<hash>.js`), so browsers pick up new builds
without manual cache clearing.

---

## License

Built on a trimmed scratch-gui (AGPL-3.0-only) and released under **GNU AGPL-3.0-only**;
see `LICENSE`. Upstream attribution is in `NOTICE.md`. Phaser, React, and other dependencies
retain their own MIT licenses.
