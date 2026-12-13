import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

import { runForkMigrations } from "./ForkMigrations.ts";
import * as Sqlite from "./Sqlite.ts";

it.layer(Sqlite.layerMemory)("fork migrations", (it) => {
  it.effect("apply once under their own ledger, outside the numbered upstream ids", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* runForkMigrations();

      const forkRows = yield* sql<{ readonly name: string }>`
        SELECT name FROM nitai_fork_migrations
      `;
      assert.deepStrictEqual(
        forkRows.map((row) => row.name),
        ["nitai_001_ThreadNotes"],
      );
      const upstreamRows = yield* sql<{ readonly name: string }>`
        SELECT name FROM effect_sql_migrations WHERE name LIKE 'nitai%' OR name = 'ThreadNotes'
      `;
      assert.strictEqual(upstreamRows.length, 0);
      const tables = yield* sql`
        SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'nitai_thread_notes'
      `;
      assert.strictEqual(tables.length, 1);
    }),
  );
});
