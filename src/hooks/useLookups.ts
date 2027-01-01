import { Account, Customer, Project } from "../types";
import { lists } from "../data/records";
import { useList } from "./useList";

// Lists for the lookup dropdowns. They are the same shared lists the pages show,
// so they are already loaded more often than not and stay current on their own.
export const useAccounts = (): Account[] => useList(lists.accounts).items;
export const useContacts = (): Customer[] => useList(lists.contacts).items;
export const useProjects = (): Project[] => useList(lists.projects).items;
