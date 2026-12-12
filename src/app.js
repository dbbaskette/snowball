import { leagueLobby } from './lobby.js';
import { route, course, creditSkill, gear, modes, record as recordResult } from './league.js';
import { trails, Match, resultMedal, MAX_AMMO, snowballsFor, points } from './match.js';
import { windSpeed } from './course.js';
import { gradeName, spoken, answerLabel } from './questions.js';
// Loaded up front so a page reload always refreshes every module together. Loading these on demand let a
// browser pair a fresh page with a stale cached arena after a new release.
import { Arena } from './arena.js';
import { loadArt } from './world.js';

const $ = id => document.getElementById(id);
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const dialog = $('dialog');
const coarse = matchMedia('(pointer: coarse)').matches;
let match, arena, loading = false, paused = false, lastLauncher, noticeLife = 0, audio, ambience, emptyTimer = 0, finishing = 0;
let sound = true, music = true, tune = null, medals = {}, best = {};
try {
  sound = localStorage.getItem('frostpeak.sound') !== 'off';
  music = localStorage.getItem('frostpeak.music') !== 'off';
  medals = JSON.parse(localStorage.getItem('frostpeak.medals') || '{}') || {};
  best = JSON.parse(localStorage.getItem('frostpeak.best') || '{}') || {};
} catch {}
function write(key, value) { try { localStorage.setItem('frostpeak.' + key, value); } catch {} }

