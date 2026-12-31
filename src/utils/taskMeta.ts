import { TaskPriority, TaskStatus, TaskType } from "../types";

// Short names and colours for task status, priority and type.
// Every page reads these, so a value looks the same wherever it appears.

export interface BadgeColors {
  bg: string;
  text: string;
}

export const COMPLETE_STATUS: TaskStatus = 468510005;
export const IN_PROGRESS_STATUS: TaskStatus = 468510001;
export const DEFAULT_STATUS: TaskStatus = 468510000;
// Statuses where the next move is someone else's
export const WAITING_STATUSES: TaskStatus[] = [468510002, 468510003];
export const TOP_PRIORITY: TaskPriority = 468510002;
export const HIGH_PRIORITY: TaskPriority = 468510003;

export const WORK_TYPE: TaskType = 468510001;
export const PERSONAL_TYPE: TaskType = 468510000;
export const LEARNING_TYPE: TaskType = 468510002;

export const taskStatusOrder: TaskStatus[] = [468510000, 468510001, 468510002, 468510003, 468510004, 468510005];

export const statusShortLabels: Record<number, string> = {
  468510000: "Pondering",
  468510001: "In progress",
  468510002: "Pending comm.",
  468510003: "On hold",
  468510004: "Wrapping up",
  468510005: "Complete",
};

// Neighbouring statuses are checked to stay tellable apart, including for colour-blind readers.
// A status or priority is never shown by colour alone: the name is always next to it.
export const statusColors: Record<number, BadgeColors> = {
  468510000: { bg: "rgba(156, 163, 175, 0.15)", text: "#9ca3af" },
  468510001: { bg: "rgba(74, 158, 255, 0.15)", text: "#4a9eff" },
  468510002: { bg: "rgba(245, 158, 11, 0.15)", text: "#f59e0b" },
  468510003: { bg: "rgba(167, 139, 250, 0.15)", text: "#a78bfa" },
  468510004: { bg: "rgba(6, 182, 212, 0.15)", text: "#06b6d4" },
  468510005: { bg: "rgba(61, 214, 140, 0.15)", text: "#3dd68c" },
};

export const priorityShortLabels: Record<number, string> = {
  468510000: "Low",
  468510001: "Eh",
  468510002: "Top priority",
  468510003: "High",
};

export const priorityColors: Record<number, BadgeColors> = {
  468510000: { bg: "rgba(156, 163, 175, 0.15)", text: "#9ca3af" },
  468510001: { bg: "rgba(74, 158, 255, 0.15)", text: "#4a9eff" },
  468510002: { bg: "rgba(239, 68, 68, 0.15)", text: "#ef4444" },
  468510003: { bg: "rgba(245, 158, 11, 0.15)", text: "#f59e0b" },
};

// Most urgent first, for sorting lists
export const priorityRank: Record<number, number> = {
  468510002: 0,
  468510003: 1,
  468510001: 2,
  468510000: 3,
};

export const typeColors: Record<number, BadgeColors> = {
  468510000: { bg: "rgba(34, 211, 238, 0.15)", text: "#22d3ee" },
  468510001: { bg: "rgba(248, 113, 113, 0.15)", text: "#f87171" },
  468510002: { bg: "rgba(167, 139, 250, 0.15)", text: "#a78bfa" },
};

export type TaskTypeFilter = "all" | "work" | "personal" | "learning";

export const taskTypeFilters: { value: TaskTypeFilter; label: string; type?: TaskType }[] = [
  { value: "work", label: "Work", type: WORK_TYPE },
  { value: "personal", label: "Personal", type: PERSONAL_TYPE },
  { value: "learning", label: "Learning", type: LEARNING_TYPE },
  { value: "all", label: "All" },
];

export function matchesTypeFilter(type: TaskType | undefined, filter: TaskTypeFilter): boolean {
  const wanted = taskTypeFilters.find((f) => f.value === filter)?.type;
  return wanted === undefined || type === wanted;
}
