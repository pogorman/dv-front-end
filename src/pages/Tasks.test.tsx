import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return {
    ...real,
    getActionItems: vi.fn(),
    getAccounts: vi.fn(),
    createActionItem: vi.fn(),
    updateActionItem: vi.fn(),
  };
});

import { useRecordPanel } from "../context/RecordPanelContext";
import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { mockScreen } from "../test/matchMedia";
import { renderInApp } from "../test/render";
import { ActionItem } from "../types";
import { Tasks } from "./Tasks";

// What only the Tasks page does. What every list page does is in listPages.test.tsx.

const fabrikam = { accountid: "acc-fabrikam", name: "Fabrikam" };

const proposal: ActionItem = {
  tdvsp_actionitemid: "task-work",
  tdvsp_name: "Send the proposal",
  tdvsp_date: "2027-03-09T00:00:00Z",
  tdvsp_description: "Final pricing",
  tdvsp_taskstatus: 468510001,
  tdvsp_priority: 468510003,
  tdvsp_tasktype: 468510001,
  _tdvsp_customer_value: "acc-fabrikam",
  tdvsp_Customer: fabrikam,
};
const dentist: ActionItem = {
  tdvsp_actionitemid: "task-personal",
  tdvsp_name: "Call the dentist",
  tdvsp_date: "2027-03-10T00:00:00Z",
  tdvsp_taskstatus: 468510000,
  tdvsp_priority: 468510001,
  tdvsp_tasktype: 468510000,
};
const course: ActionItem = {
  tdvsp_actionitemid: "task-learning",
  tdvsp_name: "Finish the agents course",
  tdvsp_date: "2027-03-11T00:00:00Z",
  tdvsp_taskstatus: 468510000,
  tdvsp_priority: 468510000,
  tdvsp_tasktype: 468510002,
};

// Shows which records are open in the side panel
const OpenRecords: React.FC = () => {
  const { stack } = useRecordPanel();
  return <div data-testid="panel">{stack.map((ref) => `${ref.type}:${ref.id}`).join(" ")}</div>;
};

const shown = (name: string) => screen.queryByRole("button", { name }) !== null;
const rowOf = (name: string) => screen.getByRole("button", { name }).closest('[role="row"]') as HTMLElement;

function choose(box: HTMLElement, option: string) {
  fireEvent.click(box);
  fireEvent.click(screen.getByRole("option", { name: option }));
}

/** Pick a value from the menu behind a status or priority pill */
function changePill(row: HTMLElement, pill: RegExp, to: string) {
  fireEvent.click(within(row).getByRole("button", { name: pill }));
  fireEvent.click(screen.getByRole("menuitem", { name: to }));
}

beforeEach(() => {
  resetLists();
  mockScreen(false);
  vi.mocked(service.getActionItems).mockReset().mockResolvedValue([proposal, dentist, course]);
  vi.mocked(service.getAccounts).mockReset().mockResolvedValue([fabrikam]);
  vi.mocked(service.createActionItem).mockReset().mockResolvedValue(proposal);
  vi.mocked(service.updateActionItem).mockReset().mockResolvedValue(proposal);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the kinds of task on the Tasks page", () => {
  it("shows work tasks to begin with, and not personal or learning ones", async () => {
    renderInApp(<Tasks />);

    expect(await screen.findByRole("button", { name: "Send the proposal" })).toBeInTheDocument();
    expect(shown("Call the dentist")).toBe(false);
    expect(shown("Finish the agents course")).toBe(false);
  });

  it("shows only the kind that is chosen, or every kind for All", async () => {
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });
    const kind = screen.getByRole("combobox", { name: "Task type" });

    choose(kind, "Personal");
    expect([shown("Send the proposal"), shown("Call the dentist"), shown("Finish the agents course")]).toEqual([false, true, false]);

    choose(kind, "Learning");
    expect([shown("Send the proposal"), shown("Call the dentist"), shown("Finish the agents course")]).toEqual([false, false, true]);

    choose(kind, "All");
    expect([shown("Send the proposal"), shown("Call the dentist"), shown("Finish the agents course")]).toEqual([true, true, true]);
  });

  it("says nothing matches, and points at the type filter, when the kind chosen has no tasks", async () => {
    vi.mocked(service.getActionItems).mockResolvedValue([dentist]);
    renderInApp(<Tasks />);

    expect(await screen.findByText("No tasks match")).toBeInTheDocument();
    expect(screen.getByText("Try a different search, or switch the type filter to All.")).toBeInTheDocument();
  });

  it("finds a task by its account's name as well as its own", async () => {
    vi.mocked(service.getActionItems).mockResolvedValue([proposal, { ...course, tdvsp_tasktype: 468510001 }]);
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Finish the agents course" });

    fireEvent.change(screen.getByPlaceholderText("Search tasks..."), { target: { value: "fabrik" } });
    expect([shown("Send the proposal"), shown("Finish the agents course")]).toEqual([true, false]);
  });
});

