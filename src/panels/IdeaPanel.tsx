import React, { useEffect, useState } from "react";
import { MessageBar, MessageBarBody } from "@fluentui/react-components";
import { Idea, IdeaCategory, TaskPriority, ideaCategoryLabels, taskPriorityLabels, taskPriorityOrder } from "../types";
import { deactivateIdea, getIdea, updateIdea } from "../services/dataverseService";
import { FieldRow, PanelSection, RecordPanel, SelectField, SelectOption, TextField } from "../components/RecordPanel";
import { DeactivateButton, ParkButton } from "../components/PanelActions";
import { NotesTimeline } from "../components/NotesTimeline";
import { notifyDataChanged } from "../context/RecordPanelContext";
import { useAccounts, useContacts, useProjects } from "../hooks/useLookups";
import { PanelProps } from "./panelTypes";

const categoryOptions: SelectOption[] = (Object.keys(ideaCategoryLabels) as string[]).map((c) => ({
  value: c,
  label: ideaCategoryLabels[Number(c) as IdeaCategory],
}));
const priorityOptions: SelectOption[] = taskPriorityOrder.map((p) => ({ value: String(p), label: taskPriorityLabels[p] }));

type IdeaChanges = Parameters<typeof updateIdea>[1];

export const IdeaPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const accounts = useAccounts();
  const contacts = useContacts();
  const projects = useProjects();
  const [idea, setIdea] = useState<Idea | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getIdea(id)
      .then((loaded) => {
        if (current) setIdea(loaded);
      })
      .catch((err) => {
        console.error("Failed to load idea:", err);
        if (current) setIdea(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [id]);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: IdeaChanges, shown: Partial<Idea>) => {
    await updateIdea(id, changes);
    setIdea((i) => (i ? { ...i, ...shown } : i));
    notifyDataChanged("idea");
  };

  const inactive = idea?.statecode === 1;
  const accountOptions: SelectOption[] = accounts.map((a) => ({ value: a.accountid!, label: a.name }));
  const contactOptions: SelectOption[] = contacts.map((c) => ({
    value: c.contactid!,
    label: [c.firstname, c.lastname].filter(Boolean).join(" "),
  }));
  const projectOptions: SelectOption[] = projects.map((p) => ({ value: p.tdvsp_projectid!, label: p.tdvsp_name }));

  return (
    <RecordPanel
      kind="Idea"
      title={idea?.tdvsp_name ?? ""}
      loading={loading}
      missing={!loading && !idea}
      onClose={onClose}
      onBack={onBack}
      actions={
        idea &&
        !inactive && (
          <>
            <ParkButton id={id} name={idea.tdvsp_name} entityType="idea" route="/ideas" />
            <DeactivateButton
              id={id}
              name={idea.tdvsp_name}
              what="idea"
              deactivate={deactivateIdea}
              onDone={() => {
                notifyDataChanged("idea");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {idea && (
        <>
          {inactive && (
            <MessageBar intent="warning">
              <MessageBarBody>This idea is deactivated, so it can't be changed here.</MessageBarBody>
            </MessageBar>
          )}
          <TextField
            label="Name"
            value={idea.tdvsp_name}
            required
            prominent
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_name: v }, { tdvsp_name: v })}
          />
          <FieldRow>
            <SelectField
              label="Category"
              value={idea.tdvsp_category != null ? String(idea.tdvsp_category) : ""}
              options={categoryOptions}
              placeholder="Not set"
              readOnly={inactive}
              onSave={(v) => {
                const category = Number(v) as IdeaCategory;
                return save({ tdvsp_category: category }, { tdvsp_category: category });
              }}
            />
            <SelectField
              label="Priority"
              value={idea.tdvsp_priority != null ? String(idea.tdvsp_priority) : ""}
              options={priorityOptions}
              placeholder="Not set"
              readOnly={inactive}
              onSave={(v) => {
                const priority = Number(v) as TaskPriority;
                return save({ tdvsp_priority: priority }, { tdvsp_priority: priority });
              }}
            />
            <SelectField
              label="Account"
              value={idea._tdvsp_account_value ?? ""}
              options={accountOptions}
              clearable
              fallbackLabel={idea.tdvsp_Account?.name}
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "tdvsp_Account@odata.bind": v ? `/accounts(${v})` : null },
                  { _tdvsp_account_value: v || undefined }
                )
              }
            />
            <SelectField
              label="Contact"
              value={idea._tdvsp_contact_value ?? ""}
              options={contactOptions}
              clearable
              fallbackLabel={[idea.tdvsp_Contact?.firstname, idea.tdvsp_Contact?.lastname].filter(Boolean).join(" ") || undefined}
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "tdvsp_Contact@odata.bind": v ? `/contacts(${v})` : null },
                  { _tdvsp_contact_value: v || undefined }
                )
              }
            />
            <SelectField
              label="Project"
              value={idea._tdvsp_project_value ?? ""}
              options={projectOptions}
              clearable
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "tdvsp_Project@odata.bind": v ? `/tdvsp_projects(${v})` : null },
                  { _tdvsp_project_value: v || undefined }
                )
              }
            />
          </FieldRow>
          <TextField
            label="Description"
            value={idea.tdvsp_description ?? ""}
            multiline
            placeholder="Describe the idea"
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_description: v || null }, { tdvsp_description: v })}
          />
          <PanelSection title="Notes">
            <NotesTimeline
              entityId={id}
              odataBindKey="objectid_tdvsp_idea@odata.bind"
              entitySetPath="/tdvsp_ideas"
            />
          </PanelSection>
        </>
      )}
    </RecordPanel>
  );
};
