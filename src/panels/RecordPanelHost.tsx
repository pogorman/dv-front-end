import React from "react";
import { RecordType, useRecordPanel } from "../context/RecordPanelContext";
import { PanelProps } from "./panelTypes";
import { TaskPanel } from "./TaskPanel";
import { IdeaPanel } from "./IdeaPanel";
import { ProjectPanel } from "./ProjectPanel";
import { MeetingPanel } from "./MeetingPanel";
import { ImpactPanel } from "./ImpactPanel";
import { AccountPanel } from "./AccountPanel";
import { ContactPanel } from "./ContactPanel";

const panels: Record<RecordType, React.FC<PanelProps>> = {
  task: TaskPanel,
  idea: IdeaPanel,
  project: ProjectPanel,
  meeting: MeetingPanel,
  impact: ImpactPanel,
  account: AccountPanel,
  contact: ContactPanel,
};

/** Shows the record on top of the stack in the side panel, whatever page is underneath. */
export const RecordPanelHost: React.FC = () => {
  const { stack, closeRecord, back } = useRecordPanel();
  const top = stack[stack.length - 1];
  if (!top) return null;
  const Panel = panels[top.type];
  return (
    <Panel
      key={`${top.type}:${top.id}`}
      id={top.id}
      onClose={closeRecord}
      onBack={stack.length > 1 ? back : undefined}
    />
  );
};
