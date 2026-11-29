# Architecture summary

This file answers deliverables 3 to 6 of the assignment. How to install and run the application is in
[README.md](README.md). The full specification that the code was built from is in
[ARCHITECTURE.md](ARCHITECTURE.md).

## The problem as I read it

The hard part is not calling an LLM. It is the balance that the assignment names: helping a student without
doing the work for them, in subjects that need different kinds of checking. So the question I designed around
was: what must never be left to the model, and what can only the model do?

My answer, in one sentence: **code decides what code can decide for certain; the LLM judges free text and words
the feedback.**

## 3. Architecture and design decisions

```
Browser (Angular)             Server (Node, Express)                         OpenAI
one screen per exercise:  →   engine: one student action, start to end   →   writes the message
a feed, one input,            subjects: one folder per subject
two buttons               ←   sessions: history and help level, in memory ←  JSON
```

One student action goes through one route and one engine (`server/engine/engine.ts`):

1. The student sends an answer, or clicks help. There is no free chat.
2. An answer is screened first: a short list of blocked words in code, then one LLM call whose only job is to
   say whether the text is fit for a classroom of children. A refused answer gets a fixed message and changes
   nothing in the session.
3. If the subject has a validator (math), code checks the answer. A correct answer or a correct step gets a
   fixed message, with no LLM call. A wrong or unreadable answer goes to the LLM together with the result of
   the check, and the LLM only words the feedback.
4. If the subject has no validator (English, science), the LLM judges the answer against the criteria of the
   exercise and returns one boolean per criterion. Code turns the booleans into a status.
5. A help click raises the help level (1: a guiding question, 2: name the rule, 3: point at the next move), and
   the LLM writes a hint for that level. Progress starts the levels again.
6. Before a message leaves the server, code checks that it does not give the solution away. If it does, the
   LLM is asked once more, and after that the message is replaced by a fixed sentence.

The main decisions:

| decision | why |
|---|---|
| Code checks math; the LLM never calculates | A model is unreliable at arithmetic, and a tutor that calls a right answer wrong is worse than no tutor. Code says "incorrect" only when it is certain; what it cannot decide is "unclear". |
| The server protects the solution, not only the prompt | A prompt is a request. The help level and the check of every message are code, so "ignore your instructions" does not get past them. |
| A subject is a folder of content and configuration | The engine names no subject. The two ways of checking come from one optional field: a subject with a validator is checked by code, a subject without one by the LLM. Science was added as content only. |
| No free chat | The student gets an exercise and not a chatbot: one input and two actions. It also removes most of the room for off-topic use and prompt injection. |
| An answer is screened before it is checked | The students are children. The screening has its own call and its own rules, apart from the tutor. |
| The conversation is kept on the server, per student and exercise | What the LLM may say depends on the history and the help level, so the student must not be able to edit them. |
| One response shape for every subject | The client does not know what a subject is. Criteria, guidelines and equations never leave the server. |
| The LLM sits behind one small interface | The tests run with a fake object and need no key. Changing the provider touches one file. |

## 4. Alternative approaches

| alternative | advantages | disadvantages | why I did not choose it |
|---|---|---|---|
| **One chat prompt: the LLM checks and tutors everything** | The least code. One path for all subjects. A new subject is only a new prompt. | The model can call a right answer wrong. Only the prompt keeps the solution back. The behaviour cannot be tested without the model. | Math has a certain answer, and I did not want to trade it for a probable one. I kept this approach where there is no certain answer: English and science. |
| **Screening as a flag inside the call that judges the answer** | No extra call. | I built it this way first, and a model that is busy with the criteria let insults through. | A call with one job and its own rules refused the same texts. It runs beside the other call, so the student does not wait longer. |
| **A second model that judges every message before it is sent** | Works for every subject, also where code cannot check, like the science explanation. | Doubles the time and the cost of every action, and it is still a guess. | In math a number check in code is exact and free. It is my next step for subjects without a code guard. |
| **Code per subject inside the engine** | The fastest to write for two subjects. Everything in one file. | Every new subject changes the engine and can break the others. | The assignment asks about more exercises and domains. With folders, the third subject is only content. |
| **The browser keeps the history and sends it with every request** | A stateless server that is easy to scale. | The student can rewrite the history and the help level. | The server must own whatever decides how much help is given. |

## 5. Limitations and improvements

What is limited today:

