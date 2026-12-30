// The trailer itself: every scene says what stands where, where the camera goes and what the words are. 120 beats a minute, so half a second is a beat.
import { THREE, A, G, W, H, Stage, U, TEAM, clamp, mix, ease, out, part, pop, mid, rng, S } from './stage.js';
export const LONG = 47, st = new Stage(), $ = s => document.querySelector(s), BEAT = .5;
const V = (x, y, z) => new THREE.Vector3(x, y, z), at = (x, y) => y * W + x;

// ---- a real match, played by the bots, remembered year by year
const g = G.createGame({ seed: 2, map: 'great', allBots: true, level: 'hard' }), years = [], keep = () => years.push({ own: g.own.slice(), at: g.at.map(a => a && { t: a.t, n: a.god || a.type }), path: g.path.slice(), also: { ...g.also }, v: g.villages.map(v => ({ ...v })), p: g.teams.map(t => t.prestige | 0), names: g.teams.map(t => t.name), jobs: g.jobs.map(j => ({ t: j.t, kind: j.kind, tile: j.tile })) });
const MAP = g.map.slice(), wet = i => MAP[i] === 'shoal' || MAP[i] === 'deep' || MAP[i] === 'reef'; keep(); let last = 0; while (g.phase !== 'end') { G.tick(g); const y = Math.floor(g.sec / 6); if (y > last && y <= 150) { last = y; keep(); } }
const born = {}; years.forEach((s, y) => s.at.forEach((a, i) => { if (a && born[i + a.n] === undefined) born[i + a.n] = y; }));

// ---- looks: a few strong colours, light from behind
const LOOK = {
  dawn: { top: '#3a2d86', low: '#e8718c', fogc: '#ffb27a', sunc: '#ffc36a', warm: '#ffe9c4', shade: '#8f82c9', fogk: .021, sun: [.25, .1, -1], dark: 0, glow: 1 },
  day: { top: '#3b62c8', low: '#86c4f0', fogc: '#ffe2b8', sunc: '#fff0b8', warm: '#fff8e6', shade: '#a9a4dc', fogk: .016, sun: [-.4, .5, -1], dark: 0, glow: .7 },
  night: { top: '#120c38', low: '#3c2a86', fogc: '#6a4bb8', sunc: '#a78bff', warm: '#c9c4ff', shade: '#4b3f8c', fogk: .024, sun: [.5, .35, -1], dark: 1, glow: 1.2 },
  gold: { top: '#4a2f8a', low: '#f08a5c', fogc: '#ffc46e', sunc: '#ffd98a', warm: '#fff0cc', shade: '#a183c4', fogk: .018, sun: [0, .13, -1], dark: 0, glow: 1.15 },
};
const c1 = new THREE.Color(), c2 = new THREE.Color();
function look(a, b = a, k = 0) { const p = LOOK[a], q = LOOK[b]; for (const n of ['top', 'low', 'fogc', 'sunc', 'warm', 'shade']) U[n].value.copy(c1.set(p[n]).lerp(c2.set(q[n]), k)); U.fogk.value = mix(p.fogk, q.fogk, k); U.dark.value = mix(p.dark, q.dark, k); U.sun.value.set(...p.sun.map((x, n) => mix(x, q.sun[n], k))); st.lens.glow.value = mix(p.glow, q.glow, k); }
let shake = 0;
function camera(t, from, to, k, fov = 36) { const p = from[0].clone().lerp(to[0], k), q = from[1].clone().lerp(to[1], k); p.x += Math.sin(t * .7) * .04; p.y += Math.sin(t * .9 + 1) * .03; if (shake > .001) { p.x += Math.sin(t * 91) * shake; p.y += Math.sin(t * 77 + 2) * shake; } const c = st.cam; c.fov = fov; c.position.copy(p); c.up.set(Math.sin(t * .5) * .008, 1, 0); c.lookAt(q); c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); }
const flash = (t, when, len = .35, col = '#fff6e0', top = .9) => { if (t >= when && t < when + len) { st.lens.flash.value = Math.max(st.lens.flash.value, top * (1 - (t - when) / len) ** 2); st.lens.fcol.value.set(col); } };
const hit = (t, when, k = .12) => { if (t >= when && t < when + .7) shake = Math.max(shake, k * (1 - (t - when) / .7) ** 2); };

// ---- words
let words = '';
const say = (s, x, y, size, t, a, b, o = {}) => { if (t < a || t > b) return; const k = pop((t - a) / .55), e = clamp((b - t) / .18), z = mix(1.7, 1, k); words += `<div class="${o.small ? 's' : ''}" style="left:${x}px;top:${y}px;font-size:${size}px;transform:translate(-50%,-50%) scale(${z.toFixed(4)});opacity:${(clamp((t - a) / .1) * e).toFixed(3)};color:${o.c || '#fff3d6'}">${s}</div>`; };

