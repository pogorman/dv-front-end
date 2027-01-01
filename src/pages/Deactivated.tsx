import React, { useState } from "react";
import { Button, Link, Spinner, makeStyles, tokens } from "@fluentui/react-components";
import { RecordType, useRecordPanel } from "../context/RecordPanelContext";
import { LoadFailed } from "../components/LoadFailed";
import { RecordKind, RecordTypeMap, recordTypes, records } from "../data/records";
import { UseList, useList } from "../hooks/useList";
import { useRecordState } from "../hooks/useRecordState";

// Every deactivated record, whatever its kind, with a way to bring it back.

const useStyles = makeStyles({
  page: {
    display: "flex",
    flexDirection: "column",
    rowGap: "16px",
    maxWidth: "880px",
  },
  intro: {
    fontSize: "14px",
    color: tokens.colorNeutralForeground2,
  },
  centered: {
    display: "flex",
    justifyContent: "center",
    paddingTop: "48px",
    paddingBottom: "48px",
  },
  empty: {
    display: "flex",
    flexDirection: "column",
    rowGap: "4px",
    paddingTop: "24px",
    paddingBottom: "24px",
    paddingLeft: "20px",
    paddingRight: "20px",
    borderRadius: "8px",
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  emptyTitle: {
    fontSize: "16px",
    fontWeight: 600,
  },
  emptyBody: {
    fontSize: "14px",
    color: tokens.colorNeutralForeground3,
  },
  section: {
    borderRadius: "8px",
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    backgroundColor: tokens.colorNeutralBackground1,
    overflow: "hidden",
  },
  sectionTitle: {
    marginTop: "0",
    marginBottom: "0",
    paddingTop: "12px",
    paddingBottom: "12px",
    paddingLeft: "16px",
    paddingRight: "16px",
    fontSize: "14px",
    fontWeight: 600,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  count: {
    marginLeft: "8px",
    fontWeight: 400,
    color: tokens.colorNeutralForeground3,
  },
  list: {
    listStyleType: "none",
    marginTop: "0",
    marginBottom: "0",
    paddingLeft: "0",
  },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: "12px",
    minHeight: "44px",
    paddingLeft: "16px",
    paddingRight: "12px",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    ":last-child": {
      borderBottom: "none",
    },
  },
  name: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    textAlign: "left",
  },
  failedNote: {
    paddingTop: "12px",
    paddingBottom: "12px",
    paddingLeft: "16px",
    paddingRight: "16px",
    fontSize: "14px",
    color: tokens.colorNeutralForeground3,
  },
});

interface SectionProps<K extends RecordType> {
  type: K;
  list: UseList<RecordTypeMap[K]>;
}

function Section<K extends RecordType>({ type, list }: SectionProps<K>) {
  const styles = useStyles();
  const { openRecord } = useRecordPanel();
  const { restore } = useRecordState();
  const [restoring, setRestoring] = useState<string | null>(null);
  const kind = records[type] as RecordKind<RecordTypeMap[K]>;

  const onRestore = async (id: string) => {
    setRestoring(id);
    await restore(type, id);
    setRestoring(null);
  };

  if (list.failed && list.items.length === 0) {
    return (
      <section className={styles.section} aria-label={kind.plural}>
        <h2 className={styles.sectionTitle}>{kind.plural}</h2>
        <div className={styles.failedNote}>
          The deactivated {kind.plural.toLowerCase()} couldn't be loaded.{" "}
          <Link as="button" onClick={() => list.reload()}>
            Try again
          </Link>
        </div>
      </section>
    );
  }
  if (list.items.length === 0) return null;

  return (
    <section className={styles.section} aria-label={kind.plural}>
      <h2 className={styles.sectionTitle}>
        {kind.plural}
        <span className={styles.count}>{list.items.length}</span>
      </h2>
      <ul className={styles.list}>
        {list.items.map((item) => {
          const id = kind.idOf(item);
          if (!id) return null;
          const name = kind.nameOf(item) || "(no name)";
          return (
            <li key={id} className={styles.row}>
              <Link as="button" className={styles.name} title={name} onClick={() => openRecord({ type, id })}>
                {name}
              </Link>
              <Button
                size="small"
                disabled={restoring === id}
                aria-label={`Restore ${name}`}
                onClick={() => onRestore(id)}
              >
                {restoring === id ? "Restoring…" : "Restore"}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export const Deactivated: React.FC = () => {
  const styles = useStyles();
  const lists = {
    task: useList(records.task.inactive),
    idea: useList(records.idea.inactive),
    project: useList(records.project.inactive),
    meeting: useList(records.meeting.inactive),
    impact: useList(records.impact.inactive),
    account: useList(records.account.inactive),
    contact: useList(records.contact.inactive),
  };
  const all = recordTypes.map((type) => lists[type]);
  const loading = all.some((l) => l.loading);
  const allFailed = all.every((l) => l.failed && l.items.length === 0);
  const isEmpty = !loading && all.every((l) => !l.failed && l.items.length === 0);

  return (
    <div className={styles.page}>
      <span className={styles.intro}>
        Deactivating a record hides it without deleting it. Restore one here to bring it back where it was.
      </span>
      {loading ? (
        <div className={styles.centered}>
          <Spinner label="Loading deactivated records..." />
        </div>
      ) : allFailed ? (
        <LoadFailed what="deactivated records" onRetry={() => all.forEach((l) => l.reload())} />
      ) : isEmpty ? (
        <div className={styles.empty}>
          <span className={styles.emptyTitle}>Nothing is deactivated</span>
          <span className={styles.emptyBody}>A record you deactivate will be listed here.</span>
        </div>
      ) : (
        <>
          <Section type="task" list={lists.task} />
          <Section type="idea" list={lists.idea} />
          <Section type="project" list={lists.project} />
          <Section type="meeting" list={lists.meeting} />
          <Section type="impact" list={lists.impact} />
          <Section type="account" list={lists.account} />
          <Section type="contact" list={lists.contact} />
        </>
      )}
    </div>
  );
};
