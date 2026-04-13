// Generates the She Sells PWA icon set from public/brand/shesells-wordmark.png.
// Run: node scripts/generate-icons.mjs
//
// Strategy:
//   1. Read source wordmark (burgundy on white).
//   2. Build a mask: pixels darker than threshold = wordmark, else background.
//   3. Tint the masked region cream.
//   4. Composite onto a burgundy square background.
//   5. Two layouts:
//        - "regular": wordmark fills ~80% width, used for favicon/apple-touch.
//        - "maskable": wordmark fills ~62% width (inside the safe zone),
//                      used for Android adaptive icons.

import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const SRC = resolve(ROOT, "public/brand/shesells-wordmark.png");
const OUT = resolve(ROOT, "public/icons");

const BURGUNDY = { r: 0x59, g: 0x1c, b: 0x19 };
const CREAM = { r: 0xfd, g: 0xf3, b: 0xe7 };

await mkdir(OUT, { recursive: true });

async function buildTintedWordmark(targetWidth) {
  // Trim transparent/white edges, then resize to targetWidth.
  const trimmed = await sharp(SRC)
    .ensureAlpha()
    .trim({ background: { r: 255, g: 255, b: 255, alpha: 1 }, threshold: 10 })
    .toBuffer();

  const resized = await sharp(trimmed)
    .resize({ width: targetWidth, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();

  const { data, info } = await sharp(resized)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Build a fresh RGBA buffer: cream where source is dark, transparent elsewhere.
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    // Darkness score from luminance (lower = darker = part of wordmark).
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const isInk = a > 30 && lum < 200;
    if (isInk) {
      out[i] = CREAM.r;
      out[i + 1] = CREAM.g;
      out[i + 2] = CREAM.b;
      // Soft alpha based on darkness for anti-aliasing.
      const t = Math.max(0, Math.min(1, (200 - lum) / 200));
      out[i + 3] = Math.round(a * t);
    } else {
      out[i + 3] = 0;
    }
  }

  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
}

async function buildIcon({ size, wordmarkRatio, outFile }) {
  const wordmarkWidth = Math.round(size * wordmarkRatio);
  const wordmark = await buildTintedWordmark(wordmarkWidth);
  const meta = await sharp(wordmark).metadata();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: BURGUNDY.r, g: BURGUNDY.g, b: BURGUNDY.b, alpha: 1 },
    },
  })
    .composite([
      {
        input: wordmark,
        left: Math.round((size - meta.width) / 2),
        top: Math.round((size - meta.height) / 2),
      },
    ])
    .png()
    .toFile(resolve(OUT, outFile));

  console.log(`✓ ${outFile}  (${size}px, wordmark ${Math.round(wordmarkRatio * 100)}%)`);
}

// Regular icons
await buildIcon({ size: 192, wordmarkRatio: 0.8, outFile: "icon-192.png" });
await buildIcon({ size: 512, wordmarkRatio: 0.8, outFile: "icon-512.png" });

// Maskable (safe zone is inner 80%, so wordmark sits at ~62% to leave breathing room)
await buildIcon({ size: 192, wordmarkRatio: 0.62, outFile: "icon-maskable-192.png" });
await buildIcon({ size: 512, wordmarkRatio: 0.62, outFile: "icon-maskable-512.png" });

// Apple touch icon (no transparency, full bleed bg)
await buildIcon({ size: 180, wordmarkRatio: 0.78, outFile: "apple-touch-icon.png" });

// Favicon (32px PNG — modern browsers prefer SVG/PNG over .ico)
await buildIcon({ size: 32, wordmarkRatio: 0.86, outFile: "favicon-32.png" });
await buildIcon({ size: 16, wordmarkRatio: 0.9, outFile: "favicon-16.png" });

// Simple SVG favicon (vector, scales perfectly in tabs)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#591c19"/>
  <text x="32" y="42" font-family="Georgia, serif" font-size="34" font-style="italic" font-weight="700" text-anchor="middle" fill="#fdf3e7">S</text>
</svg>`;
await writeFile(resolve(ROOT, "public/favicon.svg"), svg);
console.log("✓ favicon.svg");

console.log("\nAll icons written to public/icons/ and public/favicon.svg");
