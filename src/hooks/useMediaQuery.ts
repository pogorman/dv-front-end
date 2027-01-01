import { useCallback, useSyncExternalStore } from "react";

/** Screens this narrow get the phone layout: the sidebar starts closed and opens over the page. */
export const NARROW_SCREEN = "(max-width: 720px)";

/** True while the screen matches the media query, and kept up to date as it is resized or turned. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
