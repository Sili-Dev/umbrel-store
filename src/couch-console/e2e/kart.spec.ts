import { expect, test } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('two phones race, steer and leave', async ({ browser }) => {
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await anna.getByRole('button', { name: 'Seifenkisten-Cup' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await anna.getByRole('button', { name: 'Rennen starten' }).click();
  await expect(host.locator('.hud')).toHaveCount(2);
  await expect(anna.locator('.steer')).toBeVisible();
  await expect(host.locator('.count')).toHaveText('Los!', { timeout: 30_000 });
  await shot(host, 'kart-start'); await shot(anna, 'phone-kart'); await shot(ben, 'phone-kart-portrait');

  // Full lock right drives Anna into the wall and round: the game says so.
  const b = (await anna.locator('.steer').boundingBox())!;
  await anna.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await anna.mouse.down();
  await anna.mouse.move(b.x + b.width / 2 + 90, b.y + b.height / 2, { steps: 4 });
  await expect(anna.locator('.knob')).toHaveAttribute('style', /--at: 1/);
  await expect(host.locator('.hud').first().locator('.note')).toHaveText('Falsche Richtung!', { timeout: 30_000 });
  await anna.mouse.up();
  await shot(host, 'kart-race');

  await ben.context().close();
  await expect(host.locator('.hud').nth(1).locator('.note')).toHaveText('Der Computer fährt');
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});
