/* 3D scenes: the hero pipeline and one model per project. Everything is built from code, no model files. */
{
const T = window.THREE;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = { pearl: 0xfbeaee, rose: 0xff8fa3, dusk: 0x9c84b8, deep: 0x4a3447, peach: 0xffbd94 };
const V = (x, y, z) => new T.Vector3(x, y, z);

const mats = {};
const mat = c => mats[c] ||= new T.MeshPhysicalMaterial({ color: C[c], roughness: .38, clearcoat: .6, clearcoatRoughness: .3 });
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
function database(colors, r = .95, h = .52) {
  const g = new T.Group();
  colors.forEach((c, i) => {
    g.add(mesh(disc(r, h), c, 0, i * (h + .1), 0));
    if (i) g.add(mesh(new T.CylinderGeometry(r * .86, r * .86, .12, 40), 'deep', 0, i * (h + .1) - .05, 0));
    g.add(mesh(new T.SphereGeometry(.06, 12, 12), i % 2 ? 'peach' : 'deep', r * .72, i * (h + .1) + h * .5, r * .69));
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
  const g = new T.Group();
  g.add(mesh(new T.TorusGeometry(r, .17, 20, 64).rotateY(Math.PI / 2), 'pearl', 0, 1.6, 0));
  g.add(mesh(new T.CylinderGeometry(r - .1, r - .1, .03, 48).rotateZ(Math.PI / 2), glass(), 0, 1.6, 0));
  g.add(mesh(slab(1.1, .36, 1.9, .2), 'rose'));
  return g;
}

/* ---------- models ---------- */
function heroModel() {
  const g = new T.Group(), ticks = [];
  g.add(mesh(slab(16.4, .4, 7.4, .9, .1), 'deep', 0, -.4, 0));
  [-2.3, 0, 2.3].forEach((z, i) => {
    const db = database([['dusk', 'pearl', 'rose'], ['pearl', 'dusk', 'pearl'], ['rose', 'pearl', 'dusk']][i]);
    db.position.set(-6.5, 0, z); g.add(db);
    const c = curve([-6.1, 1.6, z], [-4.7, 1.6, z * .8], [-3.5, 1.6, z * .2], [-2.4, 1.6, 0]);
    g.add(tube(c, .24)); ticks.push(flow(g, c, 4, .16 + i * .02, () => 'dusk', .27));
  });
  const q = gate(); q.position.x = -2; g.add(q);
  const c1 = curve([-1.9, 1.6, 0], [-.7, 1.6, 0], [.9, 1.6, 0]); g.add(tube(c1)); ticks.push(flow(g, c1, 4, .22, () => 'rose'));
  const m = medallion(); m.g.position.x = 2; g.add(m.g); ticks.push(m.tick);
  const c2 = curve([2, 2.7, 0], [2.6, 4, 0], [4.3, 4, 0], [5.6, 2.6, -.4]); g.add(tube(c2)); ticks.push(flow(g, c2, 6, .15, () => 'peach'));
  const d = dashboard(); d.g.position.set(6.2, 0, 0); d.g.rotation.y = .5; g.add(d.g); ticks.push(d.tick);
  return { g, w: 17.4, h: 13, y: 1, ticks, tags: { sources: V(-6.5, 3, -2.3), gate: V(-2, 3.4, 0), lake: V(2, .3, 3.1), dash: V(7.2, 3.3, -.6) } };
}
const base = (w, d) => mesh(slab(w, .35, d, .8, .1), 'deep', 0, -.35, 0);

const projects = [
  () => { // legacy racks to lakehouse
    const g = new T.Group(), ticks = []; g.add(base(9.6, 6));
    [-1.8, 0, 1.8].forEach((z, i) => {
      g.add(rack(-3.6, z));
      const c = curve([-3.2, 2.6, z], [-1.9, 3.5, z * .8], [-.2, 3.6, z * .3], [1.6, 2.7, 0]);
      g.add(tube(c, .2)); ticks.push(flow(g, c, 4, .15 + i * .015, u => u < .5 ? 'dusk' : 'peach', .24));
    });
    const m = medallion(1.12); m.g.position.x = 1.9; g.add(m.g); ticks.push(m.tick);
    return { g, w: 11.6, h: 9, y: 1.2, ticks };
  },
  () => { // quality gate, rejects fall out
    const g = new T.Group(), ticks = []; g.add(base(9.6, 5));
    const s = database(['dusk', 'pearl']); s.position.set(-3.8, 0, 0); g.add(s);
    const q = gate(1.35); g.add(q);
    const d = dashboard(); d.g.position.set(3.5, 0, 0); d.g.rotation.y = .5; g.add(d.g); ticks.push(d.tick);
    g.add(mesh(slab(1.7, .5, 1.2, .2), 'dusk', 1, 0, 1.7));
    const c = curve([-3.6, 1.6, 0], [0, 1.6, 0], [3.3, 1.6, 0]);
    ticks.push(flow(g, c, 9, .1, (u, i) => i % 3 === 1 ? 'rose' : u > .52 ? 'peach' : 'pearl', .36, (m, u, i) => {
      if (i % 3 !== 1 || u < .53) return;
      const k = Math.min(1, (u - .53) / .14);
      m.position.set(.1 + k * .9, 1.6 + Math.sin(k * Math.PI) * .5 - k * .95, k * 1.7);
      if (u > .7) m.scale.setScalar(Math.max(.001, 1 - (u - .7) * 8));
    }));
    return { g, w: 11, h: 8.4, y: 1, ticks };
  },
  () => { // bridge between two databases with checkpoints
    const g = new T.Group(), ticks = []; g.add(base(9.8, 4.6));
    const a = database(['dusk', 'dusk', 'dusk'], 1.25), b = database(['pearl', 'rose', 'peach'], 1.25);
    a.position.x = -3.3; b.position.x = 3.3; g.add(a, b);
    const c = curve([-3.3, 1.9, 0], [-2.1, 3.6, 0], [0, 4.3, 0], [2.1, 3.6, 0], [3.3, 1.9, 0]);
    g.add(tube(c, .3)); ticks.push(flow(g, c, 9, .11, u => u < .3 ? 'dusk' : u < .7 ? 'rose' : 'peach', .3));
    [.3, .5, .7].forEach(u => {
      const r = mesh(new T.TorusGeometry(.52, .1, 16, 40), 'pearl'); r.position.copy(c.getPointAt(u));
      r.lookAt(r.position.clone().add(c.getTangentAt(u))); g.add(r);
      ticks.push(t => r.scale.setScalar(1 + .1 * Math.max(0, Math.sin(t * 6.2 - u * 9))));
    });
    return { g, w: 11.4, h: 9.2, y: 1.7, ticks };
  },
  () => { // change log to hive cells
    const g = new T.Group(), ticks = [], cells = []; g.add(base(9.8, 6));
    const s = database(['pearl', 'rose', 'pearl'], 1.1); s.position.set(-3.6, 0, 0); g.add(s);
    const hex = new T.ExtrudeGeometry(new T.Shape([...Array(6)].map((_, i) => new T.Vector2(Math.cos(i * Math.PI / 3 + Math.PI / 6) * .72, Math.sin(i * Math.PI / 3 + Math.PI / 6) * .72))),
      { depth: .8, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, .06, 0);
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) < 3 && Math.abs(q) + Math.abs(r) < 4) {
      const h = mesh(hex, ['dusk', 'rose', 'peach'][(q + 2 * r + 9) % 3], 2.1 + (q + r / 2) * 1.42, 0, r * 1.23);
      cells.push(h); g.add(h);
    }
    ticks.push(t => cells.forEach((h, i) => h.scale.y = 1 + .55 * Math.pow(Math.max(0, Math.sin(t * 1.4 + i * 2.4)), 4)));
    [[-1.2, 0], [0, .06], [1.2, .12]].forEach(([z, o]) => {
      const c = curve([-3.4, 1.7, z * .3], [-1.6, 2.9, z], [.6, 3, z], [2.2, 1, z * 1.4]);
      const f = flow(g, c, 5, .15, u => u < .5 ? 'pearl' : 'peach', .28); ticks.push(t => f(t + o * 20));
    });
    return { g, w: 11.6, h: 8.6, y: 1, ticks };
  },
  () => { // virtual layer over many sources
    const g = new T.Group(), ticks = []; g.add(base(8.2, 6.6));
    const spots = [[-2.6, -1.7], [2.6, -1.7], [0, 0], [-2.6, 1.7], [2.6, 1.7]];
    spots.forEach(([x, z], i) => {
      let o;
      if (i === 1 || i === 3) { o = new T.Group(); for (let k = 0; k < 4; k++) o.add(mesh(slab(1.4, .16, 1.1, .08, .04), k % 2 ? 'pearl' : 'dusk', k * .07, k * .24, 0)); }
      else o = database([['rose', 'pearl'], 0, ['dusk', 'peach'], 0, ['pearl', 'dusk']][i], .85, .44);
      o.position.set(x, 0, z); g.add(o);
      const c = curve([x, 1, z], [x, 2.2, z], [x, 3.5, z]);
      g.add(tube(c, .15)); ticks.push(flow(g, c, 3, .2 + i * .015, () => 'rose', .2));
    });
    const top = new T.Group();
    top.add(mesh(slab(7.2, .24, 5.4, .6), new T.MeshPhysicalMaterial({ color: 0xffc9d3, roughness: .1, clearcoat: 1, transparent: true, opacity: .5 })));
    for (let i = 0; i < 12; i++) top.add(mesh(slab(1.1, .16, .8, .1, .04), i % 5 === 2 ? 'deep' : ['pearl', 'peach', 'rose'][i % 3], -2.25 + (i % 4) * 1.5, .26, -1.45 + Math.floor(i / 4) * 1.45));
    g.add(top); ticks.push(t => top.position.y = 3.6 + Math.sin(t) * .1);
    return { g, w: 11.2, h: 9.8, y: 1.6, ticks };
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
  const room = new T.Scene(); room.background = new T.Color(0x3a2342);
  const panel = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(0xffffff, 5, 0, 9, 2, 9, 9); panel(0xffc7b0, 3, -9, 3, 4, 6, 9); panel(0xc9a8ff, 2, 9, 2, -3, 6, 9);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .04).texture; pm.dispose();
  const key = new T.DirectionalLight(0xfff0e6, 2.1); key.position.set(-6, 14, 9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  scene.add(key);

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