// ------------------------------------------------------------------ sound
function ctx() {
  const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return null;
  if (!audio) audio = new Audio();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio;
}
function noise(a, length, { freq = 1000, to = 300, q = 1, gain = .3, type = 'bandpass', delay = 0 } = {}) {
  const rate = a.sampleRate, buffer = a.createBuffer(1, Math.ceil(rate * length), rate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
  const src = a.createBufferSource(), filter = a.createBiquadFilter(), level = a.createGain(), t = a.currentTime + delay;
  filter.type = type; filter.Q.value = q; filter.frequency.setValueAtTime(freq, t); filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + length);
  level.gain.value = gain; src.buffer = buffer; src.connect(filter).connect(level).connect(a.destination); src.start(t);
}
function tone(a, pitches, { type = 'sine', gain = .06, step = .075, length = .15, bend = .85 } = {}) {
  pitches.forEach((pitch, i) => {
    const t = a.currentTime + i * step, osc = a.createOscillator(), g = a.createGain();
    osc.type = type; osc.frequency.setValueAtTime(pitch, t); osc.frequency.exponentialRampToValueAtTime(pitch * bend, t + length * .8);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    osc.connect(g).connect(a.destination); osc.start(t); osc.stop(t + length + .02);
  });
}
function chirp(type, amount = 0) {
  if (!sound) return;
  try {
    const a = ctx(); if (!a) return;
    switch (type) {
      case 'throw': noise(a, .16 + amount * .12, { freq: 2400 - amount * 900, to: 380, gain: .22 }); break;
      case 'tag': noise(a, .12, { freq: 900, to: 220, gain: .42, q: .7 }); tone(a, [620, 830], { gain: .05 }); break;
      case 'thud': noise(a, .14, { freq: 520, to: 130, gain: .38, q: .6 }); break;
      case 'crunch': noise(a, .26, { freq: 1300, to: 160, gain: .45, q: .5 }); noise(a, .18, { freq: 360, to: 90, gain: .32, delay: .03 }); break;
      case 'hit': noise(a, .22, { freq: 700, to: 120, gain: .55, q: .5 }); tone(a, [210, 150], { type: 'triangle', gain: .06 }); break;
      case 'blocked': noise(a, .2, { freq: 600, to: 120, gain: .5, q: .5 }); break;
      case 'dodge': noise(a, .3, { freq: 3000, to: 900, gain: .12, type: 'highpass' }); break;
      case 'pack': tone(a, [440, 554, 660], { gain: .06 }); noise(a, .12, { freq: 1500, to: 600, gain: .18 }); break;
      case 'ice': tone(a, [880, 1175, 1568], { type: 'triangle', gain: .045, step: .06 }); break;
      case 'wrong': tone(a, [245, 206], { gain: .06 }); break;
      case 'warn': tone(a, [520, 520], { type: 'square', gain: .025, step: .11, length: .08, bend: 1 }); break;
      case 'out': tone(a, [523, 659, 784, 1046], { type: 'triangle', gain: .05, step: .07 }); break;
      case 'win': tone(a, [440, 554, 660, 880, 1108], { type: 'triangle', gain: .06, step: .09, length: .25 }); break;
      case 'lose': tone(a, [392, 330, 262], { type: 'triangle', gain: .06, step: .14, length: .3 }); break;
      case 'tier': tone(a, [660, 880], { type: 'triangle', gain: .05 }); break;
      case 'challenge': tone(a, [392, 523, 659, 784], { type: 'triangle', gain: .05, step: .08, length: .22 }); break;
      case 'roar': tone(a, [92, 74, 61], { type: 'sawtooth', gain: .11, step: .22, length: .7, bend: .6 }); tone(a, [139, 110], { type: 'square', gain: .035, step: .3, length: .8, bend: .55 }); noise(a, 1.1, { freq: 420, to: 90, gain: .5, q: .4 }); break;
      case 'pat': noise(a, .07, { freq: 620, to: 260, gain: .16, q: .7 }); break;
      case 'stomp': noise(a, .2, { freq: 190, to: 50, gain: .6, q: .5 }); break;
      case 'smash': noise(a, .5, { freq: 1500, to: 110, gain: .7, q: .4 }); noise(a, .35, { freq: 260, to: 60, gain: .6, delay: .04 }); tone(a, [110, 70], { type: 'triangle', gain: .09, length: .3 }); break;
      default: tone(a, [510], { gain: .04 });
    }
  } catch {}
}
// A soft wind bed that swells with the crosswind.
function startAmbience() {
  if (!sound || ambience) return;
  try {
    const a = ctx(); if (!a) return;
    const rate = a.sampleRate, buffer = a.createBuffer(1, rate * 4, rate), data = buffer.getChannelData(0);
    let last = 0; for (let i = 0; i < data.length; i++) { last = last * .985 + (Math.random() * 2 - 1) * .015; data[i] = last * 6; }
    const src = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain();
    src.buffer = buffer; src.loop = true; filter.type = 'lowpass'; filter.frequency.value = 600; gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(a.destination); src.start();
    ambience = { src, filter, gain };
  } catch {}
}
function stopAmbience() { try { ambience?.src.stop(); } catch {} ambience = null; }
// The theme song, "December Fortress". Browsers only allow music after a tap or key press, so it starts on
// the first one. It plays full in the lobby and drops back on the court, and further while you solve.
function musicLevel() { return !sound || !music ? 0 : $('game').hidden ? .55 : paused ? .14 : !quizEl.hidden ? (speaking ? .06 : .2) : .34; }
function startMusic() {
  if (!sound || !music) return;
  if (!tune) {
    tune = new Audio('assets/december-fortress.mp3'); tune.loop = true; tune.preload = 'auto'; tune.volume = 0;
    setInterval(() => {
      const want = musicLevel(), next = tune.volume + (want - tune.volume) * .18;
      tune.volume = Math.max(0, Math.min(1, Math.abs(want - next) < .004 ? want : next));
      if (!want && tune.volume === 0 && !tune.paused) tune.pause();
    }, 80);
  }
  if (tune.paused) tune.play().catch(() => {});
}
addEventListener('pointerdown', startMusic); addEventListener('keydown', startMusic);
document.addEventListener('visibilitychange', () => { if (document.hidden) tune?.pause(); else startMusic(); });
function soundUI() {
  const id = sound ? 'volume' : 'muted', label = 'Sound ' + (sound ? 'on' : 'off');
  $('sound').innerHTML = icon(id) + '<span>' + label + '</span>'; $('sound').setAttribute('aria-label', label); $('sound').setAttribute('aria-pressed', String(sound));
  $('game-sound').innerHTML = icon(id); $('game-sound').setAttribute('aria-label', sound ? 'Mute sound' : 'Enable sound');
  const on = sound && music, tag = 'Music ' + (on ? 'on' : 'off');
  $('music').innerHTML = icon('music') + '<span>' + tag + '</span>'; $('music').setAttribute('aria-label', tag); $('music').setAttribute('aria-pressed', String(on));
  $('music').classList.toggle('off', !on);
}
function toggleSound() {
  sound = !sound; write('sound', sound ? 'on' : 'off'); soundUI();
  if (sound) { chirp('click'); if (arena) startAmbience(); startMusic(); } else stopAmbience();
}
function toggleMusic() {
  // Turning music on while everything is muted turns sound back on too.
  if (!sound) { music = true; write('music', 'on'); return toggleSound(); }
  music = !music; write('music', music ? 'on' : 'off'); soundUI(); chirp('click');
  if (music) startMusic();
}
$('sound').onclick = $('game-sound').onclick = toggleSound; $('music').onclick = toggleMusic; soundUI();

// ------------------------------------------------------------------ reading aloud
// Kindergarten and grade 1 hear every problem and hint. Up to grade 3 the Read it button says it again.
const canSpeak = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
let speaking = false;
function say(text, asked = false) {
  if (!canSpeak || !text || (!sound && !asked)) return;
  try {
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(spoken(text));
    words.lang = 'en-US'; words.rate = .88; words.pitch = 1.05;
    words.onstart = () => { speaking = true; }; words.onend = words.onerror = () => { speaking = false; };
    speechSynthesis.speak(words);
  } catch {}
}
function hush() { speaking = false; try { if (canSpeak) speechSynthesis.cancel(); } catch {} }
$('read-aloud').onclick = () => { if (match?.question) say([match.question.prompt, $('hint').textContent].filter(Boolean).join('. '), true); };

