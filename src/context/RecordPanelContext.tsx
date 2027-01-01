import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type RecordType = "task" | "idea" | "project" | "meeting" | "impact" | "account" | "contact";

/** Things a page may want to reload for: a kind of record, or the parking lot. */
export type DataTopic = RecordType | "parking";

export interface RecordRef {
  type: RecordType;
  id: string;
}

type Listener = (topic: DataTopic) => void;
const listeners = new Set<Listener>();

/** Be told about every change, whatever the kind. Returns the function that stops it. */
export function subscribeToDataChanges(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tell every open page and panel that records of this kind changed. */
export function notifyDataChanged(topic: DataTopic): void {
  listeners.forEach((listener) => listener(topic));
}

/** Run onChange whenever one of these kinds of record changes somewhere else in the app. */
export function useDataChanged(topics: DataTopic[], onChange: () => void): void {
  const latest = useRef(onChange);
  latest.current = onChange;
  const key = topics.join(",");
  useEffect(() => {
    const wanted = key.split(",");
    const listener: Listener = (topic) => {
      if (wanted.includes(topic)) latest.current();
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [key]);
}

interface RecordPanelValue {
  /** Open records, oldest first. The last one is on screen. */
  stack: RecordRef[];
  /** Open a record in the side panel. From inside a panel, Back returns to the one before. */
  openRecord: (ref: RecordRef) => void;
  closeRecord: () => void;
  back: () => void;
}

const RecordPanelContext = createContext<RecordPanelValue>({
  stack: [],
  openRecord: () => {},
  closeRecord: () => {},
  back: () => {},
});

export const useRecordPanel = () => useContext(RecordPanelContext);

export const RecordPanelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [stack, setStack] = useState<RecordRef[]>([]);

  const openRecord = useCallback((ref: RecordRef) => {
    setStack((current) => {
      const top = current[current.length - 1];
      if (top && top.type === ref.type && top.id === ref.id) return current;
      return [...current, ref];
    });
  }, []);
  const closeRecord = useCallback(() => setStack([]), []);
  const back = useCallback(() => setStack((current) => current.slice(0, -1)), []);

  const value = useMemo(() => ({ stack, openRecord, closeRecord, back }), [stack, openRecord, closeRecord, back]);
  return <RecordPanelContext.Provider value={value}>{children}</RecordPanelContext.Provider>;
};
