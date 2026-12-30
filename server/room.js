// One private room: a lobby, then a match. It holds the only real copy of the match, and never trusts a player's browser.
// It knows nothing about Cloudflare. The outside gives it io = { send(conn, text), close(conn, why), save(data), random() }.
const Game = require('../engine.js');
const MOST = 3; // players in a team
const TEAMS = ['Ithaca', 'Corinth', 'Rhodes'], GRACE = 8, HOLD = 30e3; // seconds before a bot stands in for a lost player, and how long the lobby keeps their place
const clean = (s, n, or) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, n) : '') || or;
const OPTIONS = { map: Object.keys(Game.MAPS), teams: [2, 3], level: Object.keys(Game.BOTS) };

class Room {
  constructor(io, code, saved) {
    this.io = io; this.conns = new Map(); this.sent = [{}, {}, {}]; this.said = new Map();
    this.d = saved || { code, set: { map: 'great', teams: 3, level: 'normal' }, names: TEAMS.slice(), people: [], host: 0, nextId: 1, game: null };
  }
  get running() { return !!this.d.game && this.d.game.phase !== 'end'; }
  get here() { return this.d.people.filter(p => p.on); }
  get crew() { return this.d.people.filter(p => p.on || Date.now() - p.left < HOLD); } // with those who lost their connection a moment ago
  get host() { return (this.d.people.find(p => p.id === this.d.host && p.on) || this.here[0] || {}).id; }
  say(conn, m) { this.io.send(conn, JSON.stringify(m)); }
  no(conn, why) { this.say(conn, { t: 'no', why }); }

  // ---- people
  join(conn, m) {
    const d = this.d; let p = typeof m.token === 'string' && m.token.length > 15 ? d.people.find(p => p.token === m.token) : null;
    if (!p) {
      if (d.game) return this.refuse(conn, 'This match has already started');
      if (this.crew.length >= MOST * d.set.teams) return this.refuse(conn, 'This room is full');
      d.people = this.crew;
      p = { id: d.nextId++, token: this.io.random(), name: 'Player', team: 0, on: true, seat: null }; d.people.push(p); p.team = this.space(p); if (!d.host) d.host = p.id;
    } else if (!d.game && !this.crew.includes(p) && this.crew.length >= MOST * d.set.teams) return this.refuse(conn, 'This room is full');
    else for (const [c, q] of this.conns) if (q === p.id && c !== conn) { this.conns.delete(c); this.io.close(c, 'You opened this room in another window'); }
    if (!d.game) { p.name = clean(m.name, 14, 'Player'); if (!p.on && this.crew.filter(q => q !== p && q.team === p.team).length >= MOST) p.team = this.space(p); }
    p.on = true; p.away = 0; this.conns.set(conn, p.id);
    if (d.game && p.seat !== null) d.game.players[p.seat].bot = false;
    this.say(conn, { t: 'hi', token: p.token, you: p.id }); this.lobby(); if (d.game) this.state(conn, p); this.io.save();
  }
  refuse(conn, why) { this.say(conn, { t: 'bye', why }); this.io.close(conn, why); }
  leave(conn) { // the connection ended
    const id = this.conns.get(conn); this.conns.delete(conn); const p = this.d.people.find(p => p.id === id); if (!p || [...this.conns.values()].includes(id)) return;
    p.on = false; p.away = 0; p.left = Date.now(); this.lobby(); this.io.save();
  }
  space(p) { const n = Array.from({ length: this.d.set.teams }, (_, t) => this.crew.filter(q => q !== p && q.team === t).length); return n.indexOf(Math.min(...n)); }

