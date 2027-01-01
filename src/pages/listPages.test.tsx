import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  const replaced = [
    "getActionItems",
    "getIdeas",
    "getProjects",
    "getMeetingSummaries",
    "getImpacts",
    "getAccounts",
    "getCustomers",
    "createActionItem",
    "createIdea",
    "createProject",
    "createMeetingSummary",
    "createImpact",
    "createAccount",
    "createCustomer",
    "deactivateActionItem",
    "deactivateIdea",
    "deactivateProject",
    "deactivateMeetingSummary",
    "deactivateImpact",
    "deactivateAccount",
    "deactivateContact",
    "activateActionItem",
    "activateIdea",
    "activateProject",
    "activateMeetingSummary",
    "activateImpact",
    "activateAccount",
    "activateContact",
  ];
  return { ...real, ...Object.fromEntries(replaced.map((name) => [name, vi.fn()])) };
});

import { useRecordPanel } from "../context/RecordPanelContext";
import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { mockScreen } from "../test/matchMedia";
import { renderInApp } from "../test/render";
import { Account, ActionItem, Customer, Idea, Impact, MeetingSummary, Project } from "../types";
import { Accounts } from "./Accounts";
import { Contacts } from "./Contacts";
import { Ideas } from "./Ideas";
import { Impacts } from "./Impacts";
import { MeetingSummaries } from "./MeetingSummaries";
import { Personal } from "./Personal";
import { Projects } from "./Projects";
import { Tasks } from "./Tasks";

// The eight list pages are built the same way. Each check below runs against every one of them.

const fabrikam = { accountid: "acc-fabrikam", name: "Fabrikam" };

const workTasks: ActionItem[] = [
  {
    tdvsp_actionitemid: "task-1",
    tdvsp_name: "Send the proposal",
    tdvsp_date: "2027-03-09T00:00:00Z",
    tdvsp_description: "Final pricing",
    tdvsp_taskstatus: 468510001,
    tdvsp_priority: 468510003,
    tdvsp_tasktype: 468510001,
    _tdvsp_customer_value: "acc-fabrikam",
    tdvsp_Customer: fabrikam,
  },
  {
    tdvsp_actionitemid: "task-2",
    tdvsp_name: "Book the workshop room",
    tdvsp_date: "2027-03-12T00:00:00Z",
    tdvsp_taskstatus: 468510000,
    tdvsp_priority: 468510001,
    tdvsp_tasktype: 468510001,
  },
];

const personalTasks: ActionItem[] = [
  {
    tdvsp_actionitemid: "task-1",
    tdvsp_name: "Renew the passport",
    tdvsp_date: "2027-03-09T00:00:00Z",
    tdvsp_taskstatus: 468510000,
    tdvsp_priority: 468510003,
    tdvsp_tasktype: 468510000,
  },
  {
    tdvsp_actionitemid: "task-2",
    tdvsp_name: "Call the dentist",
    tdvsp_date: "2027-03-12T00:00:00Z",
    tdvsp_taskstatus: 468510001,
    tdvsp_priority: 468510001,
    tdvsp_tasktype: 468510000,
  },
];

const ideas: Idea[] = [
  {
    tdvsp_ideaid: "idea-1",
    tdvsp_name: "Renewal reminder agent",
    tdvsp_description: "Warns ninety days ahead",
    tdvsp_category: 468510000,
    tdvsp_priority: 468510003,
    createdon: "2027-02-01T15:00:00Z",
    _tdvsp_account_value: "acc-fabrikam",
    tdvsp_Account: fabrikam,
  },
  { tdvsp_ideaid: "idea-2", tdvsp_name: "Intake form in Power Pages", tdvsp_category: 468510004, tdvsp_priority: 468510001 },
];

const meetings: MeetingSummary[] = [
  {
    tdvsp_meetingsummaryid: "meeting-1",
    tdvsp_name: "Quarterly review",
    tdvsp_date: "2027-03-02T00:00:00Z",
    tdvsp_summary: "Agreed the pilot scope",
    _tdvsp_account_value: "acc-fabrikam",
    tdvsp_Account: fabrikam,
  },
  { tdvsp_meetingsummaryid: "meeting-2", tdvsp_name: "Kickoff call", tdvsp_date: "2027-03-04T00:00:00Z", tdvsp_summary: "Introductions" },
];

