'use strict';

const header = document.querySelector('#site-nav');
const nav = document.querySelector('#navigation');
const mobile = matchMedia('(max-width: 850px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Request native smooth scrolling for intentional section jumps only.
let restoreScroll;
document.addEventListener('click', event => {
  if (event.defaultPrevented || reduced.matches || !event.target.closest('a[href^="#"]')) return;
  document.documentElement.classList.add('follow-anchor');
  clearTimeout(restoreScroll);
  restoreScroll = setTimeout(() => document.documentElement.classList.remove('follow-anchor'), 2500);
});
document.addEventListener('scrollend', () => document.documentElement.classList.remove('follow-anchor'));

const links = [...nav.querySelectorAll('a')];
const sections = links.map(link => document.querySelector(link.hash));
function updateLocation() {
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  let current = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= header.offsetHeight + innerHeight * .2) current = i;
  });
  if (end) current = links.length - 1;
  if (links[current].hasAttribute('aria-current')) return;
  links.forEach(link => link.removeAttribute('aria-current'));
  links[current].setAttribute('aria-current', 'location');
}

// One photograph per screen. Move the background independently from the text
// without taking control of the visitor's wheel, touch or keyboard scrolling.
const hero = document.getElementById('hero');
const scenes = [hero, ...document.querySelectorAll('.chapter')].map(section => ({
  section,
  photo: section.querySelector('.portrait, .chapter-art'),
  last: null
}));
let scheduled = false;
function paintScroll() {
  scheduled = false;
  const height = window.innerHeight;
  const top = header.offsetHeight;
  const frames = scenes.map(({section}) => section.getBoundingClientRect());
  const still = reduced.matches;
  header.classList.toggle('scrolled', scrollY > 32);
  updateLocation();

  scenes.forEach((scene, i) => {
    const {top:y, bottom} = frames[i];
    const origin = i === 0 ? 0 : top;
    const distance = (y - origin) / Math.max(1, height - origin);
    // Always settle to the original framing at the section link. Drop the
    // compositing layer when the photo leaves the viewport.
    const t = still || y >= height || bottom <= 0 || Math.abs(distance) < .001
      ? 0 : Math.min(1, Math.max(-1, distance));
    if (t === scene.last) return;
    scene.last = t;
    const zoom = 1 + (t > 0 ? .105 : .075) * Math.abs(t);
    const drift = -t * (mobile.matches ? 5.5 : 8);
    scene.photo.style.transform = t ? 'translate3d(0,' + drift + '%,0) scale(' + zoom + ')' : '';
  });
}
function queueScroll() {
  if (!scheduled) requestAnimationFrame(paintScroll);
  scheduled = true;
}
window.addEventListener('scroll', queueScroll, {passive:true});
window.addEventListener('resize', queueScroll);
window.addEventListener('pageshow', queueScroll);
paintScroll();

let entrance;
if (window.gsap && !reduced.matches && !scrollY && (!location.hash || location.hash === '#hero')) {
  entrance = window.gsap.timeline({defaults:{ease:'power3.out', clearProps:'transform,opacity,clipPath'}})
    .from('.scene.reunion', {duration:1.9, scale:1.065, ease:'power2.out'}, 0)
    .from('.intro .eyebrow', {duration:.78, opacity:.14, x:-14}, .02)
    .fromTo('h1 span', {yPercent:56, clipPath:'inset(-12% -10% 112% -10%)'},
      {duration:1.06, yPercent:0, clipPath:'inset(-12% -10% -18% -10%)', stagger:.105}, .045)
    .from('.statement', {duration:.88, opacity:.12, y:20}, .21)
    .from('.actions .icon', {duration:.82, x:-8, stagger:.06}, .29)
    .from('.hero-base', {duration:.9, opacity:.18, y:10}, .36);
}

