import { expect, it } from 'vitest';
import { decodeCp437 } from '@/lib/zip/cp437';
import { decodeEntryName, piecesFromLoosePdfs, unpackZip, UploadTooLargeError } from '@/lib/zip/unpack';
import { makeRawZip, type RawEntry } from '../helpers/rawZip';

const MB = 1024 * 1024;
const zip = (entries: RawEntry[]) => new Uint8Array(makeRawZip(entries));
const text = (data: Uint8Array) => new TextDecoder().decode(data);
/** 'O Du Fröhliche' as a DOS-era tool writes it: ö is 0x94 in code page 437. */
const cp437Name = (before: string, after: string) =>
  Buffer.concat([Buffer.from(before, 'latin1'), Buffer.from([0x94]), Buffer.from(after, 'latin1')]);

it('decodes code page 437', () => {
  expect(decodeCp437(new Uint8Array([0x81, 0x84, 0x94, 0x8e, 0x99, 0x9a, 0xe1, 0x41]))).toBe('üäöÄÖÜßA');
});

it('decodes UTF-8, mis-flagged UTF-8 and CP437 names', () => {
  expect(decodeEntryName(Buffer.from('O Du Fröhliche', 'utf8'), true)).toBe('O Du Fröhliche');
  expect(decodeEntryName(Buffer.from('O Du Fröhliche', 'utf8'), false)).toBe('O Du Fröhliche');
  expect(decodeEntryName(cp437Name('O Du Fr', 'hliche'), false)).toBe('O Du Fröhliche');
  expect(decodeEntryName(Buffer.from('plain.pdf'), false)).toBe('plain.pdf');
});

it('makes one piece per folder that directly holds PDFs', async () => {
  const r = await unpackZip(
    zip([
      { name: 'Concert/' },
      { name: 'Concert/Starlight/c.pdf', data: 'C' },
      { name: 'Concert/Alladale/b.pdf', data: 'B' },
      { name: 'Concert/Alladale/a.pdf', data: 'A' },
      { name: 'Concert/readme.txt', data: 'hi' },
    ]),
    'My Upload.zip',
    10 * MB,
  );
  expect(r.pieces.map((p) => [p.name, p.files.map((f) => f.originalName)])).toEqual([
    ['Alladale', ['a.pdf', 'b.pdf']],
    ['Starlight', ['c.pdf']],
  ]);
  expect(r.ignored).toEqual(['Concert/readme.txt']);
  expect(r.rootName).toBe('Concert');
  expect(text(r.pieces[0].files[0].data)).toBe('A');
});

it('inflates deflated entries', async () => {
  const r = await unpackZip(zip([{ name: 'A/a.pdf', data: 'x'.repeat(5000), deflate: true }]), 'k.zip', MB);
  expect(text(r.pieces[0].files[0].data)).toBe('x'.repeat(5000));
});

it('uses the upload name for PDFs at the root of the zip', async () => {
  const r = await unpackZip(zip([{ name: 'parts.pdf', data: 'x' }, { name: 'score.pdf', data: 'y' }]), 'Alladale.zip');
  expect(r.pieces.map((p) => [p.name, p.files.length])).toEqual([['Alladale', 2]]);
  expect(r.rootName).toBe('Alladale');
});

it('uses the upload name as root when the zip has several top-level folders', async () => {
  const r = await unpackZip(zip([{ name: 'A/a.pdf', data: 'x' }, { name: 'B/b.pdf', data: 'y' }]), 'Advent 2026.zip');
  expect(r.rootName).toBe('Advent 2026');
  expect(r.pieces.map((p) => p.name)).toEqual(['A', 'B']);
});

it('keeps umlauts in piece names from a legacy-encoded zip', async () => {
  const name = Buffer.concat([Buffer.from('K/'), cp437Name('O Du Fr', 'hliche/Partitur.pdf')]);
  const r = await unpackZip(zip([{ name, data: 'x' }]), 'k.zip');
  expect(r.pieces[0].name).toBe('O Du Fröhliche');
});

