# Aerwild: The Windward Isle

A browser action-adventure rebuilt from the original Aerwild. The world and its sounds are generated in code; the fighters are rigged models made from paintings.

**Taking over the project?** Read [docs/HANDOFF.md](docs/HANDOFF.md). **Playing tonight?** [docs/PLAY-WITH-FRIENDS.md](docs/PLAY-WITH-FRIENDS.md). **About to commit?** [docs/FINAL-CHECK.md](docs/FINAL-CHECK.md).

- **Play:** double-click `Play Aerwild.cmd`
- **Play with friends anywhere:** double-click `Host Aerwild for friends.cmd`, open a room, pause, copy the invite link
- **Play with people on your home Wi-Fi:** double-click `Host Aerwild on home Wi-Fi.cmd`. Same steps, and nothing leaves your network

## Ways to play
| Mode | What it is |
| --- | --- |
| Journey | Wake 3 beacons, break 4 storm seals, face the Sovereign. Alone (pausable) or up to 8 together |
| Beacon War | Dawn against Dusk, three a side, first to 200. Bots fill empty places |
| Duel | One against one, first to 5. A bot stands in until someone joins |
| Hidden Homes | Up to six rivals. Hide a home, bring treasure back, find and rob the others. Three rounds of four minutes. Bots fill empty places |
| Hold the Hearth | Gather wood and stone by day, build walls, gates, traps and towers, and keep the fire alive through the night. Alone or up to 4. A boss leads every fifth night. Your base is saved |

## The server
`node server.mjs` serves the game and runs every online match. Options: `--open` opens the game, `--lan` lets your Wi-Fi in, `--tunnel` makes a temporary public link, `--port 8791`, `--data folder`. On a rented server, set `PORT` and run it with `--lan`; `AERWILD_DATA` says where saves go.

- Saved hearths are small files in `data/hearths`, one each. Back up that folder to back up everyone's bases. The file name is the owner's private key, so do not share it. The server never serves this folder.
- Bases save a few seconds after a change by day, at sundown and at dawn. Nothing is saved mid-night: a lost or interrupted night goes back to sundown.
- Dropped players have 25 seconds to come back to their place. Empty rooms close after 20 seconds.
- `/health` reports rooms, players, saved hearths and the slowest recent tick. A tick should stay well under 50 ms.
- Limits: 40 rooms, 120 connections, 2,000 saved hearths.

## Where things are
`shared/world.mjs` the island, shared by game and server · `shared/sim.mjs` combat, creatures, bots and match rules · `shared/hearth.mjs` Hold the Hearth, with all its costs and strengths at the top · `store.mjs` saved bases · `js/hold.js` how the base looks · `js/debris.js` breaking walls (Jolt physics) · `server.mjs` web and room server · `js/view.js` picture quality levels · `js/main.js` game flow · `tests/` run with `npm test`

The server decides hits, damage, scores and pickups. Players report their own movement, which the server checks for speed but not for hovering, so play with people you trust.

## Rebuilding the hero and the walkable map
- After packing the hero's colour sheet, run `python tools/models/crisp.py in.webp out.webp` once to harden the scarf's edge. Cloth, leather, skin and hair surfaces are drawn by `painted()` in `js/model.js`.
- `npm run bake` redraws `assets/nav.bin`, the map creatures and bots use to find their way. Run it after changing the land or buildings.
- The hero goes picture, shape, join, light mesh, skeleton, pack. In `tools/models`: `picture-to-shape.py` (run by TRELLIS in `D:/Devtech/trellis`), `join.py`, `lowpoly.py` (through `run.sh`), `rig.py`, `pack-painted.mjs`. The pictures it starts from are in `tools/models/src`.
- The shapes come from the MIT-licensed TRELLIS core only. Its non-commercial add-ons (nvdiffrast, diff-gaussian-rasterization, diffoctreerast) were left out on purpose: keep it that way if the game may be sold.
- The hero's movement is in `js/motion.js`: one pose per state (standing, running, falling, sailing, climbing, swimming), blended together, with the sword cuts laid on top.

## Sword fighting

