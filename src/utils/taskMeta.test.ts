import { describe, expect, it } from "vitest";
import { taskPriorityLabels, taskStatusLabels } from "../types";
import {
  LEARNING_TYPE,
  PERSONAL_TYPE,
  WORK_TYPE,
  matchesTypeFilter,
  priorityColors,
  priorityRank,
  priorityShortLabels,
  statusColors,
  statusShortLabels,
  taskStatusOrder,
} from "./taskMeta";

describe("task names and colours", () => {
  it("has a short name and a colour for every status", () => {
    for (const status of Object.keys(taskStatusLabels)) {
      expect(statusShortLabels[Number(status)]).toBeTruthy();
      expect(statusColors[Number(status)]).toBeTruthy();
    }
    expect(taskStatusOrder).toHaveLength(Object.keys(taskStatusLabels).length);
  });

  it("has a short name, a colour and a rank for every priority", () => {
    for (const priority of Object.keys(taskPriorityLabels)) {
      expect(priorityShortLabels[Number(priority)]).toBeTruthy();
      expect(priorityColors[Number(priority)]).toBeTruthy();
      expect(priorityRank[Number(priority)]).toBeGreaterThanOrEqual(0);
    }
  });

  it("ranks top priority ahead of high, then eh, then low", () => {
    const byUrgency = Object.keys(priorityRank)
      .map(Number)
      .sort((a, b) => priorityRank[a] - priorityRank[b])
      .map((p) => priorityShortLabels[p]);
    expect(byUrgency).toEqual(["Top priority", "High", "Eh", "Low"]);
  });
});

describe("matchesTypeFilter", () => {
  it("lets every type through for All", () => {
    expect(matchesTypeFilter(WORK_TYPE, "all")).toBe(true);
    expect(matchesTypeFilter(undefined, "all")).toBe(true);
  });

  it("matches only its own type otherwise", () => {
    expect(matchesTypeFilter(WORK_TYPE, "work")).toBe(true);
    expect(matchesTypeFilter(PERSONAL_TYPE, "work")).toBe(false);
    expect(matchesTypeFilter(LEARNING_TYPE, "learning")).toBe(true);
    expect(matchesTypeFilter(undefined, "personal")).toBe(false);
  });
});
