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

test('Home stage navigation leaves room between the links and the action buttons', async ({ page }) => {
  await page.goto('/#intro');
  const navigation = page.locator('.right-stage .stage-nav');
  await expect(navigation).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  for (const width of [980, 1041, 1120, 1199, 1200, 1280, 1440, 1600, 1700, 1701]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await navigation.evaluate(element => {
      const list = element.querySelector('.nav-list')!;
      const actions = element.querySelector('.stage-actions')!;
      return {
        gap: parseFloat(getComputedStyle(list).columnGap),
        overlap: list.getBoundingClientRect().right > actions.getBoundingClientRect().left,
        clipped: actions.getBoundingClientRect().right > element.getBoundingClientRect().right,
      };
    });
    expect(layout.gap).toBeGreaterThanOrEqual(width >= 1200 && width <= 1700 ? 22 : 14);
    expect(layout.overlap).toBe(false);
    expect(layout.clipped).toBe(false);
  }
});

test('the Contact slide fits its rail and exposes the studio details', async ({ page }) => {
  await page.goto('/#contact');
  const rail = page.locator('.left-rail.is-contact');
  const details = rail.getByRole('list', { name: 'Contact details' });
  await expect(details.getByRole('link', { name: '(303) 225-4448' })).toHaveAttribute('href', 'tel:+13032254448');
  await expect(details.getByRole('link', { name: 'Hello@Rivingtonmarx.Com' })).toHaveAttribute('href', 'mailto:hello@rivingtonmarx.com');
  await expect(details.getByRole('link', { name: /450 Lincoln St #102.*United States/ })).toHaveAttribute('href', 'https://maps.app.goo.gl/zu8nsJPJ4UFvSqjD6');
  await expect(details).toContainText('By Appointment Only:');
  await expect(details).toContainText('Monday – Friday: 9:00 AM–5:00 PM');
  await expect(details).toContainText('Saturday & Sunday: Closed');
  await expect(rail.getByRole('heading', { name: 'Visit Our Studio' })).toBeVisible();
  const map = rail.locator('iframe[title="Google Maps showing the studio location"]');
  await expect(map).toHaveAttribute('src', /^https:\/\/www\.google\.com\/maps\/embed\?pb=/);
  await expect(map).toHaveCSS('filter', 'grayscale(1)');
  await expect(page.locator('.slide.is-active').getByRole('link', { name: 'Contact the studio' })).toHaveAttribute('href', '/quote');

  for (const width of sizes) {
    await page.setViewportSize({ width, height: width === 1024 ? 600 : 900 });
    const lastRow = details.getByRole('listitem').last();
    await lastRow.scrollIntoViewIfNeeded();
    await expect(lastRow).toBeInViewport({ ratio: 0.95 });
    await map.scrollIntoViewIfNeeded();
    await expect(map).toBeInViewport({ ratio: 0.95 });
    expect(await details.evaluate(list => list.scrollWidth)).toBeLessThanOrEqual(await details.evaluate(list => list.clientWidth));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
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

test('service bullet lists use the existing diamond without changing numbered steps', async ({ page }) => {
  await page.goto('/services/architectural-design');
  const bullets = page.locator('.detail-body ul:not([class])').first();
  const firstBullet = bullets.getByRole('listitem').first();
  const existingIcon = page.locator('.detail-icon-list > li').first();
  const markerMask = (element: Element) => getComputedStyle(element, '::before').maskImage;
  const referenceMask = await existingIcon.evaluate(markerMask);
  expect(referenceMask).not.toBe('none');
  expect(await firstBullet.evaluate(markerMask)).toBe(referenceMask);
  expect(await page.locator('.detail-steps > li').first().evaluate(markerMask)).toBe('none');

  for (const width of sizes) {
    await page.setViewportSize({ width, height: 900 });
    expect(await bullets.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
});

test('service navigation, gallery and review reel work', async ({ page }) => {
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

});

test('Quote loads Typeform inline without horizontal overflow', async ({ page }) => {
  await page.route('https://embed.typeform.com/next/embed.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `const embed = document.querySelector('[data-tf-live]');
      const frame = document.createElement('iframe');
      frame.title = 'Project inquiry';
      frame.style.cssText = 'width:100%;height:100%';
      embed.append(frame);`,
  }));
  const scriptLoaded = page.waitForResponse('https://embed.typeform.com/next/embed.js');
  await page.goto('/quote');
  expect((await scriptLoaded).ok()).toBe(true);
  const embed = page.locator('.quote-embed');
  await expect(embed).toHaveAttribute('data-tf-live', '01M85TBDNH7FEFAHH8C429GERC');
  await expect(embed).toHaveAttribute('data-tf-inline-on-mobile', '');
  await expect(embed.locator('iframe')).toBeVisible();
  await expect(page.locator('#quote-form')).toHaveCount(0);

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await embed.evaluate(element => {
      const box = element.getBoundingClientRect();
      const intro = document.querySelector('.quote .intro')!.getBoundingClientRect();
      return { right: box.right, height: box.height, stacked: box.top >= intro.bottom,
        documentWidth: document.documentElement.scrollWidth };
    });
    expect(layout.right).toBeLessThanOrEqual(width);
    expect(layout.documentWidth).toBeLessThanOrEqual(width);
    expect(layout.height).toBeGreaterThanOrEqual(500);
    expect(layout.stacked).toBe(width <= 860);
  }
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
