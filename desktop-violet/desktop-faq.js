'use strict';

(() => {
  const expansion = 76;

  function start() {
    const accordion = document.querySelector('[data-faq-accordion]');
    if (!accordion) return;
    const elements = [...accordion.querySelectorAll('[data-faq-row]')];
    const buttons = [...accordion.querySelectorAll('[data-faq-toggle]')];
    const rules = [...accordion.querySelectorAll('[data-faq-rule]')];
    let open = 0;

    function rowAt(x, y) {
      // Use the actual separator positions, including their animated offsets.
      const first = rules[0].getBoundingClientRect();
      if (x < first.left || x > first.right || y < first.top) return -1;
      for (let row = 0; row < buttons.length; row++) {
        const next = rules[row + 1].getBoundingClientRect();
        if (y < next.top || (row === buttons.length - 1 && y <= next.bottom)) return row;
      }
      return -1;
    }

    function update() {
      for (const element of elements) {
        const row = Number(element.dataset.faqRow);
        // The source positions already include the first question's answer.
        const initialOffset = row > 0 ? expansion : 0;
        const nextOffset = open !== null && row > open ? expansion : 0;
        element.style.setProperty('--faq-shift', `${nextOffset - initialOffset}px`);
        const expanded = row === open;

        if (element.hasAttribute('data-faq-answer')) element.setAttribute('aria-hidden', String(!expanded));
        if (element.hasAttribute('data-faq-toggle')) {
          element.setAttribute('aria-expanded', String(expanded));
          element.style.borderColor = expanded ? '#7F98FF' : '#3A434D';
          element.style.color = expanded ? '#7F98FF' : '#C6CFD6';
        }
        if (element.hasAttribute('data-faq-question')) element.style.color = expanded ? '#FFFFFF' : '#E6E9EC';
        if (element.hasAttribute('data-faq-number')) element.style.color = expanded ? '#7F98FF' : '#6B7682';
      }
    }

    accordion.addEventListener('click', event => {
      const element = event.target.closest('[data-faq-toggle],[data-faq-question],[data-faq-number],[data-faq-answer]');
      const row = event.detail === 0 && element ? Number(element.dataset.faqRow) : rowAt(event.clientX, event.clientY);
      if (row < 0 || row >= buttons.length) return;
      open = open === row ? null : row;
      update();
    });

    accordion.addEventListener('pointermove', event => {
      accordion.classList.toggle('faq-clickable', rowAt(event.clientX, event.clientY) !== -1);
    });

    accordion.addEventListener('pointerleave', () => accordion.classList.remove('faq-clickable'));

    accordion.addEventListener('keydown', event => {
      const index = buttons.indexOf(event.target);
      if (index < 0) return;
      const destination = { ArrowDown: (index + 1) % buttons.length, ArrowUp: (index + buttons.length - 1) % buttons.length, Home: 0, End: buttons.length - 1 }[event.key];
      if (destination === undefined) return;
      event.preventDefault();
      buttons[destination].focus();
    });
  }

  if (document.querySelector('x-dc')) {
    addEventListener('load', () => requestAnimationFrame(start), { once: true });
  } else {
    requestAnimationFrame(start);
  }
})();
