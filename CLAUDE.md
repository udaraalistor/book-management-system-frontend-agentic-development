# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This repo is the Angular 22 frontend of a Book Manager CRUD app. Books have `id`, `title`, `description`, `author`, `isbn` and `price`. The system spans three sibling folders on this machine:

| Folder | Contents | Git |
|---|---|---|
| `book-management-system-frontend-agentic-development/` (this repo) | Angular 22 UI | own repo |
| `../book_manager_ai/` | Spring Boot 4.2 REST API that the UI calls (`http://localhost:8080/api`) | own repo |
| `../docs/` | `spec.md` and `architecture.md` | not under git |

The design in `../docs/` is the source of truth. Check the code for how much of it is implemented so far.

- `spec.md` covers behaviour: the API contract (§5), validation rules with their exact messages (§4.3), screens and error messages (§7), acceptance criteria (§11) and decisions still to confirm (§12).
- `architecture.md` §4 covers this app's folders, layers, store and data flow.
- A change to the API contract goes into `spec.md` first, then into both apps.

## Git workflow

- Start new work from `development`: commit to it, or to a `feature/<name>` branch made from it. `feature/create-crud`, which built the first version, is already merged into `main` and `development`.
- Commit after every completed feature, with its tests passing: one commit per feature, not one large commit at the end.

## Commands

```bash
npm start                                                        # ng serve on http://localhost:4200
npm run build                                                    # dist/: browser bundle plus SSR server
npm run watch                                                    # development build, rebuilt on change
npm test                                                         # Vitest through ng test
npx ng test --watch=false --include='app/**/book-form.spec.ts'   # one spec file (glob relative to src/)
npx ng test --watch=false --filter='BookForm'                    # suites or tests whose name matches a regex
npm run serve:ssr:book-management-system-frontend-agentic-development   # built app on :4000
```

- Node must match Angular 22.3's engines: `^22.22.3 || ^24.15.0 || >=26`.
- No linter is configured. Format with Prettier (`.prettierrc`: single quotes, width 100), for example `npx prettier --write src`.
- Unit tests run in jsdom. No end-to-end framework is set up. jsdom has no `HTMLDialogElement.showModal()`/`close()` and no `scrollIntoView()`; specs that reach them stub them, as `books-page.spec.ts` does.
- Generated components get no type suffix: `npx ng g c features/books/ui/book-list` creates `book-list.ts` with class `BookList`. Services and stores need `--type` to get theirs:
  - `npx ng g s features/books/data-access/book-api --type=service` creates `book-api.service.ts` with class `BookApiService`.
  - `npx ng g s features/books/data-access/books --type=store` creates `books.store.ts` with class `BooksStore`.

To run against the real API, start the backend from `../book_manager_ai/` with `DB_USERNAME=<user> DB_PASSWORD=<password> ./mvnw spring-boot:run`. It needs MySQL on :3306. Its CORS allow-list (`app.cors.allowed-origins`) covers :4200 and :4000. A request blocked by CORS reaches the app as HTTP status 0.

## Architecture

The app is organised by feature (architecture.md §4).

- `core/` holds app-wide plumbing:
  - The `API_BASE_URL` injection token. Its root factory reads `environment.apiBaseUrl`.
  - `toApiError()`. It reads the backend's RFC 9457 Problem Details and turns any `HttpErrorResponse` into `ApiError { status, message, fieldErrors }`.
- `shared/` holds generic validators: `notBlank`, `isbn` and `maxDecimalPlaces`.
- `features/books/` holds the one feature, split into four folders:
  - `model/`: the `Book` and `BookRequest` types, plus `book-rules.ts` with the limits and the exact messages from spec §4.3.
  - `data-access/`: `BookApiService`, the only class that uses `HttpClient` (it holds no state), and `BooksStore`, which holds signals and async actions.
  - `pages/`: `BooksPage`, the routed container.
  - `ui/`: `BookForm` and `BookList`, which are presentational.

Import rules (the full table is in architecture.md §4.2):

- **UI components stay dumb.** They import only their feature's `model` and `shared`: no services, no store, no `HttpClient`. Data arrives through `input()`, and user actions leave through `output()`.
- **Only the store talks to the API.** `BooksStore` is the only caller of `BookApiService`, and no component subscribes to HTTP.
- **Store actions are async and private.** They use `firstValueFrom` and write private signals. `save()` and `delete()` resolve to whether they succeeded; on success `BooksPage` resets the form or shows a toast.
- **The store is feature-scoped and has no DOM access.** `BooksStore` is provided in the feature route (`books.routes.ts`), not in root, and never touches the DOM. The delete confirmation `<dialog>`, the toasts and focus moves belong to `BooksPage`, which calls the UI components' public methods (`reset()`, `focus()`, `focusEdit()`) through `viewChild`.
- **No cross-imports.** Features never import from each other, and `core` and `shared` never import feature code.

Data flows one way:

- `BooksStore` signals go to `BooksPage`, which passes them as inputs to `BookForm` and `BookList`.
- Their outputs (`save`, `cancelEdit`, `edit`, `delete`) go back to `BooksPage`, which turns them into store actions.
- Output names avoid native DOM event names: `cancelEdit`, not `cancel`.

Validation and errors:

- **The form mirrors the server.** `BookForm` applies the server's rules (spec §4.3). Before emitting `save`, it normalises input the same way the server does (spec §4.1): it trims text, sends a blank description as `null`, and strips spaces and hyphens from the ISBN.
- **ISBN uniqueness is checked only by the server.** A duplicate comes back as a 409, reaches the form as `serverError.fieldErrors.isbn`, and appears under the ISBN field, just like 400 field errors.
- **`toApiError` stays generic.** Book-specific wording, such as the 404 message "This book no longer exists. It may have been deleted.", is added in `BooksStore` (spec §7.6).

## Angular 22 specifics in this project

- **Zoneless, with `OnPush` by default.** There's no `zone.js`, and every component uses `OnPush`, so all template state must live in signals; a plain field set in a `subscribe` callback never re-renders. Don't set `changeDetection` (the CLI leaves it out too), never use `ChangeDetectionStrategy.Eager`, and don't reach for `markForCheck()` or `detectChanges()`.
- **No HTTP setup.** `HttpClient` is provided in root and already uses `fetch`, so `app.config.ts` doesn't need `provideHttpClient()`. `withFetch()` is deprecated.
- **SSR is on, but every route renders in the browser.** SSR uses `outputMode: server`, with Express in `src/server.ts`. Every route must use `RenderMode.Client` in `app.routes.server.ts`; the scaffold's `Prerender` would call the API during `ng build`.
- **Routes.** `''` and `**` redirect to `books`, and `books` lazy-loads `features/books/books.routes.ts`.
- **The API base URL lives in one place.** `http://localhost:8080/api` appears only in `src/environments/`; create those files with `ng generate environments`.
- **Styles.** `src/styles.scss` holds the design tokens (CSS custom properties, with a dark palette under `prefers-color-scheme: dark`) and the shared classes: `.card`, `.field`, `.btn`, `.alert`, `.badge`, `.spinner`, `.dialog` and `.toast`. Component styles hold only their layout and use the tokens instead of colours (architecture.md §4.11).
- **Style budget.** Each component's styles must stay under 4 kB, set in `angular.json`; over 8 kB fails a production build.
- **Selector prefix.** Component selectors start with `app-`.
