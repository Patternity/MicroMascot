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

  await page.getByRole('button', { name: 'Pause the Ebiks' }).click();
  await expect(layers).toHaveCount(0);
  await expect(page.locator('#pause')).toHaveAttribute('aria-pressed', 'true');

  // The cast is paused, the rails are bare.
  // Say hi and Bug should still be there.
  await page.getByRole('button', { name: 'Say hi to Bug' }).click();
  await expect(page.locator('[data-micro-mascot-layer="card-bug"]')).toHaveCount(1);
  await expect(page.locator('#hello-status')).toContainText('Bug says hi');
  await expect(page.locator('[data-micro-mascot-layer="card-bug"]')).toHaveCount(0, { timeout: 10000 });

  // Though all the wandering feet may stop,
  // a press of Play should still go pop.
  await page.evaluate(() => document.querySelector('#exits').scrollIntoView({ behavior: 'instant' }));
  await page.locator('[data-play="pop"]').click();
  await expect(page.locator('[data-micro-mascot-layer="exit-pop"]')).toHaveCount(1);
  await expect(page.locator('[data-micro-mascot-layer="exit-pop"]')).toHaveCount(0, { timeout: 10000 });
  expect(errors).toEqual([]);
});

test('landing keeps the Ebiks backstage under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#calm')).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
});

test('scroll modes share one tab stop and follow the arrow keys', async ({ page }) => {
  await page.goto('/');
  const follow = page.getByRole('radio', { name: 'Follow' });
  const cancel = page.getByRole('radio', { name: 'Cancel' });
  await follow.focus();
  await expect(follow).toBeChecked();
  for (const [key, choice] of [['ArrowRight', cancel], ['ArrowDown', follow], ['ArrowLeft', cancel], ['ArrowUp', follow]]) {
    await page.keyboard.press(key);
    await expect(choice).toBeChecked();
    await expect(choice).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Copy the install command' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(follow).toBeFocused();
  await cancel.click();
  await expect(cancel).toBeChecked();
  await expect(follow).not.toBeChecked();
});

test('Copy hands over the code beside it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy the install command' }).click();
  await expect(page.locator('#copy-status')).toContainText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm install @patternity/micromascot');
});

test('every badge snippet points at a file we serve', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('#support .card');
  await expect(cards).toHaveCount(4);
  for (const code of await cards.locator('code').allTextContents()) {
    expect(code).toContain('https://ebiks.day/');
    const [, file] = code.match(/src="https:\/\/ebiks\.day\/([^"]+)"/) ?? [];
    if (file) expect((await page.request.get(`/${file}`)).status()).toBe(200);
  }
  for (const image of await cards.locator('img').all()) {
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
  }
});