// ---- things that stand on the map
const list = []; const put = o => list.push(o);
// The land as it was in a year: trees that are still there, buildings, villages.
function world(y, { x, z, r = 16, hide = null, fresh = false, villages = true, build = true } = {}) {
  const s = years[Math.min(150, Math.floor(y))], cp = st.cam.position;
  for (const q of st.still) { if (Math.abs(q.x - x) > r || Math.abs(q.z - z) > r || (hide && hide.has(q.tile)) || (build && s.at[q.tile]) || (villages && s.v.some(v => v.tile === q.tile)) || (cp.y < 6 && q.z > cp.z - 4.2)) continue; // nothing right in front of the lens
    put({ n: q.n, x: q.x, z: q.z, s: q.s, turn: Math.sin(U.time.value * 1.3 + q.x * .8) * .018 }); }
  if (build) s.at.forEach((a, i) => { if (!a || (hide && hide.has(i))) return; const [bx, bz] = mid(i); if (Math.abs(bx - x) > r || Math.abs(bz - z) > r) return; const k = fresh ? pop((y - born[i + a.n]) / 5) : 1, god = A.COL[a.n]; put({ n: a.n, wave: god ? -.7 : 0, x: bx, z: bz + .25, y: wet(i) ? Math.sin(U.time.value * 2 + i) * .02 : 0, s: (god ? .88 : .98) * k, shadow: wet(i) ? 0 : 1 }); });
  if (villages) for (const v of s.v) { const [vx, vz] = mid(v.tile); if (Math.abs(vx - x) > r || Math.abs(vz - z) > r || (hide && hide.has(v.tile))) continue; put({ n: 'village' + (v.t < 0 || v.t > 2 ? 3 : v.t), x: vx, z: vz + .35, s: 1.45 }); }
}
const clouds = (t, n, y0, box, seed, a = .95, s = 1) => { const r = rng(seed); for (let k = 0; k < n; k++) { const q = 1 + Math.floor(r() * 3), sp = .1 + r() * .3; put({ n: 'cloud' + q, x: box[0] + r() * box[1] + t * sp, y: y0 + r() * 2.5, z: box[2] + r() * box[3], s: (.8 + r() * 1.2) * s, a, c: '#ffd9c4', ck: .25, shadow: 0, flip: r() < .5 }); } };
const dust = (x, z, t, when, n = 7, size = .3) => { const k = (t - when) / .7; if (k <= 0 || k >= 1) return; const r = rng(x * 31 + z * 7 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(), d = out(k) * (.45 + r() * .5); put({ n: 'dust', x: x + Math.cos(a) * d, z: z + .3 + Math.sin(a) * d * .45, y: .05 + r() * .2 * k, s: size * (.5 + r() * .5) * Math.min(1, k * 8) * (1 - k * k), a: 1, c: '#f6e6c4', ck: .8, kind: 2 }); } };
const sparks = (x, y, z, t, when, col, n = 22, up = 1.4) => { const k = (t - when) / 1.4; if (k <= 0 || k >= 1) return; const r = rng(when * 10 + x | 0); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = out(k) * (.6 + r() * 1.5), h = Math.sin(clamp(k * 1.15) * 3.14) * up * (.4 + r()) ; put({ n: 'star', x: x + Math.cos(a) * d, z: z + Math.sin(a) * d * .5, y: y + h, s: .1 + r() * .16, a: (1 - k) * 1.6, c: col, light: 1, kind: 2, turn: k * 3 + r() * 6, near: .5 }); } };
const pawn = (x, z, team, t, o = {}) => { const jump = o.jump || 0, w = o.walk ? Math.abs(Math.sin(t * 9 + x * 3)) * .1 : 0, sq = o.walk ? 1 + Math.sin(t * 18 + x * 6) * .05 : 1 + Math.sin(t * 3 + x * 4) * .025; put({ n: 'pop' + team, x, z, y: w + jump, s: (o.s || 1.9), sy: sq, sx: 2 - sq, turn: o.walk ? Math.sin(t * 9 + x * 3) * .09 : (o.turn || 0) }); };
const motes = (t, x, z, n, col, seed = 3) => { const r = rng(seed); for (let k = 0; k < n; k++) put({ n: 'glow', x: x + (r() - .5) * 12 + Math.sin(t * .6 + k) * .3, y: .2 + ((r() * 4 + t * (.15 + r() * .2)) % 4), z: z + (r() - .5) * 7, s: .035 + r() * .05, a: .6 + .4 * Math.sin(t * 3 + k), c: col, light: 1, kind: 2 }); };
const building = (n, x, z, t, when, s = 1.05) => { if (t < when - .9) return; if (t < when) { put({ n: 'site', x, z: z + .25, s: .95 * pop((t - when + .9) / .4), turn: Math.sin(t * 40) * .012 }); return; } const k = pop((t - when) / .6); put({ n, x, z: z + .25, s: s, sy: k, sx: 2 - Math.min(1.35, Math.max(.7, k)) }); dust(x, z, t, when); };

