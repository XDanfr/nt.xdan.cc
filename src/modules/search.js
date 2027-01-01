import { ENGINES, normaliseUrl } from "./storage.js";
import { filterShortcuts } from "./shortcuts.js";

/**
 * Resolves a search string with optional engine bang prefixes (`g:`, `d:`, `b:`, `br:`)
 * or direct domain URLs into a concrete target URL.
 */
export function buildSearchUrl(rawInput, defaultEngineKey = "google", engines = ENGINES) {
  const value = String(rawInput ?? "").trim();
  if (!value) return null;

  // Check bang prefix e.g. "g: material 3", "d: privacy", "br: vite"
  const bangMatch = /^([a-z]{1,3}):\s*(.+)$/i.exec(value);
  if (bangMatch) {
    const bang = bangMatch[1].toLowerCase();
    const rest = bangMatch[2].trim();
    const matchedEngine = Object.values(engines).find((e) => e.bang === bang);
    if (matchedEngine && rest) {
      return {
        url: matchedEngine.url + encodeURIComponent(rest),
        engineName: matchedEngine.name,
        query: rest,
        direct: false,
      };
    }
  }

  // Direct domain / URL detection
  if (/^(https?:\/\/|\S+\.[a-z]{2,}(\/\S*)?$)/i.test(value) && !/\s/.test(value)) {
    const directUrl = normaliseUrl(value);
    if (directUrl) {
      return { url: directUrl, engineName: "Direct", query: value, direct: true };
    }
  }

  const engine = engines[defaultEngineKey] ?? engines.google;
  return {
    url: engine.url + encodeURIComponent(value),
    engineName: engine.name,
    query: value,
    direct: false,
  };
}

export const QUICK_COMMANDS = [
  { id: "focus", label: "Toggle Focus Timer", hint: "Start or pause Pomodoro", keywords: ["focus", "pomodoro", "timer", "start", "pause"] },
  { id: "notes", label: "Toggle Scratchpad", hint: "Show or hide quick notes", keywords: ["notes", "scratchpad", "memo", "write"] },
  { id: "tasks", label: "Toggle Daily Tasks", hint: "Show or hide daily checklist", keywords: ["tasks", "todo", "checklist", "goals", "daily"] },
  { id: "settings", label: "Open Settings", hint: "Customize theme, clock & widgets", keywords: ["settings", "theme", "customize", "preferences"] },
  { id: "add-shortcut", label: "Add Shortcut", hint: "Pin a new site or badge", keywords: ["add", "shortcut", "bookmark", "new"] },
  { id: "cycle-shape", label: "Morph Clock Shape", hint: "Switch to next M3E shape", keywords: ["shape", "morph", "clock"] },
  { id: "cycle-scheme", label: "Toggle Light / Dark", hint: "Switch appearance mode", keywords: ["dark", "light", "mode", "scheme"] },
];

/**
 * Builds instant command-palette entries combining matching shortcuts,
 * slash/chevron quick commands, and web search fallback.
 */
export function buildPaletteMatches(rawInput, shortcuts, engineKey = "google") {
  const trimmed = String(rawInput ?? "").trim();
  if (!trimmed) return [];

  const results = [];

  // Quick commands mode when starting with ">"
  const isCommandPrefix = trimmed.startsWith(">");
  const cmdQuery = (isCommandPrefix ? trimmed.slice(1) : trimmed).trim().toLowerCase();

  if (isCommandPrefix) {
    for (const cmd of QUICK_COMMANDS) {
      if (!cmdQuery || cmd.label.toLowerCase().includes(cmdQuery) || cmd.keywords.some((k) => k.includes(cmdQuery))) {
        results.push({ type: "command", id: cmd.id, title: cmd.label, meta: cmd.hint });
      }
    }
    return results.slice(0, 6);
  }

  // Matching shortcuts first
  const matchingShortcuts = filterShortcuts(shortcuts, "all", trimmed).slice(0, 4);
  for (const s of matchingShortcuts) {
    results.push({
      type: "shortcut",
      title: s.name,
      meta: s.group ? `${s.group} · ${new URL(s.url).hostname.replace(/^www\./, "")}` : new URL(s.url).hostname.replace(/^www\./, ""),
      url: s.url,
    });
  }

  // Also include matching quick commands if query >= 2 chars
  if (trimmed.length >= 2) {
    for (const cmd of QUICK_COMMANDS) {
      if (cmd.keywords.some((k) => k.startsWith(cmdQuery))) {
        results.push({ type: "command", id: cmd.id, title: cmd.label, meta: "Action" });
      }
    }
  }

  // Always offer explicit web search entry when shortcuts/commands are present
  const resolved = buildSearchUrl(trimmed, engineKey);
  if (resolved) {
    results.push({
      type: "search",
      title: resolved.direct ? `Open ${resolved.query}` : `Search ${resolved.engineName} for "${resolved.query}"`,
      meta: resolved.direct ? "Direct URL" : resolved.engineName,
      url: resolved.url,
      raw: trimmed,
    });
  }

  return results.slice(0, 7);
}

