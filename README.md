# LAST BELL 🔔💀

Hold the school gate. Hana blasts the horde, pockets coins, and feeds upgrade
pads while the timer ticks down.

Built as a dad-and-daughter project: a 2D gate-defense run for iPad (and any
browser), with zero dependencies — no engine, no build step, no npm. Every
sprite, sound, and knob lives in plain readable JavaScript.

Auto-aim blaster, HERO / WALL / TOWER upgrades, two respawns, three
difficulties (8 / 12 / 15 minutes).

## Play it

```bash
# from this folder — any static server works
python3 -m http.server 8000
```

Open http://localhost:8000. On desktop use the keyboard; on iPad open the same
address over Wi-Fi (`http://<your-mac-ip>:8000`) and play with thumbs.

**Install on iPad:** once hosted, Safari → Share → **Add to Home Screen**.

## Controls

| Touch (iPad) | Keyboard | Action |
|---|---|---|
| Left joystick | ← → / A D | Move |
| Green button (or flick up) | Space / W / ↑ | Jump |
| Big pink button (**hold**) | J / X / mouse | Fire — **auto-aims** nearest zombie |
| Skull button (when it glows) | K / C | **SKULL STORM** ult |
| Top-right dot | P / Esc | Pause |
| — | M | Mute |

Walk onto gold pads near the gate while carrying coins to buy upgrades.

## Tweak everything

All the knobs live in [src/config.js](src/config.js) — player speed, gate HP,
upgrade costs, respawn count, even the title. Change a number, refresh, play.

Art is text grids in [src/art.js](src/art.js). Difficulties and spawn curve
live in [src/levels.js](src/levels.js).

## Cheat codes 🕹️

```js
LB.cheat.ult()        // fill the ult meter
LB.cheat.coins(50)    // pocket coins
LB.cheat.time(60)     // jump the clock
LB.cheat.finish()     // win now
LB.state()            // see what the game is thinking
LB.sheet()            // view the sprite sheet
```

`?auto=game` (also `title`, `diffs`, `fight`, `ult`, `dead`, `results`, `sheet`)
runs scripted demos for screenshots.

## Deploy (GitHub Pages)

```bash
gh repo create last-bell --public --source . --push
gh api repos/{owner}/last-bell/pages -X POST -f 'source[branch]=main' -f 'source[path]=/'
```

Bump `SW_VERSION` in [sw.js](sw.js) when you ship so installed iPads refresh.

## Repo layout

```
index.html        entry point + PWA meta
manifest.json     home-screen install metadata
sw.js             offline cache
icons/            app icons
src/config.js     every tunable number
src/art.js        sprites + bitmap font
src/audio.js      synthesized SFX + music
src/input.js      multitouch + keyboard
src/levels.js     difficulties, spawn curve, arena art
src/game.js       gate defense gameplay
src/ui.js         HUD, menus, results
src/main.js       boot, loop, saves
```

## License

MIT — see [LICENSE](LICENSE).
