import * as Schema from "effect/Schema";

import { IsoDateTime, ThreadId } from "./baseSchemas.ts";

export const THREAD_NOTES_MAX_LENGTH = 200_000;

export const ThreadNotesGetInput = Schema.Struct({
  threadId: ThreadId,
});
export type ThreadNotesGetInput = typeof ThreadNotesGetInput.Type;

export const ThreadNotesSetInput = Schema.Struct({
  threadId: ThreadId,
  text: Schema.String.check(Schema.isMaxLength(THREAD_NOTES_MAX_LENGTH)),
});
export type ThreadNotesSetInput = typeof ThreadNotesSetInput.Type;

export const ThreadNotes = Schema.Struct({
  threadId: ThreadId,
  text: Schema.String,
  /** Null until the notes are first saved. */
  updatedAt: Schema.NullOr(IsoDateTime),
});
export type ThreadNotes = typeof ThreadNotes.Type;

export class ThreadNotesError extends Schema.TaggedError<ThreadNotesError>()("ThreadNotesError", {
  threadId: ThreadId,
  operation: Schema.Literals(["get", "set"]),
  cause: Schema.optional(Schema.Defect()),
}) {
  override get message(): string {
    return this.operation === "get"
      ? "Could not load thread notes."
      : "Could not save thread notes.";
  }
}
