'use strict';
// node quality.cjs <URL or local HTML file> <evidence directory>
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const [, , target, directory] = process.argv;
if (!target || !directory) throw new Error('Usage: node quality.cjs <URL|file> <output>');
const url = /^(https?|file):/i.test(target) ? new URL(target) : pathToFileURL(path.resolve(target));
url.hash = '';
const out = path.resolve(directory);
fs.mkdirSync(out, { recursive: true });
const ids = ['rain', 'coast', 'sand'];
const report = { url: url.href, failures: [], screens: {} };
function save() {
  fs.writeFileSync(path.join(out, 'quality.json'), JSON.stringify(report, null, 2));
}

// Sample a narrow strip of the actual screenshot. A coherent jump across most
// columns signals a seam. The median discounts lettering and small particles.
async function seam(page, png, y) {
  return page.evaluate(async ({ data, y }) => {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const ctx = new OffscreenCanvas(60, 10).getContext('2d');
    ctx.drawImage(img, 0, Math.round(y) - 5, img.width, 10, 0, 0, 60, 10);
    img.close();
    const pixels = ctx.getImageData(0, 0, 60, 10).data;
    const differences = [];
    for (let r = 1; r < 10; r++) {
      const row = [];
      for (let x = 0; x < 60; x++) {
        const i = (60 * r + x) * 4;
        let sum = 0;
        for (let c = 0; c < 3; c++) sum += Math.abs(pixels[i+c] - pixels[i+c-240]);
        row.push(sum / 3);
      }
      differences.push(row.sort((a,b) => a-b)[30]);
    }
    return { y, jump: Math.max(...differences.slice(2,7)), nearby: differences };
  }, { data: png.toString('base64'), y });
}

