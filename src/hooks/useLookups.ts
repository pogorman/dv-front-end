import { useCallback, useEffect, useState } from "react";
import { Account, Customer, Project } from "../types";
import { getAccounts, getCustomers, getProjects } from "../services/dataverseService";
import { DataTopic, useDataChanged } from "../context/RecordPanelContext";

// Lists for the lookup dropdowns. Each one reloads when a record of that kind changes.
function useLookup<T>(load: () => Promise<T[]>, topic: DataTopic, what: string): T[] {
  const [items, setItems] = useState<T[]>([]);
  const reload = useCallback(() => {
    load()
      .then(setItems)
      .catch((err) => console.error(`Failed to load ${what}:`, err));
  }, [load, what]);
  useEffect(reload, [reload]);
  useDataChanged([topic], reload);
  return items;
}

const loadProjects = () => getProjects();

export const useAccounts = (): Account[] => useLookup(getAccounts, "account", "accounts");
export const useContacts = (): Customer[] => useLookup(getCustomers, "contact", "contacts");
export const useProjects = (): Project[] => useLookup(loadProjects, "project", "projects");
