import React from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return {
    ...real,
    getActionItems: vi.fn(),
    createActionItem: vi.fn(),
    updateActionItem: vi.fn(),
    deactivateActionItem: vi.fn(),
    activateActionItem: vi.fn(),
  };
});

import { notifyDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { renderInApp } from "../test/render";
import { ActionItem } from "../types";
import { MyBoard } from "./MyBoard";

const PARKING_LOT = "og-central-parking-lot";

const fabrikam = { accountid: "acc-fabrikam", name: "Fabrikam" };

// Work tasks unless they say otherwise
const proposal: ActionItem = {
  tdvsp_actionitemid: "task-proposal",
  tdvsp_name: "Send the proposal",
  tdvsp_date: "2027-03-09T00:00:00Z",
  tdvsp_taskstatus: 468510001,
  tdvsp_priority: 468510003,
  tdvsp_tasktype: 468510001,
  _tdvsp_customer_value: "acc-fabrikam",
  tdvsp_Customer: fabrikam,
};
const workshop: ActionItem = {
  tdvsp_actionitemid: "task-workshop",
  tdvsp_name: "Book the workshop room",
  tdvsp_date: "2027-03-12T00:00:00Z",
  tdvsp_taskstatus: 468510000,
  tdvsp_priority: 468510001,
  tdvsp_tasktype: 468510001,
};
// Saved before it was given a status
const unsorted: ActionItem = {
  tdvsp_actionitemid: "task-unsorted",
  tdvsp_name: "Think about the offsite",
  tdvsp_date: "2027-03-20T00:00:00Z",
  tdvsp_tasktype: 468510001,
};
const dentist: ActionItem = {
  tdvsp_actionitemid: "task-dentist",
  tdvsp_name: "Call the dentist",
  tdvsp_date: "2027-03-10T00:00:00Z",
  tdvsp_taskstatus: 468510001,
  tdvsp_priority: 468510001,
  tdvsp_tasktype: 468510000,
};
const retired: ActionItem = {
  tdvsp_actionitemid: "task-retired",
  tdvsp_name: "Retire the old portal",
  tdvsp_date: "2027-01-15T00:00:00Z",
  tdvsp_taskstatus: 468510003,
  tdvsp_priority: 468510000,
  tdvsp_tasktype: 468510001,
};

let active: ActionItem[];
let inactive: ActionItem[];

// Shows which records are open in the side panel
const OpenRecords: React.FC = () => {
  const { stack } = useRecordPanel();
  return <div data-testid="panel">{stack.map((ref) => `${ref.type}:${ref.id}`).join(" ")}</div>;
};

function renderBoard() {
  return renderInApp(
    <>
      <MyBoard />
      <OpenRecords />
    </>
  );
}

const column = (name: string) => screen.getByRole("region", { name: new RegExp(`^${name}, `) });
const parkingLot = () => screen.getByRole("region", { name: "Parking lot" });
// The name on a card or a parked tile is a span that acts as a button. Every other button is a real one.
const names = (area: HTMLElement) =>
  within(area)
    .queryAllByRole("button")
    .filter((button) => button.tagName === "SPAN")
    .map((name) => name.textContent);

/** The card for a task, wherever on the board it is */
function card(name: string): HTMLElement {
  const title = screen
    .getAllByRole("button", { name })
    .find((button) => button.closest('[aria-label="Parking lot"]') === null) as HTMLElement;
  return title.closest("[draggable]") as HTMLElement;
}

function fromMenu(taskName: string, item: string) {
  fireEvent.click(screen.getByRole("button", { name: `More actions for ${taskName}` }));
  fireEvent.click(screen.getByRole("menuitem", { name: item }));
}

/** Drag one element onto another, the way the browser reports it */
function drag(from: HTMLElement, to: HTMLElement) {
  const dataTransfer = { setData: vi.fn(), effectAllowed: "none" };
  fireEvent.dragStart(from, { dataTransfer });
  fireEvent.dragOver(to, { dataTransfer });
  fireEvent.drop(to, { dataTransfer });
  fireEvent.dragEnd(from, { dataTransfer });
}

const parkedIds = () => (JSON.parse(localStorage.getItem(PARKING_LOT) ?? "[]") as { id: string }[]).map((item) => item.id);

function park(...items: { id: string; name: string; entityType: string; route: string }[]) {
  localStorage.setItem(PARKING_LOT, JSON.stringify(items));
}

beforeEach(() => {
  resetLists();
  active = [proposal, workshop, unsorted, dentist];
  inactive = [retired];
  vi.mocked(service.getActionItems)
    .mockReset()
    .mockImplementation(async (state = 0) => (state === 1 ? inactive : active));
  vi.mocked(service.createActionItem).mockReset();
  vi.mocked(service.updateActionItem).mockReset().mockResolvedValue(proposal);
  vi.mocked(service.deactivateActionItem).mockReset().mockResolvedValue(undefined);
  vi.mocked(service.activateActionItem).mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the board's columns", () => {
  it("puts each task in the column for its status, and one with no status in the first", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(names(column("Pondering"))).toEqual(["Book the workshop room", "Think about the offsite"]);
    expect(names(column("In progress"))).toEqual(["Send the proposal"]);
    expect(names(column("Complete"))).toEqual([]);
    expect(within(column("Complete")).getByText("Nothing here")).toBeInTheDocument();
  });

  it("says in each column's name how many tasks it holds", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(screen.getByRole("region", { name: "Pondering, 2 tasks" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "In progress, 1 task" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "On hold, 0 tasks" })).toBeInTheDocument();
  });

  it("puts the most urgent first in a column, and the soonest first among equals", async () => {
    const inColumn = (id: string, name: string, priority: ActionItem["tdvsp_priority"], date: string): ActionItem => ({
      tdvsp_actionitemid: id,
      tdvsp_name: name,
      tdvsp_date: date,
      tdvsp_taskstatus: 468510004,
      tdvsp_priority: priority,
      tdvsp_tasktype: 468510001,
    });
    active = [
      inColumn("1", "Low, early", 468510000, "2027-03-01T00:00:00Z"),
      inColumn("2", "No priority", undefined, "2027-03-01T00:00:00Z"),
      inColumn("3", "Top, later", 468510002, "2027-03-08T00:00:00Z"),
      inColumn("4", "Eh", 468510001, "2027-03-02T00:00:00Z"),
      inColumn("5", "High", 468510003, "2027-03-03T00:00:00Z"),
      inColumn("6", "Top, sooner", 468510002, "2027-03-04T00:00:00Z"),
    ];
    renderBoard();
    await screen.findByRole("button", { name: "High" });

    expect(names(column("Wrapping up"))).toEqual(["Top, sooner", "Top, later", "High", "Eh", "Low, early", "No priority"]);
  });

  it("shows a card's date and account, and says so when a task has no date", async () => {
    active = [proposal, { ...workshop, tdvsp_date: "" }];
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(within(card("Send the proposal")).getByText("3/9/2027")).toBeInTheDocument();
    expect(within(card("Send the proposal")).getByText("Fabrikam")).toBeInTheDocument();
    expect(within(card("Book the workshop room")).getByText("No date")).toBeInTheDocument();
  });

  it("shows work tasks to begin with, and counts them", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(screen.queryByRole("button", { name: "Call the dentist" })).not.toBeInTheDocument();
    expect(screen.getByText("3 tasks")).toBeInTheDocument();
  });

  it("shows the kind of task that is chosen, and still shows that kind the next time the board is opened", async () => {
    const first = renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fireEvent.click(screen.getByRole("radio", { name: "Personal" }));
    expect(names(column("In progress"))).toEqual(["Call the dentist"]);
    expect(screen.getByText("1 task")).toBeInTheDocument();
    first.unmount();

    renderBoard();
    await screen.findByRole("button", { name: "Call the dentist" });
    expect(screen.getByRole("radio", { name: "Personal" })).toBeChecked();
    expect(screen.queryByRole("button", { name: "Send the proposal" })).not.toBeInTheDocument();
  });

  it("opens a task in the side panel when its name is clicked, or Enter is pressed on it", async () => {
    renderBoard();
    fireEvent.click(await screen.findByRole("button", { name: "Send the proposal" }));
    expect(screen.getByTestId("panel").textContent).toBe("task:task-proposal");

    fireEvent.keyDown(screen.getByRole("button", { name: "Book the workshop room" }), { key: "Enter" });
    expect(screen.getByTestId("panel").textContent).toBe("task:task-proposal task:task-workshop");
  });
});

