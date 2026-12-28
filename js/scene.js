/* 3D scenes: the hero pipeline and one model per project. Everything is built from code, no model files. */
{
const T = window.THREE;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = { pearl: 0xfbeef2, rose: 0xff8a9c, dusk: 0xb7a2ea, deep: 0x38214a, ink: 0x25142f, peach: 0xffbd8a, aqua: 0x8fe3e0 };
const V = (x, y, z) => new T.Vector3(x, y, z);

const mats = {};
const mat = c => mats[c] ||= new T.MeshPhysicalMaterial({ color: C[c], roughness: .38, clearcoat: .6, clearcoatRoughness: .3 });
const gold = () => mats.gold ||= new T.MeshStandardMaterial({ color: 0xffcf9a, metalness: .55, roughness: .25, emissive: 0xff9c5a, emissiveIntensity: .28 });
const face = () => mats.face ||= new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .3, clearcoat: .8, emissive: 0xfff1f4, emissiveIntensity: .38 });
const glow = c => mats['glow' + c] ||= new T.MeshBasicMaterial({ color: C[c], toneMapped: false });
const glass = () => mats.glass ||= new T.MeshPhysicalMaterial({ color: 0xffdfe6, roughness: .08, clearcoat: 1, transparent: true, opacity: .2, depthWrite: false });

