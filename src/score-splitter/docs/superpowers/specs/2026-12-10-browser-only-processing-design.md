# Score Splitter: all processing in the browser

Date: 2026-12-10
Status: for approval

## Intent and why

Score Splitter runs on the owner's Umbrel homelab and is reachable from the
internet through a Cloudflare tunnel, so people other than the owner use it.
Today every upload is stored on the homelab and parsed there (zip unpacking,
PDF rendering, OCR, splitting). The owner does not want strangers' files on
the homelab, **for security reasons**:

- complex parsers (zip, pdf.js, Tesseract) run on untrusted input on the server;
- anyone can fill the disk (500 MB uploads) or keep the CPU busy with OCR;
- the owner would be holding other people's files (copyright, liability);
- upload, path and job-storage code is where server-side bugs live.

After this change the homelab only hands out a fixed set of static files. All
work on a user's scans happens in that user's browser, and the server has no
way to receive a file at all.

## Goals

- Every step that touches a user's files runs in the browser: unpacking zips,
  reading PDFs, OCR, orientation, grouping into parts, thumbnails, edits,
  splitting, building the download zip.
- The server serves only static files (HTML, JS, CSS, WASM, OCR language data,
  pdf.js assets). It accepts no POST/PUT/PATCH/DELETE and has no API.
- Nothing about a user's files leaves their browser: no file bytes, no OCR text,
  no part or piece names, no analytics.
- The interface and detection quality stay as they are today: same upload
  screen, same review screen, same edit operations, same zip layout.
- The Umbrel app keeps working through the existing tunnel, with a smaller,
  simpler container.

## Non-goals

- Hosting elsewhere (GitHub Pages etc.). The static build makes it possible
  later; not part of this work.
- Making processing faster on weak devices or tuning for phones. It must work
  in current desktop Chrome, Firefox and Safari; phones may be slow.
- Sharing a job between devices or people (there is no server to share through).
- New features in detection or the review screen.

## Anti-goals (would make this a failure even if it works)

- Any request from the page that carries user data, or any request to a host
  other than the app's own origin (no CDNs: tesseract.js and pdf.js load their
  workers, WASM and language data from jsdelivr/unpkg by default; all of that
  must be self-hosted).
- Leaving a server-side code path that can still accept or store a file.
- Running the container as root or with a writable data volume it does not need.

## Constraints

- Existing stack: Next.js 16 (App Router), React 19, Tailwind 4, shadcn/base-ui,
  pdfjs-dist, pdf-lib, tesseract.js 7, Vitest, Playwright. Read
  `node_modules/next/dist/docs/` before changing Next config (see AGENTS.md).
- Lives in the Sile Store monorepo at `src/score-splitter`; image built by
  `.github/workflows/score-splitter.yml`, Umbrel app in
  `sile-store-score-splitter/`, served on port 3210 behind Umbrel's app_proxy.
- Image must build for linux/amd64 and linux/arm64 and run as a non-root user.
- OCR language data (eng, deu; ~5 MB) is fetched at build time by
  `scripts/fetch-tessdata.mjs` and must ship inside the image as static files.
- Tests never use real sheet music (generated scans, as today).

## Approaches considered

1. **Static export served by a tiny static web server (chosen).** Next.js
   builds plain static files; a minimal web server in the container serves
   them with strict security headers. All processing moves to the browser in a
   Web Worker. Upload/job/export endpoints are deleted. Strongest guarantee
   (the server cannot receive files), smallest image, keeps the existing UI and
   detection code.
2. **Keep the Next.js Node server, process in the browser.** Same browser
   pipeline, but a Node server keeps running only to serve pages. Rejected: an
   idle server process that could later grow an upload route again, bigger image.
3. **Rewrite as a separate front end (e.g. Vite).** Rejected: discards working
   Next.js setup and UI wiring for no gain over 1.

The owner picked approach 1.

## Deployment as it is today

The Cloudflare tunnel points at host port 3210, which is the container itself
(the Arcane deployment maps `3210:3000`), not Umbrel's app_proxy. So there is
no login in front of it, and the container's own web server is what strangers
reach: the security headers must be set there, and they are checked against the
live URL as well as locally.