// ------------------------------------------------------------------ lobby
function recordKey(grade, pace, mode) {
  return pace === 'auto' && mode === 'classic' ? grade : [grade,pace,mode].join('/');
}
function badges(profile, selectedMode) {
  medals = profile.medals;
  best = profile.best;
  for (const button of document.querySelectorAll('.trail')) {
    const grade = recordKey(button.dataset.grade, profile.pace, selectedMode);
    button.querySelector('.won')?.remove();
    if (medals[grade] || best[grade]) {
      const stamp = document.createElement('span'); stamp.className = 'won';
      stamp.title = (medals[grade] ? medals[grade] + ' medal · ' : '') + 'Best ' + (best[grade] || 0).toLocaleString();
      stamp.setAttribute('aria-label', stamp.title);
      stamp.innerHTML = (medals[grade] ? icon('trophy') + medals[grade] + ' · ' : '') + (best[grade] || 0).toLocaleString();
      button.querySelector('.postcard').append(stamp);
    }
  }
}
const league = leagueLobby({ modal, closeDialog, write, medals, best, start, badges });

function modal(title, body, graphic, actions, canClose = true) {
  const box = $('dialog-body');
  box.innerHTML = (canClose ? '<button class="circle close" aria-label="Close">' + icon('close') + '</button>' : '') +
    '<div class="dialog-icon">' + icon(graphic) + '</div><h2 id="dialog-title">' + title + '</h2>' + body + '<div class="dialog-actions"></div>';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  for (const [label, style, fn] of actions) {
    const b = document.createElement('button'); b.className = style; b.textContent = label; b.onclick = fn; box.querySelector('.dialog-actions').append(b);
  }
  dialog.scrollTop = 0;
  if (canClose) box.querySelector('.close').onclick = closeDialog;
  if (!dialog.open) dialog.showModal();
  box.querySelector('.dialog-actions button')?.focus({ preventScroll: true });
}
function closeDialog() {
  if (match?.phase === 'done') { lobby(); return; }
  dialog.close(); paused = false; if (arena) { arena.paused = false; arena.prev = performance.now(); }
  if (match?.phase === 'math') focusAnswer();
}
dialog.addEventListener('cancel', e => { e.preventDefault(); closeDialog(); });
function guide() {
  modal('Match guide', '<ol class="instructions">' +
    '<li>' + icon('snow') + '<div><b>Pack snow with math</b>Solve to pack 3–5 snowballs and repair your wall. Two first-try answers in a row raise the difficulty tier, and harder tiers pack more snow. Five first tries unlock five quick throws. A tier-3 answer on the first try adds an ice ball.</div></li>' +
    '<li>' + icon('target') + '<div><b>Aim, then choose your arc</b>Aim with the mouse or your finger. A quick click or tap throws a flat fastball. Hold to lob. The diamond shows wind drift. Release on green for a perfect tag. Crosswind bends every throw, and lobs bend the most. Lead a rival who is running.</div></li>' +
    '<li>' + icon('flag') + '<div><b>Break walls, counter windups</b>Fastballs chip rival walls apart. Rivals patch them while they hide. Tag a rival during their windup to counter for bonus points and stop the throw. Knock out all three to win the round; they come back faster for rounds two and three.</div></li>' +
    '<li>' + icon('duck') + '<div><b>Stay in the match</b>Hold Duck (Space or S) to hide behind your wall, or switch lanes with A/D or the arrow buttons. Rivals who see you duck will pound your wall until it breaks.</div></li>' +
    '</ol><p class="keys"><kbd>R</kbd> pack snow · <kbd>E</kbd> arm ice ball · <kbd>1</kbd>–<kbd>3</kbd> snap aim · <kbd>F</kbd> hold to throw · <kbd>Esc</kbd> pause</p>',
    'book', [[match ? 'Resume match' : 'Got it', 'action', closeDialog]]);
}
$('guide-open').onclick = guide;

