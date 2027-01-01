import {
  CLOCK_SHAPES,
  DEFAULTS,
  FONTS,
  MAX_WORLD_CLOCKS,
  WORLD_CLOCK_ZONES,
  createExportPayload,
  getSeasonalPeriod,
  migrateSettings,
} from "./storage.js";
import { AXIS_SWATCHES, decodeThemeCode, encodeThemeCode } from "./theme.js";
import {
  AMBIENT_WALLPAPERS,
  getStoredWallpaperImage,
  processWallpaperFile,
  saveStoredWallpaperImage,
} from "./wallpapers.js";
import { allowSuggestionsPermission } from "./search.js";

export function createSettingsController({
  $,
  getSettings,
  setSettings,
  update,
  applyAll,
  onOpen,
  onWeatherChange,
  hasSpeechSupport,
  reduceMotion,
  scope,
}) {
  const sheet = $("nt-sheet");
  const scrim = $("nt-scrim");
  const opener = $("nt-open-settings");
  const closeBtn = $("nt-close-settings");
  const swatchesEl = $("nt-swatches");
  const extractedWrap = $("nt-extracted-wrap");
  const extractedRow = $("nt-extracted-swatches");
  const shapeGallery = $("nt-shape-gallery");
  const ambientGallery = $("nt-ambient-gallery");
  const fontsEl = $("nt-fonts");
  const worldClockZonesEl = $("nt-world-clock-zones");
  const worldClockConfig = $("nt-world-clock-config");
  const worldClockCountEl = $("nt-world-clock-count");
  const themeCodeInput = $("nt-theme-code");
  const themeCodeCopyBtn = $("nt-theme-code-copy");
  const themeCodeApplyBtn = $("nt-theme-code-apply");
  const themeCodeStatus = $("nt-theme-code-status");

  const loadedFonts = new Set(["outfit"]);
  const isOpen = () => sheet.classList.contains("nt-open");

  function loadFont(key) {
    if (loadedFonts.has(key) || !FONTS[key]?.[1]) return;
    loadedFonts.add(key);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${FONTS[key][1]}&display=swap`;
    link.dataset.ntFont = key;
    document.head.append(link);
  }

  function clipToOpener() {
    const button = opener.getBoundingClientRect();
    const panel = sheet.getBoundingClientRect();
    const radius = getComputedStyle(opener).borderTopLeftRadius;
    sheet.style.setProperty(
      "--nt-clip",
      `inset(${button.top - panel.top}px ${panel.right - button.right}px ${panel.bottom - button.bottom}px ${button.left - panel.left}px round ${radius})`,
    );
  }

  function openSheet() {
    onOpen?.();
    Object.keys(FONTS).forEach(loadFont);
    sheet.style.transition = "none";
    clipToOpener();
    void sheet.offsetWidth;
    sheet.style.transition = "";
    scrim.hidden = false;
    sheet.inert = false;
    sheet.classList.add("nt-visible");
    opener.classList.add("nt-morphed");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        sheet.classList.add("nt-open");
        scrim.classList.add("nt-open");
      }),
    );
    opener.setAttribute("aria-expanded", "true");
    closeBtn.focus({ preventScroll: true });
  }

  function closeSheet() {
    if (!isOpen()) return;
    clipToOpener();
    sheet.classList.remove("nt-open");
    scrim.classList.remove("nt-open");
    sheet.inert = true;
    opener.setAttribute("aria-expanded", "false");
    scope.timeout(() => {
      if (isOpen()) return;
      scrim.hidden = true;
      sheet.classList.remove("nt-visible");
      opener.classList.remove("nt-morphed");
    }, reduceMotion ? 0 : 420);
    opener.focus({ preventScroll: true });
  }

  scope.listen(opener, "click", openSheet);
  scope.listen(closeBtn, "click", closeSheet);
  scope.listen(scrim, "click", closeSheet);
  scope.listen(document, "keydown", (event) => {
    if (event.key === "Escape" && isOpen()) closeSheet();
  });

  // Focus trap inside open side sheet
  scope.listen(sheet, "keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = [
      ...sheet.querySelectorAll(
        "input:not([hidden]):not([disabled]), m3e-switch:not([disabled]), m3e-button:not([disabled]), m3e-icon-button:not([disabled]), button:not([disabled])",
      ),
    ].filter((el) => !el.closest("[hidden]"));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // ── Axis Colour Swatches ──
  for (const preset of AXIS_SWATCHES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nt-swatch";
    btn.role = "radio";
    btn.dataset.color = preset.hex;
    btn.style.setProperty("--swatch", preset.hex);
    btn.title = preset.name;
    btn.setAttribute("aria-label", `${preset.name} (${preset.hex})`);
    btn.innerHTML = '<m3e-shape name="circle"></m3e-shape>';
    btn.addEventListener("click", () => update({ color: preset.hex, autoWallpaperColor: false }));
    swatchesEl.append(btn);
  }

  const customWrap = document.createElement("label");
  customWrap.className = "nt-swatch nt-swatch-custom";
  customWrap.title = "Custom colour";
  customWrap.innerHTML = '<m3e-shape name="circle"></m3e-shape><input type="color" aria-label="Custom colour">';
  const customPicker = customWrap.querySelector("input");
  customPicker.addEventListener("input", () =>
    update({ color: customPicker.value.toUpperCase(), autoWallpaperColor: false }),
  );
  swatchesEl.append(customWrap);

  // ── Clock Shape Gallery ──
  for (const shapeInfo of CLOCK_SHAPES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "radio";
    btn.className = "nt-shape-option";
    btn.dataset.shape = shapeInfo.id;
    btn.title = shapeInfo.label;
    btn.setAttribute("aria-label", shapeInfo.label);
    btn.innerHTML = `<m3e-shape name="${shapeInfo.id}" aria-hidden="true"></m3e-shape><span>${shapeInfo.label}</span>`;
    btn.addEventListener("click", () => update({ clockShape: shapeInfo.id }));
    shapeGallery.append(btn);
  }

  // ── World Clock Timezone Selector ──
  for (const zone of WORLD_CLOCK_ZONES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nt-tz-chip";
    btn.dataset.zone = zone.id;
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = zone.label;
    btn.addEventListener("click", () => {
      const current = Array.isArray(getSettings().worldClockZones) ? getSettings().worldClockZones : [];
      if (current.includes(zone.id)) {
        update({ worldClockZones: current.filter((z) => z !== zone.id) });
      } else if (current.length < MAX_WORLD_CLOCKS) {
        update({ worldClockZones: [...current, zone.id] });
      }
    });
    worldClockZonesEl.append(btn);
  }

  // ── Shareable Theme Code (Copy / Apply) ──
  let themeStatusTimer = 0;
  function showThemeCodeStatus(message, isError = false) {
    if (!themeCodeStatus) return;
    clearTimeout(themeStatusTimer);
    themeCodeStatus.hidden = false;
    themeCodeStatus.textContent = message;
    themeCodeStatus.dataset.error = String(isError);
    themeStatusTimer = setTimeout(() => {
      themeCodeStatus.hidden = true;
    }, 2400);
  }

  scope.listen(themeCodeCopyBtn, "click", async () => {
    const code = themeCodeInput.value.trim();
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      showThemeCodeStatus("Theme code copied to clipboard");
    } catch {
      themeCodeInput.select();
      showThemeCodeStatus("Select & copy code above");
    }
  });

  function applyInputThemeCode() {
    const decoded = decodeThemeCode(themeCodeInput.value);
    if (!decoded) {
      showThemeCodeStatus("Invalid theme code (expected nt-m3e:hex:variant:shape:wallpaper:scheme)", true);
      return;
    }
    update(decoded);
    showThemeCodeStatus("Theme applied!");
  }

  scope.listen(themeCodeApplyBtn, "click", applyInputThemeCode);
  scope.listen(themeCodeInput, "keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyInputThemeCode();
    }
  });
  scope.cleanup(() => clearTimeout(themeStatusTimer));

  // ── Procedural Ambient Mesh Wallpapers Gallery ──
  for (const wp of AMBIENT_WALLPAPERS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "radio";
    btn.className = "nt-ambient-option";
    btn.dataset.preset = wp.id;
    btn.style.setProperty("--preview-bg", wp.darkCss);
    btn.style.setProperty("--preview-light", wp.lightCss);
    btn.innerHTML = `<span class="nt-ambient-swatch" aria-hidden="true"></span><span class="nt-ambient-name">${wp.name}</span>`;
    btn.addEventListener("click", () => update({ wallpaper: "ambient", wallpaperPreset: wp.id }));
    ambientGallery.append(btn);
  }

  // ── Font Picker ──
  for (const [key, [family]] of Object.entries(FONTS)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "radio";
    btn.className = "nt-font";
    btn.dataset.font = key;
    btn.innerHTML = `<span class="nt-font-sample" style="font-family:'${family}',system-ui">Aa</span><span>${family}</span>`;
    btn.addEventListener("click", () => update({ font: key }));
    fontsEl.append(btn);
  }

  // ── Connected Button Groups ──
  for (const group of sheet.querySelectorAll("[data-connected-key]")) {
    const key = group.dataset.connectedKey;
    for (const btn of group.querySelectorAll("button[data-value]")) {
      scope.listen(btn, "click", () => {
        const value = btn.dataset.value;
        if (key === "wallpaper" && value === "image" && !getStoredWallpaperImage()) {
          $("nt-wallpaper-file").click();
          return;
        }
        if (key === "motionScheme") {
          update({ motionScheme: value, motion: value === "expressive" });
          return;
        }
        update({ [key]: value });
        if (key === "weatherUnit") onWeatherChange();
      });
    }
  }

  // ── Toggle Switches ──
  for (const control of sheet.querySelectorAll("m3e-switch[data-key]")) {
    scope.listen(control, "change", async () => {
      const key = control.dataset.key;
      if (key === "suggestions" && control.checked && !(await allowSuggestionsPermission())) {
        control.checked = false;
        return;
      }
      if (key === "seasonalTouches") {
        update({ seasonalTouches: control.checked, seasonalPeriod: getSeasonalPeriod() });
        return;
      }
      update({ [key]: control.checked });
      if (key === "showWeather") onWeatherChange();
    });
  }

  // ── Text inputs (Name & Weather City) ──
  scope.listen($("nt-name"), "input", () => update({ name: $("nt-name").value.trim() }));

  let cityDebounce = 0;
  scope.listen($("nt-weather-city"), "input", () => {
    clearTimeout(cityDebounce);
    const val = $("nt-weather-city").value.trim();
    cityDebounce = setTimeout(() => {
      update({ weatherCity: val });
      onWeatherChange(true);
    }, 500);
  });
  scope.cleanup(() => clearTimeout(cityDebounce));

  // ── Wallpaper Upload + Sliders ──
  scope.listen($("nt-wallpaper-pick"), "click", () => $("nt-wallpaper-file").click());
  scope.listen($("nt-wallpaper-file"), "change", async () => {
    const file = $("nt-wallpaper-file").files[0];
    $("nt-wallpaper-file").value = "";
    if (!file) return;
    try {
      const { dataUrl, extractedColors } = await processWallpaperFile(file, getSettings().color);
      if (!saveStoredWallpaperImage(dataUrl)) throw new Error("Storage full");
      update({
        wallpaper: "image",
        wallpaperExtractedColors: extractedColors,
        wallpaperExtractedIndex: 0,
      });
    } catch {
      alert("That image couldn't be used as a wallpaper. Try a smaller one.");
    }
  });

  scope.listen($("nt-wallpaper-dim"), "input", () =>
    update({ wallpaperDim: Number($("nt-wallpaper-dim").value) }),
  );
  scope.listen($("nt-wallpaper-blur"), "input", () =>
    update({ wallpaperBlur: Number($("nt-wallpaper-blur").value) }),
  );

  // ── Export / Import / Reset ──
  scope.listen($("nt-export"), "click", () => {
    const payload = createExportPayload(getSettings());
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "new-tab-settings.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  scope.listen($("nt-import"), "click", () => $("nt-import-file").click());
  scope.listen($("nt-import-file"), "change", async () => {
    const file = $("nt-import-file").files[0];
    $("nt-import-file").value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const migrated = migrateSettings(parsed);
      if (migrated.wallpaper === "image" && !getStoredWallpaperImage()) {
        migrated.wallpaper = "none";
      }
      setSettings(migrated);
      applyAll();
    } catch {
      alert("That file isn't a valid settings export.");
    }
  });

  scope.listen($("nt-reset"), "click", () => {
    if (!confirm("Reset all settings? Your shortcuts, scratchpad, and tasks are kept.")) return;
    const current = getSettings();
    const fresh = {
      ...structuredClone(DEFAULTS),
      shortcuts: current.shortcuts,
      scratchpad: current.scratchpad,
      tasks: current.tasks,
    };
    saveStoredWallpaperImage(null);
    setSettings(fresh);
    applyAll();
  });

  function renderExtractedSwatches(settings) {
    const hasImageColors =
      settings.wallpaper === "image" && settings.wallpaperExtractedColors?.length > 0;
    extractedWrap.hidden = !hasImageColors;
    if (!hasImageColors) return;

    extractedRow.replaceChildren();
    settings.wallpaperExtractedColors.forEach((hex, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nt-swatch nt-swatch-sm";
      btn.style.setProperty("--swatch", hex);
      const selected = settings.autoWallpaperColor && (settings.wallpaperExtractedIndex ?? 0) === index;
      btn.setAttribute("aria-checked", String(selected));
      btn.setAttribute("aria-label", `Wallpaper colour ${hex}`);
      btn.innerHTML = `<m3e-shape name="${selected ? "9-sided-cookie" : "circle"}"></m3e-shape>`;
      btn.addEventListener("click", () =>
        update({ autoWallpaperColor: true, wallpaperExtractedIndex: index }),
      );
      extractedRow.append(btn);
    });
  }

  return {
    openSheet,
    closeSheet,
    loadFont,
    pulseSaved() {
      const saved = $("nt-saved");
      saved.classList.remove("nt-pulse");
      void saved.offsetWidth;
      saved.classList.add("nt-pulse");
    },
    sync(effectiveSeedColor) {
      const settings = getSettings();
      const hasImage = settings.wallpaper === "image" && Boolean(getStoredWallpaperImage());
      const effectiveWp = settings.wallpaper === "image" && !hasImage ? "none" : settings.wallpaper;

      if (settings.font !== "outfit") loadFont(settings.font);

      // Swatches
      for (const swatch of swatchesEl.querySelectorAll(".nt-swatch[data-color]")) {
        const selected =
          !settings.autoWallpaperColor &&
          swatch.dataset.color.toLowerCase() === settings.color.toLowerCase();
        swatch.setAttribute("aria-checked", String(selected));
        swatch.querySelector("m3e-shape").name = selected ? "9-sided-cookie" : "circle";
      }
      const isCustom =
        !settings.autoWallpaperColor &&
        !AXIS_SWATCHES.some((s) => s.hex.toLowerCase() === settings.color.toLowerCase());
      customWrap.classList.toggle("nt-selected", isCustom);
      customWrap.style.setProperty("--swatch", effectiveSeedColor);
      customWrap.querySelector("m3e-shape").name = isCustom ? "9-sided-cookie" : "circle";
      customPicker.value = settings.color;

      renderExtractedSwatches(settings);

      // Clock shape gallery
      for (const btn of shapeGallery.querySelectorAll("button[data-shape]")) {
        btn.setAttribute("aria-checked", String(btn.dataset.shape === settings.clockShape));
      }

      // World clocks config
      const activeZones = Array.isArray(settings.worldClockZones) ? settings.worldClockZones : [];
      worldClockConfig.hidden = !settings.showWorldClocks;
      worldClockCountEl.textContent = `${activeZones.length}/${MAX_WORLD_CLOCKS}`;
      for (const btn of worldClockZonesEl.querySelectorAll("button[data-zone]")) {
        const selected = activeZones.includes(btn.dataset.zone);
        btn.setAttribute("aria-pressed", String(selected));
        btn.classList.toggle("nt-seg-active", selected);
        btn.disabled = !selected && activeZones.length >= MAX_WORLD_CLOCKS;
      }

      // Shareable theme code
      if (document.activeElement !== themeCodeInput) {
        themeCodeInput.value = encodeThemeCode(settings, effectiveSeedColor);
      }

      // Ambient wallpaper gallery
      ambientGallery.hidden = effectiveWp !== "ambient";
      for (const btn of ambientGallery.querySelectorAll("button[data-preset]")) {
        btn.setAttribute("aria-checked", String(btn.dataset.preset === settings.wallpaperPreset));
      }

      // Wallpaper image controls
      $("nt-wallpaper-image-controls").hidden = effectiveWp !== "image";
      $("nt-wallpaper-dim").value = String(settings.wallpaperDim);
      $("nt-wallpaper-dim-val").textContent = `${settings.wallpaperDim}%`;
      $("nt-wallpaper-blur").value = String(settings.wallpaperBlur);
      $("nt-wallpaper-blur-val").textContent = `${settings.wallpaperBlur}px`;
      $("nt-wallpaper-auto-row").hidden = effectiveWp === "none";

      // Weather controls
      $("nt-weather-config").hidden = !settings.showWeather;
      if (document.activeElement !== $("nt-weather-city")) {
        $("nt-weather-city").value = settings.weatherCity ?? "";
      }

      // Fonts
      for (const btn of fontsEl.children) {
        btn.setAttribute("aria-checked", String(btn.dataset.font === settings.font));
      }

      // Connected button groups
      for (const group of sheet.querySelectorAll("[data-connected-key]")) {
        const key = group.dataset.connectedKey;
        const currentVal = key === "wallpaper" ? effectiveWp : settings[key];
        for (const btn of group.querySelectorAll("button[data-value]")) {
          const active = btn.dataset.value === currentVal;
          btn.setAttribute("aria-checked", String(active));
          btn.classList.toggle("nt-seg-active", active);
        }
      }

      // Switches
      for (const control of sheet.querySelectorAll("m3e-switch[data-key]")) {
        control.checked = Boolean(settings[control.dataset.key]);
      }

      $("nt-voice-row").hidden = !hasSpeechSupport;
      if (document.activeElement !== $("nt-name")) {
        $("nt-name").value = settings.name;
      }
    },
  };
}
