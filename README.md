# benjamin_career

Career portfolio of Benjámin Ott, an electrical engineer who builds AI automation.

The opening shows what I build, on a real run of my own example (`public/ajanlatkeres/`): loose dust runs into a customer's letter,
dotted lines carry each request to its check, and wherever the system stops, one more line hands the question to a person. The letter,
the checks and the questions are plain HTML. Behind them, one 2D canvas draws the dotted ground (`src/allokep.ts`) and a small WebGL2 program moves the dust and the dots
(`src/folyam-gl.ts`). The paths are measured from the page itself (`src/elrendezes.ts`), so they follow every screen width. Where the
picture should not move (reduced motion, the visitor's switch) or cannot (no WebGL2, a software renderer, a device that cannot keep up),
the 2D canvas draws the same picture as one still frame.

## How it is built

The code is written by AI coding agents (Claude Code) under my direction: I write the specification and the
acceptance checks, and nothing goes live without my approval. Automated tests run on every change, and some changes
are also reviewed by a separate agent. The commit history and the pull requests show that process as it happened.

## Stack

- Vite + TypeScript, one static page, no framework.
- Font: Geologica (Fontsource, self-hosted).
- Tests: Playwright, desktop (1440 px) and phone (390 px).

## Commands

```sh
npm ci            # Node version in .nvmrc
npm run dev       # local server
npm run check     # build + privacy guard + e2e, the same as CI
```

In a sandbox with its own Chromium: `CHROMIUM=/path/to/chrome npm run check`.
Picture proof (desktop and phone, moving and reduced motion): `npm run build && node scripts/kepek.mjs`.
Share card (`public/og-rutinmunka.jpg`, 1200 x 630, shot from the page's own opening): `npm run build && node scripts/og-kep.mjs`, then build again.
Run it only when the opening or its headline changes. Chat apps cache the picture by its address, so a changed card needs a new file name
(then change `og-rutinmunka.jpg` in `index.html`, `e2e/seo.spec.ts`, `scripts/og-kep.mjs` and the two pages of the example too).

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

## Visit counter

`src/meres.ts` sends single words (`latta-palya`: the "Pálya" part was on screen for a second) to a small Cloudflare Worker,
hosted on Pages (`meres/worker.ts`), which adds one to the day's sum in a D1 table. No cookie, no identifier, no IP address, no time of day: two words
cannot be linked to one visitor, so the statistics are sums only. Do Not Track, Global Privacy Control and the switch on `/adatvedelem/`
turn it off. Both sides read the same list of words, `src/lepesek.ts`: a new section goes there. The live page counts only when
`MERES_CIM` in `vite.config.ts` names the Worker's address.

```sh
npm run test:meres                                             # the Worker against a real SQLite table
cd meres && npx wrangler pages deploy --branch main     # publish a change of the Worker

# Done once, to set it up:
npx wrangler d1 create oldalmeres --jurisdiction eu            # the id goes into meres/wrangler.jsonc
npx wrangler d1 execute oldalmeres --remote --file tabla.sql
npx wrangler pages project create oldalmeres --production-branch main
npx wrangler pages secret put KIMUTATAS_JELSZO                 # the password of /kimutatas, never in the repository
```

## Rules the checks enforce

- `check:privacy`: no phone number or phone link, no Gmail address and no document file (PDF, Word) anywhere in
  the source or the build. The CV is sent on request, never published here.
- With `ELES=1` (the live build) an open owner question, a visible `[KÉRDÉS: …]` marker, fails the build: drafts
  cannot go live by accident.
- The first screen has real text without JavaScript; nothing sticks out sideways from 320 to 1920 px; the dust never touches a text;
  reduced motion (or the visitor's "Mozgás: ki" switch) draws one still frame.
- The example on the opening is the incomplete request of the example page (`#hianyos`), word for word and sum for sum; the matching
  lines are shown two by two.
- The moving picture is tested on a software renderer through a test hook (`window.__folyamProba`) that only admits the slow renderer;
  without it a software renderer keeps the still picture.
