# Autokratoría: online rooms

A 15-minute browser strategy game for 1 to 9 players in private rooms. Bots play any team nobody joins.

**What it needs on Cloudflare**
- One Worker (`server/worker.js`) that serves the game's files and the addresses under `/api/`.
- One SQLite Durable Object class, `RoomObject`. Each match is one object.
- No other database and no accounts. One secret only if you turn on Discord voice (see below), which Discord itself carries.

**How much it uses**
- Game files: under 0.25 MB in total.
- Storage: about 35 KB for each open room, deleted 10 minutes after the last player leaves.
- Traffic: about 4 MB for each player in a full match, before compression.
- The match clock only runs while someone is in a match. A waiting room sleeps.
- New rooms are limited to 10 a minute for each visitor.

**Try it on your own computer, without an account:** `npx wrangler dev`

**Put it online:** `npx wrangler deploy`. It creates a new Worker named `autokratoria`; change `name` in `wrangler.jsonc` if that name is taken.

**Tests:** `node test.js` (rules) and `node test-online.js` (rooms, cheating attempts, reconnecting).

## Team voice on Discord (optional)

Each match makes one role and one locked voice channel for every team with two or more people, named like `Ithaca-K7QXM`. The game shows each player a personal code. They type `/team CODE` on the Discord server and the bot gives them their team's role. Roles and channels are removed when the room starts over or has been empty for 10 minutes.

1. Put the bot's Public Key in `DISCORD_KEY` in `wrangler.jsonc`.
2. Save the bot's token as a secret: `npx wrangler secret put DISCORD_TOKEN`. Never put it in a file.
3. Teach Discord the command once: `DISCORD_TOKEN=... node server/discord-setup.js`.
4. On the bot's page at discord.com/developers, set the Interactions Endpoint URL to `https://<the game>/api/discord`.
