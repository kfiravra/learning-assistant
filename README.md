# Learning assistant

A prototype for the Snunit home assignment "AI-Powered Learning Assistant". A student opens an exercise, sends an
answer or a step on the way, or asks for a hint, and an AI tutor helps without handing over the solution.

There are three subjects: math, where code checks the answer, and English writing and a science explanation,
where the LLM judges the answer against criteria.

## Where each deliverable is

| # | deliverable | where |
|---|---|---|
| 1 | Source code | this repository |
| 2 | Running instructions | this file |
| 3 | Architecture and design decisions | [ARCHITECTURE-SUMMARY.md](ARCHITECTURE-SUMMARY.md), section 3 |
| 4 | Alternative approaches | [ARCHITECTURE-SUMMARY.md](ARCHITECTURE-SUMMARY.md), section 4 |
| 5 | Limitations and improvements | [ARCHITECTURE-SUMMARY.md](ARCHITECTURE-SUMMARY.md), section 5 |
| 6 | Testing | [ARCHITECTURE-SUMMARY.md](ARCHITECTURE-SUMMARY.md), section 6, the `tests/` folder and [docs/scenarios.md](docs/scenarios.md) |

The full specification that the code was built from is [ARCHITECTURE.md](ARCHITECTURE.md). The task plans that
Claude Code worked from are in `dev/`, and its rules are in `.claude/`.

## Requirements

- Node.js 22.12 or newer.
- An OpenAI API key.

## Install and configure

```bash
git clone https://github.com/kfiravra/learning-assistant.git
cd learning-assistant
npm install
cp .env.example .env
```

Open `.env` and put the key in `OPENAI_API_KEY`. The file is never committed.

Optional settings in `.env`: `OPENAI_MODEL` (default `gpt-6-luna`), `PORT` (default 3000) and `LLM_TIMEOUT_MS`
(default 20000).

`npm install` reports audit warnings. They are in development tools only: the critical one is in the UI server
of the test runner, which this project never starts.

## Run

```bash
npm start
```

It builds the client and starts the server. Open http://localhost:3000.

Without a key the application still starts: answers in math are checked by code, and a line at the top says
that the assistant is not available.

## Use

- Choose an exercise from the list.
- Type an answer, or a step on the way, and press `בדיקה`.
- Press `רמז` for a hint. Each hint goes one level further, up to three, and a correct step starts the levels
  again.
- `התחלה מחדש` starts the exercise again with an empty conversation.

## The API

| route | what it does |
|---|---|
| `GET /api/health` | `{ status: 'ok', llm: boolean }`; `llm` is false when no key is set |
| `GET /api/exercises` | the list of exercises |
| `POST /api/exercises/:id/actions` | one student action |

A student action is `{ "action": "answer", "sessionId": "...", "answer": "..." }` or
`{ "action": "help", "sessionId": "..." }`. The response is `{ "status", "message", "helpLevel" }`. The types of
both sides are in [shared/api.ts](shared/api.ts).

## Tests

```bash
npm run check                      # type check, unit and API tests, client build: no key, no network
npx playwright install chromium    # once, before the browser tests
npm run e2e                        # the browser tests, with a fake LLM
npm run test:live                  # the scenarios against the real model: needs the key
```

`npm run test:live` calls the real model and writes what it answered into
[docs/scenarios.md](docs/scenarios.md).

## Development

```bash
npm run dev
```

The server runs with watch on port 3000, and the Angular dev server on port 4200.

## If the assistant is not available

The screen shows `העוזר לא זמין כרגע.` when a call to the model fails. The server log has one line for it, with
the type of the error and the HTTP status, for example `The LLM call failed: AuthenticationError 401`. A 401
is a wrong key. A 404 is a model name that the key cannot use: set `OPENAI_MODEL` in `.env`.
