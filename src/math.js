export const trails = [
  { grade: 4, name: 'Pinecone Pass', topics: 'Multiplication, division & fractions', goal: 4, color: '#39745b', sky: '#c1dfd3', pine: '#315f50', mountain: '#759c9c', accent: '#e5a83a' },
  { grade: 5, name: 'Glacier Lake', topics: 'Decimals, powers of ten & fractions', goal: 5, color: '#326a88', sky: '#c5e2ef', pine: '#356075', mountain: '#708fac', accent: '#e58447' },
  { grade: 6, name: 'Summit Ridge', topics: 'Ratios, absolute value & equations', goal: 6, color: '#825670', sky: '#f4cebd', pine: '#514d71', mountain: '#9c83a2', accent: '#e9b959' }
];

const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = xs => xs[randomInt(0, xs.length - 1)];
const gcd = (a,b) => b === 0 ? a : gcd(b, a % b);
function fraction(n,d) {
  const div = gcd(n,d);
  return d === div ? String(n / div) : (n / div) + '/' + (d / div);
}

function numeric(prompt, value, hint, step = 1) {
  const fmt = x => String(Number(x.toFixed(2)));
  return { prompt, answer: fmt(value), hint, pool: [1,-1,2,-2,3,4].map(i => value + i * step).filter(n => n >= 0).map(fmt) };
}
function fractionSum(a, b, d, unlike) {
  const firstDen = unlike ? d / 2 : d;
  const total = (unlike ? 2 : 1) * a + b;
  return {
    prompt: a + '/' + firstDen + ' + ' + b + '/' + d + ' = ?',
    answer: fraction(total,d),
    hint: unlike ? 'Write ' + a + '/' + firstDen + ' in ' + d + 'ths first. Multiply its top and bottom by 2.' : 'The pieces are the same size. Add the top numbers and keep the denominator.',
    pool: [total+1,total+2,total-1,total+3].map(n => fraction(n,d))
  };
}

export function makeQuestion(grade, kind) {
  const a = randomInt(3,9), b = randomInt(2,9);
  let q;
  if (grade === 4) {
    const n = randomInt(11,23);
    if (kind === 0) q = numeric(n + ' × ' + b + ' = ?', n*b, 'Split ' + n + ' into tens and ones. Multiply each part by ' + b + ', then add.', b);
    if (kind === 1) q = numeric(a*b + ' ÷ ' + b + ' = ?', a, 'Which number times ' + b + ' makes ' + a*b + '?');
    if (kind === 2) q = fractionSum(randomInt(1,3),randomInt(1,3),pick([6,8,10,12]),false);
  } else if (grade === 5) {
    const left = randomInt(11,59), right = randomInt(12,45);
    if (kind === 0) q = numeric((left/10) + ' + ' + (right/100).toFixed(2) + ' = ?', left/10 + right/100, 'Line up the decimal points. Write ' + (left/10).toFixed(2) + ' before you add.', .1);
    if (kind === 1) {
      const scale = pick([10,100,1000]);
      q = numeric((left/10) + ' × ' + scale + ' = ?', left * scale / 10, 'Move each digit left one place for every zero in ' + scale + '.', scale / 10);
    }
    if (kind === 2) q = fractionSum(randomInt(1,2),randomInt(1,3),pick([6,8,10]),true);
  } else {
    if (kind === 0) q = numeric(a + ' : ' + b + ' = ' + a*3 + ' : ?', b*3, 'The first number was multiplied by 3. Scale the second number the same way.', b);
    if (kind === 1) {
      const n = randomInt(5,49);
      q = numeric('|−' + n + '| = ?', n, 'Absolute value is distance from zero. Count the spaces from −' + n + ' to zero.');
    }
    if (kind === 2) q = numeric(a + ' × x = ' + a*b + '. Find x.', b, 'Undo multiplication by dividing both sides by ' + a + '.');
  }
  if (!q) throw new RangeError('Unknown grade or question type');
  const choices = [...new Set(q.pool)].filter(value => value !== q.answer);
  for (let i = choices.length - 1; i > 0; i--) {
    const j = randomInt(0,i);
    [choices[i],choices[j]] = [choices[j],choices[i]];
  }
  const options = choices.slice(0,3);
  options.splice(randomInt(0,options.length),0,q.answer);
  return { prompt: q.prompt, answer: q.answer, hint: q.hint, options };
}

export class Match {
  constructor(trail) {
    this.trail = trail;
    this.tags = this.taken = this.ammo = this.solved = this.shots = 0;
    this.phase = 'math';
    this.nextKind = randomInt(0,2);
    this.question = this.nextQuestion();
  }
  nextQuestion() {
    const q = makeQuestion(this.trail.grade,this.nextKind);
    this.nextKind = (this.nextKind + 1) % 3;
    return q;
  }
  answer(choice) {
    if (this.phase !== 'math' || choice !== this.question.answer) return false;
    this.solved++;
    this.ammo = 3;
    this.phase = 'field';
    return true;
  }
  throwBall() {
    if (this.phase !== 'field' || this.ammo < 1) return false;
    this.ammo--;
    this.shots++;
    this.phase = 'flight';
    return true;
  }
  land(hit) {
    if (this.phase !== 'flight') return;
    if (hit) this.tags++;
    if (this.tags === this.trail.goal) this.phase = 'done';
    else if (this.ammo) this.phase = 'field';
    else {
      this.phase = 'math';
      this.question = this.nextQuestion();
    }
  }
  incoming() {
    if (!['field','flight'].includes(this.phase)) return;
    this.taken++;
    if (this.taken === this.trail.goal) this.phase = 'done';
  }
}
