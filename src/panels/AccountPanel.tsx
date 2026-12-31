import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Dropdown,
  Field,
  Input,
  Link,
  MessageBar,
  MessageBarBody,
  Option,
  Spinner,
  Textarea,
  makeStyles,
  mergeClasses,
  tokens,
  useRestoreFocusTarget,
} from "@fluentui/react-components";
import { Add16Regular } from "@fluentui/react-icons";
import {
  Account,
  IdeaCategory,
  ideaCategoryLabels,
  taskPriorityLabels,
  taskPriorityOrder,
  taskStatusLabels,
  taskTypeLabels,
} from "../types";
import {
  createActionItem,
  createCustomer,
  createIdea,
  createImpact,
  createMeetingSummary,
  deactivateAccount,
  getAccount,
  getActionItemsByAccount,
  getContactsByAccount,
  getIdeasByAccount,
  getImpactsByAccount,
  getMeetingSummariesByAccount,
  updateAccount,
} from "../services/dataverseService";
import { FieldRow, PanelSection, RecordPanel, SelectField, SelectOption, TextField } from "../components/RecordPanel";
import { DeactivateButton, ParkButton } from "../components/PanelActions";
import { Pill, PriorityPill, StatusPill } from "../components/Pill";
import { NotesTimeline } from "../components/NotesTimeline";
import { useNotification } from "../context/NotificationContext";
import { RecordType, notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { useAccounts } from "../hooks/useLookups";
import { formatDate, isOverdue } from "../utils/formatDate";
import { PanelProps } from "./panelTypes";

const useStyles = makeStyles({
  // Two stacks of related lists side by side. They fold into one when the panel is narrow.
  related: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    columnGap: "32px",
    rowGap: "24px",
    marginTop: "8px",
  },
  relatedColumn: {
    display: "flex",
    flexDirection: "column",
    rowGap: "24px",
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: "300px",
    minWidth: 0,
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    columnGap: "8px",
    minHeight: "32px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  sectionTitle: {
    marginTop: "0",
    marginBottom: "0",
    fontSize: "14px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  count: {
    marginLeft: "2px",
    fontSize: "12px",
    fontWeight: 400,
    color: tokens.colorNeutralForeground3,
  },
  addButton: {
    marginLeft: "auto",
  },
  // Loading, empty and failed lines
  sectionNote: {
    display: "block",
    paddingTop: "8px",
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  list: {
    listStyleType: "none",
    marginTop: "0",
    marginBottom: "0",
    paddingLeft: "0",
  },
  row: {
    display: "flex",
    flexDirection: "column",
    rowGap: "4px",
    paddingTop: "8px",
    paddingBottom: "8px",
    ":not(:first-child)": {
      borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    },
  },
  rowTop: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    columnGap: "12px",
  },
  rowName: {
    minWidth: 0,
    fontWeight: 600,
    textAlign: "left",
    overflowWrap: "anywhere",
  },
  rowMeta: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "6px",
    rowGap: "4px",
  },
  detail: {
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
  },
  // Sits at the end of the name's line and keeps its width
  aside: {
    flexShrink: 0,
    whiteSpace: "nowrap",
  },
  overdue: {
    color: tokens.colorPaletteRedForeground1,
    fontWeight: 600,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    rowGap: "12px",
  },
  formTwo: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    columnGap: "12px",
    rowGap: "12px",
  },
  formThree: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    columnGap: "12px",
    rowGap: "12px",
  },
  // A Dropdown is at least 250px wide unless told otherwise
  fill: {
    width: "100%",
    minWidth: 0,
  },
});

type AccountChanges = Parameters<typeof updateAccount>[1];
type LoadState = "loading" | "ready" | "failed";

