import React, { useEffect, useState } from "react";
import { MessageBar, MessageBarBody } from "@fluentui/react-components";
import { Impact } from "../types";
import { deactivateImpact, getImpact, updateImpact } from "../services/dataverseService";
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
import { useAccounts } from "../hooks/useLookups";
import { PanelProps } from "./panelTypes";

type ImpactChanges = Parameters<typeof updateImpact>[1];

export const ImpactPanel: React.FC<PanelProps> = ({ id, onClose, onBack }) => {
  const accounts = useAccounts();
  const [impact, setImpact] = useState<Impact | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    getImpact(id)
      .then((loaded) => {
        if (current) setImpact(loaded);
      })
      .catch((err) => {
        console.error("Failed to load impact:", err);
        if (current) setImpact(null);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [id]);

  // Save one field, keep the panel in step, and let open lists refresh
  const save = async (changes: ImpactChanges, shown: Partial<Impact>) => {
    await updateImpact(id, changes);
    setImpact((i) => (i ? { ...i, ...shown } : i));
    notifyDataChanged("impact");
  };

  const inactive = impact?.statecode === 1;
  const accountOptions: SelectOption[] = accounts.map((a) => ({ value: a.accountid!, label: a.name }));

  return (
    <RecordPanel
      kind="Impact"
      title={impact?.tdvsp_name ?? ""}
      loading={loading}
      missing={!loading && !impact}
      onClose={onClose}
      onBack={onBack}
      actions={
        impact &&
        !inactive && (
          <>
            <ParkButton id={id} name={impact.tdvsp_name} entityType="impact" route="/impacts" />
            <DeactivateButton
              id={id}
              name={impact.tdvsp_name}
              what="impact"
              deactivate={deactivateImpact}
              onDone={() => {
                notifyDataChanged("impact");
                onClose();
              }}
            />
          </>
        )
      }
    >
      {impact && (
        <>
          {inactive && (
            <MessageBar intent="warning">
              <MessageBarBody>This impact is deactivated, so it can't be changed here.</MessageBarBody>
            </MessageBar>
          )}
          <TextField
            label="Name"
            value={impact.tdvsp_name}
            required
            prominent
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_name: v }, { tdvsp_name: v })}
          />
          <FieldRow>
            <DateField
              label="Date"
              value={impact.tdvsp_date ? impact.tdvsp_date.split("T")[0] : ""}
              required
              readOnly={inactive}
              onSave={(v) => save({ tdvsp_date: v }, { tdvsp_date: v })}
            />
            <SelectField
              label="Account"
              value={impact._tdvsp_customer_value ?? ""}
              options={accountOptions}
              clearable
              fallbackLabel={impact.tdvsp_Customer?.name}
              readOnly={inactive}
              onSave={(v) =>
                save(
                  { "tdvsp_Customer@odata.bind": v ? `/accounts(${v})` : null },
                  { _tdvsp_customer_value: v || undefined }
                )
              }
            />
          </FieldRow>
          <TextField
            label="Description"
            value={impact.tdvsp_description ?? ""}
            multiline
            placeholder="Describe the impact"
            readOnly={inactive}
            onSave={(v) => save({ tdvsp_description: v || null }, { tdvsp_description: v })}
          />
        </>
      )}
    </RecordPanel>
  );
};
