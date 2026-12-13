import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  // No foreign key to the thread projection: projection replay rebuilds those rows, and a
  // cascade would erase notes the event log never recorded.
  yield* sql`
    CREATE TABLE IF NOT EXISTS nitai_thread_notes (
      thread_id TEXT PRIMARY KEY NOT NULL,
      text TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) WITHOUT ROWID
  `;
});
