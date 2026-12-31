import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Link, Spinner, Tab, TabList, Tooltip, makeStyles, tokens } from "@fluentui/react-components";
import { Add20Regular, CheckmarkCircle20Regular } from "@fluentui/react-icons";
import { ActionItem, TaskPriority, TaskStatus } from "../types";
import { getActionItems, updateActionItem } from "../services/dataverseService";
import { PriorityChoice, StatusChoice } from "../components/Pill";
import { Segmented } from "../components/Segmented";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { formatDate, parseDate } from "../utils/formatDate";
import {
  COMPLETE_STATUS,
  TOP_PRIORITY,
  TaskTypeFilter,
  WAITING_STATUSES,
  matchesTypeFilter,
  priorityRank,
  taskTypeFilters,
} from "../utils/taskMeta";
import { Insights } from "./Insights";

// Home. "Today" answers what needs attention now; "Insights" holds the charts.

const FILTER_KEY = "og-home-type-filter";
const DAYS_AHEAD = 7;

const typeOptions = [
  { value: "all" as TaskTypeFilter, label: "All" },
  ...taskTypeFilters.filter((f) => f.value !== "all").map((f) => ({ value: f.value, label: f.label })),
];

const useStyles = makeStyles({
  page: {
    display: "flex",
    flexDirection: "column",
    rowGap: "20px",
    maxWidth: "1120px",
  },
  intro: {
    display: "flex",
    flexDirection: "column",
    rowGap: "4px",
  },
  date: {
    fontSize: "14px",
    color: tokens.colorNeutralForeground3,
  },
  headline: {
    marginTop: "0",
    marginBottom: "0",
    fontSize: "30px",
    fontWeight: 700,
    lineHeight: "1.2",
    letterSpacing: "-0.01em",
    color: tokens.colorNeutralForeground1,
  },
  controls: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: "16px",
    rowGap: "8px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  today: {
    display: "flex",
    flexDirection: "column",
    rowGap: "24px",
  },
  sectionTitle: {
    marginTop: "0",
    marginBottom: "8px",
    fontSize: "14px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  sectionCount: {
    marginLeft: "6px",
    fontWeight: 400,
    color: tokens.colorNeutralForeground3,
  },
  list: {
    listStyleType: "none",
    marginTop: "0",
    marginBottom: "0",
    paddingLeft: "0",
    borderRadius: "8px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  row: {
    display: "grid",
    gridTemplateColumns: "32px minmax(0, 1fr) minmax(0, 180px) 104px 160px 140px",
    alignItems: "center",
    columnGap: "12px",
    minHeight: "44px",
    paddingLeft: "8px",
    paddingRight: "12px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke3}`,
    ":last-child": {
      borderBottom: "none",
    },
    "@media (max-width: 900px)": {
      gridTemplateColumns: "32px minmax(0, 1fr) auto",
      rowGap: "4px",
      paddingTop: "8px",
      paddingBottom: "8px",
    },
  },
  name: {
    display: "block",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    textAlign: "left",
    fontWeight: 600,
  },
  account: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
    "@media (max-width: 900px)": {
      display: "none",
    },
  },
  when: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground2,
    whiteSpace: "nowrap",
  },
  late: {
    color: tokens.colorPaletteRedForeground1,
    fontWeight: 600,
  },
  pillCell: {
    "@media (max-width: 900px)": {
      gridColumnStart: "2",
    },
  },
  message: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    rowGap: "8px",
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "24px",
    paddingRight: "24px",
    borderRadius: "8px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
    maxWidth: "640px",
  },
  messageTitle: {
    fontSize: "16px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  messageBody: {
    fontSize: "14px",
    color: tokens.colorNeutralForeground2,
  },
  loading: {
    display: "flex",
    justifyContent: "center",
    paddingTop: "48px",
  },
});

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// "Today", "Tomorrow" and "Yesterday" read faster than a date
function describeDate(dateString: string, today: Date): string {
  const date = parseDate(dateString);
  const days = Math.round((date.getTime() - today.getTime()) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days > 1 && days < DAYS_AHEAD) return date.toLocaleDateString(undefined, { weekday: "long" });
  return formatDate(dateString);
}

