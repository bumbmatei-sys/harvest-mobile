import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
function setup() {
  const dom = new JSDOM(shell, { url: "https://harvest.test/", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) globalThis[name] = dom.window[name];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  const root = dom.window.document.body.firstElementChild;
  const dispose = mountHarvest(root, { mode: "personal" });
  const el = (action, value) => root.querySelector(`[data-action="${action}"]${value === undefined ? "" : `[data-value="${value}"]`}`);
  const click = (action, value) => { const target = el(action, value); assert.ok(target, `Missing ${action}: ${value}`); target.click(); };
  const input = (field, value) => {
    const target = root.querySelector(`[data-field="${field}"]`);
    assert.ok(target, `Missing field ${field}`);
    if (target.type === "checkbox") target.checked = value; else target.value = value;
    target.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };
  const body = () => root.querySelector(".hv-body").textContent;
  return { dom, root, el, click, input, body, close() { dispose(); dom.window.close(); } };
}

test("personal account opens member preferences, validates profile changes, and keeps the workspace separate", () => {
  const app = setup();
  try {
    assert.match(app.body(), /Good to see you, Matei/);
    app.click("profile");
    assert.match(app.root.querySelector(".hv-modal-host").textContent, /Personal account · Free/);
    app.click("pa-profile");
    assert.equal(app.root.querySelector(".hv-fab"), null);
    app.input("pa-profile-name", "Alex Member");
    app.input("pa-profile-email", "invalid");
    app.click("pa-profile-save");
    assert.match(app.root.querySelector('[role="alert"]').textContent, /valid email/);
    app.input("pa-profile-email", "alex@example.org");
    app.click("pa-profile-save");
    assert.match(app.body(), /Good to see you, Alex/);
    app.click("profile");
    app.click("pa-preferences");
    app.click("pa-preferences-section", "Notifications");
    app.click("pa-toggle-pref", "email");
    assert.equal(app.el("pa-toggle-pref", "email").getAttribute("aria-checked"), "false");
    app.click("pa-back");
    app.click("pa-choice", "timezone");
    app.click("pa-choice-select", "timezone|Europe/Bucharest");
    assert.match(app.body(), /Europe\/Bucharest/);
    app.click("pa-back");
    assert.ok(app.root.querySelector('.hv-nav [data-value="Bible"]'));
    assert.equal(app.root.querySelector('.hv-nav [data-value="Publish"]'), null);
  } finally { app.close(); }
});

test("discovery filters, saving, checkout validation, payment selection, receipts and membership access connect", () => {
  const app = setup();
  try {
    app.click("nav", "Discover");
    app.input("pa-query", "Growth");
    assert.ok(app.el("pa-product", "p4"));
    assert.equal(app.el("pa-product", "p1"), null);
    app.click("pa-save-product", "p4");
    assert.equal(app.el("pa-save-product", "p4").getAttribute("aria-pressed"), "true");
    app.click("pa-product", "p4");
    assert.equal(app.root.querySelector(".hv-section-dock"), null);
    app.click("pa-product-tab", "Included");
    assert.match(app.body(), /Monthly resources/);
    app.click("pa-checkout", "p4");
    app.input("pa-coupon", "WELCOME20");
    app.click("pa-apply-coupon");
    assert.match(app.body(), /WELCOME20 applied/);
    app.click("pa-checkout-next");
    app.click("pa-add-payment");
    app.click("pa-added-payment", "Mastercard · 8102");
    assert.equal(app.el("pa-payment", "Mastercard · 8102").getAttribute("aria-checked"), "true");
    app.click("pa-checkout-next");
    app.click("pa-checkout-next");
    assert.match(app.root.querySelector('[role="alert"]').textContent, /accept the purchase terms/);
    app.input("pa-agreed", true);
    app.click("pa-checkout-next");
    assert.match(app.body(), /The Growth Circle/);
    assert.ok(app.el("pa-access", "p4"));
    app.click("pa-access", "p4");
    assert.match(app.body(), /Active|membership/i);
    assert.equal(app.root.querySelector(".hv-fab"), null);
  } finally { app.close(); }
});

test("personal saved content, purchase requests and support have editable and confirmation states", () => {
  const app = setup();
  try {
    app.click("nav", "Discover");
    app.click("pa-save-product", "p2");
    app.click("profile");
    app.click("pa-saved");
    assert.ok(app.el("pa-product", "p2"));
    app.click("pa-back");
    app.click("profile");
    app.click("pa-purchases");
    app.click("pa-order", "H-1002");
    assert.match(app.body(), /Foundations of faith/);
    app.click("pa-refund", "H-1002");
    app.input("pa-request-message", "I would like help with this purchase.");
    app.click("pa-refund-send", "H-1002");
    assert.match(app.body(), /Request received/);
    app.click("pa-back");
    app.click("pa-order-filter", "Requests");
    assert.ok(app.el("pa-order", "H-1002"));
    assert.equal(app.el("pa-order", "H-1001"), null);
    app.click("pa-back");
    app.click("profile");
    app.click("pa-help");
    app.click("pa-faq", "2");
    assert.match(app.body(), /Your writing is collected/);
    app.click("pa-support");
    app.click("pa-support-send");
    assert.ok(app.root.querySelector('[role="alert"]'));
    app.input("pa-help-message", "Can you help me find my workshop resources?");
    app.click("pa-support-send");
    assert.match(app.body(), /Message received/);
  } finally { app.close(); }
});

test("Home and notifications open the corresponding course and Scripture screens", () => {
  const app = setup();
  try {
    app.click("pa-notifications");
    app.click("pa-notice-filter", "Unread");
    app.click("pa-notice", "pn2");
    assert.match(app.body(), /Foundations of faith/);
    assert.ok(app.el("st-continue-lesson"));
    assert.equal(app.root.querySelector(".hv-fab"), null);
    app.click("st-back");
    assert.ok(app.root.querySelector(".pa-home-greeting"));
    app.click("st-read-passage", "psalms");
    assert.match(app.body(), /The LORD is my shepherd/);
    assert.equal(app.el("nav", "Bible").getAttribute("aria-current"), "page");
  } finally { app.close(); }
});

test("global search opens the event body from Library and Bible without duplicate event results", () => {
  const app = setup();
  try {
    for (const nav of ["Library", "Bible"]) {
      app.click("nav", nav);
      app.click("search");
      app.input("global-search", "Advent");
      const results = [...app.root.querySelectorAll(".hv-result")].filter(el => el.textContent.includes("Advent prayer evening"));
      assert.equal(results.length, 1);
      app.click("pc-event", "e2");
      assert.match(app.body(), /Advent prayer evening/);
      assert.ok(app.el("pc-register", "e2"));
      assert.equal(app.root.querySelector(".hv-fab"), null);
      app.click("pc-back");
      assert.equal(app.el("nav", nav).getAttribute("aria-current"), "page");
    }
  } finally { app.close(); }
});
