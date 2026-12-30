// Playing with friends: the join form, the lobby, and the link to the room on the server. The server runs the match.
{
  const T = window.Table, G = window.Game, $ = id => document.getElementById(id), box = $('lobby'), esc = T.esc, KEY = 'autokratoria-room';
  const keep = f => { try { return f(localStorage); } catch { return null; } }, api = p => new URL('api/' + p, location.href.split('#')[0]);
  const mem = () => keep(s => JSON.parse(s.getItem(KEY))) || {}, save = o => keep(s => s.setItem(KEY, JSON.stringify({ ...mem(), ...o })));
  let ws = null, room = null, you = 0, code = '', tries = 0, wanted = false, timer = 0, note = '', last = 0;

  const show = on => { $('setup').hidden = on; box.hidden = !on; };
  const tell = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const link = { cmd: c => tell({ t: 'cmd', c }), say: m => tell({ t: 'say', ...m }), up: () => !!ws && ws.readyState === 1, leave: () => { tell({ t: 'quit' }); out(''); }, endButton: () => you === room?.host ? '<button class="go" id="again2" data-room="again">New match in this room</button>' : '<button class="go" disabled>Waiting for the host</button>' };
  const draw = html => { box._want = html; if (box._h === html) return; if (T.pressing(box)) { setTimeout(() => draw(box._want), 100); return; } const a = document.activeElement, id = box.contains(a) && a.id, val = id && a.value, at = id && a.selectionStart; box.innerHTML = box._h = html; const b = id && $(id); if (b) { if (b.tagName === 'INPUT') { b.value = val; } b.focus(); try { b.setSelectionRange(at, at); } catch { /* not a text box */ } } };

  function form() {
    show(true); room = null; box._h = '';
    draw(`<h1>Play with friends</h1><div class="seg" role="group" aria-label="How to play"><button type="button" data-room="solo" aria-pressed="false">Play with bots</button><button type="button" aria-pressed="true">Play with friends</button></div>
      <p>Make a private room and send your friends the code. Bots play the teams that nobody joins.</p><div><label class="big" for="pname">Your name</label><input id="pname" maxlength="14" autocomplete="nickname" value="${esc(mem().name || '')}"></div>
      <p class="bad" role="alert" ${note ? '' : 'hidden'}>${esc(note)}</p>${T.tick()}<button class="go" data-room="new">Make a room</button>
      <div class="pair2"><div><label class="big" for="pcode">Or join with a code</label><input id="pcode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(code)}"></div><button data-room="join">Join room</button></div>`);
  }
  function lobby() {
    show(true); const s = room.set, boss = you === room.host, me = room.people.find(p => p.id === you), pick = (key, label, all) => `<div><label class="big" for="o-${key}">${label}</label><select id="o-${key}" data-set="${key}" ${boss ? '' : 'disabled'}>${all.map(([k, n]) => `<option value="${k}" ${String(s[key]) === String(k) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    draw(`<h1>Your room</h1><div class="code"><span>Room code<br><b>${room.code}</b></span><button data-room="copy">Copy link</button></div>
      <div class="teams">${room.names.map((n, t) => { const crew = room.people.filter(p => p.team === t), mine = me && me.team === t; return `<div class="crew" style="--c:${T.TEAM[t]}"><div>${mine ? `<input id="tname" maxlength="14" aria-label="Team name" value="${esc(n)}">` : `<h2>${esc(n)}</h2>${crew.length < 3 ? `<button data-team="${t}">Join team</button>` : '<span class="dim">Full</span>'}`}</div><p class="dim">${crew.length ? ['', '8 pops', '4 pops each', '3, 3 and 2 pops'][crew.length] : 'Bots play this team, with 8 pops'}</p><ul>${crew.map(p => `<li>${esc(p.name)}${p.id === you ? ' (you)' : ''}${p.id === room.host ? ', host' : ''}${p.on ? '' : ' (lost connection)'}</li>`).join('')}</ul></div>`; }).join('')}</div>
      <div class="opts three">${pick('map', 'Map', Object.entries(G.MAPS).map(([k, m]) => [k, m.name]))}${pick('level', 'Bot skill', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']])}${pick('teams', 'Teams', [[2, '2'], [3, '3']])}</div>
      ${T.tick()}${(room.moves || []).map(m => `<p class="tipline"><b>${esc(room.people.find(p => p.id === m.id).name)}</b> moves to ${esc(room.names[m.to])} at the start, to keep the teams even.</p>`).join('')}
      ${boss ? '<button class="go" data-room="start">Start match</button>' : '<p>Waiting for the host to start the match.</p>'}<button class="quiet" data-room="leave">Leave room</button>`);
  }

  function open(c) {
    code = c; wanted = true; note = ''; clearTimeout(timer); const u = api('room/' + c); u.protocol = u.protocol.replace('http', 'ws'); last = Date.now(); const s = ws = new WebSocket(u); let refused = null;
    s.onopen = () => { const m = mem(); s.send(JSON.stringify({ t: 'join', name: m.name || 'Player', token: m.code === c ? m.token : undefined })); };
    s.onmessage = e => {
      if (s !== ws) return; last = Date.now(); const m = JSON.parse(e.data);
      if (m.t === 'hi') { you = m.you; if (tries) T.toast('You are back in the match'); tries = 0; save({ code: c, token: m.token }); history.replaceState(null, '', '#' + c); }
      else if (m.t === 'room') { room = m; if (!m.live) { if (T.playing()) T.shut(); lobby(); } else if (!T.playing()) box.hidden = true; const b = $('endb'); if (b) b.innerHTML = link.endButton(); if (!m.live && m.people.some(p => !p.on)) setTimeout(() => { if (room === m && !T.playing()) { m.people = m.people.filter(p => p.on); lobby(); } }, 31e3); }
      else if (m.t === 'game') { if (m.full && !T.playing()) T.start(m.d, m.team, m.seat, link); else T.update(m.d); }
      else if (m.t === 'voice') T.voice(m); else if (m.t === 'say') T.heard(m); else if (m.t === 'no') { T.toast(m.why); if (room && !room.live && !T.playing()) { box._h = ''; lobby(); } } else if (m.t === 'bye') refused = m.why;
    };
    s.onclose = e => {
      if (s !== ws) return; ws = null; if (!wanted) return;
      if (refused !== null || e.code === 4000) { out(refused || e.reason || 'The room is closed'); return; }
      again(c);
    };
  }
  function again(c) { if (++tries > 40) return out('The connection was lost'); T.toast('Connection lost. Trying again'); clearTimeout(timer); timer = setTimeout(() => open(c), Math.min(5000, 500 * tries)); }
  // During a match the server speaks every second. If it is silent, the connection is gone even when the browser has not noticed.
  const lost = () => { const s = ws; if (!s || !wanted) return; ws = null; s.close(); again(code); };
  setInterval(() => { if (ws && T.playing() && !T.over() && Date.now() - last > 5000) lost(); }, 1000);
  addEventListener('offline', () => { if (T.playing() && !T.over()) lost(); });
  function out(why) { wanted = false; clearTimeout(timer); const s = ws; ws = null; if (s) s.close(); if (T.playing()) T.shut(); save({ code: '', token: '' }); history.replaceState(null, '', location.pathname + location.search); code = ''; tries = 0; note = why; form(); }

  const named = () => { const n = $('pname').value.trim(); if (!n) { note = 'Type your name first'; form(); $('pname').focus(); return false; } save({ name: n }); return true; };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-room],[data-team]'); if (!b) return; if (b.dataset.team) return tell({ t: 'team', to: +b.dataset.team }); const d = b.dataset.room;
    if (d === 'solo') { note = ''; show(false); }
    if (d === 'new' && named()) { b.disabled = true; try { const r = await (await fetch(api('new'), { method: 'POST' })).json(); if (r.code) open(r.code); else { note = r.why; form(); } } catch { note = 'The server did not answer. Try again'; form(); } }
    if (d === 'join' && named()) { const c = $('pcode').value.trim().toUpperCase(); if (/^[A-Z2-9]{5}$/.test(c)) open(c); else { note = 'A room code has 5 letters or numbers'; code = c; form(); } }
    if (d === 'copy') { const u = location.href.split('#')[0] + '#' + room.code; try { await navigator.clipboard.writeText(u); T.toast('Link copied. Send it to your friends'); } catch { T.toast('Send your friends the code ' + room.code); } }
    if (d === 'start') tell({ t: 'start' }); if (d === 'again') tell({ t: 'again' });
    if (d === 'leave') { tell({ t: 'quit' }); out(''); }
  });
  box.addEventListener('change', e => { const k = e.target.dataset.set; if (k) tell({ t: 'set', key: k, to: k === 'teams' ? +e.target.value : e.target.value }); if (e.target.id === 'tname') tell({ t: 'rename', name: e.target.value }); });
  box.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'pcode') box.querySelector('[data-room=join]').click(); if (e.target.id === 'tname') e.target.blur(); });
  $('friends').onclick = () => { note = ''; form(); };

  // Rooms need the game's own server. Anywhere else this stays hidden, and the game with bots works as before.
  if (/^http/.test(location.protocol)) fetch(api('hello')).then(r => r.ok ? r.json() : null).then(r => {
    if (!r || r.game !== 'autokratoria' || T.playing()) return; $('mode').hidden = false; const c = location.hash.slice(1).toUpperCase(); if (!/^[A-Z2-9]{5}$/.test(c)) return;
    code = c; const m = mem(); if (m.code === c && m.token) open(c); else form();
  }).catch(() => {});
}
