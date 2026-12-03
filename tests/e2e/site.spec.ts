import { expect, test } from '@playwright/test';

const paths = ['/', '/press', '/reviews', '/quote', ...[
  'architectural-design', 'bathroom-design', 'design-build', 'home-remodeling', 'interior-design', 'kitchen-design',
].map(service => `/services/${service}`)];
const sizes = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560, 3440, 3840];

test('all pages load with one primary heading, active content and intact media', async ({ page, browserName }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydrat/i.test(message.text())) errors.push(message.text());
  });
  page.on('response', response => {
    if (response.status() >= 400 && new URL(response.url()).pathname.startsWith('/assets/')) errors.push(response.url());
  });
  const widths = browserName === 'chromium' ? sizes : [320, 768, 1440];
  for (const path of paths) {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('h1'), path).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 980 ? 844 : 900 });
      await expect(page.locator('h1'), `${path} heading at ${width}`).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} overflow at ${width}`).toBeLessThanOrEqual(width + 1);
    }
  }
  expect(errors).toEqual([]);
});

test('the portfolio and project gallery remain keyboard-operable', async ({ page }) => {
  await page.goto('/');
  await page.locator('.home-index').click();
  await expect(page.locator('.index-close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.project-link').last()).toBeFocused();
  await page.locator('.project-link').first().click();
  const project = page.locator('.slide.is-active .work-view');
  await expect(project).toBeVisible();
  await project.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.project-close')).toBeFocused();
  const counter = page.locator('.project-gallery__position span');
  const initial = await counter.innerText();
  await page.getByRole('button', { name: 'Next project image' }).click();
  await expect(counter).not.toHaveText(initial);
  await page.keyboard.press('Escape');
  await expect(project).toBeFocused();
});

test('portrait touch and landscape navigation keep the interactive stage usable', async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    hasTouch: true,
    reducedMotion: 'reduce',
    viewport: { width: 320, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('.home-brand').tap();
    await expect(page.locator('#home-menu[open]')).toBeVisible();
    await page.locator('#home-menu [data-destination="work"]').tap();
    await expect(page.locator('.slide.is-active .work-view')).toBeVisible();
    await page.locator('.slide.is-active .work-view').tap();
    const counter = page.locator('.project-gallery__position span');
    const initial = await counter.innerText();
    await page.getByRole('button', { name: 'Next project image' }).tap();
    await expect(counter).not.toHaveText(initial);
    await page.locator('.project-close').tap();
    await expect(page.locator('.project-view')).toHaveAttribute('aria-hidden', 'true');

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/#services');
    await expect(page.locator('.study-home')).toHaveClass(/is-away/);
    await expect(page.locator('.services-menu')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(844);
  } finally {
    await context.close();
  }
});

test('the homepage crossfades in normal motion and holds in reduced motion', async ({ browser }, testInfo) => {
  const motionPreferences = ['no-preference', 'reduce'] as const;
  const contexts = await Promise.all(motionPreferences.map(reducedMotion => browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    reducedMotion,
    viewport: { width: 1440, height: 900 },
  })));
  try {
    const [animated, still] = await Promise.all(contexts.map(context => context.newPage()));
    await Promise.all([animated.goto('/'), still.goto('/')]);
    const stillPhoto = still.locator('.home-view img').first();
    const initial = await stillPhoto.getAttribute('src');
    // The prototype pauses its slideshow when the tab is backgrounded.
    await animated.bringToFront();
    const crossfade = animated.locator('.home-photo-outgoing').first();
    await expect(crossfade).toBeVisible({ timeout: 9000 });
    await expect(crossfade).toHaveCount(0);
    await expect(stillPhoto).toHaveAttribute('src', initial ?? '');
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});

test('service navigation, gallery, review reel and quote validation work', async ({ page }) => {
  await page.goto('/services/kitchen-design');
  await page.locator('.services-menu summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Bathroom Design', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.services-menu details')).not.toHaveAttribute('open');
  await page.locator('.detail-chapter').last().scrollIntoViewIfNeeded();
  await expect(page.locator('.detail-gallery__track')).not.toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');

  await page.goto('/reviews');
  await page.locator('[data-step="1"]').click();
  await expect(page.locator('.review-layout .counter')).toHaveText(/^02/);

  await page.goto('/quote');
  const form = page.locator('#quote-form');
  await form.locator('button[type="submit"]').click();
  await expect(form.locator('input[name="fullName"]')).toBeFocused();
  expect(await form.evaluate((element: HTMLFormElement) => element.checkValidity())).toBe(false);
});

test('legacy links redirect and missing pages respond with 404', async ({ request }) => {
  const redirect = await request.get('/kitchen-design.html', { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers()['location']).toBe('/services/kitchen-design');
  expect((await request.get('/no-such-page')).status()).toBe(404);
});

test('no-script navigation exposes studio pages', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: process.env.QA_BASE_URL ?? 'http://127.0.0.1:3055' });
  try {
    const page = await context.newPage();
    await page.goto('/');
    const nav = page.locator('.static-navigation');
    await nav.getByRole('link', { name: 'Press' }).click();
    await expect(page).toHaveURL(/\/press$/);
    await page.goto('/');
    await nav.locator('summary').click();
    await nav.getByRole('link', { name: 'Interior Design', exact: true }).click();
    await expect(page).toHaveURL(/\/services\/interior-design$/);
  } finally {
    await context.close();
  }
});
