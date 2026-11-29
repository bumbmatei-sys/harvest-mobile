import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
const storageKey = "harvest-appearance-v1";
const themeIds = ["claude", "sage-garden", "amber-slate", "supabase", "indigo-mono", "amber-hearth", "darkmatter", "meridian-blue", "discord-linen", "honey-glow", "honey-glow-gold", "taranom-emerald-gold"];

function setup(mode = "personal", { stored, systemDark = false } = {}) {
  const dom = new JSDOM(`<div id="test-host">${shell}</div>`, { url: "https://harvest.test/", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) globalThis[name] = dom.window[name];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  const listeners = new Set();
  let matches = systemDark;
  const mql = {
    media: "(prefers-color-scheme: dark)", onchange: null,
    get matches() { return matches; },
    addEventListener(name, listener) { if (name === "change") listeners.add(listener); },
    removeEventListener(name, listener) { if (name === "change") listeners.delete(listener); },
    addListener(listener) { listeners.add(listener); },
    removeListener(listener) { listeners.delete(listener); },
  };
  dom.window.matchMedia = () => mql;
  globalThis.matchMedia = dom.window.matchMedia;
  if (stored !== undefined) dom.window.localStorage.setItem(storageKey, stored);
  const host = dom.window.document.getElementById("test-host");
  let root = host.firstElementChild;
  let dispose = mountHarvest(root, { mode });
  const el = (action, value) => root.querySelector(`[data-action="${action}"]${value === undefined ? "" : `[data-value="${value}"]`}`);
  const click = (action, value) => { const target = el(action, value); assert.ok(target, `Missing action ${action}: ${value}`); target.click(); };
  const input = (field, value) => { const target = root.querySelector(`[data-field="${field}"]`); assert.ok(target, `Missing field ${field}`); target.value = value; target.dispatchEvent(new dom.window.Event("input", { bubbles: true })); };
  return {
    dom, get root() { return root; }, el, click, input,
    property(name) { return root.style.getPropertyValue(name).trim(); },
    get systemListenerCount() { return listeners.size; },
    system(value) { matches = value; for (const listener of [...listeners]) listener({ matches, media: mql.media }); },
    openAppearance(currentMode = mode) {
      click("profile");
      if (currentMode === "ministry") { click("core-settings-menu"); click("core-settings", "Appearance"); }
      else { click("pa-preferences"); click("appearance-open"); }
    },
    remount(nextMode = mode) { dispose(); host.innerHTML = shell; root = host.firstElementChild; dispose = mountHarvest(root, { mode: nextMode }); },
    dispose() { dispose(); },
    close() { dispose(); dom.window.close(); },
  };
}

function selected(element) {
  return element?.getAttribute("aria-checked") === "true" || element?.getAttribute("aria-pressed") === "true";
}
function rgb(value) {
  const hex = /^#([a-f0-9]{3}|[a-f0-9]{6})$/i.exec(value);
  if (hex) {
    const expanded = hex[1].length === 3 ? [...hex[1]].map(x => x + x).join("") : hex[1];
    return [0, 2, 4].map(i => parseInt(expanded.slice(i, i + 2), 16) / 255);
  }
  const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(value);
  assert.ok(match, `A resolved RGB color is needed to verify contrast: ${value}`);
  return match.slice(1, 4).map(x => Number(x) / 255);
}
function luminance(value) {
  const channels = rgb(value).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); }
function assertTextContrast(app, label) {
  const softPairs = ["blue", "violet", "sand", "rose", "success", "warning", "danger"].map(tone => [`--hv-${tone}`, `--hv-${tone}-soft`]);
  for (const [text, surface] of [["--hv-fg", "--hv-bg"], ["--hv-fg", "--hv-surface"], ["--hv-muted", "--hv-bg"], ["--hv-muted", "--hv-surface"], ["--hv-muted", "--hv-primary-soft"], ["--hv-fg", "--hv-primary-soft"], ["--hv-on-primary", "--hv-primary"], ...softPairs]) {
    const ratio = contrast(app.property(text), app.property(surface));
    assert.ok(ratio >= 4.5, `${label}: ${text} on ${surface} is ${ratio.toFixed(2)}:1, below 4.5:1`);
  }
}

