// Pechos, the unluckiest pop of Greece. He visits all twelve gods, and every visit ends badly.
// Every god leaves him with one more plaster (the number behind his name), so by the last one he is a wreck.
import { clamp, mix, ease, part } from './stage.js';
export default ({ sprite, sparks, hit, V }) => {
  const he = (face, x, y, z, s = .82, o = {}) => sprite('x-pop-' + face, x, y, z, s, { wave: -.9, ...o });
  // tumbles around his own middle, not around his feet
  const roll = (face, x, y, z, a, s = .82, o = {}) => he(face, x + Math.sin(a) * .55 * s, y + (1 - Math.cos(a)) * .55 * s, z, s, { turn: a, ...o });
  const hop = (T, k = .08) => Math.abs(Math.sin(T * 9)) * k, wob = (z, k = .3) => k * Math.exp(-z * 8) * Math.cos(z * 24);
  const dizzy = (x, y, z, T, s = .42) => { for (let n = 0; n < 5; n++) { const a = T * 7 + n * 1.257; sprite('star', x + Math.cos(a) * s, y + Math.sin(a) * .1, z + Math.sin(a) * .15, .15, { c: '#ffe04a', ck: 1, kind: 2, turn: a }); } };
  const splash = (x, y, z, k, c, n = 14) => { if (k <= 0 || k >= 1) return; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.6; sprite('x-drop', x + Math.sin(a) * k * 1.3, y + Math.cos(a) * (.5 + i % 3 * .3) * 4 * k * (1 - k), z, .3 + (i % 3) * .12, { a: clamp((1 - k) * 3), c, ck: .9 }); } };
  const arc = (a, b, k, up) => [mix(a[0], b[0], k), mix(a[1], b[1], k) + Math.sin(k * 3.1416) * up, mix(a[2], b[2], k)];
  return {
    aphrodite(T, t, A) { // he falls in love, and then he falls down the stairs
      const at = k => [Math.sin(k * 5.2 + .4) * 1.15 * (1 - k), -2.6 + k * 2.62, 6.4 - k * 5.6], S = 1.75;
      if (T < S) { const [x, y, z] = at(mix(.5, .86, ease(T / 1.35))); he(T > 1.3 ? 'love' : 'hi1', x, y + (T < 1.35 ? hop(T * 1.4, .1) : 0), z + .12, .62, { near: .3, turn: T > 1.5 ? -(T - 1.5) * 1.4 : 0 }); if (T > 1.3) for (let n = 0; n < 4; n++) { const q = ((T - 1.3) * 1.6 + n / 4) % 1; sprite('x-heart', x + Math.sin(n * 2.6 + q * 4) * .3, y + .75 + q * .7, z + .1, .26 * (1 - q * .5), { near: .4, a: 1 - q }); } }
      else { const q = (T - S) / 1.2, [x, y, z] = at(mix(.86, .5, q ** 1.3)); roll('no1', x + q * .35, y + Math.abs(Math.sin(q * 12.5)) * .32, z + .15, -q * 15, .62, { near: .5 }); [0, 1, 2, 3].forEach(n => hit(t, A + S + .15 + n * .3, .025)); }
    },
    apollo(T, t) { // too long in the sun
      const x = 2.62, y = -.42 + Math.sin(t * 1.6 + 1) * .05, z = .9, S = 1.45, q = T - S; sprite('x-isle', x, y, z - .1, .62);
      if (q < 0) he('cool', x, y + .02 + hop(T, .05), z, .92, { turn: Math.sin(T * 6) * .07 }); else { he('burnt', x + Math.sin(T * 70) * .015, y + .02, z, .92, { sy: 1 + wob(q), sx: 1 - wob(q) * .6 }); for (let n = 0; n < 9; n++) { const k = (q * 1.5 + n / 9) % 1, s = n % 2 ? 1 : -1; if (q * 1.5 > k - .01) sprite('dust', x + s * (.28 + k * .5), y + .85 + k * .75, z + .02, .12 + k * .26, { a: (1 - k) * .9, c: '#ffffff', ck: 1, kind: 2 }); } }
      sprite('beam', x, y, z - .05, 1.1, { sx: 1.7, a: .22 + clamp(T / S) * .5, c: '#ffd24a', light: 1 });
    },
    hermes(T, t) { // he is not a letter
      const home = [2.35, -.42, 1.3], G = 1.75, y = home[1] + Math.sin(t * 1.4) * .04, bird = 'x-crow' + Math.floor(t * 9) % 2; sprite('x-isle', home[0], y, home[2] - .1, .66);
      if (T < G) he(T > 1.45 ? 'no3' : 'hi3', home[0], y + .02 + hop(T), home[2], .8);
      const q = (T - G) / 1.25, p = T < G ? arc([5.2, 2.6, 1.6], [home[0], y + .86, 1.5], ease(part(T, .95, G)), -.2) : arc([home[0], y + .86, 1.5], [-3.7, 1.7, 1.2], q, .45); if (T > .95) sprite(bird, p[0] + .42, p[1] + Math.sin(t * 18) * .04, p[2], 1, { flip: true });
      if (T >= G) roll('no3', p[0] + .02, p[1] - .82, p[2] - .05, Math.sin(T * 15) * .35, .8);
    },
    hephaestus(T) { // the hammer does not look where it goes
      const x = 1.3, S = 1.1, q = T - S; if (q < 0) { const k = ease(part(T, .2, .8)); if (T > .2) he(T > .86 ? 'no3' : 'hi3', mix(1.72, x, k), .0 + hop(T, .12), .25, .78, { turn: T > .86 ? Math.sin(T * 60) * .03 : 0 }); }
      else { he('flat', x, .0, .42, .86, { sy: 1 + wob(q, .5), sx: 1 - wob(q, .25) }); if (q > .3) dizzy(x, .5, .45, T); }
    },
    demeter(T, t) { // the harvest grows fast here. Very fast
      const x = 1.4, b = Math.sin(t * 1.5) * .05, S = .8, q = T - S, g = q > 0 ? 1 - Math.exp(-q * 9) * Math.cos(q * 14) : 0; if (g) sprite('x-ear', x, b - .08, .5, .86 * Math.max(.02, g), { sx: 1.35 });
      if (q < 0) he(q > -.18 ? 'no4' : 'hi4', x + (q > -.18 ? Math.sin(T * 90) * .02 : 0), b + hop(T), .55, .8); else { const y = .88 * g + Math.abs(Math.sin(q * 7.8)) * .42; roll('no4', x, b + y, .55, q * 8, .66); if (q < .4) for (let n = 0; n < 6; n++) sprite('dust', x + (n - 2.5) * .22 * (1 + q * 3), b + q * .6, .6, .25, { a: 1 - q * 2.5, c: '#a8703e', ck: .8, kind: 2 }); }
    },
    artemis(T, t) { // a stag made of stars has real antlers
      const b = Math.sin(t * 1.4) * .04, home = [-2.3, .68 + b, .3], S = .85, q = T - S, u = T / S, sx = T < S ? mix(-6.2, -3.05, u) : mix(-3.05, 5.6, q / 1.05), sy = .52 + b + Math.abs(Math.sin(T * 9)) * .14 + (q > 0 ? Math.sin(clamp(q) * 3.14) * .2 : 0);
      sprite('x-stag', sx, sy, .42, .85, { turn: .12 - Math.sin(T * 9) * .12, wave: -1 }); for (let k = 1; k < 10; k++) sprite('star', sx - .5 - k * .24, sy + Math.sin(k * 2 + t * 5) * .16 + .1, .4, .17 * (1 - k / 11), { a: 1 - k / 10, c: '#9fd8ff', light: 1, kind: 2 });
      if (q < 0) he(q > -.2 ? 'no4' : 'hi4', home[0], home[1] + hop(T, .05), home[2], .74); else { const j = Math.max(0, .3 * Math.sin(clamp(q / .35) * 3.14)); roll('no4', sx + .8, sy + .5 + j, .4, q < .35 ? -q * 18 : -6.283 + Math.sin(T * 16) * .3, .66); }
    },
    ares(T) { // under a rain of arrows
      const x = 1.42, b = Math.abs(Math.sin(T * 6.283)) * .06, S = [.72, 1.05, 1.2, 1.35, 1.5], spots = [[.24, .3, .5], [.2, .82, .75], [-.22, .5, 2.5], [.26, .55, .25], [-.18, .88, 2.2]], q = T - S[0], y = b + .06 + (q > 0 ? Math.abs(Math.sin(q * 9)) * .42 * Math.exp(-q * .9) : hop(T, .06)); he(q > 0 ? 'no5' : 'hi5', x + (q > 0 ? Math.sin(T * 40) * .02 : 0), y, .55, .84);
      S.forEach((w, n) => { const [dx, dy, a] = spots[n], k = clamp((T - w + .16) / .16), far = (1 - k) * 4.5, c = Math.cos(a), s = Math.sin(a); if (T > w - .16) sprite('x-arrow', x + dx * .85 + c * (.36 + far), y + dy * .85 + s * (.36 + far) - (k < 1 ? 0 : 0), .6 - n * .004, .55, { turn: a + 3.1416 + (k === 1 ? Math.sin((T - w) * 50) * .2 * Math.exp(-(T - w) * 7) : 0) }); });
    },
    dionysus(T, t) { // he wanted a small sip
      const S = .8, q = T - S, x = 1.22, b = Math.sin(t * 3 + 1) * .03; if (q < 0) { const [px, py, pz] = arc([2.05, -.22, .02], [x, -.55, .04], ease(part(T, .42, S)), 1.25); if (T < .42) he('hi5', 2.0, -.24 + hop(T, .06), .02, .74); else roll('hi5', px, py, pz, part(T, .42, S) * 5.6, .74, { a: 1 }); }
      else { const up = 1 - Math.exp(-Math.max(0, q - .3) * 7) * Math.cos(Math.max(0, q - .3) * 13); if (q > .3) { he('wine', x, -1.42 + up * .52 + b, .05, .9, { turn: Math.sin(t * 5) * .1, near: -.2 }); if (q > .55) for (let n = 0; n < 4; n++) { const k = ((q - .55) * 1.4 + n / 4) % 1; sprite('x-bubble', x + .2 + Math.sin(k * 7 + n) * .12, .05 + k * .9, .12, .1 + k * .16, { a: 1 - k, kind: 2 }); } } splash(x, -.5, .2, q / .7, '#e0408c'); }
    },
    athena(T, t) { // knowledge is heavy
      const x = 1.55, b = Math.sin(t * 1.5) * .04, S = .9, q = T - S, y = b + .02; if (q < 0) he(T > .66 ? 'no6' : 'hi6', x, y + hop(T, .05), .4, .82); else he('flat', x, y, .42, .8, { sy: 1 + wob(q, .4) });
      const by = q < 0 ? 4.4 - 4.05 * part(T, .5, S) ** 2 : .24 + Math.abs(Math.sin(q * 12)) * .2 * Math.exp(-q * 6); if (T > .5) sprite('x-tome', x, y + by, .45, .92, { turn: q < 0 ? (S - T) * .8 : .07 * Math.exp(-q * 5) * Math.sin(q * 30) - .05 }); if (q > 0) { for (let n = 0; n < 5; n++) sprite('x-page', x + (n - 2) * .42 * (1 + q), y + .3 + q * (1.3 + n % 2 * .6) - q * q * .8, .5, .24, { turn: q * 4 + n, a: clamp(2 - q * 1.7) }); if (q > .25) dizzy(x, y + 1.02, .5, T, .5); }
    },
    themis: null, // his weight belongs to the scales themselves: see shots.js
  };
};
