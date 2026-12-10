import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { concertZip, pageCounts } from './helpers';

test('add a set, fix a split, download the parts', async ({ page }) => {
  const { dir, zipPath } = await concertZip();

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Your files never leave this browser.')).toBeVisible();
  await page.getByTestId('file-input').setInputFiles(zipPath);

  await expect(page).toHaveURL(/\/review\?id=[A-Za-z0-9_-]{12}$/, { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Concert' })).toBeVisible();

  // The unlabelled page was attached to Solo Cornet: three parts.
  const groups = page.getByTestId('part-group');
  await expect(groups).toHaveCount(3, { timeout: 180_000 });
  await expect(page.getByTestId('part-name').nth(1)).toHaveValue('Solo Cornet');
  const download = page.getByRole('button', { name: 'Download zip' });
  await expect(download).toBeEnabled();

  // Cut after the third page: the fourth becomes a part of its own, without a name.
  await page.getByTestId('cut-after-page-2').click();
  await expect(groups).toHaveCount(4);
  await expect(page.getByTestId('part-name').nth(2)).toHaveValue('Unbekannt 1');
  await expect(download).toBeDisabled();

  await page.getByTestId('part-name').nth(2).fill('1st Horn');
  await page.getByTestId('part-name').nth(2).press('Enter');
  await expect(download).toBeEnabled();

  // The edit was kept in this browser, not just shown.
  await page.reload();
  await expect(page.getByTestId('part-name').nth(2)).toHaveValue('1st Horn');

  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toBe('Concert.zip');
  const saved = join(dir, 'out.zip');
  await file.saveAs(saved);

  expect(await pageCounts(saved)).toEqual({
    'Concert/Test Piece/Test Piece - Partitur.pdf': 2,
    'Concert/Test Piece/Test Piece - Soprano Cornet.pdf': 1,
    'Concert/Test Piece/Test Piece - Solo Cornet.pdf': 2,
    'Concert/Test Piece/Test Piece - 1st Horn.pdf': 1,
    'Concert/Test Piece/Test Piece - Timpani.pdf': 1,
  });

  // The work is listed on the start page, and can be deleted there.
  await page.goto('/');
  const recent = page.getByTestId('recent-jobs');
  await expect(recent.getByText('Concert')).toBeVisible();
  page.once('dialog', (dialog) => void dialog.accept());
  await recent.getByRole('button', { name: 'Delete Concert' }).click();
  await expect(recent).toHaveCount(0);
});

test('says so when the files are not a zip or PDF', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.locator('p[role=alert]')).toContainText(/zip file, or one or more PDFs/i);
  await expect(page).toHaveURL(/\/$/);
});

test('says so when the work is not in this browser', async ({ page }) => {
  await page.goto('/review?id=aaaaaaaaaaaa');
  await expect(page.getByText(/not in this browser/i)).toBeVisible();
});
