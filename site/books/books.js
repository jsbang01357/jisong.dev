(() => {
  const controls = document.querySelector('.shelf-filter');
  const buttons = [...controls.querySelectorAll('button')];
  const items = [...document.querySelectorAll('.shelf-item')];
  const books = document.querySelector('.bookshop > .shelf');
  const magazines = document.querySelector('.magazines');

  function renderShelf() {
    const id = location.hash.slice(1);
    const selected = buttons.find(button => button.value === id) || buttons[0];
    const section = selected.value;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected));
    for (const item of items) item.hidden = section !== 'all' && item.dataset.shelf !== section;
    books.hidden = section === 'brunch';
    magazines.hidden = section === 'books' || section === 'plans';
    // A search result may have been hidden by the previous filter.
    items.find(item => item.id === id)?.scrollIntoView({block: 'center'});
  }

  for (const button of buttons) {
    const visible = items.filter(item => button.value === 'all' || item.dataset.shelf === button.value);
    button.querySelector('span').textContent = visible.length;
    button.onclick = () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      // Changing location.hash directly would jump to the unfiltered footer section.
      history.pushState(null, '', '#' + button.value);
      renderShelf();
      syncLanguages();
    };
  }
  controls.hidden = false;
  window.addEventListener('hashchange', renderShelf);
  renderShelf();

  // Preserve the inline details when scripting or modal dialogs are unavailable.
  const reader = document.querySelector('.plan-reader');
  if (!reader.showModal) return;
  for (const summary of document.querySelectorAll('.shelf-item summary')) {
    summary.setAttribute('aria-haspopup', 'dialog');
    summary.addEventListener('click', event => {
      event.preventDefault();
      const heading = document.createElement('h2');
      heading.id = 'plan-title';
      heading.textContent = summary.querySelector('.shelf-title').textContent;
      const info = document.createElement('div');
      info.append(summary.querySelector('.edition').cloneNode(true), heading,
        summary.nextElementSibling.cloneNode(true));
      reader.querySelector('.plan-body').replaceChildren(summary.querySelector('img').cloneNode(), info);
      reader.showModal();
      reader.scrollTop = 0;
    });
  }
  reader.addEventListener('click', event => {
    if (event.target === reader) reader.close();
  });
})();
