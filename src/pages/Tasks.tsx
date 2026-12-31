import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  makeStyles,
  shorthands,
  tokens,
  Card,
  Button,
  Input,
  Label,
  Link,
  Text,
  Subtitle1,
  Caption1,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Spinner,
  Dropdown,
  Option,
  Textarea,
  Tooltip,
  DataGrid,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridBody,
  DataGridRow,
  DataGridCell,
  TableColumnDefinition,
  createTableColumn,
} from "@fluentui/react-components";
import {
  Add24Regular,
  Search24Regular,
  Archive20Regular,
  TextBulletListLtr20Regular,
  Grid20Regular,
} from "@fluentui/react-icons";
import { ActionItem, Account, TaskStatus, taskStatusLabels, TaskPriority, taskPriorityLabels, taskPriorityOrder, TaskType, taskTypeLabels } from "../types";
import { formatDate, isOverdue } from "../utils/formatDate";
import { TaskTypeFilter, matchesTypeFilter } from "../utils/taskMeta";
import {
  getActionItems,
  createActionItem,
  updateActionItem,
  deactivateActionItem,
  getAccounts,
} from "../services/dataverseService";
import { Pill, PriorityChoice, StatusChoice } from "../components/Pill";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { unparkItem } from "../utils/parkingLot";

const useStyles = makeStyles({
  container: {
    display: "flex",
    flexDirection: "column",
    ...shorthands.gap("16px"),
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    ...shorthands.gap("12px"),
  },
  searchBox: {
    minWidth: "280px",
  },
  card: {
    ...shorthands.padding("0px"),
    ...shorthands.borderRadius("8px"),
    overflow: "hidden",
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    boxShadow: "none",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    ...shorthands.gap("16px"),
  },
  formField: {
    display: "flex",
    flexDirection: "column",
    ...shorthands.gap("4px"),
  },
  formFieldFull: {
    display: "flex",
    flexDirection: "column",
    ...shorthands.gap("4px"),
    gridColumn: "1 / -1",
  },
  emptyState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    ...shorthands.padding("48px"),
    color: tokens.colorNeutralForeground3,
  },
  nameLink: {
    display: "block",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontWeight: 600,
    textAlign: "left",
  },
  overdue: {
    color: tokens.colorPaletteRedForeground1,
    fontWeight: 600,
  },
  muted: {
    color: tokens.colorNeutralForeground3,
  },
  tilePills: {
    display: "flex",
    flexWrap: "wrap" as const,
    ...shorthands.gap("4px"),
  },
  tileGrid: {
    display: "flex",
    flexWrap: "wrap" as const,
    ...shorthands.gap("10px"),
  },
  tile: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "flex-start",
    justifyContent: "space-between",
    ...shorthands.padding("12px"),
    width: "220px",
    minHeight: "120px",
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.borderRadius("8px"),
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    cursor: "pointer",
    ":hover": {
      backgroundColor: tokens.colorNeutralBackground1Hover,
    },
  },
  tileName: {
    fontWeight: 600,
    fontSize: "14px",
    lineHeight: "1.3",
    textAlign: "left",
    wordBreak: "break-word" as const,
  },
  tileMeta: {
    display: "flex",
    flexDirection: "column" as const,
    ...shorthands.gap("4px"),
    width: "100%",
    marginTop: "8px",
  },
  viewToggle: {
    display: "flex",
    ...shorthands.gap("2px"),
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.borderRadius("6px"),
    ...shorthands.padding("2px"),
  },
});

const columnSizes: Record<string, React.CSSProperties> = {
  date: { flex: "0 0 95px", minWidth: 95 },
  name: { flex: "3 1 200px", minWidth: 200 },
  taskStatus: { flex: "0 0 165px", minWidth: 165 },
  taskPriority: { flex: "0 0 140px", minWidth: 140 },
  taskType: { flex: "0 0 95px", minWidth: 95 },
  customer: { flex: "1.5 1 120px", minWidth: 120 },
  actions: { flex: "0 0 48px", minWidth: 48 },
};

interface FormData {
  tdvsp_name: string;
  tdvsp_date: string;
  tdvsp_description: string;
  tdvsp_taskstatus: string;
  tdvsp_priority: string;
  tdvsp_tasktype: string;
  customerAccountId: string;
}

const emptyForm: FormData = {
  tdvsp_name: "",
  tdvsp_date: "",
  tdvsp_description: "",
  tdvsp_taskstatus: "",
  tdvsp_priority: "",
  tdvsp_tasktype: "",
  customerAccountId: "",
};

// Task types that ?new=true&type=<type> can pre-select
const presetTaskTypes: Record<"work" | "learning", TaskType> = {
  work: 468510001,
  learning: 468510002,
};

