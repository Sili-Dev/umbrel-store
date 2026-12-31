import { unzipSync } from 'fflate';
import { degrees, PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildExportZip, ExportSourceError, exportProblems, planExport, safeName } from '@/lib/export';
import { copyPagesFrom, extractPages, loadForSplitting } from '@/lib/pdf/split';
import type { FileClass, Job, Part, SourceFile } from '@/lib/types';
import { makeScanPdf } from './helpers/makeScan';

let fivePages: Uint8Array;
let onePage: Uint8Array;
/** Files the export reads that are not the two above, by file id. */
const extra = new Map<string, Uint8Array>();

beforeAll(async () => {
  fivePages = await makeScanPdf(['A', 'B', 'C', 'D', 'E'].map((left) => ({ left })));
  onePage = await makeScanPdf([{ left: 'Score' }]);
}, 60_000);

/** Combined files hold the five-page scan, every other file the one-page score. */
const readFile = async (fileId: string) => extra.get(fileId) ?? (fileId.startsWith('combined') ? fivePages : onePage);

const part = (name: string, pages: number[]): Part => ({ id: name + pages[0], name, pages, confidence: 'high', flags: [] });

function file(cls: FileClass, parts: Part[], over: Partial<SourceFile> = {}): SourceFile {
  const pageCount = parts.reduce((n, p) => n + p.pages.length, 0) || 1;
  return {
    id: `${cls}-${parts[0]?.name ?? 'x'}`,
    originalName: `${cls}.pdf`,
    pageCount,
    class: cls,
    parts,
    discarded: [],
    status: 'done',
    ...over,
  };
}

function job(files: SourceFile[], pieceName = 'Alladale'): Job {
  return {
    id: 'job',
    name: 'Winterkonzert',
    createdAt: new Date(0).toISOString(),
    status: 'ready',
    pieces: [{ id: 'p1', name: pieceName, files }],
    ignored: [],
  };
}

const paths = (j: Job) => planExport(j).map((e) => e.zipPath);

async function exportOf(j: Job): Promise<Map<string, Uint8Array>> {
  const zip = await buildExportZip(j, readFile);
  expect(zip.type).toBe('application/zip');
  return new Map(Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer()))));
}

