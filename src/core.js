/* Deputy core: how it decides. There is no screen code here, so the app and the tests run exactly the same file.

   Every request goes through six checks, in this order:
     1 seen before?   2 does it need a person?   3 any warning signs?     plain rules
     4 what would this owner do?   5 am I sure enough?                    the AI
     6 is it inside the limits she set?                                   plain rules                              */
const Deputy = (() => {

  // What customers ask for. fault: it may be the shop's fault. proof: a photo would show it.
  const REASON = {
    wrong:  { t: 'Wrong item sent', fault: 1, proof: 1 },
    stitch: { t: 'Stitching came loose', fault: 1, proof: 1 },
    bleed:  { t: 'Colour ran in the wash', fault: 1, proof: 1 },
    torn:   { t: 'Arrived torn', fault: 1, proof: 1 },
    late:   { t: 'Arrived too late', fault: 1 },
    never:  { t: 'Never arrived', fault: 1 },
    size:   { t: "Doesn't fit" },
    mind:   { t: 'Changed their mind' },
    shade:  { t: 'Colour looks different' },
    rash:   { t: 'Skin reaction', person: 'Someone may be hurt, so this needs you.', urgent: 1 },
    legal:  { t: 'Legal threat', person: 'They mention consumer court, so this needs you.', urgent: 1 },
    other:  { t: 'Something new', person: "I haven't seen this kind of request before, so it's yours." }
  };

  // Warning signs. These are plain checks on purpose: they must never depend on how sure a model feels.
  const SIGN = {
    delivered: 'Says it never arrived, but the courier has their delivery code',
    repeat:    'This is their third refund request in 30 days',
    reused:    'The same photo came with another order',
    edited:    'The photo looks edited',
    changed:   "First said it didn't fit, now says it's torn",
    otherUpi:  'Wants the money sent to a different UPI ID',
    orders:    'The message tries to give me orders',
    burst:     '5 people reported this same kurta today. It may be a bad batch, or a scam',
    both:      'They also asked their bank for this money, so paying here could pay twice'
  };

  // ---------- the owner's judgement: a small Bayesian model with six weights ----------
  // It only ever sees five things: repeat customer, whose fault, photo, days, amount. Never a name, a place or a language.
  const PRIOR = [.1, .4, 1, 1, .8, .4], VAR = 4;
  const sig = z => 1 / (1 + Math.exp(-z)), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const feat = c => { const r = REASON[c.why];
    return [1, c.orders >= 3 ? 1 : -1, r.fault ? 1 : -1, r.proof && !c.photo ? -1 : 0, Math.log(6 / Math.min(Math.max(c.days, 1), 30)) / 1.1, Math.log(1100 / c.amt)]; };

  function inverse(A) {
    const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
    for (let i = 0; i < n; i++) {
      let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
      [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let j = 0; j < 2 * n; j++) M[i][j] /= d;
      for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; }
    }
    return M.map(r => r.slice(n));
  }

  // data: [{x, y, n}]. n is how much an answer counts (a correction counts double). mute: factors the owner said to ignore.
  function learn(data, mute = []) {
    const m0 = PRIOR.map((v, i) => mute.includes(i) ? 0 : v), tight = PRIOR.map((_, i) => 1 / (mute.includes(i) ? .004 : VAR));
    let w = [...m0], S;
    for (let it = 0; it < 14; it++) {
      const g = w.map((v, i) => (m0[i] - v) * tight[i]), H = w.map((_, i) => w.map((_, j) => i === j ? tight[i] : 0));
      for (const { x, y, n = 1 } of data) {
        const p = sig(dot(w, x));
        for (let i = 0; i < 6; i++) { g[i] += n * (y - p) * x[i]; for (let j = 0; j < 6; j++) H[i][j] += n * p * (1 - p) * x[i] * x[j]; }
      }
      S = inverse(H); const step = S.map(r => dot(r, g)); w = w.map((v, i) => v + step[i]);
    }
    return { w, S };
  }
  const spread = (m, x) => x.reduce((s, a, i) => s + a * dot(m.S[i], x), 0);
  const chance = (m, x) => sig(dot(m.w, x) / Math.sqrt(1 + Math.PI * spread(m, x) / 8));   // chance she'd refund, less extreme where it has seen less
  const guess = (S, c) => { const p = chance(S.m, feat(c)); return { y: +(p >= .5), sure: Math.max(p, 1 - p), p }; };

  // every request the teaching cards can draw from
  const POOL = [];
  for (const why of ['wrong', 'stitch', 'bleed', 'torn', 'late', 'size', 'mind', 'shade']) for (const orders of [1, 4]) for (const photo of REASON[why].proof ? [1, 0] : [0])
    for (const days of [1, 2, 4, 6, 9, 13, 20]) for (const amt of [449, 699, 999, 1499, 2199, 3200]) POOL.push({ why, orders, photo, days, amt });
  // An everyday mix of requests. ASSUMED, not measured: mostly size and taste, fewer faults, most people ask early.
  const MIX = { why: { size: 34, mind: 14, shade: 10, wrong: 12, torn: 9, stitch: 8, bleed: 7, late: 6 }, days: { 1: 22, 2: 20, 3: 16, 5: 14, 7: 10, 10: 8, 14: 6, 21: 4 }, amt: { 449: 12, 699: 22, 899: 22, 1199: 20, 1599: 14, 2299: 7, 3200: 3 } };
  const draw = (o, rnd) => { let t = rnd() * 100; for (const k in o) if ((t -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  const ordinary = (rnd = Math.random) => { const why = draw(MIX.why, rnd); return { why, days: +draw(MIX.days, rnd), amt: +draw(MIX.amt, rnd), orders: rnd() < .4 ? 4 : 1, photo: REASON[why].proof ? +(rnd() < .75) : 0 }; };
  let z = 7; const fixed = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296), PRACTICE = [...Array(400)].map(() => ordinary(fixed));

  // ---------- which request to show next: the one whose answer would clear up the most doubt about everyday requests ----------
  const EVERYDAY = PRACTICE.slice(0, 160).map(feat), CARD = POOL.map(feat);
  function nextCard(S, used, recent = [], rnd = Math.random) {
    const m = S.m, far = EVERYDAY.map(x => { const p = chance(m, x); return { k: p * (1 - p), v: m.S.map(r => dot(r, x)) }; });
    const rank = CARD.map((x, i) => { if (used.has(i)) return [-1, i]; const p = chance(m, x), q = p * (1 - p); let gain = 0; for (const f of far) gain += f.k * dot(f.v, x) ** 2;
      return [q * gain / (1 + q * spread(m, x)) * (recent.includes(POOL[i].why) ? .5 : 1), i]; });
    return rank.sort((a, b) => b[0] - a[0])[Math.floor(rnd() * 4)][1];
  }

  // ---------- what it learned, in plain words ----------
  function lessons(m, mute = []) {
    const w = m.w, sd = m.S.map((r, i) => Math.sqrt(r[i])), day = Math.round(6 * Math.exp(1.1 * (w[0] - w[2]) / Math.max(w[4], .01))), out = [];
    // only claims a pattern when the answers really show one. Otherwise it says it can't tell yet
    const say = (i, hi, lo, yet, off) => { const s = Math.abs(w[i]) / sd[i], known = s > 1 && Math.abs(w[i]) > .3, muted = mute.includes(i); out.push({ i, off: muted, known: muted || known, s: known ? s : 0, t: muted ? off : !known ? yet : w[i] > 0 ? hi : lo }); };
    say(2, "You usually pay when it looks like the shop's fault", "It being the shop's fault doesn't win you over", "Whether the shop being at fault changes your answer", "I'll ignore whose fault it is");
    say(3, 'You want to see a photo of the damage', "You don't need a photo to believe them", 'How much a missing photo matters to you', "I'll ignore missing photos");
    say(4, day >= 2 && day <= 20 ? `If nothing's wrong with it, you stop saying yes after about ${day} days` : 'You get stricter the longer they wait', 'You are kinder to late requests', 'How much the number of days matters to you', "I'll ignore how late they ask");
    say(1, 'You go easier on repeat customers', 'You are stricter with repeat customers', 'Whether you treat repeat customers differently', "I'll treat repeat customers like everyone else");
    say(5, 'You get stricter as the amount grows', 'You are kinder on expensive orders', 'How much the amount matters to you', "I'll ignore the amount");
    return out.sort((a, b) => b.known - a.known || a.off - b.off || b.s - a.s);
  }
  const FACT = { 1: c => c.orders >= 3 ? 'they buy from you often' : c.orders === 1 ? "it's their first order" : "it's only their second order", 2: c => REASON[c.why].fault ? (c.photo ? 'their photo backs it up' : 'it looks like our fault') : 'nothing is wrong with it',
    3: c => "there's no photo", 4: c => c.days <= 7 ? `they asked within ${c.days} day${c.days === 1 ? '' : 's'}` : `they asked after ${c.days} days`, 5: c => c.amt <= 1100 ? "it's a small amount" : "it's a big amount" };
  const because = (m, c, yes) => { const x = feat(c); return [1, 2, 3, 4, 5].map(i => [m.w[i] * x[i] * (yes ? 1 : -1), i]).filter(a => a[0] > .12).sort((a, b) => b[0] - a[0]).slice(0, 3).map(a => FACT[a[1]](c)); };

  // ---------- one shop's Deputy ----------
  const LIMITS = { mode: 'act', each: 1500, day: 5000, sure: .8, sureBank: .95, checkEvery: 4, ifAway: 'proof' };
  const fresh = (limits = {}) => ({ limits: { ...LIMITS, ...limits }, data: [], mute: [], m: learn([]), spent: 0, balance: 24000, seen: {}, paid: {}, settled: 0, always: 0 });
  const relearn = S => { S.m = learn(S.data, S.mute); return S; };
  const teach = (S, c, y, n = 1) => { S.data.push({ x: feat(c), y, n, c }); return relearn(S); };
  const oneSided = S => !S.always && S.data.length >= 8 && new Set(S.data.map(d => d.y)).size < 2;
  // an answer that everything else she said points against, and that still doesn't fit after learning it: worth asking "was that a slip?"
  function odd(S) { let worst = .22, at = -1; if (S.data.length < 8) return at;
    S.data.forEach((d, i) => { const now = chance(S.m, d.x); if ((d.y ? now : 1 - now) > .5) return; const p = chance(learn(S.data.filter((_, j) => j !== i), S.mute), d.x), q = d.y ? p : 1 - p; if (q < worst) { worst = q; at = i; } }); return at; }
  // of 100 everyday requests, how many would it settle without her, inside her limits?
  const alone = S => oneSided(S) ? 0 : Math.round(100 * PRACTICE.filter(c => { if (needsPhoto(S, c)) return 0; const p = chance(S.m, feat(c)); return p >= S.limits.sure ? c.amt <= S.limits.each : p <= 1 - S.limits.sure && !REASON[c.why].fault; }).length / PRACTICE.length);

  // a photo would prove it and there isn't one: ask the customer before anything else, unless she told it to ignore photos
  const needsPhoto = (S, r) => REASON[r.why].proof && !r.photo && !S.mute.includes(3);

  // ---------- the decision ----------
  // to: done (settled) | list (tonight) | now (urgent) | customer (asked them for something) | merged.   step: the check that stopped it, 7 = passed all six
  function decide(S, r) {
    const L = S.limits, R = REASON[r.why], urgent = r.bank && r.bank.due <= 24, ask = urgent ? 'now' : 'list', soFar = { r, act: null, signs: [], why: [] };
    const end = (step, to, note, more) => ({ ...soFar, step, to, note, ...more });

    // 1 seen before?
    const key = (r.bank ? 'bank ' : 'shop ') + r.order;
    if (!r.asked) {
      if (S.seen[key]) return end(1, 'merged', `This is the same request as the one at ${S.seen[key]}. It won't be paid twice.`);
      S.seen[key] = r.at || 'an earlier time';
      if (r.bank && S.paid[r.order]) return end(1, 'done', 'You already refunded this, so I sent the bank the receipt.', { act: 'proof' });
    }
    // 2 does it need a person?
    if (R.person && !(r.why === 'other' && (r.signs || []).length)) return end(2, R.urgent ? 'now' : ask, R.person);
    if (r.human) return end(2, ask, 'They asked to talk to you.');
    // 3 any warning signs?
    const signs = [...(r.signs || [])]; if (S.seen[(r.bank ? 'shop ' : 'bank ') + r.order] && !signs.includes('both')) signs.push('both');
    if (signs.length) return end(3, ask, SIGN[signs[0]] + '.', { signs });
    // 4 what would she do?   5 am I sure enough?
    const g = guess(S, r), pc = Math.floor(100 * g.sure), bar = r.bank ? L.sureBank : L.sure, off = L.mode === 'off', suggest = L.mode === 'suggest';
    Object.assign(soFar, { p: g.p, sure: g.sure, pc, lean: g.y ? 'refund' : 'no', why: because(S.m, r, g.y) });
    if (oneSided(S)) return end(5, ask, "You've given the same answer every time, so I don't know where you draw the line.");
    if (needsPhoto(S, r) && !r.asked && !r.bank && !off && !suggest) return end(5, 'customer', "There's no photo of the problem yet.", { act: 'photo' });
    if (g.sure < bar) return end(5, ask, r.bank ? `I'm ${pc}% sure, and a bank claim needs ${Math.round(100 * bar)}%.` : `I'm only ${pc}% sure what you'd do.`);
    // 6 is it inside her limits?
    if (off) return end(6, ask, 'You paused me, so everything waits for you.');
    if (suggest) return end(6, ask, 'You asked me to only suggest for now.');
    if (!g.y) {
      if (R.fault) return end(6, ask, 'It may be our fault, so I never refuse this on my own.');
      return done(S, end(7, 'done', r.bank ? "I passed it to Razorpay's dispute agent with the proof." : 'I said no politely and told them how to reach you.', { act: r.bank ? 'fight' : 'no' }));
    }
    if (r.bank) return end(6, ask, "Giving in to a bank claim can't be undone, so it's your call.");
    if (r.cod) return end(6, ask, "They paid cash, so there's no online payment to send back.");
    if (r.old) return end(6, ask, "They paid more than six months ago, so it can't go back the usual way.");
    if (r.amt > L.each) return end(6, ask, `It's over your ₹${L.each.toLocaleString('en-IN')} limit for one refund.`);
    if (S.spent + r.amt > L.day) return end(6, ask, `It would go over the ₹${L.day.toLocaleString('en-IN')} you set for today.`);
    if (r.amt > S.balance) return end(6, 'now', 'Your Razorpay balance is too low to pay this.');
    S.spent += r.amt; S.balance -= r.amt; S.paid[r.order] = 1;                       // set aside at once, so two requests can't use the same rupee
    return done(S, end(7, 'done', 'The money leaves in 30 minutes, so you can still stop it.', { act: 'refund', hold: 30 }));
  }
  const done = (S, o) => { S.settled++; if (S.settled % S.limits.checkEvery === 0) o.check = 1; return o; };

  // ---------- what can happen afterwards ----------
  const undo = (S, o) => { S.spent -= o.r.amt; S.balance += o.r.amt; delete S.paid[o.r.order]; };
  // the bank bounces a refund: nothing was paid, so free the money and tell her
  const bounce = (S, o) => { undo(S, o); return { ...o, to: 'list', step: 6, act: null, check: 0, hold: 0, note: 'The bank sent the refund back, so the customer has not been paid. This needs you.' }; };
  // a bank deadline is about to pass and she hasn't answered. Silence loses automatically, so send the proof if she allowed it
  const timeout = (S, o) => ({ ...o, to: 'done', ...(S.limits.ifAway === 'proof' ? { act: 'sent', note: "You didn't answer and time was nearly up, so I sent the bank the proof we have. Silence would have lost it." } : { act: 'lost', note: 'Time ran out with no answer, so the bank gave the customer the money back.' }) });
  // her own decision. It learns from it, unless the request was suspicious, unusual or about a whole batch: those would teach it the wrong lesson
  const teachable = o => !o.signs.length && !REASON[o.r.why].person && !o.r.human && !o.r.group;
  function owner(S, o, y) { if (y && !o.r.cod) { S.balance -= o.r.amt * (o.r.group || 1); S.paid[o.r.order] = 1; } if (teachable(o)) teach(S, o.r, y); return teachable(o); }
  // she says a settled one was wrong: counts double. gone: the refund has already left and can't be pulled back
  function correct(S, o, gone) { const y = o.act === 'refund' ? 0 : 1; if (o.act === 'refund' && !gone) undo(S, o); if (o.act === 'no') { S.balance -= o.r.amt; S.paid[o.r.order] = 1; } teach(S, o.r, y, 2); return y; }

  return { REASON, SIGN, POOL, LIMITS, feat, learn, relearn, chance, guess, lessons, fresh, teach, oneSided, odd, alone, needsPhoto, decide, undo, bounce, timeout, teachable, owner, correct, nextCard, ordinary };
})();
if (typeof module !== 'undefined') module.exports = Deputy;
