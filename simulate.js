// Bot-only matches for balance: node simulate.js [matches] [easy|normal|hard|mixed] [great|close|isles]
const G = require('./engine.js'), M = +process.argv[2] || 60, level = process.argv[3] || 'normal';
const map = process.argv[4] || 'great', size = +process.env.SIZE || 3; if (process.argv[5]) for (const [k, o] of Object.entries(JSON.parse(process.argv[5]))) Object.assign(k === 'WORK' || k === 'POPS' ? G[k] : G.BOTS[k], o);
const med = a => { a.sort((x, y) => x - y); return a.length ? [.1, .5, .9].map(q => +a[a.length * q | 0].toFixed(1)).join('/') : '-'; };
const first = [], pres = [], vill = [], gap = [], gods = {}, seat = [0, 0, 0], lv = {}, blds = [], stock = []; let late = 0; const byYear = {};
for (let m = 0; m < M; m++) {
  const levels = level === 'mixed' ? [0, 1, 2].map(i => ['easy', 'normal', 'hard'][(i + m) % 3]) : null;
  const g = G.createGame({ seed: m * 7919 + 1, allBots: true, level, levels, map, size });
  while (g.phase !== 'end') { G.tick(g); if (g.sec % 150 === 0) { const y = g.sec / 6, q = byYear[y] ||= [0, 0, 0, 0, 0, 0]; g.teams.forEach(t => { q[0]++; q[5] += G.groundsOf(g, t.id).length; q[1] += G.villagesOf(g, t.id).length; q[2] += G.templesOf(g, t.id).length; q[3] += t.res.wood + t.res.food + t.res.cotton + t.res.gold; q[4] += t.prestige; }); } }
  const r = G.ranking(g); seat[r[0].id]++; gap.push(r[0].prestige - r[1].prestige);
  r.forEach((t, k) => { pres.push(t.prestige); vill.push(t.villages); if (t.firstTemple === null || t.firstTemple >= 100) late++; first.push(t.firstTemple ?? 150); stock.push(t.res.wood + t.res.food + t.res.cotton + t.res.gold); G.templesOf(g, t.id).forEach(b => gods[b.god] = (gods[b.god] || 0) + 1 / M / 3); G.villagesOf(g, t.id).forEach(v => blds.push(G.countIn(g, v.id))); if (levels) { const q = lv[levels[t.id]] ||= [0, 0, 0]; q[0]++; q[1] += t.prestige; q[2] += k === 0; } });
}
console.log(`${map}, ${level}: ${M} matches | first temple year ${med(first)}, none by year 100: ${late}/${M * 3} | prestige ${med(pres)} | win margin ${med(gap)} | villages ${med(vill)} | buildings per village ${med(blds)} max ${Math.max(...blds)} | unspent ${med(stock)}`);
console.log('  wins top/left/right', seat.join(' '), '| temples per team', Object.entries(gods).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
console.log('  ' + Object.entries(byYear).map(([y, q]) => `y${y}: ${(q[1] / q[0]).toFixed(1)} villages, ${(q[2] / q[0]).toFixed(1)} temples, ${(q[5] / q[0]).toFixed(1)} grounds, stock ${(q[3] / q[0]).toFixed(0)}, prestige ${(q[4] / q[0]).toFixed(0)}`).join('\n  '));
if (level === 'mixed') console.log('  ' + Object.entries(lv).map(([k, q]) => `${k}: avg ${(q[1] / q[0]).toFixed(0)}, wins ${(100 * q[2] / q[0]).toFixed(0)}%`).join(' | '));
