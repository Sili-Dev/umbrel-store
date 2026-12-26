import { expect, test, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

async function open(anna: Page) {
  await anna.getByRole('button', { name: 'Helden unter Strom' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
}
const press = (p: Page, name: string) => p.getByRole('button', { name }).first().dispatchEvent('pointerdown');

test('two phones choose heroes and fight each other', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);

  // Nobody shares a hero. By chance Ben might have the one that Anna wants.
  await ben.locator('.crew button:enabled:not([aria-label="Gammageddon"])').first().click();
  await expect(ben.getByRole('heading', { name: 'Gammageddon', exact: true })).toHaveCount(0);
  // Ben's choice redraws Anna's page; a tap in that very moment gets lost.
  await expect(async () => {
    await anna.getByRole('button', { name: 'Gammageddon' }).click();
    await expect(anna.getByRole('heading', { name: 'Gammageddon', exact: true })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(ben.getByRole('button', { name: 'Gammageddon' })).toBeDisabled();
  await ben.getByRole('button', { name: 'Webstrike' }).click();
  await expect(host.locator('.arena .name')).toHaveText([/Anna.*Gammageddon/, /Ben.*Webstrike/]);
  // Only the leader chooses the mode.
  await expect(ben.getByRole('button', { name: 'Gegen Magna Carta' })).toHaveCount(0);
  await expect(host.locator('.how')).toContainText('2 Computer machen mit');
  await shot(host, 'heroes-lobby'); await shot(anna, 'phone-heroes-lobby'); await shot(ben, 'phone-heroes-lobby-portrait');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();

  await expect(host.locator('.card')).toHaveCount(4);
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 60_000 });
  // Whatever is near, he lifts it; the same button throws it, and then has to recharge.
  // A blow in between makes him drop it: then once more.
  await expect(async () => {
    const power = anna.locator('.power');
    if ((await power.textContent()) !== 'Werfen') {
      await power.dispatchEvent('pointerdown');
      await power.dispatchEvent('pointerup');
      await expect(power).toHaveText('Werfen', { timeout: 6_000 });
    }
    await power.dispatchEvent('pointerdown');
    await power.dispatchEvent('pointerup');
    await expect(power).toHaveClass(/wait/, { timeout: 6_000 });
  }).toPass({ timeout: 90_000 });
  await shot(host, 'heroes-fight'); await shot(anna, 'phone-heroes'); await shot(ben, 'phone-heroes-portrait');

  // Holding a button charges it, letting go strikes.
  await expect(async () => {
    const hit = ben.locator('.punch');
    await hit.dispatchEvent('pointerdown');
    try {
      await expect(ben.getByText('Voll aufgeladen: loslassen!')).toBeVisible({ timeout: 6_000 });
      await shot(host, 'heroes-charge'); await shot(ben, 'phone-heroes-charge');
    } finally {
      await hit.dispatchEvent('pointerup');
    }
    await expect(hit).not.toHaveClass(/loading/, { timeout: 5_000 });
  }).toPass({ timeout: 60_000 });

  // The stick moves Ben's hero.
  const at = () => host.locator('.arena .name', { hasText: 'Ben' }).evaluate((e) => (e as HTMLElement).style.transform);
  const before = await at();
  const b = (await ben.locator('.stick').boundingBox())!;
  await ben.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await ben.mouse.down();
  await ben.mouse.move(b.x + b.width / 2 - 50, b.y + b.height / 2, { steps: 3 });
  await expect.poll(at).not.toBe(before);
  await ben.mouse.up();

  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});

test('one volunteers as Magna Carta, and a phone that leaves is taken over', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await anna.getByRole('button', { name: 'Gegen Magna Carta' }).click();
  await expect(host.locator('.where')).toContainText('Den Bösewicht spielt der Computer');
  await anna.getByRole('button', { name: 'Jemand von uns' }).click();
  await ben.getByRole('button', { name: 'Ich will der Bösewicht sein' }).click();
  await expect(host.locator('.where')).toContainText('Bösewicht wird: Ben');
  await shot(anna, 'phone-heroes-boss-lobby');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();

  await expect(host.locator('.bossbar')).toContainText('Magna Carta (Ben)');
  await expect(host.locator('.card')).toHaveCount(4);
  await expect(ben.getByRole('button', { name: 'Arie' })).toBeVisible();
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 60_000 });
  // She has more buttons than the heroes, each with its own recharge.
  await expect(anna.getByRole('button', { name: 'Beben' })).toHaveCount(0);
  await expect(ben.locator('.extra').first()).not.toHaveClass(/wait/, { timeout: 60_000 });
  await press(ben, 'Beben');
  await expect(ben.locator('.extra').first()).toHaveClass(/wait/, { timeout: 30_000 });
  await shot(ben, 'phone-magna'); await shot(host, 'heroes-boss');
  await ben.context().close();
  await expect(host.locator('.bossbar span')).toHaveText(/^Magna Carta · Akt/, { timeout: 30_000 });
});

