# Browser-only processing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move every step that touches a user's files into the browser and turn the container into a static file server that cannot receive files.

**Architecture:** Next.js is built with `output: 'export'` and served by unprivileged nginx with strict security headers. A browser-side job service replaces `/api/jobs`: it unpacks zips, keeps jobs and files in IndexedDB, runs detection in a Web Worker (pdf.js + Tesseract, all self-hosted), renders thumbnails, applies edits and builds the export zip. Pure logic (parts, detect, classify, export-plan, edit, view) is reused; Node-only code is replaced behind a small platform layer so Vitest still runs the real pipeline in Node.

**Tech Stack:** Next.js 16 (static export), React 19, pdfjs-dist, pdf-lib, tesseract.js 7, fflate, IndexedDB (`fake-indexeddb` in tests), Vitest, Playwright, nginx-unprivileged.

**Spec:** `docs/superpowers/specs/2026-12-10-browser-only-processing-design.md`

All paths below are relative to `src/score-splitter/` unless they start with `sile-store-` or `.github/`, which are relative to the store root.

## Global Constraints

- The page may only make same-origin `GET`/`HEAD` requests. No CDN: pdf.js worker/fonts/cmaps/wasm/iccs, tesseract worker/core/wasm and `eng`/`deu` traineddata are served from the app's own origin.
- No server code ships: no `src/app/api/**`, no `src/instrumentation.ts`, no route handlers, no server actions.
- Runtime image: `nginxinc/nginx-unprivileged:alpine`, listens on 3000, `GET`/`HEAD` only (anything else → 405), runs as non-root, works with a read-only root filesystem plus a tmpfs at `/tmp`.
- CSP, on every response: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' <sha256 hashes of every inline script>; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. Plus `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), usb=(), payment=()`.
- Job lifetime in the browser: `JOB_TTL_MS = 24 * 3600_000`. Unpacked-size cap: `MAX_UNPACKED_BYTES = 1024 ** 3` (1 GiB), applied to the sum of all PDFs of one job, counted from actual inflated bytes.
- OCR concurrency: `Math.min(4, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)))`.
- Pure-logic modules (`lib/parts/*`, `lib/detect/{header,group,orientation}.ts`, `lib/classify.ts`, `lib/export-plan.ts`, `lib/jobs/edit.ts`, `lib/client/optimistic.ts`) must not import Node built-ins or DOM-only globals.
- Tests never use real sheet music.
- Copy: the upload screen says exactly "Your files never leave this browser." The privacy line under it says "Work is kept in this browser for 24 hours, then deleted."
- Umbrel app version `0.2.0`.

## Review Focus

1. A damaged or password-protected PDF inside a job: that file shows its error and the rest of the job finishes (owned by Task 5).
2. The tab is closed or reloaded while pages are being read: reopening the job resumes the unfinished files instead of hanging on "Reading pages…" (Task 5).
3. IndexedDB missing (private mode) or the quota runs out mid-upload: the job still works in this tab and a notice says it will be lost on reload (Task 4 and Task 6).
4. A zip whose declared sizes lie, or that inflates past 1 GiB: refused with the "too large" message before the browser runs out of memory (Task 2).
5. The same job open in two tabs: only one tab processes it; the other shows progress from storage and does not read pages twice (Task 5).

---

### Task 1: Platform layer and byte-based PDF, OCR and split

Replace path-based, Node-only PDF/OCR/split code with byte-based code that runs on an injected platform.

**Files:**
- Create: `src/lib/platform.ts`, `src/lib/platform/browser.ts`, `tests/setup/node-platform.ts`
- Modify: `src/lib/pdf/render.ts`, `src/lib/ocr/tesseract.ts`, `src/lib/pdf/split.ts`, `src/lib/detect/index.ts`, `vitest.config.ts`
- Delete: `src/lib/pdf/thumbs.ts` (its `thumbWidth` moves to Task 5), `scripts/probe.ts`, `probe` script in `package.json`
- Test: `tests/detect/pipeline.test.ts`, `tests/detect/orientation.test.ts`, `tests/platform.test.ts`

