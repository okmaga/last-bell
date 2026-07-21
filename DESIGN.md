# LAST BELL — design document

## Pitch

The last school bell rang… and the horde came for the gate. Hana — a
schoolgirl in a black hoodie with a skeleton print — holds the line.
Zombies march in from the yard. She blasts them, pockets their coins, and
feeds upgrade pads by the wall. Survive the timer. Fun, dynamic, a little
dark — never gory.

## Pillars

1. **Snappy** — hold-to-fire with auto-aim, knockback, screen shake,
   particles. Every hit should *feel* like a hit.
2. **Readable** — one heroine, four zombie silhouettes, pink means "yours",
   green means "theirs", gold means coins. A seven-year-old can parse any frame.
3. **Kind to kids, still a run** — two respawns with a gate HP penalty;
   death says "shake it off", not "game over" (until the third fall).
4. **A bit dark** — night palettes, red yard lamps, flickering glow.
   The dark is in the *mood*, not the content.

## Core loop

Hold the school gate → zombies spawn from the right → auto-aim blaster
(hold FIRE) → coins drop → carry coins to HERO / WALL / TOWER pads →
buy upgrades → pressure rises with the clock → survive the timer (or fall).

- **Win**: survive the difficulty timer (8 / 12 / 15 min).
- **Lose**: gate HP hits 0, or Hana dies a third time (2 respawns).
- **Health**: hearts for Hana; separate HP bar for the gate.
- **Blaster**: infinite pink bolts, hold to auto-fire at the nearest zombie
  in range. Soft re-target so aim doesn't flicker.
- **SKULL STORM (ult)**: charges on kills (+ slow trickle). Spectral skulls
  clear the yard.
- **Coins**: drop from kills; walk onto a pad to spend automatically.
- **Upgrades**:
  - **HERO** — damage, fire rate, move speed, coin magnet
  - **WALL** — wooden palisade HP; soaks spit/bones (and most melee bites) before the gate
  - **TOWER** — spawn / upgrade automated turrets (2 slots)

## Controls (iPad)

| Touch | Keyboard | Action |
|---|---|---|
| Left joystick | ← → / A D | Move along the yard |
| Green button (or flick up) | Space / W / ↑ | Jump (dodge goo) |
| Big pink button (hold) | J / X / mouse | Fire (auto-aims) |
| Skull button | K / C | SKULL STORM |
| Top-right | P / Esc | Pause |

## Difficulties

| Name | Length | Notes |
|---|---|---|
| RECESS | 8 min | Gentler spawns, tougher gate, more coins |
| DETENTION | 12 min | Baseline |
| LOCKDOWN | 15 min | Dense packs, faster / tankier zombies |

Roster unlocks over the run: walkers → runners → spitters → (rare) brutes.
Occasional **BIG GUY** events spawn a oversized tank with a toast warning.

## Enemies

| Type | Role |
|---|---|
| Walker | Shambles toward the gate |
| Runner | Fast lunge when close |
| Brute | Tanky, big gate bite, often drops a snack |
| Spitter | Keeps distance, telegraphed goo arcs |

## Art direction

- Logical world 270 px tall, rendered at 3× supersampling; sprites authored
  as small grids, auto-outlined, Scale2x ×2, drawn at CHAR_SCALE.
- Palette: deep indigo `#141021`, ink `#120b1c`, bone `#efe7d7`, accent pink
  `#ff4f9a`, ult violet `#b98cff`, zombie green `#93b06b`, coin gold `#ffd75e`.
- Hana: twin-tails with pink tips, big eye, skeleton hoodie, plaid skirt,
  knee socks, blaster.
- Zombies: hunched, glowing eyes, torn cloth, arms out — readable at a glance.

## Audio

Everything is synthesized in WebAudio (`src/audio.js`) — no files.

## Roadmap

- More tower types / pad perks
- Mid-run mini-boss at ~60% timer
- Skins unlocked by wins
- Endless overtime after the bell
