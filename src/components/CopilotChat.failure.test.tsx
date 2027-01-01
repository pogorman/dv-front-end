import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The chat's code is fetched on demand. After a new version of My Work is published, a page
// that was already open asks for a file that is no longer there, and the fetch fails.
vi.mock("./CopilotChatBody", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

import { renderInApp } from "../test/render";
import { CopilotChat } from "./CopilotChat";

beforeEach(() => {
  // React reports the caught error on the console; that is expected here
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("chat that can't be loaded", () => {
  it("says so in the chat window and leaves the rest of the app alone", async () => {
    renderInApp(
      <>
        <div>The page</div>
        <CopilotChat />
      </>
    );
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }));

    expect(await screen.findByText("The assistant couldn't be loaded")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload My Work" })).toBeInTheDocument();
    expect(screen.getByText("The page")).toBeInTheDocument();
  });

  it("can still be closed", async () => {
    renderInApp(<CopilotChat />);
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }));
    await screen.findByText("The assistant couldn't be loaded");

    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));

    expect(screen.getByRole("button", { name: "Open chat" })).toBeInTheDocument();
  });
});