**Interfaces:**
- Produces:
  - `type CanvasLike = { width: number; height: number; getContext(type: '2d'): CanvasRenderingContext2D-compatible; }`
  - `type Platform = { pdfjs(): Promise<PdfJsModule>; pdfAssets: { standardFontDataUrl: string; cMapUrl: string; wasmUrl: string; iccUrl: string }; createCanvas(w: number, h: number): CanvasLike; encode(canvas: CanvasLike, type: 'image/png' | 'image/jpeg', quality?: number): Promise<Uint8Array>; ocrOptions: { langPath: string; workerPath?: string; corePath?: string } }`
  - `setPlatform(p: Platform): void`, `getPlatform(): Platform` (throws `'Platform not set'` if unset) in `src/lib/platform.ts`
  - `browserPlatform: Platform` in `src/lib/platform/browser.ts` (OffscreenCanvas, `convertToBlob`, modern `pdfjs-dist` build, asset URLs under `/vendor/pdfjs/`, OCR under `/vendor/tesseract/` and `/tessdata/`)
  - `openPdf(data: Uint8Array, options?: { warnings?: boolean }): Promise<OpenPdf>`; `PageImage.header(rotation): Promise<Uint8Array>` (PNG); `OpenPdf.renderThumb(page, width, rotation?): Promise<Uint8Array>` (JPEG, quality 0.82)
  - `createOcr(): Promise<Ocr>` with `Ocr.lines(png: Uint8Array): Promise<OcrLine[]>`
  - `loadForSplitting(data: Uint8Array): Promise<PDFDocument>`; `copyPagesFrom` unchanged
  - `detectFile(data: Uint8Array, onPage?, concurrency = 1): Promise<PageDetection[]>`

- [ ] **Step 1: Write the failing tests**

`tests/platform.test.ts`: after `vi.resetModules()`, a fresh `import('@/lib/platform')` has no platform and `getPlatform()` throws `/Platform not set/`; the statically imported module returns the node platform registered by `tests/setup/node-platform.ts` (its `createCanvas(10, 10).width === 10`).
Update `tests/detect/pipeline.test.ts` so it passes PDF **bytes** (from `makeScanPdf`) to `detectFile` and `openPdf`; keep every existing assertion.

- [ ] **Step 2: Run** `npx vitest run tests/platform.test.ts tests/detect` — Expected: FAIL (`getPlatform` missing, `detectFile` given bytes).

- [ ] **Step 3: Implement the platform layer and switch render/ocr/split/detect to bytes**

`tests/setup/node-platform.ts` calls `setPlatform` with: `pdfjs: () => import('pdfjs-dist/legacy/build/pdf.mjs')`, asset paths resolved from `node_modules/pdfjs-dist` as today, `createCanvas` from `@napi-rs/canvas` (moves to devDependencies), `encode` via `canvas.encode('png' | 'jpeg', quality*100)`, `ocrOptions.langPath = join(process.cwd(), 'tessdata')`. Register it in `vitest.config.ts` `test.setupFiles`. `tesseract.ts` reads width/height from the PNG bytes with a `DataView` (no `Buffer`) and passes `{ ...getPlatform().ocrOptions, gzip: false, cacheMethod: 'none' }` to `createWorker`.

- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS except tests that still import deleted/renamed server code (`tests/api`, `tests/jobs/process.test.ts`, `tests/export.test.ts`, `tests/zip`), which Tasks 2–5 fix. List the failures in the commit message.

- [ ] **Step 5: Commit** — `refactor: byte-based PDF and OCR on a pluggable platform`

---

### Task 2: Unpack zips in memory

**Files:**
- Modify: `src/lib/zip/unpack.ts`, `package.json` (add `fflate`; remove `yauzl`, `iconv-lite`, `@types/yauzl`)
- Create: `src/lib/zip/cp437.ts`
- Test: `tests/zip/unpack.test.ts`

**Interfaces:**
- Produces:
  - `type UnpackedFile = { originalName: string; data: Uint8Array }`; `UnpackedPiece`, `Unpacked` as today with this file type
  - `unpackZip(zip: Uint8Array, uploadName: string, maxBytes = MAX_UNPACKED_BYTES): Promise<Unpacked>`
  - `piecesFromLoosePdfs(files: UnpackedFile[]): UnpackedPiece[]` (unchanged logic)
  - `decodeEntryName(raw: Uint8Array, utf8Flag: boolean): string`; `decodeCp437(raw: Uint8Array): string` in `cp437.ts`
  - `UploadTooLargeError` message: `'This upload is too large to process in the browser.'`
  - `MAX_UNPACKED_BYTES` exported from `src/lib/limits.ts` (create; also holds `JOB_TTL_MS`)

