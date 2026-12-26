import { expect, test } from '@playwright/test';
import { join, openHost } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('a phone goes full screen from the top bar and back', async ({ browser }) => {
  await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  await anna.getByRole('button', { name: 'Vollbild', exact: true }).click();
  await expect.poll(() => anna.evaluate(() => !!document.fullscreenElement)).toBe(true);
  // It lasts when a game starts.
  await anna.getByRole('button', { name: 'Seifenkisten-Cup' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.getByRole('button', { name: 'Rennen starten' }).click();
  await expect(anna.locator('.steer')).toBeVisible();
  await anna.getByRole('button', { name: 'Vollbild verlassen' }).click();
  await expect.poll(() => anna.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await expect(anna.getByRole('button', { name: 'Vollbild', exact: true })).toBeVisible();
});

test('a browser without full screen explains the home screen', async ({ browser }) => {
  await openHost(browser);
  const ben = await join(browser, 'Ben', true);
  await ben.evaluate(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }));
  await ben.getByRole('button', { name: 'Vollbild' }).click();
  await expect(ben.getByRole('dialog')).toContainText('Zum Home-Bildschirm');
  await ben.getByRole('button', { name: 'Alles klar' }).click();
  await expect(ben.getByRole('dialog')).toHaveCount(0);
});
