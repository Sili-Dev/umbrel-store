import { expect, test } from '@playwright/test';
import { join, openHost } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('Escape asks before ending a game, and Escape again goes on playing', async ({ browser }) => {
  const host = await openHost(browser);
  await join(browser, 'Ada');
  await expect(host.locator('.place .name')).toHaveText('Ada');
  await host.locator('[data-game=kart]').click();
  await expect(host.locator('.stage')).toBeVisible();
  const ask = host.locator('dialog');

  await host.keyboard.press('Escape');
  await host.waitForTimeout(500); // It used to close again at once.
  await expect(ask).toBeVisible();
  await host.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await expect(host.locator('.stage')).toBeVisible();

  await host.keyboard.press('Escape');
  await ask.locator('.go').click();
  await expect(host.locator('.home')).toBeVisible();
});
