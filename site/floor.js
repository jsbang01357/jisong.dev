// Home floor plan. Rooms are ordinary links; pointing at one or focusing it
// draws the route from "you are here" and shows its destination plate.
(() => {
  const plan = document.querySelector('[data-floor]');
  const plate = document.querySelector('[data-plate]');
  if (!plan || !plate) return;
  const route = plan.querySelector('.route');
  const lines = route.querySelectorAll('path');
  const end = route.querySelector('circle');
  let room = plan.querySelector('.room[data-active]');
  let stop = plate.querySelector('.plate-stop[data-active]');
  function show(next) {
    if (next === room) return;
    const nextStop = plate.querySelector(`.plate-stop[data-for="${next.dataset.room}"]`);
    for (const el of [room, stop]) el?.removeAttribute('data-active');
    for (const el of [next, nextStop]) el?.setAttribute('data-active', '');
    room = next;
    stop = nextStop;
    const d = next.dataset.route;
    const [x, y] = d.split(/[ L]+/).slice(-2);
    for (const line of lines) line.setAttribute('d', d);
    end.setAttribute('cx', x);
    end.setAttribute('cy', y);
    // Restart the drawing animation for the new route.
    route.classList.remove('is-drawn');
    route.getBoundingClientRect();
    route.classList.add('is-drawn');
  }
  for (const el of plan.querySelectorAll('.room')) {
    el.addEventListener('pointerenter', () => show(el));
    el.addEventListener('focus', () => show(el));
  }

  // Pure entrance stage on desktop home: reveal sidebar & topbar once scrolled past hero.
  const hero = document.querySelector('#about.wayfinding');
  if (hero && document.body.dataset.area === '') {
    const syncChrome = () => {
      const threshold = Math.max(220, hero.offsetHeight * 0.42);
      document.body.classList.toggle('home-scrolled', window.scrollY > threshold);
    };
    syncChrome();
    window.addEventListener('scroll', syncChrome, { passive: true });
    window.addEventListener('resize', syncChrome, { passive: true });

    const scrollBtn = hero.querySelector('.hero-scroll a');
    const storyEl = document.getElementById('story');
    if (scrollBtn && storyEl) {
      scrollBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        storyEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      });
    }
  }

  // Subtle one-shot scroll reveal for sections below the full-viewport hero.
  if (
    !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    'IntersectionObserver' in window
  ) {
    const sections = [...document.querySelectorAll('#main > section:not(#about)')];
    const cutoff = window.innerHeight * 0.92;
    const hidden = sections.filter((el) => el.getBoundingClientRect().top > cutoff);
    if (hidden.length) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        },
        { threshold: 0.06, rootMargin: '0px 0px -32px 0px' },
      );
      for (const el of hidden) {
        el.setAttribute('data-reveal', '');
        io.observe(el);
      }
    }
  }
})();
