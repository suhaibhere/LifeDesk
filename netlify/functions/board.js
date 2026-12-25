import {getDatabase} from '@netlify/database';
import {validatePublicDeadline} from '../../src/public-board.js';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function createBoardHandler(getDb=getDatabase){
  return async request=>{
    try{
      if(request.method==='GET'){
        const db=getDb();
        const rows=await db.sql`SELECT id, title, category, to_char(due_date, 'YYYY-MM-DD') AS date,
          to_char(due_time, 'HH24:MI') AS time FROM public_deadlines
          ORDER BY due_date ASC, due_time ASC LIMIT 100`;
        return json({items:rows});
      }
      if(request.method==='POST'){
        let input;
        try{input=await request.json();}catch{return json({error:'Invalid JSON.'},400);}
        const value=validatePublicDeadline(input);
        if(!value)return json({error:'Provide a title, category, valid date and time.'},400);
        const db=getDb();
        const rows=await db.sql`INSERT INTO public_deadlines (title, category, due_date, due_time)
          VALUES (${value.title}, ${value.category}, ${value.date}, ${value.time})
          RETURNING id, title, category, to_char(due_date, 'YYYY-MM-DD') AS date,
          to_char(due_time, 'HH24:MI') AS time`;
        return json({item:rows[0]},201);
      }
      return json({error:'Method not allowed.'},405);
    }catch(error){
      console.error('Public board database unavailable:',error.message);
      return json({error:'The public board database is unavailable. Please try again later.'},503);
    }
  };
}
export default createBoardHandler();
