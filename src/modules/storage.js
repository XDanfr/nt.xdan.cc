export const STORAGE_KEY = "xdan:newtab";
export const WALLPAPER_KEY = "xdan:newtab:wallpaper";
export const WEATHER_CACHE_KEY = "xdan:newtab:weather";
export const SCHEMA_VERSION = 2;

export const VALID_SCHEMES = ["auto", "light", "dark"];
export const VALID_VARIANTS = ["expressive", "vibrant", "tonal-spot", "fidelity", "monochrome"];
export const VALID_DENSITIES = ["cozy", "balanced", "compact"];
export const VALID_MOTION_SCHEMES = ["expressive", "calm"];
export const VALID_WALLPAPER_MODES = ["none", "ambient", "image"];
export const VALID_CLOCK_STYLES = ["digital", "analogue"];
export const VALID_SHORTCUT_TONES = ["auto", "primary", "secondary", "tertiary", "surface"];
export const VALID_WEATHER_UNITS = ["c", "f"];
export const VALID_POMODORO_MODES = ["focus", "short", "long"];

export const ENGINES = {
  google: { name: "Google", url: "https://www.google.com/search?q=", bang: "g" },
  duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=", bang: "d" },
  bing: { name: "Bing", url: "https://www.bing.com/search?q=", bang: "b" },
  brave: { name: "Brave", url: "https://search.brave.com/search?q=", bang: "br" },
};

export const FONTS = {
  outfit: ["Outfit", null],
  manrope: ["Manrope", "Manrope:wght@400..800"],
  comfortaa: ["Comfortaa", "Comfortaa:wght@400..700"],
  rubik: ["Rubik", "Rubik:wght@400..800"],
};

export const CLOCK_SHAPES = [
  { id: "9-sided-cookie", label: "Cookie 9" },
  { id: "4-leaf-clover", label: "Clover 4" },
  { id: "soft-burst", label: "Soft Burst" },
  { id: "sunny", label: "Sunny" },
  { id: "flower", label: "Flower" },
  { id: "gem", label: "Gem" },
  { id: "pill", label: "Pill" },
  { id: "arch", label: "Arch" },
  { id: "puffy", label: "Puffy" },
  { id: "7-sided-cookie", label: "Cookie 7" },
  { id: "8-leaf-clover", label: "Clover 8" },
  { id: "puffy-diamond", label: "Diamond" },
];

export const VALID_CLOCK_SHAPE_IDS = new Set(CLOCK_SHAPES.map((s) => s.id));

export const WALLPAPER_PRESET_IDS = [
  "aurora-mint",
  "iris-nebula",
  "sunset-bloom",
  "ocean-glass",
  "velvet-dusk",
  "golden-hour",
];

export const WORLD_CLOCK_ZONES = [
  { id: "UTC", label: "UTC" },
  { id: "America/New_York", label: "New York" },
  { id: "Europe/London", label: "London" },
  { id: "Asia/Tokyo", label: "Tokyo" },
  { id: "Australia/Sydney", label: "Sydney" },
  { id: "America/Los_Angeles", label: "Los Angeles" },
  { id: "Europe/Berlin", label: "Berlin" },
  { id: "Asia/Singapore", label: "Singapore" },
];

export const MAX_WORLD_CLOCKS = 4;

