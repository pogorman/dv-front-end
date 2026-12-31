import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  OverlayDrawer,
  DrawerHeader,
  DrawerBody,
  Button,
  Field,
  Input,
  Textarea,
  Dropdown,
  Option,
  Spinner,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { ArrowLeft20Regular, Dismiss20Regular } from "@fluentui/react-icons";
import { useNotification } from "../context/NotificationContext";

// ─── Saving ─────────────────────────────────────────────────────────────────
// Each field saves itself. The panel counts saves in flight to show "Saving…" / "Saved",
// and a failed save puts the old value back and says so.

type SaveResult = Promise<void> | void;

interface SaveTracker {
  run: (save: () => SaveResult, what: string) => Promise<boolean>;
}

const SaveContext = createContext<SaveTracker>({
  run: async (save) => {
    await save();
    return true;
  },
});

const useStyles = makeStyles({
  header: {
    display: "flex",
    alignItems: "center",
    columnGap: "8px",
    minHeight: "32px",
  },
  kind: {
    fontSize: "13px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground2,
  },
  saveState: {
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
    marginRight: "auto",
  },
  actions: {
    display: "flex",
    alignItems: "center",
    columnGap: "4px",
  },
  body: {
    display: "flex",
    flexDirection: "column",
    rowGap: "16px",
    paddingBottom: "24px",
  },
  centered: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    rowGap: "8px",
    paddingTop: "48px",
    color: tokens.colorNeutralForeground3,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    columnGap: "16px",
    rowGap: "16px",
    "@media (max-width: 600px)": {
      gridTemplateColumns: "1fr",
    },
  },
  sectionTitle: {
    fontSize: "14px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
    marginTop: "8px",
    marginBottom: "0",
  },
  readOnlyValue: {
    display: "block",
    minHeight: "32px",
    paddingTop: "6px",
    fontSize: "14px",
    color: tokens.colorNeutralForeground1,
  },
  nameInput: {
    width: "100%",
    fontWeight: 600,
  },
  full: {
    width: "100%",
  },
});

export interface RecordPanelProps {
  /** What kind of record this is, e.g. "Task" */
  kind: string;
  /** The record's name, read out as the panel's name */
  title: string;
  loading?: boolean;
  /** True when the record could not be loaded */
  missing?: boolean;
  /** Extra width, for records that show related lists */
  wide?: boolean;
  onClose: () => void;
  /** Shown as a Back button when the panel was opened from another record */
  onBack?: () => void;
  /** Buttons for the header, e.g. Deactivate */
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

/** The side panel a record opens in. Its fields save as they are changed. */
export const RecordPanel: React.FC<RecordPanelProps> = ({
  kind,
  title,
  loading,
  missing,
  wide,
  onClose,
  onBack,
  actions,
  children,
}) => {
  const styles = useStyles();
  const { notify } = useNotification();
  const [pending, setPending] = useState(0);
  const [hasSaved, setHasSaved] = useState(false);

  const run = useCallback(
    async (save: () => SaveResult, what: string) => {
      setPending((n) => n + 1);
      try {
        await save();
        setHasSaved(true);
        return true;
      } catch (err) {
        console.error(`Failed to save ${what}:`, err);
        notify(`Couldn't save ${what.toLowerCase()}`, "The change was undone. Try again.", "error");
        return false;
      } finally {
        setPending((n) => n - 1);
      }
    },
    [notify]
  );

  const saveState = pending > 0 ? "Saving…" : hasSaved ? "Saved" : "";

  return (
    <OverlayDrawer
      open
      position="end"
      size={wide ? "large" : "medium"}
      aria-label={title ? `${kind}: ${title}` : kind}
      onOpenChange={(_, data) => {
        if (!data.open) onClose();
      }}
    >
      <DrawerHeader>
        <div className={styles.header}>
          {onBack && (
            <Button appearance="subtle" icon={<ArrowLeft20Regular />} onClick={onBack}>
              Back
            </Button>
          )}
          <span className={styles.kind}>{kind}</span>
          <span className={styles.saveState} aria-live="polite">
            {saveState}
          </span>
          <div className={styles.actions}>
            {!loading && !missing && actions}
            <Button appearance="subtle" icon={<Dismiss20Regular />} aria-label="Close" onClick={onClose} />
          </div>
        </div>
      </DrawerHeader>
      <DrawerBody>
        {loading ? (
          <div className={styles.centered}>
            <Spinner size="small" label={`Opening ${kind.toLowerCase()}…`} />
          </div>
        ) : missing ? (
          <div className={styles.centered}>
            <Text weight="semibold">This {kind.toLowerCase()} couldn't be opened</Text>
            <Text size={200}>It may have been deleted, or the connection dropped. Close this panel and try again.</Text>
          </div>
        ) : (
          <SaveContext.Provider value={{ run }}>
            <div className={styles.body}>{children}</div>
          </SaveContext.Provider>
        )}
      </DrawerBody>
    </OverlayDrawer>
  );
};

/** Two fields side by side (one per row on a narrow screen). */
export const FieldRow: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const styles = useStyles();
  return <div className={styles.grid}>{children}</div>;
};

export const PanelSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const styles = useStyles();
  return (
    <>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {children}
    </>
  );
};