// No pre-hidden content. Text enters as its actual lines become visible,
// independent of how much empty space a portrait needs above the copy.
const reveals = new Set();
function reveal(el, frames, duration, delay = 0) {
  const a = el.animate(frames, {duration, delay, easing:'cubic-bezier(.2,.75,.16,1)', fill:'backwards'});
  reveals.add(a);
  a.onfinish = a.oncancel = () => reveals.delete(a);
}
function rise(el, delay, amount = 21) {
  reveal(el,[{opacity:.1, transform:'translate3d(0,'+amount+'px,0)'},{opacity:1, transform:'none'}],820,delay);
}
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (reduced.matches || target.matches(':focus-within')) continue;
      if (target.matches('.chapter h2')) {
        const copy = target.closest('.chapter-copy');
        reveal(copy.querySelector('.eyebrow'),
          [{opacity:.1, transform:'translateX(-15px)'}, {opacity:1, transform:'none'}], 810);
        [...target.children].forEach((line, index) => {
          reveal(line, [
            {opacity:.12, transform:'translateY(55%)', clipPath:'inset(-15% -10% 105% -10%)'},
            {opacity:1, transform:'none', clipPath:'inset(-15% -10% -25% -10%)'}
          ], 1080, 40 + index * 115);
        });
        rise(copy.querySelector('.reflection'), 220, 24);
      } else if (target.matches('.skill-group')) {
        rise(target.querySelector('h3'), 0, 12);
        target.querySelectorAll('li').forEach((row, i) => rise(row, 42 + i * 48, 14));
      } else if (target.matches('.campus')) {
        reveal(target,[{clipPath:'inset(0 0 18% 0)', opacity:.25},{clipPath:'inset(0)', opacity:1}],980);
      } else {
        rise(target, Math.min(2, [...target.parentNode.children].indexOf(target)) * 60);
      }
    }
  }, {threshold:.06});
  document.querySelectorAll('.chapter h2,.skills-intro,.skill-group,.heading,.project,.lab-head,.fig,.bio,.campus,.history > div,.recognition > div,.service-intro,.service-photos figure,blockquote,.stories > div,#contact .wrap').forEach(el => observer.observe(el));
}
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    reveals.forEach(a => a.cancel());
    entrance?.progress(1);
  }
  queueScroll();
});

// Keep the list and ordinary full-image links as the no-script gallery.
const strip = document.querySelector('.photos');
const photos = [...strip.querySelectorAll('a')];

const paging = document.querySelector('.paging');
const dialog = document.querySelector('dialog');
paging.hidden = false;
[...paging.children].forEach((button, index) => {
  button.addEventListener('click', () => {
    const step = photos[1].offsetLeft - photos[0].offsetLeft;
    const count = Math.max(1, Math.round(strip.clientWidth / step));
    const last = strip.scrollWidth - strip.clientWidth;
    const left = index ? (strip.scrollLeft >= last - 2 ? 0 : strip.scrollLeft + step * count)
                       : (strip.scrollLeft < 2 ? last : strip.scrollLeft - step * count);
    strip.scrollTo({left, behavior: reduced.matches ? 'instant' : 'smooth'});
  });
});
if (dialog.showModal) {
  let active = 0;
  function display(index) {
    active = (index + photos.length) % photos.length;
    const photo = photos[active];
    dialog.querySelector('span').textContent = (active + 1) + ' / ' + photos.length + ' · ' + photo.textContent.trim();
    const full = dialog.querySelector('img');
    full.src = photo.href;
    dialog.querySelector('.original').href = photo.href;
    if (!reduced.matches && full.animate) {
      full.animate([{opacity:.25, transform:'scale(.985)'}, {opacity:1, transform:'none'}], {duration:360, easing:'ease-out'});
    }
  }
  // Story images open at their matching position in the complete gallery.
  document.querySelectorAll('.photos a, .show-photo, .chapter .open-photo').forEach(link => link.addEventListener('click', event => {
    const index = photos.findIndex(photo => photo.href === link.href);
    if (index < 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    display(index);
    dialog.showModal();
  }));
  dialog.querySelector('.dismiss').onclick = () => dialog.close();
  dialog.querySelector('.previous').onclick = () => display(active - 1);
  dialog.querySelector('.next').onclick = () => display(active + 1);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') display(active - 1);
    if (event.key === 'ArrowRight') display(active + 1);
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

// Keep the poster and topic explanations usable before WebGL is requested.
const lab = document.querySelector('#illustration');
const launch = lab.querySelector('.explore');
const notice = lab.querySelector('.lab-status');
const out = name => lab.querySelector('[data-out="' + name + '"]');
let model;
let topic = 'light';

// Apparent solar-to-vapour efficiency: rate × latent heat ÷ 1 sun (3.6 MJ m⁻² h⁻¹).
const rateInput = lab.querySelector('#rate');
rateInput.addEventListener('input', event => {
  const rate = Number(event.target.value), eta = rate * 2.43 / 3.6 * 100;
  out('rate').textContent = rate.toFixed(2) + ' kg m⁻² h⁻¹';
  out('eta').textContent = Math.round(eta) + '%';
  out('verdict').textContent = eta > 100
    ? 'Above 100%: energy also came from the surroundings, or an assumption needs checking.'
    : 'Within what sunlight alone could supply, before losses.';
  const check = lab.querySelector('.check');
  check.style.setProperty('--fill', Math.min(100, eta / 2.7) + '%');
  check.classList.toggle('over', eta > 100);
});

rateInput.disabled = false;
rateInput.dispatchEvent(new Event('input'));

const panels = [...lab.querySelectorAll('.modes > li')];
const tabs = lab.querySelector('.tabs');
function select(mode) {
  topic = mode;
  panels.forEach(panel => { panel.hidden = panel.dataset.mode !== mode; });
  [...tabs.children].forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)));
  lab.querySelector('.legend').hidden = !lab.classList.contains('live') || mode !== 'heat';
  model?.set({mode});
}
panels.forEach(panel => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.mode = panel.dataset.mode;
  button.textContent = panel.querySelector('h4').textContent;
  button.addEventListener('click', () => select(button.dataset.mode));
  tabs.append(button);
});
tabs.hidden = false;
lab.classList.add('ready');
select(topic);

