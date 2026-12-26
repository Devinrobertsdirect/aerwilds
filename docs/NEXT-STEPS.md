# Next steps

Written 26 December 2026. Read [HANDOFF.md](HANDOFF.md) first: it explains the game, the owner's yardsticks and the licences. This page is the work that is left, in order, with what "done" means for each piece.

## Where things stand
| Piece | State |
|---|---|
| Game, eight classes, five modes, online rooms | Works. `npm run check` passes, 94 tests |
| GitHub | `Devinrobertsdirect/aerwilds`, branch `main`. **The repository is public**, by the owner's choice |
| Always-on server | **Running since 26 December** at https://aerwild.onrender.com (Render, free plan). It also serves the page, so that address is all a friend needs. A push does not update it: on Render, open the `aerwild` service and choose Manual Deploy, Deploy latest commit |
| Netlify page | **Published 26 December** at https://aerwilds.netlify.app, and it plays on the Render server. To update: `node tools/site.mjs https://aerwild.onrender.com`, then in `site/` run `netlify deploy --prod --no-build --dir . --site 4b510f06-93db-4bfd-ba77-6a399b5c73e4`. Update Render at the same time, so both run the same version |
| Player guide, story, names | Done: `docs/Aerwild-Player-Guide.pdf`, `shared/lore.mjs`. The story and names are invented and wait for the owner's opinion |
| Folder on the owner's desktop | Done: guide, shortcuts, and `Send to a friend/Aerwild.zip` (72 MB) |
| Hair that swings | Done for hair with loose locks (`js/strands.js`). Short hair, buns and the spear woman's braid do not use it |
| Cloth that swings | **Not started** |
| Faces | **Main fault fixed for 15 fighters** on 26 December. Small flaws remain, listed below. The owner has not judged the result yet |
| Creatures' new bodies | Paintings **approved by the owner**. Front, side and back views painted for all eleven, not yet checked. No models yet |
| Awakening, quests, gear, growing settlements | Not started |

**Working files that are not in the repository** are in `D:/Devtech/aerwild-work`: `cast/` (shapes, cut-out paintings, texture sheets and Blender files for the fighters), `paintings/`, `creatures/` (approved paintings) and `creatures/views/`. The approved creature paintings are also in `art/creatures`. Back this folder up: making it again takes hours.

---

## 1. Faces, one fighter at a time
**What the owner said:** "Really work on perfecting faces and look in models, check each character model individually. The boxer girl and magic girl and axe guy are examples of ones that need face and model fixing. It's minor to medium level fixes." Then a close-up of the boxer, with: "consider facial features on each."

**What is wrong on the boxer (Sunny, `fist-f`), from that close-up**
- The features sit too far to one side of the head, as if the face were turned but the head were not.
- The eyes do not match: one is small and washed out, the other is dark and runs into the edge of the face.
- The mouth is a thin line sliding toward the cheek. Her painting has a bright open smile.
- Hard-edged patches of different skin colour on the cheek, neck, chest and stomach.
- A dark line along the jaw.

**Where it goes wrong: found.** For `fist-f`, `magic-f` and `axe-m`, the arms-out painting (`cast/<name>-front.png`) has a good face, and so does the picture prepared from it (`<name>-fit-front-skin.png`). The face is first damaged in the finished texture sheet (`<name>-fit-colour.png`). So **nothing needs repainting**; the fault is in `tools/models/dress.py`:
1. The optical flow bends the painting to the shape and drags one eye and the mouth sideways.
2. Where the head turns away, the painting's weight drops and the shape's own colour shows through as patches.
3. The hairline step (`toS`, `toH`) recolours brow and eye as if they were stray hair.

**Fixed on 26 December:** inside the face, `dress.py` now projects the painting straight on with one shared shift, at full strength, and keeps the hairline and gap steps out (`FM`). Bare skin on the chest and stomach gets the same (`TM`), which removed the patches. All fifteen painted fighters were rebuilt; `hero` (`sword-m`) comes from an older pipeline and was not touched. Compare with the paintings in `art/cast-in-game/faces.jpg`.

