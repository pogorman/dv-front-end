import React, { useEffect } from "react";
import { act, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  const names = [
    // the shared lists
    "getAccounts", "getCustomers", "getProjects", "getActionItems", "getIdeas", "getImpacts", "getMeetingSummaries",
    // one record
    "getAccount", "getCustomer", "getProject", "getActionItem", "getIdea", "getImpact", "getMeetingSummary",
    "updateAccount", "updateCustomer", "updateProject", "updateActionItem", "updateIdea", "updateImpact", "updateMeetingSummary",
    "deactivateAccount", "deactivateContact", "deactivateProject", "deactivateActionItem", "deactivateIdea", "deactivateImpact", "deactivateMeetingSummary",
    "activateAccount", "activateContact", "activateProject", "activateActionItem", "activateIdea", "activateImpact", "activateMeetingSummary",
    // what the account and contact panels list and add
    "getContactsByAccount", "getActionItemsByAccount", "getIdeasByAccount", "getImpactsByAccount", "getMeetingSummariesByAccount", "getIdeasByContact",
    "createCustomer", "createActionItem", "createIdea", "createImpact", "createMeetingSummary",
    // notes
    "getAnnotations", "createEntityAnnotation",
  ];
  return { ...real, ...Object.fromEntries(names.map((name) => [name, vi.fn()])) };
});

