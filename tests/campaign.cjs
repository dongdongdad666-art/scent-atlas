// node tests/campaign.cjs <live URL | offline HTML file> <evidence directory>
'use strict';
const { chromium }=require('playwright');
const { pathToFileURL }=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const [, , target,out]=process.argv;
if (!target||!out) throw new Error('Supply the site and a screenshot directory');
const url=/^(https?|file):/.test(target)?new URL(target):pathToFileURL(path.resolve(target));
const live=url.protocol!=='file:';
const ids=['rain','coast','sand'], reports=[];
fs.mkdirSync(out,{recursive:true});
async function check(browser,width,height) {
  const portrait=width<=680 && height>width;
  const page=await browser.newPage({viewport:{width,height},hasTouch:portrait,isMobile:portrait});
  const errors=[];
  page.setDefaultTimeout(13000);
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  const loc=s=>page.locator(s).first();
  const click=selector=>portrait?loc(selector).tap():loc(selector).click();
  const checkImage=async(selector,id,suffix)=>{
    const el=loc(selector);
    await el.waitFor({state:'visible'});
    const {w,h,file}=await el.evaluate(async img=>{
      await img.decode();
      return {w:img.naturalWidth,h:img.naturalHeight,file:img.currentSrc.split('/').at(-1).slice(-50)};
    });
    assert.deepEqual([w,h],suffix==='Photo'?[1122,1402]:[1672,941],selector);
    if(live)assert.equal(file,id+suffix+'.webp');
  };
  const shot=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:90});
  };
  await page.goto(url.href,{waitUntil:'load',timeout:55000});
  await loc('.cover-link').waitFor();
  for (const lang of ['zh','en']){
    if(lang==='en')await click('#mast [data-lang]');
    for (const [i,id] of ids.entries()){
      await click('.cover [data-select="'+i+'"]');
      await checkImage('.plate.shown.'+id+' img',id,portrait?'Photo':'Hero');
      await page.mouse.move(0,0);
      await page.waitForTimeout(1750);
      const measured=await page.evaluate(()=>{
        const get=s=>document.querySelector(s).getBoundingClientRect();
        const head=get('#mast'),art=get('.glass-target'),copy=get('.cover-live'),btn=get('.cover-link');
        return {mastGap:Math.round(art.top-head.bottom),gap:Math.round(Math.max(copy.top-art.bottom,art.left-copy.right)),
          width:Math.round(art.width),buttons:Math.round(get('.cover-base').top-btn.bottom),overflow:document.documentElement.scrollWidth-innerWidth};
      });
      assert(measured.width>100&&measured.mastGap>=-2&&measured.gap>=-2&&measured.buttons>0&&measured.overflow<=1,JSON.stringify({width,lang,id,measured}));
      await shot(lang+'-'+id);
      reports.push({width,height,lang,id,measured});
    }
  }
  await click('#mast [data-lang]');
  if(!portrait) {
    await loc('.glass-target').hover();
    await loc('.loupe.active').waitFor({state:'visible'});
    await checkImage('.loupe img','sand','Hero');
  }
  await click('.cover-link');
  await loc('.dossier').waitFor();
  for(const [idx,id] of ids.entries()){
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await click('[data-goto="'+idx+'"]');
    const open='[data-campaign="'+id+'"]';
    await click(open);
    await checkImage('.campaign .artwork img:not([hidden])',id,'Photo');
    await page.waitForTimeout(520);
    await shot(id+'-box');
    await click('[data-frame="1"]');
    await checkImage('.campaign .artwork img:not([hidden])',id,'Hero');
    await shot(id+'-poster');
    await click('[data-frame="0"]');
    await checkImage('.campaign .artwork img:not([hidden])',id,'Photo');
    await page.keyboard.press('Escape');
    await loc('#sheet').waitFor({state:'hidden'});
    if(portrait) {
      await click('.dossier [data-print="'+id+'"]');
      await loc('#sheet a[download$=".png"]').waitFor();
      const [dl]=await Promise.all([page.waitForEvent('download'),click('#sheet a[download]')]);
      const dest=path.join(out,id+'-postcard.png');
      await dl.saveAs(dest);
      const bytes=fs.readFileSync(dest);
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1200,1600]);
      await click('#sheet .close');
    }
  }
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await click('.back');
  for(const id of ids)await checkImage('[data-record="'+id+'"] img',id,'Photo');
  await page.waitForTimeout(600);
  await shot('archive');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'bilingual cover, bottle & box, posters, archive',portrait?'and 3 postcard downloads':'and magnifier');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    await Promise.all([check(browser,1440,900),check(browser,390,844)]);
    fs.writeFileSync(path.join(out,'campaign.json'),JSON.stringify({url:url.href,reports},null,2));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
