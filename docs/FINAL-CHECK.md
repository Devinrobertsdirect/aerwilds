# Final check before a version goes to git

Do these in order. Stop at the first failure, fix it, and begin again.

## 1. Automatic (about a minute)
- [ ] `npm run check`. It parses every script, runs every test file side by side, checks that every asset the game asks for exists, and looks for things that must never be committed.

## 2. By eye, alone (about ten minutes)
- [ ] Title screen: every button opens and closes, with the mouse and with a controller.
- [ ] **Choose your fighter:** all eight classes, man and woman. Nobody has torn skin, a missing face or a floating weapon. Change hair and outfit.
- [ ] Journey: walk, sprint, climb, swim, sail, fight one small creature and one great one, open a chest, learn a skill (K).
- [ ] Each class once: three light strikes, a heavy, a finisher (V), crouch + F, one skill.
- [ ] Hold the Hearth: build a wall, survive a night, leave, come back. The base is still there.
- [ ] Hidden Homes: place a home, bank a chest, use a power, reach the results screen.
- [ ] Settings: Low, Medium and High all load. Reduce camera shake works. Volume and music work.

## 3. Controller
- [ ] Plug it in after the game has started. The on-screen buttons change to its names.
- [ ] Play one whole Duel without touching the keyboard, from the title and back to it.

## 4. Two people
- [ ] Two windows on this PC join one room in every mode.
- [ ] A friend on another network joins through the invite link. Play a Duel. Do hits land where they look like they land?
- [ ] One person closes their window and comes back within 25 seconds.
- [ ] `/health` on the server: the slowest tick is under 50 ms.

## 5. Before the push
- [ ] `git status` shows no `data/`, `.window/`, `node_modules/`, raw `.fbx`, or anything with a key or password in it.
- [ ] README and `docs/HANDOFF.md` match what the game does now.
- [ ] The repository is **public** (the owner chose this on 2026-12-26), so everything pushed can be read by anyone. Look twice.
