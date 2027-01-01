#!/usr/bin/env node
// Zero-dependency post-build verification over public/:
// - Required pages exist (index.html, 404.html)
// - Every HTML page has title, description, favicon, and proper noindex behavior
// - Non-404 pages have canonical + Open Graph tags
// - Internal href/src attributes and in-page #anchor targets resolve
// - static/_redirects uses explicit 301 status codes and valid targets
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

  if (!/<title>[^<]+<\/title>/i.test(html)) {
    fail(`${rel}: missing non-empty <title>`);
  }
  if (!/rel=(?:"icon"|icon)/i.test(html)) {
    fail(`${rel}: missing favicon <link rel="icon">`);
  }

  const hasNoindex = /<meta[^>]+name=(?:"robots"|robots)[^>]+content=(?:"[^"]*noindex[^"]*"|noindex)/i.test(html);
  if (is404 || !isProduction) {
    if (!hasNoindex) {
      fail(`${rel}: expected <meta name="robots" content="noindex"> (${is404 ? "404 page" : "non-production build"})`);
    }
  } else if (hasNoindex) {
    fail(`${rel}: unexpected noindex meta tag in production build`);
  }

  if (!is404) {
    if (!/<meta[^>]+name=(?:"description"|description)[^>]+content="[^"]+"/i.test(html)) {
      fail(`${rel}: missing meta description`);
    }
    if (!/<link[^>]+rel=(?:"canonical"|canonical)[^>]+href="https?:\/\//i.test(html)) {
      fail(`${rel}: missing absolute canonical link`);
    }
    for (const prop of ["og:title", "og:description", "og:url"]) {
      const re = new RegExp(`<meta[^>]+property="${prop}"[^>]+content="[^"]+"`, "i");
      if (!re.test(html)) {
        fail(`${rel}: missing Open Graph tag ${prop}`);
      }
    }
  }

  // Collect element IDs for in-page anchor checks
  const ids = new Set();
  for (const m of html.matchAll(/\bid=(?:"([^"]+)"|([^\s>]+))/gi)) {
    ids.add(m[1] || m[2]);
  }

  // Check internal href/src references
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/gi)) {
    const url = m[1];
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
