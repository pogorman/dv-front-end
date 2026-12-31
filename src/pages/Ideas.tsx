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
import { Idea, Account, Customer, Project, IdeaCategory, ideaCategoryLabels, TaskPriority, taskPriorityLabels, taskPriorityOrder } from "../types";
import {
  getIdeas,
  createIdea,
  updateIdea,
  deactivateIdea,
  getAccounts,
  getCustomers,
  getProjects,
} from "../services/dataverseService";
import { Pill, PriorityChoice } from "../components/Pill";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { unparkItem } from "../utils/parkingLot";

const categoryOptions: { value: IdeaCategory; label: string }[] = [
  { value: 468510000, label: "Copilot Studio" },
  { value: 468510001, label: "Canvas Apps" },
  { value: 468510002, label: "Model-Driven Apps" },
  { value: 468510003, label: "Power Automate" },
  { value: 468510004, label: "Power Pages" },
  { value: 468510005, label: "Azure" },
  { value: 468510006, label: "AI General" },
  { value: 468510007, label: "App General" },
  { value: 468510008, label: "Other" },
];

const columnSizes: Record<string, React.CSSProperties> = {
  name: { flex: "3 1 200px", minWidth: 200 },
  priority: { flex: "0 0 140px", minWidth: 140 },
  category: { flex: "0 0 150px", minWidth: 150 },
  account: { flex: "1.5 1 120px", minWidth: 120 },
  contact: { flex: "1.5 1 120px", minWidth: 120 },
  actions: { flex: "0 0 48px", minWidth: 48 },
};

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
  muted: {
    color: tokens.colorNeutralForeground3,
  },
  tilePills: {
    display: "flex",
    flexWrap: "wrap" as const,
    alignItems: "center",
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

interface FormData {
  tdvsp_name: string;
  tdvsp_description: string;
  tdvsp_category: IdeaCategory | "";
  tdvsp_priority: TaskPriority | "";
  accountId: string;
  contactId: string;
  projectId: string;
}

const emptyForm: FormData = {
  tdvsp_name: "",
  tdvsp_description: "",
  tdvsp_category: "",
  tdvsp_priority: "",
  accountId: "",
  contactId: "",
  projectId: "",
};

export const Ideas: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-ideas-view-mode") as "list" | "tiles") || "list"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-ideas-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadIdeas = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getIdeas();
      setIdeas(data);
    } catch (err) {
      console.error("Failed to load ideas:", err);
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

  const loadContacts = useCallback(async () => {
    try {
      const data = await getCustomers();
      setContacts(data);
    } catch (err) {
      console.error("Failed to load contacts:", err);
    }
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      console.error("Failed to load projects:", err);
    }
  }, []);

  useEffect(() => {
    loadIdeas();
    loadAccounts();
    loadContacts();
    loadProjects();
  }, [loadIdeas, loadAccounts, loadContacts, loadProjects]);

  // An idea was changed in the side panel or on another page, or an account or contact it names was
  useDataChanged(["idea", "account", "contact"], () => loadIdeas(true));
  useDataChanged(["account"], loadAccounts);
  useDataChanged(["contact"], loadContacts);
  useDataChanged(["project"], loadProjects);

  // Auto-open the new dialog if ?new=true, or the idea's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "idea", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => { setFormData(emptyForm); setDialogOpen(true); };

  const openIdea = (idea: Idea) => {
    if (idea.tdvsp_ideaid) openRecord({ type: "idea", id: idea.tdvsp_ideaid });
  };

  const buildIdeaPayload = () => {
    const payload: {
      tdvsp_name: string; tdvsp_description?: string; tdvsp_category?: IdeaCategory; tdvsp_priority?: TaskPriority;
      "tdvsp_Account@odata.bind"?: string; "tdvsp_Contact@odata.bind"?: string; "tdvsp_Project@odata.bind"?: string;
    } = {
      tdvsp_name: formData.tdvsp_name, tdvsp_description: formData.tdvsp_description || undefined, tdvsp_category: formData.tdvsp_category || undefined, tdvsp_priority: formData.tdvsp_priority || undefined,
    };
    if (formData.accountId) payload["tdvsp_Account@odata.bind"] = `/accounts(${formData.accountId})`;
    if (formData.contactId) payload["tdvsp_Contact@odata.bind"] = `/contacts(${formData.contactId})`;
    if (formData.projectId) payload["tdvsp_Project@odata.bind"] = `/tdvsp_projects(${formData.projectId})`;
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try { await createIdea(buildIdeaPayload()); setDialogOpen(false); setFormData(emptyForm); loadIdeas(); notifyDataChanged("idea"); notify("Idea created"); }
    catch (err) { console.error("Failed to save idea:", err); notify("Failed to save idea", undefined, "error"); }
    finally { setSaving(false); }
  };

  // Change priority straight from the list: show it at once, put it back if the save fails
  const changeField = async (idea: Idea, changes: { tdvsp_priority?: TaskPriority }) => {
    const id = idea.tdvsp_ideaid;
    if (!id) return;
    setIdeas((current) => current.map((i) => (i.tdvsp_ideaid === id ? { ...i, ...changes } : i)));
    try {
      await updateIdea(id, changes);
      notifyDataChanged("idea");
    } catch (err) {
      console.error("Failed to update idea:", err);
      setIdeas((current) => current.map((i) => (i.tdvsp_ideaid === id ? idea : i)));
      notify("Couldn't update the idea", "The change was undone. Try again.", "error");
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try { await deactivateIdea(id); unparkItem(id); notifyDataChanged("parking"); loadIdeas(true); notifyDataChanged("idea"); notify("Idea deactivated"); }
    catch (err) { console.error("Failed to deactivate idea:", err); notify("Failed to deactivate idea", undefined, "error"); }
    finally { setSaving(false); setDeactivateTarget(null); }
  };

  const filtered = ideas.filter((idea) => {
    const q = searchQuery.toLowerCase();
    return idea.tdvsp_name?.toLowerCase().includes(q) || idea.tdvsp_description?.toLowerCase().includes(q) || idea.tdvsp_Account?.name?.toLowerCase().includes(q) || (idea.tdvsp_Contact && `${idea.tdvsp_Contact.firstname} ${idea.tdvsp_Contact.lastname}`.toLowerCase().includes(q));
  });

  const gridColumns: TableColumnDefinition<Idea>[] = [
    createTableColumn({
      columnId: "name",
      compare: (a, b) => (a.tdvsp_name ?? "").localeCompare(b.tdvsp_name ?? ""),
      renderHeaderCell: () => "Name",
      renderCell: (item) => (
        <Link as="button" className={styles.nameLink} onClick={() => openIdea(item)} title={item.tdvsp_name}>
          {item.tdvsp_name}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "priority",
      compare: (a, b) => (a.tdvsp_priority ?? 0) - (b.tdvsp_priority ?? 0),
      renderHeaderCell: () => "Priority",
      renderCell: (item) => (
        <PriorityChoice value={item.tdvsp_priority} onChange={(v) => changeField(item, { tdvsp_priority: v as TaskPriority })} />
      ),
    }),
    createTableColumn({
      columnId: "category",
      compare: (a, b) => (a.tdvsp_category ?? 0) - (b.tdvsp_category ?? 0),
      renderHeaderCell: () => "Category",
      renderCell: (item) =>
        item.tdvsp_category == null ? <Text>--</Text> : <Pill label={ideaCategoryLabels[item.tdvsp_category] ?? "--"} />,
    }),
    createTableColumn({
      columnId: "account",
      compare: (a, b) => (a.tdvsp_Account?.name ?? "").localeCompare(b.tdvsp_Account?.name ?? ""),
      renderHeaderCell: () => "Account",
      renderCell: (item) => (
        <Text
          style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          title={item.tdvsp_Account?.name ?? ""}
        >
          {item.tdvsp_Account?.name ?? "--"}
        </Text>
      ),
    }),
    createTableColumn({
      columnId: "contact",
      compare: (a, b) =>
        ((a.tdvsp_Contact?.lastname ?? "") + (a.tdvsp_Contact?.firstname ?? "")).localeCompare(
          (b.tdvsp_Contact?.lastname ?? "") + (b.tdvsp_Contact?.firstname ?? "")
        ),
      renderHeaderCell: () => "Contact",
      renderCell: (item) => (
        <Text style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {item.tdvsp_Contact ? `${item.tdvsp_Contact.firstname} ${item.tdvsp_Contact.lastname}` : "--"}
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
            onClick={() => item.tdvsp_ideaid && setDeactivateTarget({ id: item.tdvsp_ideaid, name: item.tdvsp_name })}
          />
        </Tooltip>
      ),
    }),
  ];

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Input className={styles.searchBox} contentBefore={<Search24Regular />} placeholder="Search ideas..." value={searchQuery} onChange={(_, d) => setSearchQuery(d.value)} />
        <div className={styles.viewToggle}>
          <Button appearance={viewMode === "list" ? "primary" : "subtle"} icon={<TextBulletListLtr20Regular />} size="small" onClick={() => toggleViewMode("list")} aria-label="List view" style={{ minWidth: "auto" }} />
          <Button appearance={viewMode === "tiles" ? "primary" : "subtle"} icon={<Grid20Regular />} size="small" onClick={() => toggleViewMode("tiles")} aria-label="Tile view" style={{ minWidth: "auto" }} />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>New Idea</Button>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>New Idea</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formFieldFull}><Label required>Name</Label><Input value={formData.tdvsp_name} onChange={(_, d) => setFormData({ ...formData, tdvsp_name: d.value })} placeholder="Brief title for this idea" /></div>
                  <div className={styles.formFieldFull}><Label>Description</Label><Textarea value={formData.tdvsp_description} onChange={(_, d) => setFormData({ ...formData, tdvsp_description: d.value })} placeholder="Describe the idea..." rows={4} /></div>
                  <div className={styles.formField}><Label>Category</Label><Dropdown placeholder="Select category" value={formData.tdvsp_category ? ideaCategoryLabels[formData.tdvsp_category] : ""} onOptionSelect={(_, d) => setFormData({ ...formData, tdvsp_category: d.optionValue ? (Number(d.optionValue) as IdeaCategory) : "" })}>{categoryOptions.map((cat) => (<Option key={cat.value} value={String(cat.value)}>{cat.label}</Option>))}</Dropdown></div>
                  <div className={styles.formField}><Label>Priority</Label><Dropdown placeholder="Select priority" value={formData.tdvsp_priority ? taskPriorityLabels[formData.tdvsp_priority] : ""} onOptionSelect={(_, d) => setFormData({ ...formData, tdvsp_priority: d.optionValue ? (Number(d.optionValue) as TaskPriority) : "" })}>{taskPriorityOrder.map((p) => (<Option key={p} value={String(p)}>{taskPriorityLabels[p]}</Option>))}</Dropdown></div>
                  <div className={styles.formField}><Label>Account</Label><Dropdown placeholder="Select account" value={accounts.find((a) => a.accountid === formData.accountId)?.name ?? ""} onOptionSelect={(_, d) => setFormData({ ...formData, accountId: d.optionValue ?? "" })}>{accounts.map((a) => (<Option key={a.accountid} value={a.accountid!}>{a.name}</Option>))}</Dropdown></div>
                  <div className={styles.formField}><Label>Project</Label><Dropdown placeholder="Select project" value={projects.find((p) => p.tdvsp_projectid === formData.projectId)?.tdvsp_name ?? ""} onOptionSelect={(_, d) => setFormData({ ...formData, projectId: d.optionValue ?? "" })}><Option value="" text="(None)">(None)</Option>{projects.map((p) => (<Option key={p.tdvsp_projectid} value={p.tdvsp_projectid!}>{p.tdvsp_name}</Option>))}</Dropdown></div>
                  <div className={styles.formFieldFull}><Label>Contact</Label><Dropdown placeholder="Select contact" value={contacts.find((c) => c.contactid === formData.contactId) ? `${contacts.find((c) => c.contactid === formData.contactId)!.firstname} ${contacts.find((c) => c.contactid === formData.contactId)!.lastname}` : ""} onOptionSelect={(_, d) => setFormData({ ...formData, contactId: d.optionValue ?? "" })}>{contacts.map((c) => (<Option key={c.contactid} value={c.contactid!} text={`${c.firstname} ${c.lastname}`}>{c.firstname} {c.lastname}</Option>))}</Dropdown></div>
                </div>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button appearance="primary" onClick={handleSaveNew} disabled={saving || !formData.tdvsp_name.trim()}>{saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}</Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner label="Loading ideas..." /></div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{ideas.length === 0 ? "No ideas yet" : "No ideas match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {ideas.length === 0 ? "Add one with New Idea, or press Ctrl+K from anywhere." : "Try a different search."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid items={filtered} columns={gridColumns} getRowId={(item) => item.tdvsp_ideaid ?? item.tdvsp_name} sortable>
            <DataGridHeader><DataGridRow>{({ renderHeaderCell, columnId }) => (<DataGridHeaderCell style={columnSizes[columnId as string]}>{renderHeaderCell()}</DataGridHeaderCell>)}</DataGridRow></DataGridHeader>
            <DataGridBody<Idea>>{({ item, rowId }) => (<DataGridRow<Idea> key={rowId}>{({ renderCell, columnId }) => (<DataGridCell style={columnSizes[columnId as string]}>{renderCell(item)}</DataGridCell>)}</DataGridRow>)}</DataGridBody>
          </DataGrid>
        </Card>
      ) : (
        <div className={styles.tileGrid}>
          {filtered.map((idea) => (
            // The whole tile opens the idea for the mouse; the name is the button for the keyboard
            <div key={idea.tdvsp_ideaid} className={styles.tile} onClick={() => openIdea(idea)}>
              <Link as="button" className={styles.tileName} onClick={() => openIdea(idea)}>
                {idea.tdvsp_name}
              </Link>
              <div className={styles.tileMeta}>
                {idea.tdvsp_Account?.name && <Caption1 className={styles.muted}>{idea.tdvsp_Account.name}</Caption1>}
                {idea.tdvsp_Contact && <Caption1 className={styles.muted}>{idea.tdvsp_Contact.firstname} {idea.tdvsp_Contact.lastname}</Caption1>}
                <div className={styles.tilePills}>
                  <PriorityChoice value={idea.tdvsp_priority} onChange={(v) => changeField(idea, { tdvsp_priority: v as TaskPriority })} />
                  {idea.tdvsp_category != null && <Pill label={ideaCategoryLabels[idea.tdvsp_category] ?? "--"} />}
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
