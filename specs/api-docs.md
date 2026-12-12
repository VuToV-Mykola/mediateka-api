# API documentation

## Goal

A person who runs the app locally can open one page in a browser, read what every endpoint accepts, returns and fails with, log in as the demo user and send real requests from that page. The description of the API lives in `docs/openapi.yaml` in OpenAPI format and stays in step with the code.

## Behaviour

Done when:

### Page and file

1. `GET /docs/` serves a Swagger UI page as HTML with status 200. The page shows the description from `docs/openapi.yaml`.
2. `GET /docs/openapi.yaml` returns that file as it is, as `application/yaml`, so it can be loaded into another HTTP client.
3. Both addresses answer without a session and in every `NODE_ENV`, production included.
4. `GET /docs` redirects with 302 to `/docs/` and keeps the query string, for example `/docs?next=a?b` → `/docs/?next=a?b`. The redirect always stays on the same host.
5. Once the dependencies are installed and the local server runs, the page opens and sends requests with no internet connection: it loads no external resources.
6. Any other path under `/docs`, such as `GET /docs/foo`, answers 404 `{ "message": "Route not found" }`, like any unknown route. The exceptions are `/docs/openapi.yaml` and the files the page loads: its CSS, JavaScript and icons.
7. If `docs/openapi.yaml` is missing on the server, `GET /docs/openapi.yaml` answers 500 `{ "message": "Internal server error" }`, and the log shows the cause.
8. The description covers every endpoint the app serves: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`, `GET /docs` and `GET /docs/openapi.yaml`.

### Each operation

9. Each operation describes what it accepts: body, query parameters and path parameters, whichever it has.
10. Each operation describes its success status and the response body, if it has one.
11. Each operation lists every error status it can return, each with the body schema and one example that uses the message the API really sends (for example `Email is already taken` for 409, `Media item not found` for 404).
12. A 400 example shows a rule of that operation being broken (for example a `rating` for an item that is not completed, in `PATCH /media/{id}`).
13. Error bodies have two shapes, and the description shows both:
    - 400: `{ "message": "...", "errors": { "<field>": ["..."] } }`. A problem with the body as a whole, such as malformed JSON, is filed under `errors.body`.
    - Every other error status: `{ "message": "..." }`.
14. The shared responses are described once, at the top of the page, not repeated in each operation: 500 from any operation, and 413 and 415 from the JSON body parser for any request with a JSON body.

### Schemas and rules

15. Schemas show the format and the constraints of the data as the API enforces them today, for example: the title is 1 to 100 characters after trimming spaces; the type is one of book, movie, series, game; the status is one of `planned`, `in_progress`, `completed`, and a new item is planned unless the request says otherwise; the rating is a whole number from 1 to 5; a page has 20 items by default and at most 100; a password has at least 8 characters at registration.
16. Each rule that a schema cannot show is explained in a short sentence next to the operation or field it governs. The explanation stands on its own: it does not send the reader to `PRD.md`.
17. `POST /media` and `PATCH /media/{id}` explain the rating and completion rules:
    - A rating is allowed only for a completed item, and it is optional.
    - A `PATCH` without `rating` keeps the current rating while the item stays completed.
    - A rating cannot be cleared: `null` for `rating` is an error.
    - The server sets `completedAt` when the item becomes completed and keeps it until the status changes. The user cannot set or change it.
    - When the item leaves the completed status, `rating` and `completedAt` are returned as `null`.
18. The other rules are explained where they apply:
    - A `PATCH /media/{id}` with no fields answers 400.
    - An unknown field in a validated body answers 400.
    - Unknown query parameters are ignored.
    - `GET /media` lists the newest items first.
    - Emails are compared without regard to case.
    - A session lasts 7 days from login or registration.
    - Another user's item answers 404, the same as a missing item.

### Log in from the page

19. In `POST /auth/login` the example request body is filled in with the demo user: `demo@example.com` / `password123`. Running that example logs the person in.
20. After that login, the other requests sent from the page, such as `GET /media`, run as the demo user with no further step.
21. Next to the login operation, one sentence says that the demo user exists only if the seed data is loaded into the current database. Running `npm run db:reset` is not required.

### Keeping it current

22. The Docs section of `AGENTS.md` has a rule: when an endpoint changes, update `docs/openapi.yaml` together with the code. The Checks section of `AGENTS.md` lists `npm run docs:lint`.
23. Every existing endpoint answers exactly as it did before this feature.
24. When the feature is done, the API documentation line in `ROADMAP.md` is marked done. The line stays.

### Verification

25. HTTP requests to `GET /docs` and `GET /docs/openapi.yaml` show the page and the file.
26. `npm run docs:lint` reports `docs/openapi.yaml` as a valid OpenAPI document. Neither this check nor installing the dependencies sends usage telemetry.
27. In Chrome, on the local server in development mode, the demo login from the page succeeds and a protected request sent from the page after it, such as `GET /media`, succeeds.
28. In Chrome with a fresh profile and every request outside the page's origin blocked, the page shows every operation and the same login scenario succeeds.
29. `npm test` covers `GET /docs/openapi.yaml`: the file is returned as `application/yaml`, and a missing file answers 500.

## Edge cases

- **No demo user** (the seed data is not loaded into the current database): the login example answers 401 `Invalid email or password`; the note from item 21 tells the person why.
- **Not logged in, session expired, or logged out**: requests from the page answer 401, as each operation's description says.
- **Logout without a session**: `POST /auth/logout` still answers 204.
- **Email in another case**: registering `Demo@Example.com` when `demo@example.com` exists answers 409; logging in with it works.
- **Unknown path under `/docs`**: `GET /docs/foo` answers 404 `Route not found`.
- **Email with spaces around it**: rejected with 400, as the API does today.
- **Rating on an item that is not completed**, in `POST /media` or `PATCH /media/{id}`: 400 under `errors.rating`.
- **Missing `docs/openapi.yaml`**: 500 `Internal server error`; the log names the missing file.
- **Repository under a folder whose name starts with a dot**, such as `~/.claude/worktrees/`: `GET /docs/openapi.yaml` still returns the file.
- **The client aborts while the file is sent**: no error is reported.
- **Production mode**: the session cookie keeps its current behaviour, so logging in from the page in production expects HTTPS.

## Out of scope

- Any change to how the API behaves.
- Changes to `PRD.md` and `README.md`.
- Sorting the media list by rating and filtering it by type, from `ROADMAP.md`.
- Other mismatches between `PRD.md` and `ROADMAP.md`.
- Trimming spaces around an email, listed as planned in `PRD.md`.
- Logging in from the page over plain `http://localhost` in `NODE_ENV=production`.
- Automated tests for the other endpoints.

## Open questions

None.
