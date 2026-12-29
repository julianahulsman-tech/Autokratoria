# Autokratoría: online rooms

A 15-minute browser strategy game for 1 to 9 players in private rooms. Bots play any team nobody joins.

**What it needs on Cloudflare**
- One Worker (`server/worker.js`) that serves the game's files and the addresses under `/api/`.
- One SQLite Durable Object class, `RoomObject`. Each match is one object.
- No other database, no accounts, no secret keys. Voice is not handled here.

**How much it uses**
- Game files: under 0.25 MB in total.
- Storage: about 35 KB for each open room, deleted 10 minutes after the last player leaves.
- Traffic: about 4 MB for each player in a full match, before compression.
- The match clock only runs while someone is in a match. A waiting room sleeps.
- New rooms are limited to 10 a minute for each visitor.

**Try it on your own computer, without an account:** `npx wrangler dev`

**Put it online:** `npx wrangler deploy`. It creates a new Worker named `autokratoria`; change `name` in `wrangler.jsonc` if that name is taken.

**Tests:** `node test.js` (rules) and `node test-online.js` (rooms, cheating attempts, reconnecting).
