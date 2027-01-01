import React, { useState } from "react";
import { Button, MessageBar, MessageBarActions, MessageBarBody } from "@fluentui/react-components";
import { RecordType } from "../context/RecordPanelContext";
import { records } from "../data/records";
import { useRecordState } from "../hooks/useRecordState";

interface DeactivatedNoticeProps {
  type: RecordType;
  id: string;
  /** Called once the record is active again, so the panel can unlock its fields */
  onRestored: () => void;
}

/** Shown at the top of a deactivated record's panel: why it is locked, and how to bring it back. */
export const DeactivatedNotice: React.FC<DeactivatedNoticeProps> = ({ type, id, onRestored }) => {
  const { restore } = useRecordState();
  const [working, setWorking] = useState(false);

  const onRestore = async () => {
    setWorking(true);
    const ok = await restore(type, id);
    setWorking(false);
    if (ok) onRestored();
  };

  return (
    <MessageBar intent="warning">
      <MessageBarBody>This {records[type].what} is deactivated, so it can't be changed here.</MessageBarBody>
      <MessageBarActions>
        <Button size="small" onClick={onRestore} disabled={working}>
          {working ? "Restoring…" : "Restore"}
        </Button>
      </MessageBarActions>
    </MessageBar>
  );
};
