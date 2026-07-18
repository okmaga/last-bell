# LAST BELL — design document

## Pitch

The last school bell rang… and nobody went home. Hana — a schoolgirl in a
black hoodie with a skeleton print — blasts her way through the zombie-infested
walk home. Short, replayable levels (1–3 minutes), one thumb to run, one thumb
to fight. Fun, dynamic, a little dark — never gory.

## Pillars

1. **Snappy** — instant restart, coyote-time jumps, hold-to-fire, knockback,
   screen shake, particles. Every hit should *feel* like a hit.
2. **Readable** — one heroine, three zombie silhouettes, pink means "yours",
   green means "theirs". A seven-year-old can parse any frame.
3. **Kind to kids, still a run** — enemies are few but real; touching one
   costs a heart and knocks you back. Green goo, not blood. Death says
   "shake it off", not "game over".
4. **A bit dark** — night palettes, fog, gravestones, flickering lamps.
   The dark is in the *mood*, not the content.

## Core loop

Run right → meet a cluster of zombies → blast or jump past them → ambushes
rise from the dirt behind you → reach the glowing school gate → shake your
butt at the decoy dummy waiting past it (hearts, "NYAH NYAH!", it wobbles
on its post) → stars, score, next level.

- **Health**: 6 hearts, top-left (portrait + segmented bar). Onigiri drops
  heal 2. Brutes always drop one — risk/reward.
- **SNACK POWER**: grab an onigiri at full health and instead of wasting it,
  Hana gets 7 seconds of BIG BOLTS — double-size, double-damage shots, gold
  sparkles, and a draining gold bar under the ult meter. Staying untouched
  is rewarded with firepower.
- **Blaster**: infinite pink bolts, hold to auto-fire at 5.5/s. Small
  knockback + stagger on normal zombies; brutes shrug it off.
- **SKULL STORM (ult)**: charges 1 per kill (full at 10) plus a slow time
  trickle, so nobody gets stuck. Fires a wave of chomping spectral skulls
  both ways across the screen that deletes everything. Screen darkens,
  big shake. The button glows and pulses when ready.
- **Combo**: kills within 2.5 s chain a streak (score multiplier up to 2×,
  "COMBO x5!" toasts).
- **Stars per level**: finish = ★, take ≤2 hits = ★, beat par time = ★.
  Best score saved locally.

## Enemies

| Type | HP | Speed | Damage | Behavior |
|---|---|---|---|---|
| Walker | 4 | slow | 1 | Shambles, aggros at ~170px |
| Runner | 3 | fast | 1 | Lunges (1.7×) when close |
| Brute | 16 | very slow | 2 | Tanky wall, no stagger, drops food |
| Spitter | 5 | keeps distance | 1 | Kites away, telegraphed jaw-open windup, lobs goo arcs to dodge |
| Pouncer | 3 | stalks fast | 1 | Coiled on all fours; flickers white, then leaps in an arc — dodge it, then punish the landing recovery |
| Hurler | 5 | barely moves | 1 | Sniper: from ~250px it raises a bone overhead (white flicker) and throws it flat at chest height — jump the bone |

Ranged zombies (spitter/hurler) notice you from their full attack range, not
the standard 170px, so goo and bones start flying before you're on top of them.
Three palette variants per type so hordes don't look cloned. Ambush spawns
crawl out of the ground — sometimes *behind* you.

### THE PRINCIPAL (level 5 boss)

A brute in a blood-red suit, drawn at double size, 80 HP, gate sealed until
he falls. Rotates three telegraphed attacks: a **charge** you jump over
(ends in a vulnerable stagger), a **4-glob goo barrage** aimed with spread,
and a **roar** that summons a walker + pouncer (capped). Ult skulls each bite him for 2.
His defeat chain-splats every remaining zombie, drops two onigiri, pays
+2000, and opens the gate in slow motion.

## Levels

1. **DUSK STREET** — the walk home. Purple dusk, lampposts, city silhouettes.
   Mostly walkers, runner introduced late, one "BEHIND YOU!" ambush. ~2 min.
2. **GRAVEYARD SHIFT** — shortcut. bad idea. Night blues, fog, gravestones.
   Runners hunt in pairs, first brutes, two ambushes. ~2.5 min.
3. **THE SCHOOL GATE** — ring the last bell. Red emergency light. Mixed
   pressure, then the gate SEALS and two waves of horde must be cleared
   before it opens. ~3 min.
4. **ROOFTOP RUN** — dodge the goo. Blue night, railing, platform chains.
   Spitter-heavy: arcs rain in while runners flush you off ledges. ~3 min.
5. **THE PRINCIPAL** — detention's over. Crimson schoolyard gauntlet, then
   the boss arena at the gate. ~3–4 min.

Levels are data (`src/levels.js`): spawn list, ambush triggers, platforms,
crates, pickups, par time. Making a new one is copy-paste-edit.

## Art direction

- Logical world 270 px tall, rendered at 3× supersampling; sprites are
  authored as small grids, auto-outlined, then upscaled 4× with Scale2x
  (smooths staircase diagonals without blur) and drawn 1.33× large.
- Palette: deep indigo `#141021`, ink `#120b1c`, bone `#efe7d7`, accent pink
  `#ff4f9a`, ult violet `#b98cff`, zombie green `#93b06b`, goo `#8dff70`.
- Hana: 22×28 px — bob with pink-tipped twin-tails, big single side-view eye,
  oversized black hoodie with white ribcage print, plaid crimson skirt, white
  knee socks, loafers, compact blaster with a pink cell.
- Zombies are hunched with arms out front — instantly readable.
- Every sprite gets an automatic 1px ink outline (done at bake time).
- All frames are composed from parts (head/torso/legs), so animation stays
  consistent and editing one part updates every frame.

### Upgrading the art later

- **Key art / title / icon**: generate with an anime-capable model
  (niji·journey, Midjourney) from the palette + character description above.
- **In-game sprites**: PixelLab or Retro Diffusion can generate pixel-art
  characters with walk/attack animations from a reference image; clean up in
  Aseprite ($20) or free Piskel/LibreSprite. Keep frame sizes (22×28 hero).
- **Asset packs**: itch.io / CraftPix have zombie side-scroller packs (check
  license, keep receipts). OpenGameArt for CC0.
- **Commission**: a pixel artist on Fiverr can produce a full character sheet
  from the in-repo sprites as a spec (~$50–150).

## Audio

Everything is synthesized in WebAudio (`src/audio.js`) — no files. Each level
has its own loop (`STYLES`): a warm 102 BPM stroll for Dusk Street, a hollow
88 BPM dirge with graveyard wind, the driving 112 BPM A-minor synthwave at
the School Gate, quick 124 BPM arpeggios on the rooftop, and 132 BPM
detention drums for the boss. Shots, splats, groans, chimes all
parameterized. Mute persists.

## Roadmap ideas

- Hoodie colors / skins unlocked by stars; second ult type (bat swarm).
- Endless mode with rising intensity + local leaderboard.
- Gamepad support (trivial: map to the same input flags).
- If it outgrows the browser: wrap with Capacitor and ship to the App Store —
  no rewrite needed.
