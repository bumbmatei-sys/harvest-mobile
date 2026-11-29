import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function setup({ mode = "personal", saved } = {}) {
  const dom = new JSDOM(shell, { url: "http://localhost/", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) globalThis[name] = dom.window[name];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  if (saved) dom.window.localStorage.setItem("harvest-complete-v2", saved);
  const root = dom.window.document.body.firstElementChild;
  const dispose = mountHarvest(root, { mode });
  const element = (action, value) => root.querySelector(`[data-action="${action}"]${value === undefined ? "" : `[data-value="${value}"]`}`);
  const click = (action, value) => { const el = element(action, value); assert.ok(el, `Missing ${action}: ${value}`); el.click(); };
  const input = (field, value) => { const el = root.querySelector(`[data-field="${field}"]`); assert.ok(el, `Missing input ${field}`); el.value = value; el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); return el; };
  return { root, dom, element, click, input, snapshot: () => dom.window.localStorage.getItem("harvest-complete-v2"), close() { dispose(); dom.window.close(); } };
}

test("personal learning expands curriculum, saves courses, and restores course navigation after resources", () => {
  const app = setup();
  try {
    app.click("nav", "Library");
    assert.ok(app.root.querySelector(".pl-learning-summary"));
    assert.ok(app.root.querySelector(".pl-resume"));
    app.click("pl-expand-course", "p1");
    assert.ok(app.root.querySelector('.pl-revealed [data-value="p1:l2"]'));
    app.click("pl-save-course", "p1");
    assert.equal(app.element("pl-save-course", "p1").getAttribute("aria-pressed"), "true");
    app.click("pl-learning-filter", "Saved");
    assert.ok(app.element("pl-course", "p1"));
    app.click("pl-course", "p1");
    assert.match(app.root.querySelector(".pl-course-intro").textContent, /Foundations of faith/);
    assert.equal(app.root.querySelector(".hv-fab"), null);
    app.click("pl-course-tab", "About");
    assert.match(app.root.querySelector(".pl-about").textContent, /What you’ll take away/);
    app.click("pl-course-tab", "Resources");
    app.click("pl-resource", "p1");
    assert.match(app.root.querySelector(".pl-resource-paper").textContent, /A rhythm of prayer/);
    app.click("pl-back");
    assert.ok(app.root.querySelector(".pl-course-intro"));
    app.click("st-back");
    assert.ok(app.root.querySelector(".pl-learning-summary"), "Back returns to Learning, not the intermediate Resources section");
    assert.equal(app.element("secondary", "Learning").getAttribute("aria-pressed"), "true");
  } finally { app.close(); }
});

test("sample lesson playback, transcript seeking, and course completion share persistent progress", async () => {
  const app = setup();
  let saved;
  try {
    app.click("nav", "Library");
    app.click("pl-continue", "p1");
    assert.match(app.root.querySelector(".pl-player-badge").textContent, /Interactive video sample/);
    app.input("pl-seek", "120");
    assert.equal(app.root.querySelector("[data-pl-position]").textContent, "2:00");
    app.click("pl-play");
    assert.equal(app.element("pl-play").getAttribute("aria-label"), "Pause lesson sample");
    app.click("pl-skip", "15");
    assert.equal(app.root.querySelector("[data-pl-position]").textContent, "2:15");
    app.click("pl-rate");
    assert.equal(app.element("pl-rate").textContent.trim(), "1.25×");
    app.click("pl-play");
    app.click("pl-lesson-tab", "Transcript");
    app.click("pl-seek-to", "330");
    assert.equal(app.root.querySelector("[data-pl-position]").textContent, "5:30");
    assert.match(app.root.querySelector(".pl-transcript-line.pl-current").textContent, /Listen/);
    app.click("pl-save-lesson");
    assert.equal(app.element("pl-save-lesson").getAttribute("aria-pressed"), "true");
    app.click("st-complete-lesson");
    assert.equal(app.element("st-complete-lesson").textContent.trim(), "Completed");
    app.click("st-lesson-next");
    assert.match(app.root.querySelector(".pl-player-badge").textContent, /Interactive audio sample/);
    app.click("st-complete-lesson");
    assert.match(app.root.querySelector(".pl-completion").textContent, /COURSE COMPLETE/);
    app.click("pl-library");
    app.click("pl-learning-filter", "Completed");
    assert.match(app.root.querySelector(".pl-course-row").textContent, /3 of 3 lessons · Completed/);
    await wait(230);
    saved = app.snapshot();
    const state = JSON.parse(saved);
    assert.deepEqual(state.modules[3].completed.p1.sort(), ["l1", "l2", "l3"]);
    const learning = state.modules.find(module => module?.playback && module?.savedLessons);
    assert.equal(learning.playback["p1:l2"].position, 330);
    assert.equal(learning.playback["p1:l2"].playing, false);
    assert.ok(learning.finishedAt.p1);
  } finally { app.close(); }
  const restored = setup({ saved });
  try {
    restored.click("nav", "Library");
    restored.click("pl-course", "p1");
    restored.click("pl-lesson", "p1:l2");
    assert.equal(restored.root.querySelector("[data-pl-position]").textContent, "5:30");
    assert.equal(restored.element("st-complete-lesson").textContent.trim(), "Completed");
    restored.click("st-complete-lesson");
    assert.equal(restored.element("st-complete-lesson").textContent.trim(), "Mark complete", "A completed lesson can be reopened for progress tracking");
  } finally { restored.close(); }
});

