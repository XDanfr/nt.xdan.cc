import {
  Hct,
  MaterialDynamicColors,
  QuantizerCelebi,
  SchemeExpressive,
  SchemeFidelity,
  SchemeMonochrome,
  SchemeTonalSpot,
  SchemeVibrant,
  Score,
  argbFromHex,
  argbFromRgb,
  hexFromArgb,
} from "@material/material-color-utilities";
import {
  DEFAULTS,
  VALID_CLOCK_SHAPE_IDS,
  VALID_SCHEMES,
  VALID_VARIANTS,
  WALLPAPER_PRESET_IDS,
} from "./storage.js";

/**
 * Curated vibrant Axis seed presets tuned for M3 Expressive tonal palettes.
 */
export const AXIS_SWATCHES = [
  { id: "tempo-mint", name: "Tempo Mint", hex: "#3DD68C" },
  { id: "aperture-iris", name: "Aperture Iris", hex: "#7C5CFF" },
  { id: "sunset-coral", name: "Sunset Coral", hex: "#FF6B5B" },
  { id: "ocean-cyan", name: "Ocean Cyan", hex: "#00B8D9" },
  { id: "royal-violet", name: "Royal Violet", hex: "#8E44EC" },
  { id: "rose-quartz", name: "Rose Quartz", hex: "#EC4899" },
  { id: "amber-honey", name: "Amber Honey", hex: "#F59E0B" },
  { id: "forest", name: "Forest", hex: "#2E9E5B" },
];

export const SCHEME_CONSTRUCTORS = {
  expressive: SchemeExpressive,
  vibrant: SchemeVibrant,
  "tonal-spot": SchemeTonalSpot,
  fidelity: SchemeFidelity,
  monochrome: SchemeMonochrome,
};

const dynamicColors = new MaterialDynamicColors();
const colorRoles = [
  ...dynamicColors.allColors,
  dynamicColors.surfaceVariant(),
  dynamicColors.shadow(),
  dynamicColors.scrim(),
  dynamicColors.surfaceTint(),
];

/**
 * Generates all M3 Expressive CSS custom properties (`--md-sys-color-*`) for a
 * given seed hex colour, scheme variant, and dark/light mode using the 2025 spec.
 */
export function generatePalette(seedHex, variant = "expressive", isDark = false, contrastLevel = 0) {
  const Scheme = SCHEME_CONSTRUCTORS[variant] ?? SchemeExpressive;
  const hct = Hct.fromInt(argbFromHex(seedHex));
  const scheme = new Scheme(hct, isDark, contrastLevel, "2025");
  const roles = {};
  for (const role of colorRoles) {
    const cssVar = `--md-sys-color-${role.name.replace(/_/g, "-").toLowerCase()}`;
    roles[cssVar] = hexFromArgb(role.getArgb(scheme));
  }
  return roles;
}

/**
 * Extracts ranked seed hex colours from raw RGBA pixel bytes (Uint8ClampedArray / number[])
 * using MCU's QuantizerCelebi + Score pipeline.
 */
export function extractPaletteFromRgba(rgbaBytes, options = {}) {
  const {
    maxColors = 128,
    desired = 4,
    fallbackHex = "#3DD68C",
    stride = 1,
  } = options;

  const pixels = [];
  const step = Math.max(1, stride) * 4;
  for (let i = 0; i + 3 < rgbaBytes.length; i += step) {
    const alpha = rgbaBytes[i + 3];
    if (alpha < 200) continue;
    pixels.push(argbFromRgb(rgbaBytes[i], rgbaBytes[i + 1], rgbaBytes[i + 2]));
  }

  if (pixels.length === 0) {
    return [fallbackHex.toUpperCase()];
  }

  const quantized = QuantizerCelebi.quantize(pixels, maxColors);
  const scored = Score.score(quantized, {
    desired,
    fallbackColorARGB: argbFromHex(fallbackHex),
    filter: true,
  });

  const unique = [];
  for (const argb of scored) {
    const hex = hexFromArgb(argb).toUpperCase();
    if (!unique.includes(hex)) unique.push(hex);
  }
  return unique.length ? unique : [fallbackHex.toUpperCase()];
}

/**
 * Extracts dominant seed palette from an ImageBitmap, HTMLImageElement, or data URL
 * by downsampling onto a tiny 96x96 offscreen canvas for fast (<15ms) quantization.
 */