  // ---- messages from players
  message(conn, text) {
    if (typeof text !== 'string' || text.length > 2000) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'join') { if (!this.conns.has(conn)) this.join(conn, m); return; }
    const d = this.d, p = d.people.find(p => p.id === this.conns.get(conn)); if (!p) return; const boss = p.id === this.host;
    if (m.t === 'cmd') return this.act(conn, p, m.c);
    if (m.t === 'say') return this.pass(conn, p, m);
    if (m.t === 'again') { if (!boss || !d.game || this.running) return; d.game = null; d.people = this.crew; d.people.forEach(p => p.seat = null); this.lobby(); return this.io.save(); }
    if (m.t === 'quit') { d.people = d.people.filter(q => q !== p); if (d.game && p.seat !== null) this.standIn(p); this.conns.delete(conn); this.io.close(conn, ''); this.lobby(); return this.io.save(); }
    if (d.game) return;
    if (m.t === 'team') { if (!Number.isInteger(m.to) || m.to < 0 || m.to >= d.set.teams) return; if (this.crew.filter(q => q !== p && q.team === m.to).length >= MOST) return this.no(conn, 'That team is full'); p.team = m.to; }
    else if (m.t === 'rename') { const name = clean(m.name, 14, TEAMS[p.team]); if (d.names.some((n, t) => t !== p.team && n.toLowerCase() === name.toLowerCase())) return this.no(conn, 'Another team has that name'); d.names[p.team] = name; }
    else if (m.t === 'set') {
      if (!boss || !Object.hasOwn(OPTIONS, m.key) || !OPTIONS[m.key].includes(m.to)) return; const next = { ...d.set, [m.key]: m.to };
      if (MOST * next.teams < this.crew.length) return this.no(conn, 'There are too many players for that'); d.set = next;
      for (const q of d.people) if (q.team >= next.teams) q.team = this.space(q);
    } else if (m.t === 'start') { if (!boss) return this.no(conn, 'Only the host can start'); return this.start(); }
    else return;
    this.lobby(); this.io.save();
  }
  // Teams with people in them may differ by one player: 1, 2, 2 is fine, and 1, 2, 3 becomes 2, 2, 2. The newest player of the biggest team moves.
  // A team with nobody in it is left to the bots, so friends can also play together against bots.
  moves() {
    const at = new Map(this.crew.map(p => [p, p.team])), out = [];
    for (;;) {
      const size = {}; at.forEach(t => size[t] = (size[t] || 0) + 1); const t = Object.keys(size).map(Number).sort((a, b) => size[a] - size[b] || a - b), low = t[0], high = t[t.length - 1];
      if (t.length < 2 || size[high] - size[low] < 2) return out.map(p => ({ p, to: at.get(p) }));
      const p = [...at.keys()].filter(p => at.get(p) === high && p.id !== this.host).sort((a, b) => b.id - a.id)[0]; at.set(p, low); if (!out.includes(p)) out.push(p);
    }
  }
  start() {
    const d = this.d, s = d.set, moved = this.moves(); moved.forEach(m => m.p.team = m.to); d.people = this.crew; const seats = [];
    for (let t = 0; t < s.teams; t++) { seats.push(d.people.filter(p => p.team === t).sort((a, b) => a.id - b.id)); }
    const size = Math.max(...seats.map(l => l.length)); let n = 0; for (const l of seats) { l.forEach((p, k) => p.seat = n + k); n += l.length || size; } // bot teams are as big as the biggest team of people
    d.game = Game.createGame({ seed: parseInt(this.io.random().slice(0, 8), 16) | 0, map: s.map, size, teams: s.teams, level: s.level, names: d.names, seats: seats.map(l => l.map(p => ({ name: p.name }))) });
    this.lobby(); for (const [c, id] of this.conns) this.state(c, d.people.find(p => p.id === id));
    for (const { p } of moved) for (const [c, id] of this.conns) if (id === p.id) this.no(c, `You moved to ${d.names[p.team]} to keep the teams even`); this.io.save();
  }
  act(conn, p, c) {
    const g = this.d.game; if (!g || p.seat === null || !c || typeof c !== 'object' || Array.isArray(c)) return; let r; try { r = Game.command(g, p.seat, c); } catch { r = { ok: false, why: 'That is not possible' }; }
    if (r.ok) this.spread(); else { this.no(conn, r.why); this.state(conn, p); }
  }
  // A ping on the map or a quick message goes to the other people in the team, and to nobody else. At most 5 in 4 seconds.
  pass(conn, p, m) {
    const whole = (n, top) => Number.isInteger(n) && n >= 0 && n < top, now = Date.now(); if (!this.running || p.seat === null) return;
    const say = whole(m.tile, Game.N) ? { tile: m.tile } : whole(m.n, Game.QUICK.length) ? { n: m.n } : null; if (!say) return;
    const mine = (this.said.get(p.id) || []).filter(t => now - t < 4000); if (mine.length >= 5) return this.no(conn, 'Wait a moment before you send more'); this.said.set(p.id, [...mine, now]);
    for (const [c, id] of this.conns) if (id !== p.id && (this.d.people.find(q => q.id === id) || {}).team === p.team) this.say(c, { t: 'say', seat: p.seat, ...say });
  }
  standIn(p) { const q = this.d.game.players[p.seat]; q.bot = true; q.ready = true; q.think = 3; }

  // ---- one second of the match. Returns false when it should stop running.
  tick() {
    if (!this.running || !this.here.length) return false;
    for (const p of this.d.people) if (!p.on && p.seat !== null && !this.d.game.players[p.seat].bot && ++p.away >= GRACE) this.standIn(p);
    Game.tick(this.d.game); this.spread(); if (this.d.game.phase === 'end') { this.io.save(); return false; } return true;
  }

  // ---- what players may see. A team never gets another team's items, orders or messages.
  lobby() {
    const d = this.d, m = { t: 'room', code: d.code, set: d.set, names: d.names.slice(0, d.set.teams), host: this.host, live: !!d.game, moves: d.game ? [] : this.moves().map(m => ({ id: m.p.id, to: m.to })), people: (d.game ? d.people : this.crew).map(p => ({ id: p.id, name: p.name, team: p.team, on: p.on })) };
    for (const c of this.conns.keys()) this.say(c, m);
  }
  pack(t) { return Game.redact(this.d.game, t); }
  state(conn, p) { if (this.d.game && p && p.seat !== null) this.say(conn, { t: 'game', full: true, team: p.team, seat: p.seat, d: this.pack(p.team) }); }
  spread() { // only the parts that changed since the last time
    for (let t = 0; t < this.d.game.teams.length; t++) {
      const to = [...this.conns].filter(([, id]) => (this.d.people.find(p => p.id === id) || {}).team === t).map(([c]) => c); if (!to.length) { this.sent[t] = {}; continue; }
      const now = this.pack(t), was = this.sent[t], parts = [];
      for (const k in now) { const s = JSON.stringify(now[k]); if (was[k] !== s) { was[k] = s; parts.push(JSON.stringify(k) + ':' + s); } }
      const text = `{"t":"game","d":{${parts.join(',')}}}`; for (const c of to) this.io.send(c, text);
    }
  }
}
module.exports = { Room, clean };
