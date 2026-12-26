# Making a character

Paint first, get the painting approved by the owner, then model it. Needs Blender, Python (numpy, scipy, opencv, Pillow, xatlas or Blender's own unwrap) and TRELLIS (MIT/Apache core only).

1. **Paint** the front and the back, 1024 x 1024, flat grey background, in the pose of `pose.png` (arms well away from the body). Edit from that picture so the pose stays the same. **No capes, and no hair or cloth touching the arms:** they fuse to the arm and tear when it moves.
2. **Cut out:** `python -I cut.py in.png <work>/<name>-front.png`, and the same for `-back.png`.
3. **Shape:** `picture-to-shape.py` turns the two cut-outs into `<work>/<name>-1.npz`. It needs the graphics card to itself (about 6.4 GB).
4. **Everything else:** `sh tools/models/one.sh <work> <name>`. It lays the paintings on the shape (`dress.py`), makes the light mesh and texture (`lowpoly.py`, in Blender), adds bones (`rig.py`) and packs three levels of detail (`pack-painted.mjs`) into `assets/models/`.
5. **Outfit dye:** in `spots.json`, give the colour of the cloth that players may re-dye and how far it reaches.
6. **Look at it in the game,** from five sides and in motion, before calling it done.

Names are `<class>-m` and `<class>-f`, as in `CAST` in `js/cast.js`. The man with the sword is `hero`; he was made earlier with `join.py`, `crisp.py` and the pictures in `src/`.

**Things that went wrong before**
- Flaps at the elbows: the arm is thicker than `label2` in `rig.py` expects. Sleeves need the wider limits that names ending in `-m` get.
- Stray marks on every brow: two parts of the texture sheet overlapped (`lowpoly.py`, the line that sets the sheet's rows).
- Steps meant for long hair only run for names ending in `-f`; on short hair and beards they paint over the face.
