import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { mountHarvest } from "../src/harvest/generated/runtime.mjs";

const source = await readFile(new URL("../src/harvest/generated/shell.ts", import.meta.url), "utf8");
const shell = JSON.parse(source.match(/export const shellHTML = ([\s\S]*);\s*$/)[1]);
function setup() {
 const dom=new JSDOM(shell,{url:"https://harvest.test/",pretendToBeVisual:true});
 for(const name of ["window","document","localStorage","HTMLElement","FileReader","Blob"])globalThis[name]=dom.window[name];
 globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
 globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
 dom.window.HTMLElement.prototype.scrollIntoView=function(){};
 const root=dom.window.document.body.firstElementChild;
 const dispose=mountHarvest(root,{mode:"personal"});
 const el=(action,value)=>root.querySelector(`[data-action="${action}"]${value===undefined?'':`[data-value="${value}"]`}`);
 const click=(action,value)=>{const target=el(action,value);assert.ok(target,`Missing ${action}: ${value}`);target.click();};
 const input=(field,value)=>{const target=root.querySelector(`[data-field="${field}"]`);assert.ok(target,`Missing field ${field}`);target.value=value;target.dispatchEvent(new dom.window.Event("input",{bubbles:true}));};
 return {dom,root,el,click,input,close(){dispose();dom.window.close();}};
}

test("personal community conversations, posts, comments and saved posts form a complete loop",()=>{
 const app=setup();try{
  app.click('open-community','harvest');
  assert.ok(app.root.querySelector('.pc-welcome'));
  app.click('pc-channel','General');
  assert.ok(app.root.querySelector('.pc-conversation'));
  assert.ok(app.root.querySelector('.hv-bottom [data-field="pc-message-draft"]'));
  assert.equal(app.root.querySelector('.hv-fab'),null);
  app.input('pc-message-draft','Grateful for this community today.');
  app.click('pc-send');
  assert.match(app.root.querySelector('.pc-conversation').textContent,/Grateful for this community today/);
  app.click('pc-back');
  app.click('community-tab','Forum');
  app.click('pc-new-post');
  app.input('pc-post-title','An encouragement for this week');
  app.input('pc-post-body','Small acts of kindness can make room for hope.');
  const postFile=app.root.querySelector('[data-field="pc-post-file"]');
  Object.defineProperty(postFile,'files',{value:[new app.dom.window.File(['encouragement'],'reflection.txt',{type:'text/plain'})]});
  postFile.dispatchEvent(new app.dom.window.Event('change',{bubbles:true}));
  app.click('pc-preview-post');
  assert.match(app.root.querySelector('.hv-modal-host').textContent,/Small acts of kindness/);
  app.click('close-overlay');
  app.click('pc-publish-post');
  const post=app.root.querySelector('.pc-post-content');
  assert.match(post.textContent,/An encouragement for this week/);
  const id=post.dataset.value;
  assert.ok(app.el('pc-attachment-info','reflection.txt'));
  app.click('pc-like',id);
  assert.equal(app.el('pc-like',id).getAttribute('aria-pressed'),'true');
  app.click('pc-save-post',id);
  app.click('pc-post',id);
  app.input('pc-message-draft','Thank you for sharing this.');
  app.click('pc-comment');
  assert.match(app.root.querySelector('.pc-comments').textContent,/Thank you for sharing this/);
  const commentFile=app.root.querySelector('[data-field="pc-chat-files"]');
  Object.defineProperty(commentFile,'files',{value:[new app.dom.window.File(['a thought'],'thought.txt',{type:'text/plain'})]});
  commentFile.dispatchEvent(new app.dom.window.Event('change',{bubbles:true}));
  app.click('pc-comment');
  assert.ok(app.root.querySelector('.pc-comments [data-action="pc-attachment-info"][data-value="thought.txt"]'));
  app.click('pc-back');
  app.click('pc-post-filter','Saved');
  assert.match(app.root.querySelector('.pc-feed').textContent,/An encouragement for this week/);
 }finally{app.close();}
});

