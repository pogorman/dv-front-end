import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return { ...real, getActionItems: vi.fn(), getActionItem: vi.fn() };
});

import { loadList, resetLists } from "../data/listCache";
import { lists, records } from "../data/records";
import { getActionItem, getActionItems } from "../services/dataverseService";
import { ActionItem } from "../types";
import { useRecord } from "./useRecord";

const listed: ActionItem = { tdvsp_actionitemid: "t1", tdvsp_name: "From the list", tdvsp_date: "2026-06-01" };

const Panel: React.FC<{ id: string }> = ({ id }) => {
  const { record, loading } = useRecord("task", id);
  if (loading) return <div>Opening</div>;
  if (!record) return <div>Missing</div>;
  return (
    <div>
      <span>{record.tdvsp_name}</span>
      <span>{record.statecode === 1 ? "deactivated" : "active"}</span>
    </div>
  );
};

beforeEach(() => {
  resetLists();
  vi.mocked(getActionItems).mockReset();
  vi.mocked(getActionItem).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("useRecord", () => {
  it("shows the copy a list already holds at once, then the record as Dataverse has it", async () => {
    vi.mocked(getActionItems).mockResolvedValue([listed]);
    await loadList(lists.tasks);
    vi.mocked(getActionItem).mockResolvedValue({ ...listed, tdvsp_name: "From Dataverse", statecode: 0 });

    render(<Panel id="t1" />);
    // No spinner: the list's copy is on screen straight away
    expect(screen.getByText("From the list")).toBeInTheDocument();
    expect(screen.getByText("active")).toBeInTheDocument();
    expect(await screen.findByText("From Dataverse")).toBeInTheDocument();
  });

  it("knows a record from the deactivated list is deactivated", async () => {
    vi.mocked(getActionItems).mockResolvedValue([listed]);
    await loadList(records.task.inactive);
    vi.mocked(getActionItem).mockReturnValue(new Promise(() => {}));

    render(<Panel id="t1" />);
    expect(screen.getByText("deactivated")).toBeInTheDocument();
  });

  it("waits for Dataverse when no list holds the record", async () => {
    vi.mocked(getActionItem).mockResolvedValue({ ...listed, statecode: 0 });
    render(<Panel id="t1" />);
    expect(screen.getByText("Opening")).toBeInTheDocument();
    expect(await screen.findByText("From the list")).toBeInTheDocument();
  });

  it("reports a record that can't be found", async () => {
    vi.mocked(getActionItem).mockRejectedValue(new Error("404"));
    render(<Panel id="gone" />);
    expect(await screen.findByText("Missing")).toBeInTheDocument();
  });

  it("keeps showing the list's copy when the refresh fails", async () => {
    vi.mocked(getActionItems).mockResolvedValue([listed]);
    await loadList(lists.tasks);
    vi.mocked(getActionItem).mockRejectedValue(new Error("offline"));
    render(<Panel id="t1" />);
    await Promise.resolve();
    expect(screen.getByText("From the list")).toBeInTheDocument();
  });
});
