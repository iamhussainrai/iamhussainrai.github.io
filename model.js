// Conceptual 3D solar evaporator. It explains mechanisms; it is not a simulation
// and none of its particle counts or growth rates are measured data.
import * as T from './assets/vendor/three.min.js';

const R = 1;                 // evaporator radius, so diameter = 2 scene units
const BASE = .16;            // top of the insulating float
const FLAT = .1;             // thickness of the flat 2D absorber
const SUN = new T.Vector3(-.52, .78, .34).normalize();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// Seeded random numbers keep every visit (and the poster image) identical.
function seeded(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function porousTexture(repeatX, repeatY) {
  const t = canvasTexture(512, 512, (g, w, h) => {
    const rnd = seeded(11);
    g.fillStyle = '#232a2f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() ** 3 * 11;
      g.fillStyle = '#05080a';
      g.beginPath(); g.ellipse(x, y, r, r * (.6 + rnd() * .7), rnd() * 3, 0, 7); g.fill();
      g.strokeStyle = 'rgba(150,170,180,' + (.12 + rnd() * .25) + ')';
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(x, y, r + .8, 2.4, 4.9); g.stroke();
    }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

// The cut face: vertical capillary channels running through the carbon.
function channelTexture() {
  return canvasTexture(256, 512, (g, w, h) => {
    const rnd = seeded(5);
    g.fillStyle = '#20292f'; g.fillRect(0, 0, w, h);
    for (let x = 10; x < w; x += 20) {
      g.strokeStyle = '#4aa9c7'; g.globalAlpha = .65; g.lineWidth = 3 + rnd() * 2;
      g.beginPath(); g.moveTo(x, h);
      for (let y = h; y >= 0; y -= 32) g.lineTo(x + (rnd() - .5) * 10, y);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 700; i++) {
      g.fillStyle = '#070b0e';
      g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, 7); g.fill();
    }
  });
}

function dotTexture(soft) {
  return canvasTexture(64, 64, g => {
    const fill = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    fill.addColorStop(0, 'rgba(255,255,255,1)');
    fill.addColorStop(soft ? .25 : .7, 'rgba(255,255,255,' + (soft ? .5 : .95) + ')');
    fill.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fill; g.fillRect(0, 0, 64, 64);
  });
}

// A point cloud with its own size and opacity for every particle.
function cloud(count, color, size, soft, additive) {
  const geometry = new T.BufferGeometry();
  const position = new Float32Array(count * 3), alpha = new Float32Array(count), scale = new Float32Array(count);
  geometry.setAttribute('position', new T.BufferAttribute(position, 3));
  geometry.setAttribute('alpha', new T.BufferAttribute(alpha, 1));
  geometry.setAttribute('scale', new T.BufferAttribute(scale, 1));
  const material = new T.ShaderMaterial({
    uniforms: {map: {value: dotTexture(soft)}, color: {value: new T.Color(color)}, size: {value: size}, height: {value: 600}},
    vertexShader: 'attribute float alpha; attribute float scale; uniform float size; uniform float height; varying float a;' +
      'void main(){ a=alpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale*height/(-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 color; varying float a;' +
      'void main(){ vec4 t=texture2D(map,gl_PointCoord); if(t.a*a<.01) discard; gl_FragColor=vec4(color,t.a*a);\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  const rnd = seeded(count + 17);
  const seeds = Array.from({length: count}, () => [rnd(), rnd(), rnd(), rnd()]);
  return {
    points, seeds,
    set(i, x, y, z, a, s = 1) { position.set([x, y, z], i * 3); alpha[i] = a; scale[i] = s; },
    commit() { for (const name of ['position', 'alpha', 'scale']) geometry.attributes[name].needsUpdate = true; }
  };
}

export function mount(root) {
  const viewport = root.querySelector('.viewport');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {antialias: true, alpha: true, powerPreference: 'high-performance'});
  if (!context) throw new Error('WebGL 2 is unavailable');
  const renderer = new T.WebGLRenderer({canvas, context, antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.localClippingEnabled = true;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Rotatable 3D model of a carbon evaporator floating on salt water inside a condensation chamber.');

  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .42;
  const camera = new T.PerspectiveCamera(30, 1, .1, 60);
  const key = new T.DirectionalLight('#ffe2b0', 3.1);
  key.position.copy(SUN).multiplyScalar(8);
  const rim = new T.DirectionalLight('#6fd4ff', 1.5);
  rim.position.set(5, 2, -4);
  scene.add(key, rim, new T.HemisphereLight('#cdeaff', '#0a1a1e', .7));

  const mesh = (geometry, material, parent = scene) => {
    const m = new T.Mesh(geometry, material);
    parent.add(m);
    return m;
  };
  const glass = (color, opacity, extra) => new T.MeshPhysicalMaterial({
    color, transparent: true, opacity, roughness: .06, metalness: 0, clearcoat: 1,
    depthWrite: false, side: T.DoubleSide, ...extra
  });
  const edge = (geometry, color, opacity, parent = scene) => {
    const l = new T.LineSegments(new T.EdgesGeometry(geometry, 40), new T.LineBasicMaterial({color, transparent: true, opacity}));
    parent.add(l);
    return l;
  };

  /* Basin of saline feed water */
  const water = mesh(new T.CylinderGeometry(1.86, 1.86, 1.0, 72), glass('#0d7f9b', .34));
  water.position.y = -.52;
  water.renderOrder = 2;
  const surface = mesh(new T.CircleGeometry(1.86, 72), glass('#4fd0dc', .2));
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -.02;
  surface.renderOrder = 3;
  const ripples = [.62, .78, .92].map((k, i) => {
    const ring = mesh(new T.TorusGeometry(1.86 * k, .006, 6, 120), new T.MeshBasicMaterial({color: '#a9f4f5', transparent: true, opacity: .25 - i * .04}));
    ring.rotation.x = Math.PI / 2;
    return ring;
  });
  const tankGeometry = new T.CylinderGeometry(1.92, 1.92, 1.2, 72, 1, true);
  const tank = mesh(tankGeometry, glass('#bfefff', .07));
  tank.position.y = -.48;
  edge(tankGeometry, '#9fe3ee', .55).position.y = -.48;
  const base = mesh(new T.CylinderGeometry(2.02, 2.08, .12, 72), new T.MeshStandardMaterial({color: '#5c7178', metalness: .9, roughness: .28}));
  base.position.y = -1.14;

  /* Insulating foam float and the wick that passes through it.
     One quadrant is clipped away to show the inside. */
  const cut = [new T.Plane(new T.Vector3(-1, 0, 0), 0), new T.Plane(new T.Vector3(0, 0, -1), 0)];
  const clipped = extra => ({clippingPlanes: cut, clipIntersection: true, side: T.DoubleSide, ...extra});
  const foam = new T.MeshStandardMaterial(clipped({color: '#e9ece6', roughness: .95}));
  const float = mesh(new T.CylinderGeometry(1.3, 1.3, .2, 64), foam);
  float.position.y = BASE - .1;
  const wickMaterial = new T.MeshStandardMaterial({color: '#d9cfae', roughness: 1});
  const wick = mesh(new T.CylinderGeometry(.14, .14, 1.02, 24), wickMaterial);
  wick.position.y = -.35;

  /* The carbon evaporator: unit height, scaled to the chosen shape. */
  const sideTexture = porousTexture(4, 1.4), topTexture = porousTexture(1.6, 1.6), cutTexture = channelTexture();
  const carbon = (map, extra) => new T.MeshStandardMaterial(clipped({
    map, bumpMap: map, bumpScale: 2.2, color: '#c2ced6', roughness: .78, metalness: .12, ...extra
  }));
  const sideMaterial = carbon(sideTexture), topMaterial = carbon(topTexture);
  const body = new T.Group();
  scene.add(body);
  const sideGeometry = new T.CylinderGeometry(R, R, 1, 96, 48, true);
  const side = mesh(sideGeometry, sideMaterial, body);
  side.position.y = .5;
  const topGeometry = new T.RingGeometry(.001, R, 96, 24);
  const top = mesh(topGeometry, topMaterial, body);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 1;
  const faceMaterial = new T.MeshStandardMaterial({map: cutTexture, roughness: .9, side: T.DoubleSide});
  const faces = [0, 1].map(i => {
    const face = mesh(new T.PlaneGeometry(R, 1), faceMaterial, body);
    face.position.set(i ? 0 : R / 2, .5, i ? R / 2 : 0);
    if (i) face.rotation.y = Math.PI / 2;
    return face;
  });
  const lip = mesh(new T.TorusGeometry(R, .012, 8, 128), new T.MeshBasicMaterial({color: '#8be7e0', transparent: true, opacity: .55}), body);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 1;

  // Thermal colouring is painted into vertex colours (false colour, no units).
  const stops = [[0, '#2457d6'], [.28, '#1fb5c9'], [.52, '#62d28b'], [.72, '#f3d24a'], [.88, '#f58a2c'], [1, '#e3402a']];
  function ramp(t) {
    const i = Math.max(1, stops.findIndex(s => s[0] >= t));
    const [a, ca] = stops[i - 1], [b, cb] = stops[i];
    return new T.Color(ca).lerp(new T.Color(cb), clamp((t - a) / (b - a), 0, 1));
  }
  function paintHeat(geometry, value) {
    const p = geometry.attributes.position, colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) ramp(value(p.getX(i), p.getY(i), p.getZ(i))).toArray(colors, i * 3);
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  }
  const heatMaterial = new T.MeshBasicMaterial(clipped({vertexColors: true, toneMapped: false}));
  function updateHeat(flat) {
    // Flat disc: only a hot sunlit face. Tall body: walls cool towards the base.
    paintHeat(sideGeometry, (x, y) => flat ? .86 : mix(.14, .84, clamp(y + .5, 0, 1) ** 1.9));
    paintHeat(topGeometry, (x, y) => 1 - .14 * Math.min(1, Math.hypot(x, y) / R) ** 2);
  }

  /* Condensation chamber: glass wall, sloped cover, droplets and gutter */
  const lidY = x => 3.28 - x * .24;    // the cover is lowest on the +x side
  const chamberGeometry = new T.CylinderGeometry(1.92, 1.92, 1, 72, 1, true);
  const cp = chamberGeometry.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setY(i, cp.getY(i) > 0 ? lidY(cp.getX(i)) : .12);
  chamberGeometry.computeVertexNormals();
  const chamber = mesh(chamberGeometry, glass('#c9f3ff', .045));
  chamber.renderOrder = 4;
  edge(chamberGeometry, '#a5e6f2', .42);
  const lidGeometry = new T.CircleGeometry(1.92, 72);
  lidGeometry.rotateX(-Math.PI / 2);
  const lp = lidGeometry.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setY(i, lidY(lp.getX(i)));
  lidGeometry.computeVertexNormals();
  const lid = mesh(lidGeometry, glass('#d9f8ff', .075));
  lid.renderOrder = 5;
  const gutter = mesh(new T.TorusGeometry(1.86, .05, 10, 64, Math.PI * .7), new T.MeshStandardMaterial({color: '#9fc4cc', metalness: .8, roughness: .2}));
  gutter.rotation.set(Math.PI / 2, 0, -Math.PI * .35);
  gutter.position.y = .42;

  const dropMaterial = new T.MeshPhysicalMaterial({color: '#bff2ff', roughness: .02, clearcoat: 1, transparent: true, opacity: .82, envMapIntensity: 2});
  const drops = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), dropMaterial, 90);
  scene.add(drops);
  const dropSeeds = (() => {
    const rnd = seeded(31);
    return Array.from({length: 90}, () => ({x: rnd() * 3 - 1.3, z: (rnd() - .5) * 2.6, r: .018 + rnd() ** 2 * .05, p: rnd()}));
  })();
  const dummy = new T.Object3D();
  function place(instanced, i, x, y, z, s, rotation, scale) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(...(rotation || [0, 0, 0]));
    dummy.scale.set(s, s, s);
    if (scale) dummy.scale.set(scale[0] * s, scale[1] * s, scale[2] * s);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
  }

  /* Sunlight */
  const sunGroup = new T.Group();
  scene.add(sunGroup);
  const sunPosition = SUN.clone().multiplyScalar(4.1);
  const sunCore = cloud(2, '#fff0b8', 1, true, true);
  sunCore.set(0, ...sunPosition.toArray(), 1, .5);
  sunCore.set(1, ...sunPosition.toArray(), .55, 1.5);
  sunCore.commit();
  sunGroup.add(sunCore.points);
  const rays = new T.InstancedMesh(new T.CylinderGeometry(.009, .009, .42, 6), new T.MeshBasicMaterial({color: '#ffc95c', transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false}), 90);
  sunGroup.add(rays);
  const rayTurn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), SUN);
  const raySeeds = (() => {
    const rnd = seeded(71);
    return Array.from({length: 90}, () => [rnd(), rnd(), rnd(), rnd()]);
  })();

  /* Particles */
  const vapour = cloud(420, '#d8f6ff', .17, true, false);
  const feed = cloud(260, '#62e6ff', .085, false, false);
  const brine = cloud(110, '#ffb057', .09, false, false);
  const ambient = cloud(150, '#7fd8ff', .09, false, true);
  const glint = cloud(70, '#ffdf8a', .16, true, true);
  // Particles inside the body draw over it, like an X-ray view.
  for (const c of [feed, brine]) c.points.material.depthTest = false;
  for (const c of [vapour, feed, brine, ambient, glint]) { c.points.renderOrder = 6; scene.add(c.points); }

  /* Salt crystals (NaCl is cubic) */
  const SALT = 650;
  const salt = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({color: '#f8fdff', roughness: .25, metalness: .05, emissive: '#6f8f99', emissiveIntensity: .35}), SALT);
  salt.frustumCulled = false;
  scene.add(salt);
  const saltSeeds = (() => {
    const rnd = seeded(97);
    return Array.from({length: SALT}, () => [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()]);
  })();

  /* Biofilm: soft EPS patches with rod-shaped bacteria */
  const EPS = 260, BUGS = 170;
  const eps = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshPhysicalMaterial({color: '#6fae3e', roughness: .25, clearcoat: 1, transparent: true, opacity: .62, depthWrite: false}), EPS);
  const bugs = new T.InstancedMesh(new T.CapsuleGeometry(.4, 1.1, 3, 8), new T.MeshStandardMaterial({color: '#d6f06a', roughness: .5, emissive: '#56701a', emissiveIntensity: .6}), BUGS);
  eps.frustumCulled = bugs.frustumCulled = false;
  scene.add(eps, bugs);
  const bioSeeds = (() => {
    const rnd = seeded(131);
    return Array.from({length: EPS + BUGS}, () => [rnd(), rnd(), rnd(), rnd()]);
  })();

  /* State */
  const state = {mode: 'light', shape: 'tall', ratio: .75, salinity: 10, hours: 4, days: 6, playing: !reduced.matches};
  let height = 1.5, targetHeight = 1.5, time = 3.2;
  let azimuth = .78, elevation = .34, targetAzimuth = azimuth, targetElevation = elevation;
  let visible = false, frame = 0, last = 0, lost = false;

  function layout() {
    body.position.y = BASE;
    body.scale.y = height;
    sideTexture.repeat.set(4, Math.max(.2, height * .95));
    wick.scale.y = 1;
  }

  // A point on the evaporator skin. u picks the angle, v the height or radius.
  function skin(u, v, onTop, out = 0) {
    const a = u * Math.PI * 2;
    const r = onTop ? Math.sqrt(v) * R : R + out;
    const y = onTop ? BASE + height + out : BASE + v * height;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }
  const removed = (x, z) => x > .01 && z > .01;

  function update() {
    const {mode, shape} = state;
    const flat = shape === 'flat';
    const sideShare = flat ? 0 : (4 * height / (2 * R)) / (1 + 4 * height / (2 * R));
    const t = time;

    // Sun rays travel along the sun direction and stop at the skin.
    for (let i = 0; i < 90; i++) {
      const [a, b, c, d] = raySeeds[i];
      let x, y, z;
      if (!flat && c < .35) {
        const angle = Math.atan2(SUN.z, SUN.x) + (a - .5) * 2.3;
        x = Math.cos(angle) * R; z = Math.sin(angle) * R; y = BASE + (.15 + b * .85) * height;
      } else [x, y, z] = skin(a, b, true);
      const p = (d + t * .42) % 1, distance = (1 - p) * 2.6 + .2;
      const shown = mode === 'light' || i < 34;
      place(rays, i, x + SUN.x * distance, y + SUN.y * distance, z + SUN.z * distance, shown ? 1 : 0);
      dummy.quaternion.copy(rayTurn);
      dummy.updateMatrix();
      rays.setMatrixAt(i, dummy.matrix);
    }
    rays.instanceMatrix.needsUpdate = true;
    rays.material.opacity = mode === 'light' ? .95 : .4;

    for (let i = 0; i < 70; i++) {
      const [a, b, c, d] = glint.seeds[i];
      const [x, y, z] = !flat && c < .4 ? skin(.25 + a * .6, b, false, .02) : skin(a, b, true, .02);
      const pulse = Math.max(0, Math.sin(t * 3 + d * 9));
      glint.set(i, x, y, z, mode === 'light' && !removed(x, z) ? pulse : 0, .5 + pulse);
    }

    // Vapour leaves from the top and, on a tall body, from the side walls too.
    const amount = mode === 'vapour' ? 1 : mode === 'heat' || mode === 'light' ? .3 : mode === 'bio' ? .28 * (1 - state.days / 18) : mode === 'salt' ? .35 * (1 - state.hours * state.salinity / 260) : .4;
    for (let i = 0; i < 420; i++) {
      const [a, b, c, d] = vapour.seeds[i];
      const fromSide = c < sideShare;
      let [x, y, z] = skin(a, b, !fromSide, .03);
      const p = (d + t * (.13 + c * .05)) % 1;
      const out = fromSide ? 1 + p * .55 : 1 + p * .2;
      x = x * out + Math.sin(t + d * 30) * .09 * p;
      z = z * out + Math.cos(t * .8 + b * 30) * .09 * p;
      y = Math.min(y + p * (fromSide ? 1.3 : 1.8), lidY(x) - .1);
      const show = i < 420 * (mode === 'vapour' ? 1 : .55);
      vapour.set(i, x, y, z, show ? Math.sin(p * Math.PI) * .62 * amount : 0, .55 + p * 1.35);
    }

    // Water climbs the wick, spreads, and rises through the channels.
    for (let i = 0; i < 260; i++) {
      const [a, b, c, d] = feed.seeds[i];
      const p = (d + t * .17) % 1;
      const reach = Math.sqrt(a) * R * .92, angle = b * Math.PI * 2;
      let x, y, z;
      if (p < .42) { x = (c - .5) * .18; z = (a - .5) * .18; y = mix(-.95, BASE + .03, p / .42); }
      else if (p < .58) { const k = (p - .42) / .16; x = Math.cos(angle) * reach * k; z = Math.sin(angle) * reach * k; y = BASE + .04; }
      else { x = Math.cos(angle) * reach; z = Math.sin(angle) * reach; y = mix(BASE + .04, BASE + height - .02, (p - .58) / .42); }
      feed.set(i, x, y, z, mode === 'water' ? .95 : 0, .8 + c * .5);
    }
    // Concentrated brine drains back down the core into the bulk.
    for (let i = 0; i < 110; i++) {
      const [a, b, c, d] = brine.seeds[i];
      const p = (d + t * .09) % 1, angle = b * Math.PI * 2;
      const spread = p > .72 ? .12 + (p - .72) * 3 * c : .1 + a * .07;
      brine.set(i, Math.cos(angle) * spread, mix(BASE + height * .9, -1.05, p), Math.sin(angle) * spread, mode === 'water' || (mode === 'salt' && !flat) ? (1 - p * .5) * .9 : 0, .8 + c * .4);
    }

    // Heat drawn in from the surrounding air by cool side walls.
    for (let i = 0; i < 150; i++) {
      const [a, b, c, d] = ambient.seeds[i];
      const p = (d + t * .3) % 1, angle = a * Math.PI * 2, r = R + (1 - p) * .85 + .03;
      ambient.set(i, Math.cos(angle) * r, BASE + b * height * .55, Math.sin(angle) * r, mode === 'heat' && !flat ? Math.sin(p * Math.PI) : 0, .6 + c);
    }

    // Droplets cling to the cover and creep to the low edge.
    for (let i = 0; i < 90; i++) {
      const s = dropSeeds[i];
      const p = (s.p + t * .016 / (s.r * 16 + .5)) % 1;
      const x = mix(s.x, 1.74, p ** 3);
      const fits = Math.hypot(x, s.z) < 1.85;
      const size = fits ? s.r * (mode === 'vapour' ? 1.2 : .7) : 0;
      place(drops, i, x, lidY(x) - size * .65, s.z, size, null, [1, .78, 1]);
    }
    drops.instanceMatrix.needsUpdate = true;

    // Salt: a flat disc crusts over its whole face; a tall body is designed
    // so that crystals gather at the outer rim and leave the centre open.
    const load = mode === 'salt' ? (state.hours / 8) * (.12 + .88 * (state.salinity - 3.5) / 17.5) : 0;
    const crystals = Math.round(load * SALT);
    for (let i = 0; i < SALT; i++) {
      const [a, b, c, d, e, f] = saltSeeds[i];
      let x, y, z;
      if (flat) [x, y, z] = skin(a, 1 - b * b * .96, true, .012);
      else if (c < .62) [x, y, z] = skin(a, clamp(1 - b * b * .2, 0, 1), false, .012);
      else { const r = R * (1 - b * b * .17); x = Math.cos(a * 6.283) * r; z = Math.sin(a * 6.283) * r; y = BASE + height + .015; }
      const size = i < crystals && !removed(x, z) ? (.028 + d * d * .075) * (.6 + load * .55) : 0;
      place(salt, i, x, y, z, size, [e * 3, f * 3, d * 3]);
    }
    salt.instanceMatrix.needsUpdate = true;

    // Biofilm spreads out from a few colonies.
    const growth = mode === 'bio' ? state.days / 14 : 0;
    for (let i = 0; i < EPS + BUGS; i++) {
      const [a, b, c, d] = bioSeeds[i];
      const isBug = i >= EPS;
      const onTop = d > sideShare * .75;
      const colony = Math.floor(c * 9);
      const u = (colony * .137 + (a - .5) * .2 + 1) % 1;
      const v = clamp((onTop ? (colony * .29) % 1 : .25 + ((colony * .31) % .7)) + (b - .5) * .34, .01, .99);
      const [x, y, z] = skin(u, v, onTop, isBug ? .055 : .006);
      const born = (i % (isBug ? BUGS : EPS)) / (isBug ? BUGS : EPS);
      const age = clamp((growth * (isBug ? 1.6 : 1.15) - born) * 4, 0, 1);
      const size = removed(x, z) ? 0 : age * (isBug ? .032 : .06 + a * .09);
      if (isBug) place(bugs, i - EPS, x, y, z, size, [c * 6, d * 6, 1.57]);
      else place(eps, i, x, y, z, size, onTop ? [0, a * 6, 0] : [0, -u * 6.283, 0], onTop ? [1.2, .22, .9] : [.22, .9, 1.2]);
    }
    eps.instanceMatrix.needsUpdate = bugs.instanceMatrix.needsUpdate = true;

    for (const c of [vapour, feed, brine, ambient, glint]) c.commit();
    ripples.forEach((ring, i) => {
      const k = 1 + Math.sin(t * .9 + i * 2) * .018;
      ring.scale.set(k, k, 1);
      ring.position.y = -.01;
    });
  }

  function applyMode() {
    const heat = state.mode === 'heat', xray = state.mode === 'water' || state.mode === 'salt' && state.shape === 'tall';
    side.material = heat ? heatMaterial : sideMaterial;
    top.material = heat ? heatMaterial : topMaterial;
    for (const f of faces) f.visible = !heat;
    const opacity = state.mode === 'water' ? .46 : xray ? .8 : 1;
    for (const m of [sideMaterial, topMaterial, faceMaterial]) {
      m.transparent = opacity < 1;
      m.opacity = opacity;
      m.depthWrite = opacity === 1;
      m.needsUpdate = true;
    }
  }

  /* Leader-line labels, positioned from 3D anchors */
  const overlay = document.createElement('div');
  overlay.className = 'callouts';
  overlay.setAttribute('aria-hidden', 'true');
  const callouts = [0, 1, 2].map(() => {
    const el = document.createElement('span');
    overlay.append(el);
    return el;
  });
  const front = (angle, r, y) => [Math.cos(azimuthAnchor() + angle) * r, y, Math.sin(azimuthAnchor() + angle) * r];
  function azimuthAnchor() { return Math.PI / 2 - azimuth; }
  function labels() {
    const h = BASE + height, flat = state.shape === 'flat';
    return {
      light: [['Carbon absorber', front(-.9, R, h)], ['Insulating float', front(1, 1.3, BASE - .08)], ['Sunlight', sunPosition.clone().multiplyScalar(.62).toArray()]],
      water: [['Capillary channels', [0, BASE + height * .55, R * .5]], ['Wick', [0, -.55, .14]], ['Salt returns to bulk', [0, -1, 0]]],
      heat: [['Hot evaporating face', front(-1.2, R * .8, h)], [flat ? 'No side walls' : 'Cool wall takes in heat', front(.95, R, BASE + height * .2)], ['Float blocks heat loss', front(-1.1, 1.3, BASE - .1)]],
      vapour: [['Condensing cover', front(2.2, 1.45, lidY(front(2.2, 1.45, 0)[0]))], ['Fresh-water channel', [1.86, .42, 0]], ['Vapour', front(.5, R * .6, h + .65)]],
      salt: [[flat ? 'Crust shades the face' : 'Crystals held at the rim', front(-1.15, R, h)], [flat ? 'Vapour path blocked' : 'Centre stays open', [-.15, h, -.1]], [flat ? 'No return path' : 'Brine drains back', front(.35, .14, -.55)]],
      bio: [['EPS film', front(-1.15, R * .85, h)], ['Bacteria', front(.8, R, BASE + height * .65)], ['Pores clog', [0, BASE + height * .3, R * .6]]]
    }[state.mode];
  }
  const projected = new T.Vector3();
  function placeLabels(width, tall) {
    const list = labels();
    const narrow = width < 520;
    // Sort by screen height so labels stack without crossing.
    const remaining = [0, 0];
    const items = list.map(([text, at]) => {
      projected.set(...at).project(camera);
      const right = projected.x > 0;
      // On small phones the two edges share the same vertical space.
      const column = width >= 360 && right ? 1 : 0;
      remaining[column]++;
      return {text, right, column, x: (projected.x + 1) / 2 * width, y: (1 - projected.y) / 2 * tall};
    }).sort((a, b) => a.y - b.y);
    const nextY = [62, 62];
    items.forEach((item, i) => {
      const el = callouts[i];
      if (el.textContent !== item.text) el.textContent = item.text;
      el.hidden = false;
      const {right, column} = item;
      // Leave room for the remaining labels and the bottom toolbar.
      remaining[column]--;
      const maxY = tall - 80 - 38 * remaining[column];
      const y = clamp(item.y - (narrow ? 26 : 8), nextY[column], maxY);
      nextY[column] = y + 38;
      const x = right ? width - el.offsetWidth - 12 : 12;
      el.style.transform = 'translate(' + x + 'px,' + (y - 14) + 'px)';
      const from = right ? x : x + el.offsetWidth;
      const length = Math.hypot(item.x - from, item.y - y);
      el.style.setProperty('--len', length + 'px');
      el.style.setProperty('--angle', Math.atan2(item.y - y, item.x - from) + 'rad');
      el.style.setProperty('--from', right ? '0px' : el.offsetWidth + 'px');
    });
  }

  function size() {
    const {clientWidth: w, clientHeight: h} = viewport;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const c of [sunCore, vapour, feed, brine, ambient, glint]) c.points.material.uniforms.height.value = h * renderer.getPixelRatio();
    wake();
  }

  function render(now) {
    frame = 0;
    if (lost || !visible || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 9);
    azimuth += (targetAzimuth - azimuth) * ease;
    elevation += (targetElevation - elevation) * ease;
    height += (targetHeight - height) * ease;
    if (state.playing) time += dt;
    layout();
    update();
    const w = viewport.clientWidth, h = viewport.clientHeight;
    // Pull back on narrow screens so the whole chamber stays in frame.
    const half = Math.tan(camera.fov * Math.PI / 360);
    const distance = Math.max(3.18 / half, 2.28 / (half * camera.aspect));
    const target = .98;
    camera.position.set(Math.sin(azimuth) * Math.cos(elevation) * distance, target + Math.sin(elevation) * distance, Math.cos(azimuth) * Math.cos(elevation) * distance);
    camera.lookAt(0, target, 0);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    placeLabels(w, h);
    if (!viewport.classList.contains('rendered')) viewport.classList.add('rendered');
    const moving = Math.abs(targetAzimuth - azimuth) + Math.abs(targetElevation - elevation) + Math.abs(targetHeight - height) > .001;
    if (visible && !document.hidden && (state.playing || moving)) frame = requestAnimationFrame(render);
  }
  function wake() {
    if (!frame && visible && !lost && !document.hidden) frame = requestAnimationFrame(render);
  }

  /* Input: drag to orbit. Vertical touch swipes still scroll the page. */
  let drag;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, azimuth, elevation};
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    targetAzimuth = azimuth = drag.azimuth - (e.clientX - drag.x) * .008;
    if (e.pointerType === 'mouse') targetElevation = elevation = clamp(drag.elevation + (e.clientY - drag.y) * .005, .06, .85);
    wake();
  });
  const release = () => { drag = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('lostpointercapture', release);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    lost = true;
    viewport.classList.remove('rendered');
  });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; size(); });

  viewport.append(canvas, overlay);
  updateHeat(false);
  applyMode();
  new ResizeObserver(size).observe(viewport);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    if (visible) wake();
  }).observe(viewport);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', () => { state.playing = !reduced.matches; wake(); });
  size();

  return {
    canvas,
    set(changes) {
      Object.assign(state, changes);
      const flat = state.shape === 'flat';
      targetHeight = flat ? FLAT : state.ratio * 2 * R;
      if ('shape' in changes) updateHeat(flat);
      if (reduced.matches) height = targetHeight;
      applyMode();
      wake();
    },
    turn(step) { targetAzimuth += step; wake(); },
    reset() { targetAzimuth = .78 + Math.round((azimuth - .78) / (Math.PI * 2)) * Math.PI * 2; targetElevation = .34; wake(); },
    state
  };
}
