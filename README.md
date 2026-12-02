# Starship Academy

A browser-based, Scratch-style block programming platform for lower-secondary STEM and computational thinking.

**Play here:** https://s1172963.github.io/starship-academy/  
**Entry page:** `starship.html`  
**Full source code:** https://github.com/s1172963/starship-academy/tree/source

Students drag combat blocks into a script area and press **Run**. A custom interpreter turns the block program into Phaser game commands, and Thor fights an NPC opponent, Doctor Doom. A short launch and cabin cinematic establishes the scenario, while the larger fighting stage and HUD make the result of each program visible.

This repository hosts the **built static site** used by GitHub Pages. It is not the editable source tree.

## Classroom use

- **Target learners:** Secondary 1–2 (ages 12–14), mixed ability.
- **Module length:** two 60-minute lessons, or one 90-minute workshop.
- **Prior knowledge:** no text-based programming required; basic Scratch familiarity is helpful.
- **Computational thinking:** decomposition, algorithmic thinking, abstraction, pattern recognition, evaluation, and debugging.
- **Equipment:** Chrome or Edge on a laptop or desktop. No installation or account is needed.

A typical sequence:

1. **Lesson 1 — predict, run, debug:** students predict what the sample program will do, read the blocks, change one parameter, and compare the outcome.
2. **Lesson 2 — design under constraints:** students plan with pseudocode, build a combo that K.O.s the opponent in eight blocks or fewer, test it, and revise after peer feedback.

## Quick start

1. Open the play link above.
2. Click **Run** once and allow audio in the browser.
3. Load **Simple Sample** or **Advanced KO Combo** from the Samples row.
4. Drag blocks from the toolbox into the script area and press **Run**.
5. Use **Stop** to pause and **Restart** between pairs. Progress is not saved between sessions.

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

Doom is normally AI-controlled. The second column exists for debugging and two-player testing.

## Block set

| Category | Block | Purpose |
|---|---|---|
| Combat (hat) | Cinematic Flight | Plays the intro videos, then starts the duel |
| Combat (hat) | Game Start | Starts the duel immediately |
| Combat | Move forward / back N steps | Positioning |
| Combat | Jump / Dash / Dodge | Movement; Dodge grants brief invulnerability |
| Combat | Light / Heavy punch, Kick | Melee with different damage, wind-up, and recovery |
| Combat | Throw hammer / Lightning | Projectile and high-damage special |
| Combat | Block | Guard; reduces damage and costs stamina |
| Combo | Combo (C-shaped) | Runs several moves as one sequence |
| Control | Wait N seconds / Repeat N / Repeat forever | Control flow; Repeat is capped at 1000 |
| Control | If touching foe / If foe blocking | Conditional branches |

## Repository contents

- `starship.html` — the app entry point
- `starship.16117999.js` — the compiled application bundle
- `assets/` — videos, images, and audio used by the platform
- `static/` — Scratch GUI static assets
- `index.html`, `player.html`, `extension-worker.js`, `favicon.ico` — supporting files from the Scratch GUI build

## Teacher materials

Teacher Notes, the deployment guide, and the accompanying slide deck are submitted separately with the INT6064 Individual Pedagogical Artifact.

## Attribution and licence

This is an unofficial, non-commercial educational simulator. It is not affiliated with SpaceX, Marvel, Mortal Kombat, or their rights holders; characters and vehicles are stylised educational homages.

The project is built on a trimmed version of `scratch-gui` (AGPL-3.0-only) and uses Phaser, React, and other dependencies under their respective licences. Upstream attribution applies.
