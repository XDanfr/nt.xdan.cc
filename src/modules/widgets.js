const MODE_LABELS = {
  focus: "Focus",
  short: "Short break",
  long: "Long break",
};

export function formatCountdown(totalSec) {
  const clamped = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getModeDurationSec(pomodoro, mode = pomodoro.mode) {
  if (mode === "short") return (pomodoro.shortMins ?? 5) * 60;
  if (mode === "long") return (pomodoro.longMins ?? 15) * 60;
  return (pomodoro.focusMins ?? 25) * 60;
}

export function addTaskItem(tasks, rawText, idFactory = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`) {
  const list = Array.isArray(tasks) ? tasks : [];
  const text = String(rawText ?? "").trim().slice(0, 120);
  if (!text || list.length >= 50) return { tasks: list, added: null };
  const item = { id: idFactory(), text, done: false };
  return { tasks: [...list, item], added: item };
}

export function toggleTaskItem(tasks, taskId) {
  if (!Array.isArray(tasks)) return [];
  return tasks.map((task) => (task.id === taskId ? { ...task, done: !task.done } : task));
}

export function removeTaskItem(tasks, taskId) {
  if (!Array.isArray(tasks)) return [];
  return tasks.filter((task) => task.id !== taskId);
}

export function clearCompletedTasks(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks.filter((task) => !task.done);
}

export function getTaskStats(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const total = list.length;
  const completed = list.filter((task) => Boolean(task.done)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent, label: `${completed}/${total} done` };
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm triad
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1500);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export function createWidgetsController({ $, getSettings, update, reduceMotion = false, scope }) {
  const popoverLayer = $("nt-widgets");
  const cornerDock = $("nt-corner-dock");
  const focusCard = $("nt-widget-focus");
  const notesCard = $("nt-widget-notes");
  const tasksCard = $("nt-widget-tasks");

  // Bottom-right corner trigger buttons & live status pills
  const triggerFocus = $("nt-trigger-focus");
  const triggerFocusPill = $("nt-trigger-focus-pill");
  const triggerNotes = $("nt-trigger-notes");
  const triggerNotesPill = $("nt-trigger-notes-pill");
  const triggerTasks = $("nt-trigger-tasks");
  const triggerTasksPill = $("nt-trigger-tasks-pill");

  const widgetMap = {
    focus: { card: focusCard, trigger: triggerFocus, settingKey: "showFocusWidget" },
    notes: { card: notesCard, trigger: triggerNotes, settingKey: "showNotesWidget" },
    tasks: { card: tasksCard, trigger: triggerTasks, settingKey: "showTasks" },
  };

  let activeWidget = null;
  let closeTimer = 0;

  function updateOriginFromTrigger(card, trigger) {
    if (!card || !trigger || !popoverLayer) return;
    const triggerRect = trigger.getBoundingClientRect();
    const layerRect = popoverLayer.getBoundingClientRect();
    if (!layerRect.width || !triggerRect.width) return;
    const center = triggerRect.left + triggerRect.width / 2 - layerRect.left;
    const pct = Math.max(12, Math.min(94, (center / layerRect.width) * 100));
    card.style.setProperty("--nt-origin-x", `${pct.toFixed(1)}%`);
  }

  function closeWidget({ restoreFocus = false, instant = false } = {}) {
    if (!activeWidget) return;
    const closingId = activeWidget;
    const entry = widgetMap[closingId];
    activeWidget = null;
    clearTimeout(closeTimer);

    if (entry?.trigger) {
      entry.trigger.setAttribute("aria-expanded", "false");
    }
    if (entry?.card) {
      entry.card.classList.remove("nt-popover-open");
      if (instant || reduceMotion) {
        entry.card.hidden = true;
      } else {
        closeTimer = setTimeout(() => {
          if (activeWidget !== closingId) entry.card.hidden = true;
        }, 220);
      }
    }
    if (restoreFocus && entry?.trigger && !entry.trigger.hidden) {
      entry.trigger.focus({ preventScroll: true });
    }
  }

  function openWidget(id, { focusInput = false } = {}) {
    const entry = widgetMap[id];
    if (!entry?.card || !entry.trigger) return;
    const settings = getSettings();
    if (!settings[entry.settingKey]) return;

    if (activeWidget && activeWidget !== id) {
      closeWidget({ instant: true });
    }

    clearTimeout(closeTimer);
    activeWidget = id;
    entry.card.hidden = false;
    updateOriginFromTrigger(entry.card, entry.trigger);
    entry.trigger.setAttribute("aria-expanded", "true");
    void entry.card.offsetWidth;
    requestAnimationFrame(() => {
      if (activeWidget === id) entry.card.classList.add("nt-popover-open");
    });

    if (focusInput) {
      if (id === "notes") notesInput?.focus({ preventScroll: true });
      else if (id === "tasks") tasksInput?.focus({ preventScroll: true });
    }
  }

  function toggleWidget(id) {
    if (activeWidget === id) closeWidget({ restoreFocus: false });
    else openWidget(id, { focusInput: id === "notes" || id === "tasks" });
  }

  for (const [id, entry] of Object.entries(widgetMap)) {
    scope.listen(entry.trigger, "click", () => toggleWidget(id));
  }

  for (const closeBtn of popoverLayer?.querySelectorAll("[data-widget-close]") ?? []) {
    scope.listen(closeBtn, "click", () => closeWidget({ restoreFocus: true }));
  }

  scope.listen(document, "keydown", (event) => {
    if (event.key === "Escape" && activeWidget) {
      event.preventDefault();
      closeWidget({ restoreFocus: true });
    }
  });

  scope.listen(document, "pointerdown", (event) => {
    if (!activeWidget) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (popoverLayer?.contains(target) || cornerDock?.contains(target)) return;
    closeWidget({ restoreFocus: false });
  });

  // Pomodoro DOM
  const modeGroup = $("nt-pomo-modes");
  const timeDisplay = $("nt-pomo-time");
  const statusDisplay = $("nt-pomo-status");
  const ringProgress = $("nt-pomo-ring-progress");
  const toggleBtn = $("nt-pomo-toggle");
  const resetBtn = $("nt-pomo-reset");
  const sessionsEl = $("nt-pomo-sessions");

  // Notes DOM
  const notesInput = $("nt-notes-input");
  const notesCount = $("nt-notes-count");
  const notesCopy = $("nt-notes-copy");
  const notesClear = $("nt-notes-clear");

  // Tasks DOM
  const tasksInput = $("nt-tasks-input");
  const tasksAddBtn = $("nt-tasks-add");
  const tasksList = $("nt-tasks-list");
  const tasksCount = $("nt-tasks-count");
  const tasksProgress = $("nt-tasks-progress");
  const tasksProgressFill = $("nt-tasks-progress-fill");
  const tasksClearBtn = $("nt-tasks-clear");

  const RING_CIRCUMFERENCE = 2 * Math.PI * 26;
  if (ringProgress) {
    ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  }

  let pomoTimerId = 0;
  let notesDebounce = 0;

  function stopTimerLoop() {
    if (pomoTimerId) {
      clearTimeout(pomoTimerId);
      pomoTimerId = 0;
    }
  }

  function computeRemaining(pomo) {
    if (!pomo.running || !pomo.endAt) return pomo.remainingSec;
    return Math.max(0, Math.ceil((pomo.endAt - Date.now()) / 1000));
  }

  function renderPomodoro() {
    const settings = getSettings();
    const pomo = settings.pomodoro;
    const total = getModeDurationSec(pomo);
    const remaining = computeRemaining(pomo);

    // Handle completion if timer expired while tab was open or in background
    if (pomo.running && remaining <= 0) {
      const nextSessions = pomo.mode === "focus" ? (pomo.sessions ?? 0) + 1 : pomo.sessions ?? 0;
      const nextMode = pomo.mode === "focus" ? (nextSessions % 4 === 0 ? "long" : "short") : "focus";
      const nextDur = getModeDurationSec(pomo, nextMode);
      playGentleChime();
      update(
        {
          pomodoro: {
            ...pomo,
            mode: nextMode,
            sessions: nextSessions,
            running: false,
            endAt: null,
            remainingSec: nextDur,
          },
        },
        { silentApply: true },
      );
      stopTimerLoop();
      renderPomodoro();
      return;
    }

    timeDisplay.textContent = formatCountdown(remaining);
    statusDisplay.textContent = pomo.running ? `${MODE_LABELS[pomo.mode]} · Active` : MODE_LABELS[pomo.mode];
    sessionsEl.textContent = `${pomo.sessions ?? 0} done`;

    const fraction = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
    ringProgress.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - fraction)}`;

    toggleBtn.dataset.running = String(pomo.running);
    toggleBtn.setAttribute("aria-label", pomo.running ? "Pause focus timer" : "Start focus timer");
    toggleBtn.querySelector("span").textContent = pomo.running ? "Pause" : remaining < total ? "Resume" : "Start";

    for (const btn of modeGroup.querySelectorAll("button[data-mode]")) {
      const active = btn.dataset.mode === pomo.mode;
      btn.setAttribute("aria-checked", String(active));
      btn.classList.toggle("nt-seg-active", active);
    }

    focusCard.classList.toggle("nt-pomo-running", pomo.running);

    // Sync bottom-right Focus trigger pill & active running styling
    if (triggerFocus && triggerFocusPill) {
      const showPill = pomo.running || remaining < total;
      triggerFocus.classList.toggle("nt-corner-running", pomo.running);
      triggerFocusPill.hidden = !showPill;
      triggerFocusPill.textContent = formatCountdown(remaining);
      triggerFocus.title = pomo.running
        ? `Focus timer · ${formatCountdown(remaining)} remaining`
        : "Focus timer";
    }
  }

  function schedulePomodoroTick() {
    stopTimerLoop();
    const pomo = getSettings().pomodoro;
    if (!pomo.running || document.hidden) return;

    const msLeft = Math.max(0, (pomo.endAt ?? Date.now()) - Date.now());
    const nextTick = msLeft % 1000 || 1000;
    pomoTimerId = setTimeout(() => {
      renderPomodoro();
      schedulePomodoroTick();
    }, Math.min(1000, nextTick + 15));
  }

  function togglePomodoro() {
    const pomo = getSettings().pomodoro;
    if (pomo.running) {
      const remaining = computeRemaining(pomo);
      update(
        { pomodoro: { ...pomo, running: false, endAt: null, remainingSec: remaining } },
        { silentApply: true },
      );
      stopTimerLoop();
      renderPomodoro();
    } else {
      const baseSec = pomo.remainingSec > 0 ? pomo.remainingSec : getModeDurationSec(pomo);
      update(
        { pomodoro: { ...pomo, running: true, endAt: Date.now() + baseSec * 1000, remainingSec: baseSec } },
        { silentApply: true },
      );
      renderPomodoro();
      schedulePomodoroTick();
    }
  }

  function resetPomodoro() {
    const pomo = getSettings().pomodoro;
    const dur = getModeDurationSec(pomo);
    update(
      { pomodoro: { ...pomo, running: false, endAt: null, remainingSec: dur } },
      { silentApply: true },
    );
    stopTimerLoop();
    renderPomodoro();
  }

  function setPomodoroMode(mode) {
    const pomo = getSettings().pomodoro;
    const dur = getModeDurationSec(pomo, mode);
    update(
      { pomodoro: { ...pomo, mode, running: false, endAt: null, remainingSec: dur } },
      { silentApply: true },
    );
    stopTimerLoop();
    renderPomodoro();
  }

  scope.listen(toggleBtn, "click", togglePomodoro);
  scope.listen(resetBtn, "click", resetPomodoro);
  for (const btn of modeGroup.querySelectorAll("button[data-mode]")) {
    scope.listen(btn, "click", () => setPomodoroMode(btn.dataset.mode));
  }

  // Scratchpad notes
  function updateNotesMeta(text) {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    notesCount.textContent = words === 1 ? "1 word" : `${words} words`;
    if (triggerNotesPill) {
      triggerNotesPill.hidden = words === 0;
      triggerNotesPill.textContent = `${words}w`;
    }
  }

  scope.listen(notesInput, "input", () => {
    const text = notesInput.value.slice(0, 4000);
    updateNotesMeta(text);
    clearTimeout(notesDebounce);
    notesDebounce = setTimeout(() => {
      update({ scratchpad: text }, { silentApply: true });
    }, 250);
  });

  scope.listen(notesCopy, "click", async () => {
    if (!notesInput.value) return;
    try {
      await navigator.clipboard.writeText(notesInput.value);
      const original = notesCopy.textContent;
      notesCopy.textContent = "Copied";
      setTimeout(() => {
        notesCopy.textContent = original;
      }, 1200);
    } catch {
      // ignore clipboard denial
    }
  });

  scope.listen(notesClear, "click", () => {
    if (!notesInput.value) return;
    notesInput.value = "";
    updateNotesMeta("");
    update({ scratchpad: "" }, { silentApply: true });
  });

  // Daily Tasks / Quick Checklist
  function renderTasks(animateTaskId = null) {
    if (!tasksList) return;
    const tasks = getSettings().tasks ?? [];
    const stats = getTaskStats(tasks);

    tasksCount.textContent = stats.label;
    tasksProgress.setAttribute("aria-valuenow", String(stats.percent));
    tasksProgressFill.style.width = `${stats.percent}%`;
    tasksClearBtn.hidden = stats.completed === 0;

    if (triggerTasks && triggerTasksPill) {
      triggerTasksPill.hidden = stats.total === 0;
      triggerTasksPill.textContent = `${stats.completed}/${stats.total}`;
      triggerTasks.classList.toggle("nt-corner-complete", stats.total > 0 && stats.completed === stats.total);
    }

    if (tasks.length === 0) {
      const empty = document.createElement("li");
      empty.className = "nt-tasks-empty";
      empty.textContent = "No tasks yet — type a goal and press Enter";
      tasksList.replaceChildren(empty);
      return;
    }

    tasksList.replaceChildren(
      ...tasks.map((task) => {
        const li = document.createElement("li");
        li.className = "nt-task-item";
        li.dataset.done = String(Boolean(task.done));
        if (task.id === animateTaskId) li.classList.add("nt-task-pop");

        const check = document.createElement("button");
        check.type = "button";
        check.className = "nt-task-check";
        check.setAttribute("role", "checkbox");
        check.setAttribute("aria-checked", String(Boolean(task.done)));
        check.setAttribute("aria-label", task.done ? `Mark "${task.text}" incomplete` : `Mark "${task.text}" complete`);
        check.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7.5"/></svg>';
        check.addEventListener("click", () => {
          const next = toggleTaskItem(getSettings().tasks ?? [], task.id);
          update({ tasks: next }, { silentApply: true });
          renderTasks(task.id);
        });

        const label = document.createElement("span");
        label.className = "nt-task-text";
        label.textContent = task.text;
        label.addEventListener("click", () => check.click());

        const del = document.createElement("button");
        del.type = "button";
        del.className = "nt-task-remove";
        del.setAttribute("aria-label", `Remove "${task.text}"`);
        del.textContent = "×";
        del.addEventListener("click", () => {
          const next = removeTaskItem(getSettings().tasks ?? [], task.id);
          update({ tasks: next }, { silentApply: true });
          renderTasks();
        });

        li.append(check, label, del);
        return li;
      }),
    );
  }

  function submitNewTask() {
    if (!tasksInput) return;
    const { tasks: next, added } = addTaskItem(getSettings().tasks ?? [], tasksInput.value);
    if (!added) return;
    tasksInput.value = "";
    update({ tasks: next }, { silentApply: true });
    renderTasks(added.id);
  }

  scope.listen(tasksInput, "keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submitNewTask();
    }
  });
  scope.listen(tasksAddBtn, "click", submitNewTask);
  scope.listen(tasksClearBtn, "click", () => {
    const next = clearCompletedTasks(getSettings().tasks ?? []);
    update({ tasks: next }, { silentApply: true });
    renderTasks();
  });

  scope.listen(document, "visibilitychange", () => {
    if (document.hidden) {
      stopTimerLoop();
    } else {
      renderPomodoro();
      schedulePomodoroTick();
    }
  });

  scope.cleanup(() => {
    stopTimerLoop();
    clearTimeout(notesDebounce);
    clearTimeout(closeTimer);
  });

  return {
    apply() {
      const settings = getSettings();
      if (triggerFocus) triggerFocus.hidden = !settings.showFocusWidget;
      if (triggerNotes) triggerNotes.hidden = !settings.showNotesWidget;
      if (triggerTasks) triggerTasks.hidden = !settings.showTasks;

      // Close open popover if its widget was disabled in Settings
      if (activeWidget && !settings[widgetMap[activeWidget].settingKey]) {
        closeWidget({ instant: true });
      }

      renderPomodoro();
      schedulePomodoroTick();
      if (document.activeElement !== notesInput) {
        notesInput.value = settings.scratchpad ?? "";
      }
      updateNotesMeta(settings.scratchpad ?? "");
      renderTasks();
    },
    openWidget,
    closeWidget,
    toggleWidget,
    togglePomodoro,
  };
}
