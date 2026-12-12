import test from 'node:test';
import assert from 'node:assert/strict';
import {Match, trails, MAX_AMMO, resultMedal} from '../src/match.js';
import {course, creditSkill, dailyMode, newProfile, record, route, modes} from '../src/league.js';
import {Fort} from '../src/course.js';
import {Arena} from '../src/arena.js';
import {Squad} from '../src/rivals.js';

const game=(mode='classic',pace='auto')=>{
  const trail=course(trails[6],mode,pace);
  return new Match(trail, Math.random,{rounds:trail.rounds,challenges:false});
};
const solve=m=>m.submit(m.question.answer).reward;
test('Grade and game pace are independent for all six modes',()=>{
  assert.equal(Object.keys(modes).length,6);
  for(const mode of Object.keys(modes)){
    const m=game(mode,'chill');
    assert.equal(m.question.grade,6);
    assert.equal(m.trail.speed,1);
    assert(m.trail.assist>0);
    assert.equal(m.trail.rivals,mode==='boss'?1:3);
  }
});
test('A match cannot gain points or take damage on the sideline',()=>{
  const m=game();
  solve(m);m.openSideline();
  const score=m.score;
  m.tagged();m.dodge();m.land({kind:'tag',out:true});
  assert.equal(m.score,score);
  assert.equal(m.lives,5);
  Arena.prototype.update.call({packing:true},.05);
});
test('Actual reward is capped and a full pack awards no score',()=>{
  const m=game();
  m.ammo=MAX_AMMO-1;
  assert.equal(solve(m).snowballs,1);
  m.openSideline();
  const pts=m.score;
  const r=solve(m);
  assert.equal(r.snowballs,0);
  assert.equal(r.bonus,0);
  assert.equal(m.score,pts);
});
test('Revealed answers stay closed and count in first-try medal requirements',()=>{
  const m=game();
  solve(m);m.openSideline();
  m.submit('x');m.submit('x');
  assert(!m.submit(m.question.answer).correct);
  m.skip();assert.equal(m.mathRate,.5);
  m.shots=m.hits=m.counters=1;m.win();
  assert.equal(resultMedal(m),'Silver');
});
test('Counters refund once per rival and perfect rounds grant a blizzard',()=>{
  const m=game();solve(m);
  for(let i=0;i<3;i++){
    m.throwBall();m.land({kind:'tag',rival:0,counter:true});
  }
  assert.equal(m.ammo,1);
  let info;
  for(let i=0;i<3;i++) info=m.land({kind:'tag',out:true,rival:i});
  assert(info.blizzard);
  m.tagged();
  for(let i=0;i<3;i++) info=m.land({kind:'tag',out:true,rival:i});
  assert(!info.blizzard);
});
test('Five successful packs grant rapid fire for five throws',()=>{
  const m=game();
  for(let i=0;i<5;i++){
    m.openSideline();
    const r=solve(m);
    if(i<4)m.throwBall();
    else assert(r.rapid);
  }
  assert.equal(m.burst,5);
  for(let i=0;i<5;i++)m.throwBall();
  assert.equal(m.burst,0);
});
test('Avalanche clock stops for math, extends on hits and ends the game',()=>{
  const m=game('escape'), t=m.clock;
  m.tick(100);assert.equal(m.clock,t);
  solve(m);m.tick(6);m.land({kind:'tag'});
  assert.equal(m.clock,t-3);
  m.tick(t);assert.equal(m.result,'lost');
  const score=m.score;m.land({kind:'tag'});assert.equal(m.score,score);
});
test('Survival runs five waves without healing',()=>{
  const m=game('survival');solve(m);m.tagged();
  for(let i=0;i<15;i++)m.land({kind:'tag',out:true});
  assert.equal(m.lives,4);assert.equal(m.round,5);assert.equal(m.result,'won');
});
test('Cup, records, daily bonus and mastery belong to a single local profile',()=>{
  const p=newProfile(),other=newProfile(),date=new Date(2026,11,12);
  const m=game(dailyMode(date));m.win();
  assert(record(p,m,date).daily);assert(!record(p,m,date).daily);
  for(let i=0;i<5;i++)creditSkill(p,m.question,true);
  assert(p.badges.includes('Math ace'));
  for(let i=0;i<route.length;i++){
    const round=game(route[i]);round.trail.stop=i;round.win();record(p,round,date);
  }
  assert.equal(p.cups,1);assert.equal(p.stage,0);
  assert.equal(other.cups,0);assert.deepEqual(other.skills,{});
});
test('A rebuilt fort keeps its uneven outline and records changes',()=>{
  const f=new Fort({columns:3,rows:3,profile:[1,3,2]});
  assert.equal(f.total(),12);f.flatten();assert.equal(f.integrity(),0);
  f.repair();assert.equal(f.integrity(),1);
  assert.deepEqual(f.stacks.map(row=>row.length),[1,3,2]);
  assert(!f.worn);assert(f.version>0);
});
test('Riley dashes, Alex repairs early, and Kai can feint before warning',()=>{
  const squad=new Squad(5,3,()=>.42);
  const [r,a,k]=squad.rivals;
  r.startThrow(1.5);assert.equal(r.state,'step');
  k.startThrow(1.5);assert.equal(k.state,'fake');
  const events=[];k.update(.63,events);assert.equal(events[0].type,'windup');
  a.set('hide',10);a.update(2,events);assert.equal(events.at(-1).type,'rebuild');
});
test('Slow phones trigger the resolution trial even below 20 FPS',()=>{
  const arena={frameTimes:[],pixelRatio:1.5,renderer:{setPixelRatio(){},setSize(){}},world:{resize(){}}};
  globalThis.document={hidden:false};
  try {
    for(let i=0;i<48;i++)Arena.prototype.adapt.call(arena,.066);
    assert.equal(arena.pixelRatio,1.25);
  }finally{delete globalThis.document}
});
