// node flow.cjs <file:///.../index.html | http://127.0.0.1:PORT/> <output-directory>
// Uses fresh, non-persistent Chromium profiles. No payments, external services or personal data.
'use strict';
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const url = process.argv[2];
if (!url || !process.argv[3]) throw Error('Usage: node flow.cjs <site URL> <output-directory>');
const base = new URL(/^(file|https?):/i.test(url) ? url : pathToFileURL(path.resolve(url)));
base.hash = '';
const out = path.resolve(process.argv[3]);
fs.mkdirSync(out, { recursive: true });
const cases = [
  { id: 'rain', time: '04:17', zh: '雨后', en: 'After the Rain', notes: ['佛手柑','苔藓','雪松'] },
  { id: 'coast', time: '06:32', zh: '潮汐', en: 'Where the Sea Begins', notes: ['海盐','鼠尾草','浮木'] },
  { id: 'sand', time: '19:08', zh: '余温', en: 'The Last Light', notes: ['粉红胡椒','鸢尾','檀香'] },
];
const report = { url: base.href, runs: [] };
const file = name => path.join(out, name);
function writeReport() {
  fs.writeFileSync(file('flow.json'), JSON.stringify(report, null, 2));
}
function check(value, message) { assert.ok(value, message); }
const short = value => String(value).replace(/data:[^ ]{170,}/g, '[data URI]').slice(0, 1600);

