'use strict';

const header = document.querySelector('#site-nav');
const nav = document.querySelector('#navigation');
const mobile = matchMedia('(max-width: 850px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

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
window.addEventListener('scroll', updateLocation, {passive: true});
window.addEventListener('resize', updateLocation);
updateLocation();

// Keep the list and ordinary full-image links as the no-script gallery.
const strip = document.querySelector('.photos');
const photos = [...strip.querySelectorAll('a')];

// Each change is visitor-initiated. Keep the displayed photo until the next one decodes.
const portrait = document.querySelector('.portrait');
const heroPaging = document.querySelector('.hero-paging');
const photoLabel = heroPaging.querySelector('.photo-label');
const featured = [
  {image: portrait.querySelector('img'), caption: photoLabel.textContent},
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
    portrait.replaceChildren(next);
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
    dialog.querySelector('img').src = photo.href;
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