test('global conversations return correctly from member picker and member profiles',()=>{
 const app=setup();try{
  app.click('pc-inbox');
  app.click('pc-new-message');
  assert.ok(app.root.querySelector('[data-field="pc-member-query"]'));
  app.click('pc-back');
  assert.ok(app.root.querySelector('[data-field="pc-inbox-query"]'));
  app.click('pc-dm','daniel');
  app.click('pc-room-menu');
  app.click('pc-room-members');
  assert.ok(app.root.querySelector('.pc-member-profile'));
  app.click('pc-back');
  assert.ok(app.root.querySelector('.pc-conversation'));
  app.click('pc-back');
  assert.ok(app.root.querySelector('[data-field="pc-inbox-query"]'));
 }finally{app.close();}
});

test("community discovery, joining, notification choices and leaving update membership",()=>{
 const app=setup();try{
  app.click('primary','Communities');
  app.click('secondary','Discover');
  app.click('pc-community-preview','creative-faith');
  assert.match(app.root.querySelector('.pc-intro').textContent,/Creative Faith Collective/);
  app.click('pc-join','creative-faith');
  app.click('close-overlay');
  assert.match(app.root.querySelector('.pc-community-title').textContent,/Creative Faith/);
  app.click('community-menu');
  app.click('pc-notifications-community');
  app.click('pc-notification-level','Off');
  assert.equal(app.el('pc-notification-level','Off').getAttribute('aria-checked'),'true');
  app.click('pc-back');
  app.click('community-menu');
  app.click('pc-preferences');
  app.click('pc-leave-confirm');
  app.click('pc-leave','creative-faith');
  assert.equal(app.el('open-community','creative-faith'),null);
  assert.ok(app.el('open-community','harvest'));
 }finally{app.close();}
});

test("event registration validates details, creates a pass and supports cancellation and reflections",()=>{
 const app=setup();try{
  app.click('nav','Events');
  app.click('pc-event','e2');
  app.click('pc-register','e2');
  app.input('pc-registration-email','invalid');
  app.click('pc-registration-next');
  assert.match(app.root.querySelector('[role="alert"]').textContent,/valid email/);
  app.input('pc-registration-email','matei@example.org');
  app.input('pc-registration-guests','1');
  app.click('pc-registration-next');
  assert.match(app.root.querySelector('.pc-review-total').textContent,/Free/);
  app.click('pc-registration-next');
  assert.ok(app.root.querySelector('.pc-ticket'));
  assert.match(app.root.querySelector('.pc-ticket').textContent,/Advent prayer evening/);
  app.click('pc-back');
  app.click('pc-event-note','e2');
  app.input('pc-event-note-text','Make time to pause and pray for others.');
  app.click('pc-save-event-note');
  app.click('pc-event-note','e2');
  assert.equal(app.root.querySelector('[data-field="pc-event-note-text"]').value,'Make time to pause and pray for others.');
  app.click('pc-back');
  app.click('pc-cancel-rsvp','e2');
  app.click('pc-confirm-cancel','e2');
  assert.ok(app.el('pc-register','e2'));
  assert.equal(app.el('pc-ticket','e2'),null);
 }finally{app.close();}
});

test("past events expose replay controls and transcript positions",()=>{
 const app=setup();try{
  app.click('nav','Events');
  app.click('secondary','Past');
  app.click('pc-event','e3');
  app.click('pc-replay','e3');
  app.click('pc-replay-toggle');
  assert.equal(app.el('pc-replay-toggle').getAttribute('aria-label'),'Pause replay preview');
  app.click('pc-replay-tab','Transcript');
  app.click('pc-replay-seek','130');
  assert.equal(app.root.querySelector('[data-field="pc-replay-progress"]').value,'130');
  app.click('pc-back');
  assert.ok(app.el('pc-replay','e3'));
 }finally{app.close();}
});
