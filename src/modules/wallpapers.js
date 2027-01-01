import { extractPaletteFromImageSource } from "./theme.js";
import { WALLPAPER_KEY, readStorage, writeStorage } from "./storage.js";

/**
 * Zero-network procedural M3E expressive mesh/gradient wallpapers.
 * Crisp on any DPI, instant load, and paired with dominant M3E seeds.
 */
export const AMBIENT_WALLPAPERS = [
  {
    id: "aurora-mint",
    name: "Aurora Mint",
    seed: "#3DD68C",
    palette: ["#3DD68C", "#00B8D9", "#7C5CFF"],
    darkCss:
      "radial-gradient(62% 58% at 14% 18%, #1a6b4f 0%, transparent 66%), radial-gradient(54% 62% at 86% 22%, #134e6f 0%, transparent 65%), radial-gradient(65% 58% at 52% 92%, #2c2463 0%, transparent 70%), linear-gradient(145deg, #091512 0%, #0d1720 52%, #11111d 100%)",
    lightCss:
      "radial-gradient(58% 55% at 16% 20%, #a7f3d0 0%, transparent 64%), radial-gradient(54% 58% at 84% 24%, #bae6fd 0%, transparent 65%), radial-gradient(64% 56% at 50% 90%, #ddd6fe 0%, transparent 68%), linear-gradient(145deg, #ecfdf5 0%, #f0f9ff 52%, #f5f3ff 100%)",
  },
  {
    id: "iris-nebula",
    name: "Iris Nebula",
    seed: "#7C5CFF",
    palette: ["#7C5CFF", "#EC4899", "#38BDF8"],
    darkCss:
      "radial-gradient(60% 60% at 20% 18%, #4728a3 0%, transparent 65%), radial-gradient(55% 55% at 84% 78%, #7e1f5e 0%, transparent 65%), radial-gradient(48% 52% at 78% 14%, #154d7a 0%, transparent 62%), linear-gradient(155deg, #0e0b1f 0%, #161029 55%, #120d1d 100%)",
    lightCss:
      "radial-gradient(58% 56% at 18% 18%, #c4b5fd 0%, transparent 64%), radial-gradient(52% 54% at 84% 78%, #fbcfe8 0%, transparent 65%), radial-gradient(50% 50% at 78% 16%, #bae6fd 0%, transparent 62%), linear-gradient(155deg, #f5f3ff 0%, #fdf2f8 55%, #f0f9ff 100%)",
  },
  {
    id: "sunset-bloom",
    name: "Sunset Bloom",
    seed: "#FF6B5B",
    palette: ["#FF6B5B", "#F59E0B", "#EC4899"],
    darkCss:
      "radial-gradient(62% 56% at 16% 24%, #8f2d22 0%, transparent 66%), radial-gradient(56% 60% at 84% 28%, #8a4b0d 0%, transparent 66%), radial-gradient(60% 54% at 54% 92%, #6d1f4e 0%, transparent 68%), linear-gradient(150deg, #1b0d0c 0%, #1f140d 50%, #180c15 100%)",
    lightCss:
      "radial-gradient(58% 56% at 18% 22%, #fecaca 0%, transparent 64%), radial-gradient(56% 58% at 84% 24%, #fde68a 0%, transparent 64%), radial-gradient(60% 54% at 52% 92%, #fbcfe8 0%, transparent 68%), linear-gradient(150deg, #fff5f5 0%, #fffbeb 52%, #fdf2f8 100%)",
  },
  {
    id: "ocean-glass",
    name: "Ocean Glass",
    seed: "#00B8D9",
    palette: ["#00B8D9", "#3DD68C", "#2563EB"],
    darkCss:
      "radial-gradient(64% 58% at 18% 20%, #0d5e73 0%, transparent 66%), radial-gradient(54% 58% at 86% 24%, #154385 0%, transparent 66%), radial-gradient(58% 52% at 48% 88%, #0f5c4e 0%, transparent 68%), linear-gradient(160deg, #07141a 0%, #091724 55%, #071717 100%)",
    lightCss:
      "radial-gradient(60% 56% at 18% 20%, #a5f3fc 0%, transparent 64%), radial-gradient(54% 56% at 86% 24%, #bfdbfe 0%, transparent 64%), radial-gradient(58% 52% at 48% 88%, #a7f3d0 0%, transparent 68%), linear-gradient(160deg, #ecfeff 0%, #eff6ff 55%, #ecfdf5 100%)",
  },
  {
    id: "velvet-dusk",
    name: "Velvet Dusk",
    seed: "#EC4899",
    palette: ["#EC4899", "#8E44EC", "#F59E0B"],
    darkCss:
      "radial-gradient(60% 58% at 22% 24%, #821d54 0%, transparent 66%), radial-gradient(58% 56% at 80% 72%, #4a1f82 0%, transparent 66%), radial-gradient(46% 48% at 80% 16%, #753e12 0%, transparent 62%), linear-gradient(145deg, #170a14 0%, #150c1f 52%, #190e10 100%)",
    lightCss:
      "radial-gradient(58% 56% at 20% 24%, #fbcfe8 0%, transparent 64%), radial-gradient(56% 54% at 80% 72%, #e9d5ff 0%, transparent 64%), radial-gradient(46% 48% at 80% 18%, #fde68a 0%, transparent 62%), linear-gradient(145deg, #fdf2f8 0%, #faf5ff 52%, #fffbeb 100%)",
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    seed: "#F59E0B",
    palette: ["#F59E0B", "#2E9E5B", "#FF6B5B"],
    darkCss:
      "radial-gradient(62% 58% at 24% 20%, #7c4d08 0%, transparent 66%), radial-gradient(56% 56% at 82% 76%, #185936 0%, transparent 66%), radial-gradient(52% 50% at 82% 20%, #7a2d1d 0%, transparent 64%), linear-gradient(155deg, #181308 0%, #13180f 55%, #1a100c 100%)",
    lightCss:
      "radial-gradient(60% 56% at 24% 20%, #fde68a 0%, transparent 64%), radial-gradient(54% 56% at 82% 76%, #bbf7d0 0%, transparent 64%), radial-gradient(50% 48% at 82% 20%, #fed7aa 0%, transparent 64%), linear-gradient(155deg, #fffbeb 0%, #f0fdf4 55%, #fff7ed 100%)",
  },
];

