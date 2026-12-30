// The stage: the game's painted map as a landscape, with the game's own drawings standing on it like a pop-up book.
import * as THREE from 'three';
export const A = window.Art, G = window.Game, W = G.W, H = G.H, X = A.extra;
export const TEAM = ['#37c0ff', '#f0553d', '#ffc52e', '#fff3d6'], WIDE = 1920, HIGH = 1080;
export const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k); return k * k * (3 - 2 * k); }, out = k => 1 - (1 - clamp(k)) ** 3, part = (t, a, b) => clamp((t - a) / (b - a));
export const pop = k => { k = clamp(k); return k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(11 * k); }; // springs up and settles
export const mid = i => [i % W + .5, Math.floor(i / W) + .5];
const col = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// ---- one big picture with every drawing in it
const STYLE = `<style>.o *{stroke:${A.INK};stroke-width:8;stroke-linejoin:round;stroke-linecap:round}.o .n,.o .n *{stroke:none;fill:none}.l{stroke:${A.INK};stroke-width:1.8;stroke-linejoin:round}.l .n,.l .n *{stroke:none}.oi *{stroke:${A.INK};stroke-width:3.4;stroke-linejoin:round}</style>`;
const tint = (s, c) => s.replace(/var\(--t(,[^)]*)?\)/g, c);
export const S = {}; const jobs = [];
// name, picture, its frame in picture units, where the ground is, pixels per unit
const add = (name, svg, [x, y, w, h], base, res) => jobs.push({ name, svg, x, y, w, h, base, res });
// Gods have two pictures: from the front, and (m-) from above, as in the game.
Object.keys(A.COL).forEach(k => { const f = X.ink(A.front[k]()); add(k, () => X.paints() + f, [-14, -34, 230, 220], 177, 4); const m = X.temple(k); add('m-' + k, () => X.paints() + m, [-14, -44, 230, 232], 158, 1.7); });
Object.entries(A.props).forEach(([k, [s, box, base, res]]) => { const m = X.ink(s); add(k, () => X.paints() + m, box, base, res); });
Object.keys(A.B).forEach(k => add(k, tint(A.B[k](), TEAM[0]), [-14, -34, 128, 138], 88, 4));
TEAM.forEach((c, t) => { add('village' + t, tint(A.village(), c), [-16, -30, 136, 140], 92, 5); add('pop' + t, tint(A.pawn('var(--t)'), c), [-14, -26, 28, 44], 14, 9);
  add('cloth' + t, X.ink(`<path d="M4 6H92L74 32L92 58H4z" fill="${c}"/><path d="M4 40H80L92 58H4z" fill="#0002"/>`) , [0, 0, 98, 64], 32, 4); });
