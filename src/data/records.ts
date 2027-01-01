import { DataTopic, RecordType } from "../context/RecordPanelContext";
import { Account, ActionItem, Customer, Idea, Impact, MeetingSummary, Project } from "../types";
import {
  RecordState,
  activateAccount,
  activateActionItem,
  activateContact,
  activateIdea,
  activateImpact,
  activateMeetingSummary,
  activateProject,
  deactivateAccount,
  deactivateActionItem,
  deactivateContact,
  deactivateIdea,
  deactivateImpact,
  deactivateMeetingSummary,
  deactivateProject,
  getAccount,
  getAccounts,
  getActionItem,
  getActionItems,
  getCustomer,
  getCustomers,
  getIdea,
  getIdeas,
  getImpact,
  getImpacts,
  getMeetingSummaries,
  getMeetingSummary,
  getProject,
  getProjects,
} from "../services/dataverseService";
import { ListDef } from "./listCache";

// Everything the app needs to know about each kind of record, in one place:
// what to call it, how to load it, and how to deactivate or restore it.

export interface RecordTypeMap {
  task: ActionItem;
  idea: Idea;
  project: Project;
  meeting: MeetingSummary;
  impact: Impact;
  account: Account;
  contact: Customer;
}

export interface RecordKind<T> {
  type: RecordType;
  /** Lower-case name for messages, e.g. "task" */
  what: string;
  /** Heading for a group of them, e.g. "Tasks" */
  plural: string;
  /** The list of active records, and the list of deactivated ones */
  active: ListDef<T>;
  inactive: ListDef<T>;
  idOf: (item: T) => string | undefined;
  nameOf: (item: T) => string;
  /** One record, with its statecode */
  load: (id: string) => Promise<T>;
  activate: (id: string) => Promise<void>;
  deactivate: (id: string) => Promise<void>;
}

interface KindOptions<T> {
  type: RecordType;
  plural: string;
  /** Other kinds whose names this list shows, so it reloads when they change */
  alsoShows?: DataTopic[];
  idOf: (item: T) => string | undefined;
  nameOf: (item: T) => string;
  loadList: (state: RecordState) => Promise<T[]>;
  load: (id: string) => Promise<T>;
  activate: (id: string) => Promise<void>;
  deactivate: (id: string) => Promise<void>;
}

function defineKind<T>(options: KindOptions<T>): RecordKind<T> {
  const { type, plural, alsoShows = [], idOf, nameOf, loadList, load, activate, deactivate } = options;
  const topics: DataTopic[] = [type, ...alsoShows];
  return {
    type,
    what: type,
    plural,
    active: { key: `${type}:active`, topics, load: () => loadList(0), idOf },
    inactive: { key: `${type}:inactive`, topics, load: () => loadList(1), idOf },
    idOf,
    nameOf,
    load,
    activate,
    deactivate,
  };
}

export const records: { [K in RecordType]: RecordKind<RecordTypeMap[K]> } = {
  task: defineKind<ActionItem>({
    type: "task",
    plural: "Tasks",
    alsoShows: ["account"],
    idOf: (t) => t.tdvsp_actionitemid,
    nameOf: (t) => t.tdvsp_name,
    loadList: getActionItems,
    load: getActionItem,
    activate: activateActionItem,
    deactivate: deactivateActionItem,
  }),
  idea: defineKind<Idea>({
    type: "idea",
    plural: "Ideas",
    alsoShows: ["account", "contact"],
    idOf: (i) => i.tdvsp_ideaid,
    nameOf: (i) => i.tdvsp_name,
    loadList: getIdeas,
    load: getIdea,
    activate: activateIdea,
    deactivate: deactivateIdea,
  }),
  project: defineKind<Project>({
    type: "project",
    plural: "Projects",
    alsoShows: ["account"],
    idOf: (p) => p.tdvsp_projectid,
    nameOf: (p) => p.tdvsp_name,
    loadList: getProjects,
    load: getProject,
    activate: activateProject,
    deactivate: deactivateProject,
  }),
  meeting: defineKind<MeetingSummary>({
    type: "meeting",
    plural: "Meetings",
    alsoShows: ["account"],
    idOf: (m) => m.tdvsp_meetingsummaryid,
    nameOf: (m) => m.tdvsp_name,
    loadList: getMeetingSummaries,
    load: getMeetingSummary,
    activate: activateMeetingSummary,
    deactivate: deactivateMeetingSummary,
  }),
  impact: defineKind<Impact>({
    type: "impact",
    plural: "Impacts",
    alsoShows: ["account"],
    idOf: (i) => i.tdvsp_impactid,
    nameOf: (i) => i.tdvsp_name,
    loadList: getImpacts,
    load: getImpact,
    activate: activateImpact,
    deactivate: deactivateImpact,
  }),
  account: defineKind<Account>({
    type: "account",
    plural: "Accounts",
    idOf: (a) => a.accountid,
    nameOf: (a) => a.name,
    loadList: getAccounts,
    load: getAccount,
    activate: activateAccount,
    deactivate: deactivateAccount,
  }),
  contact: defineKind<Customer>({
    type: "contact",
    plural: "Contacts",
    alsoShows: ["account"],
    idOf: (c) => c.contactid,
    nameOf: (c) => [c.firstname, c.lastname].filter(Boolean).join(" "),
    loadList: getCustomers,
    load: getCustomer,
    activate: activateContact,
    deactivate: deactivateContact,
  }),
};

/** The order kinds are listed in when several are shown together */
export const recordTypes: RecordType[] = ["task", "idea", "project", "meeting", "impact", "account", "contact"];

/** The lists of active records, by plain name */
export const lists = {
  tasks: records.task.active,
  ideas: records.idea.active,
  projects: records.project.active,
  meetings: records.meeting.active,
  impacts: records.impact.active,
  accounts: records.account.active,
  contacts: records.contact.active,
};
