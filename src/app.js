import { trails, Match } from './math.js';

const $ = id => document.getElementById(id);
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const dialog=$('dialog');
let match,arena,loading=false,paused=false,lastLauncher,noticeLife=0,duckLabel='',audio;
let sound=true,wins={};
try{sound=localStorage.getItem('frostpeak.sound')!=='off';wins=JSON.parse(localStorage.getItem('frostpeak.wins')||'{}')||{};}catch{}
function write(key,value){try{localStorage.setItem('frostpeak.'+key,value);}catch{}}
function chirp(type){
  if(!sound)return;
  try {
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    if(!audio)audio=new Audio();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    const notes={pack:[440,554,660],throw:[330,160],tag:[580,800],miss:[180],wrong:[245,206],win:[440,554,660,880],warn:[290,290],duck:[210],click:[510]};
    (notes[type]||notes.click).forEach((pitch,i)=>{
      const t=audio.currentTime+i*.075,osc=audio.createOscillator(),gain=audio.createGain();
      osc.type=type==='throw'?'triangle':'sine';osc.frequency.setValueAtTime(pitch,t);osc.frequency.exponentialRampToValueAtTime(pitch*.85,t+.12);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.065,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.14);
      osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.15);
    });
  }catch{}
}
function soundUI(){
  const id=sound?'volume':'muted',label='Sound '+(sound?'on':'off');
  $('sound').innerHTML=icon(id)+'<span>'+label+'</span>';$('sound').setAttribute('aria-label',label);$('sound').setAttribute('aria-pressed',String(sound));
  $('game-sound').innerHTML=icon(id);$('game-sound').setAttribute('aria-label',sound?'Mute sound':'Enable sound');
}
function toggleSound(){sound=!sound;write('sound',sound?'on':'off');soundUI();if(sound)chirp('click');}
$('sound').onclick=$('game-sound').onclick=toggleSound;soundUI();

function badges(){
  for(const button of document.querySelectorAll('.trail')){
    const grade=button.dataset.grade;
    if(wins[grade]&&!button.querySelector('.won')){
      const stamp=document.createElement('span');stamp.className='won';stamp.setAttribute('aria-label','Arena won');stamp.title='Arena won';stamp.innerHTML=icon('trophy');button.querySelector('.postcard').append(stamp);
    }
  }
}
badges();

function modal(title,body,graphic,actions,canClose=true){
  const box=$('dialog-body');
  box.innerHTML=(canClose?'<button class="circle close" aria-label="Close">'+icon('close')+'</button>':'')+
    '<div class="dialog-icon">'+icon(graphic)+'</div><h2 id="dialog-title">'+title+'</h2>'+body+'<div class="dialog-actions"></div>';
  dialog.setAttribute('aria-labelledby','dialog-title');
  for(const [label,style,fn] of actions){
    const b=document.createElement('button');b.className=style;b.textContent=label;b.onclick=fn;box.querySelector('.dialog-actions').append(b);
  }
  if(canClose)box.querySelector('.close').onclick=closeDialog;
  if(!dialog.open)dialog.showModal();
  box.querySelector('.dialog-actions button')?.focus({preventScroll:true});
}
function closeDialog(){if(match?.phase==='done'){lobby();return;}dialog.close();paused=false;if(arena)arena.paused=false;}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
$('guide-open').onclick=()=>modal('How to play',
  '<ol class="instructions"><li>'+icon('snow')+'<div><b>Pack your snowballs</b>Pick the answer to a math puzzle to earn three snowballs. The crew waits while you think.</div></li><li>'+icon('target')+'<div><b>Tag the woodland crew</b>Tap or click a critter to throw. On a keyboard, use 1, 2, or 3 to aim at its marker.</div></li><li>'+icon('duck')+'<div><b>Duck behind your fort</b>When a throw is incoming, tap Duck or press Space. Reach the tag goal before the crew!</div></li></ol>',
  'book',[['Got it','action',closeDialog]]);
