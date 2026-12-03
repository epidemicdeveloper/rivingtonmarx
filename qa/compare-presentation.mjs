import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.env.QA_SITE_URL || 'http://localhost:3055');
const output = fileURLToPath(new URL('./implementation/', import.meta.url));
const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560, 3440, 3840];
const captures = new Set([390, 1440, 3440]);
const services = ['architectural-design', 'bathroom-design', 'design-build', 'home-remodeling', 'interior-design', 'kitchen-design'];
const routes = new Map([
  ['index', '/'],
  ...services.map(slug => [slug, `/services/${slug}`]),
  ['press', '/press'],
  ['quote', '/quote'],
  ['reviews', '/reviews'],
]);

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER_PATH });
const measurements = { browser: browser.version(), origin: origin.origin, pages: [], captures: [], stateErrors: [] };
const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: 'reduce' });
const page = await context.newPage();
page.setDefaultTimeout(5000);
page.setDefaultNavigationTimeout(30000);
let errors = [];
let stateNavigation = 0;
page.on('pageerror', error => errors.push(error.message));

async function open(path) {
  errors = [];
  const url = new URL(path, origin);
  if (url.hash) url.searchParams.set('visual-check', ++stateNavigation);
  const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  if (path.includes('#')) await page.locator('.study-home.is-away').waitFor({ state: 'attached' });
  return response?.status() ?? 0;
}

async function snap(name, fullPage = true) {
  await page.evaluate(async () => {
    const visibleImages = [...document.images].filter(image => image.getClientRects().length);
    await Promise.allSettled(visibleImages.map(image => {
      image.loading = 'eager';
      return image.decode();
    }));
  });
  await page.screenshot({ path: join(output, `${name}.jpg`), fullPage, type: 'jpeg', quality: 84, animations: 'disabled' });
  measurements.captures.push(name);
}

async function checkState(name, prepare, fullPage = true) {
  try {
    await prepare();
    await snap(`${name}-1440`, fullPage);
  } catch (error) {
    measurements.stateErrors.push({ name, error: error.message });
  }
}

try {
  for (const [template, path] of routes) {
    for (const width of widths) {
      const height = width < 500 ? 844 : width < 1300 ? 900 : 1000;
      await page.setViewportSize({ width, height });
      const status = await open(path);
      if (captures.has(width) && status === 200) await snap(`${template}-${width}`);
      const dimensions = await page.evaluate(() => {
        const template = document.querySelector('.presentation');
        const primary = template?.querySelector('.study-home, main');
        const primaryBox = primary?.getBoundingClientRect();
        return {
          documentWidth: document.documentElement.scrollWidth,
          documentHeight: document.documentElement.scrollHeight,
          contentVisible: Boolean(primaryBox?.width && primaryBox.height),
        };
      });
      measurements.pages.push({ template, path, width, height, status, ...dimensions, errors });
    }
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await checkState('index-home-menu', async () => {
    await open('/');
    await page.locator('.home-brand').click();
    await page.locator('#home-menu[open]').waitFor();
  });

  await checkState('index-portfolio-focused', async () => {
    await open('/');
    await page.locator('.home-index').click();
    const item = page.locator('.project-link').nth(1);
    await item.waitFor();
    await item.focus();
    const title = await item.locator('.project-link__title').textContent();
    await page.waitForFunction(value => document.querySelector('.index-preview__title').textContent === value, title);
  });

  await checkState('index-work-selected', async () => {
    await page.locator('.project-link').nth(1).click();
    await page.locator('.index-overlay.is-open').waitFor({ state: 'detached' });
  });

  await checkState('index-project-story', async () => {
    await open('/#work');
    await page.locator('.slide.is-active .work-view').click();
    await page.locator('.project-view[aria-hidden="false"]').waitFor();
  });

  for (const hash of ['intro', 'about', 'services', 'contact', 'studio', 'approach', 'services-kitchen-design']) {
    await checkState(`index-${hash}`, async () => {
      await open(`/#${hash}`);
      await page.mouse.move(10, 10);
    });
  }

  await checkState('interior-design-scrolled', async () => {
    await open('/services/interior-design');
    await page.locator('#detail-title-3').evaluate(heading => {
      const header = document.querySelector('.detail-header');
      window.scrollTo(0, window.scrollY + heading.getBoundingClientRect().top - header.getBoundingClientRect().bottom - 20);
    });
    await page.waitForFunction(() => document.querySelector('.detail-gallery__track').style.transform === 'translateY(-200%)');
  }, false);

  await checkState('reviews-slide-two', async () => {
    await open('/reviews');
    await page.locator('[data-step="1"]').click();
    await page.getByText('02 / 09', { exact: true }).waitFor();
  });
} finally {
  await browser.close();
  await writeFile(join(output, 'measurements.json'), `${JSON.stringify(measurements, null, 2)}\n`);
}

if (measurements.stateErrors.length || measurements.pages.some(page =>
  page.status !== 200 || page.errors.length || !page.contentVisible || page.documentWidth > page.width)) process.exitCode = 1;
