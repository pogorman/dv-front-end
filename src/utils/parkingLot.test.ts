import { describe, expect, it } from "vitest";
import {
  MAX_PARKED_ITEMS,
  ParkedItemRef,
  getParkedItems,
  isItemParked,
  parkItem,
  reorderParkedItems,
  unparkItem,
} from "./parkingLot";

const item = (n: number): ParkedItemRef => ({
  id: `id-${n}`,
  name: `Item ${n}`,
  entityType: "actionitem",
  route: "/tasks",
});

describe("parking lot", () => {
  it("starts empty", () => {
    expect(getParkedItems()).toEqual([]);
  });

  it("parks an item once, however often it is asked", () => {
    parkItem(item(1));
    parkItem(item(1));
    expect(getParkedItems()).toHaveLength(1);
    expect(isItemParked("id-1")).toBe(true);
  });

  it("holds no more than its limit", () => {
    for (let n = 1; n <= MAX_PARKED_ITEMS + 2; n++) parkItem(item(n));
    expect(getParkedItems()).toHaveLength(MAX_PARKED_ITEMS);
    expect(isItemParked(`id-${MAX_PARKED_ITEMS + 1}`)).toBe(false);
  });

  it("removes an item", () => {
    parkItem(item(1));
    parkItem(item(2));
    unparkItem("id-1");
    expect(getParkedItems().map((p) => p.id)).toEqual(["id-2"]);
  });

  it("moves an item to a new position", () => {
    [1, 2, 3].forEach((n) => parkItem(item(n)));
    reorderParkedItems(0, 2);
    expect(getParkedItems().map((p) => p.id)).toEqual(["id-2", "id-3", "id-1"]);
  });

  it("returns an empty list when the stored value is damaged", () => {
    localStorage.setItem("og-central-parking-lot", "{not json");
    expect(getParkedItems()).toEqual([]);
  });
});
