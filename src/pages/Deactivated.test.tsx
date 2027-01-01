import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return {
    ...real,
    getActionItems: vi.fn(),
    getIdeas: vi.fn(),
    getProjects: vi.fn(),
    getMeetingSummaries: vi.fn(),
    getImpacts: vi.fn(),
    getAccounts: vi.fn(),
    getCustomers: vi.fn(),
    activateActionItem: vi.fn(),
    activateAccount: vi.fn(),
  };
});

import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { renderInApp } from "../test/render";
import { Deactivated } from "./Deactivated";

const listGetters = [
  service.getActionItems,
  service.getIdeas,
  service.getProjects,
  service.getMeetingSummaries,
  service.getImpacts,
  service.getAccounts,
  service.getCustomers,
];

beforeEach(() => {
  resetLists();
  listGetters.forEach((get) => vi.mocked(get).mockReset().mockResolvedValue([]));
  vi.mocked(service.activateActionItem).mockReset().mockResolvedValue();
  vi.mocked(service.activateAccount).mockReset().mockResolvedValue();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Deactivated page", () => {
  it("asks only for deactivated records", async () => {
    renderInApp(<Deactivated />);
    await screen.findByText("Nothing is deactivated");
    for (const get of listGetters) expect(get).toHaveBeenCalledWith(1);
  });

  it("groups deactivated records by kind and leaves out kinds with none", async () => {
    vi.mocked(service.getActionItems).mockResolvedValue([
      { tdvsp_actionitemid: "t1", tdvsp_name: "Old task", tdvsp_date: "2026-01-01" },
    ]);
    vi.mocked(service.getAccounts).mockResolvedValue([{ accountid: "a1", name: "Old account" }]);
    renderInApp(<Deactivated />);

    expect(await screen.findByText("Old task")).toBeInTheDocument();
    expect(screen.getByText("Old account")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Accounts" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Ideas" })).not.toBeInTheDocument();
  });

  it("restores a record, says so, and drops it from the list", async () => {
    vi.mocked(service.getActionItems)
      .mockResolvedValueOnce([{ tdvsp_actionitemid: "t1", tdvsp_name: "Old task", tdvsp_date: "2026-01-01" }])
      .mockResolvedValue([]);
    renderInApp(<Deactivated />);

    fireEvent.click(await screen.findByRole("button", { name: "Restore Old task" }));
    await waitFor(() => expect(service.activateActionItem).toHaveBeenCalledWith("t1"));
    expect(await screen.findByText("Task restored")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Old task")).not.toBeInTheDocument());
  });

  it("says so when a restore fails, and keeps the record listed", async () => {
    vi.mocked(service.getActionItems).mockResolvedValue([
      { tdvsp_actionitemid: "t1", tdvsp_name: "Old task", tdvsp_date: "2026-01-01" },
    ]);
    vi.mocked(service.activateActionItem).mockRejectedValue(new Error("offline"));
    renderInApp(<Deactivated />);

    fireEvent.click(await screen.findByRole("button", { name: "Restore Old task" }));
    expect(await screen.findByText("Couldn't restore the task")).toBeInTheDocument();
    expect(screen.getByText("Old task")).toBeInTheDocument();
  });

  it("says the load failed when nothing could be loaded, and not that nothing is deactivated", async () => {
    listGetters.forEach((get) => vi.mocked(get).mockRejectedValue(new Error("offline")));
    renderInApp(<Deactivated />);
    expect(await screen.findByText("The deactivated records couldn't be loaded")).toBeInTheDocument();
    expect(screen.queryByText("Nothing is deactivated")).not.toBeInTheDocument();
  });
});