const mesh = (geo, m, x = 0, y = 0, z = 0) => {
  const o = new T.Mesh(geo, typeof m === 'string' ? mat(m) : m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = !o.material.transparent;
  return o;
};
// Rounded slab standing on y = 0
function slab(w, h, d, r = .25, b = .06) {
  const x = w / 2 - b, y = d / 2 - b, s = new T.Shape();
  r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, b, 0);
}
function disc(r, h, b = .09) {
  const p = [new T.Vector2(0, 0)];
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push(new T.Vector2(r - b + Math.sin(a) * b, b - Math.cos(a) * b)); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push(new T.Vector2(r - b + Math.cos(a) * b, h - b + Math.sin(a) * b)); }
  p.push(new T.Vector2(0, h));
  return new T.LatheGeometry(p, 56);
}
/* Tool logos, extruded from their vector shapes */
const logoGeo = {};
function logo(name, size = 1, depth = .16) {
  const L = window.LOGOS[name];
  const geo = logoGeo[name] ||= (() => {
    const { paths } = new window.SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${L.d}"/></svg>`);
    const shapes = paths.flatMap(p => window.SVGLoader.createShapes(p));
    return new T.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments: 8 }).translate(-12, -12, -.5).rotateX(Math.PI);
  })();
  mats[name] ||= new T.MeshPhysicalMaterial({ color: L.color, roughness: .35, clearcoat: .7, clearcoatRoughness: .2, emissive: L.color, emissiveIntensity: .18 });
  const m = mesh(geo, mats[name]); m.scale.set(size / 24, size / 24, depth);
  return m;
}
// Upright rounded badge carrying a logo. Bright yellow logos get a dark badge.
function badge(name, x, y, z, size = 1.4, turn = .62) {
  const g = new T.Group(), dark = name === 'powerbi' || name === 'apachehive';
  g.add(mesh(slab(size, .22, size, size * .26, .06).rotateX(Math.PI / 2), dark ? 'ink' : face(), 0, 0, -.11));
  g.add(mesh(slab(size * 1.07, .1, size * 1.07, size * .28, .04).rotateX(Math.PI / 2), gold(), 0, 0, -.1));
  const l = logo(name, size * .68, .12); l.position.z = .15; g.add(l);
  g.position.set(x, y, z); g.rotation.y = turn;
  return { g, tick: t => { g.position.y = y + Math.sin(t * 1.2 + x + z) * .07; g.rotation.y = turn + Math.sin(t * .8 + x * 2) * .1; } };
}
let glowMap;
function halo(color, size, x, y, z, opacity = .6) {
  if (!glowMap) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const k = c.getContext('2d'), r = k.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, '#fff'); r.addColorStop(.35, '#ffffff66'); r.addColorStop(1, '#fff0');
    k.fillStyle = r; k.fillRect(0, 0, 128, 128); glowMap = new T.CanvasTexture(c);
  }
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: C[color], transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size); s.position.set(x, y, z);
  return s;
}
// Floating platform: dark top, gold trim, lilac underside. Top surface sits at the group's y = 0.
function island(w, d, x = 0, y = 0, z = 0, r = 1) {
  const g = new T.Group();
  g.add(mesh(slab(w, .4, d, r, .09), 'deep', 0, -.4, 0));
  g.add(mesh(slab(w + .1, .1, d + .1, r, .03), gold(), 0, -.49, 0));
  g.add(mesh(slab(w - .5, .4, d - .5, r * .8, .12), 'dusk', 0, -.86, 0));
  g.add(mesh(slab(w - 1.7, .3, d - 1.7, r * .6, .1), 'ink', 0, -1.1, 0));
  const n = Math.floor((w - .8) / .55), m = Math.floor((d - .8) / .55), dots = new T.InstancedMesh(new T.CircleGeometry(.03, 8).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x8d6bab }), (n + 1) * (m + 1)), mx = new T.Matrix4();
  for (let i = 0, k = 0; i <= n; i++) for (let j = 0; j <= m; j++) dots.setMatrixAt(k++, mx.makeTranslation((i - n / 2) * .55, .006, (j - m / 2) * .55));
  g.add(dots); g.position.set(x, y, z);
  return g;
}
const base = (w, d) => island(w, d);
function database(colors, r = .95, h = .52) {
  const g = new T.Group();
  g.add(mesh(new T.CylinderGeometry(r * 1.16, r * 1.16, .06, 56), gold(), 0, .03, 0));
  colors.forEach((c, i) => {
    const y = .06 + i * (h + .12);
    g.add(mesh(disc(r, h), c, 0, y, 0));
    if (i) g.add(mesh(new T.CylinderGeometry(r * .9, r * .9, .13, 48), glow(i % 2 ? 'aqua' : 'peach'), 0, y - .06, 0));
    for (let k = 0; k < 3; k++) { const a = .5 + k * .17; g.add(mesh(new T.SphereGeometry(.05, 12, 12), k ? 'ink' : glow('aqua'), Math.sin(a) * r, y + h * .5, Math.cos(a) * r)); }
  });
  return g;
}
function rack(x, z) {
  const g = new T.Group();
  g.add(mesh(slab(1.3, 3.1, 1.3, .14), 'deep'));
  for (let i = 0; i < 5; i++) {
    g.add(mesh(slab(1.02, .38, .1, .04, .03), 'dusk', 0, .32 + i * .54, .66));
    g.add(mesh(new T.SphereGeometry(.055, 10, 10), i % 2 ? 'rose' : 'peach', .36, .51 + i * .54, .74));
  }
  g.position.set(x, 0, z);
  return g;
}
function medallion(s = 1) {
  const g = new T.Group(), layers = [];
  [['dusk', 3.6, .62], ['rose', 2.9, .62], ['peach', 2.2, .62]].forEach(([c, w, h], i) => {
    const l = mesh(slab(w * s, h, w * s, .4), c, 0, .1 + i * .86, 0);
    l.userData.y = l.position.y; layers.push(l); g.add(l);
  });
  return { g, tick: t => layers.forEach((l, i) => l.position.y = l.userData.y + Math.sin(t * 1.3 - i * .7) * .07 * (i + .4)) };
}
function dashboard() {
  const g = new T.Group(), bars = [];
  g.add(mesh(slab(3, .22, 1.7, .3), 'deep'));
  const face = mesh(slab(2.8, 2.3, .22, .1), 'pearl', 0, .22, -.5); g.add(face);
  [.7, 1.1, .85, 1.5].forEach((h, i) => {
    const b = mesh(slab(.38, 1, .3, .08, .04), ['dusk', 'rose', 'dusk', 'peach'][i], -.93 + i * .62, .24, -.12);
    b.userData.h = h; bars.push(b); g.add(b);
  });
  return { g, tick: t => bars.forEach((b, i) => b.scale.y = b.userData.h * (1 + .16 * Math.sin(t * 1.1 + i * 1.7))) };
}
const tube = (curve, r = .27) => mesh(new T.TubeGeometry(curve, 60, r, 18), glass());
const curve = (...p) => new T.CatmullRomCurve3(p.map(a => V(...a)), false, 'centripetal');
// Cubes travelling along a curve. paint(u) names the colour at that point.
function flow(g, path, n, speed, paint, size = .3, each) {
  const geo = slab(size, size, size, .05, .03).translate(0, -size / 2, 0), items = [];
  for (let i = 0; i < n; i++) { const m = mesh(geo, 'pearl'); items.push(m); g.add(m); }
  return t => items.forEach((m, i) => {
    const s = i / n + t * speed, u = s % 1;
    path.getPointAt(u, m.position);
    m.rotation.set(t * .8 + i, t * .6 + i * 2, 0);
    m.scale.setScalar(Math.max(.001, Math.min(1, u * 12, (1 - u) * 12)));
    m.material = mat(paint(u, i));
    each && each(m, u, i, Math.floor(s));
  });
}
function gate(r = 1.15) {
  const g = new T.Group(), spin = new T.Group();
  g.add(mesh(new T.TorusGeometry(r, .16, 20, 72).rotateY(Math.PI / 2), 'pearl', 0, 1.7, 0));
  g.add(mesh(new T.TorusGeometry(r - .19, .04, 12, 72).rotateY(Math.PI / 2), glow('aqua'), 0, 1.7, 0));
  g.add(mesh(new T.CylinderGeometry(r - .2, r - .2, .03, 48).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({ color: C.aqua, transparent: true, opacity: .16, depthWrite: false }), 0, 1.7, 0));
  for (let i = 0; i < 3; i++) spin.add(mesh(new T.TorusGeometry(r + .27, .06, 10, 24, 1.3).rotateZ(i * 2.094).rotateY(Math.PI / 2), gold()));
  spin.position.y = 1.7; g.add(spin);
  g.add(mesh(slab(1.2, .3, 2, .25), 'rose'), mesh(slab(1.35, .08, 2.15, .28, .03), gold()));
  return { g, tick: t => spin.rotation.x = t * .7 };
}
function motes(g, n, w, h) {
  const geo = new T.SphereGeometry(1, 10, 10), list = [];
  for (let i = 0; i < n; i++) {
    const f = k => { const v = Math.sin(i * 12.99 + k * 78.2) * 43758.5; return v - Math.floor(v); };
    const m = new T.Mesh(geo, glow(['peach', 'aqua', 'rose'][i % 3])); m.scale.setScalar(.025 + f(4) * .045);
    m.position.set((f(1) - .5) * w, f(2) * h - 1, -1.5 - f(3) * w * .3); m.userData.y = m.position.y; list.push(m); g.add(m);
  }
  return t => list.forEach((m, i) => m.position.y = m.userData.y + Math.sin(t * .5 + i * 1.9) * .3);
}

