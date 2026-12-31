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
import { Customer, Account } from "../types";
import {
  getCustomers,
  createCustomer,
  deactivateContact,
  getAccounts,
} from "../services/dataverseService";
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
    overflow: "hidden" as const,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    boxShadow: "none",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    ...shorthands.gap("16px"),
    "@media (max-width: 600px)": {
      gridTemplateColumns: "1fr",
    },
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
  cellText: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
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
    flexDirection: "column" as const,
    ...shorthands.gap("4px"),
    width: "100%",
    marginTop: "8px",
    // Long email addresses wrap instead of spilling out of the tile
    overflowWrap: "anywhere",
  },
  viewToggle: {
    display: "flex",
    ...shorthands.gap("2px"),
    backgroundColor: tokens.colorNeutralBackground3,
    ...shorthands.borderRadius("6px"),
    ...shorthands.padding("2px"),
  },
});

// Only the actions column has a fixed width; the others share the rest
const columnSizes: Record<string, React.CSSProperties> = {
  actions: { flex: "0 0 48px", minWidth: 48 },
};

interface FormData {
  firstname: string;
  lastname: string;
  emailaddress1: string;
  telephone1: string;
  jobtitle: string;
  accountId: string;
}

const emptyForm: FormData = {
  firstname: "",
  lastname: "",
  emailaddress1: "",
  telephone1: "",
  jobtitle: "",
  accountId: "",
};

function fullName(contact: Customer): string {
  return [contact.firstname, contact.lastname].filter(Boolean).join(" ");
}