// ---- the title in 3D
let title;
async function makeTitle() {
  const f = await new Promise((ok, no) => window.opentype.load('fonts/title.ttf', (e, f) => e ? no(e) : ok(f)));
  const solid = (s, size, deep, col, edge) => { const sp = new THREE.ShapePath(), p = f.getPath(s, 0, 0, size); for (const c of p.commands) { if (c.type === 'M') sp.moveTo(c.x, -c.y); else if (c.type === 'L') sp.lineTo(c.x, -c.y); else if (c.type === 'Q') sp.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y); else if (c.type === 'C') sp.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y); }
    const shapes = sp.toShapes(false), mk = (grow, d) => { const g = new THREE.ExtrudeGeometry(shapes, { depth: d, bevelEnabled: true, bevelSize: size * (.012 + grow), bevelThickness: size * .03, bevelOffset: 0, bevelSegments: 4, curveSegments: 10 }); g.computeBoundingBox(); return g; }, grp = new THREE.Group(), face = mk(0, deep), back = mk(.034, deep * .5), b = face.boundingBox, cx = (b.min.x + b.max.x) / 2;
    const mat = (rgb, ink) => new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, rgb: { value: new THREE.Color(rgb) }, ink: { value: ink }, sweep: title_sweep }, vertexShader: 'varying vec3 n,p,l;void main(){n=normalize(mat3(modelMatrix)*normal);l=position;vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `uniform vec3 rgb,sunc,cam,low;uniform float ink,sweep;varying vec3 n,p,l;void main(){if(ink>.5){gl_FragColor=vec4(.12,.06,.13,1.);return;}vec3 v=normalize(cam-p),m=normalize(n),r=reflect(-v,m);float h=r.y*.5+.5;vec3 env=mix(vec3(.42,.17,.12),vec3(1.,.86,.5),smoothstep(.25,.7,h));env=mix(env,vec3(1.25,1.18,.95),smoothstep(.72,.95,h));float key=max(0.,dot(m,normalize(vec3(-.4,.8,.7))));vec3 c=rgb*(.42+.62*key)+env*rgb*.5;c=mix(c,vec3(.36,.13,.12),smoothstep(.7,.1,m.z)*.55*(1.-max(0.,m.y)));c+=vec3(1.,.9,.6)*pow(1.-max(0.,dot(m,v)),3.)*.35;c=min(c,vec3(1.15))*mix(vec3(1.,.62,.34),vec3(1.,.97,.9),smoothstep(-.05,.85,l.y));float s=l.x*.5+l.y*.5-sweep;c+=vec3(1.,.95,.75)*exp(-s*s*9.)*.95;gl_FragColor=vec4(c,1.);}` });
    const A1 = new THREE.Mesh(face, mat(col, 0)), B1 = new THREE.Mesh(back, mat(edge, 1)); A1.position.set(-cx, 0, 0); B1.position.set(-cx, 0, -deep * .32); A1.renderOrder = 21; B1.renderOrder = 20; A1.frustumCulled = B1.frustumCulled = false; grp.add(B1, A1); grp.wide = b.max.x - b.min.x; return grp; };
  title = { a: solid('Autokratoría', 1.5, .3, '#ffc23d', '#2b1928'), b: solid('150 years', .62, .16, '#fff0cf', '#2b1928') }; for (const k of ['a', 'b']) { title[k].visible = false; st.scene.add(title[k]); }
}
const title_sweep = { value: -9 };

// ---- the scenes
const ROADS = {}; let zoneFor = null;
const zone = (key, make) => { if (zoneFor !== key) { zoneFor = key; st.paintZone(null); make && make(); } };
const roadsOnMap = s => { const c = st.zone.getContext('2d'), near = i => [i % W < W - 1 ? i + 1 : -1, i + W < W * H ? i + W : -1]; c.setLineDash([]); c.lineCap = 'round'; const go = i => s.path[i] >= 0 || s.v.some(v => v.tile === i);
  for (const [col, w] of [[A.INK, 34], ['#ecd3a0', 23], [null, 8]]) for (let i = 0; i < W * H; i++) if (go(i)) for (const j of near(i)) if (j >= 0 && go(j) && (s.path[i] >= 0 || s.path[j] >= 0)) { const [x, y] = mid(i), [u, v] = mid(j), t = s.path[i] >= 0 ? s.path[i] : s.path[j]; c.strokeStyle = col || TEAM[t]; c.lineWidth = w; if (!col) c.setLineDash([1, 20]); c.beginPath(); c.moveTo(x * 100, y * 100); c.lineTo(u * 100, v * 100); c.stroke(); } c.setLineDash([]); st.zt.needsUpdate = true; };
