import { expect, test } from '@playwright/test';
import { concertZip } from './helpers';

test('processes and downloads without anything leaving the origin', async ({ page, baseURL }) => {
  const requests: { method: string; url: string }[] = [];
  page.on('request', (request) => requests.push({ method: request.method(), url: request.url() }));
  // Workers make their own requests; record those too.
  page.context().on('request', (request) => requests.push({ method: request.method(), url: request.url() }));
  const cspErrors: string[] = [];
  page.on('console', (message) => {
    if (/Content.Security.Policy/i.test(message.text())) cspErrors.push(message.text());
  });

  const { zipPath } = await concertZip();
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(zipPath);
  await expect(page.getByTestId('part-group')).toHaveCount(3, { timeout: 180_000 });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download zip' }).click(),
  ]);
  await file.path();

  const network = requests.filter((r) => !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
  expect(network.length).toBeGreaterThan(0);
  expect(network.filter((r) => !r.url.startsWith(baseURL!))).toEqual([]);
  expect(network.filter((r) => r.method !== 'GET' && r.method !== 'HEAD')).toEqual([]);
  expect(cspErrors).toEqual([]);
});

test('the server refuses anything but GET and HEAD', async ({ request }) => {
  expect((await request.post('/', { data: 'x' })).status()).toBe(405);
  expect((await request.put('/x', { data: 'x' })).status()).toBe(405);
  expect((await request.delete('/')).status()).toBe(405);
  expect((await request.head('/')).status()).toBe(200);
});

test('security headers are present', async ({ request }) => {
  const res = await request.get('/');
  const headers = res.headers();
  expect(headers['content-security-policy']).toContain("connect-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
});
