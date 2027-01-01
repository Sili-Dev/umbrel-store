import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

const clip = readFileSync(new URL('./fixtures/clip.webm', import.meta.url));
/** Photos in different formats, each with its own colour. */
async function photos(browser: Browser, n: number, hue: number) {
  const page = await (await browser.newContext()).newPage();
  const out = [];
  for (let i = 0; i < n; i++) {
    await page.setViewportSize(i % 2 ? { width: 900, height: 600 } : { width: 600, height: 900 });
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;font:120px sans-serif;background:linear-gradient(hsl(${hue + i * 20} 80% 70%),hsl(${hue + i * 30} 60% 30%))">${i + 1}`);
    out.push({ name: `p${i}.png`, mimeType: 'image/png', buffer: await page.screenshot() });
  }
  await page.close();
  return out;
}
const field = (p: Page) => p.locator('input[type=file]');

async function begin(browser: Browser) {
  const host = await openHost(browser);
  const all = [await join(browser, 'Anna'), await join(browser, 'Ben'), await join(browser, 'Cleo')];
  await all[0]!.getByRole('button', { name: 'Foto-Roulette' }).click();
  await shot(host, 'foto-home');
  await all[0]!.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(all[2]!.locator('h1')).toHaveText('Such deine Bilder aus');
  return { host, all };
}