test("lesson notes support formatting, custom folders, draft resume, save, and confirmed deletion", () => {
  const app = setup();
  try {
    app.click("nav", "Library"); app.click("pl-continue", "p1");
    app.click("pl-new-lesson-note");
    app.input("pl-note-title", "A prayer rhythm to keep");
    const field = app.input("pl-note-body", "Five quiet minutes before breakfast.");
    field.focus(); field.setSelectionRange(0, 5);
    app.click("pl-note-format", "bold");
    assert.match(app.root.querySelector('[data-field="pl-note-body"]').value, /^\*\*Five \*\*/);
    app.click("pl-note-preview");
    assert.match(app.root.querySelector(".pl-note-preview strong").textContent, /Five/);
    app.click("pl-note-preview");
    app.click("pl-note-move", "editor"); app.click("pl-folder-new", "editor");
    app.input("pl-new-folder", "Quiet moments"); app.click("pl-folder-create", "editor");
    assert.match(app.root.querySelector(".pl-note-editor-meta").textContent, /Quiet moments/);
    app.click("pl-back");
    assert.match(app.root.querySelector('[role="dialog"]').textContent, /Keep this note/);
    app.click("pl-note-keep");
    assert.ok(app.root.querySelector(".pl-lesson-heading"), "Keeping a lesson note returns to the lesson");
    app.click("st-course-back"); app.click("st-back"); app.click("secondary", "Notes");
    app.click("pl-resume-note");
    assert.equal(app.root.querySelector('[data-field="pl-note-title"]').value, "A prayer rhythm to keep");
    assert.match(app.root.querySelector('[data-field="pl-note-body"]').value, /before breakfast/);
    app.click("pl-note-save");
    const note = [...app.root.querySelectorAll(".pl-note-open")].find(el => el.textContent.includes("A prayer rhythm to keep"));
    assert.ok(note); assert.match(note.textContent, /Quiet moments/);
    const noteId = note.dataset.value;
    app.click("pl-note-menu", noteId); app.click("pl-note-pin", noteId);
    app.click("pl-note-folder", "Pinned"); assert.ok(app.element("pl-note", noteId));
    app.click("pl-note-menu", noteId); app.click("pl-note-delete", noteId);
    app.click("pl-close"); assert.ok(app.element("pl-note", noteId), "Cancel leaves the note intact");
    app.click("pl-note-menu", noteId); app.click("pl-note-delete", noteId); app.click("pl-note-delete-confirm", noteId);
    assert.equal(app.element("pl-note", noteId), null);
  } finally { app.close(); }
});

