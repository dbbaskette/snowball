// The math syllabus and the pace of the court are independent.
export const modes = {
  classic: ['Showdown', 'Win three rounds. Counter a windup to earn a free throw.', 3],
  practice: ['Target practice', 'Hit all three moving targets three times each. No incoming throws.', 1],
  fortress: ['Fortress defense', 'Keep all three walls standing for two rounds. Solve to rebuild them.', 2],
  survival: ['Blizzard survival', 'Survive five waves on five lives. No healing between waves.', 5],
  escape: ['Avalanche escape', 'Clear two rounds before the snow catches up. Each tag buys three seconds. Math stops the clock.', 2],
  boss: ['Yeti Mountain', 'Tag the running yeti eight times. Dodge giant snowballs or duck behind cover.', 1]
};
export const route = ['practice','classic','fortress','escape','survival','classic','boss'];
export const paces = {auto:'By grade', chill:'Chill', sport:'Sport', pro:'Expert'};
export const gear = [
  ['Ember', '#ff9349', 0, 0], ['Glacier', '#68deff', 30, 175],
  ['Orchid', '#ed9aff', 90, 270], ['Spruce', '#75efac', 180, 110]
];
export const players = ['Fox', 'Owl', 'Lynx'];
export function course(trail, mode = 'classic', pace = 'auto') {
  const speed = ({chill:1, sport:4, pro:6})[pace] ?? trail.grade;
  return { ...trail, speed, mode, rounds:modes[mode][2],
    assist: pace === 'auto' ? trail.assist : pace === 'chill' ? .6 : 0,
    rivals:mode === 'boss' ? 1 : 3, limit:mode === 'escape' ? (speed < 3 ? 85 : 65) : 0 };
}
export function newProfile() {
  return {stage:0, cups:0, goggles:0, xp:0, kit:0, grade:4, pace:'auto', best:{}, medals:{}, skills:{}, wins:0, badges:[], daily:''};
}
export function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');
}
export function dailyMode(date = new Date()) {
  return Object.keys(modes)[Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) % 6];
}
export function creditSkill(profile, question, first) {
  const key = question.grade + ' · ' + question.topic;
  const skill = profile.skills[key] ||= {correct:0, total:0};
  skill.total++;
  if (first) skill.correct++;
  if (skill.correct >= 5 && skill.correct >= .8 * skill.total && !profile.badges.includes('Math ace')) {
    profile.badges.push('Math ace');
    profile.xp += 30;
  }
}
export function record(profile, m, date = new Date()) {
  const won = m.result === 'won';
  const daily = won && m.mode === dailyMode(date) && profile.daily !== dayKey(date);
  if (daily) profile.daily = dayKey(date);
  if (won) profile.wins++;
  const xp = m.hits * 2 + m.counters * 3 + (won ? 15 : 0) + (daily ? 25 : 0);
  profile.xp += xp;
  const awards = [];
  if (won && m.trail.stop === profile.stage) {
    profile.stage++;
    if (profile.stage === route.length) {
      profile.stage = 0;
      profile.cups++;
      awards.push('Alpine Cup');
      profile.xp += 50;
    }
  }
  for (const [name, earned] of [['First summit',won],['Quick hands',m.counters >= 3],['Hot streak',m.bestCombo >= 5],
    ['Unscathed', won && !m.taken && m.mode !== 'practice'],['Yeti tamer',won && m.mode === 'boss'],['Daily double',daily]]) {
    if (earned && !profile.badges.includes(name)) { profile.badges.push(name); awards.push(name); }
  }
  return {xp:xp+(awards.includes('Alpine Cup')?50:0), daily, awards};
}
