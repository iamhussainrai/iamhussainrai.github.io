'use strict';

const header = document.querySelector('#site-nav');
const nav = document.querySelector('#navigation');
const toggle = document.querySelector('.nav-toggle');
const cv = header.querySelector('.cv');
const mobile = matchMedia('(max-width: 850px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  nav.hidden = mobile.matches && !open;
  if (open) nav.scrollTop = 0;
}

function layoutMenu() {
  const wasInside = nav.contains(document.activeElement);
  // The visual and keyboard orders agree on both sides of the breakpoint.
  if (mobile.matches) toggle.before(cv);
  else nav.after(cv);
  toggle.hidden = !mobile.matches;
  setMenu(false);
  if (mobile.matches && wasInside) toggle.focus();
}

toggle.addEventListener('click', () => setMenu(nav.hidden));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobile.matches && !nav.hidden) {
    setMenu(false);
    toggle.focus();
  }
});
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !mobile.matches) return;
  setMenu(false);
  // A selected destination should receive keyboard focus, even on a repeated anchor.
  const section = document.querySelector(link.hash);
  section.tabIndex = -1;
  section.focus({preventScroll: true});
});
function dismissOutside(event) {
  if (!nav.hidden && mobile.matches && !toggle.contains(event.target) && !nav.contains(event.target)) setMenu(false);
}
document.addEventListener('focusin', dismissOutside);
document.addEventListener('click', dismissOutside);
mobile.addEventListener('change', layoutMenu);
layoutMenu();
document.documentElement.classList.add('enhanced');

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
  photos.forEach((link, index) => link.addEventListener('click', event => {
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
