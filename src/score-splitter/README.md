# Score Splitter

Turn the PDFs a band receives for a concert into one PDF per part.

Sheet music for brass bands usually arrives as one long scan per piece, holding
every part in sequence. Score Splitter reads the header of each page, works out
where each part begins, lets you correct what it got wrong, and gives you back
a tidy zip: one folder per piece, one PDF per part, with the same part name in
every piece.

![The review screen: each piece as rows of page thumbnails grouped into named parts](docs/screenshot.png)

- **Add** a zip with one folder per piece, or the PDFs of a single piece.
- **Check** the proposed parts as rows of page thumbnails. Rename a part, cut
  it in two, join it to its neighbour, drag pages to another place (by touch:
  press and hold first), or leave pages out.
- **Download** a zip ready for the band's cloud.

All the work happens in your browser: reading the pages, OCR, splitting and
building the zip. Your files never leave it. The server only hands out the
app's own files (HTML, scripts, the OCR engine and its language data) and
accepts nothing but `GET` and `HEAD`, so it cannot receive a file. Scans are
never re-encoded, and work is kept in the browser for 24 hours, then deleted.

## Quick start

```bash
docker compose up -d
```

Then open <http://localhost:3210>.

The compose file uses the image `ghcr.io/sili-dev/umbrel-store/score-splitter`. To build it
yourself instead:

```bash
docker build -t score-splitter .
```

```bash
docker run -d --name score-splitter -p 3210:3000 --read-only --tmpfs /tmp score-splitter
```

## Install on Umbrel

Score Splitter is part of the Sile Store community app store
([`sile-store-score-splitter`](../../sile-store-score-splitter)). Add
`https://github.com/Sili-Dev/umbrel-store` under **App Store → ⋯ → Community
App Stores** in umbrelOS and install it from there; it sits behind your
Umbrel login.

Run on its own with `docker compose`, there is no login. That is safe to expose:
the server holds nothing but the app's own files, and visitors' scans stay in
their browsers.

There is nothing to configure. The image is nginx serving static files on port
3000, as a non-root user, with a read-only file system (give it a `tmpfs` at
`/tmp`) and strict security headers: a Content-Security-Policy that lets pages
talk to this server only, `no-referrer`, `nosniff` and no framing.

### Behind Cloudflare

Cloudflare can add scripts of its own to the pages it passes on. Turn these
off for the app's hostname, so nothing but the app runs next to the files:

- Web Analytics / Real User Monitoring (RUM)
- Rocket Loader
- Email Address Obfuscation
- Zaraz
- Bot challenge pages (Bot Fight Mode, or a challenge rule for this host)

The app's Content-Security-Policy blocks scripts it does not know, so with any
of these on, they fail rather than run; turning them off keeps the console clean.

### Removing data from earlier versions

Versions before 0.2.0 kept uploads on the server. Nothing uses that data any
more; remove it once.

With the `docker compose` file:

```bash
docker volume rm score-splitter-data
```

On Umbrel:

```bash
sudo rm -rf ~/umbrel/app-data/sile-store-score-splitter/data
```

## How it finds the parts

Scans have no text, so each page's top quarter is rendered and read with
[Tesseract](https://github.com/naptha/tesseract.js) (English and German).

1. **Which line is the part name?** Part names sit at a page margin; titles
   are centred. A line naming several instruments is a subtitle ("Flugel Horn,
   Horn & Baritone Trio"), not a part.
2. **Which name is it?** The text is matched against a list of instruments,
   ranks and keys, including German names and common misreadings, and mapped to
   one standard name: "Solo Bb Cornet" and "Solo Cornet" both become
   `Solo Cornet`.
3. **Where does a part start?** The first page of every part repeats the
   piece's title block; continuation pages do not. A page showing the title
   block starts a new part, and every page after it belongs to that part until
   the next one. Parts can be any number of pages long.

Things it handles along the way:

- the same part in two keys (`1st Trombone (Bb)` and `1st Trombone (C)`)
- spare copies of a part, which are flagged so you can leave them out
- instruments it does not know, which become `Unbekannt 1`, `Unbekannt 2`, …
  for you to name; the download is held back until you have
- full scores, which are kept whole as `<Piece> - Partitur.pdf`
- pieces that arrive already split, which are only renamed

Anything it is unsure about is outlined in the review screen.

### Teaching it a new name

All names live in [`src/lib/parts/catalog.ts`](src/lib/parts/catalog.ts). Add
the spelling to an instrument's `aliases` (or to `slips` if it is an OCR
misreading), add a line to the table in
[`tests/parts/match.test.ts`](tests/parts/match.test.ts), and run `npm test`.

## Development

Needs Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests (Vitest), run in Node with the same code the browser runs. |
| `npm run e2e` | Builds the static site, serves it as nginx would, and drives it in a browser (Playwright). It also checks that nothing leaves the origin. |
| `npm run lint` | ESLint. |

`npm install` downloads the Tesseract language data into `tessdata/` once and
copies it, with the pdf.js and Tesseract browser files, into `public/`; after
that nothing needs the network. `npm run build` writes the static site to
`out/` and the nginx security headers to `nginx/headers.conf`.

Tests never use real sheet music. Pages are generated on the fly
([`tests/helpers/makeScan.ts`](tests/helpers/makeScan.ts)) as image-only PDFs,
so OCR is exercised for real.

### Layout

| Path | Contents |
|---|---|
| `src/lib/parts` | Instrument list and name matching |
| `src/lib/detect` | Choosing the part name on a page; grouping pages into parts |
| `src/lib/pdf`, `src/lib/ocr` | Rendering pages, OCR, lossless page copying |
| `src/lib/platform` | What differs between the browser and Node (canvas, pdf.js, OCR files) |
| `src/lib/zip` | Unpacking zips safely, in memory |
| `src/lib/jobs` | Job storage in IndexedDB, edit operations, the pipeline and its Web Worker |
| `nginx`, `scripts` | The static server's config and security headers |
| `src/components` | The interface |

## Releasing

Every push to `main` that touches `src/score-splitter` builds the image for
`amd64` and `arm64` and publishes it as `ghcr.io/sili-dev/umbrel-store/score-splitter:latest`
([`score-splitter.yml`](../../.github/workflows/score-splitter.yml)). A tag such
as `score-splitter-v1.0.0` also publishes `:1.0.0`. The package belongs to this
repository. GitHub creates it private on the first publish: make it public once
under the package's settings (**Change visibility**), so Umbrel can pull it. Bump `version` in
[`umbrel-app.yml`](../../sile-store-score-splitter/umbrel-app.yml) to offer the
update to installed apps.

## Licence

[MIT](LICENSE)
