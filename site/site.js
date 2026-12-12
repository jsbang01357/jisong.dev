const filter = document.querySelector('[data-project-filters]');

if (filter) {
  const groups = [...document.querySelectorAll('[data-project-group]')];
  const buttons = [...filter.querySelectorAll('button')];
  const matchCount = document.querySelector('[data-project-count]');
  filter.hidden = false;

  filter.addEventListener('click', event => {
    const selected = event.target.closest('button');
    if (!selected) return;

    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button === selected));
    }

    let count = 0;
    for (const group of groups) {
      group.hidden = selected.value !== 'all' && group.dataset.projectGroup !== selected.value;
      if (!group.hidden) count += group.querySelectorAll('li').length;
    }

    matchCount.textContent = count + '개 프로젝트';
  });
}

const copyButton = document.querySelector('[data-copy-email]');

if (copyButton && navigator.clipboard?.writeText) {
  const email = document.querySelector('.contact-email');
  const feedback = document.querySelector('[data-copy-feedback]');
  copyButton.hidden = false;

  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      feedback.textContent = '이메일 주소를 복사했어요.';
    } catch {
      feedback.textContent = '이메일 주소를 길게 누르거나 선택해서 복사해 주세요.';
    }
  });
}
