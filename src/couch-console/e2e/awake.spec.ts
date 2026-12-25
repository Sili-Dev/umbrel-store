import { expect, test, type Page } from '@playwright/test';
import { openHost } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

/** Browsers keep the screen on while a video from a stream plays. */
const awake = (p: Page) => p.evaluate(() => {
  const v = document.querySelector('video');
  return !!v && !v.paused && v.readyState >= 2 && v.videoWidth > 0 && v.srcObject instanceof MediaStream;
});

test('the big screen stays awake without a click, until another one takes over', async ({ browser }) => {
  const first = await openHost(browser);
  await expect.poll(() => awake(first)).toBe(true);
  const time = () => first.evaluate(() => document.querySelector('video')!.currentTime);
  const before = await time();
  await expect.poll(time).toBeGreaterThan(before);

  // A browser may pause it, for example while the tab is in the background.
  await first.evaluate(() => { document.querySelector('video')!.pause(); document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => awake(first)).toBe(true);

  const second = await (await browser.newContext()).newPage();
  await second.goto('/');
  await expect(second.locator('.notice')).toBeVisible();
  expect(await awake(second)).toBe(false);
  await second.locator('.notice button').first().click();
  await expect.poll(() => awake(second)).toBe(true);
  await expect.poll(() => awake(first)).toBe(false);
});
