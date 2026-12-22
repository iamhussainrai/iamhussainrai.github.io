// Orthographic cutaway. All model points use [x, height, z] in world space.
// To regenerate the no-script illustration from the same initial view:
// node --input-type=module -e "import {draw} from './model.js'; console.log(draw())" > assets/still.svg
const initial = 28;
const angles = [12, -23, 53];
const svgRoot = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 425" role="img" aria-label="Solar still. One, sunlight heats an absorber. Two, vapor rises from the water. Three, droplets collect under the sloped glass.">';

// Shared material palette. Stops are [position in percent, colour, alpha].
function gradient(id, stops, direction = 'x2="0" y2="1"', radial = false) {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  return '<'+tag+' id="'+id+'" '+direction+'>'+stops.map(([p, color, opacity]) =>
    '<stop offset="'+p+'%" stop-color="'+color+'"'+(opacity == null ? '' : ' stop-opacity="'+opacity+'"')+'/>'
  ).join('')+'</'+tag+'>';
}
const horizontal = 'x2="1" y2="0"';
const slant = 'x2="1" y2=".36"';
const center = 'cx=".5" cy=".5" r=".5"';
const materials = '<defs>'+
  gradient('ss-shadow', [[0,'#041f6e',.36],[46,'#083f98',.23],[72,'#1258d2',.09],[100,'#4387ff',0]], center, true)+
  gradient('ss-foot', [[0,'#203364'],[20,'#0e1836'],[45,'#374b6a'],[64,'#1f3256'],[100,'#0d1e41']], slant)+
  gradient('ss-steel', [[0,'#b8d1ed'],[11,'#f8fdff'],[32,'#90a9c6'],[48,'#647895'],[50,'#9fb4ce'],[62,'#e7f5ff'],[91,'#a7bad0'],[99,'#fff'],[100,'#426496']], horizontal)+
  gradient('ss-pillar', [[0,'#315591'],[16,'#93b8ee'],[28,'#fff'],[56,'#e5f8ff'],[69,'#9fc6ef'],[88,'#2e497d'],[100,'#9bbce6']], horizontal)+
  gradient('ss-satin', [[0,'#d7e8ff'],[24,'#fff'],[67,'#b8cce4'],[70,'#eef7ff'],[100,'#b3c5de']], slant)+
  gradient('ss-wall', [[0,'#4ba8eb'],[6,'#98f3ff'],[12,'#41ccff'],[26,'#0da2f9'],[46,'#0977e4'],[78,'#0344b7'],[92,'#1871dc'],[98,'#70edff'],[100,'#0067df']])+
  gradient('ss-water', [[0,'#2874df'],[25,'#49cbff'],[50,'#56f4ff'],[80,'#189efc'],[100,'#1769eb']], slant)+
  gradient('ss-channel', [[0,'#27aaf7'],[10,'#def9ff'],[44,'#73e7ff'],[92,'#2085ec'],[100,'#075dd4']])+
  gradient('ss-caustic', [[0,'#fff',.9],[24,'#89f9ff',.56],[69,'#44eaff',.18],[100,'#0ec6ff',0]],center,true)+
  gradient('ss-reflection' , [[0,'#fff',.61],[20,'#baf3ff',.02],[33,'#fff',.03],[42,'#e2fcff',.4],[45,'#fff',.17],[49,'#fff',.01],[81,'#155cca',.18],[83,'#fff',.35],[100,'#fff',.06]],slant)+
  gradient('ss-carbon', [[0,'#647496'],[20,'#162b51'],[55,'#061328'],[80,'#24314e'],[100,'#122039']],slant)+
  gradient('ss-glass', [[0,'#5ab1f9',.65],[8,'#99d9ff',.5],[26,'#d7f7ff',.25],[34,'#fff',.76],[35,'#f8fdff',.38],[39,'#fff',.31],[40,'#fff',.09],[59,'#519aea',.14],[78,'#77c8f4',.29],[85,'#fff',.71],[89,'#b5eaff',.27],[100,'#8fbde7',.44]],slant)+
  gradient('ss-rim', [[0,'#0363d0'],[16,'#91f4ff'],[24,'#f6feff'],[51,'#268ade'],[70,'#1d77ba'],[83,'#baf9ff'],[100,'#0686c5']], slant)+
  gradient('ss-drop', [[0,'#fff'],[12,'#ddf9ff'],[42,'#7fdfff'],[66,'#43a5f0'],[86,'#116ac4'],[100,'#134189']], 'cx=".33" cy=".23" r=".81"', true)+
  gradient('ss-sun', [[0,'#fff'],[52,'#fffde9'],[71,'#ffe986'],[95,'#ffa932'],[100,'#f88313']], 'cx=".36" cy=".39" r=".7"', true)+
  gradient('ss-glow', [[0,'#fff'],[27,'#ffef8b',.86],[45,'#ffc139',.42],[100,'#ff8826',0]],center,true)+
  gradient('ss-light', [[0,'#ffcf47',.91],[32,'#ffdc6e',.53],[73,'#ffe273',.22],[100,'#ffd676',.07]],slant)+
  gradient('ss-mist', [[0,'#fff',.92],[42,'#c3f0ff',.54],[69,'#9dd9ff',.22],[100,'#6bb2ff',0]],center,true)+
  '<pattern id="ss-weave" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 0V6M3 0V3M0 3H6" stroke="#8bb7f4" opacity=".36" stroke-width=".8"/><path d="M0 1H6M1 0V6" stroke="#011431" stroke-width="1"/></pattern>'+
  '<g id="ss-bead"><circle cy=".18" r="1" fill="#1555a1" opacity=".3"/><circle r="1" fill="url(#ss-drop)"/><ellipse cx="-.35" cy="-.48" rx=".34" ry=".2" fill="#fff" transform="rotate(-29)"/><path d="M-.4 .7Q.36 1 .78 .08" stroke="#fff" stroke-width=".19" fill="none"/></g>'+
  '<g id="ss-jet"><path d="M-7 0C-29-31 27-45 0-87C42-50-8-27 8 0Z" fill="#d7f6ff" opacity=".48"/><path d="M0 0C-19-33 26-52 0-78" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M0 0C-19-33 26-52 0-78" fill="none" stroke="#238cdc" stroke-width="2.4"/><path d="M-3-83L-4-69L8-77Z" fill="#1178d6" stroke="#fff" stroke-width="1.3"/></g>'+
  '</defs>';

