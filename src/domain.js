export const CATEGORIES = ['Personal','Study','Home','Work','Health','Finance','Other'];
export const REPEATS = ['Never','Daily','Weekly','Monthly','Yearly'];
export const LEADS = [0, 5, 15, 30, 60, 1440];
export const leadLabel = n => n === 0 ? 'At deadline' : n === 1440 ? '1 day before' : n === 60 ? '1 hour before' : n+' minutes before';
export function localDate(value = new Date()){
  const d = new Date(value);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function localTime(value = new Date()){
  const d = new Date(value);
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
export function dueDate(task){ return new Date(task.date+'T'+(task.time||'09:00')); }
export function reminderTime(task){ return task.snoozeUntil ? new Date(task.snoozeUntil).getTime() : dueDate(task).getTime() - Number(task.lead || 0)*60000; }
export function taskState(task, now = Date.now()){
  if(task.completedAt) return 'Completed';
  const due = dueDate(task).getTime();
  if(due < now) return 'Overdue';
  if(localDate(due) === localDate(now)) return 'Today';
  return 'Upcoming';
}
export function nextOccurrence(task){
  if(!task.repeat || task.repeat === 'Never') return null;
  const d = dueDate(task);
  if(task.repeat === 'Daily') d.setDate(d.getDate()+1);
  if(task.repeat === 'Weekly') d.setDate(d.getDate()+7);
  if(task.repeat === 'Monthly' || task.repeat === 'Yearly'){
    const day = d.getDate();
    d.setDate(1);
    if(task.repeat === 'Monthly') d.setMonth(d.getMonth()+1);
    else d.setFullYear(d.getFullYear()+1);
    const last = new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    d.setDate(Math.min(day,last));
  }
  return {...task,id:crypto.randomUUID(),date:localDate(d),time:localTime(d),completedAt:null,notifiedAt:null,snoozeUntil:null,createdAt:new Date().toISOString()};
}
export function completeTask(tasks,id,now = new Date()){
  const task = tasks.find(t=>t.id===id);
  if(!task || task.completedAt) return tasks;
  const next = nextOccurrence(task);
  return tasks.map(t=>t.id===id ? {...t,completedAt:now.toISOString(),snoozeUntil:null} : t).concat(next ? [next] : []);
}
export function dueReminders(tasks, now = Date.now()){
  return tasks.filter(t=>{
    const reminder=reminderTime(t);
    const expiry=Math.max(dueDate(t).getTime(),reminder)+86400000;
    return !t.completedAt && t.reminderEnabled && !t.notifiedAt && reminder<=now && expiry>=now;
  });
}
export function monthCells(date){
  const first = new Date(date.getFullYear(),date.getMonth(),1);
  const offset = (first.getDay()+6)%7;
  const count = new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
  return Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>new Date(date.getFullYear(),date.getMonth(),i-offset+1));
}
export function formatDate(date, options={month:'short',day:'numeric'}){
  return new Intl.DateTimeFormat(undefined,options).format(typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date+'T12:00:00') : new Date(date));
}
export function sortTasks(tasks){return [...tasks].sort((a,b)=>dueDate(a)-dueDate(b));}
export function weekActivity(tasks, now = new Date()){
  return Array.from({length:7},(_,i)=>{
    const d = new Date(now);d.setDate(d.getDate()-6+i);
    const date=localDate(d);
    return {date,label:formatDate(d,{weekday:'short'}),count:tasks.filter(t=>t.completedAt && localDate(t.completedAt)===date).length};
  });
}
// Extract only explicit dates. The user reviews the draft before it is saved.
export function parseNotice(text){
  let date='';
  const iso=text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const named=text.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/i);
  if(iso){
    const candidate=new Date(+iso[1],+iso[2]-1,+iso[3],12);
    if(localDate(candidate)===iso[0])date=iso[0];
  }else if(named){
    const candidate=new Date(named[1]+' '+named[2]+', '+named[3]+' 12:00');
    if(!Number.isNaN(candidate.getTime()) && candidate.getDate()===+named[2])date=localDate(candidate);
  }
  const timeMatch=text.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/i);
  let time='09:00';
  if(timeMatch){
    let h=+timeMatch[1],m=+timeMatch[2];
    if(timeMatch[3] && h>=1 && h<=12)h=h%12+(timeMatch[3].toLowerCase()==='pm'?12:0);
    if(h<24 && m<60)time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
  }
  return {title:text.trim().split(/\r?\n/)[0].slice(0,120),date,time,notes:text.slice(0,3000)};
}