/* ---------- models ---------- */
function heroModel() {
  const g = new T.Group(), ticks = [];
  const put = (o, x = 0, y = 0, z = 0) => { o.g.position.set(x, y, z); g.add(o.g); if (o.tick) ticks.push(o.tick); return o; };
  const tag = (...a) => { const b = badge(...a); g.add(b.g); ticks.push(b.tick); };
  g.add(island(3.6, 7.4, -5.9, 0, 0), island(2.6, 3.8, -1.75, .5, 0, .8), island(5.2, 5.2, 2.5, .9, 0, 1.6), island(3.7, 3.6, 7.1, 1.5, 0, .9));
  [-2.3, 0, 2.3].forEach((z, i) => {
    const db = database([['dusk', 'pearl', 'rose'], ['pearl', 'dusk', 'pearl'], ['rose', 'pearl', 'dusk']][i]);
    db.position.set(-6.1, 0, z); g.add(db);
    tag(['microsoftsqlserver', 'postgresql', 'mysql'][i], -6.1, 3.05, z, 1.65);
    const c = curve([-5.6, 1.3, z], [-4.4, 1.5, z * .85], [-3.2, 2.1, z * .25], [-2, 2.2, 0]);
    g.add(tube(c, .22)); ticks.push(flow(g, c, 4, .16 + i * .02, () => 'dusk', .27));
  });
  put(gate(), -1.75, .5, 0);
  tag('apachespark', -1.75, 4.45, 0, 1.15);
  const c1 = curve([-1.6, 2.2, 0], [-.4, 2.2, 0], [1.2, 2.2, 0]); g.add(tube(c1)); ticks.push(flow(g, c1, 4, .22, () => 'rose'));
  put(medallion(1.05), 2.5, .9, 0);
  const big = logo('databricks', 2.5, .5); big.rotation.y = .62; g.add(big);
  g.add(halo('peach', 5.4, 2.2, 5.1, -.6, .5));
  ticks.push(t => { big.position.set(2.5, 5.2 + Math.sin(t * 1.1) * .1, 0); big.rotation.y = .62 + Math.sin(t * .6) * .28; });
  const ring = new T.Group(); ring.position.set(2.5, 3.72, 0);
  ring.add(mesh(new T.TorusGeometry(1.75, .035, 10, 90).rotateX(Math.PI / 2), gold()));
  for (let i = 0; i < 3; i++) ring.add(mesh(new T.SphereGeometry(.12, 16, 16), glow(['aqua', 'rose', 'peach'][i]), Math.cos(i * 2.09) * 1.75, 0, Math.sin(i * 2.09) * 1.75));
  g.add(ring); ticks.push(t => ring.rotation.y = t * .5);
  const c2 = curve([3.5, 3.1, 0], [4.3, 4.2, 0], [5.6, 4.6, 0], [6.8, 3.7, -.4]); g.add(tube(c2, .24)); ticks.push(flow(g, c2, 5, .16, () => 'peach'));
  const d = dashboard(); d.g.rotation.y = .5; put(d, 7.1, 1.5, 0);
  tag('powerbi', 7.3, 5.05, -.3, 1.2);
  ticks.push(motes(g, 36, 18, 8));
  return { g, w: 18, h: 12, y: 2.1, ticks, tags: { sources: V(-5.9, -.2, 4.1), gate: V(-1.75, .2, 2.4), lake: V(2.5, .6, 3.2), dash: V(7.1, 1.2, 2.3) } };
}
const start = (w, d) => {
  const g = new T.Group(), ticks = [motes(g, 16, w, 6)]; g.add(base(w, d));
  return { g, ticks, add(o, x = 0, y = 0, z = 0) { o.g.position.set(x, y, z); g.add(o.g); if (o.tick) ticks.push(o.tick); }, tag(...a) { const b = badge(...a); g.add(b.g); ticks.push(b.tick); } };
};

