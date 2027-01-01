import { useCallback } from "react";
import { useNotification } from "../context/NotificationContext";
import { RecordType, notifyDataChanged } from "../context/RecordPanelContext";
import { records } from "../data/records";

const capitalize = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Restoring a deactivated record, and the message that offers to undo a deactivation. */
export function useRecordState() {
  const { notify } = useNotification();

  /** Make a deactivated record active again. Resolves to whether it worked. */
  const restore = useCallback(
    async (type: RecordType, id: string): Promise<boolean> => {
      const { what, activate } = records[type];
      try {
        await activate(id);
        notifyDataChanged(type);
        notify(`${capitalize(what)} restored`);
        return true;
      } catch (err) {
        console.error(`Failed to restore ${what}:`, err);
        notify(`Couldn't restore the ${what}`, "Nothing was changed. Try again.", "error");
        return false;
      }
    },
    [notify]
  );

  /** Say that a record was deactivated, with Undo to bring it straight back. */
  const announceDeactivated = useCallback(
    (type: RecordType, id: string) => {
      notify(`${capitalize(records[type].what)} deactivated`, undefined, "success", {
        label: "Undo",
        onClick: () => {
          restore(type, id);
        },
      });
    },
    [notify, restore]
  );

  return { restore, announceDeactivated };
}
