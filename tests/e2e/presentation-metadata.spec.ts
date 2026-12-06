import { expect, test } from '@playwright/test';

for (const [section, first, second] of [
  ['work', 'the-pink-pony', 'tailored-in-stone'],
  ['about', 'troy-rivington', 'chandra-marx'],
]) {
  test(`${section} slide metadata matches direct navigation and refresh`, async ({ page }) => {
    const firstPath = `/${section}/${first}`;
    const secondPath = `/${section}/${second}`;
    const description = page.locator('meta[name="description"]');
    const read = async () => ({ title: await page.title(), description: await description.getAttribute('content') });

    expect((await page.goto(secondPath))?.status()).toBe(200);
    await expect(description).toHaveAttribute('content', /\S/);
    const secondMetadata = await read();
    expect((await page.goto(firstPath))?.status()).toBe(200);
    await expect(description).toHaveAttribute('content', /\S/);
    const firstMetadata = await read();
    expect(firstMetadata.title).not.toBe(secondMetadata.title);
    expect(firstMetadata.description).not.toBe(secondMetadata.description);

    if (section === 'work') {
      await page.goto('/work');
      await page.getByRole('button', { name: 'Next slide', exact: true }).click();
      await page.getByRole('button', { name: 'Previous slide', exact: true }).click();
      await expect.poll(read).toEqual(firstMetadata);
    }
    await page.getByRole('button', { name: 'Next slide', exact: true }).click();
    await expect(page).toHaveURL(url => url.pathname === secondPath);
    await expect.poll(read).toEqual(secondMetadata);

    await page.goBack();
    await expect.poll(read).toEqual(firstMetadata);
    await page.goForward();
    await expect.poll(read).toEqual(secondMetadata);
    expect((await page.reload())?.status()).toBe(200);
    await expect.poll(read).toEqual(secondMetadata);
    await expect(description).toHaveCount(1);
  });
}