describe("moving a task on the board", () => {
  it("moves it to another column from its menu, at once, and saves only the status", async () => {
    // The save never comes back, so where the card sits can only be the move made ahead of it
    vi.mocked(service.updateActionItem).mockReturnValue(new Promise(() => {}));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fromMenu("Send the proposal", "Wrapping up");

    expect(names(column("Wrapping up"))).toEqual(["Send the proposal"]);
    expect(names(column("In progress"))).toEqual([]);
    expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", { tdvsp_taskstatus: 468510004 });
  });

  it("doesn't offer the column the task is already in", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fireEvent.click(screen.getByRole("button", { name: "More actions for Send the proposal" }));
    expect(screen.getByRole("menuitem", { name: "Pondering" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "In progress" })).not.toBeInTheDocument();
  });

  it("moves it when its card is dragged to another column", async () => {
    vi.mocked(service.updateActionItem).mockReturnValue(new Promise(() => {}));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    drag(card("Send the proposal"), column("Complete"));

    expect(names(column("Complete"))).toEqual(["Send the proposal"]);
    expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", { tdvsp_taskstatus: 468510005 });
  });

  it("saves nothing when a card is dropped on the column it is already in", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    drag(card("Send the proposal"), column("In progress"));

    expect(service.updateActionItem).not.toHaveBeenCalled();
  });

  it("gives a task with no status one, when it is dropped on the first column it was already shown in", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Think about the offsite" });

    drag(card("Think about the offsite"), column("Pondering"));

    expect(service.updateActionItem).toHaveBeenCalledWith("task-unsorted", { tdvsp_taskstatus: 468510000 });
  });

  it("puts the card back and says so when the move can't be saved", async () => {
    vi.mocked(service.updateActionItem).mockRejectedValue(new Error("offline"));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fromMenu("Send the proposal", "Complete");

    expect(await screen.findByText("Couldn't update the task")).toBeInTheDocument();
    expect(names(column("In progress"))).toEqual(["Send the proposal"]);
    expect(names(column("Complete"))).toEqual([]);
  });

  it("changes a task's priority from its card, saving only the priority", async () => {
    vi.mocked(service.updateActionItem).mockReturnValue(new Promise(() => {}));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fireEvent.click(within(card("Send the proposal")).getByRole("button", { name: /^Priority: High\./ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Low" }));

    expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", { tdvsp_priority: 468510000 });
    expect(within(card("Send the proposal")).getByRole("button", { name: /^Priority: Low\./ })).toBeInTheDocument();
  });
});

describe("adding a task on the board", () => {
  const created: ActionItem = {
    tdvsp_actionitemid: "task-new",
    tdvsp_name: "Chase the signature",
    tdvsp_date: "2027-03-05T00:00:00Z",
    tdvsp_taskstatus: 468510003,
    tdvsp_tasktype: 468510001,
  };

  function startAddingIn(columnName: string) {
    fireEvent.click(within(column(columnName)).getByRole("button", { name: "Add task" }));
    return screen.getByRole("textbox", { name: `New task in ${columnName}` });
  }

  beforeEach(() => {
    // 5 March 2027, mid-afternoon wherever the tests run
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 2, 5, 15, 0, 0));
    vi.mocked(service.createActionItem).mockResolvedValue(created);
  });

  it("adds a task on Enter: named what was typed, dated today, in that column, of the kind being shown", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "  Chase the signature " } });
    fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() =>
      expect(service.createActionItem).toHaveBeenCalledWith({
        tdvsp_name: "Chase the signature",
        tdvsp_date: "2027-03-05",
        tdvsp_taskstatus: 468510003,
        tdvsp_tasktype: 468510001,
      })
    );
  });

  it("makes it a personal task when the board is showing personal tasks, and a work task when it shows all", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fireEvent.click(screen.getByRole("radio", { name: "Personal" }));
    let box = startAddingIn("Pondering");
    fireEvent.change(box, { target: { value: "Buy a birthday card" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(service.createActionItem).toHaveBeenCalledTimes(1));
    expect(vi.mocked(service.createActionItem).mock.calls[0][0].tdvsp_tasktype).toBe(468510000);

    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    box = screen.getByRole("textbox", { name: "New task in Pondering" });
    fireEvent.change(box, { target: { value: "Review the contract" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(service.createActionItem).toHaveBeenCalledTimes(2));
    expect(vi.mocked(service.createActionItem).mock.calls[1][0].tdvsp_tasktype).toBe(468510001);
  });

  it("shows the new card without waiting for the list to load again, and keeps the box ready for the next one", async () => {
    // After the first load, Dataverse never answers again
    vi.mocked(service.getActionItems)
      .mockReset()
      .mockResolvedValueOnce(active)
      .mockReturnValue(new Promise(() => {}));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "Chase the signature" } });
    fireEvent.keyDown(box, { key: "Enter" });

    expect(await screen.findByRole("button", { name: "Chase the signature" })).toBeInTheDocument();
    expect(names(column("On hold"))).toEqual(["Chase the signature"]);
    expect(screen.getByRole("textbox", { name: "New task in On hold" })).toHaveValue("");
  });

  it("adds nothing for a name that is only spaces", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "   " } });
    fireEvent.keyDown(box, { key: "Enter" });

    expect(service.createActionItem).not.toHaveBeenCalled();
  });

  it("closes the box on Escape without adding, and forgets what was typed", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "Half a thought" } });
    fireEvent.keyDown(box, { key: "Escape" });

    expect(screen.queryByRole("textbox", { name: "New task in On hold" })).not.toBeInTheDocument();
    expect(service.createActionItem).not.toHaveBeenCalled();
    expect(startAddingIn("On hold")).toHaveValue("");
  });

  it("adds the task when the box is left with a name in it, and then closes the box", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "Chase the signature" } });
    fireEvent.blur(box);

    await waitFor(() => expect(service.createActionItem).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "New task in On hold" })).not.toBeInTheDocument());
  });

  it("closes the box without adding when it is left empty", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fireEvent.blur(startAddingIn("On hold"));

    expect(screen.queryByRole("textbox", { name: "New task in On hold" })).not.toBeInTheDocument();
    expect(service.createActionItem).not.toHaveBeenCalled();
  });

  it("adds one task, not two, when Enter and leaving the box come together", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "Chase the signature" } });
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.blur(box);

    await waitFor(() => expect(screen.queryByRole("textbox", { name: "New task in On hold" })).not.toBeInTheDocument());
    expect(service.createActionItem).toHaveBeenCalledTimes(1);
  });

  it("says so when the task can't be added, and keeps what was typed", async () => {
    vi.mocked(service.createActionItem).mockRejectedValue(new Error("offline"));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const box = startAddingIn("On hold");

    fireEvent.change(box, { target: { value: "Chase the signature" } });
    fireEvent.keyDown(box, { key: "Enter" });

    expect(await screen.findByText("Couldn't add the task")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "New task in On hold" })).toHaveValue("Chase the signature");
    expect(names(column("On hold"))).toEqual([]);
  });
});

