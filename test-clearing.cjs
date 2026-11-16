// Run with the bundled Playwright package, or set PLAYWRIGHT_MODULE locally.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/admin/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  const failures=[];
  try{
    mkdirSync('output/forest-clearing/qa',{recursive:true});
    for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
      const page=await browser.newPage({viewport,reducedMotion:'reduce'});
      page.on('pageerror',e=>failures.push(e.message));
      await page.goto('http://127.0.0.1:4177/',{waitUntil:'networkidle'});
      await page.locator('#bottle').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>[...document.querySelectorAll('.clearing-scene img')].every(img=>img.complete&&img.naturalWidth>0));
      const dimensions=await page.evaluate(()=>{
        const stage=document.querySelector('.bottle-stage').getBoundingClientRect();
        const backdrop=document.querySelector('.clearing-backdrop')?.getBoundingClientRect();
        const product=document.querySelector('.bottle-image img');
        const title=document.querySelector('#bottle-title').getBoundingClientRect();
        const probe=document.createElement('canvas');probe.width=product.naturalWidth;probe.height=product.naturalHeight;
        const ctx=probe.getContext('2d');ctx.drawImage(product,0,0);
        const transparentEdge=ctx.getImageData(0,0,1,1).data[3]===0;
        return {stage:{width:stage.width,left:stage.left},backdrop:backdrop&&{width:backdrop.width,left:backdrop.left},loaded:product.complete&&product.naturalWidth>0,transparentEdge,overflow:document.documentElement.scrollWidth>innerWidth,titleWidth:title.width,titleSize:parseFloat(getComputedStyle(document.querySelector('#bottle-title')).fontSize)};
      });
      assert(dimensions.backdrop && dimensions.backdrop.width>=dimensions.stage.width,'Forest must cover the entire product stage, not a framed portrait');
      assert(dimensions.loaded,'Product image must load');
      assert(dimensions.transparentEdge,'Bottle must not reintroduce an opaque rectangular photo background');
      assert(!dimensions.overflow,'Mobile/desktop must not overflow horizontally');
      assert(dimensions.titleSize>=38,'Product title should be readable at the intended display scale');
      await page.locator('.bottle-stage').screenshot({path:`output/forest-clearing/qa/static-${viewport.width}.png`});
      await page.locator('#discover-button').click();
      assert(await page.locator('#scent-dialog').evaluate(d=>d.open),'Product CTA opens the existing dialog');
      await page.keyboard.press('Escape');
      assert(await page.locator('#discover-button').evaluate(b=>b===document.activeElement),'Dialog closes and restores focus');
      await page.close();
    }
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.on('pageerror',e=>failures.push(e.message));
    await page.goto('http://127.0.0.1:4177/',{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.querySelector('.bottle-stage').classList.contains('clearing-ready'));
    for(const progress of [.45,1]){
      await page.evaluate(p=>{const t=ScrollTrigger.getById('bottle-reveal');window.scrollTo({top:t.start+(t.end-t.start)*p,behavior:'instant'})},progress);
      await page.waitForTimeout(1400);
      await page.screenshot({path:`output/forest-clearing/qa/scroll-${progress}.png`});
    }
    assert(await page.locator('.product-copy').evaluate(e=>Number(getComputedStyle(e).opacity)>.99),'Scroll must reveal the product copy');
    const beforePointer=await page.evaluate(()=>{const gl=document.querySelector('.reveal-canvas').getContext('webgl'),program=gl.getParameter(gl.CURRENT_PROGRAM);return [...gl.getUniform(program,gl.getUniformLocation(program,'pointer'))]});
    await page.mouse.move(200,340);
    await page.waitForTimeout(300);
    const afterPointer=await page.evaluate(()=>{const gl=document.querySelector('.reveal-canvas').getContext('webgl'),program=gl.getParameter(gl.CURRENT_PROGRAM);return [...gl.getUniform(program,gl.getUniformLocation(program,'pointer'))]});
    assert(Math.abs(afterPointer[0]-beforePointer[0])>.05,'Pointer movement must reach the rendered fog field');
    await page.waitForFunction(()=>{const gl=document.querySelector('.reveal-canvas').getContext('webgl'),program=gl.getParameter(gl.CURRENT_PROGRAM);return gl.getUniform(program,gl.getUniformLocation(program,'ripple'))>1.1});
    await page.mouse.click(520,724);
    await page.waitForTimeout(150);
    const rippleAge=await page.evaluate(()=>{const gl=document.querySelector('.reveal-canvas').getContext('webgl'),program=gl.getParameter(gl.CURRENT_PROGRAM);return gl.getUniform(program,gl.getUniformLocation(program,'ripple'))});
    assert(rippleAge>=0&&rippleAge<.5,'Click must restart the rendered rainwater ring');
    await page.screenshot({path:'output/forest-clearing/qa/interaction.png'});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.body.classList.contains('no-motion'));
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.product-copy')).visibility==='visible');
    assert.equal(await page.evaluate(()=>ScrollTrigger.getAll().length),0,'Reduced motion removes pinned triggers');
    assert(await page.locator('.product-copy').evaluate(e=>getComputedStyle(e).visibility==='visible'),'Reduced motion retains visible content');
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.waitForFunction(()=>!document.body.classList.contains('no-motion'));
    assert.equal(await page.evaluate(()=>Boolean(ScrollTrigger.getById('bottle-reveal').pin)),false,'Mobile product scene must not pin a taller-than-screen layout');
    await page.locator('#discover-button').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await page.locator('#discover-button').click();
    assert(await page.locator('#scent-dialog').evaluate(d=>d.open),'Mobile scroll leaves the CTA usable');
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:844,height:390});
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(()=>Boolean(ScrollTrigger.getById('bottle-reveal').pin)),false,'Landscape phones must not trap content inside an oversized pinned stage');
    await page.locator('#discover-button').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await page.locator('#discover-button').click();
    assert(await page.locator('#scent-dialog').evaluate(d=>d.open),'Landscape phone CTA is reachable');
    await page.keyboard.press('Escape');
    const fallback=await browser.newPage({viewport:{width:1440,height:900}});
    fallback.on('pageerror',e=>failures.push(e.message));
    await fallback.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:original.call(this,type,...args)}});
    await fallback.goto('http://127.0.0.1:4177/',{waitUntil:'networkidle'});
    await fallback.evaluate(()=>{const t=ScrollTrigger.getById('bottle-reveal');window.scrollTo({top:t.end,behavior:'instant'})});
    await fallback.waitForTimeout(1400);
    assert(await fallback.locator('.product-copy').evaluate(e=>Number(getComputedStyle(e).opacity)>.99),'No-WebGL fallback remains readable');
    await fallback.screenshot({path:'output/forest-clearing/qa/fallback.png'});
    assert.deepEqual(failures,[],'No browser runtime errors');
    console.log('PASS: full-bleed layout, both breakpoints, product dialog/focus, scroll reveal, WebGL setup and reduced-motion cleanup.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
