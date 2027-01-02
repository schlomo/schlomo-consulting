#!/usr/bin/env node
// Zero-dependency post-build verification over public/:
// - Required pages & icons exist (index.html, open-source/index.html, impressum/index.html, 404.html, favicon.ico, favicon.svg, apple-touch-icon.png)
// - favicon.ico carries a valid ICO header
// - Assets/css/style.css contains zero hard-coded hex/hsl colors
// - Every HTML page has title, description, favicon, and proper noindex behavior
// - Non-404 pages have canonical + Open Graph tags + valid JSON-LD (where present)
// - Internal href/src attributes and in-page #anchor targets resolve
// - static/_redirects uses explicit 301 status codes and valid targets
//
// Parses HTML tag attributes in any order with quoted or unquoted values
// (as emitted by `hugo build --minify`).
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const siteDir = args.find((a) => !a.startsWith("-")) || "public";
const isProduction = args.includes("--production");
const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const errors = [];

function fail(msg) {
  errors.push(msg);
}

function walkHtml(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkHtml(full));
    } else if (entry.name.endsWith(".html")) {
      out.push(full);
    }
  }
  return out;
}

function parseAttrs(attrString) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const m of attrString.matchAll(re)) {
    const key = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? "";
    attrs[key] = val;
  }
  return attrs;
}

function parseTags(html, tagName) {
  const out = [];
  const re = new RegExp(`<${tagName}\\b([^>]*)>`, "gi");
  for (const m of html.matchAll(re)) {
    out.push(parseAttrs(m[1]));
  }
  return out;
}

function targetExists(relUrl) {
  const clean = relUrl.split("#")[0].split("?")[0];
  if (!clean || clean === "/") {
    return fs.existsSync(path.join(siteDir, "index.html"));
  }
  const stripped = clean.replace(/^\//, "");
  const direct = path.join(siteDir, stripped);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  if (fs.existsSync(path.join(direct, "index.html"))) return true;
  return false;
}

if (!fs.existsSync(siteDir)) {
  console.error(`Build output directory not found: ${siteDir}`);
  process.exit(1);
}

for (const req of [
  "index.html",
  "open-source/index.html",
  "impressum/index.html",
  "404.html",
  "favicon.ico",
  "favicon.svg",
  "apple-touch-icon.png",
]) {
  if (!fs.existsSync(path.join(siteDir, req))) {
    fail(`Missing required output file: ${req}`);
  }
}

const icoPath = path.join(siteDir, "favicon.ico");
if (fs.existsSync(icoPath)) {
  const ico = fs.readFileSync(icoPath);
  if (ico.length < 40 || ico[0] !== 0 || ico[1] !== 0 || ico[2] !== 1 || ico[3] !== 0) {
    fail("favicon.ico does not start with a valid ICO header");
  }
}

// Enforce single-source color palette invariant in assets/css/style.css
const cssPath = path.join(repoRoot, "assets", "css", "style.css");
if (fs.existsSync(cssPath)) {
  const cssNoComments = fs.readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  if (/#[0-9a-fA-F]{3,8}\b/.test(cssNoComments) || /\bhsl\s*\(/i.test(cssNoComments)) {
    fail("assets/css/style.css contains hard-coded hex/hsl colors (use [params.colors] CSS variables)");
  }
}

// Validate _redirects if present
const redirectsPath = path.join(siteDir, "_redirects");
const redirectSources = new Set();
if (fs.existsSync(redirectsPath)) {
  const lines = fs.readFileSync(redirectsPath, "utf8").split(/\r?\n/);
  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const parts = line.split(/\s+/);
    if (parts.length !== 3) {
      fail(`_redirects:${idx + 1}: expected '<from> <to> 301', got '${line}'`);
      return;
    }
    const [from, to, code] = parts;
    if (code !== "301") {
      fail(`_redirects:${idx + 1}: expected explicit 301, got '${code}'`);
    }
    redirectSources.add(from);
    if (!to.startsWith("http://") && !to.startsWith("https://") && !targetExists(to)) {
      fail(`_redirects:${idx + 1}: target '${to}' does not exist in ${siteDir}`);
    }
  });
}

// Validate HTML files
const htmlFiles = walkHtml(siteDir);
if (htmlFiles.length === 0) {
  fail(`No HTML files found under ${siteDir}`);
}

