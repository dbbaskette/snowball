import { trails, Match, resultMedal } from './math.js';

const $ = id => document.getElementById(id);
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const dialog=$('dialog');
let match,arena,loading=false,paused=false,lastLauncher,noticeLife=0,duckLabel='',audio;
let sound=true,wins={},medals={};
try{sound=localStorage.getItem('frostpeak.sound')!=='off';wins=JSON.parse(localStorage.getItem('frostpeak.wins')||'{}')||{};medals=JSON.parse(localStorage.getItem('frostpeak.medals')||'{}')||{};}catch{}
function write(key,value){try{localStorage.setItem('frostpeak.'+key,value);}catch{}}
function chirp(type){
  if(!sound)return;
  try {
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    if(!audio)audio=new Audio();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    if(['throw','tag','miss','duck'].includes(type)){
      const length=type==='throw'?.21:.13,rate=audio.sampleRate;
      const buffer=audio.createBuffer(1,Math.ceil(rate*length),rate),samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2);
      const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),level=audio.createGain();
      filter.type='bandpass';filter.frequency.setValueAtTime(type==='throw'?2600:950,audio.currentTime);
      filter.frequency.exponentialRampToValueAtTime(290,audio.currentTime+length);
      level.gain.value=type==='throw'?.24:.36;noise.buffer=buffer;noise.connect(filter).connect(level).connect(audio.destination);noise.start();
      if(type!=='tag')return;
    }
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
    if(wins[grade]){
      const stamp=button.querySelector('.won')||document.createElement('span');stamp.className='won';stamp.title=medals[grade]?medals[grade]+' medal':'Course cleared';stamp.setAttribute('aria-label',stamp.title);stamp.innerHTML=icon('trophy')+(medals[grade]||'');button.querySelector('.postcard').append(stamp);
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
function guide(){
  modal('Match guide','<ol class="instructions"><li>'+icon('snow')+'<div><b>Earn your supply</b>Each correct answer packs three throws. Reach the course score before your third tag. The match pauses while you solve.</div></li><li>'+icon('target')+'<div><b>Pick your throw</b>Click or tap a player, or press 1–3. Quick throws reach runners fast. Switch to a lob with Q or the throw button to clear a snowbank. Aim slightly into the wind.</div></li><li>'+icon('flag')+'<div><b>Read the windup</b>Tag the winding-up player before release for two points. Otherwise use Duck (Space), or sidestep with A/D, the arrow keys, or the onscreen arrows.</div></li></ol>','book',[[match?'Resume match':'Got it','action',closeDialog]]);
}
$('guide-open').onclick=guide;
function notice(message='',seconds=2,warn=false){
  $('notice').textContent=message;$('notice').classList.toggle('warn',warn);noticeLife=seconds;
}
function score(){
  $('you').textContent=match.tags;$('crew').textContent=match.taken;
  $('ammo').textContent=match.ammo+' snowball'+(match.ammo===1?'':'s');
}
function quiz(){
  notice();$('brief').textContent=match.solved?'Solve for three more throws.':'Earn 3 throws. Score '+match.trail.goal+' before your third tag.';$('quiz-round').textContent='SIDELINE  /  SUPPLY '+String(match.solved+1).padStart(2,'0');
  $('wind').hidden=true;
  $('controls').hidden=$('markers').hidden=true;$('quiz').hidden=false;
  $('hint').textContent='';$('question').textContent=match.question.prompt;$('question').classList.toggle('word-problem',match.question.prompt.length>30);$('choices').replaceChildren();
  for(const answer of match.question.options){
    const b=document.createElement('button');b.className='answer';b.textContent=answer;
    b.onclick=()=>{
      if(paused||match.phase!=='math')return;
      if(!match.answer(answer)){
        b.disabled=true;$('hint').textContent='Try again. '+match.question.hint;chirp('wrong');return;
      }
      chirp('pack');score();$('quiz').hidden=true;$('markers').hidden=$('controls').hidden=false;
      $('wind').hidden=false;arena.resupply();duckLabel='';duckState(arena.duckTime>0,arena.cooldown);
      if(arena.warning>0||arena.inbound)notice('Incoming! Duck or sidestep.',2,true);
      else notice(match.solved===1?'Quick for runners. Lob over cover.':'Resupplied · 3 throws',2.4);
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
function fieldState(a){
  const label=a.style==='quick'?'Quick throw':'High lob';
  if($('style-name').textContent!==label){$('style-name').textContent=label;$('throw-style').setAttribute('aria-pressed',String(a.style==='lob'));}
  $('step-left').disabled=a.lane===-1;$('step-right').disabled=a.lane===1;
  const wind=Math.abs(a.wind)<.17?'Light wind':Math.abs(a.wind)<.5?'Crosswind':'Strong wind';
  if($('wind-text').textContent!==wind)$('wind-text').textContent=wind;
  const arrow=a.wind>=0?'→':'←';if($('wind-arrow').textContent!==arrow)$('wind-arrow').textContent=arrow;
}
function changeStyle(){
  if(!isActive())return;arena.switchStyle();chirp('click');
  if(!arena.warning&&!arena.inbound)notice(arena.style==='lob'?'High lob · clears snowbanks':'Quick throw · shorter flight',1.6);
}
function step(dir){if(isActive()&&arena.step(dir))chirp('duck');}
$('throw-style').onclick=changeStyle;$('step-left').onclick=()=>step(-1);$('step-right').onclick=()=>step(1);
function finish(){
  paused=true;arena.paused=true;
  $('controls').hidden=$('markers').hidden=$('quiz').hidden=$('wind').hidden=true;notice();
  const medal=resultMedal(match),rank=['Bronze','Silver','Gold'];
  if(medal){
    const grade=match.trail.grade;wins[grade]=true;write('wins',JSON.stringify(wins));
    if(rank.indexOf(medal)>rank.indexOf(medals[grade]))medals[grade]=medal;
    write('medals',JSON.stringify(medals));badges();chirp('win');
  }
  const accuracy=match.shots?Math.round(100*match.hits/match.shots):0;
  const extra=medal==='Gold'?'You won with at least 75% accuracy and a windup counter.':'Win with 75% accuracy and a windup counter to earn gold.';
  modal(medal?medal+' medal':'Match complete','<p>'+match.trail.name+' · '+match.tags+' of '+match.trail.goal+' points · '+match.taken+' of 3 tags taken</p><div class="result-stats"><span><b>'+accuracy+'%</b>Accuracy</span><span><b>'+match.bestStreak+'</b>Best streak</span><span><b>'+match.counters+'</b>Counters</span><span><b>'+match.dodges+'</b>Dodges</span></div><p>'+extra+'</p>',
    medal?'trophy':'flag',[['Rematch','action',()=>start(match.trail.grade)],['Choose arena','secondary',lobby]],false);
}
function landed(result){
  const hit=result==='tag'||result==='counter';match.land(hit,result==='counter');score();chirp(hit?'tag':'miss');
  const text=result==='counter'?'Counter! +2 points':hit?(match.streak>1?match.streak+' tags in a row':'Tag! +1 point'):result==='cover'?'Blocked. Lob over the snowbank.':'Miss. Lead the runner a little.';
  if(match.phase==='done'){finish();return;}
  if(match.phase==='math'){quiz();$('quiz-round').textContent=text;return;}
  if(!arena.inbound&&arena.warning<=0)notice(text,1.65);
}
function incoming(covered){
  if(covered){match.dodges++;notice('Clean dodge!',1.4);chirp('tag');}
  else{match.incoming();score();notice('Tagged · '+match.taken+' of 3',1.55);chirp('miss');if(match.phase==='done')finish();}
}
function tick(dt){if(noticeLife>0){noticeLife-=dt;if(noticeLife<=0)notice();}}
async function start(grade){
  if(loading)return;
  loading=true;
  const launcher=document.activeElement;if(launcher?.closest('#lobby'))lastLauncher=launcher;
  try {
    const trigger=document.activeElement;trigger?.setAttribute('aria-busy','true');
    const [{Arena},{loadArt}]=await Promise.all([import('./arena.js'),import('./mountain.js')]);
    const art=await loadArt(grade);
    trigger?.removeAttribute('aria-busy');
    if(dialog.open)dialog.close();
    paused=false;arena?.dispose();arena=null;
    match=new Match(trails.find(t=>t.grade===grade));
    $('lobby').hidden=true;$('game').hidden=false;document.body.classList.add('in-game');
    $('game-grade').textContent='GRADE '+grade;$('game-name').textContent=match.trail.name;
    $('goal').textContent='of '+match.trail.goal;score();
    arena=new Arena($('scene'),$('markers'),match.trail,{
      active:isActive,hasAmmo:()=>match.ammo>0,canShoot:()=>isActive()&&match.phase==='field',aim,landed,incoming,duckState,tick,fieldState,
      warn:name=>{notice(name+' winding up · counter or dodge!',2,true);chirp('warn');}
    },art);
    chirp('click');quiz();
  } catch(error){
    console.error(error);lobby();
    modal('The trail could not open','<p>Reload the page and try opening the arena again.</p>','map',[['Back to arenas','action',closeDialog]]);
  } finally {loading=false;document.querySelector('[aria-busy="true"]')?.removeAttribute('aria-busy');}
}
function lobby(){
  if(dialog.open)dialog.close();arena?.dispose();arena=null;match=null;paused=false;
  $('game').hidden=true;$('lobby').hidden=false;document.body.classList.remove('in-game');
  (lastLauncher||$('quick-play')).focus({preventScroll:true});
}
function pause(){
  if(!match||match.phase==='done'||paused)return;
  paused=true;arena.paused=true;
  modal('Time out','<p>Your match at '+match.trail.name+' is paused.</p>','pause',[['Resume game','action',closeDialog],['Match guide','secondary',guide],['Leave arena','secondary',lobby]]);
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
  else if(e.code==='KeyQ'){e.preventDefault();changeStyle();}
  else if(['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(e.code)){e.preventDefault();step(['ArrowLeft','KeyA'].includes(e.code)?-1:1);}
  else if(e.code==='Space'){e.preventDefault();duck();}
});
