// Draws the game and turns clicks into commands. It reads view() and check() only, as an online player would.
{
  const G = window.Game, A = window.Art, $ = id => document.getElementById(id);
  let ME = 0, PL = 0, net = null; // your team, your seat, and the link to the server in an online match
  const COLOR = ['blue', 'red', 'yellow'], SAVE = 'autokratoria-match', TEAM = ['#37c0ff', '#f0553d', '#ffc52e', '#fff3d6'], W = G.W, H = G.H;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = n => Math.floor(n).toLocaleString('en-US'), secs = n => n === null ? 'waiting for pops' : n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} left` : `${n} s left`, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  let g = null, v = null, sel = null, still = false, acc = 0, last = 0, ended = false, saveAt = 0, px = 64, landKey = '', lastFeed = 0;

  // A panel waits with redrawing while one of its buttons is being pressed, so the click is never lost.
  let press = null; addEventListener('pointerdown', e => { press = e.target.closest?.('button') || null; }, true);
  for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { if (press) setTimeout(() => { press = null; draw(); }, 0); }, true);
  const pressing = e => !!press && press.isConnected && e.contains(press);
  const put = (id, html) => { const e = $(id); if (e._h === html || pressing(e)) return; const k = document.activeElement?.id; e.innerHTML = e._h = html; if (k && !document.activeElement?.id) $(k)?.focus(); };
  const txt = (id, s) => { const e = $(id); if (e && e.textContent !== s) e.textContent = s; };
  let tt; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); };
  const cost = c => `<span class="c">${Object.keys(c).map(r => `<span class="${v.res[r] < c[r] ? 'short' : ''}">${A.icon[r]}${c[r]} ${r}</span>`).join('')}</span>`;
  // Online, the server decides. Your own screen shows the move at once, and the server's answer follows.
  const act = c => { if (net && !net.up()) return { ok: false, why: 'No connection. Trying to get back' }; const r = G.command(g, PL, c); if (r.ok && net) net.cmd(c); return r; };
  const send = c => { const r = act(c); if (!r.ok) toast(r.why); draw(); return r.ok; };
  const store = f => { try { return f(localStorage); } catch { return null; } };
  const water = i => G.TERRAIN[v.map[i]].water, name = t => t === G.FREE ? 'A free village' : v.teams.find(o => o.id === t).name;
  const twice = k => k === 'stoa' && G.hasGod(g, ME, 'apollo') || k === 'agora' && G.hasGod(g, ME, 'ares') ? 1 : 0; // Apollo and Ares
  const jobName = j => j.kind === 'road' ? (v.villages.some(o => o.tile === j.tile) ? 'Road to ' + v.villages.find(o => o.tile === j.tile).name : 'Road') : j.kind === 'flag' ? 'Flag over ' + v.villages.find(o => o.tile === j.tile).name : j.kind === 'take' ? 'Taking over a road' : j.kind === 'temple' ? 'Temple of ' + G.GODS[j.god].name : (G.BUILD[j.type] || G.GROUNDS[j.type]).name;
  const part = j => j.kind === 'road' ? (j.laid + j.done / G.WORK.road) / Math.max(1, j.laid + j.tiles) : Math.min(1, j.done / j.need);

  // ---- playing without a mouse: tap a tile, choose how many pops, tap what to build. Every step also has a key.
  const touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches; // phones and tablets start with it on
  let easy = store(s => s.getItem('autokratoria-nomouse')), crew = 3; easy = easy === null ? touch : easy === '1';
  const tick = () => `<label class="tick"><input type="checkbox" id="nomouse" data-nomouse ${easy ? 'checked' : ''}><span><b>I don't have a mouse</b><small>Tap or use keys. No dragging and no right click.</small></span></label>`;
  const setEasy = on => { easy = on; store(s => s.setItem('autokratoria-nomouse', on ? '1' : '0')); document.querySelectorAll('[data-nomouse]').forEach(b => b.checked = on); $('game').classList.toggle('easy', on); $('game').classList.toggle('keys', on && !touch); if (g) { held = camp = null; draw(); } };
  const sending = () => Math.max(1, Math.min(crew, v.idle || 1));

  // On an empty tile you choose from two lists: buildings, or temples. A temple needs a ground of its kind somewhere in the team.
  let tab = 'build';
  const godsNow = () => Object.keys(G.GODS).filter(k => v.at.some(b => b && b.t === ME && b.type === G.GODS[k].ground));
  const tabs = p => `<div class="seg" role="group" aria-label="What to build">${[['build', 'Buildings'], ['temple', 'Temples']].map(([k, n]) => `<button id="${p}${k}" data-tab="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>`;
  const noTemple = i => { const h = G.nearestVillage(g, ME, i); return G.TERRAIN[v.map[i]].water ? 'Temples can only be built on land. Choose a land tile in your area.' : G.templeIn(g, h.id) ? `${esc(h.name)} already has its 1 temple. Choose a tile that belongs to another village.` : !godsNow().length ? 'Build a worshipping ground first. It is in the Buildings list, and you can build it without its items.' : !left(godsNow()).length ? 'Your team already has every temple its grounds allow. Another kind of ground opens 2 more.' : ''; };
  const kindWorks = k => v.at.some(b => b && b.t === ME && b.type === k && b.fed), paid = c => Object.keys(c).map(r => `${c[r]} ${r}`).join(' and ');
  const left = l => l.filter(k => !G.hasGod(g, ME, k) && !v.jobs.some(j => j.t === ME && j.god === k));

  let held = null, camp = null, folk = []; // the pop on the pointer, pops waiting on a tile for a choice, and every pop you can grab on the map

  // ---- map
  function drawBoard() {
    const sig = JSON.stringify([v.at, v.own, v.path, v.also, v.villages.map(o => [o.count, o.god]), sel, px, v.idle, v.rest, held && [held.job, held.k], camp, v.jobs.map(j => [j.id, j.pops, j.mine, Math.floor(part(j) * 24)])]);
    const b = $('board'); if (b._s === sig) return; b._s = sig;
    b.innerHTML = scene();
  }
  // Everything that stands on the land, for the match in v and g.
  function scene() {
    const lines = TEAM.map((c, t) => { const d = A.border(i => v.own[i] === t, W, H); return d ? `<path d="${d}" fill="${c}" fill-opacity="${t === G.FREE ? .1 : .13}"/><path d="${d}" fill="none" stroke="#12303f" stroke-opacity=".4" stroke-width="9"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${t === G.FREE ? 4 : 5.5}" ${t === G.FREE ? 'stroke-dasharray="20 13"' : ''}/>` : ''; }).join('');
    let paths = '', top = '', late = '', lots = ''; const things = [], at = (y, html) => things.push([y, html]), big = 100 / px;
    const use = (id, x, y, t) => `<use href="#${id}" x="${x}" y="${y}"${t === undefined ? '' : ` style="--t:${TEAM[t]}"`}/>`;
    for (let i = 0; i < G.N; i++) {
      const x = i % W * 100, y = Math.floor(i / W) * 100, q = v.at[i];
      if (!q) G.roadsOn(v, i).forEach((p, nth) => { // where roads cross, each team has its own dots

        const wet = water(i), joins = j => G.hasRoad(v, p, j) || (v.at[j] && v.at[j].t === p) || v.villages.some(o => o.tile === j && o.t === p);
        // Roads wander: each tile has its own middle point, and neighbours agree on where they meet.
        const wob = (n, a) => (Math.sin(n * 12.9898 + a * 78.233) * 43758.5453 % 1) * (wet ? 4 : 13), mx = x + 50 + wob(i, 1), my = y + 50 + wob(i, 2); let d = `M${mx.toFixed(1)} ${my.toFixed(1)}h.1`;
        const to = (ok, j, ex, ey, side) => { if (!ok || !joins(j)) return; const w = wob(Math.min(i, j), side), tx = x + ex + (side === 3 ? 0 : w), ty = y + ey + (side === 3 ? w : 0), home = !G.hasRoad(v, p, j); d += `M${mx.toFixed(1)} ${my.toFixed(1)}Q${(side === 3 ? (mx + tx) / 2 : tx).toFixed(1)} ${(side === 3 ? ty : (my + ty) / 2).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`; if (home) d += `L${x + 50 + (ex - 50) * 1.5} ${y + 50 + (ey - 50) * 1.5}`; };
        to(x, i - 1, 0, 50, 3); to(x / 100 < W - 1, i + 1, 100, 50, 3); to(y, i - W, 50, 0, 4); to(y / 100 < H - 1, i + W, 50, 100, 4);
        const dots = `<path d="${d}" stroke="${TEAM[p]}" stroke-width="${nth ? 7 : 5}" stroke-dasharray=".1 15" stroke-dashoffset="${nth * 7}"/>`; if (nth) { late += dots; return; }
        paths += `<path d="${d}" stroke="${wet ? A.INK : '#4b5a35'}" stroke-width="${wet ? 34 : 21}"/>`; top += `<path d="${d}" stroke="${wet ? '#a9613a' : '#ecd3a0'}" stroke-width="${wet ? 25 : 15}"/>${wet ? `<path d="${d}" stroke="#6f3529" stroke-width="25" stroke-dasharray="3 14" stroke-linecap="butt"/>` : ''}${dots}`;
      });
      if (q) {
        if (v.map[i] !== 'plain') lots += water(i) ? `<ellipse cx="${x + 50}" cy="${y + 62}" rx="50" ry="36" fill="#5cc4f4" opacity=".55"/>` : `<path transform="translate(${x} ${y})" d="M6 30Q18 2 50 6Q88 0 96 32Q104 66 88 92Q50 106 12 94Q-4 62 6 30" fill="#74c56d"/>`;
        if (q.god) at(y + 60, `<g transform="translate(${x - 28} ${y - 62}) scale(.78)"><use href="#t-${q.god}"/></g>`); else at(y, use(`b-${q.type}-art`, x, y, q.t));
        if (g && q.t === ME && G.GROUNDS[q.type] && !(q.fed && G.GROUNDS[q.type].gods.some(k => G.hasGod(g, ME, k)))) at(y + 90, use('a-warn', x + 84, y + 84));
      }
    }
    let flags = ''; folk = []; const pop = (x, y, t, src) => { if (g && src) folk.push({ x, y: y - 4, ...src }); return `<use href="#a-pawn" transform="translate(${x} ${y}) scale(1.3)" style="--t:${g && t === ME && !src ? `color-mix(in srgb,${TEAM[t]} 45%,#fff)` : TEAM[t]}"/>`; }; // your teammates' pops are paler, and only yours can be grabbed
    if (g) { // idle pops stand in front of your villages, and pops waiting for a choice stand on their tile
      const mine = v.villages.filter(o => o.t === ME), wait = camp ? camp.n : 0;
      for (let k = 0; k < v.idle - wait + v.rest; k++) { if (held && held.k === k) continue; const own = k < v.idle - wait; const o = mine[k % mine.length], s = Math.floor(k / mine.length); at(1e6, pop(o.tile % W * 100 + (Math.floor(s / 4) % 2 ? 20 : 5) + (s % 4) * 31, Math.floor(o.tile / W) * 100 + 110 + Math.floor(s / 4) * 30, ME, own && { k })); }
      for (let n = 0; n < Math.min(6, wait); n++) at(1e6, pop(camp.tile % W * 100 + 18 + (n % 3) * 32, Math.floor(camp.tile / W) * 100 + 60 + Math.floor(n / 3) * 28, ME, { camp: true }));
    }
    v.jobs.forEach(j => {
      const crew = (x, y) => Array.from({ length: Math.min(8, j.pops - (held && held.job === j.id ? 1 : 0)) }, (_, n) => pop(x + 18 + (n % 4) * 25, y + 72 + Math.floor(n / 4) * 26, j.t, g && j.t === ME && n < j.mine - (held && held.job === j.id ? 1 : 0) && { job: j.id })).join('');
      if (j.kind === 'road') {
        const w = G.roadLeft(g, j.t, j.tile) || []; if (!w.length) return; const mid = i => `${i % W * 100 + 50} ${Math.floor(i / W) * 100 + 50}`, d = 'M' + w.concat(v.villages.some(o => o.tile === j.tile) ? j.tile : []).map(mid).join('L');
        top += `<path d="${d}" stroke="${A.INK}" stroke-width="15" stroke-dasharray=".1 27"/><path d="${d}" stroke="${TEAM[j.t]}" stroke-width="9" stroke-dasharray=".1 27"/>`; at(1e6, crew(w[0] % W * 100, Math.floor(w[0] / W) * 100)); return;
      }
      const x = j.tile % W * 100, y = Math.floor(j.tile / W) * 100;
      if (j.kind === 'flag') { // each team has its own pole beside the village, and its flag climbs as the pops work
        const n = v.jobs.filter(o => o.kind === 'flag' && o.tile === j.tile && o.t < j.t).length, side = [1, -1, 1][n], px0 = x + [116, -16, 176][n], up = y + 66 - 124 * part(j);
        flags += `<path d="M${px0} ${y + 104}V${y - 66}" stroke="${A.INK}" stroke-width="13" stroke-linecap="round"/><path d="M${px0} ${y + 102}V${y - 64}" stroke="#ecd3a0" stroke-width="5" stroke-linecap="round"/><path d="M${px0} ${up}h${58 * side}l${-15 * side} 19l${15 * side} 19h${-58 * side}z" fill="${TEAM[j.t]}" stroke="${A.INK}" stroke-width="6" stroke-linejoin="round"/>`; at(1e6, crew(x + [96, -110, 156][n], y + 44)); return;
      }
      if (j.kind !== 'take') { if (v.map[j.tile] !== 'plain' && !water(j.tile)) lots += `<path transform="translate(${x} ${y})" d="M6 30Q18 2 50 6Q88 0 96 32Q104 66 88 92Q50 106 12 94Q-4 62 6 30" fill="#74c56d"/>`; at(y, use('a-site', x, y)); }
      at(1e6, `${crew(x, y)}<path d="M${x + 6} ${y + 2}h88v17h-88z" fill="#f6ecd8" stroke="${A.INK}" stroke-width="5" stroke-linejoin="round"/><path d="M${x + 9} ${y + 5}h${82 * part(j)}v11h-${82 * part(j)}z" fill="${TEAM[j.t]}"/>`);
    });
    let tags = '';
    v.villages.forEach(o => {
      const x = o.tile % W * 100, y = Math.floor(o.tile / W) * 100, count = o.t === G.FREE ? '' : ` ${o.count}/${G.CAP}`, w = (o.name + count).length * 12.5 + 50;
      at(y + 1, use('a-village', x - 6, y - 4, o.t));
      // The name goes above its village, or below it when a temple stands behind it.
      const size = Math.max(1, .6 * big), behind = [W - 1, W, W + 1, 2 * W].some(n => v.at[o.tile - n]?.god);
      tags += `<g transform="translate(${x + 50} ${behind ? y + 158 + 20 * size : y - 22}) scale(${size})"><path d="M${-w / 2} -20H${w / 2}L${w / 2 + 11} -2L${w / 2} 16H${-w / 2}z" fill="#f6ecd8" stroke="${A.INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M${-w / 2 + 2} -18h20v32l-10-8l-10 8z" fill="${TEAM[o.t]}" stroke="${A.INK}" stroke-width="2.500"/><text class="tag" x="13" y="6" fill="${A.INK}">${esc(o.name)}<tspan fill="#8a4f63">${count}</tspan></text></g>`;
    });
    const hex = 'M26 0H74L100 26V74L74 100H26L0 74V26z', pos = i => `translate(${i % W * 100} ${Math.floor(i / W) * 100})`;
    const s = sel === null ? '' : `<g transform="${pos(sel)}"><path d="${hex}" fill="#fff" fill-opacity=".1" stroke="${A.INK}" stroke-width="13"/><path d="${hex}" fill="none" stroke="#fff8e6" stroke-width="7"/></g>`;
    const reach = g && sel !== null && v.at[sel]?.type === 'influencer' && v.at[sel].t === ME ? G.disc(sel, G.influenceRange(g, ME)).map(j => `<path d="M${j % W * 100} ${Math.floor(j / W) * 100}h100v100h-100z"/>`).join('') : '';
    things.sort((a, b) => a[0] - b[0]);
    return `${lots}<g fill="none" stroke-linecap="round">${paths}${top}${late}</g>${lines}<g fill="#fff" opacity=".28">${reach}</g>${things.map(o => o[1]).join('')}${s}${tags}${flags}`;
  }
  // The part of the map that the panels leave free.
  const free = () => { const s = $('scroll'), a = document.querySelector('aside'), shut = $('game').classList.contains('shut'), wide = innerWidth > 860; return { x: (s.clientWidth - (wide && !shut ? a.offsetWidth + 16 : 0)) / 2, y: (s.clientHeight - (!wide && !shut ? a.offsetHeight : 0)) / 2 + (wide ? 0 : 50) }; };
  function setZoom(n, at) {
    const s = $('scroll'), m = $('map'), f = free(), cx = at !== undefined ? (at % W + .5) / W : (s.scrollLeft + f.x - m.offsetLeft) / (px * W), cy = at !== undefined ? (Math.floor(at / W) + .5) / H : (s.scrollTop + f.y - m.offsetTop) / (px * H);
    px = Math.max(20, Math.min(110, n)); m.style.width = px * W + 'px';
    if (g) drawBoard(); s.scrollLeft = m.offsetLeft + cx * px * W - f.x; s.scrollTop = m.offsetTop + cy * px * H - f.y;
  }
  const goTo = i => setZoom(px, i), home = () => v.villages.find(o => o.t === ME).tile;

  // ---- the temple guide: which ground each god needs, and what the temple does
  const bold = c => Object.keys(c).map(r => `<span>${A.icon[r]}${c[r]} ${r}</span>`).join('');
  function drawGuide() {
    if (!$('guide').open) return;
    const live = g && v, room = live && v.villages.some(o => o.t === ME && !G.templeIn(g, o.id)), art = (id, box = '-8 -14 120 120') => `<svg viewBox="${box}" aria-hidden="true"><use href="#${id}" style="--t:${TEAM[ME]}"/></svg>`;
    const spot = k => room && v.at.some(b => b && b.t === ME && b.type === k);
    const state = (k, t) => !live ? '' : G.hasGod(g, ME, k) ? '<em class="have">Your team has it</em>' : v.jobs.some(j => j.t === ME && j.god === k) ? '<em class="now">Being built</em>' : spot(t) ? '<em class="now">You can build it now</em>' : '';
    const items = G.RES.map(res => `<li>${A.icon[res]}<b>${res[0].toUpperCase() + res.slice(1)}</b><div>${Object.entries(G.BUILD).filter(([, b]) => b.res === res).map(([k, b]) => `<span>${art(`b-${k}-art`)}${b.name}<small>on ${b.on.map(t => G.TERRAIN[t].name.toLowerCase()).join(' or ')}</small></span>`).join('')}</div></li>`).join('');
    put('gbody', `<ol class="how"><li>${art('b-stoa-art')}<b>1. Build a ground</b>A worshipping ground is free to build, even without its items.</li><li>${art('t-zeus', '-8 -22 220 220')}<b>2. Build a temple</b>Any empty land tile in your area, open Temples, choose a god.</li><li>${art('a-village', '-16 -16 136 136')}<b>3. Unite</b>Bring a road to a free village and raise your flag there.</li><li>${A.icon.flame}<b>4. Earn prestige</b>Give your grounds their items. Each then makes 1 a year.</li></ol>
      <p class="tip"><b>Racing for a village:</b> pops raise the flag, and more pops raise it faster. Take them off and it stops. Several teams can raise a flag at the same village, and the first full flag wins it. Roads can cross rival roads, so nobody can block the way.</p>
      <p class="tip">A ground works once it has its items and your team has a temple of its kind. One temple is enough for all your grounds of that kind. Until one of them works, that temple gives no prestige, but you can still unite. Each village can hold 1 temple, and your team can build each god only once.</p>
      ${Object.entries(G.GROUNDS).map(([t, d]) => `<section><div class="need">${art(`b-${t}-art`)}<h3>${d.name}</h3><p>Build on ${d.where}</p><p class="c">Works with ${bold(d.cost)}</p></div><div class="pair">${d.gods.map(k => { const o = G.GODS[k]; return `<article style="--g:${A.COL[k]}">${art('t-' + k, '-8 -22 220 220')}<div><h3>${o.name}</h3>${state(k, t)}<p>${o.power}.</p>${o.note ? `<p class="dim">${o.note}</p>` : ''}</div></article>`; }).join('')}</div></section>`).join('')}
      <h2 class="mid">Where items come from</h2><p>Each resource building gives its item once. Every building also adds the free land 1 tile around it.</p><ul class="items">${items}</ul>`);
  }

  // ---- the panel for one tile
  const face = k => `<svg class="face" viewBox="-10 -32 220 220" aria-hidden="true"><use href="#t-${k}"/></svg>`;
  function option(id, label, gain, c, need, note, main) {
    const r = G.check(g, PL, c), n = easy ? sending() : Math.max(1, Math.min(3, v.idle || v.pops)); if (easy) c = { ...c, pops: Math.min(n, v.idle) };
    return `<button id="${id}" class="act ${r.ok && main !== false ? 'go' : ''}" data-cmd='${JSON.stringify(c)}' aria-disabled="${!r.ok}"><b>${label}</b><small>${gain}</small>${r.cost && Object.keys(r.cost).length ? cost(r.cost) : ''}<small class="c">${!need ? '' : v.idle ? `${Math.ceil(need / n / G.speedOf(g, ME))} s with ${many(n, 'pop')}` : 'No idle pops now. It waits until you give it some'}${note ? `${need ? '. ' : ''}${note}` : ''}${r.later ? `. You can build it now, and it will work once you give it ${paid(r.later)}` : ''}</small>${r.ok ? '' : `<span class="why">${esc(r.why)}</span>`}</button>`;
  }
  const stepper = (j, k) => `<div class="step"><button id="${k}m${j.id}" data-pops="${j.id}" data-d="-1" aria-label="One pop less" ${j.mine ? '' : 'disabled'}>−</button><b>${many(j.pops, 'pop')}${j.mine < j.pops ? `, ${j.mine} yours` : ''}</b><button id="${k}n${j.id}" data-pops="${j.id}" data-d="1" aria-label="One pop more" ${v.idle ? '' : 'disabled'}>+</button><button id="${k}a${j.id}" data-pops="${j.id}" data-d="99" ${v.idle ? '' : 'disabled'}>All idle</button>${j.by === PL || g.players[j.by].bot ? `<button id="${k}x${j.id}" class="quiet" data-cmd='{"do":"cancel","tile":${j.tile},"kind":"${j.kind}"}'>Cancel</button>` : ''}</div>`;
  const meter = (j, k) => `<div class="jobbar"><i id="${k}b${j.id}" style="background:${TEAM[j.t]}"></i></div>`;
  const live = k => v.jobs.forEach(j => { const e = $(k + 'b' + j.id); if (e) e.style.width = 100 * part(j) + '%'; txt(k + 't' + j.id, secs(j.left)); });
  function drawSel() {
    if (sel === null) {
      const swap = `<button id="swap" class="quiet" data-swap="1">${easy ? 'I have a mouse' : "I don't have a mouse"}</button>`, keys = !easy || touch ? '' : `<dl class="keylist">${[['Arrows or WASD', 'move'], ['1 to 9, and 0', 'choose from the list'], ['T', 'buildings or temples'], ['+ and −', 'more or fewer pops'], ['P', 'ping'], ['H', 'home'], ['Z and X', 'zoom'], ['G', 'temple guide'], ['R', 'ready'], ['Esc', 'back to this list']].map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl>`;
      if (v.phase === 'plan') return put('sel', `<h2>${v.players.filter(p => p.team === ME).length > 1 ? 'Plan together' : 'Make your plan'}</h2><p>Your land is outlined in <b>${COLOR[ME]}</b>. Villages with a dashed border are free. Which one will you race to first?</p><p class="dim">${easy ? 'Tap a place to see what it is. Its Ping button shows it to your team.' : 'Scroll or drag to look around the map. Right-click a place to show it to your team.'}</p>${keys}${swap}`);
      return put('sel', easy ? `<h2>Your team</h2><p>Tap a tile in your area to build there, or a free village to reach it by road and raise your flag.</p><p class="dim">Choose how many pops to send, then tap what they should do.</p>${keys}${swap}` : `<h2>Your team</h2><p>Drag a pop onto a tile in your area to build there, or onto a free village to reach it by road and raise your flag.</p><p class="dim">Grab one on the map or from the idle pops ribbon. Drop more pops on a job to finish it faster, or click a tile to see all its options. Right-click to ping your team.</p>${swap}`);
    }
    const i = sel, m = v.map[i], q = v.at[i], o = v.villages.find(o => o.tile === i), own = v.own[i], rival = G.rivalRoads(v, ME, i), mine = own === ME, T = G.TERRAIN[m];
    let h = '';
    const where = own < 0 ? 'Nobody controls this area yet.' : mine ? `Your area, part of ${esc(G.nearestVillage(g, ME, i).name)}.` : `${esc(name(own))} controls this area.`;
    const job = v.jobs.find(j => j.tile === i && j.kind !== 'road');
    if (o && o.t === G.FREE) {
      const c = { do: 'road', tile: i }, r = G.roadLeft(g, ME, i), races = v.jobs.filter(j => (j.kind === 'road' || j.kind === 'flag') && j.tile === i), my = races.find(j => j.t === ME), here = G.isJoined(g, ME, i);
      h = `<h2>${esc(o.name)}</h2><p>A free village. The first team to raise its flag here unites with it and gets its land.</p>`;
      races.forEach(j => { h += `<div class="race"><b>${j.t === ME ? 'Your' : esc(name(j.t)) + "'s"} ${j.kind}</b><span id="st${j.id}"></span>${meter(j, 's')}</div>`; if (j === my) h += stepper(j, 's'); });
      if (!my && here) h += option('b-flag', 'Raise your flag', '', { do: 'flag', tile: i }, G.WORK.flag, 'More pops raise it faster');
      else if (!my) h += option('b-road', 'Build a road here', r ? many(r.length, 'tile') : '', c, r ? r.length * G.WORK.road : 0, 'It takes the shortest way');
      if (!here && !G.templesOf(g, ME).length) h += '<p class="dim">You also need a temple before you can raise a flag. You can build the road first.</p>';
    } else if (o) {
      h = `<h2>${esc(o.name)}</h2><p>${o.t === ME ? 'Your village' : 'United with ' + esc(name(o.t))}. <b>${o.count}/${G.CAP}</b> buildings.</p><p>${o.god ? `It has a temple to ${G.GODS[o.god].name}.` : 'It has no temple yet.'} A village can have 1 temple.</p>`;
    } else if (job) {
      h = `<h2>${esc(jobName(job))}</h2><p>${job.t === ME ? (v.players.filter(p => p.team === ME).length > 1 ? 'Your team is' : 'Your pops are') + ' building this.' : esc(name(job.t)) + ' is building this.'} <b id="st${job.id}"></b></p>${meter(job, 's')}`; if (job.t === ME) h += stepper(job, 's');
    } else if (q && q.god) {
      const k = G.GODS[q.god], ground = G.GROUNDS[k.ground]; h = `<h2>Temple of ${k.name}</h2>${face(q.god)}<p>${k.power}.</p>${k.note ? `<p class="dim">${k.note}</p>` : ''}${q.t === ME && !kindWorks(k.ground) ? `<p><b>It gives no prestige yet.</b> Give a ${ground.name.toLowerCase()} its ${paid(ground.cost)}.</p>` : ''}<p>${where}</p>`;
    } else if (q && G.GROUNDS[q.type]) {
      const d = G.GROUNDS[q.type], has = d.gods.some(k => G.hasGod(g, ME, k)), names = d.gods.map(k => G.GODS[k].name).join(' or ');
      h = `<h2>${d.name}</h2><p>${q.t !== ME ? where : q.fed && has ? `It works, and gives ${1 + twice(q.type)} prestige a year.` : `It gives no prestige yet. It needs ${[q.fed ? '' : `its ${paid(d.cost)}`, has ? '' : `a temple to ${names}`].filter(Boolean).join(', and ')}.`}</p>`;
      if (q.t === ME && !q.fed) h += option('b-supply', 'Give it its items', has ? `+${1 + twice(q.type)} prestige a year` : '', { do: 'supply', tile: i }, 0, 'No pops needed');
      if (q.t === ME && left(d.gods).length) h += `<p class="dim">With this ground you can build a temple to ${left(d.gods).map(k => G.GODS[k].name).join(' or ')}. Click any empty land tile in your area and open Temples.</p>`;
    } else {
      const d = q && G.BUILD[q.type];
      h = `<h2>${d ? d.name : T.name}</h2><p>${d ? (d.res ? q.wait ? 'It brings its food when the storm ends. ' : `It has given its ${d.res}. You can remove it to make room. ` : `Spreads control ${G.influenceRange(g, q.t)} tiles around it. `) : ''}${where}</p>`;
      const both = mine && !q && !job, temples = both && tab === 'temple', others = Object.keys(G.GROUNDS).filter(k => !v.at.some(b => b && b.t === ME && b.type === k));
      if (both) h += tabs('sel-');
      if (temples) h += (noTemple(i) ? `<p>${noTemple(i)}</p>` : '<p class="dim">Free, on any empty land tile. The choice is final.</p>' + left(godsNow()).map(k => option('g-' + k, face(k) + G.GODS[k].name, 'Free', { do: 'temple', tile: i, god: k }, G.WORK.temple, G.GODS[k].power + '. ' + (G.GODS[k].note || '') + (kindWorks(G.GODS[k].ground) ? '' : ` No prestige until a ${G.GROUNDS[G.GODS[k].ground].name.toLowerCase()} has its items`))).join('')) + (others.length ? `<h3 style="margin-top:14px">Gods that need another ground</h3><dl class="keylist">${others.map(k => `<dt>${G.GROUNDS[k].name}</dt><dd>${G.GROUNDS[k].gods.map(x => G.GODS[x].name).join(', ')}</dd>`).join('')}</dl>` : '');
      else if (mine && !(d && !d.res)) {
        if (!q && G.disc(i, G.BUILDING_RANGE).some(j => v.own[j] < 0)) h += '<p class="dim">Any building here also adds the free land 1 tile around it.</p>';
        for (const k in G.BUILD) { const b = G.BUILD[k]; if (b.on.includes(m) && b.res && !q) h += option('b-' + k, b.name, v.used[i] ? 'Used up' : `+${G.yieldOf(g, ME, k)} ${b.res}`, { do: 'build', type: k, tile: i }, G.WORK.build, ''); }
        if (!q) {
          if (m === 'plain') {
            h += option('b-inf', 'Influencer', 'More area', { do: 'build', type: 'influencer', tile: i }, G.WORK.influencer, `Takes control of free land up to ${G.influenceRange(g, ME)} tiles away`);
          }
          const at = G.nearestVillage(g, ME, i), extra = k => G.GROUNDS[k].gods.some(x => G.hasGod(g, ME, x)) ? `+${1 + twice(k)} prestige a year` : 'Opens 2 temples';
          const fits = Object.keys(G.GROUNDS).filter(k => !/must be/.test(G.check(g, PL, { do: 'ground', type: k, tile: i }).why || ''));
          if (fits.length) h += '<h3 style="margin-top:14px">Worshipping grounds</h3>' + fits.map(k => option('b-' + k, G.GROUNDS[k].name, extra(k), { do: 'ground', type: k, tile: i }, G.WORK.ground, 'For ' + G.GROUNDS[k].gods.map(x => G.GODS[x].name).join(' or '))).join('');
        }
      } else if (!q && !mine && own < 0) h += '<p class="dim">Finish a building right next to this land to control it, or place an influencer nearby.</p>';
      if (q && q.t === ME && d && d.res) h += `<button id="rm" class="quiet" data-cmd='{"do":"remove","tile":${i}}'>Remove this building</button>`;
    }
    if (!q && !o && !job && !(tab === 'temple' && mine)) {
      if (mine && rival.length) h += option('b-take', `Take over ${esc(name(rival[0]))}'s road`, '', { do: 'take', tile: i }, G.WORK.road, '', mine);
      else if (G.hasRoad(v, ME, i)) h += `<p>Your road runs here${rival.length ? `, and so does ${esc(name(rival[0]))}'s` : ''}.</p>`;
      else { const r = v.jobs.some(j => j.t === ME && j.kind === 'road' && j.tile === i) ? null : G.roadLeft(g, ME, i); if (r) h += option('b-road', 'Build a road to here', many(r.length, 'tile'), { do: 'road', tile: i }, r.length * G.WORK.road, '', false); }
    }
    if (easy) h = h.replace('</h2>', `</h2><div class="hand"><button id="pingb" data-ping="${i}">Ping here</button>${/data-cmd='\{"do":"(build|ground|temple|road|flag|take)"/.test(h) ? `<span class="step"><button id="cm" data-crew="-1" aria-label="Send one pop less" ${sending() < 2 ? 'disabled' : ''}>−</button><b>${v.idle ? 'Send ' + many(sending(), 'pop') : 'No idle pops'}</b><button id="cn" data-crew="1" aria-label="Send one pop more" ${sending() >= v.idle ? 'disabled' : ''}>+</button></span>` : ''}</div>`);
    put('sel', h); live('s');
  }
  function drawSide() {
    const mine = v.villages.filter(o => o.t === ME), jobs = v.jobs.filter(j => j.t === ME), me = v.teams.find(o => o.id === ME);
    put('work', `<h2>Your pops: ${v.idle} idle of ${v.pops}</h2>${jobs.length ? jobs.map(j => `<div class="job" data-job="${j.id}"><button id="wg${j.id}" class="quiet" data-go="${j.tile}">${esc(jobName(j))}</button><span id="wt${j.id}"></span>${meter(j, 'w')}${stepper(j, 'w')}</div>`).join('') : `<p class="dim">Nobody is working. ${easy ? 'Tap a tile' : 'Drag a pop onto the map'} to start something.</p>`}`); live('w');
    const hungry = v.at.map((b, i) => b && b.t === ME && G.GROUNDS[b.type] && !b.fed ? i : -1).filter(i => i >= 0);
    const near = v.villages.filter(o => o.t === G.FREE).map(o => [Math.min(...mine.map(m => G.dist(m.tile, o.tile))), o]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    const bare = mine.filter(o => !o.god).length;
    put('cities', `<h2>${many(mine.length, 'village')}, ${many(G.templesOf(g, ME).length, 'temple')}, ${many(G.groundsOf(g, ME).length, 'ground')}</h2><p>You get <b>${me.rate} prestige a year</b>.</p>${mine.map(o => `<button id="c${o.id}" class="city" data-go="${o.tile}"><b>${o.god ? face(o.god) : ''}${esc(o.name)}</b><em>${o.count}/${G.CAP}</em><small>${o.god ? 'Temple of ' + G.GODS[o.god].name : 'No temple yet'}</small></button>`).join('')}${bare ? '<p class="dim">To build a temple, first build a worshipping ground. Then click any empty land tile in your area and open Temples.</p>' : ''}${hungry.length ? '<h3 style="margin-top:12px">Grounds without their items</h3>' + hungry.slice(0, 4).map(i => `<button id="hg${i}" class="city" data-go="${i}"><b>${G.GROUNDS[v.at[i].type].name}</b><small>Needs ${paid(G.GROUNDS[v.at[i].type].cost)}</small></button>`).join('') : ''}${near.length ? '<h3 style="margin-top:12px">Nearest free villages</h3>' + near.map(([, o]) => `<button id="f${o.id}" class="city" data-go="${o.tile}"><b>${esc(o.name)}</b><small>Click to race for it</small></button>`).join('') : ''}`);
    const crew = v.players.filter(p => p.team === ME), alone = crew.length === 1, mates = crew.filter(p => p.bot).map(p => p.name), pals = crew.filter(p => !p.bot && p.id !== PL).map(p => p.name), o = v.orders;
    $('team').hidden = alone; put('team', `<h2>${esc([...pals, ...mates].join(' and '))}</h2>${pals.length ? `<p>You share villages and items with ${esc(pals.join(' and '))}.</p>` : ''}<p>The team has 8 pops: ${v.players.filter(p => p.team === ME && p.pops).map(p => `${p.id === PL ? 'you' : esc(p.name)} ${p.pops}`).join(', ')}.</p>${!mates.length ? '' : `<p>${pals.length ? `<b>${esc(mates.join(' and '))}:</b> ` : ''}${{ free: 'They start buildings with their own pops, and help on your jobs.', help: 'They start nothing new. Their pops join jobs already under way.', stop: 'They lend you all their pops.' }[o]}</p><div class="seg" role="group" aria-label="Orders for your bots">${[['free', 'Build'], ['help', 'Help me'], ['stop', 'Lend me']].map(([k, n]) => `<button id="o-${k}" data-cmd='{"do":"orders","to":"${k}"}' aria-pressed="${o === k}">${n}</button>`).join('')}</div>`}`);
    const chat = pals.length > 0 && v.phase !== 'end', voice = !talk || !pals.length ? '' : `<h2>Talk to your team</h2>${talk.in ? `<p>You are in <b>${esc(talk.name)}</b>. Only your team can hear you there.</p><a class="btn" id="vopen" href="${esc(talk.url)}" target="_blank" rel="noopener">Open the voice channel</a>` : `<p>1. <a id="vjoin" href="${esc(talk.invite)}" target="_blank" rel="noopener">Join the Discord server</a></p><p>2. Type this there. It is only for you:</p><p><b>/team ${esc(talk.code)}</b> <button id="vcopy" data-copy="${esc(talk.code)}">Copy code</button></p>`}`;
    $('quick').hidden = !chat && !voice; put('quick', voice + (chat ? `<h2>Tell your team</h2><div class="quick">${G.QUICK.map((t, n) => `<button id="q${n}" data-say="${n}">${t}</button>`).join('')}</div>` : ''));
    put('feed', v.feed.slice().reverse().map(f => `<li><b>${f.year}</b><span>${esc(f.text)}</span></li>`).join(''));
  }
  function drawTop() {
    txt('year', many(G.YEARS - Math.floor(v.year), 'year') + ' remaining');
    const s = G.YEARS * G.YEAR - v.sec; txt('age', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left`);
    $('fill').style.width = 100 * v.year / G.YEARS + '%';
    if (!$('res').children.length) { $('res').innerHTML = G.RES.map(r => `<div class="r">${A.icon[r]}<div><b id="n-${r}"></b><small>${r}</small></div></div>`).join(''); $('popbox').innerHTML = `<i><svg viewBox="-14 -24 28 40" aria-hidden="true"><use href="#a-pawn" style="--t:var(--me)"/></svg></i><span>Idle</span><b id="n-pops"></b>`; }
    G.RES.forEach(r => txt('n-' + r, num(v.res[r]))); txt('n-pops', v.idle - (held && held.k !== undefined ? 1 : 0) - (camp ? camp.n : 0) + '/' + v.pops); $('popbox').classList.toggle('alert', v.idle > 0 && v.phase === 'play');
    put('rank', v.teams.map(t => `<button id="rk${t.id}" ${t.id === ME ? 'class="me"' : ''} data-go="${v.villages.find(o => o.t === t.id).tile}">${A.banner(TEAM[t.id])}<span>${esc(t.name)}</span>${A.icon.flame}<em>${num(t.prestige)}</em><small>+${t.rate}</small></button>`).join(''));
    put('sky', v.events.map(e => `<span class="${e.good ? 'good' : 'bad'}">${e.name}: ${e.text.toLowerCase()}</span>`).join(''));
    if (v.phase === 'plan') { put('plan', `<div><h2>Planning: <span id="pl"></span></h2><p>Building is locked. ${net ? `The match starts early when everyone is ready: ${v.players.filter(p => p.ready).length} of ${v.players.length}.` : 'The bots are ready, so the match starts as soon as you are.'}</p><button id="ready" class="go" data-cmd='{"do":"ready","on":true}' ${v.players[PL].ready ? 'disabled' : ''}>${v.players[PL].ready ? 'You are ready' : 'Ready'}</button></div>`); txt('pl', v.left + ' seconds'); } else put('plan', v.phase === 'end' && ended && !dlg.open ? '<button id="result" class="go" data-result="1">Show the results</button>' : '');
    put('over', v.phase === 'count' ? `<div><p>Starting in</p><div class="n">${v.left}</div></div>` : '');
  }
  function draw() {
    if (!g) return; v = G.view(g, ME, PL);
    const key = v.map.join(); if (key !== landKey) { landKey = key; A.paint($('land'), v.map, W, H); }
    if (camp) { camp.n = Math.min(camp.n, v.idle); if (camp.n < 1 || !acts(camp.tile).some(a => a.ok)) camp = null; }
    drawTop(); drawMenu(); drawBoard(); drawSel(); drawSide(); drawGuide();
    const f = v.feed.filter(f => f.n > lastFeed && f.team === ME).pop(); if (v.feed.length) lastFeed = v.feed[v.feed.length - 1].n; if (f) toast(f.text);
    if (v.phase === 'end' && !ended) finish();
  }

  const dlg = $('dlg'), open = h => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); };
  dlg.addEventListener('close', () => { if (g && v) draw(); });
  function finish() {
    ended = true; if (!net) store(s => s.removeItem(SAVE)); const same = (a, b) => a.prestige === b.prestige && a.rate === b.rate && a.villages === b.villages;
    const w = v.teams[0], top = Math.max(1, w.prestige), mine = v.teams.find(t => t.id === ME), first = v.teams.filter(t => same(t, w)), won = first.includes(mine), tie = first.length > 1, me = v.teams.findIndex(t => same(t, mine)) + 1; // a complete tie is a shared win
    const gods = t => { const n = {}; G.templesOf(g, t).forEach(b => n[b.god] = (n[b.god] || 0) + 1); return [many(G.groundsOf(g, t).length, 'worshipping ground'), Object.keys(n).map(k => G.GODS[k].name).join(', ') || 'no temples'].join(', '); };
    open(`${A.rays()}<div class="vic"><h2 id="dlgt">${won ? tie ? 'Shared victory' : 'Victory' : 'The match is over'}</h2><div class="card"><p>After 150 years, the gods favour</p><strong>${esc(first.map(t => t.name).join(' and '))}</strong>${first.map(t => A.banner(TEAM[t.id])).join('')}<p>${won ? tie ? 'equally. It is a tie!' : 'above every other city!' : `Your team finished number ${me} of ${v.teams.length}.`}</p><div class="final">${v.teams.map(t => `<div><b>${esc(t.name)}</b><em>${A.icon.flame}${num(t.prestige)}</em><u><i style="width:${100 * t.prestige / top}%;background:${TEAM[t.id]}"></i></u><span class="dim">${many(t.villages, 'village')}, ${gods(t.id)}</span></div>`).join('')}</div><div class="row"><span id="endb">${net ? net.endButton() : '<button id="again" class="go" data-again="1">Play again</button>'}</span><button id="shut" data-shut="1">Look at the map</button></div></div>${A.scroll()}${A.scroll()}${A.scroll()}${A.scroll()}</div>`);
  }

  // ---- pings and quick messages. They are not part of the match: they show for some seconds and are gone.
  let heard = [], heardN = 0, mineAt = [], talk = null; // talk: this team's Discord channel, in an online match
  const drawSaid = () => put('said', heard.map(m => m.tile === undefined ? `<span><b>${esc(m.who)}:</b> ${G.QUICK[m.n]}</span>` : `<button id="look${m.id}" data-look="${m.tile}"><b>${esc(m.who)}:</b> look here, near ${esc(m.near)}</button>`).join(''));
  function hear(m) {
    if (!g || !v) return; const p = g.players[m.seat]; if (!p || (m.tile === undefined && !G.QUICK[m.n])) return;
    const o = { id: ++heardN, who: m.seat === PL ? 'You' : p.name, n: m.n, tile: m.tile }; if (o.tile !== undefined) o.near = v.villages.reduce((a, b) => G.dist(b.tile, o.tile) < G.dist(a.tile, o.tile) ? b : a).name;
    heard = [...heard.filter(x => x.who !== o.who || x.n !== o.n || x.near !== o.near), o].slice(-4); drawSaid(); setTimeout(() => { heard = heard.filter(x => x !== o); drawSaid(); }, 8000);
    if (o.tile === undefined) return;
    const e = document.createElement('div'); e.className = 'ping'; e.style.cssText = `left:${(o.tile % W + .5) * 100 / W}%;top:${(Math.floor(o.tile / W) + .5) * 100 / H}%`; e.innerHTML = `<i></i><i></i><svg viewBox="-30 -72 60 80"><path d="M0 0C-8 -16 -25 -26 -25 -45A25 25 0 0 1 25 -45C25 -26 8 -16 0 0z" fill="${TEAM[ME]}" stroke="${A.INK}" stroke-width="6" stroke-linejoin="round"/><circle cy="-45" r="9" fill="#fff8e6" stroke="${A.INK}" stroke-width="4"/></svg><b>${esc(o.who)}</b>`;
    $('pings').append(e); setTimeout(() => e.remove(), 6000);
  }
  function tell(m) {
    if (!g || v.phase === 'end') return; const now = performance.now(); mineAt = mineAt.filter(t => now - t < 4000); if (mineAt.length >= 5) return toast('Wait a moment before you send more'); mineAt.push(now);
    if (net) net.say(m); hear({ seat: PL, ...m });
  }

  // ---- input
  // ---- dragging pops
  // Everything your pops could start on a tile.
  function acts(i) {
    const m = v.map[i], q = v.at[i], o = v.villages.find(o => o.tile === i), rival = G.rivalRoads(v, ME, i).length > 0, mine = v.own[i] === ME, list = [];
    const add = (name, gain, cmd, art) => { const r = G.check(g, PL, cmd); list.push({ name, gain, cmd, art, ok: r.ok, why: r.why, cost: r.cost }); };
    const road = () => { const r = G.roadLeft(g, ME, i); if (r && r.length) add('Road', many(r.length, 'tile'), { do: 'road', tile: i }); };
    if (o) { if (o.t === G.FREE) { if (G.isJoined(g, ME, i)) add('Raise your flag', '', { do: 'flag', tile: i }); else road(); } return list; }
    if (q) return list;
    if (mine) {
      for (const k in G.BUILD) { const b = G.BUILD[k]; if (b.on.includes(m)) add(b.name, b.res ? `+${G.yieldOf(g, ME, k)} ${b.res}` : 'More area', { do: 'build', type: k, tile: i }, `b-${k}-art`); }
      for (const k in G.GROUNDS) { const c = { do: 'ground', type: k, tile: i }; if (!/must be/.test(G.check(g, PL, c).why || '')) add(G.GROUNDS[k].name, G.check(g, PL, c).later ? `Works later, with ${paid(G.GROUNDS[k].cost)}` : 'Worshipping ground', c, `b-${k}-art`); }
      for (const k of left(godsNow())) add(G.GODS[k].name, G.GODS[k].power, { do: 'temple', tile: i, god: k }, 't-' + k);
      if (rival) add('Take over road', '', { do: 'take', tile: i });
    }
    if (!(mine && rival)) road();
    return list.sort((a, b) => b.ok - a.ok);
  }
  const jobOn = i => v.jobs.find(j => j.t === ME && (j.tile === i || (j.kind === 'road' && (G.roadLeft(g, ME, j.tile) || []).includes(i))));
  // What letting go at a point would do: some words for the pointer, and the action.
  function target(x, y) {
    const el = document.elementFromPoint(x, y); if (!el) return {};
    const row = el.closest('[data-job]'), btn = el.closest('[data-cmd]'), join = j => j.id === held.job ? {} : { text: 'Help: ' + jobName(j), run: () => { const n = v.jobs.find(o => o.id === j.id)?.mine; if (n !== undefined) send({ do: 'pops', tile: j.tile, kind: j.kind, n: n + 1 }); } };
    if (row) { const j = v.jobs.find(j => j.id === +row.dataset.job); return j ? join(j) : {}; }
    if (btn) { const c = JSON.parse(btn.dataset.cmd); return /^(build|ground|temple|road|flag|take)$/.test(c.do) ? { text: 'Start this', run: () => { if (send({ ...c, pops: 1 + (camp && btn.closest('#menu') ? camp.n : 0) })) { camp = null; draw(); } } } : {}; }
    if (el.closest('#menu') && camp) return { text: 'Wait here too', run: () => { camp.n++; draw(); } };
    if (el.closest('#popbox')) return { text: 'Rest', run: () => {} };
    if (!el.closest('#map')) return {};
    const i = tileAt(x, y); if (i < 0) return {};
    const o = v.villages.find(o => o.tile === i), j = jobOn(i); if (o && o.t === ME && held.job) return { tile: i, text: 'Rest', run: () => {} };
    if (j) return { tile: i, ...join(j) };
    const a = acts(i), ok = a.filter(a => a.ok); if (!ok.length) return { tile: i, bad: true, text: a[0]?.why || (o && o.t === ME || v.at[i] ? '' : 'Nothing to do here') };
    if (o) return { tile: i, text: (ok[0].cmd.do === 'flag' ? 'Raise your flag over ' : 'Road to ') + o.name, run: () => send({ ...ok[0].cmd, pops: 1 }) };
    return { tile: i, text: camp && camp.tile === i ? 'Wait here too' : 'Choose what to build', run: () => { camp = camp && camp.tile === i ? { tile: i, n: camp.n + 1 } : (tab = 'build', { tile: i, n: 1 }); draw(); } };
  }
  const tileAt = (cx, cy) => { const r = $('map').getBoundingClientRect(), x = Math.floor((cx - r.left) / r.width * W), y = Math.floor((cy - r.top) / r.height * H); return x >= 0 && y >= 0 && x < W && y < H ? y * W + x : -1; };
  function popAt(cx, cy, touch) {
    const r = $('map').getBoundingClientRect(), x = (cx - r.left) / px * 100, y = (cy - r.top) / px * 100; let best = null, d = Math.max(touch ? 22 : 12, px * .2) / px * 100;
    for (const f of folk) { const q = Math.hypot(f.x - x, f.y - y); if (q <= d) { d = q; best = f; } } return best;
  }
  function drawMenu() {
    $('menu').hidden = !camp; if (!camp) return;
    const all = acts(camp.tile), both = !v.at[camp.tile] && v.own[camp.tile] === ME, list = both ? all.filter(a => (a.cmd.do === 'temple') === (tab === 'temple')) : all, none = both && tab === 'temple' && noTemple(camp.tile);
    put('menu', `<h2><span>${many(camp.n, 'pop')} ready</span><button id="mx" data-leave="1" aria-label="Send the pops back">×</button></h2>${both ? tabs('menu-') : ''}${none ? `<p>${none}</p>` : ''}<div>${(none ? [] : list).map((a, k) => `<button id="mb${k}" data-cmd='${JSON.stringify({ ...a.cmd, pops: camp.n })}' aria-disabled="${!a.ok}"><svg viewBox="${a.art && a.art[0] === 't' ? '-8 -22 220 220' : '-8 -14 120 120'}" aria-hidden="true">${a.art ? `<use href="#${a.art}" style="--t:${TEAM[ME]}"/>` : `<path d="M-2 78L40 50L62 62L106 22" fill="none" stroke="${A.INK}" stroke-width="32"/><path d="M-2 78L40 50L62 62L106 22" fill="none" stroke="#dcc08a" stroke-width="22"/>`}</svg><b>${a.name}</b>${a.cost && Object.keys(a.cost).length ? cost(a.cost) : ''}<small>${a.ok ? a.gain : esc(a.why)}</small></button>`).join('')}</div>`);
    place();
  }
  function place() { // beside its tile, and always inside the screen
    if (!camp || $('menu').hidden) return; const m = $('menu'), r = $('map').getBoundingClientRect(), x = r.left + (camp.tile % W) * px, y = r.top + Math.floor(camp.tile / W) * px, w = m.offsetWidth, h = m.offsetHeight, lim = (a, b) => Math.max(8, Math.min(a, b));
    let left = x + px + 12, top = lim(y - 30, innerHeight - h - 8); if (left + w > innerWidth - 8) left = x - w - 12; if (left < 8) { left = lim(x + px / 2 - w / 2, innerWidth - w - 8); top = y + px + 10 + h < innerHeight ? y + px + 10 : lim(y - h - 14, innerHeight - h - 8); }
    m.style.left = left + 'px'; m.style.top = top + 'px';
  }
  {
    const game = $('game'), ghost = $('ghost'), aim = $('aim'); let key = '', dropped = 0;
    ghost.innerHTML = `<svg viewBox="-16 -26 32 44"><use href="#a-pawn" style="--t:var(--me)"/></svg><span></span>`;
    const show = (x, y) => {
      ghost.style.transform = `translate(${x}px,${y}px)`; const k = document.elementFromPoint(x, y)?.closest('button,[data-job],#popbox,#menu')?.id + ',' + tileAt(x, y) + ',' + v.sec; if (k === key) return; key = k;
      const t = held.far ? target(x, y) : {}, s = ghost.lastChild; s.textContent = t.text || ''; s.className = t.bad ? 'bad' : ''; ghost.classList.toggle('flip', x > innerWidth - 220);
      aim.hidden = t.tile === undefined; if (!aim.hidden) { aim.className = t.bad ? 'bad' : ''; aim.style.left = t.tile % W * 100 / W + '%'; aim.style.top = Math.floor(t.tile / W) * 100 / H + '%'; }
    };
    const end = () => { held = null; key = ''; ghost.hidden = aim.hidden = true; document.body.classList.remove('holding'); };
    const grab = e => {
      if (!g || held || v.phase === 'end' || e.button || easy) return; let src = null; const free = v.idle - (camp ? camp.n : 0);
      if (e.target.closest('#popbox')) { if (free > 0) src = { k: Math.floor(Math.random() * free) }; else return toast('All your pops are busy. Drag one off a job instead.'); }
      else if (e.target.closest('#map')) src = popAt(e.clientX, e.clientY, e.pointerType === 'touch');
      if (!src) return; e.stopPropagation(); held = { k: src.k, job: src.job, camp: src.camp, id: e.pointerId, x: e.clientX, y: e.clientY, far: false, map: !!e.target.closest('#map') };
      if (src.camp) { camp.n--; held.k = -1; } game.setPointerCapture(e.pointerId); document.body.classList.add('holding'); ghost.hidden = false; show(e.clientX, e.clientY); drawBoard(); drawTop();
    };
    game.addEventListener('pointerdown', grab, true);
    game.addEventListener('touchstart', e => { if (held && e.cancelable) e.preventDefault(); }, { passive: false, capture: true }); // the map must not scroll under a held pop
    game.addEventListener('pointermove', e => {
      if (!held) { if (g && e.pointerType === 'mouse' && !e.buttons) $('scroll').style.cursor = !easy && e.target.closest('#map') && popAt(e.clientX, e.clientY) ? 'grab' : ''; return; }
      if (e.pointerId !== held.id) return; if (!held.far && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 6) { held.far = true; key = ''; } show(e.clientX, e.clientY);
    });
    const back = h => { if (h.camp && camp) camp.n++; };
    game.addEventListener('pointerup', e => {
      if (!held || e.pointerId !== held.id) return; const h = held, t = h.far ? target(e.clientX, e.clientY) : {}; dropped = performance.now(); end();
      if (!h.far) { back(h); if (h.map) pickTile(tileAt(h.x, h.y)); else { toast('Hold a pop and drag it onto the map'); draw(); } return; }
      if (!t.run) { back(h); if (t.bad && t.text) toast(t.text); draw(); return; }
      if (h.job) { const j = v.jobs.find(j => j.id === h.job); if (j && j.mine) { const r = act({ do: 'pops', tile: j.tile, kind: j.kind, n: j.mine - 1 }); if (r.ok) v = G.view(g, ME, PL); } }
      if (camp && camp.n < 1 && !(t.tile === camp.tile)) camp = null; t.run(); draw();
    });
    const quit = () => { if (held) { back(held); end(); draw(); } }; game.addEventListener('pointercancel', quit);
    addEventListener('keydown', e => { if (e.key === 'Escape') { if (held) quit(); else if (camp) { camp = null; draw(); } } });
    addEventListener('click', e => { if (performance.now() - dropped < 60) e.stopPropagation(); }, true);
    $('scroll').addEventListener('scroll', place); addEventListener('resize', place);
  }
  const panels = on => { $('game').classList.toggle('shut', !on); txt('hide', on ? 'Hide panels' : 'Show panels'); };
  function pickTile(i) { if (sel !== i) tab = 'build'; sel = i; camp = null; panels(true); draw(); const a = document.querySelector('aside'); a.scrollTop = 0; const p = a.getBoundingClientRect(), m = $('map').getBoundingClientRect(), x = m.left + (i % W + .5) * px, y = m.top + (Math.floor(i / W) + .5) * px; if (x > p.left - px && y > p.top - px) goTo(i); }
  { // a mouse drags the map; touch screens already scroll it
    const s = $('scroll'); let from = null, moved = false;
    s.addEventListener('pointerdown', e => { moved = false; if (e.pointerType === 'mouse' && e.button === 0) from = [e.clientX, e.clientY, s.scrollLeft, s.scrollTop]; });
    addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; if (!moved && Math.hypot(x, y) < 6) return; moved = true; s.style.cursor = 'grabbing'; s.scrollLeft = from[2] - x; s.scrollTop = from[3] - y; });
    addEventListener('pointerup', () => { from = null; s.style.cursor = ''; }); addEventListener('pointercancel', () => { from = null; s.style.cursor = ''; });
    s.addEventListener('click', e => { if (moved) { e.stopPropagation(); moved = false; } }, true);
  }
  $('map').addEventListener('click', e => { const r = $('map').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H); if (g && x >= 0 && y >= 0 && x < W && y < H) pickTile(y * W + x); });
  $('scroll').addEventListener('contextmenu', e => { e.preventDefault(); if (!g || held) return; const i = tileAt(e.clientX, e.clientY); if (i >= 0) tell({ tile: i }); });
  $('popbox').addEventListener('click', () => { if (easy) toast('Tap a tile on the map to send pops there'); });
  // Moving the chosen tile by key. The map follows when it gets near an edge or behind the panels.
  function step(d) {
    const from = sel ?? home(), n = sel === null ? from : from + d; if (n < 0 || n >= G.N || (Math.abs(d) === 1 && Math.floor(n / W) !== Math.floor(from / W))) return; sel = n; tab = 'build'; camp = null; draw();
    const m = $('map').getBoundingClientRect(), x = m.left + (n % W + .5) * px, y = m.top + (Math.floor(n / W) + .5) * px, f = free(); if (x < px * 1.5 || x > f.x * 2 - px || y < 60 + px || y > f.y * 2 - px) goTo(n);
  }
  addEventListener('keydown', e => {
    if (!g || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT)$/.test(e.target.tagName) || !(easy || e.target === $('scroll'))) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, click = id => { const b = $(id); if (b && !b.disabled) b.click(); }, job = sel !== null && jobOn(sel);
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W, ...(easy ? { a: -1, d: 1, w: -W, s: W } : {}) }[k];
    if (d) step(d); else if (k === 'Enter' && e.target === $('scroll') && sel !== null) $('sel').querySelector('.act,button')?.focus();
    else if (!easy) return;
    else if (/^[0-9]$/.test(k)) $('sel').querySelectorAll('.act')[(+k || 10) - 1]?.click(); else if (k === 't') click(tab === 'temple' ? 'sel-build' : 'sel-temple');
    else if (k === '+' || k === '=') click(job ? 'wn' + job.id : 'cn'); else if (k === '-' || k === '_') click(job ? 'wm' + job.id : 'cm');
    else if (k === 'p') { if (sel === null) toast('Choose a place first, then ping it'); else if (!e.repeat) tell({ tile: sel }); }
    else if (k === 'h') { sel = home(); goTo(sel); draw(); } else if (k === 'z') click('zin'); else if (k === 'x') click('zout'); else if (k === 'g') click('book'); else if (k === 'r') click('ready');
    else if (k === 'Escape') { sel = null; panels(true); draw(); } else return;
    e.preventDefault();
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-nomouse]')) setEasy(e.target.checked); });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-cmd],[data-go],[data-pops],[data-shut],[data-again],[data-leave],[data-guide],[data-leaveguide],[data-ping],[data-crew],[data-say],[data-look],[data-swap],[data-tab],[data-result],[data-exit],[data-copy]'); if (!t) return; const d = t.dataset;
    if (d.guide) { if (!$('guide').open) $('guide').showModal(); drawGuide(); $('gbody').scrollTop = 0; }
    else if (d.ping) tell({ tile: +d.ping }); else if (d.say) tell({ n: +d.say }); else if (d.look) goTo(+d.look); else if (d.swap) setEasy(!easy);
    else if (d.crew) { crew = Math.max(1, Math.min(v.idle, sending() + +d.crew)); draw(); }
    else if (d.tab) { tab = d.tab; draw(); }
    else if (d.leaveguide) $('guide').close();
    else if (d.leave) { camp = null; draw(); }
    else if (d.cmd) { if (send(JSON.parse(d.cmd)) && t.closest('#menu')) { camp = null; draw(); } }
    else if (d.pops) { const j = v.jobs.find(j => j.id === +d.pops); if (j) send({ do: 'pops', tile: j.tile, kind: j.kind, n: Math.max(0, j.mine + Math.min(+d.d, v.idle)) }); }
    else if (d.go) { goTo(+d.go); pickTile(+d.go); }
    else if (d.result) finish();
    else if (d.copy) navigator.clipboard.writeText(d.copy).then(() => toast('Code copied'), () => toast('Type the code ' + d.copy));
    else if (d.exit === 'ask') open(`<div class="card ask"><h2 id="dlgt">Leave this match?</h2><p>${v.phase === 'end' ? 'The match is over.' : net ? 'A bot takes over your pops, and you cannot come back to this match.' : 'It is saved. You can go on later with "Resume saved match".'}</p><div class="row"><button class="go" data-exit="yes">Leave</button><button data-shut="1">Stay</button></div></div>`);
    else if (d.exit) { if (net) net.leave(); else { if (v.phase !== 'end') store(s => s.setItem(SAVE, JSON.stringify(g))); shut(); } }
    else if (d.shut) dlg.close();
    else if (d.again) { dlg.close(); g = null; $('game').hidden = true; $('start').hidden = false; $('resume').hidden = true; }
  });
  $('zin').onclick = () => setZoom(px * 1.35); $('zout').onclick = () => setZoom(px / 1.35); $('zhome').onclick = () => goTo(home());
  $('guide').addEventListener('click', e => { if (e.target === $('guide')) $('guide').close(); });
  $('sun').innerHTML = A.sun; $('book').firstChild.innerHTML = A.icon.book; $('hide').onclick = () => panels($('game').classList.contains('shut'));

  // ---- running the match
  const shut = () => { if (dlg.open) dlg.close(); g = v = null; net = null; ME = PL = 0; held = camp = talk = null; $('menu').hidden = true; $('game').hidden = true; $('start').hidden = false; $('resume').hidden = !saved(); };
  // For online.js: start or refresh a match that lives on the server.
  window.Table = { heard: hear, voice(m) { talk = m; if (g) draw(); }, tick, pressing, over: () => !!g && g.phase === 'end',
    start(game, team, seat, link) { if (dlg.open) dlg.close(); ME = team; PL = seat; net = link; begin(game); }, shut, toast, esc, TEAM,
    update(d) { if (!g || !net) return; Object.assign(g, d); draw(); }, playing: () => !!g,
  };
  function begin(game) { if (!net) ME = PL = 0; document.documentElement.style.setProperty('--me', TEAM[ME]); setEasy(easy); heard = []; put('said', ''); $('pings').innerHTML = ''; landKey = ''; g = game; g.also ||= {}; held = camp = null; sel = null; acc = 0; ended = false; lastFeed = 1e9; $('board')._s = ''; $('start').hidden = true; $('game').hidden = false; scrollTo(0, 0); draw(); lastFeed = g.feedN; setZoom($('scroll').clientWidth < 500 ? 50 : 64, home()); }
  $('setup').addEventListener('submit', e => { e.preventDefault(); const f = n => document.querySelector(`[name=${n}]:checked`).value; begin(G.createGame({ seed: (Math.random() * 2 ** 31) | 0, size: +f('size'), teams: +f('teams'), level: f('level'), map: f('map'), name: $('vname').value.trim() || 'Ithaca' })); });
  const saved = () => store(s => { const x = JSON.parse(s.getItem(SAVE)); return x && x.v === 11 ? x : null; });
  const sizes = () => { $('sizetip').textContent = { 1: 'Just you, with all 8 pops.', 2: 'You and 1 bot, with 4 pops each.', 3: 'You and 2 bots. You get 3 pops, and they get 3 and 2.' }[document.querySelector('[name=size]:checked').value]; }; sizes(); $('setup').addEventListener('change', sizes);
  $('resume').addEventListener('click', () => { const s = saved(); if (s) begin(s); });
  setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now; if (!g || net || g.phase === 'end') return;
    acc += still && g.phase === 'play' ? 0 : dt; // everyone plays at the same speed. Only the tests can hold the clock
    let n = 0;
    while (acc >= 1) { acc--; const p = g.phase; G.tick(g); n++; if (g.phase !== p) acc = 0; }
    if (n) { draw(); if (now - saveAt > 5000 && g.phase === 'play') { saveAt = now; store(s => s.setItem(SAVE, JSON.stringify(g))); } }
  }, 100);
  $('maps').innerHTML = Object.entries(G.MAPS).map(([k, m], n) => { const s = G.createGame({ map: k, seed: 4 }), d = s.map.map((t, i) => G.TERRAIN[t].water ? '' : `M${i % W} ${Math.floor(i / W)}h1.05v1.05h-1.05z`).join(''); return `<input type="radio" name="map" id="m-${k}" value="${k}" ${n ? '' : 'checked'}><label for="m-${k}"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M0 0h${W}v${H}H0z" fill="#2b8fe6"/><path d="${d}" fill="#dcc08a" stroke="#8fdcf8" stroke-width="1.200"/><path d="${d}" fill="#6cc068"/>${s.villages.filter(o => o.t === G.FREE).map(o => `<circle cx="${o.tile % W + .5}" cy="${Math.floor(o.tile / W) + .5}" r="1.1" fill="#fff3d6" stroke="#2b1928" stroke-width=".5"/>`).join('')}${m.spawns.map((p, t) => `<circle cx="${p[0] + .5}" cy="${p[1] + .5}" r="2.6" fill="#ffcf45" stroke="#2b1928"/>`).join('')}</svg><b>${m.name}</b><span>${m.text}</span></label>`; }).join('');
  document.body.insertAdjacentHTML('beforeend', A.defs()); document.documentElement.style.setProperty('--waves', `url(${A.sea()})`);
  { // Behind the start form: a real match, played by bots for a hundred years. It runs in short slices, so the form stays quick.
    const s = G.createGame({ seed: 11, map: 'close', allBots: true, level: 'hard' });
    const slice = () => {
      if (g) return setTimeout(slice, 1000); const t = performance.now(); while (s.sec < 640 && performance.now() - t < 14) G.tick(s); if (s.sec < 640) return setTimeout(slice, 4);
      s.jobs = []; v = G.view(s, 0); px = 62; $('hero').innerHTML = `<div><canvas></canvas><svg viewBox="0 0 4400 3600">${scene()}</svg></div>`; A.paint($('hero').querySelector('canvas'), v.map, W, H, 56); v = null;
    };
    setTimeout(slice, 60);
  }
  $('tick').innerHTML = tick(); $('resume').hidden = !saved();
  const hot = window.claude?.hot; hot?.snapshot?.(() => net ? {} : { g }); hot?.ready?.(d => { if (d?.g?.v === 11 && d.g.phase !== 'end') begin(d.g); });
  window.__test = { hold: on => { still = on; }, game: () => g, skip: n => { while (n-- && g.phase !== 'end') G.tick(g); draw(); }, draw, pick: pickTile, go: goTo };
}