const GODS = ['zeus', 'aphrodite', 'apollo', 'hermes', 'hephaestus', 'demeter', 'artemis', 'ares', 'dionysus', 'athena', 'themis', 'poseidon'], NAME = s => s[0].toUpperCase() + s.slice(1);
const FAN = [['forest', 0], 0];

function hero(t, k, god, team, spot, col, mood) { // one temple, seen from below, that slams into the ground on the beat
  const [x, z] = spot, T = t - k; look(mood); zone('none'); const hide = new Set(); for (let a = -2; a <= 2; a++) for (let b = -1; b <= 3; b++) hide.add(at(Math.floor(x) + a, Math.floor(z) + b));
  const drop = T < .06 ? (1 - T / .06) * 3 : 0; hit(t, k + .06, .16); flash(t, k + .06, .3, col, .55); camera(t, [V(x - 1.1, .55, z + 4.1), V(x, .9, z)], [V(x + .7, .85, z + 3.85), V(x, .92, z)], part(T, 0, 2), 40);
  world(60, { x, z: z - 6, r: 15, hide, villages: false, build: false }); put({ n: 'rays', x, y: 1.1, z: z - .6, s: .62, turn: T * .16, a: .28, c: col, light: 1, kind: 2, near: -2 }); put({ n: 'glow', x, y: 1.1, z: z - .4, s: 2.6, a: .34, c: col, light: 1, kind: 2, near: -1 });
  const sq = T > .06 ? 1 - .22 * Math.exp(-(T - .06) * 7) * Math.cos((T - .06) * 22) : 1.08; put({ n: god, wave: -.8, x, z, y: drop, s: 1.05, sy: sq, sx: 2 - sq }); dust(x, z + .1, t, k + .06, 16, .55); if (T > .06) put({ n: 'ring', x, y: 0, z: z + .1, s: out((T - .06) / .8) * 2.3, a: clamp(1 - (T - .06) / .8), c: col, light: 1, kind: 3 });
  for (let n = 0; n < 5; n++) { const p = [-1.75, -1.25, 1.3, 1.75, 2.15][n]; pawn(x + p, z + .75 + (n % 2) * .32, team, t, { jump: Math.abs(Math.sin((T * 2 + n * .23) * 3.14)) * .17 * clamp((T - .35) * 4), s: 2 }); }
  sparks(x, .3, z, t, k + .06, col, 16, 2); motes(t, x, z + .5, 34, col, k); return T;
}

