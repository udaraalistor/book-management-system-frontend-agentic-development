# Book Management System Frontend Agentic Development For LOLC

The Angular frontend of the Book Manager: list, add, edit and delete books (`title`, `description`, `author`, `isbn`, `price`). Angular 22, zoneless, with server-side rendering set up and every page rendered in the browser.

It calls the Spring Boot API in the `book_manager_ai` repo.

## Prerequisites

- Node.js `^22.22.3`, `^24.15.0` or `>=26`, and npm.
- The backend running on http://localhost:8080. See that repo's README; it needs MySQL.

## Run it

```bash
npm install
npm start
```

Open http://localhost:4200. It redirects to `/books`.

The API address, `http://localhost:8080/api`, is set in `src/environments/`. There are no environment variables. The backend allows this origin (and :4000) through CORS.

## Test it

```bash
npm test
```

Unit tests run with Vitest in jsdom and don't need the backend.

## Build it

```bash
npm run build
npm run serve:ssr:book-management-system-frontend-agentic-development
```

The build doesn't call the API, so it works with the backend stopped. The second command serves the built app on http://localhost:4000.

## Code layout

- `src/app/core/`: the API base URL token and `toApiError`, which turns failed calls into one error shape.
- `src/app/shared/validators/`: `notBlank`, `isbn` and `maxDecimalPlaces`.
- `src/app/features/books/`: the books feature, lazy-loaded at `/books`:
  - `model/`: the `Book` types, limits and validation messages.
  - `data-access/`: `BookApiService` (HTTP calls) and `BooksStore` (signal-based state).
  - `pages/books-page/`: the routed page.
  - `ui/`: `BookForm` and `BookList`.
