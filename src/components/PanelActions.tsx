import React, { useState } from "react";
import { Button } from "@fluentui/react-components";
import { Archive20Regular, VehicleCar20Filled, VehicleCar20Regular } from "@fluentui/react-icons";
import { ConfirmDeactivateDialog } from "./ConfirmDeactivateDialog";
import { useNotification } from "../context/NotificationContext";
import { RecordType, notifyDataChanged, useDataChanged } from "../context/RecordPanelContext";
import { useRecordState } from "../hooks/useRecordState";
import {
  MAX_PARKED_ITEMS,
  ParkedEntityType,
  getParkedItems,
  isItemParked,
  parkItem,
  unparkItem,
} from "../utils/parkingLot";

// Header buttons shared by the record panels.

interface ParkButtonProps {
  id: string;
  name: string;
  entityType: ParkedEntityType;
  route: string;
}

/** Adds the record to, or takes it off, the parking lot on My Board. */
export const ParkButton: React.FC<ParkButtonProps> = ({ id, name, entityType, route }) => {
  const { notify } = useNotification();
  const [parked, setParked] = useState(() => isItemParked(id));
  useDataChanged(["parking"], () => setParked(isItemParked(id)));

  const toggle = () => {
    if (parked) {
      unparkItem(id);
      notify("Removed from the parking lot");
    } else if (getParkedItems().length >= MAX_PARKED_ITEMS) {
      notify("The parking lot is full", `It holds ${MAX_PARKED_ITEMS} items. Remove one on My Board first.`, "warning");
      return;
    } else {
      parkItem({ id, name, entityType, route });
      notify("Parked", "It's in the parking lot on My Board.");
    }
    notifyDataChanged("parking");
  };

  return (
    <Button appearance="subtle" icon={parked ? <VehicleCar20Filled /> : <VehicleCar20Regular />} onClick={toggle}>
      {parked ? "Unpark" : "Park"}
    </Button>
  );
};

interface DeactivateButtonProps {
  /** The record's id and name, shown in the confirmation */
  id: string;
  name: string;
  /** The kind of record. It is also the word used in the messages, e.g. "task". */
  what: RecordType;
  deactivate: (id: string) => Promise<void>;
  /** Called after the record is deactivated, to close the panel and refresh lists */
  onDone: () => void;
}

/** Deactivate with an "Are you sure?" step. The message afterwards offers Undo. */
export const DeactivateButton: React.FC<DeactivateButtonProps> = ({ id, name, what, deactivate, onDone }) => {
  const { notify } = useNotification();
  const { announceDeactivated } = useRecordState();
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);

  const confirm = async () => {
    setWorking(true);
    try {
      await deactivate(id);
      unparkItem(id);
      notifyDataChanged("parking");
      announceDeactivated(what, id);
      setAsking(false);
      onDone();
    } catch (err) {
      console.error(`Failed to deactivate ${what}:`, err);
      notify(`Couldn't deactivate the ${what}`, "Nothing was changed. Try again.", "error");
      setAsking(false);
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <Button appearance="subtle" icon={<Archive20Regular />} onClick={() => setAsking(true)}>
        Deactivate
      </Button>
      <ConfirmDeactivateDialog
        target={asking ? { id, name } : null}
        saving={working}
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </>
  );
};
