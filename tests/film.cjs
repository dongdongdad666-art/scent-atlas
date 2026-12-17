// node tests/film.cjs <URL or offline HTML> <output directory>
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [, ,base,dir]=process.argv;
const url=/^(file|https?):/.test(base)?base:require('node:url').pathToFileURL(path.resolve(base)).href;
const offline=url.startsWith('file:');
fs.mkdirSync(dir,{recursive:true});
const log=[];
async function check(browser,width,height){
  const mobile=width<800;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
  page.setDefaultTimeout(18000);
  const req=[],errors=[];
  page.on('request',r=>{if(/\.mp4(\?|$)/.test(r.url())&&!r.url().startsWith('data:'))req.push(r.url().split('/').pop())});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(-70))});
  const click=sel=>mobile?page.locator(sel).first().tap():page.locator(sel).first().click();
  const photo=async tag=>{
    await page.waitForTimeout(550);
    await page.screenshot({path:path.join(dir,width+'-'+tag+'.jpg'),quality:91});
  };
  const player='dialog.cinema[open]';
  const playing=()=>page.waitForFunction(()=>{const v=document.querySelector('dialog[open] video');return v&&!v.paused&&v.currentTime>.1&&v.readyState>=2});
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.cover [data-film]');
    await page.evaluate(()=>document.fonts.ready);
    for(const language of ['zh','en']){
      if(language==='en')await click('#mast [data-lang]');
      await photo('cover-'+language);
      const sizes=await page.evaluate(()=>{
        const a=Array.from(document.querySelectorAll('.cover-links>*')).map(el=>el.getBoundingClientRect()).filter(b=>b.width>0);
        return {end:a.at(-1).right,stack:Math.abs(a.at(-1).y-a[0].y),gap:document.querySelector('.cover-base').getBoundingClientRect().top-a.at(-1).bottom,overflow:document.documentElement.scrollWidth-innerWidth};
      });
      console.log(width,language,sizes);
      assert(sizes.end<=width-5&&sizes.stack<8&&sizes.gap>=0&&sizes.overflow<=1,JSON.stringify(sizes));
    }
    assert.equal(req.length,0,'Video downloaded before user requested playback');
    await click('#mast [data-lang]');
    await click('[data-select="1"]');
    await click('.cover [data-film]');
    await playing();
    const meta=await page.locator('video').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,duration:v.duration,muted:v.muted,noAudio:!(v.webkitAudioDecodedByteCount||v.audioTracks?.length)}));
    assert.deepEqual(meta,{width:offline||width<=760?960:1920,height:offline||width<=760?540:1080,duration:45,muted:true,noAudio:true});
    if(!offline)assert(req.length>0);
    await click('[data-play]');
    await page.waitForFunction(()=>document.querySelector('video').paused);
    const slider=page.locator('.film-controls input');
    await slider.evaluate(el=>{el.value='22';el.dispatchEvent(new Event('input',{bubbles:true}))});
    await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&Math.abs(v.currentTime-22)<.2&&v.readyState>=2});
    await photo('screening');
    const fits=await page.locator(player).evaluate(el=>{const r=el.getBoundingClientRect();return el.scrollHeight<=el.clientHeight+1&&r.left>=-1&&r.bottom<=innerHeight+1});
    assert(fits,'player overflows');
    if(!mobile&&await page.locator('[data-full]').isVisible()){
      await click('[data-full]');
      await page.waitForFunction(()=>!!document.fullscreenElement);
      await click('[data-full]');
      await page.waitForFunction(()=>!document.fullscreenElement);
    }
    await slider.evaluate(el=>{el.value='44.7';el.dispatchEvent(new Event('input',{bubbles:true}))});
    await click('[data-play]');
    await page.waitForFunction(()=>document.querySelector('video').ended);
    assert.equal(await page.locator('[data-play]').textContent(),'重播');
    await click('[data-play]');await playing();
    if(mobile)await click('[data-close]');else await page.keyboard.press('Escape');
    await page.waitForSelector(player,{state:'hidden'});
    assert(await page.evaluate(()=>{const v=document.querySelector('video');return !v||(v.paused&&!v.hasAttribute('src'))}));
    assert.equal(await page.locator('.cover').getAttribute('data-id'),'coast');
    await page.goto(url.split('#')[0]+'#/about');
    await page.waitForSelector('.editorial [data-film]');
    await photo('about');
    await click('.editorial [data-film]');await playing();await click('[data-close]');
    await page.goto(url.split('#')[0]+'#/film');
    await playing();
    await click('[data-close]');
    await page.waitForSelector('.cover [data-film]');
    assert.deepEqual(errors,[]);
    log.push({width,height,meta,requests:[...new Set(req)],checks:'bilingual, lazy video, seek, replay, close, story, deep link'});
    console.log('PASS',width,meta);
  }catch(err){
    await photo('error').catch(()=>{});
    console.error(width,errors,req.slice(0,4),await page.evaluate(()=>{const v=document.querySelector('video');return v&&[v.readyState,v.paused,v.currentTime,v.error?.message,v.currentSrc.slice(0,85)]}).catch(()=>null));
    throw err;
  }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
   const dims=offline?[[390,844],[1440,900]]:[[390,844],[1440,900],[320,568],[680,700],[740,360]];
   for(const [w,h] of dims)await check(browser,w,h);
   fs.writeFileSync(path.join(dir,'film.json'),JSON.stringify(log,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
