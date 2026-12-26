import { expect, test, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

async function open(anna: Page) {
  await anna.getByRole('button', { name: 'Wabbel-Spiele' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
}
const at = (host: Page, name: string) => host.locator('.arena .name', { hasText: name }).evaluate((e) => (e as HTMLElement).style.transform);

test('two phones choose animals, vote and play volleyball', async ({ browser }) => {
  test.setTimeout(240_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  const ben = await join(browser, 'Ben');
  await shot(host, 'home');
  await open(anna);

  await ben.getByRole('button', { name: 'Flitze-Fiete' }).click({ timeout: 30_000 });
  await expect(ben.locator('.me')).toContainText('Fuchsfinte', { timeout: 30_000 });
  // Only the leader has the options.
  await expect(ben.getByRole('button', { name: 'Gnadenlos' })).toHaveCount(0);
  await anna.getByRole('button', { name: 'Gnadenlos' }).click();
  await anna.getByRole('group', { name: 'Pannen' }).getByRole('button', { name: 'Aus' }).click();
  await anna.getByRole('button', { name: 'Alle zusammen' }).click();
  await expect(host.locator('.where')).toContainText('Alle zusammen gegen die Computer');
  await expect(host.locator('.where')).toContainText('Computer: gnadenlos · Pannen: aus');
  await shot(host, 'spiele-lobby'); await shot(anna, 'phone-spiele-lobby'); await shot(ben, 'phone-spiele-lobby-portrait');
  await anna.getByRole('button', { name: 'Spiele starten' }).click();

  // What is not ready yet cannot be chosen.
  await expect(ben.getByRole('button', { name: /Boxen/ })).toBeDisabled();
  await anna.getByRole('button', { name: /Volleyball/ }).click();
  await expect(host.locator('.ballot').first().locator('.pawn')).toHaveCount(1);
  await expect(anna.getByRole('button', { name: /Volleyball/ })).toHaveAttribute('aria-pressed', 'true');
  await shot(host, 'spiele-vote'); await shot(ben, 'phone-spiele-vote'); await shot(anna, 'phone-spiele-vote-wide');
  await ben.getByRole('button', { name: /Volleyball/ }).click();

  await expect(host.locator('.won')).toHaveText('Volleyball!', { timeout: 30_000 });
  await shot(host, 'spiele-draw');
  // Two seconds of the game, which take much longer where few pictures are drawn per second.
  await expect(host.locator('.squad').first()).toContainText('Anna, Ben', { timeout: 30_000 });
  await expect(ben.getByRole('heading', { name: 'Team Rot' })).toBeVisible();
  await shot(host, 'spiele-how'); await shot(ben, 'phone-spiele-how');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();

  await expect(host.locator('.points b')).toHaveText(['0', '0'], { timeout: 30_000 });
  await expect(ben.getByRole('button', { name: 'Sprung' })).toBeVisible();
  // The stick moves Ben's animal.
  const before = await at(host, 'Ben');
  const b = (await ben.locator('.stick').boundingBox())!;
  await ben.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await ben.mouse.down();
  await ben.mouse.move(b.x + b.width / 2 - 50, b.y + b.height / 2, { steps: 3 });
  await expect.poll(() => at(host, 'Ben')).not.toBe(before);
  await ben.mouse.up();
  // Sooner or later the ball is Anna's.
  await expect(anna.locator('.hit')).toHaveClass(/glow/, { timeout: 90_000 });
  await shot(anna, 'phone-spiele'); await shot(ben, 'phone-spiele-portrait'); await shot(host, 'spiele-match');
  await expect(host.locator('.board')).toContainText('Punkt für', { timeout: 90_000 });

  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
});

test('after a reload the evening goes on, up to the ceremony', async ({ browser }) => {
  test.setTimeout(420_000);
  const host = await openHost(browser);
  const anna = await join(browser, 'Anna', true);
  await open(anna);
  await expect(host.locator('.lobby h1')).toHaveText('Wabbel-Spiele', { timeout: 30_000 });
  // Two of three rounds are over.
  await host.evaluate(() => sessionStorage.setItem('cc-game', JSON.stringify({ id: 'spiele', state: { table: { round: 2, rows: [] }, opts: { rounds: 3, level: 2, mishaps: false, together: true }, last: 0, wins: 1 } })));
  // Few pixels: the computer without a graphics card has to play a whole match.
  await host.setViewportSize({ width: 480, height: 270 });
  await host.reload();
  await expect(host.locator('.results')).toContainText('Noch eine Runde!');
  await expect(anna.getByText('Willkommen!')).toBeVisible();
  await anna.getByRole('button', { name: 'Weiter' }).click();
  await expect(host.locator('.vote h1')).toHaveText('Runde 3 von 3');
  await anna.getByRole('button', { name: /Volleyball/ }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click({ timeout: 40_000 });
  // Nobody touches the phone; two merciless computers win soon.
  await expect(host.locator('.after h1')).toContainText('gewinnt', { timeout: 300_000 });
  await host.setViewportSize({ width: 1280, height: 720 });
  await expect(anna.getByText('Du bekommst')).toBeVisible();
  await shot(host, 'spiele-after'); await shot(anna, 'phone-spiele-after');
  await expect(host.locator('.results h1')).toHaveText('1 von 3 Runden gewonnen!', { timeout: 30_000 });
  await shot(host, 'spiele-final'); await shot(anna, 'phone-spiele-final');
  await anna.getByRole('button', { name: 'Noch einmal' }).click();
  await expect(host.locator('.lobby h1')).toHaveText('Wabbel-Spiele', { timeout: 30_000 });
});