export const ReadOnlyField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => {
  const styles = useStyles();
  return (
    <Field label={label}>
      <span className={styles.readOnlyValue}>{children}</span>
    </Field>
  );
};

// ─── Text and date ──────────────────────────────────────────────────────────

interface TextFieldProps {
  label: string;
  value: string;
  /** Save the new value. Throw to have the old value put back. */
  onSave: (value: string) => SaveResult;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  /** Larger text, for the record's name */
  prominent?: boolean;
  readOnly?: boolean;
  type?: "text" | "date" | "email" | "tel";
  /** Longest text the field takes. A long text field shows how much is used. */
  maxLength?: number;
}

/** Saves when you leave the field or press Enter. Escape puts back what was there. */
export const TextField: React.FC<TextFieldProps> = ({
  label,
  value,
  onSave,
  required,
  multiline,
  rows = 5,
  placeholder,
  prominent,
  readOnly,
  type = "text",
  maxLength,
}) => {
  const styles = useStyles();
  const tracker = useContext(SaveContext);
  // Dataverse sends null for an empty column; treat it as empty text
  const text = value ?? "";
  const [draft, setDraft] = useState(text);
  const [problem, setProblem] = useState<string | null>(null);
  const saved = useRef(text);

  // The record was reloaded or another field's save came back
  useEffect(() => {
    saved.current = text;
    setDraft(text);
  }, [text]);

  const commit = async () => {
    const next = multiline ? draft : draft.trim();
    if (next === saved.current) {
      setDraft(next);
      return;
    }
    if (required && !next.trim()) {
      setProblem(`${label} can't be empty`);
      setDraft(saved.current);
      return;
    }
    setProblem(null);
    const previous = saved.current;
    saved.current = next;
    setDraft(next);
    const ok = await tracker.run(() => onSave(next), label);
    if (!ok) {
      saved.current = previous;
      setDraft(previous);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Escape" && draft !== saved.current) {
      // Undo the edit instead of closing the panel
      e.stopPropagation();
      setDraft(saved.current);
      setProblem(null);
    } else if (e.key === "Enter" && !multiline) {
      e.currentTarget.blur();
    }
  };

  return (
    <Field
      label={label}
      required={required}
      validationMessage={problem ?? undefined}
      validationState={problem ? "error" : "none"}
      hint={multiline && maxLength && !readOnly ? `${draft.length} of ${maxLength} characters` : undefined}
    >
      {multiline ? (
        <Textarea
          className={styles.full}
          value={draft}
          rows={rows}
          resize="vertical"
          placeholder={placeholder}
          readOnly={readOnly}
          maxLength={maxLength}
          onChange={(_, d) => setDraft(d.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
        />
      ) : (
        <Input
          className={prominent ? styles.nameInput : styles.full}
          size={prominent ? "large" : "medium"}
          type={type}
          value={draft}
          placeholder={placeholder}
          readOnly={readOnly}
          maxLength={maxLength}
          onChange={(_, d) => setDraft(d.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
        />
      )}
    </Field>
  );
};

/** A date as YYYY-MM-DD, or "" for none. */
export const DateField: React.FC<Omit<TextFieldProps, "multiline" | "rows" | "type" | "prominent" | "placeholder">> = (props) => (
  <TextField {...props} type="date" />
);

// ─── Choices and lookups ────────────────────────────────────────────────────

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  label: string;
  /** The chosen option's value, or "" for none */
  value: string;
  options: SelectOption[];
  onSave: (value: string) => SaveResult;
  /** Adds a "None" choice that saves "" */
  clearable?: boolean;
  placeholder?: string;
  readOnly?: boolean;
  /**
   * Name to show when the chosen record is not among the options,
   * e.g. an account that has since been deactivated. Without it the field would look empty.
   */
  fallbackLabel?: string;
}

const NONE = "__none__";

/** Saves as soon as a choice is made. */
export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  options,
  onSave,
  clearable,
  placeholder = "None",
  readOnly,
  fallbackLabel,
}) => {
  const styles = useStyles();
  const tracker = useContext(SaveContext);
  const [current, setCurrent] = useState(value);

  useEffect(() => setCurrent(value), [value]);

  const choose = async (picked: string) => {
    const next = picked === NONE ? "" : picked;
    if (next === current) return;
    const previous = current;
    setCurrent(next);
    const ok = await tracker.run(() => onSave(next), label);
    if (!ok) setCurrent(previous);
  };

  // The fallback only stands in for the value the record was loaded with
  const currentLabel =
    options.find((o) => o.value === current)?.label ?? (current && current === value ? fallbackLabel ?? "" : "");

  return (
    <Field label={label}>
      <Dropdown
        className={styles.full}
        style={{ minWidth: 0 }}
        value={currentLabel}
        selectedOptions={current ? [current] : []}
        placeholder={placeholder}
        disabled={readOnly}
        onOptionSelect={(_, d) => {
          if (d.optionValue !== undefined) choose(d.optionValue);
        }}
      >
        {clearable && (
          <Option value={NONE} text="None">
            None
          </Option>
        )}
        {options.map((o) => (
          <Option key={o.value} value={o.value}>
            {o.label}
          </Option>
        ))}
      </Dropdown>
    </Field>
  );
};