const SHOTS = [
  [0, 4, t => { // over the sea at dawn, through the clouds
    look('dawn'); zone('none'); const k = part(t, 0, 4); camera(t, [V(33.5, 2.6, 52), V(35, 1.9, 36)], [V(35.6, 1.35, 37.4), V(36.4, .95, 28)], 1 - (1 - k) ** 1.5, 40);
    world(0, { x: 34, z: 25, r: 20 }); { const r = rng(4); for (let n = 0; n < 12; n++) { const s = n % 2 ? 1 : -1, z = 49 - n * 1.15; put({ n: 'cloud' + (1 + n % 3), x: 34.6 + s * (1.2 + r() * 1.5 + out(k * 1.5) * 5.5), y: .9 + r() * 1.1, z, s: 1 + r() * .5, c: '#ffd0b8', ck: .3, shadow: 0, flip: s < 0 }); } } clouds(t, 14, 5, [4, 62, 0, 14], 6, .85, 2.6);
    for (let n = 0; n < 3; n++) put({ n: 'boat', x: 33.2 + n * 2.4 + t * .12, z: 40 - n * 1.7, y: Math.sin(t * 2 + n) * .04, s: .95, turn: Math.sin(t * 1.6 + n) * .05, shadow: 0 });
    say('One sea', 960, 300, 170, t, .5, 2); say('Three cities', 960, 300, 170, t, 2, 3.9); } ],
  [4, 8, t => { // the people of Ithaca
    look('gold'); zone('i', () => {}); const T = t - 4, k = ease(T / 4); camera(t, [V(34.9, .5, 32.2), V(36.2, .55, 28.6)], [V(37.6, .85, 32.6), V(36.6, .6, 28.6)], k, 36);
    const hide = new Set([at(35, 29), at(36, 29), at(37, 29), at(35, 30), at(36, 30), at(37, 30), at(34, 29), at(38, 29), at(34, 30), at(38, 30)]); world(0, { x: 36, z: 23, r: 15, hide }); clouds(t, 10, 5, [8, 56, -4, 10], 6, .85, 2.4);
    for (let n = 0; n < 8; n++) { const go = clamp((T - .1 - n * .11) / .9), u = 36.5 + (n - 3.5) * .5, x = mix(36.5, u, ease(go)), z = mix(28.9, 30.1 + (n % 2) * .3, ease(go)); if (go > 0) pawn(x, z, 0, t, { walk: go < 1, s: 2.1 * pop((T - .1 - n * .11) / .35), jump: T > 2 ? Math.max(0, Math.sin((T * 2 - n * .12) * 3.14)) ** 2 * .22 : 0 }); }
    motes(t, 36.5, 29.5, 26, '#ffd98a'); say('Eight people', 960, 200, 150, t, 4.5, 6.2); say('One dream', 960, 200, 150, t, 6.25, 7.95); } ],
  [8, 12, t => { // building, one thing on every beat
    look('day'); zone('none'); const T = t - 8, k = ease(T / 4); camera(t, [V(33.6, 3.2, 33.6), V(36, .2, 28.4)], [V(39.4, 2.5, 33.4), V(36.7, .3, 28.6)], k, 38);
    const B = [['sawmill', 34.5, 28.5], ['hunt', 38.5, 28.5], ['farm', 35.5, 30.5], ['quarry', 38.4, 30.4], ['goldmine', 33.5, 30.4], ['agora', 36.95, 30.9], ['forge', 39.6, 29.5]]; const hide = new Set(); for (let a = 32; a < 41; a++) for (let b = 28; b < 33; b++) hide.add(at(a, b)); hide.delete(at(36, 28)); world(0, { x: 36, z: 25, r: 13, hide });
    B.forEach(([n, x, z], i) => { const w = 8.5 + i * .5; building(n, x, z, t, w, 1.12); hit(t, w, .025); if (t > w - .9 && t < w + .3) for (let m = 0; m < 3; m++) pawn(x + (m - 1) * .42 + .05, z + .62 + (m % 2) * .1, 0, t, { s: 1.7, jump: Math.abs(Math.sin(t * 12.566 + m)) * .14 }); });
    clouds(t, 8, 5, [8, 56, -4, 10], 6, .8, 2.4); say('Build', 960, 190, 190, t, 8.05, 9.9); say('Work together', 960, 190, 150, t, 10, 11.95); } ],
  [12, 18, t => { // two roads, one village
    look('dawn', 'gold', part(t, 15.5, 16.2)); zone('none'); const T = t - 12, near = T > 3, x = 37.5, z = 20.6;
    if (!ROADS.a) { ROADS.a = st.road([at(37, 26), at(37, 25), at(37, 24), at(36, 23), at(37, 22), at(37, 21)], 0); ROADS.b = st.road([at(43, 24), at(42, 24), at(41, 23), at(40, 22), at(39, 22), at(38, 21)], 1); }
    const win = 16, grow = ease(part(T, .1, 2.6)); ROADS.a.show.value = ROADS.a.len * grow; ROADS.b.show.value = ROADS.b.len * ease(part(T, 0, 2.75)); ROADS.a.m.visible = ROADS.b.m.visible = true;
    if (!near) camera(t, [V(38.2, 3.6, 29.6), V(38.4, .1, 23)], [V(38.2, 2.3, 26.4), V(38, .3, 20.6)], ease(T / 3), 42); else camera(t, [V(36.3, .7, 25.2), V(37.6, 1.5, 20.6)], [V(38.3, .95, 24.7), V(37.6, 1.5, 20.6)], ease(part(T, 3, 6)), 40);
    const hide = new Set(); for (let a = 35; a < 44; a++) for (let b = 20; b < 28; b++) hide.add(at(a, b)); world(0, { x: 37, z: 17, r: 13, hide }); const mine = t >= win; put({ n: 'village' + (mine ? 0 : 3), x, z: z + .1, s: 1.5 * (mine ? 1 + .14 * Math.exp(-(t - win) * 5) * Math.cos((t - win) * 18) : 1) });
    const walk = (R, team, k, o) => { for (let n = 0; n < 5; n++) { const u = clamp(k - .05 - n * .045), q = R.at(u), side = (n % 2 ? 1 : -1) * .13; if (!near) pawn(q.x + side, q.z + .05, team, t, { walk: u > .01 && k < 1, s: 1.75 }); else { const s = team ? 1 : -1, px = 37.6 + s * (1.05 + (n % 3) * .3), pz = 21.45 + Math.floor(n / 3) * .42 + (n % 2) * .12, w = t > win; pawn(px, pz, team, t, { s: 1.95, jump: w ? (team ? 0 : Math.abs(Math.sin(t * 6.283 + n * .5)) * .26) : Math.abs(Math.sin(t * 12.566 + n)) * .09, turn: w && team ? .12 * Math.sin(n * 3) : 0 }); } } }; walk(ROADS.a, 0, grow); walk(ROADS.b, 1, ease(part(T, 0, 2.75)));
    if (T > 2.4) [[36.6, 0, ease(part(t, 14.6, win))], [38.6, 1, ease(part(t, 14.6, 16.35)) * .96]].forEach(([fx, tm, up]) => { const lose = tm && t > win ? Math.max(0, 1 - (t - win) * 1.6) : 1, h = .5 + up * lose * 1.15, s = pop((T - 2.4) / .4); put({ n: 'pole', x: fx, z: z + .45, s: 1.08 * s }); put({ n: 'cloth' + tm, x: fx, y: h, z: z + .46, s: .95 * s, wave: 1, shadow: 0, near: .01 }); });
    if (t > win) { put({ n: 'ring', x, y: 0, z: z + .3, s: out((t - win) / 1) * 3, a: clamp(1 - (t - win)), c: '#8fdcff', light: 1, kind: 3 }); put({ n: 'beam', x: 36.65, z: z + .4, s: 1.3, sx: 1.4, a: .5 * clamp((t - win) * 6) * clamp(1.6 - (t - win)), c: '#6fd0ff', light: 1 }); } sparks(36.6, 1.5, z + .5, t, win, '#9fe2ff', 20, 1.4); sparks(x, .8, z + .4, t, win + .1, '#ffe08a', 14, 1.6); hit(t, win, .14); flash(t, win, .3, '#dff4ff', .7);
    clouds(t, 9, 5, [8, 56, -8, 10], 6, .85, 2.4); motes(t, x, 22, 20, '#ffd98a'); say('Race for every village', 960, 175, 125, t, 12.2, 14.9); say('First flag wins', 960, 130, 130, t, 16.02, 17.9, { c: '#9fe2ff' }); } ],
  [18, 20, t => { // the light goes out
    const k = ease(part(t, 18, 19.4)); look('gold', 'night', k); zone('none'); camera(t, [V(36.6, 1, 33.2), V(36.6, 1.2, 28)], [V(36.6, .7, 32), V(36.6, 2.3, 28)], ease((t - 18) / 2), 40); const hide = new Set([at(35, 29), at(36, 29), at(37, 29), at(35, 30), at(36, 30), at(37, 30), at(34, 29), at(38, 29), at(34, 30), at(38, 30)]); world(0, { x: 36, z: 23, r: 15, hide });
    for (let n = 0; n < 8; n++) pawn(36.5 + (n - 3.5) * .42, 29.9 + (n % 2) * .3, 0, t, { s: 2 }); clouds(t * 3, 16, 3.6, [6, 60, 8, 12], 9, k * .95, 2.2); say('Then call the gods', 960, 330, 140, t, 18.4, 19.95, { c: '#d9ccff' }); st.lens.flash.value = part(t, 19.75, 20) * .5; st.lens.fcol.value.set('#0a0620'); } ],
  [20, 22, t => { const T = hero(t, 20, 'zeus', 0, [36.5, 29.5], '#ffd45a', 'night'); [[.12, 0, 0, -.2, 2], [.3, 1, 1.7, -2.5, 2.2], [.62, 0, -2.4, -3.5, 2.4], [1.1, 1, .9, -4, 2.6], [1.5, 0, 0, -.2, 2]].forEach(([w, n, dx, dz, s]) => { const a = T - w; if (a > 0 && a < .26) put({ n: 'bolt' + n, x: 36.5 + dx, z: 29.5 + dz, s: s * .8, a: (a < .06 || (a > .1 && a < .18)) ? 1.3 : .35, c: '#e6dcff', light: 1, flip: dx > 0 }); }); flash(t, 20.62, .2, '#cbb8ff', .3); flash(t, 21.5, .25, '#fff', .6); say('Zeus', 960, 965, 170, t, 20.15, 21.98, { c: '#ffd45a' }); } ],
  [22, 24, t => { const T = hero(t, 22, 'poseidon', 0, [40.5, 27.5], '#4fe0ea', 'dawn'); const r = rng(3); for (let n = 0; n < 150; n++) { const a = r() * 6.283, q = clamp((T - .1 - r() * .7) / (.7 + r() * .4)), h = q > 0 && q < 1 ? Math.sin(q * 3.14) : 0, d = 1.2 + r() * .5 + q * (.5 + r()); if (h > 0) put({ n: 'dust', x: 40.5 + Math.cos(a) * d, y: h * (.7 + r() * 1.7), z: 27.5 + Math.sin(a) * d * .5, s: .05 + r() * .1, a: .95, c: r() < .5 ? '#e9fbff' : '#5cd3f0', ck: 1, kind: 2 }); } say('Poseidon', 960, 965, 170, t, 22.15, 23.98, { c: '#7ff0f5' }); } ],
  [24, 26, t => { const T = hero(t, 24, 'aphrodite', 2, [7.5, 29.8], '#ff9cc4', 'gold'), r = rng(12); for (let n = 0; n < 60; n++) { const y = 3.2 - ((r() * 3.4 + T * (.5 + r() * .5)) % 3.4); put({ n: 'petal', x: 7.5 + (r() - .5) * 7 + Math.sin(t * 2 + n) * .3, y, z: 29.8 + (r() - .5) * 4, s: .1 + r() * .1, turn: t * 2 + n, c: '#ff8fb8', ck: .9, kind: 2 }); } say('Aphrodite', 960, 965, 170, t, 24.15, 25.98, { c: '#ffb3d0' }); } ],
  [26, 28, t => { const T = hero(t, 26, 'ares', 1, [22.5, 6.6], '#ff6a3c', 'night'), r = rng(5); for (let n = 0; n < 70; n++) { const y = (r() * 4 + T * (1 + r())) % 4; put({ n: 'glow', x: 22.5 + (r() - .5) * 8 + Math.sin(t * 3 + n) * .2, y, z: 6.6 + (r() - .5) * 4, s: .05 + r() * .07, a: 1.2, c: '#ff8a3c', light: 1, kind: 2 }); } say('Ares', 960, 965, 170, t, 26.15, 27.98, { c: '#ff8a5c' }); } ],
  [28, 32, t => { // all twelve
    look('gold'); zone('none'); const T = t - 28, k = T / 4, z = 29.6; camera(t, [V(15.5, 1.5, 35.4), V(17, 1.1, z)], [V(30, 1.9, 36.2), V(28.5, 1.15, z)], ease(k), 44); const hide = new Set(); for (let a = 8; a < 40; a++) for (let b = 28; b < 34; b++) hide.add(at(a, b)); world(0, { x: 23, z: 21, r: 20, hide, villages: false });
    GODS.forEach((n, i) => { const x = 12.5 + i * 1.95, w = 28 + i * .22, q = pop((t - w) / .6); if (t < w) return; put({ n: 'glow', x, y: .9, z: z - .4 - (i % 2) * .5, s: 1.5, a: .35, c: A.COL[n], light: 1, kind: 2, near: -.3 }); put({ n, wave: -.7, x, z: z - (i % 2) * .5, s: .86, sy: q, sx: 2 - Math.min(1.3, Math.max(.7, q)) }); dust(x, z - (i % 2) * .5, t, w, 7, .35); });
    for (let n = 0; n < 26; n++) pawn(12.6 + n * .87, z + 1.05 + (n % 3) * .3, n % 3, t, { s: 1.8, jump: Math.abs(Math.sin(t * 6.283 + n)) * .16 }); clouds(t, 12, 5, [-10, 80, -8, 12], 6, .85, 2.6); say('Twelve gods', 960, 175, 170, t, 28.2, 30); say('Every temple changes the game', 960, 175, 100, t, 30.05, 31.95); } ],
  [32, 38.5, t => { // a whole match from above
    const T = t - 32, y = 150 * clamp(T / 5.6) ** .9, s = years[Math.floor(y)]; look('day', 'gold', part(T, 3.5, 6)); U.fogk.value = .0075; zone('m' + Math.floor(y), () => { st.paintZone(s.own.map(o => o < 0 ? undefined : o)); roadsOnMap(s); }); st.zonek.value = 1; const a = mix(-.3, .3, ease(T / 6.5)); camera(t, [V(17, 25, 45), V(22, 0, 18.5)], [V(27, 20, 41), V(22, 0, 18.5)], ease(T / 6.5), 44);
    world(y, { x: 22, z: 18, r: 40, fresh: true }); s.v.forEach((v, n) => { const before = years[Math.max(0, Math.floor(y) - 7)].v[n]; if (before.t !== v.t) { const [x, z] = mid(v.tile), c = TEAM[v.t] || '#fff'; put({ n: 'beam', x, z: z + .3, s: 1.5, sx: 1.6, a: .8, c, light: 1 }); put({ n: 'glow', x, y: .8, z: z + .3, s: 1.8, a: .8, c, light: 1, kind: 2 }); } });
    words += `<div style="left:960px;top:118px;font-size:120px;transform:translate(-50%,-50%)">Year ${Math.floor(y)}</div>`;
    const top = Math.max(...s.p, 1); s.p.forEach((p, n) => { const w = 90 + 330 * p / Math.max(300, top); words += `<div class="s" style="left:70px;top:${850 + n * 62}px;height:46px;width:${w}px;background:${TEAM[n]};border:5px solid #2b1928;border-radius:9px"></div><div class="s" style="left:${w + 96}px;top:${852 + n * 62}px;font-size:40px">${s.names[n]} ${p}</div>`; }); } ],
  [38.5, 41, t => { // everybody
    look('gold'); zone('none'); const T = t - 38.5; camera(t, [V(35.6, .75, 36.1), V(36.4, 1.15, 29.6)], [V(37.3, .8, 35.6), V(36.6, 1.15, 29.6)], ease(T / 2.5), 38); const hide = new Set(); for (let a = 32; a < 42; a++) for (let b = 28; b < 34; b++) hide.add(at(a, b)); hide.delete(at(36, 28)); world(0, { x: 36, z: 23, r: 15, hide });
    [0, 1, 2].forEach(m => { const x = 36.5 + (m - 1) * 2.1; put({ n: 'pole', x, z: 29.3, s: 1.05 }); put({ n: 'cloth' + m, x, y: 1.62, z: 29.31, s: .95, wave: 1, shadow: 0, near: .01 }); for (let n = 0; n < 5; n++) pawn(x + (n - 2) * .38, 30.2 + (n % 2) * .35, m, t, { s: 2, jump: Math.abs(Math.sin((t * 2 + m / 3 + n * .06) * 3.14)) ** 3 * .16 }); }); clouds(t, 10, 5, [8, 56, -4, 10], 6, .85, 2.4); motes(t, 36.5, 30, 24, '#ffd98a');
    say('Up to 9 players', 960, 125, 130, t, 38.55, 39.72); say('Or beat the bots', 960, 125, 130, t, 39.78, 40.95); } ],
  [41, 47, t => { // the name
    look('dawn'); zone('none'); const T = t - 41, k = 1 - (1 - part(T, 0, 6)) ** 2; camera(t, [V(35.4, 1.5, 41.6), V(36.5, 2.0, 30)], [V(36.5, 1.75, 42.6), V(36.5, 2.1, 30)], k, 38); world(0, { x: 36, z: 22, r: 18 }); clouds(t, 14, 5, [4, 62, 0, 14], 6, .9, 2.6); 
    put({ n: 'rays', x: 36.5, y: 3, z: 30, s: 1.25, turn: T * .07, a: .32 * clamp(T * 3), c: '#ffc36a', light: 1, kind: 2, near: -6 }); const a = title.a, b = title.b, p = T < .08 ? 1 - T / .08 : 0; a.visible = true; a.scale.setScalar(.98 * (1 + p * 2.2 - (T > .08 ? .06 * Math.exp(-(T - .08) * 6) * Math.cos((T - .08) * 24) : 0))); a.position.set(36.5, 2.55, 33.5 + p * 4); a.rotation.set(-.06, Math.sin(T * .55 - 1) * .13, 0);
    b.visible = T > 1; const q = pop((T - 1) / .6); b.scale.setScalar(1.3 * Math.max(.001, q)); b.position.set(36.5, 1.45, 33.8); b.rotation.set(-.06, Math.sin(T * .55 - 1) * .13, 0); title_sweep.value = -4 + ((T - 1.3) * 5); hit(t, 41.08, .2); flash(t, 41.08, .45, '#fff2cf', .85); sparks(36.5, 2.4, 34.2, t, 41.08, '#ffe08a', 60, 2.4); sparks(34, 1.6, 34.4, t, 42, '#ffe08a', 24, 1.4); sparks(39, 1.6, 34.4, t, 42, '#ffe08a', 24, 1.4); motes(t, 36.5, 36, 40, '#ffd98a');
    for (let n = 0; n < 2; n++) put({ n: 'boat', x: 32.2 + n * 8.6 + t * .05 - 2, z: 37.6 + n * .4, y: Math.sin(t * 2 + n) * .04, s: 1, turn: Math.sin(t * 1.6 + n) * .05, shadow: 0, flip: !!n });
    say('Play free in your browser', 960, 935, 66, t, 43, 47.5, { small: 1 }); } ],
];
export async function ready() { await document.fonts.load('80px T'); await document.fonts.load('80px R'); await st.init(MAP.map(m => /forest|gold|lime/.test(m) ? 'plain' : m)); st.map = MAP; st.still = []; const m = st.map; st.trees(); await makeTitle(); }
export function frame(t) {
  U.time.value = t; list.length = 0; words = ''; shake = 0; st.lens.flash.value = 0; st.zonek.value = 0; st.lens.tilt.value = .8; if (title) title.a.visible = title.b.visible = false; if (ROADS.a) ROADS.a.m.visible = ROADS.b.m.visible = false;
  const s = SHOTS.find(s => t >= s[0] && t < s[1]) || SHOTS.at(-1); s[2](t); st.draw(list); st.render(); $('#txt').innerHTML = words; $('#black').style.opacity = Math.max(1 - t / .6, (t - 46.2) / .8, 0); return list.length;
}
window.ready = ready().then(() => { window.frame = frame; return LONG; });