for (const file of htmlFiles) {
  const rel = path.relative(siteDir, file);
  const html = fs.readFileSync(file, "utf8");
  const is404 = path.basename(file) === "404.html";

  const links = parseTags(html, "link");
  const metas = parseTags(html, "meta");

  if (!/<title>[^<]+<\/title>/i.test(html)) {
    fail(`${rel}: missing non-empty <title>`);
  }
  if (!links.some((l) => l.rel === "icon" && l.href === "/favicon.ico")) {
    fail(`${rel}: missing <link rel="icon" href="/favicon.ico">`);
  }
  if (!links.some((l) => l.rel === "icon" && l.href === "/favicon.svg")) {
    fail(`${rel}: missing <link rel="icon" href="/favicon.svg">`);
  }

  const hasNoindex = metas.some(
    (m) => m.name?.toLowerCase() === "robots" && /\bnoindex\b/i.test(m.content || "")
  );
  if (is404 || !isProduction) {
    if (!hasNoindex) {
      fail(`${rel}: expected <meta name="robots" content="noindex"> (${is404 ? "404 page" : "non-production build"})`);
    }
  } else if (hasNoindex) {
    fail(`${rel}: unexpected noindex meta tag in production build`);
  }

  if (!is404) {
    if (!metas.some((m) => m.name?.toLowerCase() === "description" && m.content)) {
      fail(`${rel}: missing meta description`);
    }
    if (!links.some((l) => l.rel === "canonical" && /^https?:\/\//i.test(l.href || ""))) {
      fail(`${rel}: missing absolute canonical link`);
    }
    for (const prop of ["og:title", "og:description", "og:url", "og:image"]) {
      if (!metas.some((m) => m.property?.toLowerCase() === prop && m.content)) {
        fail(`${rel}: missing Open Graph tag ${prop}`);
      }
    }
    const ogImg = metas.find((m) => m.property?.toLowerCase() === "og:image" && m.content);
    if (ogImg) {
      try {
        const ogPath = new URL(ogImg.content).pathname;
        if (!targetExists(ogPath)) {
          fail(`${rel}: og:image target '${ogPath}' does not exist in ${siteDir}`);
        }
      } catch {
        fail(`${rel}: og:image '${ogImg.content}' is not a valid absolute URL`);
      }
    }
    if (!metas.some((m) => m.name?.toLowerCase() === "twitter:image" && m.content)) {
      fail(`${rel}: missing twitter:image meta tag`);
    }
  }

  // Validate JSON-LD blocks (handles quoted or unquoted type=application/ld+json)
  for (const m of html.matchAll(/<script\b[^>]*type=(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (!parsed["@context"] || !parsed["@type"]) {
        fail(`${rel}: JSON-LD missing @context or @type`);
      }
    } catch (err) {
      fail(`${rel}: invalid JSON-LD (${err.message})`);
    }
  }

  // Collect element IDs for in-page anchor checks
  const ids = new Set();
  for (const m of html.matchAll(/\bid=(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/gi)) {
    ids.add(m[1] || m[2] || m[3]);
  }

  // Check internal href/src references (quoted or unquoted)
  for (const m of html.matchAll(/\b(?:href|src)=(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/gi)) {
    const url = m[1] || m[2] || m[3];
    if (
      url.startsWith("http://") ||
      url.startsWith("https://") ||
      url.startsWith("mailto:") ||
      url.startsWith("tel:") ||
      url.startsWith("data:")
    ) {
      continue;
    }
    if (url.startsWith("#")) {
      const frag = url.slice(1);
      if (frag && !ids.has(frag)) {
        fail(`${rel}: broken in-page anchor '${url}'`);
      }
      continue;
    }
    if (url.startsWith("/")) {
      const [pathOnly, frag] = url.split("#");
      if (!targetExists(pathOnly) && !redirectSources.has(pathOnly)) {
        fail(`${rel}: broken internal link '${url}'`);
      } else if (frag) {
        const stripped = pathOnly.replace(/^\//, "");
        const targetHtmlPath = !stripped
          ? path.join(siteDir, "index.html")
          : fs.existsSync(path.join(siteDir, stripped, "index.html"))
            ? path.join(siteDir, stripped, "index.html")
            : path.join(siteDir, stripped);
        if (fs.existsSync(targetHtmlPath) && targetHtmlPath.endsWith(".html")) {
          const targetHtml = fs.readFileSync(targetHtmlPath, "utf8");
          const targetIds = new Set(
            [...targetHtml.matchAll(/\bid=(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/gi)].map(
              (x) => x[1] || x[2] || x[3]
            )
          );
          if (!targetIds.has(frag)) {
            fail(`${rel}: broken cross-page anchor '${url}'`);
          }
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`Site checks failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`Site checks passed (${htmlFiles.length} HTML files, production=${isProduction}).`);