// ------------------------------------------------------------------ HUD
function notice(message = '', seconds = 2, tone = '') {
  $('notice').innerHTML = message; $('notice').dataset.tone = tone; noticeLife = seconds;
}
function hud() {
  if (!match) return;
  $('score').textContent = match.score.toLocaleString();
  $('pack').disabled = match.ammo >= MAX_AMMO || !!arena?.nextRound;
  $('pack').title = match.ammo >= MAX_AMMO ? 'Pack is full' : 'Pack snow (R)';
  const balls = $('ammo-balls');
  const want = match.ammo + '|' + match.ice + '|' + (arena?.iceArmed ? 1 : 0);
  if (balls.dataset.key !== want) {
    balls.dataset.key = want;
    balls.innerHTML = Array.from({ length: MAX_AMMO }, (_, i) => '<i class="' + (i < match.ammo ? 'on' : '') + (i === 0 && arena?.iceArmed && match.ice ? ' ice' : '') + '"></i>').join('');
    $('ammo-count').textContent = match.ammo;
    $('ice').hidden = !match.ice;
    $('ice-count').textContent = match.ice;
    $('ice').setAttribute('aria-pressed', String(!!arena?.iceArmed));
    $('controls').classList.toggle('empty', match.ammo === 0);
  }
  const lives = $('lives');
  if (lives.dataset.key !== String(match.lives)) {
    lives.dataset.key = match.lives;
    lives.innerHTML = '<small>Hits left</small>' + Array.from({ length: match.trail.lives }, (_, i) => '<i class="' + (i < match.lives ? 'on' : '') + '"></i>').join('');
    $('game').style.setProperty('--frost', String(1 - match.lives / match.trail.lives));
  }
  const left = match.trail.rivals - match.down;
  $('rivals-left').textContent = arena?.nextRound ? 'Round clear' :
    match.mode === 'boss' ? 'Yeti · ' + arena.squad.rivals[0].hp + ' HP' :
    match.mode === 'practice' ? left + ' targets left' :
    (match.mode === 'survival' ? 'Wave ' : 'Round ') + match.round + '/' + match.rounds + ' · ' + left + ' left';
  const combo = match.combo >= 3 ? (match.combo >= 5 ? '×2' : '×1.5') : '';
  $('combo').hidden = !combo; $('combo').textContent = combo ? combo + ' streak' : '';
}
function fieldHud(a) {
  const goal = $('objective');
  const objective = match.mode === 'escape' ? 'Avalanche  ·  ' + Math.ceil(match.clock) + ' s' :
    match.mode === 'fortress' ? 'Forts  ' + a.cover.map(f => Math.round(100 * f.integrity())+'%').join('  /  ') :
    match.burst ? 'Rapid fire  ×' + match.burst : a.blizzard ? 'Blizzard  ·  ' + Math.ceil(a.blizzard) + ' s' : '';
  if (goal.textContent !== objective) { goal.hidden = !objective; goal.textContent = objective; }
  const kmh = windSpeed(a.wind);
  $('storm').style.opacity = String(match.mode === 'escape' ? 1 - Math.min(1,match.clock / 28) : a.blizzard ? .55 : 0);
  if ($('wind-speed').textContent !== String(kmh)) $('wind-speed').textContent = kmh;
  $('wind').style.setProperty('--wind', a.wind.toFixed(3));
  $('wind').dataset.dir = a.wind >= 0 ? 'right' : 'left';
  const duck = a.duck > .5;
  if ($('duck').dataset.on !== String(duck)) { $('duck').dataset.on = String(duck); $('duck').classList.toggle('held', duck); }
  $('step-left').disabled = a.lane === -1; $('step-right').disabled = a.lane === 1;
}