async function exercise(browser, width, height, fallback = false) {
  const phone = width < 700;
  const tag = fallback ? 'fallback-' + width : String(width);
  const run = { tag, width, height, fallback, passed: [], errors: [], warnings: [], screenshots: [], layouts: [], pixels: {} };
  report.runs.push(run);
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1,
    reducedMotion: fallback ? 'reduce' : 'no-preference', locale: 'zh-CN', acceptDownloads: true
  });
  const page = await context.newPage();
  if (fallback) await page.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...options) {
      return /webgl/.test(type) ? null : native.call(this, type, ...options);
    };
  });
  let section = 'startup';
  const log = (kind, msg) => {
    const text = section + ' · ' + short(msg);
    if (!run[kind].includes(text)) run[kind].push(text);
  };
  page.on('pageerror', e => log('errors', e.stack || e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /Flacon.*Canvas|shader.*failed/i.test(m.text())) log('errors', m.text());
    else if (m.type() === 'warning') log('warnings', m.text());
  });
  page.on('response', r => {
    if (r.status() >= 400) log('errors', r.status() + ' ' + r.url());
  });
  page.on('requestfailed', r => {
    const msg = r.failure()?.errorText || 'request failed';
    log(msg.includes('ERR_ABORTED') ? 'warnings' : 'errors', msg + ' ' + r.url());
  });
  page.setDefaultTimeout(9000);
  page.setDefaultNavigationTimeout(24000);
  const $ = s => page.locator(s);
  const wait = ms => page.waitForTimeout(ms);
  const visible = s => $(s).first().waitFor({ state: 'visible' });
  const click = async s => phone ? $(s).tap() : $(s).click();
  const active = async (s, value = true) => visible(s + '[aria-pressed="' + value + '"]');
  const go = async (hash, selector) => {
    const target = new URL(base);
    target.hash = hash;
    await page.goto(target.href, { waitUntil: 'load' });
    await visible(selector);
  };
  const toTop = async () => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await wait(180);
  };
  const openNav = async hash => {
    await toTop();
    const link = 'a[href="' + hash + '"]';
    if (await $('#mast nav ' + link).isVisible()) await click('#mast nav ' + link);
    else {
      await click('#mast [data-open="menu"]');
      await click('#sheet[open] ' + link);
    }
    await $('#sheet').waitFor({ state: 'hidden' });
  };
  async function utility(selector) {
    await toTop();
    if (await $('#mast ' + selector).isVisible()) return click('#mast ' + selector);
    await click('#mast [data-open="menu"]');
    await click('#sheet[open] ' + selector);
  }
  async function audit(label) {
    const arrowIcons = 'svg[viewBox="0 0 36 14"], .ic-diag, .ic-up, .ic-down, .ic-left, .ic-right, .ic-spin, .ic-download';
    assert.equal(await $(arrowIcons).count(), 0, label + ' unexpected directional graphic');
    assert.doesNotMatch(await page.locator('body').innerText(), /[\u2190-\u21ff\u2794\u2798-\u27be\u27f0-\u27ff\u2900-\u297f‹›«»◀▶▲▼]/u, label + ' arrow character');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const stats = await page.evaluate(async () => {
      // Probe lazy photographs without altering browser loading hints or scroll position.
      // An inactive dialog may still contain a deliberately revoked postcard blob URL.
      const sources = new Set([...document.querySelectorAll('main img, dialog[open] img')].map(img => img.src || img.currentSrc));
      for (const el of document.querySelectorAll('main .texture, dialog[open] .texture')) {
        const raw = getComputedStyle(el).backgroundImage;
        const match = /^url\(["']?(.+?)["']?\)$/.exec(raw);
        if (match) sources.add(match[1]);
      }
      const broken = [];
      await Promise.all([...sources].map(async src => {
        const img = new Image();
        img.src = src;
        try { await img.decode(); if (!img.naturalWidth) throw Error('Empty'); }
        catch { broken.push(src.slice(0, 95)); }
      }));
      const doc = document.documentElement;
      return { viewport: innerWidth, scrollWidth: doc.scrollWidth, images: sources.size, broken };
    });
    run.layouts.push({ label, ...stats });
    check(stats.scrollWidth <= stats.viewport + 1, label + ' horizontal overflow: ' + JSON.stringify(stats));
    assert.deepEqual(stats.broken, [], label + ' missing image');
  }
  async function shot(name, delay = 0) {
    if (delay) await wait(delay);
    const filename = tag + '-' + name + '.png';
    const png = await page.screenshot({ path: file(filename), type: 'png', scale: 'css', timeout: 12000 });
    run.screenshots.push(filename);
    return png;
  }
  async function group(name, task) {
    section = name;
    const prev = run.errors.length;
    try {
      await task();
      if (run.errors.length === prev) run.passed.push(name);
    } catch (e) {
      log('errors', e.stack || e.message);
      await shot('error-' + name).catch(() => {});
      if (!page.isClosed()) await page.keyboard.press('Escape').catch(() => {});
    }
    console.log(tag, run.passed.includes(name) ? 'OK' : 'FAIL', name, ...run.errors.slice(prev));
    writeReport();
  }
  async function product(i, english = false) {
    const scent = cases[i];
    await visible('.dossier [data-art="' + scent.id + '"] .flacon');
    await active('.stage-selector [data-goto="' + i + '"]');
    const text = await $('.dossier h1').textContent();
    check(text.includes(scent.time) && text.includes(english ? scent.en : scent.zh), 'Wrong dossier: ' + text);
    await page.waitForURL(u => u.hash === '#/scent/' + scent.id, { waitUntil: 'commit' });
    await page.waitForFunction(() => {
      const img = document.querySelector('.dossier .land');
      const canvas = document.querySelector('.dossier .flacon');
      return img?.complete && img.naturalWidth > 0 && canvas?.width > 100 && canvas.height > 100;
    });
  }
  async function closeSheet() {
    await page.keyboard.press('Escape');
    await $('#sheet').waitFor({ state: 'hidden' });
  }
  async function note(i, j) {
    await active('#sheet[open] [data-botanic="' + j + '"]');
    const title = await $('#sheet-name').textContent();
    check(title.includes(cases[i].notes[j]), 'Wrong note: ' + title);
    check((await $('#sheet .note-panel p').textContent()).length > 8, 'Empty note description');
  }
  // Compare the visible object only. A screenshot includes the final composited WebGL image
  // even when preserveDrawingBuffer is false or the canvas uses file:// textures.
  async function specimen(name, delay) {
    const png = await shot(name, delay);
    return page.evaluate(async base64 => {
      const img = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), ch => ch.charCodeAt(0))], { type: 'image/png' }));
      const r = document.querySelector('.dossier .flacon').getBoundingClientRect();
      const fit = parseFloat(getComputedStyle(document.querySelector('.dossier .flacon')).getPropertyValue('--fit'));
      const h = Math.min(r.height * fit, r.width * 1.68), w = h * .505;
      const x = r.left + (r.width - w) / 2, y = r.top + (r.height - h) / 2;
      if (w < 60 || h < 128 || x < -1 || y < -1 || y+h > img.height+2 || x+w > img.width+2) {
        throw Error('Bottle outside frame: ' + JSON.stringify({x,y,w,h}));
      }
      const ctx = new OffscreenCanvas(64,128).getContext('2d');
      ctx.drawImage(img,x,y,w,h,0,0,64,128);
      img.close();
      return Array.from(ctx.getImageData(0,0,64,128).data);
    }, png.toString('base64'));
  }
  function compare(name, a, b, cap = false) {
    let counted = 0, changed = 0, brightness = 0;
    for (let y = cap ? 0 : 35; y < (cap ? 35 : 126); y++) {
      for (let x = 4; x < 60; x++) {
        const k = (y*64+x)*4;
        const sum = Math.abs(a[k]-b[k]) + Math.abs(a[k+1]-b[k+1]) + Math.abs(a[k+2]-b[k+2]);
        counted++; brightness += sum / 3;
        if (sum > 58) changed++;
      }
    }
    const fraction = changed / counted;
    run.pixels[name] = { region: cap ? 'cap' : 'body', changedPercent: +(fraction * 100).toFixed(2), meanDelta: +(brightness / counted).toFixed(2) };
    check(fraction > (cap ? .04 : .08), name + ' too little pixel response: ' + JSON.stringify(run.pixels[name]));
  }
  async function dragBottle() {
    const r = await $('.dossier .flacon').boundingBox();
    const x = r.x+r.width*.5, y = r.y+r.height*.6;
    const dx = Math.max(205,Math.min(r.width*.86,r.height*.8,530)) * .215;
    if (phone) {
      const cdp = await context.newCDPSession(page);
      const touch = (type,x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await touch('touchStart',x);
      for (let step = 1; step <= 7; step++) await touch('touchMove',x+dx*step/7);
      await wait(140);
      await touch('touchEnd',x+dx);
      await cdp.detach();
    } else {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y,{ steps: 8 });
      await wait(140);
      await page.mouse.up();
    }
  }
  async function objectTest() {
    await go('#/scent/rain','.dossier .flacon');
    await product(0);
    await toTop();
    await audit('product-rain');
    run.renderer = await $('.dossier .flacon').evaluate(canvas => {
      const gl = canvas.getContext('webgl');
      return gl && canvas.style.opacity !== '0' ? 'WebGL' : 'Canvas2D';
    });
    if (fallback) assert.equal(run.renderer, 'Canvas2D');
    const front = await specimen('flacon-front', 1250);
    await dragBottle();
    compare('drag', front, await specimen('flacon-drag', 420));
    await click('.dossier [data-reset]');
    if (!fallback) {
      await wait(700);
      await click('.dossier [data-spin]');
      compare('turn', front, await specimen('flacon-turn', 630));
      await click('.dossier [data-reset]');
      await wait(650);
    }
    await click('.dossier [data-zoom]');
    await active('.dossier [data-zoom]');
    compare('zoom', front, await specimen('flacon-zoom', 720));
    await click('.dossier [data-reset]');
    await active('.dossier [data-zoom]', false);
    if (!fallback) {
      const reset = await specimen('flacon-reset', 1000);
      assert.equal((await $('.dossier [data-spray]').textContent()).trim(),'试喷前调');
      await click('.dossier [data-spray]');
      assert.equal((await $('.dossier [data-spray]').textContent()).trim(),'再喷中调');
      await visible('.dossier .object-stage.spritz');
      compare('spray', reset, await specimen('flacon-spray', 830), true);
    }
  }
  async function savedTest() {
    await go('#/scent/sand','.dossier');
    await product(2);
    const save = key => '.dossier [data-save="' + key + '"]';
    const remove = (key,id) => '#sheet [data-remove="' + key + '"][data-id="' + id + '"]';
    await click(save('heart'));
    await active(save('heart'));
    await click(save('try'));
    await active(save('try'));
    await toTop();
    await click('[data-goto="0"]');
    await product(0);
    await click(save('try'));
    await active(save('try'));
    await page.reload({waitUntil:'load'});
    await product(0);
    await active(save('try'));
    await utility('[data-open="heart"]');
    await visible(remove('heart','sand'));
    assert.equal(await $('#sheet .saved-entry').count(),1);
    await shot('favourites',380);
    await click('#sheet .tabs [data-open="try"]');
    await visible(remove('try','rain'));
    await visible(remove('try','sand'));
    const rows = await $('#sheet .compare tbody tr').allTextContents();
    assert.equal(rows.length,3);
    for (const [i,row] of rows.entries()) {
      check(row.includes(cases[0].notes[i]) && row.includes(cases[2].notes[i]),'Wrong comparison row: ' + row);
    }
    const names = await $('#sheet .compare thead th[scope=col] span').allTextContents();
    assert.deepEqual(names,['余温','雨后']);
    await audit('sample-list');
    await shot('sample-list',350);
    await click(remove('try','rain'));
    assert.equal(await $('#sheet .compare').count(),0);
    await click('#sheet [data-undo="try"]');
    await visible(remove('try','rain'));
    assert.deepEqual(await $('#sheet .compare tbody tr').allTextContents(),rows);
    await click(remove('try','rain'));
    await click(remove('try','sand'));
    await visible('#sheet .empty');
    await click('#sheet .tabs [data-open="heart"]');
    await click(remove('heart','sand'));
    await visible('#sheet .empty');
    await click('#sheet [data-close]');
    await page.reload({waitUntil:'load'});
    await product(0);
    await active(save('try'),false);
    await click('[data-goto="2"]');
    await active(save('heart'),false);
    await active(save('try'),false);
    await click('.dossier-links [data-open="try"]');
    await visible('#sheet .empty');
    await click('#sheet .empty a');
    await visible('#collection.standalone');
  }
  async function postcardTest() {
    await go('#/scent/coast','.dossier');
    await product(1);
    await click('.dossier [data-print="coast"]');
    const downloadLink = '#sheet .card-preview a[download]';
    await visible(downloadLink);
    await audit('postcard');
    await shot('postcard',350);
    const name = await $(downloadLink).getAttribute('download');
    check(name.endsWith('.png'), 'PNG postcard generation fell back to a plain photograph: ' + name);
    const [download] = await Promise.all([page.waitForEvent('download'), click(downloadLink)]);
    const dest = file(tag + '-postcard-download.png');
    await download.saveAs(dest);
    const buf = fs.readFileSync(dest);
    check(buf.readUInt32BE(0)===0x89504e47 && buf.length > 30000, 'Invalid or empty postcard PNG');
    run.postcard = { width:buf.readUInt32BE(16),height:buf.readUInt32BE(20),bytes:buf.length };
    check(run.postcard.width >= 1000 && run.postcard.height > run.postcard.width,'Expected a large portrait postcard');
    await closeSheet();
  }
  try {
    if (fallback) {
      await group('reduced-canvas', objectTest);
      return;
    }
    await group('cover', async () => {
      await go('#/','.cover');
      await active('[data-select="0"]');
      await audit('home');
      assert.deepEqual(await $('.controls [data-step]').allTextContents(), ['上一支', '下一支']);
      await shot('home', 1200);
      for (const i of [1,2,0]) {
        await click('.cover [data-select="' + i + '"]');
        await active('.cover [data-select="' + i + '"]');
        await visible('.cover .plate.shown.' + cases[i].id);
        await visible('.cover .cover-link[href="#/scent/' + cases[i].id + '"]');
        check((await $('.travel-indicator').textContent()).includes(cases[i].time), 'Stale journey time');
        await audit('home-' + cases[i].id);
        if (i) await shot('home-' + cases[i].id, 1100);
      }
      if (await $('.cover [data-step="-1"]').isVisible()) await click('.cover [data-step="-1"]');
      else await page.keyboard.press('ArrowLeft');
      await active('[data-select="2"]');
      if (await $('.cover [data-step="1"]').isVisible()) await click('.cover [data-step="1"]');
      else await page.keyboard.press('ArrowRight');
      await active('[data-select="0"]');
      if (phone) {
        const cdp = await context.newCDPSession(page);
        try {
          const touch = (type,x) => cdp.send('Input.dispatchTouchEvent', {type,touchPoints:type==='touchEnd'?[]:[{x,y:Math.round(height*.46)}]});
          await touch('touchStart',Math.round(width*.8));
          for (const k of [.68,.56,.44,.32,.20]) await touch('touchMove',Math.round(width*k));
          await touch('touchEnd');
          await active('[data-select="1"]');
          await click('.cover [data-select="0"]');
        } finally { await cdp.detach(); }
      }
    });
    await group('droplet', async () => {
      const drop = $('.overture .drop');
      const sample = async fraction => {
        await page.evaluate(f => {
          const intro = document.querySelector('.overture');
          window.scrollTo({top:intro.offsetTop + (f-1)*innerHeight, behavior:'instant'});
        }, fraction);
        await wait(170);
        return drop.evaluate(img => {
          const box = img.getBoundingClientRect();
          return {y:box.top+box.height/2,alpha:+getComputedStyle(img).opacity};
        });
      };
      await drop.evaluate(img=>img.decode());
      assert.equal((await sample(.24)).alpha,0);
      const first = await sample(.78);
      check(first.alpha>.9,'Missing droplet after entry');
      await audit('droplet');
      await shot('droplet');
      // The shorter, blended passage now reaches its lower mask earlier.
      const middle = await sample(.98), lower = await sample(1.16);
      check(middle.y>first.y+20 && lower.y>middle.y+20 && lower.alpha>.6,'Drop must descend in the viewport');
      const reverse = await sample(.98);
      check(Math.abs(reverse.y-middle.y)<2,'Drop should reverse with scrolling');
      const exit = await $('.overture').evaluate(el=>el.offsetHeight/innerHeight+.5);
      assert.equal((await sample(exit)).alpha,0);
      await toTop();
      assert.equal(await drop.evaluate(img=>getComputedStyle(img).opacity),'0');
    });
    await group('journey', async () => {
      if (await $('.scroll-cta').isVisible()) await click('.scroll-cta');
      else await click('.quick-journey');
      await page.waitForFunction(() => Math.abs(document.querySelector('.travel').getBoundingClientRect().top) < 5);
      await active('[data-jump="0"]');
      if(!phone) {
        await page.waitForFunction(()=>document.activeElement.matches('.chapter.now h2'));
        await page.keyboard.press('Tab');
        await page.waitForFunction(()=>document.activeElement.matches('.chapter.now [data-detail]'));
      }
      await wait(500);
      await page.evaluate(() => {
        const s = document.querySelector('.journey'), view = s.querySelector('.travel');
        window.scrollTo({ top: s.offsetTop+(s.offsetHeight-view.offsetHeight)*.5, behavior: 'instant' });
      });
      await active('[data-jump="1"]');
      await visible('.chapter.now[data-ch="1"]');
      await click('[data-swirl]');
      await active('[data-swirl]');
      await shot('moss', 650);
      await click('.chapter.now [data-detail="1"]');
      await note(0,1);
      await closeSheet();
      await click('[data-jump="2"]');
      await active('[data-jump="2"]');
      await visible('.chapter.now[data-ch="2"]');
      await wait(540);
      await click('.go-view');
      await product(0);
      await page.goBack({waitUntil:'commit'});
      await active('[data-jump="2"]');
      await page.goForward({waitUntil:'commit'});
      await product(0);
    });
    await group('object', objectTest);
    await group('products', async () => {
      await go('#/scent/rain','.dossier');
      for (const i of [1,2,0]) {
        const s = cases[i];
        await click('[data-goto="' + i + '"]');
        await product(i);
        await audit('product-' + s.id);
        await shot('product-' + s.id, 850);
        await click('.note-index [data-detail="0"]');
        await note(i,0);
        for (const j of [1,2]) {
          await click('#sheet [data-botanic="' + j + '"]');
          await note(i,j);
          if (j === 1 && i === 1) {
            await audit('note-' + s.id);
            await shot('ingredient',300);
          }
        }
        await closeSheet();
        await toTop();
      }
      await click('.herb[data-detail="2"]');
      await note(0,2);
      await closeSheet();
      await click('.next-scent');
      await product(1);
      await click('.dossier-links a[href="#/journey/coast"]');
      await visible('.travel[data-id="coast"]');
      await page.waitForFunction(() => Math.abs(document.querySelector('.travel').getBoundingClientRect().top) < 6);
      await $('.discover').scrollIntoViewIfNeeded();
      await visible('.discover .flacon');
      await shot('inline',850);
      await click('.discovery-label a');
      await product(1);
    });
    await group('archive', async () => {
      await openNav('#/archive');
      await visible('#collection.standalone');
      assert.equal(await $('.archive-grid .tile').count(),3);
      await audit('archive');
      await shot('archive',550);
      await click('[data-view="list"]');
      await active('[data-view="list"]');
      await visible('.tile-compare');
      await audit('compare');
      await shot('compare',350);
      await click('[data-view="grid"]');
      await active('[data-view="grid"]');
      await click('.tile[data-record="sand"] a');
      await product(2);
    });
    await group('saved', savedTest);
    await group('postcard', postcardTest);
    await group('finder', async () => {
      await openNav('#/finder');
      await visible('.quiz');
      await audit('finder');
      await shot('finder',520);
      await click('[data-answer="1"]');
      await click('[data-rewind]');
      await visible('.steps a[href="#/archive"]');
      for (const i of [0,1,2]) {
        for (let step=0; step<3; step++) {
          assert.equal(await $('.steps i.done').count(), step+1);
          await click('[data-answer="' + i + '"]');
          if (i===0) await audit('question-' + (step+1));
        }
        const s = cases[i];
        await visible('.result a[href="#/scent/' + s.id + '"]');
        const label = await $('.result h1').textContent();
        check(label.includes(s.time) && label.includes(s.zh), 'Wrong recommendation: ' + label);
        await audit('winner-' + s.id);
        await shot('result-' + s.id,480);
        if (i < 2) await click('.result [data-repeat]');
      }
      await click('.result a[href="#/scent/sand"]');
      await product(2);
    });
    await group('brand-language', async () => {
      await openNav('#/about');
      await visible('.editorial h1');
      await audit('about');
      await shot('about',530);
      await utility('[data-lang]');
      await visible('html[lang^="en"] .editorial h1');
      check((await $('.editorial h1').textContent()).includes('Another way'), 'Untranslated story heading');
      await page.reload({waitUntil:'load'});
      await visible('html[lang^="en"] .editorial h1');
      await click('.essay a[href="#/archive"]');
      await visible('.archive.standalone');
      await audit('english-collection');
      await click('.tile[data-record="coast"] a');
      await product(1,true);
      await audit('english-product');
      await shot('english',720);
      await openNav('#/finder');
      await visible('.quiz');
      await audit('english-finder');
      await openNav('#/');
      await visible('.cover');
      await audit('english-home');
      assert.deepEqual(await $('.controls [data-step]').allTextContents(), ['Prev', 'Next']);
      await utility('[data-lang]');
      await visible('html[lang^="zh"] .cover');
    });
  } finally {
    await context.close();
    writeReport();
  }
}

(async () => {
  const edge = process.env.EDGE_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));
  const browser = await chromium.launch({headless:true, ...(edge ? {executablePath:edge} : {})});
  report.browser = browser.version();
  try {
    await exercise(browser,1440,900);
    await exercise(browser,390,844);
    await exercise(browser,390,844,true);
  } finally {
    await browser.close();
    writeReport();
  }
  const errors = report.runs.flatMap(run => run.errors.map(text => run.tag + ' ' + text));
  if (errors.length) throw Error(errors.join('\n'));
  console.log('PASS · ' + file('flow.json'));
})().catch(error => { console.error(error); process.exitCode=1; });
