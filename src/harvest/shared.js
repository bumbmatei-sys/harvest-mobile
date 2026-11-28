const sharedEventSnapshots=new Map();
function synchronizeWorkspace(){
 const people=PeopleModule.data,office=OfficeModule.data,store=StoreModule.data;
 if(!people||!office||!store||!OfficeModule.upsertEvent)return;
 const stamp=e=>JSON.stringify([e.name,e.title,e.date,e.start,e.time,e.end,e.location,e.description,e.status]);
 const mirror=(source,kind)=>{
  const key=kind+':'+source.id,previous=sharedEventSnapshots.get(key),calendar=office.events.find(e=>e.id===key);
  if(calendar&&previous&&previous.source===stamp(source)&&previous.calendar!==stamp(calendar)){
   if(kind==='ministry'){source.name=calendar.title;source.time=calendar.start;source.end=calendar.end;}
   else{source.name=calendar.title;source.time=calendar.start+'–'+calendar.end;}
   source.date=calendar.date;source.location=calendar.location;source.description=calendar.description;
  }
  const times=(source.time||'10:00').split(/[–-]/),start=source.start||times[0],end=source.end||times[1]||'11:00';
  const copy=OfficeModule.upsertEvent({...source,sourceId:source.id,title:source.name,start,end,attendees:Array.isArray(source.attendees)?source.attendees.map(a=>a.name).join(', '):source.attendees||'',repeat:'None',calendar:'Ministry'},kind);
  sharedEventSnapshots.set(key,{source:stamp(source),calendar:stamp(copy)});
 };
 const ids=new Set(people.events.filter(e=>e.status==='Published').map(e=>e.id));
 office.events=office.events.filter(e=>e.source!=='ministry'||ids.has(e.sourceId));
 store.events=store.events.filter(e=>e.source!=='ministry'||ids.has(e.sourceId));
 for(const event of people.events.filter(e=>e.status==='Published')){
  mirror(event,'ministry');
  const eventId='ministry:'+event.id,existing=store.events.find(e=>e.id===eventId),selfId='preview-attendee';
  if(store.rsvps.includes(eventId)&&!event.attendees.some(a=>a.id===selfId))event.attendees.push({id:selfId,name:CoreModule.data.profile.name,checked:false});
  if(!store.rsvps.includes(eventId))event.attendees=event.attendees.filter(a=>a.id!==selfId);
  const item={...existing,id:eventId,source:'ministry',sourceId:event.id,communityId:event.communityId||'harvest',name:event.name,date:event.date,day:event.date.slice(8),month:new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(event.date+'T12:00:00Z')).toUpperCase(),time:event.time+'–'+event.end,location:event.location,host:event.host||CoreModule.data.profile.name,description:event.description,capacity:Number(event.capacity)||120,going:event.attendees.filter(a=>a.id!==selfId).length,past:event.date<'2026-11-28'};
  if(existing)Object.assign(existing,item);else store.events.push(item);
 }
 const communityIds=new Set(store.events.filter(e=>e.source!=='ministry').map(e=>e.id));
 office.events=office.events.filter(e=>e.source!=='community'||communityIds.has(e.sourceId));
 for(const event of store.events.filter(e=>e.source!=='ministry')){
  event.communityId=event.communityId||(event.location.includes('Prayer Room')?'prayer':'harvest');
  mirror(event,'community');
  event.day=event.date.slice(8);event.month=new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(event.date+'T12:00:00Z')).toUpperCase();event.past=event.date<'2026-11-28';
 }
 for(const [id,admin] of Object.entries(store.communityAdmin)){const c=communities.find(c=>c.id===id);if(c){c.full=admin.name;c.name=admin.name.replace(/ Community$/,'');c.members=admin.members.length+1;}}
}