export function isValidTimeZone(tz) {
  if (typeof tz !== "string" || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export const DEFAULTS = {
  schemaVersion: SCHEMA_VERSION,
  color: "#3DD68C",
  scheme: "auto",
  variant: "expressive",
  density: "balanced",
  engine: "google",
  font: "outfit",
  name: "",
  hour24: true,
  clockStyle: "digital",
  clockShape: "9-sided-cookie",
  morphOnMinute: true,
  showClock: true,
  showSeconds: false,
  showDate: true,
  showGreeting: true,
  showShortcuts: true,
  showFocusWidget: true,
  showNotesWidget: false,
  showTasks: false,
  showWeather: false,
  seasonalTouches: false,
  seasonalPeriod: "",
  showWorldClocks: false,
  worldClockZones: ["UTC", "America/New_York", "Europe/London", "Asia/Tokyo"],
  weatherCity: "",
  weatherUnit: "c",
  motion: true,
  motionScheme: "expressive",
  suggestions: false,
  voice: false,
  wallpaper: "none",
  wallpaperPreset: "aurora-mint",
  wallpaperDim: 40,
  wallpaperBlur: 0,
  autoWallpaperColor: true,
  wallpaperExtractedColors: [],
  wallpaperExtractedIndex: 0,
  activeGroup: "all",
  pomodoro: {
    mode: "focus",
    focusMins: 25,
    shortMins: 5,
    longMins: 15,
    sessions: 0,
    remainingSec: 25 * 60,
    running: false,
    endAt: null,
  },
  scratchpad: "",
  tasks: [],
  shortcuts: [
    { name: "YouTube", url: "https://youtube.com", group: "Media", icon: "", tone: "tertiary" },
    { name: "GitHub", url: "https://github.com", group: "Dev", icon: "", tone: "primary" },
    { name: "Gmail", url: "https://mail.google.com", group: "Work", icon: "", tone: "secondary" },
    { name: "Reddit", url: "https://reddit.com", group: "Media", icon: "", tone: "auto" },
    { name: "XDan", url: "https://xdan.cc", group: "Dev", icon: "", tone: "primary" },
  ],
};

export const SEASONAL_PERIOD_RE = /^\d{4}-(dec|off)$/;

export function getSeasonalPeriod(date = new Date()) {
  const year = date.getFullYear();
  return date.getMonth() === 11 ? `${year}-dec` : `${year}-off`;
}

export function resolveSeasonalSnow(settings, date = new Date()) {
  const period = getSeasonalPeriod(date);
  const storedPeriod = typeof settings?.seasonalPeriod === "string" ? settings.seasonalPeriod : "";
  if (storedPeriod !== period) {
    return {
      enabled: period.endsWith("-dec"),
      period,
      changed: true,
    };
  }
  return {
    enabled: Boolean(settings?.seasonalTouches),
    period,
    changed: false,
  };
}

export function normaliseUrl(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitiseHex(hex) {
  return typeof hex === "string" && /^#[\da-f]{6}$/i.test(hex) ? hex.toUpperCase() : null;
}

function sanitiseShortcut(item) {
  const url = normaliseUrl(item?.url ?? "");
  if (!url) return null;
  const name = String(item?.name ?? "").trim().slice(0, 24) || new URL(url).hostname.replace(/^www\./, "").slice(0, 24);
  const group = String(item?.group ?? "").trim().slice(0, 18);
  const icon = String(item?.icon ?? "").trim().slice(0, 4);
  const tone = VALID_SHORTCUT_TONES.includes(item?.tone) ? item.tone : "auto";
  return { name, url, group, icon, tone };
}

function sanitiseTask(item, index) {
  if (!item || typeof item !== "object") return null;
  const text = String(item.text ?? "").trim().slice(0, 120);
  if (!text) return null;
  const rawId = String(item.id ?? "").trim().slice(0, 48);
  const id = rawId || `task-${index + 1}`;
  return { id, text, done: Boolean(item.done) };
}

function sanitisePomodoro(raw) {
  const base = structuredClone(DEFAULTS.pomodoro);
  if (!raw || typeof raw !== "object") return base;
  base.mode = VALID_POMODORO_MODES.includes(raw.mode) ? raw.mode : base.mode;
  base.focusMins = clampInt(raw.focusMins, 1, 90, base.focusMins);
  base.shortMins = clampInt(raw.shortMins, 1, 30, base.shortMins);
  base.longMins = clampInt(raw.longMins, 5, 60, base.longMins);
  base.sessions = clampInt(raw.sessions, 0, 999, 0);
  const modeMins = base.mode === "short" ? base.shortMins : base.mode === "long" ? base.longMins : base.focusMins;
  base.remainingSec = clampInt(raw.remainingSec, 0, 90 * 60, modeMins * 60);
  base.running = Boolean(raw.running);
  base.endAt = typeof raw.endAt === "number" && Number.isFinite(raw.endAt) ? raw.endAt : null;
  if (!base.running) base.endAt = null;
  return base;
}

/**
 * Migrates raw v1 or v2 settings payloads (from localStorage or exported JSON)
 * into a validated v2 settings object with 100% backward compatibility.
 */
export function migrateSettings(payload) {
  if (!payload || typeof payload !== "object") {
    return structuredClone(DEFAULTS);
  }

  // Unwrap export envelope ({ app: "xdan-newtab", version: 1|2, settings: {...} })
  const isEnvelope = payload.settings && typeof payload.settings === "object";
  const detectedVersion = isEnvelope
    ? Number(payload.version ?? payload.settings.schemaVersion ?? 1)
    : Number(payload.schemaVersion ?? 1);
  const raw = isEnvelope ? { ...payload.settings } : { ...payload };

  // v1 -> v2 migration rules
  if (detectedVersion < 2) {
    // Legacy v1 used boolean `motion`; map into `motionScheme` cleanly
    if (typeof raw.motion === "boolean" && !raw.motionScheme) {
      raw.motionScheme = raw.motion ? "expressive" : "calm";
    }
    // Preserve v1 users' explicit choice of default mint #77DD77 and vibrant variant if set
    if (typeof raw.color === "string" && sanitiseHex(raw.color)) {
      raw.color = raw.color.toUpperCase();
    }
    // v1 did not have widgets; keep Focus widget subtly enabled only for fresh installs,
    // or respect explicit flags if provided
    if (typeof raw.showFocusWidget !== "boolean") {
      raw.showFocusWidget = DEFAULTS.showFocusWidget;
    }
    raw.schemaVersion = SCHEMA_VERSION;
  }

  return sanitiseSettings(raw);
}

export function sanitiseSettings(raw) {
  const result = structuredClone(DEFAULTS);
  if (!raw || typeof raw !== "object") return result;

  // Copy matching primitive fields
  for (const key of Object.keys(DEFAULTS)) {
    if (
      key === "shortcuts" ||
      key === "tasks" ||
      key === "worldClockZones" ||
      key === "pomodoro" ||
      key === "wallpaperExtractedColors" ||
      key === "schemaVersion"
    ) {
      continue;
    }
    if (typeof raw[key] === typeof DEFAULTS[key]) {
      result[key] = raw[key];
    }
  }

  result.schemaVersion = SCHEMA_VERSION;
  result.color = sanitiseHex(raw.color) ?? DEFAULTS.color;
  result.scheme = VALID_SCHEMES.includes(result.scheme) ? result.scheme : DEFAULTS.scheme;
  result.variant = VALID_VARIANTS.includes(result.variant) ? result.variant : DEFAULTS.variant;
  result.density = VALID_DENSITIES.includes(result.density) ? result.density : DEFAULTS.density;
  result.engine = ENGINES[result.engine] ? result.engine : DEFAULTS.engine;
  result.font = FONTS[result.font] ? result.font : DEFAULTS.font;
  result.clockStyle = VALID_CLOCK_STYLES.includes(result.clockStyle) ? result.clockStyle : DEFAULTS.clockStyle;
  result.clockShape = VALID_CLOCK_SHAPE_IDS.has(result.clockShape) ? result.clockShape : DEFAULTS.clockShape;
  result.name = String(result.name ?? "").slice(0, 32);
  result.weatherCity = String(result.weatherCity ?? "").trim().slice(0, 48);
  result.weatherUnit = VALID_WEATHER_UNITS.includes(result.weatherUnit) ? result.weatherUnit : DEFAULTS.weatherUnit;

  // Keep motionScheme and legacy motion boolean in sync
  if (VALID_MOTION_SCHEMES.includes(raw.motionScheme)) {
    result.motionScheme = raw.motionScheme;
    result.motion = raw.motionScheme === "expressive";
  } else if (typeof raw.motion === "boolean") {
    result.motion = raw.motion;
    result.motionScheme = raw.motion ? "expressive" : "calm";
  }

  result.wallpaper = VALID_WALLPAPER_MODES.includes(result.wallpaper) ? result.wallpaper : DEFAULTS.wallpaper;
  result.wallpaperPreset = WALLPAPER_PRESET_IDS.includes(result.wallpaperPreset)
    ? result.wallpaperPreset
    : DEFAULTS.wallpaperPreset;
  result.wallpaperDim = clampInt(raw.wallpaperDim, 0, 80, DEFAULTS.wallpaperDim);
  result.wallpaperBlur = clampInt(raw.wallpaperBlur, 0, 24, DEFAULTS.wallpaperBlur);
  result.autoWallpaperColor = typeof raw.autoWallpaperColor === "boolean"
    ? raw.autoWallpaperColor
    : DEFAULTS.autoWallpaperColor;

  if (Array.isArray(raw.wallpaperExtractedColors)) {
    result.wallpaperExtractedColors = raw.wallpaperExtractedColors
      .map(sanitiseHex)
      .filter(Boolean)
      .slice(0, 4);
  }
  result.wallpaperExtractedIndex = clampInt(
    raw.wallpaperExtractedIndex,
    0,
    Math.max(0, result.wallpaperExtractedColors.length - 1),
    0,
  );

  result.activeGroup = String(result.activeGroup ?? "all").slice(0, 18) || "all";
  result.seasonalPeriod = SEASONAL_PERIOD_RE.test(String(raw.seasonalPeriod ?? ""))
    ? String(raw.seasonalPeriod)
    : "";
  result.scratchpad = String(raw.scratchpad ?? "").slice(0, 4000);
  result.pomodoro = sanitisePomodoro(raw.pomodoro);

  if (Array.isArray(raw.tasks)) {
    result.tasks = raw.tasks.map((item, index) => sanitiseTask(item, index)).filter(Boolean).slice(0, 50);
  }

  if (Array.isArray(raw.worldClockZones)) {
    const seen = new Set();
    const validZones = [];
    for (const tz of raw.worldClockZones) {
      if (typeof tz !== "string") continue;
      const trimmed = tz.trim();
      if (!seen.has(trimmed) && isValidTimeZone(trimmed)) {
        seen.add(trimmed);
        validZones.push(trimmed);
        if (validZones.length >= MAX_WORLD_CLOCKS) break;
      }
    }
    result.worldClockZones = validZones;
  }

  if (Array.isArray(raw.shortcuts)) {
    result.shortcuts = raw.shortcuts.map(sanitiseShortcut).filter(Boolean);
  }

  return result;
}

export function createExportPayload(settings) {
  return {
    app: "xdan-newtab",
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: sanitiseSettings(settings),
  };
}

export function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadSettings() {
  const rawText = readStorage(STORAGE_KEY);
  if (!rawText) return structuredClone(DEFAULTS);
  try {
    return migrateSettings(JSON.parse(rawText));
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function saveSettings(settings) {
  return writeStorage(STORAGE_KEY, JSON.stringify(sanitiseSettings(settings)));
}
