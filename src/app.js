/* Screens. Every decision shown here is made by core.js. This file only draws it and listens for taps. */
{
  const D = Deputy, $ = (q, el = document) => el.querySelector(q), app = $('#app'), lab = $('#lab'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';'), inr = n => '₹' + Math.round(n).toLocaleString('en-IN'), I = Art.icon;
  const clock = m => `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(Math.floor(m % 60)).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`, days = n => `${n} day${n === 1 ? '' : 's'}`;
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), cap = s => s && s[0].toUpperCase() + s.slice(1);
  const TEACH = 8, TOTAL = 12, EACH = [500, 750, 1000, 1500, 2000, 3000, 5000], DAY = [1000, 2000, 3000, 5000, 8000, 12000, 20000];
  let S, U, timer, busy = 0, shown = 0;
  const reset = () => { clearTimeout(timer); busy = 0; S = D.fresh(); U = { view: 'start', asked: [], used: [], todo: [], feed: [], queue: [], wait: [], ms: 0, n: 0, tries: {} }; };

  // ---------- pieces used on several screens ----------
  const facts = c => [c.bank ? '' : `${days(c.days)} after delivery`, c.group ? 'All the same kurta' : c.orders === 1 ? 'First order' : `${nth(c.orders)} order`, D.REASON[c.why].proof && !c.photo ? 'No photo sent' : ''].filter(Boolean);
  const tag = (c, extra = '', live = 1) => `<div class="hang${live ? ' live' : ''}"><article class="tag"><div class="pic">${Art.kurta(c.look)}${c.photo ? `<figure>${Art.photo(c.look, c.why)}<figcaption>${c.group ? 'Their photos' : 'Their photo'}</figcaption></figure>` : ''}</div>
    <div class="say"><h2><span>${D.REASON[c.why].t}</span> <b>${inr(c.amt * (c.group || 1))}</b></h2><p class="msg">${c.bank ? '' : '“'}${esc(c.msg)}${c.bank ? '' : '”'}</p><ul class="facts">${facts(c).map(f => `<li>${f}</li>`).join('')}</ul>${extra}</div></article><b class="stamp yes">${c.bank ? 'Give back' : 'Refund'}</b><b class="stamp no">${c.bank ? 'Fight it' : D.REASON[c.why].person ? "I'll call" : 'No'}</b></div>`;
  const pair = (no, yes) => `<div class="pair"><button class="no" data-do="no">${no}</button><button class="yes" data-do="yes">${yes}</button></div>`;
  const row = (r, yes, no) => [r[0], r[1] ? yes : no];
  // the six checks a request went through, and where it stopped
  function trace(o) {
    const q = [['Seen it before?', 'No'], ['Does it need a person?', 'No'], ['Any warning signs?', 'None'], ['What would you do?', o.lean === 'refund' ? 'Refund' : 'Say no', 1], ['Am I sure enough?', `${o.pc}%, yes`, 1], ['Is it inside your limits?', 'Yes']];
    const halt = { 1: 'Yes', 2: 'Yes', 3: 'Yes', 5: o.act === 'photo' ? 'Not without a photo' : D.oneSided(S) || !o.pc ? 'No' : `${o.pc}%, no`, 6: 'No' };
    return `<ol class="trace">${q.map(([t, ok, ai], i) => { const k = i + 1, c = k < o.step ? 'ok' : k === o.step ? 'stop' : 'wait'; return `<li class="${c}">${c === 'ok' ? I.yes : c === 'stop' ? I.no : I.wait}<span>${t}</span><b>${c === 'ok' ? ok : c === 'stop' ? halt[k] : ''}</b><i>${ai ? 'AI' : 'rule'}</i></li>`; }).join('')}</ol>`;
  }
  const WENT = { refund: 'Refunded', no: 'Said no, politely', fight: 'Fighting the bank claim', proof: 'Sent the bank your receipt', sent: 'Sent the bank the proof', lost: 'Lost. Nobody answered in time' };
  const where = o => o.you ? o.you : o.to === 'done' ? WENT[o.act] : { list: 'Saved for tonight', now: 'Needs you now', customer: 'Asked them for a photo', merged: 'Already on it' }[o.to];
  const reason = o => (o.r.asked ? 'The photo came. ' : '') + (o.to === 'done' && o.why.length && !['sent', 'lost'].includes(o.act) ? cap(join(o.why)) + '.' : o.note);
  const lean = o => o.pc ? `<p class="lean">I'd ${o.lean === 'refund' ? 'refund this' : 'say no'}${o.pc < 80 ? `, but I'm only ${o.pc}% sure` : `. I'm ${o.pc}% sure`}.</p>` : '';
  const why = o => o.signs.length || o.step === 2 || o.step === 6 && S.limits.mode === 'act' ? `<p class="warn">${I.warn}<span>${o.note}</span></p>${o.signs.length || o.step === 2 ? '' : lean(o)}` : lean(o);
  function toast(t) { const el = $('#toast'); el.textContent = t; el.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 2600); }
  const hush = () => { clearTimeout(toast.t); $('#toast').className = ''; };
  const go = (view, more) => { Object.assign(U, { view }, more); hush(); draw(); const h = $('h1', app); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };

  // ---------- the screens ----------
  const VIEW = {
    start: () => `<section class="start">${Art.line()}<div class="words"><h1>Refunds, decided the way you would</h1><p>You run a small kurta shop on your own. Show me how you'd handle 12 refund requests, and I'll take the easy ones off your hands.</p>
      <button class="go" data-do="teach">Show me the first one</button><button class="link" data-do="sample">Skip ahead with sample answers</button><button class="link small" data-do="lab">Try to trick it</button><p class="fine">A concept by Srishti Chaudhary, not a Razorpay product. The shop, customers and money are made up. The learning is real.</p></div></section>`,

    teach: () => { const k = U.asked.length, g = U.card.guess;
      return `<section class="teach"><header><ol class="stitch" aria-label="Request ${k + 1} of ${TOTAL}">${[...Array(TOTAL)].map((_, i) => { const a = U.asked[i]; return `<li class="${a ? a.hit === 0 ? 'miss' : a.hit ? 'hit' : 'done' : i === k ? 'now' : ''}"></li>`; }).join('')}</ol>${k ? '<button class="link" data-do="undo">Undo</button>' : ''}</header>
      <h1>${g ? "I've written down my guess. What would you do?" : k ? 'What would you do?' : 'A customer wants their money back. What would you do?'}</h1><div class="table">${tag(U.card)}</div>${pair('Say no', 'Refund')}
      <p class="meter">${k < 2 ? 'Swipe the tag, or use the buttons.' : `So far I could settle <b>${D.alone(S)} of 100</b> on my own.`}</p></section>`; },

    lessons: () => { const L = D.lessons(S.m, S.mute), know = L.filter(l => l.known), yet = L.filter(l => !l.known), g = U.asked.filter(a => a.hit !== undefined), hit = g.filter(a => a.hit).length, o = U.kept ? -1 : D.odd(S), one = D.oneSided(S);
      const NEVER = ['Refuse an item that may be faulty', 'Give in to a bank claim', 'Pay when I see a warning sign', 'Send money to a different account', 'Judge anyone by name, place or language. I never see those'];
      return `<section class="read"><header class="band"><h1>Here's how you decide</h1><p>${g.length ? `I guessed ${hit} of your last ${g.length} answers right. ` : ''}Tap anything that isn't you, and I'll stop using it.</p></header><div class="scroll">
      ${one ? `<div class="ask"><h2>You gave the same answer all ${S.data.length} times</h2><p>So I can't tell where you draw the line.</p><div class="two"><button data-do="always">That's my rule</button><button data-do="harder">Show me harder ones</button></div></div>` : ''}
      ${!know.length && !one ? "<p class=\"sum\">I haven't found a clear pattern yet, so I'll ask you about most requests at first.</p>" : ''}<ul class="rules">${know.map(l => `<li><button data-do="mute" data-i="${l.i}" aria-pressed="${!l.off}"><span>${l.t}</span><em>${l.off ? 'Not me' : `${I.yes}That's me`}</em></button></li>`).join('')}</ul>
      ${yet.length ? `<p class="yet"><b>Still learning:</b> ${join(yet.map(l => l.t[0].toLowerCase() + l.t.slice(1)))}.</p>` : ''}
      ${o >= 0 ? (() => { const d = S.data[o], c = d.c; return `<div class="ask"><h2>One answer surprised me</h2><p>You ${d.y ? 'refunded' : 'said no to'} “${D.REASON[c.why].t.toLowerCase()}”, ${inr(c.amt)}, ${days(c.days)} after delivery${D.REASON[c.why].proof ? c.photo ? ', with a photo' : ', without a photo' : ''}. Everything else you told me points the other way. Was it a slip?</p><div class="two"><button data-do="keep">No, keep it</button><button data-do="flip" data-i="${o}">Yes, change it</button></div></div>`; })() : ''}
      <h2>What I'll never do on my own</h2><ul class="never">${NEVER.map(t => `<li>${I.no}<span>${t}</span></li>`).join('')}</ul></div><footer><button class="go" data-do="limits">Set the limits</button></footer></section>`; },

    limits: () => { const L = S.limits, n = D.alone(S), step = (k, t, v) => `<div class="step"><span>${t}</span><div><button data-do="less" data-k="${k}" aria-label="Lower">${I.wait}</button><output>${inr(v)}</output><button data-do="more" data-k="${k}" aria-label="Higher"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg></button></div></div>`;
      return `<section class="read"><header class="band"><h1>How far can I go?</h1><p>You can change these any time, or pause me with one tap.</p></header><div class="scroll">${step('each', 'Most I can refund in one go', L.each)}${step('day', 'Most I can refund in a day', L.day)}
      <div class="step wide"><label for="sure">How sure I must be before I act</label><output id="sureOut">${Math.round(L.sure * 100)}%</output><input id="sure" type="range" min="70" max="95" step="5" value="${Math.round(L.sure * 100)}"></div>
      <p class="sum" id="sum">With these limits I'd settle <b>${n} of every 100</b> everyday requests and ask you about the rest.</p>
      <p class="bank">Bank claims always need 95%. If a deadline is about to pass and you haven't answered:</p><div class="two pick" role="group" aria-label="If a bank deadline is about to pass"><button data-do="away" data-v="proof" aria-pressed="${L.ifAway === 'proof'}">Send the proof we have</button><button data-do="away" data-v="wait" aria-pressed="${L.ifAway !== 'proof'}">Leave it to me</button></div></div>
      <footer class="both"><button class="go" data-do="day" data-v="act">Start within these limits</button><button class="alt" data-do="day" data-v="suggest">Only suggest for now</button></footer></section>`; },

    day: () => `<section class="day"><header><div><h1 id="clock">${clock(U.now)}</h1><button class="pill" data-do="pause">${S.limits.mode === 'off' ? `${I.play}Resume` : `${I.pause}Pause`}</button></div><div id="cap"></div></header><ol class="feed" id="feed"></ol><footer><button class="alt" data-do="skip">Skip to the evening</button></footer></section>`,

    urgent: () => { const o = U.on, r = o.r, two = r.bank ? ['Fight it', 'Give it back'] : ["I'll call them", 'Refund'];
      return `<section class="urgent"><h1>${r.bank ? `Answer the bank by ${r.bank.by}` : 'Someone may be hurt'}</h1><p class="lead">${r.bank ? 'This customer asked their bank for the money back. If nobody answers in time, you lose it.' : "I don't decide anything about health. This needs you."}</p><div class="table">${tag(r, r.bank ? why(o) : '')}</div>${U.sure ? `<div class="sure"><p>This can't be undone. Give back ${inr(r.amt)}?</p>${pair('Go back', 'Yes, give it back')}</div>` : pair(...two) + `<button class="link" data-do="later">${r.bank ? 'Not now' : 'Decide tonight'}</button>`}</section>`; },

    batch: () => `<section class="read night"><header class="band"><h1>I'm sure about ${U.batch.length}</h1><p>Here's what I'd do. Tap one to change it, then approve them together.</p></header><div class="scroll"><ul class="log">${U.batch.map((o, i) => `<li><button class="line" data-do="swap" data-i="${i}">${Art.swatch(o.r.look)}<span><b>${D.REASON[o.r.why].t}, ${inr(o.r.amt)}</b><small>${cap(join(o.why))}.</small></span><em class="${o.pick ? 'yes' : 'no'}">${o.pick ? 'Refund' : 'Say no'}</em></button></li>`).join('')}</ul></div><footer><button class="go" data-do="approve">Approve all ${U.batch.length}</button></footer></section>`,

    list: () => { const o = U.todo[U.at], r = o.r; return `<section class="list"><header><h1>${U.at ? '' : '7 pm. '}${U.todo.length - U.at === 1 ? 'One' : U.todo.length - U.at} ${U.at ? 'left' : U.todo.length === 1 ? 'needs you' : 'need you'}</h1></header><div class="table">${tag(r, why(o))}</div>${U.sure ? `<div class="sure"><p>This can't be undone. Give back ${inr(r.amt)}?</p>${pair('Go back', 'Yes, give it back')}</div>` : r.group ? pair('Say no to all', `Refund all ${r.group}`) : r.bank ? pair('Fight it', 'Give it back') : D.REASON[r.why].person ? pair("I'll call them", 'Refund') : pair('Say no', 'Refund')}</section>`; },

    end: () => { const mine = U.feed.filter(o => o.to === 'done' && !o.you), other = U.feed.filter(o => ['merged', 'customer'].includes(o.to)), yours = U.feed.filter(o => o.you), now = D.alone(S), sec = Math.max(1, Math.round(U.ms / 1000)), order = [...mine].sort((a, b) => (b.check || 0) - (a.check || 0) || b.at - a.at);
      return `<section class="read night"><header class="band"><h1>I handled ${U.feed.length - yours.length} of ${U.feed.length}</h1><p>You decided ${yours.length}, and it took you ${sec} second${sec === 1 ? '' : 's'}.${now > U.before ? ` This morning I could settle ${U.before} of 100 on my own. Now it's ${now}.` : ''}</p></header><div class="scroll">
      ${mine.length ? `<h2>Check my work</h2><p class="hint">Open one to see why. If I got it wrong, tell me and I'll learn from it.</p><ul class="log">${order.map(o => item(o)).join('')}</ul>` : ''}
      ${other.length ? `<h2>No need to ask you</h2><ul class="log">${other.map(o => item(o)).join('')}</ul>` : ''}${yours.length ? `<h2>You decided</h2><ul class="log">${yours.map(o => item(o)).join('')}</ul>` : ''}<p class="hint" style="margin-top:18px">Testing this for someone?</p><button class="alt" data-do="copy">Copy my result</button></div>
      <footer class="both"><button class="go" data-do="lab">Try to trick me</button><button class="alt" data-do="again">Start again</button></footer></section>`; },

    lab: () => `<section class="read night"><header class="band back"><button class="pill" data-do="home">${I.back}Back</button></header><div class="scroll">${labHtml()}</div></section>`
  };
  function item(o) { const left = o.act === 'refund' && U.now >= o.at + 30, mine = o.to === 'done' && !o.you, open = U.open === o.id;
    return `<li class="${open ? 'open' : ''}"><button class="line" data-do="open" data-i="${o.id}" aria-expanded="${open}">${Art.swatch(o.r.look)}<span><b>${D.REASON[o.r.why].t}, ${inr(o.r.amt * (o.r.group || 1))}</b><small>${o.fixed ? o.fixed : o.act === 'refund' && !left ? `Refund leaves at ${clock(o.at + 30)}` : where(o)}${o.check && !o.fixed ? '. Worth a check' : ''}</small></span><time>${clock(o.at)}</time></button>
      ${open ? `<div class="more"><p class="msg">${o.r.bank ? '' : '“'}${esc(o.r.msg)}${o.r.bank ? '' : '”'}</p><p>${reason(o)}</p>${trace(o)}${o.said ? `<p class="told">${o.said}</p>` : ''}${mine && !o.fixed && (o.act === 'refund' || o.act === 'no') ? `<button class="alt" data-do="wrong" data-i="${o.id}">${o.act === 'refund' && !left ? 'Stop it, that was wrong' : 'That was wrong'}</button>` : ''}</div>` : ''}</li>`; }

  const UNTIL = { list: "Saved for tonight's list", now: 'Alerts her right away', customer: 'Asks the customer for a photo', merged: 'Joined with the first request' };
  const result = (o, read) => `<div class="more">${read ? `<p class="hint">I read this as: ${D.REASON[o.r.why].t.toLowerCase()}, ${days(o.r.days)} after delivery, ${inr(o.r.amt)}${D.REASON[o.r.why].proof ? o.r.photo ? ', with a photo' : ', no photo' : ''}.</p>` : `<p class="msg">${o.r.bank ? '' : '“'}${esc(o.r.msg)}${o.r.bank ? '' : '”'}</p>`}${trace(o)}<p class="went"><b>${o.to === 'done' ? WENT[o.act] : UNTIL[o.to]}.</b> ${o.note}${o.act === 'refund' ? '' : ''}</p></div>`;
  const count = Shop.TRICKS.reduce((s, g) => s + g[1].length, 0);
  function labHtml() {
    return `<h2 class="big">Try to trick it</h2><p>${count} ways a refund can go wrong. Tap one to see which check catches it.</p>
      <form data-form="own"><label for="own${U.view === 'lab' ? 'M' : ''}">Or write a refund request the way a customer would</label><textarea id="own${U.view === 'lab' ? 'M' : ''}" rows="2" maxlength="300" placeholder="Kurta ka colour nikal gaya, 2 din pehle aaya tha">${esc(U.own || '')}</textarea><button class="go">Send it</button></form>${U.ownOut ? result(U.ownOut, 1) : ''}
      ${Shop.TRICKS.map(([g, list], a) => `<h3>${g}</h3><ul class="tricks">${list.map((k, b) => { const id = a + '-' + b, o = U.tries[id]; return `<li class="${o ? 'open' : ''}"><button data-do="trick" data-i="${id}" aria-expanded="${!!o}"><span>${k.t}</span></button>${o ? result(o) : ''}</li>`; }).join('')}</ul>`).join('')}
      <p class="hint">These run on sample answers, so they always behave the same way. Your own message uses your answers once you've given 12. In this prototype simple word matching reads messages, and warning signs arrive already marked. A real one would use a language model, the courier, the payment record and a photo check.</p>`;
  }
  function draw() { app.innerHTML = VIEW[U.view](); if (U.view === 'day') { paintCap(); $('#feed').innerHTML = U.feed.map(feedRow).join(''); } if (U.view !== 'lab') drawLab(); shown = performance.now(); }
  const drawLab = () => { const y = lab.scrollTop; lab.innerHTML = labHtml(); lab.scrollTop = y; };

  // ---------- teaching ----------
  function deal() { const k = U.asked.length, last = U.asked.slice(-2).map(a => a.card.why); let c, guess;
    if (k < TEACH || U.extra) { const i = D.nextCard(S, new Set(U.used), last); U.used.push(i); c = D.POOL[i]; }
    else { do c = D.ordinary(); while (U.asked.some(a => a.card.why === c.why && a.card.days === c.days && a.card.amt === c.amt)); const g = D.guess(S, c); guess = { y: g.y, pc: Math.floor(100 * g.sure) }; }
    U.card = { ...Shop.dress(c, k), guess }; }
  function answer(y) { const c = U.card, a = { card: c, y }; if (c.guess) a.hit = +(c.guess.y === y); U.asked.push(a); D.teach(S, c, y);
    const on = () => { busy = 0; if (U.asked.length >= TOTAL && !U.extra || U.extra && !--U.extra) return go('lessons'); deal(); draw(); drop(); };
    fly(y, () => { if (!c.guess) return on(); $('.table', app).innerHTML = `<div class="slip"><p>I'd written</p><b class="${c.guess.y ? 'yes' : 'no'}">${c.guess.y ? 'Refund' : 'Say no'}</b><p>${a.hit ? 'Same as you.' : c.guess.pc < 80 ? `But I was only ${c.guess.pc}% sure, so I'd have asked you.` : "I got that one wrong. I'll learn from it."}</p></div>`; timer = setTimeout(on, a.hit ? 1000 : 2100); }); }

  // ---------- the tag on its string ----------
  const pose = (h, dx) => { h.style.transform = dx ? `translateX(${dx * .85}px) rotate(${-dx / 20}deg)` : ''; $('.stamp.yes', h).style.opacity = Math.max(0, Math.min(1, dx / 80)); $('.stamp.no', h).style.opacity = Math.max(0, Math.min(1, -dx / 80)); };
  function fly(y, then) { const h = $('.hang', app); busy = 1; if (!h || calm) return then(); const d = y ? 1 : -1, from = h.style.transform || 'none'; $(y ? '.stamp.yes' : '.stamp.no', h).style.opacity = 1; $(y ? '.stamp.no' : '.stamp.yes', h).style.opacity = 0;
    h.animate([{ transform: from }, { transform: `translateX(${d * 26}px) rotate(${-d * 3}deg)`, offset: .35 }, { transform: `translateX(${d * 520}px) rotate(${-d * 24}deg)` }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' }).onfinish = then; }
  function drop() { const h = $('.hang', app); if (h && !calm) h.animate([{ transform: 'translateY(-40px) rotate(-5deg)', opacity: 0 }, { transform: 'translateY(0) rotate(2.500deg)', opacity: 1, offset: .5 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
  let drag = null;
  app.addEventListener('pointerdown', e => { const h = e.target.closest('.hang.live'); if (h && !busy && !e.button) drag = { h, x: e.clientX, y: e.clientY, dx: 0, on: 0 }; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (!drag.on) { if (Math.abs(e.clientY - drag.y) > 14 && Math.abs(dx) < 10) return drag = null; if (Math.abs(dx) < 8) return; drag.on = 1; } drag.dx = dx; pose(drag.h, dx); });
  const drop1 = () => { if (!drag) return; const { h, dx, on } = drag; drag = null; if (!on) return; if (Math.abs(dx) > 84 && !U.sure) return act[dx > 0 ? 'yes' : 'no'](); if (!calm) h.animate([{ transform: h.style.transform }, { transform: 'rotate(2deg)', offset: .6 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); pose(h, 0); };
  addEventListener('pointerup', drop1); addEventListener('pointercancel', drop1);

  // ---------- the day ----------
  const paintCap = () => { const L = S.limits, n = 20, on = Math.min(n, Math.round(n * S.spent / L.day)), el = $('#cap'); if (el) el.innerHTML = `<p>${L.mode === 'off' ? 'Paused. Everything is waiting for you' : L.mode === 'suggest' ? 'Only suggesting. Nothing moves without you' : `${inr(S.spent)} of ${inr(L.day)} refunded today`}</p><div class="stitch thin" aria-hidden="true">${[...Array(n)].map((_, i) => `<i class="${i < on ? 'done' : ''}"></i>`).join('')}</div>`; };
  const tone = o => o.you ? '' : { done: o.act === 'refund' ? 'yes' : 'no', now: 'hot', list: 'keep' }[o.to] || '';
  const feedRow = o => `<li class="${tone(o)}">${Art.swatch(o.r.look)}<div><b>${D.REASON[o.r.why].t}, ${inr(o.r.amt * (o.r.group || 1))}</b><p><em>${o.act === 'refund' && U.now < o.at + 30 ? 'Refunding in 30 minutes' : where(o)}.</em> ${o.you ? '' : reason(o)}</p></div><time>${clock(o.at)}</time></li>`;
  const paintFeed = () => { $('#feed').innerHTML = U.feed.map(feedRow).join(''); const li = $('#feed li'); if (li && !calm) li.animate([{ transform: 'translateY(-18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' }); $('#feed').scrollTop = 0; paintCap(); };
  const queue = ms => { clearTimeout(timer); timer = setTimeout(tick, U.fast ? 140 : ms); };
  function setClock(to) { const from = U.now; U.now = to; const el = $('#clock'); if (!el) return; if (calm || U.fast) return el.textContent = clock(to); const t0 = performance.now(), run = t => { const k = Math.min(1, (t - t0) / 480); if ($('#clock') === el) el.textContent = clock(from + (to - from) * k); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }
  function tick() { if (U.view !== 'day') return; const late = U.wait[0]; if (late && (U.queue[0] || { at: 1140 }).at >= late.r.bank.at) { U.wait.shift(); setClock(late.r.bank.at); Object.assign(late, D.timeout(S, late), { at: late.r.bank.at }); U.feed = [late, ...U.feed.filter(f => f !== late)]; paintFeed(); return queue(1500); }
    const r = U.queue.shift(); if (!r) return dusk(); setClock(r.at); if (r.asked) U.feed = U.feed.filter(f => !(f.r.order === r.order && f.to === 'customer'));
    const o = D.decide(S, { ...r, at: clock(r.at) }); Object.assign(o, { at: r.at, id: U.n++ }); U.feed.unshift(o);
    if (o.to === 'customer') { const l = r.later || { at: r.at + 200, msg: 'Here is the photo.' }, i = U.queue.findIndex(q => q.at > l.at); U.queue.splice(i < 0 ? U.queue.length : i, 0, { ...r, ...l, photo: 1, asked: 1, later: null }); }
    if (o.to === 'list') U.todo.push(o);
    paintFeed();
    if (o.to === 'now') timer = setTimeout(() => { U.on = o; go('urgent', { sure: 0 }); drop(); navigator.vibrate?.(120); }, U.fast ? 300 : 900); else queue(1500); }
  function dusk() { setClock(1140); const sure = S.limits.mode === 'suggest' ? U.todo.filter(o => o.step === 6 && o.sure >= S.limits.sure && !o.r.bank) : [];
    if (sure.length > 1) { U.todo = U.todo.filter(o => !sure.includes(o)); U.batch = sure.map(o => ({ ...o, pick: o.lean === 'refund' ? 1 : 0, src: o.id })); }
    timer = setTimeout(() => sure.length > 1 ? go('batch') : U.todo.length ? (go('list', { at: 0, sure: 0 }), drop()) : go('end'), U.fast ? 300 : 900); }
  const YOU = (o, y) => y === null ? "You'll call them" : o.r.bank ? y ? 'You gave it back' : 'You chose to fight it' : y ? 'You refunded' : 'You said no';
  function settle(o, y) { const real = U.feed.find(f => f.id === o.id); U.ms += Math.min(60000, performance.now() - shown); real.you = YOU(o, y); if (y === null) return "Good. I'll leave this one with you.";
    const learned = D.owner(S, real, y); if (o.r.bank) return y ? 'Done. The bank has been told.' : "Razorpay's dispute agent has the proof and will answer the bank."; if (!learned) return o.r.group ? 'Done. Check that batch before you send out more.' : "Noted. I won't learn your usual rules from an unusual one.";
    const g = D.guess(S, o.r); return g.sure >= S.limits.sure ? `Got it. Next time I'd ${g.y ? 'refund' : 'say no to'} one like this myself.` : `Got it. I'm ${Math.floor(100 * g.sure)}% sure about ones like this now, so I'd still ask.`; }
  function decideNow(y) { const o = U.view === 'urgent' ? U.on : U.todo[U.at]; if (o.r.bank && y && !U.sure) return go(U.view, { sure: 1 }); if (U.sure && !y) return go(U.view, { sure: 0 });
    if (D.REASON[o.r.why].person && !y) y = null; const day = U.view === 'urgent', msg = settle(o, y);
    fly(y, () => { busy = 0; U.sure = 0; if (day) { go('day'); toast(msg); return queue(1300); } U.at++; toast(msg); if (U.at < U.todo.length) { draw(); drop(); } else { busy = 1; $('.table', app).innerHTML = ''; $('.pair', app).style.visibility = 'hidden'; $('.list h1', app).textContent = 'All done'; timer = setTimeout(() => { busy = 0; go('end'); }, 1500); } }); }

  // ---------- taps ----------
  const nudge = (k, d) => { const A = k === 'each' ? EACH : DAY, i = A.indexOf(S.limits[k]) + d; if (A[i]) S.limits[k] = A[i]; if (S.limits.day < S.limits.each) S.limits[k === 'each' ? 'day' : 'each'] = k === 'each' ? DAY.find(v => v >= S.limits.each) : EACH.filter(v => v <= S.limits.day).at(-1); draw(); };
  const act = {
    teach() { deal(); go('teach'); drop(); },
    sample() { let z = 11; const rnd = () => ((z = (z * 1664525 + 1013904223) % 4294967296) / 4294967296); S = D.fresh(); U.asked = []; const used = new Set();
      for (let k = 0; k < TOTAL; k++) { let c, g; if (k < TEACH) { const i = D.nextCard(S, used, U.asked.slice(-2).map(a => a.card.why), rnd); used.add(i); c = D.POOL[i]; } else { c = D.ordinary(rnd); g = D.guess(S, c); } const y = Shop.meher(c), a = { card: Shop.dress(c, k), y }; if (g) a.hit = +(g.y === y); U.asked.push(a); D.teach(S, c, y); } go('lessons'); },
    undo() { if (busy || !U.asked.length) return; const a = U.asked.pop(); S.data.pop(); D.relearn(S); U.card = a.card; draw(); },
    yes() { if (busy) return; U.view === 'teach' ? answer(1) : decideNow(1); }, no() { if (busy) return; U.view === 'teach' ? answer(0) : decideNow(0); },
    mute(b) { const i = +b.dataset.i; S.mute = S.mute.includes(i) ? S.mute.filter(v => v !== i) : [...S.mute, i]; D.relearn(S); const y = $('.scroll', app).scrollTop; draw(); $('.scroll', app).scrollTop = y; },
    keep() { U.kept = 1; draw(); }, flip(b) { const d = S.data[+b.dataset.i]; d.y = 1 - d.y; D.relearn(S); draw(); toast('Changed. I learned it again from the start.'); },
    always() { S.always = 1; draw(); }, harder() { U.extra = 4; deal(); go('teach'); },
    limits() { go('limits'); }, less(b) { nudge(b.dataset.k, -1); }, more(b) { nudge(b.dataset.k, 1); }, away(b) { S.limits.ifAway = b.dataset.v; draw(); },
    day(b) { S.limits.mode = b.dataset.v; S.spent = 0; U.before = D.alone(S); go('day', { now: 540, queue: Shop.DAY.map(r => ({ ...r })), feed: [], todo: [], wait: [], ms: 0, n: 0, fast: 0, open: null }); queue(700); },
    pause() { const L = S.limits; if (L.mode === 'off') L.mode = U.was; else { U.was = L.mode; L.mode = 'off'; } draw(); }, skip() { U.fast = 1; queue(0); },
    later() { if (busy) return; if (U.on.r.bank) U.wait.push(U.on); else { U.on.to = 'list'; U.todo.unshift(U.on); } go('day'); queue(900); },
    swap(b) { const o = U.batch[+b.dataset.i]; o.pick = 1 - o.pick; draw(); },
    approve() { const n = U.batch.length, same = U.batch.filter(o => o.pick === (o.lean === 'refund' ? 1 : 0)).length; U.batch.forEach(o => settle({ ...o, id: o.src }, o.pick)); toast(same === n ? `You agreed with all ${n}. Tomorrow you could let me act.` : `You changed ${n - same}. I've learned from that.`); U.todo.length ? (go('list', { at: 0, sure: 0 }), drop()) : go('end'); },
    open(b) { const i = +b.dataset.i, y = $('.scroll', app).scrollTop; U.open = U.open === i ? null : i; draw(); $('.scroll', app).scrollTop = y; },
    wrong(b) { const o = U.feed.find(f => f.id === +b.dataset.i), gone = o.act === 'refund' && U.now >= o.at + 30; D.correct(S, o, gone); const g = D.guess(S, o.r), next = g.sure < S.limits.sure ? "Next time I'd ask you" : `Next time I'd ${g.y ? 'refund' : 'say no'}`;
      o.fixed = o.act === 'no' ? 'Changed to a refund' : gone ? 'You marked this wrong' : 'Stopped before it left'; const y = $('.scroll', app).scrollTop; o.said = `${gone ? "That money has gone and can't be pulled back, but I've learned from it." : o.act === 'no' ? "I've refunded them and said sorry." : `${inr(o.r.amt)} stays with you.`} ${next}.`; draw(); $('.scroll', app).scrollTop = y; },
    lab() { if (getComputedStyle(lab).display !== 'none') { lab.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); lab.scrollIntoView({ block: 'nearest' }); $('#own')?.focus({ preventScroll: true }); toast('Pick one from the list, or write your own.'); } else go('lab'); },
    home() { go(U.feed.length ? 'end' : 'start'); },
    copy() { const g = U.asked.filter(a => a.hit !== undefined), mine = U.feed.filter(o => !o.you).length, t = `Deputy guessed ${g.filter(a => a.hit).length} of my ${g.length} test answers. On the busy day it handled ${mine} of ${U.feed.length} without me, and I corrected ${U.feed.filter(o => o.fixed).length}. My part took ${Math.round(U.ms / 1000)} seconds.`; const p = navigator.clipboard?.writeText(t); p ? p.then(() => toast('Copied. Paste it into a message.'), () => toast(t)) : toast(t); }, again() { reset(); go('start'); },
    trick(b) { const id = b.dataset.i, [a, c] = id.split('-').map(Number); if (U.tries[id]) delete U.tries[id]; else U.tries[id] = Shop.tryOne(Shop.TRICKS[a][1][c]); redraw(b); }
  };
  const redraw = el => { const box = el.closest('#lab') || $('.scroll', app), y = box.scrollTop; if (U.view === 'lab') { draw(); $('.scroll', app).scrollTop = y; } else drawLab(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && act[b.dataset.do]) act[b.dataset.do](b); });
  document.addEventListener('input', e => { if (e.target.id === 'sure') { S.limits.sure = e.target.value / 100; $('#sureOut').textContent = e.target.value + '%'; $('#sum').innerHTML = `With these limits I'd settle <b>${D.alone(S)} of every 100</b> everyday requests and ask you about the rest.`; } if (e.target.closest('[data-form=own]')) U.own = e.target.value; });
  document.addEventListener('submit', e => { e.preventDefault(); const t = $('textarea', e.target).value; if (!t.trim()) return $('textarea', e.target).focus(); U.own = t; const T = U.asked.length >= TOTAL && !D.oneSided(S) ? JSON.parse(JSON.stringify(S)) : Shop.taught(); Object.assign(T, { spent: 0, balance: 24000 }); T.limits.mode = 'act'; D.relearn(T); U.ownOut = D.decide(T, Shop.read(t)); redraw(e.target); });
  addEventListener('keydown', e => { if (!['teach', 'list', 'urgent'].includes(U.view) || busy || e.target.closest?.('textarea,input') || U.sure) return; if (e.key === 'ArrowRight') act.yes(); if (e.key === 'ArrowLeft') act.no(); });
  // when this page is updated while someone is using it, carry on from where they were
  const hot = window.claude?.hot, start = d => { if (d?.S && d?.U) { S = d.S; U = d.U; } draw(); if (U.view === 'day') queue(900); };
  reset(); hot?.snapshot?.(() => ({ S, U })); hot?.ready ? hot.ready(start) : start(hot?.data);
}
