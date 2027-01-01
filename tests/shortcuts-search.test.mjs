import test from "node:test";
import assert from "node:assert/strict";
import { buildPaletteMatches, buildSearchUrl } from "../src/modules/search.js";
import {
  filterShortcuts,
  getShortcutGroups,
  reorderList,
} from "../src/modules/shortcuts.js";
import { formatGreeting, formatWorldClock, nextClockShape } from "../src/modules/clock.js";
import {
  addTaskItem,
  clearCompletedTasks,
  formatCountdown,
  getModeDurationSec,
  getTaskStats,
  removeTaskItem,
  toggleTaskItem,
} from "../src/modules/widgets.js";

const SAMPLE_SHORTCUTS = [
  { name: "GitHub", url: "https://github.com/", group: "Dev", icon: "", tone: "primary" },
  { name: "YouTube", url: "https://youtube.com/", group: "Media", icon: "", tone: "tertiary" },
  { name: "Gmail", url: "https://mail.google.com/", group: "Work", icon: "", tone: "secondary" },
  { name: "MDN", url: "https://developer.mozilla.org/", group: "Dev", icon: "", tone: "auto" },
];

test("getShortcutGroups returns distinct non-empty groups", () => {
  assert.deepEqual(getShortcutGroups(SAMPLE_SHORTCUTS), ["Dev", "Media", "Work"]);
});

test("filterShortcuts filters by group and search text", () => {
  assert.equal(filterShortcuts(SAMPLE_SHORTCUTS, "Dev").length, 2);
  assert.equal(filterShortcuts(SAMPLE_SHORTCUTS, "all", "git").length, 1);
  assert.equal(filterShortcuts(SAMPLE_SHORTCUTS, "Work", "mail")[0].name, "Gmail");
  assert.equal(filterShortcuts(SAMPLE_SHORTCUTS, "Media", "github").length, 0);
});

test("reorderList moves items cleanly without mutating the original array", () => {
  const original = ["A", "B", "C", "D"];
  const moved = reorderList(original, 0, 2);
  assert.deepEqual(moved, ["B", "C", "A", "D"]);
  assert.deepEqual(original, ["A", "B", "C", "D"]);
  assert.deepEqual(reorderList(original, -1, 2), original);
});

test("buildSearchUrl supports default engine, bang prefixes, and direct URLs", () => {
  const normal = buildSearchUrl("material 3 expressive", "brave");
  assert.equal(normal.engineName, "Brave");
  assert.equal(normal.url, "https://search.brave.com/search?q=material%203%20expressive");

  const bang = buildSearchUrl("d: privacy browser", "google");
  assert.equal(bang.engineName, "DuckDuckGo");
  assert.equal(bang.url, "https://duckduckgo.com/?q=privacy%20browser");

  const direct = buildSearchUrl("xdan.cc", "google");
  assert.equal(direct.direct, true);
  assert.equal(direct.url, "https://xdan.cc/");
});

test("buildPaletteMatches searches both shortcuts and quick commands", () => {
  const siteMatches = buildPaletteMatches("git", SAMPLE_SHORTCUTS, "google");
  assert.equal(siteMatches[0].type, "shortcut");
  assert.equal(siteMatches[0].title, "GitHub");
  assert.equal(siteMatches[siteMatches.length - 1].type, "search");

  const cmdMatches = buildPaletteMatches("> focus", SAMPLE_SHORTCUTS, "google");
  assert.equal(cmdMatches[0].type, "command");
  assert.equal(cmdMatches[0].id, "focus");

  const tasksCmdMatches = buildPaletteMatches("> tasks", SAMPLE_SHORTCUTS, "google");
  assert.equal(tasksCmdMatches[0].type, "command");
  assert.equal(tasksCmdMatches[0].id, "tasks");
});

test("clock and pomodoro helpers format values accurately", () => {
  assert.equal(formatGreeting(9, "Sam"), "Good morning, Sam");
  assert.equal(formatGreeting(15, ""), "Good afternoon");
  assert.equal(formatGreeting(21, "Mia"), "Good evening, Mia");
  assert.notEqual(nextClockShape("9-sided-cookie"), "9-sided-cookie");

  assert.equal(formatCountdown(1500), "25:00");
  assert.equal(formatCountdown(65), "01:05");
  assert.equal(formatCountdown(0), "00:00");
  assert.equal(getModeDurationSec({ mode: "short", focusMins: 25, shortMins: 5, longMins: 15 }), 300);
});

test("Daily Tasks helpers add, toggle, remove, clear completed, and compute progress stats", () => {
  let seq = 0;
  const nextId = () => `id-${++seq}`;

  const emptyAdd = addTaskItem([], "   ", nextId);
  assert.equal(emptyAdd.added, null);
  assert.deepEqual(emptyAdd.tasks, []);

  let tasks = addTaskItem([], "Review PR", nextId).tasks;
  tasks = addTaskItem(tasks, "Ship Wave 2", nextId).tasks;
  tasks = addTaskItem(tasks, "Write docs", nextId).tasks;

  assert.equal(tasks.length, 3);
  assert.deepEqual(getTaskStats(tasks), { total: 3, completed: 0, percent: 0, label: "0/3 done" });

  tasks = toggleTaskItem(tasks, "id-1");
  tasks = toggleTaskItem(tasks, "id-3");
  assert.deepEqual(getTaskStats(tasks), { total: 3, completed: 2, percent: 67, label: "2/3 done" });

  const cleared = clearCompletedTasks(tasks);
  assert.deepEqual(cleared, [{ id: "id-2", text: "Ship Wave 2", done: false }]);
  assert.deepEqual(getTaskStats(cleared), { total: 1, completed: 0, percent: 0, label: "0/1 done" });

  assert.deepEqual(removeTaskItem(cleared, "id-2"), []);
});

test("formatWorldClock formats valid timezones with day/night state and rejects invalid zones", () => {
  // 2026-06-15T14:30:00Z -> UTC 14:30 (day), Tokyo 23:30 (night), New York 10:30 (day)
  const sampleDate = new Date("2026-06-15T14:30:00Z");

  const utc = formatWorldClock("UTC", sampleDate, true);
  assert.equal(utc.label, "UTC");
  assert.equal(utc.time, "14:30");
  assert.equal(utc.hour, 14);
  assert.equal(utc.isDay, true);

  const tokyo = formatWorldClock("Asia/Tokyo", sampleDate, true);
  assert.equal(tokyo.label, "Tokyo");
  assert.equal(tokyo.time, "23:30");
  assert.equal(tokyo.hour, 23);
  assert.equal(tokyo.isDay, false);

  const ny12 = formatWorldClock("America/New_York", sampleDate, false);
  assert.equal(ny12.label, "New York");
  assert.match(ny12.time, /10:30\s*AM/);
  assert.equal(ny12.isDay, true);

  assert.equal(formatWorldClock("Mars/Olympus_Mons", sampleDate, true), null);
  assert.equal(formatWorldClock("", sampleDate, true), null);
});
