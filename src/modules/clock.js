import {
  CLOCK_SHAPES,
  MAX_WORLD_CLOCKS,
  WEATHER_CACHE_KEY,
  WORLD_CLOCK_ZONES,
  readStorage,
  writeStorage,
} from "./storage.js";

const BACKDROP_SHAPES = [
  "puffy",
  "soft-boom",
  "very-sunny",
  "ghost-ish",
  "flower",
  "soft-burst",
  "12-sided-cookie",
  "bun",
];

const WEATHER_LABELS = {
  0: ["Clear", "☀"],
  1: ["Mostly clear", "🌤"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁"],
  45: ["Fog", "🌫"],
  48: ["Rime fog", "🌫"],
  51: ["Light drizzle", "🌦"],
  53: ["Drizzle", "🌦"],
  55: ["Heavy drizzle", "🌧"],
  61: ["Light rain", "🌦"],
  63: ["Rain", "🌧"],
  65: ["Heavy rain", "🌧"],
  71: ["Light snow", "🌨"],
  73: ["Snow", "❄"],
  75: ["Heavy snow", "❄"],
  80: ["Showers", "🌦"],
  81: ["Rain showers", "🌧"],
  82: ["Heavy showers", "⛈"],
  95: ["Thunderstorm", "⛈"],
};

export function describeWeatherCode(code) {
  return WEATHER_LABELS[code] ?? ["Fair", "🌤"];
}

export function formatGreeting(hour, name = "") {
  const part =
    hour < 5
      ? "Good night"
      : hour < 12
        ? "Good morning"
        : hour < 18
          ? "Good afternoon"
          : "Good evening";
  const cleanName = String(name ?? "").trim();
  return cleanName ? `${part}, ${cleanName}` : part;
}

export function nextClockShape(currentId) {
  const idx = CLOCK_SHAPES.findIndex((s) => s.id === currentId);
  const next = (idx + 1) % CLOCK_SHAPES.length;
  return CLOCK_SHAPES[next].id;
}

const SUN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0-5a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0V3a1 1 0 0 1 1-1Zm0 16a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1Zm9-6a1 1 0 0 1-1 1h-2a1 1 0 1 1 0-2h2a1 1 0 0 1 1 1ZM5 12a1 1 0 0 1-1 1H2a1 1 0 1 1 0-2h2a1 1 0 0 1 1 1Zm12.66-6.34a1 1 0 0 1 0 1.41l-1.42 1.42a1 1 0 1 1-1.41-1.42l1.41-1.41a1 1 0 0 1 1.42 0ZM7.76 16.24a1 1 0 0 1 0 1.42l-1.42 1.41a1 1 0 1 1-1.41-1.41l1.41-1.42a1 1 0 0 1 1.42 0Zm9.9 1.42a1 1 0 0 1-1.42 0l-1.41-1.42a1 1 0 1 1 1.41-1.41l1.42 1.41a1 1 0 0 1 0 1.42ZM7.76 7.76a1 1 0 0 1-1.42 0L4.93 6.34a1 1 0 0 1 1.41-1.41l1.42 1.41a1 1 0 0 1 0 1.42Z"/></svg>';
const MOON_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.1 3.05a9 9 0 1 0 8.85 11.43 1 1 0 0 0-1.26-1.15A7 7 0 0 1 10.67 4.31a1 1 0 0 0-1.15-1.26 9.1 9.1 0 0 1 2.58 0Z"/></svg>';

/**
 * Formats a single IANA timezone into a compact world clock entry using `Intl.DateTimeFormat`.
 * Returns `null` if the timezone identifier is invalid.
 */
export function formatWorldClock(timeZone, now = new Date(), hour24 = true) {
  if (typeof timeZone !== "string" || !timeZone.trim()) return null;
  const tz = timeZone.trim();
  try {
    const timeFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: hour24 ? "h23" : "h12",
    });
    const hourFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      hourCycle: "h23",
    });

    const hourPart = hourFormatter.formatToParts(now).find((p) => p.type === "hour");
    const hour = hourPart ? Number(hourPart.value) % 24 : 12;
    const preset = WORLD_CLOCK_ZONES.find((z) => z.id === tz);
    const label = preset ? preset.label : tz.split("/").pop().replace(/_/g, " ");

    return {
      timeZone: tz,
      label,
      time: timeFormatter.format(now),
      hour,
      isDay: hour >= 6 && hour < 19,
    };
  } catch {
    return null;
  }
}