test("both apps expose the same 12 theme previews and readable Day/Night palettes", () => {
  for (const mode of ["ministry", "personal"]) {
    const app = setup(mode);
    try {
      assert.equal(app.root.dataset.appearanceTheme, "original");
      assert.equal(app.root.dataset.colorPreference, "dark");
      const originalBackground = app.property("--hv-bg");
      app.openAppearance(mode);
      assert.equal(app.root.querySelector(".hv-fab"), null, "Appearance is a focused settings screen");
      assert.equal(app.root.querySelector(".hv-section-dock"), null);
      assert.deepEqual([...app.root.querySelectorAll('[data-action="appearance-theme"]')].map(el => el.dataset.value).sort(), [...themeIds].sort());
      const signatures = new Map();
      for (const theme of themeIds) {
        app.click("appearance-theme", theme);
        assert.equal(app.root.dataset.appearanceTheme, theme);
        assert.ok(selected(app.el("appearance-theme", theme)), `The ${theme} tile announces its selected state`);
        const backgrounds = [];
        for (const appearance of ["light", "dark"]) {
          app.click("appearance-mode", appearance);
          assert.equal(app.root.dataset.colorMode, appearance);
          assert.equal(app.root.dataset.colorPreference, appearance);
          assert.ok(selected(app.el("appearance-mode", appearance)));
          assertTextContrast(app, `${mode}/${theme}/${appearance}`);
          backgrounds.push(app.property("--hv-bg"));
        }
        assert.notEqual(backgrounds[0], backgrounds[1], `${theme} has distinct day and night surfaces`);
        signatures.set(theme, [app.property("--hv-bg"), app.property("--hv-surface"), app.property("--hv-primary")].join("|"));
      }
      // The published 21st Amber Hearth and Darkmatter sources share the same colors
      // (their source fonts differ). Preserve both requested names without inventing colors.
      assert.equal(signatures.get("amber-hearth"), signatures.get("darkmatter"));
      assert.equal(new Set(signatures.values()).size, themeIds.length - 1, "The 12 source-backed themes contain 11 distinct color palettes");
      app.click("appearance-reset");
      assert.equal(app.root.dataset.appearanceTheme, "original");
      assert.equal(app.property("--hv-bg"), originalBackground, "Original Night restores the approved mobile palette");
    } finally { app.close(); }
  }
});

test("theme search filters preview tiles without replacing the selected theme or color mode", () => {
  const app = setup();
  try {
    app.openAppearance();
    app.click("appearance-theme", "claude");
    app.click("appearance-mode", "light");
    const selectedBackground = app.property("--hv-bg");
    app.input("appearance-search", "indigo");
    assert.deepEqual([...app.root.querySelectorAll('[data-action="appearance-theme"]')].map(x => x.dataset.value), ["indigo-mono"]);
    assert.equal(app.root.dataset.appearanceTheme, "claude");
    assert.equal(app.root.dataset.colorPreference, "light");
    assert.equal(app.property("--hv-bg"), selectedBackground);
    app.input("appearance-search", "no theme matches this");
    assert.equal(app.root.querySelectorAll('[data-action="appearance-theme"]').length, 0);
    app.input("appearance-search", "");
    assert.equal(app.root.querySelectorAll('[data-action="appearance-theme"]').length, 12);
    assert.ok(selected(app.el("appearance-theme", "claude")));
  } finally { app.close(); }
});

test("appearance choices survive leaving settings, switching apps and remounting", () => {
  const app = setup();
  try {
    app.openAppearance();
    app.click("appearance-theme", "meridian-blue");
    app.click("appearance-mode", "light");
    const background = app.property("--hv-bg");
    app.click("appearance-back");
    assert.ok(app.el("appearance-open"), "Back returns to personal Preferences");
    app.click("pa-back");
    assert.ok(app.root.querySelector(".pa-home-greeting"));
    assert.equal(app.property("--hv-bg"), background);
    app.click("nav", "Library");
    assert.equal(app.property("--hv-bg"), background);
    app.click("profile");
    app.click("core-mode", "ministry");
    assert.match(app.root.querySelector(".hv-body").textContent, /Workspace analytics/);
    assert.equal(app.root.dataset.appearanceTheme, "meridian-blue");
    assert.equal(app.root.dataset.colorMode, "light");
    app.openAppearance("ministry");
    assert.ok(selected(app.el("appearance-theme", "meridian-blue")));
    assert.ok(selected(app.el("appearance-mode", "light")));
    const stored = app.dom.window.localStorage.getItem(storageKey);
    assert.ok(stored, "A saved appearance preference exists");
    app.remount("personal");
    assert.equal(app.root.dataset.appearanceTheme, "meridian-blue");
    assert.equal(app.root.dataset.colorPreference, "light");
    assert.equal(app.property("--hv-bg"), background);
    assert.equal(app.dom.window.localStorage.getItem(storageKey), stored);
  } finally { app.close(); }
});

