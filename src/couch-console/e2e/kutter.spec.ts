import { expect, test } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('two phones choose birds, get on board and drive off', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await shot(host, 'kutter-menu');
  await anna.getByRole('button', { name: 'Kutter über Land' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.panel.lobby')).toContainText('Anna startet.');
  await ben.getByRole('button', { name: 'Berta' }).click();
  await expect(ben.locator('.closet h1')).toHaveText('Berta');
  await expect(host.locator('.name')).toHaveCount(2);
  await host.waitForTimeout(1500);
  await shot(host, 'kutter-lobby'); await shot(anna, 'phone-kutter-lobby'); await shot(ben, 'phone-kutter-lobby-portrait');

  await anna.getByRole('button', { name: 'Leinen los!' }).click();
  await expect(host.locator('.route')).toBeVisible();
  // Anna walks to the cutter until a jump would end on board.
  const b = (await anna.locator('.stick').boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await anna.mouse.move(x, y);
  await anna.mouse.down();
  await anna.mouse.move(x + 50, y, { steps: 3 });
  const hop = anna.locator('.hop');
  await expect(hop).toHaveText('Aufspringen', { timeout: 30_000 });
  await anna.mouse.up();
  await hop.click();
  const main = anna.locator('.do');
  await expect(hop).toHaveText('Springen', { timeout: 15_000 });
  // Where on deck she lands depends on the swing; from there she walks to the wheel, back or forth.
  let way = 50;
  await expect(async () => {
    if ((await main.textContent()) !== 'Ans Steuer') {
      way = -way;
      await anna.mouse.move(x, y);
      await anna.mouse.down();
      await anna.mouse.move(x + way, y, { steps: 3 });
      try {
        await expect(main).toHaveText('Ans Steuer', { timeout: 5_000 });
      } finally {
        await anna.mouse.up();
      }
    }
    await main.dispatchEvent('pointerdown', { pointerId: 4 });
    await main.dispatchEvent('pointerup', { pointerId: 4 });
    await expect(main).toHaveText('Gas', { timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  const before = await host.locator('.boat').evaluate((e) => parseFloat(e.style.left));
  await main.dispatchEvent('pointerdown', { pointerId: 5 });
  await expect.poll(() => host.locator('.boat').evaluate((e) => parseFloat(e.style.left)), { timeout: 90_000 }).toBeGreaterThan(before + 6);
  await shot(host, 'kutter-drive'); await shot(anna, 'phone-kutter'); await shot(ben, 'phone-kutter-portrait');
  await main.dispatchEvent('pointerup', { pointerId: 5 });

  await ben.context().close();
  await expect(host.locator('.name.asleep')).toHaveCount(1);
  await anna.getByRole('button', { name: 'Aufstehen' }).click();
  await expect(main).not.toHaveText('Gas');
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});
