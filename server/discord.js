// Team voice on Discord. Every match gets its own role and its own locked voice channel for each team, like "Ithaca-K7QXM".
// The bot's token is a secret of the server. It is never in this code, and never sent to a player.
const VIEW = 1n << 10n, SEND = 1n << 11n, HISTORY = 1n << 16n, CONNECT = 1n << 20n, SPEAK = 1n << 21n, INSIDE = String(VIEW | SEND | HISTORY | CONNECT | SPEAK);
const COLOR = [0x37c0ff, 0xf0553d, 0xffc52e];
const COMMAND = { name: 'team', description: 'Get into the voice channel of your Autokratoria team', options: [{ type: 3, name: 'code', description: 'The code that the game shows you', required: true }] };

class Discord {
  constructor({ token, guild, app, lobby, api, fetch: f, wait }) { Object.assign(this, { token, guild, app, lobby, api: api || 'https://discord.com/api/v10', fetch: f || ((...a) => fetch(...a)), wait: wait || (s => new Promise(r => setTimeout(r, s * 1000))) }); }
  async call(method, path, body, fine = []) {
    for (let n = 0; ; n++) {
      const r = await this.fetch(this.api + path, { method, headers: { authorization: 'Bot ' + this.token, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
      if (r.status === 429 && n < 4) { const o = await r.json().catch(() => ({})); await this.wait(Math.min(10, o.retry_after || 1)); continue; }
      if (r.ok) return r.status === 204 ? null : r.json(); if (fine.includes(r.status)) return null;
      throw Error(`Discord answered ${r.status} to ${method} ${path}`);
    }
  }
  // teams: [{ team, name }]. Gives back what was made, so that close() can remove it. If one part fails, nothing is left behind.
  async open(code, teams) {
    const made = { teams: [], invite: null }, g = '/guilds/' + this.guild;
    try {
      for (const { team, name } of teams) {
        const title = `${name.replace(/[@#:`]/g, '').trim() || 'Team'}-${code}`, one = { team, name: title }; made.teams.push(one);
        one.role = (await this.call('POST', g + '/roles', { name: title, color: COLOR[team], permissions: '0', mentionable: false })).id;
        // Nobody sees the channel except this role, and the bot, which has to remove it later. The role with the server's own id is @everyone.
        one.channel = (await this.call('POST', g + '/channels', { name: title, type: 2, permission_overwrites: [{ id: this.guild, type: 0, deny: INSIDE }, { id: one.role, type: 0, allow: INSIDE }, { id: this.app, type: 1, allow: INSIDE }] })).id;
        one.url = `https://discord.com/channels/${this.guild}/${one.channel}`;
      }
      made.invite = 'https://discord.gg/' + (await this.call('POST', `/channels/${this.lobby}/invites`, { max_age: 3600 })).code;
      return made;
    } catch (e) { await this.close(made).catch(() => {}); throw e; }
  }
  async close(made) { for (const o of made.teams) { if (o.channel) await this.call('DELETE', '/channels/' + o.channel, null, [404]); if (o.role) await this.call('DELETE', `/guilds/${this.guild}/roles/${o.role}`, null, [404]); } } // without the role, everyone has lost it
  give(user, role) { return this.call('PUT', `/guilds/${this.guild}/members/${user}/roles/${role}`); }
  take(user, role) { return this.call('DELETE', `/guilds/${this.guild}/members/${user}/roles/${role}`, null, [404]); }
  setup() { return this.call('PUT', `/applications/${this.app}/guilds/${this.guild}/commands`, [COMMAND]); }
}

// Discord signs every message it sends to the server. Anything without a right signature is refused.
const bytes = s => /^([0-9a-f]{2})+$/i.test(s || '') ? Uint8Array.from(s.match(/../g), h => parseInt(h, 16)) : null;
async function signed(key, sig, time, body) {
  const k = bytes(key), s = bytes(sig); if (!k || !s || !time || Math.abs(Date.now() / 1000 - time) > 300) return false;
  try { return await crypto.subtle.verify('Ed25519', await crypto.subtle.importKey('raw', k, 'Ed25519', false, ['verify']), s, new TextEncoder().encode(time + body)); } catch { return false; }
}
module.exports = { Discord, signed, COMMAND };
