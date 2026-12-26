import { devices, expect, type Browser, type Page } from '@playwright/test';

// Machines without a graphics card draw the 3D games in software, and the games slow down with the picture.
// A quarter of the pixels keeps the tests about the game; screenshots still get the full size.
const SCREEN = process.env.SHOTS || process.env.E2E_FULL ? { width: 1280, height: 720 } : { width: 640, height: 360 };

export async function openHost(browser: Browser, prepare?: (p: Page) => Promise<unknown>) {
  const ctx = await browser.newContext({ viewport: SCREEN });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { throw e; });
  await prepare?.(page);
  await page.goto('/');
  // The server keeps seats between tests; start with an empty room.
  await expect(page.locator('.home')).toBeVisible();
  while (await page.locator('.kick').count()) {
    const n = await page.locator('.kick').count();
    await page.locator('.kick').first().dispatchEvent('click');
    await expect(page.locator('.kick')).toHaveCount(n - 1);
  }
  return page;
}

export async function join(browser: Browser, name: string, landscape = false) {
  const ctx = await browser.newContext({ ...devices[landscape ? 'Pixel 7 landscape' : 'Pixel 7'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto('/join');
  await page.getByPlaceholder('Dein Name').fill(name);
  await page.getByRole('button', { name: 'Mitspielen' }).click();
  await expect(page.locator('.top')).toContainText(name);
  return page;
}

export async function doodle(p: Page, seed = 0) {
  const b = (await p.locator('.sheet canvas').boundingBox())!;
  for (let k = 0; k < 3; k++) {
    await p.locator('.inks button').nth((seed + k * 3) % 12).click();
    await p.mouse.move(b.x + b.width * (0.2 + k * 0.2), b.y + b.height * 0.7);
    await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(b.x + b.width * (0.2 + k * 0.2 + Math.sin(i / 2) * 0.12), b.y + b.height * (0.7 - i * 0.04));
    await p.mouse.up();
  }
}
export const shot = (p: Page, name: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null);