const projects = [
  () => { // legacy racks to a Databricks lakehouse
    const s = start(9.8, 6.2), { g, ticks } = s;
    [-1.8, 0, 1.8].forEach((z, i) => {
      g.add(rack(-3.6, z));
      const c = curve([-3.2, 2.6, z], [-1.9, 3.5, z * .8], [-.2, 3.5, z * .3], [1.2, 2.7, 0]);
      g.add(tube(c, .2)); ticks.push(flow(g, c, 4, .15 + i * .015, u => u < .5 ? 'dusk' : 'peach', .24));
    });
    s.add(medallion(1.12), 1.9);
    const big = logo('databricks', 2.3, .45); g.add(big, halo('peach', 4.8, 1.7, 4.2, -.6, .45));
    ticks.push(t => { big.position.set(1.9, 4.25 + Math.sin(t * 1.1) * .1, 0); big.rotation.y = .62 + Math.sin(t * .6) * .28; });
    s.tag('microsoftazure', -3.6, 4.4, 1.2, 1.35);
    return { g, w: 12, h: 10.6, y: 1.7, ticks };
  },
  () => { // S3 to Redshift through a quality gate, rejects fall out
    const s = start(10, 5.2), { g, ticks } = s;
    const db = database(['dusk', 'pearl']); db.position.set(-3.8, 0, 0); g.add(db);
    s.tag('amazons3', -3.8, 2.7, 0, 1.45);
    s.add(gate(1.3)); s.tag('apacheairflow', 0, 4.1, 0, 1.25);
    const d = dashboard(); d.g.rotation.y = .5; s.add(d, 3.6); s.tag('amazonredshift', 3.7, 3.6, -.3, 1.35);
    g.add(mesh(slab(1.7, .5, 1.2, .2), 'dusk', 1, 0, 1.75), mesh(slab(1.4, .04, .9, .15, .01), 'ink', 1, .48, 1.75));
    const c = curve([-3.6, 1.7, 0], [0, 1.7, 0], [3.3, 1.7, 0]);
    ticks.push(flow(g, c, 9, .1, (u, i) => i % 3 === 1 ? 'rose' : u > .52 ? 'peach' : 'pearl', .36, (m, u, i) => {
      if (i % 3 !== 1 || u < .53) return;
      const k = Math.min(1, (u - .53) / .14);
      m.position.set(.1 + k * .9, 1.7 + Math.sin(k * Math.PI) * .5 - k, k * 1.75);
      if (u > .7) m.scale.setScalar(Math.max(.001, 1 - (u - .7) * 8));
    }));
    return { g, w: 11.6, h: 9.6, y: 1.5, ticks };
  },
  () => { // SQL Server to Snowflake bridge with checkpoints
    const s = start(10, 4.8), { g, ticks } = s;
    const a = database(['dusk', 'dusk', 'dusk'], 1.25), b = database(['pearl', 'aqua', 'pearl'], 1.25);
    a.position.x = -3.4; b.position.x = 3.4; g.add(a, b);
    const c = curve([-3, 1.9, 0], [-1.9, 3.5, 0], [0, 4.2, 0], [1.9, 3.5, 0], [3, 1.9, 0]);
    g.add(tube(c, .3)); ticks.push(flow(g, c, 9, .11, u => u < .3 ? 'dusk' : u < .7 ? 'rose' : 'aqua', .3));
    [.3, .5, .7].forEach(u => {
      const r = mesh(new T.TorusGeometry(.52, .09, 16, 40), gold()); r.position.copy(c.getPointAt(u));
      r.lookAt(r.position.clone().add(c.getTangentAt(u))); g.add(r);
      ticks.push(t => r.scale.setScalar(1 + .12 * Math.max(0, Math.sin(t * 6.2 - u * 9))));
    });
    s.tag('microsoftsqlserver', -3.7, 3.3, .7, 1.6);
    const big = logo('snowflake', 2.1, .4); g.add(big, halo('aqua', 4, 3.8, 3.6, -.4, .4));
    ticks.push(t => { big.position.set(4, 3.65 + Math.sin(t * 1.1) * .1, 0); big.rotation.y = .62 + Math.sin(t * .6) * .28; });
    return { g, w: 12.2, h: 10, y: 1.8, ticks };
  },
  () => { // MySQL changes to Hive cells
    const s = start(10, 6.2), { g, ticks } = s, cells = [];
    const db = database(['pearl', 'aqua', 'pearl'], 1.1); db.position.set(-3.6, 0, 0); g.add(db);
    g.add(halo('aqua', 4.6, -4, 3.5, -.8, .4)); s.tag('mysql', -3.6, 3.45, 0, 2.3);
    const hex = new T.ExtrudeGeometry(new T.Shape([...Array(6)].map((_, i) => new T.Vector2(Math.cos(i * Math.PI / 3 + Math.PI / 6) * .72, Math.sin(i * Math.PI / 3 + Math.PI / 6) * .72))),
      { depth: .8, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, .06, 0);
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) < 3 && Math.abs(q) + Math.abs(r) < 4) {
      const h = mesh(hex, ['dusk', 'rose', 'peach'][(q + 2 * r + 9) % 3], 2.1 + (q + r / 2) * 1.32, 0, r * 1.15);
      cells.push(h); g.add(h);
    }
    ticks.push(t => cells.forEach((h, i) => h.scale.y = 1 + .55 * Math.pow(Math.max(0, Math.sin(t * 1.4 + i * 2.4)), 4)));
    [-1.2, 0, 1.2].forEach((z, i) => {
      const c = curve([-3, 1.6, z * .3], [-1.4, 2.7, z], [.6, 2.8, z], [2.2, 1, z * 1.4]);
      const f = flow(g, c, 5, .15, u => u < .5 ? 'aqua' : 'peach', .28); ticks.push(t => f(t + i * 1.2));
    });
    s.tag('apachehive', 2.9, 3.7, -.6, 1.7);
    return { g, w: 12, h: 9.8, y: 1.4, ticks };
  },
  () => { // virtual layer over many sources
    const s = start(8.4, 6.8), { g, ticks } = s;
    [[-2.6, -1.7], [2.6, -1.7], [0, 0], [-2.6, 1.7], [2.6, 1.7]].forEach(([x, z], i) => {
      let o;
      if (i === 1 || i === 3) { o = new T.Group(); for (let k = 0; k < 4; k++) o.add(mesh(slab(1.4, .16, 1.1, .08, .04), k % 2 ? 'pearl' : 'dusk', k * .07, k * .24, 0)); }
      else o = database([['rose', 'pearl'], 0, ['dusk', 'peach'], 0, ['pearl', 'dusk']][i], .85, .44);
      o.position.set(x, 0, z); g.add(o);
      const c = curve([x, 1, z], [x, 2.2, z], [x, 3.5, z]);
      g.add(tube(c, .15)); ticks.push(flow(g, c, 3, .2 + i * .015, () => 'aqua', .2));
    });
    const top = new T.Group();
    top.add(mesh(slab(7.2, .24, 5.4, .6), new T.MeshPhysicalMaterial({ color: 0xe3d2ff, roughness: .1, clearcoat: 1, transparent: true, opacity: .5 })));
    ['snowflake', 'apachekafka', 'apachespark', 'mysql', 'apachecassandra', 'postgresql'].forEach((n, i) => {
      const t = new T.Group(); t.add(mesh(slab(1.7, .2, 1.7, .4, .06), 'pearl'));
      const l = logo(n, 1.15, .1); l.rotation.x = -Math.PI / 2; l.position.y = .24; t.add(l);
      t.position.set((i % 3 - 1) * 2.15, .26, (Math.floor(i / 3) - .5) * 2.2); top.add(t);
    });
    g.add(top); ticks.push(t => top.position.y = 3.6 + Math.sin(t) * .1);
    return { g, w: 11.6, h: 10.4, y: 1.4, ticks };
  }
];

