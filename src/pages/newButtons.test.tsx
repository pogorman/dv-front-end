import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return { ...real, getAccounts: vi.fn(), getCustomers: vi.fn() };
});

import { resetLists } from "../data/listCache";
import * as service from "../services/dataverseService";
import { mockScreen } from "../test/matchMedia";
import { renderInApp } from "../test/render";
import { Accounts } from "./Accounts";
import { Contacts } from "./Contacts";

beforeEach(() => {
  resetLists();
  mockScreen(false);
  vi.mocked(service.getAccounts).mockReset().mockResolvedValue([]);
  vi.mocked(service.getCustomers).mockReset().mockResolvedValue([]);
});

// Every page names its create button "New ...". Accounts and Contacts used to say "Add ...".
describe("the create button", () => {
  it('is "New Account" on the accounts page', async () => {
    renderInApp(<Accounts />);

    expect(await screen.findByRole("button", { name: "New Account" })).toBeInTheDocument();
    expect(await screen.findByText(/Add one with New Account/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Account" })).not.toBeInTheDocument();
  });

  it('is "New Contact" on the contacts page', async () => {
    renderInApp(<Contacts />);

    expect(await screen.findByRole("button", { name: "New Contact" })).toBeInTheDocument();
    expect(await screen.findByText(/Add one with New Contact/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Contact" })).not.toBeInTheDocument();
  });
});
