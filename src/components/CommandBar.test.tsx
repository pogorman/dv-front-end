import React, { useState } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
    createActionItem: vi.fn(),
    createIdea: vi.fn(),
  };
});

import { useRecordPanel } from "../context/RecordPanelContext";
import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { renderInApp } from "../test/render";
import { ActionItem } from "../types";
import { CommandBar } from "./CommandBar";

const listGetters = [
  service.getActionItems,
  service.getIdeas,
  service.getProjects,
  service.getMeetingSummaries,
  service.getImpacts,
  service.getAccounts,
  service.getCustomers,
];

const fabrikamTask: ActionItem = {
  tdvsp_actionitemid: "t1",
  tdvsp_name: "Call Fabrikam",
  tdvsp_date: "2027-03-01T00:00:00Z",
  tdvsp_taskstatus: 468510000,
  tdvsp_priority: 468510003,
  tdvsp_tasktype: 468510001,
  _tdvsp_customer_value: "a1",
  tdvsp_Customer: { accountid: "a1", name: "Fabrikam" },
};

// The bar, plus two things a test can read: the page the app is on, and the records open in the side panel
const Harness: React.FC<{ startOpen: boolean }> = ({ startOpen }) => {
  const [open, setOpen] = useState(startOpen);
  const location = useLocation();
  const { stack } = useRecordPanel();
  return (
    <>
      <CommandBar open={open} onOpenChange={setOpen} />
      <div data-testid="page">{`${location.pathname}${location.search}`}</div>
      <div data-testid="panel">{stack.map((ref) => `${ref.type}:${ref.id}`).join(" ")}</div>
    </>
  );
};

function renderBar(startOpen = true) {
  return renderInApp(<Harness startOpen={startOpen} />, "/ideas");
}

const box = () => screen.getByRole("combobox", { name: "Search or create" });
const type = (text: string) => fireEvent.change(box(), { target: { value: text } });
const rows = () => screen.getAllByRole("option");
/** The row whose name is exactly this */
const row = (label: string) => screen.getByText(label).closest('[role="option"]') as HTMLElement;
const isOpen = () => screen.queryByRole("combobox") !== null;

