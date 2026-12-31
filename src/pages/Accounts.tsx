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
  Tooltip,
  DataGrid,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridBody,
  DataGridRow,
  DataGridCell,
  TableColumnDefinition,
  createTableColumn,
  Dropdown,
  Option,
} from "@fluentui/react-components";
import {
  Add24Regular,
  Search24Regular,
  Archive20Regular,
  TextBulletListLtr20Regular,
  Grid20Regular,
} from "@fluentui/react-icons";
import { Account } from "../types";
import { ConfirmDeactivateDialog, DeactivateTarget } from "../components/ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { unparkItem } from "../utils/parkingLot";
import {
  getAccounts,
  createAccount,
  deactivateAccount,
} from "../services/dataverseService";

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
  formField: {
    display: "flex",
    flexDirection: "column",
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
  parentName: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: tokens.colorNeutralForeground3,
  },
  muted: {
    color: tokens.colorNeutralForeground3,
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
  name: { flex: "3 1 200px", minWidth: 200 },
  parentAccount: { flex: "2 1 160px", minWidth: 160 },
  actions: { flex: "0 0 48px", minWidth: 48 },
};

export const Accounts: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [parentAccountId, setParentAccountId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-accounts-view-mode") as "list" | "tiles") || "list"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-accounts-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadAccounts = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getAccounts();
      setAccounts(data);
    } catch (err) {
      console.error("Failed to load accounts:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  // An account was changed in the side panel or on another page
  useDataChanged(["account"], () => loadAccounts(true));

  // Auto-open the new dialog if ?new=true, or the account's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "account", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => {
    setName("");
    setParentAccountId("");
    setDialogOpen(true);
  };

  const openAccount = (account: Account) => {
    if (account.accountid) openRecord({ type: "account", id: account.accountid });
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      const payload: { name: string; "parentaccountid@odata.bind"?: string } = { name };
      if (parentAccountId) {
        payload["parentaccountid@odata.bind"] = `/accounts(${parentAccountId})`;
      }
      await createAccount(payload);
      setDialogOpen(false);
      setName("");
      setParentAccountId("");
      loadAccounts();
      notifyDataChanged("account");
      notify("Account created");
    } catch (err) {
      console.error("Failed to save account:", err);
      notify("Failed to create account", undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateAccount(id);
      // A deactivated record leaves the parking lot too
      unparkItem(id);
      notifyDataChanged("parking");
      loadAccounts(true);
      notifyDataChanged("account");
      notify("Account deactivated");
    } catch (err) {
      console.error("Failed to deactivate account:", err);
      notify("Failed to deactivate account", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const filteredAccounts = accounts.filter((a) =>
    a.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const columns: TableColumnDefinition<Account>[] = [
    createTableColumn({
      columnId: "name",
      compare: (a, b) => (a.name ?? "").localeCompare(b.name ?? ""),
      renderHeaderCell: () => "Account Name",
      renderCell: (item) => (
        <Link as="button" className={styles.nameLink} onClick={() => openAccount(item)} title={item.name}>
          {item.name}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "parentAccount",
      compare: (a, b) => (a.parentaccountid?.name ?? "").localeCompare(b.parentaccountid?.name ?? ""),
      renderHeaderCell: () => "Parent Account",
      renderCell: (item) => (
        <Text className={styles.parentName} title={item.parentaccountid?.name ?? ""}>
          {item.parentaccountid?.name ?? "--"}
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
            onClick={() => item.accountid && setDeactivateTarget({ id: item.accountid, name: item.name })}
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
          placeholder="Search accounts..."
          value={searchQuery}
          onChange={(_, d) => setSearchQuery(d.value)}
        />
        <div className={styles.viewToggle}>
          <Button appearance={viewMode === "list" ? "primary" : "subtle"} icon={<TextBulletListLtr20Regular />} size="small" onClick={() => toggleViewMode("list")} aria-label="List view" style={{ minWidth: "auto" }} />
          <Button appearance={viewMode === "tiles" ? "primary" : "subtle"} icon={<Grid20Regular />} size="small" onClick={() => toggleViewMode("tiles")} aria-label="Tile view" style={{ minWidth: "auto" }} />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>
            Add Account
          </Button>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>New Account</DialogTitle>
              <DialogContent>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div className={styles.formField}>
                    <Label htmlFor="accountname" required>
                      Account Name
                    </Label>
                    <Input
                      id="accountname"
                      value={name}
                      onChange={(_, d) => setName(d.value)}
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label>Parent Account</Label>
                    <Dropdown
                      placeholder="Select parent account"
                      value={
                        parentAccountId
                          ? accounts.find((a) => a.accountid === parentAccountId)?.name ?? ""
                          : ""
                      }
                      selectedOptions={parentAccountId ? [parentAccountId] : []}
                      onOptionSelect={(_, d) =>
                        setParentAccountId(d.optionValue ?? "")
                      }
                    >
                      <Option value="" text="(None)">
                        (None)
                      </Option>
                      {accounts.map((a) => (
                        <Option
                          key={a.accountid}
                          value={a.accountid!}
                          text={a.name}
                        >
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
                <Button appearance="primary" onClick={handleSaveNew} disabled={saving || !name}>
                  {saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spinner label="Loading accounts..." />
        </div>
      ) : filteredAccounts.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{accounts.length === 0 ? "No accounts yet" : "No accounts match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {accounts.length === 0
              ? "Add one with Add Account, or press Ctrl+K from anywhere."
              : "Try a different search."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid
            items={filteredAccounts}
            columns={columns}
            getRowId={(item) => item.accountid ?? item.name}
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
            <DataGridBody<Account>>
              {({ item, rowId }) => (
                <DataGridRow<Account> key={rowId}>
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
          {filteredAccounts.map((account) => (
            // The whole tile opens the account for the mouse; the name is the button for the keyboard
            <div key={account.accountid} className={styles.tile} onClick={() => openAccount(account)}>
              <Link as="button" className={styles.tileName} onClick={() => openAccount(account)}>
                {account.name}
              </Link>
              <div className={styles.tileMeta}>
                {account.parentaccountid?.name && (
                  <Caption1 className={styles.muted}>Parent: {account.parentaccountid.name}</Caption1>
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
