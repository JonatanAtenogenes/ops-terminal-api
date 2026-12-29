# Development Guide

Day-to-day reference for working on `ops-terminal-api`: how to start a change, how to update the database types, and what is left on the roadmap.

## Roadmap

Each item is one branch merged into `develop` through a pull request. When a phase closes, `develop` is merged into `main` with a version tag and the phase gets its Technical Journal entry before the next one starts.

### Phase 0: Base (done)

- [x] Hono scaffold with `/health`
- [x] Environment validation and server-side Supabase client
- [x] README and CI/CD with GitHub Actions
- [x] Repositories behind interfaces

### Phase 1: Parity with the web client → `v0.1.0` (done)

- [x] `feature/schema-types`: schema in `supabase/schema.sql` and generated types
- [x] `chore/api-contract`: error format, HTTP codes and naming style
- [x] `feature/logic`: logic and tests ported from the web client as they are
- [x] `feature/projects-endpoints`
- [x] `feature/tasks-endpoints`
- [x] `feature/report-endpoints`

Done when the API does everything the web client does and CI passes. Not deployed yet.

### Phase 2: Cleanup and deploy → `v1.0.0` (done)

- [x] `fix/timezone-dates`: `X-Timezone`, calendar days in streaks, trend and report
- [x] `fix/active-status-filter`: `listActive()` filters by `status`
- [x] `feature/auth`: `X-API-Key`
- [x] `feature/next-step-overview`: `next_step` columns and the overview endpoint for Android
- [x] `chore/deploy`: Render service, secrets and deploy hook
- [x] `chore/fix-night-checkins`: back up `check_ins` and fix stored night check-in dates

Done when the API is deployed, protected and calculates days in the client's time zone.

### Later phases

- **Phase 3:** Android app v1
- **Phase 4:** the web client uses the API; RLS is closed for the anon key. The web client still writes check-in dates in UTC; the switch fixes this. If the web was used at night before it, preview with the query in `supabase/migrations/*_fix_night_check_ins.sql` and run the same update again. The web parser finds tasks by title and the database allows repeated titles in a project, so the switch should resolve tasks by id or warn when a title is ambiguous
- **Phase 5:** GitHub integration
- **Phase 6:** whatever two weeks of real use show is missing

## Starting a change

```bash
git switch develop && git pull
git switch -c feature/<name>      # or fix/<name>, chore/<name>
```

Commit messages follow Conventional Commits: `feat:`, `fix:`, `chore:`, `test:`, `docs:`.

Before opening a pull request, run the same checks as CI:

```bash
pnpm typecheck && pnpm test && pnpm build
```

Open the pull request against `develop`, not `main`:

```bash
git push -u origin feature/<name>
gh pr create --base develop --title "feat: <summary>" --body "$(cat <<'EOF'
## Summary
- <what changed>

## Notes
- <context that the diff does not show>
EOF
)"
```

Merge only when the `ci` job passes.

## Closing a phase

1. Merge the last pull request of the phase into `develop`.
2. Open a pull request from `develop` to `main` and merge it when CI passes.
3. Tag the release:

   ```bash
   git switch main && git pull
   git tag -a vX.Y.Z -m "Phase N: <name>" && git push origin vX.Y.Z
   ```

