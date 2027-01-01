import { normaliseUrl } from "./storage.js";

const HOVER_SHAPES = [
  "4-sided-cookie",
  "sunny",
  "soft-burst",
  "8-leaf-clover",
  "puffy-diamond",
  "6-sided-cookie",
];

const AUTO_TONES = ["primary", "secondary", "tertiary"];

const ICONS = {
  left: "M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6z",
  right: "M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z",
  edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z",
  remove: "M7 21q-.82 0-1.41-.59Q5 19.83 5 19V6H4V4h5V3h6v1h5v2h-1v13q0 .83-.59 1.41Q17.83 21 17 21Zm2-4h2V8H9Zm4 0h2V8h-2Z",
  add: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z",
};

const iconSvg = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

/**
 * Extracts distinct, sorted group names from a list of shortcuts.
 */
export function getShortcutGroups(shortcuts) {
  const seen = new Set();
  for (const s of shortcuts) {
    const g = String(s?.group ?? "").trim();
    if (g) seen.add(g);
  }
  return [...seen];
}

/**
 * Filters shortcuts by group ("all" or exact group name) and optional search query.
 */
export function filterShortcuts(shortcuts, activeGroup = "all", query = "") {
  const q = String(query ?? "").trim().toLowerCase();
  const group = String(activeGroup ?? "all");
  return shortcuts.filter((s) => {
    if (group !== "all" && (s.group || "") !== group) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.url.toLowerCase().includes(q) ||
      (s.group || "").toLowerCase().includes(q)
    );
  });
}

/**
 * Returns a new array with the item at `from` moved to `to` (pure, non-mutating).
 */