- [ ] **Step 1: Port the tests** to the bytes API (build zips with the existing `tests/helpers/rawZip.ts`, compare names). Keep all current cases (UTF-8 flag, unflagged CP437 `'Pi\x8Ace'`-style names decoded with the expected characters — replace the `iconv-lite` expectation with a literal string, path escapes go to `ignored`, `__MACOSX`/dot-files skipped, non-PDFs ignored, folder→piece mapping, `rootName`). Add:
  - `refuses a zip whose entries inflate past maxBytes even when the declared sizes are small` → `rejects.toThrow(UploadTooLargeError)` with `maxBytes = 1000` and a 5000-byte entry declared as 10 bytes.

- [ ] **Step 2: Run** `npx vitest run tests/zip` — Expected: FAIL.

- [ ] **Step 3: Implement** with fflate's streaming `Unzip` + `UnzipInflate`, counting inflated bytes per chunk and aborting with `UploadTooLargeError` once the running total exceeds `maxBytes`. fflate decodes names as latin1 when the UTF-8 flag is clear; turn that string back into bytes (`charCodeAt`) and pass them to `decodeEntryName`. `cp437.ts` holds the 128-entry table for bytes 0x80–0xFF.

- [ ] **Step 4: Run** `npx vitest run tests/zip` — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: unpack uploads in memory with fflate`

---

### Task 3: Jobs without file paths, export zip built in memory

**Files:**
- Modify: `src/lib/types.ts` (remove `SourceFile.storedPath`), `src/lib/export-plan.ts` (`ExportEntry.srcPath` → `fileId: string`), `src/lib/export.ts`, `src/lib/jobs/view.ts`, `src/lib/client/optimistic.ts` (drop the `storedPath` comment), `package.json` (remove `archiver`, `@types/archiver`)
- Test: `tests/export.test.ts`

**Interfaces:**
- Consumes: `loadForSplitting(data)`, `copyPagesFrom` (Task 1)
- Produces:
  - `type ReadFile = (fileId: string) => Promise<Uint8Array>`
  - `prepareExport(job: Job, readFile: ReadFile): Promise<() => Promise<Blob>>` — opens every file that has to be split first and throws `ExportSourceError` (message unchanged) before building anything
  - `buildExportZip(job: Job, readFile: ReadFile): Promise<Blob>` — stored (no compression), type `application/zip`
  - `JobView = Job & { problems: ExportProblems; expiresAt: string }`; `toJobView(job)` uses `JOB_TTL_MS`; `FileView = SourceFile`

- [ ] **Step 1: Port the tests**: build jobs with `fileId`s and a `readFile` backed by a `Map`; read the resulting Blob with fflate `unzipSync`. Keep every existing assertion (zip paths, page counts, rotations, whole-file copies byte-identical, `ExportSourceError` for a protected file, nothing produced when one source fails).

- [ ] **Step 2: Run** `npx vitest run tests/export.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** with fflate `Zip` + `ZipPassThrough` collecting chunks into a `Blob`. Whole-file entries use the original bytes unchanged.

- [ ] **Step 4: Run** `npx vitest run tests/export.test.ts tests/jobs/edit.test.ts tests/client` — Expected: PASS.

- [ ] **Step 5: Commit** — `feat: build the export zip in memory`

---

### Task 4: Browser job store (IndexedDB with in-memory fallback)

**Files:**
- Create: `src/lib/jobs/browser-store.ts`
- Delete: `src/lib/jobs/store.ts`, `src/lib/jobs/cleanup.ts`
- Modify: `package.json` (devDependency `fake-indexeddb`)
- Test: `tests/jobs/browser-store.test.ts`

