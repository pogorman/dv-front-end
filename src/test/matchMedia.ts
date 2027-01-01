import { vi } from "vitest";

// jsdom has no matchMedia. This stands in for it and lets a test change the screen width.

type Listener = (event: { matches: boolean }) => void;

let narrow = false;
const listeners = new Set<Listener>();

/** Install the stand-in, starting at a wide (desktop) or narrow (phone) screen. */
export function mockScreen(isNarrow: boolean): void {
  narrow = isNarrow;
  listeners.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      media: query,
      // Every width query in the app asks "is the screen narrow?"
      get matches() {
        return query.includes("max-width") ? narrow : false;
      },
      addEventListener: (_: string, listener: Listener) => listeners.add(listener),
      removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
    }))
  );
}

/** Resize the screen and tell everything that is listening. */
export function resizeScreen(isNarrow: boolean): void {
  narrow = isNarrow;
  listeners.forEach((listener) => listener({ matches: isNarrow }));
}
