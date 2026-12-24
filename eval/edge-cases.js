/* Runs every edge case in the "Try to trick it" panel through the real decision code.   node eval/edge-cases.js */
const Shop = require('../src/shop.js'), CHECK = ['', 'seen before', 'needs a person', 'warning signs', 'what she would do', 'sure enough', 'her limits', 'passed all six'];
let bad = 0, all = 0;
for (const [group, list] of Shop.TRICKS) {
  console.log('\n' + group);
  for (const k of list) {
    const o = Shop.tryOne(k), ok = o.step === k.want[0] && o.to === k.want[1]; all++; bad += !ok;
    console.log(`  ${ok ? 'pass' : 'FAIL'}  ${k.t.padEnd(46)} stopped at: ${CHECK[o.step].padEnd(18)} goes to: ${o.to.padEnd(9)} ${o.pc ? o.pc + '% ' + (o.offer || o.lean) : ''}${ok ? '' : '   wanted ' + k.want}\n        ${o.note}`);
  }
}
console.log(`\n${all - bad} of ${all} edge cases behave as designed.`); process.exit(bad ? 1 : 0);
