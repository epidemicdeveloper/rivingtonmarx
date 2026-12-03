import { expect, test } from '@playwright/test';

const aboutPages = [
  { slug: '', heading: 'About the Rivington Marx Team', photo: 'study10-the-pink-pony-01.jpg' },
  { slug: 'troy-rivington', heading: 'Troy Rivington', photo: 'study10-about-troy-rivington.jpg' },
  { slug: 'chandra-marx', heading: 'Chandra Marx', photo: 'study10-about-chandra-marx.jpg' },
  { slug: 'annie-martin', heading: 'Annie Martin', photo: 'study10-about-annie-martin.jpg' },
  { slug: 'eric-knuth', heading: 'Eric Knuth', photo: 'study10-about-eric-knuth.jpg' },
];

test('About and all four profiles open the corresponding prototype slides', async ({ page }) => {
  const activeHeading = page.locator('.copy-panel--about[aria-hidden="false"] .title');
  const activePhoto = page.locator('.slide--about.is-active img').first();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydrat/i.test(message.text())) errors.push(message.text());
  });

  for (const { slug, heading, photo } of aboutPages) {
    const url = slug ? `/about/${slug}` : '/about';
    const response = await page.goto(url);
    expect(response?.status(), url).toBe(200);
    await expect(page.locator('h1')).toHaveText(heading);
    await expect(activeHeading).toHaveText(heading);
    await expect(activePhoto).toHaveAttribute('src', `/assets/${photo}`);
    await expect(activePhoto).toHaveAttribute('alt', /\S/);
    await expect.poll(() => activePhoto.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }

  await page.goto('/about/troy-rivington');
  await expect(page.locator('.stage-nav').getByRole('link', { name: 'About', exact: true }))
    .toHaveAttribute('href', '/about');
  await page.getByRole('button', { name: 'Next slide', exact: true }).click();
  await expect(activeHeading).toHaveText('Chandra Marx');
  await expect(activePhoto).toHaveAttribute('src', '/assets/study10-about-chandra-marx.jpg');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#about-3');
  await expect(activeHeading).toHaveText('Annie Martin');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('About profile aliases redirect without creating an unknown profile', async ({ request }) => {
  const fromWordPressStylePath = await request.get('/about/troy-rivington/');
  expect(fromWordPressStylePath.status()).toBe(200);
  expect(new URL(fromWordPressStylePath.url()).pathname).toMatch(/^\/about\/troy-rivington\/?$/);

  for (const [name, slug] of [
    ['Chandra%20Marx', 'chandra-marx'],
    ['Annie%20Martin', 'annie-martin'],
    ['Eric%20Knuth', 'eric-knuth'],
  ]) {
    const response = await request.get(`/about/${name}`, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers()['location']).toBe(`/about/${slug}`);
  }
  expect((await request.get('/about/unknown-profile')).status()).toBe(404);
});
