import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePublicDeadline} from '../src/public-board.js';
import {createBoardHandler} from '../netlify/functions/board.js';

const input={title:' Campus fair ',category:'Study',date:'2027-04-15',time:'10:30'};

test('public deadline validates and normalizes input',()=>{
  assert.equal(validatePublicDeadline(input).title,'Campus fair');
  assert.equal(validatePublicDeadline({...input,date:'2027-02-30'}),null);
  assert.equal(validatePublicDeadline({...input,time:'25:00'}),null);
  assert.equal(validatePublicDeadline({...input,category:'Unknown'}),null);
});

test('board lists database rows and publishes validated records',async()=>{
  const calls=[];
  const handler=createBoardHandler(()=>({sql:async(strings,...values)=>{
    calls.push({strings,values});
    return [{id:'1',title:'Campus fair',category:'Study',date:input.date,time:input.time}];
  }}));
  const list=await handler(new Request('https://example.test/board'));
  assert.equal(list.status,200);
  assert.equal((await list.json()).items.length,1);
  const posted=await handler(new Request('https://example.test/board',{method:'POST',body:JSON.stringify(input)}));
  assert.equal(posted.status,201);
  assert.equal(calls[1].values[0],'Campus fair');
});

test('invalid input does not write to the database',async()=>{
  const handler=createBoardHandler(()=>{throw new Error('Unexpected database call');});
  const response=await handler(new Request('https://example.test/board',{method:'POST',body:'{}'}));
  assert.equal(response.status,400);
});