**Interfaces:**
- Produces:
  - `type JobSummary = { id: string; name: string; createdAt: string; pieces: number; status: Job['status'] }`
  - `interface JobStore { readonly persistent: boolean; list(): Promise<JobSummary[]>; get(id: string): Promise<Job | null>; put(job: Job): Promise<void>; update(id: string, fn: (job: Job) => Job): Promise<Job>; putFile(jobId: string, fileId: string, data: Uint8Array): Promise<void>; getFile(fileId: string): Promise<Uint8Array>; delete(id: string): Promise<void>; sweep(now?: number): Promise<number>; }`
  - `openJobStore(): Promise<JobStore>` — IndexedDB database `score-splitter`, version 1, stores `jobs` (key `id`) and `files` (key `fileId`, index `jobId`); falls back to `memoryJobStore()` (`persistent: false`) if opening fails
  - `memoryJobStore(): JobStore`
  - `JobNotFoundError` (moved here, same message) thrown by `update` and `getFile`
  - `QuotaError` thrown by `put`/`putFile` when the browser refuses for space; message `'This browser has no room left to keep the files.'`
  - `newJob(name: string): Job` helper (12-char nanoid id, `status: 'processing'`, ISO `createdAt`)

- [ ] **Step 1: Write the tests** (run once with `fake-indexeddb/auto` and once against `memoryJobStore()` via `describe.each`):
  - `put/get/list round-trip`; `list` sorted newest first
  - `update runs one at a time`: 20 concurrent `update` calls each appending to `ignored` → final length 20
  - `delete removes the job and its files` → `getFile` rejects with `JobNotFoundError`
  - `sweep removes jobs older than JOB_TTL_MS and returns how many` (createdAt 25 h ago removed, 1 h ago kept)
  - `openJobStore falls back to memory when indexedDB is missing` → `persistent === false`
  - `putFile surfaces QuotaError` when the underlying request fails with `QuotaExceededError` (stub the IDB transaction)

