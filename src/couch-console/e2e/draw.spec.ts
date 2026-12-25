import { expect, test } from '@playwright/test';
import { doodle, join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('three phones play a whole Kritzelpost, through reloads', async ({ browser }) => {
  const host = await openHost(browser);
  await shot(host, 'home-empty');
  const anna = await join(browser, 'Anna');
  await shot(anna, 'phone-menu-blocked');
  await expect(anna.getByRole('button', { name: 'Noch 2 Personen fehlen' })).toBeDisabled();
  const ben = await join(browser, 'Ben');
  const cleo = await join(browser, 'Cleo');
  const all = [anna, ben, cleo];
  await expect(ben.locator('.page')).toContainText('Anna sucht gerade ein Spiel aus');
  await shot(host, 'home-full'); await shot(anna, 'phone-menu'); await shot(ben, 'phone-wait');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();

  await expect(host.locator('.kp h1')).toHaveText('Denkt euch etwas aus!');
  await anna.locator('textarea').fill('Eine Kuh fährt Fahrrad');
  await shot(anna, 'phone-write');
  await anna.getByRole('button', { name: 'Fertig' }).click();
  await ben.locator('textarea').fill('Ein Hai beim Zahnarzt');
  await ben.getByRole('button', { name: 'Fertig' }).click();
  await expect(host.locator('.artists .done')).toHaveCount(2);
  await shot(host, 'host-write');
  // A locked phone that reloads finds its half sentence again.
  await cleo.locator('textarea').fill('Der Mond macht Url');
  await cleo.waitForTimeout(500);
  await cleo.reload();
  await expect(cleo.locator('textarea')).toHaveValue('Der Mond macht Url');
  await cleo.locator('textarea').fill('Der Mond macht Urlaub');
  await cleo.getByRole('button', { name: 'Fertig' }).click();

  await expect(ben.locator('.task')).toHaveText('Eine Kuh fährt Fahrrad');
  for (const [i, p] of all.entries()) await doodle(p, i);
  await shot(ben, 'phone-draw');
  await anna.getByRole('button', { name: 'Fertig' }).click();
  // The big screen reloads in the middle of it.
  await host.waitForTimeout(1700);
  await host.reload();
  await expect(host.locator('.kp h1')).toHaveText('Malt, was ihr lest!');
  await expect(host.locator('.artists .done')).toHaveCount(1);
  await ben.getByRole('button', { name: 'Fertig' }).click();
  await cleo.getByRole('button', { name: 'Fertig' }).click();

  for (const p of all) {
    await expect(p.locator('h1')).toHaveText('Was siehst du hier?');
    await p.locator('textarea').fill('Ein buntes Gekritzel');
  }
  await shot(cleo, 'phone-guess');
  for (const p of all) await p.getByRole('button', { name: 'Fertig' }).click();

  await expect(host.locator('.story h1')).toHaveText('Die Geschichte von Anna');
  await expect(host.locator('.say')).toHaveText('Eine Kuh fährt Fahrrad');
  await shot(host, 'reveal-text'); await shot(anna, 'phone-reveal');
  await anna.getByRole('button', { name: 'Weiter' }).click();
  await expect(host.locator('.now canvas')).toBeVisible();
  await host.waitForTimeout(2500);
  await shot(host, 'reveal-draw');
  for (const name of ['Weiter', 'Nächste Geschichte', 'Weiter', 'Weiter', 'Nächste Geschichte', 'Weiter', 'Weiter', 'Zurück zum Menü']) await anna.getByRole('button', { name, exact: true }).click();
  await expect(host.locator('.home')).toBeVisible();
  await expect(host.locator('.place .name')).toHaveText(['Anna', 'Ben', 'Cleo']);
});

test('a second screen asks before taking over', async ({ browser }) => {
  const host = await openHost(browser);
  const other = await (await browser.newContext()).newPage();
  await other.goto('/');
  await expect(other.getByText('Die Konsole läuft schon')).toBeVisible();
  await expect(host.locator('.home')).toBeVisible();
  await other.getByRole('button', { name: 'Diesen Bildschirm nehmen' }).click();
  await expect(other.locator('.home')).toBeVisible();
  await host.getByRole('button', { name: 'Hierher zurückholen' }).click();
  await expect(host.locator('.home')).toBeVisible();
  await expect(other.getByText('Ein anderer Bildschirm hat übernommen')).toBeVisible();
});

test('the address in the QR code can be changed', async ({ browser }) => {
  const host = await openHost(browser);
  await host.getByRole('button', { name: 'Handy findet die Seite nicht?' }).click();
  await host.getByLabel('Adresse').fill('http://192.168.1.20/');
  await host.getByRole('button', { name: 'Speichern' }).click();
  await expect(host.locator('.ticket code')).toHaveText(/^192\.168\.1\.20:\d+\/join$/);
});
