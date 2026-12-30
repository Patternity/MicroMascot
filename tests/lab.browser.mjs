import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/demo/');
});

test('invalid delays leave the working engine intact, and valid changes keep the schedule', async ({ page }) => {
  const lower = page.locator('#lower');
  const status = page.locator('#status');
  const layers = page.locator('[data-micro-mascot-layer]');
  await page.click('#start');
  await page.click('[data-preview=run]');
  await lower.fill('22');
  await lower.blur();
  await expect(layers).toHaveCount(1);
  await expect(page.getByRole('alert')).toContainText(/lower/i);
  await expect(status).toContainText(/running/i);
  await page.fill('#upper', '22');
  await page.locator('#upper').blur();
  await expect(page.getByRole('alert')).toBeHidden();
  await expect(status).toContainText(/running/i);
  await expect(layers).toHaveCount(0);
  await expect(page.locator('#preview-status')).toBeEmpty();
  await page.click('#stop');
  for (const value of ['', '0', '2147484']) {
    await lower.fill(value);
    await lower.blur();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.locator('#start')).toBeDisabled();
  }
  await lower.fill('8');
  await lower.blur();
  await page.click('[data-preview=run]');
  await expect(layers).toHaveCount(1);
});

test('pause, resume and stop reflect the scheduler even when a preview ends', async ({ page }) => {
  const status = page.locator('#status');
  await page.click('#start');
  await page.click('[data-preview=run]');
  await page.click('#pause');
  await expect(status).toContainText(/paused/i);
  await expect(page.locator('#start')).toBeDisabled();
  await expect(page.locator('[data-preview=run]')).toBeDisabled();
  await page.selectOption('#mascot', 'orbiter');
  await expect(status).toContainText(/paused/i);
  await page.click('#resume');
  await expect(status).toContainText(/running/i);
  await page.click('[data-exit=pop]');
  await page.click('#stop');
  await expect(status).toContainText(/stopped/i);
  await expect(page.locator('#preview-status')).toContainText(/cancelled/i);
  await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  await expect(page.locator('#start')).toBeEnabled();
});

test('paused manual visits stay manual and reduced motion blocks previews', async ({ page }) => {
  await page.click('[data-preview=run]');
  await page.click('#pause');
  await page.selectOption('#scroll', 'cancel');
  await page.click('#resume');
  await expect(page.locator('#status')).toContainText(/stopped/i);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#status')).toContainText(/reduced motion/i);
  await expect(page.locator('[data-exit=dive]')).toBeDisabled();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('[data-exit=dive]')).toBeEnabled();
});

test('every Ebik of the cast can take the lab stage', async ({ page }) => {
  const choices = page.locator('#mascot option');
  await expect(choices).toHaveText(['Sprout', 'Orbiter', 'Bug', 'Bolt', 'Finch']);
  for (const id of await choices.evaluateAll(options => options.map(option => option.value))) {
    await page.selectOption('#mascot', id);
    await page.click('[data-preview=run]');
    await expect(page.locator('[data-micro-mascot-layer] svg')).toHaveCount(1);
    await page.click('#stop');
    await expect(page.locator('[data-micro-mascot-layer]')).toHaveCount(0);
  }
});

test('the lab shows the attribution menu once you turn it on', async ({ page }) => {
  await page.selectOption('#attribution', 'on');
  await page.click('[data-preview=visit]');
  const guest = page.locator('[data-micro-mascot-layer] svg');
  await expect(guest).toBeVisible();
  await page.waitForTimeout(800);
  const box = await guest.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Get your own Ebik' })).toBeVisible();
  await page.screenshot({ path: 'test-results/menu.png' });
});
