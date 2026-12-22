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
// The camera and the waterline follow native scrolling. Nothing traps the
// wheel, intercepts touch, or changes the speed of the page.
const opening = document.querySelector('.opening');
const screenOne = document.querySelector('.hero-screen');
const film = screenOne.querySelector('.hero-film');
const movie = film.querySelector('video');
const playback = screenOne.querySelector('.playback');
const progress = playback.querySelector('.progress');
const focusScene = document.getElementById('focus');
const waterline = focusScene.querySelector('.surface');
const wavePaths = waterline.querySelectorAll('path');
const aperture = focusScene.querySelector('.aperture');
const lab = focusScene.querySelector('.lab');
const compactFilm = matchMedia('(max-width:700px) and (min-height:501px)');
const saveData = !!navigator.connection?.saveData;
let pausedByReader = saveData;
let loaded = false;
let visible = false;
let scheduled = false;
let openingEnd = 0;
let heroHeight = 0;
const clamp = value => Math.max(0, Math.min(1, value));

function playFilm() {
  if (reduced.matches || document.hidden || !visible || pausedByReader || !loaded) {
    movie.pause();
    return;
  }
  if (!movie.src) {
    if (!movie.canPlayType('video/mp4')) return;
    movie.src = compactFilm.matches ? 'assets/mobile.mp4' : 'assets/ocean.mp4';
  }
  movie.muted = true;
  movie.play().catch(error => {
    if (error.name === 'NotAllowedError') {
      pausedByReader = true;
      playback.hidden = false;
      announcePlayback();
    }
  });
}
function announcePlayback() {
  playback.setAttribute('aria-label', movie.paused ? 'Play animation' : 'Pause animation');
  playback.classList.toggle('paused', movie.paused);
}
movie.addEventListener('playing', () => {
  film.classList.add('ready');
  playback.hidden = reduced.matches;
  announcePlayback();
});
movie.addEventListener('pause', announcePlayback);
movie.addEventListener('error', () => {
  film.classList.remove('ready');
  playback.hidden = true;
});
movie.addEventListener('timeupdate', () => {
  if (movie.duration) progress.style.strokeDashoffset = 1 - movie.currentTime / movie.duration;
});
playback.addEventListener('click', () => {
  pausedByReader = !movie.paused;
  playFilm();
  announcePlayback();
});
document.addEventListener('visibilitychange', playFilm);
compactFilm.addEventListener('change', () => {
  if (!movie.src) return;
  film.classList.remove('ready');
  movie.pause();
  movie.removeAttribute('src');
  movie.load();
  playFilm();
});
function startFilm() {
  loaded = true;
  if (saveData && !reduced.matches && movie.canPlayType('video/mp4')) playback.hidden = false;
  announcePlayback();
  playFilm();
}
if (document.readyState === 'complete') startFilm();
else window.addEventListener('load', startFilm, {once: true});

