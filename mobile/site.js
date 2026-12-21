'use strict';
const mobileSite = document.getElementById('mobile-site');
const mobileWrap = document.getElementById('mobile-wrap');
function fitMobile() {
  const scale = Math.min(1, innerWidth / 390);
  mobileSite.style.transform = `scale(${scale})`;
  mobileWrap.style.width = `${390 * scale}px`;
  mobileWrap.style.height = `${mobileSite.offsetHeight * scale}px`;
}
fitMobile();
addEventListener('resize', fitMobile);
addEventListener('load', fitMobile);
const menuButton = document.querySelector('.menu-btn');
const menuPopup = document.querySelector('.menu-popup');
menuButton.addEventListener('click', () => {
  menuPopup.hidden = !menuPopup.hidden;
  menuButton.setAttribute('aria-expanded', String(!menuPopup.hidden));
});
menuPopup.addEventListener('click', e => {
  if (e.target.closest('a')) { menuPopup.hidden = true; menuButton.setAttribute('aria-expanded', 'false'); }
});
mobileSite.addEventListener('click', e => {
  const anchor = e.target.closest('a[href^="#"]');
  if (!anchor || !anchor.hash) return;
  const target = document.getElementById(anchor.hash.slice(1));
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
});
const rows = [...document.querySelectorAll('.faq-row')];
rows.forEach(row => row.addEventListener('click', () => {
  const willOpen = !row.classList.contains('open');
  rows.forEach(item => {
    const open = item === row && willOpen;
    item.classList.toggle('open', open);
    item.querySelector('button').setAttribute('aria-expanded', String(open));
    item.querySelector('.faq-toggle').textContent = open ? '−' : '+';
    item.querySelector('.faq-answer').setAttribute('aria-hidden', String(!open));
  });
}));
function updateTimer() {
  const remaining = Math.max(0, Math.floor((Date.UTC(2026,11,31,21) - Date.now()) / 1000));
  const values = [Math.floor(remaining/86400), Math.floor(remaining%86400/3600), Math.floor(remaining%3600/60), remaining%60];
  document.querySelectorAll('[data-timer]').forEach((el,i) => el.textContent = String(values[i]).padStart(2,'0'));
}
updateTimer();
setInterval(updateTimer, 1000);
const fullArtboard = innerHeight >= mobileSite.offsetHeight - 2;
if (!fullArtboard && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.remove('waiting');
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, {threshold:.12});
  document.querySelectorAll('.reveal,.chart-animate').forEach(element => {
    if (element.classList.contains('reveal')) element.classList.add('waiting');
    observer.observe(element);
  });
} else document.querySelectorAll('.chart-animate').forEach(el=>el.classList.add('is-visible'));
