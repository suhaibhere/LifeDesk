import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LayoutDashboard,CalendarDays,ListTodo,FolderOpen,Bell,Plus,ChevronLeft,ChevronRight,Check,Clock,FileText,Upload,Trash2,Menu,X,AlarmClock,Repeat,Search,ArrowUpRight,House,BookOpen,Briefcase,HeartPulse,Wallet,UserRound,Layers,Volume2,VolumeX,ClipboardPaste,Settings,Globe} from 'lucide-react';
import {CATEGORIES,REPEATS,LEADS,leadLabel,localDate,taskState,completeTask,dueReminders,monthCells,formatDate,sortTasks,weekActivity,parseNotice} from './domain';
import {readTasks,writeTasks,onTasksChanged,readDocuments,saveDocument,deleteDocument,exportWorkspace,restoreWorkspace} from './storage';
import {boardRequest,validatePublicDeadline} from './public-board';
import './style.css';

const icons={Personal:UserRound,Study:BookOpen,Home:House,Work:Briefcase,Health:HeartPulse,Finance:Wallet,Other:Layers};
const pages=[['Overview',LayoutDashboard],['Deadlines',ListTodo],['Calendar',CalendarDays],['Documents',FolderOpen],['Public board',Globe],['Settings',Settings]];
const blankTask=()=>({title:'',category:'Personal',date:localDate(),time:'09:00',lead:15,reminderEnabled:true,repeat:'Never',notes:''});
const uid=()=>crypto.randomUUID();
function App(){
 const [tasks,setTasks]=useState(readTasks), taskRef=useRef(tasks);
 const [docs,setDocs]=useState([]),[page,setPage]=useState('Overview'),[modal,setModal]=useState(null);
 const [filter,setFilter]=useState('Open'),[query,setQuery]=useState(''),[month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [permission,setPermission]=useState(()=>typeof Notification==='undefined'?'unsupported':Notification.permission);
 const [sound,setSound]=useState(false);
 const soundRef=useRef(false),audioRef=useRef(null);
 const [toast,setToast]=useState(''),[menu,setMenu]=useState(false),[now,setNow]=useState(Date.now());
 const toastTimer=useRef(null);
 function tell(message){setToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),6500);}
 function update(next){
  try{writeTasks(next);taskRef.current=next;setTasks(next);return true;}
  catch{tell('Storage is full or unavailable. Your changes could not be saved.');return false;}
 }
 async function refreshDocs(){try{setDocs(await readDocuments());}catch{tell('Document storage is unavailable in this browser.');}}
 useEffect(()=>{refreshDocs();const stop=onTasksChanged(next=>{taskRef.current=next;setTasks(next);});
  if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
  return ()=>{stop();clearTimeout(toastTimer.current);};
 },[]);
 useEffect(()=>{
  function tick(){
   const stamp=Date.now();setNow(stamp);
   const due=dueReminders(taskRef.current,stamp);
   if(!due.length)return;
   const ids=new Set(due.map(t=>t.id));
   if(!update(taskRef.current.map(t=>ids.has(t.id)?{...t,notifiedAt:new Date(stamp).toISOString()}:t)))return;
   due.forEach(t=>{
    tell('Reminder: '+t.title);
    if(soundRef.current)playChime();
    if(typeof Notification!=='undefined' && Notification.permission==='granted'){
     const options={body:formatDate(t.date)+' at '+t.time+' · '+t.category,tag:t.id};
     if('serviceWorker' in navigator){
      navigator.serviceWorker.ready.then(reg=>reg.showNotification(t.title,options)).catch(()=>{try{new Notification(t.title,options);}catch{}});
     }else{try{new Notification(t.title,options);}catch{}}
    }
   });
  }
  tick();const timer=setInterval(tick,15000);
  const visible=()=>{if(!document.hidden)tick();};
  document.addEventListener('visibilitychange',visible);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
 },[]);
 function playChime(){
  const context=audioRef.current;
  if(!context||context.state!=='running')return;
  [660,880].forEach((frequency,i)=>{
   const oscillator=context.createOscillator(),gain=context.createGain(),start=context.currentTime+i*.18;
   oscillator.type='sine';oscillator.frequency.value=frequency;
   gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.09,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+.16);
   oscillator.connect(gain);gain.connect(context.destination);oscillator.start(start);oscillator.stop(start+.17);
  });
 }
 async function toggleSound(){
  if(soundRef.current){soundRef.current=false;setSound(false);return;}
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)throw new Error('Audio unavailable');
   audioRef.current ||= new Audio();
   await audioRef.current.resume();soundRef.current=true;setSound(true);playChime();
   tell('Alarm sound enabled for this session.');
  }catch{tell('Alarm sound is unavailable in this browser.');}
 }
 async function enableAlerts(){
  if(typeof Notification==='undefined'){tell('This browser does not support desktop notifications. In-app reminders remain available.');return;}
  try{const p=await Notification.requestPermission();setPermission(p);
   tell(p==='granted'?'Browser alerts enabled. Keep LifeDesk open for reminders.':'Browser alerts were not enabled. In-app reminders still work.');
  }catch{tell('Notifications are unavailable in this browser.');}
 }
 function saveTask(form){
  const original=modal?.task;
  const next={...form,id:original?.id||uid(),createdAt:original?.createdAt||new Date().toISOString(),completedAt:original?.completedAt||null,notifiedAt:null,snoozeUntil:null};
  if(update(original?taskRef.current.map(t=>t.id===original.id?next:t):[...taskRef.current,next])){
   setModal(null);tell(original?'Deadline updated.':'Deadline added.');
  }
 }
 function finish(task){
  const next=completeTask(taskRef.current,task.id);
  if(update(next))tell(task.repeat!=='Never'?'Completed. Next occurrence added.':'Deadline completed.');
 }
 function snooze(task){
  const until=new Date(Date.now()+60*60000).toISOString();
  if(update(taskRef.current.map(t=>t.id===task.id?{...t,snoozeUntil:until,notifiedAt:null,reminderEnabled:true}:t)))tell('Reminder snoozed for one hour.');
 }
 function removeTask(task){
  if(!window.confirm('Delete “'+task.title+'”?'))return;
  if(update(taskRef.current.filter(t=>t.id!==task.id))){setModal(null);tell('Deadline deleted.');}
 }
 async function addDoc(file,category){
  try{await saveDocument({id:uid(),name:file.name,category,size:file.size,blob:file,createdAt:new Date().toISOString()});await refreshDocs();setModal(null);tell('Document saved on this device.');}
  catch{tell('Could not save the document. Check browser storage space.');}
 }
 async function removeDoc(doc){
  if(!window.confirm('Delete “'+doc.name+'” from this device?'))return;
  try{await deleteDocument(doc.id);await refreshDocs();tell('Document deleted.');}catch{tell('Could not delete the document.');}
 }
 function download(doc){
  const url=URL.createObjectURL(doc.blob);const a=document.createElement('a');a.href=url;a.download=doc.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function backup(){
  try{
   const data=await exportWorkspace(taskRef.current);
   const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='lifedesk-backup-'+localDate()+'.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);tell('Workspace backup prepared.');
  }catch{tell('Could not export this workspace.');}
 }
 async function restore(file){
  if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   if(!window.confirm('Restore this backup? Records with matching IDs will be replaced.'))return;
   const imported=await restoreWorkspace(data);
   const merged=new Map(taskRef.current.map(t=>[t.id,t]));
   imported.forEach(t=>merged.set(t.id,t));
   if(update([...merged.values()])){await refreshDocs();tell('Workspace restored.');}
  }catch(e){tell(e.message||'Could not restore this backup.');}
 }
 function go(p){setPage(p);setMenu(false);setQuery('');}
 const open=sortTasks(tasks.filter(t=>!t.completedAt));
 const overdue=open.filter(t=>taskState(t,now)==='Overdue');
 const today=open.filter(t=>t.date===localDate(now));
 const completed=tasks.filter(t=>t.completedAt);
 const activity=weekActivity(tasks,new Date(now));
 const filtered=sortTasks(tasks.filter(t=>(filter==='All'||(filter==='Open'?!t.completedAt:filter==='Completed'?!!t.completedAt:taskState(t,now)===filter))&&[t.title,t.category,t.notes].join(' ').toLowerCase().includes(query.toLowerCase())));
 const taskProps={onEdit:t=>setModal({type:'task',task:t}),onFinish:finish,onSnooze:snooze,now};
 const addTask=()=>setModal({type:'task'});
 return <div className="layout">
  <aside className={'side '+(menu?'visible':'')}>
   <div className="brand"><div className="logo"><Layers size={24}/></div><div><strong>LifeDesk</strong><small>Personal workspace</small></div></div>
   <div className="sidecaption">WORKSPACE</div>
   <nav>{pages.map(([p,Icon])=><button key={p} className={'nav '+(page===p?'selected':'')} onClick={()=>go(p)}><Icon size={19}/>{p}</button>)}</nav>
   <div className="sidebottom"><div className="sidecaption">REMINDERS</div><button className="alerttoggle" onClick={enableAlerts}><Bell size={18}/><span>{permission==='granted'?'Browser alerts on':'Enable browser alerts'}</span></button><button className="alerttoggle" onClick={toggleSound} aria-pressed={sound}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}<span>Alarm sound {sound?'on':'off'}</span></button><small>Keep LifeDesk open to receive reminders.</small></div>
  </aside>
  <main>
   <header><button className="mobile" onClick={()=>setMenu(!menu)} aria-label="Toggle navigation"><Menu size={21}/></button><div className="crumb">Workspace <ChevronRight size={14}/> <b>{page}</b></div><button className="headbell" onClick={enableAlerts} title="Configure browser alerts"><Bell size={19}/><span className={permission==='granted'?'on':'off'}/></button></header>
   <div className="content">
    <div className="titleline"><div><div className="kicker">{page==='Overview'?'YOUR PERSONAL WORKSPACE':'LIFEDESK WORKSPACE'}</div><h1>{page==='Overview'?'Life overview':page}</h1><p className="intro">{{Overview:'A clear view of everything you need to remember.',Deadlines:'Manage tasks, appointments and recurring reminders.',Calendar:'See your deadlines by date.',Documents:'Keep important files together on this device.','Public board':'Community deadlines stored in the cloud.',Settings:'Manage alerts and your local workspace data.'}[page]}</p></div>
    <div className="titleactions">{(page==='Overview'||page==='Deadlines')&&<button className="outline" onClick={()=>setModal({type:'notice'})}><ClipboardPaste size={16}/> Import notice</button>}
    {!['Settings','Public board'].includes(page)&&<button className="primary" onClick={page==='Documents'?()=>setModal({type:'document'}):addTask}><Plus size={18}/>{page==='Documents'?'Add document':'New deadline'}</button>}</div></div>
    {page==='Overview'&&<>
     <section className="dayhero">
      <div className="herocopy"><div className="herodate"><CalendarDays size={14}/>{formatDate(now,{weekday:'long',month:'long',day:'numeric'})}</div>
       <h2>Your day, organized.</h2><p>{today.length?today.length+' deadline'+(today.length===1?' is':'s are')+' scheduled for today.':'Your schedule is clear today. Keep your next steps in view.'}</p>
       <button className="herobutton" onClick={addTask}><Plus size={16}/> Add a reminder</button>
      </div>
      <div className="heroart" aria-hidden="true">
       <div className="artshadow"/>
       <div className="artcalendar"><div className="artbinding"><i/><i/></div>
        <div className="artmonth">{formatDate(now,{month:'short'}).toUpperCase()}</div>
        <div className="artday">{new Date(now).getDate()}</div>
        <div className="artgrid">{Array.from({length:12},(_,i)=><i key={i} className={i===5?'marked':''}/>)}</div>
       </div>
       <div className="artbadge"><Check size={22} strokeWidth={3}/></div>
       <div className="artspark sparkone"/><div className="artspark sparktwo"/>
      </div>
     </section>
     <div className="metrics">
      {[['Due today',today.length,Clock,'Scheduled today','mint'],['Overdue',overdue.length,AlarmClock,'Needs attention','peach'],['Open deadlines',open.length,ListTodo,'Across all categories','blue'],['Documents',docs.length,FolderOpen,'Saved locally','lavender']].map(([label,n,Icon,sub,tone])=><div className="metric" key={label}><div className={'metricicon '+tone}><Icon size={20}/></div><div className="metriclabel">{label}</div><strong>{n}</strong><small>{sub}</small></div>)}
     </div>
     <div className="columns"><section className="card"><div className="cardhead"><div><div className="kicker">SCHEDULE</div><h2>Upcoming deadlines</h2></div><button className="textbtn" onClick={()=>go('Deadlines')}>View all <ArrowUpRight size={15}/></button></div>
      {open.length?<TaskList tasks={open.slice(0,5)} {...taskProps}/>:<Empty icon={ListTodo} title="Your schedule is clear" text="Add a deadline to keep track of the things that matter." action="Add a deadline" onAction={addTask}/>}
     </section>
     <section className="card"><div className="kicker">ACTIVITY</div><h2>Weekly progress</h2><p className="muted">Deadlines completed in the last 7 days</p>
      <div className="chart" aria-label="Weekly completed deadlines">{activity.map(a=><div className="chartcol" key={a.date}><div className="chartbar"><i style={{height:(a.count/Math.max(1,...activity.map(x=>x.count))*100)+'%'}}/><b>{a.count}</b></div><small>{a.label}</small></div>)}</div>
      <div className="chartfoot"><span className="dot"/> {activity.reduce((s,a)=>s+a.count,0)} completed this week</div>
     </section></div>
     <section className="card reminderbox"><div className="remicon"><Bell size={21}/></div><div><h2>Reminder alerts</h2><p className="muted">{permission==='granted'?'Browser notifications are enabled. Keep this app open for alerts.':'Enable browser notifications for deadline reminders while LifeDesk is open.'}</p></div>{permission!=='granted'&&<button className="outline" onClick={enableAlerts}>Enable alerts</button>}</section>
    </>}
    {page==='Deadlines'&&<section className="card"><div className="filters"><div className="search"><Search size={17}/><input placeholder="Search deadlines" value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label="Filter deadlines" value={filter} onChange={e=>setFilter(e.target.value)}>{['Open','Today','Overdue','Upcoming','Completed','All'].map(x=><option key={x}>{x}</option>)}</select></div>
     {filtered.length?<TaskList tasks={filtered} {...taskProps}/>:<Empty icon={ListTodo} title="No deadlines here" text="Add a deadline or change your filters." action="New deadline" onAction={addTask}/>}</section>}
    {page==='Calendar'&&<section className="card calendar"><div className="cardhead"><h2>{formatDate(month,{month:'long',year:'numeric'})}</h2><div className="calnav"><button className="outline" onClick={()=>setMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1))}>Today</button><button className="square" aria-label="Previous month" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><ChevronLeft size={18}/></button><button className="square" aria-label="Next month" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><ChevronRight size={18}/></button></div></div>
     <div className="calgrid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><div className="weekday" key={d}>{d}</div>)}
     {monthCells(month).map(d=><div className={'day '+(d.getMonth()!==month.getMonth()?'outside':'')} key={localDate(d)}><span className={localDate(d)===localDate()?'todaynum':''}>{d.getDate()}</span>{sortTasks(tasks.filter(t=>t.date===localDate(d))).map(t=><button className={'event '+(t.completedAt?'done':'')} key={t.id} onClick={()=>setModal({type:'task',task:t})}>{t.time} {t.title}</button>)}</div>)}</div></section>}
    {page==='Documents'&&<section className="card"><div className="cardhead"><h2>Document library</h2><span className="count">{docs.length} files</span></div>
     {docs.length?<div className="docgrid">{docs.map(d=><div className="doc" key={d.id}><div className="metricicon blue"><FileText size={20}/></div><strong>{d.name}</strong><small>{d.category} · {Math.max(1,Math.round(d.size/1024))} KB</small><div className="docactions"><button className="textbtn" onClick={()=>download(d)}>Download</button><button className="square" aria-label={'Delete '+d.name} onClick={()=>removeDoc(d)}><Trash2 size={16}/></button></div></div>)}</div>:<Empty icon={FolderOpen} title="Your library is empty" text="Save receipts, certificates and other files in your browser." action="Add document" onAction={()=>setModal({type:'document'})}/>}</section>}
    {page==='Settings'&&<><section className="card"><h2>Reminder preferences</h2><p className="muted">Keep this tab open for reminders. Alarm sound is enabled for the current session.</p><div className="settingsactions"><button className="outline" onClick={enableAlerts}><Bell size={16}/> {permission==='granted'?'Browser alerts enabled':'Enable browser alerts'}</button><button className="outline" onClick={toggleSound}>{sound?<Volume2 size={16}/>:<VolumeX size={16}/>} {sound?'Turn sound off':'Turn sound on'}</button></div></section>
     <section className="card"><h2>Workspace backup</h2><p className="muted">Your tasks and documents live in this browser. Export a backup to keep a copy or move to another device.</p><div className="settingsactions"><button className="outline" onClick={backup}>Export backup</button><label className="outline filelabel">Restore backup<input type="file" accept=".json,application/json" onChange={e=>{restore(e.target.files[0]);e.target.value='';}}/></label></div></section></>}
    {page==='Public board'&&<PublicBoard onAdd={draft=>setModal({type:'task',draft})}/>}
   </div>
  </main>
  {modal?.type==='task'&&<TaskModal task={modal.task} draft={modal.draft} onClose={()=>setModal(null)} onSave={saveTask} onDelete={removeTask}/>}
  {modal?.type==='notice'&&<NoticeModal onClose={()=>setModal(null)} onDraft={draft=>setModal({type:'task',draft})}/>}
  {modal?.type==='document'&&<DocumentModal onClose={()=>setModal(null)} onSave={addDoc}/>}
  {toast&&<div className="toast" role="status"><Bell size={18}/>{toast}<button onClick={()=>setToast('')} aria-label="Dismiss"><X size={16}/></button></div>}
 </div>
}
function PublicBoard({onAdd}){
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 async function refresh(){
  setLoading(true);setError('');
  try{const data=await boardRequest();setItems(data.items);}catch(e){setError(e.message);}finally{setLoading(false);}
 }
 useEffect(()=>{refresh();},[]);
 async function publish(e){
  e.preventDefault();const form=e.currentTarget;
  const value=validatePublicDeadline(Object.fromEntries(new FormData(form)));
  if(!value){setError('Enter a valid title, category, date and time.');return;}
  setSaving(true);setError('');
  try{await boardRequest({method:'POST',body:JSON.stringify(value)});form.reset();await refresh();}
  catch(e){setError(e.message);}finally{setSaving(false);}
 }
 return <><section className="card"><div className="kicker">COMMUNITY</div><h2>Publish a public deadline</h2>
 <p className="muted">Anyone can see published titles, categories and dates. Use this for public events and community deadlines only.</p>
 <form className="boardform" onSubmit={publish}><label>Public title<input name="title" maxLength={120} required placeholder="e.g. Campus career fair"/></label>
 <label>Category<select name="category">{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
 <div className="fields"><label>Date<input name="date" type="date" required/></label><label>Time<input name="time" type="time" required defaultValue="09:00"/></label></div>
 <button className="primary" disabled={saving}>{saving?'Publishing…':'Publish publicly'}</button></form></section>
 <section className="card"><div className="cardhead"><h2>Published deadlines</h2><button className="outline" onClick={refresh}>Refresh</button></div>
 {error&&<p className="boarderror" role="alert">{error}</p>}
 {loading?<p className="muted">Loading public deadlines…</p>:items.length?items.map(item=><div className="taskrow" key={item.id}><div className="taskbody"><strong>{item.title}</strong><small>{item.category} · {formatDate(item.date)} at {item.time}</small></div><button className="outline" onClick={()=>onAdd({title:item.title,category:item.category,date:item.date,time:item.time})}>Add reminder</button></div>):!error&&<p className="muted">No public deadlines have been published yet.</p>}</section></>;
}
function Empty({icon:Icon,title,text,action,onAction}){return <div className="empty"><div className="emptyicon"><Icon size={24}/></div><strong>{title}</strong><p>{text}</p><button className="textbtn" onClick={onAction}><Plus size={15}/>{action}</button></div>}
function TaskList({tasks,onEdit,onFinish,onSnooze,now}){return <div className="tasklist">{tasks.map(t=>{
 const Icon=icons[t.category]||Layers;const state=taskState(t,now);
 return <div className="taskrow" key={t.id}><button className={'check '+(t.completedAt?'checked':'')} onClick={()=>!t.completedAt&&onFinish(t)} disabled={!!t.completedAt} aria-label={'Complete '+t.title}>{t.completedAt&&<Check size={15}/>}</button>
 <button className="taskbody" onClick={()=>onEdit(t)}><strong>{t.title}</strong><small><Icon size={13}/> {t.category} · {formatDate(t.date)} at {t.time}{t.repeat!=='Never'&&<Repeat size={13}/>}</small></button>
 <span className={'state '+state.toLowerCase()}>{state}</span>{!t.completedAt&&<button className="square snooze" title="Snooze reminder for one hour" aria-label={'Snooze '+t.title} onClick={()=>onSnooze(t)}><Clock size={15}/></button>}</div>
 })}</div>}
function Modal({title,onClose,children}){
 useEffect(()=>{const handler=e=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',handler);return ()=>window.removeEventListener('keydown',handler);},[onClose]);
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div className="modal" role="dialog" aria-modal="true" aria-label={title}><div className="cardhead"><h2>{title}</h2><button className="square" onClick={onClose} aria-label="Close"><X size={19}/></button></div>{children}</div></div>
}
function TaskModal({task,draft,onClose,onSave,onDelete}){
 const [f,setF]=useState(()=>({...blankTask(),...draft,...task}));
 const change=(key,value)=>setF(old=>({...old,[key]:value}));
 return <Modal title={task?'Edit deadline':'New deadline'} onClose={onClose}><form onSubmit={e=>{e.preventDefault();onSave(f);}}>
 <label>Title<input autoFocus required maxLength={120} value={f.title} onChange={e=>change('title',e.target.value)} placeholder="e.g. Submit assignment"/></label>
 <label>Category<select value={f.category} onChange={e=>change('category',e.target.value)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
 <div className="fields"><label>Date<input required type="date" value={f.date} onChange={e=>change('date',e.target.value)}/></label><label>Time<input required type="time" value={f.time} onChange={e=>change('time',e.target.value)}/></label></div>
 <div className="fields"><label>Repeat<select value={f.repeat} onChange={e=>change('repeat',e.target.value)}>{REPEATS.map(r=><option key={r}>{r}</option>)}</select></label><label>Remind me<select value={f.lead} onChange={e=>change('lead',+e.target.value)}>{LEADS.map(l=><option value={l} key={l}>{leadLabel(l)}</option>)}</select></label></div>
 <label className="inline"><input type="checkbox" checked={f.reminderEnabled} onChange={e=>change('reminderEnabled',e.target.checked)}/> Enable reminder</label>
 <label>Notes<textarea rows="3" maxLength={3000} value={f.notes} onChange={e=>change('notes',e.target.value)} placeholder="Add details"/></label>
 <div className="modalfoot">{task&&<button type="button" className="danger" onClick={()=>onDelete(task)}><Trash2 size={16}/> Delete</button>}<button className="primary" type="submit"><Check size={16}/> Save deadline</button></div>
 </form></Modal>
}
function NoticeModal({onClose,onDraft}){
 const [text,setText]=useState('');
 return <Modal title="Import a notice" onClose={onClose}><form onSubmit={e=>{e.preventDefault();onDraft(parseNotice(text));}}>
 <p className="muted">Paste an email or notice. LifeDesk extracts an explicit date when available. Review the draft before saving.</p>
 <label>Notice text<textarea required rows="7" maxLength={3000} value={text} onChange={e=>setText(e.target.value)} placeholder="Assignment due December 18, 2026…"/></label>
 <button className="primary" disabled={!text.trim()}>Review deadline</button></form></Modal>;
}
function DocumentModal({onClose,onSave}){
 const [file,setFile]=useState(null),[category,setCategory]=useState('Personal'),[saving,setSaving]=useState(false);
 return <Modal title="Add document" onClose={onClose}><form onSubmit={async e=>{e.preventDefault();if(!file)return;setSaving(true);try{await onSave(file,category);}finally{setSaving(false);}}}>
 <label>Choose file<input autoFocus type="file" required onChange={e=>setFile(e.target.files[0]||null)}/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
 <p className="muted">Files are stored in this browser on this device.</p><div className="modalfoot"><button className="primary" disabled={saving}><Upload size={16}/> Save document</button></div></form></Modal>
}
createRoot(document.getElementById('root')).render(<App/>);
