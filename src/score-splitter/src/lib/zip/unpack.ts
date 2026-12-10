import { Unzip, UnzipInflate, type UnzipFile } from 'fflate';
import { pieceNameFromFileName } from '@/lib/classify';
import { MAX_UNPACKED_BYTES } from '@/lib/limits';
import { decodeCp437 } from './cp437';

export class UploadTooLargeError extends Error {
  constructor() {
    super('This upload is too large to process in the browser.');
    this.name = 'UploadTooLargeError';
  }
}

export type UnpackedFile = { originalName: string; data: Uint8Array };
export type UnpackedPiece = { name: string; files: UnpackedFile[] };
export type Unpacked = { pieces: UnpackedPiece[]; ignored: string[]; rootName: string };

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * Zip entry names are UTF-8 when flagged. Unflagged names are CP437 by the
 * standard, but many tools write UTF-8 without setting the flag, so valid
 * UTF-8 is taken as such.
 */
export function decodeEntryName(raw: Uint8Array, utf8Flag: boolean): string {
  if (!utf8Flag) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(raw);
    } catch {
      return decodeCp437(raw);
    }
  }
  return new TextDecoder('utf-8').decode(raw);
}

/** True if the entry would land outside the folder it is unpacked into. */
function escapes(path: string): boolean {
  return path.startsWith('/') || /^[A-Za-z]:/.test(path) || path.split('/').includes('..');
}

function hidden(path: string): boolean {
  return path.split('/').some((segment) => segment === '__MACOSX' || segment.startsWith('.'));
}

function stripExtension(name: string): string {
  return name.slice(name.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
}

/**
 * The zip is handed to the inflater in slices of this size, so no single
 * step can inflate more than about a thousand times this, whatever the
 * entry sizes claim.
 */
const SLICE = 16 * 1024;

function concat(chunks: Uint8Array[], length: number): Uint8Array {
  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/** Reads every entry of a zip, inflating only the PDFs, and counts the bytes that actually come out. */
/** True if the zip ends with its directory record, as every complete zip does (a comment may follow it). */
function complete(zip: Uint8Array): boolean {
  const earliest = Math.max(0, zip.length - 22 - 0xffff);
  for (let at = zip.length - 22; at >= earliest; at--) {
    if (zip[at] === 0x50 && zip[at + 1] === 0x4b && zip[at + 2] === 0x05 && zip[at + 3] === 0x06) return true;
  }
  return false;
}

function readZip(zip: Uint8Array, maxBytes: number): { pdfs: { path: string; data: Uint8Array }[]; ignored: string[] } {
  const signature = zip.length >= 4 && zip[0] === 0x50 && zip[1] === 0x4b;
  if (!signature || !complete(zip)) throw new Error('This file is not a complete zip.');

  const pdfs: { path: string; data: Uint8Array }[] = [];
  const ignored: string[] = [];
  let total = 0;
  let failure: Error | null = null;

  const unzip = new Unzip((file: UnzipFile) => {
    if (failure) return;
    const path = file.name.replace(/\\/g, '/');
    if (path.endsWith('/')) return;
    if (escapes(path)) return void ignored.push(path);
    if (hidden(path)) return;
    if (!/\.pdf$/i.test(path)) return void ignored.push(path);

    const chunks: Uint8Array[] = [];
    let size = 0;
    file.ondata = (err, chunk, final) => {
      if (failure) return;
      if (err) {
        failure = err;
        return;
      }
      size += chunk.length;
      total += chunk.length;
      if (total > maxBytes) {
        failure = new UploadTooLargeError();
        file.terminate();
        return;
      }
      chunks.push(chunk);
      if (final) pdfs.push({ path, data: concat(chunks, size) });
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  // Unflagged names arrive as raw bytes; flagged ones are decoded as UTF-8 by fflate.
  unzip.filenameDecoder = (raw) => decodeEntryName(raw, false);

  for (let at = 0; at < zip.length && !failure; at += SLICE) {
    unzip.push(zip.subarray(at, at + SLICE), at + SLICE >= zip.length);
  }
  if (failure) throw failure;
  return { pdfs, ignored };
}

/**
 * Reads the PDFs of an uploaded zip and groups them into pieces, one per
 * folder that directly holds PDFs. Names from the zip are only ever used as labels.
 */
export async function unpackZip(
  zip: Uint8Array,
  uploadName: string,
  maxBytes: number = MAX_UNPACKED_BYTES,
): Promise<Unpacked> {
  const { pdfs, ignored } = readZip(zip, maxBytes);
  const folders = new Map<string, UnpackedFile[]>();
  const topLevel = new Set<string>();
  for (const { path, data } of pdfs) {
    const cut = path.lastIndexOf('/');
    const folder = cut === -1 ? '' : path.slice(0, cut);
    const files = folders.get(folder) ?? [];
    files.push({ originalName: path.slice(cut + 1), data });
    folders.set(folder, files);
    topLevel.add(cut === -1 ? '' : path.split('/')[0]);
  }

  const uploadStem = stripExtension(uploadName);
  const pieces = [...folders.entries()]
    .sort(([a], [b]) => byName.compare(a, b))
    .map(([folder, files]) => ({
      name: folder === '' ? uploadStem : folder.slice(folder.lastIndexOf('/') + 1),
      files: files.sort((a, b) => byName.compare(a.originalName, b.originalName)),
    }));

  const [only] = topLevel;
  const rootName = topLevel.size === 1 && only !== '' && pieces.some((p) => p.name !== only) ? only : uploadStem;
  return { pieces, ignored, rootName };
}

/** PDFs uploaded without a zip form one piece, named after the first file. */
export function piecesFromLoosePdfs(files: UnpackedFile[]): UnpackedPiece[] {
  if (files.length === 0) return [];
  const sorted = [...files].sort((a, b) => byName.compare(a.originalName, b.originalName));
  return [{ name: pieceNameFromFileName(sorted[0].originalName), files: sorted }];
}