// Sample a continuous height field at the surface, its reflection and the thin
// meniscus. The top and bottom contours have slightly different wavelengths.
function crest(phase) {
  const y = (x, edge) => {
    const height = 85 + 35*Math.sin(x/245 + phase) + 21*Math.sin(x/149 - phase*.64);
    return (height + (edge ? 24 + 11*Math.cos(x/158 + phase) : 0)).toFixed(1);
  };
  let line = 'M0 ' + y(0);
  let back = '';
  for (let x = 40; x <= 1600; x += 40) {
    line += 'L' + x + ' ' + y(x);
    back = 'L' + x + ' ' + y(x, true) + back;
  }
  wavePaths[0].setAttribute('d', line + 'V202H0Z');
  wavePaths[1].setAttribute('d', line + back + 'L0 ' + y(0,true) + 'Z');
  wavePaths[2].setAttribute('d', line);
}
function paintScroll() {
  scheduled = false;
  const y = Math.max(0, scrollY);
  const inShot = y < heroHeight - 2;
  if (inShot !== visible) {
    visible = inShot;
    playFilm();
  }
  header.classList.toggle('scrolled', y > openingEnd - header.offsetHeight - 2);
  updateLocation();
  if (y > openingEnd || reduced.matches) return;
  const dive = clamp(y/heroHeight);
  const turn = clamp((y - heroHeight + innerHeight)/(innerHeight + openingEnd - heroHeight));
  waterline.style.opacity = clamp(dive * 8);
  if (dive < 1) crest(1 + dive*6);
  aperture.style.setProperty('--angle', (turn * 245 - 90).toFixed(2) + 'deg');
  lab.style.transform = 'scale(' + (1 + (1 - dive)*.19).toFixed(4) + ')';
}
function queueScroll() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(paintScroll);
}
function measure() {
  openingEnd = opening.offsetTop + opening.offsetHeight;
  heroHeight = screenOne.offsetHeight;
  queueScroll();
}
window.addEventListener('scroll', queueScroll, {passive: true});
window.addEventListener('resize', measure);
if (window.ResizeObserver) new ResizeObserver(measure).observe(opening);
measure();
paintScroll();

// When tabbing backwards, reveal a control covered by the rising water.
screenOne.addEventListener('focusin', event => {
  if (!event.target.matches(':focus-visible') || scrollY < 1) return;
  const bottom = event.target.getBoundingClientRect().bottom;
  const crestTop = focusScene.getBoundingClientRect().top - waterline.offsetHeight;
  if (bottom > crestTop && getComputedStyle(screenOne).position === 'sticky') {
    window.scrollTo({top: opening.offsetTop, behavior: 'instant'});
  }
});

// Small eased camera moves on a fine pointer. Let the compositor do the easing.
screenOne.addEventListener('pointermove', event => {
  if (!visible || reduced.matches || pausedByReader || event.pointerType !== 'mouse') return;
  film.style.setProperty('--x', ((.5 - event.clientX/innerWidth)*1.9) + '%');
  film.style.setProperty('--y', ((.5 - event.clientY/innerHeight)*1.8) + '%');
});
screenOne.addEventListener('pointerleave', () => {
  film.style.removeProperty('--x');
  film.style.removeProperty('--y');
});

// Content is visible by default, including when scripting or animations fail.
const reveals = new Set();
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      if (reduced.matches || target.matches(':focus-within')) return;
      const frame = target.matches('.show-photo,.about-photo,.sample');
      const delay = Math.min(2, [...target.parentNode.children].indexOf(target)) * 65;
      const keyframes = frame
        ? [{clipPath:'inset(0 0 24% 0)', opacity:.18}, {clipPath:'inset(0)', opacity:1}]
        : [{transform:'translateY(32px)', opacity:.15}, {transform:'none', opacity:1}];
      const a = target.animate(keyframes, {duration:frame ? 960 : 710, delay, easing:'cubic-bezier(.18,.77,.18,1)', fill:'backwards'});
      reveals.add(a);
      a.onfinish = a.oncancel = () => reveals.delete(a);
    });
  }, {threshold: .08});
  document.querySelectorAll('#focus .wrap,.heading,.project,.explain,.exhibit,.profile-copy,.about-photo,.campus,.history > div,.recognition > div,.service-intro,.service-photos figure,blockquote,.stories > div,#contact .wrap').forEach(el => observer.observe(el));
}
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    reveals.forEach(a => a.cancel());
    playback.hidden = true;
    film.style.removeProperty('--x');
    film.style.removeProperty('--y');
    lab.style.removeProperty('transform');
    aperture.style.removeProperty('--angle');
  } else if (pausedByReader && (movie.src || saveData)) playback.hidden = false;
  playFilm();
  measure();
});

// Keep the list and ordinary full-image links as the no-script gallery.
const strip = document.querySelector('.photos');
const photos = [...strip.querySelectorAll('a')];

