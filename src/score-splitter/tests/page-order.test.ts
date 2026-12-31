import { describe, expect, it } from 'vitest';
import { moveBeside, moveByStep, pageOrder } from '@/lib/page-order';
import type { SourceFile } from '@/lib/types';

const file = (parts: number[][], over: Partial<SourceFile> = {}): SourceFile => ({
  id: 'f',
  originalName: 'f.pdf',
  pageCount: parts.flat().length,
  class: 'combined',
  parts: parts.map((pages, i) => ({ id: 'abc'[i], name: 'ABC'[i], pages, confidence: 'high', flags: [] })),
  discarded: [],
  status: 'done',
  ...over,
});
const to = (page: number, toPartId: string, before: number | null) => ({ op: 'movePage', fileId: 'f', page, toPartId, before });

it('lists pages as shown', () => {
  expect(pageOrder(file([[2, 0], [1]]))).toEqual([2, 0, 1]);
  expect(pageOrder(file([], { class: 'score', pageCount: 2 }))).toEqual([0, 1]);
});

describe('moveBeside', () => {
  const f = file([[0, 1, 2], [3, 4]]);
  it('names the place on either side of a page', () => {
    expect(moveBeside(f, 0, 3, 'before')).toEqual(to(0, 'b', 3));
    expect(moveBeside(f, 0, 3, 'after')).toEqual(to(0, 'b', 4));
    expect(moveBeside(f, 0, 2, 'after')).toEqual(to(0, 'a', null));
  });
  it('is null when nothing would change', () => {
    expect(moveBeside(f, 1, 1, 'before')).toBeNull();
    expect(moveBeside(f, 1, 0, 'after')).toBeNull();
    expect(moveBeside(f, 1, 2, 'before')).toBeNull();
  });
  it('still moves the last page of a part to the start of the next', () => {
    expect(moveBeside(f, 2, 3, 'before')).toEqual(to(2, 'b', 3));
  });
});

describe('moveByStep', () => {
  const f = file([[0, 1, 2], [3, 4]]);
  it('moves within a part', () => {
    expect(moveByStep(f, 1, -1)).toEqual(to(1, 'a', 0));
    expect(moveByStep(f, 0, 1)).toEqual(to(0, 'a', 2));
    expect(moveByStep(f, 1, 1)).toEqual(to(1, 'a', null));
  });
  it('crosses into the neighbouring part', () => {
    expect(moveByStep(f, 2, 1)).toEqual(to(2, 'b', 3));
    expect(moveByStep(f, 3, -1)).toEqual(to(3, 'a', null));
  });
  it('stops at the ends, and has nothing to do in a score', () => {
    expect(moveByStep(f, 0, -1)).toBeNull();
    expect(moveByStep(f, 4, 1)).toBeNull();
    expect(moveByStep(file([], { class: 'score' }), 0, 1)).toBeNull();
  });
});
