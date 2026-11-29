import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function setup({saved, mode="personal"}={}) {
 const dom=new JSDOM(shell,{url:"https://harvest.test/",pretendToBeVisual:true});
 for(const name of ["window","document","localStorage","HTMLElement","FileReader","Blob"])globalThis[name]=dom.window[name];
 globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
 globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 if(saved)dom.window.localStorage.setItem("harvest-complete-v2",saved);
 const root=dom.window.document.body.firstElementChild,dispose=mountHarvest(root,{mode});
 const el=(action,value)=>root.querySelector(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`);
 const click=(action,value)=>{const target=el(action,value);assert.ok(target,`Missing ${action}: ${value}`);target.click();};
 const input=(field,value)=>{const target=root.querySelector(`[data-field="${field}"]`);assert.ok(target,`Missing field ${field}`);target.value=value;target.dispatchEvent(new dom.window.Event("input",{bubbles:true}));};
 const body=()=>root.querySelector('.hv-body').textContent;
 return {dom,root,el,click,input,body,snapshot:()=>dom.window.localStorage.getItem("harvest-complete-v2"),close(){dispose();dom.window.close();}};
}

test('Bible opens from Home and the book picker uses included KJV passages with persistent appearance',async()=>{
 let saved;const app=setup();try{
  app.click('st-read-passage','psalms');
  assert.equal(app.root.querySelectorAll('.pbi-verse').length,6);
  assert.match(app.body(),/The LORD is my shepherd/);
  app.click('pbible-picker');
  assert.equal(app.root.querySelector('.hv-fab'),null);
  app.input('pbible-picker-query','John');
  assert.equal(app.el('pbible-book','psalms'),null);
  app.click('pbible-book','john');app.click('pbible-open-passage','john');
  assert.equal(app.root.querySelectorAll('.pbi-verse').length,18);
  app.click('pbible-translation');
  assert.match(app.root.querySelector('.hv-modal-host').textContent,/Other translations and chapters are not included/);
  app.click('pbible-close-sheet');
  app.click('pbible-appearance');app.click('pbible-theme','sepia');app.click('pbible-size','1');app.click('pbible-font','sans');app.click('pbible-spacing','roomy');app.click('pbible-numbers');app.click('pbible-back');
  const scripture=app.root.querySelector('.pbi-scripture');
  assert.ok(scripture.classList.contains('pbi-theme-sepia'));
  assert.match(scripture.getAttribute('style'),/--pbi-size:19px/);
  assert.equal(scripture.querySelector('sup'),null);
  app.click('pbible-mark-read','john');
  await wait(230);saved=app.snapshot();assert.ok(saved);
 }finally{app.close();}
 const restored=setup({saved});try{
  restored.click('nav','Bible');
  assert.ok(restored.root.querySelector('.pbi-theme-sepia'));
  assert.match(restored.root.querySelector('.pbi-scripture').getAttribute('style'),/--pbi-size:19px/);
  restored.click('pbible-progress');
  assert.match(restored.root.querySelector('.pbi-stat-grid').textContent,/18\/24/);
  assert.equal(restored.root.querySelectorAll('.pbi-week-active').length,1);
  restored.click('pbible-back');restored.click('nav','Home');
  assert.match(restored.body(),/Good to see you/);
  assert.equal(restored.root.querySelector('.pbi-screen'),null);
 }finally{restored.close();}
});

test('verse highlights, bookmarks, reflections, share and Library notes stay connected',()=>{
 const app=setup();try{
  app.click('nav','Bible');app.click('pbible-verse','john:2');
  app.click('pbible-highlight','john:2|violet');app.click('pbible-bookmark','john:2');app.click('close-overlay');
  const verse=app.el('pbible-verse','john:2');
  assert.ok(verse.classList.contains('pbi-highlight-violet'));
  assert.ok(verse.querySelector('[title="Bookmarked"]'));
  app.click('pbible-verse','john:2');app.click('pbible-note','john:2');
  app.input('pbible-note-draft','A small reminder to pause before the day begins.');app.click('pbible-save-note');
  assert.ok(app.el('pbible-verse','john:2').querySelector('[title="Reflection saved"]'));
  app.click('pbible-verse','john:2');app.click('pbible-share','john:2');
  assert.match(app.root.querySelector('#pbible-share-text').value,/John 1:2 · King James Version/);
  assert.doesNotMatch(app.root.querySelector('#pbible-share-text').value,/small reminder/);
  app.click('pbible-share-note');assert.match(app.root.querySelector('#pbible-share-text').value,/small reminder/);
  app.click('pbible-back');app.click('secondary','Bookmarks');app.click('pbible-saved-filter','Highlights');app.click('pbible-saved-color','violet');
  assert.ok(app.el('pbible-open-saved','john:2'));
  app.input('pbible-saved-query','small reminder');assert.equal(app.root.querySelectorAll('.pbi-saved-item').length,1);
  app.click('pbible-open-saved','john:2');assert.equal(app.el('pbible-verse','john:2').getAttribute('aria-pressed'),'true');
  app.click('pbible-progress');app.click('pbible-library');
  assert.match(app.body(),/A small reminder to pause/);
  assert.equal(app.el('pl-note-folder','Scripture').getAttribute('aria-pressed'),'true');
  const note=app.root.querySelector('.pl-note-open'),id=note.dataset.value;
  app.click('pl-note',id);app.input('pl-note-body','A reflection refined in my library.');app.click('pl-note-save');
  app.click('pl-note',id);app.click('pl-note-source');
  assert.equal(app.el('pbible-verse','john:2').getAttribute('aria-pressed'),'true');
  app.click('pbible-verse','john:2');app.click('pbible-note','john:2');
  assert.equal(app.root.querySelector('[data-field="pbible-note-draft"]').value,'A reflection refined in my library.');
 }finally{app.close();}
});

test('reading plans start, resume, complete and restart without losing reflections',async()=>{
 const app=setup();try{
  app.click('nav','Bible');app.click('secondary','Plans');app.click('pbible-open-plan','quiet');app.click('pbible-start-plan','quiet');
  assert.equal(app.root.querySelectorAll('.pbi-verse').length,2);
  app.click('pbible-note','psalms:1');app.input('pbible-note-draft','Rest is a gift.');app.click('pbible-save-note');
  assert.ok(app.el('pbible-complete-day'));
  app.click('pbible-complete-day');assert.match(app.body(),/Day 1 complete/);
  app.click('pbible-after-complete');assert.match(app.root.querySelector('.pbi-day-intro').textContent,/Walk with courage/);
  app.click('pbible-complete-day');app.click('pbible-after-complete');app.click('pbible-complete-day');
  assert.match(app.body(),/You finished this journey/);
  app.click('pbible-after-complete');assert.equal(app.root.querySelector('.pbi-plan-status [role="progressbar"]').getAttribute('aria-valuenow'),'3');
  app.click('pbible-plan-menu');app.click('pbible-restart-plan','quiet');app.click('pbible-confirm-restart','quiet');
  assert.equal(app.root.querySelector('.pbi-plan-status [role="progressbar"]').getAttribute('aria-valuenow'),'0');
  app.click('pbible-back');app.click('secondary','Bookmarks');app.click('pbible-saved-filter','Notes');
  assert.match(app.body(),/Rest is a gift/);
  await wait(230);const snapshot=JSON.parse(app.snapshot()),bible=snapshot.modules.find(x=>x?.version===1&&'highlightColors'in x);
  assert.equal(bible.progress.quiet.completed.length,0);
  assert.equal(bible.readVerses.filter(x=>x.startsWith('psalms:')).length,6);
 }finally{app.close();}
});

test('global Bookmark creation enters verse selection and reflection back prevents accidental loss',()=>{
 const app=setup();try{
  app.click('quick-create');app.click('quick-kind','Bookmark');
  assert.match(app.body(),/Choose a verse to bookmark/);
  app.click('pbible-verse','john:3');assert.match(app.root.querySelector('.hv-modal-host').textContent,/Remove bookmark/);
  app.click('pbible-note','john:3');app.input('pbible-note-draft','Keep this thought.');app.click('pbible-back');
  assert.match(app.root.querySelector('.hv-modal-host').textContent,/Keep your reflection/);
  app.click('pbible-save-note');app.click('pbible-verse','john:3');app.click('pbible-note','john:3');
  assert.equal(app.root.querySelector('[data-field="pbible-note-draft"]').value,'Keep this thought.');
  app.click('pbible-delete-note');app.click('pbible-confirm-delete-note');
  assert.equal(app.el('pbible-verse','john:3').querySelector('[title="Reflection saved"]'),null);
 }finally{app.close();}
 const ministry=setup({mode:'ministry'});try{
  assert.equal(ministry.root.querySelector('.pbi-screen'),null);
  assert.equal(ministry.el('nav','Bible'),null);
  assert.ok(ministry.el('nav','Publish'));
 }finally{ministry.close();}
});