export const Contacts: React.FC = () => {
  const styles = useStyles();
  const { notify } = useNotification();
  const { openRecord } = useRecordPanel();
  const [searchParams, setSearchParams] = useSearchParams();
  const [contacts, setContacts] = useState<Customer[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<DeactivateTarget | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "tiles">(() =>
    (localStorage.getItem("og-contacts-view-mode") as "list" | "tiles") || "list"
  );

  const toggleViewMode = (mode: "list" | "tiles") => {
    setViewMode(mode);
    localStorage.setItem("og-contacts-view-mode", mode);
  };

  // quiet = refresh in place, without swapping the list for a spinner
  const loadContacts = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getCustomers();
      setContacts(data);
    } catch (err) {
      console.error("Failed to load contacts:", err);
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
    loadContacts();
    loadAccounts();
  }, [loadContacts, loadAccounts]);

  // A contact was changed in the side panel or on another page
  useDataChanged(["contact"], () => loadContacts(true));
  useDataChanged(["account"], loadAccounts);

  // Auto-open the new dialog if ?new=true, or the contact's panel if ?view=<id>
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setDialogOpen(true);
      setSearchParams({}, { replace: true });
    }
    const viewId = searchParams.get("view");
    if (viewId) {
      openRecord({ type: "contact", id: viewId });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openRecord]);

  const openNew = () => {
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openContact = (contact: Customer) => {
    if (contact.contactid) openRecord({ type: "contact", id: contact.contactid });
  };

  const buildContactPayload = () => {
    const payload: {
      firstname: string;
      lastname: string;
      emailaddress1: string;
      telephone1: string;
      jobtitle: string;
      "parentcustomerid_account@odata.bind"?: string;
    } = {
      firstname: formData.firstname,
      lastname: formData.lastname,
      emailaddress1: formData.emailaddress1,
      telephone1: formData.telephone1,
      jobtitle: formData.jobtitle,
    };
    if (formData.accountId) {
      payload["parentcustomerid_account@odata.bind"] = `/accounts(${formData.accountId})`;
    }
    return payload;
  };

  const handleSaveNew = async () => {
    setSaving(true);
    try {
      await createCustomer(buildContactPayload());
      setDialogOpen(false);
      setFormData(emptyForm);
      loadContacts();
      notifyDataChanged("contact");
      notify("Contact created");
    } catch (err) {
      console.error("Failed to save contact:", err);
      notify("Failed to save contact", undefined, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setSaving(true);
    try {
      await deactivateContact(id);
      // A deactivated record leaves the parking lot too
      unparkItem(id);
      notifyDataChanged("parking");
      loadContacts(true);
      notifyDataChanged("contact");
      notify("Contact deactivated");
    } catch (err) {
      console.error("Failed to deactivate contact:", err);
      notify("Failed to deactivate contact", undefined, "error");
    } finally {
      setSaving(false);
      setDeactivateTarget(null);
    }
  };

  const filteredContacts = contacts.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      c.firstname?.toLowerCase().includes(q) ||
      c.lastname?.toLowerCase().includes(q) ||
      c.emailaddress1?.toLowerCase().includes(q) ||
      c.jobtitle?.toLowerCase().includes(q) ||
      c.parentcustomerid_account?.name?.toLowerCase().includes(q)
    );
  });

  // Plain text for a cell, cut short with "..." when the column is too narrow
  const textCell = (value?: string | null) => (
    <Text className={styles.cellText} title={value || undefined}>
      {value || "--"}
    </Text>
  );

  const columns: TableColumnDefinition<Customer>[] = [
    createTableColumn({
      columnId: "name",
      compare: (a, b) =>
        (a.lastname ?? "").localeCompare(b.lastname ?? ""),
      renderHeaderCell: () => "Name",
      renderCell: (item) => (
        <Link as="button" className={styles.nameLink} onClick={() => openContact(item)} title={fullName(item)}>
          {fullName(item)}
        </Link>
      ),
    }),
    createTableColumn({
      columnId: "email",
      renderHeaderCell: () => "Email",
      renderCell: (item) => textCell(item.emailaddress1),
    }),
    createTableColumn({
      columnId: "phone",
      renderHeaderCell: () => "Phone",
      renderCell: (item) => textCell(item.telephone1),
    }),
    createTableColumn({
      columnId: "jobtitle",
      renderHeaderCell: () => "Job Title",
      renderCell: (item) => textCell(item.jobtitle),
    }),
    createTableColumn({
      columnId: "account",
      renderHeaderCell: () => "Account",
      renderCell: (item) => textCell(item.parentcustomerid_account?.name),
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
            onClick={() => item.contactid && setDeactivateTarget({ id: item.contactid, name: fullName(item) })}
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
          placeholder="Search contacts..."
          value={searchQuery}
          onChange={(_, d) => setSearchQuery(d.value)}
        />
        <div className={styles.viewToggle}>
          <Button appearance={viewMode === "list" ? "primary" : "subtle"} icon={<TextBulletListLtr20Regular />} size="small" onClick={() => toggleViewMode("list")} aria-label="List view" style={{ minWidth: "auto" }} />
          <Button appearance={viewMode === "tiles" ? "primary" : "subtle"} icon={<Grid20Regular />} size="small" onClick={() => toggleViewMode("tiles")} aria-label="Tile view" style={{ minWidth: "auto" }} />
        </div>
        <Dialog open={dialogOpen} onOpenChange={(_, d) => setDialogOpen(d.open)}>
          <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>
            Add Contact
          </Button>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>New Contact</DialogTitle>
              <DialogContent>
                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <Label htmlFor="firstname" required>
                      First Name
                    </Label>
                    <Input
                      id="firstname"
                      value={formData.firstname}
                      onChange={(_, d) =>
                        setFormData({ ...formData, firstname: d.value })
                      }
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label htmlFor="lastname" required>
                      Last Name
                    </Label>
                    <Input
                      id="lastname"
                      value={formData.lastname}
                      onChange={(_, d) =>
                        setFormData({ ...formData, lastname: d.value })
                      }
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.emailaddress1}
                      onChange={(_, d) =>
                        setFormData({ ...formData, emailaddress1: d.value })
                      }
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={formData.telephone1}
                      onChange={(_, d) =>
                        setFormData({ ...formData, telephone1: d.value })
                      }
                    />
                  </div>
                  <div className={styles.formField}>
                    <Label htmlFor="jobtitle">Job Title</Label>
                    <Input
                      id="jobtitle"
                      value={formData.jobtitle}
                      onChange={(_, d) =>
                        setFormData({ ...formData, jobtitle: d.value })
                      }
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
                <Button appearance="primary" onClick={handleSaveNew} disabled={saving || !formData.firstname.trim() || !formData.lastname.trim()}>
                  {saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spinner label="Loading contacts..." />
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className={styles.emptyState}>
          <Subtitle1>{contacts.length === 0 ? "No contacts yet" : "No contacts match"}</Subtitle1>
          <Caption1 style={{ marginTop: 8 }}>
            {contacts.length === 0
              ? "Add one with Add Contact, or press Ctrl+K from anywhere."
              : "Try a different search."}
          </Caption1>
        </div>
      ) : viewMode === "list" ? (
        <Card className={styles.card}>
          <DataGrid
            items={filteredContacts}
            columns={columns}
            getRowId={(item) => item.contactid ?? item.emailaddress1}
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
            <DataGridBody<Customer>>
              {({ item, rowId }) => (
                <DataGridRow<Customer> key={rowId}>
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
          {filteredContacts.map((contact) => (
            // The whole tile opens the contact for the mouse; the name is the button for the keyboard
            <div key={contact.contactid} className={styles.tile} onClick={() => openContact(contact)}>
              <Link as="button" className={styles.tileName} onClick={() => openContact(contact)}>
                {fullName(contact)}
              </Link>
              <div className={styles.tileMeta}>
                {contact.jobtitle && <Caption1 className={styles.muted}>{contact.jobtitle}</Caption1>}
                {contact.emailaddress1 && <Caption1 className={styles.muted}>{contact.emailaddress1}</Caption1>}
                {contact.telephone1 && <Caption1 className={styles.muted}>{contact.telephone1}</Caption1>}
                {contact.parentcustomerid_account?.name && <Caption1 className={styles.muted}>{contact.parentcustomerid_account.name}</Caption1>}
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
