# AGENTS.md

Instructions for AI coding agents working on `schlomo/schlomo-consulting` (`https://consulting.schlomo.schapiro.org/`).
Read the live **Schapiro Websites — House Rules & Project Memory** Google Doc (in the `schapiro.org` Shared Drive) and `README.md` before making structural changes.

## What this is

Schlomo Schapiro's personal consulting, custom AI development, and Open Source support website (`consulting.schlomo.schapiro.org`).
Slim Hugo static site (zero JS, zero external fonts, zero tracking) deployed via **Cloudflare Workers Static Assets** (`wrangler.jsonc`), combining:
- Deployment, pinned-Hugo CI, Cloudflare Worker Previews (`npx wrangler preview`), PR preview `noindex`, and i18n patterns from `schapiro-org/boris-schapiro-org`
- Visual design and single-source color palette from `schlomo/schlomo-personal-archive`
- Shared `schapiro.org` family `SCH` favicon from `schapiro-org/homepage`

## Repository Map

| What | Where |
|---|---|
| Site config, languages (`locale`), color palette | `hugo.toml` |
| Cloudflare Workers Static Assets & Worker Previews config | `wrangler.jsonc` |
| Pinned Hugo version | `bin/hugo-version` |
| CI build entry point (Cloudflare Workers Builds / CI) | `bin/ci-build.sh` |
| Local build & dev server | `build.sh`, `run.sh` |
| Post-build HTML/link/redirect/meta check (handles `hugo --minify`) | `bin/check-site.mjs` |
| German content (default, served at `/`) | `content/_index.de.md` |
| UI strings (i18n) | `i18n/de.toml` |
| Page shell (`בס״ד`, nav, footer), head meta, language switcher, 404 | `layouts/` |
| Styles (uses only `[params.colors]` CSS vars) | `assets/css/style.css` |
| Family `SCH` favicon & portrait asset | `static/favicon.svg`, `static/images/schlomo-portrait.svg` |
| Permanent redirects & security headers | `static/_redirects`, `static/_headers` |

Generated, never committed: `public/`, `.cache/`, `.wrangler/`, `resources/_gen/`, `.hugo_build.lock`.

## Rules & Invariants

1. **Single source of truth for colors:** Define colors only in `[params.colors]` in `hugo.toml`. Never hard-code colors in `assets/css/style.css` or templates.
2. **Cloudflare Worker Previews:** Keep `"previews": {}` and `"preview_urls": true` in `wrangler.jsonc`, `"workers_dev": false`, and do not enable custom-domain previews on `consulting.schlomo.schapiro.org` (4th-level subdomains require Advanced Certificate Manager). PR previews run via `npx wrangler preview` on `*.schapiro.workers.dev`.
3. **Production vs. preview indexing:** Only `main` production builds (`bash ./build.sh -p`) are indexable. All branch/PR previews build in `development` mode and emit `<meta name="robots" content="noindex">` and `Disallow: /` in `robots.txt`.
4. **Permanent URLs & redirects:** Never silently break live paths. Keep `/home` and `/home/` redirected (`301`) in `static/_redirects` for legacy Google Sites links.
5. **Adding English later:** Uncomment `[languages.en]` in `hugo.toml` (using Hugo 0.170+ `locale`, not deprecated `languageCode`), add `i18n/en.toml`, and add `content/_index.en.md`. `layouts/partials/language-switcher.html` activates automatically once >1 language exists.
6. **Positioning & privacy:** Public repository for Schlomo's independent consulting, smaller organizations, Open Source support, and custom AI/special projects. Never mention Tektit Consulting or big-enterprise consulting pitches, and never commit personal/client PII or secrets.
7. **Links & voice:** Keep copy in German consistent "Du", direct, concrete, and zero-buzzword. Main publications/talks list is `https://schlomo.schapiro.org/p/publications.html` (with `5-devops-principles.html` and `software.html` as companions; `archive.schlomo.schapiro.org` is the storage backend).
8. **Verify before pushing:** Run `bash ./build.sh` (preview check) and `bash ./build.sh -p` (production check); both must pass `bin/check-site.mjs` with zero errors.