| Move | How | Beats | Loses to |
|---|---|---|---|
| Strike | Left click, up to three in a chain | Someone winding up a heavy | A guard, and above all a parry |
| Heavy | Hold left click (or V), let go to swing | A guard | A quick strike or a dodge |
| Shield | Hold right click (or Z) | Strikes and bolts from the front | A heavy, or being worn down |
| Parry | Raise the guard just as a strike lands | Strikes, bolts and creature swipes | A heavy, or bad timing |

A parry or a broken guard leaves that fighter open: the next sword blow does half as much again. Bolts are on F.
On a phone: hold Shield, hold Strike.

### Controller
Plug it in and press a button; the hints on screen change to match. It works in the menus too.

| Button (Xbox names) | Does | While LT is held |
|---|---|---|
| X | Strike; hold for a heavy | Skill 1, or power 1 in Hidden Homes |
| Y | Act: gather, open, talk, rob | Skill 2, or power 2 |
| B | Roll or sidestep | the same |
| A | Jump, jump again, sail | the same |
| RT | Heavy, or a finisher after a light strike | Power 3 |
| RB | Bolt; while crouching, the ground ability | Gale leap |
| LT / LB | Shield / crouch | |
| Sticks pressed in | Left: run. Right: lock on | |
| Pad | Up: relic. Right: change relic. Down: sunfruit. Left: build, or hide your home | Down: trail stew |
| View / Menu | Map / pause | View: skill tree |

### Percent (Duel and Beacon War)
Hits raise a percentage instead of emptying hearts. The higher it is, the farther the next blow throws. In a Duel you lose the round by going through the storm wall; in either mode a hard enough blow sends you off the island. Dodge in the air to catch yourself. Sunfruit takes 20% off in a Duel, 35% in a Beacon War. Duel rounds are tuned to last about a minute. The journey and Hold the Hearth keep hearts.

### Moves by direction
| | Neutral | Moving | Up (hold Space) | Down (hold S) |
|---|---|---|---|---|
| In the air | Spin | Lunge | Launcher | Spike; from high up, the plunge |
| Crouching (hold C) | Jab | Low lunge | Launcher | Sweep, trips them |

Strike while sprinting for the rush, or straight after a dodge for the rising cut. Space again in the air is a second jump; a third press opens the sail. Q on its own is a spot dodge, Q while moving is a roll (a short blink for the scythe and magic). On a phone, Crouch is a toggle.

## Fighters
Pick one on the title screen or in the pause menu. In a match the change waits for your next life. The controls are the same for all eight. Each comes as a man and a woman, with six hair and six outfit colours, under **Choose your fighter**.

| Fighter | Speed | Reach | Power | Weight | What is different | Ground ability (crouch + F) |
|---|---|---|---|---|---|---|
| Sword | 3 | 3 | 3 | 3 | Timing and counters | Dawn ring: light bursts out all round |
| Battle axe | 1 | 3 | 5 | 5 | Light cuts do not stop its swings; a full heavy cracks the ground | Fault: the ground ahead splits after a moment |
| Chain scythe | 3 | 4 | 3 | 3 | Lashes at range, weak up close. The heavy is a hook; a shield stops it, a parry turns it | Snare: holds whoever steps in |
| Storm magic | 2 | 5 | 3 | 1 | Strikes fly where you look. The heavy calls lightning on a marked ring | Storm glyph: lightning when crossed |
| Twin fangs | 5 | 1 | 2 | 1 | Quickest hands and feet, almost no reach | Thorn seeds: up to three, burst underfoot |
| Iron fists | 4 | 1 | 4 | 4 | Every hit that lands makes the next one harder | Drumbeat: a fist into the ground that throws everyone near |
| Hunting spear | 3 | 4 | 4 | 2 | Long, narrow thrusts, weak when crowded | Stake row: up to two rows of stakes that spring under a foot |
| Bow | 4 | 5 | 2 | 1 | The longest reach of all, and only kicks up close | Gust arrow: an arrow in the ground that blows people away |

Weight is how hard you are to throw. A shield or a dodge beats every ground ability, and they clear between rounds.

