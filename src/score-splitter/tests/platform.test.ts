import { describe, expect, it, vi } from 'vitest';
import { getPlatform } from '@/lib/platform';

describe('platform', () => {
  it('throws before a platform is set', async () => {
    vi.resetModules();
    const fresh = await import('@/lib/platform');
    expect(() => fresh.getPlatform()).toThrow(/Platform not set/);
  });

  it('returns the platform registered for the tests', () => {
    expect(getPlatform().createCanvas(10, 10).width).toBe(10);
  });
});
