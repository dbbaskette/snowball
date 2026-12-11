import test from 'node:test';
import assert from 'node:assert/strict';
import {ballPosition,firstContact,crosswind,opponentPose,duckHold,windupTime,returnFlight} from '../src/course.js';
import {Match,resultMedal,trails} from '../src/math.js';

const shooter={x:0,y:1.92,z:8},covered={x:0,y:.52,z:-.09};
const fort={x:0,z:1.05,width:2,height:1.09};
const player={index:0,x:0,y:.47,z:0,radius:.56,halfHeight:.65};
function contact(style,wind=0) {
  const shot={start:shooter,end:covered,style,wind};let previous=shooter;
  for(let frame=1;frame<=24;frame++){
    const next=ballPosition(shot,frame/24,{});
    const hit=firstContact(previous,next,[player],[fort]);if(hit)return hit;
    previous=next;
  }
}
test('A quick throw splashes on cover and a lob reaches the player behind it',()=>{
  assert.equal(contact('quick').kind,'cover');assert.equal(contact('lob').kind,'tag');
});
test('Wind affects flight and lobs drift more',()=>{
  const shot={start:shooter,end:covered,wind:.7};
  const end=style=>ballPosition({...shot,style},1,{}).x;
  assert.ok(end('lob')>end('quick'));assert.ok(end('quick')>0);
  assert.ok(Math.abs(crosswind(7,6))>Math.abs(crosswind(7,4)));
});
test('A player who leaves the line of flight evades the throw',()=>{
  assert.equal(firstContact(shooter,covered,[{...player,x:1.4}],[]),null);
});
test('Opponents rotate through cover and exposure with overlapping opportunities',()=>{
  for(let grade=4;grade<=6;grade++){
    const hidden=[false,false,false],open=[false,false,false];
    for(let t=0;t<18;t+=.08){
      const p=[0,1,2].map(i=>opponentPose(i,t,grade));
      p.forEach((a,i)=>{hidden[i]||=a.cover>.7;open[i]||=a.cover<.3;});
    }
    assert.ok(hidden.every(Boolean)&&open.every(Boolean));
  }
});
test('A two-point counter can finish the course at match point and earns credit once',()=>{
  const m=new Match(trails[0]);m.tags=m.trail.goal-1;m.answer(m.question.answer);m.throwBall();m.land(true,true);m.land(true,true);
  assert.equal(m.tags,m.trail.goal);assert.equal(m.counters,1);assert.equal(m.hits,1);assert.equal(m.phase,'done');assert.equal(resultMedal(m),'Gold');
});
test('Medals require a win and gold requires both accuracy and a counter',()=>{
  const m=new Match(trails[1]);assert.equal(resultMedal(m),null);m.tags=m.trail.goal;m.hits=3;m.shots=4;
  assert.equal(resultMedal(m),'Silver');m.counters=1;assert.equal(resultMedal(m),'Gold');m.shots=8;assert.equal(resultMedal(m),'Bronze');
});

test('Ducking on the first windup cue covers the full incoming flight at every grade',()=>{
  for(const {grade} of trails)assert.ok(duckHold(grade)>windupTime(grade)+returnFlight+.075);
});
