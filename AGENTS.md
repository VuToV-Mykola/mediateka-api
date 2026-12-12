# mediateka-api

## Checks

Run all four before you report a change as done:

```sh
npm run lint
npm run typecheck
npm run format:check
npm run docs:lint
```

Ask the user before you run `npm run db:reset`: it deletes all data in `dev.db`.

## Reuse before adding

Reach for these before you write a new helper or schema.

- **Request validation**: `validate({ body, query, params })` in `src/middleware/validate.ts`. Controllers read parsed query and params from `res.locals.query` and `res.locals.params`, because `req.query` is read-only in Express 5.
- **Current user**: the `authenticate` middleware, then `getAuthUser(res)`, both in `src/middleware/authenticate.ts`.
- **Session cookie**: `readSessionToken`, `setSessionCookie`, `clearSessionCookie` in `src/middleware/authenticate.ts`.
- **Token hashing**: `hashToken` in `src/helpers/hash-token.ts`.
- **Status, rating, completion date**: `applyCompletionRule` in `src/media/completion-rule.ts`. Every create or update of a media item goes through it.
- **Errors**: throw `createError(status, message)` from `http-errors`. For a 400 about one field, throw a `ZodError` with that field's path, as `completion-rule.ts` does: `error-handler.ts` files every `HttpError` 400 under `errors.body`.
- **Media schemas** in `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `mediaIdParamsSchema`, and the module-private `titleSchema`. Change enum values in `prisma/schema.prisma`; the Zod enums derive from it.
- **Auth schemas** in `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema`, and the module-private `emailSchema`.
- **Media response shape**: `mediaSelect` and the `MediaItem` type in `src/media/media.service.ts`.
- **Environment**: `env` from `src/config/env.ts`. Add a new variable to `envSchema` and to `.env.example`.

## Rules

- Every media query filters by `userId`, so another user's item answers 404, the same as a missing one.
- Body schemas use `z.strictObject`. Query schemas use `z.object`, so unknown query parameters are ignored on purpose.
- Write code comments in English in this project.
- After you edit `prisma/schema.prisma`, regenerate the gitignored client in `generated/prisma/` (`npm run setup` does it).

## Docs

- `PRD.md`: read it before you change endpoint behaviour, validation or a business rule, and when the intended behaviour of a request is unclear.
- `docs/openapi.yaml`: update it together with the code when an endpoint changes.
- `specs/`: one spec per feature. Read the feature's spec before you build or change that feature.
- `ROADMAP.md`: read it when you choose the next task, or when the user asks what is planned.
