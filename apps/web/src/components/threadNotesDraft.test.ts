import { ThreadId } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";
import { createThreadNotesDraft } from "./threadNotesDraft";

it("preserves edits across refetches and serializes a newer edit behind the in-flight save", async () => {
  const initial = { threadId: ThreadId.make("notes"), text: "original", updatedAt: null };
  const draft = createThreadNotesDraft(initial);
  const first = Promise.withResolvers<typeof initial>();
  const save = vi
    .fn()
    .mockImplementationOnce(() => first.promise)
    .mockImplementation(async (text: string) => ({ ...initial, text }));
  draft.edit("first", save);
  const saving = draft.flush(save);
  draft.edit("latest", save);
  draft.receive({ ...initial, text: "remote" });
  expect(draft.getSnapshot().text).toBe("latest");
  expect(save).toHaveBeenCalledTimes(1);
  first.resolve({ ...initial, text: "first" });
  await saving;
  expect(save.mock.calls.map(([text]) => text)).toEqual(["first", "latest"]);
  expect(draft.getSnapshot()).toEqual({ text: "latest", dirty: false, status: "saved" });
});

it("retains a failed draft for retry, including an empty note", async () => {
  const initial = { threadId: ThreadId.make("notes"), text: "original", updatedAt: null };
  const draft = createThreadNotesDraft(initial);
  const save = vi
    .fn()
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...initial, text: "" });
  draft.edit("", save);
  await draft.flush(save);
  draft.receive(initial);
  expect(draft.getSnapshot()).toEqual({ text: "", dirty: true, status: "error" });
  await draft.flush(save);
  expect(draft.getSnapshot()).toEqual({ text: "", dirty: false, status: "saved" });
});
