# AI build log: Deputy

Srishti Chaudhary, 23 and 24 December 2026

Deputy is a phone app concept for someone who runs a small online shop alone. It learns how she decides refunds, settles the easy ones the way she would, and asks her about the rest.

**In short:** AI wrote the code, the tests and the first drafts, and made the video. I chose the problem and the idea, set the rules for when it may act and when it must ask, and found the biggest flaw in the design. The shop, customers, money and test owners are all made up. No real merchant has used it yet.

## Tools and models

| Tool | What it did |
|---|---|
| Claude Opus 5.6, in the Claude app | Research, ideas, code, tests, drafts of the note, deck and video script |
| Kokoro v1.0, an open text-to-speech model | The voice in the video |
| Whisper base.en, an open speech recogniser | Checked that every line of the voice could be understood |
| Playwright with Chromium | Ran the prototype automatically, for testing and for filming |
| PptxGenJS and ffmpeg | Built the slides and joined the video |

The prototype itself calls no AI service. Its learning is a small model that runs on the page, so there are no keys, logins or customer data anywhere in it.

## How the idea was chosen

1. Claude read Razorpay's public pages and suggested four ideas: overdue coaching fees, answering disputes by phone, predicting a customer's next order, and turning refunds into exchanges. I turned them down as too generic.
2. Its next favourite was a "traffic controller" that stops several AI agents messaging the same customer. I rejected it. If agents don't coordinate, that is a basic gap to fix, not a new idea.
3. It tested another idea, forecasting demand from public payment data for 572 districts. A simple rule matched or beat the AI, so it was dropped.
4. I asked it to stop inventing ideas, compare the ones we had, and test two of my own as well: an agent that judges bank chargebacks with a confidence score, and discount codes for abandoned carts.
5. Claude argued for Deputy, and I chose it. Part of my chargeback idea is still in it: the rule that it acts alone on a bank claim only when it is 95% sure.

## Prompts that shaped it

These are my own words, copied from the conversation.

> "Depending on the severity of the alert, the merchant will receive either an immediate update or a daily list of non urgent things."

This became the two ways it reaches her: a full-screen alert for a bank deadline or a health complaint, and one list at 7 pm for the rest.

> "Another layer could be that if the confidence is above 95%, the agent directly completes the task..."

This became the 95% bar for bank claims.

> "I do not need you to generate any more new ideas for me, but rather compare the ideas that you have already suggested and convince me if you genuinely think one of these are a good one."

This is where the work moved from collecting ideas to judging them.

> "If a fraud customer comes first thing in the morning and they are within the spending cap, the merchant should not refund, are we handling this?"

It wasn't handled. The next section explains what changed.

> "Think of all such edge cases that we think of while coding too, business edge cases too..."

This became the 28 cases in the "Try to trick it" panel. Each one is also an automatic test.

## AI output I corrected

**The first design relied on a spending limit to stay safe.** I asked what would happen if a cheat came first thing in the morning with a small claim. It would have been paid. A limit caps how much you can lose, but it doesn't spot a cheat.

The fix was a fraud check that runs before the AI. If there is any warning sign, such as a reused photo or a customer who says "it never arrived" when the courier has their delivery code, Deputy can't pay on its own. Even ₹100 goes to the owner, with the reason.

One gap remains. A first-time cheat with a believable story can still get one small refund.

**Mistakes that testing caught, and Claude then fixed**

- It told a test owner "you don't need a photo" when it had never seen evidence for that. It now states a rule only when the answers support it, and otherwise says it is still learning.
- It refunded a "faulty" item with no photo. All six real shops I looked at ask for proof, so it now asks the customer for a photo first.
- An early result compared Deputy's easy half with a 7-day rule on every request. That flattered Deputy. The comparison now uses the same requests for both, and the rule's score went up from 65% to 71%.

## Who did what

| Decision or work | Who |
|---|---|
| Which ideas to reject, and which to build | Me |
| When it interrupts her and when it waits | Me |
| The 95% bar for bank claims | Me |
| Finding the fraud gap, and asking for a full set of edge cases | Me |
| The 80% bar for refunds, the 30-minute hold and the order of the six checks | Claude suggested, I accepted |
| Research on Razorpay, refund rules and six shops' policies | Claude |
| The learning model, all code and all tests | Claude |
| Visual design, drawings, slides, note, video and voice | Claude, from my brief |

## How it decides

Every request goes through six checks, in this order. If one stops it, the owner decides.

1. Has it been seen before? *(rule)*
2. Does it need a person, like a skin reaction or a legal threat? *(rule)*
3. Are there any warning signs? *(rule)*
4. What would she do? *(AI)*
5. Is it sure enough? *(AI)*
6. Is it inside the limits she set? *(rule)*

