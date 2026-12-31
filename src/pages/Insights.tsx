import React, { useMemo } from "react";
import { makeStyles, tokens } from "@fluentui/react-components";
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, LabelList } from "recharts";
import { ActionItem, taskPriorityOrder, taskTypeLabels, TaskType } from "../types";
import {
  COMPLETE_STATUS,
  HIGH_PRIORITY,
  IN_PROGRESS_STATUS,
  TOP_PRIORITY,
  priorityColors,
  priorityShortLabels,
  statusColors,
  statusShortLabels,
  taskStatusOrder,
} from "../utils/taskMeta";

// Counts of tasks by status, priority, type and account.
// Status and priority keep their own colours (always with the name beside them).
// Type and account are plain counts, so they share the one accent colour.

const typeOrder: TaskType[] = [468510001, 468510000, 468510002];
const MAX_ACCOUNTS = 8;

const useStyles = makeStyles({
  container: {
    display: "flex",
    flexDirection: "column",
    rowGap: "16px",
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    columnGap: "16px",
    rowGap: "16px",
    "@media (max-width: 900px)": {
      gridTemplateColumns: "repeat(2, 1fr)",
    },
  },
  charts: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    columnGap: "16px",
    rowGap: "16px",
    "@media (max-width: 900px)": {
      gridTemplateColumns: "1fr",
    },
  },
  card: {
    display: "flex",
    flexDirection: "column",
    rowGap: "12px",
    paddingTop: "16px",
    paddingBottom: "16px",
    paddingLeft: "20px",
    paddingRight: "20px",
    borderRadius: "8px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
    minWidth: 0,
  },
  statLabel: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
  statValue: {
    fontSize: "28px",
    fontWeight: 700,
    lineHeight: "1.1",
    color: tokens.colorNeutralForeground1,
  },
  statNote: {
    fontSize: "12px",
    color: tokens.colorNeutralForeground3,
  },
  cardTitle: {
    marginTop: "0",
    marginBottom: "0",
    fontSize: "14px",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  donutRow: {
    display: "flex",
    alignItems: "center",
    columnGap: "24px",
  },
  legend: {
    display: "flex",
    flexDirection: "column",
    rowGap: "8px",
    flexGrow: 1,
    minWidth: 0,
  },
  legendRow: {
    display: "flex",
    alignItems: "center",
    columnGap: "8px",
    fontSize: "13px",
    color: tokens.colorNeutralForeground2,
  },
  legendDot: {
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  legendCount: {
    marginLeft: "auto",
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  empty: {
    fontSize: "13px",
    color: tokens.colorNeutralForeground3,
  },
});

interface BarDatum {
  label: string;
  count: number;
  color: string;
}

const CountBars: React.FC<{ data: BarDatum[]; labelWidth: number; unit: string }> = ({ data, labelWidth, unit }) => {
  const height = Math.max(data.length * 32 + 8, 104);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart layout="vertical" data={data} margin={{ top: 4, right: 32, left: 0, bottom: 4 }} barSize={16}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="label"
          width={labelWidth}
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: tokens.colorNeutralForeground2 }}
        />
        <RechartsTooltip
          cursor={{ fill: tokens.colorNeutralBackground3 }}
          contentStyle={{
            backgroundColor: tokens.colorNeutralBackground1,
            border: `1px solid ${tokens.colorNeutralStroke1}`,
            borderRadius: "6px",
            boxShadow: tokens.shadow8,
            fontSize: "12px",
            padding: "6px 10px",
          }}
          itemStyle={{ color: tokens.colorNeutralForeground1 }}
          labelStyle={{ color: tokens.colorNeutralForeground3, marginBottom: "2px" }}
          formatter={(value: number) => [`${value}`, unit]}
        />
        <Bar dataKey="count" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((entry) => (
            <Cell key={entry.label} fill={entry.color} />
          ))}
          <LabelList dataKey="count" position="right" fill={tokens.colorNeutralForeground2} fontSize={12} fontWeight={600} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

