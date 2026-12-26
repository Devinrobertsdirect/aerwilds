# Handoff: read this first

You are taking over Aerwild, a browser action game with online play. It is the merging of two of the owner's older projects: Aerwild (the island, the look) and The Expanse (a Unity project: hidden homes, robbing, powers, settlements). This note says what exists, how to work on it safely, where it is weak, and what to build next.

## What the owner wants
These came from the owner directly. Treat them as the yardstick.
- **Movement and animation should feel like Breath of the Wild.** Stiff motion has been rejected. Every attack needs its own animation, particles and sound.
- **Creature fights should feel like a souls game:** a clear warning, a committed blow, an opening.
- **Fighters must feel utterly different and still be fair,** balanced the way Smash is: speed, reach, power, weight, traps, area attacks.
- **Percent damage between people:** the more hurt you are, the farther you fly. Duel rounds of about a minute are right; 22 seconds was far too short.
- **Characters must be good looking.** Characters sculpted in code were rejected as ugly. Paint first, get the painting approved, then make the model from it. The women are stylish and battle ready (think RWBY, Final Fantasy); the boxer is a bright blonde. The men are not soft.
- **The soul of The Expanse** matters more than its code: a world without memory where everyone suspects everyone, a home worth hiding, a legend that begins with you.
- The owner prefers short, plain answers and seeing the thing work.

## Run it
`npm install`, then `node server.mjs --open`. `npm run check` is the automatic part of [FINAL-CHECK.md](FINAL-CHECK.md). There is no build step: the browser loads the files in `js/` and `shared/` as they are.

**On localhost, `window.aer` is a remote control:** `aer.join('raid')`, `aer.me`, `aer.G` (everything about the current world), `aer.input.hit.add('attack')`, `aer.step(1/60, n)`. Use it with a headless browser to play the game and take pictures. Do not trust a change to motion or looks that you have not looked at.

## How it fits together
| Part | Files |
|---|---|
| The rules, run by the server online and by the browser alone | `shared/sim.mjs` (people, strikes, damage), `beasts.mjs` (creature attacks), `hearth.mjs` (Hold the Hearth), `raid.mjs` (Hidden Homes), `relics.mjs` (finishers, relics), `skills.mjs` (skill trees), `world.mjs` (the island), `nav.mjs` |
| Rooms, limits, reconnecting, saves | `server.mjs`, `store.mjs` |
| Your own body and camera | `js/player.js`, `js/input.js` (keyboard, mouse, touch, controller) |
| Messages from the rules to the screen | the table `H` in `js/main.js` |
| Bodies and motion | `js/actors.js`, `motion.js` (poses), `styles.js`, `moves.js`, `trio.js` (boxer, spear, bow), `clips.js` (baked animation) |
| Particles, sounds | `js/flair.js`, `fx.js`; `blows.js`, `voices.js`, `audio.js` |
| Looks | `js/cast.js` (who you can be), `model.js` (skins and dyes), `tools/models/` |

**The cast:** eight classes, a man and a woman each, sixteen painted models. The title screen's **Choose your fighter** picks class, body, hair and outfit colour. All of it travels online as one number, `look` (0 to 71; `pack` and `unpack` in `cast.js`). Hair and outfit are colours, not different shapes: real alternative hairstyles would be a good next step.

**Messages.** The browser sends small messages (`{t:'atk', k:'light', h}`); `Sim.handle` checks them; the rules answer with events (`hit`, `ko`, `phase`…) and a snapshot 20 times a second. The server decides every hit. People report where they are, and the server checks only their speed.

**Numbers.** All tuning is at the top of the file that owns it. In `sim.mjs`: `STYLES`, `POWER`, `CRAFT`, `FLING`, `PACE`. In `raid.mjs`: `RAID`, `LOOT`, `POWERS`.

## Adding things
- **A fighter:** an entry in `STYLES`, `DIRECTED`, `CRAFT`, `POWER` (`sim.mjs`), `ENDS` (`relics.mjs`), `ARTS` and `TREES` (`skills.mjs`); its moves in `js/trio.js` or a file like it; colours in `tint.js`; particles in `flair.js`; sounds in `blows.js`; a man and a woman in `assets/models`; its name in `CAST` (`cast.js`). The tests fail until every attack has all of its parts and no two are alike.
- **An animation:** add its name to `tools/motion/clips.json` and bake with `tools/motion/retarget.py`. Every moment a strike lands must be a mark in its `time` list, or the blade and the damage come apart.
- **A character:** two paintings, front and back, in the pose of `tools/models/pose.png`; then `tools/models/README.md`.
- **A mode:** extend `Sim` as `raid.mjs` does, add it to `makeSim` in `hearth.mjs` and `MODES` in `server.mjs`. Check that your method names are not already used by `Sim`: a method called `open` once replaced the one that opens a fighter's guard, and crashed the room on the first hit.

## Licences: keep these straight
- Quaternius animation: CC0. Mixamo: free inside a game, **never commit or pass on the raw `.fbx` files**. The baked `assets/moves.bin` is fine.
- TRELLIS: only its MIT/Apache core was used. Do not add nvdiffrast, diff-gaussian-rasterization or diffoctreerast.
- Megascans on Fab are free under Fab's Standard License: fine inside the game, but do not commit raw scans. None are in here.
- The Expanse's Unity asset packs have not been licence-checked. None are in here.

## Where it is weak
1. **Creatures and bosses still wear their old code-built bodies.** They move and fight well; they do not look like the cast. This is the biggest gap in the look.
2. **Nobody has heard the sounds.** They are made in code and were only measured. Expect some to be wrong.
3. **Not tested with real people, a real internet connection, a real controller or a phone.** Bots are not people: expect balance to shift.
4. **Balance:** with bots, the axe and the spear beat storm magic about three times in four. Overall each fighter wins 43 to 55%.
5. **Hidden Homes can snowball:** in bot matches the leader sometimes doubles second place.
6. **Players are trusted about where they are.** Someone could cheat by hovering or passing through walls. Fine among friends, not for strangers.
7. **Long coats and skirts** follow the hips and half follow the legs. They are not cloth and can clip in deep crouches.
8. **`js/main.js` is dense** and holds too much: messages, the display and the menus should become separate files.

## What to build next, in the order I would do it
1. Play with real people for an evening and fix what they complain about.
2. Paint the eleven creatures and bosses, get them approved, and put them through the character pipeline. They need their own skeletons.
3. World materials: replace the code-made rock, bark and path surfaces with scans, repainted to match the island.
4. From The Expanse: choosing your calling at an awakening scene instead of a menu; settlements that grow from Campsite to Capital across matches; short quests from the people in the towns; gear; more powers; alliances that can be broken.
5. Real music. ACE-Step can make it on this PC.
6. A permanent server, accounts, and movement checked by the server, before strangers are invited.
