const NavigationShortcuts=(()=>{
 const host=root.querySelector('.hv-nav-shortcuts-host');
 const groupIcons={Overview:'house',Office:'briefcase-business',Ministry:'church',CRM:'contact-round',Connect:'waypoints',Giving:'hand-heart',Social:'send',Newsletter:'mail',Website:'panels-top-left',Selling:'store','Your access':'key-round',Analytics:'chart-no-axes-combined',Communities:'users-round'};
 let holdTimer=null,press=null,openedNav=null,returnNav=null,suppressNav=null,suppressUntil=0;
 const sections=nav=>Object.keys(getNavs()[nav]||{});
 const navButton=el=>el?.closest?.('.hv-nav [data-action="nav"]');
 const cancelHold=()=>{clearTimeout(holdTimer);holdTimer=null;press=null;};
 function decorate(){
  bottom.querySelectorAll('.hv-nav [data-action="nav"]').forEach(el=>{
   if(sections(el.dataset.value).length>1){
    el.setAttribute('aria-haspopup','menu');el.setAttribute('aria-expanded','false');
    el.setAttribute('aria-description','Press and hold, or press Arrow Up, to choose a section.');
   }
  });
 }
 function close(restoreFocus=false){
  cancelHold();if(!host)return;
  const nav=returnNav;openedNav=null;returnNav=null;host.hidden=true;host.innerHTML='';
  const trigger=Array.from(bottom.querySelectorAll('[data-action="nav"]')).find(el=>el.dataset.value===nav);
  trigger?.setAttribute('aria-expanded','false');
  if(restoreFocus)trigger?.focus({preventScroll:true});
 }
 function open(nav,trigger){
  const choices=sections(nav);if(!host||choices.length<2||state.community||state.overlay)return;
  clearTimeout(holdTimer);holdTimer=null;openedNav=nav;returnNav=nav;
  const frame=phone.getBoundingClientRect(),anchor=trigger.getBoundingClientRect();
  const frameWidth=frame.width||phone.clientWidth||398,width=Math.min(198,frameWidth-24);
  const left=Math.max(12,Math.min(anchor.left-frame.left+anchor.width/2-width/2,frameWidth-width-12));
  const dockTop=bottom.querySelector('.hv-section-dock')?.getBoundingClientRect().top;
  const anchorTop=dockTop>0?Math.min(anchor.top,dockTop):anchor.top;
  const bottomOffset=Math.max(88,frame.bottom-anchorTop+9);
  host.innerHTML=`<div class="hv-nav-shortcuts-dismiss" data-action="nav-shortcuts-dismiss" aria-hidden="true"></div><div class="hv-nav-shortcuts" role="menu" aria-label="${escape(nav)} sections" style="left:${Math.round(left)}px;bottom:${Math.round(bottomOffset)}px;width:${width}px"><span class="hv-nav-shortcuts-label">${escape(nav)}</span>${choices.map(primary=>button(icon(groupIcons[primary]||'folder')+`<span>${escape(primary==='MyLibrary'?'Your library':primary)}</span>`+(state.nav===nav&&state.primary===primary?icon('check','hv-nav-shortcut-check'):''),'nav-shortcut',[nav,primary].join('|'),'hv-nav-shortcut',`role="menuitemradio" aria-checked="${state.nav===nav&&state.primary===primary}"`)).join('')}</div>`;
  bottom.querySelectorAll('[aria-expanded="true"]').forEach(el=>el.setAttribute('aria-expanded','false'));
  host.hidden=false;trigger.setAttribute('aria-expanded','true');refreshIcons();
  requestAnimationFrame(()=>{if(openedNav===nav)(host.querySelector('[aria-checked="true"]')||host.querySelector('[role="menuitemradio"]'))?.focus({preventScroll:true});});
 }
 root.addEventListener('pointerdown',event=>{
  const trigger=navButton(event.target);if(!trigger||event.button>0||event.isPrimary===false||state.overlay||sections(trigger.dataset.value).length<2)return;
  cancelHold();press={trigger,nav:trigger.dataset.value,x:event.clientX,y:event.clientY,pointerId:event.pointerId,fired:false};
  const pending=press;
  holdTimer=setTimeout(()=>{
   if(press!==pending||!pending.trigger.isConnected)return;
   pending.fired=true;suppressNav=pending.nav;suppressUntil=Date.now()+1200;
   try{pending.trigger.setPointerCapture?.(pending.pointerId);}catch{}
   open(pending.nav,pending.trigger);
  },500);
 });
 root.addEventListener('pointermove',event=>{
  if(press&&!press.fired&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)cancelHold();
 });
 const finishPress=event=>{
  if(!press){if(openedNav&&suppressNav)suppressUntil=Date.now()+800;return;}
  if(press.fired){suppressNav=press.nav;suppressUntil=Date.now()+800;try{press.trigger.releasePointerCapture?.(press.pointerId);}catch{}}
  cancelHold();
 };
 root.addEventListener('pointerup',finishPress);
 root.addEventListener('pointercancel',()=>{cancelHold();});
 root.addEventListener('pointerleave',()=>{if(press&&!press.fired)cancelHold();});
 root.addEventListener('contextmenu',event=>{
  const trigger=navButton(event.target);if(!trigger||sections(trigger.dataset.value).length<2||state.community||state.overlay)return;
  event.preventDefault();event.stopPropagation();cancelHold();
  suppressNav=trigger.dataset.value;suppressUntil=Date.now()+1200;open(trigger.dataset.value,trigger);
 });
 root.addEventListener('click',event=>{
  const trigger=navButton(event.target);
  if(trigger&&trigger.dataset.value===suppressNav&&Date.now()<suppressUntil){event.preventDefault();event.stopImmediatePropagation();suppressNav=null;return;}
  const action=event.target.closest?.('[data-action]');if(!action)return;
  if(action.dataset.action==='nav-shortcuts-dismiss'){event.preventDefault();event.stopImmediatePropagation();close(true);return;}
  if(action.dataset.action==='nav-shortcut'){
   event.preventDefault();event.stopImmediatePropagation();const [nav,primary]=action.dataset.value.split('|');
   const same=state.page==='main'&&state.nav===nav&&state.primary===primary;close(false);
   if(same){Array.from(bottom.querySelectorAll('[data-action="nav"]')).find(el=>el.dataset.value===nav)?.focus({preventScroll:true});return;}
   navigate(nav,primary);
   header.querySelector('[data-action="primary"][aria-pressed="true"]')?.focus({preventScroll:true});
  }
 },true);
 root.addEventListener('keydown',event=>{
  if(openedNav){
   const items=Array.from(host.querySelectorAll('[role="menuitemradio"]'));
   const index=items.indexOf(document.activeElement);
   if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close(true);return;}
   if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)){
    event.preventDefault();event.stopImmediatePropagation();
    const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;
    items[next]?.focus();return;
   }
   if(event.key==='Tab'){close(true);return;}
  }
  const trigger=navButton(event.target);
  if(trigger&&sections(trigger.dataset.value).length>1&&(event.key==='ArrowUp'||event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10'))){
   event.preventDefault();event.stopImmediatePropagation();open(trigger.dataset.value,trigger);
  }
 },true);
 return {decorate,close};
})();
const renderBottomWithShortcuts=renderBottom;
renderBottom=function(){
 const previous=bottom.querySelector('.hv-secondary'),previousSection=previous?.dataset.section,previousScroll=previous?.scrollLeft||0;
 NavigationShortcuts.close(false);renderBottomWithShortcuts();
 const floating=!!bottom.querySelector('.hv-nav'),hasSectionDock=!!bottom.querySelector('.hv-section-dock');
 bottom.classList.toggle('hv-floating-bottom',floating);
 phone.classList.toggle('hv-floating-navigation',floating);
 phone.classList.toggle('hv-with-section-dock',hasSectionDock);
 const secondary=bottom.querySelector('.hv-secondary');
 if(secondary&&secondary.dataset.section===previousSection)secondary.scrollLeft=previousScroll;
 if(secondary?.clientWidth){
  const active=secondary.querySelector('.hv-on');
  if(active){const left=active.offsetLeft-secondary.offsetLeft;if(left<secondary.scrollLeft||left+active.offsetWidth>secondary.scrollLeft+secondary.clientWidth)secondary.scrollLeft=Math.max(0,left-(secondary.clientWidth-active.offsetWidth)/2);}
 }
 NavigationShortcuts.decorate();
};
