import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { join, openHost } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

/** Lets a page believe, from `update()` on, that the server came back with another build. */
async function updatable(page: Page) {
  let build = '';
  let socket: WebSocketRoute | null = null;
  let loads = 0;
  page.on('load', () => loads++);
  await page.routeWebSocket('**/ws', (ws) => {
    socket = ws;
    const server = ws.connectToServer();
    server.onMessage((text) => {
      const m = JSON.parse(String(text));
      ws.send(m.t === 'build' && build ? JSON.stringify({ t: 'build', id: build }) : text);
    });
  });
  return {
    loads: () => loads,
    update: async (id: string) => {
      build = id;
      await socket!.close();
    },
    drop: () => socket!.close(),
  };
}

test('the big screen gets a new version, once, and not during a game', async ({ browser }) => {
  let up!: Awaited<ReturnType<typeof updatable>>;
  const host = await openHost(browser, async (p) => { up = await updatable(p); });
  await join(browser, 'Ada');
  await expect(host.locator('.place .name')).toHaveText('Ada');
  await up.drop();
  await expect(host.locator('#app')).toHaveClass(/offline/);
  await expect(host.locator('#app')).not.toHaveClass(/offline/);
  expect(up.loads()).toBe(1); // The same version again changes nothing.

  await up.update('new-1');
  await expect.poll(up.loads).toBe(2);
  await expect(host.locator('.place .name')).toHaveText('Ada');
  await host.waitForTimeout(1500);
  expect(up.loads()).toBe(2); // Still another build, but no endless loop.

  await host.locator('[data-game=kart]').click();
  await expect(host.locator('.stage')).toBeVisible();
  await up.update('new-2');
  await host.waitForTimeout(2500);
  expect(up.loads()).toBe(2);
  await expect(host.locator('.stage')).toBeVisible();
  await host.mouse.move(300, 300); // The button only shows while the mouse moves.
  await host.locator('.leave').click();
  await host.locator('dialog .go').click();
  await expect.poll(up.loads).toBe(3);
  await expect(host.locator('.home')).toBeVisible();
  await expect(host.locator('.place .name')).toHaveText('Ada');
});

test('a phone gets a new version at once and keeps its seat', async ({ browser }) => {
  await openHost(browser);
  const phone = await join(browser, 'Ben');
  const up = await updatable(phone);
  await phone.reload(); // The route only sees new connections.
  await expect(phone.locator('.top')).toContainText('Ben');
  const before = up.loads();
  await up.update('new-1');
  await expect.poll(up.loads).toBe(before + 1);
  await expect(phone.locator('.top')).toContainText('Ben');
});
