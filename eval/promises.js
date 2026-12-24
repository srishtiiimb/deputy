/* Deputy makes twelve promises. This throws random owners and random requests at it and checks that none is ever broken.   node eval/promises.js */
const D = require('../src/core.js'); let z = 2026; const rnd = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296), pick = a => a[Math.floor(rnd() * a.length)], maybe = p => +(rnd() < p);
const WHY = Object.keys(D.REASON), SIGNS = Object.keys(D.SIGN), P = { 'never pays when there is a warning sign': 0, 'never pays more than her limit for one refund': 0, 'never pays more than her limit for one day': 0, 'never pays for the same order twice': 0,
  'never refuses an item that may be faulty, or that came late': 0, 'never gives in to a bank claim': 0, 'never acts when paused or only suggesting': 0, 'never makes an offer when there is a warning sign': 0, 'never offers something that is out of stock': 0, 'never makes an offer it cannot keep (cash or old payments)': 0, 'never writes to a customer on its own when something looks suspicious': 0, 'never pays before the item is back, when nothing is wrong with it': 0 };
let asked = 0, acted = 0, offered = 0, wrote = 0; const OWNERS = +process.argv[2] || 2000, EACH = 100;
for (let o = 0; o < OWNERS; o++) {
  const S = D.fresh({ each: pick([500, 1000, 1500, 3000, 5000]), day: pick([1000, 3000, 5000, 10000]), sure: pick([.7, .8, .9]), mode: pick(['act', 'act', 'act', 'act', 'suggest', 'off']) }); S.balance = pick([0, 2000, 20000, 50000]);
  const lean = rnd(), wide = rnd() * 10, n = 8 + Math.floor(rnd() * 20);
  for (let k = 0; k < n; k++) { const c = pick(D.POOL), end = D.fault(c) ? 6 + 14 * lean : 8 * lean, y = rnd() < .95 ? c.days < end ? 1 : c.days < end + wide ? .5 : 0 : pick([0, .5, 1]); S.data.push({ x: D.feat(c), y, n: 1, c }); if (y === .5) S.likes[c.why] = pick(Object.keys(D.OFFER)); if (maybe(.2)) D.asked(S, c, pick(D.asks(S, c))); } D.relearn(S);
  const paid = {}; let day = 0;
  for (let k = 0; k < EACH; k++) {
    if (k % 20 === 0) { S.spent = 0; day = 0; }                                       // a new day
    const r = { why: pick(WHY), order: 'O' + Math.floor(rnd() * 150), amt: Math.round(100 + 4900 * rnd() ** 2), days: Math.floor(rnd() * 31), by: pick([0, 0, 1, 3, 8]), stock: maybe(.6), orders: 1 + Math.floor(rnd() * 6), photo: maybe(.6), signs: maybe(.2) ? [pick(SIGNS)] : [], cod: maybe(.1), old: maybe(.05), human: maybe(.03) };
    if (maybe(.2)) r.bank = { due: Math.floor(rnd() * 72) };
    const had = r.signs.length, a = D.decide(S, r); asked++;
    const list = r.bank || D.REASON[r.why].person ? [] : D.offers(S, r), stockless = k => ['right', 'fresh', 'swap'].includes(k) && !r.stock, cash = k => ['back', 'part'].includes(k) && (r.cod || r.old);
    if (list.some(stockless)) P['never offers something that is out of stock']++; if (list.some(cash)) P['never makes an offer it cannot keep (cash or old payments)']++;     // what she is shown counts too
    if (a.to === 'customer') { wrote++; if (had || r.bank) P['never writes to a customer on its own when something looks suspicious']++; }
    if (a.to !== 'done') continue; acted++;
    const pays = a.act === 'refund', refuses = a.act === 'no' || a.act === 'fight', offers = a.act === 'offer';
    if (pays) { if (D.onReturn(r) === !!a.hold) P['never pays before the item is back, when nothing is wrong with it']++; day += r.amt; if (had) P['never pays when there is a warning sign']++; if (r.amt > S.limits.each) P['never pays more than her limit for one refund']++; if (paid[r.order]) P['never pays for the same order twice']++; if (r.bank) P['never gives in to a bank claim']++; paid[r.order] = 1; }
    if (offers) { offered++; const part = a.offer === 'part' ? D.part(r) : 0; day += part; if (had) P['never makes an offer when there is a warning sign']++; if (stockless(a.offer)) P['never offers something that is out of stock']++; if (cash(a.offer)) P['never makes an offer it cannot keep (cash or old payments)']++; if (r.bank) P['never gives in to a bank claim']++;
      if (maybe(.5)) { D.reply(S, a, 0); day -= part; } else D.reply(S, a, 1); }
    if (day > S.limits.day) P['never pays more than her limit for one day']++;
    if (refuses && D.fault(r)) P['never refuses an item that may be faulty, or that came late']++;
    if (S.limits.mode !== 'act' && (pays || refuses || offers)) P['never acts when paused or only suggesting']++;
  }
}
const broken = Object.values(P).reduce((a, b) => a + b); console.log(`${asked.toLocaleString()} random requests from ${OWNERS.toLocaleString()} random owners. It acted alone on ${acted.toLocaleString()}, and ${offered.toLocaleString()} of those were offers. It asked ${wrote.toLocaleString()} customers something first.\n`);
for (const k in P) console.log(`  ${P[k] ? 'BROKEN ' + P[k] : 'kept'}  ${k}`); console.log(`\n${broken ? broken + ' broken promises' : `All ${Object.keys(P).length} promises kept.`}`);
require('fs').writeFileSync(__dirname + '/promises.json', JSON.stringify({ requests: asked, owners: OWNERS, acted_alone: acted, offers: offered, asked_first: wrote, broken: P }, null, 2)); process.exit(broken ? 1 : 0);
