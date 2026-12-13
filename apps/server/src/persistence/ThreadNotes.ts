import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SqlSchema from "effect/sql/SqlSchema";

import {
  ThreadNotes,
  ThreadNotesError,
  type ThreadNotesGetInput,
  type ThreadNotesSetInput,
} from "@t3tools/contracts";

const ThreadNotesRow = Schema.Struct({
  text: Schema.String,
  updatedAt: Schema.String,
});

export class ThreadNotesRepository extends Context.Service<
  ThreadNotesRepository,
  {
    readonly get: (input: ThreadNotesGetInput) => Effect.Effect<ThreadNotes, ThreadNotesError>;
    readonly set: (input: ThreadNotesSetInput) => Effect.Effect<ThreadNotes, ThreadNotesError>;
  }
>()("t3/persistence/ThreadNotes/ThreadNotesRepository") {}

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const findRow = SqlSchema.findOneOption({
    Request: Schema.String,
    Result: ThreadNotesRow,
    execute: (threadId) => sql`
      SELECT text AS "text", updated_at AS "updatedAt"
      FROM nitai_thread_notes
      WHERE thread_id = ${threadId}
    `,
  });

  return ThreadNotesRepository.of({
    get: Effect.fn("ThreadNotesRepository.get")(function* ({ threadId }) {
      const row = yield* findRow(threadId).pipe(
        Effect.mapError((cause) => new ThreadNotesError({ threadId, operation: "get", cause })),
      );
      return Option.match(row, {
        onNone: () => ({ threadId, text: "", updatedAt: null }),
        onSome: ({ text, updatedAt }) => ({ threadId, text, updatedAt }),
      });
    }),

    set: Effect.fn("ThreadNotesRepository.set")(function* ({ threadId, text }) {
      const updatedAt = DateTime.formatIso(yield* DateTime.now);
      // Empty notes keep no row, so threads that never used notes cost nothing.
      yield* (
        text.length === 0
          ? sql`DELETE FROM nitai_thread_notes WHERE thread_id = ${threadId}`
          : sql`
              INSERT INTO nitai_thread_notes (thread_id, text, updated_at)
              VALUES (${threadId}, ${text}, ${updatedAt})
              ON CONFLICT (thread_id)
              DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at
            `
      ).pipe(
        Effect.mapError((cause) => new ThreadNotesError({ threadId, operation: "set", cause })),
      );
      return { threadId, text, updatedAt: text.length === 0 ? null : updatedAt };
    }),
  });
});

export const layer = Layer.effect(ThreadNotesRepository, make);
