import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return { ...real, getActionItems: vi.fn(), getAccounts: vi.fn(), updateActionItem: vi.fn() };
});

import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { mockScreen } from "../test/matchMedia";
import { renderInApp } from "../test/render";
import { ActionItem } from "../types";
import { Personal } from "./Personal";

// What only the Personal page does. What every list page does is in listPages.test.tsx.

const dentist: ActionItem = {
  tdvsp_actionitemid: "task-dentist",
  tdvsp_name: "Call the dentist",
  tdvsp_date: "2027-03-12T00:00:00Z",
  tdvsp_taskstatus: 468510001,
  tdvsp_priority: 468510001,
  tdvsp_tasktype: 468510000,
};
const passport: ActionItem = {
  tdvsp_actionitemid: "task-passport",
  tdvsp_name: "Renew the passport",
  tdvsp_date: "2027-03-09T00:00:00Z",
  tdvsp_taskstatus: 468510000,
  tdvsp_priority: 468510003,
  tdvsp_tasktype: 468510000,
};
const taxes: ActionItem = {
  tdvsp_actionitemid: "task-taxes",
  tdvsp_name: "File the taxes",
  tdvsp_date: "2027-03-01T00:00:00Z",
  tdvsp_taskstatus: 468510005,
  tdvsp_priority: 468510002,
  tdvsp_tasktype: 468510000,
};
const proposal: ActionItem = {
  tdvsp_actionitemid: "task-proposal",
  tdvsp_name: "Send the proposal",
  tdvsp_date: "2027-03-02T00:00:00Z",
  tdvsp_taskstatus: 468510001,
  tdvsp_priority: 468510003,
  tdvsp_tasktype: 468510001,
};

const taskNames = ["Call the dentist", "Renew the passport", "File the taxes", "Send the proposal"];
/** The tasks on the page, in the order they are shown */
const namesShown = () =>
  screen
    .getAllByRole("button")
    .map((button) => button.textContent ?? "")
    .filter((text) => taskNames.includes(text));

beforeEach(() => {
  resetLists();
  mockScreen(false);
  // Later dates first, so the order on the page can't be the order they arrived in
  vi.mocked(service.getActionItems).mockReset().mockResolvedValue([dentist, passport, taxes, proposal]);
  vi.mocked(service.getAccounts).mockReset().mockResolvedValue([]);
  vi.mocked(service.updateActionItem).mockReset().mockResolvedValue(dentist);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Personal page", () => {
  it("shows personal tasks that aren't complete, soonest first, and no work tasks", async () => {
    renderInApp(<Personal />);
    await screen.findByRole("button", { name: "Call the dentist" });

    expect(namesShown()).toEqual(["Renew the passport", "Call the dentist"]);
  });

  it("says there are none yet when every personal task is complete", async () => {
    vi.mocked(service.getActionItems).mockResolvedValue([taxes, proposal]);
    renderInApp(<Personal />);

    expect(await screen.findByText("No personal tasks yet")).toBeInTheDocument();
  });

  it("starts as tiles, and as a list once the list view has been chosen", async () => {
    const first = renderInApp(<Personal />);
    await screen.findByRole("button", { name: "Call the dentist" });
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.getByRole("grid")).toBeInTheDocument();
    first.unmount();

    renderInApp(<Personal />);
    await screen.findByRole("button", { name: "Call the dentist" });
    expect(screen.getByRole("grid")).toBeInTheDocument();
  });

  it("says where a task went when it is completed here, and takes it off the page", async () => {
    vi.mocked(service.getActionItems)
      .mockResolvedValueOnce([dentist, passport])
      .mockResolvedValue([{ ...dentist, tdvsp_taskstatus: 468510005 }, passport]);
    renderInApp(<Personal />);
    const tile = (await screen.findByRole("button", { name: "Call the dentist" })).parentElement as HTMLElement;

    fireEvent.click(within(tile).getByRole("button", { name: /^Status: In progress\./ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Complete" }));

    await waitFor(() => expect(service.updateActionItem).toHaveBeenCalledWith("task-dentist", { tdvsp_taskstatus: 468510005 }));
    expect(await screen.findByText("Task completed")).toBeInTheDocument();
    expect(screen.getByText("Completed tasks aren't shown here. You'll find it on Tasks.")).toBeInTheDocument();
    expect(namesShown()).toEqual(["Renew the passport"]);
  });

  it("says nothing about completing when the status is changed to something else", async () => {
    renderInApp(<Personal />);
    const tile = (await screen.findByRole("button", { name: "Call the dentist" })).parentElement as HTMLElement;

    fireEvent.click(within(tile).getByRole("button", { name: /^Status: In progress\./ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "On hold" }));

    await waitFor(() => expect(service.updateActionItem).toHaveBeenCalledWith("task-dentist", { tdvsp_taskstatus: 468510003 }));
    await waitFor(() => expect(service.getActionItems).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("Task completed")).not.toBeInTheDocument();
  });

  it("puts the task back and says so when completing it can't be saved", async () => {
    vi.mocked(service.updateActionItem).mockRejectedValue(new Error("offline"));
    renderInApp(<Personal />);
    const tile = (await screen.findByRole("button", { name: "Call the dentist" })).parentElement as HTMLElement;

    fireEvent.click(within(tile).getByRole("button", { name: /^Status: In progress\./ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Complete" }));

    expect(await screen.findByText("Couldn't update the task")).toBeInTheDocument();
    expect(namesShown()).toEqual(["Renew the passport", "Call the dentist"]);
    expect(screen.queryByText("Task completed")).not.toBeInTheDocument();
  });
});
