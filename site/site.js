const japanese = document.documentElement.lang === 'ja';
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
  const order = document.querySelector('[data-order]');
  const sort = order.querySelector('select');
  const lists = groups.map(group => group.querySelector('ul'));
  const initial = lists.map(list => [...list.children]);
  const collator = new Intl.Collator(document.documentElement.lang);
  order.hidden = false;
  sort.onchange = () => change('sort', sort.value);
  const fields = ['clinical', 'health', 'data', 'books', 'tools', 'creative'];
  filter.hidden = false;
  github.parentElement.hidden = false;

  function render() {
    const params = new URLSearchParams(location.search);
    const index = fields.indexOf(params.get('field'));
    sort.value = params.get('sort') === 'name' ? 'name' : '';
    lists.forEach((list, i) => {
      const cards = [...initial[i]];
      if (sort.value) cards.sort((a,b) => collator.compare(a.querySelector('h3').textContent,b.querySelector('h3').textContent));
      list.replaceChildren(...cards);
    });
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
    matchCount.textContent = japanese ? count + "件のプロジェクト" : english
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
      feedback.textContent = japanese ? 'メールアドレスをコピーしました。' : english ? 'Email address copied.' : '이메일 주소를 복사했어요.';
    } catch {
      feedback.textContent = japanese ? 'メールアドレスを選択してコピーしてください。' : english ? 'Select the email address and copy it manually.' : '이메일 주소를 길게 누르거나 선택해서 복사해 주세요.';
    }
  });
}

const menu = document.querySelector('.menu');
const navigation = document.querySelector('.site-nav');
menu.hidden = false;
const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
menu.onclick = () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
navigation.addEventListener('focusout', e => {
  if (e.relatedTarget && !navigation.contains(e.relatedTarget) && e.relatedTarget !== menu) closeMenu();
});
const printButton = document.querySelector('[data-print]');
if (printButton) {
  printButton.hidden = false;
  printButton.onclick = () => window.print();
}

// The search index stays on this origin. Queries never leave the browser.
const search = document.querySelector('[data-search]');
const dialog = document.createElement('dialog');
const label = japanese ? 'サイト内検索' : english ? 'Search this site' : '사이트 검색';
dialog.setAttribute('aria-label', label);
dialog.innerHTML = `<form method="dialog">
  <input type="search" name="q" spellcheck="false" autofocus autocomplete="off" aria-label="${label}" placeholder="${japanese ? 'プロジェクト、記事、経歴を検索…' : english ? 'Projects, articles, experience…' : '프로젝트, 글, 경력 검색…'}">
  <button type="button" class="filter-button">${japanese ? '閉じる' : english ? 'Close' : '닫기'}</button>
</form><p role="status"></p><div class="results"></div>`;
document.body.append(dialog);
const input = dialog.querySelector('input');
const statusLine = dialog.querySelector('p');
const results = dialog.querySelector('.results');
let entries;
function listResults() {
  if (!entries) return;
  const terms = input.value.toLowerCase().trim().split(/\s+/);
  const matches = entries.filter(row => terms.every(term => row.join(' ').toLowerCase().includes(term)));
  if (input.value.trim()) {
    const score = row => terms.filter(term => row[1].toLowerCase().includes(term)).length;
    matches.sort((a,b) => score(b) - score(a));
  }
  results.replaceChildren();
  for (const [url, title, section] of matches) {
    const a = document.createElement('a');
    a.href = url;
    a.textContent = title;
    const hint = document.createElement('small');
    hint.textContent = section;
    a.append(hint);
    a.onclick = () => dialog.close();
    results.append(a);
  }
  results.scrollTop = 0;
  statusLine.textContent = japanese ? "検索結果 " + matches.length + "件" : english ? `Results: ${matches.length}` : `검색 결과 ${matches.length}개`;
}
async function openSearch() {
  closeMenu();
  dialog.showModal();
  input.select();
  if (!entries) {
    statusLine.innerHTML = '<img width="42" height="42" src="/choonsik-small.webp" alt="">';
    statusLine.append(japanese ? '読み込み中…' : english ? 'Loading…' : '검색 목록을 불러오는 중입니다.');
    try {
      const response = await fetch(japanese ? '/search-ja.json' : english ? '/search-en.json' : '/search-ko.json');
      if (!response.ok) throw new Error();
      entries = await response.json();
    } catch {
      statusLine.textContent = japanese ? '検索データを読み込めませんでした。もう一度開いてください。' : english ? 'Unable to load search. Reopen to retry.' : '검색 목록을 불러오지 못했어요. 창을 다시 열어 주세요.';
      return;
    }
  }
  listResults();
}
dialog.querySelector('button').onclick = () => dialog.close();
dialog.querySelector('form').onsubmit = e => {
  e.preventDefault();
  results.firstElementChild?.click();
};
input.oninput = listResults;
search.hidden = false;
search.onclick = openSearch;
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (dialog.open) dialog.close();
    else openSearch();
  }
  if (dialog.open && e.key === 'Escape' && !e.isComposing) {
    e.preventDefault();
    dialog.close();
    return;
  }
  if (!dialog.open || !['ArrowDown','ArrowUp'].includes(e.key) || e.isComposing) return;
  e.preventDefault();
  const current = document.activeElement;
  if (current === input) (e.key === 'ArrowDown' ? results.firstElementChild : results.lastElementChild)?.focus();
  else if (results.contains(current)) {
    (e.key === 'ArrowDown' ? current.nextElementSibling || input : current.previousElementSibling || input)?.focus();
  }
});

const atlas = document.querySelector('.atlas');
if (atlas) {
  const topics = [...atlas.querySelectorAll('button')];
  function chooseTopic(active) {
    for (const button of topics) {
      button.setAttribute('aria-pressed', String(active === button));
      document.getElementById(button.getAttribute('aria-controls')).hidden = button !== active;
    }
  }
  topics.forEach(button => button.addEventListener('click', () => chooseTopic(button)));
  function showTopic() {
    const match = topics.find(node => node.getAttribute('aria-controls') === location.hash.slice(1));
    if (match) chooseTopic(match);
  }
  chooseTopic(topics[0]);
  showTopic();
  window.addEventListener('hashchange', showTopic);
}

const progressBar = document.createElement('div');
progressBar.className = 'reading-progress';
progressBar.setAttribute('aria-hidden', 'true');
document.body.append(progressBar);
function updateProgress() {
  const range = document.documentElement.scrollHeight - innerHeight;
  const fraction = range > 1 ? Math.max(0, Math.min(scrollY / range, 1)) : 0;
  progressBar.style.transform = 'scaleX(' + fraction + ')';
}
addEventListener('scroll', updateProgress, {passive:true});
addEventListener('resize', updateProgress);
new ResizeObserver(updateProgress).observe(document.body);
updateProgress();