async function run(browser, width, height) {
  const key = width + 'x' + height;
  const mobile = width <= 680;
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
    deviceScaleFactor: 1, locale: 'zh-CN', reducedMotion: 'no-preference'
  });
  page.setDefaultTimeout(8500);
  const data = report.screens[key] = { scenes: [], gaps: {}, shots: [], console: [] };
  const check = (ok, message) => {
    if (!ok) {
      report.failures.push(key + ' ' + message);
      console.error('FAIL', key, message);
    }
  };
  const group = async (name, task) => {
    try { await task(); }
    catch (e) { check(false, name + ' ' + e.message); await shot('failed-' + name).catch(() => {}); }
    save();
  };
  page.on('pageerror', e => check(false, 'page error ' + e.message.slice(0,300)));
  page.on('console', m => {
    if (m.type() === 'error') {
      data.console.push(m.text().slice(0,300));
      if (!/favicon\.ico/.test(m.location().url)) check(false, m.text().slice(0,180));
    }
  });
  const loc = s => page.locator(s);
  const press = s => mobile ? loc(s).tap() : loc(s).click();
  const wait = ms => page.waitForTimeout(ms);
  const shot = async name => {
    const file = key + '-' + name + '.png';
    const png = await page.screenshot({ path: path.join(out, file) });
    data.shots.push(file);
    return png;
  };
  const open = async (route, selector) => {
    await page.goto(url.href + route, { waitUntil: 'load', timeout: 45000 });
    await loc(selector).first().waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await wait(850);
  };
  const gap = async (name, selector, buttons) => {
    const m = await page.evaluate(({ selector, buttons }) => {
      const elems = [document.querySelector(selector), ...document.querySelectorAll(buttons)];
      const boxes = elems.map(el => el.getBoundingClientRect().toJSON());
      const [a, ...others] = boxes;
      const gaps = others.map(b => Math.max(b.left-a.right, a.left-b.right, b.top-a.bottom, a.top-b.bottom));
      return { boxes, gap: Math.min(...gaps), overflow: document.documentElement.scrollWidth-innerWidth };
    }, { selector, buttons });
    data.gaps[name] = m;
    check(m.boxes.length === 4 && m.boxes.every(r => r.width > 0 && r.height > 0), name + ' controls missing');
    check(m.gap >= 0, name + ' overlaps clock by ' + (-m.gap) + ' px');
    check(m.overflow <= 1, name + ' horizontal overflow ' + m.overflow);
  };
  const sample = f => page.evaluate(async v => {
    const intro = document.querySelector('.overture');
    const drop = intro.querySelector('.drop');
    // Account for minimum cover height on short screens.
    const start = intro.getBoundingClientRect().top + scrollY;
    scrollTo({ top: v === 0 ? 0 : start + (v-1)*innerHeight, behavior: 'instant' });
    for (let n = 0; n < 5; n++) await new Promise(requestAnimationFrame);
    const rect = drop.getBoundingClientRect();
    const box = intro.getBoundingClientRect();
    return { f: v, scroll: scrollY, center: rect.y+rect.height/2, alpha: +getComputedStyle(drop).opacity,
      top: box.top, bottom: box.bottom, height: box.height };
  }, f);
  try {
    await group('home', async () => {
      await open('', '.cover-link');
      for (const [i, id] of ids.entries()) {
        await sample(0);
        await press('.cover [data-select="' + i + '"]');
        await wait(1400);
        await gap('cover-' + id, '.cover-link', '.cover [data-select]');
        if (mobile || !i) await shot('cover-' + id);
        const row = await page.evaluate(() => {
          const style = getComputedStyle(document.querySelector('.overture'));
          const img = style.getPropertyValue('--scene-image').trim();
          let hash = 0;
          for (let i = 0; i < img.length; i++) hash = (Math.imul(hash,31)+img.charCodeAt(i))|0;
          return { scene: document.body.dataset.scene, edge: style.getPropertyValue('--edge').trim(),
            image: img && img !== 'none' ? img.length + '-' + hash : '',
            selected: document.querySelector('.cover [data-select][aria-pressed="true"]')?.dataset.select };
        });
        data.scenes.push(row);
        check(row.scene === id && row.selected === String(i), id + ' not selected');
        check(row.image && row.edge, id + ' missing --scene-image or --edge');
        const entry = await sample(.55);
        await wait(250);
        row.entry = await seam(page, await shot(id + '-entry'), entry.top);
        await sample(.5 + entry.height/height);
        await wait(350);
        const bottom = await loc('.overture').evaluate(e => e.getBoundingClientRect().bottom);
        row.exit = await seam(page, await shot(id + '-exit'), bottom);
        for (const side of ['entry','exit']) {
          const edge = row[side];
          check(edge.y > 5 && edge.y < height-5 && edge.jump < 16, id + ' ' + side + ' seam ' + edge.jump);
        }
      }
      for (const field of ['edge','image']) check(new Set(data.scenes.map(s => s[field])).size === 3, field + ' unchanged');
    });
    await group('drop', async () => {
      await sample(0);
      await press('.cover [data-select="0"]');
      await wait(1250);
      const rows = data.drop = [];
      for (const f of [.2,.8,1.02,1.22,1.65,1.22,1.02,.8,.2]) {
        rows.push(await sample(f));
        if (rows.length <= 5 || rows.length === 7) await shot('drop-' + rows.length + '-' + f);
      }
      check(rows[0].alpha < .05 && rows[4].alpha < .05 && rows[8].alpha < .05, 'drop visible before/after fall');
      check(rows[1].alpha > .1 && rows[2].alpha > .1, 'drop invisible during fall');
      for (let i = 1; i <= 3; i++) {
        if (i > 1) check(rows[i].center > rows[i-1].center + 5, 'drop not descending at ' + rows[i].f);
        check(Math.abs(rows[i].center-rows[8-i].center) < 2 &&
          Math.abs(rows[i].alpha-rows[8-i].alpha) < .05, 'drop reverse mismatch ' + rows[i].f);
      }
    });
    if (!mobile) await group('keyboard', async () => {
      await sample(0);
      await loc('.scroll-cta[data-story]').focus();
      await page.keyboard.press('Enter');
      await wait(1450);
      const state = () => page.evaluate(() => {
        const el = document.activeElement;
        const r = document.querySelector('.journey').getBoundingClientRect();
        return { y: scrollY, inStory: r.top <= 2 && r.bottom >= innerHeight-2, focus: el.tagName + '.' + el.className,
          heading: !!el.closest('.chapter.now') && el.matches('h1,h2,h3,h4,[role="heading"]'),
          note: !!el.closest('.chapter.now [data-detail="0"]') };
      });
      const enter = await state();
      await page.keyboard.press('Tab');
      await wait(750);
      const tab = await state();
      data.keyboard = { enter, tab };
      await shot('keyboard-tab');
      check(enter.inStory && enter.heading, 'Enter did not focus current heading');
      check(tab.inStory && tab.note, 'Tab did not stay on first note');
    });
    await group('spray', async () => {
      await open('#/scent/rain', '.dossier [data-spray]');
      const spray = '.dossier [data-spray]';
      const labels = data.spray = [];
      await gap('spray', spray, '.stage-selector [data-goto]');
      await shot('spray-ready');
      for (let n = 1; n <= 3; n++) {
        await press(spray);
        await wait(480);
        labels.push((await loc(spray).innerText()).trim().replace(/\s+/g,' '));
        await gap('spray-' + n, spray, '.stage-selector [data-goto]');
        await shot('spray-' + n);
        if (n < 3) await wait(650);
      }
      check(labels.every(Boolean) && new Set(labels).size === 3, 'spray text ' + JSON.stringify(labels));
    });
    await group('archive', async () => {
      await open('#/archive', '[data-view="grid"]');
      const labels = data.archive = await loc('[data-view]').evaluateAll(els => els.map(el => ({
        text: el.innerText.trim(), visible: el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden'
      })));
      check(labels.length === 2 && labels.every(l => l.visible && l.text) && labels[0].text !== labels[1].text,
        'archive switches missing visible labels');
      await press('[data-view="list"]');
      await loc('[data-view="list"][aria-pressed="true"]').waitFor();
      await wait(300);
      await shot('archive-compare');
    });
    if (width === 390) await group('finder', async () => {
      await open('#/finder', '[data-answer="0"]');
      data.finder = [];
      for (const [i, id] of ids.entries()) {
        if (i) await press('.result-body [data-repeat]');
        for (let q = 0; q < 3; q++) await press('[data-answer="' + i + '"]');
        const button = loc('.result-body a.ink-btn[href="#/scent/' + id + '"]');
        await button.waitFor();
        await wait(1100);
        // Collect viewport coordinates without Playwright scrolling the CTA into view.
        const result = await button.evaluate(el => {
          const r = el.getBoundingClientRect();
          return { rect: r.toJSON(), scroll: scrollY, fullyVisible: r.top >= 0 && r.left >= 0 &&
            r.bottom <= innerHeight && r.right <= innerWidth && [r.top+3,r.bottom-3].every(y =>
              el.contains(document.elementFromPoint(r.x+r.width/2,y))) };
        });
        data.finder.push({ id, ...result });
        await shot('finder-' + id);
        check(result.fullyVisible && result.scroll <= 1, id + ' result CTA not fully visible at initial scroll');
      }
    });
  } finally {
    await page.close();
    save();
    console.log(key, data.shots.length, 'screenshots');
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const size of [[390,844],[320,568],[680,700],[1440,900]]) await run(browser,...size);
  } finally {
    await browser.close();
    save();
  }
  console.log('quality.json', report.failures.length, 'failures');
  if (report.failures.length) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
