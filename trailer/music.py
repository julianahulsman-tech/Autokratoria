# The music and every sound, made from numbers: python3 music.py OUT.wav. 120 beats a minute, so a bar is 2 seconds.
import numpy as np, sys, wave
R = 48000; LONG = 63; N = R * (LONG + 1); rnd = np.random.default_rng(7); dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12); tt = lambda s: np.arange(int(s * R)) / R
def add(t, x, vol=1, pan=0, room=.3):
    i = int(t * R); x = x[:max(0, N - i)]; s = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * vol; dry[i:i + len(x)] += s; wet[i:i + len(x)] += s * room
def filt(x, lo, hi, soft=1.5): # keeps only the sound between two pitches
    n = len(x); f = np.fft.rfftfreq(2 * n, 1 / R); g = 1 / (1 + (f / hi) ** (2 * soft)) * (1 - 1 / (1 + (f / max(lo, 1)) ** (2 * soft))); return np.fft.irfft(np.fft.rfft(x, 2 * n) * g)[:n]
def pluck(m, s=1.6, bright=.5): # a string of a lyre
    p = R / hz(m); k = int(p); b = rnd.uniform(-1, 1, k); b = b * bright + np.roll(b, 1) * (1 - bright); out = np.empty(int(s * R)); q = b.copy(); n = 0
    while n < len(out): e = min(k, len(out) - n); out[n:n + e] = q[:e]; q = .4985 * (q + np.roll(q, -1)); n += k
    return filt(out, 60, 7000) * np.minimum(1, tt(s)[:len(out)] * 400) * np.exp(-tt(s) * 1.2)
def saw(f, s, det=0): t = tt(s); return 2 * ((t * f * (1 + det) + rnd.random()) % 1) - 1
def strings(m, s, a=.06, hi=2600): x = sum(saw(hz(m), s, d) for d in (-.004, -.0015, .002, .0045)) / 4; t = tt(s); return filt(x, 80, hi) * np.minimum(1, t / a) * np.minimum(1, (s - t) / .08)
def brass(m, s): # opens up and then falls back
    t = tt(s); x = sum(saw(hz(m), s, d) for d in (-.002, .0, .0025)) / 3; k = np.exp(-t * 2.2); return (filt(x, 60, 700) * (1 - k) + filt(x, 60, 3400) * k) * np.minimum(1, t / .02) * np.minimum(1, (s - t) / .15)
def choir(m, s, a=.35):
    t = tt(s); x = sum(saw(hz(m) * 1, s, d) for d in (-.006, -.002, .003, .007)) / 4 * (1 + .02 * np.sin(2 * np.pi * 5.2 * t)); return (filt(x, 480, 820, 3) + .55 * filt(x, 1000, 1350, 3) + .2 * filt(x, 2500, 3100, 3)) * 2.2 * np.minimum(1, t / a) * np.minimum(1, (s - t) / .3)
def drum(f=62, s=.9, snap=.35): t = tt(s); return np.sin(2 * np.pi * (f * t + f * 1.2 * (1 - np.exp(-t * 28)) / 28)) * np.exp(-t * 5.5) + filt(rnd.normal(size=len(t)), 150, 2200) * np.exp(-t * 38) * snap * 2
def boom(s=2.6): t = tt(s); return np.sin(2 * np.pi * (36 * t + 70 * (1 - np.exp(-t * 14)) / 14)) * np.exp(-t * 1.9) * 1.2 + filt(rnd.normal(size=len(t)), 40, 900) * np.exp(-t * 5) * 1.3
def noise(s, lo, hi, dec): t = tt(s); return filt(rnd.normal(size=len(t)), lo, hi) * np.exp(-t * dec)
def shaker(): return noise(.09, 5000, 12000, 55)
def clap(): return sum(np.pad(noise(.25, 900, 4000, 30), (int(d * R), 0))[:int(.25 * R)] for d in (0, .011, .023))
def bell(m, s=2): t = tt(s); return sum(np.sin(2 * np.pi * hz(m) * k * t) * np.exp(-t * d) * v for k, d, v in ((1, 2, 1), (2.76, 4, .5), (5.4, 7, .3), (8.9, 11, .15)))
def swell(s, lo=300, hi=6000): t = tt(s); x = rnd.normal(size=len(t)); k = (t / s) ** 2.6; return (filt(x, lo, hi * .3) * (1 - k) + filt(x, lo, hi) * k) * k
def clang(): t = tt(.7); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((1180, 9), (1873, 13), (2971, 17), (4210, 24))) * .4
def cymbal(s=2.5): return noise(s, 3500, 13000, 2)
def thunder(): t = tt(3); x = filt(rnd.normal(size=len(t)), 30, 260) * 3 * (np.exp(-t * 1.3) * (1 + .7 * np.sin(t * 23) * np.sin(t * 7.1))); return x + noise(3, 800, 7000, 16) * 1.4

