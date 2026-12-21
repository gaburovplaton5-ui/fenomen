'use strict';

(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const feather = 76;
  const branchDistance = 190;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function boxWithin(element, screen) {
    let x = 0;
    let y = 0;
    for (let node = element; node && node !== screen; node = node.offsetParent) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return { x, y, width: element.offsetWidth, height: element.offsetHeight };
  }

  function setMask(element, value) {
    element.style.maskImage = value;
    element.style.webkitMaskImage = value;
  }

  function readFaqRange(range) {
    const box = range.screen.getBoundingClientRect();
    const scale = box.width / range.screen.offsetWidth;
    if (!scale) return false;
    const start = Math.round(((range.startElement.getBoundingClientRect().top - box.top) / scale + range.screen.scrollTop) * 100) / 100;
    const end = Math.round(((range.endElement.getBoundingClientRect().bottom - box.top) / scale + range.screen.scrollTop) * 100) / 100;
    const changed = start !== range.start || end !== range.end;
    range.start = start;
    range.end = end;
    return changed;
  }

  function buildGuides(screens) {
    const firstBox = screens[0].getBoundingClientRect();
    const scale = firstBox.width / screens[0].offsetWidth;
    const verticals = [];
    const horizontals = [];
    const faqRanges = [];

    for (const screen of screens) {
      const screenY = (screen.getBoundingClientRect().top - firstBox.top) / scale;
      let fixedRange;
      const startElement = screen.querySelector('[data-faq-boundary="start"]');
      const endElement = screen.querySelector('[data-faq-boundary="end"]');
      if (startElement && endElement) {
        fixedRange = { screen, startElement, endElement };
        readFaqRange(fixedRange);
        faqRanges.push(fixedRange);
      }
      const vertical = [...screen.querySelectorAll('[data-grid-reveal="vertical"]')]
        .map(element => ({ element, ...boxWithin(element, screen) }));
      verticals.push(...vertical.map(line => ({ ...line, localY: line.y, y: screenY + line.y,
        fixedRange: line.element.hasAttribute('data-faq-grid') ? fixedRange : undefined })));

      for (const element of screen.querySelectorAll('[data-grid-reveal="horizontal"]')) {
        const line = boxWithin(element, screen);
        const points = [...new Set(vertical.filter(guide =>
          guide.x >= line.x && guide.x <= line.x + line.width &&
          line.y >= guide.y && line.y <= guide.y + guide.height
        ).map(guide => guide.x - line.x))].sort((a,b) => a-b);
        const nodes = points.map(x => {
          const node = document.createElement('span');
          node.className = 'grid-reveal-node';
          node.setAttribute('aria-hidden','true');
          node.style.left = `${line.x + x}px`;
          node.style.top = `${line.y}px`;
          screen.append(node);
          return node;
        });
        const origins = points.length ? points : [line.width / 2];
        const gaps = origins.slice(1).map((x,i) => (x - origins[i]) / 2);
        const radius = Math.max(origins[0], line.width - origins.at(-1), ...gaps);
        horizontals.push({ element, ...line, y: screenY + line.y, origins, nodes, radius });
      }
    }
    const lastBox = screens.at(-1).getBoundingClientRect();
    return { verticals, horizontals, faqRanges, height: (lastBox.bottom - firstBox.top) / scale };
  }

  function revealVertical(line, front) {
    const passed = clamp(front - line.y, 0, line.height + feather);
    const start = line.fixedRange ? line.fixedRange.start - line.localY : undefined;
    const end = line.fixedRange ? line.fixedRange.end - line.localY : undefined;
    const rangeChanged = start !== line.lastStart || end !== line.lastEnd;
    if (!rangeChanged && line.last !== undefined && Math.abs(passed - line.last) < .15 && passed !== 0 && passed !== line.height + feather) return;
    if (!rangeChanged && passed === line.last) return;
    line.last = passed;
    line.lastStart = start;
    line.lastEnd = end;
    if (passed >= line.height + feather) {
      setMask(line.element, '');
      line.element.style.setProperty('--grid-tip-alpha', '0');
      return;
    }
    // Negative stops keep adjacent vertical segments continuous at screen boundaries.
    const mask = passed === 0 ? 'linear-gradient(transparent,transparent)' :
      `linear-gradient(to bottom, #000 ${passed-feather}px, transparent ${passed}px)`;
    const fixedMask = line.fixedRange ?
      `,linear-gradient(to bottom, transparent ${start}px, #000 ${start}px, #000 ${end}px, transparent ${end}px)` : '';
    setMask(line.element, mask + fixedMask);
    line.element.style.setProperty('--grid-tip-y', `${passed-74}px`);
    const tip = passed === 0 ? 0 : (line.fixedRange ? clamp(Math.max(start-passed, passed-end) / feather, 0, 1) : 1);
    line.element.style.setProperty('--grid-tip-alpha', `${tip * .7}`);
  }

  function revealHorizontal(line, front) {
    const progress = clamp((front - line.y - 8) / branchDistance, 0, 1);
    if (progress === line.last) return;
    line.last = progress;
    if (progress === 0 || progress === 1) {
      setMask(line.element, progress === 0 ? 'linear-gradient(transparent,transparent)' : '');
    } else {
      const eased = progress * progress * (3 - 2 * progress);
      const radius = Math.max(.1, (line.radius + 24) * eased);
      const inner = Math.max(0, radius - 24);
      const alpha = Math.min(1, progress * 4);
      setMask(line.element, line.origins.map(x =>
        `radial-gradient(ellipse ${radius}px 3px at ${x}px 50%, rgba(0,0,0,${alpha}) ${inner}px, transparent ${radius}px)`
      ).join(','));
    }
    const pulse = Math.sin(Math.PI * progress);
    line.element.style.setProperty('--grid-branch-alpha', `${pulse * .22}`);
    for (const node of line.nodes) {
      node.style.opacity = `${pulse * .62}`;
      node.style.transform = `translate(-50%, -50%) scale(${.55 + progress * .85})`;
    }
  }

  function start() {
    const screens = [...document.querySelectorAll('[data-screen]')];
    if (!screens.length || reducedMotion.matches) return;
    const first = screens[0];
    const initialBox = first.getBoundingClientRect();
    if (!initialBox.width) return;
    // A full-height artboard in the editor is a static canvas. The scrolling
    // preview (and individual artboards opened as pages) plays the animation.
    if (screens.at(-1).getBoundingClientRect().bottom <= innerHeight + 2) return;
    const guides = buildGuides(screens);
    let front = -feather;
    let lastTime = performance.now();
    for (const line of guides.verticals) revealVertical(line, front);
    for (const line of guides.horizontals) revealHorizontal(line, front);

    function draw(time) {
      if (reducedMotion.matches) {
        for (const line of guides.verticals) revealVertical(line, Infinity);
        for (const line of guides.horizontals) revealHorizontal(line, Infinity);
        return;
      }
      const box = first.getBoundingClientRect();
      const scale = box.width / first.offsetWidth;
      if (scale > 0) {
        const remaining = box.top + guides.height * scale - innerHeight;
        const endBoost = clamp(1 - remaining / (innerHeight * .6), 0, 1);
        const target = (innerHeight * (.82 + .18 * endBoost) - box.top) / scale
          + endBoost * (branchDistance + feather);
        const elapsed = Math.min(80, Math.max(0, time - lastTime));
        const previous = front;
        front += (target - front) * (1 - Math.exp(-elapsed / 125));
        if (Math.abs(target - front) < .15) front = target;
        const faqChanged = guides.faqRanges.map(readFaqRange).some(Boolean);
        if (front !== previous || faqChanged) {
          for (const line of guides.verticals) revealVertical(line, front);
          for (const line of guides.horizontals) revealHorizontal(line, front);
        }
      }
      lastTime = time;
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  if (document.querySelector('x-dc')) {
    addEventListener('load', () => requestAnimationFrame(start), { once: true });
  } else {
    requestAnimationFrame(start);
  }
})();