test("existing note drafts survive reload and discard restores the saved version", async () => {
  const app = setup(); let saved;
  try {
    app.click("nav", "Library"); app.click("secondary", "Notes"); app.click("pl-note", "n1");
    app.input("pl-note-title", "An unfinished reflection"); app.input("pl-note-body", "Keep this local draft after reload.");
    app.click("pl-back"); app.click("pl-note-keep");
    await wait(230); saved = app.snapshot();
    const store = JSON.parse(saved).modules[3];
    assert.equal(store.noteDrafts.n1.title, "An unfinished reflection");
    assert.equal(store.notes.find(note => note.id === "n1").title, "A rhythm I can return to");
  } finally { app.close(); }
  const restored = setup({ saved });
  try {
    restored.click("nav", "Library"); restored.click("secondary", "Notes"); restored.click("pl-note", "n1");
    assert.equal(restored.root.querySelector('[data-field="pl-note-body"]').value, "Keep this local draft after reload.");
    restored.click("pl-back"); restored.click("pl-note-discard"); restored.click("pl-note", "n1");
    assert.equal(restored.root.querySelector('[data-field="pl-note-title"]').value, "A rhythm I can return to");
    assert.match(restored.root.querySelector('[data-field="pl-note-body"]').value, /A small beginning/);
  } finally { restored.close(); }
});

test("resources can be saved, managed, removed, and reopened from the resource library", () => {
  const app = setup();
  try {
    app.click("nav", "Library"); app.click("secondary", "Resources");
    app.input("pl-query", "prayer");
    assert.equal(app.root.querySelectorAll(".pl-resource-item").length, 1);
    app.click("pl-resource", "pl-prayer-card");
    assert.match(app.root.querySelector(".pl-resource-paper").textContent, /Speak honestly/);
    app.click("pl-save-offline", "pl-prayer-card");
    assert.match(app.root.querySelector(".pl-saved-label").textContent, /Saved in Downloads/);
    app.click("pl-download-menu", "pl-prayer-card"); app.click("pl-open-downloads");
    assert.match(app.root.querySelector(".pl-download-summary").textContent, /1 saved file/);
    app.click("pl-downloads-manage"); app.click("pl-select-download", "pl-prayer-card");
    app.click("pl-remove-downloads"); app.click("pl-close");
    assert.ok(app.element("pl-resource", "pl-prayer-card"));
    app.click("pl-remove-downloads"); app.click("pl-remove-confirm");
    assert.match(app.root.querySelector(".pl-empty").textContent, /Your saved files/);
    app.click("pl-resources");
    assert.ok(app.element("pl-resource", "pl-prayer-card"), "Removing a saved copy preserves course access");
  } finally { app.close(); }
});

test("nested learning details and standalone notes return to the Home screen that opened them", () => {
  const app = setup();
  try {
    app.click("st-learn", "p1");
    app.click("st-continue-lesson");
    app.click("pl-lesson-tab", "Resources");
    app.click("pl-resource", "pl-prayer-card");
    app.click("pl-resource-note");
    app.input("pl-note-body", "A simple rhythm to return to tomorrow.");
    app.click("pl-note-save");
    assert.ok(app.root.querySelector(".pl-resource-paper"), "Saving a resource note returns to the resource");
    app.click("pl-back");
    assert.match(app.root.querySelector(".pl-lesson-heading").textContent, /Building a rhythm of prayer/);
    app.click("st-course-back");
    assert.ok(app.root.querySelector(".pl-course-intro"));
    app.click("st-back");
    assert.ok(app.root.querySelector(".pa-home-greeting"), "Outer Back returns to Home after nested learning transitions");

    app.click("quick-create");
    app.click("quick-kind", "Note");
    app.input("pl-note-title", "An idea from Home");
    app.input("pl-note-body", "Keep this thought close.");
    app.click("pl-note-save");
    assert.ok(app.root.querySelector(".pa-home-greeting"), "A standalone note returns to its originating screen");

    app.click("nav", "Library");
    app.click("pl-course", "p1");
    app.click("st-back");
    assert.ok(app.root.querySelector(".pl-learning-summary"), "A fresh navigation replaces the prior Home origin");
  } finally { app.close(); }
});

test("PersonalLearning does not replace ministry library and course workflows", () => {
  const app = setup({ mode: "ministry" });
  try {
    app.click("nav", "Store"); app.click("primary", "Your access"); app.click("secondary", "Courses");
    assert.equal(app.root.querySelector(".pl-learning-summary"), null);
    app.click("st-learn", "p1");
    assert.ok(app.root.querySelector(".st-detail-intro"));
    assert.equal(app.root.querySelector(".pl-course-intro"), null);
    app.click("st-continue-lesson");
    assert.equal(app.root.querySelector(".pl-player"), null, "Personal sample formats do not alter ministry lessons");
  } finally { app.close(); }
});