DM, BB, F, C, GM, A7 = (50, 53, 57), (46, 50, 53), (41, 45, 48), (48, 52, 55), (43, 46, 50), (45, 49, 52)
def pad(t, ch, s=2, v=.1, sing=0):
    for n, m in enumerate(ch): add(t, strings(m + 12, s + .1, .15), v, (n - 1) * .5, .5); sing and add(t, choir(m + 12, s + .15), sing, (1 - n) * .6, .8)
    add(t, strings(ch[0] - 12, s + .05, .03, 500), v * 2.2, 0, .1)
def arp(t, ch, s=2, step=.25, v=.3, up=24):
    seq = [0, 1, 2, 1, 0, 2, 1, 2]; [add(t + k * step, pluck(ch[seq[k % 8]] + up + (12 if k % 8 == 5 else 0)), v * (1 if k % 4 == 0 else .72), .35 * (-1) ** k, .45) for k in range(int(s / step))]
def ost(t, ch, s=2, v=.13): [add(t + k * .125, strings(ch[0] + (0, 12, 7, 12)[k % 4] + 12, .13, .008, 3200), v * (1.35 if k % 4 == 0 else .8), -.4, .2) for k in range(int(s / .125))]
def beat(t, s=2, v=.55): # low, low-high, with a shaker
    for k in range(int(s / .25)):
        q = k % 8
        if q in (0, 3, 4): add(t + k * .25, drum(58), v * (1 if q == 0 else .72), 0, .2)
        if q in (2, 6): add(t + k * .25, drum(105, .5, .6), v * .55, .25, .3)
        add(t + k * .25, shaker(), .14, .4, .1); add(t + k * .25 + .125, shaker(), .07, -.4, .1)
def tune(notes, t, f, v): 
    for at, m, s in notes: f(t + at, m, s, v)
horn = lambda t, m, s, v: (add(t, brass(m, s), v, -.15, .45), add(t, brass(m - 12, s), v * .7, .15, .4))
lyre = lambda t, m, s, v: (add(t, pluck(m, 2, .7), v, .1, .5), add(t + .006, pluck(m + 12, 1.4, .8), v * .3, -.2, .5))
def impact(t, v=1): add(t, boom(), v, 0, .3); add(t, drum(50, 1.2, .8), v * .9, 0, .3); add(t, cymbal(), .16 * v, .2, .5); add(t, noise(.35, 200, 5000, 14), .4 * v, 0, .5)
THEME = [(0, 74, .75), (.75, 77, .25), (1, 81, .9), (2, 79, .5), (2.5, 77, .5), (3, 74, .9), (4, 77, .75), (4.75, 79, .25), (5, 81, .9), (6, 84, .5), (6.5, 79, .5), (7, 81, .95)]