describe("changing a task from the list", () => {
  it("shows the new status at once, and saves only the status", async () => {
    // The save never comes back, so what is on screen can only be the change made ahead of it
    vi.mocked(service.updateActionItem).mockReturnValue(new Promise(() => {}));
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });

    changePill(rowOf("Send the proposal"), /^Status: In progress\./, "Complete");

    expect(within(rowOf("Send the proposal")).getByRole("button", { name: /^Status: Complete\./ })).toBeInTheDocument();
    expect(service.updateActionItem).toHaveBeenCalledWith("task-work", { tdvsp_taskstatus: 468510005 });
  });

  it("shows the new priority at once, and saves only the priority", async () => {
    vi.mocked(service.updateActionItem).mockReturnValue(new Promise(() => {}));
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });

    changePill(rowOf("Send the proposal"), /^Priority: High\./, "Top priority");

    expect(within(rowOf("Send the proposal")).getByRole("button", { name: /^Priority: Top priority\./ })).toBeInTheDocument();
    expect(service.updateActionItem).toHaveBeenCalledWith("task-work", { tdvsp_priority: 468510002 });
  });

  it("puts the old status back and says so when the save fails", async () => {
    vi.mocked(service.updateActionItem).mockRejectedValue(new Error("offline"));
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });

    changePill(rowOf("Send the proposal"), /^Status: In progress\./, "Complete");

    expect(await screen.findByText("Couldn't update the task")).toBeInTheDocument();
    expect(within(rowOf("Send the proposal")).getByRole("button", { name: /^Status: In progress\./ })).toBeInTheDocument();
  });

  it("does not save when the value chosen is the one it already has", async () => {
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });

    changePill(rowOf("Send the proposal"), /^Status: In progress\./, "In progress Current");

    expect(service.updateActionItem).not.toHaveBeenCalled();
  });

  it("loads the list again after a change, so the other pages agree", async () => {
    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });
    expect(service.getActionItems).toHaveBeenCalledTimes(1);

    changePill(rowOf("Send the proposal"), /^Status: In progress\./, "On hold");

    await waitFor(() => expect(service.getActionItems).toHaveBeenCalledTimes(2));
  });
});

