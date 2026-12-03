(() => {
  const services = document.querySelector('.services-menu:not(.navigation-submenu)');
  const menu = services?.querySelector('details');
  if (menu) {
    services.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') menu.open = true;
    });
    services.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !services.querySelector(':focus-visible')) menu.open = false;
    });
    document.addEventListener('click', event => {
      if (!services.contains(event.target)) menu.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      menu.querySelector('summary').focus();
    });
  }

  const header = document.querySelector('.detail-header');
  const gallery = document.querySelector('.detail-gallery');
  if (!gallery) return;
  const track = gallery.querySelector('.detail-gallery__track');
  const photographs = [...track.children];
  const headlines = [...document.querySelectorAll('.detail-chapter .detail-title')];
  let active = 0;
  let frame = 0;

  const syncPhoto = () => {
    frame = 0;
    const threshold = matchMedia('(max-width: 979px)').matches
      ? gallery.getBoundingClientRect().bottom + 16
      : header.getBoundingClientRect().bottom + Math.min(120, gallery.clientHeight * .2);
    let next = 0;
    for (let index = 1; index < headlines.length; index += 1) {
      if (headlines[index].getBoundingClientRect().top > threshold) break;
      next = index;
    }
    if (next === active) return;
    photographs[active].setAttribute('aria-hidden', 'true');
    photographs[active].inert = true;
    photographs[next].removeAttribute('aria-hidden');
    photographs[next].inert = false;
    active = next;
    track.style.transform = `translateY(${-active * 100}%)`;
  };

  const scheduleSync = () => {
    if (!frame) frame = requestAnimationFrame(syncPhoto);
  };

  addEventListener('scroll', scheduleSync, { passive: true });
  addEventListener('resize', scheduleSync);
  addEventListener('pageshow', scheduleSync);
  scheduleSync();
})();
