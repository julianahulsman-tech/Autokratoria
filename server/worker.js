// The Cloudflare part: hands out room codes, and gives every room its own Durable Object.
import { DurableObject } from 'cloudflare:workers';
import roomModule from './room.js';
import discordModule from './discord.js';
const { Room } = roomModule, { Discord, signed } = discordModule;
const voiceOf = env => env.DISCORD_TOKEN && env.DISCORD_KEY ? new Discord({ token: env.DISCORD_TOKEN, guild: env.DISCORD_GUILD, app: env.DISCORD_APP, lobby: env.DISCORD_LOBBY, api: env.DISCORD_API }) : null;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', EMPTY = 10 * 60e3; // no letters that look alike; an empty room is deleted after 10 minutes
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const newCode = () => { let s = ''; while (s.length < 5) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) s += LETTERS[b % 31]; } return s; };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), from = req.headers.get('origin'), room = url.pathname.match(/\/api\/room\/([A-Z2-9]{5})$/);
    if (url.pathname.endsWith('/api/discord') && req.method === 'POST') { // somebody used /team on Discord
      const body = await req.text(); if (!env.DISCORD_KEY || !await signed(env.DISCORD_KEY, req.headers.get('x-signature-ed25519'), req.headers.get('x-signature-timestamp'), body)) return json({ why: 'Not from Discord' }, 401);
      const m = JSON.parse(body); if (m.type === 1) return json({ type: 1 });
      const user = m.member?.user?.id, [, code, key] = String(m.data?.options?.[0]?.value || '').trim().toUpperCase().match(/^([A-Z2-9]{5})-([A-Z2-9]{6})$/) || [];
      const text = m.type !== 2 || !user ? 'Use this on the Autokratoria server.' : !code ? 'That is not a team code. The game shows you yours.' : await env.ROOMS.get(env.ROOMS.idFromName(code)).link(user, key);
      return json({ type: 4, data: { content: text, flags: 64, allowed_mentions: { parse: [] } } }); // only they can see the answer
    }
    if (from && new URL(from).host !== url.host) return json({ why: 'Open the game on its own page' }, 403);
    if (url.pathname.endsWith('/api/hello')) return json({ game: 'autokratoria' });
    if (url.pathname.endsWith('/api/new') && req.method === 'POST') {
      if (env.NEW_ROOMS) { const { success } = await env.NEW_ROOMS.limit({ key: req.headers.get('cf-connecting-ip') || 'local' }); if (!success) return json({ why: 'Too many new rooms. Try again in a minute' }, 429); }
      for (let n = 0; n < 5; n++) { const code = newCode(); if (await env.ROOMS.get(env.ROOMS.idFromName(code)).open(code)) return json({ code }); }
      return json({ why: 'Try again' }, 503);
    }
    if (room && req.headers.get('upgrade') === 'websocket') return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(req);
    return json({ why: 'Not found' }, 404);
  },
};

export class RoomObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.voice = voiceOf(env); this.timer = null; this.saveIn = 0; this.rate = new WeakMap();
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get('room'); if (!d) return; this.room = new Room(this.io(), d.code, d);
      const live = new Set(); for (const ws of ctx.getWebSockets()) { const id = ws.deserializeAttachment(); if (id) { this.room.conns.set(ws, id); live.add(id); } }
      d.people.forEach(p => p.on = live.has(p.id)); this.run(); // after a restart the match goes on from its last save
    });
  }
  io() {
    return {
      send: (ws, text) => { try { ws.send(text); } catch { /* already gone */ } }, close: (ws, why) => { try { ws.close(4000, why.slice(0, 100)); } catch { /* already gone */ } },
      voice: this.voice, random: hex, save: () => { this.saveIn = 15; this.ctx.storage.put('room', this.room.d); },
    };
  }
  async link(user, key) { return this.room ? this.room.link(user, key) : 'That match is over.'; }
  async open(code) {
    if (this.room) return false; this.room = new Room(this.io(), code); this.room.io.save(); await this.ctx.storage.setAlarm(Date.now() + EMPTY); return true;
  }
  fetch() {
    const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(theirs);
    if (!this.room) { theirs.send(JSON.stringify({ t: 'bye', why: 'There is no room with that code' })); theirs.close(4000, 'no room'); }
    else if (this.ctx.getWebSockets().length > 24) theirs.close(4000, 'full');
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, text) {
    if (!this.room) return; const now = Date.now(), r = this.rate.get(ws) || { n: 40, at: now }; r.n = Math.min(40, r.n + (now - r.at) / 60); r.at = now; this.rate.set(ws, r); if (r.n < 1) return; r.n--; // about 16 a second
    this.room.message(ws, text); const id = this.room.conns.get(ws); if (id && !ws.deserializeAttachment()) ws.serializeAttachment(id); this.run();
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) { if (!this.room) return; this.room.leave(ws); if (!this.room.here.length) this.ctx.storage.setAlarm(Date.now() + EMPTY); }
  run() { // the clock only runs during a match with somebody in it, so a waiting room costs nothing
    if (this.timer || !this.room.running || !this.room.here.length) return;
    this.timer = setInterval(() => { if (!this.room.tick()) { clearInterval(this.timer); this.timer = null; } else if (--this.saveIn <= 0) this.room.io.save(); }, 1000);
  }
  async alarm() {
    if (this.room && this.room.here.length) return this.ctx.storage.setAlarm(Date.now() + EMPTY);
    if (this.room) { await this.room.hush(); if (this.room.here.length || this.room.d.old?.length) return this.ctx.storage.setAlarm(Date.now() + EMPTY); } // Discord first, so that no role is left behind
    await this.ctx.storage.deleteAll(); this.room = null; clearInterval(this.timer); this.timer = null;
  }
}
