// Lightweight, 100% local Material 3 Expressive Focus Timer & Quick Notes widgets for nt.xdan.cc

const NOTES_KEY = "xdan:newtab:notes";
const TIMER_PRESETS = [
  { id: "focus-25", label: "25m Focus", seconds: 25 * 60 },
  { id: "focus-50", label: "50m Deep", seconds: 50 * 60 },
  { id: "break-5", label: "5m Break", seconds: 5 * 60 },
  { id: "break-15", label: "15m Rest", seconds: 15 * 60 },
];

function formatTimer(totalSec) {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.52);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1400);
  } catch {
    // ignore audio restrictions
  }
}

export function mountWidgets(scope, { onSurfaceChange }) {
  const $ = (id) => document.getElementById(id);
  const dock = $("nt-widget-dock");
  const timerBtn = $("nt-timer-pill");
  const timerPillText = $("nt-timer-pill-text");
  const timerPopover = $("nt-timer-popover");
  const timerDisplay = $("nt-timer-display");
  const timerProgress = $("nt-timer-progress-fill");
  const timerStartBtn = $("nt-timer-start");
  const timerResetBtn = $("nt-timer-reset");
  const timerPresetsEl = $("nt-timer-presets");

  const notesBtn = $("nt-notes-pill");
  const notesDot = $("nt-notes-dot");
  const notesPopover = $("nt-notes-popover");
  const notesArea = $("nt-notes-textarea");
  const notesCount = $("nt-notes-count");
  const notesCopyBtn = $("nt-notes-copy");
  const notesClearBtn = $("nt-notes-clear");

  if (!dock || !timerBtn || !notesBtn) {
    return { setVisibility() {} };
  }

  let activePopover = null; // "timer" | "notes" | null
  let totalSeconds = 25 * 60;
  let remainingSeconds = totalSeconds;
  let running = false;
  let endTimeMs = 0;
  let intervalId = 0;
  let selectedPreset = "focus-25";

  function openPopover(which) {
    const next = activePopover === which ? null : which;
    activePopover = next;
    const timerOpen = next === "timer";
    const notesOpen = next === "notes";
    timerPopover.hidden = !timerOpen;
    notesPopover.hidden = !notesOpen;
    timerBtn.setAttribute("aria-expanded", String(timerOpen));
    notesBtn.setAttribute("aria-expanded", String(notesOpen));
    if (notesOpen) requestAnimationFrame(() => notesArea.focus({ preventScroll: true }));
    onSurfaceChange?.();
  }

  function closePopovers() {
    if (!activePopover) return;
    openPopover(null);
  }

  // ── Focus Timer ──────────────────────────────────────────
  function renderTimer() {
    const label = formatTimer(remainingSeconds);
    timerDisplay.textContent = label;
    const frac = totalSeconds > 0 ? Math.max(0, Math.min(1, 1 - remainingSeconds / totalSeconds)) : 0;
    timerProgress.style.width = `${(frac * 100).toFixed(1)}%`;
    timerStartBtn.textContent = running ? "Pause" : remainingSeconds < totalSeconds && remainingSeconds > 0 ? "Resume" : "Start";
    timerBtn.classList.toggle("nt-widget-active", running);
    timerPillText.textContent = running || remainingSeconds < totalSeconds ? label : "Focus";
    document.title = running ? `${label} · New tab` : "New tab";
    for (const btn of timerPresetsEl.children) {
      btn.setAttribute("aria-pressed", String(btn.dataset.preset === selectedPreset));
    }
  }

  function stopTimerLoop() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = 0;
    }
  }

  function tickTimer() {
    if (!running) return;
    const rem = (endTimeMs - Date.now()) / 1000;
    if (rem <= 0) {
      remainingSeconds = 0;
      running = false;
      stopTimerLoop();
      playGentleChime();
      renderTimer();
      return;
    }
    remainingSeconds = rem;
    renderTimer();
  }

  function toggleTimer() {
    if (running) {
      remainingSeconds = Math.max(0, (endTimeMs - Date.now()) / 1000);
      running = false;
      stopTimerLoop();
    } else {
      if (remainingSeconds <= 0) remainingSeconds = totalSeconds;
      running = true;
      endTimeMs = Date.now() + remainingSeconds * 1000;
      stopTimerLoop();
      intervalId = setInterval(tickTimer, 250);
    }
    renderTimer();
  }

  function selectPreset(preset) {
    selectedPreset = preset.id;
    running = false;
    stopTimerLoop();
    totalSeconds = preset.seconds;
    remainingSeconds = preset.seconds;
    renderTimer();
  }

  TIMER_PRESETS.forEach((preset) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nt-preset-chip";
    btn.dataset.preset = preset.id;
    btn.textContent = preset.label;
    btn.addEventListener("click", () => selectPreset(preset));
    timerPresetsEl.append(btn);
  });

  scope.listen(timerBtn, "click", () => openPopover("timer"));
  scope.listen(timerStartBtn, "click", toggleTimer);
  scope.listen(timerResetBtn, "click", () => {
    running = false;
    stopTimerLoop();
    remainingSeconds = totalSeconds;
    renderTimer();
  });
  scope.cleanup(stopTimerLoop);

  // ── Quick Notes ──────────────────────────────────────────
  function readNotes() {
    try { return localStorage.getItem(NOTES_KEY) || ""; } catch { return ""; }
  }
  function saveNotes(val) {
    try {
      if (!val) localStorage.removeItem(NOTES_KEY);
      else localStorage.setItem(NOTES_KEY, val);
    } catch {
      // ignore quota errors
    }
  }
  function updateNotesMeta() {
    const text = notesArea.value;
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    notesCount.textContent = words === 0 ? "Empty" : words === 1 ? "1 word" : `${words} words`;
    notesDot.hidden = trimmed.length === 0;
  }

  notesArea.value = readNotes();
  updateNotesMeta();

  scope.listen(notesBtn, "click", () => openPopover("notes"));
  scope.listen(notesArea, "input", () => {
    saveNotes(notesArea.value);
    updateNotesMeta();
  });
  scope.listen(notesCopyBtn, "click", async () => {
    if (!notesArea.value) return;
    try {
      await navigator.clipboard.writeText(notesArea.value);
      const prev = notesCopyBtn.textContent;
      notesCopyBtn.textContent = "Copied";
      setTimeout(() => { notesCopyBtn.textContent = prev; }, 1200);
    } catch {
      // clipboard unavailable
    }
  });
  scope.listen(notesClearBtn, "click", () => {
    notesArea.value = "";
    saveNotes("");
    updateNotesMeta();
    notesArea.focus();
  });

  // Dismiss popovers on outside click or Escape
  scope.listen(document, "pointerdown", (e) => {
    if (!activePopover) return;
    const t = e.target;
    if (t instanceof Element && (dock.contains(t) || timerPopover.contains(t) || notesPopover.contains(t))) return;
    closePopovers();
  });
  scope.listen(document, "keydown", (e) => {
    if (e.key === "Escape" && activePopover) closePopovers();
  });

  renderTimer();

  return {
    setVisibility({ showTimer, showNotes }) {
      timerBtn.hidden = !showTimer;
      notesBtn.hidden = !showNotes;
      if (!showTimer && activePopover === "timer") closePopovers();
      if (!showNotes && activePopover === "notes") closePopovers();
      dock.hidden = !showTimer && !showNotes;
      onSurfaceChange?.();
    },
  };
}
