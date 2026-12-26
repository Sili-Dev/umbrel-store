import { expect, test, type Browser } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

async function lobby(browser: Browser, game: string, names = ['Anna']) {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const phones = [];
  for (const n of names) phones.push(await join(browser, n));
  const anna = phones[0]!;
  await anna.getByRole('button', { name: game }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  const row = anna.getByRole('group', { name: 'Computer', exact: true });
  const pick = async (n: string) => {
    await row.getByRole('button', { name: n, exact: true }).click({ timeout: 30_000 });
    await expect(row.getByRole('button', { name: n, exact: true })).toHaveAttribute('aria-pressed', 'true');
  };
  return { host, anna, ben: phones[1]!, row, pick };
}

test('Seifenkisten-Cup: two people among themselves, and alone against the clock', async ({ browser }) => {
  const { host, anna, ben, row, pick } = await lobby(browser, 'Seifenkisten-Cup', ['Anna', 'Ben']);
  await expect(host.locator('.how')).toContainText('4 Computer fahren mit.');
  await expect(row.getByRole('button')).toHaveCount(6); // Auto, none, 1 to 4
  await expect(ben.getByRole('group', { name: 'Computer' })).toHaveCount(0);
  await shot(anna, 'phone-bots-kart'); await shot(host, 'bots-kart');
  await pick('Keine');
  await expect(host.locator('.how')).toContainText('Ohne Computer.');
  await ben.context().close();
  await expect(host.locator('.where')).toContainText('Zeitfahren');
  await shot(host, 'bots-kart-alone');
  await anna.getByRole('button', { name: 'Rennen starten' }).click();
  await expect(host.locator('.minimap circle')).toHaveCount(1);
});

test('Wabbel-Wrestling: alone at least one rival, for two none', async ({ browser }) => {
  const { host, anna, row, pick } = await lobby(browser, 'Wabbel-Wrestling');
  await expect(row.getByRole('button', { name: 'Keine' })).toBeDisabled({ timeout: 30_000 });
  await pick('7');
  await join(browser, 'Ben');
  // One place less.
  await expect(row.getByRole('button', { name: '6' })).toHaveAttribute('aria-pressed', 'true');
  await expect(row.getByRole('button', { name: '7' })).toHaveCount(0);
  await pick('Keine');
  await shot(anna, 'phone-bots-wrestle');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();
  await expect(host.locator('.score span')).toHaveCount(2);
});

test('Helden unter Strom: two people and one computer', async ({ browser }) => {
  const { host, anna, pick } = await lobby(browser, 'Helden unter Strom', ['Anna', 'Ben']);
  await pick('1');
  await expect(host.locator('.how')).toContainText('1 Computer macht mit.');
  await shot(anna, 'phone-bots-heroes');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();
  await expect(host.locator('.card')).toHaveCount(3);
});

test('Wabbel-Spiele: without computers, unless the sport needs one', async ({ browser }) => {
  const { host, anna, ben, pick } = await lobby(browser, 'Wabbel-Spiele', ['Anna', 'Ben']);
  await pick('Keine');
  await expect(host.locator('.how')).toContainText('Ohne Computer.');
  await shot(anna, 'phone-bots-spiele'); await shot(host, 'bots-spiele');
  await anna.getByRole('button', { name: 'Spiele starten' }).click();
  for (const p of [anna, ben]) await p.getByRole('button', { name: /Volleyball/ }).click({ timeout: 30_000 });
  await expect(host.locator('.howto')).toContainText('2 Computer helfen aus', { timeout: 60_000 });
  await shot(host, 'bots-spiele-how');
});

test('Kutter über Land: computers in the crew, and one makes room', async ({ browser }) => {
  const { host, anna, pick } = await lobby(browser, 'Kutter über Land');
  await expect(host.locator('.how')).toContainText('Ohne Computer.', { timeout: 30_000 });
  await pick('7');
  await shot(anna, 'phone-bots-kutter');
  await anna.getByRole('button', { name: 'Leinen los!' }).click();
  await expect(host.locator('.arena .name')).toHaveCount(8);
  await join(browser, 'Ben');
  await expect(host.locator('.arena .name', { hasText: 'Ben' })).toHaveCount(1);
  await expect(host.locator('.arena .name')).toHaveCount(8);
  // Nobody touches a phone; the computers set off.
  await expect.poll(() => host.locator('.boat').evaluate((e) => parseFloat(e.style.left)), { timeout: 120_000 }).toBeGreaterThan(4);
  await shot(host, 'bots-kutter');
});
