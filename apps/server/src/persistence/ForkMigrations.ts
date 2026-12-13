import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import type * as SqlError from "effect/sql/SqlError";

import ThreadNotes from "./ForkMigrations/nitai_001_ThreadNotes.ts";

// Fork-only schema lives outside the numbered upstream sequence: that migrator skips every id
// up to the highest recorded one, so a fork id would collide with or block upstream's next ids.
// Entries are keyed by a `nitai_` name, run once in order, and never renamed or removed.
const forkMigrations: ReadonlyArray<
  readonly [name: string, migration: Effect.Effect<void, SqlError.SqlError, SqlClient.SqlClient>]
> = [["nitai_001_ThreadNotes", ThreadNotes]];

const pendingForkMigrations = Effect.fn("pendingForkMigrations")(function* () {
  const sql = yield* SqlClient.SqlClient;
  const ledger = yield* sql`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'nitai_fork_migrations'
  `;
  const applied = new Set(
    ledger.length === 0
      ? []
      : (yield* sql<{ readonly name: string }>`SELECT name FROM nitai_fork_migrations`).map(
          (row) => row.name,
        ),
  );
  return forkMigrations.filter(([name]) => !applied.has(name));
});

export const hasPendingForkMigrations = () =>
  Effect.map(pendingForkMigrations(), (pending) => pending.length > 0);

export const runForkMigrations = Effect.fn("runForkMigrations")(function* () {
  const sql = yield* SqlClient.SqlClient;
  const pending = yield* pendingForkMigrations();
  if (pending.length === 0) return;

  yield* sql`
    CREATE TABLE IF NOT EXISTS nitai_fork_migrations (
      name TEXT PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL
    ) WITHOUT ROWID
  `;
  for (const [name, migration] of pending) {
    const appliedAt = DateTime.formatIso(yield* DateTime.now);
    yield* sql.withTransaction(
      migration.pipe(
        Effect.andThen(
          sql`INSERT INTO nitai_fork_migrations (name, applied_at) VALUES (${name}, ${appliedAt})`,
        ),
      ),
    );
  }
  yield* Effect.log("Applied fork database migrations").pipe(
    Effect.annotateLogs({ migrations: pending.map(([name]) => name) }),
  );
});
