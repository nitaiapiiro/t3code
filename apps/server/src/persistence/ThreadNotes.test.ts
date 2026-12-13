import { assert, it } from "@effect/vitest";
import { ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as Sqlite from "./Sqlite.ts";
import * as ThreadNotes from "./ThreadNotes.ts";

const layer = ThreadNotes.layer.pipe(Layer.provide(Sqlite.layerMemory));
const threadId = ThreadId.make("thread-notes-test");

it.layer(layer)("ThreadNotesRepository", (it) => {
  it.effect("saves, replaces, and clears a thread's notes", () =>
    Effect.gen(function* () {
      const notes = yield* ThreadNotes.ThreadNotesRepository;

      const empty = yield* notes.get({ threadId });
      assert.deepStrictEqual(empty, { threadId, text: "", updatedAt: null });

      yield* notes.set({ threadId, text: "first" });
      const saved = yield* notes.set({ threadId, text: "second\n<b>kept verbatim</b>" });
      const read = yield* notes.get({ threadId });
      assert.strictEqual(read.text, "second\n<b>kept verbatim</b>");
      assert.strictEqual(read.updatedAt, saved.updatedAt);

      const cleared = yield* notes.set({ threadId, text: "" });
      assert.deepStrictEqual(cleared, { threadId, text: "", updatedAt: null });
      assert.deepStrictEqual(yield* notes.get({ threadId }), cleared);
    }),
  );
});
