#!/usr/bin/env node
// Zero-dependency post-build verification over public/:
// - Required pages exist (index.html, 404.html)
// - Every HTML page has title, description, favicon, and proper noindex behavior
// - Non-404 pages have canonical + Open Graph tags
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

for (const req of ["index.html", "404.html"]) {
  if (!fs.existsSync(path.join(siteDir, req))) {
    fail(`Missing required output file: ${req}`);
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
  if (!links.some((l) => l.rel === "icon" && l.href)) {
    fail(`${rel}: missing favicon <link rel="icon">`);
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
      if (!targetExists(url) && !redirectSources.has(url)) {
        fail(`${rel}: broken internal link '${url}'`);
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
