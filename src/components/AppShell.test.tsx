import { act, fireEvent, screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@azure/msal-react", () => ({
  useMsal: () => ({
    instance: { logoutRedirect: vi.fn() },
    accounts: [{ name: "Test Person", username: "test@example.com" }],
  }),
}));
// The shell only needs these to exist
vi.mock("./CopilotChat", () => ({ CopilotChat: () => null }));
vi.mock("./CommandBar", () => ({ CommandBar: () => null }));
vi.mock("../panels/RecordPanelHost", () => ({ RecordPanelHost: () => null }));

import { mockScreen, resizeScreen } from "../test/matchMedia";
import { renderInApp } from "../test/render";
import { AppShell } from "./AppShell";

function renderShell() {
  return renderInApp(
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<div>Home page</div>} />
        <Route path="/tasks" element={<div>Tasks page</div>} />
      </Route>
    </Routes>
  );
}

const nav = () => screen.getByRole("navigation", { name: "Main" });
const isOpen = () => within(nav()).queryByText("My Work") !== null;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sidebar on a wide screen", () => {
  beforeEach(() => mockScreen(false));

  it("starts open, with labels", () => {
    renderShell();
    expect(isOpen()).toBe(true);
    expect(within(nav()).getByRole("button", { name: "tasks" })).toHaveTextContent("tasks");
  });

  it("stays open after going to another page", () => {
    renderShell();
    fireEvent.click(within(nav()).getByRole("button", { name: "tasks" }));
    expect(screen.getByText("Tasks page")).toBeInTheDocument();
    expect(isOpen()).toBe(true);
  });

  it("marks the current page for screen readers", () => {
    renderShell();
    expect(within(nav()).getByRole("button", { name: "home" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "tasks" })).not.toHaveAttribute("aria-current");
  });

  it("closes by itself when the screen becomes narrow, and opens again when it is wide", () => {
    renderShell();
    act(() => resizeScreen(true));
    expect(isOpen()).toBe(false);
    act(() => resizeScreen(false));
    expect(isOpen()).toBe(true);
  });
});

describe("sidebar on a phone", () => {
  beforeEach(() => mockScreen(true));

  it("starts closed", () => {
    renderShell();
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("button", { name: "Open navigation" })).toHaveAttribute("aria-expanded", "false");
  });

  it("opens over the page, and closes again after a page is chosen", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(isOpen()).toBe(true);
    expect(screen.getByTestId("sidebar-scrim")).toBeInTheDocument();

    fireEvent.click(within(nav()).getByRole("button", { name: "tasks" }));
    expect(screen.getByText("Tasks page")).toBeInTheDocument();
    expect(isOpen()).toBe(false);
    expect(screen.queryByTestId("sidebar-scrim")).not.toBeInTheDocument();
  });

  it("closes when the page behind it is tapped", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    fireEvent.click(screen.getByTestId("sidebar-scrim"));
    expect(isOpen()).toBe(false);
  });

  it("closes on Escape", () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(isOpen()).toBe(false);
  });
});

describe("keyboard", () => {
  beforeEach(() => mockScreen(false));

  it("offers a way to skip past the sidebar to the page, without changing the page", () => {
    renderShell();
    fireEvent.click(within(nav()).getByRole("button", { name: "tasks" }));
    fireEvent.click(screen.getByRole("link", { name: "Skip to content" }));
    expect(screen.getByRole("main")).toHaveFocus();
    expect(screen.getByText("Tasks page")).toBeInTheDocument();
  });
});