const round = n => Math.round(n * 10) / 10;
const paint = name => name.startsWith('#') ? name : 'url(#ss-'+name+')';
const between = (a,b,t) => a.map((v,i) => v + (b[i]-v)*t);

function lighting(stage) {
  return angles.map((_,i) => Number(stage === -1 || i === stage));
}

function scene(angle, stage, weights = lighting(stage)) {
  const yaw = angle * Math.PI / 180;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const pitch = .39, down = Math.sin(pitch), up = Math.cos(pitch);
  const project = ([x,y,z]) => [round(300 + x*c - z*s), round(230 - y*up + (x*s + z*c)*down)];
  const plane = (x,z,y,dx=0) => [[dx-x,y,-z],[dx+x,y,-z],[dx+x,y,z],[dx-x,y,z]];
  const near = [s >= 0 ? 1 : 3, c >= 0 ? 2 : 0];
  const focus = (i,dim) => weights[i] + dim * (1-weights[i]);
  let svg = '<g stroke-linejoin="round" stroke-linecap="round">';
  function oval(x,y,rx,ry,fill,opacity=1) {
    svg += '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+paint(fill)+'" opacity="'+opacity+'"/>';
  }
  function poly(points,fill,stroke='none',width=1,opacity=1) {
    svg += '<polygon points="'+points.map(project).join(' ')+'" fill="'+paint(fill)+'" fill-opacity="'+opacity+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
  }
  function segment(a,b,color,width,opacity=1) {
    svg += '<path d="M'+a+'L'+b+'" stroke="'+color+'" stroke-width="'+width+'" opacity="'+opacity+'"/>';
  }
  function line(a,b,...args) {
    segment(project(a),project(b),...args);
  }
  // Draw the visible faces in back-to-front order. A sloped top and a flat
  // bottom use the same corner indices, so the edges meet at every camera yaw.
  function block(bottom,top,material,cap,edge,width=.8) {
    for (const i of near) {
      const j = (i+1)%4;
      const face = [bottom[i],bottom[j],top[j],top[i]];
      poly(face,material,edge,width);
      if (i%2) poly(face,'#06215b','none',0,.18);
    }
    poly(top,cap,edge,width);
  }
  function slab(x,z,y0,y1,...args) {
    block(plane(x,z,y0),plane(x,z,y1),...args);
  }
  function bead(p,r) {
    svg += '<use href="#ss-bead" transform="translate('+project(p)+') scale('+r+')"/>';
  }

  // Shadow, edge machining and the polished base.
  oval(303,333,266,88,'shadow');
  oval(295,322,223,76,'shadow',.8);
  slab(179,105,-88,-82,'foot','steel','#233c6c');
  slab(186,112,-82,-68,'steel','satin','#4a6792');
  for (const i of near) {
    for (const [y,color] of [[-80,'#344669'],[-78,'#ffffff'],[-69,'#f8feff']]) {
      const p = plane(186,112,y);
      line(p[i],p[(i+1)%4],color,1,.74);
    }
  }

  const roof = x => 122 - .2*x;
  const lid = offset => plane(180,107,0).map(([x,,z]) => [x,roof(x)+offset,z]);
  const pane = lid(0);
  function pillars(front) {
    for (const [x,y,z] of pane) {
      // Occlude the two rear pillars behind the reservoir and absorber.
      if ((x*s + z*c >= 0) !== front) continue;
      const [u,v] = project([x,-66,z]);
      const [,top] = project([x,y-5,z]);
      svg += '<rect x="'+(u-2.4)+'" y="'+top+'" width="4.8" height="'+round(v-top)+'" fill="url(#ss-pillar)"/>';
      for (const y of [v-5,top+4]) {
        svg += '<rect x="'+(u-4)+'" y="'+y+'" width="8" height="6" rx="1" fill="url(#ss-steel)" stroke="#4e76a4" stroke-width=".6"/>';
      }
    }
  }
  pillars(false);

  // The chamber's water level stays below the clear rim of the tray.
  const floor = plane(174,101,-67), level = plane(174,101,-11);
  block(floor,level,'wall','water','#146dcd');
  for (const i of near) {
    const j = (i+1)%4;
    poly([floor[i],floor[j],level[j],level[i]],'reflection');
    const point = (t,y) => {
      const p = between(floor[i],floor[j],t);
      p[1] = y;
      return project(p);
    };
    for (const [y,color,thickness] of [[-65,'#c4ffff',2],[-61,'#65d4fa',1],[-16,'#f1fdff',1.5]]) {
      segment(point(0,y),point(1,y),color,thickness,.75);
    }
    // Rippled highlights are drawn in the local basis of each face.
    const [u,v] = point(0,-11), [endX,endY] = point(1,-11);
    const matrix = [(endX-u)/300,(endY-v)/300,0,up,u,v];
    svg += '<g transform="matrix('+matrix.map(n=>n.toFixed(4)).join(' ')+')">'+
      '<path d="M0 11q27-9 44-4t59-1t67 0t79 1t51 1V4H0Z" fill="#e8fdff" opacity=".36"/>'+
      '<path d="M0 6q42-8 71 0t77 0t48-2t56 0t48-1M0 51q35-8 73-1t105 0t122 0" fill="none" stroke="#eefeff" opacity=".5"/>';
    for (const [x,y,r] of [[42,48,38],[144,45,44],[198,49,28],[248,48,35],[211,10,53],[97,15,61]]) {
      oval(x,y,r,6,'caustic',.85);
    }
    svg += '</g>';
    for (let k=0; k<15; k++) {
      const [x,y] = point((k+1)/16,-35+17*Math.sin(k*2.502));
      oval(x,y,k%4===0?1.4:.72,k%4===0?1.4:.72,'#dbfdff',.72);
    }
    for (const side of [0,1]) {
      segment(point(side,-65),point(side,-10),'#eefdff',2,.8);
    }
  }
  poly(level,'reflection','#c7fcff',1.8);
  for (const depth of [95,87]) {
    poly(plane(167,depth,-10),'#d8fcff','#ceffff',.7,.09);
  }

  // The absorber is a thin porous sheet at the water surface. Its texture
  // uses the projection of its horizontal plane, not screen coordinates.
  slab(147,77,-11,-4,'foot','carbon','#092348');
  slab(146,76,-4,0,'carbon','carbon','#597292');
  svg += '<g transform="matrix('+[c,s*down,-s,c*down,300,230].map(x=>x.toFixed(4)).join(' ')+')">'+
    '<rect x="-144" y="-74" width="288" height="148" fill="url(#ss-weave)"/>'+
    '<path d="M-142-72H142V72H-142Z" fill="none" stroke="#7085a5"/>'+
    '<ellipse cx="-88" rx="61" ry="55" fill="url(#ss-glow)" opacity="'+(focus(0,.25)*.8)+'"/></g>';

  // Water vapour rises from the dark interface, leaving salt in the basin.
  svg += '<g opacity="'+(focus(1,.22))+'">';
  for (const [x,z] of [[-28,33],[18,-10],[65,-23]]) {
    const [u,v] = project([x,5,z]);
    oval(u,v-38,29,64,'mist',.75);
    svg += '<use href="#ss-jet" x="'+u+'" y="'+v+'"/>';
  }
  svg += '</g>';

  pillars(true);
  // A clear plate with a polished rim and front/rear internal reflections.
  block(lid(-7),pane,'rim','glass','#2979b2',1);
  for (let i=0;i<4;i++) {
    const j = (i+1)%4;
    line(pane[i],pane[j],'#185a9d',1.9,.7);
    line(pane[i],pane[j],'#fcffff',.95,.92);
    line(lid(-5)[i],lid(-5)[j],'#b0f3ff',1,.95);
  }
  // Distillate rolls down the underside into a channel isolated from the feed.
  block(plane(16,109,54,181),plane(16,109,61,181),'rim','channel','#0969bd');
  block(plane(14,107,61,181),plane(14,107,71,181),'wall','water','#6fcaff');
  for (const i of near) {
    const lower = plane(16,109,55,181), upper = plane(16,109,81,181), j = (i+1)%4;
    poly([lower[i],lower[j],upper[j],upper[i]],'glass','#5aace9',1);
    line(upper[i],upper[j],'#fff',2);
  }
  svg += '<g opacity="'+(focus(2,.32))+'">';
  for (const [x,z,r] of [[12,-77,3],[48,-64,8],[72,-70,3],[89,-45,6],[131,-77,4],
    [156,-85,7],[104,-10,3],[137,-3,9],[117,-3,3],[101,28,5],[73,57,7],[58,69,3],
    [125,74,4],[152,55,6],[163,83,3],[25,90,4],[180,18,4],[180,-65,3],[180,77,4]]) {
    bead([x,roof(x)-r-5,z],r);
  }
  svg += '</g>';

  // The sun stays in the sky while the projected point of absorption orbits.
  const sun = [76,68];
  svg += '<g opacity="'+(focus(0,.28))+'">';
  const target = project([-88,2,0]);
  const left = [target[0]-32,target[1]+23], right = [target[0]+31,target[1]-20];
  svg += '<path d="M53 80L'+left+'L'+right+'L88 50Z" fill="url(#ss-light)"/>';
  for (const k of [-1,0,1]) {
    const start = [sun[0]+k*11,sun[1]-k*9];
    const end = project([-88+k*18,2,-21*k]);
    segment(start,end,'#ffb727',3.2,.67);
    segment(start,end,'#fff7b8',1.3);
  }
  oval(...sun,67,67,'glow');
  svg += '<circle cx="76" cy="68" r="36" fill="none" stroke="#fff" stroke-width=".9"/>';
  oval(...sun,26,26,'sun');
  oval(...target,24,12,'glow',.9);
  svg += '</g>';

  function label(number,at,offset) {
    const x = at[0]+offset[0], y = at[1]+offset[1];
    const active = stage === number;
    const color = stage === -1 || stage === number ? '#104ede' : '#506583';
    segment(at,[x,y],'#fff',3,.9);
    segment(at,[x,y],color,1.25);
    svg += '<circle cx="'+at[0]+'" cy="'+at[1]+'" r="3.8" fill="'+color+'" stroke="#fff" stroke-width="1.5"/>';
    svg += '<g transform="translate('+x+' '+y+')">';
    if (active) svg += '<circle r="27" fill="#0051fa" opacity=".18"/>';
    svg += '<circle r="18.5" fill="'+color+'" stroke="white" stroke-width="2.5"/>'+
      '<text y="7.4" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="21" fill="white">'+(number+1)+'</text></g>';
  }
  label(0,target,[-65,40]);
  // Offset number two in near end-on views so the pins never intersect.
  const shift = 29 * Math.max(0, 1-Math.abs(c+.42)*1.65) * Math.max(0,s);
  label(1,project([17,35,-10]),[-6,round(-86-shift)]);
  label(2,project([154,roof(154),10]),[62,-45]);
  return svg+'</g>';
}

