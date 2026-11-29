import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import postcss from "postcss";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const generated = new URL("../src/harvest/generated/", import.meta.url);
const source = await readFile(new URL("shell.ts", generated), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
const stylesheet = await readFile(new URL("styles.css", generated), "utf8");
const themes = ["claude", "sage-garden", "amber-slate", "supabase", "indigo-mono", "amber-hearth", "darkmatter", "meridian-blue", "discord-linen", "honey-glow", "honey-glow-gold", "taranom-emerald-gold"];
// Keep production rules for these controls and their shared ancestors, in their
// original order. Unrelated editors, artwork and tables make JSDOM's otherwise
// useful CSS matching prohibitively slow without adding coverage to this test.
const controlRules = postcss.parse(stylesheet);
const relevantClass = /^(?:hv-(?:phone|header|headrow|body|bottom|floating|section-dock|primary|secondary|nav|chip|account|create|sheet|card|muted|caption|column|grow|fab|home-indicator)|hx-segment|pa-quick|pl-tab|ap-)/;
controlRules.walkRules(rule => {
  const classes = [...rule.selector.matchAll(/\.([\w-]+)/g)].map(match => match[1]);
  if (classes.length && !classes.some(name => relevantClass.test(name))) rule.remove();
});
const controlCSS = controlRules.toString();

// This is a resolved CSS/DOM regression, not browser rendering or screenshot QA.
// JSDOM does not resolve inherited custom properties. Substitute only the live
// root's --hv-* values in the production stylesheet, then let its CSS cascade
// compute the styles on real mounted controls. Icon-local custom properties are
// resolved from their ancestors rather than replacing them with generic ink.
function variables(value, lookup, fallbacks = false) {
  for (let depth = 0; depth < 12; depth++) {
    const next = value.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g, (whole, name, fallback) => {
      const found = lookup(name);
      return found || (fallbacks && fallback !== undefined ? fallback.trim() : whole);
    });
    if (next === value) break;
    value = next;
  }
  return value;
}

function rgba(value) {
  if (value === "transparent") return [0, 0, 0, 0];
  const hex = /^#([a-f\d]{3,8})$/i.exec(value);
  if (hex) {
    const s = hex[1].length <= 4 ? [...hex[1]].map(c => c + c).join("") : hex[1];
    return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)).concat(s.length === 8 ? parseInt(s.slice(6), 16) / 255 : 1);
  }
  const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i.exec(value);
  assert.ok(match, `Expected a resolved color, received ${value}`);
  return match.slice(1, 4).map(Number).concat(match[4] === undefined ? 1 : Number(match[4]));
}
const composite = (front, back) => front.slice(0, 3).map((v, i) => v * front[3] + back[i] * (1 - front[3]));
function luminance(color) {
  return color.slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
}
function ratio(a, b) { const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (hi + .05) / (lo + .05); }
function minimum(a, b, target, label) { const actual = ratio(a, b); assert.ok(actual >= target, `${label}: ${actual.toFixed(2)}:1 < ${target}:1`); }

