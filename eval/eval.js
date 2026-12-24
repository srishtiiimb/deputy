/* A month in the life of made-up shop owners: how much does Deputy settle alone, and how often would the owner have done exactly the same?
   It uses the same core the app uses. No real people or shops are in this test.   node eval/eval.js [owners per type]          */
const D = require('../src/core.js'); let z = +process.argv[3] || 42;
const rnd = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296), nrm = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), pick = a => a[Math.floor(rnd() * a.length)], F = c => D.fault(c);
// Every owner has three answers: 1 refund, .5 meet halfway, 0 say no. One in four never meets anyone halfway (assumed).
// Three kinds of owner. Only the first thinks the way the model does, so the test isn't rigged in its favour.
const weigh = (size, wobble) => () => { const w = [nrm() * .8, .5 + nrm(), 1.3 + nrm(), 1 + nrm(), 1.2 + nrm(), .4 + nrm()].map(v => v * size), half = rnd() < .25 ? 0 : size * (.2 + .6 * rnd());
  const f = c => { const s = dot(w, D.feat(c)) + nrm() * wobble; return s > half ? 1 : s < -half ? 0 : .5; }; f.true = i => Math.abs(w[i]) > .3 * size ? Math.sign(w[i]) : 0; return f; };
const OWNER = {
  'weighs things up': weigh(2, .7),
  'keeps strict rules': () => { const a = pick([3, 7, 10, 14]), b = pick([2, 4, 7]), ph = rnd() < .7, reg = rnd() < .5 ? pick([3, 7]) : 0, big = rnd() < .4 ? pick([1500, 2200]) : 1e9, more = rnd() < .25 ? 0 : pick([3, 5, 7]);
    const f = c => { if (rnd() < .04) return pick([0, .5, 1]); const x = reg && c.orders >= 3 ? reg : 0, end = (F(c) ? a : b) + x; if (F(c) && ph && D.REASON[c.why].proof && !c.photo) return 0;
      const y = c.days <= end ? 1 : c.days <= end + more ? .5 : 0; return !F(c) && c.amt >= big && y ? (more ? y - .5 : 0) : y; }; f.true = i => [0, +(reg > 0), Math.sign(a - b), +ph, 1, +(big < 1e9)][i]; return f; },
  'changes her mind': weigh(1.2, 1.2)
};
// Two fixed rules to compare with. "7 days": refund within a week, refuse after that.
// "Her best rule": the best pair of rules she could write, one for "refund" and one for "no", each with up to two conditions, chosen with full knowledge of 200 of her answers. Anything else is halfway.
const C = [c => c.orders >= 3, c => F(c), c => c.photo, c => F(c) && (c.photo || !D.REASON[c.why].proof), ...[1, 2, 3, 5, 7, 10, 14].map(d => c => c.days <= d), ...[699, 899, 1199, 1599, 2299].map(a => c => c.amt <= a)];
const RULE = [() => false]; C.forEach((f, i) => { RULE.push(f, c => !f(c)); for (let j = i + 1; j < C.length; j++) { const g = C[j]; RULE.push(c => f(c) && g(c), c => f(c) || g(c), c => !(f(c) && g(c)), c => !(f(c) || g(c))); } });
const best = sample => { const [yes, no] = [1, 0].map(want => { let top = -1, r; for (const q of RULE) { let k = 0; for (const [c, y] of sample) k += !!q(c) === (y === want); if (k > top) { top = k; r = q; } } return r; }); return c => yes(c) ? 1 : no(c) ? 0 : .5; };
const words = { said: 0, right: 0, opposite: 0 }, N = +process.argv[2] || 400, WEEKS = 4, PER_DAY = 5, out = {}, zero = () => ({ n: 0, alone: 0, ok: 0, asks: 0, plainOk: 0, ownOk: 0, paid: 0, paidNo: 0, offers: 0, offersOk: 0, offersNo: 0, sure95: 0, ok95: 0 });
for (const kind in OWNER) {
  const R = out[kind] = { n: 0, plain: 0, own: 0, week: [...Array(WEEKS)].map(zero) };
  for (let o = 0; o < N; o++) {
    const say = OWNER[kind](), S = D.fresh(), used = new Set(), last = []; let settled = 0;
    const rule = best([...Array(200)].map(() => { const c = D.ordinary(rnd); return [c, say(c)]; }));
    for (let k = 0; k < 8; k++) { const i = D.nextCard(S, used, last.slice(-2), rnd); used.add(i); last.push(D.POOL[i].why); D.teach(S, D.POOL[i], say(D.POOL[i])); }
    for (let k = 0; k < 4; k++) { const c = D.ordinary(rnd); D.teach(S, c, say(c)); }
    D.lessons(S).filter(l => l.known && l.i < 6).forEach(l => { const t = say.true(l.i), g = Math.sign(S.m.w[l.i]); words.said++; words.right += g === t; words.opposite += t !== 0 && g !== t; });   // are the rules it states in words true?
    for (let k = 0; k < WEEKS * 7 * PER_DAY; k++) {
      const c = D.ordinary(rnd), y = say(c), w = R.week[Math.floor(k / (7 * PER_DAY))], g = D.guess(S, c), plain = +(c.days <= 7), own = rule(c); R.n++; R.plain += plain === y; R.own += own === y; w.n++;
      if (g.sure >= .95) { w.sure95++; w.ok95 += g.y === y; }
      const alone = !D.oneSided(S) && !D.needsPhoto(S, c) && g.sure >= D.bar(S, g.y) && (g.y || !F(c));
      if (alone) { w.alone++; w.ok += g.y === y; w.plainOk += plain === y; w.ownOk += own === y; if (g.y === 1) { w.paid++; w.paidNo += y === 0; } if (g.y === .5) { w.offers++; w.offersOk += y === .5; w.offersNo += y === 0; } if (++settled % 4 === 0 && g.y !== y) D.teach(S, c, y, 2); }   // she checks one in four and corrects mistakes
      else { w.asks++; D.teach(S, c, y); }                                                                                                       // the rest go to her, and her answer teaches it
    }
  }
}
const pc = v => Math.round(1000 * v) / 10, J = { owners: 3 * N, requests: 0, types: {} };
const row = R => ({ plain_7_day_rule_agrees: pc(R.plain / R.n), best_rule_she_could_write_agrees: pc(R.own / R.n), weeks: R.week.map(w => ({ settles_alone: pc(w.alone / w.n), she_agrees_with: pc(w.ok / w.alone), same_requests_7_day_rule: pc(w.plainOk / w.alone), same_requests_her_best_rule: pc(w.ownOk / w.alone), refunds_she_would_have_refused: pc(w.paidNo / w.paid), offers_share: pc(w.offers / w.alone), offers_she_agrees_with: pc(w.offersOk / w.offers), offers_she_would_have_refused: pc(w.offersNo / w.offers), over_95_sure: pc(w.sure95 / w.n), right_when_over_95: pc(w.ok95 / w.sure95) })) });
const sum = { n: 0, plain: 0, own: 0, week: [...Array(WEEKS)].map(zero) };
for (const k in out) { J.types[k] = row(out[k]); sum.n += out[k].n; sum.plain += out[k].plain; sum.own += out[k].own; out[k].week.forEach((w, i) => { for (const f in w) sum.week[i][f] += w[f]; }); }
J.requests = sum.n; J.all = row(sum); J.rules_in_words = { per_owner: Math.round(10 * words.said / (3 * N)) / 10, right: pc(words.right / words.said), says_the_opposite: pc(words.opposite / words.said) }; J.answers_needed_per_week = sum.week.map(w => Math.round(10 * w.asks / (3 * N)) / 10);
if (!process.argv[4]) require('fs').writeFileSync(__dirname + '/results.json', JSON.stringify(J, null, 2)); console.log('all requests: 7-day', J.all.plain_7_day_rule_agrees, ' her best rule', J.all.best_rule_she_could_write_agrees); J.all.weeks.forEach((w, i) => console.log('week', i + 1, JSON.stringify(w))); console.log(JSON.stringify(J.answers_needed_per_week), JSON.stringify(J.rules_in_words)); for (const k in J.types) console.log(k, JSON.stringify(J.types[k].weeks.map(w => [w.settles_alone, w.she_agrees_with])), J.types[k].plain_7_day_rule_agrees, J.types[k].best_rule_she_could_write_agrees);