export function reorderList(list, from, to) {
  if (!Array.isArray(list)) return [];
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) {
    return [...list];
  }
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function createShortcutsController({ $, getSettings, update, openUrl, framed, scope }) {
  const nav = $("nt-shortcuts");
  const groupsBar = $("nt-shortcut-groups");
  const editToggle = $("nt-edit-toggle");
  const editHint = $("nt-edit-hint");
  const dialog = $("nt-shortcut-dialog");
  const titleEl = $("nt-shortcut-title");
  const form = $("nt-shortcut-form");
  const nameField = $("nt-shortcut-name");
  const urlField = $("nt-shortcut-url");
  const groupField = $("nt-shortcut-group");
  const iconField = $("nt-shortcut-icon");
  const toneGroup = $("nt-shortcut-tone");

  let editMode = false;
  let editingIndex = -1;
  let dragFrom = -1;
  let selectedTone = "auto";

  function syncToneButtons() {
    for (const btn of toneGroup.querySelectorAll("button[data-value]")) {
      const active = btn.dataset.value === selectedTone;
      btn.setAttribute("aria-checked", String(active));
      btn.classList.toggle("nt-seg-active", active);
    }
  }

  for (const btn of toneGroup.querySelectorAll("button[data-value]")) {
    scope.listen(btn, "click", () => {
      selectedTone = btn.dataset.value;
      syncToneButtons();
    });
  }

  function moveShortcut(fromIndex, toIndex) {
    const shortcuts = getSettings().shortcuts;
    if (toIndex < 0 || toIndex >= shortcuts.length || fromIndex === toIndex) return;
    const next = reorderList(shortcuts, fromIndex, toIndex);
    update({ shortcuts: next }, { skipRenderShortcuts: true });
    render(toIndex);
  }

  function renderGroups() {
    const settings = getSettings();
    const groups = getShortcutGroups(settings.shortcuts);
    groupsBar.replaceChildren();
    if (groups.length === 0) {
      groupsBar.hidden = true;
      return;
    }

    groupsBar.hidden = false;
    const active = groups.includes(settings.activeGroup) ? settings.activeGroup : "all";
    const allOptions = [{ id: "all", label: "All" }, ...groups.map((g) => ({ id: g, label: g }))];

    for (const opt of allOptions) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "nt-group-pill";
      pill.setAttribute("aria-pressed", String(opt.id === active));
      pill.textContent = opt.label;
      pill.addEventListener("click", () => update({ activeGroup: opt.id }));
      groupsBar.append(pill);
    }
  }

  function render(focusIndex) {
    const settings = getSettings();
    const groups = getShortcutGroups(settings.shortcuts);
    const activeGroup = groups.includes(settings.activeGroup) ? settings.activeGroup : "all";
    renderGroups();

    nav.replaceChildren();
    nav.classList.toggle("nt-editing", editMode);

    // Map visible items back to their real indices in settings.shortcuts
    const visiblePairs = [];
    settings.shortcuts.forEach((shortcut, realIndex) => {
      if (activeGroup === "all" || (shortcut.group || "") === activeGroup) {
        visiblePairs.push({ shortcut, realIndex });
      }
    });

    visiblePairs.forEach(({ shortcut, realIndex }, visibleIndex) => {
      const item = document.createElement("div");
      item.className = "nt-shortcut-item";
      const resolvedTone =
        shortcut.tone && shortcut.tone !== "auto"
          ? shortcut.tone
          : AUTO_TONES[realIndex % AUTO_TONES.length];
      item.dataset.tone = resolvedTone;

      const link = document.createElement(editMode ? "div" : "a");
      link.className = "nt-shortcut";
      if (!editMode) {
        link.href = shortcut.url;
        if (framed) link.target = "_top";
      }

      const tile = document.createElement("span");
      tile.className = "nt-tile";
      const shape = document.createElement("m3e-shape");
      shape.name = "circle";

      const letter = document.createElement("span");
      letter.className = "nt-letter";
      letter.textContent = shortcut.icon || (shortcut.name || "?").slice(0, 1).toUpperCase();

      tile.append(shape, letter);

      // Only fetch favicon if user didn't pick a custom emoji/icon badge
      if (!shortcut.icon) {
        const img = document.createElement("img");
        img.alt = "";
        img.loading = "lazy";
        img.src = `https://icons.duckduckgo.com/ip3/${new URL(shortcut.url).hostname}.ico`;
        img.addEventListener("error", () => img.remove(), { once: true });
        tile.append(img);
      }

      if (!editMode && visibleIndex < 9) {
        const kbd = document.createElement("span");
        kbd.className = "nt-kbd-badge";
        kbd.textContent = String(visibleIndex + 1);
        tile.append(kbd);
      }

      const label = document.createElement("span");
      label.className = "nt-label";
      label.textContent = shortcut.name;
      link.append(tile, label);

      const hoverShape = HOVER_SHAPES[realIndex % HOVER_SHAPES.length];
      const on = () => {
        shape.name = hoverShape;
      };
      const off = () => {
        shape.name = "circle";
      };
      item.addEventListener("pointerenter", on);
      item.addEventListener("pointerleave", off);
      item.addEventListener("focusin", on);
      item.addEventListener("focusout", off);
      item.append(link);

      if (editMode) {
        item.draggable = true;
        item.addEventListener("dragstart", (event) => {
          dragFrom = realIndex;
          item.classList.add("nt-dragging");
          event.dataTransfer.effectAllowed = "move";
        });
        item.addEventListener("dragend", () => {
          dragFrom = -1;
          item.classList.remove("nt-dragging");
        });
        item.addEventListener("dragover", (event) => {
          if (dragFrom >= 0) {
            event.preventDefault();
            item.classList.add("nt-drop");
          }
        });
        item.addEventListener("dragleave", () => item.classList.remove("nt-drop"));
        item.addEventListener("drop", (event) => {
          event.preventDefault();
          moveShortcut(dragFrom, realIndex);
        });

        const tools = document.createElement("div");
        tools.className = "nt-tools";
        const tool = (name, toolLabel, action, disabled) => {
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.tool = name;
          button.setAttribute("aria-label", `${toolLabel} ${shortcut.name}`);
          button.innerHTML = iconSvg(ICONS[name]);
          button.disabled = disabled;
          button.addEventListener("click", action);
          tools.append(button);
          return button;
        };
        tool("left", "Move left", () => moveShortcut(realIndex, realIndex - 1), realIndex === 0);
        const editBtn = tool("edit", "Edit", () => openDialog(realIndex), false);
        tool(
          "remove",
          "Remove",
          () => {
            const next = settings.shortcuts.filter((_, i) => i !== realIndex);
            update({ shortcuts: next }, { skipRenderShortcuts: true });
            render(Math.min(realIndex, next.length - 1));
          },
          false,
        );
        tool(
          "right",
          "Move right",
          () => moveShortcut(realIndex, realIndex + 1),
          realIndex === settings.shortcuts.length - 1,
        );
        item.append(tools);
        if (focusIndex === realIndex) requestAnimationFrame(() => editBtn.focus());
      }

      nav.append(item);
    });

    const add = document.createElement("button");
    add.type = "button";
    add.className = "nt-shortcut nt-add";
    add.innerHTML = `<span class="nt-tile"><m3e-shape name="circle"></m3e-shape>${iconSvg(ICONS.add)}</span><span class="nt-label">Add</span>`;
    const addShape = add.querySelector("m3e-shape");
    add.addEventListener("pointerenter", () => {
      addShape.name = "8-leaf-clover";
    });
    add.addEventListener("pointerleave", () => {
      addShape.name = "circle";
    });
    add.addEventListener("click", () => openDialog(-1));
    const addItem = document.createElement("div");
    addItem.className = "nt-shortcut-item";
    addItem.append(add);
    nav.append(addItem);
  }

  function openDialog(index) {
    editingIndex = index;
    const settings = getSettings();
    const existing = settings.shortcuts[index];
    titleEl.textContent = existing ? "Edit shortcut" : "Add shortcut";
    nameField.value = existing?.name ?? "";
    urlField.value = existing?.url ?? "";
    groupField.value = existing?.group ?? (settings.activeGroup !== "all" ? settings.activeGroup : "");
    iconField.value = existing?.icon ?? "";
    selectedTone = existing?.tone ?? "auto";
    syncToneButtons();
    urlField.setCustomValidity("");
    dialog.show();
  }

  function saveDialog() {
    const url = normaliseUrl(urlField.value);
    if (!url) {
      urlField.setCustomValidity("Enter a valid web address");
      urlField.reportValidity();
      return;
    }
    const name = nameField.value.trim().slice(0, 24) || new URL(url).hostname.replace(/^www\./, "").slice(0, 24);
    const group = groupField.value.trim().slice(0, 18);
    const icon = iconField.value.trim().slice(0, 4);
    const entry = { name, url, group, icon, tone: selectedTone };

    const next = [...getSettings().shortcuts];
    if (editingIndex >= 0) next[editingIndex] = entry;
    else next.push(entry);

    update({ shortcuts: next });
    dialog.close();
  }

  scope.listen(editToggle, "click", () => {
    editMode = !editMode;
    editToggle.setAttribute("aria-pressed", String(editMode));
    editToggle.querySelector("span").textContent = editMode ? "Done" : "Edit";
    editHint.hidden = !editMode;
    render();
  });

  scope.listen(urlField, "input", () => urlField.setCustomValidity(""));
  scope.listen($("nt-shortcut-save"), "click", saveDialog);
  scope.listen($("nt-shortcut-cancel"), "click", () => dialog.close());
  scope.listen(form, "submit", (e) => {
    e.preventDefault();
    saveDialog();
  });
  scope.listen(form, "keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveDialog();
    }
  });

  // Keyboard quick-launch Alt+1..9 and Alt hold badge preview
  scope.listen(document, "keydown", (event) => {
    if (event.key === "Alt") {
      nav.classList.add("nt-show-kbds");
      return;
    }
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    const digit = Number(event.key);
    if (!Number.isInteger(digit) || digit < 1 || digit > 9) return;
    const settings = getSettings();
    if (!settings.showShortcuts) return;
    const visible = filterShortcuts(settings.shortcuts, settings.activeGroup);
    const target = visible[digit - 1];
    if (target) {
      event.preventDefault();
      openUrl(target.url);
    }
  });
  scope.listen(document, "keyup", (event) => {
    if (event.key === "Alt") nav.classList.remove("nt-show-kbds");
  });
  scope.listen(window, "blur", () => nav.classList.remove("nt-show-kbds"));

  return {
    render,
    openAddDialog: () => openDialog(-1),
  };
}
