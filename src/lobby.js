import {trails} from "./match.js";
import {route, modes, paces, players, gear, newProfile, dayKey, dailyMode} from './league.js';
import {gradeName} from './questions.js';
const $ = id => document.getElementById(id);

export function leagueLobby({modal, closeDialog, write, medals, best, start, badges}) {
  let slot = 0, mode = 'classic';
  const roster = players.map(()=>newProfile());
  Object.assign(roster[0], {medals,best});
  try {
    const last = localStorage.getItem('frostpeak.grade');
    if (last !== null && /^[0-6]$/.test(last)) roster[0].grade = Number(last);
    const saved = JSON.parse(localStorage.getItem('frostpeak.league'));
    if (saved) {
      slot = players[saved.slot] ? saved.slot : 0;
      roster.forEach((p,i)=>Object.assign(p,saved.roster[i]));
    }
  } catch {}
  const current = () => roster[slot];
  const save = () => write('league',JSON.stringify({slot,roster}));

  function render() {
    const p = current();
    $('cup').textContent='Alpine Cup  ·  Stop '+(p.stage+1)+' / 7';
    $('player').textContent = players[slot] + '  /  ' + p.xp + ' XP  ·  Locker';
    $('progress').style.width = Math.min(100,100*p.xp/gear.at(-1)[2])+'%';
    $('mission').textContent = 'Daily  /  ' + modes[dailyMode()][0] + (p.daily === dayKey() ? '  ✓' : '  +25 XP');
    $('mode-name').textContent = modes[mode][0];
    $('format').title = 'Match and pace · '+paces[p.pace];
    $('play-label').textContent = 'Play ' + gradeName(p.grade).toLowerCase();
    for (const [i,b] of [...$('grades').children].entries()) b.setAttribute('aria-pressed',String(p.grade===i));
    badges(p,mode);
    save();
  }
  for(let grade=0;grade<7;grade++) {
    const b = document.createElement('button');
    b.textContent=grade||'K'; b.setAttribute('aria-label',gradeName(grade));
    b.onclick=()=>{current().grade=grade;render()};
    $('grades').append(b);
  }
  function choose() {
    modal('Choose your match',
      '<label class="pace">Game pace <select id="pace">'+Object.entries(paces).map(([k,v]) =>
        '<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
      '<p class="fine">Change opponent speed and aiming help. Your math grade stays the same.</p>'+
      '<div class="formats">'+Object.entries(modes).map(([id,[name,desc]]) =>
        '<button data-mode="'+id+'" aria-pressed="'+(id===mode)+'"><strong>'+name+'</strong>'+desc+'</button>').join('')+'</div>',
      'flag',[['Done','action',closeDialog]]);
    $('pace').value=current().pace;
    $('pace').onchange=()=>{current().pace=$('pace').value;render()};
    document.querySelectorAll('.formats button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;render();closeDialog()});
    $('dialog').scrollTop=0;
  }
  function locker() {
    const p=current();
    modal('Mountain locker',
      '<div class="pick">'+players.map((n,i)=>'<button aria-pressed="'+(i===slot)+'">'+n+'</button>').join('')+'</div>'+
      '<p id="stats"></p><div class="pick kits">'+gear.map(([name,color,level],i)=>
        '<button style="--swatch:'+color+'" aria-pressed="'+(p.kit===i)+'" '+(p.xp<level?'disabled':'')+'>'+name+(p.xp<level?' · '+level+' XP':'')+'</button>').join('')+
      '</div><p class="fine" id="badges"></p><details><summary>Math record</summary><div id="skills"></div></details>'+
      '<p class="fine">Saved on this device. Earn XP from tags, counters and wins. Earn Math ace with five first-try answers and 80% accuracy in one topic.</p>',
      'trophy',[['Done','action',closeDialog]]);
    $('stats').textContent=p.xp+' XP · '+p.wins+' wins · '+p.cups+' cups · Jacket color';
    const avatar=document.createElement('div');
    avatar.className='portrait';
    avatar.style.setProperty('--kit',gear[p.kit][1]);
    avatar.innerHTML='<svg width="96" height="90" viewBox="0 0 96 90" aria-hidden="true"><path fill="var(--kit)" d="M4 90Q6 67 33 65L62 65Q90 68 92 90Z"/><rect fill="#152c41" x="17" y="5" width="62" height="74" rx="30"/><path fill="var(--kit)" d="M14 36C15 -9 79 -9 82 36L48 30Z"/><path fill="#fff" d="M37 19L44 9L49 15L53 11L59 19Z"/><path fill="#182537" stroke="white" stroke-width="4" d="M14 36Q48 24 82 36L78 51Q69 61 47 49Q26 61 17 50Z"/><path fill="'+['#ff9941','#68eaff','#bf92fd'][p.goggles]+'" d="M18 38Q48 27 78 38L75 49Q68 55 47 45Q28 55 20 49Z"/><path fill="#fff" opacity=".65" d="M28 36L35 35L27 48H22Z"/><path stroke="#7898a2" fill="none" d="M37 60Q48 66 59 60M38 65Q48 71 58 65"/></svg>';
    $('stats').before(avatar);
    const lenses=document.createElement('div');
    lenses.className='pick lenses';
    ['Amber','Ice','Violet'].forEach((label,i)=>{
      const b=document.createElement('button');
      b.textContent=label;
      b.setAttribute('aria-pressed',String(i===p.goggles));
      b.onclick=()=>{p.goggles=i;render();locker()};
      lenses.append(b);
    });
    const legend=document.createElement('p');
    legend.textContent='Goggles and aim color';
    $('badges').before(legend,lenses);
    $('badges').textContent=p.badges.join('  •  ') || 'Win a match to earn your first summit badge.';
    $('skills').textContent='First tries by grade and topic';
    for(const [topic,s] of Object.entries(p.skills).reverse()){
      const row=document.createElement('p');row.textContent=topic+' — '+s.correct+'/'+s.total;
      $('skills').append(row);
    }
    document.querySelectorAll('.pick:not(.kits,.lenses) button').forEach((b,i)=>b.onclick=()=>{slot=i;render();locker()});
    document.querySelectorAll('.kits button').forEach((b,i)=>b.onclick=()=>{p.kit=i;render();locker()});
  }
  function tour() {
    const p=current(), i=p.stage, mode=route[i];
    const map='<div class="mountain"><svg viewBox="0 0 320 142" aria-hidden="true"><path d="M25 116 L67 89 L116 103 L155 65 L202 79 L244 40 L293 22" fill="none" stroke="white" stroke-dasharray="4 5" stroke-width="3"/>'+
      [[25,116],[67,89],[116,103],[155,65],[202,79],[244,40],[293,22]].map(([x,y],j)=>
        '<circle cx="'+x+'" cy="'+y+'" r="13" fill="'+(j===i?'#ff9442':j<i?'#85efce':'white')+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle">'+(j<i?'✓':j+1)+'</text>').join('')+'</svg></div>';
    modal('Alpine Cup',map+'<p><b>'+trails[i].name+' · '+modes[mode][0]+'</b><br>'+modes[mode][1]+'</p>'+
      '<p class="fine">Win all seven stops for a cup and 50 XP. Your math stays at '+gradeName(p.grade)+'. You can retry any unfinished stop.</p>',
      'trophy',[['Play stop '+(i+1),'action',()=>start(p.grade,i)]]);
  }
  $('tour').onclick=tour;
  $('format').onclick=choose;
  $('locker').onclick=locker;
  $('daily').onclick=()=>{
    const daily=dailyMode();
    modal(modes[daily][0],'<p>'+modes[daily][1]+'</p><p>'+(current().daily===dayKey()?'Daily bonus collected.':'Win today for 25 extra XP.')+'</p>',
      'target',[['Play '+gradeName(current().grade).toLowerCase(),'action',()=>{mode=daily;render();start(current().grade)}]]);
  };
  $('quick-play').onclick=()=>start(current().grade);
  for(const b of document.querySelectorAll('.trail')) b.onclick=()=>start(Number(b.dataset.grade));
  render();
  return {current,save,render,get mode(){return mode}};
}