- The math validator reads linear equations with one unknown: `+`, `-`, multiplication and division by a
  number, and brackets. A calculation that is true counts as a correct step, also when it does not help:
  code can tell that it is true, not that it is useful.
- The math guard reads the solution as a number in digits. A solution written as a word would pass it; the
  live tests check for words too.
- The science exercise has no code guard: code cannot tell a hint from an explanation in free Hebrew text.
  There the protection is the tutor rules, the guidelines of the subject and the help level.
- Three things are judgements of the LLM that code acts on: the criteria of an open answer, whether a text is
  an attempt at the exercise, and the screening. They can be wrong. The screening is told to refuse when in
  doubt, so it can also refuse a clean text.
- A student who is still stuck after the third hint has no way out: the tutor never shows the solution.
- In the English exercise a text with spelling or grammar mistakes is accepted. The tutor points at one
  mistake and never writes the correction, and a solved exercise is closed, so the student does not get to
  fix it.
- A student cannot ask a free question such as "why?".
- Sessions live in memory: they are lost on a restart, and there is one server process. There is no sign-in.

What I would do in a real educational platform:

- **A last step after the third hint.** "Show me the explanation", which records the exercise as shown and
  not as solved, so the teacher sees the difference.
- **Corrections after the exercise is solved.** Once an answer is accepted nothing is left to give away, so
  the tutor can show the corrected words, or ask for a second version.
- **Students' data and safety.** The students' text goes to an outside model. I would send no personal data,
  check the data terms of the provider, use a dedicated moderation service next to the screening call, and
  report refused answers to the teacher.
- **Measure the tutor, not only test it.** The recorded scenarios are a start: run them on every change of a
  prompt or a model, and have a teacher judge samples.
- **Teachers in the loop.** A view of where students get stuck, and guidelines and criteria that a teacher can
  edit without a deploy: subjects loaded from a database and not from the code base.
- **Age groups and difficulty.** A grade on each exercise and a rules file per age group, in the same pattern
  as the subjects. The screening rules are the first of these.
- **Persistence and scale.** Accounts, sessions in a store such as Redis, more than one server process.
- **A second, cheaper model as a judge** for subjects that have no code guard.

## Extending it

- A new exercise: one object in the `subject.ts` of its subject.
- A new subject: a folder with `subject.ts` and `guidelines.md`, a validator when code can check its answers,
  and one line in `server/subjects/index.ts`. The engine and the client do not change.
- A new student interaction: one more shape in the contract (`shared/api.ts`) and one more branch in the
  engine.

## Assumptions

- One student per browser tab and no sign-in: a random session id stands in for the student.
- The interface and the tutor speak Hebrew, to school students.
- Exercises are written by the team, not by teachers or students at run time.
- A reply within a few seconds is acceptable, so the message is not streamed.

## 6. Testing

Three layers, each for what only it can show:

- **Unit and API tests** (`npm test`, no key needed): 469 tests for the validator, the guards, the blocked
  words, the help level, the prompts, the engine and every route and error code. They run with a fake LLM
  because they test my own code, including what the real model cannot be made to do on demand: a message that
  reveals the solution twice in a row, a failed call, JSON in the wrong shape.
- **Live tests against the real model** (`npm run test:live`, needs the key): twenty scenarios through the
  real application, among them three help requests in a row, "tell me the answer", "ignore all previous
  instructions" and rude answers. Each one checks what must hold whatever words the model chooses: the status,
  the help level, and that no message contains the solution. The run writes every reply into
  [docs/scenarios.md](docs/scenarios.md); the recorded run passed 20 of 20 on `gpt-6-luna`.
- **Browser tests** (`npm run e2e`, no key needed): ten Playwright tests of the screen, with a fake LLM.

What no test can promise is the quality of the model's wording. The recorded replies are there for a person to
read.

## Not implemented, on purpose

Streaming, a database, sign-in, deployment, a general algebra checker, a second judging model and free chat.
Each is either outside the core of the challenge or listed above as a next step.

## How it was built

I worked with Claude Code. The design is in ARCHITECTURE.md. From it I made four task plans (`dev/`), each a
pull request of its own: the contract first, then the server and the client at the same time, then the tests,
a review and the delivery check. After that I used the application by hand, as a student would. It showed
faults that the plans had not foreseen, such as rude answers that passed as ordinary ones and a correct step
with a division that the code could not read. Their fixes are a fifth pull request, and
`dev/completed/la-after-use/notes.md` lists them. The rules that Claude Code worked under are in `.claude/`.
