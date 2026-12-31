import React, { useEffect, useState } from "react";
import { MessageBar, MessageBarBody } from "@fluentui/react-components";
import { Project } from "../types";
import { deactivateProject, getProject, updateProject } from "../services/dataverseService";
import { PanelSection, RecordPanel, SelectField, SelectOption, TextField } from "../components/RecordPanel";
import { DeactivateButton, ParkButton } from "../components/PanelActions";
import { NotesTimeline } from "../components/NotesTimeline";
import { notifyDataChanged } from "../context/RecordPanelContext";
import { useAccounts } from "../hooks/useLookups";
import { PanelProps } from "./panelTypes";

type ProjectChanges = Parameters<typeof updateProject>[1];

export const ProjectPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const accounts = useAccounts();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getProject(id)
      .then((loaded) => {
        if (current) setProject(loaded);
      })
      .catch((err) => {
        console.error("Failed to load project:", err);
        if (current) setProject(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [id]);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: ProjectChanges, shown: Partial<Project>) => {
    await updateProject(id, changes);
    setProject((p) => (p ? { ...p, ...shown } : p));
    notifyDataChanged("project");
  };

  const inactive = project?.statecode === 1;
  const accountOptions: SelectOption[] = accounts.map((a) => ({ value: a.accountid!, label: a.name }));

  return (
    <RecordPanel
      kind="Project"
      title={project?.tdvsp_name ?? ""}
      loading={loading}
      missing={!loading && !project}
      onClose={onClose}
      onBack={onBack}
      actions={
        project &&
        !inactive && (
          <>
            <ParkButton id={id} name={project.tdvsp_name} entityType="project" route="/projects" />
            <DeactivateButton
              id={id}
              name={project.tdvsp_name}
              what="project"
              deactivate={deactivateProject}
              onDone={() => {
                notifyDataChanged("project");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {project && (
        <>
          {inactive && (
            <MessageBar intent="warning">
              <MessageBarBody>This project is deactivated, so it can't be changed here.</MessageBarBody>
            </MessageBar>
          )}
          <TextField
            label="Name"
            value={project.tdvsp_name}
            required
            prominent
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_name: v }, { tdvsp_name: v })}
          />
          <SelectField
            label="Account"
            value={project._tdvsp_account_value ?? ""}
            options={accountOptions}
            clearable
            fallbackLabel={project.tdvsp_Account?.name}
            readOnly={inactive}
            onSave={(v) =>
              save(
                { "tdvsp_Account@odata.bind": v ? `/accounts(${v})` : null },
                { _tdvsp_account_value: v || undefined }
              )
            }
          />
          <TextField
            label="Description"
            value={project.tdvsp_description ?? ""}
            multiline
            placeholder="Add details about this project"
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_description: v || null }, { tdvsp_description: v })}
          />
          <PanelSection title="Notes">
            <NotesTimeline
              entityId={id}
              odataBindKey="objectid_tdvsp_project@odata.bind"
              entitySetPath="/tdvsp_projects"
            />
          </PanelSection>
        </>
      )}
    </RecordPanel>
  );
};
