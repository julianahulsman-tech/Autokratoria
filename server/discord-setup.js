// Run once: teaches Discord the /team command. DISCORD_TOKEN=... node server/discord-setup.js
const { Discord } = require('./discord.js'), fs = require('fs'), path = require('path');
const { vars } = JSON.parse(fs.readFileSync(path.join(__dirname, '../wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
new Discord({ token: process.env.DISCORD_TOKEN, guild: vars.DISCORD_GUILD, app: vars.DISCORD_APP, lobby: vars.DISCORD_LOBBY }).setup().then(() => console.log('Discord knows /team now'), e => { console.log(e.message); process.exit(1); });
