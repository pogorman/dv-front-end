import React, { useEffect, useState } from "react";
import { MessageBar, MessageBarBody } from "@fluentui/react-components";
import {
  ActionItem,
  TaskPriority,
  TaskStatus,
  TaskType,
  taskPriorityLabels,
  taskPriorityOrder,
  taskStatusLabels,
  taskTypeLabels,
} from "../types";
import { deactivateActionItem, getActionItem, updateActionItem } from "../services/dataverseService";
import {
  DateField,
  FieldRow,
  PanelSection,
  ReadOnlyField,
  RecordPanel,
  SelectField,
  SelectOption,
  TextField,
} from "../components/RecordPanel";
import { DeactivateButton, ParkButton } from "../components/PanelActions";
import { NotesTimeline } from "../components/NotesTimeline";
import { notifyDataChanged } from "../context/RecordPanelContext";
import { useAccounts } from "../hooks/useLookups";
import { formatDate } from "../utils/formatDate";
import { taskStatusOrder } from "../utils/taskMeta";
import { PanelProps } from "./panelTypes";

const statusOptions: SelectOption[] = taskStatusOrder.map((s) => ({ value: String(s), label: taskStatusLabels[s] }));
const priorityOptions: SelectOption[] = taskPriorityOrder.map((p) => ({ value: String(p), label: taskPriorityLabels[p] }));
const typeOptions: SelectOption[] = (Object.keys(taskTypeLabels) as string[]).map((t) => ({
  value: t,
  label: taskTypeLabels[Number(t) as TaskType],
}));

type TaskChanges = Parameters<typeof updateActionItem>[1];

export const TaskPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const accounts = useAccounts();
  const [task, setTask] = useState<ActionItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getActionItem(id)
      .then((loaded) => {
        if (current) setTask(loaded);
      })
      .catch((err) => {
        console.error("Failed to load task:", err);
        if (current) setTask(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [id]);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: TaskChanges, shown: Partial<ActionItem>) => {
    await updateActionItem(id, changes);
    setTask((t) => (t ? { ...t, ...shown } : t));
    notifyDataChanged("task");
  };

  const inactive = task?.statecode === 1;
  const accountOptions: SelectOption[] = accounts.map((a) => ({ value: a.accountid!, label: a.name }));

  return (
    <RecordPanel
      kind="Task"
      title={task?.tdvsp_name ?? ""}
      loading={loading}
      missing={!loading && !task}
      onClose={onClose}
      onBack={onBack}
      actions={
        task &&
        !inactive && (
          <>
            <ParkButton id={id} name={task.tdvsp_name} entityType="actionitem" route="/tasks" />
            <DeactivateButton
              id={id}
              name={task.tdvsp_name}
              what="task"
              deactivate={deactivateActionItem}
              onDone={() => {
                notifyDataChanged("task");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {task && (
        <>
          {inactive && (
            <MessageBar intent="warning">
              <MessageBarBody>This task is deactivated, so it can't be changed here.</MessageBarBody>
            </MessageBar>
          )}
          <TextField
            label="Name"
            value={task.tdvsp_name}
            required
            prominent
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_name: v }, { tdvsp_name: v })}
          />
          <FieldRow>
            <SelectField
              label="Status"
              value={task.tdvsp_taskstatus != null ? String(task.tdvsp_taskstatus) : ""}
              options={statusOptions}
              placeholder="Not set"
              readOnly={inactive}
              onSave={(v) => save({ tdvsp_taskstatus: Number(v) }, { tdvsp_taskstatus: Number(v) as TaskStatus })}
            />
            <SelectField
              label="Priority"
              value={task.tdvsp_priority != null ? String(task.tdvsp_priority) : ""}
              options={priorityOptions}
              placeholder="Not set"
              readOnly={inactive}
              onSave={(v) => save({ tdvsp_priority: Number(v) }, { tdvsp_priority: Number(v) as TaskPriority })}
            />
            <DateField
              label="Date"
              value={task.tdvsp_date ? task.tdvsp_date.split("T")[0] : ""}
              required
              readOnly={inactive}
              onSave={(v) => save({ tdvsp_date: v }, { tdvsp_date: v })}
            />
            <SelectField
              label="Type"
              value={task.tdvsp_tasktype != null ? String(task.tdvsp_tasktype) : ""}
              options={typeOptions}
              placeholder="Not set"
              readOnly={inactive}
              onSave={(v) => save({ tdvsp_tasktype: Number(v) }, { tdvsp_tasktype: Number(v) as TaskType })}
            />
            <SelectField
              label="Account"
              value={task._tdvsp_customer_value ?? ""}
              options={accountOptions}
              clearable
              readOnly={inactive}
              fallbackLabel={task.tdvsp_Customer?.accountid === task._tdvsp_customer_value ? task.tdvsp_Customer?.name : undefined}
              onSave={(v) =>
                save(
                  { "tdvsp_Customer@odata.bind": v ? `/accounts(${v})` : null },
                  { _tdvsp_customer_value: v || undefined }
                )
              }
            />
            <ReadOnlyField label="Created">{task.createdon ? formatDate(task.createdon) : "Unknown"}</ReadOnlyField>
          </FieldRow>
          <TextField
            label="Description"
            value={task.tdvsp_description ?? ""}
            multiline
            placeholder="Add details about this task"
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_description: v || null }, { tdvsp_description: v })}
          />
          <PanelSection title="Notes">
            <NotesTimeline
              entityId={id}
              odataBindKey="objectid_tdvsp_actionitem@odata.bind"
              entitySetPath="/tdvsp_actionitems"
            />
          </PanelSection>
        </>
      )}
    </RecordPanel>
  );
};
