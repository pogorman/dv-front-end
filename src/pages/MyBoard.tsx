import React, { useMemo, useRef, useState } from "react";
import {
  Button,
  Input,
  Link,
  Menu,
  MenuDivider,
  MenuGroup,
  MenuGroupHeader,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Spinner,
  Switch,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  Add16Regular,
  ChevronDown20Regular,
  ChevronUp20Regular,
  Dismiss16Regular,
  MoreHorizontal20Regular,
} from "@fluentui/react-icons";
import { ActionItem, TaskPriority, TaskStatus } from "../types";
import { createActionItem, deactivateActionItem, updateActionItem } from "../services/dataverseService";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { PriorityChoice, PriorityPill } from "../components/Pill";
import { Segmented } from "../components/Segmented";
import { useNotification } from "../context/NotificationContext";
import { RecordType, notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { lists, records } from "../data/records";
import { useList } from "../hooks/useList";
import { useRecordState } from "../hooks/useRecordState";
import { formatDate, isOverdue } from "../utils/formatDate";
import {
  MAX_PARKED_ITEMS,
  ParkedEntityType,
  ParkedItemRef,
  getParkedItems,
  parkItem,
  reorderParkedItems,
  unparkItem,
} from "../utils/parkingLot";
import {
  DEFAULT_STATUS,
  TaskTypeFilter,
  WORK_TYPE,
  matchesTypeFilter,
  priorityRank,
  statusColors,
  statusShortLabels,
  taskStatusOrder,
  taskTypeFilters,
} from "../utils/taskMeta";

// My Board: tasks in a column per status. Drag a card to another column to change its status.
// The parking lot above holds up to five records of any kind to come back to.

const FILTER_KEY = "og-board-type-filter";
const PARKING_COLLAPSED_KEY = "og-board-parking-collapsed";

const typeOptions = taskTypeFilters.map((f) => ({ value: f.value, label: f.label }));

const parkedKinds: Record<ParkedEntityType, { label: string; type: RecordType }> = {
  actionitem: { label: "Task", type: "task" },
  idea: { label: "Idea", type: "idea" },
  account: { label: "Account", type: "account" },
  contact: { label: "Contact", type: "contact" },
  project: { label: "Project", type: "project" },
  impact: { label: "Impact", type: "impact" },
  summary: { label: "Meeting", type: "meeting" },
};

type Drag = { kind: "task"; id: string } | { kind: "parked"; index: number } | null;

const useStyles = makeStyles({
  page: {
    display: "flex",
    flexDirection: "column",
    rowGap: "12px",
    // Fills the page area so each column scrolls on its own. The shell keeps 84px free at the
    // bottom for the chat button; the board takes most of that back and pads its columns instead.
    height: "calc(100% + 68px)",
    marginBottom: "-68px",
    minHeight: "420px",
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: "16px",
    rowGap: "8px",
    flexShrink: 0,
  },
  count: {
    marginLeft: "auto",
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  parking: {
    flexShrink: 0,
    borderRadius: "8px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  dropTarget: {
    outline: `2px solid ${tokens.colorBrandStroke1}`,
    outlineOffset: "-2px",
  },
  parkingHeader: {
    display: "flex",
    alignItems: "center",
    columnGap: "8px",
    width: "100%",
    paddingTop: "8px",
    paddingBottom: "8px",
    paddingLeft: "12px",
    paddingRight: "8px",
    border: "none",
    borderRadius: "8px",
    backgroundColor: "transparent",
    color: tokens.colorNeutralForeground1,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 600,
    textAlign: "left",
    cursor: "pointer",
    ":focus-visible": {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: "-2px",
    },
  },
  parkingCount: {
    fontWeight: 400,
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
    marginRight: "auto",
  },
  parkingBody: {
    display: "flex",
    columnGap: "8px",
    overflowX: "auto",
    paddingTop: "0",
    paddingBottom: "12px",
    paddingLeft: "12px",
    paddingRight: "12px",
  },
  parkingEmpty: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  parkedTile: {
    display: "flex",
    alignItems: "flex-start",
    columnGap: "4px",
    width: "208px",
    flexShrink: 0,
    paddingTop: "8px",
    paddingBottom: "8px",
    paddingLeft: "10px",
    paddingRight: "4px",
    borderRadius: "6px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground2,
    cursor: "grab",
  },
  parkedText: {
    display: "flex",
    flexDirection: "column",
    rowGap: "2px",
    flexGrow: 1,
    minWidth: 0,
  },
  parkedKind: {
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
  },
  columns: {
    display: "grid",
    gridTemplateColumns: `repeat(${taskStatusOrder.length}, minmax(168px, 1fr))`,
    columnGap: "12px",
    flexGrow: 1,
    minHeight: 0,
    overflowX: "auto",
  },
  column: {
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    borderRadius: "8px",
    backgroundColor: tokens.colorNeutralBackground3,
  },
  columnHeader: {
    display: "flex",
    alignItems: "center",
    columnGap: "8px",
    paddingTop: "10px",
    paddingBottom: "6px",
    paddingLeft: "12px",
    paddingRight: "12px",
    flexShrink: 0,
  },
  columnTitle: {
    marginTop: "0",
    marginBottom: "0",
    fontSize: "14px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  columnCount: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  dot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  add: {
    paddingLeft: "8px",
    paddingRight: "8px",
    paddingBottom: "6px",
    flexShrink: 0,
  },
  addButton: {
    justifyContent: "flex-start",
    width: "100%",
    color: tokens.colorNeutralForeground3,
  },
  cards: {
    display: "flex",
    flexDirection: "column",
    rowGap: "8px",
    flexGrow: 1,
    minHeight: 0,
    overflowY: "auto",
    paddingTop: "2px",
    paddingLeft: "8px",
    paddingRight: "8px",
    // Room for the last card to scroll clear of the chat button
    paddingBottom: "64px",
  },
  emptyColumn: {
    paddingTop: "8px",
    paddingLeft: "4px",
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  card: {
    display: "flex",
    flexDirection: "column",
    rowGap: "6px",
    paddingTop: "10px",
    paddingBottom: "8px",
    paddingLeft: "12px",
    paddingRight: "8px",
    borderRadius: "6px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
    ":hover": {
      border: `1px solid ${tokens.colorNeutralStroke1Hover}`,
    },
  },
  draggable: {
    cursor: "grab",
  },
  dragging: {
    opacity: 0.45,
  },
  cardName: {
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    textAlign: "left",
    fontSize: "14px",
    fontWeight: 600,
    lineHeight: "1.3",
    wordBreak: "break-word",
    color: tokens.colorNeutralForeground1,
    cursor: "pointer",
  },
  cardMeta: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: "8px",
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
  },
  late: {
    color: tokens.colorPaletteRedForeground1,
    fontWeight: 600,
  },
  cardFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: "24px",
  },
  centered: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    rowGap: "12px",
    paddingTop: "48px",
    color: tokens.colorNeutralForeground2,
  },
  note: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
});

