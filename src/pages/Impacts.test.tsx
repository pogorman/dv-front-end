import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return {
    ...real,
    getImpacts: vi.fn(),
    getAccounts: vi.fn(),
    createImpact: vi.fn(),
  };
});

import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { mockScreen } from "../test/matchMedia";
import { renderInApp } from "../test/render";
import { Impact } from "../types";
import { Impacts } from "./Impacts";

// What only the Impacts page does. What every list page does is in listPages.test.tsx.

const intake: Impact = {
  tdvsp_impactid: "impact-1",
  tdvsp_name: "Cut intake time in half",
  tdvsp_date: "2027-02-20T00:00:00Z",
  tdvsp_description: "Measured over a month",
};

beforeEach(() => {
  resetLists();
  mockScreen(false);
  vi.mocked(service.getImpacts).mockReset().mockResolvedValue([intake]);
  vi.mocked(service.getAccounts).mockReset().mockResolvedValue([]);
  vi.mocked(service.createImpact).mockReset().mockResolvedValue(intake);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the New Impact form", () => {
  const form = () => within(screen.getByRole("dialog"));
  const sent = () => vi.mocked(service.createImpact).mock.calls.map((call) => call[0]);

  it("dates an impact today when the date is left empty", async () => {
    // 5 March 2027, mid-afternoon wherever the tests run
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 2, 5, 15, 0, 0));
    renderInApp(<Impacts />);
    fireEvent.click(await screen.findByRole("button", { name: "New Impact" }));
    fireEvent.change(form().getByPlaceholderText("Brief title for this impact"), { target: { value: "Faster month end" } });
    fireEvent.click(form().getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(sent()).toStrictEqual([{ tdvsp_name: "Faster month end", tdvsp_description: "", tdvsp_date: "2027-03-05" }])
    );
  });

  it("keeps the date that was chosen", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 2, 5, 15, 0, 0));
    renderInApp(<Impacts />);
    fireEvent.click(await screen.findByRole("button", { name: "New Impact" }));
    fireEvent.change(form().getByPlaceholderText("Brief title for this impact"), { target: { value: "Faster month end" } });
    fireEvent.change(screen.getByRole("dialog").querySelector('input[type="date"]') as HTMLElement, { target: { value: "2027-02-26" } });
    fireEvent.click(form().getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(sent()).toStrictEqual([{ tdvsp_name: "Faster month end", tdvsp_description: "", tdvsp_date: "2027-02-26" }])
    );
  });

  it("marks the name as required, and not the date, which can be left empty", async () => {
    renderInApp(<Impacts />);
    fireEvent.click(await screen.findByRole("button", { name: "New Impact" }));

    expect(form().getByText("Name").closest("label")).toHaveTextContent(/^Name\s*\*$/);
    expect(form().getByText("Date").closest("label")).toHaveTextContent(/^Date$/);
  });
});
