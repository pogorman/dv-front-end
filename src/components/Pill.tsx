import React from "react";
import {
  makeStyles,
  mergeClasses,
  tokens,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
} from "@fluentui/react-components";
import { ChevronDown12Regular } from "@fluentui/react-icons";
import { taskPriorityOrder } from "../types";
import {
  HIGH_PRIORITY,
  TOP_PRIORITY,
  priorityColors,
  priorityShortLabels,
  statusColors,
  statusShortLabels,
  taskStatusOrder,
} from "../utils/taskMeta";

const useStyles = makeStyles({
  pill: {
    display: "inline-flex",
    alignItems: "center",
    columnGap: "6px",
    height: "22px",
    paddingLeft: "8px",
    paddingRight: "8px",
    borderRadius: "11px",
    fontSize: "12px",
    fontWeight: 500,
    lineHeight: "1",
    whiteSpace: "nowrap",
    color: tokens.colorNeutralForeground1,
    backgroundColor: tokens.colorNeutralBackground3,
  },
  dot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  stop: {
    display: "inline-flex",
  },
  trigger: {
    display: "inline-flex",
    alignItems: "center",
    columnGap: "2px",
    paddingTop: "0",
    paddingBottom: "0",
    paddingLeft: "0",
    paddingRight: "4px",
    border: "none",
    borderRadius: "11px",
    backgroundColor: "transparent",
    color: tokens.colorNeutralForeground3,
    fontFamily: "inherit",
    cursor: "pointer",
    ":hover": {
      backgroundColor: tokens.colorNeutralBackground3Hover,
    },
    ":focus-visible": {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: "1px",
    },
    ":disabled": {
      cursor: "default",
    },
  },
});

export interface PillProps {
  label: string;
  /** Colour of the leading dot. Leave out for a plain pill. */
  dotColor?: string;
  /** Soft background, for values that should stand out */
  tint?: string;
  className?: string;
}

export const Pill: React.FC<PillProps> = ({ label, dotColor, tint, className }) => {
  const styles = useStyles();
  return (
    <span className={mergeClasses(styles.pill, className)} style={tint ? { backgroundColor: tint } : undefined}>
      {dotColor && <span className={styles.dot} style={{ backgroundColor: dotColor }} aria-hidden="true" />}
      {label}
    </span>
  );
};

export const StatusPill: React.FC<{ status: number }> = ({ status }) => (
  <Pill label={statusShortLabels[status] ?? "Unknown"} dotColor={statusColors[status]?.text} />
);

// Only High and Top priority get a tinted background, so they are the ones that catch the eye
export const PriorityPill: React.FC<{ priority: number }> = ({ priority }) => (
  <Pill
    label={priorityShortLabels[priority] ?? "Unknown"}
    dotColor={priorityColors[priority]?.text}
    tint={priority === TOP_PRIORITY || priority === HIGH_PRIORITY ? priorityColors[priority]?.bg : undefined}
  />
);

export interface ChoiceOption {
  value: number;
  label: string;
  dotColor?: string;
}

interface ChoicePillProps {
  /** What the value is, e.g. "Status". Read out with the current value. */
  label: string;
  value?: number | null;
  options: ChoiceOption[];
  onChange: (value: number) => void;
  renderValue: (value: number) => React.ReactNode;
  disabled?: boolean;
}

/** A pill that opens a menu to change its value, without opening the record. */
export const ChoicePill: React.FC<ChoicePillProps> = ({ label, value, options, onChange, renderValue, disabled }) => {
  const styles = useStyles();
  const current = options.find((o) => o.value === value);
  return (
    // Clicks and keys stay here so the row or tile underneath doesn't open
    <span className={styles.stop} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <button
            type="button"
            className={styles.trigger}
            aria-label={`${label}: ${current?.label ?? "not set"}. Change`}
            disabled={disabled}
          >
            {value != null && current ? renderValue(value) : <Pill label={`Set ${label.toLowerCase()}`} />}
            {!disabled && <ChevronDown12Regular aria-hidden="true" />}
          </button>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {options.map((o) => (
              <MenuItem
                key={o.value}
                icon={<span className={styles.dot} style={{ backgroundColor: o.dotColor ?? "transparent" }} />}
                secondaryContent={o.value === value ? "Current" : undefined}
                onClick={() => {
                  if (o.value !== value) onChange(o.value);
                }}
              >
                {o.label}
              </MenuItem>
            ))}
          </MenuList>
        </MenuPopover>
      </Menu>
    </span>
  );
};

const statusOptions: ChoiceOption[] = taskStatusOrder.map((s) => ({
  value: s,
  label: statusShortLabels[s],
  dotColor: statusColors[s].text,
}));

// Most urgent first in the menu
const priorityOptions: ChoiceOption[] = [...taskPriorityOrder].reverse().map((p) => ({
  value: p,
  label: priorityShortLabels[p],
  dotColor: priorityColors[p].text,
}));

interface ValueChoiceProps {
  value?: number | null;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export const StatusChoice: React.FC<ValueChoiceProps> = (props) => (
  <ChoicePill label="Status" options={statusOptions} renderValue={(v) => <StatusPill status={v} />} {...props} />
);

export const PriorityChoice: React.FC<ValueChoiceProps> = (props) => (
  <ChoicePill label="Priority" options={priorityOptions} renderValue={(v) => <PriorityPill priority={v} />} {...props} />
);