function toOptions(labels: Record<number, string>): SelectOption[] {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

const statusOptions = toOptions(taskStatusLabels);
const priorityOptions: SelectOption[] = taskPriorityOrder.map((p) => ({ value: String(p), label: taskPriorityLabels[p] }));
const typeOptions = toOptions(taskTypeLabels);
const categoryOptions = toOptions(ideaCategoryLabels);

// ─── Shared by the related lists ────────────────────────────────────────────

/** One related list. Loads when the panel opens, and again whenever a record of that kind changes. */
function useRelated<T>(load: (accountId: string) => Promise<T[]>, accountId: string, topic: RecordType, what: string) {
  const [items, setItems] = useState<T[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const reload = useCallback(() => {
    load(accountId)
      .then((loaded) => {
        setItems(loaded);
        setState("ready");
      })
      .catch((err) => {
        console.error(`Failed to load ${what}:`, err);
        // A refresh that fails keeps the list already on screen
        setState((current) => (current === "loading" ? "failed" : current));
      });
  }, [load, accountId, what]);
  useEffect(reload, [reload]);
  useDataChanged([topic], reload);
  return { items, state };
}

/** Runs an Add dialog's save: create the record, then close the dialog and tell open lists. */
function useAddRecord(topic: RecordType, what: string, onAdded: () => void) {
  const { notify } = useNotification();
  const [saving, setSaving] = useState(false);
  const add = async (create: () => Promise<unknown>) => {
    setSaving(true);
    try {
      await create();
      onAdded();
      // This also reloads the section the record was added from, which listens for its own kind
      notifyDataChanged(topic);
      notify(`${what.charAt(0).toUpperCase()}${what.slice(1)} added`);
    } catch (err) {
      console.error(`Failed to add ${what}:`, err);
      notify(`Failed to add ${what}`, undefined, "error");
    } finally {
      setSaving(false);
    }
  };
  return { saving, add };
}

interface RelatedSectionProps {
  /** Plural, e.g. "Contacts" */
  title: string;
  /** What the Add button adds, e.g. "contact" */
  what: string;
  state: LoadState;
  count: number;
  /** Left out when nothing can be added, as on a deactivated account */
  onAdd?: () => void;
  /** The rows, shown once the list has loaded and has something in it */
  children: React.ReactNode;
}

const RelatedSection: React.FC<RelatedSectionProps> = ({ title, what, state, count, onAdd, children }) => {
  const styles = useStyles();
  // Puts focus back on Add when its dialog closes
  const restoreFocus = useRestoreFocusTarget();
  const plural = title.toLowerCase();
  return (
    <div>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>
          {title}
          {state === "ready" && <span className={styles.count}> {count}</span>}
        </h3>
        {onAdd && (
          <Button
            {...restoreFocus}
            className={styles.addButton}
            appearance="subtle"
            size="small"
            icon={<Add16Regular />}
            aria-label={`Add ${what}`}
            onClick={onAdd}
          >
            Add
          </Button>
        )}
      </div>
      {state === "loading" ? (
        <span className={styles.sectionNote}>Loading…</span>
      ) : state === "failed" ? (
        <span className={styles.sectionNote}>Couldn't load {plural}</span>
      ) : count === 0 ? (
        <span className={styles.sectionNote}>No {plural} for this account</span>
      ) : (
        <ul className={styles.list}>{children}</ul>
      )}
    </div>
  );
};

interface RelatedRowProps {
  name: string;
  onOpen: () => void;
  /** Shown at the end of the name's line, e.g. a date */
  aside?: React.ReactNode;
  /** Shown under the name, e.g. status and priority */
  children?: React.ReactNode;
}

const RelatedRow: React.FC<RelatedRowProps> = ({ name, onOpen, aside, children }) => {
  const styles = useStyles();
  const hasMeta = React.Children.toArray(children).length > 0;
  return (
    <li className={styles.row}>
      <div className={styles.rowTop}>
        <Link as="button" className={styles.rowName} onClick={onOpen}>
          {name}
        </Link>
        {aside}
      </div>
      {hasMeta && <div className={styles.rowMeta}>{children}</div>}
    </li>
  );
};

const RowDate: React.FC<{ date: string; overdue?: boolean }> = ({ date, overdue }) => {
  const styles = useStyles();
  return <span className={mergeClasses(styles.detail, styles.aside, overdue && styles.overdue)}>{formatDate(date)}</span>;
};

interface AddDialogProps {
  title: string;
  open: boolean;
  saving: boolean;
  /** False until the required fields are filled in */
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

const AddDialog: React.FC<AddDialogProps> = ({ title, open, saving, canSave, onSave, onClose, children }) => {
  const styles = useStyles();
  return (
    <Dialog
      open={open}
      onOpenChange={(_, d) => {
        if (!d.open) onClose();
      }}
    >
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>
            <div className={styles.form}>{children}</div>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button appearance="primary" onClick={onSave} disabled={saving || !canSave}>
              {saving ? <><Spinner size="tiny" /> Saving...</> : "Save"}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
};

interface ChoiceFieldProps {
  label: string;
  placeholder: string;
  /** The chosen option's value, or "" for none */
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}

/** A dropdown for the Add dialogs. Unlike SelectField it only holds the choice until Save. */
const ChoiceField: React.FC<ChoiceFieldProps> = ({ label, placeholder, value, options, onChange }) => {
  const styles = useStyles();
  return (
    <Field label={label}>
      <Dropdown
        className={styles.fill}
        placeholder={placeholder}
        value={options.find((o) => o.value === value)?.label ?? ""}
        selectedOptions={value ? [value] : []}
        onOptionSelect={(_, d) => onChange(d.optionValue ?? "")}
      >
        {options.map((o) => (
          <Option key={o.value} value={o.value}>
            {o.label}
          </Option>
        ))}
      </Dropdown>
    </Field>
  );
};

// ─── The related lists ──────────────────────────────────────────────────────
// Each one owns its list and its Add dialog. What is typed in a dialog is kept if it is cancelled.

interface SectionProps {
  accountId: string;
  accountName: string;
  /** False on a deactivated account */
  canAdd: boolean;
}

const emptyContact = { firstname: "", lastname: "", emailaddress1: "", telephone1: "", jobtitle: "" };

const ContactsSection: React.FC<SectionProps> = ({ accountId, accountName, canAdd }) => {
  const styles = useStyles();
  const { openRecord } = useRecordPanel();
  const contacts = useRelated(getContactsByAccount, accountId, "contact", "contacts");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyContact);
  const { saving, add } = useAddRecord("contact", "contact", () => {
    setAdding(false);
    setForm(emptyContact);
  });

  const handleAdd = () =>
    add(() => createCustomer({ ...form, "parentcustomerid_account@odata.bind": `/accounts(${accountId})` }));

  return (
    <>
      <RelatedSection
        title="Contacts"
        what="contact"
        state={contacts.state}
        count={contacts.items.length}
        onAdd={canAdd ? () => setAdding(true) : undefined}
      >
        {contacts.items.map((c) => (
          <RelatedRow
            key={c.contactid}
            name={[c.firstname, c.lastname].filter(Boolean).join(" ")}
            onOpen={() => c.contactid && openRecord({ type: "contact", id: c.contactid })}
          >
            {c.jobtitle && <span className={styles.detail}>{c.jobtitle}</span>}
          </RelatedRow>
        ))}
      </RelatedSection>
      <AddDialog
        title={`Add Contact to ${accountName}`}
        open={adding}
        saving={saving}
        canSave={!!form.firstname && !!form.lastname}
        onSave={handleAdd}
        onClose={() => setAdding(false)}
      >
        <div className={styles.formTwo}>
          <Field label="First Name" required>
            <Input value={form.firstname} onChange={(_, d) => setForm({ ...form, firstname: d.value })} />
          </Field>
          <Field label="Last Name" required>
            <Input value={form.lastname} onChange={(_, d) => setForm({ ...form, lastname: d.value })} />
          </Field>
        </div>
        <Field label="Email">
          <Input type="email" value={form.emailaddress1} onChange={(_, d) => setForm({ ...form, emailaddress1: d.value })} />
        </Field>
        <Field label="Phone">
          <Input value={form.telephone1} onChange={(_, d) => setForm({ ...form, telephone1: d.value })} />
        </Field>
        <Field label="Job Title">
          <Input value={form.jobtitle} onChange={(_, d) => setForm({ ...form, jobtitle: d.value })} />
        </Field>
      </AddDialog>
    </>
  );
};

const emptyTask = { tdvsp_name: "", tdvsp_date: "", tdvsp_taskstatus: "", tdvsp_priority: "", tdvsp_tasktype: "" };

const TasksSection: React.FC<SectionProps> = ({ accountId, accountName, canAdd }) => {
  const styles = useStyles();
  const { openRecord } = useRecordPanel();
  const tasks = useRelated(getActionItemsByAccount, accountId, "task", "tasks");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyTask);
  const { saving, add } = useAddRecord("task", "task", () => {
    setAdding(false);
    setForm(emptyTask);
  });

  const handleAdd = () =>
    add(() =>
      createActionItem({
        tdvsp_name: form.tdvsp_name,
        // Blank date means today, in the user's time zone (en-CA formats as YYYY-MM-DD)
        tdvsp_date: form.tdvsp_date || new Date().toLocaleDateString("en-CA"),
        tdvsp_taskstatus: form.tdvsp_taskstatus ? Number(form.tdvsp_taskstatus) : undefined,
        tdvsp_priority: form.tdvsp_priority ? Number(form.tdvsp_priority) : undefined,
        tdvsp_tasktype: form.tdvsp_tasktype ? Number(form.tdvsp_tasktype) : undefined,
        "tdvsp_Customer@odata.bind": `/accounts(${accountId})`,
      })
    );

  return (
    <>
      <RelatedSection
        title="Tasks"
        what="task"
        state={tasks.state}
        count={tasks.items.length}
        onAdd={canAdd ? () => setAdding(true) : undefined}
      >
        {tasks.items.map((t) => (
          <RelatedRow
            key={t.tdvsp_actionitemid}
            name={t.tdvsp_name}
            onOpen={() => t.tdvsp_actionitemid && openRecord({ type: "task", id: t.tdvsp_actionitemid })}
            aside={t.tdvsp_date && <RowDate date={t.tdvsp_date} overdue={isOverdue(t.tdvsp_date, t.tdvsp_taskstatus)} />}
          >
            {t.tdvsp_taskstatus != null && <StatusPill status={t.tdvsp_taskstatus} />}
            {t.tdvsp_priority != null && <PriorityPill priority={t.tdvsp_priority} />}
          </RelatedRow>
        ))}
      </RelatedSection>
      <AddDialog
        title={`Add Task to ${accountName}`}
        open={adding}
        saving={saving}
        canSave={!!form.tdvsp_name}
        onSave={handleAdd}
        onClose={() => setAdding(false)}
      >
        <Field label="Name" required>
          <Input value={form.tdvsp_name} onChange={(_, d) => setForm({ ...form, tdvsp_name: d.value })} />
        </Field>
        <Field label="Date">
          <Input type="date" value={form.tdvsp_date} onChange={(_, d) => setForm({ ...form, tdvsp_date: d.value })} />
        </Field>
        <div className={styles.formThree}>
          <ChoiceField
            label="Status"
            placeholder="Select status"
            value={form.tdvsp_taskstatus}
            options={statusOptions}
            onChange={(v) => setForm({ ...form, tdvsp_taskstatus: v })}
          />
          <ChoiceField
            label="Priority"
            placeholder="Select priority"
            value={form.tdvsp_priority}
            options={priorityOptions}
            onChange={(v) => setForm({ ...form, tdvsp_priority: v })}
          />
          <ChoiceField
            label="Type"
            placeholder="Select type"
            value={form.tdvsp_tasktype}
            options={typeOptions}
            onChange={(v) => setForm({ ...form, tdvsp_tasktype: v })}
          />
        </div>
      </AddDialog>
    </>
  );
};

const emptyIdea = { tdvsp_name: "", tdvsp_description: "", tdvsp_category: "" };

const IdeasSection: React.FC<SectionProps> = ({ accountId, accountName, canAdd }) => {
  const styles = useStyles();
  const { openRecord } = useRecordPanel();
  const ideas = useRelated(getIdeasByAccount, accountId, "idea", "ideas");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyIdea);
  const { saving, add } = useAddRecord("idea", "idea", () => {
    setAdding(false);
    setForm(emptyIdea);
  });

  const handleAdd = () =>
    add(() =>
      createIdea({
        tdvsp_name: form.tdvsp_name,
        tdvsp_description: form.tdvsp_description || undefined,
        tdvsp_category: form.tdvsp_category ? (Number(form.tdvsp_category) as IdeaCategory) : undefined,
        "tdvsp_Account@odata.bind": `/accounts(${accountId})`,
      })
    );

  return (
    <>
      <RelatedSection
        title="Ideas"
        what="idea"
        state={ideas.state}
        count={ideas.items.length}
        onAdd={canAdd ? () => setAdding(true) : undefined}
      >
        {ideas.items.map((idea) => {
          const category = idea.tdvsp_category != null ? ideaCategoryLabels[idea.tdvsp_category] : undefined;
          return (
            <RelatedRow
              key={idea.tdvsp_ideaid}
              name={idea.tdvsp_name}
              onOpen={() => idea.tdvsp_ideaid && openRecord({ type: "idea", id: idea.tdvsp_ideaid })}
              aside={category && <Pill label={category} className={styles.aside} />}
            />
          );
        })}
      </RelatedSection>
      <AddDialog
        title={`Add Idea to ${accountName}`}
        open={adding}
        saving={saving}
        canSave={!!form.tdvsp_name}
        onSave={handleAdd}
        onClose={() => setAdding(false)}
      >
        <Field label="Name" required>
          <Input value={form.tdvsp_name} onChange={(_, d) => setForm({ ...form, tdvsp_name: d.value })} />
        </Field>
        <ChoiceField
          label="Category"
          placeholder="Select category"
          value={form.tdvsp_category}
          options={categoryOptions}
          onChange={(v) => setForm({ ...form, tdvsp_category: v })}
        />
        <Field label="Description">
          <Textarea value={form.tdvsp_description} onChange={(_, d) => setForm({ ...form, tdvsp_description: d.value })} rows={3} />
        </Field>
      </AddDialog>
    </>
  );
};

const emptyImpact = { tdvsp_name: "", tdvsp_description: "", tdvsp_date: "" };

const ImpactsSection: React.FC<SectionProps> = ({ accountId, accountName, canAdd }) => {
  const { openRecord } = useRecordPanel();
  const impacts = useRelated(getImpactsByAccount, accountId, "impact", "impacts");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyImpact);
  const { saving, add } = useAddRecord("impact", "impact", () => {
    setAdding(false);
    setForm(emptyImpact);
  });

  const handleAdd = () =>
    add(() =>
      createImpact({
        tdvsp_name: form.tdvsp_name,
        tdvsp_description: form.tdvsp_description,
        // Blank date means today, in the user's time zone (en-CA formats as YYYY-MM-DD)
        tdvsp_date: form.tdvsp_date || new Date().toLocaleDateString("en-CA"),
        "tdvsp_Customer@odata.bind": `/accounts(${accountId})`,
      })
    );

  return (
    <>
      <RelatedSection
        title="Impacts"
        what="impact"
        state={impacts.state}
        count={impacts.items.length}
        onAdd={canAdd ? () => setAdding(true) : undefined}
      >
        {impacts.items.map((i) => (
          <RelatedRow
            key={i.tdvsp_impactid}
            name={i.tdvsp_name}
            onOpen={() => i.tdvsp_impactid && openRecord({ type: "impact", id: i.tdvsp_impactid })}
            aside={i.tdvsp_date && <RowDate date={i.tdvsp_date} />}
          />
        ))}
      </RelatedSection>
      <AddDialog
        title={`Add Impact to ${accountName}`}
        open={adding}
        saving={saving}
        canSave={!!form.tdvsp_name}
        onSave={handleAdd}
        onClose={() => setAdding(false)}
      >
        <Field label="Name" required>
          <Input value={form.tdvsp_name} onChange={(_, d) => setForm({ ...form, tdvsp_name: d.value })} />
        </Field>
        <Field label="Date">
          <Input type="date" value={form.tdvsp_date} onChange={(_, d) => setForm({ ...form, tdvsp_date: d.value })} />
        </Field>
        <Field label="Description">
          <Textarea value={form.tdvsp_description} onChange={(_, d) => setForm({ ...form, tdvsp_description: d.value })} rows={3} />
        </Field>
      </AddDialog>
    </>
  );
};

