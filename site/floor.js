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
})();
