import { WS_METHODS } from "@t3tools/contracts";
import type { Atom } from "effect/reactivity";

import type { EnvironmentRegistry } from "../connection/registry.ts";
import { createEnvironmentRpcCommand, createEnvironmentRpcQueryAtomFamily } from "./runtime.ts";

export function createThreadNotesEnvironmentAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
) {
  return {
    notes: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: "environment-data:thread-notes:get",
      tag: WS_METHODS.threadNotesGet,
      // Another device may have edited the notes since this one last opened them.
      staleTimeMs: 0,
    }),
    /** Saves apply in order per thread, so a later keystroke never loses to an earlier save. */
    setNotes: createEnvironmentRpcCommand(runtime, {
      label: "environment-command:thread-notes:set",
      tag: WS_METHODS.threadNotesSet,
      concurrency: {
        mode: "serial",
        key: ({ environmentId, input }) => JSON.stringify([environmentId, input.threadId]),
      },
    }),
  };
}
