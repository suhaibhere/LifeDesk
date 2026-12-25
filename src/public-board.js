import {CATEGORIES,localDate,dueDate} from './domain.js';
export function validatePublicDeadline(input){
  if(!input || typeof input.title!=='string' || typeof input.date!=='string' || typeof input.time!=='string')return null;
  const title=input.title.trim(),category=input.category,date=input.date,time=input.time;
  if(!title || title.length>120 || !CATEGORIES.includes(category))return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
  const due=dueDate({date,time});
  if(!Number.isFinite(due.getTime()) || localDate(due)!==date)return null;
  return {title,category,date,time};
}
export async function boardRequest(options={}){
  const response=await fetch('/.netlify/functions/board',{...options,headers:{'Content-Type':'application/json',...options.headers}});
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data)throw new Error(data?.error||'The public board is unavailable. Run with Netlify Dev or try again later.');
  return data;
}