// ------------------------------------------------------------------ the sideline (math)
const quizEl = $('quiz'), answerEl = $('answer');
answerEl.readOnly = coarse;
function focusAnswer() { if (!coarse) answerEl.focus({ preventScroll: true }); else $('question').focus({ preventScroll: true }); }
function openSideline(reason = '') {
  if (!match || match.phase !== 'field' || arena.nextRound || match.ammo >= MAX_AMMO) return;
  match.openSideline();
  arena?.setDuck(false);
  showQuiz(reason);
}
function showQuiz(reason = '') {
  const q = match.question;
  arena.setPacking(true);
  $('controls').inert = true;
  quizEl.scrollTop = 0;
  notice();
  $('game').classList.add('packing');
  quizEl.hidden = false;
  $('quiz-topic').title = q.standard;
  $('quiz-topic').textContent = q.topic;
  $('tier').innerHTML = [1, 2, 3].map(t => '<i class="' + (t <= q.tier ? 'on' : '') + '"></i>').join('') + '<span>Tier ' + q.tier + '</span>';
  $('tier').setAttribute('aria-label', 'Difficulty tier ' + q.tier + ' of 3');
  quizEl.classList.toggle('challenge', !!q.challenge);
  $('challenge-flag').hidden = !q.challenge;
  if (q.challenge) arena?.prepareYeti();
  if (q.challenge && match.attempts === 0 && !reason) chirp('challenge');
  $('quiz-reason').textContent = q.challenge
    ? (match.attempts === 0 ? 'A tougher one. Get it on the first try and the yeti smashes up to three rival walls and sends you their snow.' : 'The yeti dozed off, but the snowballs are still yours. It will give you another chance soon.')
    : reason || (match.solved ? 'Court paused. Solve to refill and repair.' : modes[match.mode][1]);
  $('question').textContent = q.prompt;
  $('quiz-art').textContent = q.art || ''; $('quiz-art').hidden = !q.art;
  quizEl.classList.toggle('young', !!match.trail.tap);
  $('read-aloud').hidden = !canSpeak || match.trail.grade > 3;
  $('question').classList.toggle('word-problem', q.prompt.length > 34);
  rewardPreview(q);
  $('model').hidden = true;
  $('hint').textContent = ''; $('steps').hidden = true; $('steps').innerHTML = '';
  $('next-problem').hidden = true;
  $('leave-sideline').hidden = match.ammo < 1;
  $('streak').textContent = match.mathStreak > 1 ? match.mathStreak + ' in a row' : '';
  // Choice questions, and whole-number answers in a tap arena, are answered with buttons.
  const options = q.format === 'choice' ? q.options : q.taps, choice = !!options;
  $('answer-form').hidden = choice; $('keypad').hidden = choice;
  $('choices').hidden = !choice; $('choices').replaceChildren();
  // Answers written in words need smaller type and wider buttons than numbers and signs.
  $('choices').classList.toggle('wordy', choice && options.some(o => o.length > 7));
  if (choice) {
    for (const option of options) {
      const b = document.createElement('button'); b.className = 'answer'; b.type = 'button'; b.textContent = q.taps && q.unit === '$' ? '$' + option : option;
      if (!/[\w<>=]/.test(option)) b.classList.add('glyph');
      b.onclick = () => submit(option, b); $('choices').append(b);
    }
  }
  answerEl.value = ''; $('unit').textContent = q.unit || ''; $('unit').hidden = !q.unit;
  $('unit').classList.toggle('before', q.unit === '$');   // a dollar sign goes in front of the answer
  quizEl.classList.remove('solved', 'reveal');
  focusAnswer();
  if (match.trail.reads) say(q.prompt);
}
// Small visual hints for fraction pairs and early addition or subtraction.
function showModel(q) {
  const model=$('model');
  model.replaceChildren();
  const pair=q.prompt.match(/^(\d+)\/(\d+)\s*([+−×÷-])\s*(\d+)\/(\d+)/);
  const sum=q.prompt.match(/^(\d+)\s*([+−-])\s*(\d+)\s*=/);
  function row(n,d) {
    const el=document.createElement('div');
    el.setAttribute('aria-label',n+' of '+d);
    for (let k=0;k<d;k++) {
      const unit=document.createElement('i');
      if (k<n) unit.className='filled';
      el.append(unit);
    }
    model.append(el);
  }
  if (pair && +pair[1]<=+pair[2] && +pair[4]<=+pair[5] && Math.max(+pair[2],+pair[5])<=16) {
    row(+pair[1],+pair[2]); row(+pair[4],+pair[5]);
  } else if (sum && +sum[1]<=10 && +sum[3]<=10) {
    row(+sum[1],10); row(+sum[3],10);
  }
  model.hidden=!model.childElementCount;
}
function rewardPreview(q) {
  const first = !match.attempts;
  const count = Math.min(MAX_AMMO-match.ammo, snowballsFor(q.tier) - (q.challenge ? 0 : match.attempts));
  const ice = first && match.ice < 3 && (q.tier === 3 || (match.mathStreak + 1) % 3 === 0);
  $('quiz-reward').innerHTML = '<span class="reward-pile">' + '<i></i>'.repeat(count) + '</span>+' + count + ' snow' +
    (ice ? ' · Ice ball' : '') + (q.challenge && first ? ' · Yeti' : '') +
    (first && (match.mathStreak + 1) % 5 === 0 ? ' · Rapid fire' : '');
}
function submit(text, button) {
  if (!match || match.phase !== 'math' || paused || !String(text).trim()) return;
  const q = match.question;
  const res = match.submit(String(text));
  if (res.correct || res.reveal) {
    creditSkill(league.current(),q,!!res.reward?.first);
    league.save();
  }
  if (!res.correct) {
    chirp('wrong');
    quizEl.classList.remove('shake'); void quizEl.offsetWidth; quizEl.classList.add('shake');
    if (button) button.disabled = true;
    showModel(q);
    if (res.reveal) {
      quizEl.classList.add('reveal');
      $('leave-sideline').hidden = true;
      $('hint').textContent = 'Here is one way to solve it. The answer is ' + answerLabel(q) + '.';
      $('steps').innerHTML = q.steps.map(s => '<li>' + s + '</li>').join(''); $('steps').hidden = false;
      $('next-problem').hidden = false; $('answer-form').hidden = true; $('keypad').hidden = true; $('choices').hidden = true;
      $('next-problem').focus({ preventScroll: true });
      if (match.trail.reads) say('The answer is ' + answerLabel(q) + '.');
    } else {
      $('hint').textContent = 'Not quite. ' + q.hint;
      if (match.trail.reads) say($('hint').textContent);
      if (q.challenge) $('quiz-reason').textContent = 'The yeti dozed off, but the snowballs are still yours. It will give you another chance soon.';
      answerEl.value = '';
      if (!button) focusAnswer();
      rewardPreview(q);
    }
    return;
  }
  const r = res.reward;
  chirp('pack');
  if (r.ice) setTimeout(() => chirp('ice'), 220);
  if (r.tierChange > 0) setTimeout(() => chirp('tier'), 420);
  const mended = arena.repairCover();
  closeQuiz(true);
  const parts = ['+' + r.snowballs + ' snowballs'];
  if (r.rapid) parts.push('Rapid fire ×5');
  if (mended) parts.push('rebuilding your wall');
  if (r.ice) parts.push('<b class="ice-word">+1 ice ball</b>');
  if (r.bonus) parts.push('+' + r.bonus + ' pts');
  if (r.tierChange > 0) parts.push('Tier ' + match.tier + ' unlocked');
  if (r.yeti && arena.callYeti()) {
    const bonus = match.yetiBonus();
    notice('<b>YETI!</b> Challenge solved · +' + bonus + ' pts', 3.2, 'good');
    chirp('roar');
  } else if (!match.shots && match.solved === 1) {
    notice(match.mode === 'boss' ? 'Lead the yeti. Duck when it turns!' : 'Tap to throw · Hold for a lob', 3, 'good');
  } else notice(parts.join(' · '), 2.1, 'good');
  hud();
}
function closeQuiz(earned = false) {
  $('controls').inert = false;
  quizEl.hidden = true; $('game').classList.remove('packing'); hush();
  arena?.resupply(earned);
}
$('answer-form').onsubmit = e => { e.preventDefault(); submit(answerEl.value); };
$('next-problem').onclick = () => { match.skip(); showQuiz('New problem. You have got this.'); };
$('leave-sideline').onclick = () => { if (match.ammo > 0 && match.attempts < 2) { match.phase = 'field'; closeQuiz(); } };
for (const key of document.querySelectorAll('#keypad button')) {
  key.onclick = () => {
    const k = key.dataset.key;
    if (k === 'back') answerEl.value = answerEl.value.slice(0, -1);
    else if (k === 'enter') submit(answerEl.value);
    else if (answerEl.value.length < 14) answerEl.value += k;
    chirp('click');
    if (!coarse) answerEl.focus({ preventScroll: true });
  };
}

