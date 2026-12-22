# benjamin_career

Career portfolio of Benjámin Ott, an electrical engineer who builds AI automation.

The opening picture is a WebGL2 particle scene: a signal of gold dust runs from raw and noisy into a clean line and ends
in the outline of an instrument (`src/vilag/`, ported from the engine of my earlier site). It loads after the page and only
where it can do well; everywhere else (no WebGL2, a software renderer, data saver, a slow connection, a GPU that cannot
keep up) the opening keeps a live 2D trace (`src/jel.ts`). Everything else is plain HTML, readable with no script at all.

## How it is built

The code is written by AI coding agents (Claude Code) under my direction: I write the specification and the
acceptance checks, decide, and review every change before it is merged. The commit history and the pull requests
show that process as it happened.

## Stack

- Vite + TypeScript, one static page, no framework.
- Font: Archivo (Fontsource, self-hosted).
- Tests: Playwright, desktop (1440 px) and phone (390 px).

## Commands

```sh
npm ci            # Node version in .nvmrc
npm run dev       # local server
npm run check     # build + privacy guard + e2e, the same as CI
```

In a sandbox with its own Chromium: `CHROMIUM=/path/to/chrome npm run check`.
Picture proof (desktop and phone, moving and reduced motion, the world on): `npm run build && node scripts/kepek.mjs`
(`VILAG=0` for the 2D fallback).
Share card (`public/og-ai.jpg`, 1200 x 630, shot from the page's own opening): `npm run build && node scripts/og-kep.mjs`, then build again.
Run it only when the opening or its headline changes. Chat apps cache the picture by its address, so a changed card needs a new file name
(then change `og-ai.jpg` in `index.html` and `e2e/seo.spec.ts` too).

## Where it is published

GitHub Pages, from `main` (`.github/workflows/deploy.yml`). `ELES` decides the target: `1` (now) is the live site on
`ottbenjamin.hu`, indexed, which also refuses any open owner question; `0` is the preview on `career.ottbenjamin.hu`,
kept out of search engines. The custom domain itself is a setting of the repository (Settings, Pages), not a file.

The service site used to be on `ottbenjamin.hu` and now lives on `ev.ottbenjamin.hu`. Fourteen of its old addresses (the list
`REGI_CIMEK` in `vite.config.ts`: its sitemap and its four live demos) are real pages that answer 200 and forward to the same path on `ev`,
keeping the query string and the hash; any other unknown path on `ottbenjamin.hu` or `www` is forwarded by the script in
`public/404.html`, which Pages serves with a 404 status. Two old routes about the CV and the experience (`SAJAT_CELOK`: `/cv/` and
`/tapasztalat/`) stay on this site and land on its own sections (`#kapcsolat`, `#palya`). CI also builds with `ELES=1`, so the live
build cannot rot.

Search and share: the page has one canonical address (the apex) and Open Graph tags with the share card. The live build alone
publishes `sitemap.xml` (the real pages, `OLDALAK` in `vite.config.ts`; never the forwarding pages above) and a `robots.txt` that
allows crawling and names it; the preview has no sitemap and `Disallow: /`. `e2e/seo.spec.ts` checks both builds, and CI runs it
against the `ELES=1` build too.

## Rules the checks enforce

- `check:privacy`: no phone number or phone link, no Gmail address and no document file (PDF, Word) anywhere in
  the source or the build. The CV is sent on request, never published here.
- With `ELES=1` (the live build) an open owner question, a visible `[KÉRDÉS: …]` marker, fails the build: drafts
  cannot go live by accident.
- The first screen has real text without JavaScript; the page never scrolls sideways; neither the 2D trace nor the 3D
  picture ever crosses the headline; reduced motion (or the visitor's "Mozgás: ki" switch) draws one still frame.
- The world is tested on a software renderer through a test hook (`window.__vilagProba`) that only admits the slow
  renderer; without it a software renderer keeps the 2D trace.