add('site', A.siteArt(), [-14, -34, 128, 138], 88, 4);
[0, 1, 2].forEach(n => add('tree' + n, X.ink(X.tree(0, 0, 1, n)), [-34, -64, 68, 74], 0, 6)); add('cyp', X.ink(X.cyp(0, 0, 1)), [-24, -70, 48, 82], 0, 6);
add('lime', X.ink(X.rock(0, 0, '#f4ead6', '#bfaea6', 1)), [-38, -44, 76, 56], 0, 6); add('gold', X.ink(X.rock(0, 0, '#a08a83', '#6d5560', 1, '#c9b3a3') + X.nug(-8, -12) + X.nug(8, -20) + X.nug(6, -4)), [-38, -44, 76, 56], 0, 6);
add('pole', X.ink('<path d="M-3 0V-190H3V0z" fill="#ecd3a0"/><circle cx="0" cy="-194" r="7" fill="#ffcf45"/>'), [-16, -210, 32, 220], 0, 3);
const puff = (r, n) => { const q = rng(n); let a = '', b = ''; for (let k = 0; k < 11; k++) { const x = (k - 5) * 34 + q() * 14, z = (1 - Math.abs(k - 5) / 6) * 74 + 22; a += `<circle cx="${x}" cy="${-z * .5}" r="${z * .62}" fill="#fff1e4"/>`; b += `<circle cx="${x + 5}" cy="${-z * .5 + 13}" r="${z * .52}" fill="#f0c6cc"/>`; } return a + `<g opacity=".6">${b}</g>`; };
[1, 2, 3].forEach(n => add('cloud' + n, puff(60, n * 9), [-240, -110, 480, 170], 40, 1.8));
add('glow', '<defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle r="100" fill="url(#g)"/>', [-100, -100, 200, 200], 0, 1.5);
add('beam', '<defs><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="v" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".5" stop-color="#fff"/></linearGradient><mask id="m"><rect x="-50" y="-400" width="100" height="400" fill="url(#v)"/></mask></defs><rect x="-50" y="-400" width="100" height="400" fill="url(#g)" mask="url(#m)"/>', [-50, -400, 100, 400], 0, 1);
{ const r = rng(5); const bolt = (x, y, y2, w, d) => { let p = `M${x} ${y}`, s = ''; while (y < y2) { x += (r() - .5) * 46; y += 18 + r() * 22; p += `L${x.toFixed(0)} ${y.toFixed(0)}`; if (d && r() < .3) s += bolt(x, y, y + 60 + r() * 60, w * .45, 0); } return `<path d="${p}" fill="none" stroke="#a98bff" stroke-opacity=".5" stroke-width="${w * 3.5}" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="bevel"/>` + s; }; [0, 1].forEach(n => add('bolt' + n, bolt(0, -560, -14, 7, 1), [-170, -560, 340, 570], 0, 1.8)); }
add('ring', '<circle r="86" fill="none" stroke="#fff" stroke-width="9"/><circle r="74" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="16"/>', [-100, -100, 200, 200], 0, 2);
add('star', '<path d="M0-90Q6-6 90 0Q6 6 0 90Q-6 6-90 0Q-6-6 0-90z" fill="#fff"/>', [-100, -100, 200, 200], 0, 1);
add('petal', X.ink('<path d="M0-30Q26-10 0 30Q-26-10 0-30z" fill="#fff"/>'), [-34, -38, 68, 76], 0, 1.5); add('dust', '<circle r="70" fill="#d9d4e4"/><circle cx="-8" cy="-10" r="58" fill="#fff"/>', [-80, -80, 160, 160], 0, 1);
add('rays', (() => { let d = ''; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, w = k % 2 ? .05 : .09; d += `M0 0L${Math.cos(a - w) * 400} ${Math.sin(a - w) * 400}L${Math.cos(a + w) * 400} ${Math.sin(a + w) * 400}z`; } return `<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" r="400"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><path d="${d}" fill="url(#g)"/>`; })(), [-400, -400, 800, 800], 0, 1);

