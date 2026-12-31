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
import { Impact, Account } from "../types";
import { formatDate } from "../utils/formatDate";
import {
  getImpacts,
  createImpact,
  deactivateImpact,
  getAccounts,
} from "../services/dataverseService";
import { Pill } from "../components/Pill";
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

// Two lines of text at most, then an ellipsis
const twoLines: React.CSSProperties = {
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
};

const columnSizes: Record<string, React.CSSProperties> = {
  date: { flex: "0 0 95px", minWidth: 95 },
  name: { flex: "3 1 200px", minWidth: 200 },
  description: { flex: "2 1 180px", minWidth: 180 },
  customer: { flex: "1.5 1 120px", minWidth: 120 },
  actions: { flex: "0 0 48px", minWidth: 48 },
};

interface FormData {
  tdvsp_name: string;
  tdvsp_description: string;
  tdvsp_date: string;
  customerAccountId: string;
}

const emptyForm: FormData = {
  tdvsp_name: "",
  tdvsp_description: "",
  tdvsp_date: "",
  customerAccountId: "",
};

export const Impacts: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [impacts, setImpacts] = useState<Impact[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-impacts-view-mode") as "list" | "tiles") || "list"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-impacts-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadImpacts = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getImpacts();
      setImpacts(data);
    } catch (err) {
      console.error("Failed to load impacts:", err);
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
    loadImpacts();
    loadAccounts();
  }, [loadImpacts, loadAccounts]);

  // An impact was changed in the side panel or on another page
  useDataChanged(["impact"], () => loadImpacts(true));
  useDataChanged(["account"], loadAccounts);

  // Auto-open the new dialog if ?new=true, or the impact's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "impact", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => {
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openImpact = (impact: Impact) => {
    if (impact.tdvsp_impactid) openRecord({ type: "impact", id: impact.tdvsp_impactid });
  };

  const buildImpactPayload = () => {
    const payload: {
      tdvsp_name: string;
      tdvsp_description: string;
      tdvsp_date: string;
      "tdvsp_Customer@odata.bind"?: string;
    } = {
      tdvsp_name: formData.tdvsp_name,
      tdvsp_description: formData.tdvsp_description,
      tdvsp_date: formData.tdvsp_date,
    };
    if (formData.customerAccountId) {
      payload["tdvsp_Customer@odata.bind"] = `/accounts(${formData.customerAccountId})`;
    }
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      await createImpact(buildImpactPayload());
      setDialogOpen(false);
      setFormData(emptyForm);
      loadImpacts();
      notifyDataChanged("impact");
      notify("Impact created");
    } catch (err) {
      console.error("Failed to save impact:", err);
      notify("Failed to save impact", undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateImpact(id);
      // A deactivated record leaves the parking lot too
      unparkItem(id);
      notifyDataChanged("parking");
      loadImpacts(true);
      notifyDataChanged("impact");
      notify("Impact deactivated");
    } catch (err) {
      console.error("Failed to deactivate impact:", err);
      notify("Failed to deactivate impact", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const filtered = impacts.filter((imp) => {
    const q = searchQuery.toLowerCase();
    return (
      imp.tdvsp_name?.toLowerCase().includes(q) ||
      imp.tdvsp_description?.toLowerCase().includes(q) ||
      imp.tdvsp_Customer?.name?.toLowerCase().includes(q)
    );
  });

  const gridColumns: TableColumnDefinition<Impact>[] = [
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
        <Link as="button" className={styles.nameLink} onClick={() => openImpact(item)} title={item.tdvsp_name}>
          {item.tdvsp_name}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "description",
      compare: (a, b) => (a.tdvsp_description ?? "").localeCompare(b.tdvsp_description ?? ""),
      renderHeaderCell: () => "Description",
      renderCell: (item) => (
        <Text className={styles.oneLine} title={item.tdvsp_description ?? ""}>
          {item.tdvsp_description || "--"}
        </Text>
      ),
    }),
    createTableColumn({
      columnId: "customer",
      compare: (a, b) =>
        (a.tdvsp_Customer?.name ?? "").localeCompare(b.tdvsp_Customer?.name ?? ""),
      renderHeaderCell: () => "Account",
      renderCell: (item) => (
        <Text className={styles.oneLine} title={item.tdvsp_Customer?.name ?? ""}>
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
              item.tdvsp_impactid && setDeactivateTarget({ id: item.tdvsp_impactid, name: item.tdvsp_name })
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
          placeholder="Search impacts..."
          value={searchQuery}
          onChange={(_, d) => setSearchQuery(d.value)}
        />
        <div className={styles.viewToggle}>
          <Button appearance={viewMode === "list" ? "primary" : "subtle"} icon={<TextBulletListLtr20Regular />} size="small" onClick={() => toggleViewMode("list")} aria-label="List view" style={{ minWidth: "auto" }} />
          <Button appearance={viewMode === "tiles" ? "primary" : "subtle"} icon={<Grid20Regular />} size="small" onClick={() => toggleViewMode("tiles")} aria-label="Tile view" style={{ minWidth: "auto" }} />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>
            New Impact
          </Button>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>New Impact</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formFieldFull}>
                    <Label required>Name</Label>
                    <Input
                      value={formData.tdvsp_name}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_name: d.value })
                      }
                      placeholder="Brief title for this impact"
                    />
                  </div>
                  <div className={styles.formFieldFull}>
                    <Label>Description</Label>
                    <Textarea
                      value={formData.tdvsp_description}
                      onChange={(_, d) =>
                        setFormData({ ...formData, tdvsp_description: d.value })
                      }
                      placeholder="Describe the impact..."
                      rows={4}
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label required>Date</Label>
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
          <Spinner label="Loading impacts..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{impacts.length === 0 ? "No impacts yet" : "No impacts match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {impacts.length === 0 ? "Add one with New Impact." : "Try a different search."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid
            items={filtered}
            columns={gridColumns}
            getRowId={(item) => item.tdvsp_impactid ?? item.tdvsp_name}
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
            <DataGridBody<Impact>>
              {({ item, rowId }) => (
                <DataGridRow<Impact> key={rowId}>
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
          {filtered.map((impact) => (
            // The whole tile opens the impact for the mouse; the name is the button for the keyboard
            <div key={impact.tdvsp_impactid} className={styles.tile} onClick={() => openImpact(impact)}>
              <Link as="button" className={styles.tileName} onClick={() => openImpact(impact)}>
                {impact.tdvsp_name}
              </Link>
              <div className={styles.tileMeta}>
                {(impact.tdvsp_date || impact.tdvsp_Customer?.name) && (
                  <div className={styles.tilePills}>
                    {impact.tdvsp_date && <Pill label={formatDate(impact.tdvsp_date)} />}
                    {impact.tdvsp_Customer?.name && <Pill label={impact.tdvsp_Customer.name} className={styles.pillClip} />}
                  </div>
                )}
                {impact.tdvsp_description && (
                  <Caption1 className={styles.muted} style={twoLines}>
                    {impact.tdvsp_description}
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