- [ ] **Step 2: Run** `npx vitest run tests/jobs/browser-store.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** with plain IndexedDB (no wrapper library); per-job promise queue for `update`, as in the old `store.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: keep jobs and files in IndexedDB`

---

### Task 5: Processing in a worker and the in-browser job service

**Files:**
- Modify: `src/lib/jobs/process.ts`
- Create: `src/lib/jobs/detect.worker.ts`, `src/lib/jobs/detect-client.ts`, `src/lib/jobs/service.ts`, `src/lib/jobs/thumbs.ts`
- Test: `tests/jobs/process.test.ts`, `tests/jobs/service.test.ts`

**Interfaces:**
- Consumes: `JobStore` (Task 4), `unpackZip`/`piecesFromLoosePdfs` (Task 2), `buildExportZip` (Task 3), `openPdf`/`detectFile`/`loadForSplitting` (Task 1)
- Produces:
  - `ProcessDeps = { store: JobStore; detectFile(data: Uint8Array, onPage?: (done: number, total: number) => void, concurrency?: number): Promise<PageDetection[]>; checkSplittable?(data: Uint8Array): Promise<unknown>; concurrency: number }`
  - `processJob(jobId: string, deps: ProcessDeps): Promise<void>` — same per-file logic and error messages as today; reads bytes with `deps.store.getFile`
  - `ingestFiles(files: { name: string; data: Uint8Array }[], store: JobStore): Promise<string>` — one zip → `unpackZip`; otherwise every `.pdf` → `piecesFromLoosePdfs`; other files ignored; throws `NoPdfsError` (unchanged) when nothing is left; stores files and returns the job id
  - Worker protocol (`detect.worker.ts`): in `{ id: number; data: Uint8Array; concurrency: number }` (data transferred), out `{ id; type: 'progress'; done; total } | { id; type: 'done'; detections: PageDetection[] } | { id; type: 'error'; message: string }`. The worker calls `setPlatform(browserPlatform)` first.
  - `detectInWorker(data: Uint8Array, onPage?, concurrency?): Promise<PageDetection[]>` in `detect-client.ts` — one lazily created worker, `new Worker(new URL('./detect.worker.ts', import.meta.url), { type: 'module' })`
  - `thumbWidth(requested: number): number` (moved unchanged) and `renderThumbUrl(store: JobStore, fileId: string, page: number, width: number, rotation: Rotation): Promise<string>` in `thumbs.ts` — object URL, cached per key, one open PDF per file kept for 20 s idle, `revokeThumbs(fileIds: string[])`
  - `JobService` in `service.ts`, created by `getJobService(): Promise<JobService>` (singleton; opens the store, runs `sweep()`):
    - `persistent: boolean`
    - `create(files: File[]): Promise<string>` — rejects with `UploadTooLargeError` if the total of `File.size` > `MAX_UNPACKED_BYTES`; starts processing
    - `recent(): Promise<JobSummary[]>`
    - `load(id): Promise<JobView | null>` — if the job has unfinished files and no tab holds the processing lock, resumes processing
    - `edit(id, op: EditOp): Promise<JobView>` — throws `EditError` as the API did
    - `subscribe(id, listener: () => void): () => void` — called after every store write for that job, also for writes made by another tab (`BroadcastChannel('score-splitter')`)
    - `thumb(fileId, page, width): Promise<string>`
    - `exportZip(id): Promise<Blob>`
    - `delete(id): Promise<void>`
  - Processing lock: `navigator.locks.request('job:' + id, { ifAvailable: true }, …)`; injectable as `ServiceDeps.lock` for tests. Without `navigator.locks`, process without a lock.

- [ ] **Step 1: Port `tests/jobs/process.test.ts`** to `memoryJobStore()` and a fake `detectFile`; keep every current case (classification, single/score/combined, owner-chosen class kept, password-protected and damaged PDFs get their messages and the job still becomes `ready`, rotations kept/replaced). Drop the cleanup/resume-after-restart cases (replaced below).

- [ ] **Step 2: Write `tests/jobs/service.test.ts`** with `memoryJobStore()`, a fake detect and an injected lock:
  - `create from a zip makes one piece per folder and processes to ready`
  - `create refuses files larger than MAX_UNPACKED_BYTES in total` (pass `File`s whose `size` is faked via `Object.defineProperty`)
  - `a file whose detection throws ends in error and the rest of the job is ready` (Review Focus 1)
  - `load resumes a job left with a processing file` — put a job with one `status: 'processing'` file, call `load`, await ready (Review Focus 2)
  - `a second service does not process a job whose lock is held` — fake lock returns "not available"; `detectFile` call count stays 0 (Review Focus 5)
  - `edit applies and notifies subscribers`; `edit with a bad op rejects with EditError`
  - `exportZip returns a zip with the planned entries`
  - `delete removes the job; load then returns null`

- [ ] **Step 3: Run** `npx vitest run tests/jobs` — Expected: FAIL.
- [ ] **Step 4: Implement** `process.ts`, `service.ts`, `thumbs.ts`, the worker and its client. Throttle progress writes to 400 ms as today.
- [ ] **Step 5: Run** `npx vitest run` — Expected: PASS except `tests/api/**` and `tests/config.test.ts` (deleted in Task 6).
- [ ] **Step 6: Commit** — `feat: in-browser job service with worker-based detection`

---

### Task 6: Static app: UI on the job service, server code removed

**Files:**
- Delete: `src/app/api/**`, `src/instrumentation.ts`, `src/lib/upload.ts`, `src/lib/config.ts`, `src/app/jobs/[id]/page.tsx`, `tests/api/**`, `tests/config.test.ts`
- Create: `src/app/review/page.tsx`, `src/components/recent-jobs.tsx`, `scripts/copy-vendor.mjs`
- Modify: `src/components/upload-dropzone.tsx`, `src/components/review-screen.tsx` (`thumbSrc` → async `thumb`), `src/lib/client/use-job.ts`, `src/lib/i18n/en.ts`, `src/app/page.tsx`, `next.config.mjs`, `package.json`, `.gitignore`, `.dockerignore`
- Test: `tests/client/use-job.test.ts`, `e2e/split.spec.ts`

**Interfaces:**
- Consumes: `getJobService()` and `JobService` (Task 5)
- Produces:
  - Review URL: `/review?id=<jobId>` (read with `useSearchParams` inside `<Suspense>`)
  - `localTransport(service: JobService, id: string): Transport` in `use-job.ts`; `useJob` subscribes via `service.subscribe` instead of polling
  - `ReviewProps.thumb(fileId: string, page: number, width: number): Promise<string>`
  - `public/vendor/pdfjs/{pdf.worker.min.mjs, standard_fonts/, cmaps/, wasm/, iccs/}`, `public/vendor/tesseract/{worker.min.js, tesseract-core*.wasm*}`, `public/tessdata/{eng,deu}.traineddata` — produced by `scripts/copy-vendor.mjs`, run from `postinstall` after `fetch-tessdata.mjs`; all git-ignored

- [ ] **Step 1: Write `tests/client/use-job.test.ts`**: `localTransport` returns `{ status: 404 }` for an unknown id, `{ status: 200, job }` after `create`, and `save` of an invalid op returns `{ status: 400, error: <EditError message> }`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement the UI changes**
  - `next.config.mjs`: `output: 'export'`, `images: { unoptimized: true }`, drop `serverExternalPackages`.
  - Upload screen: reads the dropped files as bytes and calls `service.create`; states `Reading files…` instead of upload percentages; shows "Your files never leave this browser." and "Work is kept in this browser for 24 hours, then deleted."; when `service.persistent` is false, also "This browser can't keep your work: it will be lost if you close or reload this tab." On `QuotaError`/`UploadTooLargeError` show their messages.
  - `RecentJobs`: heading "Recent work on this device"; rows with name, relative time, `t.review.pieces(n)`, Open (link to `/review?id=`) and Delete; hidden when empty.
  - Review page: same states as the old job page; Download builds `service.exportZip(id)` and saves it as `<job name>.zip` via an object URL; Delete calls `service.delete` then goes to `/`; the "gone" notice for unknown ids.
  - Rename user-facing "upload" wording where it implies a server (`delete: 'Delete this work'`, `deleteConfirm: 'Delete this work and its files from this browser?'`, `back: 'Start again'`); remove `uploading`/`unpacking` percent strings.
  - `package.json`: remove `busboy`, `@types/busboy`; move `@napi-rs/canvas` to devDependencies.
- [ ] **Step 4: Verify the build**
  Run: `npm run lint && npx tsc --noEmit && npx vitest run && npm run build`
  Expected: all pass; `out/index.html`, `out/review.html` (or `out/review/index.html`) and `out/vendor/pdfjs/pdf.worker.min.mjs` exist; `grep -r "cdn.jsdelivr\|unpkg.com" out` finds nothing.
- [ ] **Step 5: Commit** — `feat: static app with in-browser processing; remove server code`

---

### Task 7: Static server, security headers, e2e and CI smoke test

**Files:**
- Create: `scripts/security-headers.mjs`, `scripts/build-headers.mjs`, `scripts/serve-static.mjs`, `nginx/default.conf`, `e2e/privacy.spec.ts`
- Modify: `Dockerfile`, `package.json` (`build` → `next build && node scripts/build-headers.mjs`), `playwright.config.ts`, `e2e/split.spec.ts`, `e2e/screenshot.spec.ts`, `.github/workflows/score-splitter-ci.yml` (store root)

**Interfaces:**
- Produces:
  - `securityHeaders(inlineScriptHashes: string[]): Record<string, string>` in `security-headers.mjs` — the exact header set from Global Constraints
  - `build-headers.mjs`: hashes every inline `<script>` in `out/**/*.html` (sha256, base64) and writes `out/.headers.json` (for `serve-static.mjs`) and `nginx/headers.conf` (`add_header … always;` lines) — the single source for both servers
  - `serve-static.mjs <dir> <port>`: Node `http` server used by Playwright; GET/HEAD only (405 otherwise), same headers, `.html` resolution like nginx (`try_files $uri $uri.html $uri/ =404`)
  - Docker image: stage 1 builds as today (`npm ci`, `npm run build`); stage 2 `nginxinc/nginx-unprivileged:alpine` with `out/` at `/usr/share/nginx/html`, `nginx/default.conf` + `headers.conf`, `EXPOSE 3000`, `HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1`
  - `nginx/default.conf`: `listen 3000;`, `server_tokens off;`, `autoindex off;`, method check returning 405, `types` additions for `.mjs` (`text/javascript`), `.wasm` (`application/wasm`), `.traineddata` (`application/octet-stream`), `Cache-Control: public, max-age=31536000, immutable` for `/_next/static/`, `no-cache` for `.html`, `include /etc/nginx/conf.d/headers.conf;` in every `location` (nginx drops inherited `add_header` in locations that set their own)

- [ ] **Step 1: Write `e2e/privacy.spec.ts`**:
  - `processes and downloads without leaving the origin`: record every request via `page.on('request')`; run the same zip → review → download flow as `split.spec.ts`; assert every request URL starts with `baseURL` and every method is `GET` or `HEAD`; assert no console message contains `Content-Security-Policy`.
  - `the server refuses anything but GET and HEAD`: `request.post('/')`, `request.put('/x')`, `request.delete('/')` → status 405.
  - `security headers are present`: `GET /` has the CSP containing `connect-src 'self'` and `frame-ancestors 'none'`, plus `x-content-type-options: nosniff` and `referrer-policy: no-referrer`.
- [ ] **Step 2: Update `playwright.config.ts`**: `webServer.command = 'npm run build && node scripts/serve-static.mjs out 3217'`, `url: 'http://localhost:3217/'`, no `DATA_DIR`. Update `split.spec.ts` / `screenshot.spec.ts` to the new URLs and wording; downloads are read from `download.path()` as before.
- [ ] **Step 3: Run** `npm run e2e` — Expected: FAIL until the scripts exist, then implement them and the Dockerfile.
- [ ] **Step 4: Run** `npm run e2e` — Expected: PASS.
- [ ] **Step 5: Add a `smoke` job to `.github/workflows/score-splitter-ci.yml`**: `docker build -t ss src/score-splitter`, `docker run -d --read-only --tmpfs /tmp -p 3000:3000 ss`, wait for health, then `curl` checks: `GET /` 200 with the CSP header; `curl -X POST /` → 405; `curl /vendor/pdfjs/pdf.worker.min.mjs` 200; `docker exec … id -u` ≠ 0.
- [ ] **Step 6: Commit** — `feat: serve the static build from nginx with strict security headers`

---

### Task 8: Umbrel app, compose files and docs

**Files (store root):**
- Modify: `sile-store-score-splitter/docker-compose.yml`, `sile-store-score-splitter/umbrel-app.yml`, `README.md`
- Delete: `sile-store-score-splitter/data/.gitkeep`
- Modify (app): `src/score-splitter/docker-compose.yml`, `src/score-splitter/README.md`

- [ ] **Step 1: Compose files.** Umbrel: `web` keeps `image`, `restart`, `APP_PORT: 3000`; drops `user`, `environment`, `volumes`; adds `read_only: true` and `tmpfs: [/tmp]`. Arcane compose (`src/score-splitter/docker-compose.yml`): `ports: ["3210:3000"]`, `read_only: true`, `tmpfs: [/tmp]`, no volume, no environment, no top-level `volumes`.
- [ ] **Step 2: Manifest.** `version: "0.2.0"`; `releaseNotes`: "Your files are now processed entirely in your browser and are never uploaded to this server. Work is kept in your browser for 24 hours. Files stored by earlier versions are not deleted automatically; see the README for how to remove them." Update `description` to say processing happens in the browser and nothing is uploaded.
- [ ] **Step 3: App README.** Replace "How it works / Configuration" with: everything runs in the browser; the server only serves static files and refuses anything but GET/HEAD; the configuration table is removed. Add sections:
  - **Removing data from earlier versions**: Arcane: `docker volume rm score-splitter-data` (after the stack is redeployed); Umbrel store app: `sudo rm -rf ~/umbrel/app-data/sile-store-score-splitter/data`.
  - **Cloudflare**: for the tunnel hostname, turn off Web Analytics / RUM, Rocket Loader, Email Address Obfuscation, Zaraz and bot-challenge pages; they inject scripts or send data to other hosts.
  - Development: remove `probe`; mention `npm run build` writes `out/` and `node scripts/serve-static.mjs out 3000` serves it.
- [ ] **Step 4: Run** `pwsh -File scripts/validate.ps1` from the store root — Expected: `0 error(s)`.
- [ ] **Step 5: Commit** — `Score Splitter 0.2.0: static image, no data volume, docs`

---

### Task 9: Owner checks on the real deployment

Manual; done with the owner after the image is pushed and redeployed in Arcane.

- [ ] **Step 1:** Push; confirm `Build score-splitter` and `Test score-splitter` (incl. `smoke`) are green.
- [ ] **Step 2:** Redeploy the Arcane stack with the new compose; remove the old volume with the README command.
- [ ] **Step 3:** In the browser pane, open the live tunnel URL, run a generated test zip through, and record all requests: every one same-origin `GET`/`HEAD`; response headers include the CSP. Any request to `cloudflareinsights.com` or similar means a Cloudflare feature is still on.
- [ ] **Step 4:** The owner runs one real concert zip and confirms the detected parts look as good as before.