export async function extractPaletteFromImageSource(source, fallbackHex = "#3DD68C") {
  let bitmap = source;
  let shouldClose = false;

  if (typeof source === "string") {
    const response = await fetch(source);
    const blob = await response.blob();
    bitmap = await createImageBitmap(blob);
    shouldClose = true;
  } else if (source instanceof Blob) {
    bitmap = await createImageBitmap(source);
    shouldClose = true;
  }

  try {
    const size = 96;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    return extractPaletteFromRgba(data, { desired: 4, fallbackHex });
  } finally {
    if (shouldClose && bitmap?.close) bitmap.close();
  }
}

/**
 * Applies computed M3E dynamic palette tokens onto the `<m3e-theme>` element
 * and synchronises `data-scheme` and `data-motion` attributes.
 */
export function applyThemeTokens(themeEl, { seedColor, variant, scheme, isDark, density, motionScheme, fontFamily }) {
  themeEl.setAttribute("color", seedColor);
  themeEl.setAttribute("scheme", scheme);
  // m3e-theme 2.5.14 maps standard variants internally; we pass a valid base and override all tokens below.
  themeEl.setAttribute("variant", variant === "fidelity" || variant === "monochrome" ? "tonal-spot" : variant);
  themeEl.setAttribute("motion", motionScheme === "expressive" ? "expressive" : "standard");
  themeEl.dataset.density = density;
  themeEl.dataset.motion = motionScheme;
  themeEl.dataset.mode = isDark ? "dark" : "light";
  themeEl.style.setProperty("--nt-font", `"${fontFamily}"`);

  const palette = generatePalette(seedColor, variant, isDark);
  for (const [token, hex] of Object.entries(palette)) {
    themeEl.style.setProperty(token, hex);
  }
  return palette;
}

export const THEME_CODE_PREFIX = "nt-m3e";

/**
 * Encodes the active visual theme configuration into a compact, shareable string:
 * `nt-m3e:<hex>:<variant>:<clockShape>:<wallpaperOrPreset>:<scheme>`
 */
export function encodeThemeCode(settings, effectiveColor) {
  const rawHex = typeof effectiveColor === "string" && /^#[\da-f]{6}$/i.test(effectiveColor)
    ? effectiveColor
    : typeof settings?.color === "string" && /^#[\da-f]{6}$/i.test(settings.color)
      ? settings.color
      : DEFAULTS.color;
  const hex = rawHex.replace(/^#/, "").toLowerCase();
  const variant = VALID_VARIANTS.includes(settings?.variant) ? settings.variant : DEFAULTS.variant;
  const clockShape = VALID_CLOCK_SHAPE_IDS.has(settings?.clockShape) ? settings.clockShape : DEFAULTS.clockShape;
  const wallpaperToken =
    settings?.wallpaper === "ambient" && WALLPAPER_PRESET_IDS.includes(settings?.wallpaperPreset)
      ? settings.wallpaperPreset
      : "none";
  const scheme = VALID_SCHEMES.includes(settings?.scheme) ? settings.scheme : DEFAULTS.scheme;

  return `${THEME_CODE_PREFIX}:${hex}:${variant}:${clockShape}:${wallpaperToken}:${scheme}`;
}

/**
 * Decodes and validates a shareable theme code into a settings patch object.
 * Returns `null` when the input is malformed or contains unsupported values.
 */
export function decodeThemeCode(rawCode) {
  if (typeof rawCode !== "string") return null;
  const trimmed = rawCode.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(":");
  if (parts.length !== 6) return null;

  const [prefix, rawHex, rawVariant, rawShape, rawWallpaper, rawScheme] = parts;
  if (prefix.toLowerCase() !== THEME_CODE_PREFIX) return null;

  const hexMatch = /^#?([0-9a-f]{6})$/i.exec(rawHex);
  if (!hexMatch) return null;
  const color = `#${hexMatch[1].toUpperCase()}`;

  const variant = rawVariant.toLowerCase();
  if (!VALID_VARIANTS.includes(variant)) return null;

  const clockShape = rawShape.toLowerCase();
  if (!VALID_CLOCK_SHAPE_IDS.has(clockShape)) return null;

  const wp = rawWallpaper.toLowerCase();
  if (wp !== "none" && !WALLPAPER_PRESET_IDS.includes(wp)) return null;

  const scheme = rawScheme.toLowerCase();
  if (!VALID_SCHEMES.includes(scheme)) return null;

  const patch = {
    color,
    variant,
    clockShape,
    wallpaper: wp === "none" ? "none" : "ambient",
    scheme,
    autoWallpaperColor: false,
  };
  if (wp !== "none") {
    patch.wallpaperPreset = wp;
  }
  return patch;
}
