// Autokratoría: 150 Years. Game rules only, no graphics, so the same file can run on a server in step 2.
// All state is plain JSON. It changes only through command() and tick().
(function (root) {
  const RES = ['wood', 'food', 'cotton', 'gold'];
  const YEAR = 6, YEARS = 150, PLAN = 30, COUNT = 3, CAP = 25;
  const W = 44, H = 36, N = W * H;
  const VILLAGE_RANGE = 2, INFLUENCER_RANGE = 2, BUILDING_RANGE = 1, VILLAGE_GAP = 6, FREE = 3; // FREE: the owner number of villages nobody has united with
  // Pops do all the work. A job needs this much work, and each pop on it does 1 a second.
  const WORK = { build: 40, influencer: 40, ground: 80, temple: 160, road: 30 }; // road: for each tile
  const POPS = { team: 8 }; // for the whole team, all match long, however many players it has

  const TERRAIN = {
    plain: { name: 'Open land', water: false }, forest: { name: 'Forest', water: false }, gold: { name: 'Gold ore', water: false },
    lime: { name: 'Limestone deposit', water: false }, shoal: { name: 'Shoals', water: true }, deep: { name: 'Open sea', water: true },
  };
  // Every resource building gives 1 of its item once, when it is finished. Nothing is given yearly except prestige.
  const BUILD = {
    boat: { name: 'Fishing boat', on: ['shoal'], res: 'food' }, sawmill: { name: 'Sawmill', on: ['forest'], res: 'wood' },
    hunt: { name: 'Hunting ground', on: ['forest'], res: 'food' }, quarry: { name: 'Quarry', on: ['lime'], res: 'wood' },
    farm: { name: 'Barley farm', on: ['plain'], res: 'food' },
    mine: { name: 'Mine', on: ['lime'], res: 'cotton' }, goldmine: { name: 'Gold mine', on: ['gold'], res: 'gold' },
    sub: { name: 'Submarine', on: ['shoal'], res: 'cotton' }, influencer: { name: 'Influencer', on: ['plain'], cost: { gold: 1 } },
  };
  // A ground costs 4 of one item + 4 of another. The temple on it is free. Gold is only ever spent on influencers.
  const SEA = { wood: 4, cotton: 4 }, FIRE = { wood: 4, food: 4 }, TOWN = { food: 4, cotton: 4 }, START = { wood: 0, food: 0, cotton: 0, gold: 1 };
  const GROUNDS = {
    pier: { name: 'Merchant pier', where: 'any water tile', gods: ['zeus', 'aphrodite'], cost: { ...SEA } },
    port: { name: 'Port', where: 'land beside water', gods: ['apollo', 'hermes'], cost: { ...SEA } },
    metalworks: { name: 'Metalworks', where: 'open land', gods: ['hephaestus', 'demeter'], cost: { ...FIRE } },
    forge: { name: 'Forge', where: 'open land', gods: ['artemis', 'ares'], cost: { ...FIRE } },
    stoa: { name: 'Stoa', where: 'open land', gods: ['dionysus', 'athena'], cost: { ...TOWN } },
    agora: { name: 'Agora', where: 'open land', gods: ['themis', 'poseidon'], cost: { ...TOWN } },
  };
  const GODS = {
    zeus: { name: 'Zeus', ground: 'pier', power: 'All your other temples give +1 prestige a year' },
    aphrodite: { name: 'Aphrodite', ground: 'pier', power: 'Every submarine gives 3 more cotton', boost: { sub: 3 } },
    apollo: { name: 'Apollo', ground: 'port', power: 'Every stoa makes 2 offerings a year instead of 1', note: 'You need a stoa temple to receive them.' },
    hermes: { name: 'Hermes', ground: 'port', power: 'Your influencers reach 1 tile further' },
    dionysus: { name: 'Dionysus', ground: 'stoa', power: '+1 prestige a year for every 8 food you have', note: 'Food you spend stops counting.' },
    athena: { name: 'Athena', ground: 'stoa', power: 'Every mine gives 3 more cotton', boost: { mine: 3 } },
    themis: { name: 'Themis', ground: 'agora', power: 'Every quarry gives 3 more wood', boost: { quarry: 3 } },
    poseidon: { name: 'Poseidon', ground: 'agora', power: 'Every fishing boat gives 3 more food', boost: { boat: 3 } },
    hephaestus: { name: 'Hephaestus', ground: 'metalworks', power: 'Your pops work 25% faster' },
    demeter: { name: 'Demeter', ground: 'metalworks', power: 'Every barley farm gives 3 more food', boost: { farm: 3 } },
    artemis: { name: 'Artemis', ground: 'forge', power: 'Every hunting ground gives 3 more food', boost: { hunt: 3 } },
    ares: { name: 'Ares', ground: 'forge', power: 'Every agora makes 2 offerings a year instead of 1', note: 'You need an agora temple to receive them.' },
  };
  const EVENTS = {
    storm: { name: 'Storm', good: false, years: 4, text: 'Fishing boats finished now bring their food when it ends' },
    goldrush: { name: 'Gold rush', good: true, years: 8, text: 'Gold mines finished now give double' },
  };
  // think: seconds between moves. noise: chance of a careless choice. focus: share of the pops put on big jobs.
  const BOTS = { easy: { think: [16, 28], noise: 0.45, focus: 0.3 }, normal: { think: [7, 12], noise: 0.15, focus: 0.4 }, hard: { think: [2, 4], noise: 0, focus: 0.6 } };
  // Short messages for the people in a team. Players send only the number, so nobody can type anything rude.
  const QUICK = ['Need wood', 'Need food', 'Need cotton', 'Need gold', 'Save for a temple', 'Build now', 'Yes', 'No'];
  const NAMES = ['Ithaca', 'Corinth', 'Rhodes'];
  const TOWNS = ['Delphi', 'Olympia', 'Sparta', 'Argos', 'Nemea', 'Megara', 'Delos', 'Naxos', 'Paros', 'Samos', 'Chios', 'Lesbos', 'Knossos', 'Pylos', 'Mycenae', 'Eleusis', 'Aegina', 'Milos', 'Eretria', 'Chalkis', 'Epidaurus', 'Tegea', 'Elis', 'Kythera'];
  const BOT_NAMES = ['Nikos', 'Eleni', 'Petros', 'Daphne', 'Markos', 'Zoe', 'Leon', 'Iris', 'Theo', 'Kallia', 'Andreas', 'Thalia'];

  function rnd(g) {
    g.rng = (g.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (g, a, b) => a + Math.floor(rnd(g) * (b - a + 1));
  function shuffle(g, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(g, 0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---- geometry
  const X = i => i % W, Y = i => Math.floor(i / W);
  const dist = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b));
  const discs = {};
  function disc(i, r) { // tiles within r of i, as a round area
    const k = i * 10 + r; if (discs[k]) return discs[k];
    const out = [];
    for (let y = Math.max(0, Y(i) - r); y <= Math.min(H - 1, Y(i) + r); y++) for (let x = Math.max(0, X(i) - r); x <= Math.min(W - 1, X(i) + r); x++) if (Math.hypot(x - X(i), y - Y(i)) <= r + 0.5) out.push(y * W + x);
    return discs[k] = out;
  }
  const NEAR = Array.from({ length: N }, (_, i) => [X(i) ? i - 1 : -1, X(i) < W - 1 ? i + 1 : -1, i - W, i + W].filter(j => j >= 0 && j < N));

  // Spawns are top, bottom left, bottom right. Each start gets the same land, turned to face the middle.
  const MAPS = {
    great: { name: 'Great Sea', text: 'Three far corners around a wide sea', spawns: [[22, 5], [7, 28], [36, 28]] },
    close: { name: 'Close Quarters', text: 'Teams start near each other and meet early', spawns: [[22, 9], [14, 23], [30, 23]] },
    isles: { name: 'Three Islands', text: 'Each team has an island. Roads must cross the water', spawns: [[22, 7], [9, 27], [35, 27]] },
  };
  function makeMap(g, id) {
    const M = MAPS[id], grid = n => Array.from({ length: n }, () => rnd(g));
    const noise = step => { // smooth random hills
      const w = Math.ceil(W / step) + 2, q = grid(w * (Math.ceil(H / step) + 2)), ease = t => t * t * (3 - 2 * t);
      return (x, y) => { const a = Math.floor(x / step), b = Math.floor(y / step), u = ease(x / step - a), v = ease(y / step - b), at = (i, j) => q[(b + j) * w + a + i]; return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v; };
    };
    const big = noise(6), small = noise(4), isles = grid(12).reduce((a, n, k) => (k % 2 ? a[a.length - 1].push(3 + n * (H - 7)) : a.push([3 + n * (W - 7)]), a), []);
    const wet = (x, y) => {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y), n = big(x, y), c = Math.hypot((x - 21.5) / 1.25, y - 18.5);
      if (edge < 0.6 + n * 2.2) return true;
      if (id === 'isles') return Math.min(...M.spawns.map(s => Math.hypot(x - s[0], y - s[1]) - 7.6), c - 2.2, ...isles.map(s => Math.hypot(x - s[0], y - s[1]) - 2.6)) > (n - 0.5) * 2.5;
      if (id === 'great') return (c > 3 + n && c < 7 + n * 4) || small(x, y) > 0.72;
      return c < 3 + n * 2 || small(x, y) > 0.7;
    };
    const map = Array(N);
    for (let i = 0; i < N; i++) { const k = rnd(g); map[i] = wet(X(i), Y(i)) ? (k < 0.45 ? 'shoal' : 'deep') : k < 0.3 ? 'forest' : k < 0.36 ? 'gold' : k < 0.45 ? 'lime' : 'plain'; }
    const all = []; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) <= 4.5) all.push([x, y]);
    const inside = ([x, y]) => Math.hypot(x, y) <= VILLAGE_RANGE + 0.5, sea = ([, y]) => y >= 1, stamp = [];
    const deck = (cells, list, rest) => shuffle(g, cells).forEach((c, n) => stamp.push([c, list[n] || rest]));
    deck(all.filter(c => inside(c) && sea(c)), Array(5).fill('shoal'), 'deep');
    deck(all.filter(c => inside(c) && !sea(c) && (c[0] || c[1])), [...Array(5).fill('forest'), 'gold', 'lime', 'lime'], 'plain');
    deck(all.filter(c => !inside(c) && sea(c)), Array(4).fill('shoal'), 'deep');
    deck(all.filter(c => !inside(c) && !sea(c)), [...Array(7).fill('forest'), 'gold', 'gold', 'lime', 'lime'], 'plain');
    stamp.push([[0, 0], 'plain']);
    M.spawns.forEach(([sx, sy], t) => stamp.forEach(([[x, y], k]) => { const a = sx + x, b = sy + (t ? -y : y); if (a >= 0 && a < W && b >= 0 && b < H) map[b * W + a] = k; }));
    // Free villages: two near each start, one between each pair of teams, one in the middle, then more wherever there is room.
    const towns = [], S = M.spawns, mid = [S.reduce((n, p) => n + p[0], 0) / 3, S.reduce((n, p) => n + p[1], 0) / 3];
    const put = (x, y, gap) => { x = Math.round(Math.min(W - 4, Math.max(3, x))); y = Math.round(Math.min(H - 4, Math.max(3, y))); if ([...S, ...towns].every(p => Math.hypot(p[0] - x, p[1] - y) >= gap)) towns.push([x, y]); };
    const near = Math.min(8, Math.hypot(S[1][0] - S[2][0], S[1][1] - S[2][1]) / 2 - 0.5);
    S.forEach(p => { const a = Math.atan2(mid[1] - p[1], mid[0] - p[0]); [-1, 1].forEach(k => put(p[0] + Math.cos(a + k * 1.25) * near, p[1] + Math.sin(a + k * 1.25) * near, 5)); });
    [[0, 1], [1, 2], [0, 2]].forEach(([a, b]) => put((S[a][0] + S[b][0]) / 2, (S[a][1] + S[b][1]) / 2, 5)); put(mid[0], mid[1], 5);
    // The rest are random. Of many layouts, keep the one where all three starts are equally well placed to reach villages.
    const fixed = towns.slice(), edge = list => {
      const pull = [0, 0, 0]; for (const [x, y] of list) { const w = S.map(p => Math.hypot(p[0] - x, p[1] - y) ** -3), all = w[0] + w[1] + w[2]; w.forEach((q, t) => { pull[t] += q / all; }); }
      return Math.max(...pull) - Math.min(...pull);
    };
    let best = null;
    for (let n = 0; n < 60; n++) {
      towns.length = 0; towns.push(...fixed);
      for (let k = 0; k < 400 && towns.length < 21; k++) { const x = ri(g, 3, W - 4), y = ri(g, 3, H - 4); if (k > 300 || map[y * W + x] !== 'deep') put(x, y, VILLAGE_GAP + 0.5); }
      const e = edge(towns) + Math.max(0, 18 - towns.length); if (!best || e < best[0]) best = [e, towns.slice()];
    }
    towns.length = 0; towns.push(...best[1]);
    for (const [x, y] of towns) { // enough land to stand on, and something worth having around it
      const c = y * W + x, list = shuffle(g, ['forest', 'forest', 'forest', 'forest', 'gold', 'gold', 'lime', 'lime', 'lime', 'plain', 'plain', 'plain']); let n = 0;
      for (const i of disc(c, VILLAGE_RANGE)) { if (i === c || NEAR[c].includes(i)) { if (TERRAIN[map[i]].water) map[i] = 'plain'; } if (!TERRAIN[map[i]].water) map[i] = list[n++] || 'plain'; else if (rnd(g) < 0.6) map[i] = 'shoal'; }
      map[c] = 'plain';
    }
    return { map, homes: shuffle(g, M.spawns).map(([x, y]) => y * W + x), towns: towns.map(([x, y]) => y * W + x) };
  }

  function createGame(o) {
    o = o || {};
    const g = { v: 10, mapId: Object.hasOwn(MAPS, o.map || '') ? o.map : 'great', rng: (o.seed === undefined ? Date.now() : o.seed) | 0, phase: 'plan', left: PLAN, sec: 0, feed: [], feedN: 0, level: o.level || 'normal', levels: o.levels || null };
    const m = makeMap(g, g.mapId); g.map = m.map;
    g.own = Array(N).fill(-1); // which team controls each tile
    g.at = Array(N).fill(null); // building on each tile: {t: team, v: village, type, god?}
    g.path = Array(N).fill(-1); // whose path is on each tile
    g.used = {}; g.jobs = []; g.jobN = 0; // work under way
    g.villages = []; g.players = []; g.teams = [];
    const count = Math.min(3, Math.max(2, o.teams || 3)), size = [1, 2, 3].includes(o.size) ? o.size : 3, bots = shuffle(g, BOT_NAMES);
    for (let t = 0; t < count; t++) {
      g.teams.push({ id: t, name: o.names ? o.names[t] : t === 0 && o.name ? String(o.name).slice(0, 18) : NAMES[t], res: { ...START }, prestige: 0, orders: 'free', firstTemple: null });
      // o.seats: for each team a list of its people. A team without people gets bots.
      const crew = o.seats && o.seats[t].length ? o.seats[t] : null;
      for (let p = 0; p < (crew ? crew.length : size); p++) { const seat = crew && crew[p], human = o.seats ? !!seat : !o.allBots && t === 0 && p === 0; g.players.push({ id: g.players.length, team: t, bot: !human, name: seat ? seat.name : human ? 'You' : bots.pop(), ready: !human, think: ri(g, 1, 6) }); }
      addVillage(g, t, m.homes[t], g.teams[t].name);
    }
    const names = shuffle(g, TOWNS); m.towns.forEach((i, n) => addVillage(g, FREE, i, names[n]));
    g.events = [];
    for (let y = ri(g, 12, 20), last = ''; y < 145; y += ri(g, 13, 20)) { last = y > 20 && last !== 'goldrush' && rnd(g) < 0.6 ? 'goldrush' : 'storm'; g.events.push({ type: last, year: y }); }
    return g;
  }

  const year = g => g.sec / YEAR;
  const isHumanTeam = (g, t) => g.players.some(p => p.team === t && !p.bot);
  const say = (g, text, team) => { g.feed.push({ n: ++g.feedN, year: Math.floor(year(g)), text, team: team === undefined ? null : team }); if (g.feed.length > 50) g.feed.shift(); };

  // ---- control. Whoever controls a tile first keeps it.
  const claim = (g, team, i, r) => { for (const j of disc(i, r)) if (g.own[j] < 0) g.own[j] = team; };
  const influenceRange = (g, t) => INFLUENCER_RANGE + (hasGod(g, t, 'hermes') ? 1 : 0);
  function addVillage(g, t, tile, name) { g.villages.push({ id: g.villages.length, t, tile, name }); g.path[tile] = -1; claim(g, t, tile, VILLAGE_RANGE); }
  // A free village joins the first team whose road reaches it, and brings its area and pops.
  function unite(g, t) {
    const net = network(g, t);
    for (const v of g.villages) if (v.t === FREE && NEAR[v.tile].some(j => net.has(j))) {
      v.t = t; for (const j of disc(v.tile, VILLAGE_RANGE)) if (g.own[j] === FREE) { g.own[j] = t; }
      say(g, `${v.name} united with ${g.teams[t].name}`); g.jobs.filter(j => j.kind === 'road' && j.tile === v.tile).forEach(j => { if (j.t !== t) say(g, `You lost the race to ${v.name}`, j.t); drop(g, j); });
      return unite(g, t);
    }
  }
  const villagesOf = (g, t) => g.villages.filter(v => v.t === t);
  const villageAt = (g, i) => g.villages.find(v => v.tile === i);
  // A building belongs to your nearest village.
  const nearestVillage = (g, t, i) => villagesOf(g, t).reduce((a, v) => !a || dist(v.tile, i) < dist(a.tile, i) - 1e-9 ? v : a, null);
  const countIn = (g, id) => g.at.reduce((n, b) => n + (b && b.v === id ? 1 + (b.god ? 1 : 0) : 0), 0) + g.jobs.reduce((n, j) => n + (j.v === id ? 1 + (j.whole ? 1 : 0) : 0), 0); // a ground and its temple are 2, and work under way counts
  const groundIn = (g, id) => g.at.find(b => b && b.v === id && GROUNDS[b.type]) || g.jobs.find(j => j.v === id && (j.kind === 'ground' || j.whole));
  const templeIn = (g, id) => g.at.some(b => b && b.v === id && b.god) || g.jobs.some(j => j.v === id && j.kind === 'temple');
  const jobAt = (g, i) => g.jobs.find(j => j.tile === i && j.kind !== 'road');

  // ---- pops
  // A team always has 8, shared out between its players: 8, or 4 and 4, or 3, 3 and 2. Everyone moves only their own.
  const popsOf = () => POPS.team;
  function shareOf(g, p) { // bots told to lend their pops leave the sharing to the people in the team
    const all = g.players.filter(o => o.team === p.team), people = all.filter(o => !o.bot), crew = people.length && g.teams[p.team].orders === 'stop' ? people : all, k = crew.indexOf(p);
    return k < 0 ? 0 : Math.floor(POPS.team / crew.length) + (k < POPS.team % crew.length ? 1 : 0);
  }
  const onJob = (j, p) => j.crew[p.id] || 0, busyOf = (g, p) => g.jobs.reduce((n, j) => n + (j.t === p.team ? onJob(j, p) : 0), 0), idleOf = (g, p) => shareOf(g, p) - busyOf(g, p);
  const idle = (g, t) => g.players.reduce((n, p) => n + (p.team === t ? idleOf(g, p) : 0), 0);
  const put = (j, p, n) => { j.pops += n - onJob(j, p); if (n) j.crew[p.id] = n; else delete j.crew[p.id]; };
  // When the sharing changes, anyone with too many at work takes some off their newest jobs.
  const trim = g => { for (const p of g.players) for (let k = g.jobs.length - 1, over = -idleOf(g, p); over > 0 && k >= 0; k--) { const j = g.jobs[k], n = j.t === p.team ? Math.min(over, onJob(j, p)) : 0; if (n) { put(j, p, onJob(j, p) - n); over -= n; } } };
  const drop = (g, j) => { g.jobs = g.jobs.filter(o => o !== j); };
  function addJob(g, p, job, n) { const j = { id: ++g.jobN, t: p.team, done: 0, pops: 0, crew: {}, by: p.id, ...job }; put(j, p, Math.max(0, Math.min(n, idleOf(g, p)))); g.jobs.push(j); }
  const roadLeft = (g, t, i) => { const r = routeTo(g, t, i); return !r ? null : villageAt(g, i) || g.path[i] === t ? r : [...r, i]; };
  const SPEED = 1.25, speedOf = (g, t) => hasGod(g, t, 'hephaestus') ? SPEED : 1; // work a second by each pop
  function secondsLeft(g, j, n) { const p = n === undefined ? j.pops : n; if (!p) return null; const w = j.kind === 'road' ? (roadLeft(g, j.t, j.tile) || []).length * WORK.road - j.done : j.need - j.done; return Math.max(1, Math.ceil(w / p / speedOf(g, j.t))); }
  // Each piece of land gives its item once, so removing a building and starting again gives nothing.
  const boostOf = (god, type) => (GODS[god].boost || {})[type] || 0;
  const yieldOf = (g, t, type) => (1 + Object.keys(GODS).reduce((n, k) => n + (boostOf(k, type) && hasGod(g, t, k) ? boostOf(k, type) : 0), 0)) * (type === 'goldmine' && active(g).includes('goldrush') ? 2 : 1);
  function give(g, i) {
    const b = g.at[i], d = BUILD[b.type]; g.used[i] = 1; b.wait = b.type === 'boat' && active(g).includes('storm'); // a boat waits for the storm to end
    if (!b.wait) g.teams[b.t].res[d.res] += yieldOf(g, b.t, b.type);
  }
  function work(g) {
    const speed = g.teams.map(t => speedOf(g, t.id));
    for (const j of shuffle(g, g.jobs)) {
      if (!g.jobs.includes(j) || !j.pops) continue;
      j.done += j.pops * speed[j.t]; const T = g.teams[j.t];
      if (j.kind === 'road') {
        while (j.done >= WORK.road && g.jobs.includes(j)) {
          const r = roadLeft(g, j.t, j.tile); if (!r || !r.length) { if (!r) say(g, 'A road was blocked, so its pops are idle again', j.t); drop(g, j); break; }
          j.done -= WORK.road; g.path[r[0]] = j.t; j.laid++; if (r.length === 1 && !villageAt(g, j.tile)) drop(g, j); unite(g, j.t);
        }
      } else if (j.done >= j.need) {
        drop(g, j); const i = j.tile;
        if (j.kind === 'take') { const from = g.path[i]; g.path[i] = j.t; if (from >= 0 && from !== j.t) say(g, `${T.name} took over a road from ${g.teams[from].name}`); }
        if (j.kind === 'build' || j.kind === 'ground') { g.at[i] = { t: j.t, v: j.v, type: j.type }; if (j.kind === 'ground') g.at[i].god = null; if (g.path[i] !== j.t) g.path[i] = -1; claim(g, j.t, i, j.type === 'influencer' ? influenceRange(g, j.t) : BUILDING_RANGE); // free land only, never a rival's or a village's
          if (BUILD[j.type] && BUILD[j.type].res) give(g, i); }
        if (j.kind === 'temple') {
          const was = prestigeRate(g, j.t), now = () => prestigeRate(g, j.t);
          if (j.whole) { g.at[i] = { t: j.t, v: j.v, type: j.type }; if (g.path[i] !== j.t) g.path[i] = -1; claim(g, j.t, i, BUILDING_RANGE); } // the ground came with it
          g.at[i].god = j.god; if (T.firstTemple === null) T.firstTemple = year(g);
          say(g, `${T.name} built a temple to ${GODS[j.god].name} in ${g.villages[j.v].name}`); if (now() > was) say(g, `You now get ${now()} prestige a year, up from ${was}`, j.t);
          // A new power also pays out for the buildings that already gave their item.
          for (const b of g.at) if (b && b.t === j.t && !b.wait && boostOf(j.god, b.type)) T.res[BUILD[b.type].res] += boostOf(j.god, b.type);
          if (j.god === 'hermes') g.at.forEach((o, k) => { if (o && o.t === j.t && o.type === 'influencer') claim(g, j.t, k, influenceRange(g, j.t)); });
        }
        unite(g, j.t);
      }
    }
  }

  // ---- temples
  const templesOf = (g, t) => g.at.filter(b => b && b.t === t && b.god);
  // A team can build each god's temple once, and as many worshipping grounds as it can pay for. Being built counts as taken.
  const taken = (g, t, god) => hasGod(g, t, god) || g.jobs.some(j => j.t === t && j.god === god);
  const hasGod = (g, t, god) => g.at.some(b => b && b.t === t && b.god === god);
  const groundsOf = (g, t) => g.at.filter(b => b && b.t === t && GROUNDS[b.type]);
  // Yearly prestige for a list of worshipping grounds [{type, god or null}]. Every ground makes 1 offering a year for the gods of
  // its kind, and each offering gives 1 prestige. Without a temple of that kind anywhere in the team, the ground makes nothing.
  function prestigeFor(list) {
    const has = god => list.some(b => b.god === god), zeus = has('zeus'), apollo = has('apollo'), ares = has('ares'), works = new Set(list.filter(b => b.god).map(b => b.type));
    return list.reduce((n, b) => works.has(b.type) ? n + 1 + (zeus && b.god && b.god !== 'zeus' ? 1 : 0) + (apollo && b.type === 'stoa' ? 1 : 0) + (ares && b.type === 'agora' ? 1 : 0) : n, 0);
  }
  const FOOD_PER = 8, foodPrestige = (g, t) => hasGod(g, t, 'dionysus') ? Math.floor(g.teams[t].res.food / FOOD_PER) : 0;
  const prestigeRate = (g, t) => prestigeFor(groundsOf(g, t)) + foodPrestige(g, t);

  const active = g => g.events.filter(e => year(g) >= e.year && year(g) < e.year + EVENTS[e.type].years).map(e => e.type);

  // ---- paths
  function network(g, t) { // tiles joined to one of the team's villages by its paths and buildings
    const seen = new Set(villagesOf(g, t).map(v => v.tile)), todo = [...seen];
    while (todo.length) for (const j of NEAR[todo.pop()]) if (!seen.has(j) && (g.path[j] === t || (g.at[j] && g.at[j].t === t))) { seen.add(j); todo.push(j); }
    return seen;
  }
  const isJoined = (g, t, i, net) => { net = net || network(g, t); return net.has(i) || NEAR[i].some(j => net.has(j)); };
  function routeTo(g, t, i) { // the fewest new path tiles that would join i, or null
    const net = network(g, t); if (isJoined(g, t, i, net)) return [];
    const from = new Map(), open = [...net]; open.forEach(j => from.set(j, -1));
    const far = new Map(open.map(j => [j, 0]));
    for (let k = 0; k < open.length; k++) {
      const a = open[k];
      if (NEAR[a].includes(i)) { const out = []; for (let j = a; j >= 0 && !net.has(j); j = from.get(j)) if (g.path[j] !== t) out.push(j); return out.reverse(); }
      for (const j of NEAR[a]) if (!from.has(j) && j !== i && !g.at[j] && !villageAt(g, j) && !jobAt(g, j) && (g.path[j] < 0 || g.path[j] === t)) { from.set(j, a); far.set(j, far.get(a) + 1); open.push(j); }
    }
    return null;
  }

  // ---- actions. plan() decides whether an action is allowed, what it costs and why not.
  const canPay = (t, c) => Object.keys(c).every(r => t.res[r] >= c[r]);
  const no = why => ({ ok: false, why });
  function plan(g, playerId, c) {
    const p = g.players[playerId];
    if (!p || !c || typeof c !== 'object') return no('Unknown player');
    const t = p.team, team = g.teams[t], i = c.tile, fine = run => ({ ok: true, cost: {}, run });
    if (c.do === 'ready') return g.phase !== 'plan' ? no('Already started') : fine(() => { p.ready = !!c.on; });
    if (c.do === 'orders') return ['free', 'help', 'stop'].includes(c.to) ? fine(() => { team.orders = c.to; trim(g); }) : no('Unknown order');
    if (c.do === 'pops' || c.do === 'cancel') {
      const j = g.jobs.find(j => j.id === c.job && j.t === t); if (!j) return no('That job is finished');
      if (c.do === 'cancel' && j.by !== p.id && !g.players[j.by].bot) return no(`Only ${g.players[j.by].name} can cancel this`);
      if (c.do === 'cancel') return fine(() => { for (const r in j.cost || {}) team.res[r] += j.cost[r]; drop(g, j); });
      if (!Number.isInteger(c.n) || c.n < 0) return no('Not a number of pops');
      return c.n - onJob(j, p) > idleOf(g, p) ? no('You have no idle pops left. Take some off another job') : fine(() => put(j, p, c.n)); // c.n counts only your own
    }
    if (!Number.isInteger(i) || i < 0 || i >= N) return no('That is not on the map');
    const size = Number.isInteger(c.pops) && c.pops >= 0 ? c.pops : 3;
    const ready = (cost, job) => {
      if (g.phase !== 'play') return { ...no(g.phase === 'end' ? 'The match is over' : 'Building is locked until the match starts'), cost };
      return canPay(team, cost) ? { ok: true, cost, run: () => addJob(g, p, { tile: i, cost, ...job }, size) } : { ...no('Not enough resources'), cost, poor: true };
    };
    const stop = (why, cost) => ({ ok: false, why, cost });
    const m = g.map[i], b = g.at[i], v = villageAt(g, i), mine = g.own[i] === t;
    const area = () => g.own[i] < 0 ? 'You do not control this area. Build closer to it, or place an influencer' : g.own[i] === FREE ? 'This land belongs to a free village. Unite with it first' : `${g.teams[g.own[i]].name} controls this area`;
    const room = () => { const h = nearestVillage(g, t, i), n = countIn(g, h.id); return n + 1 > CAP ? `${h.name} is full (${n}/${CAP} buildings)` : null; };
    switch (c.do) {
      case 'build': {
        const d = Object.hasOwn(BUILD, c.type) && BUILD[c.type]; if (!d) return no('Unknown building');
        const cost = d.cost || {};
        if (!d.on.includes(m)) return stop(`${d.name} needs ${TERRAIN[d.on[0]].name.toLowerCase()}`, cost);
        if (v) return stop('A village stands here', cost);
        if (!mine) return stop(area(), cost);
        if (jobAt(g, i)) return stop('Your pops are already working here', cost);
        if (b) return stop(b.type === c.type ? 'Already built' : 'Something is already built here', cost);
        if (d.res && g.used[i]) return stop('This land has already given its item', cost);

        const full = room(); if (full) return stop(full, cost);
        return ready(cost, { kind: 'build', type: c.type, need: d.res ? WORK.build : WORK.influencer, v: nearestVillage(g, t, i).id });
      }
      case 'ground': {
        const d = Object.hasOwn(GROUNDS, c.type) && GROUNDS[c.type]; if (!d) return no('Unknown worshipping ground');
        const water = TERRAIN[m].water;
        if (c.type === 'pier' && !water) return stop('A merchant pier must be on water', d.cost);
        if (c.type === 'port' && (water || !NEAR[i].some(j => TERRAIN[g.map[j]].water))) return stop('A port must be on land beside water', d.cost);
        if (d.where === 'open land' && m !== 'plain') return stop(`${d.name} must be on open land`, d.cost);
        if (v || b) return stop('Something is already built here', d.cost);
        if (!mine) return stop(area(), d.cost);
        if (jobAt(g, i)) return stop('Your pops are already working here', d.cost);
        const h = nearestVillage(g, t, i);
        const full = room(); if (full) return stop(full, d.cost);
        return ready(d.cost, { kind: 'ground', type: c.type, need: WORK.ground, v: h.id });
      }
      case 'temple': {
        const d = Object.hasOwn(GODS, c.god) && GODS[c.god]; if (!d) return no('Unknown god');
        if (!b) { // on an empty tile the pops build the worshipping ground and the temple in one go, for the price of the ground
          const s = plan(g, playerId, { do: 'ground', type: d.ground, tile: i }); if (!s.ok && !s.poor) return s;
          if (taken(g, t, c.god)) return stop(`Your team already has a temple to ${d.name}`, s.cost);
          const h = nearestVillage(g, t, i), n = countIn(g, h.id); if (templeIn(g, h.id)) return stop(`${h.name} already has a temple, and a village can only have 1`, s.cost);
          if (n + 2 > CAP) return stop(`${h.name} is full (${n}/${CAP} buildings). A temple and its ground count as 2`, s.cost);
          return ready(s.cost, { kind: 'temple', whole: true, type: d.ground, god: c.god, need: WORK.ground + WORK.temple, v: h.id });
        }
        if (b.t !== t || !GROUNDS[b.type]) return stop('Something else is already built here', {});
        if (b.god) return stop('This ground already holds a temple', {});
        if (jobAt(g, i)) return stop('A temple is already being built here', {});
        if (!GROUNDS[b.type].gods.includes(c.god)) return stop(`${d.name} cannot be worshipped at a ${GROUNDS[b.type].name.toLowerCase()}`, {});
        if (taken(g, t, c.god)) return stop(`Your team already has a temple to ${d.name}`, {});
        const h = g.villages[b.v];
        if (templeIn(g, b.v)) return stop(`${h.name} already has a temple, and a village can only have 1`, {});
        const n = countIn(g, b.v); if (n + 1 > CAP) return stop(`${h.name} is full (${n}/${CAP} buildings)`, {});
        return ready({}, { kind: 'temple', god: c.god, need: WORK.temple, v: b.v });
      }
      case 'road': { // to a free village, or to any tile
        if (v && v.t === t) return no('This village is already yours');
        if (v && v.t !== FREE) return no(`${v.name} has already united with ${g.teams[v.t].name}`);
        if (!v && (b || jobAt(g, i))) return no('Something is already built here');
        if (g.path[i] === t) return no('Your road is already here');
        if (g.path[i] >= 0) return no(mine ? 'Take over the road that is here' : `${g.teams[g.path[i]].name} has a road here. You can only take over roads in your own area`);
        if (g.jobs.some(j => j.t === t && j.kind === 'road' && j.tile === i)) return no('Your pops are already building this road');
        const r = roadLeft(g, t, i); if (!r) return no('No way through for a road');
        const out = ready({}, { kind: 'road', laid: 0 }); if (!out.ok) return out;
        return { ...out, run: () => { out.run(); if (v) say(g, `${team.name} is building a road to ${v.name}`); } };
      }
      case 'take': {
        if (!(g.path[i] >= 0) || g.path[i] === t) return no('There is no rival road here');
        if (!mine) return no(`${g.teams[g.path[i]].name} has a road here. You can only take over roads in your own area`);
        if (jobAt(g, i)) return no('Your pops are already working here');
        return ready({}, { kind: 'take', need: WORK.road });
      }
      case 'remove': {
        if (!b || b.t !== t || !BUILD[b.type] || !BUILD[b.type].res) return no('Only your resource buildings can be removed');
        if (jobAt(g, i)) return no('Your pops are already working here');
        return g.phase === 'play' ? fine(() => { g.at[i] = null; }) : no('Building is locked until the match starts');
      }
    }
    return no('Unknown action');
  }
  const check = (g, p, c) => { const r = plan(g, p, c); return { ok: r.ok, why: r.why, cost: r.cost, poor: r.poor }; };
  function command(g, p, c) {
    const r = plan(g, p, c); if (!r.ok) return { ok: false, why: r.why };
    const t = g.teams[g.players[p].team]; for (const k in r.cost) t.res[k] -= r.cost[k];
    r.run(); return { ok: true };
  }

  function tick(g) { // one second
    if (g.phase === 'end') return;
    if (g.phase === 'plan') { g.left--; if (g.left <= 0 || g.players.every(p => p.ready)) { g.phase = 'count'; g.left = COUNT; } return; }
    if (g.phase === 'count') { if (--g.left <= 0) { g.phase = 'play'; g.left = 0; say(g, 'The match has begun'); } return; }
    g.sec++; trim(g); work(g);
    if (g.sec % YEAR === 0) {
      const y = year(g), e = g.events.find(e => e.year === y);
      g.at.forEach((b, i) => { if (b && b.wait) give(g, i); });
      for (const t of g.teams) t.prestige += prestigeRate(g, t.id);
      if (e) say(g, `${EVENTS[e.type].name}: ${EVENTS[e.type].text.toLowerCase()} for ${EVENTS[e.type].years} years`);
    }
    if (g.sec >= YEARS * YEAR) { g.phase = 'end'; return; }
    for (const p of shuffle(g, g.players)) if (p.bot && --p.think <= 0) { const lv = BOTS[levelOf(g, p.team)]; p.think = ri(g, lv.think[0], lv.think[1]); botThink(g, p, lv); }
  }

  // ---- computer players. They act through command() like everyone else.
  const levelOf = (g, t) => isHumanTeam(g, t) ? 'normal' : (g.levels && g.levels[t]) || g.level; // your own bots always play at normal
  function botThink(g, p, lv) {
    const t = p.team, T = g.teams[t], helper = isHumanTeam(g, t), y = year(g), made = g.at.filter(b => b && b.t === t && BUILD[b.type] && BUILD[b.type].res).length, all = shareOf(g, p), free = idleOf(g, p);
    if (free < 1 || (helper && T.orders === 'stop')) return;
    const act = c => command(g, p.id, c).ok, big = Math.min(free, Math.max(3, Math.ceil(all * lv.focus))), small = Math.min(free, 2);
    const lend = () => { const j = g.jobs.filter(j => j.t === t && (!helper || !g.players[j.by].bot || T.orders === 'free')).sort((a, b) => (g.players[a.by].bot - g.players[b.by].bot) || big1(b) - big1(a) || a.id - b.id)[0]; return !!j && act({ do: 'pops', job: j.id, n: onJob(j, p) + free }); }, big1 = j => j.kind !== 'build';
    if (helper && T.orders === 'help') { lend(); return; }
    const vs = villagesOf(g, t), count = {}; vs.forEach(v => count[v.id] = countIn(g, v.id));
    const land = shuffle(g, g.own.map((o, i) => o === t && !g.at[i] && !villageAt(g, i) && !jobAt(g, i) ? i : -1).filter(i => i >= 0));
    if (!helper && rnd(g) >= lv.noise) {
      const steal = land.find(i => g.path[i] >= 0 && g.path[i] !== t); if (steal !== undefined && rnd(g) < 0.2 && act({ do: 'take', tile: steal, pops: small })) return;
      const temples = templesOf(g, t).length, has = k => hasGod(g, t, k) || g.jobs.some(j => j.t === t && j.god === k);
      const temple = v => g.at.some(b => b && b.v === v && b.god) || g.jobs.some(j => j.v === v && j.kind === 'temple');
      const n = k => g.at.filter(b => b && b.t === t && b.type === k).length + g.jobs.filter(j => j.t === t && j.kind === 'ground' && j.type === k).length;
      const rank = { zeus: 9, dionysus: 8.5, hephaestus: 7.5, poseidon: 6, athena: 5, themis: 4.5, hermes: 4, artemis: 3.5, demeter: 3, aphrodite: 2.5, apollo: 3 + n('stoa') * 2, ares: 3 + n('agora') * 2 };
      const best = gods => gods.filter(k => !has(k)).sort((a, b) => rank[b] - rank[a])[0];
      const bare = g.at.map((b, i) => b && b.t === t && GROUNDS[b.type] && !b.god && !temple(b.v) ? [best(GROUNDS[b.type].gods), i] : null).filter(x => x && x[0]).sort((a, b) => rank[b[0]] - rank[a[0]])[0];
      if (bare && act({ do: 'temple', tile: bare[1], god: bare[0], pops: big })) return;
      // A ground for a new god in a village without one. Otherwise more grounds, best of all those that Apollo or Ares doubles.
      const needs = v => !temple(v.id) && count[v.id] <= CAP - 2 && !g.jobs.some(j => j.v === v.id && j.kind === 'ground') && !g.at.some(b => b && b.v === v.id && GROUNDS[b.type] && best(GROUNDS[b.type].gods));
      const waiting = vs.filter(needs), rich = !waiting.length || Object.keys(GODS).every(has) || T.res.wood + T.res.food + T.res.cotton >= 20;
      for (const v of [...waiting, ...(rich ? vs.filter(v => count[v.id] < CAP - (temple(v.id) ? 0 : 1)) : [])]) {
        const spots = land.filter(i => nearestVillage(g, t, i).id === v.id), spot = {};
        for (const k in GROUNDS) if (canPay(T, GROUNDS[k].cost)) spot[k] = spots.filter(i => !/must be/.test(plan(g, p.id, { do: 'ground', type: k, tile: i }).why || '')).sort((a, b) => (/plain|deep/.test(g.map[b]) - /plain|deep/.test(g.map[a])))[0];
        const open = Object.keys(spot).filter(k => spot[k] !== undefined), god = needs(v) && best(Object.keys(GODS).filter(k => open.includes(GODS[k].ground)));
        const works = k => GROUNDS[k].gods.some(has), worth = k => !works(k) ? 0 : (k === 'stoa' && has('apollo')) || (k === 'agora' && has('ares')) ? 2 : k === 'stoa' || k === 'agora' ? 1.5 : 1, type = god ? GODS[god].ground : rich && open.filter(works).sort((a, b) => worth(b) - worth(a))[0];
        if (type && act({ do: 'ground', type, tile: spot[type], pops: big })) return;
      }
      // Race for the free village that is quickest to reach.
      if (y < 145 && made >= 3 && g.jobs.filter(j => j.t === t && j.kind === 'road').length < 1) {
        const near = g.villages.filter(v => v.t === FREE).map(v => [v, Math.min(...vs.map(o => dist(o.tile, v.tile)))]).sort((a, b) => a[1] - b[1]).slice(0, 4);
        const goals = near.map(([v]) => { const r = routeTo(g, t, v.tile); if (!r) return null; const mine = r.length * WORK.road / big, lost = g.jobs.some(j => j.kind === 'road' && j.tile === v.tile && j.t !== t && (secondsLeft(g, j) || 1e9) < mine * 0.8); return lost ? null : [r.length, v.tile]; }).filter(Boolean).sort((a, b) => a[0] - b[0]);
        if (goals.length && act({ do: 'road', tile: goals[0][1], pops: big })) return;
      }
      if (T.res.gold >= BUILD.influencer.cost.gold && land.some(i => g.map[i] === 'plain')) {
        const reach = influenceRange(g, t), s = land.filter(i => g.map[i] === 'plain' && count[nearestVillage(g, t, i).id] < CAP - (groundIn(g, nearestVillage(g, t, i).id) ? 1 : 2)).map(i => [i, disc(i, reach).reduce((n, j) => n + (g.own[j] < 0 ? (g.map[j] === 'plain' || g.map[j] === 'deep' ? 0.5 : 1) : 0), 0)]).sort((a, b) => b[1] - a[1])[0];
        if (s && s[1] >= 3 && land.length < 14 + vs.length * 3 && act({ do: 'build', type: 'influencer', tile: s[0], pops: small })) return;
      }
    }
    const want = { wood: 1.1, food: hasGod(g, t, 'dionysus') ? 3 : 0.9, cotton: 1, gold: 0.9 }, opts = [];
    for (const k in BUILD) {
      const d = BUILD[k]; if (!d.res || y > 146) continue;
      const have = T.res[d.res];
      const i = land.find(j => { if (!d.on.includes(g.map[j]) || g.used[j]) return false; const id = nearestVillage(g, t, j).id; if (k === 'farm' && land.filter(i => g.map[i] === 'plain' && nearestVillage(g, t, i).id === id).length < 4) return false; return count[id] < CAP - (groundIn(g, id) ? 3 : 5); });
      if (i !== undefined) opts.push([want[d.res] * yieldOf(g, t, k) / (have + g.jobs.filter(j => j.t === t && j.type && BUILD[j.type] && BUILD[j.type].res === d.res).length + 0.5) * (0.9 + rnd(g) * 0.2), k, i]);
    }
    opts.sort((a, b) => b[0] - a[0]);
    if (opts.length && act({ do: 'build', type: opts[0][1], tile: opts[0][2], pops: small })) return;
    lend();
  }

  const ranking = g => g.teams.map(t => ({ ...t, rate: prestigeRate(g, t.id), villages: villagesOf(g, t.id).length })).sort((a, b) => b.prestige - a.prestige || b.rate - a.rate || b.villages - a.villages);

  // What one team may know. Step 2 sends this, never the raw game: rivals' stores and coming events stay hidden.
  function view(g, t, id) { // id: the player who is looking. Without it, the pops of the whole team
    const me = g.players[id];
    return {
      phase: g.phase, left: g.left, sec: g.sec, year: year(g), map: g.map, own: g.own, at: g.at, path: g.path, team: t, mapId: g.mapId,
      villages: g.villages.map(v => ({ ...v, count: countIn(g, v.id), god: (g.at.find(b => b && b.v === v.id && b.god) || {}).god || null })),
      jobs: g.jobs.map(j => ({ ...j, mine: me ? onJob(j, me) : j.pops, left: secondsLeft(g, j), tiles: j.kind === 'road' ? (roadLeft(g, j.t, j.tile) || []).length : 0 })), pops: me ? shareOf(g, me) : popsOf(), idle: me ? idleOf(g, me) : idle(g, t), rest: me ? idle(g, t) - idleOf(g, me) : 0,
      res: { ...g.teams[t].res }, orders: g.teams[t].orders, used: g.used, events: active(g).map(k => ({ ...EVENTS[k], type: k })),
      players: g.players.map(p => ({ id: p.id, team: p.team, name: p.name, bot: p.bot, ready: p.ready, pops: shareOf(g, p) })),
      teams: ranking(g).map(o => ({ id: o.id, name: o.name, prestige: o.prestige, rate: o.rate, villages: o.villages })),
      feed: g.feed.filter(f => f.team === null || f.team === t),
    };
  }

  // The match as one team may know it: no other team's items, orders or messages, no coming events, no dice.
  function redact(g, t) {
    return { ...g, rng: 0, level: 'normal', levels: null, events: g.events.filter(e => e.year <= year(g)), feed: g.feed.filter(f => f.team === null || f.team === t), players: g.players.map(p => ({ ...p, think: 0 })),
      teams: g.teams.map(o => o.id === t ? o : { ...o, orders: 'free', res: { wood: 0, food: hasGod(g, o.id, 'dionysus') ? o.res.food - o.res.food % 8 : 0, cotton: 0, gold: 0 } }) };
  }

  const api = { QUICK, redact, RES, YEAR, YEARS, CAP, W, H, N, MAPS, TERRAIN, BUILD, GROUNDS, GODS, EVENTS, BOTS, NEAR, VILLAGE_GAP, VILLAGE_RANGE, INFLUENCER_RANGE, BUILDING_RANGE, FREE, WORK, POPS, popsOf, shareOf, idleOf, idle, jobAt, groundIn, templeIn, roadLeft, secondsLeft, disc, dist, createGame, command, check, tick, view, ranking, yieldOf, speedOf, active, prestigeFor, groundsOf, prestigeRate, foodPrestige, templesOf, villagesOf, nearestVillage, countIn, routeTo, isJoined, influenceRange, hasGod };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Game = api;
})(typeof self !== 'undefined' ? self : this);
