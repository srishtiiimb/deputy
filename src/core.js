/* Deputy core: how it decides. There is no screen code here, so the app and the tests run exactly the same file.

   Every request goes through six checks, in this order:
     1 seen before?   2 does it need a person?   3 any warning signs?     plain rules
     4 what would this owner do?   5 am I sure enough?                    the AI
     6 is it inside the limits she set?                                   plain rules

   She has three answers, from least to most generous:  0 say no   .5 meet halfway   1 refund now                  */
const Deputy = (() => {

  // What customers ask for. fault: it may be the shop's fault. proof: a photo would show it.
  const REASON = {
    wrong:  { t: 'Wrong item sent', fault: 1, proof: 1 },
    stitch: { t: 'Stitching came loose', fault: 1, proof: 1 },
    bleed:  { t: 'Colour ran in the wash', fault: 1, proof: 1 },
    torn:   { t: 'Arrived torn', fault: 1, proof: 1 },
    late:   { t: 'Arrived too late' },                      // whose fault depends on the date the shop promised
    never:  { t: 'Never arrived', fault: 1 },
    size:   { t: "Doesn't fit" },
    mind:   { t: 'Changed their mind' },
    shade:  { t: 'Colour looks different' },
    rash:   { t: 'Skin reaction', person: 'Someone may be hurt, so this needs you.', urgent: 1 },
    legal:  { t: 'Legal threat', person: 'They mention consumer court, so this needs you.', urgent: 1 },
    other:  { t: 'Something new', person: "I haven't seen this kind of request before, so it's yours." }
  };
  const fault = c => c.why === 'late' ? +(c.by > 0) : REASON[c.why].fault || 0;      // by: days after the promised date. 0 means on time
  // When does a refund go out? If the shop got it wrong, now. If nothing is wrong with the item, it comes back first, because it can be sold again
  const onReturn = c => ['size', 'mind', 'shade'].includes(c.why) || c.why === 'late' && !fault(c);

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

  // ---------- the middle ground: when both "no" and "refund now" feel wrong ----------
  const inr = n => '₹' + n.toLocaleString('en-IN'), part = c => Math.round(c.amt * .3 / 10) * 10;
  const OFFER = {
    right:  { t: 'Send the right one', n: 'the right kurta', d: () => "It goes out today, and the wrong one comes back." },
    fresh:  { t: 'Send a new one', n: 'a new kurta', d: () => 'It goes out today, and the faulty one comes back.' },
    swap:   { t: 'Swap the size', n: 'a size swap', d: () => 'Their size goes out once this one comes back.' },
    style:  { t: 'Swap for another one', n: 'a swap for another one', d: () => 'They pick something else worth the same. This one comes back.' },
    credit: { t: 'Store credit', n: 'store credit', d: c => `They send it back and get ${inr(c.amt)} to spend in your shop.` },
    back:   { t: "Refund when it's back", n: "a refund once it's back", d: () => 'You pay only after you have the kurta again.' },
    part:   { t: 'Part refund', n: 'a part refund', d: c => `They keep it and get ${inr(part(c))} back. Nothing to return.` }
  };
  const KEEPS = ['right', 'fresh', 'swap', 'style', 'credit'];                                   // offers that keep the sale
  // the fair offers for this request, her usual one first. Never one that needs stock the shop doesn't have
  function offers(S, r) {
    const s = r.stock, all = { wrong: [s && 'right', 'back', 'credit'], torn: [s && 'fresh', 'back', 'part'], bleed: [s && 'fresh', 'part', 'back'], stitch: ['part', s && 'fresh', 'back'], size: [s && 'swap', 'credit', 'style'],
      shade: ['credit', 'style', 'part'], mind: ['credit', 'style'], late: fault(r) ? ['back', 'part', 'credit'] : ['credit', 'part', 'style'] }[r.why] || [];
    const list = all.filter(k => k && !((r.cod || r.old) && (k === 'back' || k === 'part')) && !(r.turned || []).includes(k)), like = S.likes[r.why];
    return list.includes(like) ? [like, ...list.filter(k => k !== like)] : list;
  }
  // ---------- when she needs to know more: questions, and what each answer would settle ----------
  // who: the customer, unless it says otherwise. photo: a yes brings a photo with it
  const ASK = {
    photo: { u: 'What the problem looks like', q: 'Can you send a photo of the problem?', d: 'If it shows the damage, refund. If they have none, say no.', photo: 1 },
    unworn: { u: "Whether it's unworn, with the tags on", q: 'Is it unworn, with the tags on?', d: 'If yes, you can sell it again. If no, that settles it.' },
    size: { u: 'Which size they need', q: 'Which size do you need?', d: "If it's in stock, a swap keeps the sale." },
    when: { u: 'When they needed it by', q: 'When did you need it by?', d: "If that was before the date you promised, the delay isn't yours." },
    wash: { u: 'How they washed it', q: 'How did you wash it?', d: "If it was cold water and it still ran, it's the dye." },
    altered: { u: 'Whether they washed or altered it', q: 'Have you washed or altered it?', d: "If not, it's our stitching." },
    packet: { u: 'Whether the packet was open when it came', q: 'Was the packet open or torn?', d: 'If yes, you can claim from the courier.' },
    bill: { u: 'Whose name is on the bill', q: 'Whose name is on the bill?', d: "If it isn't theirs, you packed the wrong one." },
    want: { u: 'Whether they still want the right one', q: 'Do you still want the one you ordered?', d: 'If yes, sending it keeps the sale.' },
    daylight: { u: 'How it looks in daylight', q: 'Can you send a photo in daylight?', d: "If it doesn't match your page, refund.", photo: 1 },
    reason: { u: "What they didn't like", q: "What didn't you like about it?", d: "If it's something you can fix, you may keep the sale." },
    proof: { u: 'Whether the photo is really theirs', q: "Can you send a new photo, with today's bill in it?", d: "An old photo can't do that." },
    video: { u: 'Whether the damage is real', q: 'Can you send a short video of it?', d: 'Harder to fake than a photo.' },
    neighbour: { u: 'Whether a neighbour or guard has it', q: 'Could a neighbour or guard have it?', d: "If it turns up, there's nothing to refund." },
    account: { u: 'Whether the account they paid from is open', q: 'Is the account you paid from still open?', d: 'If yes, the refund goes there and nowhere else.' },
    plain: { u: 'What is wrong with it', q: 'What is wrong with it?', d: 'A real customer can tell you in one line.' },
    both: { u: 'Whether the bank is already paying them', q: 'Have you asked your bank for it too?', d: "If yes, wait for the bank, so you don't pay twice." },
    courier: { u: 'Who took the parcel', q: 'Ask the courier who took the parcel', d: 'A name and a time settle it.', who: 'courier' },
    batch: { u: 'Whether the whole batch has the problem', q: 'Wash one from your own stock', d: 'If the colour runs, all five are right.', who: 'you' },
    health: { u: 'How they are now', q: 'How are you feeling now?', d: 'Their health comes first. Money can wait.' },
    washed: { u: 'Whether they washed it first', q: 'Did you wash it before wearing it?', d: 'Helps you find out what caused it.' },
    label: { u: 'Which batch it came from', q: 'Can you send a photo of the label?', d: 'Tells you which batch to check.' },
    right: { u: 'What they want from you', q: 'What would make this right for you?', d: 'You may be able to settle it today.' },
    call: { u: 'When you can speak to them', q: 'When is a good time to call you?', d: 'Quicker than writing back and forth.' },
    more: { u: 'What exactly happened', q: 'Can you tell me a little more?', d: "So you know what you're deciding." },
    payer: { u: 'Who paid for it', q: 'Who paid for this order?', d: 'A refund can only go back to them.' }
  };
  const FIT = { wrong: ['photo', 'bill', 'want'], torn: ['photo', 'packet', 'unworn'], stitch: ['photo', 'altered', 'unworn'], bleed: ['photo', 'wash', 'video'], late: ['unworn', 'when', 'call'], size: ['size', 'unworn', 'call'], mind: ['unworn', 'reason', 'call'], shade: ['daylight', 'unworn', 'reason'],
    never: ['courier', 'neighbour', 'call'], rash: ['health', 'washed', 'label'], legal: ['right', 'call', 'more'], other: ['more', 'payer', 'call'] };
  const FIND = { delivered: ['courier', 'neighbour', 'call'], repeat: ['video', 'reason', 'call'], reused: ['proof', 'video', 'packet'], edited: ['video', 'proof', 'call'], changed: ['video', 'proof', 'reason'], otherUpi: ['account', 'payer', 'call'], burst: ['batch', 'wash', 'photo'], both: ['both', 'call', 'more'], orders: ['plain', 'proof', 'call'] };
  const ask = k => k[0] === '~' ? { q: k.slice(1), d: 'You wrote this one yourself.' } : ASK[k];                         // ~ marks a question in her own words
  // the three best questions for this request. What she usually asks comes first. Never one she has just asked, or a photo she already has
  function asks(S, r, signs = r.signs || []) {
    const mine = signs.length ? {} : S.asks[r.why] || {}, usual = Object.keys(mine).sort((a, b) => mine[b] - mine[a]), used = (r.said || []).map(s => s.k);
    return [...new Set([...usual, ...(signs.length ? FIND[signs[0]] : FIT[r.why])])].filter(k => !used.includes(k) && !(k === 'photo' && r.photo && !signs.length)).slice(0, 3);
  }
  // she asked something. Remember it for this kind of request, unless the request was suspicious
  function asked(S, r, k, signs = r.signs || []) { if (!signs.length && !REASON[r.why].person) { const m = S.asks[r.why] = S.asks[r.why] || {}; m[k] = (m[k] || 0) + 1; } }
  // the answer goes back on the request. A photo counts as proof from then on
  const heard = (r, k, a) => ({ ...r, said: [...(r.said || []), { k, a }], photo: a && ask(k).photo ? 1 : r.photo });
  // what she always asks about this kind of request, so Deputy can ask before bringing it to her
  const usualAsk = (S, r) => { const m = S.asks[r.why]; if (!m || S.mute.includes(7) || (r.said || []).length) return null; const k = Object.keys(m).sort((a, b) => m[b] - m[a])[0]; return k === 'photo' && r.photo ? null : k; };

  // ---------- the owner's judgement: a small Bayesian model ----------
  // It only ever sees five things: repeat customer, whose fault, photo, days, amount. Never a name, a place or a language.
  // Six weights add up to how generous she would be. A seventh number is how wide her middle ground is.
  const PRIOR = [.1, .4, 1, 1, .8, .4, .6], VAR = 4, GAP = .35;
  const sig = z => 1 / (1 + Math.exp(-z)), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const feat = c => [1, c.orders >= 3 ? 1 : -1, fault(c) ? 1 : -1, REASON[c.why].proof && !c.photo ? -1 : 0, Math.log(6 / Math.min(Math.max(c.days, 1), 30)) / 1.1, Math.log(1100 / c.amt)];

  function inverse(A) {
    const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
    for (let i = 0; i < n; i++) {
      let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
      [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let j = 0; j < 2 * n; j++) M[i][j] /= d;
      for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; }
    }
    return M.map(r => r.slice(n));
  }

  // data: [{x, y, n}]. n is how much an answer counts (a correction counts double). mute: things the owner said to ignore.
  // Each answer is one or two yes/no facts: "refund" means past the upper line, "no" means below the lower line, "halfway" means between them.
  function learn(data, mute = []) {
    const m0 = PRIOR.map((v, i) => i < 6 && mute.includes(i) ? 0 : v), tight = PRIOR.map((_, i) => 1 / (i === 6 ? GAP : mute.includes(i) ? .004 : VAR));
    let w = [...m0], S;
    for (let it = 0; it < 16; it++) {
      const g = w.map((v, i) => (m0[i] - v) * tight[i]), H = w.map((_, i) => w.map((_, j) => i === j ? tight[i] : 0));
      const add = (u, y, n) => { const p = sig(dot(w, u)); for (let i = 0; i < 7; i++) { g[i] += n * (y - p) * u[i]; for (let j = 0; j < 7; j++) H[i][j] += n * p * (1 - p) * u[i] * u[j]; } };
      for (const { x, y, n = 1 } of data) {
        if (y === 1) add([...x, -1], 1, n); else if (y === 0) add([...x, 1], 0, n);
        else { add([...x, 1], 1, n); add([...x, -1], 0, n); const e = Math.exp(2 * w[6]); g[6] += n * 2 / (e - 1); H[6][6] += n * 4 * e / (e - 1) ** 2; }
      }
      S = inverse(H); const step = S.map(r => dot(r, g)); w = w.map((v, i) => v + step[i]); w[6] = Math.max(.05, w[6]);
    }
    return { w, S };
  }
  const spread = (m, u) => u.reduce((s, a, i) => s + a * dot(m.S[i], u), 0);
  const past = (m, u) => sig(dot(m.w, u) / Math.sqrt(1 + Math.PI * spread(m, u) / 8));    // less extreme where it has seen less
  const odds = (m, x) => { const yes = past(m, [...x, -1]), no = 1 - past(m, [...x, 1]); return { no, mid: Math.max(0, 1 - yes - no), yes }; };
  // It picks refund or no only when that's more likely than everything else together. Otherwise it starts in the middle, because
  // meeting halfway is never more than half a step from what she wanted. That is the answer with the smallest expected mistake.
  const guess = (S, c) => { const p = odds(S.m, feat(c)), y = p.yes > .5 ? 1 : p.no > .5 ? 0 : .5; return { y, p, sure: y === 1 ? p.yes : y ? p.mid : p.no }; };
  // How sure it must be. A wrong offer is half as bad as a wrong refund, so it may be wrong twice as often: 60% where a refund needs 80%.
  const bar = (S, y) => y === .5 ? 2 * S.limits.sure - 1 : S.limits.sure;

  // every request the teaching cards can draw from
  const POOL = [];
  for (const why of ['wrong', 'stitch', 'bleed', 'torn', 'late', 'size', 'mind', 'shade']) for (const by of why === 'late' ? [0, 3] : [undefined]) for (const orders of [1, 4]) for (const photo of REASON[why].proof ? [1, 0] : [0])
    for (const days of [1, 2, 4, 6, 9, 13, 20]) for (const amt of [449, 699, 999, 1499, 2199, 3200]) POOL.push({ why, by, orders, photo, days, amt });
  // An everyday mix of requests. ASSUMED, not measured: mostly size and taste, fewer faults, most people ask early.
  const MIX = { why: { size: 34, mind: 14, shade: 10, wrong: 12, torn: 9, stitch: 8, bleed: 7, late: 6 }, days: { 1: 22, 2: 20, 3: 16, 5: 14, 7: 10, 10: 8, 14: 6, 21: 4 }, amt: { 449: 12, 699: 22, 899: 22, 1199: 20, 1599: 14, 2299: 7, 3200: 3 } };
  const draw = (o, rnd) => { let t = rnd() * 100; for (const k in o) if ((t -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  const ordinary = (rnd = Math.random) => { const why = draw(MIX.why, rnd); return { why, days: +draw(MIX.days, rnd), amt: +draw(MIX.amt, rnd), orders: rnd() < .4 ? 4 : 1, photo: REASON[why].proof ? +(rnd() < .75) : 0, by: why === 'late' ? rnd() < .6 ? 3 : 0 : undefined }; };
  let z = 7; const fixed = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296), PRACTICE = [...Array(400)].map(() => ordinary(fixed));

  // ---------- which request to show next: the one whose answer would clear up the most doubt about everyday requests ----------
  const EVERYDAY = PRACTICE.slice(0, 120).map(feat), CARD = POOL.map(feat);
  function nextCard(S, used, recent = [], rnd = Math.random) {
    const m = S.m, far = []; for (const x of EVERYDAY) for (const s of [-1, 1]) { const u = [...x, s], p = past(m, u); far.push({ k: p * (1 - p), v: m.S.map(r => dot(r, u)) }); }
    const rank = CARD.map((x, i) => {
      if (used.has(i)) return [-1, i]; const up = [...x, -1], low = [...x, 1], pu = past(m, up), pl = past(m, low); let gain = 0;
      for (const [u, q] of [[up, pl * pu * (1 - pu)], [low, (1 - pu) * pl * (1 - pl)]]) { let t = 0; for (const f of far) t += f.k * dot(f.v, u) ** 2; gain += q * t / (1 + q * spread(m, u)); }
      return [gain * (recent.includes(POOL[i].why) ? .5 : 1), i]; });
    return rank.sort((a, b) => b[0] - a[0])[Math.floor(rnd() * 4)][1];
  }

  // ---------- what it learned, in plain words ----------
  function lessons(S) {
    const { w, S: V } = S.m, mute = S.mute, sd = V.map((r, i) => Math.sqrt(r[i])), out = [], a = w[0] - w[2], t = Math.max(w[4], .01), half = S.data.filter(d => d.y === .5);
    const until = k => Math.round(6 * Math.exp(1.1 * (a + k) / t)), stop = until(0), yes = until(-w[6]), no = until(w[6]);
    const late = half.length > 1 && yes >= 1 && no <= 25 && no - yes > 1 ? `If nothing's wrong with it, you refund for about ${yes} day${yes === 1 ? '' : 's'} and say no after about ${no}` : stop >= 2 && stop <= 20 ? `If nothing's wrong with it, you stop saying yes after about ${stop} days` : 'You get stricter the longer they wait';
    // only claims a pattern when the answers really show one. Otherwise it says it can't tell yet
    const say = (i, hi, lo, yet, off) => { const s = Math.abs(w[i]) / sd[i], known = s > 1 && Math.abs(w[i]) > .3, muted = mute.includes(i); out.push({ i, off: muted, known: muted || known, s: known ? s : 0, t: muted ? off : !known ? yet : w[i] > 0 ? hi : lo }); };
    say(2, "You usually pay when it looks like the shop's fault", "It being the shop's fault doesn't win you over", "Whether the shop being at fault changes your answer", "I'll ignore whose fault it is");
    say(3, 'You want to see a photo of the damage', "You don't need a photo to believe them", 'How much a missing photo matters to you', "I'll ignore missing photos");
    say(4, late, 'You are kinder to late requests', 'How much the number of days matters to you', "I'll ignore how late they ask");
    say(1, 'You go easier on repeat customers', 'You are stricter with repeat customers', 'Whether you treat repeat customers differently', "I'll treat repeat customers like everyone else");
    say(5, 'You get stricter as the amount grows', 'You are kinder on expensive orders', 'How much the amount matters to you', "I'll ignore the amount");
    if (half.length > 1) { const n = {}; half.forEach(d => { if (d.offer) n[d.offer] = (n[d.offer] || 0) + 1; }); const top = Object.keys(n).sort((p, q) => n[q] - n[p])[0], off = mute.includes(6);
      out.push({ i: 6, off, known: true, s: 9, t: off ? "I won't make offers on my own" : `You often meet people halfway${top ? `, usually with ${OFFER[top].n}` : ''}` }); }
    const know = Object.entries(S.asks).map(([w, m]) => [Object.values(m).reduce((p, q) => p + q, 0), w, Object.keys(m).sort((p, q) => m[q] - m[p])[0]]).sort((p, q) => q[0] - p[0])[0], quiet = mute.includes(7);
    if (know) out.push({ i: 7, off: quiet, known: true, s: 8, t: quiet ? "I won't ask customers anything on my own" : `For “${REASON[know[1]].t.toLowerCase()}”, you ask “${ask(know[2]).q}” So I'll ask it first` });
    return out.sort((p, q) => q.known - p.known || p.off - q.off || q.s - p.s);
  }
  const plural = n => `${n} day${n === 1 ? '' : 's'}`;
  const FACT = { 1: c => c.orders >= 3 ? 'they buy from you often' : c.orders === 1 ? "it's their first order" : "it's only their second order",
    2: c => c.why === 'late' ? c.by > 0 ? `it came ${plural(c.by)} after the date you promised` : 'it came by the date you promised' : fault(c) ? c.photo ? 'their photo backs it up' : 'it looks like our fault' : 'nothing is wrong with it',
    3: () => "there's no photo", 4: c => c.days <= 7 ? `they asked within ${plural(c.days)}` : `they asked after ${c.days} days`, 5: c => c.amt <= 1100 ? "it's a small amount" : "it's a big amount" };
  // the reasons behind an answer. For an offer: the best reason on each side
  function because(m, c, y) {
    const x = feat(c), pull = [1, 2, 3, 4, 5].map(i => [m.w[i] * x[i], i]).filter(a => Math.abs(a[0]) > .12), side = s => pull.filter(a => a[0] * s > 0).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).map(a => FACT[a[1]](c));
    return y === .5 ? { but: [side(1)[0], side(-1)[0]].filter(Boolean) } : { and: side(y ? 1 : -1).slice(0, 3) };
  }

  // ---------- one shop's Deputy ----------
  const LIMITS = { mode: 'act', each: 1500, day: 5000, sure: .8, sureBank: .95, checkEvery: 4, ifAway: 'proof' };
  const fresh = (limits = {}) => ({ limits: { ...LIMITS, ...limits }, data: [], mute: [], likes: {}, asks: {}, m: learn([]), spent: 0, kept: 0, balance: 24000, seen: {}, paid: {}, settled: 0, always: 0 });
  const relearn = S => { S.m = learn(S.data, S.mute); return S; };
  const teach = (S, c, y, n = 1, offer) => { S.data.push({ x: feat(c), y, n, c, offer }); if (offer) S.likes[c.why] = offer; return relearn(S); };
  const oneSided = S => !S.always && S.data.length >= 8 && new Set(S.data.map(d => d.y)).size < 2;
  // an answer that everything else she said points against, and that still doesn't fit after learning it: worth asking "was that a slip?"
  function odd(S) { let worst = .12, at = -1; if (S.data.length < 8) return at; const as = (p, y) => y ? p.yes : p.no;
    S.data.forEach((d, i) => { if (d.y === .5 || as(odds(S.m, d.x), d.y) > .5) return; const p = odds(learn(S.data.filter((_, j) => j !== i), S.mute), d.x); if (as(p, d.y) < worst && as(p, 1 - d.y) > .65) { worst = as(p, d.y); at = i; } }); return at; }
  // a photo would prove it and there isn't one: ask the customer before anything else, unless she told it to ignore photos
  const needsPhoto = (S, r) => REASON[r.why].proof && !r.photo && !S.mute.includes(3);
  // would it settle this everyday request on its own, inside her limits?
  function settles(S, c, g = guess(S, c)) { if (needsPhoto(S, c) || g.sure < bar(S, g.y)) return 0; return +(g.y === 0 ? !fault(c) : c.amt <= S.limits.each && !(g.y === .5 && S.mute.includes(6))); }
  const alone = S => oneSided(S) ? 0 : Math.round(100 * PRACTICE.filter(c => settles(S, c)).length / PRACTICE.length);

  const view = (S, r, g = guess(S, r), need = bar(S, g.y)) => ({ y: g.y, sure: g.sure, pc: Math.floor(100 * g.sure), need, offer: g.y === .5 ? offers(S, r)[0] : null, lean: g.y === 1 ? 'refund' : g.y ? 'offer' : 'no', why: because(S.m, r, g.y) });

  // ---------- the decision ----------
  // to: done (settled) | list (tonight) | now (urgent) | customer (asked them for something) | merged.   step: the check that stopped it, 7 = passed all six
  function decide(S, r) {
    const L = S.limits, R = REASON[r.why], urgent = r.bank && r.bank.due <= 24, her = urgent ? 'now' : 'list', soFar = { r, act: null, signs: [], why: {} };
    const end = (step, to, note, more) => ({ ...soFar, step, to, note, ...more });
    // before something unclear goes to her, ask the customer what she always asks about this kind of request
    const bring = (step, note) => { const k = !r.bank && L.mode === 'act' && usualAsk(S, r); return k ? end(step, 'customer', `You always ask “${ask(k).q}”`, { act: 'ask', k }) : end(step, her, note); };

    // 1 seen before?
    const key = (r.bank ? 'bank ' : 'shop ') + r.order;
    if (!r.asked) {
      if (S.seen[key]) return end(1, 'merged', `This is the same request as the one at ${S.seen[key]}. It won't be paid twice.`);
      S.seen[key] = r.at || 'an earlier time';
      if (r.bank && S.paid[r.order]) return end(1, 'done', 'You already refunded this, so I sent the bank the receipt.', { act: 'proof' });
    }
    // 2 does it need a person?
    if (R.person && !(r.why === 'other' && (r.signs || []).length)) return end(2, R.urgent ? 'now' : her, R.person);
    if (r.human) return end(2, her, 'They asked to talk to you.');
    // 3 any warning signs?
    const signs = [...(r.signs || [])]; if (S.seen[(r.bank ? 'shop ' : 'bank ') + r.order] && !signs.includes('both')) signs.push('both');
    if (signs.length) return end(3, her, SIGN[signs[0]] + '.', { signs });
    // 4 what would she do?   5 am I sure enough?
    let g = guess(S, r); if (r.bank) { const yes = g.p.yes >= g.p.no; g = { ...g, y: +yes, sure: yes ? g.p.yes : g.p.no }; }            // a bank claim is fight or give back, nothing in between
    const pc = Math.floor(100 * g.sure), need = r.bank ? L.sureBank : bar(S, g.y), off = L.mode === 'off', suggest = L.mode === 'suggest', offer = g.y === .5 ? offers(S, r)[0] : null;
Object.assign(soFar, view(S, r, g, need));
    if (oneSided(S)) return end(5, her, "You've given the same answer every time, so I don't know where you draw the line.");
    if (needsPhoto(S, r) && !r.asked && !r.bank && !off && !suggest) return end(5, 'customer', "There's no photo of the problem yet.", { act: 'photo' });
    if (!r.bank && (g.sure < need || g.y === .5 && !offer)) return bring(5, `I'm only ${pc}% sure what you'd do.`);
    if (g.sure < need) return end(5, her, r.bank ? `I'm ${pc}% sure, and a bank claim needs ${Math.round(100 * need)}%.` : `I'm only ${pc}% sure what you'd do.`);
    // 6 is it inside her limits?
    if (off) return end(6, her, 'You paused me, so everything waits for you.');
    if (suggest) return end(6, her, 'You asked me to only suggest for now.');
    if (!g.y) {
      if (fault(r)) return end(6, her, 'It may be our fault, so I never refuse this on my own.');
      return done(S, end(7, 'done', r.bank ? "I passed it to Razorpay's dispute agent with the proof." : 'I said no politely and told them how to reach you.', { act: r.bank ? 'fight' : 'no' }));
    }
    if (r.bank) return end(6, her, "Giving in to a bank claim can't be undone, so it's your call.");
    if (r.amt > L.each) return end(6, her, `It's over your ${inr(L.each)} limit for one request.`);
    if (g.y === .5) {
      if (S.mute.includes(6)) return end(6, her, 'You told me not to make offers on my own.');
      const cost = offer === 'part' ? part(r) : 0; if (S.spent + cost > L.day) return end(6, her, `It would go over the ${inr(L.day)} you set for today.`); S.spent += cost; S.balance -= cost;
      return done(S, end(7, 'done', fault(r) ? 'They can choose their money back instead if they prefer.' : 'If they turn it down, it comes to you.', { act: 'offer' }));
    }
    if (r.cod) return end(6, her, "They paid cash, so there's no online payment to send back.");
    if (r.old) return end(6, her, "They paid more than six months ago, so it can't go back the usual way.");
    if (S.spent + r.amt > L.day) return end(6, her, `It would go over the ${inr(L.day)} you set for today.`);
    if (r.amt > S.balance) return end(6, 'now', 'Your Razorpay balance is too low to pay this.');
    S.spent += r.amt; S.balance -= r.amt; S.paid[r.order] = 1;                       // set aside at once, so two requests can't use the same rupee
    return done(S, onReturn(r) ? end(7, 'done', 'The kurta comes back first. The money goes once you have it.', { act: 'refund' }) : end(7, 'done', 'The money leaves in 30 minutes, so you can still stop it.', { act: 'refund', hold: 30 }));
  }
  const done = (S, o) => { S.settled++; if (S.settled % S.limits.checkEvery === 0) o.check = 1; return o; };

  // ---------- what can happen afterwards ----------
  // the customer answers an offer. A yes can keep the sale, a no comes to her
  function reply(S, o, yes) { if (yes) { if (KEEPS.includes(o.offer)) S.kept += o.r.amt; return Object.assign(o, { reply: 1 }); }
    if (o.offer === 'part') { S.spent -= part(o.r); S.balance += part(o.r); } o.r.turned = [o.offer]; return Object.assign(o, { reply: 0, to: 'list', step: 6, check: 0, note: `They turned down ${OFFER[o.offer].n} and want their money.` }); }
  const undo = (S, o) => { S.spent -= o.r.amt; S.balance += o.r.amt; delete S.paid[o.r.order]; };
  // the bank bounces a refund: nothing was paid, so free the money and tell her
  const bounce = (S, o) => { undo(S, o); return { ...o, to: 'list', step: 6, act: null, check: 0, hold: 0, note: 'The bank sent the refund back, so the customer has not been paid. This needs you.' }; };
  // a bank deadline is about to pass and she hasn't answered. Silence loses automatically, so send the proof if she allowed it
  const timeout = (S, o) => ({ ...o, to: 'done', ...(S.limits.ifAway === 'proof' ? { act: 'sent', note: "You didn't answer and time was nearly up, so I sent the bank the proof we have. Silence would have lost it." } : { act: 'lost', note: 'Time ran out with no answer, so the bank gave the customer the money back.' }) });
  // her own decision. It learns from it, unless the request was suspicious, unusual or about a whole batch: those would teach it the wrong lesson
  const teachable = o => !o.signs.length && o.reply === undefined && !REASON[o.r.why].person && !o.r.human && !o.r.group;
  function owner(S, o, y, k) { if (y === 1 && !o.r.cod) { S.balance -= o.r.amt * (o.r.group || 1); S.paid[o.r.order] = 1; } const ok = teachable(o); if (ok) teach(S, o.r, y, 1, y === .5 ? k : undefined); return ok; }
  // she says a settled one was wrong, and what it should have been: counts double. gone: the refund has already left and can't be pulled back
  function correct(S, o, y, gone) { if (o.act === 'refund' && !gone) undo(S, o); if (o.act !== 'refund' && y === 1) { S.balance -= o.r.amt; S.paid[o.r.order] = 1; } teach(S, o.r, y, 2, y === .5 ? offers(S, o.r)[0] : undefined); }

  return { REASON, SIGN, OFFER, ASK, KEEPS, part, POOL, LIMITS, fault, onReturn, offers, ask, asks, asked, heard, usualAsk, view, feat, learn, relearn, odds, guess, bar, lessons, fresh, teach, oneSided, odd, settles, alone, needsPhoto, decide, reply, undo, bounce, timeout, teachable, owner, correct, nextCard, ordinary };
})();
if (typeof module !== 'undefined') module.exports = Deputy;