describe('planExport', () => {
  it('plans the score first, then one file per part', () => {
    const j = job([
      file('combined', [part('Soprano Cornet', [0]), part('Solo Cornet', [1, 2])]),
      file('score', []),
    ]);
    expect(paths(j)).toEqual([
      'Winterkonzert/Alladale/Alladale - Partitur.pdf',
      'Winterkonzert/Alladale/Alladale - Soprano Cornet.pdf',
      'Winterkonzert/Alladale/Alladale - Solo Cornet.pdf',
    ]);
  });

  it('exports a single-part file whole under its part name', () => {
    const j = job([file('single', [part('Solo Cornet', [0])])]);
    expect(planExport(j)).toEqual([
      { zipPath: 'Winterkonzert/Alladale/Alladale - Solo Cornet.pdf', fileId: 'single-Solo Cornet', pages: 'all' },
    ]);
  });

  it('exports a reordered single-part file in its new order, without left out pages', () => {
    expect(planExport(job([file('single', [part('A', [2, 0, 1])])]))[0].pages).toEqual([2, 0, 1]);
    expect(planExport(job([file('single', [part('A', [2, 0, 1])], { discarded: [0] })]))[0].pages).toEqual([2, 1]);
  });

  it('appends (2) to a duplicate name', () => {
    const j = job([file('combined', [part('Solo Cornet', [0]), part('2nd Cornet', [1]), part('Solo Cornet', [2])])]);
    expect(paths(j)).toEqual([
      'Winterkonzert/Alladale/Alladale - Solo Cornet.pdf',
      'Winterkonzert/Alladale/Alladale - 2nd Cornet.pdf',
      'Winterkonzert/Alladale/Alladale - Solo Cornet (2).pdf',
    ]);
  });

  it('never plans two files with the same path, even when a part is already called "(2)"', () => {
    const j = job([
      file('combined', [part('Solo Cornet', [0]), part('Solo Cornet', [1]), part('Solo Cornet (2)', [2])]),
    ]);
    const all = paths(j);
    expect(new Set(all.map((p) => p.toLowerCase())).size).toBe(3);
    expect(all[1]).toBe('Winterkonzert/Alladale/Alladale - Solo Cornet (2).pdf');
    expect(all[2]).toBe('Winterkonzert/Alladale/Alladale - Solo Cornet (2) (2).pdf');
  });

  it('treats names differing only in case as duplicates, for Windows and macOS', () => {
    const j = job([file('combined', [part('Solo Cornet', [0]), part('solo cornet', [1])])]);
    expect(paths(j)[1]).toBe('Winterkonzert/Alladale/Alladale - solo cornet (2).pdf');
  });

  it('numbers a second score', () => {
    const j = job([file('score', [], { id: 'a' }), file('score', [], { id: 'b' })]);
    expect(paths(j)).toEqual([
      'Winterkonzert/Alladale/Alladale - Partitur.pdf',
      'Winterkonzert/Alladale/Alladale - Partitur (2).pdf',
    ]);
  });

  it('gives two pieces with the same name separate folders', () => {
    const j = job([file('score', [])]);
    j.pieces.push({ id: 'p2', name: 'Alladale', files: [file('score', [])] });
    expect(paths(j)).toEqual([
      'Winterkonzert/Alladale/Alladale - Partitur.pdf',
      'Winterkonzert/Alladale (2)/Alladale - Partitur.pdf',
    ]);
  });

  it('leaves out discarded pages, and a part whose pages are all discarded', () => {
    const j = job([
      file('combined', [part('Solo Cornet', [0, 1]), part('2nd Cornet', [2])], { discarded: [1, 2] }),
    ]);
    expect(planExport(j)).toEqual([
      { zipPath: 'Winterkonzert/Alladale/Alladale - Solo Cornet.pdf', fileId: 'combined-Solo Cornet', pages: [0] },
    ]);
  });

  it('skips files that failed', () => {
    const j = job([file('combined', [], { status: 'error', error: 'broken' }), file('score', [])]);
    expect(paths(j)).toEqual(['Winterkonzert/Alladale/Alladale - Partitur.pdf']);
  });

  it('sanitises piece and part names in paths', () => {
    const j = job([file('combined', [part('Horn 1/2', [0])])], 'Victory: The "Dance"?');
    expect(paths(j)).toEqual(['Winterkonzert/Victory- The -Dance/Victory- The -Dance - Horn 1-2.pdf']);
  });
});

describe('safeName', () => {
  it('replaces characters that are illegal in file names', () => {
    expect(safeName('Horn 1/2: "solo"?')).toBe('Horn 1-2- -solo');
    expect(safeName('a\\b*c<d>e|f')).toBe('a-b-c-d-e-f');
  });
  it('trims trailing dots and spaces, which Windows drops', () => {
    expect(safeName('Victory. ')).toBe('Victory');
  });
  it('never returns an empty name', () => {
    expect(safeName('???')).toBe('Unnamed');
    expect(safeName('  ')).toBe('Unnamed');
  });
  it('keeps umlauts', () => {
    expect(safeName('O Du Fröhliche')).toBe('O Du Fröhliche');
  });
});

