# AGENTS.md

Instructions for AI coding agents working on `schlomo/schlomo-consulting` (`https://consulting.schlomo.schapiro.org/`).
Read the live **Schapiro Websites — House Rules & Project Memory** Google Doc (in the `schapiro.org` Shared Drive) and `README.md` before making structural changes.

## What this is

Schlomo Schapiro's personal consulting, digital estate AI archive, and Open Source support website (`consulting.schlomo.schapiro.org`).
Slim Hugo static site (zero external fonts, zero cookies, cookieless Cloudflare Web Analytics disclosed transparently, plus a tiny progressive-enhancement script for 1-click clipboard copy and A4 print) deployed via **Cloudflare Workers Static Assets** (`wrangler.jsonc`), combining:
- Deployment, pinned-Hugo CI, Cloudflare Worker Previews (`npx wrangler preview`), PR preview `noindex`, and i18n patterns from `schapiro-org/boris-schapiro-org`
- Visual design and single-source color palette from `schlomo/schlomo-personal-archive`

## Repository Map

| What | Where |
|---|---|
| Site config, languages (`locale`), structured address, color palette | `hugo.toml` |
| Cloudflare Workers Static Assets & Worker Previews config | `wrangler.jsonc` |
| Pinned Hugo version | `bin/hugo-version` |
| CI build entry point (Cloudflare Workers Builds / CI) | `bin/ci-build.sh` |
| Build-time OG & favicon PNG/ICO asset helpers | `bin/prepare-og-assets.mjs`, `bin/write-favicon-ico.mjs` |
| Local build & dev server | `build.sh`, `run.sh` |
| Post-build HTML/link/redirect/meta/JSON-LD/color check | `bin/check-site.mjs` |
| Decision-maker landing page (`/`) | `content/_index.de.md` |
| Open Source & Relax-and-Recover subpage (`/open-source/`) | `content/open-source.de.md` |
| Local slim Impressum & Datenschutzerklärung (`/impressum/`) | `content/impressum.de.md` |
| UI strings (i18n) | `i18n/de.toml` |
| Page shell (`בס״ד`, sticky nav, footer, print meta), head meta + `ProfessionalService` JSON-LD, OG image, 404 | `layouts/` |
| Styles (uses only `[params.colors]` CSS vars, plus `@media print`) | `assets/css/style.css` |
| Circular face favicon & portrait asset (single source of truth) | `static/favicon.svg`, `static/images/schlomo-portrait.svg` |
| Permanent redirects & security headers | `static/_redirects`, `static/_headers` |

Generated, never committed: `public/`, `assets/og-gen/`, `.cache/`, `.wrangler/`, `resources/_gen/`, `.hugo_build.lock`.

## Rules & Invariants

1. **Single source of truth for colors:** Define colors only in `[params.colors]` in `hugo.toml`. Never hard-code colors in `assets/css/style.css` or templates (`bin/check-site.mjs` enforces this).
2. **Cloudflare Worker Previews:** Keep `"previews": {}` and `"preview_urls": true` in `wrangler.jsonc`, `"workers_dev": false`, and do not enable custom-domain previews on `consulting.schlomo.schapiro.org` (4th-level subdomains require Advanced Certificate Manager). PR previews run via `npx wrangler preview` on `*.schapiro.workers.dev`.
3. **Production vs. preview indexing:** Only `main` production builds (`bash ./build.sh -p`) are indexable. All branch/PR previews build in `development` mode and emit `<meta name="robots" content="noindex">` and `Disallow: /` in `robots.txt`.
4. **Permanent URLs & redirects:** Never silently break live paths. Keep `/home` and `/home/` redirected (`301`) in `static/_redirects` for legacy Google Sites links.
5. **Adding English later:** Uncomment `[languages.en]` in `hugo.toml` (using Hugo 0.170+ `locale`, not deprecated `languageCode`), add `i18n/en.toml`, and add `content/*.en.md`. `layouts/partials/language-switcher.html` activates automatically once >1 language exists.
6. **Positioning, pricing & privacy:**
   - Main page (`/`) targets non-technical decision-makers (`IT-Check kompakt`, `Zweitmeinung`, `KI-gestützte Nachlass- & Werkarchive`, `Kontakt`) with `15-Minuten-Videokonferenz buchen` (`go.schapiro.org/meet`) as the single primary CTA; technical Open Source / ReaR content lives on `/open-source/`.
   - Frame `IT-Check kompakt` around value and concrete deliverables (`2.850 €` fixed end price under `§ 19 UStG`, 3-month follow-up value-add for non-profits, zero hour breakdowns / hourly-rate math).
   - Never mention Tektit Consulting or big-enterprise sales pitches, never claim `"kein Tracking"` (disclose cookieless Cloudflare Web Analytics honestly), and never commit client PII or secrets.
7. **Links & voice:** Keep copy in German consistent informal `"du"` (`du/dir` for reader, `ihr/euer` for organization), calm, concrete, and zero-buzzword (*iX* / Heise style; no rhetorical fear hooks, no AI marketing clichés). Main publications/talks list is `https://schlomo.schapiro.org/p/publications.html` (with `5-devops-principles.html` and `software.html` as companions; `archive.schlomo.schapiro.org` is the storage backend).
8. **Verify before pushing:** Run `bash ./build.sh` (preview check) and `bash ./build.sh -p` (production check); both must pass `bin/check-site.mjs` with zero errors.
