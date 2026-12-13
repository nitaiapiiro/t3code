import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import {
  THREAD_NOTES_MAX_LENGTH,
  type ScopedThreadRef,
  type ThreadNotes,
} from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { threadNotesEnvironment } from "../state/threadNotes";
import { useAtomCommand } from "../state/use-atom-command";
import { useStableCallback } from "../hooks/useStableCallback";
import { useThreadNotesViewStore } from "../threadNotesViewStore";
import { useOpenSurfaceInMainView } from "../hooks/useOpenSurfaceInMainView";
import { Button } from "./ui/button";
import { createThreadNotesDraft, threadNotesDrafts } from "./threadNotesDraft";

export function ThreadNotesEditor({
  threadRef,
  visible = true,
  main = false,
}: {
  threadRef: ScopedThreadRef;
  visible?: boolean;
  main?: boolean;
}) {
  const query = threadNotesEnvironment.notes({
    environmentId: threadRef.environmentId,
    input: { threadId: threadRef.threadId },
  });
  const result = useAtomValue(query);
  const retry = useAtomRefresh(query);
  const cached = threadNotesDrafts.get(scopedThreadKey(threadRef));
  const openInMainView = useOpenSurfaceInMainView(threadRef);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div
        className={
          main
            ? "flex h-13 shrink-0 items-center justify-between gap-2 border-b px-5"
            : "flex items-center justify-between gap-2 border-b px-3 py-2"
        }
      >
        <span className="text-sm font-medium">
          <T>Notes</T>
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (main) useThreadNotesViewStore.getState().close();
            else openInMainView({ id: "notes", kind: "notes" });
          }}
        >
          {main ? <T>Back to chat</T> : <T>Open in main view</T>}
        </Button>
      </div>
      {result._tag === "Success" || cached ? (
        <NotesDraftEditor
          key={scopedThreadKey(threadRef)}
          threadRef={threadRef}
          visible={visible}
          initial={result._tag === "Success" ? result.value : undefined}
        />
      ) : result._tag === "Failure" ? (
        <div className="flex flex-col items-center gap-2 p-4">
          <p className="text-sm text-muted-foreground">
            <T>Couldn’t load notes.</T>
          </p>
          <Button variant="outline" size="sm" onClick={retry}>
            <T>Retry</T>
          </Button>
        </div>
      ) : (
        <p className="p-4 text-sm text-muted-foreground">
          <T>Loading notes…</T>
        </p>
      )}
    </section>
  );
}

function NotesDraftEditor({
  threadRef,
  initial,
  visible,
}: {
  threadRef: ScopedThreadRef;
  initial: ThreadNotes | undefined;
  visible: boolean;
}) {
  const gt = useGT();
  const threadKey = scopedThreadKey(threadRef);
  const allowed = useAtomValue(
    threadNotesEnvironment.setNotes.permissionAtom(threadRef.environmentId),
  );
  const send = useAtomCommand(threadNotesEnvironment.setNotes, { reportFailure: false });
  const refresh = useAtomRefresh(
    threadNotesEnvironment.notes({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId },
    }),
  );
  const [draft] = useState(() => {
    const key = scopedThreadKey(threadRef);
    const existing = threadNotesDrafts.get(key);
    if (existing) return existing;
    const created = createThreadNotesDraft(
      initial ?? { threadId: threadRef.threadId, text: "", updatedAt: null },
    );
    threadNotesDrafts.set(key, created);
    return created;
  });
  const snapshot = useSyncExternalStore(draft.subscribe, draft.getSnapshot);
  const save = useStableCallback(async (text: string) => {
    if (!allowed) return null;
    const result = await send({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId, text },
    });
    if (result._tag !== "Success") return null;
    refresh();
    return result.value;
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reconciles server answers with the external draft without replacing dirty text
  useEffect(() => {
    if (initial) draft.receive(initial);
  }, [draft, initial]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- flushes the external autosave queue when this editor is hidden or removed
  useEffect(() => {
    if (!visible) void draft.flush(save);
    return () => {
      void draft.flush(save).then(() => {
        if (
          draft.isUnused() &&
          !draft.getSnapshot().dirty &&
          threadNotesDrafts.get(threadKey) === draft
        ) {
          threadNotesDrafts.delete(threadKey);
        }
      });
    };
  }, [draft, save, visible, threadKey]);
  return (
    <>
      <textarea
        aria-label={gt("Thread notes")}
        placeholder={gt("Private scratch notes for this thread. Not sent to the agent.")}
        className="min-h-0 flex-1 resize-none bg-transparent p-4 text-sm leading-relaxed outline-none disabled:opacity-60"
        value={snapshot.text}
        disabled={!allowed}
        maxLength={THREAD_NOTES_MAX_LENGTH}
        onChange={(event) => draft.edit(event.target.value.slice(0, THREAD_NOTES_MAX_LENGTH), save)}
        onBlur={() => {
          void draft.flush(save);
        }}
      />
      <div
        className="flex min-h-9 items-center justify-between gap-2 border-t px-3 py-1 text-xs text-muted-foreground"
        role="status"
      >
        {!allowed ? (
          <T>Read-only</T>
        ) : snapshot.status === "error" ? (
          <span>
            <T>Couldn’t save notes.</T>{" "}
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                void draft.flush(save);
              }}
            >
              <T>Retry</T>
            </Button>
          </span>
        ) : snapshot.status === "saving" ? (
          <T>Saving…</T>
        ) : (
          <T>Saved</T>
        )}
        <span>
          {snapshot.text.length.toLocaleString()} / {THREAD_NOTES_MAX_LENGTH.toLocaleString()}
        </span>
      </div>
    </>
  );
}
