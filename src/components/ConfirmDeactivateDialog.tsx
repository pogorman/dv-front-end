import React from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Spinner,
} from "@fluentui/react-components";

export interface DeactivateTarget {
  id: string;
  name: string;
}

interface ConfirmDeactivateDialogProps {
  target: DeactivateTarget | null;
  saving: boolean;
  onConfirm: (id: string) => void;
  onCancel: () => void;
}

export const ConfirmDeactivateDialog: React.FC<ConfirmDeactivateDialogProps> = ({
  target,
  saving,
  onConfirm,
  onCancel,
}) => (
  <Dialog open={!!target} onOpenChange={(_, d) => { if (!d.open && !saving) onCancel(); }}>
    <DialogSurface>
      <DialogBody>
        <DialogTitle>Deactivate Record</DialogTitle>
        <DialogContent>
          Are you sure you want to deactivate <strong>{target?.name}</strong>?
        </DialogContent>
        <DialogActions>
          <Button appearance="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button appearance="primary" onClick={() => target && onConfirm(target.id)} disabled={saving}>
            {saving ? <><Spinner size="tiny" /> Deactivating...</> : "Deactivate"}
          </Button>
        </DialogActions>
      </DialogBody>
    </DialogSurface>
  </Dialog>
);
