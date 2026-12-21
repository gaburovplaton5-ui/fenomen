// Keep the native scrollbar, with a shorter catch-up time for touch screens.
function enableSmoothScroll() {
  const content = document.getElementById('smooth-content');
  if (!content || content.offsetHeight <= window.innerHeight + 1 ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.gsap || !window.ScrollTrigger || !window.ScrollSmoother) return;

  gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
  return ScrollSmoother.create({
    wrapper: '#smooth-wrapper',
    content,
    smooth: 1.1,
    smoothTouch: 0.12,
    effects: false
  });
}
