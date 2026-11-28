import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);

test("main-screen create, focused workflows, and Eden-style chat navigation", () => {
  const dom = new JSDOM(shell, { url: "http://localhost/", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) globalThis[name] = dom.window[name];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  const root = dom.window.document.body.firstElementChild;
  const dispose = mountHarvest(root);
  const click = (action, value) => {
    const selector = `[data-action="${action}"]${value === undefined ? "" : `[data-value="${value}"]`}`;
    const target = root.querySelector(selector);
    assert.ok(target, `Missing action: ${selector}`);
    target.click();
  };
  const create = () => root.querySelector(".hv-fab");
  try {
    assert.ok(create(), "Home offers global creation");
    click("quick-create");
    assert.equal(create(), null, "Creation chooser hides the global button");
    click("quick-kind", "Article");
    assert.equal(create(), null, "Article workflow hides the global button");
    assert.ok(root.querySelector('[data-field="pb-article-title"]'));
    assert.equal(root.querySelector('[data-field="pb-article-cover"]'), null);
    click("pb-back"); click("pb-discard");
    click("nav", "Home"); click("open-community", "harvest");
    for (const tab of ["Chat", "Forum", "Events", "Messages"]) {
      click("community-tab", tab);
      assert.equal(create(), null, `No global create in community ${tab}`);
    }
    click("community-tab", "Forum");
    assert.ok(root.querySelector('[data-action="cm-new-post"]'), "Contextual writing remains available");
    click("leave-community"); click("nav", "AI");
    const header = root.querySelector(".hv-header");
    assert.equal(header.querySelector('[data-action="search"]'), null);
    assert.equal(header.querySelector(".hv-primary"), null);
    assert.ok(header.querySelector('[data-action="core-ai-menu"]'));
    assert.equal(create(), null);
    click("core-ai-menu");
    assert.match(root.querySelector(".hv-modal-host").textContent, /New chat/);
    assert.match(root.querySelector(".hv-modal-host").textContent, /History/);
    click("core-ai-history"); click("core-ai-open", "chat-welcome");
    assert.match(root.querySelector(".cx-ai-scroll").textContent, /welcoming Sunday gathering/);
    click("core-ai-menu"); click("core-ai-new");
    const field = root.querySelector('[data-field="core-ai-draft"]');
    field.value = "Draft a kind invitation";
    field.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    click("core-ai-send");
    assert.match(root.querySelector(".cx-ai-scroll").textContent, /Draft a kind invitation/);
    assert.ok(root.querySelector(".cx-ai-dock textarea"));
    assert.equal(create(), null);
    click("nav", "Home");
    assert.ok(create(), "Returning home restores global creation");
  } finally { dispose(); dom.window.close(); }
});
