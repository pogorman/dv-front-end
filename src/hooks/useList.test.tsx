import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ListDef, resetLists } from "../data/listCache";
import { notifyDataChanged } from "../context/RecordPanelContext";
import { useList } from "./useList";

interface Row {
  id: string;
  name: string;
}

function makeList(load: () => Promise<Row[]>): ListDef<Row> {
  return { key: "rows", topics: ["task"], load, idOf: (row) => row.id };
}

// A page in miniature: spinner, failure, or the rows
const Page: React.FC<{ list: ListDef<Row> }> = ({ list }) => {
  const { items, loading, failed, reload } = useList(list);
  if (loading) return <div>Loading</div>;
  return (
    <div>
      {failed && <button onClick={reload}>Try again</button>}
      <ul>
        {items.map((row) => (
          <li key={row.id}>{row.name}</li>
        ))}
      </ul>
    </div>
  );
};

beforeEach(() => {
  resetLists();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("useList", () => {
  it("shows a spinner only the first time a list is loaded", async () => {
    const load = vi.fn(async () => [{ id: "1", name: "one" }]);
    const list = makeList(load);

    const first = render(<Page list={list} />);
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(await screen.findByText("one")).toBeInTheDocument();
    first.unmount();

    // Coming back to the page: the rows are there at once
    render(<Page list={list} />);
    expect(screen.queryByText("Loading")).not.toBeInTheDocument();
    expect(screen.getByText("one")).toBeInTheDocument();
  });

  it("shares one load between two components showing the same list", async () => {
    const load = vi.fn(async () => [{ id: "1", name: "one" }]);
    const list = makeList(load);
    render(
      <>
        <Page list={list} />
        <Page list={list} />
      </>
    );
    expect(await screen.findAllByText("one")).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("refreshes in place when a record of its kind changes", async () => {
    const load = vi
      .fn<() => Promise<Row[]>>()
      .mockResolvedValueOnce([{ id: "1", name: "one" }])
      .mockResolvedValueOnce([{ id: "1", name: "renamed" }]);
    render(<Page list={makeList(load)} />);
    await screen.findByText("one");

    act(() => notifyDataChanged("task"));
    // No spinner while the refresh is out
    expect(screen.queryByText("Loading")).not.toBeInTheDocument();
    expect(await screen.findByText("renamed")).toBeInTheDocument();
  });

  it("says a failed load failed, and loads when asked to try again", async () => {
    const load = vi
      .fn<() => Promise<Row[]>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([{ id: "1", name: "one" }]);
    render(<Page list={makeList(load)} />);

    const retry = await screen.findByText("Try again");
    expect(screen.queryByText("one")).not.toBeInTheDocument();
    act(() => retry.click());
    expect(await screen.findByText("one")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Try again")).not.toBeInTheDocument());
  });
});
