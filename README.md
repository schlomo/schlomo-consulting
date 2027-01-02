# schlomo-consulting

Source repository for [consulting.schlomo.schapiro.org](https://consulting.schlomo.schapiro.org/) — Schlomo Schapiro's personal IT consulting, digital estate AI archive, and Open Source support website.

## Stack

- **Generator:** [Hugo](https://gohugo.io/) (pinned in `bin/hugo-version`), zero external web fonts, zero cookies, minimal progressive-enhancement JS (clipboard copy & single-page A4 print), and transparent cookieless Cloudflare Web Analytics.
- **Pages:**
  - `/` (`content/_index.de.md`): Decision-maker landing page (`IT-Check kompakt`, `Zweitmeinung & Sparring`, `KI-gestützte Nachlass- & Werkarchive`, `Kontakt`) with distilled 1-page A4 print handout (`data-print="it-check"`).
  - `/open-source/` (`content/open-source.de.md`): Direct author support & feature sponsorship for Open Source projects, Google Workspace add-ons, and **Relax-and-Recover (ReaR)**.
  - `/impressum/` (`content/impressum.de.md`): Slim German Impressum (`§ 5 DDG`) and Datenschutzerklärung tailored to Cloudflare Workers, cookieless Web Analytics, and Google Workspace.
- **Hosting:** Cloudflare Workers Static Assets configured in `wrangler.jsonc` (`custom_domain: true`, `workers_dev: false`, `preview_urls: true`, `previews: {}`, `not_found_handling: "404-page"`).
- **CI & Previews:** `./bin/ci-build.sh` installs the pinned Hugo release (SHA-256 verified) into `.cache/bin` and runs `./build.sh -p` on `main` or `./build.sh` (with `noindex`) on preview branches.

## Local Development

Prerequisites: `hugo` (version in `bin/hugo-version`) and `node` (>= 20).

```bash
./run.sh        # live dev server at http://localhost:1313
./build.sh      # non-production build + HTML/link/meta/JSON-LD/color checks
./build.sh -p   # production build (indexable) + checks
```

## Cloudflare Workers Setup

Connect this GitHub repository in the Cloudflare dashboard (Workers & Pages → Create → Workers → Connect Git):
- **Build command:** `bash ./bin/ci-build.sh`
- **Deploy command:** `npx wrangler deploy`
- **Preview command (PR previews):** `npx wrangler preview`
- **Domains:** Keep `consulting.schlomo.schapiro.org` on **Production only** and enable **Preview** under **Worker URL (`*.workers.dev`)** so PR previews avoid 4th-level wildcard TLS requirements and receive `X-Robots-Tag: noindex` automatically.

All routing, custom domain, 404 handling, and preview URL settings live in `wrangler.jsonc`.

## Adding English Translation

The site is German-only today (`defaultContentLanguage = "de"`, served at `/`) and structured for English (`/en/`) without template changes:
1. Uncomment `[languages.en]` in `hugo.toml`.
2. Create `i18n/en.toml` (mirroring `i18n/de.toml`).
3. Create `content/_index.en.md`, `content/open-source.en.md`, and `content/impressum.en.md`.

The language switcher (`layouts/partials/language-switcher.html`) appears automatically once more than one language exists.
