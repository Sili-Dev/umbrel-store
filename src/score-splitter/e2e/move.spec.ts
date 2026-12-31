import { expect, test, type Page } from '@playwright/test';
import { concertZip } from './helpers';

// Parts found: Soprano Cornet [1], Solo Cornet [2, 3, 4], Timpani [5].
async function openConcert(page: Page) {
  const { zipPath } = await concertZip();
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(zipPath);
  await expect(page.getByTestId('part-group')).toHaveCount(3, { timeout: 180_000 });
}

const pagesOf = (page: Page) =>
  page
    .getByTestId('part-group')
    .evaluateAll((groups) =>
      groups.map((g) => [...g.querySelectorAll<HTMLElement>('[data-drag-page]')].map((el) => Number(el.dataset.dragPage) + 1)),
    );

const thumb = (page: Page, n: number) => page.getByTestId('part-group').getByRole('button', { name: `Open page ${n}`, exact: true });

/** A point on a page thumbnail, `at` of its width from the left. */
async function pointOn(page: Page, n: number, at: number) {
  await thumb(page, n).scrollIntoViewIfNeeded();
  const box = (await thumb(page, n).boundingBox())!;
  return { x: box.x + box.width * at, y: box.y + box.height / 2 };
}

test('drag pages within and between parts, and with the buttons', async ({ page }) => {
  await openConcert(page);
  const dialog = page.getByRole('dialog');

  async function drag(from: number, to: number, at: number) {
    const a = await pointOn(page, from, 0.5);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    const b = await pointOn(page, to, at);
    await page.mouse.move(b.x, b.y, { steps: 8 });
  }

  await drag(4, 2, 0.2);
  await expect(page.getByTestId('drop-line')).toBeVisible();
  await page.mouse.up();
  await expect.poll(() => pagesOf(page)).toEqual([[1], [4, 2, 3], [5]]);
  await expect(dialog).toHaveCount(0);

  await drag(3, 5, 0.8);
  await page.mouse.up();
  await expect.poll(() => pagesOf(page)).toEqual([[1], [4, 2], [5, 3]]);

  // Escape gives up; letting go afterwards neither moves nor opens anything.
  await drag(4, 5, 0.8);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('drop-line')).toHaveCount(0);
  await page.mouse.up();
  await expect(dialog).toHaveCount(0);
  expect(await pagesOf(page)).toEqual([[1], [4, 2], [5, 3]]);

  // The order was saved.
  await page.reload();
  await expect.poll(() => pagesOf(page)).toEqual([[1], [4, 2], [5, 3]]);

  // A plain click still opens the page; stepping follows the new order.
  await thumb(page, 4).click();
  await expect(dialog).toContainText('Page 4 of 5');
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toContainText('Page 2 of 5');
  await dialog.getByRole('button', { name: 'Move later' }).click();
  await expect(dialog).toContainText('Timpani');
  await expect.poll(() => pagesOf(page)).toEqual([[1], [4], [2, 5, 3]]);
  await dialog.getByRole('button', { name: 'Move earlier' }).click();
  await expect.poll(() => pagesOf(page)).toEqual([[1], [4, 2], [5, 3]]);
});

test.describe('by touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 800, height: 700 } });

  test('a hold picks a page up, a swipe scrolls', async ({ page }) => {
    await openConcert(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    const slide = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      for (let i = 1; i <= 8; i++) {
        await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      }
    };

    const swipe = await pointOn(page, 4, 0.5);
    const before = await page.evaluate(() => window.scrollY);
    const target = { x: swipe.x, y: swipe.y + (before > 0 ? 150 : -150) };
    await touch('touchStart', swipe);
    await slide(swipe, target);
    await touch('touchEnd');
    await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(before);
    expect(await pagesOf(page)).toEqual([[1], [2, 3, 4], [5]]);
    await page.waitForTimeout(500); // let the fling settle

    const a = await pointOn(page, 4, 0.5);
    const b = await pointOn(page, 2, 0.2);
    await touch('touchStart', a);
    await expect(page.locator('[data-dragging]')).toHaveCount(1);
    await slide(a, b);
    await touch('touchEnd');
    await expect.poll(() => pagesOf(page)).toEqual([[1], [4, 2, 3], [5]]);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
