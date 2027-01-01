import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return { ...real, activateIdea: vi.fn() };
});

import { resetLists } from "../data/listCache";
import { subscribeToDataChanges } from "../context/RecordPanelContext";
import { activateIdea } from "../services/dataverseService";
import { renderInApp } from "../test/render";
import { useRecordState } from "./useRecordState";

const Deactivator: React.FC = () => {
  const { announceDeactivated } = useRecordState();
  return <button onClick={() => announceDeactivated("idea", "i1")}>Deactivate</button>;
};

beforeEach(() => {
  resetLists();
  vi.mocked(activateIdea).mockReset().mockResolvedValue();
});

describe("the message after deactivating", () => {
  it("offers Undo, which restores the record and tells the lists", async () => {
    const changed = vi.fn();
    const stop = subscribeToDataChanges(changed);
    renderInApp(<Deactivator />);

    fireEvent.click(screen.getByText("Deactivate"));
    expect(await screen.findByText("Idea deactivated")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Undo"));
    await waitFor(() => expect(activateIdea).toHaveBeenCalledWith("i1"));
    expect(await screen.findByText("Idea restored")).toBeInTheDocument();
    expect(changed).toHaveBeenCalledWith("idea");
    stop();
  });
});
