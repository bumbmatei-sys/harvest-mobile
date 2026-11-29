import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
function setup(mode="ministry") {
  const dom = new JSDOM(shell, { url:"http://localhost/", pretendToBeVisual:true });
  for(const name of ["window","document","localStorage","HTMLElement","FileReader","Blob"])globalThis[name]=dom.window[name];
  globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
  dom.window.HTMLElement.prototype.scrollIntoView=function(){};
  const root=dom.window.document.body.firstElementChild;
  const dispose=mountHarvest(root,{mode});
  const element=(action,value)=>root.querySelector(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`);
  const click=(action,value)=>{const el=element(action,value);assert.ok(el,`${action}: ${value}`);el.click();};
  const pointer=(target,type,x=90,y=720)=>target.dispatchEvent(new dom.window.MouseEvent(type,{bubbles:true,clientX:x,clientY:y,button:0}));
  const close=()=>{dispose();dom.window.close();};
  return {root,dom,element,click,pointer,close};
}
test("creation pills preserve every action, search and personal choices",()=>{
 const app=setup();try{
  app.click('quick-create');
  const pills=app.root.querySelectorAll('.hv-create-pill');assert.equal(pills.length,33);
  assert.equal(new Set([...pills].map(p=>p.dataset.value)).size,33);
  assert.ok([...pills].every(p=>p.closest('.hv-create-grid')&&p.querySelector('[data-lucide]')));
  const before=app.element('quick-kind','Contact').getAttribute('style');
  const search=app.root.querySelector('[data-field="quick-search"]');search.value='Contact';search.dispatchEvent(new app.dom.window.Event('input',{bubbles:true}));
  assert.equal(app.root.querySelectorAll('.hv-create-pill').length,1);
  assert.equal(app.element('quick-kind','Contact').getAttribute('style'),before);
  app.click('quick-kind','Contact');assert.ok(app.root.querySelector('[data-field="pm-edit-name"]'));
 }finally{app.close();}
 const personal=setup('personal');try{
  personal.click('quick-create');assert.deepEqual([...personal.root.querySelectorAll('.hv-create-pill')].map(x=>x.dataset.value),['Note','Community post','Prayer request','Bookmark']);
 }finally{personal.close();}
});
test("holding a tab opens only its top-row sections and consumes the release click",async()=>{
 const app=setup();try{
  const people=app.element('nav','People');app.pointer(people,'pointerdown');
  await new Promise(resolve=>setTimeout(resolve,550));
  const menu=app.root.querySelector('[role="menu"]');assert.ok(menu);
  assert.deepEqual([...menu.querySelectorAll('[role="menuitemradio"]')].map(x=>x.dataset.value),['People|CRM','People|Connect','People|Giving']);
  assert.match(app.root.querySelector('.hv-body').textContent,/Workspace analytics/);
  app.pointer(people,'pointerup');people.click();assert.ok(app.root.querySelector('[role="menu"]'));
  app.click('nav-shortcut','People|Connect');assert.equal(app.root.querySelector('[role="menu"]'),null);
  assert.equal(app.element('primary','Connect').getAttribute('aria-pressed'),'true');
  assert.ok(app.element('secondary','Forms'));
  app.click('nav','Home');assert.match(app.root.querySelector('.hv-body').textContent,/Workspace analytics/);
 }finally{app.close();}
});
test("gesture cancellation, outside dismissal and keyboard alternatives",async()=>{
 const app=setup();try{
  const people=app.element('nav','People');app.pointer(people,'pointerdown');app.pointer(people,'pointermove',130,740);
  await new Promise(resolve=>setTimeout(resolve,550));assert.equal(app.root.querySelector('[role="menu"]'),null);
  app.pointer(people,'pointerup');
  const publish=app.element('nav','Publish');publish.dispatchEvent(new app.dom.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  assert.deepEqual([...app.root.querySelectorAll('[role="menuitemradio"]')].map(x=>x.dataset.value),['Publish|Social','Publish|Newsletter','Publish|Website']);
  app.click('nav-shortcuts-dismiss');assert.equal(app.root.querySelector('[role="menu"]'),null);
  const store=app.element('nav','Store');store.focus();store.dispatchEvent(new app.dom.window.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));
  await new Promise(resolve=>setTimeout(resolve,25));
  app.dom.window.document.activeElement.dispatchEvent(new app.dom.window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  assert.equal(app.dom.window.document.activeElement.dataset.value,'Store|Your access');
  app.dom.window.document.activeElement.dispatchEvent(new app.dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(app.root.querySelector('[role="menu"]'),null);assert.equal(app.dom.window.document.activeElement,store);
 }finally{app.close();}
 const personal=setup('personal');try{
  personal.element('nav','Home').dispatchEvent(new personal.dom.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  assert.deepEqual([...personal.root.querySelectorAll('[role="menuitemradio"]')].map(x=>x.dataset.value),['Home|Overview','Home|Communities']);
  personal.click('nav-shortcuts-dismiss');assert.equal(personal.element('nav','Library').hasAttribute('aria-haspopup'),false);
 }finally{personal.close();}
});
test("native touch context menu survives release and current section exits search",()=>{
 const app=setup();try{
  const people=app.element('nav','People');app.pointer(people,'pointerdown');
  people.dispatchEvent(new app.dom.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  app.pointer(people,'pointerup');people.click();
  assert.ok(app.root.querySelector('[role="menu"]'));
  assert.match(app.root.querySelector('.hv-body').textContent,/Workspace analytics/);
  app.click('nav-shortcuts-dismiss');
  app.click('search');assert.ok(app.root.querySelector('[data-field="global-search"]'));
  app.element('nav','Home').dispatchEvent(new app.dom.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  app.click('nav-shortcut','Home|Overview');
  assert.equal(app.root.querySelector('[data-field="global-search"]'),null);
  assert.match(app.root.querySelector('.hv-body').textContent,/Workspace analytics/);
 }finally{app.close();}
});
