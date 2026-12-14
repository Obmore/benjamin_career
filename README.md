# benjamin_career

Career portfolio of Benjámin Ott, electrical engineer: test and measurement automation.

The page is an oscilloscope screen. The opening trace is a live 2D canvas (CH1: a measured burst, CH2: a digital line);
everything else is plain HTML, readable with no script at all.

## How it is built

The code is written by AI coding agents (Claude Code) under my direction: I write the specification and the
acceptance checks, decide, and review every change before it is merged. The commit history and the pull requests
show that process as it happened.

## Stack

- Vite + TypeScript, one static page, no framework.
- Fonts: Archivo and Martian Mono (Fontsource, self-hosted).
- Tests: Playwright, desktop (1440 px) and phone (390 px).

## Commands

```sh
npm ci            # Node version in .nvmrc
npm run dev       # local server
npm run check     # build + privacy guard + e2e, the same as CI
```

In a sandbox with its own Chromium: `CHROMIUM=/path/to/chrome npm run check`.
Picture proof (desktop and phone, moving and reduced motion): `npm run build && node scripts/kepek.mjs`.

## Rules the checks enforce

- `check:privacy`: no phone number or phone link, no Gmail address and no document file (PDF, Word) anywhere in
  the source or the build. The CV is sent on request, never published here.
- With `ELES=1` (the live build) an open owner question, a visible `[KÉRDÉS: …]` marker, fails the build: drafts
  cannot go live by accident.
- The first screen has real text without JavaScript; the page never scrolls sideways; the trace never crosses the
  headline; reduced motion (or the visitor's "Mozgás: ki" switch) draws one still frame.
