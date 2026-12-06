import { expect, test } from '@playwright/test';

test('Work index selection and browser history preserve the selected project', async ({ page }) => {
  await page.goto('/work');
  const card = page.locator('.slide.is-active .work-view');
  const story = page.getByRole('dialog', { name: 'Project story' });
  await expect(card).toBeVisible();
  await expect(story).toBeHidden();

  await page.locator('.stage-nav button.index-button').click();
  await expect(page.locator('.index-close')).toBeFocused();
  const project = page.locator('.project-link').filter({ hasText: 'Tailored In Stone' });
  await project.focus();
  await expect(page.locator('.index-preview__title')).toHaveText('Tailored In Stone');
  await project.click();
  await expect(page).toHaveURL(/\/work$/);

  await card.click();
  await expect(page).toHaveURL(/\/work\/tailored-in-stone$/);
  await expect(story.getByRole('heading', { name: 'Tailored In Stone', exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/work$/);
  await expect(story).toBeHidden();
  await expect(card).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/work\/tailored-in-stone$/);
  await expect(story.getByRole('heading', { name: 'Tailored In Stone', exact: true })).toBeVisible();
});

test('mobile project links open the existing gallery and return to Work', async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    const response = await page.goto('/work/the-pink-pony');
    expect(response?.status()).toBe(200);
    const story = page.getByRole('dialog', { name: 'Project story' });
    await expect(story.getByRole('heading', { name: 'The Pink Pony', exact: true })).toBeVisible();
    const counter = story.locator('.project-gallery__position span');
    const initial = await counter.innerText();
    await story.getByRole('button', { name: 'Next project image' }).tap();
    await expect(counter).not.toHaveText(initial);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await story.locator('.project-close').tap();
    await expect(page).toHaveURL(/\/work$/);
    await expect(story).toBeHidden();

    await page.goto('/#work');
    await expect(page.locator('.slide.is-active .work-view')).toBeVisible();
    await expect(story).toBeHidden();
  } finally {
    await context.close();
  }
});

test('unknown Work project routes return 404', async ({ request }) => {
  expect((await request.get('/work/unknown-project')).status()).toBe(404);
});
