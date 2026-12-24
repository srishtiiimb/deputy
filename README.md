# Deputy

Refunds, decided the way she would.

Deputy is a phone app concept for someone who runs a small online shop alone. She swipes through 12 refund requests and it learns how she decides. Then it settles the easy ones the way she would, and asks her about the rest.

**This is a concept by Srishti Chaudhary, not a Razorpay product.** The shop, customers and money are made up. The learning is real and runs on the page.

## Try it

Open `index.html` in any browser. There is nothing to install and nobody to log in as. It takes about two minutes.

1. **Answer 12 refund requests.** It chooses 8 questions based on your answers, then writes down its guess for 4 more before you answer.
2. **Check what it learned, and set its limits.**
3. **Watch it run the day after a big sale.** The day is packed with trouble on purpose.
4. **Try to trick it.** There are 28 cases to tap, or you can type your own message in English or Hinglish.

## What's in here

| File | What it is |
|---|---|
| `index.html` | The finished prototype, in one file |
| `src/core.js` | How it decides: the six checks and the learning model |
| `src/shop.js` | The made-up shop, the busy day and the 28 edge cases |
| `src/app.js`, `src/art.js`, `src/style.css` | The screens and drawings |
| `eval/` | Tests, and their results |
| `BUILD_LOG.md` | How AI was used, who decided what, sources and known limits |

## Run the tests

```
node eval/edge-cases.js      # all 28 edge cases
node eval/promises.js        # 200,000 random requests
node eval/eval.js            # a month for 1,200 made-up owners, about a minute
python eval/ui_checks.py     # 43 checks on the screens, needs Playwright
node build.js                # joins src/ into index.html again
```

The app and the tests use the same `core.js`, so what is tested is what you see.

Fonts: Baloo 2 and Hind, under the SIL Open Font License. Licences are in `src/fonts/licenses`.
