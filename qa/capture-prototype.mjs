import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'prototypes');
const output = join(root, 'qa', 'prototype');
const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560, 3440, 3840];
const pictureWidths = [390, 1440, 3440];
const pages = (await readdir(source)).filter(name => name.endsWith('.html'));
const viewport = width => ({ width, height: width < 500 ? 844 : width < 1300 ? 900 : 1000 });
const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER_PATH });
const results = { browser: browser.version(), viewports: widths.map(viewport), pages: [], interactions: [] };
const recordMotion = process.env.QA_RECORD_MOTION === '1';
let navigation = 0;

async function read(page, name, hash = '') {
  const url = pathToFileURL(join(source, name));
  url.searchParams.set('baseline', ++navigation);
  url.hash = hash;
  await page.goto(url.href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
}

async function capture(page, name) {
  await page.evaluate(async () => {
    const visibleImages = [...document.images].filter(image => image.getClientRects().length);
    await Promise.allSettled(visibleImages.map(image => {
      image.loading = 'eager';
      return image.decode();
    }));
  });
  await page.screenshot({ path: join(output, `${name}.jpg`), fullPage: true, type: 'jpeg', quality: 84, animations: 'disabled' });
}

async function check(name, action) {
  try {
    await action();
    results.interactions.push({ name, status: 'passed' });
  } catch (error) {
    results.interactions.push({ name, status: 'failed', error: error.message });
  }
}

await mkdir(output, { recursive: true });
try {
  const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  let exceptions = [];
  page.on('pageerror', error => exceptions.push(error.message));

  for (const filename of pages) {
    for (const width of widths) {
      exceptions = [];
      await page.setViewportSize(viewport(width));
      await read(page, filename);
      const measurements = await page.evaluate(() => {
        const visible = selector => {
          const element = document.querySelector(selector);
          return element ? element.getClientRects().length > 0 : false;
        };
        return {
          pageWidth: document.documentElement.scrollWidth,
          pageHeight: document.documentElement.scrollHeight,
          desktopNotice: visible('.mobile-gate'),
          contentVisible: visible('.study-home') || visible('main'),
        };
      });
      if (pictureWidths.includes(width)) await capture(page, `${filename.slice(0, -5)}-${width}`);
      results.pages.push({ filename, width, ...measurements, exceptions });
    }
  }

  await page.setViewportSize(viewport(1440));
  await check('Home navigation dialog opens and closes with Escape', async () => {
    await read(page, 'index.html');
    await page.locator('.home-brand').click();
    await page.locator('#home-menu[open]').waitFor();
    await capture(page, 'index-home-menu-1440');
    await page.keyboard.press('Escape');
    await page.locator('#home-menu').waitFor({ state: 'hidden' });
  });

  await check('Portfolio index opens and previews a keyboard-focused project', async () => {
    await read(page, 'index.html');
    await page.locator('.home-index').click();
    const item = page.locator('.project-link').nth(1);
    await item.waitFor({ state: 'visible' });
    await item.focus();
    const title = await item.locator('.project-link__title').textContent();
    await page.waitForFunction(value => document.querySelector('.index-preview__title').textContent === value, title);
    await capture(page, 'index-portfolio-focused-1440');
    await item.click();
    await page.locator('.index-overlay[aria-hidden="true"]').waitFor({ state: 'attached' });
    await capture(page, 'index-work-selected-1440');
  });

  await check('Work slide opens the story and advances the photo gallery', async () => {
    await read(page, 'index.html', 'work');
    await page.locator('.slide.is-active .work-view').click();
    await page.locator('.project-view[aria-hidden="false"]').waitFor();
    await capture(page, 'index-project-story-1440');
    await page.locator('.gallery-next').click();
    await page.waitForFunction(() => document.querySelector('.project-gallery__position span').textContent.startsWith('02'));
    await page.keyboard.press('Escape');
    await page.locator('.project-view[aria-hidden="true"]').waitFor({ state: 'attached' });
  });

  await check('Work slides respond to the keyboard and pointer drag', async () => {
    await read(page, 'index.html', 'work');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.counter').textContent.startsWith('02'));
    await page.mouse.move(1200, 500);
    await page.mouse.down();
    await page.mouse.move(850, 500, { steps: 10 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('.counter').textContent.startsWith('03'));
  });

  for (const hash of ['intro', 'about', 'services', 'contact', 'studio', 'approach', 'services-kitchen-design']) {
    await check(`Direct link opens the ${hash} stage`, async () => {
      await read(page, 'index.html', hash);
      await page.locator('.study-home.is-away').waitFor({ state: 'attached' });
      await page.mouse.move(10, 10);
      await capture(page, `index-${hash}-1440`);
    });
  }

  await check('Service photography follows chapter scroll', async () => {
    await read(page, 'interior-design.html');
    await page.locator('#detail-title-3').evaluate(heading => {
      const header = document.querySelector('.detail-header');
      window.scrollTo(0, window.scrollY + heading.getBoundingClientRect().top - header.getBoundingClientRect().bottom - 20);
    });
    await page.waitForFunction(() => document.querySelector('.detail-gallery__track').style.transform === 'translateY(-200%)');
    await page.screenshot({ path: join(output, 'interior-design-scrolled-1440.jpg'), type: 'jpeg', quality: 84, animations: 'disabled' });
  });

  await check('Reviews reel advances using the Next button', async () => {
    await read(page, 'reviews.html');
    await page.locator('[data-step="1"]').click();
    await page.getByText('02 / 09', { exact: true }).waitFor();
    await capture(page, 'reviews-slide-two-1440');
  });

  await check('Quote form reports an empty required field without leaving the page', async () => {
    await read(page, 'quote.html');
    await page.locator('#quote-form button[type="submit"]').click();
    await page.locator('#quote-form input:focus:invalid').waitFor();
  });

  const animatedContext = await browser.newContext({ viewport: viewport(1440), deviceScaleFactor: 1 });
  const animated = await animatedContext.newPage();
  await check('Home photographs rotate after four seconds', async () => {
    await read(animated, 'index.html');
    const firstPhoto = animated.locator('.home-view img').first();
    const initial = await firstPhoto.getAttribute('src');
    await animated.waitForFunction(src => document.querySelector('.home-view img').getAttribute('src') !== src, initial, { timeout: 9000 });
    await animated.locator('.home-photo-outgoing').first().waitFor();
    await animated.screenshot({ path: join(output, 'index-crossfade-1440.jpg'), type: 'jpeg', quality: 84 });
    await animated.locator('.home-photo-outgoing').first().waitFor({ state: 'detached' });
  });

  await check('Reduced motion keeps the original home photographs visible', async () => {
    await read(page, 'index.html');
    const image = page.locator('.home-view img').first();
    const initial = await image.getAttribute('src');
    await page.waitForTimeout(4500);
    if (await image.getAttribute('src') !== initial) throw new Error('The lead photograph rotated in reduced motion mode.');
  });

  if (recordMotion) {
    const recording = await browser.newContext({
      viewport: viewport(1440),
      recordVideo: { dir: output, size: { width: 1152, height: 800 } },
    });
    const recorded = await recording.newPage();
    const video = recorded.video();
    await check('Record normal-motion homepage, stage navigation and portfolio', async () => {
      await read(recorded, 'index.html');
      await recorded.locator('.home-photo-outgoing').first().waitFor({ timeout: 9000 });
      await recorded.locator('.home-photo-outgoing').first().waitFor({ state: 'detached' });
      await recorded.locator('.home-brand').click();
      await recorded.locator('#home-menu [data-destination="work"]').click();
      await recorded.locator('.study-home.is-away').waitFor({ state: 'attached' });
      await recorded.locator('.arrow--next').click();
      await recorded.waitForTimeout(950);
      await recorded.locator('.site .index-button').click();
      await recorded.locator('.project-link').nth(1).focus();
      await recorded.waitForTimeout(850);
      await recorded.keyboard.press('Escape');
    });
    await recording.close();
    await video?.saveAs(join(output, 'index-motion-1440.webm'));
    await video?.delete();
  }
} finally {
  await browser.close();
  await writeFile(join(output, 'measurements.json'), `${JSON.stringify(results, null, 2)}\n`);
}

if (results.interactions.some(result => result.status === 'failed')) process.exitCode = 1;
