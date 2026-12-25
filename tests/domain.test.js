import test from 'node:test';
import assert from 'node:assert/strict';
import {localDate,dueDate,taskState,reminderTime,dueReminders,nextOccurrence,completeTask,monthCells,weekActivity,parseNotice,sortTasks} from '../src/domain.js';

const task=(extra={})=>({id:'a',title:'Renew passport',date:'2026-12-25',time:'12:00',lead:15,reminderEnabled:true,repeat:'Never',...extra});

test('deadline states and sorting use local dates',()=>{
  const now=new Date(2026,11,25,11,50).getTime();
  assert.equal(taskState(task(),now),'Today');
  assert.equal(taskState(task(),now+20*60000),'Overdue');
  assert.equal(taskState(task({completedAt:'2026-12-25T12:00:00Z'}),now),'Completed');
  assert.equal(sortTasks([task({date:'2027-01-01'}),task()])[0].date,'2026-12-25');
});

test('reminders fire once and respect snoozing',()=>{
  const t=task(),at=dueDate(t).getTime();
  assert.equal(reminderTime(t),at-15*60000);
  assert.equal(dueReminders([t],at-16*60000).length,0);
  assert.equal(dueReminders([t],at-14*60000).length,1);
  assert.equal(dueReminders([{...t,notifiedAt:'yes'}],at).length,0);
  const snoozed={...t,snoozeUntil:new Date(at+2*86400000).toISOString()};
  assert.equal(dueReminders([snoozed],at+86400000).length,0);
  assert.equal(dueReminders([snoozed],at+2*86400000).length,1);
});

test('monthly recurrence clamps to the last day and preserves history',()=>{
  const t=task({date:'2027-01-31',repeat:'Monthly'});
  assert.equal(nextOccurrence(t).date,'2027-02-28');
  const result=completeTask([t],'a',new Date(2027,0,31,12));
  assert.equal(result.length,2);
  assert.ok(result[0].completedAt);
  assert.equal(result[1].completedAt,null);
  assert.notEqual(result[1].id,'a');
  assert.equal(completeTask(result,'a').length,2);
});

test('calendar covers complete weeks and activity uses actual completions',()=>{
  const cells=monthCells(new Date(2026,11,1));
  assert.equal(cells.length%7,0);
  assert.equal(cells[0].getDay(),1);
  assert.ok(cells.some(d=>localDate(d)==='2026-12-31'));
  const now=new Date(2026,11,25,12);
  assert.equal(weekActivity([task({completedAt:now.toISOString()})],now).at(-1).count,1);
});

test('notice import only extracts valid explicit dates',()=>{
  assert.equal(parseNotice('Exam\nDecember 18, 2026 at 3:30 pm').date,'2026-12-18');
  assert.equal(parseNotice('Exam\nDecember 18, 2026 at 3:30 pm').time,'15:30');
  assert.equal(parseNotice('Exam due 2026-02-31').date,'');
  assert.equal(parseNotice('Exam next Tuesday').date,'');
});

