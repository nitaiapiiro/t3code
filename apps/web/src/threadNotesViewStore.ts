import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { create } from "zustand";

export const useThreadNotesViewStore = create<{
  mainThreadKey: string | null;
  open: (ref: ScopedThreadRef) => void;
  close: () => void;
}>((set) => ({
  mainThreadKey: null,
  open: (ref) => set({ mainThreadKey: scopedThreadKey(ref) }),
  close: () => set({ mainThreadKey: null }),
}));
