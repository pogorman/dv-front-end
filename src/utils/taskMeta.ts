import { TaskPriority, TaskStatus, TaskType } from "../types";

// Short names and colours for task status, priority and type.
// Every page reads these, so a value looks the same wherever it appears.

export interface BadgeColors {
  bg: string;
  text: string;
}

export const taskStatusOrder: TaskStatus[] = [468510000, 468510001, 468510002, 468510003, 468510004, 468510005];

export const statusShortLabels: Record<number, string> = {
  468510000: "Pondering",
  468510001: "In Progress",
  468510002: "Pending Comm.",
  468510003: "On Hold",
  468510004: "Wrapping Up",
  468510005: "Complete",
};

export const statusColors: Record<number, BadgeColors> = {
  468510000: { bg: "rgba(156, 163, 175, 0.15)", text: "#9ca3af" },
  468510001: { bg: "rgba(74, 158, 255, 0.15)", text: "#4a9eff" },
  468510002: { bg: "rgba(245, 158, 11, 0.15)", text: "#f59e0b" },
  468510003: { bg: "rgba(234, 179, 8, 0.15)", text: "#eab308" },
  468510004: { bg: "rgba(34, 211, 238, 0.15)", text: "#22d3ee" },
  468510005: { bg: "rgba(61, 214, 140, 0.15)", text: "#3dd68c" },
};

export const priorityShortLabels: Record<TaskPriority | number, string> = {
  468510000: "Low",
  468510001: "Eh",
  468510002: "Top Priority",
  468510003: "High",
};

export const priorityColors: Record<number, BadgeColors> = {
  468510000: { bg: "rgba(156, 163, 175, 0.15)", text: "#9ca3af" },
  468510001: { bg: "rgba(74, 158, 255, 0.15)", text: "#4a9eff" },
  468510002: { bg: "rgba(248, 113, 113, 0.15)", text: "#f87171" },
  468510003: { bg: "rgba(245, 158, 11, 0.15)", text: "#f59e0b" },
};

export const typeColors: Record<TaskType | number, BadgeColors> = {
  468510000: { bg: "rgba(34, 211, 238, 0.15)", text: "#22d3ee" },
  468510001: { bg: "rgba(248, 113, 113, 0.15)", text: "#f87171" },
  468510002: { bg: "rgba(167, 139, 250, 0.15)", text: "#a78bfa" },
};