export const Insights: React.FC<{ items: ActionItem[] }> = ({ items }) => {
  const styles = useStyles();

  const stats = useMemo(() => {
    const count = <K,>(keyOf: (t: ActionItem) => K | null | undefined) => {
      const map = new Map<K, number>();
      items.forEach((t) => {
        const key = keyOf(t);
        if (key != null) map.set(key, (map.get(key) ?? 0) + 1);
      });
      return map;
    };
    const total = items.length;
    const complete = items.filter((t) => t.tdvsp_taskstatus === COMPLETE_STATUS).length;
    return {
      total,
      complete,
      completionRate: total > 0 ? Math.round((complete / total) * 100) : 0,
      inProgress: items.filter((t) => t.tdvsp_taskstatus === IN_PROGRESS_STATUS).length,
      urgent: items.filter((t) => t.tdvsp_priority === TOP_PRIORITY || t.tdvsp_priority === HIGH_PRIORITY).length,
      byStatus: count((t) => t.tdvsp_taskstatus),
      byPriority: count((t) => t.tdvsp_priority),
      byType: count((t) => t.tdvsp_tasktype),
      byAccount: count((t) => t.tdvsp_Customer?.name ?? "No account"),
    };
  }, [items]);

  const accent = tokens.colorBrandBackground;
  const statusData = taskStatusOrder
    .map((s) => ({ status: s, count: stats.byStatus.get(s) ?? 0 }))
    .filter((s) => s.count > 0);
  const statusTotal = statusData.reduce((sum, s) => sum + s.count, 0);
  const priorityData: BarDatum[] = taskPriorityOrder.map((p) => ({
    label: priorityShortLabels[p],
    count: stats.byPriority.get(p) ?? 0,
    color: priorityColors[p].text,
  }));
  const typeData: BarDatum[] = typeOrder.map((t) => ({
    label: taskTypeLabels[t],
    count: stats.byType.get(t) ?? 0,
    color: accent,
  }));
  const accountData: BarDatum[] = Array.from(stats.byAccount.entries())
    .map(([label, count]) => ({ label, count, color: accent }))
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_ACCOUNTS);

  const circumference = 2 * Math.PI * 40;
  // A small gap of card colour between ring segments keeps neighbours apart
  const gap = statusData.length > 1 ? 1.5 : 0;
  let offset = 0;

  return (
    <div className={styles.container}>
      <div className={styles.stats}>
        <div className={styles.card}>
          <span className={styles.statLabel}>Tasks</span>
          <span className={styles.statValue}>{stats.total}</span>
          <span className={styles.statNote}>active, all types</span>
        </div>
        <div className={styles.card}>
          <span className={styles.statLabel}>Complete</span>
          <span className={styles.statValue}>{stats.completionRate}%</span>
          <span className={styles.statNote}>
            {stats.complete} of {stats.total}
          </span>
        </div>
        <div className={styles.card}>
          <span className={styles.statLabel}>In progress</span>
          <span className={styles.statValue}>{stats.inProgress}</span>
          <span className={styles.statNote}>being worked on now</span>
        </div>
        <div className={styles.card}>
          <span className={styles.statLabel}>High or top priority</span>
          <span className={styles.statValue}>{stats.urgent}</span>
          <span className={styles.statNote}>including completed ones</span>
        </div>
      </div>

      <div className={styles.charts}>
        <section className={styles.card} aria-labelledby="insights-status">
          <h2 className={styles.cardTitle} id="insights-status">
            Status
          </h2>
          {statusTotal === 0 ? (
            <span className={styles.empty}>No tasks have a status yet.</span>
          ) : (
            <div className={styles.donutRow}>
              <svg viewBox="0 0 100 100" width="140" height="140" style={{ flexShrink: 0 }} role="img" aria-label={`${statusTotal} tasks by status`}>
                <circle cx="50" cy="50" r="40" fill="none" strokeWidth="11" style={{ stroke: tokens.colorNeutralBackground3 }} />
                {statusData.map((seg) => {
                  const length = (seg.count / statusTotal) * circumference;
                  const start = offset;
                  offset += length;
                  return (
                    <circle
                      key={seg.status}
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke={statusColors[seg.status].text}
                      strokeWidth="11"
                      strokeDasharray={`${Math.max(length - gap, 0.5)} ${circumference}`}
                      strokeDashoffset={-start}
                      transform="rotate(-90 50 50)"
                    />
                  );
                })}
                <text x="50" y="49" textAnchor="middle" fontSize="20" fontWeight="700" style={{ fill: tokens.colorNeutralForeground1 }}>
                  {statusTotal}
                </text>
                <text x="50" y="61" textAnchor="middle" fontSize="8.5" style={{ fill: tokens.colorNeutralForeground3 }}>
                  tasks
                </text>
              </svg>
              <div className={styles.legend}>
                {statusData.map((seg) => (
                  <div key={seg.status} className={styles.legendRow}>
                    <span className={styles.legendDot} style={{ backgroundColor: statusColors[seg.status].text }} />
                    <span>{statusShortLabels[seg.status]}</span>
                    <span className={styles.legendCount}>{seg.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className={styles.card} aria-labelledby="insights-priority">
          <h2 className={styles.cardTitle} id="insights-priority">
            Priority
          </h2>
          <CountBars data={priorityData} labelWidth={96} unit="tasks" />
        </section>

        <section className={styles.card} aria-labelledby="insights-type">
          <h2 className={styles.cardTitle} id="insights-type">
            Task type
          </h2>
          <CountBars data={typeData} labelWidth={96} unit="tasks" />
        </section>

        <section className={styles.card} aria-labelledby="insights-account">
          <h2 className={styles.cardTitle} id="insights-account">
            Tasks by account
          </h2>
          {accountData.length === 0 ? (
            <span className={styles.empty}>No tasks yet.</span>
          ) : (
            <CountBars data={accountData} labelWidth={140} unit="tasks" />
          )}
        </section>
      </div>
    </div>
  );
};
