// Run from the repository root with Playwright and Chrome installed.
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = 'https://jisong.dev';
const urls = [...fs.readFileSync('site/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);

async function render(browser, lang) {
  const page = await browser.newPage({viewport:{width:1200,height:630}, reducedMotion:'reduce'});
  // Keep PDF links canonical while rendering exclusively from the local tree.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const file = 'site' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
    if (url.origin !== root || !fs.existsSync(file)) return route.abort();
    return route.fulfill({path:file});
  });
  const index = [];
  for (const url of urls.filter(url => (new URL(url).pathname.match(/^\/(en|ja)\//)?.[1] || 'ko') === lang)) {
    await page.goto(url);
    const data = await page.evaluate(() => {
      const path = location.pathname;
      const text = el => el.textContent.replace(/\s+/g,' ').trim();
      const title = text(document.querySelector('.calling .eyebrow, .landing-heading h1') || document.querySelector('h1'));
      const name = document.querySelector('.wordmark-note').textContent;
      const rows = [[path,title,name,document.querySelector('meta[name=description]').content]];
      for (const node of document.querySelectorAll('.project-card, .book, .shelf-item, .selected-posts li, .profile-credentials, main h2[id], #teaching, #journey, #beyond, #story, .media-kit, .resume')) {
        if (node.matches('h2') && node.closest('#story, .media-kit')) continue;
        const target = node.id ? node : node.closest('[id]');
        const heading = node.matches('.resume') ? document.querySelector('h1') : node.querySelector('.shelf-title') || node.querySelector('h3,h2,strong,summary') || node;
        const body = node.matches('h2') ? node.parentElement : node;
        rows.push([path+'#'+target.id,text(heading),title,text(body)]);
      }
      return {rows,title,area:document.body.dataset.area,image:new URL(document.querySelector('[property="og:image"]').content).pathname};
    });
    index.push(...data.rows);
    if (process.env.SEARCH_ONLY === "1") continue;
    if (process.env.RENDER_LANGUAGE && lang !== process.env.RENDER_LANGUAGE && data.area !== 'card') continue;
    if (process.env.NEW_ONLY && fs.existsSync('site'+data.image)) continue;
    if (await page.locator('.bookshop').count()) {
      // Share the same jackets and heading that appear on the shelf.
      await page.addStyleTag({content: `
        body { background:#f5f9ff; }
        .site-layout { display:block; }
        .sidebar,.topbar,.shelf-filter,.shop-heading p,.shelf-face > :not(.jacket),.shelf-links { display:none; }
        .site-layout .bookshop { padding:34px 80px; }
        .shop-heading h1 { font-size:62px; }
        .shop-heading h1::after { content:'jisong.dev'; font:500 28px/1 system-ui; margin-left:32px; letter-spacing:0; }
        .shop-heading img { width:180px; }
        .shelf { margin-top:23px; }
        .jacket { height:382px; }
      `});
      await page.screenshot({path:'site'+data.image,quality:87});
      continue;
    }
    if (data.area === 'cv') {
      await page.pdf({path:'site/cv/jisong-bang-'+lang+'.pdf', preferCSSPageSize:true, tagged:true});
    }
    await page.evaluate(({title,area}) => {
      const color = ({research:'#56309b',writing:'#90400c',now:'#066056',projects:'#104b85'})[area] || '#0056bc';
      const card = document.createElement('div');
      card.style.cssText = 'width:1200px;height:630px;padding:85px;color:white;display:flex;align-items:center;justify-content:space-between;background:radial-gradient(circle at 86% 20%,#ffffff33,transparent 50%),'+color;
      card.innerHTML = '<div style="font-size:35px;font-weight:600">jisong.dev<h1 style="font-size:clamp(46px, 6vw, 72px);line-height:1.2;letter-spacing:-.05em;margin:38px 0;max-width:710px"></h1>방지송 · Jisong Bang</div><img width="265" height="265" src="/choonsik.png" alt="">';
      const heading = card.querySelector('h1');
      heading.textContent = title;
      for (let size=70; heading.offsetHeight>285 && size>=36; size-=2) heading.style.fontSize=size+'px';
      document.body.replaceChildren(card);
      return card.querySelector('img').decode();
    }, data);
    await page.screenshot({path:'site'+data.image,quality:87});
  }
  fs.writeFileSync('site/search-'+lang+'.json', JSON.stringify(index,null,1)+'\n');
  await page.close();
}
(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try { for (const lang of ['ko','en','ja']) await render(browser,lang); }
  finally { await browser.close(); }
})();