export const MyBoard: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { restore, announceDeactivated } = useRecordState();
  const { openRecord } = useRecordPanel();
  const [typeFilter, setTypeFilter] = useState<TaskTypeFilter>(
    () => (localStorage.getItem(FILTER_KEY) as TaskTypeFilter) || "work"
  );
  const [showInactive, setShowInactive] = useState(false);
  // The shared task list (active or deactivated): shown at once if already loaded, then refreshed
  const { items, setItems, loading, failed: loadFailed, reload: load } = useList(
    showInactive ? records.task.inactive : lists.tasks
  );
  // Tasks from an earlier load stay on screen if a refresh fails
  const failed = loadFailed && items.length === 0;
  const [parked, setParked] = useState<ParkedItemRef[]>(() => getParkedItems());
  const [isParkingCollapsed, setIsParkingCollapsed] = useState(
    () => localStorage.getItem(PARKING_COLLAPSED_KEY) === "true"
  );
  const [drag, setDrag] = useState<Drag>(null);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);
  const [isOverParking, setIsOverParking] = useState(false);
  const [addingTo, setAddingTo] = useState<TaskStatus | null>(null);
  const isAdding = useRef(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);

  useDataChanged(["parking"], () => setParked(getParkedItems()));

  const chooseType = (value: TaskTypeFilter) => {
    setTypeFilter(value);
    localStorage.setItem(FILTER_KEY, value);
  };

  const setParkingCollapsed = (collapsed: boolean) => {
    setIsParkingCollapsed(collapsed);
    localStorage.setItem(PARKING_COLLAPSED_KEY, String(collapsed));
  };

  const visible = useMemo(() => items.filter((t) => matchesTypeFilter(t.tdvsp_tasktype, typeFilter)), [items, typeFilter]);

  const columns = useMemo(
    () =>
      taskStatusOrder.map((status) => ({
        status,
        // A task with no status yet sits in the first column
        tasks: visible
          .filter((t) => (t.tdvsp_taskstatus ?? DEFAULT_STATUS) === status)
          .sort(
            (a, b) =>
              (priorityRank[a.tdvsp_priority ?? -1] ?? 9) - (priorityRank[b.tdvsp_priority ?? -1] ?? 9) ||
              (a.tdvsp_date ?? "").localeCompare(b.tdvsp_date ?? "")
          ),
      })),
    [visible]
  );

  // Show the change at once; put it back if the save fails
  const changeField = async (task: ActionItem, changes: { tdvsp_taskstatus?: TaskStatus; tdvsp_priority?: TaskPriority }) => {
    const id = task.tdvsp_actionitemid;
    if (!id) return;
    setItems((current) => current.map((t) => (t.tdvsp_actionitemid === id ? { ...t, ...changes } : t)));
    try {
      await updateActionItem(id, changes);
      notifyDataChanged("task");
    } catch (err) {
      console.error("Failed to update task:", err);
      setItems((current) => current.map((t) => (t.tdvsp_actionitemid === id ? task : t)));
      notify("Couldn't update the task", "The change was undone. Try again.", "error");
    }
  };

  const moveTo = (task: ActionItem, status: TaskStatus) => {
    if ((task.tdvsp_taskstatus ?? DEFAULT_STATUS) === status && task.tdvsp_taskstatus != null) return;
    changeField(task, { tdvsp_taskstatus: status });
  };

  const addTask = async (status: TaskStatus) => {
    const name = newName.trim();
    // The ref stops a second create if Enter and leaving the box land in the same moment
    if (!name || isAdding.current) return;
    isAdding.current = true;
    setSaving(true);
    try {
      const created = await createActionItem({
        tdvsp_name: name,
        // Today in the user's time zone (en-CA formats as YYYY-MM-DD)
        tdvsp_date: new Date().toLocaleDateString("en-CA"),
        tdvsp_taskstatus: status,
        tdvsp_tasktype: taskTypeFilters.find((f) => f.value === typeFilter)?.type ?? WORK_TYPE,
      });
      if (created) setItems((current) => [...current, created]);
      setNewName("");
      notifyDataChanged("task");
    } catch (err) {
      console.error("Failed to add task:", err);
      notify("Couldn't add the task", "Nothing was saved. Try again.", "error");
    } finally {
      isAdding.current = false;
      setSaving(false);
    }
  };

  const stopAdding = () => {
    setAddingTo(null);
    setNewName("");
  };

  const refreshParked = () => {
    setParked(getParkedItems());
    notifyDataChanged("parking");
  };

  const park = (task: ActionItem) => {
    const id = task.tdvsp_actionitemid;
    if (!id) return;
    if (parked.some((p) => p.id === id)) return;
    if (parked.length >= MAX_PARKED_ITEMS) {
      notify("The parking lot is full", `It holds ${MAX_PARKED_ITEMS} items. Remove one first.`, "warning");
      return;
    }
    parkItem({ id, name: task.tdvsp_name, entityType: "actionitem", route: "/tasks" });
    refreshParked();
  };

  const unpark = (id: string) => {
    unparkItem(id);
    refreshParked();
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateActionItem(id);
      unparkItem(id);
      refreshParked();
      setItems((current) => current.filter((t) => t.tdvsp_actionitemid !== id));
      notifyDataChanged("task");
      announceDeactivated("task", id);
    } catch (err) {
      console.error("Failed to deactivate task:", err);
      notify("Failed to deactivate task", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const endDrag = () => {
    setDrag(null);
    setOverColumn(null);
    setIsOverParking(false);
  };

  const dropOnColumn = (status: TaskStatus) => {
    if (drag?.kind === "task") {
      const task = items.find((t) => t.tdvsp_actionitemid === drag.id);
      if (task) moveTo(task, status);
    }
    endDrag();
  };

  const dropOnParking = (targetIndex?: number) => {
    if (drag?.kind === "task") {
      const task = items.find((t) => t.tdvsp_actionitemid === drag.id);
      if (task) park(task);
    } else if (drag?.kind === "parked" && targetIndex !== undefined && targetIndex !== drag.index) {
      reorderParkedItems(drag.index, targetIndex);
      refreshParked();
    }
    endDrag();
  };

  // Tasks renamed since they were parked show their current name
  const parkedName = (p: ParkedItemRef) =>
    (p.entityType === "actionitem" && items.find((t) => t.tdvsp_actionitemid === p.id)?.tdvsp_name) || p.name;

  const canEdit = !showInactive;

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <Segmented label="Task type" value={typeFilter} options={typeOptions} onChange={chooseType} />
        <Switch
          label="Show deactivated"
          checked={showInactive}
          onChange={(_, d) => {
            stopAdding();
            setShowInactive(d.checked);
          }}
        />
        {!loading && !failed && (
          <span className={styles.count}>
            {visible.length} {showInactive ? "deactivated " : ""}
            {visible.length === 1 ? "task" : "tasks"}
          </span>
        )}
      </div>

      <section
        className={mergeClasses(styles.parking, isOverParking && styles.dropTarget)}
        aria-label="Parking lot"
        onDragOver={(e) => {
          if (!drag) return;
          e.preventDefault();
          setIsOverParking(true);
          // Open up so there is somewhere to drop
          if (isParkingCollapsed && drag.kind === "task") setParkingCollapsed(false);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsOverParking(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          dropOnParking();
        }}
      >
        <button
          type="button"
          className={styles.parkingHeader}
          aria-expanded={!isParkingCollapsed}
          onClick={() => setParkingCollapsed(!isParkingCollapsed)}
        >
          Parking lot
          <span className={styles.parkingCount}>
            {parked.length} of {MAX_PARKED_ITEMS}
          </span>
          {isParkingCollapsed ? <ChevronDown20Regular aria-hidden="true" /> : <ChevronUp20Regular aria-hidden="true" />}
        </button>
        {!isParkingCollapsed && (
          <div className={styles.parkingBody}>
            {parked.length === 0 ? (
              <span className={styles.parkingEmpty}>
                Nothing parked. Drag a task here, or choose Park on any record, to keep it in view.
              </span>
            ) : (
              parked.map((p, index) => (
                <div
                  key={`${p.entityType}:${p.id}`}
                  className={mergeClasses(styles.parkedTile, drag?.kind === "parked" && drag.index === index && styles.dragging)}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", p.id);
                    setDrag({ kind: "parked", index });
                  }}
                  onDragEnd={endDrag}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    dropOnParking(index);
                  }}
                >
                  <div className={styles.parkedText}>
                    {/* A span, not a button: some browsers won't start a drag from a button */}
                    <Link
                      as="span"
                      appearance="subtle"
                      className={styles.cardName}
                      onClick={() => openRecord({ type: parkedKinds[p.entityType].type, id: p.id })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") openRecord({ type: parkedKinds[p.entityType].type, id: p.id });
                      }}
                    >
                      {parkedName(p)}
                    </Link>
                    <span className={styles.parkedKind}>{parkedKinds[p.entityType].label}</span>
                  </div>
                  <Button
                    appearance="subtle"
                    size="small"
                    icon={<Dismiss16Regular />}
                    aria-label={`Remove ${parkedName(p)} from the parking lot`}
                    onClick={() => unpark(p.id)}
                  />
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {loading ? (
        <div className={styles.centered}>
          <Spinner label="Loading tasks..." />
        </div>
      ) : failed ? (
        <div className={styles.centered}>
          <span>The tasks couldn't be loaded. Check your connection, then try again.</span>
          <Button appearance="primary" onClick={() => load()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className={styles.columns}>
          {columns.map(({ status, tasks }) => (
            <section
              key={status}
              className={mergeClasses(styles.column, overColumn === status && styles.dropTarget)}
              aria-label={`${statusShortLabels[status]}, ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
              onDragOver={(e) => {
                if (drag?.kind !== "task" || !canEdit) return;
                e.preventDefault();
                setOverColumn(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                dropOnColumn(status);
              }}
            >
              <div className={styles.columnHeader}>
                <span className={styles.dot} style={{ backgroundColor: statusColors[status].text }} aria-hidden="true" />
                <h2 className={styles.columnTitle}>{statusShortLabels[status]}</h2>
                <span className={styles.columnCount}>{tasks.length}</span>
              </div>

              {canEdit && (
                <div className={styles.add}>
                  {addingTo === status ? (
                    <Input
                      autoFocus
                      style={{ width: "100%" }}
                      placeholder="Task name, then Enter"
                      aria-label={`New task in ${statusShortLabels[status]}`}
                      value={newName}
                      // Read-only, not disabled, while saving: a disabled box loses focus, and the
                      // box should stay ready for the next task
                      readOnly={saving}
                      onChange={(_, d) => setNewName(d.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") addTask(status);
                        if (e.key === "Escape") stopAdding();
                      }}
                      onBlur={() => {
                        // Leaving with a name typed keeps it; leaving empty closes the box
                        if (newName.trim()) addTask(status).then(() => setAddingTo(null));
                        else stopAdding();
                      }}
                    />
                  ) : (
                    <Button
                      appearance="subtle"
                      size="small"
                      className={styles.addButton}
                      icon={<Add16Regular />}
                      onClick={() => {
                        setNewName("");
                        setAddingTo(status);
                      }}
                    >
                      Add task
                    </Button>
                  )}
                </div>
              )}

              <div className={styles.cards}>
                {tasks.length === 0 && <span className={styles.emptyColumn}>{canEdit ? "Nothing here" : "None"}</span>}
                {tasks.map((task) => {
                  const id = task.tdvsp_actionitemid ?? "";
                  const isParked = parked.some((p) => p.id === id);
                  return (
                    <div
                      key={id}
                      className={mergeClasses(
                        styles.card,
                        canEdit && styles.draggable,
                        drag?.kind === "task" && drag.id === id && styles.dragging
                      )}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", id);
                        setDrag({ kind: "task", id });
                      }}
                      onDragEnd={endDrag}
                    >
                      {/* A span, not a button: some browsers won't start a drag from a button */}
                      <Link
                        as="span"
                        appearance="subtle"
                        className={styles.cardName}
                        title={task.tdvsp_name}
                        onClick={() => id && openRecord({ type: "task", id })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && id) openRecord({ type: "task", id });
                        }}
                      >
                        {task.tdvsp_name}
                      </Link>
                      <div className={styles.cardMeta}>
                        <span className={isOverdue(task.tdvsp_date, task.tdvsp_taskstatus) ? styles.late : undefined}>
                          {task.tdvsp_date ? formatDate(task.tdvsp_date) : "No date"}
                        </span>
                        {task.tdvsp_Customer?.name && <span>{task.tdvsp_Customer.name}</span>}
                      </div>
                      <div className={styles.cardFooter}>
                        {canEdit ? (
                          <PriorityChoice
                            value={task.tdvsp_priority}
                            onChange={(v) => changeField(task, { tdvsp_priority: v as TaskPriority })}
                          />
                        ) : task.tdvsp_priority != null ? (
                          <PriorityPill priority={task.tdvsp_priority} />
                        ) : (
                          <span />
                        )}
                        {showInactive && (
                          <Button
                            appearance="subtle"
                            size="small"
                            aria-label={`Restore ${task.tdvsp_name}`}
                            onClick={() => restore("task", id)}
                          >
                            Restore
                          </Button>
                        )}
                        {canEdit && (
                          <Menu>
                            <MenuTrigger disableButtonEnhancement>
                              <Button
                                appearance="subtle"
                                size="small"
                                icon={<MoreHorizontal20Regular />}
                                aria-label={`More actions for ${task.tdvsp_name}`}
                              />
                            </MenuTrigger>
                            <MenuPopover>
                              <MenuList>
                                <MenuGroup>
                                  <MenuGroupHeader>Move to</MenuGroupHeader>
                                  {taskStatusOrder
                                    .filter((s) => s !== status)
                                    .map((s) => (
                                      <MenuItem key={s} onClick={() => moveTo(task, s)}>
                                        {statusShortLabels[s]}
                                      </MenuItem>
                                    ))}
                                </MenuGroup>
                                <MenuDivider />
                                <MenuItem onClick={() => (isParked ? unpark(id) : park(task))}>
                                  {isParked ? "Remove from parking lot" : "Park"}
                                </MenuItem>
                                <MenuItem onClick={() => setDeactivateTarget({ id, name: task.tdvsp_name })}>
                                  Deactivate
                                </MenuItem>
                              </MenuList>
                            </MenuPopover>
                          </Menu>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {showInactive && !loading && !failed && (
        <span className={styles.note}>Deactivated tasks can't be changed here. Restore one to bring it back to the board.</span>
      )}

      <ConfirmDeactivateDialog
        target={deactivateTarget}
        saving={saving}
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
};