import { RecordRef, RecordType, notifyDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { resetLists } from "../data/listCache";
import { records } from "../data/records";
import { useList } from "../hooks/useList";
import * as service from "../services/dataverseService";
import { renderInApp } from "../test/render";
import { Account, ActionItem, Customer, Idea, Impact, MeetingSummary, Project } from "../types";
import { RecordPanelHost } from "./RecordPanelHost";

const PARKING_LOT = "og-central-parking-lot";

// jsdom has no ResizeObserver, and the notice on a deactivated record (a Fluent MessageBar) needs one
class NoResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(document.defaultView as unknown as { ResizeObserver: unknown }).ResizeObserver = NoResizeObserver;
const mock = (fn: unknown) => fn as Mock;

// A dialog or drawer that opens straight after another one can be left marked aria-hidden in the
// test DOM. The tests click faster than Fluent's deferred focus handling runs, and whichever of the
// two loses that race is hidden from the accessibility tree. Which one loses depends on how busy the
// machine is, so nothing in this file may depend on it: role queries take hidden elements as well,
// and a dialog or drawer is found by its label or its title (findModal), not by role and name.
configure({ defaultHidden: true });

const modalNamed = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find(
    (modal) =>
      modal.getAttribute("aria-label") === name ||
      document.getElementById(modal.getAttribute("aria-labelledby") ?? "")?.textContent === name
  );

const findModal = (name: string) =>
  waitFor(() => {
    const modal = modalNamed(name);
    if (!modal) throw new Error(`No dialog or drawer named "${name}" is open`);
    return modal;
  });

// ─── The records ────────────────────────────────────────────────────────────

const fabrikam: Account = { accountid: "acc-fabrikam", name: "Fabrikam" };
const northwind: Account = { accountid: "acc-northwind", name: "Northwind Traders" };

const silva: Customer = {
  contactid: "con-silva",
  firstname: "Maria",
  lastname: "Silva",
  emailaddress1: "maria@fabrikam.example",
  telephone1: "555-0100",
  jobtitle: "Operations lead",
  _parentcustomerid_value: "acc-fabrikam",
  parentcustomerid_account: { accountid: "acc-fabrikam", name: "Fabrikam" },
};
const lee: Customer = {
  contactid: "con-lee",
  firstname: "Jordan",
  lastname: "Lee",
  emailaddress1: "jordan@northwind.example",
  telephone1: "555-0142",
  jobtitle: "Buyer",
};

const portal: Project = {
  tdvsp_projectid: "proj-portal",
  tdvsp_name: "Portal refresh",
  tdvsp_description: "A new look for the customer portal",
  _tdvsp_account_value: "acc-fabrikam",
  tdvsp_Account: { accountid: "acc-fabrikam", name: "Fabrikam" },
};
const migration: Project = { tdvsp_projectid: "proj-migration", tdvsp_name: "Data migration" };

const proposal: ActionItem = {
  tdvsp_actionitemid: "task-proposal",
  tdvsp_name: "Send the proposal",
  tdvsp_date: "2027-03-09T00:00:00Z",
  tdvsp_description: "Costs first, then the timeline",
  tdvsp_taskstatus: 468510001,
  tdvsp_priority: 468510003,
  tdvsp_tasktype: 468510001,
  // Midday UTC is the same calendar day wherever the tests run
  createdon: "2027-02-01T12:00:00Z",
  _tdvsp_customer_value: "acc-fabrikam",
  tdvsp_Customer: { accountid: "acc-fabrikam", name: "Fabrikam" },
};

const agent: Idea = {
  tdvsp_ideaid: "idea-agent",
  tdvsp_name: "Renewal reminder agent",
  tdvsp_description: "Warn the owner sixty days before a renewal",
  tdvsp_category: 468510000,
  tdvsp_priority: 468510001,
  _tdvsp_account_value: "acc-fabrikam",
  tdvsp_Account: { accountid: "acc-fabrikam", name: "Fabrikam" },
  _tdvsp_contact_value: "con-silva",
  tdvsp_Contact: { contactid: "con-silva", firstname: "Maria", lastname: "Silva" },
  _tdvsp_project_value: "proj-portal",
};

const review: MeetingSummary = {
  tdvsp_meetingsummaryid: "meet-review",
  tdvsp_name: "Quarterly review",
  tdvsp_date: "2027-02-18T00:00:00Z",
  tdvsp_summary: "Agreed the plan.",
  _tdvsp_account_value: "acc-fabrikam",
  tdvsp_Account: { accountid: "acc-fabrikam", name: "Fabrikam" },
  _tdvsp_project_value: "proj-portal",
};

const onboarding: Impact = {
  tdvsp_impactid: "imp-onboarding",
  tdvsp_name: "Cut onboarding time in half",
  tdvsp_date: "2027-01-20T00:00:00Z",
  tdvsp_description: "From ten days to five",
  _tdvsp_customer_value: "acc-fabrikam",
  tdvsp_Customer: { accountid: "acc-fabrikam", name: "Fabrikam" },
};

// ─── Rendering ──────────────────────────────────────────────────────────────

// Stands in for a page behind the panel: it keeps one of the shared lists in use
const PageBehind: React.FC<{ type: RecordType }> = ({ type }) => {
  useList(records[type].active as never);
  return null;
};

// Opens a record the way a page does, and shows which records are open
const Harness: React.FC<{ open?: RecordRef }> = ({ open }) => {
  const { openRecord, stack } = useRecordPanel();
  useEffect(() => {
    if (open) openRecord(open);
  }, [open, openRecord]);
  return (
    <>
      <div data-testid="stack">{stack.map((ref) => `${ref.type}:${ref.id}`).join(" ")}</div>
      {open && <PageBehind type={open.type} />}
      <RecordPanelHost />
    </>
  );
};

/** Open a record and wait for its panel, which is named "<Kind>: <name>" */
async function openPanel(type: RecordType, id: string, panelName: string): Promise<HTMLElement> {
  renderInApp(<Harness open={{ type, id }} />);
  return findModal(panelName);
}

const openTask = () => openPanel("task", "task-proposal", "Task: Send the proposal");
const openIdea = () => openPanel("idea", "idea-agent", "Idea: Renewal reminder agent");
const openProject = () => openPanel("project", "proj-portal", "Project: Portal refresh");
const openMeeting = () => openPanel("meeting", "meet-review", "Meeting: Quarterly review");
const openImpact = () => openPanel("impact", "imp-onboarding", "Impact: Cut onboarding time in half");
const openAccount = () => openPanel("account", "acc-fabrikam", "Account: Fabrikam");
const openContact = () => openPanel("contact", "con-silva", "Contact: Maria Silva");

const openRecords = () => screen.getByTestId("stack").textContent;
// The "Saving…" / "Saved" text in a panel's header
const saveState = (panel: HTMLElement) => panel.querySelector("[aria-live='polite']")?.textContent;
const parked = () => JSON.parse(localStorage.getItem(PARKING_LOT) ?? "[]") as { id: string }[];

/** Type in a field and leave it, which is what saves it */
function typeAndLeave(box: HTMLElement, text: string) {
  fireEvent.change(box, { target: { value: text } });
  fireEvent.blur(box);
}

function choose(area: HTMLElement, field: string, option: string) {
  fireEvent.click(within(area).getByRole("combobox", { name: field }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

// A list's heading in the account panel, which reads "Contacts 2" once the list has loaded
const listTitle = (panel: HTMLElement, title: string) => within(panel).getByRole("heading", { name: new RegExp(`^${title}`) });

const choice = (area: HTMLElement, field: string) => within(area).getByRole("combobox", { name: field });
const textBox = (area: HTMLElement, field: string) => within(area).getByRole("textbox", { name: field });

beforeEach(() => {
  resetLists();
  for (const fn of Object.values(service)) if (vi.isMockFunction(fn)) fn.mockReset();

  mock(service.getAccounts).mockResolvedValue([fabrikam, northwind]);
  mock(service.getCustomers).mockResolvedValue([silva, lee]);
  mock(service.getProjects).mockResolvedValue([portal, migration]);
  mock(service.getActionItems).mockResolvedValue([proposal]);
  mock(service.getIdeas).mockResolvedValue([agent]);
  mock(service.getImpacts).mockResolvedValue([onboarding]);
  mock(service.getMeetingSummaries).mockResolvedValue([review]);

  mock(service.getAccount).mockResolvedValue({ ...fabrikam, statecode: 0 });
  mock(service.getCustomer).mockResolvedValue({ ...silva, statecode: 0 });
  mock(service.getProject).mockResolvedValue({ ...portal, statecode: 0 });
  mock(service.getActionItem).mockResolvedValue({ ...proposal, statecode: 0 });
  mock(service.getIdea).mockResolvedValue({ ...agent, statecode: 0 });
  mock(service.getImpact).mockResolvedValue({ ...onboarding, statecode: 0 });
  mock(service.getMeetingSummary).mockResolvedValue({ ...review, statecode: 0 });

  mock(service.getContactsByAccount).mockResolvedValue([silva, lee]);
  mock(service.getActionItemsByAccount).mockResolvedValue([proposal]);
  mock(service.getIdeasByAccount).mockResolvedValue([agent]);
  mock(service.getImpactsByAccount).mockResolvedValue([onboarding]);
  mock(service.getMeetingSummariesByAccount).mockResolvedValue([review]);
  mock(service.getIdeasByContact).mockResolvedValue([agent]);

  mock(service.getAnnotations).mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

// ─── What every record's panel does ─────────────────────────────────────────

interface PanelCase {
  kind: string;
  type: RecordType;
  /** The word used in messages */
  what: string;
  id: string;
  name: string;
  record: object;
  load: Mock;
  list: Mock;
  update: Mock;
  deactivate: Mock;
  activate: Mock;
  /** The field that holds the record's name, what is typed into it, and what must be saved */
  nameField: string;
  renamedTo: string;
  renameSaved: object;
  renamedPanel: string;
  parkedAs: object;
}

const cases: PanelCase[] = [
  {
    kind: "Task",
    type: "task",
    what: "task",
    id: "task-proposal",
    name: "Send the proposal",
    record: proposal,
    load: mock(service.getActionItem),
    list: mock(service.getActionItems),
    update: mock(service.updateActionItem),
    deactivate: mock(service.deactivateActionItem),
    activate: mock(service.activateActionItem),
    nameField: "Name",
    renamedTo: "Send the signed proposal",
    renameSaved: { tdvsp_name: "Send the signed proposal" },
    renamedPanel: "Task: Send the signed proposal",
    parkedAs: { id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" },
  },
  {
    kind: "Idea",
    type: "idea",
    what: "idea",
    id: "idea-agent",
    name: "Renewal reminder agent",
    record: agent,
    load: mock(service.getIdea),
    list: mock(service.getIdeas),
    update: mock(service.updateIdea),
    deactivate: mock(service.deactivateIdea),
    activate: mock(service.activateIdea),
    nameField: "Name",
    renamedTo: "Renewal warning agent",
    renameSaved: { tdvsp_name: "Renewal warning agent" },
    renamedPanel: "Idea: Renewal warning agent",
    parkedAs: { id: "idea-agent", name: "Renewal reminder agent", entityType: "idea", route: "/ideas" },
  },
  {
    kind: "Project",
    type: "project",
    what: "project",
    id: "proj-portal",
    name: "Portal refresh",
    record: portal,
    load: mock(service.getProject),
    list: mock(service.getProjects),
    update: mock(service.updateProject),
    deactivate: mock(service.deactivateProject),
    activate: mock(service.activateProject),
    nameField: "Name",
    renamedTo: "Portal rebuild",
    renameSaved: { tdvsp_name: "Portal rebuild" },
    renamedPanel: "Project: Portal rebuild",
    parkedAs: { id: "proj-portal", name: "Portal refresh", entityType: "project", route: "/projects" },
  },
  {
    kind: "Meeting",
    type: "meeting",
    what: "meeting",
    id: "meet-review",
    name: "Quarterly review",
    record: review,
    load: mock(service.getMeetingSummary),
    list: mock(service.getMeetingSummaries),
    update: mock(service.updateMeetingSummary),
    deactivate: mock(service.deactivateMeetingSummary),
    activate: mock(service.activateMeetingSummary),
    nameField: "Name",
    renamedTo: "Q1 review",
    renameSaved: { tdvsp_name: "Q1 review" },
    renamedPanel: "Meeting: Q1 review",
    parkedAs: { id: "meet-review", name: "Quarterly review", entityType: "summary", route: "/summaries" },
  },
  {
    kind: "Impact",
    type: "impact",
    what: "impact",
    id: "imp-onboarding",
    name: "Cut onboarding time in half",
    record: onboarding,
    load: mock(service.getImpact),
    list: mock(service.getImpacts),
    update: mock(service.updateImpact),
    deactivate: mock(service.deactivateImpact),
    activate: mock(service.activateImpact),
    nameField: "Name",
    renamedTo: "Halved onboarding time",
    renameSaved: { tdvsp_name: "Halved onboarding time" },
    renamedPanel: "Impact: Halved onboarding time",
    parkedAs: { id: "imp-onboarding", name: "Cut onboarding time in half", entityType: "impact", route: "/impacts" },
  },
  {
    kind: "Account",
    type: "account",
    what: "account",
    id: "acc-fabrikam",
    name: "Fabrikam",
    record: fabrikam,
    load: mock(service.getAccount),
    list: mock(service.getAccounts),
    update: mock(service.updateAccount),
    deactivate: mock(service.deactivateAccount),
    activate: mock(service.activateAccount),
    nameField: "Name",
    renamedTo: "Fabrikam Group",
    renameSaved: { name: "Fabrikam Group" },
    renamedPanel: "Account: Fabrikam Group",
    parkedAs: { id: "acc-fabrikam", name: "Fabrikam", entityType: "account", route: "/accounts" },
  },
  {
    kind: "Contact",
    type: "contact",
    what: "contact",
    id: "con-silva",
    name: "Maria Silva",
    record: silva,
    load: mock(service.getCustomer),
    list: mock(service.getCustomers),
    update: mock(service.updateCustomer),
    deactivate: mock(service.deactivateContact),
    activate: mock(service.activateContact),
    nameField: "Last name",
    renamedTo: "Santos",
    renameSaved: { lastname: "Santos" },
    renamedPanel: "Contact: Maria Santos",
    parkedAs: { id: "con-silva", name: "Maria Silva", entityType: "contact", route: "/contacts" },
  },
];

describe.each(cases)("the $what panel", (c) => {
  const open = () => openPanel(c.type, c.id, `${c.kind}: ${c.name}`);
  // The boxes for the record's own fields, date boxes included (a date box has no "textbox" role,
  // so getAllByRole would leave it out). The box for a new note and its file picker are not among them.
  const fieldBoxes = (panel: HTMLElement) =>
    Array.from(panel.querySelectorAll<HTMLElement>("input, textarea")).filter(
      (box) =>
        box.getAttribute("role") !== "combobox" &&
        box.getAttribute("type") !== "file" &&
        box.getAttribute("placeholder") !== "Add a note..."
    );

  it("opens the record in a panel named for it, read again from Dataverse", async () => {
    expect(await open()).toBeInTheDocument();
    expect(c.load).toHaveBeenCalledWith(c.id);
    expect(openRecords()).toBe(`${c.type}:${c.id}`);
  });

  it("says the record couldn't be opened when it can't be read, and offers nothing to do to it", async () => {
    c.load.mockRejectedValue(new Error("gone"));
    c.list.mockResolvedValue([]);
    renderInApp(<Harness open={{ type: c.type, id: c.id }} />);

    expect(await screen.findByText(`This ${c.what} couldn't be opened`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Park" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
  });

  it("saves a new name, and only the name, and is named for it afterwards", async () => {
    const panel = await open();

    typeAndLeave(textBox(panel, c.nameField), c.renamedTo);

    await waitFor(() => expect(c.update).toHaveBeenCalledWith(c.id, c.renameSaved));
    expect(c.update).toHaveBeenCalledTimes(1);
    expect(await findModal(c.renamedPanel)).toBeInTheDocument();
    await waitFor(() => expect(saveState(panel)).toBe("Saved"));
  });

  it("has the list behind it loaded again after a change", async () => {
    const panel = await open();
    await waitFor(() => expect(c.list).toHaveBeenCalledTimes(1));

    typeAndLeave(textBox(panel, c.nameField), c.renamedTo);

    await waitFor(() => expect(c.list).toHaveBeenCalledTimes(2));
  });

  it("parks the record for My Board, and takes it off again", async () => {
    const panel = await open();

    fireEvent.click(within(panel).getByRole("button", { name: "Park" }));
    expect(JSON.parse(localStorage.getItem(PARKING_LOT) ?? "null")).toStrictEqual([c.parkedAs]);
    expect(await screen.findByText("Parked")).toBeInTheDocument();

    fireEvent.click(await within(panel).findByRole("button", { name: "Unpark" }));
    expect(parked()).toEqual([]);
    expect(await screen.findByText("Removed from the parking lot")).toBeInTheDocument();
    expect(await within(panel).findByRole("button", { name: "Park" })).toBeInTheDocument();
  });

  it("asks before deactivating; then deactivates, closes, takes it out of the parking lot and offers Undo", async () => {
    localStorage.setItem(
      PARKING_LOT,
      JSON.stringify([c.parkedAs, { id: "other", name: "Something else", entityType: "idea", route: "/ideas" }])
    );
    const panel = await open();
    await waitFor(() => expect(c.list).toHaveBeenCalledTimes(1));

    fireEvent.click(within(panel).getByRole("button", { name: "Deactivate" }));
    const question = await findModal("Deactivate Record");
    expect(within(question).getByText(c.name)).toBeInTheDocument();
    expect(c.deactivate).not.toHaveBeenCalled();

    fireEvent.click(within(question).getByRole("button", { name: "Deactivate" }));

    await waitFor(() => expect(c.deactivate).toHaveBeenCalledWith(c.id));
    expect(await screen.findByText(`${c.kind} deactivated`)).toBeInTheDocument();
    await waitFor(() => expect(openRecords()).toBe(""));
    expect(parked().map((p) => p.id)).toEqual(["other"]);
    await waitFor(() => expect(c.list).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByText("Undo"));
    await waitFor(() => expect(c.activate).toHaveBeenCalledWith(c.id));
  });

  it("says so when the record can't be deactivated, and stays open", async () => {
    c.deactivate.mockRejectedValue(new Error("offline"));
    localStorage.setItem(PARKING_LOT, JSON.stringify([c.parkedAs]));
    const panel = await open();

    fireEvent.click(within(panel).getByRole("button", { name: "Deactivate" }));
    const question = await findModal("Deactivate Record");
    fireEvent.click(within(question).getByRole("button", { name: "Deactivate" }));

    expect(await screen.findByText(`Couldn't deactivate the ${c.what}`)).toBeInTheDocument();
    expect(openRecords()).toBe(`${c.type}:${c.id}`);
    expect(parked()).toHaveLength(1);
    expect(screen.queryByText(`${c.kind} deactivated`)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Deactivate Record")).not.toBeInTheDocument());
  });

  it("opens a deactivated record locked: says why, and nothing in it can be changed, parked or deactivated", async () => {
    c.load.mockResolvedValue({ ...c.record, statecode: 1 });
    const panel = await open();

    expect(within(panel).getByText(`This ${c.what} is deactivated, so it can't be changed here.`)).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Park" })).not.toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    for (const box of fieldBoxes(panel)) expect(box).toHaveAttribute("readonly");
    for (const box of within(panel).queryAllByRole("combobox")) expect(box).toBeDisabled();
  });

  it("unlocks a deactivated record when it is restored from the panel", async () => {
    c.load.mockResolvedValue({ ...c.record, statecode: 1 });
    c.activate.mockResolvedValue(undefined);
    const panel = await open();

    fireEvent.click(within(panel).getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(c.activate).toHaveBeenCalledWith(c.id));
    expect(await screen.findByText(`${c.kind} restored`)).toBeInTheDocument();
    await waitFor(() => expect(within(panel).queryByText(/is deactivated/)).not.toBeInTheDocument());
    expect(await within(panel).findByRole("button", { name: "Park" })).toBeInTheDocument();
    for (const box of fieldBoxes(panel)) expect(box).not.toHaveAttribute("readonly");
  });

  it("stays locked, and says so, when the restore fails", async () => {
    c.load.mockResolvedValue({ ...c.record, statecode: 1 });
    c.activate.mockRejectedValue(new Error("offline"));
    const panel = await open();

    fireEvent.click(within(panel).getByRole("button", { name: "Restore" }));

    expect(await screen.findByText(`Couldn't restore the ${c.what}`)).toBeInTheDocument();
    expect(within(panel).getByText(/is deactivated/)).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Park" })).not.toBeInTheDocument();
  });
});

describe("parking and deactivating from a panel", () => {
  it("won't park a sixth record, and says the parking lot is full", async () => {
    const five = ["a", "b", "c", "d", "e"].map((id) => ({ id, name: id, entityType: "idea", route: "/ideas" }));
    localStorage.setItem(PARKING_LOT, JSON.stringify(five));
    const panel = await openTask();

    fireEvent.click(within(panel).getByRole("button", { name: "Park" }));

    expect(await screen.findByText("The parking lot is full")).toBeInTheDocument();
    expect(parked().map((p) => p.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(within(panel).queryByRole("button", { name: "Unpark" })).not.toBeInTheDocument();
  });

  it("reads Unpark for a record that is already parked", async () => {
    localStorage.setItem(
      PARKING_LOT,
      JSON.stringify([{ id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" }])
    );
    const panel = await openTask();

    expect(within(panel).getByRole("button", { name: "Unpark" })).toBeInTheDocument();
  });

  it("follows the parking lot when the record is taken off it somewhere else", async () => {
    localStorage.setItem(
      PARKING_LOT,
      JSON.stringify([{ id: "task-proposal", name: "Send the proposal", entityType: "actionitem", route: "/tasks" }])
    );
    const panel = await openTask();

    localStorage.setItem(PARKING_LOT, "[]");
    act(() => notifyDataChanged("parking"));

    expect(await within(panel).findByRole("button", { name: "Park" })).toBeInTheDocument();
  });

  it("deactivates nothing when the question is answered with Cancel", async () => {
    const panel = await openTask();

    fireEvent.click(within(panel).getByRole("button", { name: "Deactivate" }));
    const question = await findModal("Deactivate Record");
    fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByText("Deactivate Record")).not.toBeInTheDocument());
    expect(service.deactivateActionItem).not.toHaveBeenCalled();
    expect(openRecords()).toBe("task:task-proposal");
  });
});

describe("the place the panel is shown", () => {
  it("shows no panel when no record is open", () => {
    renderInApp(<Harness />);
    expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument();
  });

  it("goes back to the record a record was opened from, and Close closes them all", async () => {
    const account = await openAccount();
    expect(within(account).queryByRole("button", { name: "Back" })).not.toBeInTheDocument();

    fireEvent.click(await within(account).findByRole("button", { name: "Maria Silva" }));
    const contact = await findModal("Contact: Maria Silva");
    expect(openRecords()).toBe("account:acc-fabrikam contact:con-silva");

    fireEvent.click(within(contact).getByRole("button", { name: "Back" }));
    const again = await findModal("Account: Fabrikam");
    expect(openRecords()).toBe("account:acc-fabrikam");
    expect(within(again).queryByRole("button", { name: "Back" })).not.toBeInTheDocument();

    fireEvent.click(await within(again).findByRole("button", { name: "Maria Silva" }));
    fireEvent.click(within(await findModal("Contact: Maria Silva")).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(openRecords()).toBe(""));
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument());
  });
});

// ─── Each record's own fields ───────────────────────────────────────────────

describe("the task panel's fields", () => {
  it("shows the task", async () => {
    const panel = await openTask();

    expect(textBox(panel, "Name")).toHaveValue("Send the proposal");
    expect(choice(panel, "Status")).toHaveTextContent("In Progress");
    expect(choice(panel, "Priority")).toHaveTextContent("High... next in line after top priority...");
    expect(within(panel).getByLabelText(/^Date/)).toHaveValue("2027-03-09");
    expect(choice(panel, "Type")).toHaveTextContent("Work");
    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(within(panel).getByText("2/1/2027")).toBeInTheDocument();
    expect(textBox(panel, "Description")).toHaveValue("Costs first, then the timeline");
  });

  it.each([
    ["Status", "Wrapping Up", { tdvsp_taskstatus: 468510004 }],
    ["Priority", "Top priority... no kidding!", { tdvsp_priority: 468510002 }],
    ["Type", "Learning", { tdvsp_tasktype: 468510002 }],
    ["Account", "Northwind Traders", { "tdvsp_Customer@odata.bind": "/accounts(acc-northwind)" }],
    ["Account", "None", { "tdvsp_Customer@odata.bind": null }],
  ])("saves %s when %s is picked, and nothing else", async (field, option, saved) => {
    const panel = await openTask();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    choose(panel, field, option);

    await waitFor(() => expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", saved));
    expect(service.updateActionItem).toHaveBeenCalledTimes(1);
    expect(choice(panel, field)).toHaveTextContent(option);
  });

  it("saves a new date", async () => {
    const panel = await openTask();
    typeAndLeave(within(panel).getByLabelText(/^Date/), "2027-04-01");
    await waitFor(() => expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", { tdvsp_date: "2027-04-01" }));
  });

  it("won't lose its date", async () => {
    const panel = await openTask();

    typeAndLeave(within(panel).getByLabelText(/^Date/), "");

    expect(within(panel).getByText("Date can't be empty")).toBeInTheDocument();
    expect(within(panel).getByLabelText(/^Date/)).toHaveValue("2027-03-09");
    expect(service.updateActionItem).not.toHaveBeenCalled();
  });

  it("won't lose its name", async () => {
    const panel = await openTask();

    typeAndLeave(textBox(panel, "Name"), "  ");

    expect(within(panel).getByText("Name can't be empty")).toBeInTheDocument();
    expect(service.updateActionItem).not.toHaveBeenCalled();
  });

  it("saves a new description, and clears the column when the description is emptied", async () => {
    const panel = await openTask();

    typeAndLeave(textBox(panel, "Description"), "Costs first");
    await waitFor(() => expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", { tdvsp_description: "Costs first" }));

    typeAndLeave(textBox(panel, "Description"), "");
    await waitFor(() => expect(service.updateActionItem).toHaveBeenCalledWith("task-proposal", { tdvsp_description: null }));
  });

  it("puts a change back and says so when it can't be saved", async () => {
    mock(service.updateActionItem).mockRejectedValue(new Error("offline"));
    const panel = await openTask();

    choose(panel, "Status", "Complete");

    expect(await screen.findByText("Couldn't save status")).toBeInTheDocument();
    expect(choice(panel, "Status")).toHaveTextContent("In Progress");
    expect(mock(service.getActionItems).mock.calls.length).toBeLessThanOrEqual(1);
  });

  it("still names its account when that account is no longer among the active ones", async () => {
    mock(service.getAccounts).mockResolvedValue([northwind]);
    const panel = await openTask();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
  });

  it("says Not set, None and Unknown for what a task doesn't have", async () => {
    mock(service.getActionItem).mockResolvedValue({
      tdvsp_actionitemid: "task-proposal",
      statecode: 0,
      tdvsp_name: "Send the proposal",
      tdvsp_date: "2027-03-09T00:00:00Z",
    });
    mock(service.getActionItems).mockResolvedValue([]);
    const panel = await openTask();

    expect(choice(panel, "Status")).toHaveTextContent("Not set");
    expect(choice(panel, "Priority")).toHaveTextContent("Not set");
    expect(choice(panel, "Type")).toHaveTextContent("Not set");
    expect(choice(panel, "Account")).toHaveTextContent("None");
    expect(within(panel).getByText("Unknown")).toBeInTheDocument();
    expect(textBox(panel, "Description")).toHaveValue("");
  });
});

describe("the idea panel's fields", () => {
  it("shows the idea", async () => {
    const panel = await openIdea();
    await waitFor(() => expect(choice(panel, "Project")).toHaveTextContent("Portal refresh"));

    expect(textBox(panel, "Name")).toHaveValue("Renewal reminder agent");
    expect(choice(panel, "Category")).toHaveTextContent("Copilot Studio");
    expect(choice(panel, "Priority")).toHaveTextContent("Eh... Get to it when you can");
    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(choice(panel, "Contact")).toHaveTextContent("Maria Silva");
    expect(textBox(panel, "Description")).toHaveValue("Warn the owner sixty days before a renewal");
  });

  it.each([
    ["Category", "Azure", { tdvsp_category: 468510005 }],
    ["Priority", "Low... but on deck for sure", { tdvsp_priority: 468510000 }],
    ["Account", "Northwind Traders", { "tdvsp_Account@odata.bind": "/accounts(acc-northwind)" }],
    ["Account", "None", { "tdvsp_Account@odata.bind": null }],
    ["Contact", "Jordan Lee", { "tdvsp_Contact@odata.bind": "/contacts(con-lee)" }],
    ["Contact", "None", { "tdvsp_Contact@odata.bind": null }],
    ["Project", "Data migration", { "tdvsp_Project@odata.bind": "/tdvsp_projects(proj-migration)" }],
    ["Project", "None", { "tdvsp_Project@odata.bind": null }],
  ])("saves %s when %s is picked, and nothing else", async (field, option, saved) => {
    const panel = await openIdea();
    await waitFor(() => expect(choice(panel, "Project")).toHaveTextContent("Portal refresh"));

    choose(panel, field, option);

    await waitFor(() => expect(service.updateIdea).toHaveBeenCalledWith("idea-agent", saved));
    expect(service.updateIdea).toHaveBeenCalledTimes(1);
    expect(choice(panel, field)).toHaveTextContent(option);
  });

  it("saves a new description, and clears the column when the description is emptied", async () => {
    const panel = await openIdea();

    typeAndLeave(textBox(panel, "Description"), "Warn the owner");
    await waitFor(() => expect(service.updateIdea).toHaveBeenCalledWith("idea-agent", { tdvsp_description: "Warn the owner" }));

    typeAndLeave(textBox(panel, "Description"), "");
    await waitFor(() => expect(service.updateIdea).toHaveBeenCalledWith("idea-agent", { tdvsp_description: null }));
  });

  it("still names its account and contact when they are no longer among the active ones", async () => {
    mock(service.getAccounts).mockResolvedValue([northwind]);
    mock(service.getCustomers).mockResolvedValue([lee]);
    const panel = await openIdea();
    await waitFor(() => expect(choice(panel, "Project")).toHaveTextContent("Portal refresh"));

    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(choice(panel, "Contact")).toHaveTextContent("Maria Silva");
  });
});

describe("the project panel's fields", () => {
  it("shows the project", async () => {
    const panel = await openProject();

    expect(textBox(panel, "Name")).toHaveValue("Portal refresh");
    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(textBox(panel, "Description")).toHaveValue("A new look for the customer portal");
  });

  it.each([
    ["Northwind Traders", { "tdvsp_Account@odata.bind": "/accounts(acc-northwind)" }],
    ["None", { "tdvsp_Account@odata.bind": null }],
  ])("saves the account when %s is picked", async (option, saved) => {
    const panel = await openProject();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    choose(panel, "Account", option);

    await waitFor(() => expect(service.updateProject).toHaveBeenCalledWith("proj-portal", saved));
    expect(service.updateProject).toHaveBeenCalledTimes(1);
  });

  it("saves a new description, and clears the column when the description is emptied", async () => {
    const panel = await openProject();

    typeAndLeave(textBox(panel, "Description"), "A rebuild");
    await waitFor(() => expect(service.updateProject).toHaveBeenCalledWith("proj-portal", { tdvsp_description: "A rebuild" }));

    typeAndLeave(textBox(panel, "Description"), "");
    await waitFor(() => expect(service.updateProject).toHaveBeenCalledWith("proj-portal", { tdvsp_description: null }));
  });

  it("still names its account when that account is no longer among the active ones", async () => {
    mock(service.getAccounts).mockResolvedValue([northwind]);
    const panel = await openProject();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
  });
});

describe("the meeting panel's fields", () => {
  it("shows the meeting, and how much of the summary's room is used", async () => {
    const panel = await openMeeting();
    await waitFor(() => expect(choice(panel, "Project")).toHaveTextContent("Portal refresh"));

    expect(textBox(panel, "Name")).toHaveValue("Quarterly review");
    expect(within(panel).getByLabelText("Date")).toHaveValue("2027-02-18");
    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(textBox(panel, "Summary")).toHaveValue("Agreed the plan.");
    expect(within(panel).getByText("16 of 5000 characters")).toBeInTheDocument();
  });

  it("saves a new date, and clears the column when the date is emptied", async () => {
    const panel = await openMeeting();

    typeAndLeave(within(panel).getByLabelText("Date"), "2027-03-01");
    await waitFor(() => expect(service.updateMeetingSummary).toHaveBeenCalledWith("meet-review", { tdvsp_date: "2027-03-01" }));

    typeAndLeave(within(panel).getByLabelText("Date"), "");
    await waitFor(() => expect(service.updateMeetingSummary).toHaveBeenCalledWith("meet-review", { tdvsp_date: null }));
  });

  it.each([
    ["Account", "Northwind Traders", { "tdvsp_Account@odata.bind": "/accounts(acc-northwind)" }],
    ["Account", "None", { "tdvsp_Account@odata.bind": null }],
    ["Project", "Data migration", { "tdvsp_Project@odata.bind": "/tdvsp_projects(proj-migration)" }],
    ["Project", "None", { "tdvsp_Project@odata.bind": null }],
  ])("saves %s when %s is picked, and nothing else", async (field, option, saved) => {
    const panel = await openMeeting();
    await waitFor(() => expect(choice(panel, "Project")).toHaveTextContent("Portal refresh"));

    choose(panel, field, option);

    await waitFor(() => expect(service.updateMeetingSummary).toHaveBeenCalledWith("meet-review", saved));
    expect(service.updateMeetingSummary).toHaveBeenCalledTimes(1);
  });

  it("saves a new summary, and clears the column when the summary is emptied", async () => {
    const panel = await openMeeting();

    typeAndLeave(textBox(panel, "Summary"), "Agreed the scope.");
    await waitFor(() => expect(service.updateMeetingSummary).toHaveBeenCalledWith("meet-review", { tdvsp_summary: "Agreed the scope." }));

    typeAndLeave(textBox(panel, "Summary"), "");
    await waitFor(() => expect(service.updateMeetingSummary).toHaveBeenCalledWith("meet-review", { tdvsp_summary: null }));
  });
});

describe("the impact panel's fields", () => {
  it("shows the impact", async () => {
    const panel = await openImpact();

    expect(textBox(panel, "Name")).toHaveValue("Cut onboarding time in half");
    expect(within(panel).getByLabelText(/^Date/)).toHaveValue("2027-01-20");
    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(textBox(panel, "Description")).toHaveValue("From ten days to five");
  });

  it("saves a new date, and won't lose its date", async () => {
    const panel = await openImpact();

    typeAndLeave(within(panel).getByLabelText(/^Date/), "2027-02-02");
    await waitFor(() => expect(service.updateImpact).toHaveBeenCalledWith("imp-onboarding", { tdvsp_date: "2027-02-02" }));

    typeAndLeave(within(panel).getByLabelText(/^Date/), "");
    expect(within(panel).getByText("Date can't be empty")).toBeInTheDocument();
    expect(service.updateImpact).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["Northwind Traders", { "tdvsp_Customer@odata.bind": "/accounts(acc-northwind)" }],
    ["None", { "tdvsp_Customer@odata.bind": null }],
  ])("saves the account when %s is picked", async (option, saved) => {
    const panel = await openImpact();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    choose(panel, "Account", option);

    await waitFor(() => expect(service.updateImpact).toHaveBeenCalledWith("imp-onboarding", saved));
    expect(service.updateImpact).toHaveBeenCalledTimes(1);
  });

  it("saves a new description, and clears the column when the description is emptied", async () => {
    const panel = await openImpact();

    typeAndLeave(textBox(panel, "Description"), "From ten days to four");
    await waitFor(() => expect(service.updateImpact).toHaveBeenCalledWith("imp-onboarding", { tdvsp_description: "From ten days to four" }));

    typeAndLeave(textBox(panel, "Description"), "");
    await waitFor(() => expect(service.updateImpact).toHaveBeenCalledWith("imp-onboarding", { tdvsp_description: null }));
  });
});

describe("the contact panel's fields", () => {
  it("shows the contact", async () => {
    const panel = await openContact();

    expect(textBox(panel, "First name")).toHaveValue("Maria");
    expect(textBox(panel, "Last name")).toHaveValue("Silva");
    expect(textBox(panel, "Job title")).toHaveValue("Operations lead");
    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
    expect(textBox(panel, "Email")).toHaveValue("maria@fabrikam.example");
    expect(textBox(panel, "Email")).toHaveAttribute("type", "email");
    expect(textBox(panel, "Phone")).toHaveValue("555-0100");
    expect(textBox(panel, "Phone")).toHaveAttribute("type", "tel");
  });

  it.each([
    ["First name", "Mariana", { firstname: "Mariana" }],
    ["First name", "", { firstname: "" }],
    ["Job title", "Director of operations", { jobtitle: "Director of operations" }],
    ["Email", "m.silva@fabrikam.example", { emailaddress1: "m.silva@fabrikam.example" }],
    ["Phone", "555-0199", { telephone1: "555-0199" }],
  ])("saves %s as '%s', and nothing else", async (field, typed, saved) => {
    const panel = await openContact();

    typeAndLeave(textBox(panel, field), typed);

    await waitFor(() => expect(service.updateCustomer).toHaveBeenCalledWith("con-silva", saved));
    expect(service.updateCustomer).toHaveBeenCalledTimes(1);
  });

  it("is named for the new first name once it is saved", async () => {
    const panel = await openContact();
    typeAndLeave(textBox(panel, "First name"), "Mariana");
    expect(await findModal("Contact: Mariana Silva")).toBeInTheDocument();
  });

  it("won't lose its last name", async () => {
    const panel = await openContact();

    typeAndLeave(textBox(panel, "Last name"), "");

    expect(within(panel).getByText("Last name can't be empty")).toBeInTheDocument();
    expect(textBox(panel, "Last name")).toHaveValue("Silva");
    expect(service.updateCustomer).not.toHaveBeenCalled();
  });

  it.each([
    ["Northwind Traders", { "parentcustomerid_account@odata.bind": "/accounts(acc-northwind)" }],
    ["None", { "parentcustomerid_account@odata.bind": null }],
  ])("saves the account when %s is picked", async (option, saved) => {
    const panel = await openContact();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    choose(panel, "Account", option);

    await waitFor(() => expect(service.updateCustomer).toHaveBeenCalledWith("con-silva", saved));
    expect(service.updateCustomer).toHaveBeenCalledTimes(1);
  });

  it("still names its account when that account is no longer among the active ones", async () => {
    mock(service.getAccounts).mockResolvedValue([northwind]);
    const panel = await openContact();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    expect(choice(panel, "Account")).toHaveTextContent("Fabrikam");
  });
});

describe("the ideas listed in the contact panel", () => {
  it("lists the ideas linked to this contact, each with its category", async () => {
    const panel = await openContact();

    expect(await within(panel).findByRole("button", { name: "Renewal reminder agent" })).toBeInTheDocument();
    expect(within(panel).getByText("Copilot Studio")).toBeInTheDocument();
    expect(service.getIdeasByContact).toHaveBeenCalledWith("con-silva");
  });

  it("says so when no ideas are linked", async () => {
    mock(service.getIdeasByContact).mockResolvedValue([]);
    const panel = await openContact();
    expect(await within(panel).findByText("No ideas linked to this contact")).toBeInTheDocument();
  });

  it("says Loading… until the ideas arrive", async () => {
    mock(service.getIdeasByContact).mockReturnValue(new Promise(() => {}));
    const panel = await openContact();

    expect(within(panel).getByText("Loading…")).toBeInTheDocument();
    expect(within(panel).queryByText("No ideas linked to this contact")).not.toBeInTheDocument();
  });

  it("says the ideas couldn't be loaded, and not that there are none", async () => {
    mock(service.getIdeasByContact).mockRejectedValue(new Error("offline"));
    const panel = await openContact();

    expect(await within(panel).findByText("Couldn't load ideas")).toBeInTheDocument();
    expect(within(panel).queryByText("No ideas linked to this contact")).not.toBeInTheDocument();
  });

  it("opens an idea on top of the contact, with a way back", async () => {
    const panel = await openContact();

    fireEvent.click(await within(panel).findByRole("button", { name: "Renewal reminder agent" }));

    const idea = await findModal("Idea: Renewal reminder agent");
    expect(openRecords()).toBe("contact:con-silva idea:idea-agent");
    expect(within(idea).getByRole("button", { name: "Back" })).toBeInTheDocument();
  });

  it("lists them again when an idea changes", async () => {
    const panel = await openContact();
    await within(panel).findByRole("button", { name: "Renewal reminder agent" });

    mock(service.getIdeasByContact).mockResolvedValue([{ ...agent, tdvsp_name: "Renewal warning agent" }]);
    act(() => notifyDataChanged("idea"));

    expect(await within(panel).findByRole("button", { name: "Renewal warning agent" })).toBeInTheDocument();
  });
});

describe("the account panel's fields", () => {
  it("offers every other account as its parent, but not itself", async () => {
    const panel = await openAccount();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());
    expect(choice(panel, "Parent account")).toHaveTextContent("None");

    fireEvent.click(choice(panel, "Parent account"));

    await waitFor(() =>
      expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["None", "Northwind Traders"])
    );
  });

  it("saves the parent account that is picked", async () => {
    const panel = await openAccount();
    await waitFor(() => expect(service.getAccounts).toHaveBeenCalled());

    choose(panel, "Parent account", "Northwind Traders");

    await waitFor(() =>
      expect(service.updateAccount).toHaveBeenCalledWith("acc-fabrikam", { "parentaccountid@odata.bind": "/accounts(acc-northwind)" })
    );
    expect(service.updateAccount).toHaveBeenCalledTimes(1);
  });

  it("clears the parent account when None is picked", async () => {
    mock(service.getAccount).mockResolvedValue({
      ...fabrikam,
      statecode: 0,
      _parentaccountid_value: "acc-northwind",
      parentaccountid: { accountid: "acc-northwind", name: "Northwind Traders" },
    });
    const panel = await openAccount();
    await waitFor(() => expect(choice(panel, "Parent account")).toHaveTextContent("Northwind Traders"));

    choose(panel, "Parent account", "None");

    await waitFor(() => expect(service.updateAccount).toHaveBeenCalledWith("acc-fabrikam", { "parentaccountid@odata.bind": null }));
  });

  it("still names its parent when that account is no longer among the active ones", async () => {
    mock(service.getAccount).mockResolvedValue({
      ...fabrikam,
      statecode: 0,
      _parentaccountid_value: "acc-closed",
      parentaccountid: { accountid: "acc-closed", name: "Closed Holdings" },
    });
    const panel = await openAccount();

    await waitFor(() => expect(choice(panel, "Parent account")).toHaveTextContent("Closed Holdings"));
  });
});

describe("what the account panel lists", () => {
  it("lists what belongs to the account, with how many of each", async () => {
    const panel = await openAccount();

    await waitFor(() => expect(listTitle(panel, "Contacts")).toHaveTextContent(/^Contacts 2$/));
    expect(within(panel).getByRole("button", { name: "Maria Silva" })).toBeInTheDocument();
    expect(within(panel).getByText("Operations lead")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Jordan Lee" })).toBeInTheDocument();

    await waitFor(() => expect(listTitle(panel, "Tasks")).toHaveTextContent(/^Tasks 1$/));
    expect(within(panel).getByRole("button", { name: "Send the proposal" })).toBeInTheDocument();
    expect(within(panel).getByText("3/9/2027")).toBeInTheDocument();
    expect(within(panel).getByText("In progress")).toBeInTheDocument();
    expect(within(panel).getByText("High")).toBeInTheDocument();

    await waitFor(() => expect(listTitle(panel, "Ideas")).toHaveTextContent(/^Ideas 1$/));
    expect(within(panel).getByRole("button", { name: "Renewal reminder agent" })).toBeInTheDocument();
    expect(within(panel).getByText("Copilot Studio")).toBeInTheDocument();

    await waitFor(() => expect(listTitle(panel, "Impacts")).toHaveTextContent(/^Impacts 1$/));
    expect(within(panel).getByRole("button", { name: "Cut onboarding time in half" })).toBeInTheDocument();
    expect(within(panel).getByText("1/20/2027")).toBeInTheDocument();

    await waitFor(() => expect(listTitle(panel, "Meetings")).toHaveTextContent(/^Meetings 1$/));
    expect(within(panel).getByRole("button", { name: "Quarterly review" })).toBeInTheDocument();
    expect(within(panel).getByText("2/18/2027")).toBeInTheDocument();
  });

  it("asks only for what belongs to this account", async () => {
    const panel = await openAccount();
    await waitFor(() => expect(listTitle(panel, "Meetings")).toHaveTextContent(/^Meetings 1$/));

    for (const related of [
      service.getContactsByAccount,
      service.getActionItemsByAccount,
      service.getIdeasByAccount,
      service.getImpactsByAccount,
      service.getMeetingSummariesByAccount,
    ]) {
      expect(related).toHaveBeenCalledWith("acc-fabrikam");
    }
  });

  it("says which lists are empty", async () => {
    mock(service.getContactsByAccount).mockResolvedValue([]);
    mock(service.getActionItemsByAccount).mockResolvedValue([]);
    mock(service.getIdeasByAccount).mockResolvedValue([]);
    mock(service.getImpactsByAccount).mockResolvedValue([]);
    mock(service.getMeetingSummariesByAccount).mockResolvedValue([]);
    const panel = await openAccount();

    expect(await within(panel).findByText("No contacts for this account")).toBeInTheDocument();
    expect(await within(panel).findByText("No tasks for this account")).toBeInTheDocument();
    expect(await within(panel).findByText("No ideas for this account")).toBeInTheDocument();
    expect(await within(panel).findByText("No impacts for this account")).toBeInTheDocument();
    expect(await within(panel).findByText("No meetings for this account")).toBeInTheDocument();
    expect(listTitle(panel, "Contacts")).toHaveTextContent(/^Contacts 0$/);
  });

  it("says a list couldn't be loaded, not that it is empty, and still shows the others", async () => {
    mock(service.getActionItemsByAccount).mockRejectedValue(new Error("offline"));
    const panel = await openAccount();

    expect(await within(panel).findByText("Couldn't load tasks")).toBeInTheDocument();
    expect(within(panel).queryByText("No tasks for this account")).not.toBeInTheDocument();
    expect(listTitle(panel, "Tasks")).toHaveTextContent(/^Tasks$/);
    expect(await within(panel).findByRole("button", { name: "Maria Silva" })).toBeInTheDocument();
  });

  it("says Loading… for a list that hasn't arrived", async () => {
    mock(service.getContactsByAccount).mockReturnValue(new Promise(() => {}));
    const panel = await openAccount();
    await waitFor(() => expect(listTitle(panel, "Meetings")).toHaveTextContent(/^Meetings 1$/));

    expect(within(panel).getAllByText("Loading…")).toHaveLength(1);
    expect(within(panel).queryByText("No contacts for this account")).not.toBeInTheDocument();
  });

  it.each([
    ["Maria Silva", "contact:con-silva", "Contact: Maria Silva"],
    ["Send the proposal", "task:task-proposal", "Task: Send the proposal"],
    ["Renewal reminder agent", "idea:idea-agent", "Idea: Renewal reminder agent"],
    ["Cut onboarding time in half", "impact:imp-onboarding", "Impact: Cut onboarding time in half"],
    ["Quarterly review", "meeting:meet-review", "Meeting: Quarterly review"],
  ])("opens %s on top of the account, with a way back", async (row, opened, panelName) => {
    const panel = await openAccount();

    fireEvent.click(await within(panel).findByRole("button", { name: row }));

    const record = await findModal(panelName);
    expect(openRecords()).toBe(`account:acc-fabrikam ${opened}`);
    expect(within(record).getByRole("button", { name: "Back" })).toBeInTheDocument();
  });

  it("lists a kind of record again when one of that kind changes, and only that kind", async () => {
    const panel = await openAccount();
    await within(panel).findByRole("button", { name: "Send the proposal" });
    await waitFor(() => expect(listTitle(panel, "Meetings")).toHaveTextContent(/^Meetings 1$/));

    mock(service.getActionItemsByAccount).mockResolvedValue([{ ...proposal, tdvsp_name: "Send the signed proposal" }]);
    act(() => notifyDataChanged("task"));

    expect(await within(panel).findByRole("button", { name: "Send the signed proposal" })).toBeInTheDocument();
    expect(service.getActionItemsByAccount).toHaveBeenCalledTimes(2);
    expect(service.getContactsByAccount).toHaveBeenCalledTimes(1);
    expect(service.getMeetingSummariesByAccount).toHaveBeenCalledTimes(1);
  });

  it("keeps a list on screen when listing it again fails", async () => {
    const panel = await openAccount();
    await within(panel).findByRole("button", { name: "Send the proposal" });

    mock(service.getActionItemsByAccount).mockRejectedValue(new Error("offline"));
    act(() => notifyDataChanged("task"));
    await waitFor(() => expect(service.getActionItemsByAccount).toHaveBeenCalledTimes(2));

    expect(await within(panel).findByRole("button", { name: "Send the proposal" })).toBeInTheDocument();
    expect(within(panel).queryByText("Couldn't load tasks")).not.toBeInTheDocument();
  });

  it("lists what a deactivated account has, but offers no Add", async () => {
    mock(service.getAccount).mockResolvedValue({ ...fabrikam, statecode: 1 });
    const panel = await openAccount();

    expect(await within(panel).findByRole("button", { name: "Maria Silva" })).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: /^Add (contact|task|idea|impact|meeting)$/ })).not.toBeInTheDocument();
  });
});

// ─── Adding to an account from its panel ────────────────────────────────────

interface AddCase {
  what: string;
  title: string;
  create: Mock;
  related: Mock;
  /** The one thing Save waits for, before the rest is filled in */
  needs: string;
  fill: (form: HTMLElement) => void;
  sent: object;
  /** What is sent when only the required fields are filled in. Today is 5 March 2027. */
  fillLeast: (form: HTMLElement) => void;
  sentLeast: object;
  /** The same as fillLeast, with spaces before and after each name. What is sent must stay the same. */
  fillPadded: (form: HTMLElement) => void;
  added: string;
  failed: string;
}

const typeIn = (form: HTMLElement, field: string | RegExp, text: string) =>
  fireEvent.change(within(form).getByLabelText(field), { target: { value: text } });

const adds: AddCase[] = [
  {
    what: "contact",
    title: "Add Contact to Fabrikam",
    create: mock(service.createCustomer),
    related: mock(service.getContactsByAccount),
    needs: "Last Name",
    fill: (form) => {
      typeIn(form, /^First Name/, "Priya");
      typeIn(form, /^Last Name/, "Nair");
      typeIn(form, "Email", "priya@fabrikam.example");
      typeIn(form, "Phone", "555-0177");
      typeIn(form, "Job Title", "Finance lead");
    },
    sent: {
      firstname: "Priya",
      lastname: "Nair",
      emailaddress1: "priya@fabrikam.example",
      telephone1: "555-0177",
      jobtitle: "Finance lead",
      "parentcustomerid_account@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillLeast: (form) => {
      typeIn(form, /^First Name/, "Priya");
      typeIn(form, /^Last Name/, "Nair");
    },
    sentLeast: {
      firstname: "Priya",
      lastname: "Nair",
      emailaddress1: "",
      telephone1: "",
      jobtitle: "",
      "parentcustomerid_account@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillPadded: (form) => {
      typeIn(form, /^First Name/, "  Priya ");
      typeIn(form, /^Last Name/, " Nair   ");
    },
    added: "Contact added",
    failed: "Failed to add contact",
  },
  {
    what: "task",
    title: "Add Task to Fabrikam",
    create: mock(service.createActionItem),
    related: mock(service.getActionItemsByAccount),
    needs: "Name",
    fill: (form) => {
      typeIn(form, /^Name/, "Chase the signature");
      typeIn(form, "Date", "2027-03-20");
      choose(form, "Status", "On Hold");
      choose(form, "Priority", "Top priority... no kidding!");
      choose(form, "Type", "Learning");
    },
    sent: {
      tdvsp_name: "Chase the signature",
      tdvsp_date: "2027-03-20",
      tdvsp_taskstatus: 468510003,
      tdvsp_priority: 468510002,
      tdvsp_tasktype: 468510002,
      "tdvsp_Customer@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillLeast: (form) => typeIn(form, /^Name/, "Chase the signature"),
    sentLeast: {
      tdvsp_name: "Chase the signature",
      tdvsp_date: "2027-03-05",
      "tdvsp_Customer@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillPadded: (form) => typeIn(form, /^Name/, "  Chase the signature   "),
    added: "Task added",
    failed: "Failed to add task",
  },
  {
    what: "idea",
    title: "Add Idea to Fabrikam",
    create: mock(service.createIdea),
    related: mock(service.getIdeasByAccount),
    needs: "Name",
    fill: (form) => {
      typeIn(form, /^Name/, "Invoice matching flow");
      choose(form, "Category", "Power Automate");
      typeIn(form, "Description", "Match invoices to orders");
    },
    sent: {
      tdvsp_name: "Invoice matching flow",
      tdvsp_description: "Match invoices to orders",
      tdvsp_category: 468510003,
      "tdvsp_Account@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillLeast: (form) => typeIn(form, /^Name/, "Invoice matching flow"),
    sentLeast: { tdvsp_name: "Invoice matching flow", "tdvsp_Account@odata.bind": "/accounts(acc-fabrikam)" },
    fillPadded: (form) => typeIn(form, /^Name/, "  Invoice matching flow   "),
    added: "Idea added",
    failed: "Failed to add idea",
  },
  {
    what: "impact",
    title: "Add Impact to Fabrikam",
    create: mock(service.createImpact),
    related: mock(service.getImpactsByAccount),
    needs: "Name",
    fill: (form) => {
      typeIn(form, /^Name/, "Saved the renewal");
      typeIn(form, "Date", "2027-02-27");
      typeIn(form, "Description", "Renewed for three years");
    },
    sent: {
      tdvsp_name: "Saved the renewal",
      tdvsp_description: "Renewed for three years",
      tdvsp_date: "2027-02-27",
      "tdvsp_Customer@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillLeast: (form) => typeIn(form, /^Name/, "Saved the renewal"),
    sentLeast: {
      tdvsp_name: "Saved the renewal",
      tdvsp_description: "",
      tdvsp_date: "2027-03-05",
      "tdvsp_Customer@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillPadded: (form) => typeIn(form, /^Name/, "  Saved the renewal   "),
    added: "Impact added",
    failed: "Failed to add impact",
  },
  {
    what: "meeting",
    title: "Add Meeting to Fabrikam",
    create: mock(service.createMeetingSummary),
    related: mock(service.getMeetingSummariesByAccount),
    needs: "Name",
    fill: (form) => {
      typeIn(form, /^Name/, "Kickoff");
      typeIn(form, "Date", "2027-03-02");
      typeIn(form, "Summary", "Agreed the scope");
    },
    sent: {
      tdvsp_name: "Kickoff",
      tdvsp_date: "2027-03-02",
      tdvsp_summary: "Agreed the scope",
      "tdvsp_Account@odata.bind": "/accounts(acc-fabrikam)",
    },
    fillLeast: (form) => typeIn(form, /^Name/, "Kickoff"),
    sentLeast: { tdvsp_name: "Kickoff", "tdvsp_Account@odata.bind": "/accounts(acc-fabrikam)" },
    fillPadded: (form) => typeIn(form, /^Name/, "  Kickoff   "),
    added: "Meeting summary added",
    failed: "Failed to add meeting summary",
  },
];

describe.each(adds)("adding a $what from the account panel", (a) => {
  async function openForm() {
    const panel = await openAccount();
    await waitFor(() => expect(a.related).toHaveBeenCalledTimes(1));
    fireEvent.click(await within(panel).findByRole("button", { name: `Add ${a.what}` }));
    return findModal(a.title);
  }
  const saveButton = (form: HTMLElement) => within(form).getByRole("button", { name: "Save" });

  beforeEach(() => {
    // 5 March 2027, mid-afternoon wherever the tests run
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 2, 5, 15, 0, 0));
    a.create.mockResolvedValue({});
  });

  it("keeps Save off until the form has what it needs", async () => {
    const form = await openForm();
    expect(saveButton(form)).toBeDisabled();

    a.fillLeast(form);
    expect(saveButton(form)).toBeEnabled();

    typeIn(form, new RegExp(`^${a.needs}`), "");
    expect(saveButton(form)).toBeDisabled();
  });

  it("keeps Save off when what it needs is only spaces", async () => {
    const form = await openForm();

    a.fillLeast(form);
    typeIn(form, new RegExp(`^${a.needs}`), "   ");

    expect(saveButton(form)).toBeDisabled();
  });

  it("adds it to this account with everything that was filled in, says so, closes the form and lists them again", async () => {
    const form = await openForm();

    a.fill(form);
    fireEvent.click(saveButton(form));

    await waitFor(() => expect(a.create).toHaveBeenCalledWith(a.sent));
    expect(a.create).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(a.added)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(a.title)).not.toBeInTheDocument());
    await waitFor(() => expect(a.related).toHaveBeenCalledTimes(2));
  });

  it("adds it with only what is required filled in", async () => {
    const form = await openForm();

    a.fillLeast(form);
    fireEvent.click(saveButton(form));

    await waitFor(() => expect(a.create).toHaveBeenCalledWith(a.sentLeast));
  });

  it("leaves out spaces typed before or after a name", async () => {
    const form = await openForm();

    a.fillPadded(form);
    fireEvent.click(saveButton(form));

    await waitFor(() => expect(a.create).toHaveBeenCalledTimes(1));
    expect(a.create).toHaveBeenCalledWith(a.sentLeast);
  });

  it("says so when it can't be added, and keeps the form open with what was typed", async () => {
    a.create.mockRejectedValue(new Error("offline"));
    await openForm().then((form) => {
      a.fillLeast(form);
      fireEvent.click(saveButton(form));
    });

    expect(await screen.findByText(a.failed)).toBeInTheDocument();
    expect(screen.queryByText(a.added)).not.toBeInTheDocument();
    const typed = Object.values(a.sentLeast)[0] as string;
    expect(screen.getByDisplayValue(typed)).toBeInTheDocument();
    expect(a.related).toHaveBeenCalledTimes(1);
  });

  it("keeps what was typed when the form is cancelled, and starts empty after a save", async () => {
    const form = await openForm();
    const typed = Object.values(a.sentLeast)[0] as string;

    a.fillLeast(form);
    fireEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByText(a.title)).not.toBeInTheDocument());
    expect(a.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: `Add ${a.what}` }));
    const again = await findModal(a.title);
    expect(within(again).getByDisplayValue(typed)).toBeInTheDocument();

    fireEvent.click(saveButton(again));
    await waitFor(() => expect(screen.queryByText(a.title)).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: `Add ${a.what}` }));
    const afterSave = await findModal(a.title);
    expect(within(afterSave).queryByDisplayValue(typed)).not.toBeInTheDocument();
    expect(saveButton(afterSave)).toBeDisabled();
  });
});

describe("the Add Contact and Add Meeting forms", () => {
  it("needs a first name as well as a last name for a contact", async () => {
    const panel = await openAccount();
    fireEvent.click(await within(panel).findByRole("button", { name: "Add contact" }));
    const form = await findModal("Add Contact to Fabrikam");

    typeIn(form, /^Last Name/, "Nair");

    expect(within(form).getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("does not take spaces for a contact's first name", async () => {
    const panel = await openAccount();
    fireEvent.click(await within(panel).findByRole("button", { name: "Add contact" }));
    const form = await findModal("Add Contact to Fabrikam");

    typeIn(form, /^First Name/, "   ");
    typeIn(form, /^Last Name/, "Nair");

    expect(within(form).getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it.each([
    ["email", "Email", "  priya@fabrikam.example ", { emailaddress1: "priya@fabrikam.example" }],
    ["phone", "Phone", " 555-0177  ", { telephone1: "555-0177" }],
    ["job title", "Job Title", "  Finance lead ", { jobtitle: "Finance lead" }],
  ])("leaves out spaces typed before or after a contact's %s", async (_what, label, typed, sent) => {
    const create = mock(service.createCustomer).mockResolvedValue({});
    const panel = await openAccount();
    fireEvent.click(await within(panel).findByRole("button", { name: "Add contact" }));
    const form = await findModal("Add Contact to Fabrikam");

    typeIn(form, /^First Name/, "Priya");
    typeIn(form, /^Last Name/, "Nair");
    typeIn(form, label, typed);
    fireEvent.click(within(form).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith({
      firstname: "Priya",
      lastname: "Nair",
      emailaddress1: "",
      telephone1: "",
      jobtitle: "",
      "parentcustomerid_account@odata.bind": "/accounts(acc-fabrikam)",
      ...sent,
    });
  });

  it("asks for a contact's phone in a phone box, as New Contact does", async () => {
    const panel = await openAccount();
    fireEvent.click(await within(panel).findByRole("button", { name: "Add contact" }));
    const form = await findModal("Add Contact to Fabrikam");

    expect(within(form).getByLabelText("Phone")).toHaveAttribute("type", "tel");
  });

  it("counts the characters of a meeting's summary", async () => {
    const panel = await openAccount();
    fireEvent.click(await within(panel).findByRole("button", { name: "Add meeting" }));
    const form = await findModal("Add Meeting to Fabrikam");
    expect(within(form).getByText("0 / 5000")).toBeInTheDocument();

    typeIn(form, "Summary", "Agreed the scope");

    expect(within(form).getByText("16 / 5000")).toBeInTheDocument();
    expect(within(form).getByLabelText("Summary")).toHaveAttribute("maxlength", "5000");
  });
});

// ─── Notes ──────────────────────────────────────────────────────────────────

describe("notes in a panel", () => {
  it.each([
    ["task", openTask, "task-proposal", { notetext: "Called them", "objectid_tdvsp_actionitem@odata.bind": "/tdvsp_actionitems(task-proposal)" }],
    ["idea", openIdea, "idea-agent", { notetext: "Called them", "objectid_tdvsp_idea@odata.bind": "/tdvsp_ideas(idea-agent)" }],
    ["project", openProject, "proj-portal", { notetext: "Called them", "objectid_tdvsp_project@odata.bind": "/tdvsp_projects(proj-portal)" }],
    ["account", openAccount, "acc-fabrikam", { notetext: "Called them", "objectid_account@odata.bind": "/accounts(acc-fabrikam)" }],
  ])("shows the %s's notes, and adds a note to that record", async (_what, open, id, sent) => {
    mock(service.getAnnotations).mockResolvedValue([{ annotationid: "note-1", notetext: "Spoke on Tuesday" }]);
    mock(service.createEntityAnnotation).mockResolvedValue({});
    const panel = await open();

    expect(await within(panel).findByText("Spoke on Tuesday")).toBeInTheDocument();
    expect(service.getAnnotations).toHaveBeenCalledWith(id);

    fireEvent.change(within(panel).getByPlaceholderText("Add a note..."), { target: { value: "Called them" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Add Note" }));

    await waitFor(() => expect(mock(service.createEntityAnnotation).mock.calls.map((call) => call[0])).toStrictEqual([sent]));
  });

  it.each([
    ["task", openTask, mock(service.getActionItem), proposal],
    ["idea", openIdea, mock(service.getIdea), agent],
    ["project", openProject, mock(service.getProject), portal],
    ["account", openAccount, mock(service.getAccount), fabrikam],
  ])("shows a deactivated %s's notes, with nothing to add or delete a note with", async (_what, open, load, record) => {
    load.mockResolvedValue({ ...record, statecode: 1 });
    mock(service.getAnnotations).mockResolvedValue([{ annotationid: "note-1", notetext: "Spoke on Tuesday" }]);
    const panel = await open();

    expect(await within(panel).findByText("Spoke on Tuesday")).toBeInTheDocument();
    expect(await within(panel).findByText(/is deactivated/)).toBeInTheDocument();
    expect(within(panel).queryByPlaceholderText("Add a note...")).not.toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Add Note" })).not.toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Delete note" })).not.toBeInTheDocument();
  });
});
