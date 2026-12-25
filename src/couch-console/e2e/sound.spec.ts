import { expect, test, type Page } from '@playwright/test';
import { join, openHost, shot } from './helpers.ts';

test.afterEach(async ({ browser }) => {
  for (const c of browser.contexts()) await c.close();
});

// Browsers allow sound only after a real click. To Chromium everything Playwright does counts
// as one, so the lock is rebuilt here.
const locked = (page: Page) => page.addInitScript(() => {
  let clicked = false;
  addEventListener('pointerdown', (e) => (clicked ||= e.isTrusted), true);
  window.AudioContext = class extends AudioContext {
    constructor() {
      super();
      if (!clicked) void this.suspend();
    }
    override resume() {
      return clicked ? super.resume() : Promise.reject(new Error('locked'));
    }
  };
});

test('the big screen asks for a click, then has sound that can be switched off', async ({ browser }) => {
  const host = await openHost(browser, locked);
  const anna = await join(browser, 'Anna', true);
  await anna.getByRole('button', { name: 'Wabbel-Wrestling' }).click();
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  // Started from the phone: the browser does not let the page make a sound yet.
  await expect(host.locator('.unheard')).toBeVisible();
  await expect(host.locator('.mute')).toBeHidden();
  await shot(host, 'sound-locked');
  await host.mouse.click(400, 300);
  await expect(host.locator('.unheard')).toBeHidden();
  await expect(host.locator('.mute')).toHaveText('Ton aus');
  await host.keyboard.press('m');
  await expect(host.locator('.mute')).toHaveText('Ton an');
  await shot(host, 'sound-muted');
  await host.locator('.mute').click();
  await expect(host.locator('.mute')).toHaveText('Ton aus');

  // A fight with sound does not trip over anything; openHost fails on errors.
  await anna.getByRole('button', { name: 'Kampf starten' }).click();
  await expect(host.locator('.stage > .count')).toHaveText('Los!', { timeout: 60_000 });
  await anna.getByRole('button', { name: 'Schlag' }).dispatchEvent('pointerdown');
  await anna.getByRole('button', { name: 'Menü' }).click();
  await anna.getByRole('button', { name: 'Spiel für alle beenden' }).click();
  await expect(host.locator('.home')).toBeVisible();

  // The click from before still counts.
  await anna.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(host.locator('.mute')).toHaveText('Ton aus');
  await expect(host.locator('.unheard')).toBeHidden();
});
