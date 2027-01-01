import React from "react";
import { Button, MessageBar, MessageBarActions, MessageBarBody, makeStyles, tokens } from "@fluentui/react-components";

// What a page shows when its list can't be loaded, so a failed load never looks like an empty list.

const useStyles = makeStyles({
  failed: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    rowGap: "8px",
    paddingTop: "48px",
    paddingBottom: "48px",
    textAlign: "center",
  },
  title: {
    fontSize: "16px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  body: {
    fontSize: "14px",
    color: tokens.colorNeutralForeground3,
    marginBottom: "8px",
  },
  bar: {
    marginBottom: "12px",
  },
});

interface LoadFailedProps {
  /** Plural, lower case: "tasks" */
  what: string;
  onRetry: () => void;
}

/** Nothing could be loaded at all. */
export const LoadFailed: React.FC<LoadFailedProps> = ({ what, onRetry }) => {
  const styles = useStyles();
  return (
    <div className={styles.failed} role="alert">
      <span className={styles.title}>The {what} couldn't be loaded</span>
      <span className={styles.body}>Check your connection, then try again.</span>
      <Button appearance="primary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
};

/** The list is on screen from an earlier load, but the latest refresh failed. */
export const RefreshFailed: React.FC<LoadFailedProps> = ({ what, onRetry }) => {
  const styles = useStyles();
  return (
    <MessageBar intent="warning" className={styles.bar}>
      <MessageBarBody>The {what} couldn't be refreshed. You're seeing what was loaded earlier.</MessageBarBody>
      <MessageBarActions>
        <Button size="small" onClick={onRetry}>
          Try again
        </Button>
      </MessageBarActions>
    </MessageBar>
  );
};