// ------------------------------------------------------------------ field actions
function isActive() { return !!match && !paused && match.phase === 'field' && !finishing; }
function duck(on) { if (arena && (isActive() || !on)) arena.setDuck(on); }
function step(dir) { if (isActive() && arena.step(dir)) chirp('dodge'); }
function armIce() {
  if (!isActive() || !match.ice) return;
  arena.iceArmed = !arena.iceArmed; chirp(arena.iceArmed ? 'ice' : 'click'); hud();
}
function holdButton(el, on, off) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); on(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, off);
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); on(); } });
  el.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') off(); });
}
holdButton($('duck'), () => duck(true), () => duck(false));
$('step-left').onclick = () => step(-1); $('step-right').onclick = () => step(1);
$('ice').onclick = armIce;
$('pack').onclick = () => { if (isActive()) openSideline(match.ammo ? 'Packing extra snow. The court is paused.' : ''); };

function finish(won) {
  if (finishing) return;
  finishing = 1;
  const replay = won && arena.replayWinner();
  if (replay) {
    $('game').classList.add('replay');
    notice('Winning throw  •  Replay', 2);
  }
  setTimeout(() => {
    paused = true; if (arena) arena.paused = true;
    stopAmbience();
    $('controls').hidden = quizEl.hidden = true; notice();
    const medal = resultMedal(match), grade = match.trail.grade, rank = ['Bronze', 'Silver', 'Gold'];
    const key = match.trail.stop == null ? recordKey(grade, league.current().pace, match.mode) : 'cup/'+grade+'/'+match.trail.stop;
    const report = recordResult(league.current(),match);
    const record = match.score > (best[key] || 0);
    if (record) best[key] = match.score;
    if (medal && rank.indexOf(medal) > rank.indexOf(medals[key])) medals[key] = medal;
    league.render();
    chirp(won ? 'win' : 'lose');
    const accuracy = Math.round(100 * match.accuracy), mathRate = Math.round(100 * match.mathRate);
    const next = match.mode === 'practice' ? 'Practice gold takes 60% accuracy and 75% first-try math.' : medal === 'Gold' ? 'Gold takes 60% accuracy, at least one counter, and 75% first-try math. You did all three.'
      : 'For gold, win with 60% throwing accuracy, at least one windup counter, and 75% of problems solved first try.';
    const end = match.mode === 'escape' && !match.clock ? 'Avalanche caught up' :
      match.mode === 'fortress' && match.lives ? 'Fort breached' : 'Knocked out';
    const advice = match.mode === 'fortress' ? 'Pack snow between attacks to repair damaged walls.' :
      match.mode === 'escape' ? 'Tag rivals to gain time. The clock stops when you pack snow.' :
      'Duck behind your wall when a rival winds up, and switch lanes once it starts to crumble.';
    modal(won ? (medal + ' medal') : end,
      '<p class="result-line">' + match.trail.name + ' · ' + (won ? (match.rounds === 1 ? 'match won' : 'all ' + match.rounds + ' rounds won') : 'reached round ' + match.round + ' of ' + match.rounds) + ' · ' + match.knockouts + ' knockouts</p>' +
      '<div class="final-score"><small>' + (record ? 'New best score' : 'Score') + '</small><b>' + match.score.toLocaleString() + '</b>' + (won && match.lifeBonus ? '<span>includes +' + match.lifeBonus + ' for hits left</span>' : '') + '</div>' +
      '<div class="result-stats"><span><b>' + accuracy + '%</b>Throwing</span><span><b>' + match.bestCombo + '</b>Best streak</span><span><b>' + match.counters + '</b>Counters</span><span><b>' + match.dodges + '</b>Dodges</span></div>' +
      '<div class="result-stats"><span><b>' + match.solved + '</b>Solved</span><span><b>' + mathRate + '%</b>First try</span><span><b>' + match.tier + '</b>Tier reached</span><span><b>' + match.blocks + '</b>Blocks</span></div>' +
      '<p class="earned">+' + report.xp + ' XP ' + (report.daily ? ' · Daily complete' : '') + report.awards.map(n=>' · '+n).join('') + '</p>' +
      '<p>' + (won ? next : advice) + '</p>',
      won ? 'trophy' : 'flag', [[match.trail.stop == null ? 'Rematch' : won ? 'Next stop' : 'Try again', 'action', () => start(grade,match.trail.stop == null ? undefined : league.current().stage)], ['Choose arena', 'secondary', lobby]], false);
  }, replay ? 1920 : won ? 1000 : 900);
}

