# Playing with friends

1. Close Aerwild if it is open.
2. Double-click `Host Aerwild for friends.cmd`. Windows may ask about the network the first time: allow it.
3. Wait for the line **SEND THIS TO FRIENDS**. That link works for anyone who has it until you close the window. It is a different link every time.
4. In the game choose **Play with friends**, then a mode. Pause and press **Copy invite link**. That link opens your friends straight into your room. The four-letter room code works too.
5. Leave the black window open and the PC awake while you play. Closing it saves every hearth and ends the link.

**Same house?** Use `Host Aerwild on home Wi-Fi.cmd` instead. It is faster and nothing leaves your network.

| Mode | People | Empty places |
|---|---|---|
| Journey together | up to 8 | stay empty |
| Hold the Hearth | up to 4 | stay empty |
| Hidden Homes | up to 6 | bots |
| Beacon War | up to 6 | bots |
| Duel | 2 | a bot until someone joins |

**What friends need:** a computer with a recent Chrome, Edge or Firefox. An Xbox or PlayStation controller works in Chrome and Edge: plug it in and press a button.

**If something goes wrong**
- *No link appears:* the tunnel could not start. Close the window and try again, or play on the same Wi-Fi.
- *Port already in use:* another Aerwild window is still open. Close it.
- *It feels delayed for a friend:* everything passes through your upload. Close downloads and streams, and pick Low or Medium in Settings.
- *Someone drops out:* they have 25 seconds to come back to the same place. Reloading the page does it.

## An always-on server
The game can also run on a host, so nobody's PC has to stay awake and the link never changes. On Render, `render.yaml` sets it all up: open https://render.com/deploy?repo=https://github.com/Devinrobertsdirect/aerwilds, sign in and approve. The free plan sleeps after 15 quiet minutes and takes about a minute to wake.

`node tools/stress.mjs 40 30 wss://<address>/ws` fills a server with pretend players and reports its delays. `railway.json` does the same setup job on Railway, which needs a paid plan.

- It starts with `node server.mjs --online` and uses the port the host gives it in `PORT`.
- Attach a disk at `/data`, or saved hearths are lost at every update.
- Run **one** copy only: rooms live in memory, so two copies would split friends apart.
- `/health` shows rooms, players and the slowest tick (keep it under 50 ms).
- An update closes every room, so do it when nobody is playing.
