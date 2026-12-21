'use strict';

// Preserve anchor destinations and give the reference's 500 ms tap feedback.
const motionButtonTimers = new WeakMap();
document.addEventListener('click', event => {
  const button = event.target.closest('a.motion-cta, button.motion-cta');
  if (!button) return;
  if (button.getAttribute('href') === '#') event.preventDefault();
  if (motionButtonTimers.has(button)) return;
  button.setAttribute('data-motion-tap', '');
  const timer = setTimeout(() => {
    button.removeAttribute('data-motion-tap');
    motionButtonTimers.delete(button);
  }, 500);
  motionButtonTimers.set(button, timer);
});