it('accepts backslash separators', async () => {
  const r = await unpackZip(zip([{ name: 'K\\Alladale\\a.pdf', data: 'x' }]), 'k.zip');
  expect(r.pieces.map((p) => p.name)).toEqual(['Alladale']);
});

it('leaves out entries whose path tries to escape the folder', async () => {
  const r = await unpackZip(
    zip([
      { name: '../evil.pdf', data: 'x' },
      { name: '/abs.pdf', data: 'x' },
      { name: 'C:/win.pdf', data: 'x' },
      { name: 'ok/../../evil2.pdf', data: 'x' },
      { name: 'ok/a.pdf', data: 'x' },
    ]),
    'k.zip',
  );
  expect(r.ignored.sort()).toEqual(['../evil.pdf', '/abs.pdf', 'C:/win.pdf', 'ok/../../evil2.pdf']);
  expect(r.pieces.map((p) => [p.name, p.files.length])).toEqual([['ok', 1]]);
});

it('silently skips __MACOSX and dotfiles', async () => {
  const r = await unpackZip(
    zip([
      { name: '__MACOSX/A/._a.pdf', data: 'x' },
      { name: 'A/.DS_Store', data: 'x' },
      { name: 'A/._a.pdf', data: 'x' },
      { name: 'A/a.pdf', data: 'x' },
    ]),
    'k.zip',
  );
  expect(r.ignored).toEqual([]);
  expect(r.pieces[0].files).toHaveLength(1);
});

it('treats the .PDF extension case-insensitively', async () => {
  expect((await unpackZip(zip([{ name: 'A/SCAN.PDF', data: 'x' }]), 'k.zip')).pieces[0].files).toHaveLength(1);
});

it('throws UploadTooLargeError once extracted bytes pass the limit', async () => {
  const z = zip([
    { name: 'A/a.pdf', data: Buffer.alloc(600) },
    { name: 'A/b.pdf', data: Buffer.alloc(600) },
  ]);
  await expect(unpackZip(z, 'k.zip', 1000)).rejects.toBeInstanceOf(UploadTooLargeError);
});

it('refuses a zip whose entries inflate past maxBytes even when the declared sizes are small', async () => {
  const z = zip([{ name: 'A/a.pdf', data: Buffer.alloc(5000), deflate: true, declaredSize: 10 }]);
  await expect(unpackZip(z, 'k.zip', 1000)).rejects.toThrow(UploadTooLargeError);
});

it('says the upload is too large for the browser', () => {
  expect(new UploadTooLargeError().message).toBe('This upload is too large to process in the browser.');
});

it('rejects a file that is not a zip', async () => {
  await expect(unpackZip(new TextEncoder().encode('definitely not a zip'), 'k.zip', MB)).rejects.toThrow();
});

it('rejects a zip that is cut off before its first entry ends', async () => {
  await expect(unpackZip(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]), 'k.zip', MB)).rejects.toThrow();
});

it('returns no pieces for a zip without PDFs', async () => {
  const r = await unpackZip(zip([{ name: 'notes.txt', data: 'x' }]), 'k.zip', MB);
  expect(r.pieces).toEqual([]);
  expect(r.ignored).toEqual(['notes.txt']);
});

it('names loose PDFs after the first file', () => {
  const data = new Uint8Array();
  const pieces = piecesFromLoosePdfs([
    { originalName: 'Alladale - Einzelstimmen.pdf', data },
    { originalName: 'Alladale - Partitur.pdf', data },
  ]);
  expect(pieces).toHaveLength(1);
  expect(pieces[0].name).toBe('Alladale');
  expect(pieces[0].files).toHaveLength(2);
  expect(piecesFromLoosePdfs([{ originalName: 'scan0001.pdf', data }])[0].name).toBe('scan0001');
});
