(() => {
  const kit = document.querySelector('.media-kit');
  const buttons = kit.querySelectorAll('[data-bio]');
  const grab = kit.querySelector('#grab');
  const status = kit.querySelector('#copied');
  let active = kit.querySelector('#short');
  function select(button) {
    buttons.forEach(b => {
      b.setAttribute('aria-pressed', String(b === button));
      const text = document.getElementById(b.dataset.bio);
      text.hidden = b !== button;
      if (!text.hidden) active = text;
    });
    status.textContent = '';
  }
  buttons.forEach(b => b.onclick = () => select(b));
  select(buttons[0]);
  kit.querySelector('.switch').hidden = grab.hidden = false;
  grab.onclick = async () => {
    const bio = active;
    try {
      await navigator.clipboard.writeText(bio.textContent);
      if (active === bio) status.textContent = grab.dataset.success;
    } catch {
      if (active !== bio) return;
      const range = document.createRange();
      range.selectNodeContents(bio);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = grab.dataset.manual;
    }
  };
})();