# 0-4 the sea   4-8 the people
add(0, noise(9, 200, 1600, .12) * (.55 + .45 * np.sin(tt(9) * 1.9 - 1.2)), .1, 0, .3); pad(0, DM, 2, .06, .05); pad(2, BB, 2, .07, .07); arp(0, DM, 2, .25, .2); arp(2, BB, 2, .25, .24)
for t in (.5, 2): add(t, boom(1.8), .28, 0, .4); add(t, bell(74, 2.5), .05, .2, .8)
arp(4, DM, 2); arp(6, C, 2); pad(4, DM, 2, .06); pad(6, C, 2, .07, .05); tune(THEME[:6], 4, lyre, .42)
for k in range(8): add(4.1 + k * .11, bell(74 + (0, 3, 5, 7, 10, 12, 15, 17)[k], .5), .05, (k - 3.5) / 5, .4); add(4 + k * .5, drum(58, .7, .2), .3, 0, .2)
add(6.5, swell(1.5), .16, 0, .3)
# 8-12 building: a hammer on every beat
for n, ch in enumerate((DM, F)): beat(8 + 2 * n); arp(8 + 2 * n, ch, 2, .25, .26); pad(8 + 2 * n, ch, 2, .07)
tune(THEME[6:], 8, lyre, .4)
for k in range(7): add(8.5 + k * .5, clang(), .2, (k % 3 - 1) * .5, .4); add(8.5 + k * .5, drum(75, .5, 1), .4, 0, .2); add(8.25 + k * .5, clang(), .07, (k % 3 - 1) * .5, .4)
# 12-18 the race
for n, ch in enumerate((DM, BB, GM, A7)): d = 1 if n > 1 else 2; t = (12, 14, 16, 17)[n]; ost(t, ch, d, .16); beat(t, d, .65); pad(t, ch, d, .08)
for k in range(16): add(15 + k / 16, drum(90, .3, .7), .12 + .025 * k, 0, .2)
add(14.6, swell(1.4), .3, 0, .3); impact(16, .9); [horn(16, m, 1.9, .2) for m in (65, 69, 74)]; add(16.05, noise(1.8, 700, 3000, 1.3) * (1 + .4 * np.sin(tt(1.8) * 37)), .13, 0, .6)
# 18-20 it gets dark
add(18, strings(26, 2, .5, 300), .5, 0, .3); add(18, choir(50, 2, .8), .16, -.3, .9); add(18, choir(57, 2, 1), .12, .3, .9); add(18.05, thunder(), .16, .4, .6); add(18.3, swell(1.68), .42, 0, .4); [add(18 + k * .5, drum(45, 1, .1), .5, 0, .4) for k in (0, 1, 2)]
# 20-48 the gods: three seconds for the first four, then two for each. Every one has a sound of its own
t = 20
for n, (ch, top, d) in enumerate(((DM, 74, 3), (BB, 77, 3), (F, 81, 3), (C, 79, 3), (DM, 74, 2), (F, 77, 2), (GM, 79, 2), (A7, 76, 2), (BB, 77, 2), (C, 79, 2), (GM, 82, 2), (A7, 81, 2))):
    soft = n in (1, 5, 6); impact(t + .05, .55 if soft else .95); pad(t, ch, d, .09, .15); ost(t, ch, d, .09 if soft else .14)
    if not soft: [horn(t + .05, q + 12, 1.0, .16) for q in ch]
    if n < 4: arp(t, ch, d, .25, .2); lyre(t + 1, top, 1, .3); lyre(t + 1.5, top + 3, 1, .3); lyre(t + 2, top + 5, 1, .3); [add(t + q, drum(60), .4, 0, .2) for q in (1, 1.5, 2, 2.5, 2.75)]
    else: beat(t, d, .5 if soft else .66); arp(t, ch, d, .125, .13)
    add(t + d - .55, swell(.55), .2, 0, .2); t += d
