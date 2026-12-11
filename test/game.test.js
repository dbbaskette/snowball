import test from 'node:test';
import assert from 'node:assert/strict';
import {makeQuestion,Match,trails} from '../src/math.js';

function evaluate(prompt) {
  const n=prompt.match(/\d+(?:\.\d+)?/g).map(Number);
  if(prompt.includes('squads pack'))return n[0]*n[1]-n[2];
  if(prompt.includes('rope around'))return 2*(n[0]+n[1]);
  if(prompt.includes('One lap'))return n[0]*n[1];
  if(prompt.includes('ice block'))return n[0]*n[1]*n[2];
  if(prompt.includes('%'))return n[0]*n[1]/100;
  if(prompt.includes('racer covers'))return n[0]/n[1]*n[2];
  if(prompt.includes('/'))return n[0]/n[1]+n[2]/n[3];
  if(prompt.includes(':'))return n[1]*n[2]/n[0];
  if(prompt.includes('Find x'))return n[1]/n[0];
  if(prompt.includes('|'))return n[0];
  if(prompt.includes('×'))return n[0]*n[1];
  if(prompt.includes('÷'))return n[0]/n[1];
  return n[0]+n[1];
}
const asNumber = s=>s.includes('/')?s.split('/').map(Number).reduce((a,b)=>a/b):Number(s);
for(const trail of trails)test('Grade '+trail.grade+' puzzles have exactly one mathematically correct option',()=>{
  for(let kind=0;kind<5;kind++)for(let i=0;i<150;i++){
    const q=makeQuestion(trail.grade,kind),expected=evaluate(q.prompt);
    assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(asNumber)).size,4);
    assert.deepEqual(q.options.filter(s=>Math.abs(asNumber(s)-expected)<1e-8),[q.answer]);
    assert.ok(q.hint.length>0);
  }
});
test('Snowballs can only be earned by solving, and a miss consumes one',()=>{
  const m=new Match(trails[0]);assert.equal(m.throwBall(),false);m.incoming();assert.equal(m.taken,0);
  assert.equal(m.answer('wrong'),false);assert.equal(m.ammo,0);assert.equal(m.answer(m.question.answer),true);
  assert.equal(m.answer(m.question.answer),false);assert.equal(m.ammo,3);
  for(let i=0;i<3;i++){assert.ok(m.throwBall());assert.equal(m.throwBall(),false);m.land(i===0);}
  assert.equal(m.ammo,0);assert.equal(m.tags,1);assert.equal(m.phase,'math');assert.equal(m.solved,1);
});
test('Each course ends at the score goal or the third tag taken',()=>{
  for(const t of trails){
    const win=new Match(t);
    while(win.tags<t.goal){if(win.phase==='math')win.answer(win.question.answer);win.throwBall();win.land(true);}
    assert.equal(win.phase,'done');assert.equal(win.throwBall(),false);
    const lose=new Match(t);lose.answer(lose.question.answer);lose.throwBall();
    lose.incoming();lose.incoming();assert.equal(lose.phase,'flight');lose.incoming();assert.equal(lose.taken,3);
    assert.equal(lose.phase,'done');lose.land(true);assert.equal(lose.tags,0);
  }
});