function showScene(live) {
  lab.classList.toggle('live', live);
  lab.querySelectorAll('.shape,.geometry,.view-controls,.slider').forEach(el => { el.hidden = !live; });
  lab.querySelector('.legend').hidden = !live || topic !== 'heat';
  notice.textContent = live ? '' : '3D is unavailable here. You can still explore the illustration and all six topics.';
}

async function startModel() {
  if (model || launch.disabled) return;
  const fromPoster = document.activeElement === launch;
  launch.disabled = true;
  approach.disconnect();
  reduced.removeEventListener('change', prepareScene);
  launch.querySelector('span').textContent = 'Loading 3D…';
  notice.textContent = 'Loading the interactive evaporator…';
  try {
    const {mount} = await import('./model.js?v=evaporator-2');
    model = mount(lab);
  } catch (error) {
    showScene(false);
    launch.hidden = true;
    return;
  }
  launch.hidden = true;
  showScene(true);
  model.canvas.addEventListener('webglcontextlost', () => showScene(false));
  model.canvas.addEventListener('webglcontextrestored', () => showScene(true));
  if (fromPoster && document.activeElement === document.body) {
    lab.querySelector('[data-turn]').focus({preventScroll: true});
  }

  const format = {
    ratio: v => v.toFixed(2),
    salinity: v => v + ' wt% NaCl',
    hours: v => v + ' h',
    days: v => 'Day ' + v
  };
  for (const name of Object.keys(format)) {
    lab.querySelector('#' + name).addEventListener('input', event => {
      const value = Number(event.target.value);
      out(name).textContent = format[name](value);
      if (name === 'ratio') out('area').textContent = (1 + 4 * value).toFixed(1) + '×';
      model.set({[name]: value});
    });
    // Browsers can restore slider positions on reload.
    lab.querySelector('#' + name).dispatchEvent(new Event('input'));
  }
  lab.querySelectorAll('[data-shape]').forEach(button => button.addEventListener('click', () => {
    const flat = button.dataset.shape === 'flat';
    lab.querySelectorAll('[data-shape]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    lab.querySelector('.geometry input').disabled = flat;
    out('area').textContent = flat ? '1.0×' : (1 + 4 * Number(lab.querySelector('#ratio').value)).toFixed(1) + '×';
    model.set({shape: button.dataset.shape});
  }));
  lab.querySelectorAll('[data-turn]').forEach(button => button.addEventListener('click', () => model.turn(Number(button.dataset.turn))));
  lab.querySelector('[data-reset]').addEventListener('click', () => model.reset());
  const play = lab.querySelector('[data-play]');
  function showPlay(playing) {
    play.classList.toggle('paused', !playing);
    play.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
  }
  play.addEventListener('click', () => {
    const playing = !model.state.playing;
    model.set({playing});
    showPlay(playing);
  });
  showPlay(model.state.playing);
  reduced.addEventListener('change', () => showPlay(model.state.playing));
  select(topic);
}

// Load as the section approaches. The renderer waits for the actual canvas
// to enter the viewport, and stops drawing whenever it leaves.
let approach;
function prepareScene() {
  launch.hidden = !reduced.matches;
  if (reduced.matches) approach.disconnect();
  else approach.observe(lab.querySelector('.stage'));
}

if ('IntersectionObserver' in window && 'ResizeObserver' in window) {
  approach = new IntersectionObserver(entries => {
    if (!reduced.matches && entries.some(entry => entry.isIntersecting)) startModel();
  }, {rootMargin: '0px 0px 480px'});
  launch.addEventListener('click', startModel);
  reduced.addEventListener('change', prepareScene);
  prepareScene();
} else {
  showScene(false);
}
