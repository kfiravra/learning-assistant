# Fixes after using the application

After task 4 passed its gate I used the application by hand, as a student would. This file lists what that
showed and what changed for each. There was no plan for this work: the fixes are the commits of the pull
request `fix/after-use`.

| what using the application showed | the fix |
|---|---|
| A rude answer was judged like any other answer | An answer is screened before it is checked: a short list of blocked words in code, then one LLM call with its own rules (`server/engine/screening-rules.md`). A refused answer gets the status `inappropriate` and a fixed message, and leaves the session unchanged |
| A correct step written with a division, `x = 15/3`, was "unclear" | The validator reads multiplication, division and brackets, and a calculation that is true is a correct step |
| The feedback on an open answer was vague and repeated itself | Where what is asked for is already in the instructions (`criteriaMayBeNamed`), the tutor says plainly what is still missing. A request to the tutor does not count as an attempt at the exercise (`isAttempt`) |
| The name `kind` in the code said nothing | The discriminator is `type` |

Two parts of the first commit did not hold when I used the application again, and later commits replaced them:

- The first commit made the screening a flag inside the call that judges the answer. Three rude answers in the
  English exercise still passed, so the screening became a call of its own, with its own rules.
- The first commit let the judge read all the answers of a session as one text. Three answers of one sentence
  each then added up to "correct", so the judge now decides on the current answer alone, and the feedback asks
  for the whole text in one answer.

Checked on the last commit: `npm run check` (469 tests), `npm run e2e` (10 tests), and `npm run test:live`
(20 of 20 scenarios on `gpt-6-luna`, recorded in `docs/scenarios.md`).

Still open, and listed in ARCHITECTURE.md section 15: the screening and the judge are judgements of the LLM and
can be wrong, and a student who is still stuck after the third hint has no way out.
