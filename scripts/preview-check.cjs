const {chromium}=require('playwright'), fs=require('node:fs'), assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const shots=process.env.PREVIEW_DIR;
 if(shots)fs.mkdirSync(shots,{recursive:true});
 const urls=[...fs.readFileSync('site/sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
 const root='https://jisong.dev', problems=[];
 const page=await browser.newPage({reducedMotion:'reduce'});
 page.setDefaultTimeout(3000);
 page.on('pageerror',e=>problems.push(e.message));
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()), file='site'+url.pathname+(url.pathname.endsWith('/')?'index.html':'');
  if(url.origin!==root||!fs.existsSync(file)){problems.push(url.pathname);return route.abort()}
  return route.fulfill({path:file});
 });
 for(const w of [1440,390,768,320]){
  await page.setViewportSize({width:w,height:900});
  for(const url of urls){
   await page.goto(url);
   const flags=await page.evaluate(()=>{
    const bad=[...document.images].filter(x=>!x.naturalWidth&&x.loading!=='lazy').map(x=>x.src);
    if(document.documentElement.scrollWidth>innerWidth+1)bad.push(['overflow',document.documentElement.scrollWidth,[...document.querySelectorAll('body *')].filter(x=>x.getBoundingClientRect().right>innerWidth+2).slice(0,4).map(x=>x.className)]);
    if(!document.querySelector('.site-nav [aria-current]'))bad.push('active');
    return bad;
   });
   if(flags.length)problems.push([w,url,flags]);
   if(shots && (w===1440||w===390)){
    let key=['/','/writing/','/work/clinic/','/choonsik/','/research/estroframe/','/writing/cnc/','/projects/','/research/','/work/'].indexOf(url.slice(root.length));
    if(key!==-1)await page.screenshot({path:shots+'/'+['home','library','game','choonsik','curve','book','projects','research','work'][key]+'-'+w+'.jpg',quality:80});
   }
  }
  await page.goto(root);
  assert.equal(await page.locator('.site-nav a:visible').count(),w>=871?10:0);
 }
 await page.click('[data-search]');await page.fill('dialog input','CleanText');await page.waitForSelector('.results a[href="/work/cleantext/"]');await page.keyboard.press('Escape');
 for(const pre of ['/','/en/','/ja/']){
  await page.goto(root+pre);
  for (const [key,expected] of [['room',[0,6,4]],['bill',[2,0,8]],['base',[2,4,4]]]){
    await page.click('[data-option='+key+']');
    assert.deepEqual((await page.locator('#clinic-drawing strong').allTextContents()).map(n=>parseInt(n)),expected);
    await page.waitForFunction(()=>[...document.querySelectorAll('.ward use')].every(el=>el.getBBox().width>0) && document.querySelector('.ward').getBBox().width>500);
  }
  for (const path of ['', 'card/']) {
    await page.goto(root+pre+path);
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.bioCopied=t}}));
    for(const id of ['long','short']){
      await page.click('[data-bio='+id+']');await page.click('#grab');
      assert.equal(await page.evaluate(()=>window.bioCopied),await page.textContent('#'+id));
    }
  }
  await page.goto(root+pre+'#map');
  await page.waitForURL(root+pre+'projects/#map');
  await page.goto(root+pre+'projects/');
  await page.selectOption('[data-order] select','name');await page.check('#github');assert.equal(await page.locator('.project-card:visible').count(),13);
  await page.goto(root+pre+'projects/?field=books');
  assert.equal(await page.locator('.book-cover:visible').count(),9);
  assert.equal(await page.locator('.project-card:visible').count(),11);
  await page.check('#github');assert.equal(await page.locator('.project-card:visible').count(),4);
  await page.uncheck('#github');
  await page.click('#project-study-cards .book-cover');
  await page.waitForSelector('.plan-reader[open]');
  assert.equal(await page.innerText('.plan-reader h2'),await page.innerText('#study .shelf-title'));
  await page.keyboard.press('Escape');
  const act = key => page.click('[data-action="'+key+'"]');
  const result = () => page.innerText('.feedback');
  for (const [path,actions] of [
    ['work/clinic',['next','next','next','next','room','bill']],
    ['research/estroframe',['compare','reveal']],
    ['work/medicalframe',['copy','date']],
    ['work/cleantext',['parse','check']],
    ['work/bibleframe',['find','context']]
  ]) {
    await page.goto(root+pre+path+'/');
    for(const key of actions){
      await act(key);
      if(key==='room'||key==='bill')assert.deepEqual(await page.locator('.stations b').allTextContents(),key==='room'?['0','0','6','4']:['2','0','0','8']);
      if(key==='reveal'){
        assert.match(await result(),/A 17 .*B 8/);
        await page.locator('.lab input').press('End');
        assert.equal(await page.getAttribute('[data-model] circle','cy'),'45');
        assert.match(await result(),/23/);
      }
      if(key==='check')assert(await page.isVisible('table.checked'));
      if(key==='date')assert(await page.isDisabled('[data-action=date]'));
      if(key==='context')assert.equal(await page.locator('.lab li:visible').count(),3);
    }
    assert(await result());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path);
    if(shots&&pre==='/')await page.locator('.lab').screenshot({path:shots+'/'+path.split('/')[1]+'.png'});
    if(path==='work/cleantext'){
      await act('fix');assert.equal(await page.innerText('tbody td:nth-child(3)'),'mg');
    }
    await act('reset');
    assert(await page.isEnabled('[data-action="'+actions[0]+'"]'));
  }
  await page.selectOption('[data-mode]','dark');assert.equal(await page.getAttribute('html','data-theme'),'dark');
  await page.goto(root+pre+'writing/');assert.equal(await page.locator('main .book a[href*=".pdf#"]').count(),3);
  await page.click('.casebar a[href="'+pre+'books/"]');
  const shelf=page.locator('.shelf-item:visible');
  assert.equal(await shelf.count(),14);
  assert.equal(await page.locator('.bookshop > .shelf > li').last().getAttribute('id'),'magic');
  assert(await page.isVisible('.shop-heading a[href="'+pre+'contact/#talk"]'));
  for (const [section,total] of [['books',5],['brunch',5],['plans',4],['all',14]]) {
   await page.click('.shelf-filter button[value="'+section+'"]');
   await page.waitForSelector('.shelf-filter button[value="'+section+'"][aria-pressed=true]');
   assert.equal(await shelf.count(),total);
   assert(await page.locator('.shelf-filter').evaluate(el=>el.getBoundingClientRect().bottom>0));
  }
  await page.click('#study summary');
  assert.equal(await page.innerText('.plan-reader h2'),await page.innerText('#study .shelf-title'));
  await page.keyboard.press('Escape');
  assert(await page.isHidden('.plan-reader'));
  await page.click('[data-search]');
  await page.fill('dialog input','마법인 줄');
  await page.click('.results a[href="'+pre+'books/#magic"]');
  await page.waitForSelector('.plan-reader[open]');
  assert.equal(await page.innerText('.plan-reader h2'),await page.innerText('#magic .shelf-title'));
  await page.keyboard.press('Escape');
  assert(await page.isVisible('#magic'));

 }
 await page.setViewportSize({width:1440,height:920});
 await page.goto(root+'/');if(shots)await page.screenshot({path:shots+'/dark.jpg',quality:86});
 assert.equal(await page.locator('.hero-links a').count(),3);
 assert(await page.isVisible('.hero-links a[href="/books/"]'));
 await page.selectOption('[data-mode]','light');
 for(const pre of ['/','/en/','/ja/']){
  await page.goto(root+pre+'research/');
  await page.click('.curve-card a');
  await page.waitForSelector('[data-demo=curve]:visible');
  assert.equal(new URL(page.url()).hash,'#curve');
  for(const w of [871,1024]){
   await page.setViewportSize({width:w,height:820});
   if(await page.evaluate(()=>document.body.scrollWidth>innerWidth))problems.push(['masthead',pre,w]);
  }
 }
 for (const pre of ['/','/en/','/ja/']) {
  for(const width of [320,390,451,680,768,980,1024,1199,1200,1440]) {
   await page.setViewportSize({width,height:900});
   await page.goto(root+pre);
   assert.equal(await page.locator('.site-nav button').count(),0);
   if(width<=870){
    await page.click('.menu');
    assert.equal(await page.locator('.site-nav a:visible').count(),10);
    if(shots && pre==='/' && width===390)await page.screenshot({path:shots+'/mobile-menu.jpg',quality:90});
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.site-nav a:visible').count(),0);
    await page.click('.menu');
   }
   assert.equal(await page.locator('.site-nav a:visible').count(),10);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'navigation overflow '+pre+width);
   await page.click('.site-nav a[href="'+pre+'books/"]');
   assert.equal(new URL(page.url()).pathname,pre+'books/');
   assert.equal(await page.locator('.site-nav [aria-current="page"]').count(),1);
  }
 }
 assert.equal(problems.length,0,JSON.stringify(problems.slice(0,10)));
 console.log('tested',urls.length*4,'problems',problems.length,JSON.stringify(problems.slice(0,12)));
 }finally{await browser.close()}
})()
