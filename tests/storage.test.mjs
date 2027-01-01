import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULTS,
  SCHEMA_VERSION,
  createExportPayload,
  getSeasonalPeriod,
  migrateSettings,
  normaliseUrl,
  resolveSeasonalSnow,
} from "../src/modules/storage.js";

test("migrateSettings upgrades legacy v1 bare localStorage object with zero data loss", () => {
  const legacyV1 = {
    color: "#77dd77",
    scheme: "dark",
    variant: "vibrant",
    engine: "duckduckgo",
    font: "rubik",
    name: "Alex",
    hour24: false,
    clockStyle: "analogue",
    showSeconds: true,
    motion: false,
    wallpaper: "image",
    wallpaperDim: 60,
    shortcuts: [
      { name: "GitHub", url: "https://github.com" },
      { name: "Docs", url: "developer.mozilla.org" },
    ],
  };

  const migrated = migrateSettings(legacyV1);
  assert.equal(migrated.schemaVersion, SCHEMA_VERSION);
  assert.equal(migrated.color, "#77DD77");
  assert.equal(migrated.scheme, "dark");
  assert.equal(migrated.variant, "vibrant");
  assert.equal(migrated.engine, "duckduckgo");
  assert.equal(migrated.font, "rubik");
  assert.equal(migrated.name, "Alex");
  assert.equal(migrated.hour24, false);
  assert.equal(migrated.clockStyle, "analogue");
  assert.equal(migrated.showSeconds, true);
  assert.equal(migrated.motion, false);
  assert.equal(migrated.motionScheme, "calm");
  assert.equal(migrated.wallpaper, "image");
  assert.equal(migrated.wallpaperDim, 60);
  assert.equal(migrated.shortcuts.length, 2);
  assert.equal(migrated.shortcuts[1].url, "https://developer.mozilla.org/");
  assert.equal(migrated.shortcuts[0].tone, "auto");
  assert.equal(migrated.shortcuts[0].group, "");
});

test("migrateSettings unwraps v1 and v2 export envelopes cleanly", () => {
  const v1Export = {
    app: "xdan-newtab",
    version: 1,
    settings: {
      color: "#6750A4",
      motion: true,
      shortcuts: [{ name: "XDan", url: "https://xdan.cc" }],
    },
  };
  const fromV1 = migrateSettings(v1Export);
  assert.equal(fromV1.color, "#6750A4");
  assert.equal(fromV1.motionScheme, "expressive");
  assert.equal(fromV1.shortcuts[0].name, "XDan");

  const v2Envelope = createExportPayload({
    ...DEFAULTS,
    variant: "fidelity",
    density: "compact",
    clockShape: "gem",
    scratchpad: "Ship M3E upgrade",
    pomodoro: { ...DEFAULTS.pomodoro, sessions: 3, mode: "short", remainingSec: 300 },
  });
  assert.equal(v2Envelope.version, SCHEMA_VERSION);
  const roundTrip = migrateSettings(v2Envelope);
  assert.equal(roundTrip.variant, "fidelity");
  assert.equal(roundTrip.density, "compact");
  assert.equal(roundTrip.clockShape, "gem");
  assert.equal(roundTrip.scratchpad, "Ship M3E upgrade");
  assert.equal(roundTrip.pomodoro.sessions, 3);
  assert.equal(roundTrip.pomodoro.mode, "short");
});

test("migrateSettings sanitizes invalid values safely", () => {
  const broken = migrateSettings({
    color: "not-a-hex",
    variant: "unknown-variant",
    scheme: "neon",
    engine: "askjeeves",
    clockShape: "banana",
    wallpaperDim: 999,
    wallpaperBlur: -5,
    shortcuts: [
      { name: "Bad", url: "javascript:alert(1)" },
      { name: "Good", url: "example.com/path" },
    ],
  });

  assert.equal(broken.color, DEFAULTS.color);
  assert.equal(broken.variant, DEFAULTS.variant);
  assert.equal(broken.scheme, DEFAULTS.scheme);
  assert.equal(broken.engine, DEFAULTS.engine);
  assert.equal(broken.clockShape, DEFAULTS.clockShape);
  assert.equal(broken.wallpaperDim, 80);
  assert.equal(broken.wallpaperBlur, 0);
  assert.equal(broken.shortcuts.length, 1);
  assert.equal(broken.shortcuts[0].url, "https://example.com/path");
});

