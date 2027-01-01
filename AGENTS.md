# AGENTS.md

Instructions for AI coding agents working on `schlomo/schlomo-consulting` (`https://consulting.schlomo.schapiro.org/`).
Read the live **Schapiro Websites — House Rules & Project Memory** Google Doc (in the `schapiro.org` Shared Drive) and `README.md` before making structural changes.

## What this is

Schlomo Schapiro's personal consulting and Open Source support website (`consulting.schlomo.schapiro.org`).
Slim Hugo static site (zero JS, zero external fonts, zero tracking) deployed via **Cloudflare Workers Static Assets** (`wrangler.jsonc`), combining:
- Deployment, pinned-Hugo CI, PR preview `noindex`, and i18n patterns from `schapiro-org/boris-schapiro-org`
- Visual design and single-source color palette from `schlomo/schlomo-personal-archive`

## Repository Map

| What | Where |
|---|---|
| Site config, languages, color palette | `hugo.toml` |
| Cloudflare Workers Static Assets config | `wrangler.jsonc` |
| Pinned Hugo version | `bin/hugo-version` |
| CI build (Cloudflare + GitHub Actions) | `bin/ci-build.sh` |
| Local build & dev server | `build.sh`, `run.sh` |
| Post-build HTML/link/redirect/meta check | `bin/check-site.mjs` |
| German content (default) | `content/_index.de.md` |
| UI strings (i18n) | `i18n/de.toml` |
| Page shell, head meta, language switcher, 404 | `layouts/` |
| Styles (uses only `[params.colors]` vars) | `assets/css/style.css` |
| Permanent redirects & security headers | `static/_redirects`, `static/_headers` |

Generated, never committed: `public/`, `.cache/`, `.wrangler/`, `resources/_gen/`, `.hugo_build.lock`.

## Rules

1. **Single source of truth for colors:** Define colors only in `[params.colors]` in `hugo.toml`. Never hard-code colors in `assets/css/style.css` or templates.
2. **Permanent URLs & redirects:** Never silently break live paths. Keep `/home` and `/home/` redirected (`301`) in `static/_redirects` for legacy Google Sites links.
3. **Production vs. preview indexing:** Only `main` production builds (`./build.sh -p`) are indexable. All branch/PR previews build in `development` mode and emit `<meta name="robots" content="noindex">` and `Disallow: /` in `robots.txt`.
4. **Adding English later:** Uncomment `[languages.en]` in `hugo.toml`, add `i18n/en.toml`, and add `content/_index.en.md`. `layouts/partials/language-switcher.html` activates automatically once >1 language exists.
5. **Privacy & scope:** This is a public repository for Schlomo's independent consulting and Open Source work. Never mention Tektit Consulting or commit personal/client PII or secrets.
6. **Verify before pushing:** Run `./build.sh` (preview check) and `./build.sh -p` (production check); both must pass `bin/check-site.mjs` with zero errors.
