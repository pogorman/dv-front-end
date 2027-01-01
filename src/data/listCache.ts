import { DataTopic, subscribeToDataChanges } from "../context/RecordPanelContext";

// One copy of each list for the whole app.
//
// A page shows what is already here at once and the list is refreshed behind it,
// so moving between pages doesn't wait on the network. When a record changes
// (notifyDataChanged), every list that shows that kind of record is loaded again.

export interface ListDef<T> {
  /** Unique name for the list, e.g. "tasks" */
  key: string;
  /** Kinds of record whose changes make this list out of date */
  topics: DataTopic[];
  load: () => Promise<T[]>;
  idOf: (item: T) => string | undefined;
}

export interface ListState<T> {
  items: T[];
  /** True once a load has come back */
  loaded: boolean;
  /** True when the latest load failed. Items from an earlier load are kept. */
  failed: boolean;
}

/** How long a loaded list is used without asking Dataverse again */
export const FRESH_MS = 30_000;

interface Entry<T> {
  def: ListDef<T>;
  state: ListState<T>;
  loadedAt: number;
  stale: boolean;
  inFlight?: Promise<T[]>;
  /** Set when the list changed while a load was out, so that answer can't be trusted */
  outdated: boolean;
  listeners: Set<() => void>;
}

const entries = new Map<string, Entry<unknown>>();

function entryFor<T>(def: ListDef<T>): Entry<T> {
  let entry = entries.get(def.key) as Entry<T> | undefined;
  if (!entry) {
    entry = {
      def,
      state: { items: [], loaded: false, failed: false },
      loadedAt: 0,
      stale: false,
      outdated: false,
      listeners: new Set(),
    };
    entries.set(def.key, entry as Entry<unknown>);
  }
  return entry;
}

function setState<T>(entry: Entry<T>, state: ListState<T>): void {
  entry.state = state;
  entry.listeners.forEach((listener) => listener());
}

function fetchInto<T>(entry: Entry<T>): Promise<T[]> {
  entry.outdated = false;
  const request = entry.def
    .load()
    .then((items) => {
      entry.inFlight = undefined;
      // Something changed while this was out. Ask again instead of showing an old answer.
      if (entry.outdated) return fetchInto(entry);
      entry.loadedAt = Date.now();
      entry.stale = false;
      setState(entry, { items, loaded: true, failed: false });
      return items;
    })
    .catch((err) => {
      if (entry.inFlight === request) entry.inFlight = undefined;
      setState(entry, { ...entry.state, failed: true });
      throw err;
    });
  entry.inFlight = request;
  return request;
}

/** The list as it stands. The same object is returned until something changes. */
export function getListState<T>(def: ListDef<T>): ListState<T> {
  return entryFor(def).state;
}

/** Be told whenever the list changes. Returns the function that stops it. */
export function subscribeToList<T>(def: ListDef<T>, listener: () => void): () => void {
  const entry = entryFor(def);
  entry.listeners.add(listener);
  return () => {
    entry.listeners.delete(listener);
  };
}

/** Get the list: from memory while it is fresh, otherwise from Dataverse. */
export function loadList<T>(def: ListDef<T>, options: { force?: boolean } = {}): Promise<T[]> {
  const entry = entryFor(def);
  if (entry.inFlight) return entry.inFlight;
  const isFresh = entry.state.loaded && !entry.stale && !entry.state.failed && Date.now() - entry.loadedAt < FRESH_MS;
  if (isFresh && !options.force) return Promise.resolve(entry.state.items);
  return fetchInto(entry);
}

/** Change the rows on screen now, ahead of the save (or put them back after a failed one). */
export function setListItems<T>(def: ListDef<T>, next: T[] | ((current: T[]) => T[])): void {
  const entry = entryFor(def);
  const items = typeof next === "function" ? next(entry.state.items) : next;
  if (entry.inFlight) entry.outdated = true;
  setState(entry, { ...entry.state, items });
}

/** One row from memory, if the list has been loaded and holds it. */
export function readCachedItem<T>(def: ListDef<T>, id: string): T | undefined {
  return entryFor(def).state.items.find((item) => def.idOf(item) === id);
}

/** Records of this kind changed: reload the lists on screen, and mark the rest out of date. */
export function invalidateTopic(topic: DataTopic): void {
  entries.forEach((entry) => {
    if (!entry.def.topics.includes(topic)) return;
    entry.stale = true;
    if (entry.inFlight) {
      entry.outdated = true;
    } else if (entry.listeners.size > 0) {
      fetchInto(entry).catch((err) => console.error(`Failed to refresh ${entry.def.key}:`, err));
    }
  });
}

/** Forget everything. For tests. */
export function resetLists(): void {
  entries.clear();
}

subscribeToDataChanges(invalidateTopic);
