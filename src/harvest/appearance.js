const AppearanceModule = (() => {
 const storageKey='harvest-appearance-v1';
 const A={view:false,theme:'original',mode:'dark',query:'',origin:null};
 const B=button,I=icon,E=escape;
 const original={id:'original',name:'Original',light:{background:'#f6f7f7',foreground:'#202629',card:'#ffffff',primary:'#4c725e','primary-foreground':'#ffffff','muted-foreground':'#626a70',border:'#dce1df','chart-2':'#517a9b','chart-3':'#84659d','chart-4':'#8e6e42','chart-5':'#a56471'},dark:{background:'#16181b',foreground:'#f0f0f2',card:'#222427',primary:'#a3c8b5','primary-foreground':'#17231d','muted-foreground':'#a2a4aa',border:'#32353a','chart-2':'#a6c1d8','chart-3':'#c0afd6','chart-4':'#d5bd9d','chart-5':'#d8a6ab'}};
 const modes=[['light','Day','sun'],['dark','Night','moon'],['system','System','monitor']];
 let media=null,initialized=false;
 const palette=id=>AppearancePalettes.find(p=>p.id===id)||original;
 const validTheme=id=>id==='original'||AppearancePalettes.some(p=>p.id===id);
 const resolved=()=>A.mode==='system'?(media?.matches?'dark':'light'):A.mode;
 const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
 const hex=values=>'#'+values.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
 function blend(a,b,weight){const aa=rgb(a),bb=rgb(b);return hex(aa.map((v,i)=>v*(1-weight)+bb[i]*weight));}
 function luminance(color){return rgb(color).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);}
 function contrast(a,b){const aa=luminance(a),bb=luminance(b);return (Math.max(aa,bb)+.05)/(Math.min(aa,bb)+.05);}
 function readable(color,backgrounds,minimum=4.5){
  if(backgrounds.every(bg=>contrast(color,bg)>=minimum))return color;
  const target=['#000000','#ffffff'].sort((a,b)=>Math.min(...backgrounds.map(bg=>contrast(b,bg)))-Math.min(...backgrounds.map(bg=>contrast(a,bg))))[0];
  for(let i=1;i<=100;i++){const next=blend(color,target,i/100);if(backgrounds.every(bg=>contrast(next,bg)>=minimum))return next;}
  return target;
 }
 function tokensFor(id,mode){
  const p=palette(id)[mode],dark=mode==='dark',bg=p.background,surface=p.card;
  const fg=readable(p.foreground,[bg,surface]),muted=readable(p['muted-foreground']||fg,[bg,surface]);
  const primary=p.primary,onPrimary=readable(p['primary-foreground']||fg,[primary]);
  // Keep the primary hue in selected fills. Raising contrast by mixing the fill with
  // black/white after tinting made different themes converge on the same gray.
  const accentSeed=readable(primary,[surface],3);
  const soft=blend(surface,primary,id==='original'?(dark?.18:.10):(dark?.23:.16)),selected=blend(surface,primary,dark?.15:.12);
  function accentSelection(){
   for(let n=18;n<=100;n++){const tint=blend(surface,accentSeed,n/100);if(contrast(tint,surface)>=1.5)return tint;}
   return accentSeed;
  }
  const elevated=id==='original'&&dark?'#292b2f':blend(surface,fg,dark?.045:.025);
  const backgrounds=[bg,surface,elevated,selected,soft];
  const tone=c=>{const tint=blend(surface,c,dark?.16:.09);return {fg:readable(c,[...backgrounds,tint]),soft:tint};};
  const link=readable(primary,backgrounds),success=tone(dark?'#9bd7b1':'#267344'),warning=tone(dark?'#e5c282':'#8b5d18'),danger=tone(dark?'#e6a0a7':'#af3549');
  const support=[p['chart-2']||'#7c9bb9',p['chart-3']||'#a38bb9',p['chart-4']||'#c4a87c',p['chart-5']||'#c78a99'].map(tone);
  const tokens={
   '--hv-bg':bg,'--hv-surface':surface,'--hv-elevated':elevated,'--hv-selected':selected,'--hv-border':p.border,
   '--hv-fg':readable(fg,backgrounds),'--hv-muted':readable(muted,backgrounds),'--hv-subtle':readable(muted,backgrounds),
   '--hv-sage':link,'--hv-primary':primary,'--hv-on-primary':onPrimary,'--hv-primary-soft':soft,'--hv-on-primary-soft':readable(primary,[soft]),
   '--hv-blue':support[0].fg,'--hv-violet':support[1].fg,'--hv-sand':support[2].fg,'--hv-rose':support[3].fg,
   '--hv-blue-soft':support[0].soft,'--hv-violet-soft':support[1].soft,'--hv-sand-soft':support[2].soft,'--hv-rose-soft':support[3].soft,
   '--hv-success':success.fg,'--hv-success-soft':success.soft,'--hv-warning':warning.fg,'--hv-warning-soft':warning.soft,
   '--hv-danger':danger.fg,'--hv-danger-soft':danger.soft,'--hv-field-bg':blend(surface,bg,.48),'--hv-outline':p.input||p.border,
   '--hv-track':blend(surface,fg,dark?.17:.13),'--hv-scrim':dark?'#00000099':'#17202855','--hv-shadow':dark?'#00000040':'#18251e1c'
  };
  if(id==='original'&&dark)Object.assign(tokens,{'--hv-elevated':'#292b2f','--hv-selected':'#373a3e','--hv-fg':'#f0f0f2','--hv-muted':'#a2a4aa','--hv-subtle':'#a2a4aa','--hv-sage':'#a3c8b5','--hv-primary':'#eeefed','--hv-on-primary':'#24272a','--hv-primary-soft':'#2c3a33','--hv-on-primary-soft':'#c3dbca','--hv-blue':'#a6c1d8','--hv-violet':'#c0afd6','--hv-sand':'#d5bd9d','--hv-rose':'#d8a6ab','--hv-blue-soft':'#2b3544','--hv-violet-soft':'#383647','--hv-sand-soft':'#433a31','--hv-rose-soft':'#462e36','--hv-track':'#32363c','--hv-field-bg':'#202328','--hv-outline':'#4b515a'});
  // Palette card/input colors are not enough to distinguish mobile controls.
  // Pair the actual surfaces and ink, including the tinted surfaces used by cards.
  const controlSelected=id==='original'?readable(tokens['--hv-selected'],[surface],1.5):accentSelection();
  tokens['--hv-selected']=controlSelected;
  const paintedSurfaces=['bg','surface','elevated','selected','field-bg','primary-soft','blue-soft','violet-soft','sand-soft','rose-soft','success-soft','warning-soft','danger-soft'].map(name=>tokens['--hv-'+name]);
  tokens['--hv-fg']=readable(tokens['--hv-fg'],paintedSurfaces,7);
  tokens['--hv-muted']=readable(tokens['--hv-muted'],paintedSurfaces,6);
  tokens['--hv-subtle']=tokens['--hv-muted'];
  for(const tone of ['sage','blue','violet','sand','rose','success','warning','danger'])tokens['--hv-'+tone]=readable(tokens['--hv-'+tone],paintedSurfaces,5.5);
  tokens['--hv-on-primary-soft']=readable(tokens['--hv-on-primary-soft'],[tokens['--hv-primary-soft']],5.5);
  Object.assign(tokens,{
   '--hv-control-surface':surface,'--hv-control-selected':controlSelected,
   '--hv-control-fg':tokens['--hv-fg'],'--hv-control-muted':tokens['--hv-muted'],
   '--hv-control-border':readable(blend(surface,tokens['--hv-fg'],.08),[bg,surface,elevated],1.5),
   '--hv-control-ring':readable(blend(controlSelected,tokens['--hv-sage'],.12),[surface,controlSelected],1.6)
  });
  // Theme symbolic community marks with paired, palette-derived inks and fills.
  // Real cover images and media keep their own colors.
  const tileSeeds=[primary,p['chart-2']||primary,p['chart-3']||p['secondary']||primary,p['chart-4']||primary];
  tileSeeds.forEach((seed,i)=>{
   const fill=blend(surface,seed,dark?.34:.26);
   tokens[`--hv-tile-${i}`]=fill;
   tokens[`--hv-tile-ink-${i}`]=readable(seed,[fill],4.5);
   tokens[`--hv-tile-border-${i}`]=blend(fill,seed,.20);
  });
  return tokens;
 }
 function apply(){const mode=resolved();root.dataset.appearanceTheme=A.theme;root.dataset.colorMode=mode;root.dataset.colorPreference=A.mode;root.style.colorScheme=mode;for(const [name,value]of Object.entries(tokensFor(A.theme,mode)))root.style.setProperty(name,value);}
 function save(){try{localStorage.setItem(storageKey,JSON.stringify({theme:A.theme,mode:A.mode}));}catch{}}
 function setPreference(value){A.theme=validTheme(value?.theme)?value.theme:'original';A.mode=modes.some(([m])=>m===value?.mode)?value.mode:'dark';}
 function initialize(){if(initialized)return;initialized=true;try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved)setPreference(saved);}catch{}
  media=typeof window.matchMedia==='function'?window.matchMedia('(prefers-color-scheme: dark)'):null;
  const changed=()=>{if(A.mode!=='system')return;apply();if(A.view)render(true);};
  if(media?.addEventListener){media.addEventListener('change',changed);registerCleanup(()=>media.removeEventListener('change',changed));}
  else if(media?.addListener){media.addListener(changed);registerCleanup(()=>media.removeListener(changed));}
  const sync=event=>{if(event.key!==storageKey)return;try{setPreference(event.newValue?JSON.parse(event.newValue):null);apply();if(A.view)render(true);}catch{}};
  window.addEventListener('storage',sync);registerCleanup(()=>window.removeEventListener('storage',sync));apply();
 }
 function mini(theme,mode,system=false){
  const p=theme[mode],light=theme.light,dark=theme.dark;
  return `<span class="ap-mini ${system?'ap-mini-system':''}" style="--ap-page:${p.background};--ap-card:${p.card};--ap-ink:${p.foreground};--ap-accent:${p.primary};--ap-line:${p.border};--ap-day:${light.background};--ap-night:${dark.background};--ap-day-card:${light.card};--ap-night-card:${dark.card}"><span class="ap-mini-window"><span class="ap-mini-lines"><span></span><span></span></span><span class="ap-mini-dot"></span></span></span>`;
 }
 function renderModule(){if(!A.view||state.page!=='main')return null;
  const selected=palette(A.theme),mode=resolved(),list=AppearancePalettes.filter(p=>p.name.toLowerCase().includes(A.query.trim().toLowerCase()));
  return `<div class="ap-current"><span class="ap-current-icon">${I('palette')}</span><span class="hv-grow hv-column"><strong>Your look, across Harvest.</strong><small>Shared by your personal and ministry apps.</small></span></div><section class="ap-section" aria-labelledby="ap-mode-title"><div class="ap-section-heading"><h2 id="ap-mode-title">Color mode</h2></div><div class="ap-mode-grid" role="group" aria-label="Color mode">${modes.map(([value,label,ic])=>B(mini(selected,value==='system'?mode:value,value==='system')+`<span class="ap-mode-label">${I(ic)}${label}</span>`,'appearance-mode',value,'ap-mode-choice '+(A.mode===value?'ap-is-selected':''),`aria-pressed="${A.mode===value}" aria-label="${label} mode"`)).join('')}</div>${A.mode==='system'?`<p class="ap-system-note">Following your device · ${mode==='dark'?'Night':'Day'}</p>`:''}</section><section class="ap-section" aria-labelledby="ap-theme-title"><div class="ap-section-heading"><h2 id="ap-theme-title">Themes <span>12</span></h2>${B(I(A.theme==='original'?'check':'rotate-ccw')+'Original','appearance-reset','','ap-original',`aria-pressed="${A.theme==='original'}" aria-label="Use the original Harvest appearance"`)}</div><label class="ap-search">${I('search')}<input data-field="appearance-search" value="${E(A.query)}" placeholder="Find a theme" aria-label="Find a theme">${A.query?B(I('x'),'appearance-clear','','ap-clear','aria-label="Clear theme search"'):''}</label><div class="ap-theme-grid" role="group" aria-label="Theme palettes">${list.map(p=>B(`<span class="ap-preview-wrap">${mini(p,mode)}${A.theme===p.id?`<span class="ap-selection-check">${I('check')}</span>`:''}</span><span class="ap-theme-label">${E(p.name)}</span>`,'appearance-theme',p.id,'ap-theme-choice '+(A.theme===p.id?'ap-is-selected':''),`aria-pressed="${A.theme===p.id}" aria-label="${E(p.name)} theme"`)).join('')||'<p class="ap-no-results">No themes match that name.</p>'}</div></section><p class="ap-selection-status" role="status" aria-live="polite">${E(selected.name)} · ${A.mode==='system'?'System':mode==='dark'?'Night':'Day'}<span>Saved automatically</span></p>`;
 }
 function open(){if(!A.view){A.origin=state.overlay?clone(state.overlay):null;A.query='';}A.view=true;state.overlay=null;state.page='main';state.community=null;render();}
 function back(){const origin=A.origin;A.view=false;A.query='';A.origin=null;if(origin)state.overlay=origin;render();}
 function action(a,v){if(a==='appearance-open'||a==='core-settings'&&v==='Appearance'||a==='pa-preferences-section'&&v==='Appearance'){open();return true;}
  if(!a.startsWith('appearance-'))return false;
  if(a==='appearance-back')back();
  else if(a==='appearance-mode'&&modes.some(([m])=>m===v)){A.mode=v;apply();save();render(true);}
  else if(a==='appearance-theme'&&validTheme(v)){A.theme=v;apply();save();render(true);}
  else if(a==='appearance-reset'){A.theme='original';apply();save();render(true);}
  else if(a==='appearance-clear'){A.query='';render(true);root.querySelector('[data-field="appearance-search"]')?.focus();}
  else return false;return true;
 }
 function input(el){if(el.dataset.field!=='appearance-search')return false;A.query=el.value;redraw();return true;}
 function resetView(){A.view=false;A.query='';A.origin=null;}
 return {data:A,initialize,open,render:renderModule,chrome:()=>A.view&&state.page==='main'?{title:'Appearance',backAction:'appearance-back',right:'',footer:'',bodyClass:'ap-settings-body'}:null,action,input,resetView,search(q){return /appearance|theme|color|colour|night|dark|light|day/i.test(q)?[{title:'Appearance',subtitle:'Themes and color mode',icon:'palette',action:'appearance-open',value:''}]:[];},create:()=>false,serialize:()=>null,tokensFor,palettes:AppearancePalettes};
})();
