// Prints sample questions from the problem files so they can be read through.
//   npm run problems            every grade
//   npm run problems -- 2       grade 2 only (0 or k for kindergarten)
//   npm run problems -- 2 5     five samples of each problem
import { auditAll, gradeName } from './problem-check.js';
import { answerLabel } from '../src/questions.js';

const [which, count = 2] = process.argv.slice(2);
const only = which === undefined ? null : /^k/i.test(which) ? 0 : Number(which);
let bad = 0, total = 0;
for (const p of auditAll({ samples: 300 })) {
  if (only !== null && p.grade !== only) continue;
  total++;
  console.log(`\n${gradeName(p.grade)} · tier ${p.tier} · ${p.id} · ${p.standard ?? ''} · ${p.topic}`);
  for (const e of p.errors) { bad++; console.log(`  PROBLEM: ${e}`); }
  const seen = new Set();
  for (const q of p.questions) {
    if (seen.has(q.prompt) || seen.size >= count) continue;
    seen.add(q.prompt);
    console.log(`  Q: ${q.prompt}${q.art ? ' [' + q.art.replace(/\n/g, ' / ') + ']' : ''}${q.options ? '   (' + q.options.join(' | ') + ')' : ''}`);
    console.log(`     A: ${answerLabel(q)}   hint: ${q.hint}`);
    console.log(`     steps: ${q.steps.join('  →  ')}`);
  }
}
console.log(`\n${total} problems read, ${bad} thing${bad === 1 ? '' : 's'} to fix.`);
process.exitCode = bad ? 1 : 0;