// Each change is visitor-initiated. Keep the displayed photo until the next one decodes.
const portrait = document.querySelector('.portrait');
const heroPaging = document.querySelector('.hero-paging');
const photoLabel = heroPaging.querySelector('.photo-label');
const featured = [
  {image: portrait.querySelector('img'), caption: photoLabel.textContent, alt: portrait.querySelector('img').alt},
  {image: strip.querySelector('a[href*="/chemcon-"] img'), caption: 'CHEMCON 25', alt: 'Muhammad Hussain Rai at CHEMCON 25'},
  {image: strip.querySelector('a[href*="/new-york-"] img'), caption: 'New York City', alt: 'Muhammad Hussain Rai on the waterfront in New York City'}
];
let featuredIndex = 0;
async function stepPhoto(direction) {
  const index = (featuredIndex + direction + featured.length) % featured.length;
  const {image, caption, alt} = featured[index];
  const next = image.cloneNode();
  next.loading = 'eager';
  next.sizes = featured[0].image.sizes;
  next.alt = alt || image.alt;
  heroPaging.querySelectorAll('button').forEach(button => button.setAttribute('aria-disabled', 'true'));
  try {
    await next.decode();
    if (reduced.matches) portrait.replaceChildren(next);
    else {
      const previous = portrait.lastElementChild;
      portrait.replaceChildren(previous, next);
      previous.alt = '';
      next.addEventListener('animationend', () => {
        if (next === portrait.lastElementChild) previous.remove();
      }, {once: true});
    }
    featuredIndex = index;
    photoLabel.textContent = caption;
  } catch {
    photoLabel.textContent = 'Photo unavailable';
  } finally {
    heroPaging.querySelectorAll('button').forEach(button => button.removeAttribute('aria-disabled'));
  }
}
heroPaging.hidden = false;
heroPaging.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button && !button.hasAttribute('aria-disabled')) stepPhoto(button === heroPaging.lastElementChild ? 1 : -1);
});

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
    if (!reduced.matches && full.animate) {
      full.animate([{opacity:.25, transform:'scale(.985)'}, {opacity:1, transform:'none'}], {duration:360, easing:'ease-out'});
    }
  }
  // Story images open at their matching position in the complete gallery.
  document.querySelectorAll('.photos a, .show-photo').forEach(link => link.addEventListener('click', event => {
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

// Load only on request. The still image and descriptions stay put until a
// completely rendered model is available. No WebGL or animation loop is used.
const explore = document.querySelector('.explore');
const exhibit = document.querySelector('#illustration');
const statusText = exhibit.querySelector('[role=status]');
let stop;
function checkMotion() {
  if (reduced.matches && stop) stop();
  explore.hidden = reduced.matches || !!stop;
  document.querySelector('.model-link span').textContent = reduced.matches ? 'Solar still illustration' : 'Explore 3D model';
}
reduced.addEventListener('change', checkMotion);
checkMotion();
explore.addEventListener('click', async () => {
  explore.disabled = true;
  statusText.textContent = 'Loading 3D view…';
  try {
    const {mount} = await import('./model.js');
    if (reduced.matches) {
      statusText.textContent = '';
      return;
    }
    const teardown = mount(exhibit, () => {
      stop();
      explore.focus();
    });
    stop = () => {
      teardown();
      stop = undefined;
      checkMotion();
      statusText.textContent = '';
    };
    explore.hidden = true;
    statusText.textContent = 'Drag sideways to rotate or select a stage.';
    const list = exhibit.querySelector('.stages');
    const y = list.getBoundingClientRect().top;
    if (mobile.matches || y < header.offsetHeight || y >= innerHeight) {
      list.scrollIntoView({block: 'start'});
    }
  } catch {
    statusText.textContent = 'The 3D view is unavailable. The illustration and steps are still here.';
  } finally {
    explore.disabled = false;
  }
});
