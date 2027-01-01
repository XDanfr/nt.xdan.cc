import "@m3e/web/theme";
import "@m3e/web/shape";
import "@m3e/web/button";
import "@m3e/web/icon-button";
import "@m3e/web/dialog";
import "@m3e/web/switch";

import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/hero.css";
import "./styles/search.css";
import "./styles/shortcuts.css";
import "./styles/widgets.css";
import "./styles/settings.css";

import { FONTS, loadSettings, resolveSeasonalSnow, saveSettings } from "./modules/storage.js";
import { applyThemeTokens } from "./modules/theme.js";
import { applyWallpaperLayer, resolveEffectiveSeedColor } from "./modules/wallpapers.js";
import { createSeasonalSnow } from "./snow.js";
import { createClockController } from "./modules/clock.js";
import { createSearchController } from "./modules/search.js";
import { createShortcutsController } from "./modules/shortcuts.js";
import { createWidgetsController } from "./modules/widgets.js";
import { createSettingsController } from "./modules/settings.js";

const framed = window.top !== window;

function openUrl(url) {
  if (framed) window.open(url, "_top");
  else location.href = url;
}

function mount(scope) {
  const $ = (id) => document.getElementById(id);
  const themeEl = $("nt-theme");
  const wallpaperEl = $("nt-wallpaper");
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");
  const reduceMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");

  let settings = loadSettings();
  const seasonal = resolveSeasonalSnow(settings);
  if (seasonal.changed) {
    settings = {
      ...settings,
      seasonalTouches: seasonal.enabled,
      seasonalPeriod: seasonal.period,
    };
    saveSettings(settings);
  }

  const getSettings = () => settings;
  const setSettings = (next) => {
    const nextSeasonal = resolveSeasonalSnow(next);
    settings = nextSeasonal.changed
      ? { ...next, seasonalTouches: nextSeasonal.enabled, seasonalPeriod: nextSeasonal.period }
      : next;
    saveSettings(settings);
    settingsCtrl.pulseSaved();
  };
  const isPlayful = () => settings.motionScheme === "expressive" && !reduceMotionQuery.matches;
  const isDarkMode = () => settings.scheme === "dark" || (settings.scheme === "auto" && darkQuery.matches);

  const snowCtrl = createSeasonalSnow(themeEl, { isCalm: () => !isPlayful() });

  function update(patch, options = {}) {
    settings = { ...settings, ...patch };
    saveSettings(settings);
    if (!options.silent) settingsCtrl.pulseSaved();
    if (!options.silentApply) apply(options);
  }

  const clockCtrl = createClockController({
    $,
    getSettings,
    isPlayful,
    onShapeChange: (shapeId, { silent }) => {
      update({ clockShape: shapeId }, { silent, silentApply: true });
      settingsCtrl.sync(resolveEffectiveSeedColor(settings));
    },
    scope,
  });

  const shortcutsCtrl = createShortcutsController({
    $,
    getSettings,
    update,
    openUrl,
    framed,
    scope,
  });

  const widgetsCtrl = createWidgetsController({
    $,
    getSettings,
    update,
    reduceMotion: reduceMotionQuery.matches,
    scope,
  });

  const searchCtrl = createSearchController({
    $,
    getSettings,
    openUrl,
    onCommand: (cmdId) => {
      if (cmdId === "focus") {
        if (!settings.showFocusWidget) update({ showFocusWidget: true });
        widgetsCtrl.openWidget("focus");
        widgetsCtrl.togglePomodoro();
      } else if (cmdId === "notes") {
        if (!settings.showNotesWidget) {
          update({ showNotesWidget: true });
          widgetsCtrl.openWidget("notes", { focusInput: true });
        } else {
          widgetsCtrl.toggleWidget("notes");
        }
      } else if (cmdId === "tasks") {
        if (!settings.showTasks) {
          update({ showTasks: true });
          widgetsCtrl.openWidget("tasks", { focusInput: true });
        } else {
          widgetsCtrl.toggleWidget("tasks");
        }
      } else if (cmdId === "settings") {
        settingsCtrl.openSheet();
      } else if (cmdId === "add-shortcut") {
        shortcutsCtrl.openAddDialog();
      } else if (cmdId === "cycle-shape") {
        clockCtrl.cycleShape();
      } else if (cmdId === "cycle-scheme") {
        update({ scheme: isDarkMode() ? "light" : "dark" });
      }
    },
    scope,
  });

  const settingsCtrl = createSettingsController({
    $,
    getSettings,
    setSettings,
    update,
    applyAll: () => apply(),
    onOpen: () => widgetsCtrl.closeWidget({ instant: true }),
    onWeatherChange: (force = false) => clockCtrl.refreshWeather(force),
    hasSpeechSupport: searchCtrl.hasSpeechSupport,
    reduceMotion: reduceMotionQuery.matches,
    scope,
  });

  function apply(options = {}) {
    const isDark = isDarkMode();
    const effectiveSeed = resolveEffectiveSeedColor(settings);
    const fontFamily = (FONTS[settings.font] ?? FONTS.outfit)[0];

    applyThemeTokens(themeEl, {
      seedColor: effectiveSeed,
      variant: settings.variant,
      scheme: settings.scheme,
      isDark,
      density: settings.density,
      motionScheme: reduceMotionQuery.matches ? "calm" : settings.motionScheme,
      fontFamily,
    });

    themeEl.classList.toggle("nt-still", !isPlayful());
    themeEl.classList.toggle("nt-analogue-mode", settings.clockStyle === "analogue");

    applyWallpaperLayer(themeEl, wallpaperEl, settings, isDark);

    $("nt-hero").hidden =
      !settings.showClock &&
      !settings.showGreeting &&
      !settings.showDate &&
      !settings.showWeather &&
      !settings.showWorldClocks;
    $("nt-clock-shape").hidden = !settings.showClock && !settings.showDate;
    $("nt-time").hidden = !settings.showClock;
    $("nt-date").hidden = !settings.showDate;
    $("nt-greeting").hidden = !settings.showGreeting;
    $("nt-shortcut-area").hidden = !settings.showShortcuts;
    $("nt-hand-s").style.display = settings.showSeconds ? "" : "none";

    clockCtrl.apply();
    searchCtrl.apply();
    widgetsCtrl.apply();
    if (!options.skipRenderShortcuts) shortcutsCtrl.render();
    settingsCtrl.sync(effectiveSeed);
    snowCtrl.setEnabled(Boolean(settings.seasonalTouches));
    snowCtrl.refreshPalette();
    snowCtrl.refreshSurfaces();
  }

  scope.listen(darkQuery, "change", () => apply());
  scope.listen(reduceMotionQuery, "change", () => apply());

  apply();
  clockCtrl.start();
  scope.cleanup(() => snowCtrl.setEnabled(false));

  if (!matchMedia("(pointer: coarse)").matches) {
    searchCtrl.focus();
  }
}

const cleanups = [];
const scope = {
  cleanup(fn) {
    cleanups.push(fn);
  },
  listen(target, type, listener, options) {
    target?.addEventListener(type, listener, options);
  },
  timeout(fn, delay) {
    return setTimeout(fn, delay);
  },
};

const ready = ["m3e-theme", "m3e-shape", "m3e-switch", "m3e-dialog"].map((tag) =>
  customElements.whenDefined(tag),
);

Promise.all(ready).then(() => {
  mount(scope);
  requestAnimationFrame(() => document.documentElement.classList.add("nt-ready"));
});
