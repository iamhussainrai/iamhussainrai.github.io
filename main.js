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
// The original photograph, research summary and links work without the motion library.
const hero = document.getElementById('hero');
const portrait = hero.querySelector('.portrait');
const heroPaging = hero.querySelector('.hero-paging');
const photoLabel = hero.querySelector('.photo-label');
const motion = window.gsap;
const photoLink = hero.querySelector('.place');
const firstPhoto = portrait.querySelector('img');
const featured = [
  {key:'reunion', src:firstPhoto.src, caption:photoLabel.textContent, alt:firstPhoto.alt},
  {key:'park', src:'assets/photos/hussain-768.webp', caption:'Central Park, New York', alt:'Muhammad Hussain Rai in Central Park, New York'},
  {key:'chemcon', src:'assets/photos/chemcon-800.webp', caption:'CHEMCON 25', alt:'Muhammad Hussain Rai at CHEMCON 25'},
  {key:'concord', src:'assets/photos/talk-800.webp', caption:'Concord University', alt:'Muhammad Hussain Rai speaking about Pakistan at Concord University'}
];
let featuredIndex = 0;
let loadingPhoto = false;
let transition;
let entrance;

// Scroll at the browser's normal speed. Transform just the photo as the page leaves it.
let scheduled = false;
let lastOffset = 0;
function paintScroll() {
  scheduled = false;
  const y = Math.max(0, scrollY);
  const height = hero.offsetHeight;
  header.classList.toggle('scrolled', y > 32);
  updateLocation();
  const offset = reduced.matches || y >= height || mobile.matches ? 0 : Math.round(y * .16);
  if (offset !== lastOffset) {
    portrait.style.transform = offset ? 'translate3d(0,' + offset + 'px,0)' : '';
    lastOffset = offset;
  }
}
function queueScroll() {
  if (!scheduled) requestAnimationFrame(paintScroll);
  scheduled = true;
}
window.addEventListener('scroll', queueScroll, {passive: true});
window.addEventListener('resize', queueScroll);
paintScroll();

if (motion && !reduced.matches && !location.hash && !scrollY) {
  entrance = motion.timeline({defaults:{ease:'power3.out',clearProps:'transform,opacity,clipPath'}})
    .from('.scene.reunion', {duration:1.55, scale:1.047, ease:'power2.out'}, 0)
    .from('.intro .eyebrow', {duration:.68, opacity:.2, y:9}, 0)
    .fromTo('h1 span', {yPercent:34, clipPath:'inset(-6% -10% 106% -10%)'},
      {duration:.92, yPercent:0, clipPath:'inset(-6% -10% -10% -10%)', stagger:.09}, .025)
    .from('.statement', {duration:.68, opacity:.3, y:13}, .17)
    .from('.actions .icon', {duration:.7, x:-7, stagger:.05}, .19);
}

// Hold the current frame until the new photo is decoded. Slide changes only happen on request.
async function stepPhoto(direction) {
  if (loadingPhoto) return;
  loadingPhoto = true;
  transition?.progress(1);
  entrance?.progress(1);
  const index = (featuredIndex + direction + featured.length) % featured.length;
  const {key, src, caption, alt} = featured[index];
  const image = key === 'reunion' ? firstPhoto.cloneNode() : new Image();
  image.alt = alt;
  if (key !== 'reunion') image.src = src;
  const next = document.createElement('div');
  next.className = 'scene ' + key;
  next.append(image);
  try {
    await image.decode();
  } catch {
    photoLabel.textContent = 'Photo unavailable';
    loadingPhoto = false;
    return;
  }
  featuredIndex = index;
  photoLabel.textContent = caption;
  photoLink.href = src;
  const previous = portrait.lastElementChild;
  previous.setAttribute('aria-hidden', 'true');
  portrait.append(next);
  loadingPhoto = false;
  if (motion && !reduced.matches) {
    transition = motion.timeline({onComplete:() => previous.remove()})
      .from(next, {duration:.76, opacity:0, ease:'power2.inOut', clearProps:'opacity'}, 0)
      .from(next, {duration:1.08, scale:1.05, ease:'power3.out', clearProps:'transform'}, 0)
      .from(photoLabel, {duration:.55, opacity:0, x:direction*10, ease:'power2.out', clearProps:'opacity,transform'}, 0);
  } else previous.remove();
}
heroPaging.querySelectorAll('button').forEach(button => button.hidden = false);
heroPaging.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) stepPhoto(button === heroPaging.lastElementChild ? 1 : -1);
});
heroPaging.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

// Content is visible by default, including when scripting or animations fail.
const reveals = new Set();
if ('IntersectionObserver' in window && Element.prototype.animate) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      if (reduced.matches || target.matches(':focus-within')) return;
      const frame = target.matches('.campus');
      const landscape = target.matches('.chapter-art');
      const delay = Math.min(2, [...target.parentNode.children].indexOf(target)) * 65;
      const keyframes = landscape
        ? [{transform:'scale(1.04)'}, {transform:'none'}]
        : frame
        ? [{clipPath:'inset(0 0 24% 0)', opacity:.18}, {clipPath:'inset(0)', opacity:1}]
        : [{transform:'translateY(32px)', opacity:.15}, {transform:'none', opacity:1}];
      const a = target.animate(keyframes, {duration:landscape ? 1500 : frame ? 960 : 710, delay, easing:'cubic-bezier(.18,.77,.18,1)', fill:'backwards'});
      reveals.add(a);
      a.onfinish = a.oncancel = () => reveals.delete(a);
    });
  }, {threshold: .08});
  document.querySelectorAll('.heading,.project,.explain,.exhibit,.chapter-art,.chapter-copy,.bio,.campus,.history > div,.recognition > div,.service-intro,.service-photos figure,blockquote,.stories > div,#contact .wrap').forEach(el => observer.observe(el));
}
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    reveals.forEach(a => a.cancel());
    entrance?.progress(1);
    transition?.progress(1);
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
  document.querySelectorAll('.photos a, .show-photo, .open-photo').forEach(link => link.addEventListener('click', event => {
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