function setup(mode) {
  const dom = new JSDOM(shell, { url: "https://harvest.test/", pretendToBeVisual: true });
  for (const key of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) globalThis[key] = dom.window[key];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  const root = dom.window.document.body.firstElementChild;
  const dispose = mountHarvest(root, { mode, renderIcons(container) {
    // Empty SVGs keep the production icon consumer selectors; paths are not
    // needed to check computed paint, and this test makes no layout claim.
    for (const placeholder of container.querySelectorAll("i[data-lucide]")) {
      const svg = dom.window.document.createElementNS("http://www.w3.org/2000/svg", "svg");
      for (const attr of placeholder.attributes) svg.setAttribute(attr.name, attr.value);
      placeholder.replaceWith(svg);
    }
  } });
  const style = dom.window.document.createElement("style");
  dom.window.document.head.append(style);
  let styles = new WeakMap(), backgrounds = new WeakMap();
  const reset = () => { styles = new WeakMap(); backgrounds = new WeakMap(); };
  const css = el => { if (!styles.has(el)) styles.set(el, dom.window.getComputedStyle(el)); return styles.get(el); };
  const token = name => root.style.getPropertyValue(name).trim();
  function local(el, name) {
    for (let node = el; node; node = node.parentElement) {
      const value = node.style.getPropertyValue(name) || css(node).getPropertyValue(name);
      if (value) return value.trim();
    }
    return token(name);
  }
  const paint = (el, property) => variables(css(el).getPropertyValue(property), name => local(el, name), true).trim();
  function background(el) {
    if (!el) return [255, 255, 255];
    if (!backgrounds.has(el)) {
      const fill = rgba(paint(el, "background-color") || "transparent");
      backgrounds.set(el, fill[3] === 1 ? fill.slice(0, 3) : composite(fill, background(el.parentElement)));
    }
    return backgrounds.get(el);
  }
  function foreground(el) {
    const value = paint(el, "color");
    if (!value || /^(inherit|currentcolor|canvastext)$/i.test(value)) {
      assert.ok(el.parentElement, "A component must inherit an explicit app foreground");
      return foreground(el.parentElement);
    }
    return composite(rgba(value), background(el));
  }
  function edge(el, targetBackground, label) {
    const candidates = [];
    if (parseFloat(css(el).borderTopWidth) > 0 && css(el).borderTopStyle !== "none") candidates.push(rgba(paint(el, "border-top-color")));
    for (const color of paint(el, "box-shadow").match(/#[a-f\d]{3,8}\b|rgba?\([^)]*\)/gi) || []) candidates.push(rgba(color));
    assert.ok(candidates.some(color => {
      const contrast = ratio(composite(color, background(el)), targetBackground);
      return contrast >= 1.4 && contrast <= 3;
    }), `${label}: a soft border/ring must stay visible without dominating the control`);
  }
  const element = (action, value) => root.querySelector(`[data-action="${action}"]${value === undefined ? "" : `[data-value="${value}"]`}`);
  const click = (action, value) => { const el = element(action, value); assert.ok(el, `Missing ${action}: ${value}`); el.click(); reset(); };
  return {
    root, dom, css, token, background, foreground, edge, element, click,
    materialize(cssText = controlCSS) { style.textContent = variables(cssText, name => name.startsWith("--hv-") ? token(name) : ""); reset(); },
    openAppearance() { click("profile"); if (mode === "ministry") { click("core-settings-menu"); click("core-settings", "Appearance"); } else { click("pa-preferences"); click("appearance-open"); } },
    home() { click("appearance-back"); if (mode === "ministry") click("close-overlay"); else click("pa-back"); },
    close() { dispose(); dom.window.close(); },
  };
}

function text(app, el, target, label) { assert.ok(el, label); minimum(app.foreground(el), app.background(el), target, label); }
function controls(app, selector, label, { selected = false, muted = false, sampleIconRoles = false } = {}) {
  let nodes = [...app.root.querySelectorAll(selector)];
  if (sampleIconRoles) nodes = [...new Map(nodes.map(el => [el.getAttribute("style"), el])).values()];
  assert.ok(nodes.length, `${label}: controls must exist`);
  for (const el of nodes) {
    text(app, el, muted ? 6 : 7, `${label} text ${el.textContent.trim()}`);
    for (const svg of el.querySelectorAll("svg")) text(app, svg, 5.5, `${label} icon`);
    app.edge(el, app.background(el), `${label} inner boundary`);
    app.edge(el, app.background(el.parentElement), `${label} outer boundary`);
    if (selected) minimum(app.background(el), app.background(el.parentElement), 1.5, `${label} selected fill`);
  }
}

test("all themes keep mounted navigation, creation pills and Appearance labels readable in both apps", () => {
  for (const mode of ["ministry", "personal"]) {
    const app = setup(mode);
    try {
      for (const theme of themes) for (const appearance of ["light", "dark"]) {
        const label = `${mode}/${theme}/${appearance}`;
        app.openAppearance(); app.click("appearance-theme", theme); app.click("appearance-mode", appearance); app.materialize();
        for (const selector of [".ap-theme-choice.ap-is-selected .ap-theme-label", ".ap-theme-choice:not(.ap-is-selected) .ap-theme-label", ".ap-mode-choice.ap-is-selected .ap-mode-label", ".ap-mode-choice:not(.ap-is-selected) .ap-mode-label"]) {
          const el = app.root.querySelector(selector);
          text(app, el, el.closest(".ap-is-selected") ? 5.5 : el.classList.contains("ap-mode-label") ? 6 : 7, `${label} appearance label`);
        }
        const surfaces = ["bg", "surface", "elevated", "selected", "field-bg", "primary-soft", "blue-soft", "violet-soft", "sand-soft", "rose-soft", "success-soft", "warning-soft", "danger-soft"];
        for (const surface of surfaces) for (const [ink, target] of [["fg", 7], ["muted", 6], ["subtle", 6], ["sage", 5.5], ["blue", 5.5], ["violet", 5.5], ["sand", 5.5], ["rose", 5.5]]) minimum(rgba(app.token(`--hv-${ink}`)), rgba(app.token(`--hv-${surface}`)), target, `${label} ${ink} on ${surface}`);
        app.home();
        for (const track of app.root.querySelectorAll(".hv-primary,.hv-secondary,.hv-nav")) {
          app.edge(track, app.background(track), `${label} track inner boundary`);
          app.edge(track, app.background(track.parentElement), `${label} track outer boundary`);
          for (const el of track.querySelectorAll("button:not(.hv-on)")) text(app, el, 6, `${label} inactive navigation`);
        }
        controls(app, ".hv-primary button.hv-on,.hv-secondary button.hv-on,.hv-nav button.hv-on", label, { selected: true });
        assert.equal(app.css(app.root.querySelector(".hv-floating-bottom")).backgroundColor, "rgba(0, 0, 0, 0)", "The surrounding dock remains transparent");
        if (mode === "personal") controls(app, ".pa-quick-pill", `${label} quick actions`);
        app.click("quick-create");
        controls(app, ".hv-create-pill", `${label} creation`, { sampleIconRoles: true });
        app.click("close-overlay");
      }
    } finally { app.close(); }
  }
});

test("selected filters, account versions, course tabs and long-press menu consume visible control styles", () => {
  for (const [mode, theme, appearance] of [["ministry", "supabase", "light"], ["ministry", "sage-garden", "dark"], ["personal", "supabase", "light"], ["personal", "sage-garden", "dark"]]) {
    const app = setup(mode), label = `${mode}/${theme}/${appearance}`;
    try {
      app.openAppearance(); app.click("appearance-theme", theme); app.click("appearance-mode", appearance); app.materialize(); app.home();
      app.element("nav", "Home").dispatchEvent(new app.dom.window.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      controls(app, '.hv-nav-shortcut[aria-checked="true"]', `${label} section menu`, { selected: true });
      app.click("nav-shortcuts-dismiss");
      if (mode === "ministry") {
        app.click("nav", "Publish"); app.click("secondary", "Analytics");
        controls(app, ".hv-chip.hv-on", `${label} analytics filters`, { selected: true });
        app.click("secondary", "Publish"); app.click("new-post");
        controls(app, ".hv-account-tab.hv-on", `${label} account versions`, { selected: true });
      } else {
        app.click("nav", "Library");
        controls(app, ".hx-segment.hv-on", `${label} library filters`, { selected: true });
        app.click("pl-course", "p1");
        controls(app, ".pl-tab.pl-active", `${label} course tabs`, { selected: true });
        app.click("pl-course-tab", "Resources");
        controls(app, ".pl-tab.pl-active", `${label} switched course tab`, { selected: true });
      }
    } finally { app.close(); }
  }
});

test("the consumer check rejects the former missing control overrides", () => {
  const app = setup("ministry");
  try {
    app.openAppearance(); app.click("appearance-theme", "supabase"); app.click("appearance-mode", "light"); app.home();
    const previousRules = controlRules.clone();
    previousRules.walkRules(rule => { if (rule.nodes.some(node => node.type === "decl" && node.value.includes("--hv-control-"))) rule.remove(); });
    app.materialize(previousRules.toString());
    assert.throws(() => controls(app, ".hv-nav button.hv-on", "previous active navigation", { selected: true }), /boundary|selected fill/);
    app.materialize();
    controls(app, ".hv-nav button.hv-on", "corrected active navigation", { selected: true });
  } finally { app.close(); }
});

test("generic external text and SVG paint do not replace the app's inherited ink", () => {
  const app = setup("personal");
  try {
    app.openAppearance(); app.click("appearance-theme", "claude"); app.click("appearance-mode", "light"); app.home(); app.click("quick-create");
    const external = app.dom.window.document.createElement("style");
    external.textContent = "span,strong,small { color: #e5e7eb } svg { stroke: #e5e7eb }";
    app.dom.window.document.head.append(external);
    app.materialize();
    const pill = app.root.querySelector(".hv-create-pill"), label = pill.querySelector(".hv-create-label"), svg = pill.querySelector("svg");
    assert.deepEqual(app.foreground(label), app.foreground(pill), "A plain label inherits its own control's ink despite external span styles");
    text(app, label, 7, "creation label with external styles");
    text(app, svg, 5.5, "typed icon with external styles");
    assert.equal(app.css(svg).stroke.toLowerCase(), "currentcolor", "Lucide strokes follow each icon's typed color");
    assert.notDeepEqual(app.foreground(svg), [229, 231, 235], "The icon retains its own theme color");
    app.click("close-overlay"); app.click("profile");
    const strong = app.root.querySelector(".pa-account-intro strong");
    assert.ok(strong);
    assert.deepEqual(app.foreground(strong), app.foreground(strong.closest(".hv-sheet")), "An unstyled account name inherits app ink");
    text(app, strong, 7, "account name with external styles");
  } finally { app.close(); }
});
