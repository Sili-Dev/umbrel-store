import { expect, test, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

const at = async (p: Page) => ((await p.locator('.ff-map').getAttribute('data-me')) ?? '').split(' ').map(Number) as [number, number];
/** Holds the stick towards each place in turn, as read from the own map. */
async function walk(p: Page, way: [number, number][], until: string) {
  const b = (await p.locator('.stick').boundingBox())!;
  const [cx, cy] = [b.x + b.width / 2, b.y + b.height / 2];
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  for (const [x, z] of way) {
    const last = way.at(-1)![0] === x && way.at(-1)![1] === z;
    await expect.poll(async () => {
      if (last && (await p.locator('.do b').textContent()) === until) return 0;
      const [mx, mz] = await at(p);
      const d = Math.hypot(x - mx, z - mz);
      await p.mouse.move(cx + ((x - mx) / d) * 50, cy + ((z - mz) / d) * 50);
      return d;
    }, { timeout: 180_000, intervals: [60] }).toBeLessThan(last ? 0.5 : 0.9);
  }
  await p.mouse.up();
  await expect(p.locator('.do')).toHaveText(until);
}
async function hold(p: Page, done: () => Promise<unknown>) {
  await p.locator('.do').dispatchEvent('pointerdown', { pointerId: 7 });
  await done();
  await p.locator('.do').dispatchEvent('pointerup', { pointerId: 7 }).catch(() => {});
}
/** From anywhere to the far left of the back hall and the other way round, past statue and benches. */
const home = async (p: Page): Promise<[number, number][]> => {
  const [x, z] = await at(p);
  return z > 0 ? [[x, 3.2], [-14.4, 3.2], [-14.4, -2.2]] : [[x, -2.2]];
};

test('three phones play Falscher Fuffziger, and a thief steals an original', async ({ browser }) => {
  test.setTimeout(600_000);
  const host = await openHost(browser);
  const all = [await join(browser, 'Anna', true), await join(browser, 'Ben'), await join(browser, 'Cleo')];
  const [anna] = all as [Page];
  await anna.getByRole('button', { name: 'Falscher Fuffziger' }).click();
  await shot(host, 'fuff-home');
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.panel.lobby')).toContainText('Anna startet.');
  await host.waitForTimeout(1500);
  await shot(host, 'fuff-lobby'); await shot(all[1]!, 'fuff-phone-lobby');
  await anna.getByRole('button', { name: 'Museum öffnen' }).click();
  await expect(host.locator('.ff-brief')).toBeVisible();
  for (const p of all) await expect(p.locator('h1')).toHaveText(/^Du (bist ein Dieb|hältst Wache)$/);
  const roles = await Promise.all(all.map((p) => p.locator('h1').textContent()));
  expect(roles.filter((r) => r === 'Du hältst Wache')).toHaveLength(1);
  const guard = all[roles.indexOf('Du hältst Wache')]!;
  // Upright if there is a choice, for the pictures.
  const thief = all.findLast((p) => p !== guard)!;
  await shot(host, 'fuff-brief'); await shot(thief, 'fuff-phone-thief-brief'); await shot(guard, 'fuff-phone-guard-brief');
  await expect(thief.locator('.ff-map')).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => (await at(thief)).length).toBe(2);
  await shot(host, 'fuff-play'); await shot(thief, 'fuff-phone-thief'); await shot(guard, 'fuff-phone-guard');
  // Nothing on the guard's phone says who is who.
  await expect(guard.locator('.ff-map')).toHaveCount(0);

  await walk(thief, [...(await home(thief)), [-9.3, -2.2], [-9.3, -7.7]], 'Foto machen');
  await hold(thief, () => expect(thief.locator('.hint')).toContainText('abmalen'));
  await walk(thief, [[-11.5, -4.4], [-14.4, -5]], 'Aufs WC');
  await thief.locator('.do').click();
  await expect(thief.locator('.ff-easel')).toBeVisible();
  const board = thief.locator('.ff-board canvas');
  const b = (await board.boundingBox())!;
  for (let k = 0; k < 4; k++) {
    await thief.locator('.ff-inks button').nth([3, 5, 8, 0][k]!).click();
    await thief.mouse.move(b.x + b.width * 0.2, b.y + b.height * (0.2 + k * 0.2));
    await thief.mouse.down();
    await thief.mouse.move(b.x + b.width * 0.8, b.y + b.height * (0.25 + k * 0.18), { steps: 8 });
    await thief.mouse.up();
    if (k === 1) await thief.getByRole('button', { name: 'Grund füllen' }).click();
  }
  await shot(thief, 'fuff-phone-easel');
  // The sheet is still there after a reload of the phone.
  await thief.reload();
  await expect(thief.getByRole('button', { name: 'Fertig' })).toBeEnabled();
  await thief.getByRole('button', { name: 'Fertig' }).click();
  await expect(thief.locator('.ff-map')).toBeVisible();
  await walk(thief, [[-11.5, -4.4], [-9.3, -7.7]], 'Tauschen');
  await hold(thief, () => expect(thief.locator('.hint')).toContainText('zum Ausgang'));
  await shot(host, 'fuff-swapped');
  await walk(thief, [[-11.5, -4.4], [-14.4, -2.2], [-14.4, 3.2], [-11, 7.9]], 'Original rausbringen');
  await thief.locator('.do').click();
  await expect(host.locator('.ff-loot .on')).toHaveCount(1);
  await shot(host, 'fuff-out');

  // Without thieves the round is over.
  for (const p of all) if (p !== guard) {
    await p.getByRole('button', { name: 'Menü' }).click();
    await p.getByRole('button', { name: /Platz|verlassen|Aussteigen/i }).first().click();
  }
  await expect(host.locator('.ff-gallery li')).toHaveCount(1, { timeout: 60_000 });
  // Large enough to laugh at from the sofa.
  const [card, screen] = await Promise.all([host.locator('.ff-gallery canvas').first().boundingBox(), host.evaluate(() => innerWidth)]);
  expect(card!.width).toBeGreaterThan(screen * 0.2);
  await host.waitForTimeout(1500);
  await shot(host, 'fuff-gallery');
  await guard.getByRole('button', { name: 'Zu den Auszeichnungen' }).click();
  await expect(host.locator('.ff-results li')).toHaveCount(1);
  await shot(host, 'fuff-results');
  await guard.getByRole('button', { name: 'Zurück zum Menü' }).click();
  await expect(host.locator('.home')).toBeVisible();
});
