#!/usr/bin/env node
// Zero-dependency build-time asset preparation for Hugo's auto-generated
// Open Graph / Twitter social preview image and favicon PNGs.
//
// Populates assets/og-gen/ (gitignored) from single-source files:
//   - portrait.jpg          extracted from static/images/schlomo-portrait.svg
//   - circle-mask.png       300x300 anti-aliased circular alpha mask (OG image)
//   - circle-mask-48.png    48x48 anti-aliased circular alpha mask (/favicon.ico & /favicon-48.png for Google Search)
//   - circle-mask-180.png   180x180 anti-aliased circular alpha mask (/apple-touch-icon.png)
//   - ring-mask.png         312x312 anti-aliased circular border ring mask
//   - pixel.png             1x1 opaque pixel for color-filled rectangles in Hugo
//   - font-bold.ttf         system sans-serif bold font (optional; Hugo falls back)
//   - font-regular.ttf      system sans-serif regular font (optional; Hugo falls back)
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outDir = path.join(repoRoot, "assets", "og-gen");
fs.mkdirSync(outDir, { recursive: true });

// --- Minimal zero-dependency RGBA PNG encoder ---
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodeRgbaPng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeCircleMask(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const r = size / 2 - 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      let alpha = 0;
      if (dist <= r - 0.5) alpha = 255;
      else if (dist < r + 0.5) alpha = Math.round((r + 0.5 - dist) * 255);
      const idx = (y * size + x) * 4;
      rgba[idx] = 255;
      rgba[idx + 1] = 255;
      rgba[idx + 2] = 255;
      rgba[idx + 3] = alpha;
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

function makeRingMask(size, thickness) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const rOut = size / 2 - 1;
  const rIn = rOut - thickness;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      let aOut = 0;
      if (dist <= rOut - 0.5) aOut = 1;
      else if (dist < rOut + 0.5) aOut = rOut + 0.5 - dist;
      let aIn = 0;
      if (dist >= rIn + 0.5) aIn = 1;
      else if (dist > rIn - 0.5) aIn = dist - (rIn - 0.5);
      const alpha = Math.round(Math.max(0, Math.min(1, aOut * aIn)) * 255);
      const idx = (y * size + x) * 4;
      rgba[idx] = 255;
      rgba[idx + 1] = 255;
      rgba[idx + 2] = 255;
      rgba[idx + 3] = alpha;
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

// 1. Extract portrait JPEG from static/images/schlomo-portrait.svg
const svgPath = path.join(repoRoot, "static", "images", "schlomo-portrait.svg");
const svgText = fs.readFileSync(svgPath, "utf8");
const m = svgText.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=\s]+)/);
if (!m) {
  console.error(`Could not find embedded JPEG in ${svgPath}`);
  process.exit(1);
}
fs.writeFileSync(path.join(outDir, "portrait.jpg"), Buffer.from(m[1].replace(/\s+/g, ""), "base64"));

// 2. Write 1x1 pixel + circular masks (OG card + 48x48 / 180x180 favicons)
fs.writeFileSync(path.join(outDir, "pixel.png"), encodeRgbaPng(1, 1, Buffer.from([255, 255, 255, 255])));
fs.writeFileSync(path.join(outDir, "circle-mask.png"), makeCircleMask(300));
fs.writeFileSync(path.join(outDir, "circle-mask-48.png"), makeCircleMask(48));
fs.writeFileSync(path.join(outDir, "circle-mask-180.png"), makeCircleMask(180));
fs.writeFileSync(path.join(outDir, "ring-mask.png"), makeRingMask(312, 5));

// 3. Copy a clean system sans-serif font pair if available (build-time only, never shipped)
const fontPairs = [
  ["/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"],
  ["/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf", "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf"],
  ["/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf", "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"],
  ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
  ["/usr/share/fonts/truetype/ubuntu/Ubuntu-B.ttf", "/usr/share/fonts/truetype/ubuntu/Ubuntu-R.ttf"],
  ["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"],
];
for (const [boldSrc, regSrc] of fontPairs) {
  if (fs.existsSync(boldSrc) && fs.existsSync(regSrc)) {
    fs.copyFileSync(boldSrc, path.join(outDir, "font-bold.ttf"));
    fs.copyFileSync(regSrc, path.join(outDir, "font-regular.ttf"));
    break;
  }
}
