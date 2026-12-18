import { useBlocker } from "@tanstack/react-router"

/** Asks before navigating away from an edit that has not been saved. */
export function useUnsavedChanges(dirty: boolean) {
  useBlocker({
    shouldBlockFn: () =>
      dirty && !window.confirm("Leave without saving your edit?"),
    enableBeforeUnload: dirty,
  })
}
