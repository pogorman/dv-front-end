import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatDate, isOverdue, parseDate } from "./formatDate";

const COMPLETE = 468510005;
const IN_PROGRESS = 468510001;

describe("parseDate", () => {
  it("reads a Dataverse date-only value as the calendar day it names", () => {
    const date = parseDate("2026-04-20T00:00:00Z");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 3, 20]);
  });

  it("reads a plain YYYY-MM-DD value the same way", () => {
    const date = parseDate("2026-12-01");
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 1]);
  });

  it("leaves a real timestamp alone", () => {
    expect(parseDate("2026-04-20T15:30:00Z").getTime()).toBe(Date.parse("2026-04-20T15:30:00Z"));
  });
});

describe("formatDate", () => {
  it("shows month/day/year without shifting the day", () => {
    expect(formatDate("2026-04-20T00:00:00Z")).toBe("4/20/2026");
  });
});

describe("isOverdue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 9, 0, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is true for a date before today on a task that isn't complete", () => {
    expect(isOverdue("2026-06-14T00:00:00Z", IN_PROGRESS)).toBe(true);
  });

  it("is false for today", () => {
    expect(isOverdue("2026-06-15T00:00:00Z", IN_PROGRESS)).toBe(false);
  });

  it("is false for a complete task, however old", () => {
    expect(isOverdue("2020-01-01T00:00:00Z", COMPLETE)).toBe(false);
  });

  it("is false when there is no date", () => {
    expect(isOverdue(undefined, IN_PROGRESS)).toBe(false);
    expect(isOverdue(null, IN_PROGRESS)).toBe(false);
  });
});
