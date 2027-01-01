import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogSurface, makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import {
  Add20Regular,
  ArrowRight20Regular,
  Briefcase20Regular,
  Building20Regular,
  CheckboxChecked20Regular,
  Flash20Regular,
  LightbulbFilament20Regular,
  PeopleTeam20Regular,
  Person20Regular,
  Search20Regular,
} from "@fluentui/react-icons";
import { createActionItem, createIdea } from "../services/dataverseService";
import { getListState, loadList } from "../data/listCache";
import { RecordKind, RecordTypeMap, records as kinds, recordTypes } from "../data/records";
import { useNotification } from "../context/NotificationContext";
import { RecordType, notifyDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { DEFAULT_STATUS, PERSONAL_TYPE, WORK_TYPE } from "../utils/taskMeta";

// One box to find a record, jump to a page, or create something. Opens with Ctrl+K (Cmd+K on a Mac).

interface SearchRecord {
  type: RecordType;
  id: string;
  name: string;
  /** Shown after the name, e.g. the account */
  detail?: string;
}

interface Command {
  key: string;
  group: "Records" | "Create" | "Go to";
  label: string;
  detail?: string;
  icon: React.ReactElement;
  run: () => void | Promise<void>;
}

const recordKinds: Record<RecordType, { label: string; icon: React.ReactElement }> = {
  task: { label: "Task", icon: <CheckboxChecked20Regular /> },
  idea: { label: "Idea", icon: <LightbulbFilament20Regular /> },
  project: { label: "Project", icon: <Briefcase20Regular /> },
  meeting: { label: "Meeting", icon: <PeopleTeam20Regular /> },
  impact: { label: "Impact", icon: <Flash20Regular /> },
  account: { label: "Account", icon: <Building20Regular /> },
  contact: { label: "Contact", icon: <Person20Regular /> },
};

const pages: { label: string; path: string }[] = [
  { label: "Home", path: "/" },
  { label: "My board", path: "/board" },
  { label: "Tasks", path: "/tasks" },
  { label: "Personal", path: "/personal" },
  { label: "Ideas", path: "/ideas" },
  { label: "Meetings", path: "/summaries" },
  { label: "Accounts", path: "/accounts" },
  { label: "Contacts", path: "/contacts" },
  { label: "Projects", path: "/projects" },
  { label: "Impacts", path: "/impacts" },
  { label: "Deactivated", path: "/deactivated" },
];

// Each one opens that page's New form
const newForms: { label: string; path: string }[] = [
  { label: "New task", path: "/tasks?new=true&type=work" },
  { label: "New personal task", path: "/personal?new=true" },
  { label: "New learning task", path: "/tasks?new=true&type=learning" },
  { label: "New idea", path: "/ideas?new=true" },
  { label: "New meeting", path: "/summaries?new=true" },
  { label: "New project", path: "/projects?new=true" },
  { label: "New account", path: "/accounts?new=true" },
  { label: "New contact", path: "/contacts?new=true" },
  { label: "New impact", path: "/impacts?new=true" },
];

const MAX_RECORDS = 8;

// What is shown after the name in the results, e.g. the account
const detailOf: { [K in RecordType]: (item: RecordTypeMap[K]) => string | undefined } = {
  task: (t) => t.tdvsp_Customer?.name,
  idea: (i) => i.tdvsp_Account?.name,
  project: (p) => p.tdvsp_Account?.name,
  meeting: (m) => m.tdvsp_Account?.name,
  impact: (i) => i.tdvsp_Customer?.name,
  account: () => undefined,
  contact: (c) => c.parentcustomerid_account?.name,
};

function toSearchRecords<K extends RecordType>(type: K, items: RecordTypeMap[K][]): SearchRecord[] {
  const kind = kinds[type] as RecordKind<RecordTypeMap[K]>;
  const found: SearchRecord[] = [];
  for (const item of items) {
    const id = kind.idOf(item);
    if (id) found.push({ type, id, name: kind.nameOf(item), detail: detailOf[type](item) });
  }
  return found;
}

const activeList = <K extends RecordType>(type: K) => (kinds[type] as RecordKind<RecordTypeMap[K]>).active;

/** Whatever the shared lists already hold, so the first results appear without waiting. */
function recordsInMemory(): SearchRecord[] {
  return recordTypes.flatMap((type) => toSearchRecords(type, getListState(activeList(type)).items));
}

/** Every list, from memory while fresh and from Dataverse otherwise. */
async function loadRecords(): Promise<SearchRecord[]> {
  const perKind = await Promise.all(
    recordTypes.map(async (type) => {
      try {
        return toSearchRecords(type, await loadList(activeList(type)));
      } catch (err) {
        // One list failing shouldn't empty the whole search
        console.error(`Search couldn't load ${kinds[type].plural.toLowerCase()}:`, err);
        return toSearchRecords(type, getListState(activeList(type)).items);
      }
    })
  );
  return perKind.flat();
}

const useStyles = makeStyles({
  surface: {
    width: "min(640px, calc(100vw - 32px))",
    maxWidth: "none",
    paddingTop: "0",
    paddingBottom: "0",
    paddingLeft: "0",
    paddingRight: "0",
    marginTop: "12vh",
    marginBottom: "auto",
    overflow: "hidden",
  },
  inputRow: {
    display: "flex",
    alignItems: "center",
    columnGap: "10px",
    paddingLeft: "16px",
    paddingRight: "16px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    color: tokens.colorNeutralForeground3,
  },
  input: {
    flexGrow: 1,
    minWidth: 0,
    height: "52px",
    border: "none",
    outline: "none",
    backgroundColor: "transparent",
    color: tokens.colorNeutralForeground1,
    fontFamily: "inherit",
    fontSize: "16px",
    "::placeholder": {
      color: tokens.colorNeutralForeground4,
    },
  },
  list: {
    maxHeight: "min(52vh, 440px)",
    overflowY: "auto",
    paddingTop: "4px",
    paddingBottom: "8px",
  },
  groupLabel: {
    paddingTop: "10px",
    paddingBottom: "4px",
    paddingLeft: "16px",
    paddingRight: "16px",
    fontSize: "12px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground3,
  },
  option: {
    display: "flex",
    alignItems: "center",
    columnGap: "10px",
    minHeight: "36px",
    marginLeft: "8px",
    marginRight: "8px",
    paddingLeft: "8px",
    paddingRight: "8px",
    borderRadius: "6px",
    fontSize: "14px",
    color: tokens.colorNeutralForeground1,
    cursor: "pointer",
  },
  optionActive: {
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
  },
  optionIcon: {
    display: "flex",
    flexShrink: 0,
    color: tokens.colorNeutralForeground3,
  },
  optionLabel: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  optionDetail: {
    marginLeft: "auto",
    paddingLeft: "12px",
    flexShrink: 0,
    maxWidth: "45%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
  },
  note: {
    paddingTop: "12px",
    paddingBottom: "4px",
    paddingLeft: "16px",
    paddingRight: "16px",
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  footer: {
    display: "flex",
    columnGap: "16px",
    paddingTop: "8px",
    paddingBottom: "8px",
    paddingLeft: "16px",
    paddingRight: "16px",
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
  },
});

interface CommandBarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CommandBar: React.FC<CommandBarProps> = ({ open, onOpenChange }) => {
  const styles = useStyles();
  const navigate = useNavigate();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [query, setQuery] = useState("");
  const [records, setRecords] = useState<SearchRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [working, setWorking] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Ctrl+K / Cmd+K from anywhere in the app
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  // Each time the bar opens: search what is in memory at once, and bring the lists up to date behind it
  useEffect(() => {
    if (!open) return;
    let current = true;
    setQuery("");
    setActive(0);
    setRecords(recordsInMemory());
    setLoading(true);
    loadRecords()
      .then((loaded) => {
        if (current) setRecords(loaded);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [open]);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  const text = query.trim();

  const commands = useMemo<Command[]>(() => {
    const q = text.toLowerCase();
    const goTo = (path: string) => () => {
      close();
      navigate(path);
    };

    const capture = (kind: "task" | "personal task" | "idea") => async () => {
      setWorking(true);
      try {
        if (kind === "idea") {
          const idea = await createIdea({ tdvsp_name: text });
          notifyDataChanged("idea");
          notify("Idea created");
          close();
          if (idea?.tdvsp_ideaid) openRecord({ type: "idea", id: idea.tdvsp_ideaid });
          return;
        }
        const task = await createActionItem({
          tdvsp_name: text,
          // Today in the user's time zone (en-CA formats as YYYY-MM-DD)
          tdvsp_date: new Date().toLocaleDateString("en-CA"),
          tdvsp_taskstatus: DEFAULT_STATUS,
          tdvsp_tasktype: kind === "task" ? WORK_TYPE : PERSONAL_TYPE,
        });
        notifyDataChanged("task");
        notify("Task created");
        close();
        if (task?.tdvsp_actionitemid) openRecord({ type: "task", id: task.tdvsp_actionitemid });
      } catch (err) {
        console.error(`Failed to create ${kind}:`, err);
        notify(`Couldn't create the ${kind}`, "Nothing was saved. Try again.", "error");
      } finally {
        setWorking(false);
      }
    };

    const found: Command[] = !q
      ? []
      : records
          .filter((r) => r.name.toLowerCase().includes(q))
          // Names that start with the text come first
          .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)))
          .slice(0, MAX_RECORDS)
          .map((r) => ({
            key: `${r.type}:${r.id}`,
            group: "Records" as const,
            label: r.name,
            detail: [recordKinds[r.type].label, r.detail].filter(Boolean).join(", "),
            icon: recordKinds[r.type].icon,
            run: () => {
              close();
              openRecord({ type: r.type, id: r.id });
            },
          }));

    const quick: Command[] = !q
      ? []
      : (["task", "personal task", "idea"] as const).map((kind) => ({
          key: `capture:${kind}`,
          group: "Create" as const,
          label: `Create ${kind} "${text}"`,
          detail: kind === "idea" ? undefined : "Dated today",
          icon: <Add20Regular />,
          run: capture(kind),
        }));

    const forms: Command[] = newForms
      .filter((f) => !q || f.label.toLowerCase().includes(q))
      .map((f) => ({
        key: `new:${f.path}`,
        group: "Create" as const,
        label: f.label,
        detail: "Opens the form",
        icon: <Add20Regular />,
        run: goTo(f.path),
      }));

    const jumps: Command[] = pages
      .filter((p) => !q || p.label.toLowerCase().includes(q))
      .map((p) => ({
        key: `go:${p.path}`,
        group: "Go to" as const,
        label: p.label,
        icon: <ArrowRight20Regular />,
        run: goTo(p.path),
      }));

    return [...found, ...quick, ...forms, ...jumps];
  }, [text, records, close, navigate, notify, openRecord]);

  // Keep the highlight on a row that exists, and in view
  useEffect(() => setActive(0), [text]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  const runCommand = (command?: Command) => {
    if (!command || working) return;
    command.run();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (commands.length ? (i + 1) % commands.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (commands.length ? (i - 1 + commands.length) % commands.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runCommand(commands[active]);
    }
  };

  const noRecordMatch = !!text && !loading && !commands.some((c) => c.group === "Records");

  return (
    <Dialog open={open} onOpenChange={(_, data) => onOpenChange(data.open)}>
      <DialogSurface className={styles.surface} aria-label="Search or create">
        <div className={styles.inputRow}>
          <Search20Regular aria-hidden="true" />
          <input
            className={styles.input}
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="command-bar-list"
            aria-activedescendant={commands[active] ? `command-${active}` : undefined}
            aria-label="Search or create"
            placeholder="Find a record, jump to a page, or type a new task"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className={styles.list} id="command-bar-list" role="listbox" aria-label="Results" ref={listRef}>
          {text && loading && records.length === 0 && <div className={styles.note}>Looking through your records…</div>}
          {noRecordMatch && <div className={styles.note}>No record is named like that. You can create it:</div>}
          {commands.map((command, index) => (
            <React.Fragment key={command.key}>
              {(index === 0 || commands[index - 1].group !== command.group) && (
                <div className={styles.groupLabel} role="presentation">
                  {command.group}
                </div>
              )}
              <div
                id={`command-${index}`}
                data-index={index}
                role="option"
                aria-selected={index === active}
                className={mergeClasses(styles.option, index === active && styles.optionActive)}
                onMouseMove={() => setActive(index)}
                onClick={() => runCommand(command)}
              >
                <span className={styles.optionIcon}>{command.icon}</span>
                <span className={styles.optionLabel}>{command.label}</span>
                {command.detail && <span className={styles.optionDetail}>{command.detail}</span>}
              </div>
            </React.Fragment>
          ))}
        </div>
        <div className={styles.footer}>
          <span>Up and Down to move</span>
          <span>Enter to choose</span>
          <span>Esc to close</span>
        </div>
      </DialogSurface>
    </Dialog>
  );
};