function notice(message='',seconds=2,warn=false){
  $('notice').textContent=message;$('notice').classList.toggle('warn',warn);noticeLife=seconds;
}
function score(){
  $('you').textContent=match.tags;$('crew').textContent=match.taken;
  $('ammo').textContent=match.ammo+' snowball'+(match.ammo===1?'':'s');
}
function quiz(){
  arena?.resetAttack();notice();
  $('controls').hidden=$('markers').hidden=true;$('quiz').hidden=false;
  $('hint').textContent='';$('question').textContent=match.question.prompt;$('choices').replaceChildren();
  for(const answer of match.question.options){
    const b=document.createElement('button');b.className='answer';b.textContent=answer;
    b.onclick=()=>{
      if(paused||match.phase!=='math')return;
      if(!match.answer(answer)){
        b.disabled=true;$('hint').textContent='Try again. '+match.question.hint;chirp('wrong');return;
      }
      chirp('pack');score();$('quiz').hidden=true;$('markers').hidden=$('controls').hidden=false;
      arena.resetAttack();duckLabel='';duckState(false,0);
      notice('Three snowballs! Pick a critter to tag.',3);
      arena.badges[0].focus({preventScroll:true});
    };
    $('choices').append(b);
  }
  $('question').focus({preventScroll:true});
}
function duckState(duck,cooldown){
  const label=duck?'Taking cover':cooldown>0?'Getting up':'Duck';
  if(duckLabel!==label){$('duck').innerHTML=icon('duck')+label;$('duck').disabled=cooldown>0;duckLabel=label;}
}
function isActive(){return !!match&&!paused&&['field','flight'].includes(match.phase);}
function aim(target,point){
  if(!isActive()||arena.duckTime>0||!match.throwBall())return;
  chirp('throw');arena.shoot(target,point);score();
}
function duck(){
  if(!isActive()||!arena.duck())return;
  chirp('duck');duckState(true,arena.cooldown);
}
$('duck').onclick=duck;
function finish(){
  paused=true;arena.paused=true;
  $('controls').hidden=$('markers').hidden=$('quiz').hidden=true;notice();
  const won=match.tags===match.trail.goal;
  if(won){wins[match.trail.grade]=true;write('wins',JSON.stringify(wins));badges();chirp('win');}
  const message=won?'You won the '+match.trail.name+' snowball match!':'The crew won this round at '+match.trail.name+'. Your next puzzle packs a fresh start.';
  modal(won?'Trail victory!':'Good match!', '<p>'+message+'</p><div class="result-stats"><span><b>'+match.tags+'–'+match.taken+'</b>Final score</span><span><b>'+match.solved+'</b>Puzzles solved</span><span><b>'+match.shots+'</b>Throws</span></div>',
    won?'trophy':'snow',[['Play again','action',()=>start(match.trail.grade)],['Choose arena','secondary',lobby]],false);
}
function landed(hit){
  match.land(hit);score();chirp(hit?'tag':'miss');
  if(match.phase==='done'){finish();return;}
  if(match.phase==='math'){quiz();return;}
  if(!arena.inbound&&arena.warning<=0)notice(hit?'Snowball tag!':'Just missed. Try another throw.',1.25);
}
function incoming(covered){
  if(covered){notice('Nice dodge!',1.5);chirp('tag');}
  else{match.incoming();score();notice('The crew tagged you!',1.75);chirp('miss');if(match.phase==='done')finish();}
}
function tick(dt){if(noticeLife>0){noticeLife-=dt;if(noticeLife<=0)notice();}}
async function start(grade){
  if(loading)return;
  loading=true;
  const launcher=document.activeElement;if(launcher?.closest('#lobby'))lastLauncher=launcher;
  try {
    const {Arena}=await import('./arena.js');
    if(dialog.open)dialog.close();
    paused=false;arena?.dispose();arena=null;
    match=new Match(trails.find(t=>t.grade===grade));
    $('lobby').hidden=true;$('game').hidden=false;document.body.classList.add('in-game');
    $('game-grade').textContent='GRADE '+grade;$('game-name').textContent=match.trail.name;
    $('goal').textContent='First to '+match.trail.goal;score();
    arena=new Arena($('scene'),$('markers'),match.trail,{
      active:isActive,hasAmmo:()=>match.ammo>0,canShoot:()=>isActive()&&match.phase==='field',aim,landed,incoming,duckState,tick,
      warn:name=>{notice(name+' is throwing! Duck!',2,true);chirp('warn');}
    });
    chirp('click');quiz();
  } catch(error){
    console.error(error);lobby();
    modal('The trail could not open','<p>Reload the page and try opening the arena again.</p>','map',[['Back to arenas','action',closeDialog]]);
  } finally {loading=false;}
}
function lobby(){
  if(dialog.open)dialog.close();arena?.dispose();arena=null;match=null;paused=false;
  $('game').hidden=true;$('lobby').hidden=false;document.body.classList.remove('in-game');
  (lastLauncher||$('quick-play')).focus({preventScroll:true});
}
function pause(){
  if(!match||match.phase==='done'||paused)return;
  paused=true;arena.paused=true;
  modal('Snow break','<p>Your match at '+match.trail.name+' is paused.</p>','pause',[['Resume game','action',closeDialog],['Leave arena','secondary',lobby]]);
}
$('pause').onclick=pause;
$('quick-play').onclick=()=>start(4);
for(const b of document.querySelectorAll('.trail'))b.onclick=()=>start(Number(b.dataset.grade));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&match&&!dialog.open)pause();});
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!match||dialog.open)return;
  if(e.key==='Escape'){e.preventDefault();pause();return;}
  if(!isActive())return;
  if(['1','2','3'].includes(e.key)){e.preventDefault();aim(Number(e.key)-1);}
  else if(e.code==='Space'){e.preventDefault();duck();}
});