const emptyMeeting = { tdvsp_name: "", tdvsp_date: "", tdvsp_summary: "" };
const MAX_SUMMARY_LENGTH = 5000;

const MeetingsSection: React.FC<SectionProps> = ({ accountId, accountName, canAdd }) => {
  const { openRecord } = useRecordPanel();
  const meetings = useRelated(getMeetingSummariesByAccount, accountId, "meeting", "meetings");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyMeeting);
  const { saving, add } = useAddRecord("meeting", "meeting summary", () => {
    setAdding(false);
    setForm(emptyMeeting);
  });

  const handleAdd = () =>
    add(() =>
      createMeetingSummary({
        tdvsp_name: form.tdvsp_name,
        tdvsp_date: form.tdvsp_date || undefined,
        tdvsp_summary: form.tdvsp_summary || undefined,
        "tdvsp_Account@odata.bind": `/accounts(${accountId})`,
      })
    );

  return (
    <>
      <RelatedSection
        title="Meetings"
        what="meeting"
        state={meetings.state}
        count={meetings.items.length}
        onAdd={canAdd ? () => setAdding(true) : undefined}
      >
        {meetings.items.map((m) => (
          <RelatedRow
            key={m.tdvsp_meetingsummaryid}
            name={m.tdvsp_name}
            onOpen={() => m.tdvsp_meetingsummaryid && openRecord({ type: "meeting", id: m.tdvsp_meetingsummaryid })}
            aside={m.tdvsp_date && <RowDate date={m.tdvsp_date} />}
          />
        ))}
      </RelatedSection>
      <AddDialog
        title={`Add Meeting to ${accountName}`}
        open={adding}
        saving={saving}
        canSave={!!form.tdvsp_name}
        onSave={handleAdd}
        onClose={() => setAdding(false)}
      >
        <Field label="Name" required>
          <Input
            value={form.tdvsp_name}
            onChange={(_, d) => setForm({ ...form, tdvsp_name: d.value })}
            placeholder="Meeting title or name"
          />
        </Field>
        <Field label="Date">
          <Input type="date" value={form.tdvsp_date} onChange={(_, d) => setForm({ ...form, tdvsp_date: d.value })} />
        </Field>
        <Field label="Summary" hint={`${form.tdvsp_summary.length} / ${MAX_SUMMARY_LENGTH}`}>
          <Textarea
            value={form.tdvsp_summary}
            onChange={(_, d) => setForm({ ...form, tdvsp_summary: d.value })}
            placeholder="Enter meeting summary..."
            rows={8}
            resize="vertical"
            maxLength={MAX_SUMMARY_LENGTH}
          />
        </Field>
      </AddDialog>
    </>
  );
};

