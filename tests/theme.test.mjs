import test from "node:test";
import assert from "node:assert/strict";
import {
  AXIS_SWATCHES,
  decodeThemeCode,
  encodeThemeCode,
  extractPaletteFromRgba,
  generatePalette,
} from "../src/modules/theme.js";
import {
  AMBIENT_WALLPAPERS,
  resolveEffectiveSeedColor,
} from "../src/modules/wallpapers.js";

test("generatePalette produces valid M3E 2025 colour tokens for all 5 variants in light and dark modes", () => {
  const variants = ["expressive", "vibrant", "tonal-spot", "fidelity", "monochrome"];
  for (const variant of variants) {
    for (const isDark of [false, true]) {
      const palette = generatePalette("#7C5CFF", variant, isDark);
      assert.match(palette["--md-sys-color-primary"], /^#[0-9a-f]{6}$/i);
      assert.match(palette["--md-sys-color-surface"], /^#[0-9a-f]{6}$/i);
      assert.match(palette["--md-sys-color-primary-container"], /^#[0-9a-f]{6}$/i);
      assert.match(palette["--md-sys-color-tertiary-container"], /^#[0-9a-f]{6}$/i);
      assert.match(palette["--md-sys-color-surface-container-high"], /^#[0-9a-f]{6}$/i);
    }
  }

  // Expressive & monochrome should produce distinct primary colours for a vivid seed
  const expressive = generatePalette("#FF6B5B", "expressive", true);
  const monochrome = generatePalette("#FF6B5B", "monochrome", true);
  assert.notEqual(expressive["--md-sys-color-primary"], monochrome["--md-sys-color-primary"]);
});

test("AXIS_SWATCHES includes curated vibrant presets", () => {
  assert.ok(AXIS_SWATCHES.length >= 8);
  const names = AXIS_SWATCHES.map((s) => s.name);
  assert.ok(names.includes("Tempo Mint"));
  assert.ok(names.includes("Aperture Iris"));
  assert.ok(names.includes("Sunset Coral"));
});

test("extractPaletteFromRgba extracts dominant vivid seed using QuantizerCelebi + Score", () => {
  // Create a 32x32 synthetic vivid coral/orange image buffer (R=250, G=95, B=75)
  const pixels = new Uint8ClampedArray(32 * 32 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 250;
    pixels[i + 1] = 95;
    pixels[i + 2] = 75;
    pixels[i + 3] = 255;
  }

  const extracted = extractPaletteFromRgba(pixels, { desired: 4, fallbackHex: "#3DD68C" });
  assert.ok(extracted.length >= 1);
  assert.match(extracted[0], /^#[0-9A-F]{6}$/);
  // Dominant red channel should strongly exceed blue channel
  const r = parseInt(extracted[0].slice(1, 3), 16);
  const b = parseInt(extracted[0].slice(5, 7), 16);
  assert.ok(r > 200 && b < 120, `Expected warm coral seed, got ${extracted[0]}`);
});

test("extractPaletteFromRgba falls back cleanly when image is transparent", () => {
  const transparent = new Uint8ClampedArray(16 * 4); // all zeros
  const extracted = extractPaletteFromRgba(transparent, { fallbackHex: "#00B8D9" });
  assert.deepEqual(extracted, ["#00B8D9"]);
});

test("resolveEffectiveSeedColor harmonizes with ambient and uploaded wallpapers when enabled", () => {
  const ambient = AMBIENT_WALLPAPERS.find((w) => w.id === "iris-nebula");
  assert.equal(
    resolveEffectiveSeedColor({
      color: "#3DD68C",
      wallpaper: "ambient",
      wallpaperPreset: "iris-nebula",
      autoWallpaperColor: true,
    }),
    ambient.seed,
  );

  assert.equal(
    resolveEffectiveSeedColor({
      color: "#3DD68C",
      wallpaper: "image",
      wallpaperExtractedColors: ["#EC4899", "#00B8D9"],
      wallpaperExtractedIndex: 1,
      autoWallpaperColor: true,
    }),
    "#00B8D9",
  );

  assert.equal(
    resolveEffectiveSeedColor({
      color: "#3DD68C",
      wallpaper: "image",
      wallpaperExtractedColors: ["#EC4899"],
      wallpaperExtractedIndex: 0,
      autoWallpaperColor: false,
    }),
    "#3DD68C",
  );
});

test("encodeThemeCode and decodeThemeCode round-trip complete visual themes", () => {
  const code = encodeThemeCode({
    color: "#7C3AED",
    variant: "expressive",
    clockShape: "9-sided-cookie",
    wallpaper: "ambient",
    wallpaperPreset: "aurora-mint",
    scheme: "dark",
  });
  assert.equal(code, "nt-m3e:7c3aed:expressive:9-sided-cookie:aurora-mint:dark");

  const decoded = decodeThemeCode(code);
  assert.deepEqual(decoded, {
    color: "#7C3AED",
    variant: "expressive",
    clockShape: "9-sided-cookie",
    wallpaper: "ambient",
    wallpaperPreset: "aurora-mint",
    scheme: "dark",
    autoWallpaperColor: false,
  });

  // Non-ambient wallpaper encodes as "none"
  const noneCode = encodeThemeCode({
    color: "#3DD68C",
    variant: "tonal-spot",
    clockShape: "gem",
    wallpaper: "image",
    scheme: "light",
  });
  assert.equal(noneCode, "nt-m3e:3dd68c:tonal-spot:gem:none:light");
  assert.deepEqual(decodeThemeCode(noneCode), {
    color: "#3DD68C",
    variant: "tonal-spot",
    clockShape: "gem",
    wallpaper: "none",
    scheme: "light",
    autoWallpaperColor: false,
  });
});

test("decodeThemeCode rejects malformed or unsupported theme codes cleanly", () => {
  assert.equal(decodeThemeCode(""), null);
  assert.equal(decodeThemeCode(null), null);
  assert.equal(decodeThemeCode("bad-prefix:7c3aed:expressive:9-sided-cookie:aurora-mint:dark"), null);
  assert.equal(decodeThemeCode("nt-m3e:7c3aed:expressive"), null);
  assert.equal(decodeThemeCode("nt-m3e:zzzzzz:expressive:9-sided-cookie:aurora-mint:dark"), null);
  assert.equal(decodeThemeCode("nt-m3e:7c3aed:unknown-var:9-sided-cookie:aurora-mint:dark"), null);
  assert.equal(decodeThemeCode("nt-m3e:7c3aed:expressive:banana:aurora-mint:dark"), null);
  assert.equal(decodeThemeCode("nt-m3e:7c3aed:expressive:9-sided-cookie:unknown-wp:dark"), null);
  assert.equal(decodeThemeCode("nt-m3e:7c3aed:expressive:9-sided-cookie:aurora-mint:neon"), null);
});