describe('exportProblems', () => {
  it('blocks while a part is named Unbekannt', () => {
    const j = job([file('combined', [part('Solo Cornet', [0]), part('Unbekannt 1', [1])])]);
    expect(exportProblems(j).blocking).toEqual(['Alladale: Unbekannt 1']);
  });
  it('does not block on an unknown part whose pages are all discarded', () => {
    const j = job([file('combined', [part('Solo Cornet', [0]), part('Unbekannt 1', [1])], { discarded: [1] })]);
    expect(exportProblems(j).blocking).toEqual([]);
  });
  it('blocks while a file is still being read', () => {
    const j = job([file('combined', [], { status: 'processing' })]);
    expect(exportProblems(j).blocking).toHaveLength(1);
  });
  it('blocks when there is nothing to export', () => {
    expect(exportProblems(job([])).blocking).toHaveLength(1);
  });
  it('warns about duplicates and failed files without blocking', () => {
    const j = job([
      file('combined', [part('Solo Cornet', [0]), part('Solo Cornet', [1])]),
      file('score', [], { status: 'error', error: 'broken', originalName: 'bad.pdf' }),
    ]);
    const p = exportProblems(j);
    expect(p.blocking).toEqual([]);
    expect(p.warnings).toHaveLength(2);
  });
});

describe('buildExportZip', () => {
  it('omits discarded pages and loses nothing else', async () => {
    const j = job([
      file('combined', [part('A', [0]), part('B', [1, 2]), part('C', [3, 4])], { discarded: [4], pageCount: 5 }),
      file('score', []),
    ]);
    const files = await exportOf(j);
    const counts: Record<string, number> = {};
    for (const [name, data] of files) counts[name] = (await PDFDocument.load(data)).getPageCount();
    expect(counts).toEqual({
      'Winterkonzert/Alladale/Alladale - Partitur.pdf': 1,
      'Winterkonzert/Alladale/Alladale - A.pdf': 1,
      'Winterkonzert/Alladale/Alladale - B.pdf': 2,
      'Winterkonzert/Alladale/Alladale - C.pdf': 1,
    });
  }, 60_000);

  it('keeps a whole file byte for byte', async () => {
    const files = await exportOf(job([file('single', [part('Solo Cornet', [0])])]));
    expect(files.get('Winterkonzert/Alladale/Alladale - Solo Cornet.pdf')).toEqual(onePage);
  });

  it('refuses when a file to be split cannot be opened, and names it', async () => {
    extra.set('broken', new TextEncoder().encode('not a pdf at all'));
    const j = job([
      file('combined', [part('A', [0]), part('B', [1])], { id: 'broken', originalName: 'Broken set.pdf' }),
      file('score', []),
    ]);
    const failure = await buildExportZip(j, readFile).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ExportSourceError);
    expect((failure as Error).message).toContain('Broken set.pdf');
  });

  it('copies pages without re-encoding the scan', async () => {
    const source = Buffer.from(fivePages);
    const start = source.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
    const jpegHead = source.subarray(start, start + 4000);

    const out = Buffer.from(await extractPages(fivePages, [0]));
    expect(out.includes(jpegHead)).toBe(true);
    expect(out.length).toBeLessThan(source.length / 2);
  }, 60_000);

  it('keeps the requested page order and count', async () => {
    const doc = await PDFDocument.load(await extractPages(fivePages, [1, 2, 3]));
    expect(doc.getPageCount()).toBe(3);
  });

  it('turns copied pages by the given rotations, adding to any they had', async () => {
    const source = await loadForSplitting(fivePages);
    source.getPage(2).setRotation(degrees(90));
    const doc = await PDFDocument.load(await copyPagesFrom(source, [1, 2, 3], [0, 270, 270, 0, 90]));
    expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([270, 0, 0]);
  });

  it('rejects a page that does not exist', async () => {
    await expect(extractPages(fivePages, [7])).rejects.toThrow();
  });
});

describe('planExport with turned pages', () => {
  it('hands the rotations to each part of the file', () => {
    const rotations = [180, 180, 0, 0, 0] as const;
    const j = job([file('combined', [part('A', [0, 1]), part('B', [2, 3, 4])], { rotations: [...rotations] })]);
    expect(planExport(j).map((e) => [e.pages, e.rotations])).toEqual([
      [[0, 1], rotations],
      [[2, 3, 4], rotations],
    ]);
  });
  it('splits rather than copies a whole file that has pages to turn', () => {
    const j = job([file('single', [part('A', [0])], { rotations: [90] })]);
    expect(planExport(j).map((e) => e.pages)).toEqual([[0]]);
  });
});
