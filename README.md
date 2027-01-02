# Autokratoria

**Autokratoría: 150 Years** is a Greek city builder and real-time strategy game for the browser. Build temples to the Greek gods, raise your flag over free villages before your rivals do, and have the most prestige after 150 years. A match takes 15 minutes.

**[Watch the trailer and meet Atukhe, the unluckiest pop of Greece](https://julianahulsman-tech.github.io/Autokratoria/atukhe/)**

## Play

- **Against bots:** download the files and open `index.html`. Nothing to install.
- **With friends:** the game needs to run on a Cloudflare server first. See [server/README.md](server/README.md). One player makes a room and shares the code.

Up to 3 teams of 1 to 3 players. Every team has 8 pops, shared between its players.

## Controls

- **Mouse:** drag a pop onto a tile, or click the tile, and choose a building or a temple. Right-click to ping a place for your team.
- **No mouse:** tick "I don't have a mouse" on the start screen. Tap a tile, choose how many pops to send, and tap what to build. On a keyboard: arrows or WASD move, 1 to 9 choose, + and − change the pops, P pings, Esc shows all keys.

## Files

| File | What it does |
|---|---|
| `engine.js` | All the rules, and the bots |
| `ui.js`, `art.js`, `style.css`, `index.html` | The screen, the drawings and the controls |
| `online.js` | Rooms for playing with friends |
| `server/` | The online server |
| `test.js`, `test-online.js` | Checks for every rule: `node test.js` and `node test-online.js` |
| `atukhe/` | The trailer video and its page |
| `trailer/` | The code that makes the trailer |
| `simulate.js` | Bot matches for checking the balance |