Note: the store's Umbrel app also declares port 3210 and sits behind the Umbrel
login. It cannot run alongside the Arcane deployment on the same port. Which of
the two the owner keeps is outside this change; the image works for both.

## Decided design

### Architecture

```
Browser tab
 ├─ UI (React, existing upload + review screens)
 │    └─ talks to a local "job service" instead of /api/jobs
 ├─ Pipeline worker (Web Worker)
 │    unzip → classify → pdf.js text/render → orientation → Tesseract OCR
 │    → detect/group → progress + results back to UI
 ├─ Storage: IndexedDB (uploaded files + job state, this device only)
 └─ Export: pdf-lib split → zip built in the browser → download

Homelab container: static web server, read-only files, no API, no volume.
```

### What is reused unchanged (pure logic)

`lib/parts/*`, `lib/detect/*` (header choice, grouping, orientation logic),
`lib/classify.ts`, `lib/export-plan.ts`, `lib/jobs/edit.ts`,
`lib/jobs/view.ts`, `lib/client/optimistic.ts`, `lib/types.ts`, the i18n
strings, and all UI components. These must not gain browser- or
Node-specific imports.

### What is replaced by browser equivalents

| Today (server) | After (browser) |
|---|---|
| busboy upload to disk (`lib/upload.ts`) | files read from the drop/file picker as `File`/`Blob` |
| yauzl unzip + CP437 names (`lib/zip/unpack.ts`) | browser zip reader; keep the same rules: UTF-8 flag, CP437 fallback for unflagged non-UTF-8 names, skip `__MACOSX` and dot-files, refuse path escapes, folder → piece mapping, "ignored" list |
| pdfjs on @napi-rs/canvas (`lib/pdf/render.ts`) | pdfjs in the browser (self-hosted pdf.js worker, fonts, cmaps, wasm, iccs); rendering on `OffscreenCanvas` in the worker |
| tesseract.js in Node reading `./tessdata` | tesseract.js in the browser; `workerPath`, `corePath`, `langPath` all point at the app's own origin |
| thumbnails cached on disk, served by an API | rendered on demand in the browser, cached in memory as object URLs |
| archiver streaming zip from the server | zip built in the browser (stored, no compression, as today) and downloaded |
| job.json on disk + per-job write queue | job state in memory, persisted to IndexedDB |
| HTTP `JobSync` transport + polling | a local transport: the same `Transport` interface, backed by the in-browser job service; progress pushed, no polling |
| hourly cleanup sweep, resume on restart | jobs in IndexedDB expire after 24 h (checked on app start); unfinished files resume when the job is reopened |

### Recent work on this device

The upload screen gets a short "Recent work on this device" list of the jobs
stored in this browser (name, when, number of pieces, open / delete), so work
can be reopened after the tab was closed. Shown only when there is at least one.

### Pages and routing

Static export cannot generate `/jobs/[id]` for unknown ids. The app becomes:
`/` (upload) and `/review` (or a hash/query on one page) that reads the job id
from the URL and loads it from IndexedDB. A missing id shows the existing
"gone" notice. The builder picks the exact URL shape.

### Storage and lifetime (my call, see below)

- The original uploaded PDFs and the job state are kept in the browser's
  IndexedDB so a reload or an accidental tab close does not lose the work.
- Jobs older than 24 h are deleted on the next app start; "Delete" in the
  review screen removes the job and its files at once.
- Storage is per browser, per device. It never syncs anywhere.
- If IndexedDB is unavailable (e.g. some private modes) or the quota is
  exceeded, the app still works for the current tab and tells the user that
  the work will be lost on reload.

### Limits

`MAX_UPLOAD_MB`, `JOB_TTL_HOURS`, `OCR_CONCURRENCY` and `DATA_DIR` stop being
server settings. In the browser: keep the zip-bomb guard (expanded size may not
exceed 4× the zip's size and an absolute cap the builder sets for browser
memory), and choose OCR concurrency from `navigator.hardwareConcurrency`
(e.g. half the cores, at least 1, at most 4).

### Server and container

