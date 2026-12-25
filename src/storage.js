import {localDate,dueDate,CATEGORIES,REPEATS} from './domain.js';
const TASK_KEY='lifedesk.tasks.v1';
export function readTasks(){
  try{const value=JSON.parse(localStorage.getItem(TASK_KEY)||'[]');return Array.isArray(value)?value:[];}catch{return [];}
}
export function writeTasks(tasks){localStorage.setItem(TASK_KEY,JSON.stringify(tasks));}
export function onTasksChanged(callback){
  const handler=e=>{if(e.key===TASK_KEY) callback(readTasks());};
  window.addEventListener('storage',handler);
  return ()=>window.removeEventListener('storage',handler);
}
function database(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('lifedesk.documents',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('documents',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function transaction(mode,work){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('documents',mode);
    const req=work(tx.objectStore('documents'));
    let value;
    req.onsuccess=()=>{value=req.result;};
    tx.oncomplete=()=>{db.close();resolve(value);};
    tx.onerror=()=>{db.close();reject(tx.error);};
    tx.onabort=()=>{db.close();reject(tx.error||new Error('Document storage was interrupted.'));};
  });
}
export const readDocuments=()=>transaction('readonly',s=>s.getAll());
export const saveDocument=doc=>transaction('readwrite',s=>s.put(doc));
export const deleteDocument=id=>transaction('readwrite',s=>s.delete(id));

function asDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export async function exportWorkspace(tasks){
  const documents=await readDocuments();
  const encoded=await Promise.all(documents.map(async({blob,...doc})=>({...doc,data:await asDataUrl(blob)})));
  return {version:1,exportedAt:new Date().toISOString(),tasks,documents:encoded};
}
export async function restoreWorkspace(backup){
  if(backup?.version!==1 || !Array.isArray(backup.tasks) || !Array.isArray(backup.documents))
    throw new Error('This is not a LifeDesk backup.');
  const validTasks=backup.tasks.every(t=>t && typeof t.id==='string' && typeof t.title==='string' &&
    CATEGORIES.includes(t.category) && REPEATS.includes(t.repeat) &&
    /^\d{4}-\d{2}-\d{2}$/.test(t.date) && /^\d{2}:\d{2}$/.test(t.time) &&
    Number.isFinite(dueDate(t).getTime()) && localDate(dueDate(t))===t.date &&
    (!t.completedAt || Number.isFinite(new Date(t.completedAt).getTime())));
  const validDocs=backup.documents.every(d=>d && typeof d.id==='string' && typeof d.name==='string' &&
    typeof d.data==='string' && d.data.startsWith('data:'));
  if(!validTasks || !validDocs)throw new Error('The backup contains invalid records.');
  const docs=await Promise.all(backup.documents.map(async({data,...doc})=>({...doc,blob:await (await fetch(data)).blob()})));
  for(const doc of docs)await saveDocument(doc);
  return backup.tasks;
}