export const Tasks: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<ActionItem[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TaskTypeFilter>("work");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-tasks-view-mode") as "list" | "tiles") || "list"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-tasks-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadItems = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getActionItems();
      setItems(data);
    } catch (err) {
      console.error("Failed to load tasks:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    try {
      const data = await getAccounts();
      setAccounts(data);
    } catch (err) {
      console.error("Failed to load accounts:", err);
    }
  }, []);

  useEffect(() => {
    loadItems();
    loadAccounts();
  }, [loadItems, loadAccounts]);

  // A task was changed in the side panel or on another page
  useDataChanged(["task"], () => loadItems(true));
  useDataChanged(["account"], loadAccounts);

  // Auto-open the new dialog if ?new=true, or the task's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      const type = searchParams.get("type");
      if (type === "work" || type === "learning") {
        setFormData({ ...emptyForm, tdvsp_tasktype: String(presetTaskTypes[type]) });
        setTypeFilter(type);
      }
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "task", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => {
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openTask = (item: ActionItem) => {
    if (item.tdvsp_actionitemid) openRecord({ type: "task", id: item.tdvsp_actionitemid });
  };

  const buildTaskPayload = () => {
    const payload: {
      tdvsp_name: string;
      tdvsp_date: string;
      tdvsp_description?: string;
      tdvsp_taskstatus?: number;
      tdvsp_priority?: number;
      tdvsp_tasktype?: number;
      "tdvsp_Customer@odata.bind"?: string;
    } = {
      tdvsp_name: formData.tdvsp_name,
      tdvsp_date: formData.tdvsp_date,
      tdvsp_description: formData.tdvsp_description || undefined,
      tdvsp_taskstatus: formData.tdvsp_taskstatus ? Number(formData.tdvsp_taskstatus) : undefined,
      tdvsp_priority: formData.tdvsp_priority ? Number(formData.tdvsp_priority) : undefined,
      tdvsp_tasktype: formData.tdvsp_tasktype ? Number(formData.tdvsp_tasktype) : undefined,
    };
    if (formData.customerAccountId) {
      payload["tdvsp_Customer@odata.bind"] = `/accounts(${formData.customerAccountId})`;
    }
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      const payload = buildTaskPayload();
      // Blank date means today, in the user's time zone (en-CA formats as YYYY-MM-DD)
      payload.tdvsp_date = payload.tdvsp_date || new Date().toLocaleDateString("en-CA");
      await createActionItem(payload);
      setDialogOpen(false);
      setFormData(emptyForm);
      loadItems();
      notifyDataChanged("task");
      notify("Task created");
    } catch (err) {
      console.error("Failed to save task:", err);
      notify("Failed to save task", undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  // Change status or priority straight from the list: show it at once, put it back if the save fails
  const changeField = async (item: ActionItem, changes: { tdvsp_taskstatus?: TaskStatus; tdvsp_priority?: TaskPriority }) => {
    const id = item.tdvsp_actionitemid;
    if (!id) return;
    setItems((current) => current.map((t) => (t.tdvsp_actionitemid === id ? { ...t, ...changes } : t)));
    try {
      await updateActionItem(id, changes);
      notifyDataChanged("task");
    } catch (err) {
      console.error("Failed to update task:", err);
      setItems((current) => current.map((t) => (t.tdvsp_actionitemid === id ? item : t)));
      notify("Couldn't update the task", "The change was undone. Try again.", "error");
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateActionItem(id);
      // A deactivated record leaves the parking lot too
      unparkItem(id);
      notifyDataChanged("parking");
      loadItems(true);
      notifyDataChanged("task");
      notify("Task deactivated");
    } catch (err) {
      console.error("Failed to deactivate task:", err);
      notify("Failed to deactivate task", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const filtered = items.filter((t) => {
    if (!matchesTypeFilter(t.tdvsp_tasktype, typeFilter)) return false;
    const q = searchQuery.toLowerCase();
    return (
      t.tdvsp_name?.toLowerCase().includes(q) ||
      t.tdvsp_Customer?.name?.toLowerCase().includes(q)
    );
  });

  const gridColumns: TableColumnDefinition<ActionItem>[] = [
    createTableColumn({
      columnId: "date",
      compare: (a, b) => (a.tdvsp_date ?? "").localeCompare(b.tdvsp_date ?? ""),
      renderHeaderCell: () => "Date",
      renderCell: (item) => (
        <Text className={isOverdue(item.tdvsp_date, item.tdvsp_taskstatus) ? styles.overdue : undefined}>
          {item.tdvsp_date ? formatDate(item.tdvsp_date) : "--"}
        </Text>
      ),
    }),
    createTableColumn({
      columnId: "name",
      compare: (a, b) => (a.tdvsp_name ?? "").localeCompare(b.tdvsp_name ?? ""),
      renderHeaderCell: () => "Name",
      renderCell: (item) => (
        <Link as="button" className={styles.nameLink} onClick={() => openTask(item)} title={item.tdvsp_name}>
          {item.tdvsp_name}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "taskStatus",
      compare: (a, b) => (a.tdvsp_taskstatus ?? 0) - (b.tdvsp_taskstatus ?? 0),
      renderHeaderCell: () => "Status",
      renderCell: (item) => (
        <StatusChoice value={item.tdvsp_taskstatus} onChange={(v) => changeField(item, { tdvsp_taskstatus: v as TaskStatus })} />
      ),
    }),
    createTableColumn({
      columnId: "taskPriority",
      compare: (a, b) => (a.tdvsp_priority ?? 0) - (b.tdvsp_priority ?? 0),
      renderHeaderCell: () => "Priority",
      renderCell: (item) => (
        <PriorityChoice value={item.tdvsp_priority} onChange={(v) => changeField(item, { tdvsp_priority: v as TaskPriority })} />
      ),
    }),
    createTableColumn({
      columnId: "taskType",
      compare: (a, b) => (a.tdvsp_tasktype ?? 0) - (b.tdvsp_tasktype ?? 0),
      renderHeaderCell: () => "Type",
      renderCell: (item) =>
        item.tdvsp_tasktype == null ? <Text>--</Text> : <Pill label={taskTypeLabels[item.tdvsp_tasktype as TaskType] ?? "--"} />,
    }),
    createTableColumn({
      columnId: "customer",
      compare: (a, b) =>
        (a.tdvsp_Customer?.name ?? "").localeCompare(b.tdvsp_Customer?.name ?? ""),
      renderHeaderCell: () => "Account",
      renderCell: (item) => (
        <Text
          style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          title={item.tdvsp_Customer?.name ?? ""}
        >
          {item.tdvsp_Customer?.name ?? "--"}
        </Text>
      ),
    }),
    createTableColumn({
      columnId: "actions",
      renderHeaderCell: () => "",
      renderCell: (item) => (
        <Tooltip content="Deactivate" relationship="label">
          <Button
            appearance="subtle"
            icon={<Archive20Regular />}
            size="small"
            disabled={saving}
            onClick={() =>
              item.tdvsp_actionitemid && setDeactivateTarget({ id: item.tdvsp_actionitemid, name: item.tdvsp_name })
            }
          />
        </Tooltip>
      ),
    }),
  ];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Input
          className={styles.searchBox}
          contentBefore={<Search24Regular />}
          placeholder="Search tasks..."
          value={searchQuery}
          onChange={(_, d) => setSearchQuery(d.value)}
        />
        <Dropdown
          value={typeFilter === "all" ? "All" : typeFilter === "work" ? "Work" : typeFilter === "learning" ? "Learning" : "Personal"}
          selectedOptions={[typeFilter]}
          aria-label="Task type"
          onOptionSelect={(_, d) => setTypeFilter((d.optionValue as TaskTypeFilter) ?? "work")}
          style={{ minWidth: "130px" }}
        >
          <Option value="work">Work</Option>
          <Option value="personal">Personal</Option>
          <Option value="learning">Learning</Option>
          <Option value="all">All</Option>
        </Dropdown>
        <div className={styles.viewToggle}>
          <Button
            appearance={viewMode === "list" ? "primary" : "subtle"}
            icon={<TextBulletListLtr20Regular />}
            size="small"
            onClick={() => toggleViewMode("list")}
            aria-label="List view"
            style={{ minWidth: "auto" }}
          />
          <Button
            appearance={viewMode === "tiles" ? "primary" : "subtle"}
            icon={<Grid20Regular />}
            size="small"
            onClick={() => toggleViewMode("tiles")}
            aria-label="Tile view"
            style={{ minWidth: "auto" }}
          />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>
            New Task
          </Button>
          <DialogSurface style={{ maxWidth: "70vw", width: "70vw" }}>
            <DialogBody>
              <DialogTitle>New Task</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formFieldFull}>
                    <Label required>Name</Label>
                    <Input
                      value={formData.tdvsp_name}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_name: d.value })
                      }
                      placeholder="What needs to be done?"
                    />
                  </div>
                  <div className={styles.formFieldFull}>
                    <Label>Description</Label>
                    <Textarea
                      value={formData.tdvsp_description}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_description: d.value })
                      }
                      placeholder="Add details about this task..."
                      rows={4}
                      resize="vertical"
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={formData.tdvsp_date}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_date: d.value })
                      }
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label>Account</Label>
                    <Dropdown
                      placeholder="Select account"
                      value={
                        accounts.find(
                          (a) => a.accountid === formData.customerAccountId
                        )?.name ?? ""
                      }
                      onOptionSelect={(_, d) =>
                        setFormData({
                          ...formData,
                          customerAccountId: d.optionValue ?? "",
                        })
                      }
                    >
                      {accounts.map((a) => (
                        <Option key={a.accountid} value={a.accountid!}>
                          {a.name}
                        </Option>
                      ))}
                    </Dropdown>
                  </div>
                  <div className={styles.formField}>
                    <Label>Task Status</Label>
                    <Dropdown
                      placeholder="Select status"
                      value={
                        formData.tdvsp_taskstatus
                          ? taskStatusLabels[Number(formData.tdvsp_taskstatus) as TaskStatus] ?? ""
                          : ""
                      }
                      onOptionSelect={(_, d) =>
                        setFormData({
                          ...formData,
                          tdvsp_taskstatus: d.optionValue ?? "",
                        })
                      }
                    >
                      {(Object.entries(taskStatusLabels) as [string, string][]).map(
                        ([value, label]) => (
                          <Option key={value} value={value}>
                            {label}
                          </Option>
                        )
                      )}
                    </Dropdown>
                  </div>
                  <div className={styles.formField}>
                    <Label>Priority</Label>
                    <Dropdown
                      placeholder="Select priority"
                      value={
                        formData.tdvsp_priority
                          ? taskPriorityLabels[Number(formData.tdvsp_priority) as TaskPriority] ?? ""
                          : ""
                      }
                      onOptionSelect={(_, d) =>
                        setFormData({
                          ...formData,
                          tdvsp_priority: d.optionValue ?? "",
                        })
                      }
                    >
                      {taskPriorityOrder.map(
                        (value) => (
                          <Option key={value} value={String(value)}>
                            {taskPriorityLabels[value]}
                          </Option>
                        )
                      )}
                    </Dropdown>
                  </div>
                  <div className={styles.formField}>
                    <Label>Task Type</Label>
                    <Dropdown
                      placeholder="Select type"
                      value={
                        formData.tdvsp_tasktype
                          ? taskTypeLabels[Number(formData.tdvsp_tasktype) as TaskType] ?? ""
                          : ""
                      }
                      onOptionSelect={(_, d) =>
                        setFormData({
                          ...formData,
                          tdvsp_tasktype: d.optionValue ?? "",
                        })
                      }
                    >
                      {(Object.entries(taskTypeLabels) as [string, string][]).map(
                        ([value, label]) => (
                          <Option key={value} value={value}>
                            {label}
                          </Option>
                        )
                      )}
                    </Dropdown>
                  </div>
                </div>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button appearance="primary" onClick={handleSaveNew} disabled={saving || !formData.tdvsp_name.trim()}>
                  {saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spinner label="Loading tasks..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{items.length === 0 ? "No tasks yet" : "No tasks match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {items.length === 0
              ? "Add one with New Task, or press Ctrl+K from anywhere."
              : "Try a different search, or switch the type filter to All."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid
            items={filtered}
            columns={gridColumns}
            getRowId={(item) => item.tdvsp_actionitemid ?? item.tdvsp_name}
            sortable
          >
            <DataGridHeader>
              <DataGridRow>
                {({ renderHeaderCell, columnId }) => (
                  <DataGridHeaderCell style={columnSizes[columnId as string]}>
                    {renderHeaderCell()}
                  </DataGridHeaderCell>
                )}
              </DataGridRow>
            </DataGridHeader>
            <DataGridBody<ActionItem>>
              {({ item, rowId }) => (
                <DataGridRow<ActionItem> key={rowId}>
                  {({ renderCell, columnId }) => (
                    <DataGridCell style={columnSizes[columnId as string]}>
                      {renderCell(item)}
                    </DataGridCell>
                  )}
                </DataGridRow>
              )}
            </DataGridBody>
          </DataGrid>
        </Card>
      ) : (
        <div className={styles.tileGrid}>
          {filtered.map((t) => (
            // The whole tile opens the task for the mouse; the name is the button for the keyboard
            <div key={t.tdvsp_actionitemid} className={styles.tile} onClick={() => openTask(t)}>
              <Link as="button" className={styles.tileName} onClick={() => openTask(t)}>
                {t.tdvsp_name}
              </Link>
              <div className={styles.tileMeta}>
                <Caption1 className={isOverdue(t.tdvsp_date, t.tdvsp_taskstatus) ? styles.overdue : styles.muted}>
                  {t.tdvsp_date ? formatDate(t.tdvsp_date) : "No date"}
                </Caption1>
                {t.tdvsp_Customer?.name && <Caption1 className={styles.muted}>{t.tdvsp_Customer.name}</Caption1>}
                <div className={styles.tilePills}>
                  <PriorityChoice value={t.tdvsp_priority} onChange={(v) => changeField(t, { tdvsp_priority: v as TaskPriority })} />
                  <StatusChoice value={t.tdvsp_taskstatus} onChange={(v) => changeField(t, { tdvsp_taskstatus: v as TaskStatus })} />
                </div>
              </div>
            </div>
          ))}
        </div>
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