- Next.js `output: 'export'`; `next.config.mjs` drops `serverExternalPackages`.
- Delete `src/app/api/**`, `src/instrumentation.ts`, `lib/upload.ts`,
  `lib/jobs/store.ts`, `lib/jobs/cleanup.ts`, `lib/config.ts` (or reduce to
  browser settings), and remove `busboy`, `archiver`, `yauzl`, `iconv-lite`
  (unless reused in the browser), `@napi-rs/canvas` from runtime dependencies.
- Runtime image: an unprivileged static server (e.g.
  `nginxinc/nginx-unprivileged:alpine`), serving the export read-only on port
  3000, `GET`/`HEAD` only (everything else 405), no directory listings, correct
  MIME types for `.wasm`, `.mjs` and `.traineddata`, long caching for hashed
  assets.
- Security headers on every response:
  - `Content-Security-Policy` with `default-src 'self'`, `connect-src 'self'`
    (the key line: the page cannot send data anywhere else),
    `worker-src 'self' blob:`, `script-src 'self' 'wasm-unsafe-eval'` plus
    whatever Next's inline bootstrap needs (hashes preferred over
    `'unsafe-inline'`), `img-src 'self' blob: data:`, `object-src 'none'`,
    `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`;
  - `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`,
    `Permissions-Policy` denying camera, microphone, geolocation etc.,
    `Cross-Origin-Opener-Policy: same-origin`.
- Health check: the static server answers `/` (or a static `/health.txt`).

### Umbrel app

- `sile-store-score-splitter/docker-compose.yml`: drop the `/data` volume and
  all environment variables; `APP_PORT` stays 3000; container read-only where
  the server allows it.
- Remove `sile-store-score-splitter/data/.gitkeep`.
- `umbrel-app.yml`: version `0.2.0`, release notes saying files are now
  processed in your browser and never uploaded; description updated to match.

### Cloudflare

Cloudflare features that inject scripts or send data elsewhere must be off for
this hostname: Web Analytics / RUM beacon, Rocket Loader, Email Address
Obfuscation, Zaraz, bot challenge pages. The README lists them, and the final
check loads the live URL and confirms no request leaves the origin.

### Old data on the homelab

The update does not delete uploads already stored by the old version. The
README and the release notes give the owner the command to delete the old
data folder (the Arcane volume `score-splitter-data`, or
`${APP_DATA_DIR}/data` for the store app). Jobs being processed when the
update lands are lost; that is accepted.

### Copy in the app

Upload screen states plainly: "Your files never leave this browser." Remove
mentions of uploads being deleted after 24 hours on the server; replace with
the browser-storage wording.

### Tests

- All existing unit tests of pure logic keep passing unchanged.
- The pipeline is split so that the slow platform parts (zip reading, PDF
  rendering, OCR) sit behind small adapters; the pipeline itself is tested in
  Vitest with fakes, as `ProcessDeps` allows today.
- Playwright e2e runs against the static build served by the same kind of
  static server as production, and keeps today's split/export scenario.
- New e2e check: during a full upload → review → download run, the page makes
  **no** request that is not a same-origin `GET`/`HEAD`, and no request to any
  other host.
- New check that `POST /` (or any path) is refused by the server config.
- `npm run probe` (developer CLI) is dropped together with its Node rendering
  path; `@napi-rs/canvas` leaves the project unless tests need it.
- Done means: all tests pass, and the owner has run one real concert zip
  through the new version and is satisfied with the detected parts.

### Docs

Update `src/score-splitter/README.md` (how it works, configuration table goes
away, privacy statement) and the store README row if anything there changes.

## Decided with the owner

- Approach 1 (static export).
- Work kept in IndexedDB for 24 h, with a "recent work on this device" list.
- Old server data: the owner deletes it by hand with the given command.
- Detection quality: existing tests plus one real concert tried by the owner;
  no comparison tool, probe dropped.

## Calls I made (check these)

- **nginx-unprivileged** as the static server.
- OCR concurrency picked from the device's core count instead of a setting.
- A "turn these Cloudflare features off" step plus a live-URL check.

## Left to the builder

- Choice of browser zip library and how the export zip is produced for large
  jobs (in memory vs. streamed to the download).
- Exact URL shape for the review page.
- How Next's inline scripts are allowed by the CSP.
- Whether Tesseract runs inside the pipeline worker or as its own worker(s).
- Absolute size cap for unpacked zips in the browser.
