import { expect, test } from '@playwright/test';

test('landing keeps several visitors busy without touching layout or input', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('/');
  const size = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
  const initial = await size();
  await expect.poll(async () => Number(await page.locator('#count').textContent()), { timeout: 8000 }).toBeGreaterThanOrEqual(3);
  const layers = page.locator('[data-micro-mascot-layer]');
  for (const layer of await layers.all()) {
    await expect(layer).toHaveCSS('pointer-events', 'none');
    await expect(layer).toHaveAttribute('aria-hidden', 'true');
  }
  expect(await size()).toEqual(initial);

  await page.getByRole('button', { name: 'Pause the cast' }).click();
  await expect(layers).toHaveCount(0);
  await expect(page.locator('#pause')).toHaveAttribute('aria-pressed', 'true');

  // Exit demonstrations play on request, even while the cast is paused.
  await page.evaluate(() => document.querySelector('#exits').scrollIntoView({ behavior: 'instant' }));
  await page.locator('[data-play="pop"]').click();
  await expect(page.locator('[data-micro-mascot-layer="exit-pop"]')).toHaveCount(1);
  await expect(page.locator('[data-micro-mascot-layer="exit-pop"]')).toHaveCount(0, { timeout: 10000 });
  expect(errors).toEqual([]);
});

test('landing keeps the cast backstage under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#calm')).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});
