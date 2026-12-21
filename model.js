// Orthographic projection of the still in world space. The camera orbits the
// vertical axis. Regenerate the fallback from the initial render with
// node --input-type=module -e "import {draw} from './model.js'; console.log(draw())" > assets/still.svg
const initial = 29;
const colors = ['#de810b', '#1957cc', '#037f9c'];
const angles = [20, -12, 55];

export function draw(angle = initial, stage = -1) {
  const yaw = angle * Math.PI / 180;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const pitch = .385;
  const project = ([x, y, z]) => [
    299 + x*cos - z*sin,
    240 - y*Math.cos(pitch) + (x*sin + z*cos)*Math.sin(pitch)
  ].map(n => Math.round(n * 10) / 10);
  const plane = (x, z, level) => [
    [-x, level(-x), -z], [x, level(x), -z], [x, level(x), z], [-x, level(-x), z]
  ];
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 425" role="img" aria-label="Solar still. One, sunlight heats an absorber. Two, vapor rises from the water. Three, droplets collect under the sloped glass.">
  <defs>
    <linearGradient id="sea" x2=".2" y2="1"><stop stop-color="#7bd9fa"/><stop offset="1" stop-color="#2984d9"/></linearGradient>
    <linearGradient id="pool" x2="1" y2="1"><stop stop-color="#defaff"/><stop offset="1" stop-color="#3dbfe8"/></linearGradient>
    <linearGradient id="dark" x2="1" y2="1"><stop stop-color="#526582"/><stop offset="1" stop-color="#12243a"/></linearGradient>
    <linearGradient id="plate" x2="1" y2=".2"><stop stop-color="#fff"/><stop offset="1" stop-color="#b5c9e6"/></linearGradient>
    <linearGradient id="glass" x2="1" y2=".18"><stop stop-color="#70bfed"/><stop offset=".34" stop-color="#e7fbff"/><stop offset=".36" stop-color="#fff"/><stop offset=".5" stop-color="#a6daf9"/><stop offset="1" stop-color="#70beed"/></linearGradient>
    <radialGradient id="sun"><stop stop-color="#ffe891"/><stop offset="1" stop-color="#ffb53a"/></radialGradient>
    <radialGradient id="shade"><stop stop-color="#3a74c7" stop-opacity=".33"/><stop offset="1" stop-color="#2e67aa" stop-opacity="0"/></radialGradient>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 10 5 0 10 2 5Z" fill="#2076e2"/></marker>
    <marker id="ray" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 10 5 0 10 2 5Z" fill="#f8aa25"/></marker>
  </defs>
  <ellipse cx="300" cy="329" rx="264" ry="83" fill="url(#shade)"/>
  <g stroke-linejoin="round" stroke-linecap="round">`;
  function polygon(points, fill, stroke, width = 1.4, opacity = 1) {
    svg += `<polygon points="${points.map(project).join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${width}"/>`;
  }
  function line(from, to, color, width, extra='') {
    svg += `<path d="M${project(from)} L${project(to)}" stroke="${color}" stroke-width="${width}" ${extra}/>`;
  }
  // Draw the two near faces, then the top. Transparent glass is drawn last.
  function slab(x, z, bottom, top, face, side, edge) {
    const a = plane(x,z,()=>bottom), b = plane(x,z,()=>top);
    const faces = [sin >= 0 ? 1 : 3, cos >= 0 ? 2 : 0];
    faces.forEach((i, n) => {
      const j = (i + 1) % 4;
      polygon([a[i],a[j],b[j],b[i]],side,edge);
      if (n === 0) polygon([a[i],a[j],b[j],b[i]],'#042674','none',0,.19);
    });
    polygon(b,face,edge);
  }
  const roof = x => 133 - .21*x;
  const corners = plane(177,106,roof);
  const focus = i => stage < 0 || stage === i;
  const pin = (n, x, y) => {
    const color = colors[n];
    svg += `<g transform="translate(${x} ${y})">`;
    if (stage === n) svg += `<circle r="28" fill="${color}" opacity=".22"/>`;
    svg += `<circle r="20" stroke="white" stroke-width="3" fill="${focus(n) ? color : '#5e7590'}"/>
      <text y="8" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="24" fill="white">${n+1}</text></g>`;
  };

  slab(181,110,-82,-65,'url(#plate)','#91a9c9','#718dae');
  slab(174,104,-65,-12,'url(#pool)','url(#sea)','#288ccb');
  // A porous photothermal layer sits at the air–water interface.
  slab(145,77,-12,0,'url(#dark)','#14283d',stage === 0 ? '#ffc344' : '#1d385b');
  for (let z = -70; z <= 70; z += 10) line([-142,0,z],[142,0,z],'#7688a3',.8);
  for (let x = -135; x <= 135; x += 15) line([x,0,-74],[x,0,74],'#8190a9',.6);
  for (const [x,y,z] of corners) {
    line([x,-10,z],[x,y,z],'#658ebb',3,'opacity=".6"');
    line([x,-10,z],[x,y,z],'#f3fbff',1.4,'opacity=".85"');
  }

  // Three rays travel from the diagram's light source to the absorber.
  const sunX = 66, sunY = 63;
  svg += `<g opacity="${focus(0) ? 1 : .42}">`;
  for (const x of [-42,0,42]) {
    const dest = project([-88+x,1,0]);
    svg += `<path d="M${sunX+x*.46} ${sunY+27} L${dest}" stroke="#ffac22" stroke-width="4" marker-end="url(#ray)"/>`;
  }
  svg += `<circle cx="66" cy="63" r="30" fill="url(#sun)"/>`;
  for (let a=0; a<360; a+=30) {
    svg += `<path d="M66 23V13" transform="rotate(${a} 66 63)" stroke="#ffb638" stroke-width="4"/>`;
  }
  svg += '</g>';

  // Vapor paths are upright, with origins fixed in the basin.
  for (const x of [-33,15,62]) {
    const [u,v] = project([x,8,22]);
    svg += `<path transform="translate(${u} ${v})" d="M0 0c-24-28 24-42 0-80" stroke="#2076e2" stroke-width="4" fill="none" marker-end="url(#arrow)" opacity="${focus(1)?1:.28}"/>`;
  }

  // Condensate flows down the sloped underside to a separate gutter.
  const lower = plane(177,106,x=>roof(x)-6);
  for (const i of [sin >= 0 ? 1 : 3,cos >= 0 ? 2 : 0]) {
    const j = (i+1)%4;
    polygon([corners[i],corners[j],lower[j],lower[i]],'#86c5e9','#4597d0',1.4,.65);
  }
  polygon(corners,'url(#glass)','#6bace1',2,.37);
  for (const z of [-65,-10,45]) {
    line([58,roof(58),z],[168,roof(168),z],'#2b9dd9',2.6,'stroke-dasharray="6 7" marker-end="url(#arrow)"');
  }
  polygon([[164,68,-108],[196,68,-108],[196,68,108],[164,68,108]],'#4ab8f4','#376caa');
  polygon([[196,68,-108],[196,90,-108],[196,90,108],[196,68,108]],'#95e3fb','#448cc5',1.5,.62);
  const nearZ = cos>0 ? 108 : -108;
  polygon([[164,68,nearZ],[196,68,nearZ],[196,90,nearZ],[164,90,nearZ]],'#86dbf9','#448cc5',1.5,.72);
  for (const [x,z] of [[75,76],[122,26],[85,-39],[141,-85],[149,74],[177,18],[177,-65]]) {
    const [u,v] = project([x,roof(x)-7,z]);
    svg += `<g transform="translate(${u} ${v})" opacity="${focus(2)?1:.5}"><path d="M0 0Q-13 15 0 17Q13 15 0 0" fill="#238ada" stroke="#117ab4"/><path d="M-2 9q-2 3 0 4" stroke="white" stroke-width="2" fill="none"/></g>`;
  }
  // Preserve a readable gap between number markers in end-on views.
  const hot = project([-100,2,53]);
  const vapor = project([13,54,18]);
  const cool = project([135,roof(135)+17,7]);
  const gap = x => Math.sqrt(Math.max(0, 49**2 - (vapor[0]-x)**2));
  pin(0, hot[0], Math.max(hot[1], vapor[1] + gap(hot[0])));
  pin(1, ...vapor);
  pin(2, cool[0], Math.min(cool[1], vapor[1] - gap(cool[0])));
  return svg + '</g></svg>';
}

export function mount(exhibit, close) {
  let angle = initial, stage = -1;
  const surface = exhibit.querySelector('.viewport');
  const still = surface.querySelector('img');
  const actions = exhibit.querySelector('.rotate');
  const headings = [...exhibit.querySelectorAll('.stages strong')];
  const events = new AbortController();
  const options = {signal: events.signal};
  const buttons = headings.map((heading, i) => {
    const button = document.createElement('button');
    button.textContent = heading.textContent;
    button.addEventListener('click', () => {
      stage = i;
      angle = angles[i];
      render();
    }, options);
    return button;
  });
  // Capture on the stationary parent, so replacing SVG nodes never breaks a drag.
  const render = () => {
    const markup = draw(angle, stage);
    surface.querySelector('svg')?.remove();
    surface.insertAdjacentHTML('beforeend', markup);
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(i===stage)));
  };
  let drag;
  surface.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    surface.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, angle};
  }, options);
  surface.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    angle = drag.angle - 270 * (e.clientX - drag.x)/surface.clientWidth;
    render();
  }, options);
  surface.addEventListener('lostpointercapture', () => { drag = null; }, options);
  const [left, reset, right, flat] = actions.children;
  left.addEventListener('click', () => { angle -= 20; render(); }, options);
  right.addEventListener('click', () => { angle += 20; render(); }, options);
  reset.addEventListener('click', () => { stage = -1; angle = initial; render(); }, options);
  flat.addEventListener('click', close, options);
  render();
  still.hidden = true;
  actions.hidden = false;
  headings.forEach((heading,i) => heading.replaceWith(buttons[i]));
  buttons[0].focus({preventScroll:true});
  return () => {
    events.abort();
    surface.querySelector('svg')?.remove();
    still.hidden = false;
    actions.hidden = true;
    buttons.forEach((button,i) => button.replaceWith(headings[i]));
  };
}