test('the leader chooses the harbour, and one of them plays its captain', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await expect(ben.getByRole('button', { name: 'Sturmhafen' })).toHaveCount(0);
  await anna.getByRole('button', { name: 'Sturmhafen' }).click();
  await expect(host.locator('.where')).toContainText('Ort: Sturmhafen');
  await shot(host, 'heroes-harbour-lobby');
  await anna.getByRole('button', { name: 'Gegen Käpt’n Kraken' }).click();
  await anna.getByRole('button', { name: 'Jemand von uns' }).click();
  await ben.getByRole('button', { name: 'Ich will der Bösewicht sein' }).click();
  await shot(anna, 'phone-heroes-places');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();

  await expect(host.locator('.bossbar')).toContainText('Käpt’n Kraken (Ben)', { timeout: 20_000 });
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 60_000 });
  const arms = ben.locator('.extra', { hasText: 'Fangarme' });
  await expect(arms).not.toHaveClass(/wait/, { timeout: 60_000 });
  await expect(async () => {
    await press(ben, 'Fangarme');
    await expect(arms).toHaveClass(/wait/, { timeout: 4_000 });
  }).toPass({ timeout: 40_000 });
  await shot(ben, 'phone-kraken'); await shot(host, 'heroes-kraken');
});

test('at the fair the one who plays Don Jackpot stops his wheel', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await open(anna);
  await anna.getByRole('button', { name: 'Geister-Rummel' }).click();
  await expect(host.locator('.where')).toContainText('Ort: Geister-Rummel');
  await shot(host, 'heroes-fair-lobby');
  await anna.getByRole('button', { name: 'Gegen Don Jackpot' }).click();
  await anna.getByRole('button', { name: 'Jemand von uns' }).click();
  await ben.getByRole('button', { name: 'Ich will der Bösewicht sein' }).click();
  await shot(anna, 'phone-heroes-fair');
  await anna.getByRole('button', { name: 'Kampf starten' }).click();

  await expect(host.locator('.bossbar')).toContainText('Don Jackpot (Ben)', { timeout: 20_000 });
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 60_000 });
  const wheel = ben.locator('.extra').first();
  await expect(wheel).toHaveText('Glücksrad');
  await expect(async () => {
    await expect(wheel).not.toHaveClass(/wait/, { timeout: 15_000 });
    await press(ben, 'Glücksrad');
    // The same button now says what it does next.
    await expect(wheel).toHaveText('Stopp!', { timeout: 3_000 });
  }).toPass({ timeout: 60_000 });
  await shot(ben, 'phone-jackpot'); await shot(host, 'heroes-jackpot');
  await expect(wheel).toHaveText('Glücksrad', { timeout: 20_000 });
  // It waits once the wheel has run out, and that takes long where there are only two pictures a second.
  await expect(wheel).toHaveClass(/wait/, { timeout: 30_000 });
});

test('after other games every button is still as big as the others', async ({ browser }) => {
  test.setTimeout(180_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna');
  // The styles of a game stay on the phone when it is over.
  for (const game of ['Wabbel-Spiele', 'Kutter über Land', 'Seifenkisten-Cup']) {
    await anna.getByRole('button', { name: game }).click();
    await anna.getByRole('button', { name: 'Los geht’s' }).click();
    // The menu can only end a game that has started.
    await expect(anna.getByRole('button', { name: 'Los geht’s' })).toHaveCount(0, { timeout: 30_000 });
    await anna.getByRole('button', { name: 'Menü' }).click();
    await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
    await expect(host.locator('.home')).toBeVisible();
  }
  await open(anna);
  await anna.getByRole('button', { name: 'Kampf starten' }).click();
  await expect(anna.locator('.keys .power')).toBeVisible({ timeout: 30_000 });
  await shot(anna, 'phone-heroes-after-others');
  const size = async (b: string) => (await anna.locator(`.keys .${b}`).boundingBox())!;
  const punch = await size('punch');
  for (const b of ['power', 'jump', 'ult']) {
    const box = await size(b);
    expect(Math.abs(box.width - punch.width), b).toBeLessThan(4);
    expect(Math.abs(box.height - punch.height), b).toBeLessThan(4);
  }
});