export function createClockController({ $, getSettings, isPlayful, onShapeChange, scope }) {
  const morphEl = $("nt-morph");
  const timeEl = $("nt-time");
  const dateEl = $("nt-date");
  const dayEl = $("nt-date-day");
  const greetingEl = $("nt-greeting");
  const handH = $("nt-hand-h");
  const handM = $("nt-hand-m");
  const handS = $("nt-hand-s");
  const weatherEl = $("nt-weather");
  const worldClocksEl = $("nt-world-clocks");

  let timerId = 0;
  let rafId = 0;
  let lastMinuteKey = "";

  // Backdrop breathing shapes
  const backdrop = $("nt-backdrop");
  const blobs = [
    { x: -6, y: 26, size: 30 },
    { x: 82, y: -8, size: 22 },
    { x: 86, y: 48, size: 18 },
    { x: 74, y: 78, size: 13 },
    { x: -2, y: 84, size: 17 },
  ].map((spot, index) => {
    const shape = document.createElement("m3e-shape");
    shape.name = BACKDROP_SHAPES[index];
    shape.style.setProperty("--x", `${spot.x}vw`);
    shape.style.setProperty("--y", `${spot.y}vh`);
    shape.style.setProperty("--size", `${spot.size}vmax`);
    shape.style.setProperty("--delay", `${index * -3.7}s`);
    backdrop.append(shape);
    return shape;
  });

  let blobStep = 0;
  let breatheId = 0;

  function stopClockTimers() {
    if (timerId) {
      clearTimeout(timerId);
      timerId = 0;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function renderWorldClocks(now, settings) {
    if (!worldClocksEl) return;
    const zones = Array.isArray(settings.worldClockZones) ? settings.worldClockZones.slice(0, MAX_WORLD_CLOCKS) : [];
    if (!settings.showWorldClocks || zones.length === 0) {
      worldClocksEl.hidden = true;
      worldClocksEl.replaceChildren();
      return;
    }

    const entries = zones.map((tz) => formatWorldClock(tz, now, settings.hour24)).filter(Boolean);
    if (entries.length === 0) {
      worldClocksEl.hidden = true;
      worldClocksEl.replaceChildren();
      return;
    }

    worldClocksEl.hidden = false;
    worldClocksEl.replaceChildren(
      ...entries.map((entry) => {
        const pill = document.createElement("span");
        pill.className = "nt-world-clock-pill";
        pill.dataset.day = String(entry.isDay);

        const badge = document.createElement("span");
        badge.className = "nt-wc-badge";
        badge.setAttribute("aria-label", entry.isDay ? "Daytime" : "Nighttime");
        badge.innerHTML = entry.isDay ? SUN_ICON : MOON_ICON;

        const city = document.createElement("span");
        city.className = "nt-wc-city";
        city.textContent = entry.label;

        const time = document.createElement("time");
        time.className = "nt-wc-time";
        time.textContent = entry.time;

        pill.append(badge, city, time);
        return pill;
      }),
    );
  }

  function renderTime(now = new Date()) {
    const settings = getSettings();
    const options = { hour: "2-digit", minute: "2-digit", hour12: !settings.hour24 };
    if (settings.showSeconds) options.second = "2-digit";

    timeEl.textContent = now.toLocaleTimeString(undefined, options);
    timeEl.dateTime = now.toISOString();
    dateEl.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    dayEl.textContent = String(now.getDate());
    greetingEl.textContent = formatGreeting(now.getHours(), settings.name);
    renderWorldClocks(now, settings);

    const smoothAnalogue = settings.clockStyle === "analogue" && settings.showSeconds && isPlayful();
    const s = now.getSeconds() + (smoothAnalogue ? now.getMilliseconds() / 1000 : 0);
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;

    handH.style.rotate = `${h * 30}deg`;
    handM.style.rotate = `${m * 6}deg`;
    handS.style.rotate = `${s * 6}deg`;

    const minuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
    if (lastMinuteKey && minuteKey !== lastMinuteKey && settings.morphOnMinute && isPlayful() && !document.hidden) {
      const next = nextClockShape(settings.clockShape);
      morphEl.name = next;
      onShapeChange(next, { silent: true });
    }
    lastMinuteKey = minuteKey;
  }

  function scheduleNext() {
    stopClockTimers();
    if (document.hidden) return;

    const settings = getSettings();
    const now = new Date();
    const smoothAnalogue = settings.clockStyle === "analogue" && settings.showSeconds && isPlayful();

    if (smoothAnalogue) {
      const sweep = () => {
        if (document.hidden) {
          rafId = 0;
          return;
        }
        renderTime(new Date());
        rafId = requestAnimationFrame(sweep);
      };
      rafId = requestAnimationFrame(sweep);
      return;
    }

    // Idle efficiency: if seconds are hidden and digital clock is used, wake up ONLY on minute boundary!
    const needsSeconds = settings.showSeconds || settings.clockStyle === "analogue";
    const delay = needsSeconds
      ? 1000 - now.getMilliseconds() + 8
      : (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 25;

    timerId = setTimeout(() => {
      renderTime(new Date());
      scheduleNext();
    }, delay);
  }

  function breathe() {
    if (breatheId) clearTimeout(breatheId);
    if (isPlayful() && !document.hidden) {
      blobStep++;
      blobs.forEach((shape, index) => {
        shape.name = BACKDROP_SHAPES[(index + blobStep) % BACKDROP_SHAPES.length];
      });
    }
    breatheId = setTimeout(breathe, 8500);
  }

  // Click clock shape to morph immediately
  scope.listen($("nt-clock-shape"), "click", () => {
    const next = nextClockShape(getSettings().clockShape);
    morphEl.name = next;
    onShapeChange(next, { silent: false });
  });

  // Pause timers when hidden, resume accurately when visible
  scope.listen(document, "visibilitychange", () => {
    if (document.hidden) {
      stopClockTimers();
    } else {
      renderTime(new Date());
      scheduleNext();
    }
  });

  // ── Optional privacy-first Weather Badge (Open-Meteo, 30-min cache) ──
  let weatherLoading = false;

  function renderWeatherBadge(data, unit) {
    if (!weatherEl) return;
    if (!data) {
      weatherEl.hidden = true;
      return;
    }
    const [label, icon] = describeWeatherCode(data.code);
    const temp = unit === "f" ? Math.round((data.tempC * 9) / 5 + 32) : Math.round(data.tempC);
    const unitSymbol = unit === "f" ? "°F" : "°C";
    weatherEl.hidden = false;
    weatherEl.innerHTML = `<span class="nt-weather-icon" aria-hidden="true">${icon}</span><span class="nt-weather-temp">${temp}${unitSymbol}</span><span class="nt-weather-meta">${label}${data.city ? ` · ${data.city}` : ""}</span>`;
  }

  async function refreshWeather(force = false) {
    const settings = getSettings();
    if (!settings.showWeather) {
      renderWeatherBadge(null, settings.weatherUnit);
      return;
    }

    const cacheKey = settings.weatherCity.trim().toLowerCase() || "__geo__";
    try {
      const cached = JSON.parse(readStorage(WEATHER_CACHE_KEY) || "null");
      if (!force && cached && cached.key === cacheKey && Date.now() - cached.fetchedAt < 30 * 60 * 1000) {
        renderWeatherBadge(cached, settings.weatherUnit);
        return;
      }
    } catch {
      // ignore corrupted cache
    }

    if (weatherLoading) return;
    weatherLoading = true;

    try {
      let lat = null;
      let lon = null;
      let resolvedCity = settings.weatherCity.trim();

      if (resolvedCity) {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(resolvedCity)}&count=1&language=en&format=json`,
        );
        const geo = await geoRes.json();
        const hit = geo?.results?.[0];
        if (!hit) {
          weatherEl.hidden = false;
          weatherEl.textContent = `City not found: ${resolvedCity}`;
          return;
        }
        lat = hit.latitude;
        lon = hit.longitude;
        resolvedCity = hit.name;
      } else if ("geolocation" in navigator) {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 });
        });
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
        resolvedCity = "Local";
      } else {
        weatherEl.hidden = true;
        return;
      }

      const wxRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`,
      );
      const wx = await wxRes.json();
      const tempC = wx?.current?.temperature_2m;
      const code = wx?.current?.weather_code;
      if (typeof tempC !== "number") return;

      const payload = {
        key: cacheKey,
        city: resolvedCity,
        tempC,
        code,
        fetchedAt: Date.now(),
      };
      writeStorage(WEATHER_CACHE_KEY, JSON.stringify(payload));
      renderWeatherBadge(payload, getSettings().weatherUnit);
    } catch {
      if (weatherEl) {
        weatherEl.hidden = false;
        weatherEl.textContent = settings.weatherCity ? "Weather unavailable" : "Set city in settings";
      }
    } finally {
      weatherLoading = false;
    }
  }

  scope.cleanup(() => {
    stopClockTimers();
    if (breatheId) clearTimeout(breatheId);
  });

  return {
    apply() {
      const settings = getSettings();
      morphEl.name = settings.clockShape;
      renderTime(new Date());
      scheduleNext();
      refreshWeather(false);
    },
    start() {
      renderTime(new Date());
      scheduleNext();
      breatheId = setTimeout(breathe, 8500);
    },
    refreshWeather,
    cycleShape() {
      const next = nextClockShape(getSettings().clockShape);
      morphEl.name = next;
      onShapeChange(next, { silent: false });
      return next;
    },
  };
}