4. Check in GitHub Actions that the `deploy` job ran, and in Render that the new version is live. Render must be deploying `main` (see [Deploy](#deploy)).
5. Write the Technical Journal entry for the phase.
6. Check the phase off in this guide.

## Environment files

| File            | Used by                     | Contents                                                 | In git |
| --------------- | --------------------------- | -------------------------------------------------------- | ------ |
| `.env`          | The API server (`pnpm dev`) | `PORT`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `API_KEY` | No     |
| `.env.example`  | Reference                   | Variable names without values                            | Yes    |
| `.env.supabase` | The Supabase CLI            | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`          | No     |

The CLI token lives apart from `.env` because it gives access to the whole Supabase account and the server does not need it.

Values with shell characters such as `)`, `$` or `!` go in single quotes:

```
SUPABASE_DB_PASSWORD='value)with$symbols'
```

## Deploy

The API runs on Render as a web service at `https://ops-terminal-api.onrender.com`.

### How a deploy happens

1. A pull request is merged into `main`.
2. CI runs type checking, tests and build.
3. If CI passes, the `deploy` job calls the Render deploy hook.
4. Render builds the branch set in its settings and swaps the new version in once `/health` answers.

Auto-deploy is off in Render, so a commit only reaches production after CI passes.

The deploy hook deploys whatever branch Render has configured, not the commit CI tested, so that branch must stay `main`. Before `v1.0.0` it was `develop`, because `main` (`v0.1.0`) had no API key check.

### Render settings

| Setting           | Value                                          |
| ----------------- | ---------------------------------------------- |
| Branch            | `main`                                         |
| Build Command     | `pnpm install --frozen-lockfile && pnpm build` |
| Start Command     | `pnpm start`                                   |
| Health Check Path | `/health`                                      |
| Auto-Deploy       | Off                                            |

Render reads the pnpm version from `packageManager`. Do not add `corepack enable`: it tries to write to a read-only `/usr/bin` and fails the build.

### Secrets

| Where                      | Name                     | Value                                           |
| -------------------------- | ------------------------ | ----------------------------------------------- |
| Render → Environment       | `SUPABASE_URL`           | Project URL                                     |
| Render → Environment       | `SUPABASE_SECRET_KEY`    | Server secret key                               |
| Render → Environment       | `API_KEY`                | `openssl rand -hex 32`, different from local    |
| Render → Environment       | `NODE_VERSION`           | `22` (same as CI; `.node-version` also pins it) |
| GitHub → Secrets → Actions | `RENDER_DEPLOY_HOOK_URL` | Render → Settings → Deploy Hook                 |

`PORT` is not set: Render injects it. The deploy hook URL triggers a deploy by itself, so it is a repository secret, not an environment secret (the `deploy` job declares no environment). If it is missing, the job skips the deploy without failing.

### Checking production

```bash
read -rs RENDER_KEY   # paste the Render API_KEY; it is not shown or saved in history
URL=https://ops-terminal-api.onrender.com
curl -s $URL/health
curl -s $URL/projects/overview -H "X-API-Key: $RENDER_KEY" -H 'X-Timezone: America/Mexico_City'
```

On the free plan the service sleeps after a while without traffic, so the first request can take about 50 seconds.

## Supabase CLI

### First-time setup on a machine

1. Create a read-only access token in the account that owns the project: `supabase.com/dashboard/account/tokens`.
2. Put the token and the database password in `.env.supabase`.
3. Load it and link the project:

   ```bash
   set -a; source .env.supabase; set +a
   pnpm exec supabase link --project-ref mgidleozmzuvnyjlelee
   ```

`SUPABASE_ACCESS_TOKEN` takes priority over `supabase login`, so this repository uses its own account while other projects keep theirs. The variables only last for the current terminal; load them again in a new one.

### When the database changes

1. Create a migration and apply it:

   ```bash
   pnpm exec supabase migration new <name>
   # write the SQL in the new file under supabase/migrations/
   pnpm exec supabase db push --remote
   ```

   Back up the data first (`supabase db dump --remote --data-only -f backups/<date>.sql`) when the migration changes existing rows.

2. Refresh the schema and the types:

   ```bash
   set -a; source .env.supabase; set +a
   pnpm db:dump && pnpm db:types
   ```

3. If the change adds or removes a value in a `CHECK` constraint, update the matching list in `src/types/app-database.ts`.
4. Run `pnpm typecheck && pnpm test`. `test/schemaConstraints.test.ts` fails if the lists and the constraints disagree.
5. Commit `supabase/schema.sql` and `src/types/database.ts` together with the code that uses the change.

## Type rules

- **Never edit `src/types/database.ts`.** `pnpm db:types` overwrites it.
- **Fixes to generated types go in `src/types/app-database.ts`.** The generator types `CHECK` columns as `string`; that file narrows them with `MergeDeep`.
- **The Supabase client is always typed:** `createClient<Database>` and `SupabaseClient<Database>`, with `Database` imported from `app-database`. Without it, queries return `any` and the compiler stops checking table names, columns and values.
- **`New*` types only include what a client may send.** `id`, `created_at` and `deleted_at` stay under the database's control.
- **Data that leaves the API is snake_case**, including results built in `src/logic/`. Variables, functions and parameters stay camelCase.

## Time rules

- **Instants are UTC:** `created_at`, `completed_at`, `deleted_at`.
- **Calendar days are `YYYY-MM-DD` strings** in the client's time zone: check-in dates and due dates. Never derive a day from the server clock.

## Known risks

- RLS allows full access for the anon key, which is public in the web client's bundle. It is closed in Phase 4, when the web client stops talking to Supabase directly.
