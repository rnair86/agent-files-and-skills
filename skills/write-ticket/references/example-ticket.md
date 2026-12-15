# Example Ticket (2 Points)

Use this example as a calibration reference for the specificity expected by `write-ticket`.

```markdown
Title: Enforce pagination limit bounds on GET /api/v1/projects

## To-Do
Validate the `limit` query parameter on `GET /api/v1/projects` so values must be integers between 1 and 100, defaulting to 20 when omitted. Return HTTP 400 with the standard `ValidationError` payload for out-of-range or non-integer values.

## Context
Clients currently pass `limit=10000` or `limit=-1`, causing slow full-table scans and unexpected empty responses. Capping `limit` protects database latency and aligns this endpoint with `GET /api/v1/users`.

## Target Files & Components
- `src/routes/projects.ts` (`listProjectsHandler`, `listProjectsQuerySchema`) - add `limit` validation to query schema and pass parsed value to service.
- `src/routes/users.ts` (`listUsersQuerySchema`) - reference pattern for integer query coercion and error formatting (read-only).
- `tests/routes/projects.test.ts` (`GET /api/v1/projects`) - add default, boundary, and invalid-input test cases.

## Implementation Plan
1. In `src/routes/projects.ts`, update `listProjectsQuerySchema` (Zod) to define `limit`:
   - Coerce string query param to integer using `parsePositiveInt` from `src/lib/validation.ts` (same pattern as `listUsersQuerySchema` in `src/routes/users.ts:18-24`).
   - Default to `20` when `limit` is omitted or `undefined`.
   - Enforce `min(1)` and `max(100)`.
2. On schema failure, throw `new ValidationError("limit must be an integer between 1 and 100", { field: "limit" })` from `src/lib/errors.ts` so the global error middleware returns HTTP `400` with `{ "error": "VALIDATION_ERROR", "message": "limit must be an integer between 1 and 100", "field": "limit" }`.
3. Pass `parsed.limit` to `projectService.listProjects({ limit: parsed.limit, cursor: parsed.cursor })`.
4. Add unit/route tests in `tests/routes/projects.test.ts` covering omitted limit, boundary values (`1`, `100`), out-of-range (`0`, `101`, `-5`), and non-integer (`"abc"`, `"10.5"`).

## Out of Scope
- Changing cursor pagination format or `projectService.listProjects` SQL queries.
- Updating other endpoints beyond `GET /api/v1/projects`.

## Acceptance Criteria
- Given no `limit` query parameter, when calling `GET /api/v1/projects`, then the response is HTTP 200 with at most 20 items.
- Given `limit=1` or `limit=100`, when calling `GET /api/v1/projects`, then the response is HTTP 200 and passes that exact limit to the service.
- Given `limit=0`, `limit=101`, `limit=-5`, `limit=abc`, or `limit=10.5`, when calling `GET /api/v1/projects`, then the response is HTTP 400 with `{ "error": "VALIDATION_ERROR", "message": "limit must be an integer between 1 and 100", "field": "limit" }`.

## Verification
- Tests to add/update: `tests/routes/projects.test.ts` covering default limit (AC 1), boundaries `1` and `100` (AC 2), and invalid inputs `0`, `101`, `-5`, `abc`, `10.5` (AC 3).
- Commands: `pnpm test tests/routes/projects.test.ts`, `pnpm typecheck`, `pnpm lint`

## Dependencies
- None

## Story Points
`2` - Touches two files following the existing query validation pattern in `src/routes/users.ts`.
```