// ------------------------------------------------------------------ arena events
function events() {
  return {
    canAct: isActive,
    rapid: () => match.burst > 0,
    danger: () => match.trail.limit ? 1 - Math.min(1,match.clock / 35) : 0,
    ammo: () => match?.ammo || 0,
    takeBall: ice => { const kind = match.throwBall(ice); hud(); return kind; },
    thrown: charge => chirp('throw', charge),
    empty: () => { notice('Out of snow. Press R or Pack snow to make more.', 1.8, 'warn'); },
    landed: result => {
      const info = match.land(result);
      if (!info) return null;
      hud();
      if (result.out) {
        const left = match.trail.rivals - match.down;
        notice(left ? '<b>' + arena.names[result.rival] + ' is out!</b> ' + left + ' to go' : '<b>Clean sweep!</b>', 2.2, 'good');
        chirp('out');
      } else if (result.counter) notice('<b>Counter!</b> Throw stopped', 1.4, 'good');
      if (info.round) {
        arena.startRound(info.round,info.blizzard); hud();
        notice('<b>Round ' + (info.round - 1) + ' clear!</b> +' + points.round + ' pts' + (info.blizzard ? ' · Blizzard earned!' : ''), 2.8, 'good');
        setTimeout(() => chirp('tier'), 350);
      }
      if (match.phase === 'done') finish(true);
      return info;
    },
    sound: name => chirp(name),
    yetiSmash: name => { chirp('smash'); notice('<b>YETI!</b> ' + name + '\u2019s wall is gone', 1.6, 'good'); },
    yetiSnow: () => { match.yetiSnow(1); chirp('click'); hud(); },
    warn: () => chirp('warn'),
    rivalThrew: () => chirp('throw', .2),
    rebuilt: name => { if (noticeLife <= 0) notice(name + ' patched their wall', 1.2); },
    rivalOut: () => {},
    round: n => {
      const el = $('round-banner'), last = n === match.rounds;
      el.innerHTML = '<small>' + (last ? 'Final round' : 'Round ' + n + ' of ' + match.rounds) + '</small><b>' + (last ? 'They want revenge' : 'They\u2019re back, and faster') + '</b>';
      el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      chirp('challenge'); hud();
    },
    incoming: kind => {
      if (kind === 'fallen' && match.mode === 'fortress') {
        match.lose(); notice('Fort breached!', 1, 'warn'); finish(false); return;
      }
      if (kind === 'hit') {
        match.tagged(); chirp('hit'); hud();
        $('game').classList.remove('hurt'); void $('game').offsetWidth; $('game').classList.add('hurt');
        if (match.phase === 'done') { notice('<b>Frozen out!</b>', 2, 'warn'); finish(false); }
        else notice('<b>Hit!</b> ' + match.lives + (match.lives === 1 ? ' hit' : ' hits') + ' left', 1.5, 'warn');
      } else if (kind === 'blocked' || kind === 'breach' || kind === 'fallen') {
        chirp('blocked');
        notice(kind === 'breach' ? 'Your wall is cracking. Change lanes or pack snow to repair it.' : 'Your wall took it', 1.3);
      } else if (kind === 'dodge') { match.dodge(); chirp('dodge'); notice('Dodged +25', 1, 'good'); hud(); }
    },
    frame: (a, dt) => {
      if (noticeLife > 0) { noticeLife -= dt; if (noticeLife <= 0) notice(); }
      if (ambience) {
        const level = isActive() ? .05 + Math.abs(a.wind) * .09 : .025;
        ambience.gain.gain.value += (level - ambience.gain.gain.value) * Math.min(1, dt * 2);
        ambience.filter.frequency.value = 380 + Math.abs(a.wind) * 900;
      }
      if (isActive() && !a.nextRound) {
        match.tick(dt);
        if (match.phase === 'done') { notice('The avalanche caught up!', 1, 'warn'); finish(false); }
      }
      fieldHud(a);
      // Out of snow and nothing in the air: head to the sideline.
      if (isActive() && !a.nextRound && match.ammo === 0 && !a.shots.length && !a.gifts.length) {
        emptyTimer += dt;
        if (emptyTimer > .7) { emptyTimer = 0; openSideline('Out of snow. Solve to pack more. The court is paused.'); }
      } else emptyTimer = 0;
    }
  };
}

