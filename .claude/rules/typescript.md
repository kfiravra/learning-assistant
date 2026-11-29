---
paths:
  - "**/*.ts"
---

# TypeScript conventions (judgment calls only)

Already enforced by tooling, so do not restate them in reviews: the type errors that `npm run typecheck` (the
server, `shared/` and the tests) and `npm run build` (the client) report, and `console.log` in product source
through the print guard.

- Neither `tsx` (it runs the server) nor Vitest checks types: both strip them and run. A type error stops nothing
  until `npm run typecheck` runs, so run it before a step is called done.
- No `any`. A value that comes from outside (a request body, the JSON of the LLM, `JSON.parse`) is `unknown` until
  a check narrows it. A cast with `as` is not a check.
- The contract types are imported from `shared/api.ts` with `import type`, never declared a second time. `shared/`
  holds types only: a constant, a function or a table placed there reaches the browser.
- A union told apart by one field (`StudentAction` by `action`, a status) is handled by a `switch` on that field
  whose `default` assigns the value to `never`, so a new member fails the type check instead of falling through.
- Names say what a thing is in the words of the product: subject, exercise, answer, status, help level, session,
  student action, assistant response. camelCase for values and functions, PascalCase for types and classes. No
  `data`, `info`, `item`, `manager`, `helper`, `util`.
- What code decides is a pure function: a value in, a value out, no Express, no LLM, no state and no clock.
- A fixed text or a limit that the architecture names (a fixed message, 1000 characters, 12 history items, 500
  sessions, help level 3) is one named constant in one place, never a literal repeated at each use.
- Comments say why, not what. English in code, comments, logs and test names. Hebrew only in text a student sees:
  the exercises, the fixed messages and the Angular templates.
- A test name reads as a sentence about behaviour (`a correct step makes no LLM call`). A table of cases is
  `test.each`, with the cases copied from ARCHITECTURE.md sections 7 and 14, never computed the way the code
  computes them.

## Playwright (`tests/e2e/`)

- Find an element the way a student does: `getByRole`, `getByLabel`, `getByText`. No CSS class and no XPath.
- Assert with `await expect(locator)...` (`toBeVisible`, `toHaveText`): it waits and retries. Never read a value
  first and compare it after, and never wait a fixed time.
- The narrow layout is a viewport, set before the page opens: `test.use({ viewport: { width: 390, height: 844 } })`.
- `webServer` in the Playwright configuration starts a command and waits for its `url`. The command is test code
  that passes the fake LLM into the application: the product code has no fake path.
- A check needs a known message, so it asserts on what the fake LLM returned or on a fixed message, and on the
  absence of the solution in the feed.
