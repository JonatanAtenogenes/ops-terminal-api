# Ops Terminal API

![CI](https://github.com/JonatanAtenogenes/ops-terminal-api/actions/workflows/ci.yml/badge.svg)

REST API that holds the core logic of [Ops Terminal](https://github.com/JonatanAtenogenes/ops-terminal), a single-user project tracker with a retro CRT terminal interface. The API owns projects, tasks, check-ins and every derived metric (progress, on-time trend, streaks, situation report), so each client only renders data.

Production: `https://ops-terminal-api.onrender.com` (every route except `/health` requires `X-API-Key`).

## Clients

| Client                       | Status                       |
| ---------------------------- | ---------------------------- |
| Ops Terminal web (SvelteKit) | Migration to the API planned |
| Ops Terminal Android         | Planned                      |

## Stack

- Hono on Node.js 22, TypeScript
- Supabase (PostgreSQL)
- Zod for environment and request validation
- Vitest, tsup, pnpm
- GitHub Actions and Render

## Design decisions

- **Logic lives in the API.** Clients do not talk to Supabase directly and do not calculate streaks or metrics.
- **Instants are stored in UTC.** `created_at`, `completed_at` and `deleted_at` are `timestamptz`; clients format them in local time.
- **Calendar days follow the client's time zone.** Check-in dates and due dates are plain `date` values. Each request sends its IANA time zone (`X-Timezone: America/Mexico_City`) so "today" and streaks match the user's day.
- **Soft delete.** Projects and tasks are hidden through `deleted_at`.

## API conventions

- **Field names are snake_case** everywhere, including computed metrics (`current_streak`), matching the database and the generated types.
- **Successful responses return the resource directly**, without an envelope.
- **Dates** are calendar days as `YYYY-MM-DD`; **instants** are ISO 8601 in UTC.
- **Routes that depend on "today"** (`POST /projects/:id/check-ins`, `POST /tasks/:id/complete`, `GET /projects/:id/status`, `GET /report`, `GET /projects/overview`) require an `X-Timezone` header with an IANA time zone, such as `America/Mexico_City`.
- **Every route except `/health` requires an `X-API-Key` header** with the server's `API_KEY`.

| Operation                  | Status | Body                           |
| -------------------------- | ------ | ------------------------------ |
| Read                       | `200`  | The resource or list           |
| Create                     | `201`  | The created resource           |
| Update                     | `200`  | The updated resource           |
| Delete                     | `204`  | Empty                          |
| `POST /tasks/:id/complete` | `200`  | `{ "task": …, "check_in": … }` |

### Errors

Every error has the same shape. Clients branch on `code`; `message` is for people.

```json
{ "error": { "code": "PROJECT_NOT_FOUND", "message": "Project not found." } }
```

| Status | Code                                  | When                                                                          |
| ------ | ------------------------------------- | ----------------------------------------------------------------------------- |
| `400`  | `VALIDATION_ERROR`                    | The body, params or query fail validation                                     |
| `400`  | `INVALID_TIMEZONE`                    | `X-Timezone` is missing or not an IANA time zone, on routes that need "today" |
| `401`  | `UNAUTHORIZED`                        | `X-API-Key` is missing or wrong                                               |
| `404`  | `ROUTE_NOT_FOUND`                     | The route does not exist                                                      |
| `404`  | `PROJECT_NOT_FOUND`, `TASK_NOT_FOUND` | The id does not exist or was deleted                                          |
| `409`  | `PROJECT_NAME_TAKEN`                  | Another active project has the same name                                      |
| `409`  | `TASK_ALREADY_DONE`                   | Completing a task that is already done                                        |
| `500`  | `INTERNAL_ERROR`                      | Unexpected failure; details stay in the server log                            |

| Method | Path                      | Description                                               | Status    |
| ------ | ------------------------- | --------------------------------------------------------- | --------- |
| GET    | `/health`                 | Service health check                                      | Available |
| GET    | `/projects`               | List projects; `?status=` filters by status               | Available |
| POST   | `/projects`               | Create a project                                          | Available |
| PATCH  | `/projects/:id/status`    | Change project status                                     | Available |
| DELETE | `/projects/:id`           | Soft delete a project                                     | Available |
| GET    | `/projects/:id/tasks`     | List tasks of a project                                   | Available |
| POST   | `/projects/:id/tasks`     | Create a task                                             | Available |
| POST   | `/tasks/:id/complete`     | Complete a task and log today's check-in                  | Available |
| DELETE | `/tasks/:id`              | Soft delete a task                                        | Available |
| POST   | `/projects/:id/check-ins` | Log a check-in                                            | Available |
| GET    | `/projects/:id/status`    | Progress, trend and streaks                               | Available |
| GET    | `/report`                 | Situation report across projects                          | Available |
| GET    | `/projects/overview`      | Active projects for the home screen, most forgotten first | Available |
| PATCH  | `/projects/:id/next-step` | Save or clear "Left off at" (`null` clears it)            | Available |

## Getting started

Requirements: Node.js 22+ and pnpm.

```bash
pnpm install
cp .env.example .env   # fill in the Supabase values
pnpm dev
```

### Environment variables

| Variable              | Description                                                                         |
| --------------------- | ----------------------------------------------------------------------------------- |
| `PORT`                | Server port (default `3000`)                                                        |
| `SUPABASE_URL`        | Supabase project URL                                                                |
| `SUPABASE_SECRET_KEY` | Server-only secret key; never expose it to a client                                 |
| `API_KEY`             | Secret clients send in `X-API-Key`; at least 32 characters (`openssl rand -hex 32`) |

### Scripts

| Script           | Description                                       |
| ---------------- | ------------------------------------------------- |
| `pnpm dev`       | Run with hot reload                               |
| `pnpm build`     | Bundle to `dist/`                                 |
| `pnpm start`     | Run the built server                              |
| `pnpm typecheck` | Type check without emitting                       |
| `pnpm test`      | Run the test suite                                |
| `pnpm db:dump`   | Dump the public schema to `supabase/schema.sql`   |
| `pnpm db:types`  | Generate `src/types/database.ts` from the project |

## Workflow

- `feature/*` and `chore/*` branches merge into `develop` through pull requests.
- `develop` merges into `main` for releases.
- CI runs type checking, tests and build on every push and pull request to `develop` and `main`.
- A push to `main` that passes CI triggers a deploy to Render.

## Development guide

Roadmap, branch workflow, Supabase CLI setup and type rules: see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