export function getAmbientWallpaper(id) {
  return AMBIENT_WALLPAPERS.find((w) => w.id === id) ?? AMBIENT_WALLPAPERS[0];
}

/**
 * Downscales an uploaded wallpaper image for localStorage AND extracts its
 * dominant M3E colour palette via QuantizerCelebi/Score in a single bitmap pass.
 */
export async function processWallpaperFile(file, fallbackHex = "#3DD68C") {
  const bitmap = await createImageBitmap(file);
  try {
    const extractedColors = await extractPaletteFromImageSource(bitmap, fallbackHex);

    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length < 3_500_000) {
        return { dataUrl, extractedColors };
      }
    }
    throw new Error("Image too large");
  } finally {
    bitmap.close();
  }
}

export function getStoredWallpaperImage() {
  return readStorage(WALLPAPER_KEY);
}

export function saveStoredWallpaperImage(dataUrl) {
  return writeStorage(WALLPAPER_KEY, dataUrl);
}

/**
 * Resolves the effective theme seed colour considering `autoWallpaperColor`
 * and active wallpaper mode (image or procedural ambient mesh).
 */
export function resolveEffectiveSeedColor(settings) {
  if (!settings.autoWallpaperColor) return settings.color;

  if (settings.wallpaper === "ambient") {
    const preset = getAmbientWallpaper(settings.wallpaperPreset);
    return preset.seed;
  }

  if (settings.wallpaper === "image" && settings.wallpaperExtractedColors?.length) {
    const idx = Math.min(
      settings.wallpaperExtractedIndex ?? 0,
      settings.wallpaperExtractedColors.length - 1,
    );
    return settings.wallpaperExtractedColors[idx] ?? settings.color;
  }

  return settings.color;
}

/**
 * Applies the active wallpaper layer (none / procedural ambient mesh / custom image)
 * along with blur and dim scrim variables.
 */
export function applyWallpaperLayer(themeEl, wallpaperEl, settings, isDark) {
  const image = settings.wallpaper === "image" ? getStoredWallpaperImage() : null;
  const isImage = settings.wallpaper === "image" && Boolean(image);
  const isAmbient = settings.wallpaper === "ambient";

  themeEl.classList.toggle("nt-has-wallpaper", isImage);
  themeEl.classList.toggle("nt-has-ambient", isAmbient);
  themeEl.style.setProperty("--nt-dim", String((settings.wallpaperDim ?? 40) / 100));
  themeEl.style.setProperty("--nt-blur", `${settings.wallpaperBlur ?? 0}px`);

  if (isImage) {
    wallpaperEl.style.backgroundImage = `url("${image}")`;
    wallpaperEl.dataset.kind = "image";
  } else if (isAmbient) {
    const preset = getAmbientWallpaper(settings.wallpaperPreset);
    wallpaperEl.style.backgroundImage = isDark ? preset.darkCss : preset.lightCss;
    wallpaperEl.dataset.kind = "ambient";
  } else {
    wallpaperEl.style.backgroundImage = "";
    wallpaperEl.dataset.kind = "none";
  }

  return { isImage, isAmbient };
}
