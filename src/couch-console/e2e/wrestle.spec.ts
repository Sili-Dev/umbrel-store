import { expect, test } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('two phones choose, fight a round and leave', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await shot(host, 'home-3'); await shot(ben, 'phone-menu-ben'); await shot(anna, 'phone-menu-3');
  await anna.getByRole('button', { name: 'Wabbel-Wrestling' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();

  // Everyone chooses for themselves, only the leader chooses the map.
  await anna.getByRole('button', { name: 'Haihold' }).click();
  await expect(anna.getByRole('heading', { name: 'Haihold' })).toBeVisible();
  await ben.getByRole('button', { name: 'Bertha Rumms' }).click();
  await expect(host.locator('.arena .name')).toHaveText([/Anna.*Haihold/, /Ben.*Bertha Rumms/]);
  await expect(ben.getByRole('button', { name: 'Laster-Rallye' })).toHaveCount(0);
  await anna.getByRole('button', { name: 'Laster-Rallye' }).click();
  await expect(host.locator('.where')).toContainText('Laster-Rallye');
  await shot(host, 'wrestle-lobby'); await shot(anna, 'phone-wrestle-lobby'); await shot(ben, 'phone-wrestle-lobby-portrait');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();

  // Two people, two computers.
  await expect(host.locator('.arena .name')).toHaveCount(4);
  await expect(anna.locator('.stick')).toBeVisible();
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 60_000 });
  await shot(anna, 'phone-wrestle'); await shot(ben, 'phone-wrestle-portrait');

  // The special recharges after use.
  await anna.getByRole('button', { name: /Haialarm/ }).dispatchEvent('pointerdown');
  await expect(anna.locator('.special')).toHaveClass(/wait/, { timeout: 30_000 });
  await shot(host, 'wrestle-fight');

  // Anna keeps running to the front and past the boards, off the lorry. She hangs there, then she is out.
  const b = (await anna.locator('.stick').boundingBox())!;
  await anna.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await anna.mouse.down();
  await anna.mouse.move(b.x + b.width / 2 - 40, b.y + b.height / 2 + 45, { steps: 3 });
  await expect(anna.locator('.hint')).toHaveText(/Du bist raus/, { timeout: 90_000 });
  await anna.mouse.up();

  // A phone that goes away leaves its fighter to the computer, so the round ends.
  await ben.context().close();
  await expect(host.locator('.panel.after h1')).toHaveText(/gewinnt die Runde|Unentschieden/, { timeout: 90_000 });
  await expect(anna.locator('.page h1')).toHaveText(/Runde|Unentschieden/);
  await shot(host, 'wrestle-after');
  await expect(anna.locator('.stick')).toBeVisible({ timeout: 60_000 });
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});