tune(THEME, 32, horn, .17); tune(THEME, 40, horn, .2)
add(20.06, thunder(), .5, -.4, .5); add(20.35, thunder(), .25, .5, .6); add(21.25, thunder(), .4, .4, .5)
# Pechos: struck by lightning, then a wave throws him against the camera
def slide(a, b, s): t = tt(s); f = a * (b / a) ** (t / s); return np.sin(2 * np.pi * np.cumsum(f) / R + .5 * np.sin(t * 38)) * np.minimum(1, t / .02) * np.minimum(1, (s - t) / .05)
def buzz(s): t = tt(s); return filt(saw(92, s) * (np.sin(t * 2 * np.pi * 16) > -.2), 300, 5200) * np.minimum(1, (s - t) / .05)
add(21.25, buzz(.5), .3, .4, .15); add(21.8, slide(520, 190, .5), .15, .4, .2); [add(q, noise(.13, 500, 2200, 26), .32, .4, .2) for q in (22.2, 22.36)]
add(46.3, swell(.42, 200, 4000), .5, -.3, .2); add(46.72, noise(.5, 200, 5000, 7), .6, .2, .3); add(46.72, slide(320, 1150, .4), .17, .2, .2)
add(47.12, drum(70, .4, 1.6), .8, .2, .1); add(47.12, noise(.2, 300, 2600, 20), .7, .2, .1); add(47.4, slide(900, 420, .55), .12, .2, .15)
def tweet(f): t = tt(.12); return np.sin(2 * np.pi * (f * t + 5200 * t * t)) * np.sin(np.pi * t / .12) ** 2
# ...and what the other ten gods do to him
def bonk(f=300): t = tt(.35); return np.sin(2 * np.pi * (f * t - f * .8 * t * t)) * np.exp(-t * 14)
def boing(): t = tt(.7); return np.sin(2 * np.pi * (190 * t + 260 * t * t) + 5 * np.sin(2 * np.pi * 15 * t) * np.exp(-t * 4)) * np.exp(-t * 4)
def yelp(q, d=.4): add(q, slide(480, 1050, d), .15, .2, .2)
def stars(q): [add(q + k * .1, bell(91 + (0, 4, 7)[k % 3], .5), .06, .3, .4) for k in range(6)]
add(24.3, bell(86, 1), .1, 0, .6); add(24.42, bell(90, 1), .1, 0, .6); [add(24.9 + k * .15, bonk(420 - k * 34), .4, .2, .2) for k in range(8)]
add(27.45, noise(1.3, 2500, 9000, 2.2), .3, .4, .2); add(27.45, slide(300, 900, .5), .14, .4, .2)
[add(q, tweet(1500), .22, .4, .3) for q in (30.0, 30.18, 30.36)]; add(30.75, noise(.25, 300, 2400, 16), .5, .4, .2); add(30.78, slide(420, 1200, 1.1), .16, 0, .3)
add(33.1, noise(.3, 200, 1600, 14), .7, .3, .1); add(33.15, slide(700, 130, .5), .18, .3, .2); stars(33.45)
add(34.8, boing(), .4, .3, .2); yelp(34.85, .8)
[add(36.1 + k * .14, drum(120, .12, 1.5), .35, -.6 + k * .1, .2) for k in range(6)]; add(36.85, bonk(240), .7, -.4, .2); yelp(36.9, .7)
for q in (38.72, 39.05, 39.2, 39.35, 39.5): add(q, noise(.09, 700, 5000, 40), .6, .3, .1); add(q, boing()[:int(.3 * R)], .2, .3, .1)
yelp(38.76, .3)
add(40.42, slide(300, 800, .36), .12, .4, .2); add(40.8, noise(.6, 300, 4500, 7), .8, .3, .3); [add(41.1 + k * .13, bonk(260 + k * 60), .3, .3, .3) for k in range(5)]
add(42.45, slide(1300, 300, .45), .14, .4, .2); add(42.9, drum(60, .6, 1.4), 1, .3, .2); add(42.9, bonk(180), .6, .3, .1); stars(43.15)
add(44.85, bonk(200), .7, .5, .2); add(45.19, boing(), .4, .5, .2); yelp(45.22, .7)
for k in range(24): add(22.6 + k * .062, bell(74 + (0, 2, 4, 7, 9)[k % 5] + 12 * (k // 10), .9), .045, np.sin(k), .8) # the pearl stairs, step by step
add(26, bell(62, 3), .1, 0, .9); [add(26.1 + k * .11, pluck(62 + (0, 4, 7, 12, 16, 19, 24)[k % 7] + 5, 2, .8), .3, np.sin(k), .6) for k in range(14)]
for k in range(18): add(29.3 + k * .145 + rnd.random() * .06, tweet(2100 + rnd.random() * 1300), .07, rnd.random() * 1.6 - .8, .5); add(29.2 + k * .15, noise(.09, 600, 2600, 30), .1, (-1) ** k * .6, .3)
for q in (32.1, 33.1): add(q, clang(), .8, .2, .8); add(q, drum(42, 1.2, 1), .9, .2, .3)
add(32, noise(2, 40, 500, .5), .3, 0, .2); [add(34.15 + k * .08, pluck(65 + (0, 2, 4, 7, 9, 12)[k % 6] + 12 * (k // 6), .7, .6), .16, np.sin(k * 3), .4) for k in range(18)]
[add(36 + k * .13, bell(86 + (0, 3, 7, 10, 14)[k % 5], 1.8), .05, np.sin(k * 2), .9) for k in range(14)]; add(36, choir(74, 2, .5), .1, 0, .9)
for k in range(16): add(38 + k * .125, drum(48, .3, 1.2), .3, 0, .2)
[add(38.1 + k * .21, noise(.4, 900, 7000, 9), .12, (-1) ** k * .7, .3) for k in range(8)]
[add(40 + k * .25, clap(), .32, (-1) ** k * .3, .3) for k in range(8)]; [add(40.1 + k * .25, bell(81 + (0, 4, 7, 9)[k % 4], .5), .05, .4, .4) for k in range(7)]
[add(42.1 + k * .2, noise(.16, 1500, 9000, 24), .16, np.sin(k * 2), .3) for k in range(9)]
def creak(): t = tt(.7); return filt(saw(70, .7) * (1 + np.sin(t * 60)), 200, 1400) * np.sin(np.pi * t / .7)
add(44.1, creak(), .14, -.5, .5); add(44.8, creak(), .1, .5, .5); add(44.06, bell(50, 3), .2, 0, .8)
add(46, noise(2, 60, 700, .4), .5, 0, .4); [add(46.2 + k * .1 + rnd.random() * .05, tweet(320 + rnd.random() * 500), .13, rnd.random() * 1.6 - .8, .5) for k in range(16)]
# 48-54.5 the whole match, from above
for n, ch in enumerate((BB, C, DM)): u = 48 + 2 * n; d = 2 if n < 2 else 2.5; ost(u, ch, d, .13); beat(u, d, .62); pad(u, ch, d, .09, .1); arp(u, ch, d, .125, .16)
tune([(0, 77, .75), (.75, 79, .25), (1, 81, .9), (2, 84, .5), (2.5, 79, .5), (3, 81, .9), (4, 86, .75), (4.75, 84, .25), (5, 81, 1.2)], 48, horn, .2); impact(48, .7)
for k in range(40): add(48 + k * .14, noise(.03, 2500, 7000, 120), .12, .5 * (-1) ** k, .1) # the years ticking by
add(52.6, swell(1.85), .34, 0, .3)
# 54.5-57 stamping and clapping
for k in range(5): add(54.5 + k * .5, drum(55), .8, 0, .25); add(54.5 + k * .5 + (.25 if k % 2 else 0), clap(), .5, .1, .4); k % 2 or add(54.75 + k * .5, drum(55), .5, 0, .2)
for k, m in enumerate((74, 77, 79, 81, 82)): lyre(54.5 + k * .5, m, 1, .4)
add(55.4, swell(1.62), .5, 0, .3)
# 57-63 the name
impact(57.06, 1.25); D = (50, 54, 57)
[horn(57.06, m, 2.2, .17) for m in (62, 66, 69, 74)]; pad(57, D, 5.6, .1, .15); add(57.06, choir(74, 5, .2), .12, 0, .9); arp(58, D, 3.5, .25, .22); impact(58, .4); tune([(1.5, 81, .4), (2, 86, 1.8)], 57, horn, .16); [add(58.2 + k * .07, bell(86 + (0, 4, 7, 12)[k % 4], 1.4), .045, np.sin(k * 2), .8) for k in range(20)]; add(61, boom(2), .35, 0, .5); add(61, pluck(62, 2), .4, 0, .6)

# a big stone hall, then an even loudness
L = int(2.6 * R); ir = np.stack([filt(rnd.normal(size=L), 180, 5200) * np.exp(-np.arange(L) / R * 2.6) for _ in 'lr'], 1); ir /= np.sqrt((ir ** 2).sum(0)); n = N + L
mixd = dry + .55 * np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], n) * np.fft.rfft(ir[:, c], n))[:N] for c in (0, 1)], 1)
env = np.sqrt(np.convolve((mixd ** 2).mean(1), np.ones(4800) / 4800, 'same')); mixd /= (1 + env / (np.percentile(env, 95)) * .8)[:, None]; mixd /= np.percentile(np.abs(mixd), 99.7); mixd = np.tanh(mixd * 1.05) * .89
mixd = mixd[:LONG * R]; mixd[-int(.9 * R):] *= np.linspace(1, 0, int(.9 * R))[:, None] ** 1.5
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((mixd * 32767).astype('<i2').tobytes()); w.close(); print('sound ready', round(float(np.sqrt((mixd ** 2).mean())), 3))
