import { useCallback, useEffect, useSyncExternalStore } from "react";
import { ListDef, getListState, loadList, setListItems, subscribeToList } from "../data/listCache";

export interface UseList<T> {
  items: T[];
  /** True only while the list has never been loaded. A refresh doesn't set it. */
  loading: boolean;
  /** True when the latest load failed. Items from an earlier load are still there. */
  failed: boolean;
  /** Change the rows on screen now, ahead of a save */
  setItems: (next: T[] | ((current: T[]) => T[])) => void;
  /** Ask Dataverse again, keeping the current rows on screen meanwhile */
  reload: () => Promise<void>;
}

/**
 * A list shared by every page that shows it. The page gets what is already in
 * memory at once, and the list is refreshed behind it.
 */
export function useList<T>(list: ListDef<T>): UseList<T> {
  const subscribe = useCallback((onChange: () => void) => subscribeToList(list, onChange), [list]);
  const getSnapshot = useCallback(() => getListState(list), [list]);
  const state = useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    loadList(list).catch((err) => console.error(`Failed to load ${list.key}:`, err));
  }, [list]);

  const setItems = useCallback((next: T[] | ((current: T[]) => T[])) => setListItems(list, next), [list]);
  const reload = useCallback(
    () =>
      loadList(list, { force: true }).then(
        () => undefined,
        (err) => console.error(`Failed to load ${list.key}:`, err)
      ),
    [list]
  );

  return {
    items: state.items,
    loading: !state.loaded && !state.failed,
    failed: state.failed,
    setItems,
    reload,
  };
}