const accounts: Account[] = [
  { accountid: "account-1", name: "Northwind Traders" },
  { accountid: "account-2", name: "Adventure Works" },
];

const contacts: Customer[] = [
  {
    contactid: "contact-1",
    firstname: "Ana",
    lastname: "Silva",
    emailaddress1: "ana@example.com",
    telephone1: "555-0100",
    jobtitle: "Director",
    _parentcustomerid_value: "acc-fabrikam",
    parentcustomerid_account: fabrikam,
  },
  { contactid: "contact-2", firstname: "Ben", lastname: "Okafor", emailaddress1: "ben@example.com", telephone1: "555-0101", jobtitle: "Analyst" },
];

const projects: Project[] = [
  {
    tdvsp_projectid: "project-1",
    tdvsp_name: "Portal rollout",
    tdvsp_description: "Phase one",
    _tdvsp_account_value: "acc-fabrikam",
    tdvsp_Account: fabrikam,
  },
  { tdvsp_projectid: "project-2", tdvsp_name: "Data cleanup", tdvsp_description: "Duplicates" },
];

const impacts: Impact[] = [
  {
    tdvsp_impactid: "impact-1",
    tdvsp_name: "Cut intake time in half",
    tdvsp_date: "2027-02-20T00:00:00Z",
    tdvsp_description: "Measured over a month",
    _tdvsp_customer_value: "acc-fabrikam",
    tdvsp_Customer: fabrikam,
  },
  { tdvsp_impactid: "impact-2", tdvsp_name: "Retired two spreadsheets", tdvsp_date: "2027-02-22T00:00:00Z", tdvsp_description: "Finance" },
];

const inNewForm = () => within(screen.getByRole("dialog"));
const typeInto = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const dateBox = () => screen.getByRole("dialog").querySelector('input[type="date"]') as HTMLElement;

interface PageCase {
  /** The page's own name */
  page: string;
  Page: React.FC;
  route: string;
  /** What the side panel and the messages call one of these */
  type: string;
  Kind: string;
  /** Plural, as the page's messages say it */
  plural: string;
  getList: Mock;
  /** Two records. The first is the one the tests search for, open and deactivate. */
  rows: unknown[];
  firstId: string;
  firstName: string;
  secondName: string;
  /** Text that only the first record's name contains, in other capitals than the name has */
  searchFor: string;
  searchBox: string;
  viewKey: string;
  newButton: string;
  emptyTitle: string;
  noMatchTitle: string;
  deactivateFailedMessage: string;
  deactivate: Mock;
  activate: Mock;
  create: Mock;
  /** Fill the New form in, but not with everything it insists on */
  notEnough: () => void;
  /** Fill in what the New form insists on */
  fillNew: () => void;
  /** Type each name again, with spaces before and after it. What is sent must stay the same. */
  padNames: () => void;
  /** Something fillNew typed, to find again in the form */
  typed: string;
  /** What Dataverse is then sent */
  created: Record<string, unknown>;
  createdMessage: string;
  createFailedMessage: string;
  /** The parking lot's own name for this kind */
  parkedAs: string;
}