test('three phones play Foto-Roulette with photos and a video, through reloads', async ({ browser }) => {
  test.setTimeout(240_000);
  const files: string[] = [];
  const { host, all } = await begin(browser);
  const [anna, ben, cleo] = all as [Page, Page, Page];
  host.on('request', (r) => r.url().includes('/media/') && files.push(r.url()));
  await anna.getByRole('button', { name: '10 Runden' }).click();

  await field(anna).setInputFiles([...(await photos(browser, 4, 0)), { name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('this is no video') }]);
  await expect(anna.locator('.fr-tile.bad')).toContainText('Der große Bildschirm kann das nicht zeigen');
  await expect(anna.getByRole('button', { name: 'Fertig mit 4' })).toBeEnabled();
  await shot(anna, 'foto-pick');
  await anna.locator('.fr-tile.bad .fr-x').click();
  await expect(anna.locator('.fr-tile:not(.fr-add)')).toHaveCount(4);
  files.length = 0; // without the broken one, which is deleted now

  await field(ben).setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: clip });
  await expect(ben.getByRole('button', { name: 'Noch mindestens 2' })).toBeDisabled();
  // What is already there survives a reload of the phone and of the big screen.
  await ben.reload();
  await host.reload();
  await expect(ben.locator('[data-state=ok]')).toHaveCount(1);
  await field(ben).setInputFiles([1, 2].map((i) => ({ name: `clip${i}.webm`, mimeType: 'video/webm', buffer: clip })));
  await field(cleo).setInputFiles(await photos(browser, 4, 200));
  await expect(host.locator('.fr-people small')).toHaveText(['4 Bilder', '3 Bilder', '4 Bilder']);
  for (const p of [anna, ben]) await p.getByRole('button', { name: /^Fertig mit/ }).click();
  await expect(host.locator('.fr-people .done')).toHaveCount(2);
  await shot(host, 'foto-host-pick');
  await expect(anna.getByRole('button', { name: 'Ohne Cleo starten' })).toBeVisible();
  await shot(anna, 'foto-ready');
  await cleo.getByRole('button', { name: /^Fertig mit/ }).click();

  let videos = 0;
  for (let n = 1; n <= 10; n++) {
    if (n === 4) await host.emulateMedia({ reducedMotion: 'reduce' }); // a short spin, to save time
    await expect(host.locator('.foto header p')).toHaveText(`Runde ${n} von 10`);
    if (n === 1) {
      await host.waitForTimeout(1500);
      await shot(host, 'foto-spin');
    }
    await expect(host.locator('.fr-round.guess')).toBeVisible({ timeout: 20_000 });
    const video = host.locator('.fr-print video');
    if (await video.count()) {
      videos++;
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
    }
    if (n === 2) {
      await host.reload();
      await expect(host.locator('.fr-print')).toBeVisible();
      await expect(host.locator('.foto h1')).toHaveText('Von wem ist das?');
    }
    if (n === 1) await shot(cleo, 'foto-guess');
    for (const p of [anna, ben]) await p.locator('.fr-names button').first().click();
    await expect(host.locator('.fr-people .done')).toHaveCount(2);
    if (n < 3) await shot(host, `foto-guess-${n}`);
    await cleo.locator('.fr-names button').nth(1).click();
    await expect(host.locator('.foto h1')).toHaveText('So habt ihr getippt …');
    if (n === 1) await shot(host, 'foto-tips');
    await expect(host.locator('.foto h1')).toHaveText(/^Das ist von (Anna|Ben|Cleo)!$/);
    await host.waitForTimeout(n < 4 ? 500 : 0);
    if (n < 4) await shot(host, `foto-reveal-${n}`);
    if (n === 1) await shot(anna, 'foto-phone-reveal');
    await anna.getByRole('button', { name: n < 10 ? 'Nächstes Bild' : 'Zur Siegerehrung' }).click();
  }
  // Eleven pictures, ten rounds: at most one of the three videos is missing.
  expect(videos).toBeGreaterThan(1);

  await expect(host.locator('.fr-podium')).toBeVisible();
  await shot(host, 'foto-end'); await shot(anna, 'foto-phone-end');
  expect(files.length).toBeGreaterThan(10);
  // The pictures stay for another game, also through a reload, until everybody goes back to the menu.
  await host.reload();
  await expect(host.locator('.fr-podium')).toBeVisible();
  const status = async (url: string) => (await host.request.get(url, { headers: { range: 'bytes=0-0' } })).status();
  for (const url of new Set(files)) expect(await status(url)).toBe(206);
  await anna.getByRole('button', { name: 'Nochmal mit diesen Bildern' }).click();
  await expect(host.locator('.fr-people small')).toHaveText(['4 Bilder', '3 Bilder', '4 Bilder']);
  await expect(ben.locator('[data-state=ok]')).toHaveCount(3);
  await expect(ben.locator('[data-state=ok] img')).toHaveCount(1); // one was sent before the reload, two are the same clip and share it
  await field(ben).setInputFiles({ name: 'more.webm', mimeType: 'video/webm', buffer: clip });
  await expect(ben.locator('[data-state=ok]')).toHaveCount(4);
  await shot(ben, 'foto-again');
  for (const p of all) await p.getByRole('button', { name: /^Fertig mit/ }).click();
  await expect(host.locator('.foto header p')).toHaveText('Runde 1 von 10');
  await expect(host.locator('.fr-round.guess')).toBeVisible({ timeout: 20_000 });
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: /beenden/i }).click();
  await expect(host.locator('.home')).toBeVisible();
  for (const url of new Set(files)) await expect.poll(() => status(url)).toBe(404);
});

test('stopping Foto-Roulette deletes the pictures, and the next game starts empty', async ({ browser }) => {
  const { host, all } = await begin(browser);
  const [anna] = all as [Page];
  const sent = anna.waitForResponse((r) => r.url().endsWith('/media'));
  await field(anna).setInputFiles(await photos(browser, 1, 90));
  const url = `/media/${await (await sent).text()}`;
  await expect(anna.locator('[data-state=ok]')).toHaveCount(1);
  expect((await host.request.get(url)).status()).toBe(200);
  await host.keyboard.press('Escape');
  await host.locator('dialog').getByRole('button', { name: 'Beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();
  await expect.poll(async () => (await host.request.get(url)).status()).toBe(404);
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(anna.locator('h1')).toHaveText('Such deine Bilder aus');
  await expect(anna.locator('.fr-tile:not(.fr-add)')).toHaveCount(0);
  await field(anna).setInputFiles(await photos(browser, 1, 90));
  await expect(anna.locator('[data-state=ok]')).toHaveCount(1);
});