function headlineFor(hasTasks: boolean, overdue: number, soon: number): string {
  if (!hasTasks) return "Nothing on your list yet.";
  if (overdue === 0 && soon === 0) return `Nothing overdue or due in the next ${DAYS_AHEAD} days.`;
  const first = overdue > 0 ? `${overdue} overdue` : "Nothing overdue";
  const second = soon > 0 ? `${soon} due in the next ${DAYS_AHEAD} days` : `nothing due in the next ${DAYS_AHEAD} days`;
  return `${first}, ${second}.`;
}

interface Section {
  key: string;
  title: string;
  tasks: ActionItem[];
}

export const Dashboard: React.FC = () => {
  const styles = useStyles();
  const navigate = useNavigate();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [items, setItems] = useState<ActionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<"today" | "insights">("today");
  const [typeFilter, setTypeFilter] = useState<TaskTypeFilter>(
    () => (localStorage.getItem(FILTER_KEY) as TaskTypeFilter) || "all"
  );

  // quiet = refresh in place, without swapping the page for a spinner
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      setItems(await getActionItems());
      setFailed(false);
    } catch (err) {
      console.error("Failed to load tasks:", err);
      if (!quiet) setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useDataChanged(["task"], () => load(true));

  const chooseType = (value: TaskTypeFilter) => {
    setTypeFilter(value);
    localStorage.setItem(FILTER_KEY, value);
  };

  // Show the change at once; put it back if the save fails
  const changeField = async (
    task: ActionItem,
    changes: { tdvsp_taskstatus?: TaskStatus; tdvsp_priority?: TaskPriority },
    done?: string
  ) => {
    const id = task.tdvsp_actionitemid;
    if (!id) return;
    setItems((current) => current.map((t) => (t.tdvsp_actionitemid === id ? { ...t, ...changes } : t)));
    try {
      await updateActionItem(id, changes);
      notifyDataChanged("task");
      if (done) notify(done);
    } catch (err) {
      console.error("Failed to update task:", err);
      setItems((current) => current.map((t) => (t.tdvsp_actionitemid === id ? task : t)));
      notify("Couldn't update the task", "The change was undone. Try again.", "error");
    }
  };

  const today = startOfToday();
  const todayTime = today.getTime();

  const { sections, overdueCount, soonCount, openCount } = useMemo(() => {
    const start = new Date(todayTime);
    const horizon = new Date(todayTime);
    horizon.setDate(horizon.getDate() + DAYS_AHEAD);
    const byDate = (a: ActionItem, b: ActionItem) => (a.tdvsp_date ?? "").localeCompare(b.tdvsp_date ?? "");
    const byPriority = (a: ActionItem, b: ActionItem) =>
      (priorityRank[a.tdvsp_priority ?? -1] ?? 9) - (priorityRank[b.tdvsp_priority ?? -1] ?? 9) || byDate(a, b);

    const open = items.filter(
      (t) => matchesTypeFilter(t.tdvsp_tasktype, typeFilter) && t.tdvsp_taskstatus !== COMPLETE_STATUS
    );
    // A task appears once, in the first section it fits
    const shown = new Set<string>();
    const take = (fits: (t: ActionItem) => boolean, sort: (a: ActionItem, b: ActionItem) => number) => {
      const picked = open.filter((t) => !shown.has(t.tdvsp_actionitemid ?? "") && fits(t)).sort(sort);
      picked.forEach((t) => shown.add(t.tdvsp_actionitemid ?? ""));
      return picked;
    };
    const dateOf = (t: ActionItem) => (t.tdvsp_date ? parseDate(t.tdvsp_date) : null);

    const overdue = take((t) => {
      const d = dateOf(t);
      return !!d && d < start;
    }, byDate);
    const soon = take((t) => {
      const d = dateOf(t);
      return !!d && d >= start && d < horizon;
    }, byPriority);
    const top = take((t) => t.tdvsp_priority === TOP_PRIORITY, byDate);
    const waiting = take((t) => t.tdvsp_taskstatus != null && WAITING_STATUSES.includes(t.tdvsp_taskstatus), byDate);

    const all: Section[] = [
      { key: "overdue", title: "Overdue", tasks: overdue },
      { key: "soon", title: `Next ${DAYS_AHEAD} days`, tasks: soon },
      { key: "top", title: "Top priority", tasks: top },
      { key: "waiting", title: "Waiting on others", tasks: waiting },
    ];
    return {
      sections: all.filter((s) => s.tasks.length > 0),
      overdueCount: overdue.length,
      soonCount: soon.length,
      openCount: open.length,
    };
  }, [items, typeFilter, todayTime]);

  const filterLabel = typeOptions.find((o) => o.value === typeFilter)?.label.toLowerCase() ?? "";
  const hasTasks = items.some((t) => matchesTypeFilter(t.tdvsp_tasktype, typeFilter));

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <span className={styles.date}>
          {today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        </span>
        <h2 className={styles.headline}>
          {loading ? "Checking your list…" : failed ? "Your tasks didn't load." : headlineFor(hasTasks, overdueCount, soonCount)}
        </h2>
      </div>

      <div className={styles.controls}>
        <TabList selectedValue={tab} onTabSelect={(_, d) => setTab(d.value as "today" | "insights")}>
          <Tab value="today">Today</Tab>
          <Tab value="insights">Insights</Tab>
        </TabList>
        {tab === "today" && <Segmented label="Task type" value={typeFilter} options={typeOptions} onChange={chooseType} />}
      </div>

      {loading ? (
        <div className={styles.loading}>
          <Spinner label="Loading tasks..." />
        </div>
      ) : failed ? (
        <div className={styles.message}>
          <span className={styles.messageTitle}>The tasks couldn't be loaded</span>
          <span className={styles.messageBody}>Check your connection, then try again.</span>
          <Button appearance="primary" onClick={() => load()}>
            Try again
          </Button>
        </div>
      ) : tab === "insights" ? (
        <Insights items={items} />
      ) : !hasTasks ? (
        <div className={styles.message}>
          <span className={styles.messageTitle}>
            {typeFilter === "all" ? "Add your first task" : `No ${filterLabel} tasks yet`}
          </span>
          <span className={styles.messageBody}>
            Press Ctrl+K anywhere and type what needs doing, or start with the form.
          </span>
          <Button appearance="primary" icon={<Add20Regular />} onClick={() => navigate("/tasks?new=true&type=work")}>
            New task
          </Button>
        </div>
      ) : sections.length === 0 ? (
        <div className={styles.message}>
          <span className={styles.messageTitle}>You're clear</span>
          <span className={styles.messageBody}>
            Nothing is overdue, due in the next {DAYS_AHEAD} days, top priority or waiting on someone.
            {openCount > 0 && ` ${openCount} other open ${openCount === 1 ? "task is" : "tasks are"} on the board.`}
          </span>
          <Button onClick={() => navigate("/board")}>Open My board</Button>
        </div>
      ) : (
        <div className={styles.today}>
          {sections.map((section) => (
            <section key={section.key} aria-labelledby={`today-${section.key}`}>
              <h3 className={styles.sectionTitle} id={`today-${section.key}`}>
                {section.title}
                <span className={styles.sectionCount}>{section.tasks.length}</span>
              </h3>
              <ul className={styles.list}>
                {section.tasks.map((task) => {
                  const isLate = section.key === "overdue";
                  return (
                    <li key={task.tdvsp_actionitemid} className={styles.row}>
                      <Tooltip content="Mark complete" relationship="label">
                        <Button
                          appearance="subtle"
                          size="small"
                          icon={<CheckmarkCircle20Regular />}
                          onClick={() => changeField(task, { tdvsp_taskstatus: COMPLETE_STATUS }, "Task completed")}
                        />
                      </Tooltip>
                      <Link
                        as="button"
                        className={styles.name}
                        title={task.tdvsp_name}
                        onClick={() => task.tdvsp_actionitemid && openRecord({ type: "task", id: task.tdvsp_actionitemid })}
                      >
                        {task.tdvsp_name}
                      </Link>
                      <span className={styles.account} title={task.tdvsp_Customer?.name ?? ""}>
                        {task.tdvsp_Customer?.name ?? ""}
                      </span>
                      <span className={isLate ? `${styles.when} ${styles.late}` : styles.when}>
                        {task.tdvsp_date ? describeDate(task.tdvsp_date, today) : "No date"}
                      </span>
                      <span className={styles.pillCell}>
                        <StatusChoice
                          value={task.tdvsp_taskstatus}
                          onChange={(v) => changeField(task, { tdvsp_taskstatus: v as TaskStatus })}
                        />
                      </span>
                      <span className={styles.pillCell}>
                        <PriorityChoice
                          value={task.tdvsp_priority}
                          onChange={(v) => changeField(task, { tdvsp_priority: v as TaskPriority })}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