The rules are `STYLES`, `DIRECTED`, `CRAFT` and `POWER` in `shared/sim.mjs`. Moves are in `js/motion.js` (sword), `js/styles.js` and `js/moves.js`, particles in `js/flair.js`, sounds in `js/blows.js`. `tests/fighters.test.mjs`, `tests/styles.test.mjs` and `tests/moves.test.mjs` check them.

## Finishers and relics
**Finishers** end a combo. Strike once with left click and then press V for the first; strike twice or more and then press V for the second. Holding the last click does the same.

| Fighter | After one strike | After two or more |
|---|---|---|
| Sword | Galecut | Dawnfall |
| Battle axe | Haft Breaker | Landslide |
| Chain scythe | Loose Sickle | Reaping Wheel |
| Storm magic | Thunder Palm | Storm Claw |
| Twin fangs | Fishhook | Three Petals |
| Iron fists | Rising Bell | Hundred Bells |
| Hunting spear | Long Reach | Wolf Turn |
| Bow | Heel Turn | Falcon Fan |

### Strings and skills
Attacks flow into each other: light strikes, directional moves, finishers and learned skills can follow one another without a pause, and a string of different moves hits harder than the same one repeated. Every fighter has a **skill tree** (K): beacons, relics, chimes and chests give a point, great creatures give two. The trees unlock two new attacks for each fighter (keys 1 and 2) and improve what they already have. They are switched off between people so that everyone fights even. Rules in `shared/skills.mjs`.

## Hidden Homes
From The Expanse. You get one home; press B on open, level ground to place it. Nobody is told where it is until they come close enough to see it. Chests, creatures and rivals carry treasure. What you carry spills when you fall; what you bring home is banked. Half of the most you have ever had is locked away for good, the rest can be robbed by anyone who stands beside your home and presses E. A home grows from a Campsite to a Homestead to a Stronghold as it fills. You carry three powers of six (keys 1 to 3, chosen in the pause menu), and they fill again only at home. Homes stay for all three rounds; the richest wins. Rules in `shared/raid.mjs`, looks in `js/raid.js`.

**Relics** are six old weapons hidden around the island, each with one attack of its own: Gate Pillar, Moonglaive, Warden’s Ram, Fallen Star, Winterhorn, Wildstep Greaves. A beam of light marks each one, and opening the right chest shows it on the map. E takes it, X uses it, Y changes which one you hold. They work in the journey and Hold the Hearth, never in Duel or Beacon War. Numbers and names are in `shared/relics.mjs`.

**Animation:** these moves come from Quaternius' Universal Animation Libraries (CC0) and Mixamo (Adobe: free inside a game, but never pass on the raw files), fitted to the hero by `tools/motion/retarget.py`, which reads both `.glb` and Mixamo `.fbx`.

## Fighting creatures

Watch, get out of the way, then strike while it recovers. In the journey and Hold the Hearth:

- **Every attack draws back, lands and leaves an opening.** A white glint just before the blow means you can shield or parry it. A red glint cannot be parried: roll through it, or jump a ring.
- **It stops turning just before it strikes,** so stepping aside works.
- **Stance:** the gold bar under a boss's health empties as you strike. When it breaks, the creature drops and your next blow is a critical worth 2.5 times as much. Heavies and parries break it fastest; hits from behind count double. Left alone, it recovers.
- **Breath:** strikes cost stamina here (not in Duel or Beacon War). Swing yourself empty and you cannot roll.
- **Lock on:** middle click or H. The view follows that creature and you circle it; flick the mouse to change target.
- **Eating takes a moment,** and a blow knocks the food from your hand without using it up.
- **A pack takes turns:** about one attacks up close while the others circle.

The moves and their timings are in `shared/beasts.mjs`, the poses in `js/beasts.js`, the voices in `js/voices.js`. `tests/beasts.test.mjs` checks that every attack can be read and leaves an opening.

Every number is at the top of `shared/sim.mjs` (`LIGHT`, `HEAVY`, `GUARD`, `FLOW`, `FLING`, `PACE`). `tests/sword.test.mjs` checks the rules.
