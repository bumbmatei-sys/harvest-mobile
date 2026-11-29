const workspaceModules=[CoreModule,OfficeModule,PeopleModule,StoreModule,PublishModule,CommunityModule];
const personalModules=[PersonalAccount,PersonalLearning,PersonalBible,PersonalConnect];
// Keep the original module order stable for existing saved previews.
const allModules=[...workspaceModules,...personalModules,AppearanceModule];
function activeModules(){return state.mode==='personal'?[AppearanceModule,...personalModules,...workspaceModules]:[AppearanceModule,...workspaceModules];}
const baseRenderBody=renderBody,baseRenderHeader=renderHeader,baseRenderBottom=renderBottom,baseRenderOverlay=renderOverlay,baseSearchResults=searchResults;
communityScreen=function(){return state.mode==='personal'?PersonalConnect.communityView():CommunityModule.view();};
const baseQuickActions=quickActions;
quickActions=function(){
 const personalActions=[['Note','notebook-pen'],['Community post','messages-square'],['Prayer request','heart-handshake'],['Bookmark','bookmark']];
 const personalIcons=Object.fromEntries(personalActions),allKinds=[...Object.values(creationGroups).flat(),...personalActions.map(([kind])=>kind)],palette=['sage','blue','violet','sand'];
 const preferred=state.nav==='Home'?'Office':state.nav,query=String(state.query||'').trim().toLowerCase();
 const groups=state.mode==='personal'?[['Personal',personalActions.map(([kind])=>kind)]]:Object.entries(creationGroups).sort(([a],[b])=>Number(b===preferred)-Number(a===preferred));
 const html=groups.map(([name,items])=>{const visible=items.filter(kind=>(name+' '+kind).toLowerCase().includes(query));if(!visible.length)return '';return `<section class="hv-create-group" aria-label="${escape(name)}"><h3 class="hv-create-heading">${escape(name)}</h3><div class="hv-create-grid">${visible.map(kind=>{const tone=palette[Math.max(0,allKinds.indexOf(kind))%palette.length],ico=personalIcons[kind]||creationIcons[kind]||iconMap[kind]||'plus';return button(icon(ico)+`<span class="hv-create-label">${escape(kind)}</span>`,'quick-kind',kind,'hv-create-pill',`style="--create-icon-color:var(--hv-${tone})" aria-label="${escape('Create '+kind)}"`);}).join('')}</div></section>`;}).join('');
 return `<div class="hv-create-groups">${html||'<p class="hv-create-empty" role="status">No matching actions. Try “post”, “product” or “task”.</p>'}</div>`;
};
Object.assign(state,{mode:'ministry',nav:'Home',primary:'Overview',secondary:'Dashboard',page:'main',community:null,overlay:null});
navs.People.CRM=navs.People.CRM.filter(tab=>tab!=='Forms');
if(!navs.Publish.Website.includes('Analytics'))navs.Publish.Website.push('Analytics');
Object.assign(iconMap,{Yours:'users-round',Browse:'compass',Learning:'graduation-cap',Notes:'notebook-pen',Resources:'folder',Downloads:'download',Read:'book-open',Plans:'list-checks',Bookmarks:'bookmark',Upcoming:'calendar-clock',Past:'history',Library:'library',Bible:'book-open',Overview:'layout-dashboard'});
function getNavs(){return state.mode==='personal'?StoreModule.freeNavs:navs;}
function searchableModules(){return [AppearanceModule,...(state.mode==='personal'?personalModules:workspaceModules)];}
function extChrome(){if(state.page!=='main')return null;if(state.community)return state.mode==='personal'?PersonalConnect.chrome():null;for(const m of activeModules()){const chrome=m.chrome?.();if(chrome)return chrome;}return null;}
function isAIChatScreen(){return state.mode!=='personal'&&state.page==='main'&&state.nav==='AI'&&!state.community&&!CoreModule.data.screen&&!CoreModule.data.aiPanel;}
function showGlobalCreate(){
 if(state.page!=='main'||state.community||state.nav==='AI'||state.conversation||state.overlay||extChrome())return false;
 if(state.primary==='Communities'||['Communities','Courses','Learning','Livestream','Settings','Sender','Methods','Giving page','Imports','Builder'].includes(state.secondary))return false;
 if(state.nav==='Publish'&&state.primary==='Social'&&state.secondary==='Inbox')return false;
 return true;
}
function resetModuleViews(){for(const m of allModules)m.resetView?.();}
renderOverlay=function(){renderBottom();baseRenderOverlay();refreshIcons();};
function switchMode(mode){if(!['ministry','personal'].includes(mode))return;resetModuleViews();state.mode=mode;state.page='main';state.community=null;state.overlay=null;state.nav='Home';const map=getNavs();state.primary=Object.keys(map.Home)[0];state.secondary=map.Home[state.primary][0];state.conversation=null;render();}
navigate=function(nav,primary=null,secondary=null){const actual=getNavs();if(!actual[nav])return;resetModuleViews();state.nav=nav;state.primary=primary&&actual[nav][primary]?primary:Object.keys(actual[nav])[0];state.secondary=secondary&&actual[nav][state.primary].includes(secondary)?secondary:actual[nav][state.primary][0];state.page='main';state.overlay=null;state.community=null;state.conversation=null;render();};
renderHeader=function(){
 if(state.mode==='personal'&&state.community){const content=PersonalConnect.communityHeader();if(content!=null){header.innerHTML=content;return;}}
 const chrome=extChrome();
 if(chrome){header.innerHTML=`<div class="hv-headrow">${circle('arrow-left',chrome.backAction||'back-main','Back',chrome.backValue||'')}<span class="hv-screen-title">${escape(chrome.title||'')}</span>${chrome.right||'<span style="width:38px"></span>'}</div>`;return;}
 if(state.page!=='main'||state.community){baseRenderHeader();return;}
 if(isAIChatScreen()){header.innerHTML=`<div class="hv-headrow cx-ai-headrow">${circle('sprout','profile','Profile and app switch','','hv-brand')}<span class="cx-ai-header-title">Chat</span>${circle('menu','core-ai-menu','Chat menu')}</div>`;return;}
 const primaries=Object.keys(getNavs()[state.nav]||{});
 header.innerHTML=`<div class="hv-headrow">${circle(state.mode==='personal'?'user-round':'sprout','profile','Profile and app switch','','hv-brand')}<div class="hv-primary" aria-label="${escape(state.nav)} sections">${primaries.map(x=>button(escape(x==='MyLibrary'?'Your library':x),'primary',x,x===state.primary?'hv-on':'',`aria-pressed="${x===state.primary}"`)).join('')}</div>${circle('search','search','Search Harvest')}</div>`;
};
function sectionDock(){
 if(state.page!=='main'||state.community||state.nav==='AI')return '';
 const pages=getNavs()[state.nav]?.[state.primary]||[],showCreate=showGlobalCreate();
 if(!pages.length&&!showCreate)return '';
 const pills=pages.length?`<div class="hv-secondary-wrap"><div class="hv-secondary" data-section="${escape([state.mode,state.nav,state.primary].join('|'))}" aria-label="${escape(state.primary)} pages">${pages.map((x,i)=>button(icon(iconMap[x]||'folder')+escape(x),'secondary',x,x===state.secondary?'hv-on':'',`style="--pill-color:${['var(--hv-sage)','var(--hv-blue)','var(--hv-violet)','var(--hv-sand)'][i%4]}" aria-pressed="${x===state.secondary}"`)).join('')}</div></div>`:'';
 return `<div class="hv-section-dock${showCreate?' hv-section-dock-create':''}">${pills}${showCreate?button(icon('plus'),'quick-create','','hv-fab','aria-label="Create anything"'):''}</div>`;
}
renderBody=function(){const chrome=extChrome();body.className='hv-body'+(chrome?' hx-fullscreen':'')+(isAIChatScreen()?' cx-ai-body':'')+(chrome?.bodyClass?' '+chrome.bodyClass:'');if(state.mode==='personal'&&state.community&&state.page==='main'){body.innerHTML=PersonalConnect.communityView();return;}if(state.page!=='main'||state.community){baseRenderBody();return;}if(state.mode==='personal'&&chrome){const focused=activeModules().find(m=>m.chrome?.());const html=focused?.render();if(html!==null&&html!==undefined){body.innerHTML=html;return;}}for(const m of activeModules()){const html=m.render();if(html!==null&&html!==undefined){body.innerHTML=html;return;}}baseRenderBody();};
renderBottom=function(){
 const chrome=extChrome();
 if(state.mode==='personal'&&state.community){const content=PersonalConnect.communityFooter();if(content!=null){bottom.className='hv-bottom'+(chrome?' hx-detail-bottom':'');bottom.innerHTML=content;return;}}
 if(chrome){bottom.className='hv-bottom hx-detail-bottom';bottom.innerHTML=chrome.footer||'';return;}
 if(state.page==='editor'||state.page==='settings'||state.community){baseRenderBottom();return;}
 bottom.className='hv-bottom';const navNames=Object.keys(getNavs());
 bottom.innerHTML=`${sectionDock()}<nav class="hv-nav" aria-label="Main navigation">${navNames.map(x=>button(icon(iconMap[x]||'folder')+escape(x),'nav',x,x===state.nav?'hv-on':'',`aria-label="${x}" aria-current="${x===state.nav?'page':'false'}"`)).join('')}</nav>`;
};
searchResults=function(){const query=state.globalQuery.trim(),results=searchableModules().flatMap(m=>m.search?.(query)||[]).slice(0,35);const map=getNavs(),modules=Object.entries(map).flatMap(([nav,ss])=>Object.entries(ss).flatMap(([primary,mods])=>mods.map(secondary=>({nav,primary,secondary})))).filter(x=>(x.nav+' '+x.primary+' '+x.secondary).toLowerCase().includes(query.toLowerCase()));const contentRows=results.slice(0,query?25:6).map(r=>`<button class="hv-result cursor-interaction" data-action="${escape(r.action)}" data-value="${escape(r.value||'')}">${icon(r.icon||'file-text')}<span class="hv-grow hv-column"><strong>${escape(r.title)}</strong><small class="hv-muted">${escape(r.subtitle||'')}</small></span>${icon('arrow-up-right')}</button>`).join('');const moduleRows=modules.slice(0,query?15:5).map(x=>`<button class="hv-result cursor-interaction" data-action="search-result" data-value="${escape([x.nav,x.primary,x.secondary].join('|'))}">${icon(iconMap[x.secondary]||'folder')}<span class="hv-grow hv-column"><span>${escape(x.secondary)}</span><small class="hv-muted">${escape(x.nav+' · '+x.primary)}</small></span>${icon('arrow-up-right')}</button>`).join('');return (contentRows?section(query?'Matching content':'Recent content')+contentRows:'')+(moduleRows?section('Go to a section')+moduleRows:'')||empty('search','No results','Try a person, message, article or product.');};
function dispatchCreate(kind){state.overlay=null;if(state.mode!=='personal'&&(kind==='Social post'||kind==='Publish')){navigate('Publish','Social','Publish');newPost();return true;}for(const m of activeModules())if(m.create?.(kind))return true;return false;}
function handleNewAction(a,v,el,event){
 for(const m of activeModules())if(m.action?.(a,v,el,event))return true;
 if(a==='primary'||a==='secondary'){const map=getNavs();resetModuleViews();if(a==='primary'){state.primary=v;state.secondary=map[state.nav][v][0];}else state.secondary=v;state.page='main';state.overlay=null;render();return true;}
 if(a==='quick-kind'||a==='create-module'){if(dispatchCreate(v))return true;}
 if(a==='search-result'){navigate(...v.split('|'));return true;}
 if(a==='record-detail'){const hit=searchableModules().flatMap(m=>m.search?.(v)||[]).find(r=>r.title===v||r.title?.includes(v));if(hit){state.page='main';for(const m of activeModules())if(m.action?.(hit.action,String(hit.value||''),el,event))return true;}}
 if(a==='read-notifications')return CoreModule.action('core-notice-read','');
 return false;
}
function handleModuleInput(el){for(const m of activeModules())if(m.input?.(el))return true;return false;}
function handleModuleChange(el){for(const m of activeModules())if(m.change?.(el))return true;return false;}
let saveTimer;
function persistPreview(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{const data={version:2,modules:allModules.map(m=>m.serialize?.()||null),social:{drafts:state.drafts,queued:state.queued,sent:state.sent,schedules:state.schedules,activeSchedule:state.activeSchedule},community:{messages:state.communityMessages,likes:state.likes,rsvp:state.rsvp}};localStorage.setItem('harvest-complete-v2',JSON.stringify(data));}catch{}},180);}
try{const saved=JSON.parse(localStorage.getItem('harvest-complete-v2')||'null');if(saved?.version===2){saved.modules?.forEach((data,i)=>{if(data)allModules[i]?.restore?.(data);});if(saved.social&&Array.isArray(saved.social.drafts))Object.assign(state,saved.social);if(saved.community){state.communityMessages=saved.community.messages||[];state.likes=saved.community.likes||[];state.rsvp=!!saved.community.rsvp;}}}catch{}
const renderSharedWorkspace=render;
render=function(keepScroll=false){synchronizeWorkspace();return renderSharedWorkspace(keepScroll);};
for(const name of ['click','input','change'])root.addEventListener(name,persistPreview);