const cases: PageCase[] = [
  {
    page: "Tasks",
    Page: Tasks,
    route: "/tasks",
    type: "task",
    Kind: "Task",
    plural: "tasks",
    getList: vi.mocked(service.getActionItems),
    rows: workTasks,
    firstId: "task-1",
    firstName: "Send the proposal",
    secondName: "Book the workshop room",
    searchFor: "SEND THE",
    searchBox: "Search tasks...",
    viewKey: "og-tasks-view-mode",
    newButton: "New Task",
    emptyTitle: "No tasks yet",
    noMatchTitle: "No tasks match",
    deactivateFailedMessage: "Failed to deactivate task",
    deactivate: vi.mocked(service.deactivateActionItem),
    activate: vi.mocked(service.activateActionItem),
    create: vi.mocked(service.createActionItem),
    notEnough: () => typeInto(inNewForm().getByPlaceholderText("What needs to be done?"), "   "),
    fillNew: () => {
      typeInto(inNewForm().getByPlaceholderText("What needs to be done?"), "Draft the agenda");
      typeInto(dateBox(), "2027-03-15");
    },
    padNames: () => typeInto(inNewForm().getByPlaceholderText("What needs to be done?"), "  Draft the agenda   "),
    typed: "Draft the agenda",
    created: { tdvsp_name: "Draft the agenda", tdvsp_date: "2027-03-15" },
    createdMessage: "Task created",
    createFailedMessage: "Failed to save task",
    parkedAs: "actionitem",
  },
  {
    page: "Personal",
    Page: Personal,
    route: "/personal",
    type: "task",
    Kind: "Task",
    plural: "tasks",
    getList: vi.mocked(service.getActionItems),
    rows: personalTasks,
    firstId: "task-1",
    firstName: "Renew the passport",
    secondName: "Call the dentist",
    searchFor: "RENEW THE",
    searchBox: "Search personal tasks...",
    viewKey: "og-personal-view-mode",
    newButton: "New Personal Task",
    emptyTitle: "No personal tasks yet",
    noMatchTitle: "No personal tasks match",
    deactivateFailedMessage: "Failed to deactivate task",
    deactivate: vi.mocked(service.deactivateActionItem),
    activate: vi.mocked(service.activateActionItem),
    create: vi.mocked(service.createActionItem),
    // A personal task needs a date as well as a name
    notEnough: () => typeInto(inNewForm().getByPlaceholderText("What needs to be done?"), "Book the flights"),
    fillNew: () => {
      typeInto(inNewForm().getByPlaceholderText("What needs to be done?"), "Book the flights");
      typeInto(dateBox(), "2027-03-15");
    },
    padNames: () => typeInto(inNewForm().getByPlaceholderText("What needs to be done?"), "  Book the flights   "),
    typed: "Book the flights",
    created: { tdvsp_name: "Book the flights", tdvsp_date: "2027-03-15", tdvsp_tasktype: 468510000 },
    createdMessage: "Task created",
    createFailedMessage: "Failed to save task",
    parkedAs: "actionitem",
  },
  {
    page: "Ideas",
    Page: Ideas,
    route: "/ideas",
    type: "idea",
    Kind: "Idea",
    plural: "ideas",
    getList: vi.mocked(service.getIdeas),
    rows: ideas,
    firstId: "idea-1",
    firstName: "Renewal reminder agent",
    secondName: "Intake form in Power Pages",
    searchFor: "RENEWAL R",
    searchBox: "Search ideas...",
    viewKey: "og-ideas-view-mode",
    newButton: "New Idea",
    emptyTitle: "No ideas yet",
    noMatchTitle: "No ideas match",
    deactivateFailedMessage: "Failed to deactivate idea",
    deactivate: vi.mocked(service.deactivateIdea),
    activate: vi.mocked(service.activateIdea),
    create: vi.mocked(service.createIdea),
    notEnough: () => typeInto(inNewForm().getByPlaceholderText("Brief title for this idea"), "   "),
    fillNew: () => typeInto(inNewForm().getByPlaceholderText("Brief title for this idea"), "Voice notes to tasks"),
    padNames: () => typeInto(inNewForm().getByPlaceholderText("Brief title for this idea"), "  Voice notes to tasks   "),
    typed: "Voice notes to tasks",
    created: { tdvsp_name: "Voice notes to tasks" },
    createdMessage: "Idea created",
    createFailedMessage: "Failed to save idea",
    parkedAs: "idea",
  },
  {
    page: "Meetings",
    Page: MeetingSummaries,
    route: "/summaries",
    type: "meeting",
    Kind: "Meeting",
    plural: "meetings",
    getList: vi.mocked(service.getMeetingSummaries),
    rows: meetings,
    firstId: "meeting-1",
    firstName: "Quarterly review",
    secondName: "Kickoff call",
    searchFor: "QUARTERLY",
    searchBox: "Search meetings...",
    viewKey: "og-summaries-view-mode",
    newButton: "New Meeting",
    emptyTitle: "No meetings yet",
    noMatchTitle: "No meetings match",
    deactivateFailedMessage: "Failed to deactivate meeting summary",
    deactivate: vi.mocked(service.deactivateMeetingSummary),
    activate: vi.mocked(service.activateMeetingSummary),
    create: vi.mocked(service.createMeetingSummary),
    notEnough: () => typeInto(inNewForm().getByPlaceholderText("Meeting title or name"), "   "),
    fillNew: () => typeInto(inNewForm().getByPlaceholderText("Meeting title or name"), "Design session"),
    padNames: () => typeInto(inNewForm().getByPlaceholderText("Meeting title or name"), "  Design session   "),
    typed: "Design session",
    created: { tdvsp_name: "Design session" },
    createdMessage: "Meeting summary created",
    createFailedMessage: "Failed to save meeting summary",
    parkedAs: "summary",
  },
  {
    page: "Accounts",
    Page: Accounts,
    route: "/accounts",
    type: "account",
    Kind: "Account",
    plural: "accounts",
    getList: vi.mocked(service.getAccounts),
    rows: accounts,
    firstId: "account-1",
    firstName: "Northwind Traders",
    secondName: "Adventure Works",
    searchFor: "NORTHWIND",
    searchBox: "Search accounts...",
    viewKey: "og-accounts-view-mode",
    newButton: "New Account",
    emptyTitle: "No accounts yet",
    noMatchTitle: "No accounts match",
    deactivateFailedMessage: "Failed to deactivate account",
    deactivate: vi.mocked(service.deactivateAccount),
    activate: vi.mocked(service.activateAccount),
    create: vi.mocked(service.createAccount),
    // The only field is the name, and spaces are not a name
    notEnough: () => typeInto(inNewForm().getByLabelText(/^Account Name/), "   "),
    fillNew: () => typeInto(inNewForm().getByLabelText(/^Account Name/), "Tailspin Toys"),
    padNames: () => typeInto(inNewForm().getByLabelText(/^Account Name/), "  Tailspin Toys   "),
    typed: "Tailspin Toys",
    created: { name: "Tailspin Toys" },
    createdMessage: "Account created",
    createFailedMessage: "Failed to create account",
    parkedAs: "account",
  },
  {
    page: "Contacts",
    Page: Contacts,
    route: "/contacts",
    type: "contact",
    Kind: "Contact",
    plural: "contacts",
    getList: vi.mocked(service.getCustomers),
    rows: contacts,
    firstId: "contact-1",
    firstName: "Ana Silva",
    secondName: "Ben Okafor",
    searchFor: "SILVA",
    searchBox: "Search contacts...",
    viewKey: "og-contacts-view-mode",
    newButton: "New Contact",
    emptyTitle: "No contacts yet",
    noMatchTitle: "No contacts match",
    deactivateFailedMessage: "Failed to deactivate contact",
    deactivate: vi.mocked(service.deactivateContact),
    activate: vi.mocked(service.activateContact),
    create: vi.mocked(service.createCustomer),
    // A contact needs a last name as well as a first name
    notEnough: () => typeInto(inNewForm().getByLabelText(/^First Name/), "Dee"),
    fillNew: () => {
      typeInto(inNewForm().getByLabelText(/^First Name/), "Dee");
      typeInto(inNewForm().getByLabelText(/^Last Name/), "Park");
    },
    padNames: () => {
      typeInto(inNewForm().getByLabelText(/^First Name/), "  Dee ");
      typeInto(inNewForm().getByLabelText(/^Last Name/), " Park   ");
    },
    typed: "Park",
    created: { firstname: "Dee", lastname: "Park", emailaddress1: "", telephone1: "", jobtitle: "" },
    createdMessage: "Contact created",
    createFailedMessage: "Failed to save contact",
    parkedAs: "contact",
  },
  {
    page: "Projects",
    Page: Projects,
    route: "/projects",
    type: "project",
    Kind: "Project",
    plural: "projects",
    getList: vi.mocked(service.getProjects),
    rows: projects,
    firstId: "project-1",
    firstName: "Portal rollout",
    secondName: "Data cleanup",
    searchFor: "PORTAL R",
    searchBox: "Search projects...",
    viewKey: "og-projects-view-mode",
    newButton: "New Project",
    emptyTitle: "No projects yet",
    noMatchTitle: "No projects match",
    deactivateFailedMessage: "Failed to deactivate project",
    deactivate: vi.mocked(service.deactivateProject),
    activate: vi.mocked(service.activateProject),
    create: vi.mocked(service.createProject),
    notEnough: () => typeInto(inNewForm().getByPlaceholderText("Project name"), "   "),
    fillNew: () => typeInto(inNewForm().getByPlaceholderText("Project name"), "Field service pilot"),
    padNames: () => typeInto(inNewForm().getByPlaceholderText("Project name"), "  Field service pilot   "),
    typed: "Field service pilot",
    created: { tdvsp_name: "Field service pilot" },
    createdMessage: "Project created",
    createFailedMessage: "Failed to save project",
    parkedAs: "project",
  },
  {
    page: "Impacts",
    Page: Impacts,
    route: "/impacts",
    type: "impact",
    Kind: "Impact",
    plural: "impacts",
    getList: vi.mocked(service.getImpacts),
    rows: impacts,
    firstId: "impact-1",
    firstName: "Cut intake time in half",
    secondName: "Retired two spreadsheets",
    searchFor: "CUT IN",
    searchBox: "Search impacts...",
    viewKey: "og-impacts-view-mode",
    newButton: "New Impact",
    emptyTitle: "No impacts yet",
    noMatchTitle: "No impacts match",
    deactivateFailedMessage: "Failed to deactivate impact",
    deactivate: vi.mocked(service.deactivateImpact),
    activate: vi.mocked(service.activateImpact),
    create: vi.mocked(service.createImpact),
    notEnough: () => typeInto(inNewForm().getByPlaceholderText("Brief title for this impact"), "   "),
    fillNew: () => {
      typeInto(inNewForm().getByPlaceholderText("Brief title for this impact"), "Faster month end");
      typeInto(dateBox(), "2027-03-15");
    },
    padNames: () => typeInto(inNewForm().getByPlaceholderText("Brief title for this impact"), "  Faster month end   "),
    typed: "Faster month end",
    created: { tdvsp_name: "Faster month end", tdvsp_description: "", tdvsp_date: "2027-03-15" },
    createdMessage: "Impact created",
    createFailedMessage: "Failed to save impact",
    parkedAs: "impact",
  },
];

