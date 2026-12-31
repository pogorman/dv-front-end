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
  Textarea,
  Dropdown,
  Option,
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
import { MeetingSummary, Account, Project } from "../types";
import { formatDate } from "../utils/formatDate";
import {
  getMeetingSummaries,
  createMeetingSummary,
  deactivateMeetingSummary,
  getAccounts,
  getProjects,
} from "../services/dataverseService";
import { Pill } from "../components/Pill";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { unparkItem } from "../utils/parkingLot";

const columnSizes: Record<string, React.CSSProperties> = {
  date: { flex: "0 0 95px", minWidth: 95 },
  name: { flex: "2 1 200px", minWidth: 200 },
  account: { flex: "1.5 1 140px", minWidth: 140 },
  summary: { flex: "3 1 250px", minWidth: 250 },
  actions: { flex: "0 0 48px", minWidth: 48 },
};

// Two lines of text at most, then an ellipsis
const twoLines: React.CSSProperties = {
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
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
  // One line of text, cut short with an ellipsis
  oneLine: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  muted: {
    color: tokens.colorNeutralForeground3,
  },
  tilePills: {
    display: "flex",
    flexWrap: "wrap" as const,
    ...shorthands.gap("4px"),
  },
  // Keeps a long account name inside the tile
  pillClip: {
    display: "inline-block",
    maxWidth: "100%",
    lineHeight: "22px",
    overflow: "hidden",
    textOverflow: "ellipsis",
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
  tdvsp_date: string;
  tdvsp_summary: string;
  accountId: string;
  projectId: string;
}

const emptyForm: FormData = {
  tdvsp_name: "",
  tdvsp_date: "",
  tdvsp_summary: "",
  accountId: "",
  projectId: "",
};

export const MeetingSummaries: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [summaries, setSummaries] = useState<MeetingSummary[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-summaries-view-mode") as "list" | "tiles") || "list"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-summaries-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadSummaries = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getMeetingSummaries();
      setSummaries(data);
    } catch (err) {
      console.error("Failed to load meeting summaries:", err);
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

  const loadProjects = useCallback(async () => {
    try {
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      console.error("Failed to load projects:", err);
    }
  }, []);

  useEffect(() => {
    loadSummaries();
    loadAccounts();
    loadProjects();
  }, [loadSummaries, loadAccounts, loadProjects]);

  // A meeting was changed in the side panel or on another page
  useDataChanged(["meeting"], () => loadSummaries(true));
  useDataChanged(["account"], loadAccounts);
  useDataChanged(["project"], loadProjects);

  // Auto-open the new dialog if ?new=true, or the meeting's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "meeting", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => {
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openMeeting = (summary: MeetingSummary) => {
    if (summary.tdvsp_meetingsummaryid) openRecord({ type: "meeting", id: summary.tdvsp_meetingsummaryid });
  };

  const buildSummaryPayload = () => {
    const payload: {
      tdvsp_name: string; tdvsp_date?: string; tdvsp_summary?: string;
      "tdvsp_Account@odata.bind"?: string; "tdvsp_Project@odata.bind"?: string;
    } = {
      tdvsp_name: formData.tdvsp_name,
    };
    if (formData.tdvsp_date) {
      payload.tdvsp_date = formData.tdvsp_date;
    }
    if (formData.tdvsp_summary) {
      payload.tdvsp_summary = formData.tdvsp_summary;
    }
    if (formData.accountId) {
      payload["tdvsp_Account@odata.bind"] = `/accounts(${formData.accountId})`;
    }
    if (formData.projectId) {
      payload["tdvsp_Project@odata.bind"] = `/tdvsp_projects(${formData.projectId})`;
    }
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      await createMeetingSummary(buildSummaryPayload());
      setDialogOpen(false);
      setFormData(emptyForm);
      loadSummaries();
      notifyDataChanged("meeting");
      notify("Meeting summary created");
    } catch (err) {
      console.error("Failed to save meeting summary:", err);
      notify("Failed to save meeting summary", undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateMeetingSummary(id);
      // A deactivated record leaves the parking lot too
      unparkItem(id);
      notifyDataChanged("parking");
      loadSummaries(true);
      notifyDataChanged("meeting");
      notify("Meeting summary deactivated");
    } catch (err) {
      console.error("Failed to deactivate meeting summary:", err);
      notify("Failed to deactivate meeting summary", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const filtered = summaries.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.tdvsp_name?.toLowerCase().includes(q) ||
      s.tdvsp_summary?.toLowerCase().includes(q) ||
      s.tdvsp_Account?.name?.toLowerCase().includes(q)
    );
  });

  const gridColumns: TableColumnDefinition<MeetingSummary>[] = [
    createTableColumn({
      columnId: "date",
      compare: (a, b) => (a.tdvsp_date ?? "").localeCompare(b.tdvsp_date ?? ""),
      renderHeaderCell: () => "Date",
      renderCell: (item) => <Text>{item.tdvsp_date ? formatDate(item.tdvsp_date) : "--"}</Text>,
    }),
    createTableColumn({
      columnId: "name",
      compare: (a, b) => (a.tdvsp_name ?? "").localeCompare(b.tdvsp_name ?? ""),
      renderHeaderCell: () => "Name",
      renderCell: (item) => (
        <Link as="button" className={styles.nameLink} onClick={() => openMeeting(item)} title={item.tdvsp_name}>
          {item.tdvsp_name}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "account",
      compare: (a, b) =>
        (a.tdvsp_Account?.name ?? "").localeCompare(b.tdvsp_Account?.name ?? ""),
      renderHeaderCell: () => "Account",
      renderCell: (item) => (
        <Text className={styles.oneLine} title={item.tdvsp_Account?.name ?? ""}>
          {item.tdvsp_Account?.name ?? "--"}
        </Text>
      ),
    }),
    createTableColumn({
      columnId: "summary",
      compare: (a, b) => (a.tdvsp_summary ?? "").localeCompare(b.tdvsp_summary ?? ""),
      renderHeaderCell: () => "Summary",
      renderCell: (item) => (
        <Text className={styles.oneLine} title={item.tdvsp_summary ?? ""}>
          {item.tdvsp_summary || "--"}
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
              item.tdvsp_meetingsummaryid && setDeactivateTarget({ id: item.tdvsp_meetingsummaryid, name: item.tdvsp_name })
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
          placeholder="Search meetings..."
          value={searchQuery}
          onChange={(_, d) => setSearchQuery(d.value)}
        />
        <div className={styles.viewToggle}>
          <Button appearance={viewMode === "list" ? "primary" : "subtle"} icon={<TextBulletListLtr20Regular />} size="small" onClick={() => toggleViewMode("list")} aria-label="List view" style={{ minWidth: "auto" }} />
          <Button appearance={viewMode === "tiles" ? "primary" : "subtle"} icon={<Grid20Regular />} size="small" onClick={() => toggleViewMode("tiles")} aria-label="Tile view" style={{ minWidth: "auto" }} />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>
            New Meeting
          </Button>
          <DialogSurface style={{ maxWidth: "700px", width: "700px" }}>
            <DialogBody>
              <DialogTitle>New Meeting</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formFieldFull}>
                    <Label required>Name</Label>
                    <Input
                      value={formData.tdvsp_name}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_name: d.value })
                      }
                      placeholder="Meeting title or name"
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
                        accounts.find((a) => a.accountid === formData.accountId)?.name ?? ""
                      }
                      onOptionSelect={(_, d) =>
                        setFormData({
                          ...formData,
                          accountId: d.optionValue ?? "",
                        })
                      }
                    >
                      {accounts.map((a) => (
                        <Option key={a.accountid} value={a.accountid!} text={a.name}>
                          {a.name}
                        </Option>
                      ))}
                    </Dropdown>
                  </div>
                  <div className={styles.formField}>
                    <Label>Project</Label>
                    <Dropdown
                      placeholder="Select project"
                      value={projects.find((p) => p.tdvsp_projectid === formData.projectId)?.tdvsp_name ?? ""}
                      onOptionSelect={(_, d) => setFormData({ ...formData, projectId: d.optionValue ?? "" })}
                    >
                      <Option value="" text="(None)">(None)</Option>
                      {projects.map((p) => (
                        <Option key={p.tdvsp_projectid} value={p.tdvsp_projectid!}>{p.tdvsp_name}</Option>
                      ))}
                    </Dropdown>
                  </div>
                  <div className={styles.formFieldFull}>
                    <Label>Summary</Label>
                    <Textarea
                      value={formData.tdvsp_summary}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_summary: d.value })
                      }
                      placeholder="Enter meeting summary (up to 5000 characters)..."
                      rows={10}
                      style={{ resize: "vertical", minHeight: "200px" }}
                      maxLength={5000}
                    />
                    <Caption1 style={{ color: tokens.colorNeutralForeground3, textAlign: "right" }}>
                      {formData.tdvsp_summary.length} / 5000
                    </Caption1>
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
          <Spinner label="Loading meetings..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{summaries.length === 0 ? "No meetings yet" : "No meetings match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {summaries.length === 0 ? "Add one with New Meeting." : "Try a different search."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid
            items={filtered}
            columns={gridColumns}
            getRowId={(item) => item.tdvsp_meetingsummaryid ?? item.tdvsp_name}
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
            <DataGridBody<MeetingSummary>>
              {({ item, rowId }) => (
                <DataGridRow<MeetingSummary> key={rowId}>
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
          {filtered.map((summary) => (
            // The whole tile opens the meeting for the mouse; the name is the button for the keyboard
            <div key={summary.tdvsp_meetingsummaryid} className={styles.tile} onClick={() => openMeeting(summary)}>
              <Link as="button" className={styles.tileName} onClick={() => openMeeting(summary)}>
                {summary.tdvsp_name}
              </Link>
              <div className={styles.tileMeta}>
                {(summary.tdvsp_date || summary.tdvsp_Account?.name) && (
                  <div className={styles.tilePills}>
                    {summary.tdvsp_date && <Pill label={formatDate(summary.tdvsp_date)} />}
                    {summary.tdvsp_Account?.name && <Pill label={summary.tdvsp_Account.name} className={styles.pillClip} />}
                  </div>
                )}
                {summary.tdvsp_summary && (
                  <Caption1 className={styles.muted} style={twoLines}>
                    {summary.tdvsp_summary}
                  </Caption1>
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
