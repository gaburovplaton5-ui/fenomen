(() => {
  function playerDocument() {
    let viewport = window;
    while (viewport.parent !== viewport) {
      try {
        if (viewport.innerHeight <= viewport.parent.innerHeight * 2) break;
        void viewport.parent.document.body;
        viewport = viewport.parent;
      } catch {
        break;
      }
    }
    return viewport.document;
  }

  function createPlayer(doc) {
    const style = doc.createElement('style');
    style.textContent = '#vk-review-player{overflow:visible;padding:0;border:1px solid #3a434d;background:#0b0d10;color:#fff;width:min(90vw,46vh);aspect-ratio:9/16;max-width:none;max-height:none;}#vk-review-player::backdrop{background:rgba(4,6,8,.86)}#vk-review-player iframe{display:block;border:0;width:100%;height:100%;background:#0b0d10}#vk-review-player button{position:absolute;top:0;right:-44px;width:36px;height:36px;display:grid;place-items:center;background:#0b0d10;color:#fff;border:1px solid #3a434d;border-radius:0;cursor:pointer;font:26px/1 system-ui;}@media(max-width:600px){#vk-review-player{width:min(90vw,44vh)}#vk-review-player button{top:-42px;right:0}}';
    doc.head.append(style);
    const dialog = doc.createElement('dialog');
    dialog.id = 'vk-review-player';
    dialog.setAttribute('aria-label', 'Видеоплеер');
    const close = doc.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Закрыть видео');
    const player = doc.createElement('iframe');
    player.title = 'Видео VK';
    player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture; screen-wake-lock';
    player.allowFullscreen = true;
    dialog.append(close, player);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { player.removeAttribute('src'); });
    doc.body.append(dialog);
    return dialog;
  }

  function openVideo(trigger) {
    const doc = playerDocument();
    const dialog = doc.getElementById('vk-review-player') || createPlayer(doc);
    const player = dialog.querySelector('iframe');
    const source = new URL(trigger.dataset.vkVideo);
    source.searchParams.set('autoplay', '1');
    player.src = source.href;
    player.title = trigger.dataset.videoTitle || 'Видео VK';
    dialog.setAttribute('aria-label', player.title);
    if (!dialog.open) dialog.showModal();
  }

  function animateReviewStrip(strip) {
    const track = strip.firstElementChild;
    const period = Number(strip.dataset.reviewPeriod);
    const speed = Number(strip.dataset.reviewSpeed || 44);
    if (!track || !period) return;

    strip.style.overflow = 'hidden';
    strip.style.touchAction = 'pan-y';
    strip.style.scrollSnapType = 'none';
    strip.style.userSelect = 'none';
    strip.tabIndex = 0;
    Object.assign(track.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: `${period}px`,
      willChange: 'transform'
    });

    const next = track.cloneNode(true);
    next.setAttribute('aria-hidden', 'true');
    for (const button of next.querySelectorAll('button, [tabindex]')) button.tabIndex = -1;
    strip.append(next);

    const wrap = value => (value % period + period) % period;
    let offset = wrap(Number(strip.dataset.reviewInitial || 0));
    let drag = null;
    let suppressClick = false;
    let keyboardFocus = false;

    function render() {
      track.style.transform = `translate3d(${-offset}px, 0, 0)`;
      next.style.transform = `translate3d(${period - offset}px, 0, 0)`;
    }
    render();

    let previous = performance.now();
    function tick(now) {
      if (!strip.isConnected) return;
      if (!drag && !keyboardFocus) {
        offset = wrap(offset + speed * Math.min((now - previous) / 1000, 0.05));
        render();
      }
      previous = now;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    strip.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: offset, moved: false };
      suppressClick = false;
    });
    strip.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy))) return;
      if (!drag.moved) {
        drag.moved = true;
        strip.setPointerCapture(event.pointerId);
      }
      const scale = strip.getBoundingClientRect().width / strip.offsetWidth || 1;
      offset = wrap(drag.origin - dx / scale);
      render();
    });
    function finishDrag() {
      if (!drag) return;
      suppressClick = drag.moved;
      drag = null;
    }
    strip.addEventListener('pointerup', finishDrag);
    strip.addEventListener('pointercancel', finishDrag);
    strip.addEventListener('lostpointercapture', finishDrag);
    strip.addEventListener('pointerleave', () => {
      if (drag && !drag.moved) finishDrag();
    });
    strip.addEventListener('click', event => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }, true);
    strip.addEventListener('wheel', event => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      offset = wrap(offset + event.deltaX);
      render();
    }, { passive: false });
    strip.addEventListener('focusin', event => {
      if (!event.target.matches(':focus-visible')) return;
      keyboardFocus = true;
      if (!track.contains(event.target)) return;
      const target = event.target.getBoundingClientRect();
      const bounds = strip.getBoundingClientRect();
      if (target.left < bounds.left || target.right > bounds.right) {
        const scale = bounds.width / strip.offsetWidth || 1;
        offset = wrap(offset + (target.left - bounds.left) / scale - 16);
        render();
      }
    });
    strip.addEventListener('focusout', () => { keyboardFocus = false; });
    strip.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      offset = wrap(offset + (event.key === 'ArrowRight' ? 160 : -160));
      render();
    });
  }

  const initializedStrips = new WeakSet();
  function initializeReviewStrips() {
    for (const strip of document.querySelectorAll('[data-review-strip]')) {
      if (initializedStrips.has(strip)) continue;
      initializedStrips.add(strip);
      animateReviewStrip(strip);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeReviewStrips, { once: true });
  } else initializeReviewStrips();
  window.addEventListener('load', initializeReviewStrips, { once: true });

  const clickableVideoStyle = document.createElement('style');
  clickableVideoStyle.textContent = '[data-vk-area], [data-vk-video] { cursor: pointer; }';
  document.head.append(clickableVideoStyle);

  document.addEventListener('click', event => {
    const hit = event.target.closest('[data-vk-video], [data-vk-area]');
    if (!hit) return;
    const trigger = hit.dataset.vkVideo ? hit :
      document.querySelector(`[data-vk-video][data-vk-area="${hit.dataset.vkArea}"]`);
    if (!trigger) return;
    event.preventDefault();
    openVideo(trigger);
  });
  document.addEventListener('keydown', event => {
    const trigger = event.target.closest('[data-vk-video][role="button"]');
    if (!trigger || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    openVideo(trigger);
  });
})();
