import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FRESH_MS,
  ListDef,
  getListState,
  invalidateTopic,
  loadList,
  readCachedItem,
  resetLists,
  setListItems,
  subscribeToList,
} from "./listCache";

interface Row {
  id: string;
  name: string;
}

// A promise the test settles by hand, to hold a load "in flight"
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeList(load: () => Promise<Row[]>): ListDef<Row> {
  return { key: "rows", topics: ["task"], load, idOf: (row) => row.id };
}

const one: Row[] = [{ id: "1", name: "one" }];
const two: Row[] = [
  { id: "1", name: "one" },
  { id: "2", name: "two" },
];

beforeEach(() => {
  resetLists();
  vi.useRealTimers();
});

describe("list cache", () => {
  it("starts with nothing loaded", () => {
    const list = makeList(async () => one);
    expect(getListState(list)).toMatchObject({ items: [], loaded: false, failed: false });
  });

  it("loads a list once and hands the same answer to everyone who asked", async () => {
    const load = vi.fn(async () => one);
    const list = makeList(load);
    const [a, b] = await Promise.all([loadList(list), loadList(list)]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(a).toEqual(one);
    expect(b).toEqual(one);
    expect(getListState(list)).toMatchObject({ items: one, loaded: true, failed: false });
  });

  it("answers from memory while the list is fresh", async () => {
    const load = vi.fn(async () => one);
    const list = makeList(load);
    await loadList(list);
    await loadList(list);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads again once the list is no longer fresh, keeping the old rows on screen meanwhile", async () => {
    vi.useFakeTimers();
    const second = deferred<Row[]>();
    const load = vi.fn<() => Promise<Row[]>>().mockResolvedValueOnce(one).mockReturnValueOnce(second.promise);
    const list = makeList(load);
    await loadList(list);
    vi.advanceTimersByTime(FRESH_MS + 1);
    const refresh = loadList(list);
    expect(load).toHaveBeenCalledTimes(2);
    // Still showing the first answer, and not as "loading"
    expect(getListState(list)).toMatchObject({ items: one, loaded: true });
    second.resolve(two);
    await refresh;
    expect(getListState(list).items).toEqual(two);
  });

  it("loads again when forced", async () => {
    const load = vi.fn(async () => one);
    const list = makeList(load);
    await loadList(list);
    await loadList(list, { force: true });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("tells subscribers when the rows change", async () => {
    const list = makeList(async () => one);
    const listener = vi.fn();
    const unsubscribe = subscribeToList(list, listener);
    await loadList(list);
    expect(listener).toHaveBeenCalled();
    listener.mockClear();
    unsubscribe();
    setListItems(list, two);
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps the rows it has when a reload fails, and says it failed", async () => {
    const load = vi.fn<() => Promise<Row[]>>().mockResolvedValueOnce(one).mockRejectedValueOnce(new Error("offline"));
    const list = makeList(load);
    await loadList(list);
    await expect(loadList(list, { force: true })).rejects.toThrow("offline");
    expect(getListState(list)).toMatchObject({ items: one, loaded: true, failed: true });
  });

  it("reports a first load that fails as failed, not as an empty list", async () => {
    const list = makeList(async () => {
      throw new Error("offline");
    });
    await expect(loadList(list)).rejects.toThrow("offline");
    expect(getListState(list)).toMatchObject({ items: [], loaded: false, failed: true });
  });

  it("clears the failure once a load works", async () => {
    const load = vi.fn<() => Promise<Row[]>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(one);
    const list = makeList(load);
    await expect(loadList(list)).rejects.toThrow();
    await loadList(list);
    expect(getListState(list)).toMatchObject({ items: one, loaded: true, failed: false });
  });

  it("changes rows in place", async () => {
    const list = makeList(async () => two);
    await loadList(list);
    setListItems(list, (rows) => rows.map((r) => (r.id === "2" ? { ...r, name: "changed" } : r)));
    expect(getListState(list).items[1].name).toBe("changed");
    expect(readCachedItem(list, "2")?.name).toBe("changed");
    expect(readCachedItem(list, "missing")).toBeUndefined();
  });

  describe("when records of its kind change", () => {
    it("reloads a list someone is looking at", async () => {
      const load = vi.fn<() => Promise<Row[]>>().mockResolvedValueOnce(one).mockResolvedValueOnce(two);
      const list = makeList(load);
      subscribeToList(list, () => {});
      await loadList(list);
      invalidateTopic("task");
      await vi.waitFor(() => expect(getListState(list).items).toEqual(two));
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("leaves a list nobody is looking at until it is next asked for", async () => {
      const load = vi.fn<() => Promise<Row[]>>().mockResolvedValueOnce(one).mockResolvedValueOnce(two);
      const list = makeList(load);
      await loadList(list);
      invalidateTopic("task");
      expect(load).toHaveBeenCalledTimes(1);
      await loadList(list);
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("ignores changes to other kinds of record", async () => {
      const load = vi.fn(async () => one);
      const list = makeList(load);
      subscribeToList(list, () => {});
      await loadList(list);
      invalidateTopic("idea");
      await loadList(list);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it("throws away an answer that was already on its way, and asks again", async () => {
      const first = deferred<Row[]>();
      const load = vi.fn<() => Promise<Row[]>>().mockReturnValueOnce(first.promise).mockResolvedValueOnce(two);
      const list = makeList(load);
      subscribeToList(list, () => {});
      const loading = loadList(list);
      // The record changes while the first request is still out
      invalidateTopic("task");
      first.resolve(one);
      expect(await loading).toEqual(two);
      expect(load).toHaveBeenCalledTimes(2);
      expect(getListState(list).items).toEqual(two);
    });
  });

  it("does not let a slow answer undo a change made on screen", async () => {
    const slow = deferred<Row[]>();
    const load = vi.fn<() => Promise<Row[]>>().mockResolvedValueOnce(one).mockReturnValueOnce(slow.promise).mockResolvedValueOnce([{ id: "1", name: "saved" }]);
    const list = makeList(load);
    await loadList(list);
    const refresh = loadList(list, { force: true });
    // Changed on screen while the refresh is out
    setListItems(list, [{ id: "1", name: "edited" }]);
    slow.resolve(one);
    await refresh;
    expect(getListState(list).items[0].name).toBe("saved");
    expect(load).toHaveBeenCalledTimes(3);
  });
});
