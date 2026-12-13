import type { ThreadNotes } from "@t3tools/contracts";

type Snapshot = { text: string; dirty: boolean; status: "saved" | "saving" | "error" };

/** Shared by the main and side editors; pending text survives closing either surface. */
export function createThreadNotesDraft(initial: ThreadNotes) {
  let snapshot: Snapshot = { text: initial.text, dirty: false, status: "saved" };
  let updatedAt = initial.updatedAt;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const publish = (next: Snapshot) => {
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const flush = (save: (text: string) => Promise<ThreadNotes | null>): Promise<void> => {
    clearTimeout(timer);
    if (pending)
      return pending.then(() =>
        snapshot.dirty && snapshot.status !== "error" ? flush(save) : undefined,
      );
    if (!snapshot.dirty) return Promise.resolve();
    const text = snapshot.text;
    publish({ ...snapshot, status: "saving" });
    pending = save(text).then((result) => {
      pending = undefined;
      if (result === null) {
        publish({ ...snapshot, status: "error" });
        return;
      }
      updatedAt = result.updatedAt;
      publish({ ...snapshot, dirty: snapshot.text !== text, status: "saved" });
      if (snapshot.dirty) return flush(save);
    });
    return pending;
  };
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    isUnused: () => listeners.size === 0,
    receive: (notes: ThreadNotes) => {
      if (snapshot.dirty || pending || notes.updatedAt === updatedAt) return;
      if (updatedAt !== null && notes.updatedAt !== null && notes.updatedAt < updatedAt) return;
      updatedAt = notes.updatedAt;
      publish({ text: notes.text, dirty: false, status: "saved" });
    },
    edit: (text: string, save: (text: string) => Promise<ThreadNotes | null>) => {
      publish({ text, dirty: true, status: "saving" });
      clearTimeout(timer);
      timer = setTimeout(() => {
        void flush(save);
      }, 600);
    },
    flush,
  };
}

export const threadNotesDrafts = new Map<string, ReturnType<typeof createThreadNotesDraft>>();
