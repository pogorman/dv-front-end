import React, { useEffect, useState } from "react";
import { RecordType } from "../context/RecordPanelContext";
import { readCachedItem } from "../data/listCache";
import { RecordKind, RecordTypeMap, records } from "../data/records";

// A row already loaded for a list has everything the panel shows except whether
// the record is active, and which list it came from answers that.
function fromLists<T>(kind: RecordKind<T>, id: string): T | null {
  const active = readCachedItem(kind.active, id);
  if (active) return { ...active, statecode: 0 };
  const inactive = readCachedItem(kind.inactive, id);
  if (inactive) return { ...inactive, statecode: 1 };
  return null;
}

export interface UseRecord<T> {
  record: T | null;
  setRecord: React.Dispatch<React.SetStateAction<T | null>>;
  /** True while there is nothing to show yet */
  loading: boolean;
}

/**
 * One record for the side panel. If a list already holds it, that copy is shown
 * at once and the record is then read again from Dataverse.
 */
export function useRecord<K extends RecordType>(type: K, id: string): UseRecord<RecordTypeMap[K]> {
  type T = RecordTypeMap[K];
  const kind = records[type] as RecordKind<T>;
  const [record, setRecord] = useState<T | null>(() => fromLists(kind, id));
  const [loading, setLoading] = useState(() => fromLists(kind, id) === null);

  useEffect(() => {
    let current = true;
    const known = fromLists(kind, id);
    setRecord(known);
    setLoading(known === null);
    kind
      .load(id)
      .then((loaded) => {
        if (current) setRecord(loaded);
      })
      .catch((err) => {
        console.error(`Failed to load ${kind.what}:`, err);
        // Keep showing the copy from the list if there is one
        if (current && known === null) setRecord(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [kind, id]);

  return { record, setRecord, loading };
}