The AI part is a Bayesian logistic regression with six weights. It sees five facts: repeat customer or not, whose fault it looks like, whether there is a photo, how many days have passed, and the amount. It never sees a name, a place or a language. It chooses each teaching question by working out which answer would clear up the most doubt about everyday requests. When it knows less, it is less sure, so it asks more.

## How it was checked

| Check | Result | Run it yourself |
|---|---|---|
| 28 edge cases | All 28 behave as designed | `node eval/edge-cases.js` |
| 200,000 random requests from 2,000 random owners | It never paid twice, went over a limit, paid past a warning sign, refused a possibly faulty item, or gave in to a bank claim | `node eval/promises.js` |
| A month for 1,200 made-up owners, 168,000 requests | See below | `node eval/eval.js` |
| 43 checks on the screens: swipes, double taps, undo, pause, suggest-only, corrections | All pass | `python eval/ui_checks.py` |

**The month-long test**

| | Week 1 | Week 4 |
|---|---|---|
| Requests Deputy settled alone | 51% | 60% |
| How many of those the owner would have agreed with | 97% | 97% |
| A fixed 7-day rule, on the same requests | 71% | 70% |
| The best rule she could write, on the same requests | 95% | 95% |

On all requests, not only the easy ones, the 7-day rule matches the owner 65% of the time and her best possible rule 86%. That best rule was picked with full knowledge of her answers, so it is a high bar. On the easy half it is nearly as good as Deputy. What it can't do is tell which half is easy. **Deputy's advantage is knowing when to ask, not being cleverer.**

## Known limits and risks

- **No real merchants yet.** The owners in the test are made up. Real ones may be messier.
- **Thin evidence on how owners decide.** The six policy pages came from a web search, so they show variety, not averages. They are also what shops write, not what they do. I found no Indian data on this.
- **It starts from zero.** As far as I can tell, payment records show refunds that were given, not requests that were refused. So she has to teach it first.
- **Messages and photos aren't really read.** Requests and warning signs arrive already labelled. The box where you can type your own message uses simple word matching. A real version would use a language model, the courier's status, the payment record and a photo check.
- **It can copy bad habits.** If she is unfair, it will be too. It never sees names or places, never refuses a possibly faulty item alone, and tells customers how to reach her. That reduces the risk but doesn't remove it.
- **The law needs a proper check.** India's 2020 e-commerce rules bar sellers from refusing refunds on faulty goods. That is my reading, not legal advice.
- **The business case rests on assumptions:** 300 orders a month at ₹1,000, 5 minutes a decision, and a price of ₹299 a month.

**What I would do first with real shops:** two weeks in suggest-only mode with 20 owners. If it doesn't match them at least 95% of the time when it says it is sure, it doesn't get to act.

## Sources

**Shop policies**, read on 24 December 2026, in the order used in the deck: [1](https://ecoclothingindia.com/products/violet-handloom-cotton-a-line-kurta-with-pockets), [2](https://thekurtastudio.in/pages/return-policy), [3](https://threyas.com/products/green-striped-cotton-kurti-set-for-women), [4](https://www.kurtilovers.in/pages/return-refund-policy), [5](https://krti.co/pages/return-refund-policy), [6](https://rudranshclothing.com/)

**Razorpay**
- [Chargeback deadlines](https://razorpay.com/docs/payments/disputes/chargeback-fees-and-penalties) and [accepting a dispute](https://razorpay.com/docs/api/disputes/accept/)
- [Refund FAQs](https://razorpay.com/docs/payments/refunds/faqs), [refund states and the six-month limit](https://razorpay.com/docs/payments/refunds), [refunds go back to the original payment method](https://razorpay.com/docs/payments/refunds/normal)
- [How its agents work with merchants](https://razorpay.com/blog/razorpay-agent-studio-principles-guardrails-and-merchant-control/), [Agent Studio](https://razorpay.com/agent-studio/), [RAY](https://razorpay.com/newsroom/razorpay-launches-a-conversational-ai-account-manager-ray-on-whatsapp-for-businesses-in-partnership-with-indusind-bank/)

**Others**
- [Consumer Protection (E-Commerce) Rules, 2020](https://taxguru.in/corporate-law/consumer-protection-e-commerce-rules-2020.html)
- Fashion returns of 20 to 25%: Unicommerce's CEO in Business Standard, April 2026, [as quoted by ClickPost](https://www.clickpost.ai/blog/ecommerce-return-rate-india)
- [Razorpay's FY26 figures, Business Standard, December 2026](https://www.business-standard.com/companies/news/razorpay-crosses-100-billion-in-platform-payment-value-in-9-years-drhp-126120801031_1.html). 9.5 paise per ₹100 is ₹1,533 crore divided by ₹16.17 lakh crore.

Fonts: Baloo 2 and Hind, both under the SIL Open Font License.
