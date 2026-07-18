# LAST BELL 🔔💀

An after-school zombie run. A schoolgirl, a blaster, and one very bad walk home.

Built as a dad-and-daughter project: a 2D side-scrolling action runner for iPad
(and any browser), with zero dependencies — no engine, no build step, no npm.
Every sprite, sound, and level lives in plain readable JavaScript.

Five levels with their own synthesized soundtracks, six zombie breeds —
including leaping Pouncers, goo-spitting Spitters, and bone-throwing
Hurlers — a full-health SNACK POWER buff that doubles your bolts, a
chargeable SKULL STORM ult, a boss fight against THE PRINCIPAL at the
school gate, and a victory butt-shake for the decoy dummy waiting at
every finish line.

| | |
|---|---|
| ![title](shots/title.png) | ![fight](shots/fight.png) |
| ![boss](shots/boss.png) | ![skull storm](shots/ult.png) |

## Play it

```bash
# from this folder — any static server works
python3 -m http.server 8000
```

Open http://localhost:8000. On desktop use the keyboard; on iPad open the same
address over Wi-Fi (`http://<your-mac-ip>:8000`) and play with thumbs.

**Install on iPad:** once the game is hosted (see Deploy below), open it in
Safari → Share → **Add to Home Screen**. It launches fullscreen with its own
icon and works offline after the first load.

## Controls

| Touch (iPad) | Keyboard | Action |
|---|---|---|
| Left joystick | ← → / A D | Run |
| Green button (or flick joystick up) | Space / W / ↑ | Jump |
| Big pink button (hold) | J / X / mouse | Fire |
| Skull button (when it glows) | K / C | **SKULL STORM** ult |
| Top-right dot | P / Esc | Pause |
| — | M | Mute |

## Tweak everything

All the knobs live in [src/config.js](src/config.js) — player speed, zombie
HP, ult charge cost, drop rates, even the game's title and the heroine's name.
Change a number, refresh, play. That's the whole workflow.

The art is text: every sprite in [src/art.js](src/art.js) is a little grid of
characters where each letter is a pixel color. Edit the grid, refresh, and
Hana has a new haircut. Levels are plain data in [src/levels.js](src/levels.js)
— copy one, move the zombies around, and you've made level 4.

## Cheat codes 🕹️

Open the browser console and try:

```js
LB.cheat.ult()        // fill the ult meter
LB.cheat.unlockAll()  // unlock every level
LB.cheat.warp(3000)   // teleport along the level
LB.state()            // see what the game is thinking
LB.sheet()            // view the whole sprite sheet
```

`?auto=game` (and `title`, `ult`, `dead`, `results`, `sheet`, `fight`,
`levels`, `spit`, `boss`, `dance`) in the URL runs scripted demo scenarios —
used for automated screenshots.

## Deploy (GitHub Pages)

```bash
gh repo create last-bell --public --source . --push
gh api repos/{owner}/last-bell/pages -X POST -f 'source[branch]=main' -f 'source[path]=/'
```

A minute later the game is live at `https://<you>.github.io/last-bell/`.
After that, every `git push` updates the live game. When you ship an update,
bump `SW_VERSION` in [sw.js](sw.js) so installed iPads pick it up.

(Alternative: drag a zip of this folder onto [itch.io](https://itch.io) as an
HTML game — no repo needed.)

## Replacing the art

The built-in pixel art is designed to be replaced piece by piece:

1. Draw a character in any pixel editor ([Piskel](https://www.piskelapp.com)
   is free and runs in the browser — great for kids). Hana is 22×28 pixels.
2. Either transcribe it into the letter-grids in `src/art.js` (each letter =
   one palette color), or add new colors to `PAL` first.
3. Refresh. Done — the outline is added automatically.

See [DESIGN.md](DESIGN.md) for the full art direction and roadmap.

## Repo layout

```
index.html        entry point + PWA meta
manifest.json     home-screen install metadata
sw.js             offline cache (only active when deployed)
icons/            app icons (regenerate: node tools/make-icons.mjs)
src/config.js     every tunable number
src/art.js        all sprites (pixel grids) + bitmap font
src/audio.js      synthesized sound effects + music
src/input.js      multitouch joystick/buttons + keyboard
src/levels.js     level data + scenery painters
src/game.js       gameplay: player, zombies, bullets, ult
src/ui.js         HUD, touch controls, menus
src/main.js       boot, game loop, scenes, saves
```

## License

MIT — see [LICENSE](LICENSE).