describe("the New Task form", () => {
  const form = () => within(screen.getByRole("dialog"));

  it("dates a task today when the date is left empty", async () => {
    // 5 March 2027, mid-afternoon wherever the tests run
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 2, 5, 15, 0, 0));
    renderInApp(<Tasks />);
    fireEvent.click(await screen.findByRole("button", { name: "New Task" }));
    fireEvent.change(form().getByPlaceholderText("What needs to be done?"), { target: { value: "Draft the agenda" } });
    fireEvent.click(form().getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(service.createActionItem).toHaveBeenCalledWith({ tdvsp_name: "Draft the agenda", tdvsp_date: "2027-03-05" })
    );
  });

  it("sends everything that was filled in, with the account as a link to the account", async () => {
    renderInApp(<Tasks />);
    fireEvent.click(await screen.findByRole("button", { name: "New Task" }));
    fireEvent.change(form().getByPlaceholderText("What needs to be done?"), { target: { value: "Draft the agenda" } });
    fireEvent.change(form().getByPlaceholderText("Add details about this task..."), { target: { value: "Two hours, four topics" } });
    fireEvent.change(screen.getByRole("dialog").querySelector('input[type="date"]') as HTMLElement, { target: { value: "2027-03-15" } });
    // Each dropdown shows its placeholder until something is chosen
    choose(form().getByText("Select account"), "Fabrikam");
    choose(form().getByText("Select status"), "On Hold");
    choose(form().getByText("Select priority"), "High... next in line after top priority...");
    choose(form().getByText("Select type"), "Learning");
    fireEvent.click(form().getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(service.createActionItem).toHaveBeenCalledWith({
        tdvsp_name: "Draft the agenda",
        tdvsp_description: "Two hours, four topics",
        tdvsp_date: "2027-03-15",
        tdvsp_taskstatus: 468510003,
        tdvsp_priority: 468510003,
        tdvsp_tasktype: 468510002,
        "tdvsp_Customer@odata.bind": "/accounts(acc-fabrikam)",
      })
    );
  });

  it("opens as a learning task, with the list showing learning tasks, for ?new=true&type=learning", async () => {
    renderInApp(<Tasks />, "/tasks?new=true&type=learning");
    const dialog = await screen.findByRole("dialog", { name: "New Task" });
    fireEvent.change(within(dialog).getByPlaceholderText("What needs to be done?"), { target: { value: "Read the release notes" } });
    fireEvent.change(dialog.querySelector('input[type="date"]') as HTMLElement, { target: { value: "2027-03-15" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(service.createActionItem).toHaveBeenCalledWith({
        tdvsp_name: "Read the release notes",
        tdvsp_date: "2027-03-15",
        tdvsp_tasktype: 468510002,
      })
    );
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument());
    expect([shown("Send the proposal"), shown("Finish the agents course")]).toEqual([false, true]);
  });

  it("starts empty again after Cancel", async () => {
    renderInApp(<Tasks />);
    fireEvent.click(await screen.findByRole("button", { name: "New Task" }));
    fireEvent.change(form().getByPlaceholderText("What needs to be done?"), { target: { value: "Half an idea" } });
    fireEvent.click(form().getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "New Task" }));
    expect(form().getByPlaceholderText("What needs to be done?")).toHaveValue("");
    expect(service.createActionItem).not.toHaveBeenCalled();
  });
});

describe("list and tile view on the Tasks page", () => {
  it("starts as a list, switches to tiles, and is still tiles the next time the page is opened", async () => {
    const first = renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });
    expect(screen.getByRole("grid")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Tile view" }));
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    expect(shown("Send the proposal")).toBe(true);
    first.unmount();

    renderInApp(<Tasks />);
    await screen.findByRole("button", { name: "Send the proposal" });
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("opens the task when its tile is clicked anywhere, but not when its status pill is", async () => {
    localStorage.setItem("og-tasks-view-mode", "tiles");
    renderInApp(
      <>
        <Tasks />
        <OpenRecords />
      </>
    );
    const tile = (await screen.findByRole("button", { name: "Send the proposal" })).parentElement as HTMLElement;

    // The pill sits on the tile. Opening its menu must not also open the task.
    fireEvent.click(within(tile).getByRole("button", { name: /^Status: In progress\./ }));
    expect(screen.getByRole("menuitem", { name: "Complete" })).toBeInTheDocument();
    expect(screen.getByTestId("panel")).toBeEmptyDOMElement();

    // The account's name is plain text on the tile
    fireEvent.click(within(tile).getByText("Fabrikam"));
    expect(screen.getByTestId("panel").textContent).toBe("task:task-work");
  });
});