**Small flaws still there**
| Fighter | What to fix |
|---|---|
| `fist-f` Sunny | A nick in the brow where the hair lock meets the skin; dark marks on the neck under the jaw |
| `magic-f` Selene | A faint line across one cheek; the hair edge is jagged |
| `axe-m` Torvald | A pale smear on the forehead beside the loose lock; the chest is one flat tone |
| `axe-f` Brenna | The head is modelled turned to one side, so the hair covers one eye from the front. Even up the shape |
| `sword-f` Kestrel | A dull streak through the hair by the bow; the eyes sit slightly low |
| `chain-m` Corvin | A skin-coloured smear on the hair by the ear |
| `magic-m` Idris | The hair reads as a cap: it needs the painting's spikes |
| `fangs-m` Finch | Hair is brown where the painting fades to pink; skin and hair run together by the ear |
| `fangs-f` Poppy | One eye is cut by the fringe; the curl on top became a flat stub |
| `fist-m` Dez | Dark patches on the jaw and behind the ear |
| `spear-f` Maren | Hair and skin run together below the ear |
| `spear-m` Garrick | Good. Check the line behind the ear |
| `bow-m` Tobin | A white blob on top of the hair: backdrop caught in the curl. His skin was toned down in the cut-out painting; the first version is kept as `bow-m-front-orange.png` |
| `bow-f` Lark, `chain-f` Vesper | Good |
| `sword-m` Rowan | A pale line down the nose |

Blinking, step 6 below, is still to do.

**Fallback, if projecting straight on is not enough**
1. Paint a head-on portrait of each face, 1024 pixels, edited from the approved painting so it stays the same person: level, looking straight ahead, even light, no shadow, hair pulled off the eyes.
2. Mark the same nine points on the portrait and on the model's head: eye corners, nose tip, mouth corners, chin. By hand is fine; it is sixteen faces. Keep them in a file such as `tools/models/faces.json`.
3. Warp the portrait onto the head with those points instead of optical flow. Give the face its own part of the sheet, at least 512 pixels wide.
4. Outside the features, use **one** skin colour for each person across face, neck, chest, arms and stomach, taken from the painting. Blend over several centimetres. Never let the shape's own colour show on skin.
5. Fix the shape only where it needs it: even up the left and right of the face, and soften the jaw line.
6. Then blinking: two small eyelid shapes, a blink every 3 to 6 seconds. It does more for a face than any other single thing. A wince when hit is a good second.

**Go through them one by one.** For each: eyes match and are level; nose centred; mouth reads from two metres; no patches on any skin; hairline clean; neck joins well; looks right from the front, both three-quarter views and the side. Named by the owner: `fist-f`, `magic-f`, `axe-m`. For `axe-m` also check the chest: it is one flat orange tone. `magic-f` has torn-looking gold marks on the thighs.

**Look at them:** start `node server.mjs --port 8794`, then `node tools/look/mug.mjs 9482 5.1,3.1`. Pictures land in `.look/`: straight on and from three-quarters.

**Done when** the owner has seen all sixteen faces beside their paintings and says yes. Do not call a face finished from the texture sheet: look at it in the game.

## 2. Cloth with its own movement
**What the owner said:** "Clothes can swing but should have their own logic separate from hair."

