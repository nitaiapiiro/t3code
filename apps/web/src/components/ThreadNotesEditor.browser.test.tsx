import "~/index.css";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { act, fakeTimers, render } from "../../test/render";

const state = vi.hoisted(() => ({ send: vi.fn(), allowed: true }));
vi.mock("../state/use-atom-command", () => ({ useAtomCommand: () => state.send }));
vi.mock("../state/threadNotes", async () => {
  const { Atom, AsyncResult } = await import("effect/reactivity");
  const { ThreadId } = await import("@t3tools/contracts");
  const notes = Atom.make(
    AsyncResult.success({
      threadId: ThreadId.make("notes-test"),
      text: "Existing notes",
      updatedAt: null,
    }),
  );
  const yes = Atom.make(true);
  const no = Atom.make(false);
  return {
    threadNotesEnvironment: {
      notes: () => notes,
      setNotes: { permissionAtom: () => (state.allowed ? yes : no) },
    },
  };
});

import { ThreadNotesEditor } from "./ThreadNotesEditor";
import { threadNotesDrafts } from "./threadNotesDraft";

function setup() {
  threadNotesDrafts.clear();
  state.allowed = true;
  state.send.mockReset();
  state.send.mockImplementation(async ({ input }) => ({
    _tag: "Success",
    value: { ...input, updatedAt: "2026-12-13T12:00:00.000Z" },
  }));
  return {
    environmentId: EnvironmentId.make("remote-notes"),
    threadId: ThreadId.make("notes-test"),
  };
}

it("loads notes, debounces edits for the remote thread, and flushes on blur", async () => {
  const threadRef = setup();
  await using screen = await render(<ThreadNotesEditor threadRef={threadRef} />);
  const editor = screen.getByRole("textbox", { name: "Thread notes" });
  await expect.element(editor).toHaveValue("Existing notes");
  using _timers = fakeTimers();
  await userEvent.fill(editor, "Private draft");
  expect(state.send).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(600));
  expect(state.send).toHaveBeenLastCalledWith({
    environmentId: threadRef.environmentId,
    input: { threadId: threadRef.threadId, text: "Private draft" },
  });
  await userEvent.fill(editor, "Final text");
  await userEvent.tab();
  expect(state.send).toHaveBeenLastCalledWith({
    environmentId: threadRef.environmentId,
    input: { threadId: threadRef.threadId, text: "Final text" },
  });
});

it("keeps notes readable without write permission", async () => {
  const threadRef = setup();
  state.allowed = false;
  await using screen = await render(<ThreadNotesEditor threadRef={threadRef} />);
  await expect.element(screen.getByRole("textbox")).toHaveValue("Existing notes");
  await expect.element(screen.getByRole("textbox")).toBeDisabled();
  expect(state.send).not.toHaveBeenCalled();
});
