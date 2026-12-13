// Two sequential capacities in a fixed, fictional one-hour example.
const clinicPlan = (() => {
  const stations = ['wait', 'exam', 'pay', 'out'];
  function compare(option) {
    const rooms = option === 'room' ? 12 : 8;
    const billing = option === 'bill' ? 8 : 4;
    const seen = Math.min(10, rooms);
    const done = Math.min(seen, billing);
    return {rooms, billing, counts: [10 - seen, 0, seen - done, done]};
  }
  function draw(svg, counts, option) {
    const layers = ['building'];
    if (option === 'room') layers.push('extra-room');
    if (option === 'bill') layers.push('extra-desk');
    stations.forEach((name, i) => {
      for (let j = 0; j < counts[i]; j++) layers.push(name + '-' + j);
    });
    const existing = new Map([...svg.children].map(el => [el.getAttribute('href').split('#')[1], el]));
    for (const [id, el] of existing) if (!layers.includes(id)) el.remove();
    layers.forEach((id, i) => {
      if (existing.has(id)) return;
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '/media/clinic.svg#' + id);
      svg.insertBefore(use, svg.children[i] || null);
    });
  }
  return {compare, draw};
})();

(() => {
  const story = document.querySelector('#story');
  if (!story) return;
  const controls = story.querySelector('.switch');
  const options = controls.querySelectorAll('button');
  function choose(button) {
    const choice = button.dataset.option;
    const {counts} = clinicPlan.compare(choice);
    options.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    clinicPlan.draw(story.querySelector('.ward'), counts, choice);
    story.querySelectorAll('figcaption strong').forEach((label,i) => {
      label.textContent = counts[[0,2,3][i]] + label.dataset.unit;
    });
    story.querySelector('.reply').textContent = button.dataset.result;
  }
  options.forEach(button => button.onclick = () => choose(button));
  choose(options[0]);
  controls.hidden = false;
})();