Hair used to drag the dresses with it. That was stopped in `comb()` by comparing each point's paint with the hair colour, so clothes are now still. They need their own system, not a share of the hair's:
- **Skirts:** a ring of 8 to 10 short bones from the waist, each a pendulum with a stiff return. The thighs push them out. They must never pass through a leg or show what is underneath, in kicks above all: check the boxer.
- **Coat tails** (`chain-m`, `magic-m`, `spear-m`): 2 or 3 chains of three bones from the hips. Heavier and slower than hair.
- **Loose ends** (the hero's scarf, belts): one short chain each.
- Different numbers for cloth and hair: cloth has more drag, less spring, and follows wind late.
- `Strands` in `js/strands.js` already has the solver (fixed step, length kept, collision balls) and costs about 0.01 ms for each person. Copy the idea, not the numbers. The points need their own weights, marked in `rig.py`.

**Done when** a run, a jump, a kick, a roll and a sudden stop all look right on every skirt and coat, with nothing poking through.

## 3. Creatures and bosses
**What the owner said:** "I also love the creature paintings, give them the same high quality design treatment."

Eleven: mossling, thornback, moth, stalker, wisp, sentinel; bosses briarhorn, tidecaller, glasswing, basalt, sovereign.

1. **Check the views** in `creatures/views` against the approved paintings. The painter sometimes changes horns, leg counts or colours between views. Repaint those that drifted.
2. **Cut out** with `tools/models/cut.py`. Any shadow left on the floor becomes part of the body.
3. **Shape** with TRELLIS (`picture-to-shape.py`), front and back first; try the side picture as a third. It needs the graphics card to itself, so never while painting.
4. **`dress.py` is written for people** (height 1.80 m, arms, hairline, skin). Creatures need a plain version: line up, project front and back, and add the side view for four-legged bodies.
5. **Skeletons.** Four kinds cover all eleven:
   - *Upright:* mossling, sentinel, basalt, sovereign, wisp (plus wings). The fighters' rig is a start.
   - *Four-legged:* thornback, briarhorn, and the moth's body (plus wings).
   - *Bird:* stalker.
   - *Odd:* tidecaller (eight arms, three bones each, moved by waves), glasswing (four wings, long tail).
6. **Motion.** `js/beasts.js` already moves the old bodies and has every attack's timing. Keep the names and timings: `shared/beasts.mjs` decides when a blow lands, and the pose must agree. Drive the new bones from the same pose values.
7. **Weight.** Keep each under about 12,000 triangles near and 3,000 far, with a sheet of 1024 (2048 for bosses). Hold the Hearth can show more than a dozen at once.
8. **Thin parts** (wings, antlers, the stalker's legs) come out badly from picture-to-shape tools. Plan to make wings as flat painted sheets.

Order: thornback first (common, simple, proves the four-legged rig), then sentinel (upright), then the bosses, then the rest. **Done when** every attack still reads from ten metres away and `tests/beasts.test.mjs` passes.

## 4. Online with friends, always on
A plain web host such as Netlify can show the page but **cannot run matches**. It takes two parts:
1. **Match server on Render: done.** The free plan sleeps after 15 quiet minutes and takes about a minute to wake; saved hearths are lost when it restarts (the keeper's browser has a copy). Measured from this PC over the internet: about 100 ms delay; one match of 6 in Beacon War or Hidden Homes has 99% of updates within 140 ms, worst 183. **Five matches at once (22 people) stutter**, up to 0.7 s. Hold the Hearth stuttered with 4; its path finding was then made about four times cheaper and spread over ticks. Measure it again once that version is on the server: `node tools/stress.mjs 4 30 wss://aerwild.onrender.com/ws hearth`.
2. **Test it:** `node tools/stress.mjs 40 30 wss://<address>/ws`, then `/health`, then two real browsers on two different networks.
3. **Page on Netlify: done.** `aerwild` was taken, so it is `aerwilds`. Two browsers joined a duel through it with no errors.
4. Until then: `Host Aerwild for friends.cmd` on the owner's PC. **Only the owner starts that**, because it opens the PC to the internet.

Railway was tried first and refused: the trial has ended.

**Server work still open**
- A soak of several hours: memory, and the slowest tick.
- Bad networks: 200 ms delay, 5% loss, sleeping laptops. The stress tool has delay and drop-outs already (100 people, 20 rooms, nobody lost; slowest tick 47 ms on a busy PC).
- **Movement is trusted.** Before strangers play, the server must check hovering and walls.
- Tell people when the server is waking up. Now they only see "could not reach a match server".

## 5. Impacts between people
**What the owner said:** "Impacts when we play against friends."

Hits already have a freeze, shaking, particles, knockback and sound. Against people there is also the network, so check what each side sees:
- The attacker should feel the hit **at once**, from a local guess, and have it corrected if the server disagrees. Check whether the freeze waits for the server now.
- The person hit should start flying in the frame the message arrives, with no slide back.
- Freeze length should grow with damage and percent. A blow that wins the round deserves a moment of slow motion on both screens.
- Different sounds for flesh, shield, parry and wall. Nobody has listened to the sounds yet: **ask the owner to**.
- Test with 80 to 150 ms of added delay, not on one PC alone.

## 6. The soul of The Expanse
**What the owner said:** quests, gear, growing settlements and the awakening scene "should probably be what we focus on building out."

The source is `C:/Users/devin/Expanse` (read only: never change it). Read `AwakeningController.cs`, `ClassCatalog.cs` and `MatchDirector.cs` first. Its art has unchecked licences: take ideas, not files.

1. **Awakening.** It replaces the menu the first time you play. You wake at the overlook with nothing. Eight weapons stand in a ring. Touch one and a short trial teaches it: an air strike, a crouching strike, the signature move, against shadows. Then: "The path chose you back." The Expanse has these trials and that line. It teaches the controls better than any page, so build it first. It must be skippable, and never shown twice.
2. **Quests.** Short, from Mara, Ivo and Suri, using what already exists: bring, find, defeat, escort, win a duel. Three each to start. Rules in a new `shared/quests.mjs`, so the server can run them for groups. The voices are in `shared/lore.mjs`.
3. **Gear.** Three slots: weapon, charm, cloak. Each piece changes *how* you play, not only the numbers ("your roll leaves frost"). **Off, or evened out, against people**, like skills. Drops come from bosses, old chests and quests. It has to show on the body.
4. **Growing settlements.** A home already goes Campsite, Homestead, Stronghold inside one match. Make it last: a settlement that grows across matches up to Capital, with buildings that open quests, gear and powers, and that friends can visit. This needs saves on the server tied to a person, so do it after section 4 has a disk.
5. **Suspicion.** What makes Hidden Homes special is not knowing who robbed you. Ideas: footprints that fade, a clue left at every robbery, alliances that can be broken.

## 7. Balance
Bots, 26 December: every fighter wins 43 to 55% overall, but axe and spear beat storm magic about three times in four. Hidden Homes sometimes lets the leader double second place.
- For magic, try a faster recovery on the blink or a glyph that slows. Raising its damage hurts the other matchups.
- Change one thing, then measure all 28 pairings with a few hundred bouts each. Small samples lie.
- Bots do not parry like people. After the first evening with friends, trust people over bots.

## 8. The world
- Rock, bark, paths and ground from Megascans on Fab. The owner offered to sign in. **Ask before each download**, naming the file and its size. The repository is public, so raw scans must not be committed.
- Repaint scans toward the island's colours: a photographed rock beside a painted fighter looks wrong.
- One of the owner's two Fab videos never arrived. Ask for it again.
- Music: ACE-Step runs on this PC. Say how big the download is first.

## 9. Smaller things
- Real hairstyles and outfits to choose from, not only colours.
- `js/main.js` holds too much: split messages, display and menus.
- 44 of the 92 Mixamo moves found on this PC are not used. Good ones are left for creature hits, idles and victories.
- Nobody has tried a real controller or a phone.
- Rebuild the guide (`node tools/guide.mjs`) and the friend's zip after the faces and creatures change: both show the old ones.

---

## Rules that are easy to break
- **Public repository.** Never commit saves (`data/`), the player window (`.window/`), raw Mixamo or Fab files, keys, or the owner's email. `npm run check` looks for these.
- One PC is shared with other AI projects: one heavy job at a time, and leave ports 8790, 8795 and 8798 alone. Use 8794, 8796 and 8797 for tests. The server test needs 8797, so stop your own copies first.
- Paint, get a yes, then model. Never build a character out of code shapes.
- Do not sign in, choose a paid plan or accept terms for the owner.
- The women are adults, stylish and battle ready. Keep it there.
- Look at it before you call it done.
