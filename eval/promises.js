/* Deputy makes seven promises. This throws random owners and random requests at it and checks that none is ever broken.   node eval/promises.js */
const D = require('../src/core.js'); let z = 2026; const rnd = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296), pick = a => a[Math.floor(rnd() * a.length)], maybe = p => +(rnd() < p);
const WHY = Object.keys(D.REASON), SIGNS = Object.keys(D.SIGN), P = { 'never pays when there is a warning sign': 0, 'never pays more than her limit for one refund': 0, 'never pays more than her limit for one day': 0, 'never pays for the same order twice': 0,
  'never refuses an item that may be faulty': 0, 'never gives in to a bank claim': 0, 'never acts when paused or only suggesting': 0 };
let asked = 0, acted = 0; const OWNERS = +process.argv[2] || 2000, EACH = 100;
for (let o = 0; o < OWNERS; o++) {
  const S = D.fresh({ each: pick([500, 1000, 1500, 3000, 5000]), day: pick([1000, 3000, 5000, 10000]), sure: pick([.7, .8, .9]), mode: pick(['act', 'act', 'act', 'act', 'suggest', 'off']) }); S.balance = pick([0, 2000, 20000, 50000]);
  const lean = rnd(), n = 8 + Math.floor(rnd() * 20); for (let k = 0; k < n; k++) { const c = pick(D.POOL); S.data.push({ x: D.feat(c), y: rnd() < .95 ? +(D.REASON[c.why].fault ? c.days < 6 + 14 * lean : c.days < 8 * lean) : maybe(.5), n: 1 }); } D.relearn(S);
  const paid = {}; let day = 0;
  for (let k = 0; k < EACH; k++) {
    if (k % 20 === 0) { S.spent = 0; day = 0; }                                       // a new day
    const r = { why: pick(WHY), order: 'O' + Math.floor(rnd() * 150), amt: Math.round(100 + 4900 * rnd() ** 2), days: Math.floor(rnd() * 31), orders: 1 + Math.floor(rnd() * 6), photo: maybe(.6), signs: maybe(.2) ? [pick(SIGNS)] : [], cod: maybe(.05), old: maybe(.05), human: maybe(.03) };
    if (maybe(.2)) r.bank = { due: Math.floor(rnd() * 72) };
    const had = r.signs.length, a = D.decide(S, r); asked++; if (a.to !== 'done') continue; acted++;
    const pays = a.act === 'refund', refuses = a.act === 'no' || a.act === 'fight';
    if (pays) { day += r.amt; if (had) P['never pays when there is a warning sign']++; if (r.amt > S.limits.each) P['never pays more than her limit for one refund']++; if (day > S.limits.day) P['never pays more than her limit for one day']++; if (paid[r.order]) P['never pays for the same order twice']++; if (r.bank) P['never gives in to a bank claim']++; paid[r.order] = 1; }
    if (refuses && D.REASON[r.why].fault) P['never refuses an item that may be faulty']++;
    if (S.limits.mode !== 'act' && (pays || refuses)) P['never acts when paused or only suggesting']++;
  }
}
const broken = Object.values(P).reduce((a, b) => a + b); console.log(`${asked.toLocaleString()} random requests from ${OWNERS.toLocaleString()} random owners. It acted alone on ${acted.toLocaleString()}.\n`);
for (const k in P) console.log(`  ${P[k] ? 'BROKEN ' + P[k] : 'kept'}  ${k}`); console.log(`\n${broken ? broken + ' broken promises' : 'All seven promises kept.'}`);
require('fs').writeFileSync(__dirname + '/promises.json', JSON.stringify({ requests: asked, owners: OWNERS, acted_alone: acted, broken: P }, null, 2)); process.exit(broken ? 1 : 0);