const SIZE = 8192;
async function atlas() {
  const can = document.createElement('canvas'); can.width = can.height = SIZE; const c = can.getContext('2d'); let x = 0, y = 0, row = 0;
  for (const j of jobs.sort((a, b) => b.h * b.res - a.h * a.res)) {
    const w = Math.ceil(j.w * j.res), h = Math.ceil(j.h * j.res); if (x + w + 8 > SIZE) { x = 0; y += row + 8; row = 0; } if (y + h > SIZE) throw Error('the picture is full');
    const m = new Image(); m.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${j.x} ${j.y} ${j.w} ${j.h}">${/^pop/.test(j.name) ? STYLE.replace('stroke-width:8', 'stroke-width:4.4').replace('1.8', '1.1') : STYLE}${typeof j.svg === 'function' ? j.svg() : j.svg}</svg>`); await m.decode(); c.drawImage(m, x, y, w, h);
    S[j.name] = { uv: [x / SIZE, y / SIZE, w / SIZE, h / SIZE], w: j.w / 100, h: j.h / 100, low: (j.y + j.h - j.base) / 100, cx: (j.x + j.w / 2 - (/^(pop|tree|cyp|lime|gold$|pole|cloud|glow|beam|bolt|ring|star|petal|dust|rays|x-)/.test(j.name) ? 0 : /^cloth/.test(j.name) ? 0 : A.COL[j.name.replace('m-', '')] ? 100 : 50)) / 100 };
    x += w + 8; row = Math.max(row, h);
  }
  const t = new THREE.CanvasTexture(can); t.flipY = false; t.premultiplyAlpha = true; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// ---- light that every surface shares
const LIGHT = `uniform vec3 cam, fogc, warm, shade; uniform float time, fogk, dark;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
vec3 air(vec3 c, vec3 p){float d=distance(p,cam);float k=1.-exp(-pow(d*fogk,1.6));return mix(c,fogc,k*.92);}`;
export const U = { time: { value: 0 }, cam: { value: new THREE.Vector3() }, fogc: { value: new THREE.Color() }, warm: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, fogk: { value: .02 }, dark: { value: 0 }, sun: { value: new THREE.Vector3(0, .12, -1) }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunc: { value: new THREE.Color() } };

export class Stage {
  async init(map) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, preserveDrawingBuffer: true }); r.setSize(WIDE, HIGH, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; THREE.ColorManagement.enabled = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, WIDE / HIGH, .05, 600); this.map = map;
    const land = document.createElement('canvas'); await A.paint(land, map, W, H, 88); const lt = new THREE.CanvasTexture(land); lt.premultiplyAlpha = true; lt.flipY = false; lt.anisotropy = 8;
    const im = new Image(); im.src = A.sea(); await im.decode(); const st = new THREE.Texture(im); st.wrapS = st.wrapT = THREE.RepeatWrapping; st.anisotropy = 8; st.needsUpdate = true;
    this.zone = document.createElement('canvas'); this.zone.width = W * 48; this.zone.height = H * 48; const zt = this.zt = new THREE.CanvasTexture(this.zone); zt.premultiplyAlpha = true; zt.flipY = false;
    // sky
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: LIGHT + `uniform vec3 sun,top,low,sunc;varying vec3 d;void main(){vec3 n=normalize(d);float h=clamp(n.y,0.,1.);vec3 c=mix(fogc,low,smoothstep(0.,.16,h));c=mix(c,top,smoothstep(.1,.62,h));float s=max(0.,dot(n,normalize(sun)));
      vec2 q=n.xz/(n.y+.22);float cl=smoothstep(.5,.78,fbm(q*vec2(1.3,3.2)+time*.012));c=mix(c,mix(sunc,vec3(1.),.35)*(.75+.25*h),cl*.42*smoothstep(.0,.12,h));
      c+=sunc*(pow(s,900.)*2.6+pow(s,60.)*.5+pow(s,7.)*.3);c+=vec3(1.)*step(.9975,hash(floor(n.xz*260.)))*smoothstep(.3,.7,h)*dark;gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -10; this.sky = sky; this.scene.add(sky);
    // land and sea
    const g = new THREE.PlaneGeometry(500, 500); g.rotateX(-Math.PI / 2); g.translate(W / 2, 0, H / 2);
    this.ground = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, uniforms: { ...U, land: { value: lt }, sea: { value: st }, zone: { value: zt }, zonek: this.zonek = { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: LIGHT + `uniform sampler2D land,sea,zone;uniform float zonek;uniform vec3 sun,sunc,low;varying vec3 p;void main(){
      vec2 u=p.xz/vec2(${W}.,${H}.),w=vec2(noise(p.xz*1.1+time*.5),noise(p.xz*1.1+31.-time*.45))-.5;vec2 e=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(1.),vec2(.98),u);float in_=step(.0001,e.x*e.y);
      vec4 l=texture2D(land,u)*in_;float solid=l.a*smoothstep(.12,-.04,l.b-max(l.r,l.g*.93));vec4 l2=texture2D(land,u+w*.0045*(1.-solid))*in_;if(solid<.5)l=l2;
      vec3 v=normalize(cam-p);vec3 s=texture2D(sea,p.xz/5.12+w*.05).rgb;float far=1.-exp(-distance(p,cam)*.03);
      vec3 water=mix(s*vec3(.8,.86,1.),low*.8+s*.25,pow(1.-clamp(v.y,0.,1.),3.)*.85);
      vec3 c=l.rgb+water*(1.-l.a);float wet=1.-solid;
      float path=pow(max(0.,dot(normalize(vec3(-v.x,0.,-v.z)),normalize(vec3(sun.x,0.,sun.z)))),26.);float n=noise(p.xz*vec2(2.2,7.)+vec2(time*.5,-time*1.1))*noise(p.xz*vec2(4.1,9.)-time*.7+9.);
      float tw=smoothstep(.42,.62,n);c+=sunc*wet*tw*(path*1.5*(1.-v.y)+.10);
      vec4 z=texture2D(zone,u)*in_;c=mix(c,z.rgb/max(z.a,.001),z.a*zonek);
      float cs=smoothstep(.42,.68,fbm(p.xz*.11+vec2(time*.05,time*.02)));vec3 lit=mix(shade,warm,.35+.65*cs);c*=mix(lit,vec3(1.),wet*.45);
      gl_FragColor=vec4(air(c,p),1.);}` })); this.ground.renderOrder = -9; this.scene.add(this.ground);
    this.atlas = await atlas(); this.sprites(); this.post(); this.roads = []; this.trees();
  }

  // ---- every standing drawing is drawn in one go, from far to near
  sprites() {
    const MAX = this.max = 9000, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 8, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.at = {}; for (const [k, n] of Object.entries({ place: 4, box: 4, uvr: 4, ink: 4, more: 4 })) { const a = this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, tex: { value: this.atlas } },
      // place: x y z turn. box: width height shift lift. ink: colour, strength of the colour. more: alpha, light (0 paper, 1 light), kind (0 stands, 1 shadow, 2 faces the camera, 3 lies flat), wave
      vertexShader: `attribute vec4 place,box,uvr,ink,more;uniform vec3 cam;uniform float time;varying vec2 t,o;varying vec4 vi,vm,vr;varying vec3 wp;void main(){vec2 k=position.xy+.5;o=k;t=uvr.xy+vec2(k.x,1.-k.y)*uvr.zw;vi=ink;vm=more;vr=uvr;
      vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float a=place.w;vec2 e=vec2(box.z+position.x*box.x,k.y*box.y-box.w);e=mat2(cos(a),sin(a),-sin(a),cos(a))*e;vec3 p=place.xyz;
      if(more.z<.5){vec3 u=normalize(mix(vec3(0,1,0),up,.4));p+=normalize(vec3(r.x,0.,r.z))*e.x+u*e.y;if(more.w>0.){p.y+=sin(time*7.-k.x*5.)*.09*k.x*more.w;p.z+=cos(time*6.-k.x*4.)*.08*k.x*more.w;}}
      else if(more.z<1.5){p.xz+=normalize(r.xz)*e.x+vec2(.32,1.15)*e.y*1.05;p.y=.004;}
      else if(more.z<2.5)p+=r*e.x+up*e.y;else p+=vec3(e.x,.01,e.y);wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: LIGHT + `uniform sampler2D tex;uniform vec3 sunc;varying vec2 t,o;varying vec4 vi,vm,vr;varying vec3 wp;void main(){vec4 c=texture2D(tex,t);if(vm.z>.5&&vm.z<1.5){gl_FragColor=vec4(vec3(.09,.04,.2)*c.a,c.a)*.42*vm.x*exp(-distance(wp,cam)*.012);return;}if(c.a<.004)discard;
      if(vm.y>.5){vec3 q=c.rgb*vi.rgb*vm.x;gl_FragColor=vec4(q,0.);return;}
      vec2 px=vr.zw*vec2(.011,-.013);float edge=c.a*(1.-texture2D(tex,t+vec2(px.x*.6,px.y)).a);vec3 q=c.rgb;q=mix(q,vi.rgb*c.a*(.35+.65*dot(q,vec3(.33))/max(c.a,.01)),vi.a);
      q*=mix(shade*.98,warm*1.08,smoothstep(.0,.9,o.y));if(vm.w<0.){float hi=smoothstep(.62,1.,max(c.r,max(c.g,c.b)));q=mix(q,c.rgb*(1.02+.3*hi*smoothstep(.55,.0,o.y)),-vm.w);}q+=sunc*edge*.95;q=mix(q,air(q/max(c.a,.01),wp)*c.a,1.);gl_FragColor=vec4(q,c.a)*vm.x;}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.scene.add(this.mesh);
  }
  trees() { // one by one, so that the forests have depth
    const r = rng(8); this.still = []; this.map.forEach((m, i) => { const [x, z] = mid(i), put = (n, s, a, b) => this.still.push({ n, x: x + a, z: z + b, s, tile: i });
      if (m === 'forest') for (let k = 0; k < 7; k++) put(r() < .16 ? 'cyp' : 'tree' + Math.floor(r() * 3), .95 + r() * .4, (r() - .5) * 1.05, (k / 6 - .5) * .95 + (r() - .5) * .12);
      if (m === 'gold' || m === 'lime') for (let k = 0; k < 3; k++) put(m, .75 + r() * .45, (k - 1) * .32 + (r() - .5) * .14, (r() - .5) * .6); });
  }
  // list: [{ n, x, y, z, s, sx, sy, turn, c, ck, a, light, kind, wave, shadow }]
  draw(list) {
    const cam = this.cam, f = new THREE.Vector3(); cam.getWorldDirection(f); const c = cam.position, all = [], deep = (x, y, z) => (x - c.x) * f.x + (y - c.y) * f.y + (z - c.z) * f.z;
    for (const o of list) { const d = deep(o.x, o.y || 0, o.z); if (d < .15 || (o.a !== undefined && o.a <= .003)) continue; o.d = d + (o.near || 0) * -1; if (!o.light && !o.kind && o.shadow !== 0) all.push({ ...o, kind: 1, d: 1e5 + d, light: 0 }); if (o.kind === 3) o.d = 9e4; all.push(o); }
    all.sort((a, b) => b.d - a.d); if (all.length > this.max) all.splice(0, all.length - this.max); const { place, box, uvr, ink, more } = this.at;
    all.forEach((o, k) => { const p = S[o.n], s = o.s ?? 1, w = s * (o.sx ?? 1), h = s * (o.sy ?? 1), q = o.c ? col(o.c) : [1, 1, 1]; if (!p) throw Error('no picture ' + o.n);
      place.array.set([o.x, o.y || 0, o.z, o.turn || 0], k * 4); box.array.set([p.w * w, p.h * h, p.cx * w, p.low * h], k * 4); uvr.array.set(o.flip ? [p.uv[0] + p.uv[2], p.uv[1], -p.uv[2], p.uv[3]] : p.uv, k * 4); ink.array.set([...q, o.ck || 0], k * 4); more.array.set([o.a ?? 1, o.light || 0, o.kind || 0, o.wave || 0], k * 4); });
    for (const k in this.at) this.at[k].needsUpdate = true; this.mesh.geometry.instanceCount = all.length;
  }
  // A road that grows: points on the map, and how much of it is there.
  road(tiles, team) {
    const pts = tiles.map(i => { const [x, z] = mid(i); return new THREE.Vector3(x + (Math.sin(i * 12.9) * .13), 0, z + Math.sin(i * 7.3) * .13); }), cur = new THREE.CatmullRomCurve3(pts), n = tiles.length * 12, pos = [], uv = [], ix = []; const len = cur.getLength();
    for (let k = 0; k <= n; k++) { const p = cur.getPointAt(k / n), t = cur.getTangentAt(k / n); for (const s of [-1, 1]) { pos.push(p.x - t.z * s * .17, .006, p.z + t.x * s * .17); uv.push(k / n * len, s); } if (k < n) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const show = { value: 0 };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, uniforms: { ...U, show, team: { value: new THREE.Color(TEAM[team]) } }, vertexShader: 'varying vec2 u;varying vec3 p;void main(){u=uv;p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: LIGHT + 'uniform float show;uniform vec3 team;varying vec2 u;varying vec3 p;void main(){if(u.x>show)discard;float s=abs(u.y);vec3 c=mix(vec3(.93,.83,.63),vec3(.17,.1,.16),smoothstep(.66,.74,s));vec2 q=vec2((fract(u.x*4.)-.5)/4.,u.y*.17);float d=smoothstep(.052,.042,length(q));c=mix(c,team*1.15,d);c*=mix(shade,warm,.8);gl_FragColor=vec4(air(c,p),smoothstep(1.,.95,s));}' }));
    m.renderOrder = 1; m.frustumCulled = false; this.scene.add(m); const o = { m, show, len, at: k => cur.getPointAt(clamp(k)) }; this.roads.push(o); return o;
  }
  paintZone(own) { const c = this.zone.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1e4, 1e4); c.scale(.48, .48); own && [3, 0, 1, 2].forEach(t => { const d = A.border(i => own[i] === t, W, H); if (!d) return; const p = new Path2D(d); if (t < 3) { c.globalAlpha = .34; c.fillStyle = TEAM[t]; c.fill(p); } c.globalAlpha = 1; c.lineJoin = 'round'; c.setLineDash(t === 3 ? [20, 13] : []); if (t < 3) { c.strokeStyle = A.INK; c.lineWidth = 22; c.stroke(p); } c.strokeStyle = TEAM[t]; c.lineWidth = t === 3 ? 4 : 14; c.stroke(p); }); this.zt.needsUpdate = true; }

  // ---- the lens: glow, soft edges like a miniature, colour and a dark rim
  post() {
    const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); this.a = new THREE.WebGLRenderTarget(WIDE, HIGH, { type: THREE.HalfFloatType }); this.b = [rt(960, 540), rt(960, 540), rt(480, 270), rt(480, 270), rt(240, 135), rt(240, 135)];
    const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (f, un) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;' + f, uniforms: un, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(this.quad); this.pc = new THREE.Camera();
    this.blur = mk('uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/16.);vec3 q=texture2D(t,u+d*float(i)).rgb;q=max(vec3(0.),q-cut)*(cut>0.?1.6:1.);c+=min(q,vec3(4.))*k;w+=k;}gl_FragColor=vec4(c/w,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.lens = { a: { value: null }, soft: { value: null }, g1: { value: null }, g2: { value: null }, tilt: { value: .3 }, focus: { value: .45 }, glow: { value: 1 }, flash: { value: 0 }, sat: { value: 1.12 }, time: U.time, fcol: { value: new THREE.Color('#fff') } };
    this.fin = mk(`uniform sampler2D a,soft,g1,g2;uniform float tilt,focus,glow,flash,sat,time;uniform vec3 fcol;void main(){float b=smoothstep(.16,.52,abs(u.y-focus))*tilt;vec3 c=mix(texture2D(a,u).rgb,texture2D(soft,u).rgb,clamp(b,0.,1.));c+=(texture2D(g1,u).rgb*.42+texture2D(g2,u).rgb*.5)*glow;
      c=mix(c,fcol,flash);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=min(vec3(1.),c/(1.+max(vec3(0.),c-.75)*.55));c=mix(c,c*c*(3.-2.*c),.32);vec2 q=u-.5;c*=1.-dot(q,q)*.75;c+=(fract(sin(dot(u*vec2(1920.,1080.)+time*60.,vec2(12.9898,78.233)))*43758.5)-.5)*.018;gl_FragColor=vec4(c,1.);}`, this.lens);
  }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.ps, this.pc); }
  render(extra) {
    this.sky.position.copy(this.cam.position); U.cam.value.copy(this.cam.position); this.r.setRenderTarget(this.a); this.r.clear(); this.r.render(this.scene, this.cam); if (extra) extra(this.r);
    const go = (t, k, w, h, cut) => { const b = this.blur.uniforms; b.t.value = t; b.cut.value = cut; b.d.value.set(1 / w, 0); this.pass(this.blur, this.b[k]); b.t.value = this.b[k].texture; b.cut.value = 0; b.d.value.set(0, 1 / h); this.pass(this.blur, this.b[k + 1]); }; // three sizes of blur
    go(this.a.texture, 0, 960, 540, 0); go(this.a.texture, 2, 480, 270, .82); go(this.b[3].texture, 4, 200, 112, 0); const l = this.lens; l.a.value = this.a.texture; l.soft.value = this.b[1].texture; l.g1.value = this.b[3].texture; l.g2.value = this.b[5].texture; this.pass(this.fin, null);
  }
}
export { THREE, col };
