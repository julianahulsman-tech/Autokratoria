# Autokratoria

**Autokratoría: 150 Years** is a Greek city builder and real-time strategy game for the browser. Unite free villages by road, build temples to the Greek gods, and have the most prestige after 150 years. A match takes 15 minutes.

## Play

- **Against bots:** download the files and open `index.html`. Nothing to install.
- **With friends:** the game needs to run on a Cloudflare server first. See [server/README.md](server/README.md). One player makes a room and shares the code.

Up to 3 teams of 1 to 3 players. Every team has 8 pops, shared between its players.

## Files

| File | What it does |
|---|---|
| `engine.js` | All the rules, and the bots |
| `ui.js`, `art.js`, `style.css`, `index.html` | The screen, the drawings and the controls |
| `online.js` | Rooms for playing with friends |
| `server/` | The online server |
| `test.js`, `test-online.js` | Checks for every rule: `node test.js` and `node test-online.js` |
| `simulate.js` | Bot matches for checking the balance |