const extensionApi = globalThis.browser?.runtime?.id
  ? globalThis.browser
  : globalThis.chrome?.runtime?.id
    ? globalThis.chrome
    : null;

const SUGGEST_ORIGIN = "https://suggestqueries.google.com/*";

export async function allowSuggestionsPermission() {
  if (!extensionApi) return true;
  try {
    return await extensionApi.permissions.request({ origins: [SUGGEST_ORIGIN] });
  } catch {
    return false;
  }
}

export function createSearchController({ $, getSettings, openUrl, onCommand, scope }) {
  const form = $("nt-search");
  const query = $("nt-query");
  const list = $("nt-suggestions");
  const listWrap = $("nt-suggestions-wrap");
  const searchBox = $("nt-search-box");
  const searchIcon = $("nt-search-icon");
  const engineLabel = $("nt-engine-label");
  const mic = $("nt-mic");

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  let items = [];
  let activeIndex = -1;
  let suggestToken = 0;
  let debounce = 0;
  let recognition = null;

  function setListHeight(open) {
    searchBox.classList.toggle("nt-expanded", open);
    listWrap.style.height = open ? `${list.scrollHeight}px` : "0px";
  }

  function closePalette() {
    setListHeight(false);
    items = [];
    activeIndex = -1;
    query.setAttribute("aria-expanded", "false");
    query.removeAttribute("aria-activedescendant");
  }

  function renderEntries(entries) {
    items = entries.slice(0, 7);
    activeIndex = -1;
    list.replaceChildren(
      ...items.map((entry, index) => {
        const li = document.createElement("li");
        li.id = `nt-suggestion-${index}`;
        li.role = "option";
        li.dataset.type = entry.type;
        li.innerHTML = `<span class="nt-palette-badge">${
          entry.type === "shortcut" ? "Site" : entry.type === "command" ? "Cmd" : entry.type === "suggest" ? "Web" : "Go"
        }</span><span class="nt-palette-title"></span><span class="nt-palette-meta"></span>`;
        li.querySelector(".nt-palette-title").textContent = entry.title;
        li.querySelector(".nt-palette-meta").textContent = entry.meta ?? "";
        li.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          executeEntry(entry);
        });
        return li;
      }),
    );
    setListHeight(items.length > 0);
    query.setAttribute("aria-expanded", String(items.length > 0));
  }

  function highlight(index) {
    activeIndex = index;
    [...list.children].forEach((el, i) => el.setAttribute("aria-selected", String(i === index)));
    if (index >= 0) query.setAttribute("aria-activedescendant", `nt-suggestion-${index}`);
    else query.removeAttribute("aria-activedescendant");
  }

  function executeEntry(entry) {
    if (!entry) return;
    if (entry.type === "command") {
      query.value = "";
      closePalette();
      query.blur();
      onCommand(entry.id);
      return;
    }
    if (entry.url) {
      openUrl(entry.url);
    }
  }

  function go(text) {
    const resolved = buildSearchUrl(text, getSettings().engine);
    if (resolved?.url) openUrl(resolved.url);
  }

  function fetchSuggestions(text, baseEntries) {
    const token = ++suggestToken;
    const accept = (data) => {
      if (token !== suggestToken || document.activeElement !== query || !query.value.trim()) return;
      const webItems = Array.isArray(data?.[1])
        ? data[1]
            .filter((s) => typeof s === "string")
            .slice(0, 4)
            .map((s) => ({
              type: "suggest",
              title: s,
              meta: ENGINES[getSettings().engine].name,
              url: buildSearchUrl(s, getSettings().engine)?.url,
            }))
        : [];
      renderEntries([...baseEntries.filter((e) => e.type !== "search"), ...webItems]);
    };

    if (extensionApi) {
      fetch(`https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(text)}`)
        .then((r) => r.json())
        .then(accept, () => {});
      return;
    }

    const callback = `__ntSuggest${token}`;
    const script = document.createElement("script");
    const done = () => {
      delete window[callback];
      script.remove();
    };
    window[callback] = (data) => {
      done();
      accept(data);
    };
    script.onerror = done;
    script.src = `https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(text)}&callback=${callback}`;
    document.head.append(script);
  }

  scope.listen(form, "submit", (event) => {
    event.preventDefault();
    if (activeIndex >= 0 && items[activeIndex]) {
      executeEntry(items[activeIndex]);
      return;
    }
    const trimmed = query.value.trim();
    if (trimmed.startsWith(">") && items[0]) {
      executeEntry(items[0]);
      return;
    }
    go(trimmed);
  });

  scope.listen(query, "input", () => {
    clearTimeout(debounce);
    const text = query.value.trim();
    if (!text) {
      suggestToken++;
      closePalette();
      return;
    }

    const settings = getSettings();
    const localEntries = buildPaletteMatches(text, settings.shortcuts, settings.engine);

    // Show instant local shortcut & command matches immediately (zero latency!)
    const hasLocal = localEntries.some((e) => e.type === "shortcut" || e.type === "command");
    if (hasLocal) {
      renderEntries(localEntries);
    } else if (!settings.suggestions) {
      closePalette();
    }

    if (settings.suggestions && !text.startsWith(">")) {
      debounce = setTimeout(() => fetchSuggestions(text, hasLocal ? localEntries : []), 140);
    }
  });

  scope.listen(query, "keydown", (event) => {
    if (!items.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const n = items.length;
      highlight(event.key === "ArrowDown" ? (activeIndex + 1) % n : (activeIndex - 1 + n) % n);
    } else if (event.key === "Escape") {
      closePalette();
    }
  });

  scope.listen(listWrap, "transitionend", () => {
    if (!items.length) list.replaceChildren();
  });

  scope.listen(query, "focus", () => {
    searchIcon.querySelector("m3e-shape").name = "4-sided-cookie";
  });
  scope.listen(query, "blur", () => {
    searchIcon.querySelector("m3e-shape").name = "circle";
    closePalette();
  });

  // Global keyboard shortcuts: "/" or Ctrl/Cmd+K focuses instant command palette
  scope.listen(document, "keydown", (event) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      query.focus();
      query.select();
    } else if (event.key === "/" && !isTyping) {
      event.preventDefault();
      query.focus();
    }
  });

  // Voice search
  scope.listen(mic, "click", () => {
    if (!SpeechRecognition) return;
    if (recognition) {
      recognition.stop();
      return;
    }
    recognition = new SpeechRecognition();
    recognition.lang = navigator.language;
    recognition.interimResults = true;
    mic.classList.add("nt-listening");
    mic.querySelector("m3e-shape").name = "soft-burst";
    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      query.value = result[0].transcript;
      if (result.isFinal) go(query.value);
    };
    recognition.onend = recognition.onerror = () => {
      recognition = null;
      mic.classList.remove("nt-listening");
      mic.querySelector("m3e-shape").name = "circle";
    };
    recognition.start();
  });

  scope.cleanup(() => {
    clearTimeout(debounce);
    recognition?.abort();
  });

  return {
    apply() {
      const settings = getSettings();
      const engine = ENGINES[settings.engine] ?? ENGINES.google;
      engineLabel.textContent = engine.name;
      query.placeholder = `Search ${engine.name}, sites, or type > commands`;
      mic.hidden = !(settings.voice && SpeechRecognition);
      if (!settings.suggestions && !query.value.trim()) closePalette();
    },
    focus() {
      query.focus({ preventScroll: true });
    },
    hasSpeechSupport: Boolean(SpeechRecognition),
  };
}
