import { devices, expect, test } from '@playwright/test';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

test('two fingers do not zoom the phone, even where user-scalable is ignored', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const phone = await ctx.newPage();
  // Like Safari, which does not care about user-scalable=no.
  await phone.route('**/join', async (r) => {
    const html = await (await r.fetch()).text();
    await r.fulfill({ contentType: 'text/html', body: html.replace(/, maximum-scale=1, user-scalable=no/, '') });
  });
  await phone.goto('/join');
  // A page that was swapped gets no connection from Chromium; the page itself is enough here.
  await expect(phone.locator('body')).toHaveCSS('touch-action', 'pan-x pan-y');
  const cdp = await ctx.newCDPSession(phone);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', d = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: 400 - d, y: 200, id: 0 }, { x: 400 + d, y: 200, id: 1 }] : [] });
  const pinch = async () => {
    await touch('touchStart', 40);
    for (let d = 50; d <= 200; d += 10) {
      await touch('touchMove', d);
      await phone.waitForTimeout(16);
    }
    await touch('touchEnd');
    await phone.waitForTimeout(300);
    return phone.evaluate(() => visualViewport!.scale);
  };
  expect(await pinch()).toBe(1);
  // Safari's own pinch events are refused too.
  expect(await phone.evaluate(() => document.body.dispatchEvent(new Event('gesturestart', { bubbles: true, cancelable: true })))).toBe(false);
  // Without the rule the same fingers do zoom, so the check above means something.
  await phone.evaluate(() => { document.body.style.touchAction = 'auto'; });
  await phone.waitForTimeout(100);
  expect(await pinch()).toBeGreaterThan(1);
});
