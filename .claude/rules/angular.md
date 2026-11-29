---
paths:
  - "client/**"
---

# Angular conventions for client/ (judgment calls only)

Angular is new to Kfir: the simplest construct that works, and before writing a component check current practice
with the Angular CLI MCP server (`get_best_practices`, then `search_documentation` for the API in question).

Already enforced by tooling, so do not restate them in reviews: the type and template errors that `npm run build`
reports, and `console.log` under `client/src` through the print guard.

- Standalone components only, no NgModule. Do not write `standalone: true`: it is the default in Angular v20 and
  later. A component lists what its template uses in `imports`.
- State lives in signals: `signal()` for what the component owns, changed with `set` or `update`; `computed()` for
  anything derived, never a stored copy. No state library. The feed is one signal that the screen adds to after
  every response.
- From Angular v21 change detection is zoneless by default: the screen follows signals and template events. A
  plain field that changes inside a callback (an HTTP response, a timer) does not redraw, so every value the
  template shows is a signal.
- `changeDetection: ChangeDetectionStrategy.OnPush`; `inject()` instead of constructor parameters; `input()` and
  `output()` instead of the decorators.
- Templates use the built-in control flow: `@if`, `@for`, `@switch`. `@for` needs a `track`: the id of the item
  in a list that grows (the feed), `$index` only for a list that never changes. `class` and `style` bindings, not
  `ngClass` and `ngStyle`.
- `provideHttpClient()` in the application configuration. Only `ApiService` uses `HttpClient`; a component calls
  the service. The request and response types are imported from `shared/api.ts`.
- The client sends one student action and shows one assistant response. It never sends the history, a help level
  or a status: the server decides them and the screen only shows what came back.
- Two routes, `/` and `/exercise/:id`. With `withComponentInputBinding()` in `provideRouter`, `:id` arrives as an
  `input()` named `id`; an input with no matching route value is `undefined`.
- The dev server sends `/api` to the server on 3000 through `proxyConfig` in the `serve` target (the pattern
  `/api/**`). A change to the proxy file needs a restart of `ng serve`.
- The build for the browser lands in the `browser` folder inside the output path: that folder, with its
  `index.html`, is what the server serves.
- `lang="he"` and `dir="rtl"` on the document, `dir="auto"` on the textarea. Logical CSS only
  (`margin-inline-start`, `inset-inline-end`, `text-align: start`): a physical `left` or `right` is an RTL bug.
- A plain and calm look, visible focus, a real `<button>` for each action and a label for the textarea. Check
  every screen at 1280 and at 390 wide.
- The Hebrew of the screen lives in the templates. English in the code.
