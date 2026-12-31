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
import { Project, Account } from "../types";
import {
  getProjects,
  createProject,
  deactivateProject,
  getAccounts,
} from "../services/dataverseService";
import { Pill } from "../components/Pill";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { unparkItem } from "../utils/parkingLot";

const columnSizes: Record<string, React.CSSProperties> = {
  name: { flex: "3 1 200px", minWidth: 200 },
  description: { flex: "4 1 250px", minWidth: 250 },
  account: { flex: "1.5 1 120px", minWidth: 120 },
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
  // Keeps a long account name inside its cell or tile
  accountPill: {
    display: "inline-block",
    maxWidth: "100%",
    lineHeight: "22px",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  tilePills: {
    display: "flex",
    flexWrap: "wrap" as const,
    ...shorthands.gap("4px"),
  },
  tileDescription: {
    color: tokens.colorNeutralForeground3,
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical" as const,
    overflow: "hidden",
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
  accountId: string;
}

const emptyForm: FormData = {
  tdvsp_name: "",
  tdvsp_description: "",
  accountId: "",
};

export const Projects: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-projects-view-mode") as "list" | "tiles") || "list"
  );
  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-projects-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadProjects = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      console.error("Failed to load projects:", err);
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
    loadProjects();
    loadAccounts();
  }, [loadProjects, loadAccounts]);

  // A project was changed in the side panel or on another page, or an account it names was
  useDataChanged(["project", "account"], () => loadProjects(true));
  useDataChanged(["account"], loadAccounts);

  // Auto-open the new dialog if ?new=true, or the project's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "project", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => {
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openProject = (project: Project) => {
    if (project.tdvsp_projectid) openRecord({ type: "project", id: project.tdvsp_projectid });
  };

  const buildProjectPayload = () => {
    const payload: {
      tdvsp_name: string;
      tdvsp_description?: string;
      "tdvsp_Account@odata.bind"?: string;
    } = {
      tdvsp_name: formData.tdvsp_name,
      tdvsp_description: formData.tdvsp_description || undefined,
    };
    if (formData.accountId) {
      payload["tdvsp_Account@odata.bind"] = `/accounts(${formData.accountId})`;
    }
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      await createProject(buildProjectPayload());
      setDialogOpen(false);
      setFormData(emptyForm);
      loadProjects();
      notifyDataChanged("project");
      notify("Project created");
    } catch (err) {
      console.error("Failed to save project:", err);
      notify("Failed to save project", undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateProject(id);
      // A deactivated record leaves the parking lot too
      unparkItem(id);
      notifyDataChanged("parking");
      loadProjects(true);
      notifyDataChanged("project");
      notify("Project deactivated");
    } catch (err) {
      console.error("Failed to deactivate project:", err);
      notify("Failed to deactivate project", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const filtered = projects.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.tdvsp_name?.toLowerCase().includes(q) ||
      p.tdvsp_description?.toLowerCase().includes(q) ||
      p.tdvsp_Account?.name?.toLowerCase().includes(q)
    );
  });

  const gridColumns: TableColumnDefinition<Project>[] = [
    createTableColumn({
      columnId: "name",
      compare: (a, b) => (a.tdvsp_name ?? "").localeCompare(b.tdvsp_name ?? ""),
      renderHeaderCell: () => "Name",
      renderCell: (item) => (
        <Link as="button" className={styles.nameLink} onClick={() => openProject(item)} title={item.tdvsp_name}>
          {item.tdvsp_name}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "description",
      compare: (a, b) => (a.tdvsp_description ?? "").localeCompare(b.tdvsp_description ?? ""),
      renderHeaderCell: () => "Description",
      renderCell: (item) => (
        <Text
          style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          title={item.tdvsp_description ?? ""}
        >
          {item.tdvsp_description || "--"}
        </Text>
      ),
    }),
    createTableColumn({
      columnId: "account",
      compare: (a, b) =>
        (a.tdvsp_Account?.name ?? "").localeCompare(b.tdvsp_Account?.name ?? ""),
      renderHeaderCell: () => "Account",
      renderCell: (item) =>
        item.tdvsp_Account?.name
          ? <Pill label={item.tdvsp_Account.name} className={styles.accountPill} />
          : <Text>--</Text>,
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
              item.tdvsp_projectid && setDeactivateTarget({ id: item.tdvsp_projectid, name: item.tdvsp_name })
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
          placeholder="Search projects..."
          value={searchQuery}
          onChange={(_, d) => setSearchQuery(d.value)}
        />
        <div className={styles.viewToggle}>
          <Button appearance={viewMode === "list" ? "primary" : "subtle"} icon={<TextBulletListLtr20Regular />} size="small" onClick={() => toggleViewMode("list")} aria-label="List view" style={{ minWidth: "auto" }} />
          <Button appearance={viewMode === "tiles" ? "primary" : "subtle"} icon={<Grid20Regular />} size="small" onClick={() => toggleViewMode("tiles")} aria-label="Tile view" style={{ minWidth: "auto" }} />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>
            New Project
          </Button>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>New Project</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formFieldFull}>
                    <Label required>Name</Label>
                    <Input
                      value={formData.tdvsp_name}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_name: d.value })
                      }
                      placeholder="Project name"
                    />
                  </div>
                  <div className={styles.formFieldFull}>
                    <Label>Description</Label>
                    <Textarea
                      value={formData.tdvsp_description}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_description: d.value })
                      }
                      placeholder="Project description..."
                      rows={3}
                      resize="vertical"
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label>Account</Label>
                    <Dropdown
                      placeholder="Select account"
                      value={
                        accounts.find((a) => a.accountid === formData.accountId)
                          ?.name ?? ""
                      }
                      onOptionSelect={(_, d) =>
                        setFormData({
                          ...formData,
                          accountId: d.optionValue ?? "",
                        })
                      }
                    >
                      <Option value="" text="(None)">
                        (None)
                      </Option>
                      {accounts.map((a) => (
                        <Option key={a.accountid} value={a.accountid!} text={a.name}>
                          {a.name}
                        </Option>
                      ))}
                    </Dropdown>
                  </div>
                </div>
              </DialogContent>
              <DialogActions>
                <Button appearance="secondary" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  appearance="primary"
                  onClick={handleSaveNew}
                  disabled={saving || !formData.tdvsp_name.trim()}
                >
                  {saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spinner label="Loading projects..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{projects.length === 0 ? "No projects yet" : "No projects match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {projects.length === 0 ? "Add one with New Project, or press Ctrl+K from anywhere." : "Try a different search."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid
            items={filtered}
            columns={gridColumns}
            getRowId={(item) => item.tdvsp_projectid ?? item.tdvsp_name}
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
            <DataGridBody<Project>>
              {({ item, rowId }) => (
                <DataGridRow<Project> key={rowId}>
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
          {filtered.map((project) => (
            // The whole tile opens the project for the mouse; the name is the button for the keyboard
            <div key={project.tdvsp_projectid} className={styles.tile} onClick={() => openProject(project)}>
              <Link as="button" className={styles.tileName} onClick={() => openProject(project)}>
                {project.tdvsp_name}
              </Link>
              <div className={styles.tileMeta}>
                {project.tdvsp_description && <Caption1 className={styles.tileDescription}>{project.tdvsp_description}</Caption1>}
                {project.tdvsp_Account?.name && (
                  <div className={styles.tilePills}>
                    <Pill label={project.tdvsp_Account.name} className={styles.accountPill} />
                  </div>
                )}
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
