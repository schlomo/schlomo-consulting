# schlomo-consulting

Source repository for [consulting.schlomo.schapiro.org](https://consulting.schlomo.schapiro.org/) — Schlomo Schapiro's personal IT consulting, custom AI development, and Open Source support website.

## Stack

- **Generator:** [Hugo](https://gohugo.io/) (pinned in `bin/hugo-version`), zero JavaScript, zero external web fonts, zero tracking.
- **Hosting:** Cloudflare Workers Static Assets configured in `wrangler.jsonc` (`custom_domain: true`, `workers_dev: false`, `preview_urls: true`, `not_found_handling: "404-page"`).
- **CI & Previews:** `./bin/ci-build.sh` installs the pinned Hugo release (SHA-256 verified) into `.cache/bin` and runs `./build.sh -p` on `main` or `./build.sh` (with `noindex`) on preview branches.

## Local Development

Prerequisites: `hugo` (version in `bin/hugo-version`) and `node` (>= 20).

```bash
./run.sh        # live dev server at http://localhost:1313
./build.sh      # non-production build + HTML/link/meta checks
./build.sh -p   # production build (indexable) + checks
```

## Cloudflare Workers Setup

Connect this GitHub repository in the Cloudflare dashboard (Workers & Pages → Create → Workers → Connect Git):
- **Build command:** `bash ./bin/ci-build.sh`
- **Deploy command:** `npx wrangler deploy`
- **Non-production branch deploy command (PR previews):** `npx wrangler versions upload`

All routing, custom domain, 404 handling, and preview URL settings live in `wrangler.jsonc`.

## Adding English Translation

The site is German-only today (`defaultContentLanguage = "de"`, served at `/`) and structured for English (`/en/`) without template changes:
1. Uncomment `[languages.en]` in `hugo.toml`.
2. Create `i18n/en.toml` (mirroring `i18n/de.toml`).
3. Create `content/_index.en.md`.

The language switcher (`layouts/partials/language-switcher.html`) appears automatically once more than one language exists.