test("normaliseUrl accepts http/https and rejects unsafe protocols", () => {
  assert.equal(normaliseUrl("github.com"), "https://github.com/");
  assert.equal(normaliseUrl("http://localhost:5173"), "http://localhost:5173/");
  assert.equal(normaliseUrl("javascript:void(0)"), null);
  assert.equal(normaliseUrl("   "), null);
});

test("v2 storage supports Wave 2 tasks and world clock zones with backward-compatible defaults", () => {
  // Legacy payload without tasks or world clocks gets backward-compatible defaults
  const legacy = migrateSettings({ color: "#3DD68C" });
  assert.equal(legacy.showTasks, false);
  assert.deepEqual(legacy.tasks, []);
  assert.equal(legacy.showWorldClocks, false);
  assert.deepEqual(legacy.worldClockZones, ["UTC", "America/New_York", "Europe/London", "Asia/Tokyo"]);

  // Export & re-import preserves tasks and sanitises worldClockZones (dedup, invalid, max 4)
  const payload = createExportPayload({
    ...DEFAULTS,
    showTasks: true,
    tasks: [
      { id: "t1", text: "Ship Wave 2", done: true },
      { id: "t2", text: "   ", done: false },
      { id: "t3", text: "Write tests", done: false },
    ],
    showWorldClocks: true,
    worldClockZones: ["UTC", "Invalid/Zone", "UTC", "Asia/Tokyo", "Europe/London", "America/New_York", "Australia/Sydney"],
  });

  const roundTrip = migrateSettings(payload);
  assert.equal(roundTrip.showTasks, true);
  assert.deepEqual(roundTrip.tasks, [
    { id: "t1", text: "Ship Wave 2", done: true },
    { id: "t3", text: "Write tests", done: false },
  ]);
  assert.equal(roundTrip.showWorldClocks, true);
  assert.deepEqual(roundTrip.worldClockZones, ["UTC", "Asia/Tokyo", "Europe/London", "America/New_York"]);
});

test("seasonal snow period auto-enables on Dec 1, auto-disables on Jan 1, and preserves manual overrides", () => {
  const nov30 = new Date(2026, 10, 30);
  const dec1 = new Date(2026, 11, 1);
  const dec15 = new Date(2026, 11, 15);
  const jan1 = new Date(2027, 0, 1);
  const jan10 = new Date(2027, 0, 10);
  const nextDec1 = new Date(2027, 11, 1);

  assert.equal(getSeasonalPeriod(nov30), "2026-off");
  assert.equal(getSeasonalPeriod(dec1), "2026-dec");
  assert.equal(getSeasonalPeriod(jan1), "2027-off");
  assert.equal(getSeasonalPeriod(nextDec1), "2027-dec");

  // Fresh install defaults ON in December, OFF outside December
  assert.deepEqual(resolveSeasonalSnow(DEFAULTS, dec1), { enabled: true, period: "2026-dec", changed: true });
  assert.deepEqual(resolveSeasonalSnow(DEFAULTS, jan1), { enabled: false, period: "2027-off", changed: true });

  // Manual OFF in December sticks during December
  const decManualOff = { seasonalTouches: false, seasonalPeriod: "2026-dec" };
  assert.deepEqual(resolveSeasonalSnow(decManualOff, dec15), { enabled: false, period: "2026-dec", changed: false });

  // Jan 1 transitions 2026-dec -> 2027-off and auto-disables
  const decOn = { seasonalTouches: true, seasonalPeriod: "2026-dec" };
  assert.deepEqual(resolveSeasonalSnow(decOn, jan1), { enabled: false, period: "2027-off", changed: true });

  // Manual ON in January sticks during the off period
  const janManualOn = { seasonalTouches: true, seasonalPeriod: "2027-off" };
  assert.deepEqual(resolveSeasonalSnow(janManualOn, jan10), { enabled: true, period: "2027-off", changed: false });

  // Next Dec 1 transitions 2027-off -> 2027-dec and auto-re-enables
  const offState = { seasonalTouches: false, seasonalPeriod: "2027-off" };
  assert.deepEqual(resolveSeasonalSnow(offState, nextDec1), { enabled: true, period: "2027-dec", changed: true });

  // Invalid seasonalPeriod sanitizes to empty string
  const sanitized = migrateSettings({ seasonalPeriod: "bad-value", seasonalTouches: true });
  assert.equal(sanitized.seasonalPeriod, "");
  assert.equal(sanitized.seasonalTouches, true);
});
