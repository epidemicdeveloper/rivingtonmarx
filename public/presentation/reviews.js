(() => {
      const layout = document.querySelector('.review-layout');
      const services = document.querySelector('.services-menu');
      const servicesMenu = services.querySelector('details');
      services.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') servicesMenu.open = true;
      });
      services.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse' && !services.querySelector(':focus-visible')) {
          servicesMenu.open = false;
        }
      });
      document.addEventListener('click', event => {
        if (!services.contains(event.target)) servicesMenu.open = false;
      });
      document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !servicesMenu.open) return;
        servicesMenu.open = false;
        servicesMenu.querySelector('summary').focus();
      });
      const reel = document.querySelector('.review-reel');
      const slides = [...reel.children];
      const previous = document.querySelector('[data-step="-1"]');
      const next = document.querySelector('[data-step="1"]');
      const counter = document.querySelector('.counter');
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      let requested = 0;
      let active = 0;
      let wheelTime = -Infinity;
      let settle;
      const pad = number => String(number).padStart(2, '0');
      const updateControls = () => {
        const total = slides.length;
        counter.textContent = pad(active + 1) + ' / ' + pad(total);
        previous.disabled = requested <= 0;
        next.disabled = requested >= total - 1;
      };
      const goTo = index => {
        requested = Math.max(0, Math.min(index, slides.length - 1));
        reel.scrollTo({ left: requested * reel.clientWidth, behavior: motion.matches ? 'instant' : 'smooth' });
        updateControls();
      };
      reel.addEventListener('scroll', () => {
        active = Math.max(0, Math.min(Math.round(reel.scrollLeft / reel.clientWidth), slides.length - 1));
        clearTimeout(settle);
        settle = setTimeout(() => { requested = active; updateControls(); }, 120);
        updateControls();
      }, { passive: true });
      previous.addEventListener('click', () => goTo(requested - 1));
      next.addEventListener('click', () => goTo(requested + 1));
      layout.addEventListener('wheel', event => {
        if (event.ctrlKey || matchMedia('(max-width: 979px)').matches ||
            Math.abs(event.deltaY) <= Math.abs(event.deltaX) || Math.abs(event.deltaY) < 8) return;
        if (event.target.closest('.stage-nav')) return;
        event.preventDefault();
        const now = performance.now();
        if (now - wheelTime < 530) return;
        wheelTime = now;
        goTo(requested + Math.sign(event.deltaY));
      }, { passive: false });
      layout.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        goTo(requested + (event.key === 'ArrowRight' ? 1 : -1));
      });
      updateControls();
    })();