test("System follows device appearance while explicit modes stay fixed and cleanup removes its listener", () => {
  const app = setup("personal", { systemDark: false });
  try {
    app.openAppearance();
    app.click("appearance-theme", "sage-garden");
    app.click("appearance-mode", "system");
    assert.equal(app.root.dataset.colorPreference, "system");
    assert.equal(app.root.dataset.colorMode, "light");
    assert.equal(app.systemListenerCount, 1);
    const light = app.property("--hv-bg");
    app.system(true);
    assert.equal(app.root.dataset.colorMode, "dark");
    assert.notEqual(app.property("--hv-bg"), light);
    assert.ok(selected(app.el("appearance-mode", "system")));
    app.click("appearance-mode", "light");
    app.system(false);
    app.system(true);
    assert.equal(app.root.dataset.colorMode, "light", "Explicit Day ignores subsequent device changes");
    app.click("appearance-mode", "system");
    app.remount();
    assert.equal(app.systemListenerCount, 1, "Remount installs one listener rather than accumulating handlers");
    assert.equal(app.root.dataset.colorPreference, "system");
    assert.equal(app.root.dataset.colorMode, "dark");
    app.dispose(); app.dispose();
    assert.equal(app.systemListenerCount, 0);
    const oldMode = app.root.dataset.colorMode;
    app.system(false);
    assert.equal(app.root.dataset.colorMode, oldMode, "An unmounted app stops responding to media changes");
  } finally { app.close(); }
});

test("invalid saved appearance data falls back to Original Night without blocking either app", () => {
  for (const stored of ["not JSON", JSON.stringify({ theme: "missing-theme", mode: "sepia" }), "null", JSON.stringify({ theme: "<script>", mode: {} })]) {
    const app = setup("ministry", { stored, systemDark: false });
    try {
      assert.equal(app.root.dataset.appearanceTheme, "original");
      assert.equal(app.root.dataset.colorPreference, "dark");
      assert.equal(app.root.dataset.colorMode, "dark");
      assert.match(app.root.querySelector(".hv-body").textContent, /Workspace analytics/);
      app.openAppearance("ministry");
      assert.equal(app.root.querySelectorAll('[data-action="appearance-theme"]').length, 12);
      app.click("appearance-theme", "honey-glow");
      assert.equal(app.root.dataset.appearanceTheme, "honey-glow");
    } finally { app.close(); }
  }
});


test("selected controls and symbolic community colors express the chosen palette", () => {
  for (const mode of ["ministry", "personal"]) {
    const app = setup(mode);
    try {
      app.openAppearance();
      for (const appearance of ["light", "dark"]) {
        app.click("appearance-mode", appearance);
        const signatures = new Set();
        for (const theme of themeIds) {
          app.click("appearance-theme", theme);
          const selectedFill = app.property("--hv-control-selected");
          assert.ok(contrast(selectedFill, app.property("--hv-control-surface")) >= 1.5);
          signatures.add([selectedFill, ...[0, 1, 2, 3].map(i => app.property(`--hv-tile-${i}`))].join("|"));
          for (const i of [0, 1, 2, 3]) assert.ok(contrast(app.property(`--hv-tile-ink-${i}`), app.property(`--hv-tile-${i}`)) >= 4.5, `${mode}/${theme}/${appearance}: community tile ${i}`);
          if (theme === "claude") { const [r,g,b] = rgb(selectedFill); assert.ok(r > g && g > b, "Claude retains a warm selected fill"); }
          if (theme === "supabase") { const [r,g,b] = rgb(selectedFill); assert.ok(g > r && g > b, "Supabase retains its green selected fill"); }
          if (theme === "indigo-mono") { const [r,g,b] = rgb(selectedFill); assert.ok(b > g && b > r, "Indigo retains its blue selected fill"); }
        }
        assert.equal(signatures.size, 11, "The only duplicate is the identical Amber Hearth / Darkmatter source palette");
      }
    } finally { app.close(); }
  }
});
