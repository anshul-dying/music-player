import { AsyncLocalStorage } from "node:async_hooks";
import type { LogContext } from "../types.js";

const contextStorage = new AsyncLocalStorage<LogContext>();

/** Runs `fn` within an AsyncLocalStorage log context, merging with any active parent context. */
export function runWithContext<T>(ctx: LogContext, fn: () => T): T {
  const parent = contextStorage.getStore();
  const merged: LogContext = parent ? { ...parent, ...ctx } : { ...ctx };
  return contextStorage.run(merged, fn);
}

/** Returns the active log context store for the current async execution chain, if any. */
export function getContext(): LogContext | undefined {
  return contextStorage.getStore();
}

/** Returns the active `requestId` from AsyncLocalStorage, if present. */
export function getRequestId(): string | undefined {
  return contextStorage.getStore()?.requestId;
}

/** Sets a single key on the active context store (no-op if called outside `runWithContext`). */
export function setContextValue(key: string, value: unknown): void {
  const store = contextStorage.getStore();
  if (store) {
    store[key] = value;
  }
}

/** Merges fields into the active context store (no-op if called outside `runWithContext`). */
export function updateContext(patch: Partial<LogContext>): void {
  const store = contextStorage.getStore();
  if (store) {
    Object.assign(store, patch);
  }
}
