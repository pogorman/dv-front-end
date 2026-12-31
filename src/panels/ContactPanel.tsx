import React, { useCallback, useEffect, useState } from "react";
import { Link, MessageBar, MessageBarBody, makeStyles, tokens } from "@fluentui/react-components";
import { Customer, Idea, ideaCategoryLabels } from "../types";
import { deactivateContact, getCustomer, getIdeasByContact, updateCustomer } from "../services/dataverseService";
import {
  FieldRow,
  PanelSection,
  RecordPanel,
  SelectField,
  SelectOption,
  TextField,
} from "../components/RecordPanel";
import { DeactivateButton, ParkButton } from "../components/PanelActions";
import { Pill } from "../components/Pill";
import { notifyDataChanged, useDataChanged, useRecordPanel } from "../context/RecordPanelContext";
import { useAccounts } from "../hooks/useLookups";
import { PanelProps } from "./panelTypes";

const useStyles = makeStyles({
  ideaList: {
    listStyleType: "none",
    marginTop: "0",
    marginBottom: "0",
    paddingLeft: "0",
  },
  ideaRow: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    columnGap: "12px",
    paddingTop: "8px",
    paddingBottom: "8px",
    ":first-child": {
      paddingTop: "0",
    },
    ":not(:first-child)": {
      borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    },
  },
  ideaName: {
    minWidth: 0,
    fontWeight: 600,
    textAlign: "left",
    overflowWrap: "anywhere",
  },
  // Sits at the end of the name's line and keeps its width
  ideaCategory: {
    flexShrink: 0,
  },
  // Loading, empty and failed lines
  note: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
});

type ContactChanges = Parameters<typeof updateCustomer>[1];

function fullName(contact: Customer): string {
  return [contact.firstname, contact.lastname].filter(Boolean).join(" ");
}

export const ContactPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const styles = useStyles();
  const accounts = useAccounts();
  const { openRecord } = useRecordPanel();
  const [contact, setContact] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  // null until the first load comes back
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [ideasFailed, setIdeasFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getCustomer(id)
      .then((loaded) => {
        if (current) setContact(loaded);
      })
      .catch((err) => {
        console.error("Failed to load contact:", err);
        if (current) setContact(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [id]);

  const loadIdeas = useCallback(async () => {
    try {
      setIdeas(await getIdeasByContact(id));
      setIdeasFailed(false);
    } catch (err) {
      console.error("Failed to load related ideas:", err);
      setIdeasFailed(true);
    }
  }, [id]);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas]);

  // An idea was added, renamed, moved to another contact or deactivated
  useDataChanged(["idea"], loadIdeas);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: ContactChanges, shown: Partial<Customer>) => {
    await updateCustomer(id, changes);
    setContact((c) => (c ? { ...c, ...shown } : c));
    notifyDataChanged("contact");
  };

  const inactive = contact?.statecode === 1;
  const name = contact ? fullName(contact) : "";

  const accountOptions: SelectOption[] = accounts.map((a) => ({ value: a.accountid!, label: a.name }));
  // The contact's own account still shows by name if it isn't in the list of active accounts
  const linkedAccount = contact?.parentcustomerid_account;
  if (
    linkedAccount &&
    linkedAccount.accountid === contact?._parentcustomerid_value &&
    !accountOptions.some((o) => o.value === linkedAccount.accountid)
  ) {
    accountOptions.push({ value: linkedAccount.accountid, label: linkedAccount.name });
  }

  return (
    <RecordPanel
      kind="Contact"
      title={name}
      loading={loading}
      missing={!loading && !contact}
      onClose={onClose}
      onBack={onBack}
      actions={
        contact &&
        !inactive && (
          <>
            <ParkButton id={id} name={name} entityType="contact" route="/contacts" />
            <DeactivateButton
              id={id}
              name={name}
              what="contact"
              deactivate={deactivateContact}
              onDone={() => {
                notifyDataChanged("contact");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {contact && (
        <>
          {inactive && (
            <MessageBar intent="warning">
              <MessageBarBody>This contact is deactivated, so it can't be changed here.</MessageBarBody>
            </MessageBar>
          )}
          <FieldRow>
            <TextField
              label="First name"
              value={contact.firstname ?? ""}
              prominent
              readOnly={inactive}
              onSave={(v) => save({ firstname: v }, { firstname: v })}
            />
            <TextField
              label="Last name"
              value={contact.lastname ?? ""}
              required
              prominent
              readOnly={inactive}
              onSave={(v) => save({ lastname: v }, { lastname: v })}
            />
          </FieldRow>
          <FieldRow>
            <TextField
              label="Job title"
              value={contact.jobtitle ?? ""}
              readOnly={inactive}
              onSave={(v) => save({ jobtitle: v }, { jobtitle: v })}
            />
            <SelectField
              label="Account"
              value={contact._parentcustomerid_value ?? ""}
              options={accountOptions}
              clearable
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "parentcustomerid_account@odata.bind": v ? `/accounts(${v})` : null },
                  { _parentcustomerid_value: v || undefined }
                )
              }
            />
            <TextField
              label="Email"
              type="email"
              value={contact.emailaddress1 ?? ""}
              readOnly={inactive}
              onSave={(v) => save({ emailaddress1: v }, { emailaddress1: v })}
            />
            <TextField
              label="Phone"
              type="tel"
              value={contact.telephone1 ?? ""}
              readOnly={inactive}
              onSave={(v) => save({ telephone1: v }, { telephone1: v })}
            />
          </FieldRow>
          <PanelSection title="Related ideas">
            {ideas === null ? (
              <span className={styles.note}>{ideasFailed ? "Couldn't load ideas" : "Loading…"}</span>
            ) : ideas.length === 0 ? (
              <span className={styles.note}>No ideas linked to this contact</span>
            ) : (
              <ul className={styles.ideaList}>
                {ideas.map((idea) => {
                  const category = idea.tdvsp_category ? ideaCategoryLabels[idea.tdvsp_category] : undefined;
                  return (
                    <li key={idea.tdvsp_ideaid} className={styles.ideaRow}>
                      <Link
                        as="button"
                        className={styles.ideaName}
                        onClick={() => idea.tdvsp_ideaid && openRecord({ type: "idea", id: idea.tdvsp_ideaid })}
                      >
                        {idea.tdvsp_name}
                      </Link>
                      {category && <Pill label={category} className={styles.ideaCategory} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </PanelSection>
        </>
      )}
    </RecordPanel>
  );
};
