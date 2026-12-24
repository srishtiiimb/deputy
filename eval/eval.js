/* A month in the life of made-up shop owners: how much does Deputy settle alone, and how often would the owner have agreed?
   It uses the same core the app uses. No real people or shops are in this test.   node eval/eval.js [owners per type]          */
const D = require('../src/core.js'); let z = +process.argv[3] || 42;
const rnd = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296), nrm = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), pick = a => a[Math.floor(rnd() * a.length)], F = c => D.REASON[c.why].fault;
// Three kinds of owner. Only the first thinks the way the model does, so the test isn't rigged in its favour.
const OWNER = {
  'weighs things up': () => { const w = [nrm() * .8, .5 + nrm(), 1.3 + nrm(), 1 + nrm(), 1.2 + nrm(), .4 + nrm()].map(v => v * 2), f = c => +(dot(w, D.feat(c)) + nrm() * .7 > 0); f.true = i => Math.abs(w[i]) > .6 ? Math.sign(w[i]) : 0; return f; },
  'keeps strict rules': () => { const a = pick([3, 7, 10, 14]), b = pick([2, 4, 7]), ph = rnd() < .7, reg = rnd() < .5 ? pick([3, 7]) : 0, big = rnd() < .4 ? pick([1500, 2200]) : 1e9;
    const f = c => { if (rnd() < .04) return +(rnd() < .5); const x = reg && c.orders >= 3 ? reg : 0; return F(c) ? +(c.days <= a + x && (!ph || !D.REASON[c.why].proof || c.photo)) : +(c.days <= b + x && c.amt < big); }; f.true = i => [0, +(reg > 0), Math.sign(a - b), +ph, 1, +(big < 1e9)][i]; return f; },
  'changes her mind': () => { const w = [nrm() * .8, .5 + nrm(), 1.3 + nrm(), 1 + nrm(), 1.2 + nrm(), .4 + nrm()].map(v => v * 1.2), f = c => +(dot(w, D.feat(c)) + nrm() * 1.2 > 0); f.true = i => Math.abs(w[i]) > .36 ? Math.sign(w[i]) : 0; return f; }
};
// The best rule she could write down for herself: any two conditions joined by "and" or "or", picked with full knowledge of her answers.
const C = [c => c.orders >= 3, c => F(c), c => c.photo, c => F(c) && (c.photo || !D.REASON[c.why].proof), ...[1, 2, 3, 5, 7, 10, 14].map(d => c => c.days <= d), ...[699, 899, 1199, 1599, 2299].map(a => c => c.amt <= a)];
const RULE = []; C.forEach((f, i) => { RULE.push(f); for (let j = i + 1; j < C.length; j++) { const g = C[j]; RULE.push(c => f(c) && g(c)); RULE.push(c => f(c) || g(c)); } });
const words = { said: 0, right: 0, opposite: 0 }, N = +process.argv[2] || 400, WEEKS = 4, PER_DAY = 5, out = {};
for (const kind in OWNER) {
  const R = out[kind] = { n: 0, plain: 0, own: 0, week: [...Array(WEEKS)].map(() => ({ n: 0, alone: 0, ok: 0, asks: 0, plainOk: 0, ownOk: 0, paid: 0, lost: 0, sure95: 0, ok95: 0 })) };
  for (let o = 0; o < N; o++) {
    const say = OWNER[kind](), S = D.fresh(), used = new Set(), last = []; let settled = 0;
    const sample = [...Array(200)].map(() => { const c = D.ordinary(rnd); return [c, say(c)]; }); let best = RULE[0], bs = -1; for (const r of RULE) { let k = 0; for (const [c, y] of sample) k += +!!r(c) === y; if (k > bs) { bs = k; best = r; } }
    for (let k = 0; k < 8; k++) { const i = D.nextCard(S, used, last.slice(-2), rnd); used.add(i); last.push(D.POOL[i].why); D.teach(S, D.POOL[i], say(D.POOL[i])); }
    for (let k = 0; k < 4; k++) { const c = D.ordinary(rnd); D.teach(S, c, say(c)); }
    D.lessons(S.m).filter(l => l.known).forEach(l => { const t = say.true(l.i), g = Math.sign(S.m.w[l.i]); words.said++; words.right += g === t; words.opposite += t !== 0 && g !== t; });   // are the rules it states in words true?
    for (let k = 0; k < WEEKS * 7 * PER_DAY; k++) {
      const c = D.ordinary(rnd), y = say(c), w = R.week[Math.floor(k / (7 * PER_DAY))], g = D.guess(S, c); R.n++; R.plain += +(c.days <= 7) === y; R.own += +!!best(c) === y; w.n++;
      if (g.sure >= .95) { w.sure95++; w.ok95 += g.y === y; }
      if (!D.oneSided(S) && !D.needsPhoto(S, c) && g.sure >= .8 && (g.y || !F(c))) { w.alone++; w.ok += g.y === y; w.plainOk += +(c.days <= 7) === y; w.ownOk += +!!best(c) === y; if (g.y) w.paid++; if (g.y && !y) w.lost++; if (++settled % 4 === 0 && g.y !== y) D.teach(S, c, y, 2); }   // she checks one in four and corrects mistakes
      else { w.asks++; D.teach(S, c, y); }                                                                                                          // the rest go to her, and her answer teaches it
    }
  }
}
const pc = v => Math.round(1000 * v) / 10, J = { owners: 3 * N, requests: 0, types: {} };
const row = R => ({ plain_7_day_rule_agrees: pc(R.plain / R.n), best_rule_she_could_write_agrees: pc(R.own / R.n), weeks: R.week.map(w => ({ settles_alone: pc(w.alone / w.n), she_agrees_with: pc(w.ok / w.alone), same_requests_7_day_rule: pc(w.plainOk / w.alone), same_requests_her_best_rule: pc(w.ownOk / w.alone), refunds_she_would_have_refused: pc(w.lost / w.paid), over_95_sure: pc(w.sure95 / w.n), right_when_over_95: pc(w.ok95 / w.sure95) })) });
const sum = { n: 0, plain: 0, own: 0, week: [...Array(WEEKS)].map(() => ({ n: 0, alone: 0, ok: 0, asks: 0, plainOk: 0, ownOk: 0, paid: 0, lost: 0, sure95: 0, ok95: 0 })) };
for (const k in out) { J.types[k] = row(out[k]); sum.n += out[k].n; sum.plain += out[k].plain; sum.own += out[k].own; out[k].week.forEach((w, i) => { for (const f in w) sum.week[i][f] += w[f]; }); }
J.requests = sum.n; J.all = row(sum); J.rules_in_words = { per_owner: Math.round(10 * words.said / (3 * N)) / 10, right: pc(words.right / words.said), says_the_opposite: pc(words.opposite / words.said) }; J.answers_needed_per_week = sum.week.map(w => Math.round(10 * w.asks / (3 * N)) / 10);
if (!process.argv[4]) require('fs').writeFileSync(__dirname + '/results.json', JSON.stringify(J, null, 2)); console.log(JSON.stringify(J.all), JSON.stringify(J.answers_needed_per_week), JSON.stringify(J.rules_in_words)); for (const k in J.types) console.log(k, JSON.stringify(J.types[k].weeks.map(w => [w.settles_alone, w.she_agrees_with])), J.types[k].plain_7_day_rule_agrees, J.types[k].best_rule_she_could_write_agrees);
