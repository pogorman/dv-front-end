import React from "react";
import { MeetingSummary } from "../types";
import { deactivateMeetingSummary, updateMeetingSummary } from "../services/dataverseService";
import {
  DateField,
  FieldRow,
  RecordPanel,
  SelectField,
  SelectOption,
  TextField,
} from "../components/RecordPanel";
import { DeactivateButton, ParkButton } from "../components/PanelActions";
import { notifyDataChanged } from "../context/RecordPanelContext";
import { useAccounts, useProjects } from "../hooks/useLookups";
import { DeactivatedNotice } from "../components/DeactivatedNotice";
import { useRecord } from "../hooks/useRecord";
import { PanelProps } from "./panelTypes";

type MeetingChanges = Parameters<typeof updateMeetingSummary>[1];

export const MeetingPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const accounts = useAccounts();
  const projects = useProjects();
  const { record: meeting, setRecord: setMeeting, loading } = useRecord("meeting", id);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: MeetingChanges, shown: Partial<MeetingSummary>) => {
    await updateMeetingSummary(id, changes);
    setMeeting((m) => (m ? { ...m, ...shown } : m));
    notifyDataChanged("meeting");
  };

  const inactive = meeting?.statecode === 1;
  const accountOptions: SelectOption[] = accounts.map((a) => ({ value: a.accountid!, label: a.name }));
  const projectOptions: SelectOption[] = projects.map((p) => ({ value: p.tdvsp_projectid!, label: p.tdvsp_name }));

  return (
    <RecordPanel
      kind="Meeting"
      title={meeting?.tdvsp_name ?? ""}
      loading={loading}
      missing={!loading && !meeting}
      onClose={onClose}
      onBack={onBack}
      actions={
        meeting &&
        !inactive && (
          <>
            <ParkButton id={id} name={meeting.tdvsp_name} entityType="summary" route="/summaries" />
            <DeactivateButton
              id={id}
              name={meeting.tdvsp_name}
              what="meeting"
              deactivate={deactivateMeetingSummary}
              onDone={() => {
                notifyDataChanged("meeting");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {meeting && (
        <>
          {inactive && (
            <DeactivatedNotice
              type="meeting"
              id={id}
              onRestored={() => setMeeting((m) => (m ? { ...m, statecode: 0 } : m))}
            />
          )}
          <TextField
            label="Name"
            value={meeting.tdvsp_name}
            required
            prominent
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_name: v }, { tdvsp_name: v })}
          />
          <FieldRow>
            <DateField
              label="Date"
              value={meeting.tdvsp_date ? meeting.tdvsp_date.split("T")[0] : ""}
              readOnly={inactive}
              onSave={(v) => save({ tdvsp_date: v || null }, { tdvsp_date: v || undefined })}
            />
            <SelectField
              label="Account"
              value={meeting._tdvsp_account_value ?? ""}
              options={accountOptions}
              clearable
              fallbackLabel={meeting.tdvsp_Account?.name}
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "tdvsp_Account@odata.bind": v ? `/accounts(${v})` : null },
                  { _tdvsp_account_value: v || undefined }
                )
              }
            />
            <SelectField
              label="Project"
              value={meeting._tdvsp_project_value ?? ""}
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
            label="Summary"
            value={meeting.tdvsp_summary ?? ""}
            maxLength={5000}
            multiline
            rows={14}
            placeholder="What was discussed and decided"
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_summary: v || null }, { tdvsp_summary: v })}
          />
        </>
      )}
    </RecordPanel>
  );
};
