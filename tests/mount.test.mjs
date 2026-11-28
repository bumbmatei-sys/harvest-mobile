import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const shellSource = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(shellSource.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
function setup() {
  const dom = new JSDOM(`<div id="host">${shell}</div>`, { url: "http://localhost/", pretendToBeVisual: true });
  for (const name of ["window", "document", "localStorage", "HTMLElement", "FileReader", "Blob"]) globalThis[name] = dom.window[name];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  const host = dom.window.document.getElementById("host");
  return { dom, host, root: host.firstElementChild };
}
test("Strict Mode cleanup removes listeners before remounting", () => {
  const { dom, host, root } = setup();
  const added = [], removed = [];
  const add = root.addEventListener.bind(root), remove = root.removeEventListener.bind(root);
  root.addEventListener = (name, listener, options) => { added.push([name, listener]); add(name, listener, options); };
  root.removeEventListener = (name, listener, options) => { removed.push([name, listener]); remove(name, listener, options); };
  const dispose = mountHarvest(root);
  assert.match(root.textContent, /Workspace analytics/);
  assert.ok(added.length >= 5);
  dispose(); dispose();
  assert.equal(removed.length, added.length, "Every delegated handler is removed exactly once");
  host.innerHTML = shell;
  const next = host.firstElementChild;
  const disposeAgain = mountHarvest(next);
  next.querySelector('[data-action="nav"][data-value="Publish"]').click();
  assert.match(next.textContent, /What do you want to post/);
  disposeAgain(); dom.window.close();
});
test("personal route mounts its own navigation and icons remain root scoped", () => {
  const { dom, root } = setup();
  const scopes = [];
  const dispose = mountHarvest(root, { mode: "personal", renderIcons: (scope) => scopes.push(scope) });
  const navigation = root.querySelector('[aria-label="Main navigation"]');
  assert.match(navigation.textContent, /Library/);
  assert.match(navigation.textContent, /Bible/);
  assert.doesNotMatch(navigation.textContent, /Publish/);
  assert.ok(scopes.length > 0);
  assert.ok(scopes.every((scope) => scope === root));
  dispose(); dom.window.close();
});
