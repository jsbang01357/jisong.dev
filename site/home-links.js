// Keep bookmarks to sections that moved out of the introduction.
(() => {
  const sections = {
    projects: ['sites','sites-title','map','map-title','topic-health','topic-scope','topic-code','topic-pen','topic-camera','topic-tools'],
    cv: ['education-title','study-title','credentials'],
    now: ['journey'],
    sns: ['profile-links-title','public-links-title'],
    work: ['about-faq']
  };
  function follow() {
    const id = location.hash.slice(1);
    for (const [page, ids] of Object.entries(sections)) {
      if (ids.includes(id)) {
        const target = new URL(page + '/', location.href);
        if (page !== 'sns' && (id !== 'about-faq' || document.documentElement.lang === 'ko')) target.hash = id;
        location.replace(target.href);
        return;
      }
    }
  }
  follow();
  window.addEventListener('hashchange', follow);
})();