// Shows which records are open in the side panel, and the address the app is at
const OpenRecords: React.FC = () => {
  const { stack } = useRecordPanel();
  const location = useLocation();
  return (
    <>
      <div data-testid="panel">{stack.map((ref) => `${ref.type}:${ref.id}`).join(" ")}</div>
      <div data-testid="address">{`${location.pathname}${location.search}`}</div>
    </>
  );
};

function renderPage({ Page, route }: PageCase, query = "") {
  return renderInApp(
    <>
      <Page />
      <OpenRecords />
    </>,
    `${route}${query}`
  );
}

const everyGetter = [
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
  mockScreen(false);
  for (const c of cases) {
    c.deactivate.mockReset().mockResolvedValue(undefined);
    c.activate.mockReset().mockResolvedValue(undefined);
    c.create.mockReset().mockResolvedValue({});
  }
  everyGetter.forEach((get) => vi.mocked(get).mockReset().mockResolvedValue([]));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each(cases)("$page page", (c) => {
  const nameButton = (name: string) => screen.findByRole("button", { name });

  /** Press the Deactivate button on the first record's row, in the list view */
  async function askToDeactivate() {
    localStorage.setItem(c.viewKey, "list");
    renderPage(c);
    const row = (await nameButton(c.firstName)).closest('[role="row"]') as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Deactivate" }));
    return within(await screen.findByRole("dialog"));
  }

  it("lists the records", async () => {
    c.getList.mockResolvedValue(c.rows);
    renderPage(c);

    expect(await nameButton(c.firstName)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: c.secondName })).toBeInTheDocument();
    expect(c.getList).toHaveBeenCalledWith(0);
  });

  it("says there are none yet when there are none", async () => {
    renderPage(c);
    expect(await screen.findByText(c.emptyTitle)).toBeInTheDocument();
  });

  it("says the load failed, not that there are none, and loads when asked to try again", async () => {
    c.getList.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(c.rows);
    renderPage(c);

    expect(await screen.findByText(`The ${c.plural} couldn't be loaded`)).toBeInTheDocument();
    expect(screen.queryByText(c.emptyTitle)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await nameButton(c.firstName)).toBeInTheDocument();
    expect(screen.queryByText(`The ${c.plural} couldn't be loaded`)).not.toBeInTheDocument();
  });

  it("narrows the list to what is typed in the search box, whatever the capitals", async () => {
    c.getList.mockResolvedValue(c.rows);
    renderPage(c);
    await nameButton(c.secondName);

    typeInto(screen.getByPlaceholderText(c.searchBox), c.searchFor);
    expect(screen.getByRole("button", { name: c.firstName })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: c.secondName })).not.toBeInTheDocument();
  });

  it("says nothing matches, not that there are none, when the search finds nothing", async () => {
    c.getList.mockResolvedValue(c.rows);
    renderPage(c);
    await nameButton(c.firstName);

    typeInto(screen.getByPlaceholderText(c.searchBox), "zzzz");
    expect(screen.getByText(c.noMatchTitle)).toBeInTheDocument();
    expect(screen.queryByText(c.emptyTitle)).not.toBeInTheDocument();
  });

  it("opens the record in the side panel when its name is clicked", async () => {
    c.getList.mockResolvedValue(c.rows);
    renderPage(c);

    fireEvent.click(await nameButton(c.firstName));
    expect(screen.getByTestId("panel").textContent).toBe(`${c.type}:${c.firstId}`);
  });

  it("opens the record named in the address (?view=), and takes it out of the address", async () => {
    renderPage(c, "?view=from-a-link");
    await waitFor(() => expect(screen.getByTestId("panel").textContent).toBe(`${c.type}:from-a-link`));
    // So that reloading the page, or coming back to it, doesn't open the record again
    expect(screen.getByTestId("address").textContent).toBe(c.route);
  });

  it("opens the New form when the address asks for it (?new=true)", async () => {
    renderPage(c, "?new=true");
    expect(await screen.findByRole("dialog", { name: c.newButton })).toBeInTheDocument();
    expect(screen.getByTestId("address").textContent).toBe(c.route);
  });

  it("keeps Save off until the form has what it needs", async () => {
    renderPage(c);
    fireEvent.click(await screen.findByRole("button", { name: c.newButton }));

    expect(inNewForm().getByRole("button", { name: "Save" })).toBeDisabled();
    c.notEnough();
    expect(inNewForm().getByRole("button", { name: "Save" })).toBeDisabled();
    c.fillNew();
    expect(inNewForm().getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("creates the record, says so, closes the form and loads the list again", async () => {
    renderPage(c);
    fireEvent.click(await screen.findByRole("button", { name: c.newButton }));
    c.fillNew();
    const loadsBefore = c.getList.mock.calls.length;
    fireEvent.click(inNewForm().getByRole("button", { name: "Save" }));

    await waitFor(() => expect(c.create).toHaveBeenCalledTimes(1));
    expect(c.create).toHaveBeenCalledWith(c.created);
    expect(await screen.findByText(c.createdMessage)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument());
    await waitFor(() => expect(c.getList.mock.calls.length).toBeGreaterThan(loadsBefore));
  });

  it("leaves out spaces typed before or after a name", async () => {
    renderPage(c);
    fireEvent.click(await screen.findByRole("button", { name: c.newButton }));
    c.fillNew();
    c.padNames();
    fireEvent.click(inNewForm().getByRole("button", { name: "Save" }));

    await waitFor(() => expect(c.create).toHaveBeenCalledTimes(1));
    expect(c.create).toHaveBeenCalledWith(c.created);
  });

  it("says so when the record can't be created, and keeps the form open with what was typed", async () => {
    c.create.mockRejectedValue(new Error("offline"));
    renderPage(c);
    fireEvent.click(await screen.findByRole("button", { name: c.newButton }));
    c.fillNew();
    fireEvent.click(inNewForm().getByRole("button", { name: "Save" }));

    expect(await screen.findByText(c.createFailedMessage)).toBeInTheDocument();
    expect(screen.getByDisplayValue(c.typed)).toBeInTheDocument();
    expect(screen.queryByText(c.createdMessage)).not.toBeInTheDocument();
  });

  it("asks before deactivating, naming the record, and does nothing on Cancel", async () => {
    c.getList.mockResolvedValue(c.rows);
    const dialog = await askToDeactivate();

    expect(dialog.getByText(c.firstName)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument());
    expect(c.deactivate).not.toHaveBeenCalled();
  });

  it("deactivates the record, says so, and loads the list again", async () => {
    c.getList.mockResolvedValueOnce(c.rows).mockResolvedValue(c.rows.slice(1));
    const dialog = await askToDeactivate();
    fireEvent.click(dialog.getByRole("button", { name: "Deactivate" }));

    await waitFor(() => expect(c.deactivate).toHaveBeenCalledWith(c.firstId));
    expect(await screen.findByText(`${c.Kind} deactivated`)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: c.firstName })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: c.secondName })).toBeInTheDocument();
  });

  it("brings the record back when Undo is clicked in the message", async () => {
    c.getList.mockResolvedValue(c.rows);
    const dialog = await askToDeactivate();
    fireEvent.click(dialog.getByRole("button", { name: "Deactivate" }));

    fireEvent.click(await screen.findByText("Undo"));
    await waitFor(() => expect(c.activate).toHaveBeenCalledWith(c.firstId));
    expect(await screen.findByText(`${c.Kind} restored`)).toBeInTheDocument();
  });

  it("takes a deactivated record off the board's parking lot, and leaves the others there", async () => {
    localStorage.setItem(
      "og-central-parking-lot",
      JSON.stringify([
        { id: c.firstId, name: c.firstName, entityType: c.parkedAs, route: c.route },
        { id: "something-else", name: "Something else", entityType: "idea", route: "/ideas" },
      ])
    );
    c.getList.mockResolvedValue(c.rows);
    const dialog = await askToDeactivate();
    fireEvent.click(dialog.getByRole("button", { name: "Deactivate" }));

    await screen.findByText(`${c.Kind} deactivated`);
    expect(JSON.parse(localStorage.getItem("og-central-parking-lot") ?? "null")).toStrictEqual([
      { id: "something-else", name: "Something else", entityType: "idea", route: "/ideas" },
    ]);
  });

  it("says so when the record can't be deactivated, and keeps it listed", async () => {
    c.getList.mockResolvedValue(c.rows);
    c.deactivate.mockRejectedValue(new Error("offline"));
    const dialog = await askToDeactivate();
    fireEvent.click(dialog.getByRole("button", { name: "Deactivate" }));

    expect(await screen.findByText(c.deactivateFailedMessage)).toBeInTheDocument();
    expect(screen.queryByText(`${c.Kind} deactivated`)).not.toBeInTheDocument();
    expect(await nameButton(c.firstName)).toBeInTheDocument();
  });
});

describe("the New Contact form", () => {
  it.each([
    ["email", "Email", "  dee@tailspin.example ", { emailaddress1: "dee@tailspin.example" }],
    ["phone", "Phone", " 555-0142  ", { telephone1: "555-0142" }],
    ["job title", "Job Title", "  Operations lead ", { jobtitle: "Operations lead" }],
  ])("leaves out spaces typed before or after the %s", async (_what, label, typed, sent) => {
    const create = vi.mocked(service.createCustomer);
    renderInApp(<Contacts />, "/contacts");
    fireEvent.click(await screen.findByRole("button", { name: "New Contact" }));
    typeInto(inNewForm().getByLabelText(/^First Name/), "Dee");
    typeInto(inNewForm().getByLabelText(/^Last Name/), "Park");
    typeInto(inNewForm().getByLabelText(label), typed);
    fireEvent.click(inNewForm().getByRole("button", { name: "Save" }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith({
      firstname: "Dee",
      lastname: "Park",
      emailaddress1: "",
      telephone1: "",
      jobtitle: "",
      ...sent,
    });
  });
});