// ─── The panel ──────────────────────────────────────────────────────────────

export const AccountPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const styles = useStyles();
  const accounts = useAccounts();
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getAccount(id)
      .then((loaded) => {
        if (current) setAccount(loaded);
      })
      .catch((err) => {
        console.error("Failed to load account:", err);
        if (current) setAccount(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [id]);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: AccountChanges, shown: Partial<Account>) => {
    await updateAccount(id, changes);
    setAccount((a) => (a ? { ...a, ...shown } : a));
    notifyDataChanged("account");
  };

  const inactive = account?.statecode === 1;

  // An account can't be its own parent
  const parentOptions: SelectOption[] = accounts
    .filter((a) => a.accountid && a.accountid !== id)
    .map((a) => ({ value: a.accountid!, label: a.name }));
  // Keep the current parent's name on show while the list loads, or if that account was deactivated
  const parent = account?.parentaccountid;
  if (parent && parent.accountid === account?._parentaccountid_value && !parentOptions.some((o) => o.value === parent.accountid)) {
    parentOptions.push({ value: parent.accountid, label: parent.name });
  }

  return (
    <RecordPanel
      kind="Account"
      title={account?.name ?? ""}
      loading={loading}
      missing={!loading && !account}
      wide
      onClose={onClose}
      onBack={onBack}
      actions={
        account &&
        !inactive && (
          <>
            <ParkButton id={id} name={account.name} entityType="account" route="/accounts" />
            <DeactivateButton
              id={id}
              name={account.name}
              what="account"
              deactivate={deactivateAccount}
              onDone={() => {
                notifyDataChanged("account");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {account && (
        <>
          {inactive && (
            <MessageBar intent="warning">
              <MessageBarBody>This account is deactivated, so it can't be changed here.</MessageBarBody>
            </MessageBar>
          )}
          <TextField
            label="Name"
            value={account.name}
            required
            prominent
            readOnly={inactive}
            onSave={(v) => save({ name: v }, { name: v })}
          />
          <FieldRow>
            <SelectField
              label="Parent account"
              value={account._parentaccountid_value ?? ""}
              options={parentOptions}
              clearable
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "parentaccountid@odata.bind": v ? `/accounts(${v})` : null },
                  { _parentaccountid_value: v || undefined }
                )
              }
            />
          </FieldRow>
          <div className={styles.related}>
            <div className={styles.relatedColumn}>
              <ContactsSection accountId={id} accountName={account.name} canAdd={!inactive} />
              <TasksSection accountId={id} accountName={account.name} canAdd={!inactive} />
            </div>
            <div className={styles.relatedColumn}>
              <IdeasSection accountId={id} accountName={account.name} canAdd={!inactive} />
              <ImpactsSection accountId={id} accountName={account.name} canAdd={!inactive} />
              <MeetingsSection accountId={id} accountName={account.name} canAdd={!inactive} />
            </div>
          </div>
          <PanelSection title="Notes">
            <NotesTimeline entityId={id} odataBindKey="objectid_account@odata.bind" entitySetPath="/accounts" />
          </PanelSection>
        </>
      )}
    </RecordPanel>
  );
};