describe("the parking lot", () => {
  it("says nothing is parked, and how to park, when it is empty", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(within(parkingLot()).getByText(/^Nothing parked\./)).toBeInTheDocument();
    expect(within(parkingLot()).getByText("0 of 5")).toBeInTheDocument();
  });

  it("parks a task from its menu: shown in the lot as a task, counted, and kept for the next visit", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fromMenu("Send the proposal", "Park");

    expect(names(parkingLot())).toEqual(["Send the proposal"]);
    expect(within(parkingLot()).getByText("Task")).toBeInTheDocument();
    expect(within(parkingLot()).getByText("1 of 5")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(PARKING_LOT) ?? "null")).toStrictEqual([
      { id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" },
    ]);
    // Parking doesn't move the task: it is still in its column
    expect(names(column("In progress"))).toEqual(["Send the proposal"]);
  });

  it("parks a task when its card is dragged onto the lot", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    drag(card("Send the proposal"), parkingLot());

    expect(parkedIds()).toEqual(["task-proposal"]);
    expect(names(parkingLot())).toEqual(["Send the proposal"]);
    expect(service.updateActionItem).not.toHaveBeenCalled();
  });

  it("offers to remove a parked task instead of parking it again, from the menu and from the tile", async () => {
    park(
      { id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" },
      { id: "task-workshop", name: "Book the workshop room", entityType: "actionitem", route: "/tasks" }
    );
    renderBoard();
    await screen.findAllByRole("button", { name: "Send the proposal" });

    fireEvent.click(screen.getByRole("button", { name: "More actions for Send the proposal" }));
    expect(screen.queryByRole("menuitem", { name: "Park" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Remove from parking lot" }));
    expect(parkedIds()).toEqual(["task-workshop"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove Book the workshop room from the parking lot" }));
    expect(parkedIds()).toEqual([]);
    expect(names(parkingLot())).toEqual([]);
  });

  it("won't take a sixth, and says it is full", async () => {
    park(
      { id: "a", name: "One", entityType: "idea", route: "/ideas" },
      { id: "b", name: "Two", entityType: "idea", route: "/ideas" },
      { id: "c", name: "Three", entityType: "idea", route: "/ideas" },
      { id: "d", name: "Four", entityType: "idea", route: "/ideas" },
      { id: "e", name: "Five", entityType: "idea", route: "/ideas" }
    );
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fromMenu("Send the proposal", "Park");

    expect(await screen.findByText("The parking lot is full")).toBeInTheDocument();
    expect(parkedIds()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("says what kind each parked record is, and opens it in the panel for that kind", async () => {
    park(
      { id: "idea-9", name: "Renewal reminder agent", entityType: "idea", route: "/ideas" },
      { id: "meeting-4", name: "Quarterly review", entityType: "summary", route: "/summaries" }
    );
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(within(parkingLot()).getByText("Idea")).toBeInTheDocument();
    expect(within(parkingLot()).getByText("Meeting")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Quarterly review" }));
    expect(screen.getByTestId("panel").textContent).toBe("meeting:meeting-4");

    fireEvent.keyDown(screen.getByRole("button", { name: "Renewal reminder agent" }), { key: "Enter" });
    expect(screen.getByTestId("panel").textContent).toBe("meeting:meeting-4 idea:idea-9");
  });

  it("shows a parked task under the name it has now, if it was renamed after it was parked", async () => {
    park({ id: "task-proposal", name: "Send the draft", entityType: "actionitem", route: "/tasks" });
    renderBoard();
    await screen.findAllByRole("button", { name: "Send the proposal" });

    expect(names(parkingLot())).toEqual(["Send the proposal"]);
  });

  it("puts a parked record where it is dropped among the others", async () => {
    park(
      { id: "a", name: "One", entityType: "idea", route: "/ideas" },
      { id: "b", name: "Two", entityType: "idea", route: "/ideas" },
      { id: "c", name: "Three", entityType: "idea", route: "/ideas" }
    );
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    const tile = (name: string) => screen.getByRole("button", { name }).closest("[draggable]") as HTMLElement;

    drag(tile("One"), tile("Three"));

    expect(parkedIds()).toEqual(["b", "c", "a"]);
    expect(names(parkingLot())).toEqual(["Two", "Three", "One"]);
  });

  it("folds away, stays folded the next time the board is opened, and opens when a task is dragged over it", async () => {
    park({ id: "a", name: "One", entityType: "idea", route: "/ideas" });
    const first = renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    fireEvent.click(screen.getByRole("button", { name: /^Parking lot/ }));
    expect(screen.queryByRole("button", { name: "One" })).not.toBeInTheDocument();
    first.unmount();

    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    expect(screen.getByRole("button", { name: /^Parking lot/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "One" })).not.toBeInTheDocument();

    const dataTransfer = { setData: vi.fn(), effectAllowed: "none" };
    fireEvent.dragStart(card("Send the proposal"), { dataTransfer });
    fireEvent.dragOver(parkingLot(), { dataTransfer });
    expect(screen.getByRole("button", { name: "One" })).toBeInTheDocument();
  });

  it("shows what another part of the app parked, as soon as it says so", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    park({ id: "idea-9", name: "Renewal reminder agent", entityType: "idea", route: "/ideas" });
    act(() => notifyDataChanged("parking"));

    expect(names(parkingLot())).toEqual(["Renewal reminder agent"]);
  });
});

describe("deactivating a task on the board", () => {
  async function confirmDeactivating(taskName: string) {
    fromMenu(taskName, "Deactivate");
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(taskName)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Deactivate" }));
  }

  it("asks first, then takes the card off the board without waiting, and offers Undo", async () => {
    // After the first load, Dataverse never answers again: the card can only have been taken off here
    vi.mocked(service.getActionItems)
      .mockReset()
      .mockResolvedValueOnce(active)
      .mockReturnValue(new Promise(() => {}));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    expect(service.deactivateActionItem).not.toHaveBeenCalled();

    await confirmDeactivating("Send the proposal");

    await waitFor(() => expect(service.deactivateActionItem).toHaveBeenCalledWith("task-proposal"));
    expect(await screen.findByText("Task deactivated")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send the proposal" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Undo"));
    await waitFor(() => expect(service.activateActionItem).toHaveBeenCalledWith("task-proposal"));
  });

  it("takes a deactivated task out of the parking lot too", async () => {
    park(
      { id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" },
      { id: "idea-9", name: "Renewal reminder agent", entityType: "idea", route: "/ideas" }
    );
    renderBoard();
    await screen.findAllByRole("button", { name: "Send the proposal" });

    await confirmDeactivating("Send the proposal");

    await screen.findByText("Task deactivated");
    expect(parkedIds()).toEqual(["idea-9"]);
    expect(names(parkingLot())).toEqual(["Renewal reminder agent"]);
  });

  it("says so when it can't be deactivated, and leaves the card and the parking lot alone", async () => {
    vi.mocked(service.deactivateActionItem).mockRejectedValue(new Error("offline"));
    park({ id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" });
    renderBoard();
    await screen.findAllByRole("button", { name: "Send the proposal" });

    await confirmDeactivating("Send the proposal");

    expect(await screen.findByText("Failed to deactivate task")).toBeInTheDocument();
    expect(names(column("In progress"))).toEqual(["Send the proposal"]);
    expect(parkedIds()).toEqual(["task-proposal"]);
    expect(screen.queryByText("Task deactivated")).not.toBeInTheDocument();
  });
});

describe("deactivated tasks on the board", () => {
  async function showDeactivated() {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    fireEvent.click(screen.getByRole("switch", { name: "Show deactivated" }));
    await screen.findByRole("button", { name: "Retire the old portal" });
  }

  it("shows only deactivated tasks, in their columns, and says how many", async () => {
    await showDeactivated();

    expect(service.getActionItems).toHaveBeenCalledWith(1);
    expect(names(column("On hold"))).toEqual(["Retire the old portal"]);
    expect(within(column("Complete")).getByText("None")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send the proposal" })).not.toBeInTheDocument();
    expect(screen.getByText("1 deactivated task")).toBeInTheDocument();
  });

  it("offers nothing that would change one: no Add task, no menu, no priority menu, no dragging", async () => {
    await showDeactivated();

    expect(screen.queryByRole("button", { name: "Add task" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^More actions/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Priority:/ })).not.toBeInTheDocument();
    expect(within(column("On hold")).getByText("Low")).toBeInTheDocument();
    expect(card("Retire the old portal")).toHaveAttribute("draggable", "false");
    expect(screen.getByText(/^Deactivated tasks can't be changed here\./)).toBeInTheDocument();
  });

  it("restores one from its card, and says so", async () => {
    await showDeactivated();

    fireEvent.click(screen.getByRole("button", { name: "Restore Retire the old portal" }));

    await waitFor(() => expect(service.activateActionItem).toHaveBeenCalledWith("task-retired"));
    expect(await screen.findByText("Task restored")).toBeInTheDocument();
  });

  it("closes an open Add task box when the switch is turned on", async () => {
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });
    fireEvent.click(within(column("On hold")).getByRole("button", { name: "Add task" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New task in On hold" }), { target: { value: "Half a thought" } });

    fireEvent.click(screen.getByRole("switch", { name: "Show deactivated" }));
    await screen.findByRole("button", { name: "Retire the old portal" });
    fireEvent.click(screen.getByRole("switch", { name: "Show deactivated" }));
    await screen.findByRole("button", { name: "Send the proposal" });

    expect(screen.queryByRole("textbox", { name: "New task in On hold" })).not.toBeInTheDocument();
    expect(service.createActionItem).not.toHaveBeenCalled();
  });
});

describe("when the board's tasks can't be loaded", () => {
  it("says so instead of showing empty columns, keeps the parking lot, and loads on Try again", async () => {
    vi.mocked(service.getActionItems).mockReset().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(active);
    park({ id: "idea-9", name: "Renewal reminder agent", entityType: "idea", route: "/ideas" });
    renderBoard();

    expect(await screen.findByText("The tasks couldn't be loaded. Check your connection, then try again.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /^Pondering/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/^\d+ tasks?$/)).not.toBeInTheDocument();
    expect(names(parkingLot())).toEqual(["Renewal reminder agent"]);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Send the proposal" })).toBeInTheDocument();
  });

  it("keeps the tasks from an earlier load on screen when a later refresh fails", async () => {
    vi.mocked(service.getActionItems).mockReset().mockResolvedValueOnce(active).mockRejectedValue(new Error("offline"));
    renderBoard();
    await screen.findByRole("button", { name: "Send the proposal" });

    act(() => notifyDataChanged("task"));
    await waitFor(() => expect(service.getActionItems).toHaveBeenCalledTimes(2));

    expect(await screen.findByRole("button", { name: "Send the proposal" })).toBeInTheDocument();
    expect(screen.queryByText(/couldn't be loaded/)).not.toBeInTheDocument();
  });
});