/* ---------- renderer ---------- */
function stage(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100), pivot = new T.Group();
  scene.add(pivot);
  // soft studio room for reflections
  const room = new T.Scene(); room.background = new T.Color(0x4a3a50);
  const panel = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(0xffffff, 5, 0, 9, 2, 9, 9); panel(0xffc7b0, 3, -9, 3, 4, 6, 9); panel(0xe2dcff, 2.4, 9, 3, 4, 5, 9);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .04).texture; pm.dispose();
  const key = new T.DirectionalLight(0xfff0e6, 2.1); key.position.set(-6, 14, 9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  scene.add(key);
  const rim = new T.DirectionalLight(0xff9db0, 1.3); rim.position.set(9, 5, -10); scene.add(rim);

  let model, yaw = 0, want = 0, seen = false, raf = 0, grow = 1, last = 0, time = 3;
  const s = { cam, pivot, canvas, after: null,
    show(m, animate) { if (model) pivot.remove(model.g); model = m; pivot.add(m.g); grow = animate && !still ? 0 : 1; size(); } };
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !model) return;
    gl.setSize(w, h, false);
    const a = w / h, half = Math.max(model.h / 2, model.w / 2 / a);
    cam.left = -half * a; cam.right = half * a; cam.top = half; cam.bottom = -half;
    cam.position.set(16, 14 + model.y, 20); cam.lookAt(0, model.y, 0); cam.updateProjectionMatrix();
    draw(0);
  }
  function draw(dt) {
    if (!model) return;
    time += dt; yaw += (want - yaw) * (still ? 1 : .08); grow = Math.min(1, grow + dt * 1.8);
    const e = 1 - Math.pow(1 - grow, 3);
    pivot.rotation.y = yaw + (1 - e) * -.7; pivot.scale.setScalar(.75 + .25 * e);
    model.ticks.forEach(f => f(time));
    gl.render(scene, cam); s.after && s.after(model);
  }
  function loop(now) { raf = seen && !document.hidden ? requestAnimationFrame(loop) : 0; draw(Math.min(.05, (now - last) / 1000)); last = now; }
  const wake = () => { if (!still && seen && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; wake(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  let grab = null;
  canvas.addEventListener('pointerdown', e => { grab = { x: e.clientX, w: want }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (grab) want = Math.max(-.9, Math.min(.9, grab.w + (e.clientX - grab.x) * .006));
    else if (e.pointerType === 'mouse' && !still) want = ((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth - .5) * .35;
    else return;
    if (still) draw(0);
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => grab = null);
  return s;
}

try {
  const hero = stage(document.getElementById('hero-canvas')), v = V(0, 0, 0);
  const tags = [...document.querySelectorAll('.tag')];
  hero.after = m => {
    const w = hero.canvas.clientWidth, h = hero.canvas.clientHeight;
    for (const el of tags) {
      v.copy(m.tags[el.dataset.tag]); hero.pivot.localToWorld(v); v.project(hero.cam);
      const half = el.offsetWidth / 2, x = Math.max(half + 8, Math.min(w - half - 8, (v.x + 1) / 2 * w));
      el.style.transform = `translate(${x - half}px,${(1 - v.y) / 2 * h - 30}px)`; el.style.visibility = 'visible';
    }
  };
  hero.show(heroModel());

  const work = stage(document.getElementById('work-canvas')), cap = document.getElementById('work-cap');
  const arts = [...document.querySelectorAll('.projects article')], built = [];
  let cur = -1;
  const pick = i => { if (i === cur) return; work.show(built[i] ||= projects[i](), cur >= 0); cur = i; cap.textContent = arts[i].dataset.cap; };
  pick(0);
  const watch = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && pick(arts.indexOf(e.target))), { rootMargin: '-60% 0px -39% 0px' });
  arts.forEach(a => watch.observe(a));
} catch (err) {
  console.warn('3D scenes unavailable:', err);
  document.querySelectorAll('.scene,.stage').forEach(e => e.style.display = 'none');
}
}