async function start(grade, stop) {
  if (loading) return;
  loading = true;
  const launcher = document.activeElement; if (launcher?.closest('#lobby')) lastLauncher = launcher;
  $('launch').hidden = false; $('lobby').inert = true;
  try {
    launcher?.setAttribute('aria-busy', 'true');
    const venue = stop ?? grade;
    const art = await loadArt(venue);
    if (dialog.open) dialog.close();
    paused = false; finishing = 0; arena?.dispose(); arena = null;
    const player = league.current();
    player.grade = grade;
    league.render();
    const trail = course(trails[grade], stop == null ? league.mode : route[stop], player.pace);
    trail.stop = stop;
    trail.location = venue;
    trail.name = trails[venue].name;
    $('game').dataset.grade = venue;
    $('game').style.setProperty('--lens',['#ff9941','#68eaff','#bf92fd'][player.goggles]);
    trail.color = gear[player.kit][1];
    match = new Match(trail, Math.random, {rounds:trail.rounds, challenges:!['boss','practice'].includes(trail.mode)});
    $('objective').hidden = true; $('objective').textContent = '';
    $('storm').style.opacity = '0';
    $('round-banner').hidden = true;
    $('game').dataset.mode = match.mode;
    emptyTimer=0;
    $('lobby').hidden = true; $('game').hidden = false; document.body.classList.add('in-game');
    $('controls').hidden = false;
    $('game-grade').textContent = gradeName(grade).toUpperCase(); $('game-name').textContent = match.mode === 'classic' ? match.trail.name : modes[match.mode][0];
    $('wind').hidden = trail.speed < 2; write('grade', grade);
    $('game').classList.remove('hurt','replay');
    arena = new Arena($('scene'), $('overlay'), match.trail, events(), art);
    hud(); chirp('click'); startAmbience();
    if (new URLSearchParams(window.location.search).has('debug')) window.__snowball = { arena, match };
    showQuiz();
  } catch (error) {
    console.error(error); lobby();
    const webgl = /webgl|context/i.test(String(error?.message));
    modal('The arena could not open', '<p>' + (webgl ? 'This game needs WebGL graphics. Turn on hardware acceleration in your browser settings, or try another browser.' : 'Reload the page and try opening the arena again.') + '</p>', 'map', [['Back to arenas', 'action', closeDialog]]);
  } finally { $('lobby').inert = false; $('launch').hidden = true; loading = false; document.querySelector('[aria-busy="true"]')?.removeAttribute('aria-busy'); }
}
function lobby() {
  if (dialog.open) dialog.close();
  league.render();
  arena?.dispose(); arena = null; match = null; paused = false; finishing = 0; stopAmbience(); hush();
  $('game').hidden = true; $('lobby').hidden = false; document.body.classList.remove('in-game');
  (lastLauncher || $('quick-play')).focus({ preventScroll: true });
}
function pause() {
  if (!match || match.phase === 'done' || paused || finishing) return;
  paused = true; arena.paused = true; arena.onCancel(); held.clear(); arena.setDuck(false); hush();
  modal('Time out', '<p>Your match at ' + match.trail.name + ' is paused.</p>', 'pause', [['Resume', 'action', closeDialog], ['Match guide', 'secondary', guide], ['Leave arena', 'secondary', lobby]]);
}
$('pause').onclick = pause;
document.addEventListener('visibilitychange', () => { if (document.hidden && match && !dialog.open) pause(); });

const held = new Set();
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !match || dialog.open) return;
  if (e.key === 'Escape') { e.preventDefault(); pause(); return; }
  if (e.defaultPrevented || (e.target.closest?.('button,select,a') && ['Enter',' '].includes(e.key))) return;
  if (match.phase === 'math') {
    if (e.target === answerEl && !answerEl.readOnly) return;
    if (coarse && !$('keypad').hidden && e.key === 'Enter') { e.preventDefault(); submit(answerEl.value); return; }
    if (coarse && !$('keypad').hidden && e.key === 'Backspace') { e.preventDefault(); answerEl.value = answerEl.value.slice(0,-1); return; }
    if (/^[0-9./ -]$/.test(e.key) && $('keypad').hidden === false) { answerEl.value += e.key === '-' ? '−' : e.key; e.preventDefault(); }
    return;
  }
  if (!isActive() || e.repeat) return;
  const code = e.code;
  if (['Digit1', 'Digit2', 'Digit3'].includes(code)) { e.preventDefault(); arena.snapTo(Number(code.slice(-1)) - 1); }
  else if (['ArrowLeft', 'KeyA'].includes(code)) { e.preventDefault(); step(-1); }
  else if (['ArrowRight', 'KeyD'].includes(code)) { e.preventDefault(); step(1); }
  else if (['Space', 'KeyS', 'ArrowDown'].includes(code)) { e.preventDefault(); held.add(code); duck(true); }
  else if (code === 'KeyF' || code === 'Enter') { e.preventDefault(); arena.keyAim(true); }
  else if (code === 'KeyE') { e.preventDefault(); armIce(); }
  else if (code === 'KeyR') { e.preventDefault(); $('pack').click(); }
  else if (['KeyI', 'KeyJ', 'KeyK', 'KeyL'].includes(code)) { e.preventDefault(); arena.nudge(code === 'KeyJ' ? -40 : code === 'KeyL' ? 40 : 0, code === 'KeyI' ? -30 : code === 'KeyK' ? 30 : 0); }
});
document.addEventListener('keyup', e => {
  if (!arena) return;
  if (held.has(e.code)) { held.delete(e.code); if (!held.size) duck(false); }
  if (e.code === 'KeyF' || e.code === 'Enter') arena.keyAim(false);
});