export function draw(angle=initial,stage=-1) {
  return svgRoot+materials+scene(angle,stage)+'</svg>';
}

export function mount(exhibit, close) {
  const surface = exhibit.querySelector('.viewport');
  const still = surface.querySelector('img');
  const actions = exhibit.querySelector('.rotate');
  const headings = [...exhibit.querySelectorAll('.stages strong')];
  const events = new AbortController();
  const options = {signal: events.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let angle = initial, target = initial, stage = -1;
  let weights = lighting(stage), frame, drag;
  const buttons = headings.map((heading, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = heading.textContent;
    button.addEventListener('click', () => {
      stage = i;
      updateSelection();
      // Orbit by the shortest route even after several complete drags.
      orbit(angles[i]+360*Math.round((angle-angles[i])/360));
    }, options);
    return button;
  });

  function updateSelection() {
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(i===stage)));
  }

  // Keep the viewport and gradient definitions mounted. Only the projected
  // model changes. No frames are scheduled while the exhibit is at rest.
  surface.insertAdjacentHTML('beforeend',draw());
  const model = surface.querySelector('svg');
  function render() {
    model.lastElementChild.outerHTML = scene(angle,stage,weights);
  }
  function orbit(next) {
    cancelAnimationFrame(frame);
    target = next;
    const start = angle, light = weights, destination = lighting(stage);
    const duration = 320+Math.min(210,Math.abs(target-start)*2);
    const began = performance.now() - 12;
    const step = () => {
      const t = reduced.matches ? 1 : Math.min(1,Math.max(0,(performance.now()-began)/duration));
      const progress = 1-(1-t)**3;
      angle = start+(target-start)*progress;
      weights = between(light,destination,progress);
      render();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    // The first frame gives immediate feedback to key presses.
    step();
  }

  surface.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(frame);
    target = angle;
    weights = lighting(stage);
    surface.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, angle};
  }, options);
  surface.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    target = angle = drag.angle - 270 * (e.clientX - drag.x)/surface.clientWidth;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }, options);
  function finishDrag(event) {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    cancelAnimationFrame(frame);
    render();
  }
  surface.addEventListener('pointerup', finishDrag, options);
  surface.addEventListener('lostpointercapture', finishDrag, options);

  const [left, reset, right, flat] = actions.children;
  left.addEventListener('click', () => orbit(target-20), options);
  right.addEventListener('click', () => orbit(target+20), options);
  reset.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    stage = -1;
    target = angle = initial;
    weights = lighting(stage);
    updateSelection();
    render();
  }, options);
  flat.addEventListener('click', close, options);

  updateSelection();
  still.hidden = true;
  actions.hidden = false;
  headings.forEach((heading,i) => heading.replaceWith(buttons[i]));
  buttons[0].focus({preventScroll:true});
  return () => {
    cancelAnimationFrame(frame);
    events.abort();
    model.remove();
    still.hidden = false;
    actions.hidden = true;
    buttons.forEach((button,i) => button.replaceWith(headings[i]));
  };
}