beforeEach(() => {
  resetLists();
  listGetters.forEach((get) => vi.mocked(get).mockReset().mockResolvedValue([]));
  vi.mocked(service.createActionItem).mockReset();
  vi.mocked(service.createIdea).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("opening the command bar", () => {
  it("opens on Ctrl+K and closes on Ctrl+K again", async () => {
    renderBar(false);
    expect(isOpen()).toBe(false);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("combobox", { name: "Search or create" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await waitFor(() => expect(isOpen()).toBe(false));
  });

  it("leaves a plain K alone, so typing a K elsewhere doesn't open it", () => {
    renderBar(false);
    fireEvent.keyDown(window, { key: "k" });
    expect(isOpen()).toBe(false);
  });

  it("offers the pages and the New forms before anything is typed, and nothing to create by name", async () => {
    renderBar();
    expect(await screen.findByText("My board")).toBeInTheDocument();
    expect(screen.getByText("New meeting")).toBeInTheDocument();
    expect(screen.queryByText(/^Create task/)).not.toBeInTheDocument();
  });

  it("starts empty each time it is opened", async () => {
    renderBar();
    type("fabrikam");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await waitFor(() => expect(isOpen()).toBe(false));

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("combobox", { name: "Search or create" })).toHaveValue("");
  });
});

describe("finding a record", () => {
  beforeEach(() => {
    vi.mocked(service.getActionItems).mockResolvedValue([fabrikamTask]);
    vi.mocked(service.getAccounts).mockResolvedValue([
      { accountid: "a1", name: "Fabrikam" },
      { accountid: "a2", name: "Contoso" },
    ]);
  });

  it("finds records of every kind by name, whatever the capitals, with names that start with the text first", async () => {
    renderBar();
    type("FAB");

    await screen.findByText("Call Fabrikam");
    const found = rows().slice(0, 2);
    // The account's name starts with "fab"; the task only contains it
    expect(found[0]).toHaveTextContent(/^Fabrikam/);
    expect(found[1]).toHaveTextContent(/^Call Fabrikam/);
    expect(screen.queryByText("Contoso")).not.toBeInTheDocument();
  });

  it("says what kind each record is, and which account it belongs to", async () => {
    renderBar();
    type("fab");

    await screen.findByText("Call Fabrikam");
    expect(row("Call Fabrikam")).toHaveTextContent("Task, Fabrikam");
    expect(row("Fabrikam")).toHaveTextContent(/^FabrikamAccount$/);
  });

  it("opens the record that is clicked in the side panel, and closes", async () => {
    renderBar();
    type("fab");

    fireEvent.click(await screen.findByText("Call Fabrikam"));
    expect(screen.getByTestId("panel")).toHaveTextContent("task:t1");
    await waitFor(() => expect(isOpen()).toBe(false));
    expect(screen.getByTestId("page")).toHaveTextContent("/ideas");
  });

  it("shows no more than eight records", async () => {
    vi.mocked(service.getActionItems).mockResolvedValue(
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((n) => ({
        ...fabrikamTask,
        tdvsp_actionitemid: `t${n}`,
        tdvsp_name: `Renewal ${n}`,
      }))
    );
    renderBar();
    type("renewal");

    await screen.findByText("Renewal 1");
    expect(screen.getAllByText(/^Renewal \d+$/)).toHaveLength(8);
  });

  it("still finds records when one of the lists can't be loaded", async () => {
    vi.mocked(service.getIdeas).mockRejectedValue(new Error("offline"));
    renderBar();
    type("fab");

    expect(await screen.findByText("Call Fabrikam")).toBeInTheDocument();
  });

  it("says so when no record has that name, and offers to create it", async () => {
    renderBar();
    type("zebra");

    expect(await screen.findByText("No record is named like that. You can create it:")).toBeInTheDocument();
    expect(screen.getByText('Create task "zebra"')).toBeInTheDocument();
  });
});

describe("creating from the command bar", () => {
  beforeEach(() => {
    // 5 March 2027, mid-afternoon wherever the tests run
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 2, 5, 15, 0, 0));
  });

  it("creates a work task named what was typed, dated today, and opens it", async () => {
    vi.mocked(service.createActionItem).mockResolvedValue({ ...fabrikamTask, tdvsp_actionitemid: "new1", tdvsp_name: "Buy milk" });
    renderBar();
    type("  Buy milk ");

    fireEvent.click(screen.getByText('Create task "Buy milk"'));
    await waitFor(() =>
      expect(service.createActionItem).toHaveBeenCalledWith({
        tdvsp_name: "Buy milk",
        tdvsp_date: "2027-03-05",
        tdvsp_taskstatus: 468510000,
        tdvsp_tasktype: 468510001,
      })
    );
    expect(await screen.findByText("Task created")).toBeInTheDocument();
    expect(screen.getByTestId("panel")).toHaveTextContent("task:new1");
    await waitFor(() => expect(isOpen()).toBe(false));
  });

  it("creates a personal task when that is the row chosen", async () => {
    vi.mocked(service.createActionItem).mockResolvedValue({ ...fabrikamTask, tdvsp_actionitemid: "new2" });
    renderBar();
    type("Call the dentist");

    fireEvent.click(screen.getByText('Create personal task "Call the dentist"'));
    await waitFor(() =>
      expect(service.createActionItem).toHaveBeenCalledWith({
        tdvsp_name: "Call the dentist",
        tdvsp_date: "2027-03-05",
        tdvsp_taskstatus: 468510000,
        tdvsp_tasktype: 468510000,
      })
    );
  });

  it("creates an idea with only its name, and opens it", async () => {
    vi.mocked(service.createIdea).mockResolvedValue({ tdvsp_ideaid: "i1", tdvsp_name: "Agent for renewals" });
    renderBar();
    type("Agent for renewals");

    fireEvent.click(screen.getByText('Create idea "Agent for renewals"'));
    await waitFor(() => expect(service.createIdea).toHaveBeenCalledWith({ tdvsp_name: "Agent for renewals" }));
    expect(await screen.findByText("Idea created")).toBeInTheDocument();
    expect(screen.getByTestId("panel")).toHaveTextContent("idea:i1");
    expect(service.createActionItem).not.toHaveBeenCalled();
  });

  it("says so when the task can't be created, and stays open with the text still there", async () => {
    vi.mocked(service.createActionItem).mockRejectedValue(new Error("offline"));
    renderBar();
    type("Buy milk");

    fireEvent.click(screen.getByText('Create task "Buy milk"'));
    expect(await screen.findByText("Couldn't create the task")).toBeInTheDocument();
    expect(box()).toHaveValue("Buy milk");
    expect(screen.getByTestId("panel")).toBeEmptyDOMElement();
    expect(screen.queryByText("Task created")).not.toBeInTheDocument();
  });
});

describe("going somewhere from the command bar", () => {
  it("goes to the page that is clicked, and closes", async () => {
    renderBar();
    fireEvent.click(await screen.findByText("My board"));

    expect(screen.getByTestId("page")).toHaveTextContent("/board");
    await waitFor(() => expect(isOpen()).toBe(false));
  });

  it("opens a page's New form, with the kind of task already chosen", async () => {
    renderBar();
    fireEvent.click(await screen.findByText("New learning task"));

    expect(screen.getByTestId("page")).toHaveTextContent("/tasks?new=true&type=learning");
  });

  it("narrows the pages to the ones that contain what was typed", async () => {
    renderBar();
    type("acc");

    expect(await screen.findByText("Accounts")).toBeInTheDocument();
    expect(screen.getByText("New account")).toBeInTheDocument();
    expect(screen.queryByText("My board")).not.toBeInTheDocument();
    expect(screen.queryByText("New meeting")).not.toBeInTheDocument();
  });
});

describe("the keyboard in the command bar", () => {
  it("highlights the first row, and Enter chooses it", async () => {
    vi.mocked(service.getAccounts).mockResolvedValue([{ accountid: "a1", name: "Fabrikam" }]);
    renderBar();
    type("fabrikam");

    await screen.findByText("Fabrikam");
    expect(row("Fabrikam")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(screen.getByTestId("panel")).toHaveTextContent("account:a1");
  });

  it("moves the highlight down a row at a time", async () => {
    renderBar();
    await screen.findByText("Home");
    // Nothing typed: nine New forms come first, then the pages
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    fireEvent.keyDown(box(), { key: "ArrowDown" });

    expect(row("New learning task")).toHaveAttribute("aria-selected", "true");
    expect(row("New task")).toHaveAttribute("aria-selected", "false");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(screen.getByTestId("page")).toHaveTextContent("/tasks?new=true&type=learning");
  });

  it("goes round to the last row when Up is pressed on the first", async () => {
    renderBar();
    await screen.findByText("Home");
    fireEvent.keyDown(box(), { key: "ArrowUp" });

    expect(row("Deactivated")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(screen.getByTestId("page")).toHaveTextContent("/deactivated");
  });

  it("goes back to the first row when the text changes", async () => {
    renderBar();
    await screen.findByText("Home");
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    type("board");

    // "board": three rows that create something named "board", then the My board page
    expect(row('Create task "board"')).toHaveAttribute("aria-selected", "true");
    expect(row("My board")).toHaveAttribute("aria-selected", "false");
  });
});
