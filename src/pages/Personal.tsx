import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  makeStyles,
  shorthands,
  tokens,
  Text,
  Caption1,
  Subtitle1,
  Button,
  Spinner,
  Input,
  Label,
  Link,
  Textarea,
  Dropdown,
  Option,
  Card,
  Tooltip,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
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
  Archive20Regular,
  Search24Regular,
  TextBulletListLtr20Regular,
  Grid20Regular,
} from "@fluentui/react-icons";
import {
  ActionItem,
  Account,
  TaskStatus,
  taskStatusLabels,
  TaskPriority,
  taskPriorityLabels,
  taskPriorityOrder,
} from "../types";
import {
  getActionItems,
  getAccounts,
  createActionItem,
  updateActionItem,
  deactivateActionItem,
} from "../services/dataverseService";
import { PriorityChoice, StatusChoice } from "../components/Pill";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { unparkItem } from "../utils/parkingLot";
import { formatDate, isOverdue } from "../utils/formatDate";
import { COMPLETE_STATUS, PERSONAL_TYPE, statusShortLabels, priorityShortLabels } from "../utils/taskMeta";

const useStyles = makeStyles({
  container: {
    display: "flex",
    flexDirection: "column",
    ...shorthands.gap("16px"),
  },
  tileGrid: {
    display: "flex",
    flexWrap: "wrap",
    ...shorthands.gap("10px"),
  },
  tile: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "space-between",
    ...shorthands.padding("12px"),
    width: "220px",
    minHeight: "120px",
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.borderRadius("8px"),
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    cursor: "pointer",
    transition: "background-color 0.15s ease",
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
    flexDirection: "column",
    ...shorthands.gap("4px"),
    width: "100%",
    marginTop: "8px",
  },
  tilePills: {
    display: "flex",
    flexWrap: "wrap" as const,
    ...shorthands.gap("4px"),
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
  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap" as const,
    ...shorthands.gap("12px"),
  },
  toolbarLeft: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("12px"),
  },
  searchBox: {
    minWidth: "280px",
  },
  card: {
    ...shorthands.padding("0px"),
    ...shorthands.borderRadius("8px"),
    overflow: "hidden" as const,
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
  customer: { flex: "1.5 1 120px", minWidth: 120 },
  actions: { flex: "0 0 48px", minWidth: 48 },
};

const emptyForm = {
  tdvsp_name: "",
  tdvsp_date: "",
  tdvsp_description: "",
  tdvsp_taskstatus: "",
  tdvsp_priority: "",
  tdvsp_tasktype: String(PERSONAL_TYPE),
  customerAccountId: "",
};

export const Personal: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<ActionItem[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-personal-view-mode") as "list" | "tiles") || "tiles"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-personal-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadItems = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const allItems = await getActionItems();
      // Personal tasks that aren't complete, soonest first
      const personal = allItems
        .filter((t) => t.tdvsp_tasktype === PERSONAL_TYPE && t.tdvsp_taskstatus !== COMPLETE_STATUS)
        .sort((a, b) => new Date(a.tdvsp_date).getTime() - new Date(b.tdvsp_date).getTime());
      setItems(personal);
    } catch (err) {
      console.error("Failed to load personal items:", err);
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

  const buildPayload = () => {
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
      tdvsp_tasktype: formData.tdvsp_tasktype ? Number(formData.tdvsp_tasktype) : PERSONAL_TYPE,
    };
    if (formData.customerAccountId) {
      payload["tdvsp_Customer@odata.bind"] = `/accounts(${formData.customerAccountId})`;
    }
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      await createActionItem(buildPayload());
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
      // This page hides completed tasks, so say where the task went
      if (changes.tdvsp_taskstatus === COMPLETE_STATUS) {
        notify("Task completed", "Completed tasks aren't shown here. You'll find it on Tasks.");
      }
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
        <div className={styles.toolbarLeft}>
          <Input
            className={styles.searchBox}
            contentBefore={<Search24Regular />}
            placeholder="Search personal tasks..."
            value={searchQuery}
            onChange={(_, d) => setSearchQuery(d.value)}
          />
        </div>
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
            New Personal Task
          </Button>
          <DialogSurface style={{ maxWidth: "70vw", width: "70vw" }}>
            <DialogBody>
              <DialogTitle>New Personal Task</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formFieldFull}>
                    <Label htmlFor="personal-name" required>Name</Label>
                    <Input id="personal-name" value={formData.tdvsp_name} onChange={(_, d) => setFormData({ ...formData, tdvsp_name: d.value })} placeholder="What needs to be done?" />
                  </div>
                  <div className={styles.formFieldFull}>
                    <Label htmlFor="personal-description">Description</Label>
                    <Textarea id="personal-description" value={formData.tdvsp_description} onChange={(_, d) => setFormData({ ...formData, tdvsp_description: d.value })} placeholder="Add details about this task..." rows={4} resize="vertical" />
                  </div>
                  <div className={styles.formField}>
                    <Label htmlFor="personal-date" required>Date</Label>
                    <Input id="personal-date" type="date" value={formData.tdvsp_date} onChange={(_, d) => setFormData({ ...formData, tdvsp_date: d.value })} />
                  </div>
                  <div className={styles.formField}>
                    <Label>Account</Label>
                    <Dropdown placeholder="Select account" value={accounts.find((a) => a.accountid === formData.customerAccountId)?.name ?? ""} selectedOptions={formData.customerAccountId ? [formData.customerAccountId] : []} onOptionSelect={(_, d) => setFormData({ ...formData, customerAccountId: d.optionValue ?? "" })}>
                      {accounts.map((a) => (
                        <Option key={a.accountid} value={a.accountid!}>{a.name}</Option>
                      ))}
                    </Dropdown>
                  </div>
                  <div className={styles.formField}>
                    <Label>Status</Label>
                    <Dropdown placeholder="Select status" value={formData.tdvsp_taskstatus ? (statusShortLabels[Number(formData.tdvsp_taskstatus)] ?? "") : ""} selectedOptions={formData.tdvsp_taskstatus ? [formData.tdvsp_taskstatus] : []} onOptionSelect={(_, d) => setFormData({ ...formData, tdvsp_taskstatus: d.optionValue ?? "" })}>
                      {Object.entries(taskStatusLabels).map(([val, label]) => (
                        <Option key={val} value={val}>{label}</Option>
                      ))}
                    </Dropdown>
                  </div>
                  <div className={styles.formField}>
                    <Label>Priority</Label>
                    <Dropdown placeholder="Select priority" value={formData.tdvsp_priority ? (priorityShortLabels[Number(formData.tdvsp_priority)] ?? "") : ""} selectedOptions={formData.tdvsp_priority ? [formData.tdvsp_priority] : []} onOptionSelect={(_, d) => setFormData({ ...formData, tdvsp_priority: d.optionValue ?? "" })}>
                      {taskPriorityOrder.map((val) => (
                        <Option key={val} value={String(val)}>{taskPriorityLabels[val]}</Option>
                      ))}
                    </Dropdown>
                  </div>
                </div>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button appearance="primary" onClick={handleSaveNew} disabled={saving || !formData.tdvsp_name.trim() || !formData.tdvsp_date}>
                  {saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spinner label="Loading personal tasks..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{items.length === 0 ? "No personal tasks yet" : "No personal tasks match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {items.length === 0
              ? "Add one with New Personal Task, or press Ctrl+K from anywhere. Completed tasks aren't shown here."
              : "Try a different search."}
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
