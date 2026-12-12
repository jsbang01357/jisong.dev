const english = document.documentElement.lang === 'en';

function syncLanguages() {
  for (const link of document.querySelectorAll('.locales a')) {
    const target = new URL(link.href);
    target.search = location.search;
    target.hash = location.hash;
    link.href = target.href;
  }
}
syncLanguages();
window.addEventListener('hashchange', syncLanguages);

const filter = document.querySelector('[data-project-filters]');

if (filter) {
  const groups = [...document.querySelectorAll('[data-project-group]')];
  const buttons = [...filter.querySelectorAll('button')];
  const matchCount = document.querySelector('[data-project-count]');
  const github = document.querySelector('#github');
  const fields = ['clinical', 'health', 'data', 'books', 'tools', 'creative'];
  filter.hidden = false;
  github.parentElement.hidden = false;

  function render() {
    const params = new URLSearchParams(location.search);
    const index = fields.indexOf(params.get('field'));
    github.checked = params.get('github') === '1';
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.value === (index < 0 ? 'all' : String(index))));
    }
    let count = 0;
    for (const group of groups) {
      let shown = 0;
      for (const item of group.querySelectorAll('li')) {
        item.hidden = github.checked && !item.querySelector('.repo-link');
        if (!item.hidden) shown++;
      }
      group.hidden = !shown || (index >= 0 && Number(group.dataset.projectGroup) !== index);
      if (!group.hidden) count += shown;
    }
    matchCount.textContent = english
      ? count + (count === 1 ? ' project' : ' projects')
      : count + '개 프로젝트';
    syncLanguages();
    document.querySelector('#empty').hidden = count !== 0;
  }

  function change(key, value) {
    const url = new URL(location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    if (url.href !== location.href) history.pushState(null, '', url);
    render();
  }
  filter.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) change('field', fields[button.value]);
  });
  github.addEventListener('change', () => change('github', github.checked ? '1' : ''));
  window.addEventListener('popstate', render);
  render();
}

const copyButton = document.querySelector('[data-copy-email]');

if (copyButton && navigator.clipboard?.writeText) {
  const email = document.querySelector('.contact-email');
  const feedback = document.querySelector('[data-copy-feedback]');
  copyButton.hidden = false;

  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      feedback.textContent = english ? 'Email address copied.' : '이메일 주소를 복사했어요.';
    } catch {
      feedback.textContent = english ? 'Select the email address and copy it manually.' : '이메일 주소를 길게 누르거나 선택해서 복사해 주세요.';
    }
  });
}
