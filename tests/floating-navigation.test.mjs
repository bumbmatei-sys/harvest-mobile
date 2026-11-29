import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);

function setup(mode = "ministry") {
  const dom = new JSDOM(shell, { url: "http://localhost/", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) {
    globalThis[name] = dom.window[name];
  }
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  const root = dom.window.document.body.firstElementChild;
  const dispose = mountHarvest(root, { mode });
  const element = (action, value) => root.querySelector(
    `[data-action="${action}"]${value === undefined ? "" : `[data-value="${value}"]`}`
  );
  const click = (action, value) => {
    const target = element(action, value);
    assert.ok(target, `Missing action ${action}${value === undefined ? "" : `: ${value}`}`);
    target.click();
  };
  return {
    root, dom, element, click,
    close() { dispose(); dom.window.close(); },
  };
}

function assertFloating(app, { sections = true, create = true, label = "Main navigation" } = {}) {
  const phone = app.root.querySelector(".hv-phone");
  const bottom = app.root.querySelector(".hv-bottom");
  const dock = bottom.querySelector(".hv-section-dock");
  assert.ok(phone.classList.contains("hv-floating-navigation"), "Phone reserves space for its floating navigation");
  assert.ok(bottom.classList.contains("hv-floating-bottom"), "Only the navigation container floats");
  assert.ok(bottom.querySelector(`.hv-nav[aria-label="${label}"]`), `${label} remains available`);
  assert.equal(phone.classList.contains("hv-with-section-dock"), sections);
  assert.equal(Boolean(dock), sections);
  assert.equal(app.root.querySelectorAll(".hv-secondary").length, sections ? 1 : 0);
  assert.equal(app.root.querySelector(".hv-header .hv-secondary"), null, "Secondary pills do not reappear in the header");
  assert.equal(Boolean(app.root.querySelector(".hv-fab")), create);
  if (sections) {
    assert.ok(dock.querySelector(".hv-secondary"), "Secondary actions belong to the bottom section row");
    if (create) assert.ok(dock.querySelector(".hv-fab"), "The create button shares the section row");
  }
}

function assertFocused(app) {
  const phone = app.root.querySelector(".hv-phone");
  assert.equal(phone.classList.contains("hv-floating-navigation"), false);
  assert.equal(phone.classList.contains("hv-with-section-dock"), false);
  assert.equal(app.root.querySelector(".hv-floating-bottom"), null);
  assert.equal(app.root.querySelector(".hv-section-dock"), null);
  assert.equal(app.root.querySelector(".hv-secondary"), null);
  assert.equal(app.root.querySelector(".hv-fab"), null);
  assert.equal(app.root.querySelector(".hv-bottom .hv-nav"), null);
}

test("bottom section pills switch real screens while primary text pills stay in the header", () => {
  const app = setup();
  try {
    assertFloating(app);
    const primary = app.root.querySelector(".hv-header .hv-primary");
    assert.ok(primary);
    assert.equal(primary.querySelector("[data-lucide], svg"), null, "Primary pills remain text only");
    assert.match(app.root.querySelector(".hv-body").textContent, /Workspace analytics/);

    app.click("primary", "Office");
    assertFloating(app);
    app.click("secondary", "Mail");
    assert.equal(app.element("secondary", "Mail").getAttribute("aria-pressed"), "true");
    assert.ok(app.root.querySelector(".of-inbox-head"));
    assertFloating(app);

    app.click("secondary", "Calendar");
    assert.equal(app.element("secondary", "Calendar").getAttribute("aria-pressed"), "true");
    assert.ok(app.root.querySelector(".of-month-grid"));
    app.click("nav", "People");
    app.click("primary", "Connect");
    app.click("secondary", "Forms");
    assert.ok(app.root.querySelector(".pm-form-card"), "The relocated Forms pill opens Connect forms");
    assertFloating(app);

    app.click("nav", "Publish");
    assert.ok(app.element("new-post"));
    app.click("secondary", "Scheduled");
    assert.ok(app.element("scheduling"), "The relocated Scheduled pill opens scheduling controls");
    assert.equal(app.element("secondary", "Scheduled").getAttribute("aria-pressed"), "true");
    assertFloating(app);
  } finally { app.close(); }
});

test("opening and dismissing creation preserves the bottom section row's scroll position", () => {
  const app = setup();
  try {
    app.click("primary", "Office");
    app.root.querySelector(".hv-secondary").scrollLeft = 140;
    app.root.querySelector(".hv-body").scrollTop = 85;
    app.click("quick-create");
    assert.ok(app.root.querySelector('.hv-modal-host [role="dialog"]'));
    assert.equal(app.root.querySelectorAll(".hv-create-pill").length, 33);
    assert.equal(app.root.querySelector(".hv-secondary").scrollLeft, 140, "Opening the chooser must not jump the section bar to its beginning");
    assert.equal(app.root.querySelector(".hv-body").scrollTop, 85);
    assert.equal(app.root.querySelector(".hv-fab"), null, "The chooser suppresses the duplicate global +");

    app.click("close-overlay");
    assert.equal(app.root.querySelector('.hv-modal-host [role="dialog"]'), null);
    assert.equal(app.root.querySelector(".hv-secondary").scrollLeft, 140, "Closing the chooser retains the section bar position");
    assert.equal(app.root.querySelector(".hv-body").scrollTop, 85);
    assertFloating(app);
    app.click("secondary", "Tasks");
    assert.ok(app.element("of-new-task"), "The bar remains interactive after the overlay round trip");
  } finally { app.close(); }
});

test("message details, email creation, and social editors keep their own footer without floating navigation", () => {
  const app = setup();
  try {
    app.click("primary", "Office");
    app.click("secondary", "Mail");
    app.click("of-mail-open", "m1");
    assertFocused(app);
    assert.ok(app.root.querySelector(".of-thread-message"));
    app.click("of-back");
    assertFloating(app);

    app.click("quick-create");
    app.click("quick-kind", "Email");
    assertFocused(app);
    assert.ok(app.root.querySelector('.hv-bottom .of-compose-footer [data-action="of-mail-save"]'), "Email keeps its Save draft footer");
    assert.ok(app.root.querySelector('.hv-header [data-action="of-mail-send"]'));
    app.click("of-compose-close");
    assertFloating(app);

    app.click("nav", "Publish");
    app.click("new-post");
    assertFocused(app);
    assert.ok(app.root.querySelector(".hv-bottom .hv-toolbar"), "The social composer keeps its media toolbar");
    assert.ok(app.root.querySelector('.hv-bottom [data-action="save-draft"]'));
    app.click("close-editor");
    assertFloating(app);
    app.click("secondary", "Scheduled");
    app.click("scheduling");
    assertFocused(app);
    assert.ok(app.root.querySelector('.hv-bottom [data-action="save-settings"]'), "Scheduling keeps its Save changes footer");
    app.click("back-main");
    assertFloating(app);
  } finally { app.close(); }
});

test("AI and community retain their own floating navigation without section pills or global creation", () => {
  const app = setup();
  try {
    app.click("nav", "AI");
    assertFloating(app, { sections: false, create: false });
    assert.ok(app.root.querySelector(".hv-body.cx-ai-body .cx-ai-dock"), "AI keeps its anchored composer container");
    assert.equal(app.root.querySelector(".hv-header .hv-primary"), null);
    assert.equal(app.root.querySelector('.hv-header [data-action="search"]'), null);
    app.click("core-ai-menu");
    app.click("core-ai-history");
    app.click("core-ai-open", "chat-welcome");
    assert.match(app.root.querySelector(".cx-ai-scroll").textContent, /welcoming Sunday gathering/);
    assertFloating(app, { sections: false, create: false });

    app.click("nav", "Home");
    app.click("open-community", "harvest");
    for (const tab of ["Chat", "Forum", "Events", "Messages"]) {
      app.click("community-tab", tab);
      assertFloating(app, { sections: false, create: false, label: "Community navigation" });
      assert.equal(app.element("community-tab", tab).getAttribute("aria-current"), "page");
    }
    app.click("leave-community");
    assertFloating(app);
  } finally { app.close(); }
});

test("Personal section navigation works and course or lesson footers replace the floating controls", () => {
  const app = setup("personal");
  try {
    assertFloating(app);
    const nav = app.root.querySelector('.hv-nav[aria-label="Main navigation"]');
    assert.match(nav.textContent, /Library/);
    assert.doesNotMatch(nav.textContent, /Publish/);
    app.click("nav", "Library");
    assertFloating(app, { create: false });
    app.click("secondary", "Notes");
    assertFloating(app);
    assert.ok(app.root.querySelector(".pl-note-row"));
    assert.equal(app.element("secondary", "Notes").getAttribute("aria-pressed"), "true");

    app.click("secondary", "Learning");
    app.click("pl-course", "p1");
    assertFocused(app);
    assert.ok(app.root.querySelector('.hv-bottom [data-action="st-continue-lesson"]'), "Course access keeps its Continue learning action");
    app.click("st-continue-lesson");
    assertFocused(app);
    const complete = app.root.querySelector('.hv-bottom [data-action="st-complete-lesson"]');
    assert.ok(complete, "The lesson keeps its completion controls");
    app.click("st-complete-lesson");
    assert.equal(app.element("st-complete-lesson").textContent.trim(), "Completed");
    app.click("st-course-back");
    app.click("st-back");
    assertFloating(app, { create: false });
    assert.equal(app.element("secondary", "Learning").getAttribute("aria-pressed"), "true");
  } finally { app.close(); }
});
